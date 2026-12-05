import React, {
  forwardRef,
  useEffect,
  useId,
  useImperativeHandle,
  useRef
} from 'react';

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
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onKeyUp?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  /** Nếu truyền, lọ mực góc dưới phải nhận click (không đổi giao diện). */
  onInkwellClick?: () => void;
  /** Giới hạn chiều cao tối đa tờ giấy (px, ví dụ 235) kèm cuộn mượt khi bật bàn phím ảo. */
  compactMaxHeight?: number;
  className?: string;
}

const DRY_DURATION_MS = 2400;
const PENCIL_GAIN_BOOST = 3.0; // 3x real amplification via Web Audio GainNode + DynamicsCompressorNode
const REST_TILT_DEG = 39; // Natural drafting pencil angle (35–45°)

// Single shared AudioContext across PencilPaper mounts to avoid browser context limit & leaks
let sharedPencilAudioContext: AudioContext | null = null;

function getSharedPencilAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (sharedPencilAudioContext && sharedPencilAudioContext.state !== 'closed') {
    return sharedPencilAudioContext;
  }
  const AudioCtxCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtxCtor) return null;
  try {
    sharedPencilAudioContext = new AudioCtxCtor();
    return sharedPencilAudioContext;
  } catch {
    return null;
  }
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
  background-image:
    radial-gradient(ellipse at 50% 42%, transparent 58%, rgba(132,102,58,0.09) 100%),
    repeating-linear-gradient(to bottom, transparent 0 35px, #d8ccb0 35px 36px);
  background-position:0 0, 0 54px;
}
.pp.pp-compact .pp-surface{
  background-position:0 0, 0 42px;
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
}
.pp-corner{
  position:absolute;
  width:10px;
  height:10px;
  pointer-events:none;
  border-color:#9e8d71;
  opacity:0.65;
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
  word-break:break-word;
  min-height:440px;
  margin-top:-1px;
  color:#404046;
  pointer-events:none;
  user-select:none;
}
.pp.pp-compact .pp-out{
  min-height:100%;
  padding:42px 26px 48px 74px;
  will-change:transform;
}
.pp-out span.c-fresh{animation:pp-wipe .14s ease-out both,pp-dry 2.4s ease-out forwards}
.pp-out span.c-dry{animation:pp-dry 2.4s ease-out forwards}
.pp-out .ph{color:#b4a588;font-weight:500}
.pp-tip{display:inline;font-style:normal;letter-spacing:0;pointer-events:none}
@keyframes pp-wipe{from{clip-path:inset(-8px 100% -8px -2px)}to{clip-path:inset(-8px -2px -8px -2px)}}
@keyframes pp-dry{from{color:#111116}to{color:#404046}}
/* Unclipped floating pencil layer (always 100% visible even on line 1) */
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
}
.pp.pp-compact .pp-ta{
  padding:42px 26px 48px 74px;
  overflow-y:auto;
  overscroll-behavior:contain;
}
`;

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
    const surfaceRef = useRef<HTMLDivElement | null>(null);
    const taRef = useRef<HTMLTextAreaElement | null>(null);
    const outRef = useRef<HTMLDivElement | null>(null);
    const penRef = useRef<HTMLDivElement | null>(null);
    const svgRef = useRef<SVGSVGElement | null>(null);
    const shadowRef = useRef<HTMLDivElement | null>(null);
    const inkRectRef = useRef<SVGRectElement | null>(null);
    const inkMeniscusRef = useRef<SVGEllipseElement | null>(null);

    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;

    const targetWordsRef = useRef(targetWords);
    targetWordsRef.current = targetWords;

    const placeholderRef = useRef(placeholder);
    placeholderRef.current = placeholder;

    const engineRef = useRef({
      born: [] as number[],
      tx: 0,
      ty: 0,
      px: 0,
      py: 0,
      first: true,
      lift: 11,
      tilt: REST_TILT_DEG + 3,
      strokeAmp: 0,
      lastKey: 0,
      rub: false,
      muted: Boolean(muted),
      want: 0,
      idleT: null as ReturnType<typeof setTimeout> | null,
      pauseAudioT: null as ReturnType<typeof setTimeout> | null,
      seededAudioOffset: false,
      prev: '',
      snd: null as HTMLAudioElement | null,
      triedFallback: false,
      audioCtx: null as AudioContext | null,
      sourceNode: null as MediaElementAudioSourceNode | null,
      presenceFilter: null as BiquadFilterNode | null,
      gainNode: null as GainNode | null,
      compressorNode: null as DynamicsCompressorNode | null,
      currentGain: 0,
      reducedMotion: false
    });

    const compactMaxHeightRef = useRef(compactMaxHeight);
    compactMaxHeightRef.current = compactMaxHeight;

    const tipElRef = useRef<HTMLElement | null>(null);
    const tipMeasureRafRef = useRef<number>(0);

    const syncScrollTransform = () => {
      const ta = taRef.current;
      const out = outRef.current;
      const surface = surfaceRef.current;
      if (!ta || !out) return;
      const stTop = compactMaxHeightRef.current ? ta.scrollTop : 0;
      out.style.transform = stTop > 0 ? `translate3d(0, ${-stTop}px, 0)` : '';
      if (surface) {
        const basePad = compactMaxHeightRef.current ? 42 : 54;
        surface.style.backgroundPosition = `0 0, 0 ${basePad - stTop}px`;
      }
    };

    const placeTip = (tipEl?: Element | null) => {
      const root = rootRef.current;
      const out = outRef.current;
      const ta = taRef.current;
      if (!root || !out) return;
      const tip = tipEl || tipElRef.current || out.querySelector('.pp-tip');
      if (!tip || !tip.isConnected) return;
      const b = root.getBoundingClientRect();
      if (b.width === 0) return;

      let a = tip.getBoundingClientRect();
      const maxH = compactMaxHeightRef.current;

      // Keep active handwriting line comfortably visible inside compact scrollable sheet
      if (maxH && ta) {
        const relBottom = a.bottom - b.top;
        const relTop = a.top - b.top;
        if (relBottom > maxH - 24) {
          ta.scrollTop += relBottom - (maxH - 34);
          syncScrollTransform();
          a = tip.getBoundingClientRect();
        } else if (relTop < 32 && ta.scrollTop > 0) {
          ta.scrollTop = Math.max(0, ta.scrollTop - (36 - relTop));
          syncScrollTransform();
          a = tip.getBoundingClientRect();
        }
      }

      const st = engineRef.current;
      st.tx = a.left - b.left;
      const rawTy = a.bottom - b.top - 3;
      st.ty = maxH ? Math.max(28, Math.min(maxH - 14, rawTy)) : rawTy;
      if (st.first) {
        st.px = st.tx;
        st.py = st.ty;
        st.first = false;
      }
    };

    const schedulePlaceTip = () => {
      if (tipMeasureRafRef.current) return;
      tipMeasureRafRef.current = requestAnimationFrame(() => {
        tipMeasureRafRef.current = 0;
        syncScrollTransform();
        placeTip(tipElRef.current);
      });
    };

    const updateInkLevel = (wordCount: number) => {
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

      // Bottle liquid chamber spans y = 24 to y = 49 (height = 25)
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

    const ensureAudioGraph = () => {
      const st = engineRef.current;
      if (!st.snd) return;

      if (st.audioCtx) {
        if (st.audioCtx.state === 'suspended') {
          st.audioCtx.resume().catch(() => {});
        }
        return;
      }

      const ctx = getSharedPencilAudioContext();
      if (!ctx) return;

      try {
        const source = ctx.createMediaElementSource(st.snd);

        // Mid-high presence lift so graphite-on-paper friction sounds crisp & realistic
        const presence = ctx.createBiquadFilter();
        presence.type = 'peaking';
        presence.frequency.value = 2800;
        presence.Q.value = 0.9;
        presence.gain.value = 3.5;

        // 3x amplification GainNode (exceeds HTMLAudioElement.volume 1.0 limit)
        const gainNode = ctx.createGain();
        gainNode.gain.setValueAtTime(0, ctx.currentTime);

        // DynamicsCompressorNode prevents distortion/clipping at 3x boost
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.setValueAtTime(-8, ctx.currentTime);
        compressor.knee.setValueAtTime(12, ctx.currentTime);
        compressor.ratio.setValueAtTime(6, ctx.currentTime);
        compressor.attack.setValueAtTime(0.003, ctx.currentTime);
        compressor.release.setValueAtTime(0.08, ctx.currentTime);

        source.connect(presence);
        presence.connect(gainNode);
        gainNode.connect(compressor);
        compressor.connect(ctx.destination);

        st.snd.volume = 1.0;
        st.audioCtx = ctx;
        st.sourceNode = source;
        st.presenceFilter = presence;
        st.gainNode = gainNode;
        st.compressorNode = compressor;
        st.currentGain = 0;

        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
      } catch {
        // Fallback safely to native HTMLAudioElement volume if Web Audio fails
        st.audioCtx = null;
        st.gainNode = null;
      }
    };

    const silenceAudioImmediately = () => {
      const st = engineRef.current;
      st.want = 0;
      if (st.idleT) {
        clearTimeout(st.idleT);
        st.idleT = null;
      }
      if (st.pauseAudioT) {
        clearTimeout(st.pauseAudioT);
        st.pauseAudioT = null;
      }
      if (st.gainNode && st.audioCtx) {
        try {
          const now = st.audioCtx.currentTime;
          st.gainNode.gain.cancelScheduledValues(now);
          st.gainNode.gain.setTargetAtTime(0, now, 0.012);
        } catch {
          // Ignore AudioParam errors on closed context
        }
      }
      st.currentGain = 0;
      if (st.snd && !st.snd.paused) {
        try {
          if (!st.gainNode) {
            st.snd.volume = 0;
          }
          st.snd.pause();
        } catch {
          // Ignore pause errors
        }
      }
    };

    const renderManuscript = (emitChange: boolean) => {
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

        let driedBuf = '';
        const flushDried = () => {
          if (driedBuf.length > 0) {
            frag.appendChild(document.createTextNode(driedBuf));
            driedBuf = '';
          }
        };

        for (let i = 0; i < v.length; i++) {
          if (i === caretPos) {
            flushDried();
            tipEl = document.createElement('i');
            tipEl.className = 'pp-tip';
            tipEl.textContent = '\u200B';
            frag.appendChild(tipEl);
          }

          const age = now - st.born[i];
          if (age < DRY_DURATION_MS) {
            flushDried();
            const span = document.createElement('span');
            if (age < 36) {
              span.className = 'c-fresh';
            } else {
              span.className = 'c-dry';
              span.style.animationDelay = `${-Math.round(age)}ms`;
            }
            span.textContent = v[i];
            frag.appendChild(span);
          } else {
            driedBuf += v[i];
          }
        }

        flushDried();

        if (!tipEl) {
          tipEl = document.createElement('i');
          tipEl.className = 'pp-tip';
          tipEl.textContent = '\u200B';
          frag.appendChild(tipEl);
        }
      }

      out.textContent = '';
      out.appendChild(frag);
      tipElRef.current = tipEl;
      if (st.first) {
        syncScrollTransform();
        placeTip(tipEl);
      } else {
        schedulePlaceTip();
      }

      const words = countWords(v);
      updateInkLevel(words);

      if (emitChange && onChangeRef.current) {
        onChangeRef.current(v, words);
      }
    };

    const triggerScratch = () => {
      const st = engineRef.current;
      if (st.muted || !st.snd) return;

      ensureAudioGraph();
      st.want = 1;

      if (st.pauseAudioT) {
        clearTimeout(st.pauseAudioT);
        st.pauseAudioT = null;
      }

      if (st.gainNode && st.audioCtx) {
        try {
          const now = st.audioCtx.currentTime;
          st.gainNode.gain.cancelScheduledValues(now);
          // 14ms attack on WebAudio thread — zero main-thread blocking during 100+ WPM typing
          st.gainNode.gain.setTargetAtTime(PENCIL_GAIN_BOOST, now, 0.014);
          st.currentGain = PENCIL_GAIN_BOOST;
        } catch {
          // Ignore AudioParam scheduling error
        }
      } else {
        st.snd.volume = 1;
      }

      if (st.snd.paused) {
        if (!st.seededAudioOffset) {
          st.seededAudioOffset = true;
          try {
            const duration =
              Number.isFinite(st.snd.duration) && st.snd.duration > 2 ? st.snd.duration : 0;
            if (duration > 2) {
              st.snd.currentTime = Math.random() * Math.min(30, duration - 1);
            }
          } catch {
            // Ignore seek errors before metadata loads
          }
        }
        const playPromise = st.snd.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {});
        }
      }

      if (st.idleT) clearTimeout(st.idleT);
      st.idleT = setTimeout(() => {
        const cur = engineRef.current;
        cur.want = 0;
        if (cur.gainNode && cur.audioCtx) {
          try {
            const now = cur.audioCtx.currentTime;
            cur.gainNode.gain.cancelScheduledValues(now);
            cur.gainNode.gain.setTargetAtTime(0, now, 0.045);
            cur.currentGain = 0;
          } catch {
            // Ignore AudioParam error
          }
        }
        cur.pauseAudioT = setTimeout(() => {
          const latest = engineRef.current;
          if (!latest.want && latest.snd && !latest.snd.paused) {
            try {
              latest.snd.pause();
            } catch {}
          }
        }, 520);
      }, 240);
    };

    // Sync muted prop reactively
    useEffect(() => {
      const st = engineRef.current;
      st.muted = Boolean(muted);
      if (st.muted) {
        silenceAudioImmediately();
      }
    }, [muted]);

    // Sync inkwell if targetWords changes (e.g., switching stories)
    useEffect(() => {
      const ta = taRef.current;
      if (ta) {
        updateInkLevel(countWords(ta.value));
      }
    }, [targetWords]);

    const wakeLoopRef = useRef<(() => void) | null>(null);

    // Main lifecycle: audio, RAF loop (auto-pauses when hidden or idle), listeners, ResizeObserver, full cleanup
    useEffect(() => {
      const ta = taRef.current;
      const root = rootRef.current;
      const pen = penRef.current;
      const svg = svgRef.current;
      const shadow = shadowRef.current;
      if (!ta || !root || !pen || !svg) return;

      const st = engineRef.current;
      st.first = true;
      st.triedFallback = false;
      st.reducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      // Initialize audio element (amplified 3x through Web Audio GainNode + DynamicsCompressorNode)
      const snd = new Audio(soundSrc);
      snd.crossOrigin = 'anonymous';
      snd.loop = true;
      snd.volume = 1.0;
      snd.preload = 'auto';

      const handleAudioError = () => {
        if (!st.triedFallback && fallbackSoundSrc && snd.src.indexOf(fallbackSoundSrc) === -1) {
          st.triedFallback = true;
          snd.src = fallbackSoundSrc;
        }
      };
      snd.addEventListener('error', handleAudioError);
      st.snd = snd;

      // Seed initial value as already dried
      const startVal = initialValue || '';
      ta.value = startVal;
      st.prev = startVal;
      st.born = new Array<number>(startVal.length).fill(
        performance.now() - DRY_DURATION_MS - 1000
      );

      renderManuscript(false);

      let rafId = 0;
      let lastFrameTime = performance.now();
      let disposed = false;

      const loop = (frameNow: number) => {
        if (disposed || document.hidden) {
          rafId = 0;
          return;
        }

        const now = frameNow || performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
        lastFrameTime = now;

        // Active writing window (~250ms after last keystroke), then smooth exponential settle to rest
        const activeWriting = now - st.lastKey <= 250;

        const alphaPos = 1 - Math.exp(-28 * dt);
        const alphaLift = 1 - Math.exp(-15 * dt);
        const alphaTilt = 1 - Math.exp(-20 * dt);
        const alphaStroke = 1 - Math.exp(-18 * dt);

        const dx = st.tx - st.px;
        const dy = st.ty - st.py;

        // Prevent giant sweep if caret jumped across multiple paragraphs; otherwise glide smoothly
        if (Math.hypot(dx, dy) > 420) {
          st.px += dx * 0.55;
          st.py += dy * 0.55;
        } else {
          st.px += dx * alphaPos;
          st.py += dy * alphaPos;
        }

        const targetLift = activeWriting ? 0 : 11;
        st.lift += (targetLift - st.lift) * alphaLift;

        const targetStrokeAmp =
          activeWriting && !st.reducedMotion ? (st.rub ? 1.85 : 1.0) : 0;
        st.strokeAmp += (targetStrokeAmp - st.strokeAmp) * alphaStroke;

        // Natural subtle graphite nib rhythm while actively writing, smoothly damped to 0 on rest
        const rawWave = Math.sin(now * 0.046) * 0.62 + Math.cos(now * 0.029) * 0.34;
        const j = rawWave * st.strokeAmp;

        const targetTilt = activeWriting
          ? REST_TILT_DEG + Math.max(-5, Math.min(7.5, dx * 0.36))
          : REST_TILT_DEG + 2.5;
        st.tilt += (targetTilt - st.tilt) * alphaTilt;

        const penX = st.px + (st.rub ? j * 1.45 : j * 0.22);
        const penY = st.py - st.lift + j * 0.32;

        pen.style.transform = `translate3d(${penX.toFixed(2)}px,${penY.toFixed(2)}px,0)`;
        svg.style.transform = `translate3d(0,0,0) rotate(${(st.tilt + j * 0.72).toFixed(2)}deg)`;

        if (shadow) {
          const shadowDx = st.lift * 0.52;
          const shadowDy = st.lift * 1.38;
          const shadowScaleX = 1 + st.lift * 0.014;
          const shadowScaleY = 1 + st.lift * 0.016;
          const shadowOpacity = Math.max(0.3, 0.9 - st.lift * 0.03);
          shadow.style.transform = `translate3d(${shadowDx.toFixed(2)}px,${shadowDy.toFixed(
            2
          )}px,0) rotate(-14deg) scale(${shadowScaleX.toFixed(3)},${shadowScaleY.toFixed(3)})`;
          shadow.style.opacity = shadowOpacity.toFixed(2);
        }

        // Fallback volume ramp only when WebAudio GainNode is unavailable
        if (st.snd && !st.gainNode) {
          const targetVol = st.want && !st.muted ? 1 : 0;
          const alphaVol = 1 - Math.exp(-16 * dt);
          st.snd.volume = Math.max(
            0,
            Math.min(1, st.snd.volume + (targetVol - st.snd.volume) * alphaVol)
          );
          if (!st.want && st.snd.volume < 0.02 && !st.snd.paused) {
            st.snd.pause();
          }
        }

        // Auto-sleep RAF once >250ms idle and all springs/dampers have settled (zero idle CPU)
        const settled =
          !activeWriting &&
          !st.want &&
          st.strokeAmp < 0.02 &&
          Math.abs(st.tx - st.px) < 0.06 &&
          Math.abs(st.ty - st.py) < 0.06 &&
          Math.abs(targetLift - st.lift) < 0.06 &&
          Math.abs(targetTilt - st.tilt) < 0.06;

        if (settled) {
          pen.style.transform = `translate3d(${st.tx.toFixed(2)}px,${(st.ty - targetLift).toFixed(2)}px,0)`;
          svg.style.transform = `translate3d(0,0,0) rotate(${targetTilt.toFixed(2)}deg)`;
          rafId = 0;
          return;
        }

        rafId = requestAnimationFrame(loop);
      };

      const ensureLoopRunning = () => {
        if (disposed || document.hidden || rafId !== 0) return;
        lastFrameTime = performance.now();
        rafId = requestAnimationFrame(loop);
      };
      wakeLoopRef.current = ensureLoopRunning;

      const handleInput = () => {
        const now = performance.now();
        const nextVal = ta.value;
        st.rub = nextVal.length < st.prev.length;
        st.born = updateBornTimestamps(st.prev, nextVal, st.born, now);
        st.prev = nextVal;
        st.lastKey = now;
        renderManuscript(true);
        triggerScratch();
        ensureLoopRunning();
      };

      const handleCaretMove = () => {
        renderManuscript(false);
        ensureLoopRunning();
      };

      const handleKeyUpCaret = (e: KeyboardEvent) => {
        if (NAVIGATION_KEYS.has(e.key)) {
          renderManuscript(false);
          ensureLoopRunning();
        }
      };

      const handleTaScroll = () => {
        syncScrollTransform();
        schedulePlaceTip();
        ensureLoopRunning();
      };

      const handleResize = () => {
        placeTip();
        ensureLoopRunning();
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

      ta.addEventListener('input', handleInput);
      ta.addEventListener('click', handleCaretMove);
      ta.addEventListener('keyup', handleKeyUpCaret);
      ta.addEventListener('scroll', handleTaScroll, { passive: true });
      window.addEventListener('resize', handleResize);
      document.addEventListener('visibilitychange', handleVisibilityChange);

      let ro: ResizeObserver | null = null;
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(() => {
          placeTip();
          ensureLoopRunning();
        });
        ro.observe(root);
      }

      ensureLoopRunning();

      return () => {
        disposed = true;
        wakeLoopRef.current = null;
        if (rafId !== 0) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        if (st.idleT) {
          clearTimeout(st.idleT);
          st.idleT = null;
        }
        if (st.pauseAudioT) {
          clearTimeout(st.pauseAudioT);
          st.pauseAudioT = null;
        }
        if (tipMeasureRafRef.current) {
          cancelAnimationFrame(tipMeasureRafRef.current);
          tipMeasureRafRef.current = 0;
        }
        ta.removeEventListener('input', handleInput);
        ta.removeEventListener('click', handleCaretMove);
        ta.removeEventListener('keyup', handleKeyUpCaret);
        ta.removeEventListener('scroll', handleTaScroll);
        window.removeEventListener('resize', handleResize);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        if (ro) {
          ro.disconnect();
        }
        snd.removeEventListener('error', handleAudioError);
        try {
          snd.pause();
          snd.src = '';
        } catch {
          // Ignore audio element cleanup errors
        }
        try {
          st.sourceNode?.disconnect();
          st.presenceFilter?.disconnect();
          st.gainNode?.disconnect();
          st.compressorNode?.disconnect();
        } catch {
          // Ignore Web Audio cleanup errors
        }
        st.snd = null;
        st.audioCtx = null;
        st.sourceNode = null;
        st.presenceFilter = null;
        st.gainNode = null;
        st.compressorNode = null;
        st.currentGain = 0;
        st.want = 0;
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
          ta.value = nextVal;
          st.prev = nextVal;
          st.born = new Array<number>(nextVal.length).fill(
            performance.now() - DRY_DURATION_MS - 1000
          );
          st.first = true;
          renderManuscript(false);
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

    // Re-sync scroll & tip position cleanly whenever compactMaxHeight toggles
    useEffect(() => {
      const ta = taRef.current;
      if (ta && !compactMaxHeight) {
        ta.scrollTop = 0;
      }
      syncScrollTransform();
      schedulePlaceTip();
      wakeLoopRef.current?.();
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
          {/* Clipped inner manuscript sheet: ruled lines, double margin rule, vintage corner ticks */}
          <div ref={surfaceRef} className="pp-surface" aria-hidden="true">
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

          {/* Unclipped floating Vintage Editorial Hexagonal Pencil + Soft Paper Contact Shadow */}
          <div ref={penRef} className="pp-pen" aria-hidden="true">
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
            onKeyDown={onKeyDown}
            onKeyUp={onKeyUp}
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
