import React, {
  forwardRef,
  useEffect,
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
  className?: string;
}

const DRY_DURATION_MS = 2400;

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function updateBornTimestamps(
  prevText: string,
  nextText: string,
  prevBorn: number[],
  now: number
): number[] {
  if (nextText.length === 0) return [];
  if (prevBorn.length !== prevText.length) {
    // Re-sync cleanly if mismatched
    return new Array<number>(nextText.length).fill(now - DRY_DURATION_MS - 100);
  }

  // Common prefix
  let prefix = 0;
  const minLen = Math.min(prevText.length, nextText.length);
  while (prefix < minLen && prevText[prefix] === nextText[prefix]) {
    prefix++;
  }

  // Common suffix (non-overlapping with prefix)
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
/* ===== PENCIL PAPER COMPONENT : CSS ===== */
.pp{position:relative;min-height:440px;background:#fbf6e8;border:1.5px solid #2b2418;box-shadow:4px 4px 0 #2b2418;overflow:hidden;
  background-image:repeating-linear-gradient(to bottom,transparent 0 35px,#d8ccb0 35px 36px);background-position:0 54px}
.pp:before{content:"";position:absolute;left:62px;top:0;bottom:0;width:2px;background:#d9505a;opacity:.7;pointer-events:none}
.pp-no{position:absolute;right:14px;top:10px;font:600 11px ui-monospace,monospace;color:#9c8f77;border:1px solid #b8aa8c;padding:2px 6px;transform:rotate(3deg);pointer-events:none;user-select:none}
.pp-head{position:absolute;left:78px;top:12px;font:italic 500 13px 'Playfair Display',serif;color:#9c8f77;pointer-events:none;user-select:none}
.pp-out{position:relative;padding:54px 28px 60px 78px;font:600 25px/36px 'Caveat',cursive;white-space:pre-wrap;word-break:break-word;min-height:440px;margin-top:-1px;color:#45454b;pointer-events:none;user-select:none}
.pp-out span.c{animation:pp-wipe .18s ease-out both,pp-dry 2.4s ease-out forwards}
.pp-out .ph{color:#b8aa8c;font-weight:500}
.pp-tip{display:inline-block;width:0;height:1em;vertical-align:baseline}
@keyframes pp-wipe{from{clip-path:inset(-8px 100% -8px -2px)}to{clip-path:inset(-8px -2px -8px -2px)}}
@keyframes pp-dry{from{color:#111116}to{color:#45454b}}
.pp-pen{position:absolute;left:0;top:0;width:0;height:0;z-index:2;pointer-events:none;will-change:transform}
.pp-pen svg{position:absolute;left:-11px;bottom:0;width:22px;height:124px;transform-origin:11px 100%;filter:drop-shadow(4px 6px 3px rgba(0,0,0,.22))}
.pp-ink{position:absolute;right:16px;bottom:14px;width:26px;height:38px;z-index:1;pointer-events:none}
.pp-ink i{position:absolute;inset:12px 0 0;border:2px solid #2b2418;border-radius:3px 3px 8px 8px;background:linear-gradient(to top,#5a5a62 var(--lv,100%),transparent var(--lv,100%))}
.pp-ink:before{content:"";position:absolute;left:7px;top:4px;width:12px;height:9px;border:2px solid #2b2418;border-bottom:0;background:#8a6b3a}
.pp-ta{position:absolute;inset:0;width:100%;height:100%;opacity:0;z-index:3;resize:none;border:0;cursor:text;padding:54px 28px 60px 78px;font:600 25px/36px 'Caveat',cursive;overflow:hidden;box-sizing:border-box;background:transparent;outline:none}
`;

export const PencilPaper = forwardRef<PencilPaperHandle, PencilPaperProps>(
  (
    {
      issueLabel = 'NHÁP SỐ #01',
      headerTitle = 'Bản dịch của phóng viên',
      placeholder = 'Bắt đầu viết bản dịch tại đây…',
      soundSrc = '/pencil.mp3',
      fallbackSoundSrc = '/assets/aistudio/pencil_da215c02.mp3',
      targetWords = 150,
      initialValue = '',
      muted = false,
      onChange,
      className = ''
    },
    ref
  ) => {
    const rootRef = useRef<HTMLDivElement | null>(null);
    const taRef = useRef<HTMLTextAreaElement | null>(null);
    const outRef = useRef<HTMLDivElement | null>(null);
    const penRef = useRef<HTMLDivElement | null>(null);
    const svgRef = useRef<SVGSVGElement | null>(null);
    const inkFillRef = useRef<HTMLElement | null>(null);

    // Keep latest callbacks & config in refs so RAF & event handlers never stale-close
    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;

    const targetWordsRef = useRef(targetWords);
    targetWordsRef.current = targetWords;

    const placeholderRef = useRef(placeholder);
    placeholderRef.current = placeholder;

    // Mutable animation / typing engine state
    const engineRef = useRef({
      born: [] as number[],
      tx: 0,
      ty: 0,
      px: 0,
      py: 0,
      first: true,
      lift: 0,
      tilt: 32,
      lastKey: 0,
      rub: false,
      muted: Boolean(muted),
      want: 0,
      idleT: null as ReturnType<typeof setTimeout> | null,
      prev: '',
      snd: null as HTMLAudioElement | null,
      triedFallback: false
    });

    const placeTip = (tipEl?: Element | null) => {
      const root = rootRef.current;
      const out = outRef.current;
      if (!root || !out) return;
      const tip = tipEl || out.querySelector('.pp-tip');
      if (!tip) return;
      const a = tip.getBoundingClientRect();
      const b = root.getBoundingClientRect();
      const st = engineRef.current;
      st.tx = a.left - b.left;
      st.ty = a.bottom - b.top - 3;
      if (st.first) {
        st.px = st.tx;
        st.py = st.ty;
        st.first = false;
      }
    };

    const updateInkLevel = (wordCount: number) => {
      const inkFill = inkFillRef.current;
      if (!inkFill) return;
      const target = targetWordsRef.current;
      let lv: number;
      if (target && target > 0) {
        const progress = Math.min(1, wordCount / target);
        lv = Math.max(8, 100 - progress * 92);
      } else {
        lv = Math.max(8, 100 - wordCount * 0.6);
      }
      inkFill.style.setProperty('--lv', `${lv.toFixed(1)}%`);
    };

    const renderManuscript = (emitChange: boolean) => {
      const ta = taRef.current;
      const out = outRef.current;
      if (!ta || !out) return;

      const st = engineRef.current;
      const v = ta.value;
      const now = performance.now();

      // Sync born timestamps cleanly
      if (st.born.length !== v.length) {
        st.born = updateBornTimestamps(st.prev, v, st.born, now);
      }

      const frag = document.createDocumentFragment();
      let tipEl: HTMLElement | null = null;

      if (!v) {
        const ph = document.createElement('span');
        ph.className = 'ph';
        ph.textContent = placeholderRef.current;
        frag.appendChild(ph);

        tipEl = document.createElement('i');
        tipEl.className = 'pp-tip';
        // Place tip right at the start of the placeholder line so pencil waits at line 1
        frag.insertBefore(tipEl, ph);
      } else {
        // Place pencil tip at caret when focused & editing mid-text, or at end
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
            frag.appendChild(tipEl);
          }

          const age = now - st.born[i];
          if (age < DRY_DURATION_MS) {
            flushDried();
            const span = document.createElement('span');
            span.className = 'c';
            span.textContent = v[i];
            span.style.animationDelay = `${-age}ms`;
            frag.appendChild(span);
          } else {
            driedBuf += v[i];
          }
        }

        flushDried();

        if (!tipEl) {
          tipEl = document.createElement('i');
          tipEl.className = 'pp-tip';
          frag.appendChild(tipEl);
        }
      }

      out.textContent = '';
      out.appendChild(frag);
      placeTip(tipEl);

      const words = countWords(v);
      updateInkLevel(words);

      if (emitChange && onChangeRef.current) {
        onChangeRef.current(v, words);
      }
    };

    const triggerScratch = () => {
      const st = engineRef.current;
      if (st.muted || !st.snd) return;
      st.want = 1;
      if (st.snd.paused) {
        try {
          const duration = Number.isFinite(st.snd.duration) && st.snd.duration > 1 ? st.snd.duration : 40;
          st.snd.currentTime = Math.random() * Math.min(40, duration);
        } catch {
          // Ignore seek errors before audio metadata loads
        }
        const playPromise = st.snd.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            // Autoplay or audio decode blocked silently
          });
        }
      }
      if (st.idleT) clearTimeout(st.idleT);
      st.idleT = setTimeout(() => {
        engineRef.current.want = 0;
      }, 240);
    };

    // Sync muted prop reactively
    useEffect(() => {
      const st = engineRef.current;
      st.muted = Boolean(muted);
      if (st.muted) {
        st.want = 0;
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
      if (!ta || !root || !pen || !svg) return;

      const st = engineRef.current;
      st.first = true;
      st.triedFallback = false;

      // Initialize audio
      const snd = new Audio(soundSrc);
      snd.loop = true;
      snd.volume = 0;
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
      let disposed = false;

      const loop = () => {
        if (disposed || document.hidden) {
          rafId = 0;
          return;
        }

        const now = performance.now();
        const idle = now - st.lastKey > 900;
        const vx = st.tx - st.px;
        const vy = st.ty - st.py;
        st.px += vx * 0.2;
        st.py += vy * 0.2;
        const targetLift = idle ? 16 : 0;
        st.lift += (targetLift - st.lift) * 0.1;
        const j = idle ? 0 : Math.sin(now / 21) * (st.rub ? 2.6 : 0.8);
        const targetTilt = 32 + Math.max(-12, Math.min(12, vx * 0.6));
        st.tilt += (targetTilt - st.tilt) * 0.18;

        pen.style.transform = `translate(${(st.px + (st.rub ? j * 2 : 0)).toFixed(2)}px,${(
          st.py -
          st.lift +
          (idle ? 0 : j * 0.4)
        ).toFixed(2)}px)`;
        svg.style.transform = `rotate(${(st.tilt + j).toFixed(2)}deg)`;

        if (st.snd) {
          st.snd.volume = Math.max(
            0,
            Math.min(1, st.snd.volume + ((st.want ? 0.85 : 0) - st.snd.volume) * 0.18)
          );
          if (!st.want && st.snd.volume < 0.02 && !st.snd.paused) {
            st.snd.pause();
          }
        }

        // Pause RAF completely once pencil is idle, audio paused, and motion settled (zero idle CPU)
        const settled =
          idle &&
          !st.want &&
          (!st.snd || st.snd.paused) &&
          Math.abs(st.tx - st.px) < 0.08 &&
          Math.abs(st.ty - st.py) < 0.08 &&
          Math.abs(targetLift - st.lift) < 0.08 &&
          Math.abs(targetTilt - st.tilt) < 0.08;

        if (settled) {
          rafId = 0;
          return;
        }

        rafId = requestAnimationFrame(loop);
      };

      const ensureLoopRunning = () => {
        if (disposed || document.hidden || rafId !== 0) return;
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
          st.want = 0;
          if (st.snd && !st.snd.paused) {
            st.snd.pause();
          }
        } else {
          ensureLoopRunning();
        }
      };

      ta.addEventListener('input', handleInput);
      ta.addEventListener('click', handleCaretMove);
      ta.addEventListener('keyup', handleCaretMove);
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
        ta.removeEventListener('input', handleInput);
        ta.removeEventListener('click', handleCaretMove);
        ta.removeEventListener('keyup', handleCaretMove);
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
          // Ignore cleanup errors
        }
        st.snd = null;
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
          // Mark programmatically loaded text as dried so old drafts don't flash-animate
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
          if (st.muted) st.want = 0;
        },
        focus: () => {
          taRef.current?.focus();
        }
      }),
      []
    );

    return (
      <div className={className}>
        <style>{PENCIL_PAPER_STYLES}</style>
        <div
          ref={rootRef}
          className="pp"
          data-label={issueLabel}
          data-title={headerTitle}
          data-sound={soundSrc}
        >
          <div className="pp-no">{issueLabel}</div>
          <div className="pp-head">{headerTitle}</div>
          <div ref={outRef} className="pp-out" />
          <div ref={penRef} className="pp-pen" aria-hidden="true">
            <svg ref={svgRef} viewBox="0 0 22 124">
              <rect x="4" y="0" width="14" height="8" rx="3" fill="#e79ba3" />
              <rect x="4" y="8" width="14" height="9" fill="#b9bcc2" />
              <rect x="4" y="17" width="14" height="83" fill="#f2c230" />
              <rect x="4" y="17" width="5" height="83" fill="#d9a417" />
              <rect x="15" y="17" width="3" height="83" fill="#ffe27a" />
              <path d="M4 100h14l-7 24z" fill="#e8c9a0" />
              <path d="M8.5 114.5h5L11 124z" fill="#3a3a40" />
            </svg>
          </div>
          <div className="pp-ink" aria-hidden="true">
            <i ref={inkFillRef} />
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

PencilPaper.displayName = 'PencilPaper';
export default PencilPaper;
