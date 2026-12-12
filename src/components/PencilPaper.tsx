import React, {
  forwardRef,
  useEffect,
  useId,
  useImperativeHandle,
  useRef
} from 'react';
import {
  ensureSharedStudioAudioContextSync,
  getSharedStudioAudioContextIfReady
} from '../utils/motionEngine';

export interface PencilPaperHandle {
  getText: () => string;
  setText: (text: string) => void;
  setMuted: (muted: boolean) => void;
  focus: () => void;
}

export interface PencilPaperProps {
  issueLabel?: string;
  headerTitle?: string;
  placeholder?: string;
  soundSrc?: string;
  fallbackSoundSrc?: string;
  targetWords?: number;
  value?: string;
  initialValue?: string;
  muted?: boolean;
  onChange?: (text: string, wordCount: number) => void;
  onBlur?: () => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onKeyUp?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  /** Nếu truyền, lọ mực góc dưới phải nhận click (không đổi giao diện). */
  onInkwellClick?: () => void;
  /** Giới hạn chiều cao tối đa tờ giấy (px, ví dụ 210) kèm cuộn mượt khi bật bàn phím ảo. */
  compactMaxHeight?: number;
  className?: string;
}

const PENCIL_GAIN_BOOST = 3.2;
const REST_TILT_DEG = 39;

const PEN_SPEED = 1;
const WRITE_CHAR_MS = 230 / PEN_SPEED;
const WRITE_MIN_MS = 90 / PEN_SPEED;
const WRITE_MAX_LAG_MS = 220;
const WRITE_BULK_LIMIT = 8;
const ACCENT_MS = 180 / PEN_SPEED;
const STROKE_X_HEIGHT = 6;
const STROKE_TALL = 10;
const TIP_GLIDE = 20 * PEN_SPEED;
const GRIP_LEN = 46;
const HAND_FREQ = 10 * PEN_SPEED;
const HAND_DAMP = 0.9;
const TAIL_FREQ = 28 * PEN_SPEED;
const TAIL_DAMP = 0.65;
const PEN_TILT_MAX_DEG = 10;
const PEN_ENTER_MS = 260;
const PEN_LEAVE_MS = 360;
const PEN_IDLE_LIFT_MS = 1600;
const PEN_HOVER_PX = 2;
const PEN_HOVER_AFTER_MS = 600;
const PEN_PRESS_PX = 0.4;
const PHYSICS_STEP_S = 1 / 240;

function evalCubicBezier(
  p1x: number,
  p1y: number,
  p2x: number,
  p2y: number,
  x: number
): number {
  const u = Math.max(0, Math.min(1, x));
  if (u <= 0 || u >= 1) return u;
  let t = u;
  for (let i = 0; i < 6; i++) {
    const inv = 1 - t;
    const cx = 3 * inv * inv * t * p1x + 3 * inv * t * t * p2x + t * t * t;
    const dcx = 3 * inv * inv * p1x + 6 * inv * t * (p2x - p1x) + 3 * t * t * (1 - p2x);
    if (Math.abs(dcx) < 1e-5) break;
    t = Math.max(0, Math.min(1, t - (cx - u) / dcx));
  }
  const inv = 1 - t;
  return 3 * inv * inv * t * p1y + 3 * inv * t * t * p2y + t * t * t;
}

const rawPencilBytesCache = new Map<string, ArrayBuffer>();
const pendingBytesCache = new Map<string, Promise<ArrayBuffer | null>>();
const decodedPencilBufferCache = new Map<string, AudioBuffer>();
const pendingDecodeCache = new Map<string, Promise<AudioBuffer | null>>();

function fetchPencilBytes(url: string, fallbackUrl: string): Promise<ArrayBuffer | null> {
  if (typeof window === 'undefined' || !url) return Promise.resolve(null);
  const cached = rawPencilBytesCache.get(url);
  if (cached) return Promise.resolve(cached);
  const inflight = pendingBytesCache.get(url);
  if (inflight) return inflight;

  const task = (async (): Promise<ArrayBuffer | null> => {
    const candidates = fallbackUrl && fallbackUrl !== url ? [url, fallbackUrl] : [url];
    for (const candidate of candidates) {
      try {
        const resp = await fetch(candidate, { cache: 'default' });
        if (!resp.ok) continue;
        const buf = await resp.arrayBuffer();
        if (buf.byteLength > 0) {
          rawPencilBytesCache.set(url, buf);
          return buf;
        }
      } catch {
        // Try fallback candidate if available
      }
    }
    return null;
  })();

  pendingBytesCache.set(url, task);
  void task.finally(() => {
    pendingBytesCache.delete(url);
  });
  return task;
}

function decodePencilBuffer(
  url: string,
  fallbackUrl: string,
  ctx: AudioContext
): Promise<AudioBuffer | null> {
  if (!url) return Promise.resolve(null);
  const cached = decodedPencilBufferCache.get(url);
  if (cached) return Promise.resolve(cached);
  const inflight = pendingDecodeCache.get(url);
  if (inflight) return inflight;

  const task = (async (): Promise<AudioBuffer | null> => {
    const raw = await fetchPencilBytes(url, fallbackUrl);
    if (!raw) return null;
    try {
      const decoded = await ctx.decodeAudioData(raw.slice(0));
      if (decoded && decoded.duration > 0) {
        decodedPencilBufferCache.set(url, decoded);
        return decoded;
      }
    } catch {
      // Ignore decode error cleanly
    }
    return null;
  })();

  pendingDecodeCache.set(url, task);
  void task.finally(() => {
    pendingDecodeCache.delete(url);
  });
  return task;
}

const NAVIGATION_KEYS = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
  'PageUp',
  'PageDown'
]);

function countWords(text: string): number {
  let count = 0;
  let inWord = false;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    const isSpace = code <= 32 || code === 160;
    if (!isSpace) {
      if (!inWord) {
        inWord = true;
        count++;
      }
    } else {
      inWord = false;
    }
  }
  return count;
}

interface Stroke {
  kind: 'write' | 'accent';
  ch: string;
  start: number;
  dur: number;
  done: boolean;
  span: HTMLSpanElement | null;
  ghost: HTMLSpanElement | null;
  box: { x: number; y: number; w: number; h: number } | null;
}

interface TextDiff {
  at: number;
  removed: string;
  inserted: string;
}

function diffText(prev: string, next: string): TextDiff {
  const minLen = Math.min(prev.length, next.length);
  let prefix = 0;
  while (prefix < minLen && prev[prefix] === next[prefix]) prefix++;
  let suffix = 0;
  while (
    suffix < minLen - prefix &&
    prev[prev.length - 1 - suffix] === next[next.length - 1 - suffix]
  ) {
    suffix++;
  }
  return {
    at: prefix,
    removed: prev.slice(prefix, prev.length - suffix),
    inserted: next.slice(prefix, next.length - suffix)
  };
}

function baseLetter(ch: string): string {
  const c = ch.normalize('NFD')[0]?.toLowerCase() ?? '';
  return c === 'đ' ? 'd' : c;
}

function isAnimatable(text: string, i: number): boolean {
  const code = text.charCodeAt(i);
  if (code <= 32 || code === 160) return false;
  if (code >= 0xd800 && code <= 0xdfff) return false;
  if (code >= 0x300 && code <= 0x36f) return false;
  const next = text.charCodeAt(i + 1);
  return !(next >= 0x300 && next <= 0x36f);
}

function nextCharIdx(v: string, idx: number): number {
  if (idx >= v.length) return v.length;
  const c = v.charCodeAt(idx);
  return c >= 0xd800 && c <= 0xdbff && idx + 1 < v.length ? idx + 2 : idx + 1;
}

interface TextSeg {
  node: Text;
  start: number;
  end: number;
}

interface CaretPoint {
  x: number;
  top: number;
  bottom: number;
  height: number;
}

function collectTextSegs(out: HTMLElement): TextSeg[] {
  const segs: TextSeg[] = [];
  const walker = document.createTreeWalker(out, NodeFilter.SHOW_TEXT);
  let pos = 0;
  let n: Node | null;
  while ((n = walker.nextNode())) {
    const parent = n.parentElement;
    if (
      parent &&
      (parent.classList.contains('pp-tip') ||
        parent.classList.contains('pp-tail-eol') ||
        parent.classList.contains('ph'))
    ) {
      continue;
    }
    const len = n.textContent?.length ?? 0;
    if (len > 0) {
      segs.push({ node: n as Text, start: pos, end: pos + len });
      pos += len;
    }
  }
  return segs;
}

function locateInSegs(segs: TextSeg[], idx: number): { node: Text; offset: number } | null {
  let lo = 0;
  let hi = segs.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const s = segs[mid];
    if (idx < s.start) {
      hi = mid - 1;
    } else if (idx >= s.end) {
      lo = mid + 1;
    } else {
      return { node: s.node, offset: idx - s.start };
    }
  }
  return null;
}

function getCharRect(segs: TextSeg[], range: Range, idx: number, v: string): DOMRect | null {
  if (idx < 0 || idx >= v.length) return null;
  let startIdx = idx;
  const c0 = v.charCodeAt(startIdx);
  if (c0 >= 0xdc00 && c0 <= 0xdfff && startIdx > 0) startIdx--;
  const endIdx = nextCharIdx(v, startIdx);

  const p1 = locateInSegs(segs, startIdx);
  const p2 = locateInSegs(segs, endIdx - 1);
  if (!p1 || !p2) return null;

  range.setStart(p1.node, p1.offset);
  range.setEnd(p2.node, Math.min(p2.node.data.length, p2.offset + 1));
  const rects = range.getClientRects();
  for (let i = rects.length - 1; i >= 0; i--) {
    const r = rects[i];
    if (r.height > 0) return r;
  }
  const fb = range.getBoundingClientRect();
  return fb.height > 0 ? fb : null;
}

/**
 * Đo chính xác vị trí con trỏ trong .pp-out bằng Range trực tiếp lên TextNode
 * (không chèn ký tự lạ vào giữa từ nên không bao giờ làm lệch kerning hay xuống dòng).
 */
function measureCaretPoint(
  out: HTMLElement,
  v: string,
  caretPos: number,
  tipEl: HTMLElement | null
): CaretPoint | null {
  if (tipEl && tipEl.isConnected) {
    const rects = tipEl.getClientRects();
    const r = rects.length > 0 ? rects[rects.length - 1] : tipEl.getBoundingClientRect();
    if (r.height > 0) {
      return { x: r.left, top: r.top, bottom: r.bottom, height: r.height };
    }
  }

  if (!v.length) return null;
  const segs = collectTextSegs(out);
  if (!segs.length) return null;
  const range = document.createRange();
  const pos = Math.max(0, Math.min(v.length, caretPos));

  if (pos === 0 || v[pos - 1] === '\n') {
    if (pos < v.length && v[pos] !== '\n') {
      const rNext = getCharRect(segs, range, pos, v);
      if (rNext) {
        return { x: rNext.left, top: rNext.top, bottom: rNext.bottom, height: rNext.height };
      }
    }
    return null;
  }

  const rPrev = getCharRect(segs, range, pos - 1, v);
  const hasNextOnLineCandidate = pos < v.length && v[pos] !== '\n';
  const rNext = hasNextOnLineCandidate ? getCharRect(segs, range, pos, v) : null;

  if (rPrev && rNext) {
    const wrapped = rNext.top > rPrev.top + Math.max(rPrev.height, rNext.height) * 0.45;
    if (wrapped && (v[pos - 1] === ' ' || v[pos - 1] === '\t' || rPrev.width === 0)) {
      return { x: rNext.left, top: rNext.top, bottom: rNext.bottom, height: rNext.height };
    }
    if (!wrapped && v[pos - 1] === ' ' && rPrev.width === 0) {
      return { x: rNext.left, top: rNext.top, bottom: rNext.bottom, height: rNext.height };
    }
    return { x: rPrev.right, top: rPrev.top, bottom: rPrev.bottom, height: rPrev.height };
  }

  if (rPrev) {
    return { x: rPrev.right, top: rPrev.top, bottom: rPrev.bottom, height: rPrev.height };
  }
  if (rNext) {
    return { x: rNext.left, top: rNext.top, bottom: rNext.bottom, height: rNext.height };
  }

  for (let i = pos - 2; i >= 0; i--) {
    if (v[i] === '\n') break;
    const r = getCharRect(segs, range, i, v);
    if (r) return { x: r.right, top: r.top, bottom: r.bottom, height: r.height };
  }
  return null;
}

/**
 * Hit-test trực tiếp điểm click (clientX, clientY) lên văn bản đang hiển thị trong .pp-out.
 * Trả về chỉ số ký tự chính xác theo mắt nhìn, hoặc null nếu click vào dòng trắng để textarea tự xử lý.
 */
function hitTestCaretIndex(
  out: HTMLElement,
  v: string,
  clientX: number,
  clientY: number
): number | null {
  if (!v.length) return 0;
  const segs = collectTextSegs(out);
  if (!segs.length) return null;

  const vis: number[] = [];
  for (let i = 0; i < v.length; i++) {
    if (v[i] === '\n') continue;
    const c = v.charCodeAt(i);
    if (c >= 0xdc00 && c <= 0xdfff) continue;
    vis.push(i);
  }
  if (!vis.length) return null;

  const range = document.createRange();
  const rectAt = (k: number): DOMRect | null => getCharRect(segs, range, vis[k], v);

  const rFirst = rectAt(0);
  const rLast = rectAt(vis.length - 1);
  if (!rFirst || !rLast) return null;

  if (clientY < rFirst.top - 8) {
    return v[0] === '\n' ? null : 0;
  }
  if (clientY > rLast.bottom + 8) {
    return v.endsWith('\n') ? null : v.length;
  }

  // Binary search tìm ký tự nằm trên hàng gần clientY nhất
  let lo = 0;
  let hi = vis.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const r = rectAt(mid);
    if (!r) {
      lo = mid + 1;
      continue;
    }
    if (r.bottom < clientY) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }

  let anchorK = lo;
  let anchorR = rectAt(anchorK);
  if (!anchorR && anchorK > 0) {
    anchorK--;
    anchorR = rectAt(anchorK);
  }
  if (!anchorR) return null;

  // Nếu điểm click gần hàng ngay phía trên hơn thì chọn hàng trên
  if (anchorK > 0) {
    const prevR = rectAt(anchorK - 1);
    if (prevR) {
      const distCur = Math.abs((anchorR.top + anchorR.bottom) * 0.5 - clientY);
      const distPrev = Math.abs((prevR.top + prevR.bottom) * 0.5 - clientY);
      if (distPrev < distCur) {
        anchorK--;
        anchorR = prevR;
      }
    }
  }

  const lineMidY = (anchorR.top + anchorR.bottom) * 0.5;
  const tol = Math.max(10, anchorR.height * 0.45);
  // Click rơi vào khoảng trống dòng trắng (\n\n): nhường textarea xử lý
  if (Math.abs(clientY - lineMidY) > tol + 8) {
    return null;
  }

  // Tìm biên trái [lineStartK] của cùng dòng thị giác
  let sLo = 0;
  let sHi = anchorK;
  while (sLo < sHi) {
    const mid = (sLo + sHi) >> 1;
    const r = rectAt(mid);
    if (r && Math.abs((r.top + r.bottom) * 0.5 - lineMidY) <= tol) {
      sHi = mid;
    } else {
      sLo = mid + 1;
    }
  }
  const lineStartK = sLo;

  // Tìm biên phải [lineEndK] của cùng dòng thị giác
  let eLo = anchorK;
  let eHi = vis.length - 1;
  while (eLo < eHi) {
    const mid = (eLo + eHi + 1) >> 1;
    const r = rectAt(mid);
    if (r && Math.abs((r.top + r.bottom) * 0.5 - lineMidY) <= tol) {
      eLo = mid;
    } else {
      eHi = mid - 1;
    }
  }
  const lineEndK = eLo;

  const rStart = rectAt(lineStartK);
  const rEnd = rectAt(lineEndK);
  if (!rStart || !rEnd) return null;

  if (clientX <= rStart.left) {
    return vis[lineStartK];
  }
  if (clientX >= rEnd.right) {
    const endCharIdx = vis[lineEndK];
    const afterEnd = nextCharIdx(v, endCharIdx);
    // Nếu cuối dòng wrap là dấu cách nối sang từ dòng dưới, dừng ở trước dấu cách để bút ở đúng cuối dòng này
    if (v[endCharIdx] === ' ' && afterEnd < v.length && v[afterEnd] !== '\n') {
      return endCharIdx;
    }
    return afterEnd;
  }

  // Binary search theo trục X trong dòng [lineStartK, lineEndK]
  let xLo = lineStartK;
  let xHi = lineEndK;
  while (xLo < xHi) {
    const mid = (xLo + xHi) >> 1;
    const r = rectAt(mid);
    if (!r) {
      xLo = mid + 1;
      continue;
    }
    if (r.right < clientX) {
      xLo = mid + 1;
    } else {
      xHi = mid;
    }
  }

  const rHit = rectAt(xLo);
  if (!rHit) return vis[xLo];
  const midX = (rHit.left + rHit.right) * 0.5;
  return clientX < midX ? vis[xLo] : nextCharIdx(v, vis[xLo]);
}

function strokePoint(s: Stroke, p: number): { x: number; y: number } {
  const w = s.box ? s.box.w : 10;
  const ch = s.ch;
  if (s.kind === 'accent') {
    const parts = ch.normalize('NFD');
    const below = parts.includes('\u0323');
    const tall = ch !== ch.toLowerCase() || ch === 'đ';
    const y = below ? 5 : tall ? -21 : -16;
    return { x: w * 0.35 + p * 5, y: y + (below ? Math.sin(p * Math.PI) * 1.5 : 2 - p * 5) };
  }
  if ('.…·'.includes(ch)) return { x: w * 0.5, y: -1.5 * Math.sin(p * Math.PI) };
  if (',;'.includes(ch)) return { x: w * (0.6 - 0.3 * p), y: -2 + 6 * p };
  if ('-–—_='.includes(ch)) return { x: w * p, y: ch === '_' ? 1 : -7 };

  const base = baseLetter(ch);
  const tall = 'bdfhklt'.includes(base) || ch !== ch.toLowerCase() || /[0-9!?()[\]{}/"']/.test(ch);
  const calm = Math.max(0.4, Math.min(1, s.dur / WRITE_CHAR_MS));
  const height = (tall ? STROKE_TALL : STROKE_X_HEIGHT) * calm;
  const loops = base === 'm' || base === 'w' ? 2 : 1;
  const phase = p * Math.PI * 2 * loops;
  const x = p * w - Math.sin(phase) * w * 0.2;
  let y = -height * (0.5 - 0.5 * Math.cos(phase));
  if ('gjpqy'.includes(base) && p > 0.5) y += 5 * calm * Math.sin((p - 0.5) * Math.PI * 2);
  return { x, y };
}

interface Spring {
  p: number;
  v: number;
}

function stepSpring(s: Spring, target: number, freq: number, damp: number, h: number): void {
  s.v += (freq * freq * (target - s.p) - 2 * damp * freq * s.v) * h;
  s.p += s.v * h;
}

function createPenSim() {
  return {
    ready: false,
    goalX: 0,
    goalY: 0,
    offX: { p: 0, v: 0 } as Spring,
    offY: { p: 0, v: 0 } as Spring,
    handX: { p: 0, v: 0 } as Spring,
    handY: { p: 0, v: 0 } as Spring,
    angle: { p: REST_TILT_DEG, v: 0 } as Spring,
    height: 0,
    tipX: 0,
    tipY: 0
  };
}

type PenSim = ReturnType<typeof createPenSim>;

const GRIP_DX = GRIP_LEN * Math.sin((REST_TILT_DEG * Math.PI) / 180);
const GRIP_DY = -GRIP_LEN * Math.cos((REST_TILT_DEG * Math.PI) / 180);

function stepPen(sim: PenSim, goalX: number, goalY: number, hover: number, h: number): void {
  if (!sim.ready) {
    sim.ready = true;
    sim.goalX = goalX;
    sim.goalY = goalY;
    sim.offX = { p: 0, v: 0 };
    sim.offY = { p: 0, v: 0 };
    sim.handX = { p: goalX + GRIP_DX, v: 0 };
    sim.handY = { p: goalY + GRIP_DY, v: 0 };
    sim.angle = { p: REST_TILT_DEG, v: 0 };
    sim.height = hover;
  }

  const jumpX = goalX - sim.goalX;
  const jumpY = goalY - sim.goalY;
  if (Math.hypot(jumpX, jumpY) > 3.5) {
    sim.offX.p -= jumpX;
    sim.offY.p -= jumpY;
  }
  sim.goalX = goalX;
  sim.goalY = goalY;
  stepSpring(sim.offX, 0, TIP_GLIDE, 1, h);
  stepSpring(sim.offY, 0, TIP_GLIDE, 1, h);
  sim.tipX = goalX + sim.offX.p;
  sim.tipY = goalY + sim.offY.p;

  const travel = Math.hypot(sim.offX.p, sim.offY.p);
  const lift = Math.max(hover, Math.min(8, Math.max(0, travel - 24) * 0.06));
  sim.height += (lift - sim.height) * (1 - Math.exp(-11 * PEN_SPEED * h));

  const restX = sim.tipX + GRIP_DX;
  const restY = sim.tipY + GRIP_DY;
  stepSpring(sim.handX, restX, HAND_FREQ, HAND_DAMP, h);
  stepSpring(sim.handY, restY, HAND_FREQ, HAND_DAMP, h);
  const lag = Math.hypot(sim.handX.p - restX, sim.handY.p - restY);
  if (lag > 36) {
    sim.handX.p = restX + ((sim.handX.p - restX) * 36) / lag;
    sim.handY.p = restY + ((sim.handY.p - restY) * 36) / lag;
  }

  const raw =
    (Math.atan2(sim.handX.p - sim.tipX, sim.tipY - sim.handY.p) * 180) / Math.PI - REST_TILT_DEG;
  const swing = PEN_TILT_MAX_DEG * Math.tanh(raw / PEN_TILT_MAX_DEG);
  stepSpring(sim.angle, REST_TILT_DEG + swing, TAIL_FREQ, TAIL_DAMP, h);
}

const PENCIL_PAPER_STYLES = `
.pp{position:relative;min-height:440px;background:#fbf6e8;border:1.5px solid #2b2418;box-shadow:4px 4px 0 #2b2418;overflow:visible;}
.pp.pp-compact{min-height:0;}
.pp.pp-compact::before{content:"";position:absolute;left:68px;right:1px;top:0;height:42px;z-index:4;pointer-events:none;background:linear-gradient(to bottom,#fbf6e8 72%,rgba(251,246,232,0) 100%);}
.pp-scroll{position:relative;min-height:440px;}
.pp.pp-compact .pp-scroll{min-height:0;height:100%;overflow:hidden;}
.pp-surface{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:0;background-color:#fbf6e8;background-image:radial-gradient(ellipse at 50% 42%, transparent 58%, rgba(132,102,58,0.09) 100%);}
.pp-rules{position:absolute;left:0;right:0;top:18px;height:calc(100% + 72px);pointer-events:none;background-image:repeating-linear-gradient(to bottom, transparent 0 35px, #d8ccb0 35px 36px);will-change:transform;}
.pp.pp-compact .pp-rules{top:6px;}
.pp-surface::before{content:"";position:absolute;left:62px;top:0;bottom:0;width:2px;background:#c84650;opacity:0.72;z-index:1;}
.pp-surface::after{content:"";position:absolute;left:66px;top:0;bottom:0;width:1px;background:#c84650;opacity:0.28;z-index:1;}
.pp-corner{position:absolute;width:10px;height:10px;pointer-events:none;border-color:#9e8d71;opacity:0.65;z-index:2;}
.pp-corner-tl{top:6px;left:6px;border-top:1px solid #9e8d71;border-left:1px solid #9e8d71;}
.pp-corner-tr{top:6px;right:6px;border-top:1px solid #9e8d71;border-right:1px solid #9e8d71;}
.pp-corner-bl{bottom:6px;left:6px;border-bottom:1px solid #9e8d71;border-left:1px solid #9e8d71;}
.pp-corner-br{bottom:6px;right:6px;border-bottom:1px solid #9e8d71;border-right:1px solid #9e8d71;}
.pp-no{position:absolute;right:16px;top:11px;z-index:5;font:700 10.5px 'JetBrains Mono',ui-monospace,monospace;letter-spacing:0.08em;color:#8a7659;background:rgba(251,246,232,0.92);border:1px solid #b5a383;box-shadow:inset 0 0 0 1px rgba(181,163,131,0.35);padding:2px 7px;transform:rotate(2deg);pointer-events:none;user-select:none;}
.pp-head{position:absolute;left:78px;top:13px;z-index:5;font:italic 600 13px 'Playfair Display',Georgia,serif;letter-spacing:0.02em;color:#8f7e64;pointer-events:none;user-select:none;}
.pp .pp-out,.pp .pp-ta{margin:0;border:0;padding:63px 28px 66px 78px;font:600 25px/36px 'Caveat',cursive;font-style:normal;font-variant:normal;font-kerning:normal;font-variant-ligatures:normal;letter-spacing:0;word-spacing:0;text-align:left;text-indent:0;text-transform:none;tab-size:4;direction:ltr;white-space:pre-wrap;overflow-wrap:break-word;word-break:break-word;box-sizing:border-box;}
.pp .pp-out{position:relative;z-index:2;min-height:440px;color:#383840;pointer-events:none;user-select:none;}
.pp.pp-compact .pp-out{min-height:100%;padding:51px 26px 48px 74px;will-change:transform;}
.pp-out span.pp-wet{color:transparent}
.pp-ghosts{position:absolute;left:0;top:0;width:0;height:0;z-index:3;pointer-events:none;user-select:none;}
.pp-ghosts span{position:absolute;display:block;white-space:pre;color:#1d1d24;clip-path:inset(0 100% 0 0);}
.pp-out .ph{color:#b4a588;font-weight:500}
.pp-tip,.pp-tail-eol{display:inline;font-style:normal;letter-spacing:0;pointer-events:none}
.pp-pen{position:absolute;left:0;top:0;width:0;height:0;z-index:20;pointer-events:none;overflow:visible;will-change:transform;}
.pp-pen-fx{position:absolute;left:0;top:0;width:0;height:0;transform-origin:0 0;pointer-events:none;overflow:visible;opacity:0;will-change:transform,opacity;}
.pp-pen-shadow{position:absolute;left:-4px;top:-5px;width:96px;height:14px;transform-origin:5px 50%;border-radius:999px;background:radial-gradient(ellipse at 14% 50%, rgba(35,26,15,0.32) 0%, rgba(35,26,15,0.14) 44%, rgba(35,26,15,0) 78%);pointer-events:none;will-change:transform,opacity;}
.pp-pen-svg{position:absolute;left:-15px;bottom:0;width:30px;height:142px;overflow:visible;transform-origin:15px 100%;pointer-events:none;will-change:transform;}
.pp-ink{position:absolute;right:14px;bottom:12px;width:42px;height:52px;z-index:7;pointer-events:none;user-select:none;touch-action:manipulation;-webkit-tap-highlight-color:transparent;}
.pp-ink svg{width:100%;height:100%;display:block;overflow:visible;}
.pp .pp-ta{position:absolute;inset:0;width:100%;height:100%;opacity:0;z-index:6;resize:none;cursor:text;overflow:hidden;background:transparent;outline:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation;}
.pp.pp-compact .pp-ta{padding:51px 26px 48px 74px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none;-ms-overflow-style:none;}
.pp.pp-compact .pp-ta::-webkit-scrollbar{width:0;height:0;display:none;}
`;

let pencilStylesInjected = false;
function ensurePencilPaperStyles(): void {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById('me-pencil-paper-styles');
  if (existing) {
    if (!pencilStylesInjected) {
      existing.textContent = PENCIL_PAPER_STYLES;
      pencilStylesInjected = true;
    }
    return;
  }
  pencilStylesInjected = true;
  const styleEl = document.createElement('style');
  styleEl.id = 'me-pencil-paper-styles';
  styleEl.textContent = PENCIL_PAPER_STYLES;
  document.head.appendChild(styleEl);
}

const PencilPaperBase = forwardRef<PencilPaperHandle, PencilPaperProps>(
  (
    {
      issueLabel = 'NHÁP SỐ #01',
      headerTitle = 'Bản dịch của phóng viên',
      placeholder = 'Bắt đầu viết bản dịch tại đây…',
      soundSrc = '/pencil.mp3',
      fallbackSoundSrc = '',
      targetWords = 150,
      value,
      initialValue = '',
      muted = false,
      onChange,
      onBlur,
      onKeyDown,
      onKeyUp,
      onInkwellClick,
      compactMaxHeight,
      className = ''
    },
    ref
  ) => {
    const rawId = useId();
    const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

    const rootRef = useRef<HTMLDivElement | null>(null);
    const rulesRef = useRef<HTMLDivElement | null>(null);
    const taRef = useRef<HTMLTextAreaElement | null>(null);
    const outRef = useRef<HTMLDivElement | null>(null);
    const penRef = useRef<HTMLDivElement | null>(null);
    const ghostsRef = useRef<HTMLDivElement | null>(null);
    const penFxRef = useRef<HTMLDivElement | null>(null);
    const svgRef = useRef<SVGSVGElement | null>(null);
    const shadowRef = useRef<HTMLDivElement | null>(null);
    const inkRectRef = useRef<SVGRectElement | null>(null);
    const inkMeniscusRef = useRef<SVGEllipseElement | null>(null);

    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;

    const onBlurRef = useRef(onBlur);
    onBlurRef.current = onBlur;

    const onKeyDownRef = useRef(onKeyDown);
    onKeyDownRef.current = onKeyDown;

    const onKeyUpRef = useRef(onKeyUp);
    onKeyUpRef.current = onKeyUp;

    const targetWordsRef = useRef(targetWords);
    targetWordsRef.current = targetWords;

    const placeholderRef = useRef(placeholder);
    placeholderRef.current = placeholder;

    const compactMaxHeightRef = useRef(compactMaxHeight);
    compactMaxHeightRef.current = compactMaxHeight;

    const seedText = value !== undefined ? value : initialValue;
    const lastEmittedValueRef = useRef<string>(seedText);
    const recentEmittedRingRef = useRef<string[]>([seedText]);

    const recordEmittedValue = (val: string) => {
      lastEmittedValueRef.current = val;
      const ring = recentEmittedRingRef.current;
      if (ring[ring.length - 1] !== val) {
        ring.push(val);
        if (ring.length > 48) {
          ring.shift();
        }
      }
    };

    const tipElRef = useRef<HTMLElement | null>(null);
    const tipMeasureRafRef = useRef<number>(0);
    const lastSyncScrollTopRef = useRef<number>(-1);
    const wakeLoopRef = useRef<(() => void) | null>(null);
    const snapNextPlaceRef = useRef(false);
    const renderManuscriptRef = useRef<
      ((emitChange: boolean, allowScrollAdjust?: boolean, measureSync?: boolean) => void) | null
    >(null);

    const engineRef = useRef({
      ink: [] as (Stroke | null)[],
      live: new Set<Stroke>(),
      queueEnd: 0,
      lastInkAt: 0,
      erased: { at: 0, start: 0, text: '' },
      rubStart: 0,
      sim: createPenSim(),
      tx: 78,
      ty: 82,
      caretPos: seedText.length,
      renderedCaretPos: -1,
      first: true,
      penPhase: 'hidden' as 'hidden' | 'entering' | 'writing' | 'leaving',
      enterElapsed: 0,
      leaveElapsed: 0,
      frozen: null as { x: number; y: number } | null,
      pointerDown: null as { x: number; y: number } | null,
      pressPos: 0,
      pressVel: 0,
      lastKey: 0,
      rub: false,
      isComposing: false,
      muted: Boolean(muted),
      want: 0,
      idleT: null as ReturnType<typeof setTimeout> | null,
      prev: '',
      lastInkWords: -1,
      reducedMotion: false,
      disposed: false,
      audioCtx: null as AudioContext | null,
      audioBuf: null as AudioBuffer | null,
      loopSource: null as AudioBufferSourceNode | null,
      loopStarting: false,
      presenceFilter: null as BiquadFilterNode | null,
      gainNode: null as GainNode | null,
      compressorNode: null as DynamicsCompressorNode | null
    });

    const applyScrollTransforms = (scrollTop: number) => {
      if (lastSyncScrollTopRef.current === scrollTop) return;
      lastSyncScrollTopRef.current = scrollTop;
      const out = outRef.current;
      const rules = rulesRef.current;
      if (out) {
        out.style.transform = scrollTop > 0 ? `translate3d(0,${-scrollTop}px,0)` : '';
      }
      if (rules) {
        const offset = scrollTop > 0 ? -(scrollTop % 36) : 0;
        rules.style.transform = `translate3d(0,${offset}px,0)`;
      }
    };

    const applyImmediateRestTransform = (x: number, y: number) => {
      const pen = penRef.current;
      const svg = svgRef.current;
      if (pen) {
        pen.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
      }
      if (svg) {
        svg.style.transform = `rotate(${REST_TILT_DEG}deg)`;
      }
    };

    const finishStroke = (s: Stroke) => {
      s.done = true;
      s.span?.classList.remove('pp-wet');
      s.ghost?.remove();
      s.ghost = null;
      engineRef.current.live.delete(s);
    };

    const resetInk = (length: number) => {
      const st = engineRef.current;
      st.live.forEach(finishStroke);
      st.ink = new Array<Stroke | null>(length).fill(null);
      st.queueEnd = 0;
      st.erased = { at: 0, start: 0, text: '' };
      st.rubStart = 0;
    };

    const applyEdit = (prev: string, next: string, now: number) => {
      const st = engineRef.current;
      if (st.ink.length !== prev.length) resetInk(prev.length);
      const { at, removed, inserted } = diffText(prev, next);
      const oldInk = st.ink.slice(at, at + removed.length);

      const justErased = now - st.erased.at < 90;
      if (removed && !inserted) {
        const joins = justErased && at + removed.length === st.erased.start;
        st.erased = { at: now, start: at, text: joins ? removed + st.erased.text : removed };
        st.rubStart = now;
      }

      const added = new Array<Stroke | null>(inserted.length).fill(null);
      const bulk = inserted.length > WRITE_BULK_LIMIT;
      for (let i = 0; i < inserted.length && !bulk && !st.reducedMotion; i++) {
        const ch = inserted[i];
        let before: string | undefined = removed[i];
        let carried: Stroke | null = oldInk[i] ?? null;
        if (!removed && justErased) {
          before = st.erased.text[at + i - st.erased.start];
          carried = null;
        }
        if (before === ch) {
          added[i] = carried;
          continue;
        }
        if (!isAnimatable(next, at + i)) continue;
        const accentOnly = before !== undefined && baseLetter(before) === baseLetter(ch);
        const lag = Math.max(0, st.queueEnd - now);
        const dur = accentOnly
          ? ACCENT_MS
          : Math.max(WRITE_MIN_MS, WRITE_CHAR_MS - lag * 0.55);
        const start = now + Math.min(lag, WRITE_MAX_LAG_MS);
        const stroke: Stroke = {
          kind: accentOnly ? 'accent' : 'write',
          ch,
          start,
          dur,
          done: false,
          span: null,
          ghost: null,
          box: null
        };
        st.queueEnd = start + dur;
        st.live.add(stroke);
        added[i] = stroke;
      }
      if (inserted) st.rubStart = 0;
      st.ink.splice(at, removed.length, ...added);

      const kept = new Set(st.ink);
      st.live.forEach((s) => {
        if (!kept.has(s)) finishStroke(s);
      });
    };

    /**
     * Strict Read-Then-Write measurement of caret and active stroke boxes.
     * NEVER runs inside the physics rAF loop.
     */
    const placeTip = (tipEl?: HTMLElement | null, allowScrollAdjust = false) => {
      const root = rootRef.current;
      const out = outRef.current;
      const ta = taRef.current;
      if (!root || !out || !ta) return;

      const maxH = compactMaxHeightRef.current;
      if (!maxH && ta.scrollTop !== 0) {
        ta.scrollTop = 0;
      }
      const prevScrollTop = maxH ? ta.scrollTop : 0;
      applyScrollTransforms(prevScrollTop);

      // Phase 1: Batch DOM layout reads first
      const b = root.getBoundingClientRect();
      if (b.width === 0) return;

      const st = engineRef.current;
      const anchorEl = tipEl ?? tipElRef.current;
      const caretPt = measureCaretPoint(out, ta.value, st.caretPos, anchorEl);
      if (!caretPt) return;

      const scaleX = root.offsetWidth > 0 ? b.width / root.offsetWidth : 1;
      const scaleY = root.offsetHeight > 0 ? b.height / root.offsetHeight : 1;

      const layer = ghostsRef.current;
      const origin = layer ? layer.getBoundingClientRect() : b;
      const measured: { s: Stroke; r: DOMRect }[] = [];
      st.live.forEach((s) => {
        const r = s.span?.isConnected ? s.span.getClientRects()[0] : undefined;
        if (r) measured.push({ s, r });
      });
      const cs = measured.length ? window.getComputedStyle(out) : null;
      const font = cs ? `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}` : '';
      const maxScrollTop = maxH ? Math.max(0, ta.scrollHeight - ta.clientHeight) : 0;

      // Phase 2: Compute compact scroll adjustment arithmetically (clamped to actual bounds)
      let nextScrollTop = prevScrollTop;
      let deltaScroll = 0;
      if (allowScrollAdjust && maxH) {
        const relBottom = (caretPt.bottom - b.top) / scaleY;
        const relTop = (caretPt.top - b.top) / scaleY;
        if (relBottom > maxH - 24) {
          nextScrollTop = Math.min(maxScrollTop, prevScrollTop + (relBottom - (maxH - 34)));
          deltaScroll = nextScrollTop - prevScrollTop;
          ta.scrollTop = nextScrollTop;
        } else if (relTop < 44 && prevScrollTop > 0) {
          nextScrollTop = Math.max(0, prevScrollTop - (48 - relTop));
          deltaScroll = nextScrollTop - prevScrollTop;
          ta.scrollTop = nextScrollTop;
        }
      }
      applyScrollTransforms(nextScrollTop);

      const rawTy =
        (caretPt.top + caretPt.height * 0.76 - origin.top) / scaleY - deltaScroll;
      st.tx = (caretPt.x - origin.left) / scaleX;
      st.ty = maxH ? Math.max(28, Math.min(maxH - 14, rawTy)) : rawTy;

      const measuredAt = performance.now();
      measured.forEach(({ s, r }) => {
        const firstTime = !s.box;
        s.box = {
          x: (r.left - origin.left) / scaleX,
          y: (r.top - origin.top) / scaleY - deltaScroll,
          w: r.width / scaleX,
          h: r.height / scaleY
        };
        if (firstTime && s.start < measuredAt) s.start = measuredAt;
        if (s.kind !== 'write' || !layer) return;
        if (!s.ghost) {
          s.ghost = document.createElement('span');
          s.ghost.textContent = s.ch;
          layer.appendChild(s.ghost);
        }
        const g = s.ghost.style;
        g.font = font;
        g.lineHeight = `${s.box.h}px`;
        g.left = `${s.box.x}px`;
        g.top = `${s.box.y}px`;
      });

      if (snapNextPlaceRef.current) {
        snapNextPlaceRef.current = false;
        st.sim.ready = false;
      }

      if (st.first) {
        st.first = false;
        st.sim.ready = false;
        applyImmediateRestTransform(st.tx, st.ty);
      }
    };

    const schedulePlaceTip = (allowScrollAdjust = false) => {
      if (tipMeasureRafRef.current) {
        if (!allowScrollAdjust) return;
        cancelAnimationFrame(tipMeasureRafRef.current);
      }
      tipMeasureRafRef.current = requestAnimationFrame(() => {
        tipMeasureRafRef.current = 0;
        placeTip(tipElRef.current, allowScrollAdjust);
        wakeLoopRef.current?.();
      });
    };

    const updateInkLevel = (wordCount: number) => {
      const st = engineRef.current;
      if (st.lastInkWords === wordCount) return;
      st.lastInkWords = wordCount;
      const inkRect = inkRectRef.current;
      const meniscus = inkMeniscusRef.current;
      if (!inkRect) return;

      const target = targetWordsRef.current;
      let pct: number;
      if (target && target > 0) {
        const progress = Math.min(1, wordCount / target);
        pct = Math.max(0.12, 1 - progress * 0.86);
      } else {
        pct = Math.max(0.12, 1 - wordCount * 0.0055);
      }

      const chamberBottom = 49;
      const maxH = 24;
      const h = maxH * pct;
      const y = chamberBottom - h;
      inkRect.setAttribute('y', y.toFixed(2));
      inkRect.setAttribute('height', h.toFixed(2));
      if (meniscus) {
        meniscus.setAttribute('cy', y.toFixed(2));
      }
    };

    const ensurePencilLoopAudio = (fromUserGesture: boolean): AudioContext | null => {
      const st = engineRef.current;
      if (st.disposed) return null;

      const ctx = fromUserGesture
        ? ensureSharedStudioAudioContextSync()
        : getSharedStudioAudioContextIfReady();
      if (!ctx) return null;

      if (fromUserGesture && ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      if (!st.audioCtx) {
        try {
          const presence = ctx.createBiquadFilter();
          presence.type = 'peaking';
          presence.frequency.value = 2800;
          presence.Q.value = 0.9;
          presence.gain.value = 4.0;

          const gainNode = ctx.createGain();
          gainNode.gain.setValueAtTime(0, ctx.currentTime);

          const compressor = ctx.createDynamicsCompressor();
          compressor.threshold.setValueAtTime(-8, ctx.currentTime);
          compressor.knee.setValueAtTime(12, ctx.currentTime);
          compressor.ratio.setValueAtTime(6, ctx.currentTime);
          compressor.attack.setValueAtTime(0.003, ctx.currentTime);
          compressor.release.setValueAtTime(0.08, ctx.currentTime);

          presence.connect(gainNode);
          gainNode.connect(compressor);
          compressor.connect(ctx.destination);

          st.audioCtx = ctx;
          st.presenceFilter = presence;
          st.gainNode = gainNode;
          st.compressorNode = compressor;
        } catch {
          st.audioCtx = null;
          st.presenceFilter = null;
          st.gainNode = null;
          st.compressorNode = null;
          return null;
        }
      }

      if (!st.loopSource && !st.loopStarting) {
        st.loopStarting = true;
        void decodePencilBuffer(soundSrc, fallbackSoundSrc, ctx).then((buf) => {
          st.loopStarting = false;
          if (st.disposed || !buf || buf.duration <= 0 || st.loopSource || !st.presenceFilter) {
            return;
          }
          st.audioBuf = buf;
          try {
            const src = ctx.createBufferSource();
            src.buffer = buf;
            src.loop = true;
            if (buf.duration > 0.3) {
              src.loopStart = 0.04;
              src.loopEnd = buf.duration - 0.04;
            }
            src.connect(st.presenceFilter);
            const seedOffset =
              buf.duration > 2 ? Math.random() * Math.min(12, buf.duration - 1) : 0;
            src.start(0, seedOffset);
            st.loopSource = src;

            if (st.want && !st.muted && st.gainNode) {
              const now = ctx.currentTime;
              const startVal = Math.max(0.25, st.gainNode.gain.value);
              st.gainNode.gain.cancelScheduledValues(now);
              st.gainNode.gain.setValueAtTime(startVal, now);
              st.gainNode.gain.linearRampToValueAtTime(PENCIL_GAIN_BOOST, now + 0.018);
            }
          } catch {
            // Ignore source start errors on closed context
          }
        });
      }

      return ctx;
    };

    const silenceAudioImmediately = () => {
      const st = engineRef.current;
      st.want = 0;
      if (st.idleT) {
        clearTimeout(st.idleT);
        st.idleT = null;
      }
      if (st.gainNode && st.audioCtx && st.audioCtx.state !== 'closed') {
        try {
          const now = st.audioCtx.currentTime;
          const curVal = st.gainNode.gain.value;
          st.gainNode.gain.cancelScheduledValues(now);
          st.gainNode.gain.setValueAtTime(curVal, now);
          st.gainNode.gain.linearRampToValueAtTime(0, now + 0.025);
        } catch {
          // Ignore AudioParam errors on closed context
        }
      }
    };

    const triggerScratch = () => {
      const st = engineRef.current;
      if (st.muted) return;

      const ctx = ensurePencilLoopAudio(true);
      st.want = 1;

      if (st.loopSource) {
        try {
          st.loopSource.playbackRate.value = st.rub ? 1.09 : 1.0;
        } catch {
          // Ignore playbackRate errors
        }
      }

      if (ctx && st.gainNode) {
        try {
          const now = ctx.currentTime;
          const startVal = Math.max(0.25, st.gainNode.gain.value);
          st.gainNode.gain.cancelScheduledValues(now);
          st.gainNode.gain.setValueAtTime(startVal, now);
          st.gainNode.gain.linearRampToValueAtTime(PENCIL_GAIN_BOOST, now + 0.018);
        } catch {
          // Ignore AudioParam scheduling errors
        }
      }

      if (st.idleT) clearTimeout(st.idleT);
      st.idleT = setTimeout(() => {
        const cur = engineRef.current;
        cur.want = 0;
        cur.idleT = null;
        if (cur.gainNode && cur.audioCtx && cur.audioCtx.state !== 'closed') {
          try {
            const now = cur.audioCtx.currentTime;
            const curVal = cur.gainNode.gain.value;
            cur.gainNode.gain.cancelScheduledValues(now);
            cur.gainNode.gain.setValueAtTime(curVal, now);
            cur.gainNode.gain.linearRampToValueAtTime(0, now + 0.14);
          } catch {
            // Ignore AudioParam errors
          }
        }
      }, 190);
    };

    /**
     * Renders manuscript overlay cleanly without inserting zero-width characters inside words.
     * Only inserts an empty-line anchor (<i class="pp-tip">) when text is empty or caret sits on a blank line.
     */
    const renderManuscript = (
      emitChange: boolean,
      allowScrollAdjust = false,
      measureSync = false
    ) => {
      const ta = taRef.current;
      const out = outRef.current;
      if (!ta || !out) return;

      const st = engineRef.current;
      const v = ta.value;
      if (st.ink.length !== v.length) {
        resetInk(v.length);
      }

      const frag = document.createDocumentFragment();
      let tipEl: HTMLElement | null = null;

      if (!v) {
        st.caretPos = 0;
        st.renderedCaretPos = 0;
        tipEl = document.createElement('i');
        tipEl.className = 'pp-tip';
        tipEl.textContent = '\u200B';
        frag.appendChild(tipEl);

        const ph = document.createElement('span');
        ph.className = 'ph';
        ph.textContent = placeholderRef.current;
        frag.appendChild(ph);
      } else {
        const isFocused = document.activeElement === ta;
        const caretPos =
          isFocused && typeof ta.selectionEnd === 'number'
            ? Math.max(0, Math.min(v.length, ta.selectionEnd))
            : Math.max(0, Math.min(v.length, st.caretPos));
        st.caretPos = caretPos;
        st.renderedCaretPos = caretPos;

        const caretOnEmptyLine =
          (caretPos === 0 && v[0] === '\n') ||
          (caretPos > 0 &&
            v[caretPos - 1] === '\n' &&
            (caretPos === v.length || v[caretPos] === '\n'));

        const appendSlice = (start: number, end: number) => {
          let plainStart = start;
          const flushPlain = (upTo: number) => {
            if (upTo > plainStart) {
              frag.appendChild(document.createTextNode(v.slice(plainStart, upTo)));
            }
          };

          for (let i = start; i < end; i++) {
            const stroke = st.ink[i];
            if (!stroke || stroke.done) continue;
            flushPlain(i);
            const span = document.createElement('span');
            if (stroke.kind === 'write') span.className = 'pp-wet';
            span.textContent = v[i];
            stroke.span = span;
            frag.appendChild(span);
            plainStart = i + 1;
          }
          flushPlain(end);
        };

        if (caretOnEmptyLine) {
          appendSlice(0, caretPos);
          tipEl = document.createElement('i');
          tipEl.className = 'pp-tip';
          tipEl.textContent = '\u200B';
          frag.appendChild(tipEl);
          appendSlice(caretPos, v.length);
        } else {
          appendSlice(0, v.length);
        }

        // Giữ chiều cao dòng trống cuối cùng khớp với <textarea>
        if (v.endsWith('\n') && !(caretOnEmptyLine && caretPos === v.length)) {
          const tail = document.createElement('i');
          tail.className = 'pp-tail-eol';
          tail.textContent = '\u200B';
          frag.appendChild(tail);
        }
      }

      out.textContent = '';
      out.appendChild(frag);
      tipElRef.current = tipEl;

      if (st.first || measureSync) {
        if (tipMeasureRafRef.current) {
          cancelAnimationFrame(tipMeasureRafRef.current);
          tipMeasureRafRef.current = 0;
        }
        placeTip(tipEl, allowScrollAdjust);
      } else {
        schedulePlaceTip(allowScrollAdjust);
      }

      const words = countWords(v);
      updateInkLevel(words);

      if (emitChange) {
        recordEmittedValue(v);
        onChangeRef.current?.(v, words);
      }
    };
    renderManuscriptRef.current = renderManuscript;

    // Sync muted prop reactively
    useEffect(() => {
      const st = engineRef.current;
      st.muted = Boolean(muted);
      if (st.muted) {
        silenceAudioImmediately();
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [muted]);

    // Sync inkwell if targetWords changes
    useEffect(() => {
      const ta = taRef.current;
      if (ta) {
        updateInkLevel(countWords(ta.value));
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [targetWords]);

    // Controlled value sync guard
    useEffect(() => {
      if (value === undefined) return;
      if (value === lastEmittedValueRef.current) return;
      if (recentEmittedRingRef.current.includes(value)) return;

      const ta = taRef.current;
      const st = engineRef.current;
      if (!ta || st.isComposing) return;
      if (ta.value === value) {
        recordEmittedValue(value);
        return;
      }

      if (document.activeElement === ta && value.length > 0 && ta.value.startsWith(value)) {
        return;
      }

      recentEmittedRingRef.current = [value];
      lastEmittedValueRef.current = value;
      ta.value = value;
      st.prev = value;
      resetInk(value.length);
      st.caretPos = value.length;
      renderManuscriptRef.current?.(false, false, true);
      wakeLoopRef.current?.();
    }, [value]);

    // Main lifecycle
    useEffect(() => {
      const ta = taRef.current;
      const root = rootRef.current;
      const pen = penRef.current;
      const penFx = penFxRef.current;
      const svg = svgRef.current;
      const shadow = shadowRef.current;
      if (!ta || !root || !pen || !penFx || !svg) return;

      const st = engineRef.current;
      st.disposed = false;
      st.first = true;
      st.isComposing = false;
      st.penPhase = 'hidden';
      st.enterElapsed = 0;
      st.leaveElapsed = 0;
      st.frozen = null;
      st.pointerDown = null;
      st.pressPos = 0;
      st.pressVel = 0;
      st.sim = createPenSim();
      st.reducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      void fetchPencilBytes(soundSrc, fallbackSoundSrc);

      if (getSharedStudioAudioContextIfReady()) {
        ensurePencilLoopAudio(false);
      }

      const startVal = value !== undefined ? value : initialValue || '';
      recentEmittedRingRef.current = [startVal];
      lastEmittedValueRef.current = startVal;
      ta.value = startVal;
      st.prev = startVal;
      resetInk(startVal.length);
      st.caretPos = startVal.length;

      renderManuscript(false, false, true);

      let rafId = 0;
      let lastFrameTime = performance.now();

      let settleT: ReturnType<typeof setTimeout> | null = null;
      const settle = (delay: number, allowScroll = false) => {
        if (settleT) clearTimeout(settleT);
        settleT = setTimeout(() => {
          settleT = null;
          if (!st.disposed) schedulePlaceTip(allowScroll);
        }, delay);
      };

      const penGoal = (t: number) => {
        let active: Stroke | null = null;
        let pending: Stroke | null = null;
        st.live.forEach((s) => {
          if (!s.box) return;
          if (s.start <= t) {
            if (t < s.start + s.dur && (!active || s.start >= active.start)) active = s;
          } else if (!pending || s.start < pending.start) {
            pending = s;
          }
        });
        const s = (active || pending) as Stroke | null;
        if (s && s.box) {
          const p = Math.max(0, Math.min(1, (t - s.start) / s.dur));
          const pt = strokePoint(s, p);
          st.lastInkAt = t;
          return { x: s.box.x + pt.x, y: s.box.y + s.box.h * 0.76 + pt.y, writing: true };
        }
        const rubAge = st.rubStart ? t - st.rubStart : Infinity;
        if (rubAge < 240) {
          const fade = 1 - rubAge / 240;
          st.lastInkAt = t;
          return { x: st.tx + Math.sin(rubAge * 0.032) * 4 * fade, y: st.ty - 3, writing: true };
        }
        return { x: st.tx, y: st.ty, writing: false };
      };

      const loop = (frameNow: number) => {
        if (st.disposed || document.hidden) {
          rafId = 0;
          return;
        }

        const now = frameNow || performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
        lastFrameTime = now;

        st.live.forEach((s) => {
          const p = (now - s.start) / s.dur;
          if (p >= 1) {
            finishStroke(s);
          } else if (p > 0 && s.ghost && s.box) {
            const edge = p * (s.box.w + 6);
            s.ghost.style.clipPath = `polygon(-8px -14px, ${(edge + 3).toFixed(2)}px -14px, ${(
              edge - 3
            ).toFixed(2)}px ${s.box.h + 14}px, -8px ${s.box.h + 14}px)`;
          }
        });

        const steps = Math.ceil(dt / PHYSICS_STEP_S);
        const h = dt / steps;
        for (let i = 1; i <= steps; i++) {
          const t = now - (steps - i) * h * 1000;
          const goal =
            st.penPhase === 'leaving' && st.frozen
              ? { x: st.frozen.x, y: st.frozen.y, writing: false }
              : penGoal(t);
          if (st.reducedMotion) {
            st.sim.tipX = goal.x;
            st.sim.tipY = goal.y;
            st.sim.angle.p = REST_TILT_DEG;
            st.sim.height = 0;
          } else {
            const hover = !goal.writing && t - st.lastInkAt > PEN_HOVER_AFTER_MS ? PEN_HOVER_PX : 0;
            stepPen(st.sim, goal.x, goal.y, hover, h);
            const press: Spring = { p: st.pressPos, v: st.pressVel };
            stepSpring(press, 0, 22, 0.68, h);
            st.pressPos = Math.max(-0.35, Math.min(PEN_PRESS_PX, press.p));
            st.pressVel = press.v;
          }
        }
        const sim = st.sim;

        let fxX = 0;
        let fxY = st.pressPos - sim.height;
        let fxRot = 0;
        let fxScale = 1;
        let fxOpacity = 0;

        if (st.penPhase === 'entering') {
          if (st.reducedMotion) {
            st.penPhase = 'writing';
            fxOpacity = 1;
          } else {
            st.enterElapsed += dt * 1000;
            const u = Math.min(1, st.enterElapsed / PEN_ENTER_MS);
            const e = evalCubicBezier(0.34, 1.4, 0.64, 1, u);
            const opU = Math.min(1, u / 0.7);
            fxOpacity = 1 - (1 - opU) * (1 - opU);
            fxX += 14 * (1 - e);
            fxY += -18 * (1 - e);
            fxRot = 12 * (1 - e);
            fxScale = 0.92 + 0.08 * e;
            if (u >= 1) st.penPhase = 'writing';
          }
        } else if (st.penPhase === 'writing') {
          fxOpacity = 1;
          if (now - st.lastKey >= PEN_IDLE_LIFT_MS && st.live.size === 0) {
            if (st.reducedMotion) {
              st.penPhase = 'hidden';
              fxOpacity = 0;
            } else {
              st.penPhase = 'leaving';
              st.leaveElapsed = 0;
              st.frozen = { x: sim.tipX, y: sim.tipY };
            }
          }
        } else if (st.penPhase === 'leaving') {
          st.leaveElapsed += dt * 1000;
          const u = Math.min(1, st.leaveElapsed / PEN_LEAVE_MS);
          const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
          fxY += -8 * e;
          fxRot = 6 * e;
          fxScale = 1 - 0.04 * e;
          fxOpacity = Math.max(0, 1 - e);
          if (u >= 1) {
            st.penPhase = 'hidden';
            st.frozen = null;
            fxOpacity = 0;
          }
        }

        pen.style.transform = `translate3d(${sim.tipX.toFixed(2)}px,${sim.tipY.toFixed(2)}px,0)`;

        penFx.style.transform = `translate3d(${fxX.toFixed(2)}px,${fxY.toFixed(2)}px,0) rotate(${fxRot.toFixed(2)}deg) scale(${fxScale.toFixed(3)})`;
        penFx.style.opacity = fxOpacity.toFixed(3);

        svg.style.transform = `rotate(${sim.angle.p.toFixed(2)}deg)`;

        if (shadow) {
          const totalLift = Math.max(0, -fxY);
          const shadowDx = totalLift * 0.52;
          const shadowDy = totalLift * 1.1;
          const shadowRot = -14 + (sim.angle.p - REST_TILT_DEG) * 0.6;
          const shadowScaleX = 1 + totalLift * 0.014;
          const shadowScaleY = 1 + totalLift * 0.016;
          const shadowOpacity = Math.max(0.24, 0.88 - totalLift * 0.028);
          shadow.style.transform = `translate3d(${shadowDx.toFixed(2)}px,${shadowDy.toFixed(
            2
          )}px,0) rotate(${shadowRot.toFixed(2)}deg) scale(${shadowScaleX.toFixed(
            3
          )},${shadowScaleY.toFixed(3)})`;
          shadow.style.opacity = shadowOpacity.toFixed(2);
        }

        if (st.penPhase === 'hidden' && st.live.size === 0) {
          penFx.style.opacity = '0';
          sim.ready = false;
          rafId = 0;
          return;
        }

        rafId = requestAnimationFrame(loop);
      };

      const ensureLoopRunning = () => {
        if (st.disposed || document.hidden || rafId !== 0) return;
        lastFrameTime = performance.now();
        rafId = requestAnimationFrame(loop);
      };
      wakeLoopRef.current = ensureLoopRunning;

      const wakePenForTyping = (withPressImpulse: boolean) => {
        const now = performance.now();
        st.lastKey = now;
        st.frozen = null;
        if (st.penPhase === 'hidden') {
          st.penPhase = 'entering';
          st.enterElapsed = 0;
          st.sim.ready = false;
        } else if (st.penPhase === 'leaving') {
          const leaveProg = Math.min(1, st.leaveElapsed / PEN_LEAVE_MS);
          st.penPhase = 'entering';
          st.enterElapsed = Math.max(0, (1 - leaveProg) * PEN_ENTER_MS * 0.45);
        }
        if (withPressImpulse && !st.reducedMotion) {
          st.pressVel = Math.min(40, Math.max(20, st.pressVel + 28));
        }
        ensureLoopRunning();
      };

      const commitManuscriptFromInput = (emitChange: boolean, allowScrollAdjust: boolean) => {
        const now = performance.now();
        const nextVal = ta.value;
        const changed = nextVal !== st.prev;
        const wasHidden = st.penPhase === 'hidden';
        const needsSyncMeasure = wasHidden || st.penPhase === 'leaving';

        if (changed) {
          st.rub = nextVal.length < st.prev.length;
          if (wasHidden || (st.penPhase === 'entering' && st.enterElapsed < 40)) {
            st.queueEnd = Math.max(st.queueEnd, now + 70);
          }
          applyEdit(st.prev, nextVal, now);
          st.prev = nextVal;
        }

        renderManuscript(emitChange, allowScrollAdjust, needsSyncMeasure);

        if (changed) {
          wakePenForTyping(true);
          triggerScratch();
        }

        settle(180, Boolean(compactMaxHeightRef.current));
      };

      const syncCaretFromTextarea = (explicitNav = false) => {
        if (st.isComposing || document.activeElement !== ta) return;
        if (!explicitNav && st.pointerDown) return;

        const pos =
          typeof ta.selectionEnd === 'number'
            ? Math.max(0, Math.min(ta.value.length, ta.selectionEnd))
            : ta.value.length;
        const moved = pos !== st.renderedCaretPos;
        const needsWake = explicitNav || (moved && st.penPhase !== 'writing');

        if (moved) {
          st.caretPos = pos;
          renderManuscript(false, false, true);
        } else {
          placeTip(tipElRef.current, false);
        }

        if (needsWake || (moved && st.penPhase === 'writing')) {
          wakePenForTyping(false);
        } else if (st.penPhase !== 'hidden') {
          ensureLoopRunning();
        }
      };

      const handleCompositionStart = () => {
        st.isComposing = true;
        ensurePencilLoopAudio(true);
      };

      const handleCompositionUpdate = () => {
        st.isComposing = true;
        commitManuscriptFromInput(false, true);
      };

      const handleCompositionEnd = () => {
        st.isComposing = false;
        commitManuscriptFromInput(true, true);
      };

      const handleInput = (e: Event) => {
        const ie = e as InputEvent;
        if (st.isComposing || ie?.isComposing) {
          commitManuscriptFromInput(false, true);
          return;
        }
        commitManuscriptFromInput(true, true);
      };

      const handleKeyDownNative = (e: KeyboardEvent) => {
        ensurePencilLoopAudio(true);
        onKeyDownRef.current?.(e as unknown as React.KeyboardEvent<HTMLTextAreaElement>);
      };

      const handleKeyUpCaret = (e: KeyboardEvent) => {
        onKeyUpRef.current?.(e as unknown as React.KeyboardEvent<HTMLTextAreaElement>);
        if (!st.isComposing && NAVIGATION_KEYS.has(e.key)) {
          syncCaretFromTextarea(true);
        }
      };

      const handlePointerDown = (e: PointerEvent) => {
        ensurePencilLoopAudio(true);
        st.pointerDown = { x: e.clientX, y: e.clientY };
      };

      const handleWindowPointerEnd = () => {
        if (st.pointerDown) {
          st.pointerDown = null;
        }
      };

      const handleClick = (e: MouseEvent) => {
        const down = st.pointerDown;
        st.pointerDown = null;
        if (st.isComposing) return;

        const out = outRef.current;
        const isSingleClick =
          e.detail <= 1 &&
          ta.selectionStart === ta.selectionEnd &&
          (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6);

        if (out && isSingleClick) {
          if (!compactMaxHeightRef.current && ta.scrollTop !== 0) {
            ta.scrollTop = 0;
          }
          applyScrollTransforms(compactMaxHeightRef.current ? ta.scrollTop : 0);
          const visualIdx = hitTestCaretIndex(out, ta.value, e.clientX, e.clientY);
          if (visualIdx !== null && visualIdx !== ta.selectionEnd) {
            try {
              ta.setSelectionRange(visualIdx, visualIdx);
            } catch {
              // Ignore if element is not selectable
            }
          }
        }

        syncCaretFromTextarea(true);
      };

      const handleFocus = () => {
        if (!st.pointerDown) {
          syncCaretFromTextarea(false);
        }
      };

      const handleSelectionChange = () => {
        if (!st.isComposing && !st.pointerDown && document.activeElement === ta) {
          syncCaretFromTextarea(false);
        }
      };

      const handleTaScroll = () => {
        if (!compactMaxHeightRef.current) {
          if (ta.scrollTop !== 0) ta.scrollTop = 0;
          applyScrollTransforms(0);
          return;
        }
        applyScrollTransforms(ta.scrollTop);
        schedulePlaceTip(false);
        if (st.penPhase !== 'hidden') {
          ensureLoopRunning();
        }
      };

      const handleBlur = () => {
        st.pointerDown = null;
        if (st.isComposing) {
          st.isComposing = false;
          renderManuscript(true, false, false);
        }
        st.lastKey = 0;
        onBlurRef.current?.();
      };

      const handleVisibilityChange = () => {
        if (document.hidden) {
          if (rafId !== 0) {
            cancelAnimationFrame(rafId);
            rafId = 0;
          }
          silenceAudioImmediately();
        } else {
          ensureLoopRunning();
        }
      };

      const handleWindowUnlock = () => {
        const ctx = ensurePencilLoopAudio(true);
        if (ctx && ctx.state === 'running') {
          window.removeEventListener('pointerdown', handleWindowUnlock, true);
          window.removeEventListener('keydown', handleWindowUnlock, true);
        }
      };

      const onViewportChange = () => settle(120);
      const onAncestorAnim = (e: Event) => {
        const el = e.target;
        if (el instanceof Node && el.contains(root)) settle(60);
      };

      window.addEventListener('pointerdown', handleWindowUnlock, { capture: true, passive: true });
      window.addEventListener('keydown', handleWindowUnlock, { capture: true, passive: true });
      window.addEventListener('pointercancel', handleWindowPointerEnd, { passive: true });

      window.addEventListener('resize', onViewportChange);
      window.addEventListener('orientationchange', onViewportChange);
      window.visualViewport?.addEventListener('resize', onViewportChange);
      document.addEventListener('transitionend', onAncestorAnim, true);
      document.addEventListener('animationend', onAncestorAnim, true);

      ta.addEventListener('compositionstart', handleCompositionStart);
      ta.addEventListener('compositionupdate', handleCompositionUpdate);
      ta.addEventListener('compositionend', handleCompositionEnd);
      ta.addEventListener('input', handleInput);
      ta.addEventListener('keydown', handleKeyDownNative);
      ta.addEventListener('keyup', handleKeyUpCaret);
      ta.addEventListener('pointerdown', handlePointerDown, { passive: true });
      ta.addEventListener('focus', handleFocus);
      ta.addEventListener('click', handleClick);
      ta.addEventListener('scroll', handleTaScroll, { passive: true });
      ta.addEventListener('blur', handleBlur);
      document.addEventListener('selectionchange', handleSelectionChange);
      document.addEventListener('visibilitychange', handleVisibilityChange);

      let ro: ResizeObserver | null = null;
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(() => {
          schedulePlaceTip(false);
        });
        ro.observe(root);
      }

      if (typeof document !== 'undefined' && document.fonts?.ready) {
        void document.fonts.ready.then(() => {
          if (!st.disposed) {
            schedulePlaceTip(false);
          }
        });
      }

      ensureLoopRunning();

      return () => {
        st.disposed = true;
        wakeLoopRef.current = null;
        st.live.forEach(finishStroke);
        if (rafId !== 0) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        if (tipMeasureRafRef.current) {
          cancelAnimationFrame(tipMeasureRafRef.current);
          tipMeasureRafRef.current = 0;
        }
        if (settleT) {
          clearTimeout(settleT);
          settleT = null;
        }
        silenceAudioImmediately();
        if (st.loopSource) {
          try {
            st.loopSource.stop();
            st.loopSource.disconnect();
          } catch {}
          st.loopSource = null;
        }
        if (st.presenceFilter) {
          try {
            st.presenceFilter.disconnect();
          } catch {}
          st.presenceFilter = null;
        }
        if (st.gainNode) {
          try {
            st.gainNode.disconnect();
          } catch {}
          st.gainNode = null;
        }
        if (st.compressorNode) {
          try {
            st.compressorNode.disconnect();
          } catch {}
          st.compressorNode = null;
        }
        st.audioCtx = null;
        st.loopStarting = false;

        window.removeEventListener('pointerdown', handleWindowUnlock, true);
        window.removeEventListener('keydown', handleWindowUnlock, true);
        window.removeEventListener('pointercancel', handleWindowPointerEnd);
        window.removeEventListener('resize', onViewportChange);
        window.removeEventListener('orientationchange', onViewportChange);
        window.visualViewport?.removeEventListener('resize', onViewportChange);
        document.removeEventListener('transitionend', onAncestorAnim, true);
        document.removeEventListener('animationend', onAncestorAnim, true);
        ta.removeEventListener('compositionstart', handleCompositionStart);
        ta.removeEventListener('compositionupdate', handleCompositionUpdate);
        ta.removeEventListener('compositionend', handleCompositionEnd);
        ta.removeEventListener('input', handleInput);
        ta.removeEventListener('keydown', handleKeyDownNative);
        ta.removeEventListener('keyup', handleKeyUpCaret);
        ta.removeEventListener('pointerdown', handlePointerDown);
        ta.removeEventListener('focus', handleFocus);
        ta.removeEventListener('click', handleClick);
        ta.removeEventListener('scroll', handleTaScroll);
        ta.removeEventListener('blur', handleBlur);
        document.removeEventListener('selectionchange', handleSelectionChange);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        if (ro) ro.disconnect();
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [soundSrc, fallbackSoundSrc]);

    useImperativeHandle(
      ref,
      () => ({
        getText: () => taRef.current?.value || '',
        setText: (text: string) => {
          const ta = taRef.current;
          if (!ta) return;
          const nextVal = text || '';
          const st = engineRef.current;
          st.isComposing = false;
          recentEmittedRingRef.current = [nextVal];
          lastEmittedValueRef.current = nextVal;
          ta.value = nextVal;
          st.prev = nextVal;
          resetInk(nextVal.length);
          st.first = true;
          st.caretPos = nextVal.length;
          renderManuscriptRef.current?.(false, false, true);
          wakeLoopRef.current?.();
        },
        setMuted: (m: boolean) => {
          const st = engineRef.current;
          st.muted = Boolean(m);
          if (st.muted) {
            silenceAudioImmediately();
          }
        },
        focus: () => {
          taRef.current?.focus();
        }
      }),
      []
    );

    useEffect(() => {
      const ta = taRef.current;
      if (ta && !compactMaxHeight) {
        ta.scrollTop = 0;
      }
      applyScrollTransforms(compactMaxHeight && ta ? ta.scrollTop : 0);
      snapNextPlaceRef.current = true;
      schedulePlaceTip(Boolean(compactMaxHeight));
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [compactMaxHeight]);

    ensurePencilPaperStyles();

    return (
      <div className={className}>
        <div
          ref={rootRef}
          className={`pp${compactMaxHeight ? ' pp-compact' : ''}`}
          style={
            compactMaxHeight
              ? { height: `${compactMaxHeight}px`, maxHeight: `${compactMaxHeight}px` }
              : undefined
          }
          data-label={issueLabel}
          data-title={headerTitle}
          data-sound={soundSrc}
        >
          <div className="pp-surface" aria-hidden="true">
            <div ref={rulesRef} className="pp-rules" />
            <span className="pp-corner pp-corner-tl" />
            <span className="pp-corner pp-corner-tr" />
            <span className="pp-corner pp-corner-bl" />
            <span className="pp-corner pp-corner-br" />
          </div>

          <div className="pp-no">{issueLabel}</div>
          <div className="pp-head">{headerTitle}</div>
          <div className="pp-scroll">
            <div ref={outRef} className="pp-out" />
          </div>

          <div ref={ghostsRef} className="pp-ghosts" aria-hidden="true" />

          <div ref={penRef} className="pp-pen" aria-hidden="true">
            <div ref={penFxRef} className="pp-pen-fx">
              <div ref={shadowRef} className="pp-pen-shadow" />
              <svg
                ref={svgRef}
                className="pp-pen-svg"
                viewBox="0 0 34 158"
                preserveAspectRatio="xMidYMax meet"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <defs>
                  <linearGradient id={`${uid}-eraser`} x1="8" y1="8" x2="26" y2="8" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#EBC2B7" />
                    <stop offset="32%" stopColor="#DC9A91" />
                    <stop offset="72%" stopColor="#C4786F" />
                    <stop offset="100%" stopColor="#9C5750" />
                  </linearGradient>
                  <linearGradient id={`${uid}-brass`} x1="7.5" y1="24" x2="26.5" y2="24" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#6D4E1A" />
                    <stop offset="22%" stopColor="#D7B25E" />
                    <stop offset="44%" stopColor="#F5E19E" />
                    <stop offset="68%" stopColor="#B88B35" />
                    <stop offset="88%" stopColor="#8A631F" />
                    <stop offset="100%" stopColor="#563B11" />
                  </linearGradient>
                  <linearGradient id={`${uid}-facet-l`} x1="8" y1="78" x2="13.5" y2="78" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#D9A83A" />
                    <stop offset="55%" stopColor="#ECC15C" />
                    <stop offset="100%" stopColor="#DFAD3D" />
                  </linearGradient>
                  <linearGradient id={`${uid}-facet-c`} x1="13.5" y1="78" x2="20.5" y2="78" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#CF9726" />
                    <stop offset="50%" stopColor="#C48B1E" />
                    <stop offset="100%" stopColor="#B37B17" />
                  </linearGradient>
                  <linearGradient id={`${uid}-facet-r`} x1="20.5" y1="78" x2="26" y2="78" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#9E6B15" />
                    <stop offset="65%" stopColor="#85560F" />
                    <stop offset="100%" stopColor="#6A430B" />
                  </linearGradient>
                  <linearGradient id={`${uid}-wood`} x1="9" y1="134" x2="25" y2="134" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#F1DAB8" />
                    <stop offset="38%" stopColor="#E4C193" />
                    <stop offset="75%" stopColor="#C89B67" />
                    <stop offset="100%" stopColor="#9E7345" />
                  </linearGradient>
                  <linearGradient id={`${uid}-lead`} x1="13.5" y1="152" x2="20.5" y2="152" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#686872" />
                    <stop offset="40%" stopColor="#2F2F37" />
                    <stop offset="100%" stopColor="#141418" />
                  </linearGradient>
                </defs>

                <path
                  d="M9 17V7.2C9 4 11.4 2 14.5 2H19.5C22.6 2 25 4 25 7.2V17H9Z"
                  fill={`url(#${uid}-eraser)`}
                  stroke="#3A261E"
                  strokeWidth="0.9"
                />
                <path
                  d="M11.8 5.2C12.8 4.1 14.3 3.7 16 3.7"
                  stroke="#F6DCD5"
                  strokeWidth="1.1"
                  strokeLinecap="round"
                  opacity="0.72"
                />
                <line x1="9.5" y1="14.2" x2="24.5" y2="14.2" stroke="#8E4E48" strokeWidth="0.6" opacity="0.55" />

                <rect
                  x="7.8"
                  y="16.2"
                  width="18.4"
                  height="18.4"
                  rx="1.2"
                  fill={`url(#${uid}-brass)`}
                  stroke="#2B2012"
                  strokeWidth="0.95"
                />
                <rect x="8.3" y="23.6" width="17.4" height="3.2" fill="#9E2422" opacity="0.9" />
                <line x1="8.3" y1="23.6" x2="25.7" y2="23.6" stroke="#531413" strokeWidth="0.55" />
                <line x1="8.3" y1="26.8" x2="25.7" y2="26.8" stroke="#F4DF9B" strokeWidth="0.55" opacity="0.7" />
                <line x1="8.2" y1="19.2" x2="25.8" y2="19.2" stroke="#4D3510" strokeWidth="0.85" />
                <line x1="8.2" y1="20.1" x2="25.8" y2="20.1" stroke="#FAF0BC" strokeWidth="0.6" opacity="0.75" />
                <line x1="8.2" y1="21.5" x2="25.8" y2="21.5" stroke="#4D3510" strokeWidth="0.75" />
                <line x1="8.2" y1="29.4" x2="25.8" y2="29.4" stroke="#4D3510" strokeWidth="0.85" />
                <line x1="8.2" y1="30.3" x2="25.8" y2="30.3" stroke="#FAF0BC" strokeWidth="0.6" opacity="0.75" />
                <line x1="8.2" y1="32.2" x2="25.8" y2="32.2" stroke="#4D3510" strokeWidth="0.8" />
                <circle cx="12.2" cy="17.7" r="0.65" fill="#4D3510" opacity="0.65" />
                <circle cx="17" cy="17.7" r="0.65" fill="#4D3510" opacity="0.65" />
                <circle cx="21.8" cy="17.7" r="0.65" fill="#4D3510" opacity="0.65" />

                <path d="M8 34.6H13.5V122.4Q10.75 125.2 8 122.4Z" fill={`url(#${uid}-facet-l)`} />
                <path d="M13.5 34.6H20.5V122.4Q17 125.8 13.5 122.4Z" fill={`url(#${uid}-facet-c)`} />
                <path d="M20.5 34.6H26V122.4Q23.25 125.2 20.5 122.4Z" fill={`url(#${uid}-facet-r)`} />

                <line x1="13.5" y1="35" x2="13.5" y2="122.5" stroke="#F8E194" strokeWidth="0.7" opacity="0.78" />
                <line x1="20.5" y1="35" x2="20.5" y2="122.5" stroke="#6B460C" strokeWidth="0.75" opacity="0.72" />
                <line x1="9.6" y1="36" x2="9.6" y2="120" stroke="#FFF2BE" strokeWidth="0.55" opacity="0.45" />

                <g transform="translate(17 77) rotate(-90)">
                  <text
                    x="0"
                    y="1.6"
                    textAnchor="middle"
                    fill="#F7E29C"
                    opacity="0.45"
                    fontFamily="'Playfair Display', Georgia, serif"
                    fontWeight="700"
                    fontSize="4.2"
                    letterSpacing="1.25"
                  >
                    MASTER • HB
                  </text>
                  <text
                    x="-0.3"
                    y="1.3"
                    textAnchor="middle"
                    fill="#5A3A09"
                    opacity="0.72"
                    fontFamily="'Playfair Display', Georgia, serif"
                    fontWeight="700"
                    fontSize="4.2"
                    letterSpacing="1.25"
                  >
                    MASTER • HB
                  </text>
                </g>

                <path d="M8 34.6H26V122.4" stroke="#2B2115" strokeWidth="0.9" fill="none" />
                <line x1="8" y1="34.6" x2="8" y2="122.4" stroke="#2B2115" strokeWidth="0.9" />

                <path
                  d="M8 122.2Q10.75 125.4 13.5 122.2Q17 125.9 20.5 122.2Q23.25 125.4 26 122.2L19.9 145.6L14.1 145.6Z"
                  fill={`url(#${uid}-wood)`}
                  stroke="#2B2115"
                  strokeWidth="0.85"
                  strokeLinejoin="round"
                />
                <line x1="11.8" y1="125.5" x2="15.2" y2="144.8" stroke="#B68A57" strokeWidth="0.45" opacity="0.65" />
                <line x1="16.2" y1="126.2" x2="16.8" y2="145" stroke="#B68A57" strokeWidth="0.45" opacity="0.55" />
                <line x1="21.2" y1="125.5" x2="18.6" y2="144.8" stroke="#8E6538" strokeWidth="0.5" opacity="0.6" />
                <line x1="9.6" y1="124.2" x2="14.7" y2="144.8" stroke="#FAF0DA" strokeWidth="0.6" opacity="0.55" />

                <path
                  d="M14.1 145.4Q17 146.5 19.9 145.4L17 158Z"
                  fill={`url(#${uid}-lead)`}
                  stroke="#181614"
                  strokeWidth="0.7"
                  strokeLinejoin="round"
                />
                <line x1="15.3" y1="146.4" x2="16.8" y2="155.4" stroke="#9B9BA6" strokeWidth="0.55" opacity="0.55" />
              </svg>
            </div>
          </div>

          <div
            className="pp-ink"
            aria-hidden="true"
            style={{ pointerEvents: 'auto', zIndex: 7, cursor: 'default' }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              onInkwellClick?.();
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('me:toggle-kb-stage-sound'));
              }
            }}
          >
            <svg viewBox="0 0 48 58" fill="none" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id={`${uid}-ink-cap`} x1="15" y1="10" x2="33" y2="10" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#6F501C" />
                  <stop offset="35%" stopColor="#E6C774" />
                  <stop offset="70%" stopColor="#AF8230" />
                  <stop offset="100%" stopColor="#583E12" />
                </linearGradient>
                <linearGradient id={`${uid}-ink-liquid`} x1="9" y1="24" x2="39" y2="50" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#3B3A44" />
                  <stop offset="55%" stopColor="#232229" />
                  <stop offset="100%" stopColor="#141318" />
                </linearGradient>
                <clipPath id={`${uid}-ink-chamber`}>
                  <path d="M9.5 24.5C9.5 22.8 11 21.5 13 21.5H35C37 21.5 38.5 22.8 38.5 24.5V46.5C38.5 48.4 37 49.8 35 49.8H13C11 49.8 9.5 48.4 9.5 46.5V24.5Z" />
                </clipPath>
              </defs>

              <ellipse cx="24.5" cy="52.6" rx="17" ry="3.2" fill="#2B2418" opacity="0.16" />

              <rect
                x="15.5"
                y="6"
                width="17"
                height="8.5"
                rx="1.6"
                fill={`url(#${uid}-ink-cap)`}
                stroke="#2B2418"
                strokeWidth="1.25"
              />
              <path
                d="M18.5 7V13.5M21.2 7V13.5M24 7V13.5M26.8 7V13.5M29.5 7V13.5"
                stroke="#4D3510"
                strokeWidth="0.7"
                opacity="0.65"
              />
              <rect
                x="17"
                y="14.5"
                width="14"
                height="5.2"
                rx="1"
                fill="#EFE5CE"
                stroke="#2B2418"
                strokeWidth="1.2"
              />
              <line x1="17.8" y1="17.2" x2="30.2" y2="17.2" stroke="#9E8D71" strokeWidth="0.75" />

              <path
                d="M8 24.2C8 21.6 10 19.7 12.6 19.7H35.4C38 19.7 40 21.6 40 24.2V46.8C40 49.6 37.8 51.5 35 51.5H13C10.2 51.5 8 49.6 8 46.8V24.2Z"
                fill="#F4ECDA"
                fillOpacity="0.88"
                stroke="#2B2418"
                strokeWidth="1.4"
              />

              <g clipPath={`url(#${uid}-ink-chamber)`}>
                <rect
                  ref={inkRectRef}
                  x="8.5"
                  y="25"
                  width="31"
                  height="24"
                  fill={`url(#${uid}-ink-liquid)`}
                />
                <ellipse
                  ref={inkMeniscusRef}
                  cx="24"
                  cy="25"
                  rx="14.5"
                  ry="1.5"
                  fill="#5C5A68"
                  opacity="0.65"
                />
              </g>

              <path
                d="M11.2 23.2V46.2"
                stroke="#FFFDF7"
                strokeWidth="1.6"
                strokeLinecap="round"
                opacity="0.72"
              />
              <path
                d="M36.8 23.8V46"
                stroke="#8F7E64"
                strokeWidth="1"
                strokeLinecap="round"
                opacity="0.38"
              />

              <rect
                x="15.2"
                y="31.5"
                width="17.6"
                height="11.2"
                rx="1"
                fill="#FBF6E8"
                stroke="#2B2418"
                strokeWidth="1"
              />
              <rect
                x="16.6"
                y="32.9"
                width="14.8"
                height="8.4"
                fill="none"
                stroke="#9E2422"
                strokeWidth="0.55"
                opacity="0.7"
              />
              <text
                x="24"
                y="39.2"
                textAnchor="middle"
                fill="#2B2418"
                fontFamily="'Playfair Display', Georgia, serif"
                fontWeight="800"
                fontSize="6.4"
                letterSpacing="0.8"
              >
                INK
              </text>
            </svg>
          </div>

          <textarea
            ref={taRef}
            className="pp-ta"
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            aria-label={headerTitle}
          />
        </div>
      </div>
    );
  }
);

PencilPaperBase.displayName = 'PencilPaper';
export const PencilPaper = React.memo(PencilPaperBase);
export default PencilPaper;