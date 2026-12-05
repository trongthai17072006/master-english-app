import React, {
  forwardRef,
  useEffect,
  useId,
  useImperativeHandle,
  useRef
} from 'react';
import {
  FixedStepSpring,
  sharedMotionTicker,
  getSharedStudioAudioContextIfReady,
  ensureSharedStudioAudioContextSync,
  scheduleSharedStudioAudioContext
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

const DRY_DURATION_MS = 320;
const PENCIL_GAIN_BOOST = 2.8; // Crisp tactile graphite presence via Web Audio GainNode + DynamicsCompressorNode
const REST_TILT_DEG = 39; // Natural drafting pencil angle (35–45°)
const MAX_CONCURRENT_VOICES = 5; // Voice cap (4–6 voices) for fast typing without audio clipping
const FALLBACK_AUDIO_POOL_SIZE = 5;

// Shared cached decoded buffer across PencilPaper mounts
const decodedPencilBufferCache = new Map<string, AudioBuffer>();
const pendingDecodeCache = new Map<string, Promise<AudioBuffer | null>>();

function scheduleWarmPencilAudio(url: string, fallbackUrl: string): void {
  if (typeof window === 'undefined') return;
  scheduleSharedStudioAudioContext((ctx) => {
    void loadDecodedPencilBuffer(url, fallbackUrl, ctx);
  }, 400);
}

async function loadDecodedPencilBuffer(
  url: string,
  fallbackUrl: string,
  ctx: AudioContext
): Promise<AudioBuffer | null> {
  if (!url) return null;
  const cached = decodedPencilBufferCache.get(url);
  if (cached) return cached;
  const inflight = pendingDecodeCache.get(url);
  if (inflight) return inflight;

  const task = (async (): Promise<AudioBuffer | null> => {
    const tryUrls = fallbackUrl && fallbackUrl !== url ? [url, fallbackUrl] : [url];
    for (const candidate of tryUrls) {
      try {
        const resp = await fetch(candidate, { cache: 'force-cache' });
        if (!resp.ok) continue;
        const arrBuf = await resp.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arrBuf);
        decodedPencilBufferCache.set(url, decoded);
        return decoded;
      } catch {
        // Try fallback URL or fallback <audio> pool cleanly
      }
    }
    return null;
  })();

  pendingDecodeCache.set(url, task);
  const res = await task;
  pendingDecodeCache.delete(url);
  return res;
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
  contain:layout style;
}
.pp.pp-compact{
  min-height:0;
  contain:size layout style;
}
.pp-scroll{
  position:relative;
  min-height:440px;
  contain:layout paint;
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
.pp-out,
.pp-mirror{
  position:relative;
  z-index:2;
  padding:54px 28px 66px 78px;
  font:600 25px/36px 'Caveat',cursive;
  text-rendering:optimizeSpeed;
  text-wrap:wrap;
  white-space:pre-wrap;
  overflow-wrap:break-word;
  word-break:break-word;
  box-sizing:border-box;
  min-height:440px;
  margin-top:-1px;
  color:#34343b;
  pointer-events:none;
  user-select:none;
  contain:layout style;
}
.pp-mirror{
  position:fixed;
  left:-9999px;
  top:-9999px;
  width:640px;
  height:1200px;
  overflow:hidden;
  contain:strict;
  visibility:hidden;
  z-index:-1;
  color:transparent;
}
.pp.pp-compact .pp-out,
.pp.pp-compact .pp-mirror{
  min-height:100%;
  padding:42px 26px 48px 74px;
}
.pp.pp-compact .pp-out{
  will-change:transform;
}
.pp-out span.c-fresh{
  display:inline;
  color:#17171d;
}
.pp-out span.c-dry{
  display:inline;
}
.pp-out .ph{color:#b4a588;font-weight:500}
.pp-tip{display:inline;font-style:normal;letter-spacing:0;pointer-events:none}
/* Unclipped GPU-Composited Vintage Editorial Hexagonal Pencil + Contact Shadow */
.pp-pen-shadow{
  position:absolute;
  left:0;
  top:0;
  width:96px;
  height:14px;
  z-index:19;
  transform-origin:5px 50%;
  border-radius:999px;
  background:radial-gradient(ellipse at 14% 50%, rgba(35,26,15,0.3) 0%, rgba(35,26,15,0.12) 45%, rgba(35,26,15,0) 78%);
  pointer-events:none;
  will-change:transform,opacity;
}
.pp-pen-svg{
  position:absolute;
  left:0;
  top:0;
  width:30px;
  height:142px;
  z-index:20;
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
  text-rendering:optimizeSpeed;
  text-wrap:wrap;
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
  contain:size layout style;
}
.pp.pp-compact .pp-ta::-webkit-scrollbar{
  display:none;
}
@media (prefers-reduced-motion:reduce){
  .pp-out span.c-fresh,.pp-out span.c-dry{animation:none;color:#404046}
}
`;

interface MirrorCaretCoord {
  docX: number;
  docY: number;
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
    const mirrorRef = useRef<HTMLDivElement | null>(null);
    const pencilRef = useRef<SVGSVGElement | null>(null);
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

    // Physics + DOM ink state isolated inside ref (0 React state mutations per key/frame)
    const engineRef = useRef({
      born: [] as number[],
      prev: '',
      lastKey: 0,
      first: true,
      rub: false,
      isComposing: false,
      muted: Boolean(muted),
      cachedWidth: 0,
      lastInkWords: -1,
      tx: 78,
      ty: 76,
      lastMeasuredTx: 78,
      lastMeasuredTy: 76,
      lastCaretKey: '',
      caretCache: new Map<string, MirrorCaretCoord>(),
      // 1/240s FixedStepSprings for position, rest lift, line-return curved hop, tilt & nib rhythm
      posX: new FixedStepSpring(78, 560, 0.86, 0.04, 0.08),
      posY: new FixedStepSpring(76, 520, 0.88, 0.04, 0.08),
      lift: new FixedStepSpring(11, 240, 0.84, 0.04, 0.08),
      hopY: new FixedStepSpring(0, 320, 0.78, 0.04, 0.08),
      tilt: new FixedStepSpring(REST_TILT_DEG + 2.5, 290, 0.84, 0.03, 0.05),
      strokeAmp: new FixedStepSpring(0, 280, 0.9, 0.01, 0.02),
      // Web Audio buffer source + fallback pool state
      audioCtx: null as AudioContext | null,
      audioBuf: null as AudioBuffer | null,
      presenceFilter: null as BiquadFilterNode | null,
      compressorNode: null as DynamicsCompressorNode | null,
      activeVoices: [] as { src: AudioBufferSourceNode; gain: GainNode }[],
      fallbackPool: [] as HTMLAudioElement[],
      fallbackCursor: 0,
      lastVoiceIdx: -1
    });

    // Reusable mirror nodes & incremental .pp-out child nodes
    const mirrorNodesRef = useRef<{
      before: Text;
      tip: HTMLElement;
      after: Text;
    } | null>(null);

    const inkDomRef = useRef<{
      driedText: Text;
      freshSpans: HTMLSpanElement[];
      phSpan: HTMLSpanElement;
      renderedChars: string[];
    } | null>(null);

    const wakeTickerRef = useRef<(() => void) | null>(null);
    const measureRafRef = useRef<number>(0);
    const lastSyncScrollTopRef = useRef<number>(-1);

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

    // Pure GPU scroll transform (skipped cleanly if unchanged, never triggers redundant style writes)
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

    const setCaretTargetCoords = (newTx: number, newTy: number) => {
      const st = engineRef.current;
      const prevTx = st.tx;
      const prevTy = st.ty;
      st.tx = newTx;
      st.ty = newTy;

      if (st.first) {
        st.posX.snap(newTx);
        st.posY.snap(newTy);
        st.hopY.snap(0);
        st.first = false;
      } else {
        st.posX.target = newTx;
        st.posY.target = newTy;

        // Curved lift arc when wrapping or hitting Enter to a new line
        const wrappedBack = prevTx - newTx > 42 && newTy - prevTy >= 12;
        const newlineJump = Math.abs(newTy - prevTy) >= 16;
        if (wrappedBack || newlineJump) {
          st.hopY.vel = Math.min(340, st.hopY.vel + 290);
        }
      }
      wakeTickerRef.current?.();
    };

    /**
     * Separated Read/Write caret measurement using cached hidden mirror-div.
     * NEVER runs during rAF physics tick and NEVER runs during IME composition.
     */
    const measureCaretFromMirror = (allowScrollAdjust = false) => {
      const ta = taRef.current;
      const mirror = mirrorRef.current;
      const nodes = mirrorNodesRef.current;
      if (!ta || !mirror || !nodes) return;
      const st = engineRef.current;
      if (st.isComposing) return;

      const v = ta.value;
      const isFocused = document.activeElement === ta;
      const caretPos = !v
        ? 0
        : isFocused && typeof ta.selectionEnd === 'number'
          ? Math.max(0, Math.min(v.length, ta.selectionEnd))
          : v.length;

      const maxH = compactMaxHeightRef.current;
      const scrollTop = maxH ? ta.scrollTop : 0;

      const widthKey = st.cachedWidth || mirror.clientWidth || 1;
      const cacheKey = `${widthKey}:${caretPos}:${v}`;
      let cached = st.caretCache.get(cacheKey);

      if (!cached) {
        // Phase A (Write): Update only the 2 isolated fixed-mirror TextNodes
        const beforeText = v.slice(0, caretPos);
        const afterText = v.slice(caretPos) || '\u200B';
        if (nodes.before.data !== beforeText) nodes.before.data = beforeText;
        if (nodes.after.data !== afterText) nodes.after.data = afterText;

        // Phase B (Read): Batch read mirror + tip rects cleanly before any visual transforms
        const mRect = mirror.getBoundingClientRect();
        const tRect = nodes.tip.getBoundingClientRect();
        if (mRect.width === 0) return;

        cached = {
          docX: tRect.left - mRect.left,
          docY: tRect.bottom - mRect.top - 3
        };

        if (st.caretCache.size >= 120) {
          const oldestKey = st.caretCache.keys().next().value;
          if (oldestKey !== undefined) st.caretCache.delete(oldestKey);
        }
        st.caretCache.set(cacheKey, cached);
      }

      // Phase C (Visual Transform Writes): After all DOM layout reads finished
      let adjScrollTop = scrollTop;
      if (allowScrollAdjust && maxH) {
        const relY = cached.docY - scrollTop;
        if (relY > maxH - 24) {
          adjScrollTop = scrollTop + (relY - (maxH - 36));
          ta.scrollTop = adjScrollTop;
        } else if (relY < 32 && scrollTop > 0) {
          adjScrollTop = Math.max(0, scrollTop - (36 - relY));
          ta.scrollTop = adjScrollTop;
        }
      }
      applyScrollTransforms(adjScrollTop);

      const tx = cached.docX;
      const rawTy = cached.docY - adjScrollTop;
      const clampedTy = maxH ? Math.max(24, Math.min(maxH - 12, rawTy)) : rawTy;

      st.lastCaretKey = `${cacheKey}@${adjScrollTop}`;
      st.lastMeasuredTx = tx;
      st.lastMeasuredTy = clampedTy;
      setCaretTargetCoords(tx, clampedTy);
    };

    const scheduleCaretMeasure = (allowScrollAdjust = false) => {
      if (engineRef.current.isComposing) return;
      if (measureRafRef.current) {
        if (!allowScrollAdjust) return;
        cancelAnimationFrame(measureRafRef.current);
      }
      measureRafRef.current = requestAnimationFrame(() => {
        measureRafRef.current = 0;
        measureCaretFromMirror(allowScrollAdjust);
      });
    };

    /**
     * Incremental O(1) DOM updater for .pp-out drying ink glyphs (avoids rebuilding whole tree).
     */
    const updateInkDisplay = (text: string, isComposingNow: boolean) => {
      const dom = inkDomRef.current;
      const out = outRef.current;
      if (!dom || !out) return;

      if (!text) {
        for (const s of dom.freshSpans) s.remove();
        dom.freshSpans.length = 0;
        dom.renderedChars.length = 0;
        dom.driedText.data = '';
        if (!dom.phSpan.isConnected) {
          out.appendChild(dom.phSpan);
        }
        return;
      }

      if (dom.phSpan.isConnected) {
        dom.phSpan.remove();
      }

      const st = engineRef.current;
      const now = performance.now();

      // Fold aged dried spans back into leading driedText node so DOM node count always stays minimal
      let driedLen = dom.driedText.data.length;
      while (dom.freshSpans.length > 0 && (dom.freshSpans.length > 16 || st.born[driedLen] < now - DRY_DURATION_MS)) {
        const oldestSpan = dom.freshSpans.shift();
        const ch = dom.renderedChars.shift() || '';
        if (oldestSpan) oldestSpan.remove();
        dom.driedText.appendData(ch);
        driedLen += ch.length;
      }

      const prevRenderedTail = dom.renderedChars.join('');
      const prevFull = dom.driedText.data + prevRenderedTail;
      if (prevFull === text) return;

      // Fast path for normal typing at end or simple suffix edits after dried prefix
      let prefix = 0;
      const minLen = Math.min(prevFull.length, text.length);
      while (prefix < minLen && prevFull[prefix] === text[prefix]) {
        prefix++;
      }

      // If edit touches before driedLen, fold/rebuild only the active slice cleanly
      if (prefix < driedLen) {
        for (const s of dom.freshSpans) s.remove();
        dom.freshSpans.length = 0;
        dom.renderedChars.length = 0;
        const freshCut = Math.max(0, text.length - 48);
        dom.driedText.data = text.slice(0, freshCut);
        for (let i = freshCut; i < text.length; i++) {
          const span = document.createElement('span');
          const age = Math.max(0, now - (st.born[i] ?? now));
          span.className = isComposingNow || age > 40 ? 'c-dry' : 'c-fresh';
          if (age > 40 && age < DRY_DURATION_MS) {
            span.style.animationDelay = `${-Math.round(age)}ms`;
          }
          span.textContent = text[i];
          out.appendChild(span);
          dom.freshSpans.push(span);
          dom.renderedChars.push(text[i]);
        }
        return;
      }

      // Diff strictly within dom.freshSpans (prefix >= driedLen)
      const tailPrefixIdx = prefix - driedLen;
      let suffix = 0;
      const prevTailLen = dom.renderedChars.length;
      const nextTailLen = text.length - driedLen;
      while (
        suffix < Math.min(prevTailLen, nextTailLen) - tailPrefixIdx &&
        dom.renderedChars[prevTailLen - 1 - suffix] === text[text.length - 1 - suffix]
      ) {
        suffix++;
      }

      const removeCount = prevTailLen - tailPrefixIdx - suffix;
      const removed = dom.freshSpans.splice(tailPrefixIdx, removeCount);
      for (const node of removed) node.remove();

      const insertCount = nextTailLen - tailPrefixIdx - suffix;
      const anchorNode = dom.freshSpans[tailPrefixIdx] || null;
      const newSpans: HTMLSpanElement[] = [];
      const newChars: string[] = [];

      for (let j = 0; j < insertCount; j++) {
        const ch = text[driedLen + tailPrefixIdx + j];
        const span = document.createElement('span');
        span.className = isComposingNow ? 'c-dry' : 'c-fresh';
        span.textContent = ch;
        out.insertBefore(span, anchorNode);
        newSpans.push(span);
        newChars.push(ch);
      }

      dom.freshSpans.splice(tailPrefixIdx, 0, ...newSpans);
      dom.renderedChars.splice(tailPrefixIdx, removeCount, ...newChars);
    };

    const ensureWebAudioReady = (allowSyncCreate = false) => {
      const st = engineRef.current;
      const ctx = allowSyncCreate
        ? ensureSharedStudioAudioContextSync()
        : getSharedStudioAudioContextIfReady();
      if (!ctx) return null;

      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      if (!st.audioCtx) {
        try {
          const presence = ctx.createBiquadFilter();
          presence.type = 'peaking';
          presence.frequency.value = 2800;
          presence.Q.value = 0.9;
          presence.gain.value = 3.5;

          const compressor = ctx.createDynamicsCompressor();
          compressor.threshold.setValueAtTime(-8, ctx.currentTime);
          compressor.knee.setValueAtTime(12, ctx.currentTime);
          compressor.ratio.setValueAtTime(6, ctx.currentTime);
          compressor.attack.setValueAtTime(0.003, ctx.currentTime);
          compressor.release.setValueAtTime(0.08, ctx.currentTime);

          presence.connect(compressor);
          compressor.connect(ctx.destination);

          st.audioCtx = ctx;
          st.presenceFilter = presence;
          st.compressorNode = compressor;
        } catch {
          st.audioCtx = null;
          st.presenceFilter = null;
          st.compressorNode = null;
          return null;
        }
      }

      if (!st.audioBuf) {
        const cached = decodedPencilBufferCache.get(soundSrc);
        if (cached) {
          st.audioBuf = cached;
        } else {
          void loadDecodedPencilBuffer(soundSrc, fallbackSoundSrc, ctx).then((buf) => {
            if (buf) engineRef.current.audioBuf = buf;
          });
        }
      }
      return ctx;
    };

    const stopAllVoices = () => {
      const st = engineRef.current;
      const ctx = st.audioCtx;
      for (const v of st.activeVoices) {
        try {
          if (ctx) {
            const now = ctx.currentTime;
            v.gain.gain.cancelScheduledValues(now);
            v.gain.gain.setTargetAtTime(0.0001, now, 0.01);
            v.src.stop(now + 0.04);
          } else {
            v.src.stop();
          }
        } catch {
          // ignore
        }
      }
      st.activeVoices.length = 0;

      for (const el of st.fallbackPool) {
        try {
          el.pause();
          el.currentTime = 0;
        } catch {}
      }
    };

    const playScratchBurst = () => {
      const st = engineRef.current;
      if (st.muted) return;

      // Never allocate new AudioContext synchronously on keystroke #0; warm off-thread if uninitialized
      if (!st.audioCtx || !st.audioBuf) {
        const readyCtx = getSharedStudioAudioContextIfReady();
        if (readyCtx) {
          ensureWebAudioReady(false);
        } else {
          scheduleSharedStudioAudioContext(() => {
            ensureWebAudioReady(false);
          }, 160);
        }
      }

      const ctx = st.audioCtx;
      if (ctx && st.audioBuf && st.presenceFilter) {
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        try {
          const now = ctx.currentTime;
          // Enforce 4–6 concurrent voice cap cleanly
          while (st.activeVoices.length >= MAX_CONCURRENT_VOICES) {
            const oldest = st.activeVoices.shift();
            if (oldest) {
              try {
                oldest.gain.gain.cancelScheduledValues(now);
                oldest.gain.gain.setTargetAtTime(0.0001, now, 0.008);
                oldest.src.stop(now + 0.03);
              } catch {}
            }
          }

          const buf = st.audioBuf;
          const segDur = Math.min(0.14, Math.max(0.08, buf.duration * 0.2));
          const maxStart = Math.max(0.02, buf.duration - segDur - 0.04);
          // Avoid immediate repeat slice for natural grain variation
          let offset = Math.random() * maxStart;
          if (Math.abs(offset - st.lastVoiceIdx) < 0.12 && maxStart > 0.4) {
            offset = (offset + 0.25) % maxStart;
          }
          st.lastVoiceIdx = offset;

          const src = ctx.createBufferSource();
          src.buffer = buf;
          // Slight ±5% playbackRate & gain variation per keystroke
          src.playbackRate.value = (st.rub ? 1.12 : 1.0) * (0.95 + Math.random() * 0.1);

          const gainNode = ctx.createGain();
          const peakGain = PENCIL_GAIN_BOOST * (0.95 + Math.random() * 0.1);
          gainNode.gain.setValueAtTime(0.0001, now);
          gainNode.gain.linearRampToValueAtTime(peakGain, now + 0.01);
          gainNode.gain.setValueAtTime(peakGain * 0.85, now + Math.max(0.02, segDur - 0.045));
          gainNode.gain.linearRampToValueAtTime(0.0001, now + segDur);

          src.connect(gainNode);
          gainNode.connect(st.presenceFilter);

          const voice = { src, gain: gainNode };
          st.activeVoices.push(voice);
          src.onended = () => {
            const idx = engineRef.current.activeVoices.indexOf(voice);
            if (idx !== -1) engineRef.current.activeVoices.splice(idx, 1);
            try {
              src.disconnect();
              gainNode.disconnect();
            } catch {}
          };
          src.start(now, offset, segDur);
          return;
        } catch {
          // Fallback to pooled <audio> below
        }
      }

      // Pooled HTMLAudioElement fallback only if buffer is already loaded (readyState >= 2) to prevent sync media stalls
      const pool = st.fallbackPool;
      if (pool.length > 0) {
        const audio = pool[st.fallbackCursor % pool.length];
        st.fallbackCursor = (st.fallbackCursor + 1) % pool.length;
        if (audio.readyState < 2) return;
        try {
          audio.playbackRate = (st.rub ? 1.12 : 1.0) * (0.95 + Math.random() * 0.1);
          audio.volume = Math.min(1, 0.45 * (0.95 + Math.random() * 0.1));
          const maxStart = Number.isFinite(audio.duration) && audio.duration > 1 ? audio.duration - 0.5 : 0;
          audio.currentTime = maxStart > 0 ? Math.random() * Math.min(20, maxStart) : 0;
          const p = audio.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
          window.setTimeout(() => {
            try {
              if (!audio.paused) audio.pause();
            } catch {}
          }, 135);
        } catch {}
      }
    };

    // Sync muted prop reactively
    useEffect(() => {
      const st = engineRef.current;
      st.muted = Boolean(muted);
      if (st.muted) {
        stopAllVoices();
      }
    }, [muted]);

    // Sync inkwell if targetWords changes (e.g., switching stories)
    useEffect(() => {
      const ta = taRef.current;
      if (ta) {
        updateInkLevel(countWords(ta.value));
      }
    }, [targetWords]);

    // Main lifecycle: subscribe to unified sharedMotionTicker + mirror-div + IME + audio pool
    useEffect(() => {
      const ta = taRef.current;
      const root = rootRef.current;
      const out = outRef.current;
      const mirror = mirrorRef.current;
      const pencilEl = pencilRef.current;
      const shadow = shadowRef.current;
      if (!ta || !root || !out || !mirror || !pencilEl) return;

      const st = engineRef.current;
      st.first = true;
      st.isComposing = false;
      st.caretCache.clear();
      st.cachedWidth = root.clientWidth || 640;
      mirror.style.width = `${st.cachedWidth}px`;
      scheduleWarmPencilAudio(soundSrc, fallbackSoundSrc);

      // Setup permanent mirror nodes cleanly once
      mirror.textContent = '';
      const beforeNode = document.createTextNode('');
      const tipSpan = document.createElement('span');
      tipSpan.className = 'pp-tip';
      tipSpan.textContent = '\u200B';
      const afterNode = document.createTextNode('\u200B');
      mirror.append(beforeNode, tipSpan, afterNode);
      mirrorNodesRef.current = { before: beforeNode, tip: tipSpan, after: afterNode };

      // Setup incremental .pp-out DOM nodes once
      out.textContent = '';
      const driedText = document.createTextNode('');
      const phSpan = document.createElement('span');
      phSpan.className = 'ph';
      phSpan.textContent = placeholderRef.current;
      out.append(driedText);
      inkDomRef.current = { driedText, freshSpans: [], phSpan, renderedChars: [] };

      // Build fallback <audio> pool cleanly
      const poolSrc = soundSrc || fallbackSoundSrc;
      if (poolSrc && st.fallbackPool.length === 0) {
        for (let i = 0; i < FALLBACK_AUDIO_POOL_SIZE; i++) {
          const a = new Audio(poolSrc);
          a.preload = 'auto';
          a.volume = 0.45;
          st.fallbackPool.push(a);
        }
      }

      // Pre-decode Web Audio buffer silently if context already allowed
      const existingCtx = getSharedStudioAudioContextIfReady();
      if (existingCtx) {
        void loadDecodedPencilBuffer(soundSrc, fallbackSoundSrc, existingCtx).then(
          (buf) => {
            if (buf) engineRef.current.audioBuf = buf;
          }
        );
      }

      // Seed initial value as already dried
      const startVal = initialValue || '';
      ta.value = startVal;
      st.prev = startVal;
      st.born = new Array<number>(startVal.length).fill(
        performance.now() - DRY_DURATION_MS - 1000
      );
      if (startVal) {
        driedText.data = startVal;
      } else {
        out.appendChild(phSpan);
      }
      updateInkLevel(countWords(startVal));
      measureCaretFromMirror(false);

      // Register in SINGLE SHARED rAF Loop (1/240s semi-implicit Euler fixed substep)
      const sub = sharedMotionTicker.subscribe({
        stepFixed: (h: number) => {
          const now = performance.now();
          const activeWriting = now - st.lastKey <= 250;

          st.lift.target = activeWriting ? 0 : 10.5;
          st.strokeAmp.target = activeWriting ? (st.rub ? 1.65 : 1.0) : 0;

          // Tilt proportionally to real horizontal velocity (vx = posX.vel) while actively writing
          const vxTilt = activeWriting
            ? REST_TILT_DEG + Math.max(-5.5, Math.min(7.5, st.posX.vel * 0.015))
            : REST_TILT_DEG + 2.5;
          st.tilt.target = vxTilt;

          st.posX.stepFixed(h);
          st.posY.stepFixed(h);
          st.lift.stepFixed(h);
          st.hopY.stepFixed(h);
          st.tilt.stepFixed(h);
          st.strokeAmp.stepFixed(h);
        },
        render: (now: number, interpAlpha: number, reducedMotion: boolean) => {
          const activeWriting = now - st.lastKey <= 250;

          if (reducedMotion) {
            st.posX.settleToTarget();
            st.posY.settleToTarget();
            st.lift.settleToTarget();
            st.hopY.settleToTarget();
            st.tilt.settleToTarget();
            st.strokeAmp.settleToTarget();
          }

          const rx = st.posX.getInterpolated(interpAlpha);
          const ry = st.posY.getInterpolated(interpAlpha);
          const rLift = st.lift.getInterpolated(interpAlpha);
          const rHop = Math.max(0, st.hopY.getInterpolated(interpAlpha));
          const rTilt = st.tilt.getInterpolated(interpAlpha);
          const rAmp = reducedMotion ? 0 : st.strokeAmp.getInterpolated(interpAlpha);

          const rawWave = Math.sin(now * 0.044) * 0.62 + Math.cos(now * 0.028) * 0.34;
          const j = rawWave * rAmp;
          const totalLift = rLift + rHop;

          const penX = rx + (st.rub ? j * 1.4 : j * 0.22);
          const penY = ry - totalLift + j * 0.32;
          const penDeg = rTilt + j * 0.72;

          // Strictly GPU transform translate3d + rotate directly on pencilRef
          pencilEl.style.transform = `translate3d(${(penX - 15).toFixed(2)}px,${(
            penY - 142
          ).toFixed(2)}px,0) rotate(${penDeg.toFixed(2)}deg)`;

          if (shadow) {
            const shadowDx = totalLift * 0.52;
            const shadowDy = totalLift * 0.48;
            const shadowScaleX = 1 + totalLift * 0.014;
            const shadowScaleY = 1 + totalLift * 0.016;
            const shadowOpacity = Math.max(0.24, 0.9 - totalLift * 0.028);
            shadow.style.transform = `translate3d(${(penX - 4 + shadowDx).toFixed(2)}px,${(
              penY - 5 + shadowDy + totalLift
            ).toFixed(2)}px,0) rotate(-14deg) scale(${shadowScaleX.toFixed(3)},${shadowScaleY.toFixed(
              3
            )})`;
            shadow.style.opacity = shadowOpacity.toFixed(2);
          }

          const atRest =
            !activeWriting &&
            st.posX.isAtRest() &&
            st.posY.isAtRest() &&
            st.lift.isAtRest() &&
            st.hopY.isAtRest() &&
            st.tilt.isAtRest() &&
            st.strokeAmp.isAtRest();

          if (atRest) {
            st.posX.settleToTarget();
            st.posY.settleToTarget();
            st.lift.settleToTarget();
            st.hopY.settleToTarget();
            st.tilt.settleToTarget();
            st.strokeAmp.settleToTarget();
            return false; // Enter sleep mode cleanly
          }
          return true;
        }
      });

      wakeTickerRef.current = sub.wake;
      sub.wake();

      const commitCompletedText = (allowScrollAdjust: boolean) => {
        const now = performance.now();
        const nextVal = ta.value;
        st.rub = nextVal.length < st.prev.length;
        st.born = updateBornTimestamps(st.prev, nextVal, st.born, now);
        st.prev = nextVal;
        st.lastKey = now;

        updateInkDisplay(nextVal, false);
        const words = countWords(nextVal);
        updateInkLevel(words);
        scheduleCaretMeasure(allowScrollAdjust);
        playScratchBurst();
        sub.wake();

        if (onChangeRef.current) {
          onChangeRef.current(nextVal, words);
        }
      };

      const handleCompositionStart = () => {
        st.isComposing = true;
      };

      const handleCompositionUpdate = () => {
        st.isComposing = true;
        // During IME composition: never mutate textarea.value and never measure/move caret
        updateInkDisplay(ta.value, true);
      };

      const handleCompositionEnd = () => {
        st.isComposing = false;
        commitCompletedText(true);
      };

      const handleInput = (e: Event) => {
        const ie = e as InputEvent;
        if (st.isComposing || ie?.isComposing) {
          // Vietnamese IME composing preedit: update display silently without touching value or caret measurement
          updateInkDisplay(ta.value, true);
          return;
        }
        commitCompletedText(true);
      };

      const handleCaretMove = () => {
        if (st.isComposing) return;
        scheduleCaretMeasure(false);
      };

      const handleSelectionChange = () => {
        if (!st.isComposing && document.activeElement === ta) {
          scheduleCaretMeasure(false);
        }
      };

      const handleKeyDownNative = (e: KeyboardEvent) => {
        onKeyDownRef.current?.(e as unknown as React.KeyboardEvent<HTMLTextAreaElement>);
      };

      const handleKeyUpCaret = (e: KeyboardEvent) => {
        onKeyUpRef.current?.(e as unknown as React.KeyboardEvent<HTMLTextAreaElement>);
        if (!st.isComposing && NAVIGATION_KEYS.has(e.key)) {
          scheduleCaretMeasure(false);
        }
      };

      const handlePointerWarmAudio = () => {
        scheduleWarmPencilAudio(soundSrc, fallbackSoundSrc);
      };

      const handleTaScroll = () => {
        // Passive scroll listener: 0 setState, pure GPU rule/ink translate3d + cached offset
        const scrollTop = compactMaxHeightRef.current ? ta.scrollTop : 0;
        applyScrollTransforms(scrollTop);
        if (!st.isComposing) {
          scheduleCaretMeasure(false);
        }
      };

      const handleBlur = () => {
        if (st.isComposing) {
          st.isComposing = false;
          commitCompletedText(false);
        }
        onBlurRef.current?.();
      };

      ta.addEventListener('compositionstart', handleCompositionStart);
      ta.addEventListener('compositionupdate', handleCompositionUpdate);
      ta.addEventListener('compositionend', handleCompositionEnd);
      ta.addEventListener('input', handleInput);
      ta.addEventListener('keydown', handleKeyDownNative);
      ta.addEventListener('pointerdown', handlePointerWarmAudio, { passive: true });
      ta.addEventListener('click', handleCaretMove);
      ta.addEventListener('keyup', handleKeyUpCaret);
      ta.addEventListener('scroll', handleTaScroll, { passive: true });
      ta.addEventListener('blur', handleBlur);
      document.addEventListener('selectionchange', handleSelectionChange);

      let ro: ResizeObserver | null = null;
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver((entries) => {
          const entry = entries[0];
          const nextW = entry ? Math.round(entry.contentRect.width) : root.clientWidth;
          if (nextW > 0 && nextW !== st.cachedWidth) {
            st.cachedWidth = nextW;
            mirror.style.width = `${nextW}px`;
            st.caretCache.clear();
          }
          if (!st.isComposing) {
            scheduleCaretMeasure(false);
          }
        });
        ro.observe(root);
      }

      if (typeof document !== 'undefined' && document.fonts?.ready) {
        void document.fonts.ready.then(() => {
          st.caretCache.clear();
          if (!st.isComposing) scheduleCaretMeasure(false);
        });
      }

      return () => {
        wakeTickerRef.current = null;
        sub.dispose();
        if (measureRafRef.current) {
          cancelAnimationFrame(measureRafRef.current);
          measureRafRef.current = 0;
        }
        ta.removeEventListener('compositionstart', handleCompositionStart);
        ta.removeEventListener('compositionupdate', handleCompositionUpdate);
        ta.removeEventListener('compositionend', handleCompositionEnd);
        ta.removeEventListener('input', handleInput);
        ta.removeEventListener('keydown', handleKeyDownNative);
        ta.removeEventListener('pointerdown', handlePointerWarmAudio);
        ta.removeEventListener('click', handleCaretMove);
        ta.removeEventListener('keyup', handleKeyUpCaret);
        ta.removeEventListener('scroll', handleTaScroll);
        ta.removeEventListener('blur', handleBlur);
        document.removeEventListener('selectionchange', handleSelectionChange);
        if (ro) ro.disconnect();
        stopAllVoices();
        st.fallbackPool = [];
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
          ta.value = nextVal;
          st.prev = nextVal;
          st.born = new Array<number>(nextVal.length).fill(
            performance.now() - DRY_DURATION_MS - 1000
          );
          st.first = true;
          updateInkDisplay(nextVal, false);
          updateInkLevel(countWords(nextVal));
          scheduleCaretMeasure(false);
        },
        setMuted: (m: boolean) => {
          const st = engineRef.current;
          st.muted = Boolean(m);
          if (st.muted) {
            stopAllVoices();
          }
        },
        focus: () => {
          taRef.current?.focus();
        }
      }),
      // eslint-disable-next-line react-hooks/exhaustive-deps
      []
    );

    // Re-sync scroll & caret cleanly when compactMaxHeight toggles (discrete change, 0 height transition)
    useEffect(() => {
      const ta = taRef.current;
      const st = engineRef.current;
      if (ta && !compactMaxHeight) {
        ta.scrollTop = 0;
      }
      st.caretCache.clear();
      applyScrollTransforms(compactMaxHeight && ta ? ta.scrollTop : 0);
      if (!st.isComposing) {
        scheduleCaretMeasure(Boolean(compactMaxHeight));
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [compactMaxHeight]);

    return (
      <div className={className}>
        <style>{PENCIL_PAPER_STYLES}</style>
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
            <div ref={mirrorRef} className="pp-mirror" aria-hidden="true" />
          </div>

          {/* Unclipped GPU-Composited Contact Shadow + Hexagonal Pencil */}
          <div ref={shadowRef} className="pp-pen-shadow" aria-hidden="true" />
          <svg
            ref={pencilRef}
            className="pp-pen-svg"
            viewBox="0 0 34 158"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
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
              {/* Soft worn top highlight on eraser */}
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
              {/* Crimson editorial band inside brass collar */}
              <rect x="8.3" y="23.6" width="17.4" height="3.2" fill="#9E2422" opacity="0.9" />
              <line x1="8.3" y1="23.6" x2="25.7" y2="23.6" stroke="#531413" strokeWidth="0.55" />
              <line x1="8.3" y1="26.8" x2="25.7" y2="26.8" stroke="#F4DF9B" strokeWidth="0.55" opacity="0.7" />
              {/* Embossed horizontal ferrule ridges */}
              <line x1="8.2" y1="19.2" x2="25.8" y2="19.2" stroke="#4D3510" strokeWidth="0.85" />
              <line x1="8.2" y1="20.1" x2="25.8" y2="20.1" stroke="#FAF0BC" strokeWidth="0.6" opacity="0.75" />
              <line x1="8.2" y1="21.5" x2="25.8" y2="21.5" stroke="#4D3510" strokeWidth="0.75" />
              <line x1="8.2" y1="29.4" x2="25.8" y2="29.4" stroke="#4D3510" strokeWidth="0.85" />
              <line x1="8.2" y1="30.3" x2="25.8" y2="30.3" stroke="#FAF0BC" strokeWidth="0.6" opacity="0.75" />
              <line x1="8.2" y1="32.2" x2="25.8" y2="32.2" stroke="#4D3510" strokeWidth="0.8" />
              {/* Tiny authentic vintage crimp dimples */}
              <circle cx="12.2" cy="17.7" r="0.65" fill="#4D3510" opacity="0.65" />
              <circle cx="17" cy="17.7" r="0.65" fill="#4D3510" opacity="0.65" />
              <circle cx="21.8" cy="17.7" r="0.65" fill="#4D3510" opacity="0.65" />

              {/* 3. Hexagonal Painted Wooden Barrel (3 Distinct 3D Facets) */}
              {/* Left lit facet */}
              <path d="M8 34.6H13.5V122.4Q10.75 125.2 8 122.4Z" fill={`url(#${uid}-facet-l)`} />
              {/* Center primary facet */}
              <path d="M13.5 34.6H20.5V122.4Q17 125.8 13.5 122.4Z" fill={`url(#${uid}-facet-c)`} />
              {/* Right shaded facet */}
              <path d="M20.5 34.6H26V122.4Q23.25 125.2 20.5 122.4Z" fill={`url(#${uid}-facet-r)`} />

              {/* Crisp hexagonal facet ridge lines */}
              <line x1="13.5" y1="35" x2="13.5" y2="122.5" stroke="#F8E194" strokeWidth="0.7" opacity="0.78" />
              <line x1="20.5" y1="35" x2="20.5" y2="122.5" stroke="#6B460C" strokeWidth="0.75" opacity="0.72" />
              {/* Subtle vertical lacquer sheen on left edge */}
              <line x1="9.6" y1="36" x2="9.6" y2="120" stroke="#FFF2BE" strokeWidth="0.55" opacity="0.45" />

              {/* Embossed vintage gold-stamped engraving along center facet */}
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

              {/* Outer barrel ink contour */}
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
              {/* Delicate cedar grain lines tapering toward tip */}
              <line x1="11.8" y1="125.5" x2="15.2" y2="144.8" stroke="#B68A57" strokeWidth="0.45" opacity="0.65" />
              <line x1="16.2" y1="126.2" x2="16.8" y2="145" stroke="#B68A57" strokeWidth="0.45" opacity="0.55" />
              <line x1="21.2" y1="125.5" x2="18.6" y2="144.8" stroke="#8E6538" strokeWidth="0.5" opacity="0.6" />
              {/* Warm sunlit bevel on left edge of carved wood */}
              <line x1="9.6" y1="124.2" x2="14.7" y2="144.8" stroke="#FAF0DA" strokeWidth="0.6" opacity="0.55" />

              {/* 5. Sharp Faceted Graphite Point converging to exact (17, 158) */}
              <path
                d="M14.1 145.4Q17 146.5 19.9 145.4L17 158Z"
                fill={`url(#${uid}-lead)`}
                stroke="#181614"
                strokeWidth="0.7"
                strokeLinejoin="round"
              />
              {/* Subtle graphite metallic glint */}
              <line x1="15.3" y1="146.4" x2="16.8" y2="155.4" stroke="#9B9BA6" strokeWidth="0.55" opacity="0.55" />
            </svg>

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

              {/* Soft natural contact shadow beneath bottle */}
              <ellipse cx="24.5" cy="52.6" rx="17" ry="3.2" fill="#2B2418" opacity="0.16" />

              {/* Antique Knurled Brass Cap */}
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
              {/* Fine vertical knurling lines */}
              <path
                d="M18.5 7V13.5M21.2 7V13.5M24 7V13.5M26.8 7V13.5M29.5 7V13.5"
                stroke="#4D3510"
                strokeWidth="0.7"
                opacity="0.65"
              />
              {/* Glass Neck Collar */}
              <rect
                x="17"
                y="14.5"
                width="14"
                height="4.2"
                fill="#EFE5CE"
                stroke="#2B2418"
                strokeWidth="1.2"
              />

              {/* Faceted Glass Bottle Outer Shell */}
              <path
                d="M17 18.7L9.2 22.8C8.4 23.2 8 24 8 24.9V47.2C8 49.4 9.8 51.2 12 51.2H36C38.2 51.2 40 49.4 40 47.2V24.9C40 24 39.6 23.2 38.8 22.8L31 18.7H17Z"
                fill="#F7F0DF"
                fillOpacity="0.82"
                stroke="#2B2418"
                strokeWidth="1.35"
                strokeLinejoin="round"
              />

              {/* Dynamic Ink Reservoir (Clipped Inside Glass Chamber) */}
              <g clipPath={`url(#${uid}-ink-chamber)`}>
                <rect
                  ref={inkRectRef}
                  x="9"
                  y="25"
                  width="30"
                  height="24"
                  fill={`url(#${uid}-ink-liquid)`}
                />
                <ellipse
                  ref={inkMeniscusRef}
                  cx="24"
                  cy="25"
                  rx="14.5"
                  ry="1.8"
                  fill="#5A5967"
                  opacity="0.65"
                />
              </g>

              {/* Vintage Glass Facet Reflections */}
              <path
                d="M12.2 24.5V47.4M15 24.5V44.8"
                stroke="#FBF6E8"
                strokeWidth="1.2"
                strokeLinecap="round"
                opacity="0.58"
              />
              <path
                d="M35.5 24.5V47.4"
                stroke="#8F7E64"
                strokeWidth="0.85"
                strokeLinecap="round"
                opacity="0.42"
              />

              {/* Classic Parchment Label on Bottle Front */}
              <rect
                x="15.2"
                y="31.5"
                width="17.6"
                height="11.2"
                rx="0.8"
                fill="#FBF6E8"
                stroke="#2B2418"
                strokeWidth="0.9"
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
