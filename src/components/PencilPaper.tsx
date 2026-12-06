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

const DRY_DURATION_MS = 220;
const PENCIL_GAIN_BOOST = 3.2; // Crisp graphite presence via continuous looping source + GainNode + DynamicsCompressorNode
const REST_TILT_DEG = 39; // Natural drafting pencil angle (35–45°)

// =========================================================================
// THAM SỐ ANIMATION CÂY BÚT (chỉnh tay trực tiếp tại đây)
// =========================================================================
const PEN_ENTER_MS = 260; // pha hạ bút (lần gõ đầu hoặc gõ lại sau khi nghỉ)
const PEN_LEAVE_MS = 320; // pha mờ dần khi rời giấy
const PEN_IDLE_LIFT_MS = 1400; // chờ không có phím trước khi nhấc bút & mờ dần
const PEN_TILT_MAX_DEG = 4; // góc nghiêng tối đa (±deg) theo vận tốc ngang
const PEN_PRESS_PX = 1.5; // biên độ ấn nhẹ xuống giấy mỗi ký tự (px)
const PEN_LINE_LIFT_PX = 6; // độ nhấc bút khi xuống dòng / tự wrap (px)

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

// Shared caches so /pencil.mp3 is fetched & decoded at most once across mounts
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

function updateBornTimestamps(
  prevText: string,
  nextText: string,
  prevBorn: number[],
  now: number
): number[] {
  if (nextText.length === 0) return [];
  if (prevBorn.length !== prevText.length) {
    return new Array<number>(nextText.length).fill(now - DRY_DURATION_MS - 100);
  }

  let prefix = 0;
  const minLen = Math.min(prevText.length, nextText.length);
  while (prefix < minLen && prevText[prefix] === nextText[prefix]) {
    prefix++;
  }

  let suffix = 0;
  while (
    suffix < minLen - prefix &&
    prevText[prevText.length - 1 - suffix] === nextText[nextText.length - 1 - suffix]
  ) {
    suffix++;
  }

  const insertedLen = nextText.length - prefix - suffix;
  const nextBorn = new Array<number>(nextText.length);

  for (let i = 0; i < prefix; i++) {
    nextBorn[i] = prevBorn[i];
  }
  for (let i = 0; i < insertedLen; i++) {
    nextBorn[prefix + i] = now;
  }
  for (let i = 0; i < suffix; i++) {
    nextBorn[prefix + insertedLen + i] = prevBorn[prevText.length - suffix + i];
  }

  return nextBorn;
}

const PENCIL_PAPER_STYLES = `
/* ===== PENCIL PAPER COMPONENT : VINTAGE EDITORIAL MANUSCRIPT ===== */
.pp{
  position:relative;
  min-height:440px;
  background:#fbf6e8;
  border:1.5px solid #2b2418;
  box-shadow:4px 4px 0 #2b2418;
  overflow:visible;
}
.pp.pp-compact{
  min-height:0;
}
.pp-scroll{
  position:relative;
  min-height:440px;
}
.pp.pp-compact .pp-scroll{
  min-height:0;
  height:100%;
  overflow:hidden;
}
.pp-surface{
  position:absolute;
  inset:0;
  overflow:hidden;
  pointer-events:none;
  z-index:0;
  background-color:#fbf6e8;
  background-image:radial-gradient(ellipse at 50% 42%, transparent 58%, rgba(132,102,58,0.09) 100%);
}
.pp-rules{
  position:absolute;
  left:0;
  right:0;
  top:18px;
  height:calc(100% + 72px);
  pointer-events:none;
  background-image:repeating-linear-gradient(to bottom, transparent 0 35px, #d8ccb0 35px 36px);
  will-change:transform;
}
.pp.pp-compact .pp-rules{
  top:6px;
}
.pp-surface::before{
  content:"";
  position:absolute;
  left:62px;
  top:0;
  bottom:0;
  width:2px;
  background:#c84650;
  opacity:0.72;
  z-index:1;
}
.pp-surface::after{
  content:"";
  position:absolute;
  left:66px;
  top:0;
  bottom:0;
  width:1px;
  background:#c84650;
  opacity:0.28;
  z-index:1;
}
.pp-corner{
  position:absolute;
  width:10px;
  height:10px;
  pointer-events:none;
  border-color:#9e8d71;
  opacity:0.65;
  z-index:2;
}
.pp-corner-tl{top:6px;left:6px;border-top:1px solid #9e8d71;border-left:1px solid #9e8d71;}
.pp-corner-tr{top:6px;right:6px;border-top:1px solid #9e8d71;border-right:1px solid #9e8d71;}
.pp-corner-bl{bottom:6px;left:6px;border-bottom:1px solid #9e8d71;border-left:1px solid #9e8d71;}
.pp-corner-br{bottom:6px;right:6px;border-bottom:1px solid #9e8d71;border-right:1px solid #9e8d71;}
.pp-no{
  position:absolute;
  right:16px;
  top:11px;
  z-index:2;
  font:700 10.5px 'JetBrains Mono',ui-monospace,monospace;
  letter-spacing:0.08em;
  color:#8a7659;
  background:rgba(251,246,232,0.85);
  border:1px solid #b5a383;
  box-shadow:inset 0 0 0 1px rgba(181,163,131,0.35);
  padding:2px 7px;
  transform:rotate(2deg);
  pointer-events:none;
  user-select:none;
}
.pp-head{
  position:absolute;
  left:78px;
  top:13px;
  z-index:2;
  font:italic 600 13px 'Playfair Display',Georgia,serif;
  letter-spacing:0.02em;
  color:#8f7e64;
  pointer-events:none;
  user-select:none;
}
.pp-out{
  position:relative;
  z-index:2;
  padding:54px 28px 66px 78px;
  font:600 25px/36px 'Caveat',cursive;
  white-space:pre-wrap;
  overflow-wrap:break-word;
  word-break:break-word;
  box-sizing:border-box;
  min-height:440px;
  margin-top:-1px;
  color:#383840;
  pointer-events:none;
  user-select:none;
}
.pp.pp-compact .pp-out{
  min-height:100%;
  padding:42px 26px 48px 74px;
  will-change:transform;
}
.pp-out span.c-fresh{
  display:inline;
  color:#1d1d24;
  animation:pp-ink-fade 160ms ease-out both;
}
@keyframes pp-ink-fade{
  from{opacity:0.38}
  to{opacity:1}
}
.pp-out .ph{color:#b4a588;font-weight:500}
.pp-tip{display:inline;font-style:normal;letter-spacing:0;pointer-events:none}
/* Unclipped floating pencil anchor (ONLY translate3d(X, Y, 0) to track text caret) */
.pp-pen{
  position:absolute;
  left:0;
  top:0;
  width:0;
  height:0;
  z-index:20;
  pointer-events:none;
  overflow:visible;
  will-change:transform;
}
/* Inner FX layer pivoting at exact graphite tip (0, 0 == SVG 17, 158) */
.pp-pen-fx{
  position:absolute;
  left:0;
  top:0;
  width:0;
  height:0;
  transform-origin:0 0;
  pointer-events:none;
  overflow:visible;
  opacity:0;
  will-change:transform,opacity;
}
.pp-pen-shadow{
  position:absolute;
  left:-4px;
  top:-5px;
  width:96px;
  height:14px;
  transform-origin:5px 50%;
  border-radius:999px;
  background:radial-gradient(ellipse at 14% 50%, rgba(35,26,15,0.32) 0%, rgba(35,26,15,0.14) 44%, rgba(35,26,15,0) 78%);
  pointer-events:none;
  will-change:transform,opacity;
}
.pp-pen-svg{
  position:absolute;
  left:-15px;
  bottom:0;
  width:30px;
  height:142px;
  overflow:visible;
  transform-origin:15px 100%;
  pointer-events:none;
  will-change:transform;
}
.pp-ink{
  position:absolute;
  right:14px;
  bottom:12px;
  width:42px;
  height:52px;
  z-index:2;
  pointer-events:none;
  user-select:none;
  touch-action:manipulation;
  -webkit-tap-highlight-color:transparent;
}
.pp-ink svg{
  width:100%;
  height:100%;
  display:block;
  overflow:visible;
}
.pp-ta{
  position:absolute;
  inset:0;
  width:100%;
  height:100%;
  opacity:0;
  z-index:5;
  resize:none;
  border:0;
  cursor:text;
  padding:54px 28px 66px 78px;
  font:600 25px/36px 'Caveat',cursive;
  overflow:hidden;
  box-sizing:border-box;
  background:transparent;
  outline:none;
  -webkit-tap-highlight-color:transparent;
  touch-action:manipulation;
}
.pp.pp-compact .pp-ta{
  padding:42px 26px 48px 74px;
  overflow-y:auto;
  overscroll-behavior:contain;
  scrollbar-width:none;
  -ms-overflow-style:none;
}
.pp.pp-compact .pp-ta::-webkit-scrollbar{
  display:none;
}
@media (prefers-reduced-motion:reduce){
  .pp-out span.c-fresh{animation:none}
}
`;

let pencilStylesInjected = false;
function ensurePencilPaperStyles(): void {
  if (pencilStylesInjected || typeof document === 'undefined') return;
  pencilStylesInjected = true;
  if (document.getElementById('me-pencil-paper-styles')) return;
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

    // Controlled/uncontrolled lock so delayed debounced parent state echoes never reset cursor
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
    const renderManuscriptRef = useRef<((emitChange: boolean, allowScrollAdjust?: boolean) => void) | null>(null);

    const engineRef = useRef({
      born: [] as number[],
      tx: 78,
      ty: 82,
      px: 78,
      py: 82,
      first: true,
      // Pen FX animation state (isolated inside .pp-pen-fx; .pp-pen stays pure translate3d(X, Y, 0))
      penPhase: 'hidden' as 'hidden' | 'entering' | 'writing' | 'leaving',
      enterElapsed: 0,
      leaveElapsed: 0,
      lineLift: 0,
      pressPos: 0,
      pressVel: 0,
      dynTilt: 0,
      dynTiltVel: 0,
      strokeAmp: 0,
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
      // Continuous looping Web Audio graph (0 createBufferSource per keystroke)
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
      const penFx = penFxRef.current;
      const svg = svgRef.current;
      const shadow = shadowRef.current;
      const st = engineRef.current;
      if (pen) {
        pen.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
      }
      if (penFx) {
        if (st.penPhase === 'hidden') {
          penFx.style.opacity = '0';
          penFx.style.transform = st.reducedMotion
            ? 'translate3d(0,0,0)'
            : 'translate3d(14.00px,-18.00px,0) rotate(12.00deg) scale(0.920)';
        }
      }
      if (svg) {
        svg.style.transform = `translate3d(0,0,0) rotate(${REST_TILT_DEG.toFixed(2)}deg)`;
      }
      if (shadow) {
        shadow.style.transform = 'translate3d(0px,0px,0) rotate(-14deg) scale(1,1)';
        shadow.style.opacity = '0.88';
      }
    };

    /**
     * Strict Read-Then-Write in-flow tip measurement.
     * NEVER runs inside the physics rAF loop.
     */
    const placeTip = (tipEl?: Element | null, allowScrollAdjust = false) => {
      const root = rootRef.current;
      const out = outRef.current;
      const ta = taRef.current;
      if (!root || !out) return;
      const tip = tipEl || tipElRef.current || out.querySelector('.pp-tip');
      if (!tip || !tip.isConnected) return;

      // Phase 1: Batch DOM layout reads first
      const b = root.getBoundingClientRect();
      if (b.width === 0) return;
      const a = tip.getBoundingClientRect();
      const maxH = compactMaxHeightRef.current;
      const prevScrollTop = maxH && ta ? ta.scrollTop : 0;

      // Phase 2: Compute compact scroll adjustment arithmetically without forcing a second layout read
      let nextScrollTop = prevScrollTop;
      let deltaScroll = 0;
      if (allowScrollAdjust && maxH && ta) {
        const relBottom = a.bottom - b.top;
        const relTop = a.top - b.top;
        if (relBottom > maxH - 24) {
          deltaScroll = relBottom - (maxH - 34);
          nextScrollTop = prevScrollTop + deltaScroll;
          ta.scrollTop = nextScrollTop;
        } else if (relTop < 32 && prevScrollTop > 0) {
          const desired = Math.max(0, prevScrollTop - (36 - relTop));
          deltaScroll = desired - prevScrollTop;
          nextScrollTop = desired;
          ta.scrollTop = nextScrollTop;
        }
      }
      applyScrollTransforms(nextScrollTop);

      const st = engineRef.current;
      const prevTx = st.tx;
      const prevTy = st.ty;
      const newTx = a.left - b.left;
      const rawTy = a.bottom - deltaScroll - b.top - 3;
      const newTy = maxH ? Math.max(28, Math.min(maxH - 14, rawTy)) : rawTy;

      st.tx = newTx;
      st.ty = newTy;

      if (st.first) {
        st.px = newTx;
        st.py = newTy;
        st.lineLift = 0;
        st.first = false;
        applyImmediateRestTransform(newTx, newTy);
      } else if (!st.reducedMotion) {
        // Nhấc nhẹ PEN_LINE_LIFT_PX khi xuống dòng (Enter hoặc tự wrap) rồi lướt sang đầu dòng mới
        const wrappedOrNewline =
          newTy - prevTy >= 14 || (prevTx - newTx > 36 && Math.abs(newTy - prevTy) >= 12);
        if (wrappedOrNewline) {
          st.lineLift = PEN_LINE_LIFT_PX;
        }
      }
    };

    const schedulePlaceTip = (allowScrollAdjust = false) => {
      if (tipMeasureRafRef.current) {
        if (!allowScrollAdjust) return;
        cancelAnimationFrame(tipMeasureRafRef.current);
      }
      tipMeasureRafRef.current = requestAnimationFrame(() => {
        tipMeasureRafRef.current = 0;
        const ta = taRef.current;
        applyScrollTransforms(compactMaxHeightRef.current && ta ? ta.scrollTop : 0);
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

    /**
     * Initializes the continuous looping /pencil.mp3 Web Audio graph ONCE.
     * Modulated solely via GainNode so createBufferSource is NEVER called per keystroke.
     */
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
     * Renders manuscript overlay in-flow with <i class="pp-tip"> at exact caretPos.
     * Coalesces all dried text into 1–2 plain TextNodes and wraps at most recent <=220ms chars.
     */
    const renderManuscript = (emitChange: boolean, allowScrollAdjust = false) => {
      const ta = taRef.current;
      const out = outRef.current;
      if (!ta || !out) return;

      const st = engineRef.current;
      const v = ta.value;
      const now = performance.now();

      if (st.born.length !== v.length) {
        st.born = updateBornTimestamps(st.prev, v, st.born, now);
      }

      const frag = document.createDocumentFragment();
      let tipEl: HTMLElement | null = null;

      if (!v) {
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
            : v.length;

        // Only check recent tail for fresh ink spans (bounded O(1) span creation even on huge texts)
        const freshCheckStart = Math.max(0, caretPos - 16);
        const freshCheckEnd = Math.min(v.length, caretPos + 4);

        const appendSlice = (start: number, end: number) => {
          if (start >= end) return;
          let plainBuf = '';
          const flushPlain = () => {
            if (plainBuf.length > 0) {
              frag.appendChild(document.createTextNode(plainBuf));
              plainBuf = '';
            }
          };

          for (let i = start; i < end; i++) {
            const isRecentZone = i >= freshCheckStart && i < freshCheckEnd;
            const age = isRecentZone ? now - (st.born[i] ?? 0) : DRY_DURATION_MS + 1;
            if (!st.reducedMotion && age < DRY_DURATION_MS) {
              flushPlain();
              const span = document.createElement('span');
              span.className = 'c-fresh';
              if (age > 16) {
                span.style.animationDelay = `${-Math.round(age)}ms`;
              }
              span.textContent = v[i];
              frag.appendChild(span);
            } else {
              plainBuf += v[i];
            }
          }
          flushPlain();
        };

        appendSlice(0, caretPos);

        tipEl = document.createElement('i');
        tipEl.className = 'pp-tip';
        tipEl.textContent = '\u200B';
        frag.appendChild(tipEl);

        appendSlice(caretPos, v.length);
      }

      out.textContent = '';
      out.appendChild(frag);
      tipElRef.current = tipEl;

      if (st.first) {
        applyScrollTransforms(compactMaxHeightRef.current ? ta.scrollTop : 0);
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

    // Controlled value sync guard: ignores delayed parent debounce echoes, applies genuine external resets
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

      // If user is actively typing ahead while an older prefix transition commits, never clobber user text
      if (document.activeElement === ta && value.length > 0 && ta.value.startsWith(value)) {
        return;
      }

      recentEmittedRingRef.current = [value];
      lastEmittedValueRef.current = value;
      ta.value = value;
      st.prev = value;
      st.born = new Array<number>(value.length).fill(performance.now() - DRY_DURATION_MS - 1000);
      renderManuscriptRef.current?.(false, false);
      wakeLoopRef.current?.();
    }, [value]);

    // Main lifecycle: pre-fetch /pencil.mp3 bytes, dt-based rAF loop, IME-safe listeners, full cleanup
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
      st.lineLift = 0;
      st.pressPos = 0;
      st.pressVel = 0;
      st.dynTilt = 0;
      st.dynTiltVel = 0;
      st.reducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      // Pre-fetch /pencil.mp3 ArrayBuffer immediately (no AudioContext needed before gesture)
      void fetchPencilBytes(soundSrc, fallbackSoundSrc);

      // If shared AudioContext already exists from an earlier gesture, warm loop graph right away
      if (getSharedStudioAudioContextIfReady()) {
        ensurePencilLoopAudio(false);
      }

      // Seed initial text as already dried
      const startVal = value !== undefined ? value : initialValue || '';
      recentEmittedRingRef.current = [startVal];
      lastEmittedValueRef.current = startVal;
      ta.value = startVal;
      st.prev = startVal;
      st.born = new Array<number>(startVal.length).fill(
        performance.now() - DRY_DURATION_MS - 1000
      );

      renderManuscript(false, false);

      let rafId = 0;
      let lastFrameTime = performance.now();

      const loop = (frameNow: number) => {
        if (st.disposed || document.hidden) {
          rafId = 0;
          return;
        }

        const now = frameNow || performance.now();
        const dt = Math.min(0.032, Math.max(0.001, (now - lastFrameTime) / 1000));
        lastFrameTime = now;

        const prevPx = st.px;
        const dx = st.tx - st.px;
        const dy = st.ty - st.py;

        if (st.reducedMotion) {
          st.px = st.tx;
          st.py = st.ty;
          st.lineLift = 0;
          st.pressPos = 0;
          st.pressVel = 0;
          st.dynTilt = 0;
          st.dynTiltVel = 0;
          st.strokeAmp = 0;
        } else {
          // Lướt êm sang đầu dòng mới (chậm nhẹ khi đang lineLift, bám nhanh khi gõ cùng dòng)
          const posSpeed = st.lineLift > 0.5 ? 22 : 30;
          const alphaPos = 1 - Math.exp(-posSpeed * dt);
          if (Math.hypot(dx, dy) > 420) {
            st.px += dx * 0.55;
            st.py += dy * 0.55;
          } else {
            st.px += dx * alphaPos;
            st.py += dy * alphaPos;
          }

          // Hạ dần độ nhấc khi xuống dòng
          const alphaLineLift = 1 - Math.exp(-9.5 * dt);
          st.lineLift += (0 - st.lineLift) * alphaLineLift;
          if (st.lineLift < 0.04) st.lineLift = 0;

          // Lò xo nghiêng theo vận tốc ngang (tối đa ±PEN_TILT_MAX_DEG)
          const vx = (st.px - prevPx) / dt;
          const targetDynTilt = Math.max(
            -PEN_TILT_MAX_DEG,
            Math.min(PEN_TILT_MAX_DEG, vx * 0.012)
          );
          const tiltK = 220;
          const tiltD = 2 * 0.78 * Math.sqrt(tiltK);
          const tiltAcc = -tiltK * (st.dynTilt - targetDynTilt) - tiltD * st.dynTiltVel;
          st.dynTiltVel += tiltAcc * dt;
          st.dynTilt += st.dynTiltVel * dt;

          // Lò xo ấn nhẹ PEN_PRESS_PX mỗi ký tự rồi nảy lại
          const pressK = 500;
          const pressD = 2 * 0.68 * Math.sqrt(pressK);
          const pressAcc = -pressK * st.pressPos - pressD * st.pressVel;
          st.pressVel += pressAcc * dt;
          st.pressPos = Math.max(-0.35, Math.min(PEN_PRESS_PX, st.pressPos + st.pressVel * dt));

          const activeWriting = now - st.lastKey <= 250;
          const targetStrokeAmp = activeWriting ? (st.rub ? 1.5 : 0.85) : 0;
          const alphaStroke = 1 - Math.exp(-18 * dt);
          st.strokeAmp += (targetStrokeAmp - st.strokeAmp) * alphaStroke;
        }

        // Chuyển pha FX: hidden -> entering -> writing -> leaving -> hidden
        let fxX = 0;
        let fxY = 0;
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
            const opU = Math.min(1, u / 0.85);
            fxOpacity = 1 - (1 - opU) * (1 - opU);
            fxX = 14 * (1 - e);
            fxY = -18 * (1 - e) + st.pressPos - st.lineLift;
            fxRot = 12 * (1 - e);
            fxScale = 0.92 + 0.08 * e;
            if (u >= 1) {
              st.penPhase = 'writing';
              fxX = 0;
              fxY = st.pressPos - st.lineLift;
              fxRot = 0;
              fxScale = 1;
              fxOpacity = 1;
            }
          }
        } else if (st.penPhase === 'writing') {
          if (now - st.lastKey >= PEN_IDLE_LIFT_MS) {
            if (st.reducedMotion) {
              st.penPhase = 'hidden';
              fxOpacity = 0;
            } else {
              st.penPhase = 'leaving';
              st.leaveElapsed = 0;
              fxY = st.pressPos - st.lineLift;
              fxOpacity = 1;
            }
          } else {
            fxY = st.pressPos - st.lineLift;
            fxOpacity = 1;
          }
        } else if (st.penPhase === 'leaving') {
          st.leaveElapsed += dt * 1000;
          const u = Math.min(1, st.leaveElapsed / PEN_LEAVE_MS);
          const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
          fxY = -8 * e - st.lineLift;
          fxRot = 6 * e;
          fxScale = 1 - 0.04 * e;
          fxOpacity = Math.max(0, 1 - e);
          if (u >= 1) {
            st.penPhase = 'hidden';
            fxOpacity = 0;
          }
        }

        const rawWave = Math.sin(now * 0.046) * 0.62 + Math.cos(now * 0.029) * 0.34;
        const j = st.reducedMotion ? 0 : rawWave * st.strokeAmp;

        // 1. .pp-pen: CHỈ ghi translate3d(X, Y, 0) để bám sát chữ (không gắn animation lên đây)
        pen.style.transform = `translate3d(${st.px.toFixed(2)}px,${st.py.toFixed(2)}px,0)`;

        // 2. .pp-pen-fx: toàn bộ pha hạ bút / ấn ký tự / nhấc dòng / nhấc nghỉ + mờ dần
        penFx.style.transform = `translate3d(${fxX.toFixed(2)}px,${fxY.toFixed(2)}px,0) rotate(${fxRot.toFixed(2)}deg) scale(${fxScale.toFixed(3)})`;
        penFx.style.opacity = fxOpacity.toFixed(3);

        // 3. .pp-pen-svg: góc nghiêng chuẩn + nghiêng động theo vận tốc ngang + rung nét nhẹ
        const svgDeg = REST_TILT_DEG + st.dynTilt + j * 0.65;
        svg.style.transform = `translate3d(0,0,0) rotate(${svgDeg.toFixed(2)}deg)`;

        if (shadow) {
          const totalLift = Math.max(0, -fxY);
          const shadowDx = totalLift * 0.52;
          const shadowDy = totalLift * 1.1;
          const shadowScaleX = 1 + totalLift * 0.014;
          const shadowScaleY = 1 + totalLift * 0.016;
          const shadowOpacity = Math.max(0.24, 0.88 - totalLift * 0.028);
          shadow.style.transform = `translate3d(${shadowDx.toFixed(2)}px,${shadowDy.toFixed(
            2
          )}px,0) rotate(-14deg) scale(${shadowScaleX.toFixed(3)},${shadowScaleY.toFixed(3)})`;
          shadow.style.opacity = shadowOpacity.toFixed(2);
        }

        const posSettled = Math.abs(st.tx - st.px) < 0.05 && Math.abs(st.ty - st.py) < 0.05;
        const fxSettled =
          st.penPhase === 'hidden' &&
          posSettled &&
          st.lineLift < 0.04 &&
          Math.abs(st.pressPos) < 0.02 &&
          Math.abs(st.dynTilt) < 0.04;

        if (fxSettled) {
          st.px = st.tx;
          st.py = st.ty;
          st.lineLift = 0;
          st.pressPos = 0;
          st.pressVel = 0;
          st.dynTilt = 0;
          st.dynTiltVel = 0;
          pen.style.transform = `translate3d(${st.tx.toFixed(2)}px,${st.ty.toFixed(2)}px,0)`;
          penFx.style.opacity = '0';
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
        if (st.penPhase === 'hidden') {
          st.penPhase = 'entering';
          st.enterElapsed = 0;
        } else if (st.penPhase === 'leaving') {
          const leaveProg = Math.min(1, st.leaveElapsed / PEN_LEAVE_MS);
          st.penPhase = 'entering';
          st.enterElapsed = Math.max(0, (1 - leaveProg) * PEN_ENTER_MS * 0.45);
        }
        if (withPressImpulse && !st.reducedMotion) {
          st.pressVel = Math.min(48, Math.max(24, st.pressVel + 34));
        }
        ensureLoopRunning();
      };

      const commitManuscriptFromInput = (emitChange: boolean, allowScrollAdjust: boolean) => {
        const now = performance.now();
        const nextVal = ta.value;
        st.rub = nextVal.length < st.prev.length;
        st.born = updateBornTimestamps(st.prev, nextVal, st.born, now);
        st.prev = nextVal;
        wakePenForTyping(true);
        renderManuscript(emitChange, allowScrollAdjust);
        triggerScratch();
      };

      const handleCompositionStart = () => {
        st.isComposing = true;
        ensurePencilLoopAudio(true);
      };

      const handleCompositionUpdate = () => {
        st.isComposing = true;
        // Track preedit smoothly in overlay without ever mutating ta.value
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
        if (
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey &&
          !/^(Shift|Control|Alt|Meta|CapsLock|Tab|Escape)$/.test(e.key)
        ) {
          wakePenForTyping(false);
        }
        onKeyDownRef.current?.(e as unknown as React.KeyboardEvent<HTMLTextAreaElement>);
      };

      const handleKeyUpCaret = (e: KeyboardEvent) => {
        onKeyUpRef.current?.(e as unknown as React.KeyboardEvent<HTMLTextAreaElement>);
        if (!st.isComposing && NAVIGATION_KEYS.has(e.key)) {
          renderManuscript(false, false);
          ensureLoopRunning();
        }
      };

      const handlePointerGesture = () => {
        ensurePencilLoopAudio(true);
      };

      const handleCaretMove = () => {
        if (st.isComposing) return;
        renderManuscript(false, false);
        ensureLoopRunning();
      };

      const handleSelectionChange = () => {
        if (!st.isComposing && document.activeElement === ta) {
          schedulePlaceTip(false);
        }
      };

      const handleTaScroll = () => {
        const scrollTop = compactMaxHeightRef.current ? ta.scrollTop : 0;
        applyScrollTransforms(scrollTop);
        schedulePlaceTip(false);
        ensureLoopRunning();
      };

      const handleBlur = () => {
        if (st.isComposing) {
          st.isComposing = false;
          renderManuscript(true, false);
        }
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

      // Unlock AudioContext on first gesture anywhere on window while mounted
      const handleWindowUnlock = () => {
        const ctx = ensurePencilLoopAudio(true);
        if (ctx && ctx.state === 'running') {
          window.removeEventListener('pointerdown', handleWindowUnlock, true);
          window.removeEventListener('keydown', handleWindowUnlock, true);
        }
      };

      window.addEventListener('pointerdown', handleWindowUnlock, { capture: true, passive: true });
      window.addEventListener('keydown', handleWindowUnlock, { capture: true, passive: true });

      ta.addEventListener('compositionstart', handleCompositionStart);
      ta.addEventListener('compositionupdate', handleCompositionUpdate);
      ta.addEventListener('compositionend', handleCompositionEnd);
      ta.addEventListener('input', handleInput);
      ta.addEventListener('keydown', handleKeyDownNative);
      ta.addEventListener('keyup', handleKeyUpCaret);
      ta.addEventListener('pointerdown', handlePointerGesture, { passive: true });
      ta.addEventListener('click', handleCaretMove);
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
        if (rafId !== 0) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        if (tipMeasureRafRef.current) {
          cancelAnimationFrame(tipMeasureRafRef.current);
          tipMeasureRafRef.current = 0;
        }
        silenceAudioImmediately();
        if (st.loopSource) {
          try {
            st.loopSource.stop();
            st.loopSource.disconnect();
          } catch {
            // Ignore
          }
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
        ta.removeEventListener('compositionstart', handleCompositionStart);
        ta.removeEventListener('compositionupdate', handleCompositionUpdate);
        ta.removeEventListener('compositionend', handleCompositionEnd);
        ta.removeEventListener('input', handleInput);
        ta.removeEventListener('keydown', handleKeyDownNative);
        ta.removeEventListener('keyup', handleKeyUpCaret);
        ta.removeEventListener('pointerdown', handlePointerGesture);
        ta.removeEventListener('click', handleCaretMove);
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
          st.born = new Array<number>(nextVal.length).fill(
            performance.now() - DRY_DURATION_MS - 1000
          );
          st.first = true;
          renderManuscriptRef.current?.(false, false);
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

    // Re-sync scroll & caret cleanly when compactMaxHeight toggles
    useEffect(() => {
      const ta = taRef.current;
      if (ta && !compactMaxHeight) {
        ta.scrollTop = 0;
      }
      applyScrollTransforms(compactMaxHeight && ta ? ta.scrollTop : 0);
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
          {/* Clipped inner manuscript sheet: GPU-scrolled ruled lines, double margin rule, corner ticks */}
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

          {/* Unclipped floating pencil layer (.pp-pen tracks caret ONLY; .pp-pen-fx animates around tip) */}
          <div ref={penRef} className="pp-pen" aria-hidden="true">
            <div ref={penFxRef} className="pp-pen-fx">
              <div ref={shadowRef} className="pp-pen-shadow" />
              <svg
                ref={svgRef}
                className="pp-pen-svg"
                viewBox="0 0 34 158"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
              <defs>
                {/* Dusty rose / aged cream-pink vintage rubber eraser */}
                <linearGradient id={`${uid}-eraser`} x1="8" y1="8" x2="26" y2="8" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#EBC2B7" />
                  <stop offset="32%" stopColor="#DC9A91" />
                  <stop offset="72%" stopColor="#C4786F" />
                  <stop offset="100%" stopColor="#9C5750" />
                </linearGradient>

                {/* Antique brass ferrule metallic gradient */}
                <linearGradient id={`${uid}-brass`} x1="7.5" y1="24" x2="26.5" y2="24" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#6D4E1A" />
                  <stop offset="22%" stopColor="#D7B25E" />
                  <stop offset="44%" stopColor="#F5E19E" />
                  <stop offset="68%" stopColor="#B88B35" />
                  <stop offset="88%" stopColor="#8A631F" />
                  <stop offset="100%" stopColor="#563B11" />
                </linearGradient>

                {/* Hexagonal barrel 3D facet gradients (vintage mustard-ochre lacquer) */}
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

                {/* Natural sharpened cedar wood cone */}
                <linearGradient id={`${uid}-wood`} x1="9" y1="134" x2="25" y2="134" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#F1DAB8" />
                  <stop offset="38%" stopColor="#E4C193" />
                  <stop offset="75%" stopColor="#C89B67" />
                  <stop offset="100%" stopColor="#9E7345" />
                </linearGradient>

                {/* Faceted charcoal-graphite core point */}
                <linearGradient id={`${uid}-lead`} x1="13.5" y1="152" x2="20.5" y2="152" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#686872" />
                  <stop offset="40%" stopColor="#2F2F37" />
                  <stop offset="100%" stopColor="#141418" />
                </linearGradient>
              </defs>

              {/* 1. Vintage Dusty-Rose / Aged Cream Eraser */}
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

              {/* 2. Antique Brass Ferrule with Embossed Crimped Ridges & Crimson Enamel Accent */}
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

              {/* 3. Hexagonal Painted Wooden Barrel (3 Distinct 3D Facets) */}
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

              <path
                d="M8 34.6H26V122.4"
                stroke="#2B2115"
                strokeWidth="0.9"
                fill="none"
              />
              <line x1="8" y1="34.6" x2="8" y2="122.4" stroke="#2B2115" strokeWidth="0.9" />

              {/* 4. Natural Sharpened Cedar Wood Cone with Scalloped Hex Collar */}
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

              {/* 5. Sharp Faceted Graphite Point converging to exact (17, 158) */}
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

          {/* Synchronized Vintage Editorial Glass Inkwell (Bottom-Right, Unclipped, Live Level) */}
          <div
            className="pp-ink"
            aria-hidden="true"
            style={onInkwellClick ? { pointerEvents: 'auto', zIndex: 6, cursor: 'default' } : undefined}
            onClick={onInkwellClick}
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
