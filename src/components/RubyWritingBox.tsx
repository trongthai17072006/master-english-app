import React, { useEffect, useRef, useState, useCallback, forwardRef, useImperativeHandle } from 'react';
import { AUDIO_B64 } from '../data/rubyTypingAudioB64';
import {
  FixedStepSpring,
  sharedMotionTicker,
  getSharedStudioAudioContextIfReady,
  scheduleSharedStudioAudioContext
} from '../utils/motionEngine';

export interface RubyWritingToolbarControls {
  soundOn: boolean;
  toggleSound: () => void;
  showStage: boolean;
  toggleStage: () => void;
  hasRealAudio: boolean;
  triggerUploadMp3: () => void;
}

/** Điều khiển bàn phím ảo từ bên ngoài (dùng cho trang Bàn biên dịch). */
export interface TypingDeskStageHandle {
  handleKeyDown: (e: KeyboardEvent) => void;
  handleKeyUp: (e: KeyboardEvent) => void;
  handleCharInput: (char: string) => void;
  refreshLayout: () => void;
}

interface RubyWritingBoxProps {
  /** Chỉ hiển thị sân khấu bàn phím + linh vật, không có khung viết (ô nhập do trang khác cung cấp). */
  stageOnly?: boolean;
  /** Phiên bản thu gọn chiều dọc để ghim cố định (sticky bottom) trên màn hình laptop. */
  compact?: boolean;
  value: string;
  onChange: (newValue: string) => void;
  placeholder?: string;
  minHeight?: number;
  renderToolbar?: (controls: RubyWritingToolbarControls) => React.ReactNode;
}

// Mốc thời gian (giây) của từng tiếng gõ trong file mp3 – mỗi phím phát một tiếng ngẫu nhiên
const ONSETS = [
  0.085, 0.285, 0.36, 0.53, 0.67, 0.81, 0.885, 1.05, 1.335, 1.43, 1.515, 1.595,
  1.77, 1.93, 2.005, 2.23, 2.325, 2.41, 2.56, 2.64, 2.84, 2.99, 3.67, 3.76,
  3.865, 4.035, 4.155, 4.25, 4.34, 4.65, 5.06, 5.24, 5.375, 5.68, 5.765, 6.025,
  6.125, 6.58, 6.745, 6.835, 7.075, 7.245, 7.555, 7.685, 7.83, 7.955
];
const VOLUME = 0.8;

const PUNCT: Record<string, string> = {
  '`': 'Backquote', '-': 'Minus', '=': 'Equal', '[': 'BracketLeft', ']': 'BracketRight',
  '\\': 'Backslash', ';': 'Semicolon', "'": 'Quote', ',': 'Comma', '.': 'Period', '/': 'Slash'
};

interface KeyDef {
  code: string;
  label: string;
  ch?: string;
  w?: number;
  cls?: string;
}

const k = (ch: string, w?: number): KeyDef => ({
  code: /^[a-z]$/i.test(ch) ? 'Key' + ch.toUpperCase() : /^\d$/.test(ch) ? 'Digit' + ch : PUNCT[ch],
  label: ch,
  ch: ch.toLowerCase(),
  w
});
const sp = (code: string, label: string, w?: number): KeyDef => ({ code, label, w });
const chars = (s: string): KeyDef[] => [...s].map(c => k(c));

const ROWS: KeyDef[][] = [
  [...chars('`1234567890-='), sp('Backspace', '⌫', 1.9)],
  [sp('Tab', '⇥', 1.5), ...chars('QWERTYUIOP[]'), k('\\', 1.5)],
  [sp('CapsLock', '⇪', 1.8), ...chars("ASDFGHJKL;'"), sp('Enter', '⏎', 2.2)],
  [sp('ShiftLeft', '⇧', 2.3), ...chars('ZXCVBNM,./'), sp('ShiftRight', '⇧', 2.7)],
  [{ code: 'Space', label: '', ch: ' ', cls: 'space' }]
];

const MAX_KB_VOICES = 5;
const activeKbVoices: { src: AudioBufferSourceNode; g: GainNode }[] = [];
let sharedAbuf: AudioBuffer | null = null;
let sharedRawAudioBytes: ArrayBuffer | null = null;
let sharedKbDecodeStarted = false;

function getPredecodedAudioBytes(): ArrayBuffer {
  if (!sharedRawAudioBytes) {
    sharedRawAudioBytes = b64ToBuf(AUDIO_B64);
  }
  return sharedRawAudioBytes.slice(0);
}

function b64ToBuf(b: string): ArrayBuffer {
  const bin = atob(b);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u.buffer;
}

const KeyCap = React.memo<KeyCapProps>(({ def, onRegister }) => {
  const bindRef = useCallback(
    (el: HTMLDivElement | null) => {
      onRegister(def, el);
    },
    [def, onRegister]
  );

  return (
    <div
      ref={bindRef}
      className={`key-wrap ${def.cls || ''}`}
      style={def.w ? ({ '--w': def.w } as React.CSSProperties) : undefined}
    >
      <span className="key-under" aria-hidden="true" />
      <div
        translate="no"
        className={`key notranslate ${def.cls || ''}${!def.ch ? ' mod' : ''}`}
        data-code={def.code}
      >
        {def.label}
      </div>
    </div>
  );
});
KeyCap.displayName = 'KeyCap';

const KeyboardGrid = React.memo<{ onRegisterKey: (def: KeyDef, el: HTMLDivElement | null) => void }>(
  ({ onRegisterKey }) => (
    <div id="kb">
      {ROWS.map((r, i) => (
        <div key={i} className={`row${i === ROWS.length - 1 ? ' last' : ''}`}>
          {r.map((d) => (
            <KeyCap key={d.code} def={d} onRegister={onRegisterKey} />
          ))}
        </div>
      ))}
    </div>
  )
);
KeyboardGrid.displayName = 'KeyboardGrid';

interface KeyCapProps {
  def: KeyDef;
  onRegister: (def: KeyDef, el: HTMLDivElement | null) => void;
}

export const RubyWritingBox = forwardRef<TypingDeskStageHandle, RubyWritingBoxProps>(({
  stageOnly = false,
  compact = false,
  value,
  onChange,
  placeholder = 'Bắt đầu viết tại đây…',
  minHeight = 230,
  renderToolbar
}, handleRef) => {
  const paperRef = useRef<HTMLDivElement>(null);
  const displayRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const caretRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const bodyElRef = useRef<SVGGElement>(null);
  const eyesGazeRef = useRef<SVGGElement>(null);
  const pawLRef = useRef<SVGGElement>(null);
  const pawRRef = useRef<SVGGElement>(null);
  const armLRef = useRef<SVGGElement>(null);
  const armRRef = useRef<SVGGElement>(null);
  const wcRef = useRef<HTMLElement>(null);

  const keyMapRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const byCharRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const registerKeyRef = useCallback((d: KeyDef, el: HTMLDivElement | null) => {
    if (el) {
      keyMapRef.current.set(d.code, el);
      if (d.ch) byCharRef.current.set(d.ch, el);
    } else {
      keyMapRef.current.delete(d.code);
      if (d.ch) byCharRef.current.delete(d.ch);
    }
  }, []);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const [soundOn, setSoundOn] = useState<boolean>(() => {
    try {
      return localStorage.getItem('typing-sound') !== 'off';
    } catch {
      return true;
    }
  });
  const soundOnRef = useRef(soundOn);
  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  const [showStage, setShowStage] = useState<boolean>(true);
  const lastIdxRef = useRef<number>(-1);

  const ensureAudioWarmedAsync = useCallback(() => {
    const existingCtx = getSharedStudioAudioContextIfReady();
    if (existingCtx) {
      if (existingCtx.state === 'suspended') {
        existingCtx.resume().catch(() => {});
      }
      if (!sharedAbuf && !sharedKbDecodeStarted) {
        sharedKbDecodeStarted = true;
        existingCtx
          .decodeAudioData(getPredecodedAudioBytes())
          .then(b => {
            sharedAbuf = b;
          })
          .catch(() => {
            sharedKbDecodeStarted = false;
          });
      }
      return;
    }

    scheduleSharedStudioAudioContext((ctx) => {
      if (!sharedAbuf && !sharedKbDecodeStarted) {
        sharedKbDecodeStarted = true;
        ctx
          .decodeAudioData(getPredecodedAudioBytes())
          .then(b => {
            sharedAbuf = b;
          })
          .catch(() => {
            sharedKbDecodeStarted = false;
          });
      }
    }, 180);
  }, []);

  const initAudio = useCallback(() => {
    ensureAudioWarmedAsync();
  }, [ensureAudioWarmedAsync]);

  const playClick = useCallback((code: string) => {
    const ctx = getSharedStudioAudioContextIfReady();
    if (!soundOnRef.current || !ctx || !sharedAbuf) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const t = ctx.currentTime;
    while (activeKbVoices.length >= MAX_KB_VOICES) {
      const oldest = activeKbVoices.shift();
      if (oldest) {
        try {
          oldest.g.gain.cancelScheduledValues(t);
          oldest.g.gain.setTargetAtTime(0.0001, t, 0.008);
          oldest.src.stop(t + 0.03);
        } catch {}
      }
    }
    let i: number;
    do {
      i = Math.floor(Math.random() * ONSETS.length);
    } while (i === lastIdxRef.current && ONSETS.length > 1);
    lastIdxRef.current = i;
    const st = Math.max(0, ONSETS[i] - 0.012);
    const next = i + 1 < ONSETS.length ? ONSETS[i + 1] : sharedAbuf.duration;
    const dur = Math.min(0.24, Math.max(0.09, next - ONSETS[i] + 0.012));
    const heavy = /^(Space|Enter|Backspace)$/.test(code);
    const src = ctx.createBufferSource();
    src.buffer = sharedAbuf;
    src.playbackRate.value = (heavy ? 0.86 : 1) * (0.95 + Math.random() * 0.1);
    const g = ctx.createGain();
    const v = VOLUME * (0.95 + Math.random() * 0.1);
    g.gain.setValueAtTime(v, t);
    g.gain.setValueAtTime(v, t + dur - 0.035);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    src.connect(g);
    g.connect(ctx.destination);
    const entry = { src, g };
    activeKbVoices.push(entry);
    src.onended = () => {
      const idx = activeKbVoices.indexOf(entry);
      if (idx !== -1) activeKbVoices.splice(idx, 1);
      try {
        src.disconnect();
        g.disconnect();
      } catch {}
    };
    src.start(t, st, dur);
  }, []);

  const toggleSound = useCallback(() => {
    setSoundOn(prev => {
      const next = !prev;
      soundOnRef.current = next;
      try {
        localStorage.setItem('typing-sound', next ? 'on' : 'off');
      } catch {
        // ignore
      }
      return next;
    });
    initAudio();
    taRef.current?.focus();
  }, [initAudio]);

  const toggleStage = useCallback(() => {
    setShowStage(prev => !prev);
  }, []);

  // Store imperative render, layout & direct key handlers so stageOnly avoids synthetic DOM event dispatch
  const syncAndRenderRef = useRef<(() => void) | null>(null);
  const layoutFnRef = useRef<(() => void) | null>(null);
  const directKeyDownRef = useRef<((e: KeyboardEvent) => void) | null>(null);
  const directKeyUpRef = useRef<((e: KeyboardEvent) => void) | null>(null);
  const directCharInputRef = useRef<((char: string) => void) | null>(null);

  useEffect(() => {
    const paper = paperRef.current;
    const display = displayRef.current;
    const ta = taRef.current;
    const caret = caretRef.current;
    const stage = stageRef.current;
    const svg = svgRef.current;
    const bodyEl = bodyElRef.current;
    const eyesGazeEl = eyesGazeRef.current;
    const pawLEl = pawLRef.current;
    const pawREl = pawRRef.current;
    const armLEl = armLRef.current;
    const armREl = armRRef.current;

    if (!paper || !display || !ta || !caret || !stage || !svg || !bodyEl || !pawLEl || !pawREl || !armLEl || !armREl) {
      return;
    }

    type KeyElementWithTimers = HTMLDivElement & { _u?: number; _t?: number };
    const pressedCodes = new Set<string>();

    function light(code: string, el: HTMLDivElement | null | undefined) {
      if (!el) return;
      const kEl = el as KeyElementWithTimers;
      clearTimeout(kEl._u);
      kEl._t = performance.now();
      el.classList.add('is-pressed');
      pressedCodes.add(code);
    }

    const unlight = (code: string, el: HTMLDivElement | null | undefined) => {
      if (!el) return;
      const kEl = el as KeyElementWithTimers;
      const w = Math.max(16, 55 - (performance.now() - (kEl._t || 0)));
      clearTimeout(kEl._u);
      kEl._u = window.setTimeout(() => {
        el.classList.remove('is-pressed');
        pressedCodes.delete(code);
      }, w);
    };

    const clearAllPressedKeys = () => {
      for (const code of pressedCodes) {
        const el = keyMapRef.current.get(code) as KeyElementWithTimers | undefined;
        if (el) {
          clearTimeout(el._u);
          el.classList.remove('is-pressed');
        }
      }
      pressedCodes.clear();
    };

    /* ========== 2. CHUYỂN ĐỘNG LÒ XO 1/240s CHUNG VỚI SHARED TICKER ========== */
    const paws = (['L', 'R'] as const).map(s => {
      const armEl = s === 'L' ? armLEl : armREl;
      return {
        side: s,
        el: s === 'L' ? pawLEl : pawREl,
        arm: armEl,
        armPaths: Array.from(armEl.querySelectorAll('path')),
        X: new FixedStepSpring(0, 680, 0.88),
        Y: new FixedStepSpring(0, 880, 0.86),
        rx: 0,
        ry: 116,
        hy: 116,
        sx: 0,
        sy: 104,
        t: 0,
        init: false
      };
    });
    const P = { L: paws[0], R: paws[1] };
    const lean = new FixedStepSpring(0, 320, 0.84, 0.02, 0.03);
    const rot = new FixedStepSpring(0, 290, 0.84, 0.02, 0.03);
    const bn = new FixedStepSpring(0, 740, 0.62, 0.02, 0.03);
    const eyeX = new FixedStepSpring(0, 680, 0.88, 0.02, 0.03);
    const eyeY = new FixedStepSpring(0, 680, 0.88, 0.02, 0.03);
    const cX = new FixedStepSpring(0, 1300, 0.88);
    const cY = new FixedStepSpring(0, 1300, 0.88);
    const springs = [lean, rot, bn, eyeX, eyeY, cX, cY, ...paws.flatMap(p => [p.X, p.Y])];

    let W = 0;
    let H = 0;
    let cx = 0;
    let alt = false;
    let cH = 0;
    let cSnap = true;
    let relaxT = 0;
    let squintT = 0;

    function renderPose(alpha: number, reducedMotion: boolean) {
      if (!bodyEl) return;
      if (reducedMotion) {
        for (const s of springs) s.settleToTarget();
      }
      const b = bn.getInterpolated(alpha);
      const leanVal = lean.getInterpolated(alpha);
      const rotVal = rot.getInterpolated(alpha);
      const bodyTop = compact ? -14 : 12;
      const baseScale = compact ? 0.72 : 1;
      const sxBody = ((1 + b * 0.01) * baseScale).toFixed(3);
      const syBody = ((1 - b * 0.01) * baseScale).toFixed(3);
      bodyEl.style.transform = `translate3d(${(cx + leanVal).toFixed(2)}px,${(bodyTop + b * 0.5).toFixed(2)}px,0) rotate(${rotVal.toFixed(2)}deg) scale(${sxBody},${syBody})`;

      if (eyesGazeEl) {
        eyesGazeEl.style.transform = `translate3d(${eyeX.getInterpolated(alpha).toFixed(2)}px,${eyeY.getInterpolated(alpha).toFixed(2)}px,0)`;
      }

      paws.forEach(p => {
        const x = p.X.getInterpolated(alpha);
        const y = p.Y.getInterpolated(alpha);
        const dir = p.side === 'L' ? -1 : 1;
        const sq = Math.max(-0.1, Math.min(0.1, p.Y.vel / 4200));
        p.el.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${(1 - sq).toFixed(3)},${(1 + sq).toFixed(3)})`;
        const sx = p.sx + leanVal;
        const len = Math.hypot(x - sx, y - p.sy);
        const mx = (sx + x) / 2 + dir * Math.min(44, 8 + len * 0.19);
        const my = (p.sy + y) / 2 - Math.min(10, len * 0.08);
        const d = `M${sx.toFixed(1)} ${p.sy} Q${mx.toFixed(1)} ${my.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
        for (let i = 0; i < p.armPaths.length; i++) {
          p.armPaths[i].setAttribute('d', d);
        }
      });

      if (!stageOnly && caret) {
        caret.style.height = cH + 'px';
        caret.style.transform = `translate3d(${cX.getInterpolated(alpha).toFixed(2)}px,${cY.getInterpolated(alpha).toFixed(2)}px,0)`;
      }
    }

    const tickerSub = sharedMotionTicker.subscribe({
      stepFixed: (h: number) => {
        for (const s of springs) s.stepFixed(h);
      },
      render: (_now: number, alpha: number, reducedMotion: boolean) => {
        renderPose(alpha, reducedMotion);
        const allRest = springs.every(s => s.isAtRest());
        if (allRest) {
          for (const s of springs) s.settleToTarget();
          return false;
        }
        return true;
      }
    });
    const wake = tickerSub.wake;

    let cachedCaretH = 26;
    const keyPosCache = new Map<HTMLDivElement, { kx: number; ktop: number }>();

    function layout() {
      if (!stage || !svg) return;
      const r = stage.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      W = r.width;
      H = r.height;
      cx = W / 2;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      P.L.rx = cx - (compact ? 62 : 80);
      P.R.rx = cx + (compact ? 62 : 80);
      P.L.ry = compact ? 74 : 116;
      P.R.ry = compact ? 74 : 116;
      P.L.hy = compact ? 74 : 116;
      P.R.hy = compact ? 74 : 116;
      P.L.sx = cx - (compact ? 33 : 44);
      P.R.sx = cx + (compact ? 33 : 44);
      P.L.sy = compact ? 66 : 104;
      P.R.sy = compact ? 66 : 104;
      keyPosCache.clear();
      for (const el of keyMapRef.current.values()) {
        const kr = el.getBoundingClientRect();
        if (kr.width > 0) {
          keyPosCache.set(el, {
            kx: kr.left - r.left + kr.width / 2,
            ktop: kr.top - r.top
          });
        }
      }
      if (!stageOnly && display) {
        const fs = parseFloat(getComputedStyle(display).fontSize) || 20;
        cachedCaretH = Math.round(fs * 1.3);
      }
      paws.forEach(p => {
        if (!p.init) {
          p.X.snap(p.rx);
          p.Y.snap(p.ry);
          p.init = true;
        }
      });
      renderPose(1, sharedMotionTicker.isReducedMotion());
    }

    function setCaret(x: number, y: number, h: number) {
      cH = h;
      cX.target = x;
      cY.target = y;
      if (cSnap) {
        cX.snap(x);
        cY.snap(y);
        cSnap = false;
      }
      wake();
    }

    function slam(el: HTMLDivElement | null | undefined) {
      if (!el || !stage || !bodyEl) return;
      const pos = keyPosCache.get(el);
      if (!pos) return;
      const { kx, ktop } = pos;
      const side = kx < cx - 22 ? 'L' : kx > cx + 22 ? 'R' : (alt = !alt) ? 'L' : 'R';
      const p = P[side];
      const nx = Math.max(-1, Math.min(1, (kx - cx) / (W / 2 || 1)));
      const ny = Math.max(0, Math.min(1, (ktop - (compact ? 64 : 96)) / Math.max(1, H - (compact ? 64 : 96))));
      p.X.setTuning(700, 0.88);
      p.X.target = kx;
      p.hy = ktop - (compact ? 18 : 24);
      p.Y.setTuning(980, 0.84);
      p.Y.target = ktop - 3;
      clearTimeout(p.t);
      p.t = window.setTimeout(() => {
        p.Y.setTuning(320, 0.88);
        p.Y.target = p.hy;
        wake();
      }, 62);
      bn.vel = Math.min(115, bn.vel + 55);
      lean.target = nx * (compact ? 5.5 : 6.8);
      rot.target = nx * (compact ? 2.8 : 3.4);
      eyeX.target = nx * 4.2;
      eyeY.target = 1.2 + ny * 2.2;
      clearTimeout(relaxT);
      relaxT = window.setTimeout(() => {
        paws.forEach(q => {
          q.X.setTuning(280, 0.9);
          q.X.target = q.rx;
          q.Y.setTuning(220, 0.9);
          q.Y.target = q.ry;
        });
        lean.target = 0;
        rot.target = 0;
        eyeX.target = 0;
        eyeY.target = 0;
        wake();
      }, 300);
      bodyEl.classList.add('squint');
      clearTimeout(squintT);
      squintT = window.setTimeout(() => bodyEl.classList.remove('squint'), 95);
      wake();
    }

    const blinkInterval = window.setInterval(() => {
      if (document.hidden) return;
      bodyEl.classList.add('blink');
      window.setTimeout(() => bodyEl.classList.remove('blink'), 130);
    }, 3200);

    /* ========== 3. KHUNG VIẾT: CHỮ HIỆN DẦN + CARET MƯỢT ========== */
    let pv = '';
    const units: HTMLSpanElement[] = [];
    let idleT = 0;
    let lastKey = 0;

    display.innerHTML = '';
    const marker = document.createElement('span');
    marker.className = 'm';
    marker.textContent = '\u200B';
    const phEl = document.createElement('span');
    phEl.className = 'ph';
    phEl.textContent = placeholder;
    const tail = document.createElement('span');
    tail.textContent = '\u200B';
    display.append(marker, phEl, tail);

    function makeSpan(v: string, i: number, animate = true) {
      const s = document.createElement('span');
      s.className = animate ? 'c fresh' : 'c';
      const c = v.charCodeAt(i);
      const prev = i > 0 ? v.charCodeAt(i - 1) : 0;
      if (c >= 0xdc00 && c <= 0xdfff && prev >= 0xd800 && prev <= 0xdbff) {
        s.textContent = '';
      } else if (c >= 0xd800 && c <= 0xdbff && i + 1 < v.length) {
        s.textContent = v[i] + v[i + 1];
      } else {
        s.textContent = v[i];
      }
      if (animate) {
        s.addEventListener(
          'animationend',
          () => {
            s.className = 'c';
          },
          { once: true }
        );
      }
      return s;
    }

    function syncText(animateNewChars = true) {
      if (!ta || !display) return;
      const v = ta.value;
      if (v === pv) return;
      let p = 0;
      const max = Math.min(pv.length, v.length);
      while (p < max && pv[p] === v[p]) p++;
      let s = 0;
      while (s < max - p && pv[pv.length - 1 - s] === v[v.length - 1 - s]) s++;
      const removed = pv.length - p - s;
      const added = v.length - p - s;
      units.splice(p, removed).forEach(u => u.remove());
      const anchor = units[p] || tail;
      const ns: HTMLSpanElement[] = [];
      for (let j = 0; j < added; j++) {
        const n = makeSpan(v, p + j, animateNewChars);
        display.insertBefore(n, anchor);
        ns.push(n);
      }
      units.splice(p, 0, ...ns);
      pv = v;
    }

    let lastRenderedSel = -1;
    let lastRenderedVal = '';

    function moveMarker() {
      if (!ta || !display) return;
      const v = ta.value;
      const sel = Math.min(ta.selectionStart || 0, units.length);
      if (v === lastRenderedVal && sel === lastRenderedSel) return false;
      lastRenderedVal = v;
      lastRenderedSel = sel;
      phEl.style.display = v === '' ? 'inline' : 'none';
      display.insertBefore(marker, v === '' ? phEl : units[sel] || tail);
      return true;
    }

    function placeCaret() {
      if (!paper || !display || !caret) return;
      const r = marker.getBoundingClientRect();
      const pr = paper.getBoundingClientRect();
      if (pr.width === 0) return;
      const h = cachedCaretH || 26;
      setCaret(r.left - pr.left, r.top - pr.top + (r.height - h) / 2, h);
      caret.classList.remove('idle');
      clearTimeout(idleT);
      idleT = window.setTimeout(() => caret.classList.add('idle'), 700);
    }

    function render(animateNewChars = true, forceCaret = false) {
      if (!ta) return;
      const prevLen = pv.length;
      syncText(animateNewChars);
      const moved = moveMarker();
      if (moved || forceCaret) {
        placeCaret();
      }
      if (ta.value.length !== prevLen && wcRef.current) {
        const t = ta.value.trim();
        wcRef.current.textContent = String(t ? t.split(/\s+/).length : 0);
      }
    }

    function beat() {
      if (!caret || typeof caret.animate !== 'function') return;
      caret.animate(
        [
          { boxShadow: '0 0 14px rgba(201,37,50,.7)' },
          { boxShadow: '0 0 6px rgba(201,37,50,.35)' }
        ],
        { duration: 320, easing: 'ease-out' }
      );
    }

    function onInput(e: Event) {
      if (!ta) return;
      render(true, true);
      beat();
      const nextVal = ta.value;
      React.startTransition(() => {
        onChangeRef.current(nextVal);
      });
      const now = performance.now();
      const ie = e as InputEvent;
      if (now - lastKey > 60 && ie && ie.data && !ie.isComposing) {
        const base = ie.data
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/đ/gi, 'd')
          .toLowerCase()[0];
        const el = byCharRef.current.get(base);
        const matchedCode = el?.querySelector<HTMLElement>('[data-code]')?.dataset.code || base;
        if (el) {
          light(matchedCode, el);
          unlight(matchedCode, el);
          slam(el);
          playClick(base === ' ' ? 'Space' : matchedCode);
        }
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.altKey && e.shiftKey && e.code === 'KeyK') return;
      lastKey = performance.now();
      initAudio();
      const el = keyMapRef.current.get(e.code);
      if (!el) return;
      light(e.code, el);
      if (!e.ctrlKey && !e.metaKey && !e.altKey && !/^(Shift|Control|Alt|Meta|CapsLock)/.test(e.code)) {
        slam(el);
        playClick(e.code);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      unlight(e.code, keyMapRef.current.get(e.code));
      if (!stageOnly && ta && (ta.value !== lastRenderedVal || (ta.selectionStart || 0) !== lastRenderedSel)) {
        requestAnimationFrame(() => render(true));
      }
    };

    const triggerCharFallback = (rawChar: string) => {
      if (!rawChar) return;
      const base = rawChar
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/gi, 'd')
        .toLowerCase()[0];
      const el = byCharRef.current.get(base);
      const matchedCode = el?.querySelector<HTMLElement>('[data-code]')?.dataset.code || base;
      if (el) {
        initAudio();
        light(matchedCode, el);
        unlight(matchedCode, el);
        slam(el);
        playClick(base === ' ' ? 'Space' : matchedCode);
      }
    };

    directKeyDownRef.current = onKeyDown;
    directKeyUpRef.current = onKeyUp;
    directCharInputRef.current = triggerCharFallback;

    const onClick = () => render(true);
    const onFocus = () => {
      paper.classList.add('focus');
      initAudio();
      render(true, true);
    };
    const onBlur = () => {
      paper.classList.remove('focus');
    };
    const onSelectionChange = () => {
      if (document.activeElement === ta) render(false);
    };
    const onPaperMouseDown = (e: MouseEvent) => {
      if (e.target !== ta) {
        e.preventDefault();
        ta.focus();
      }
    };

    if (!stageOnly) {
      ta.addEventListener('input', onInput);
      ta.addEventListener('keydown', onKeyDown);
      ta.addEventListener('keyup', onKeyUp);
      ta.addEventListener('click', onClick);
      ta.addEventListener('focus', onFocus);
      ta.addEventListener('blur', onBlur);
      document.addEventListener('selectionchange', onSelectionChange);
      paper.addEventListener('mousedown', onPaperMouseDown);
    }

    const ro = new ResizeObserver(() => {
      if (!stageOnly) placeCaret();
      layout();
    });
    if (!stageOnly) ro.observe(paper);
    ro.observe(stage);
    const onWindowBlur = () => clearAllPressedKeys();
    const onVisibilityChange = () => {
      if (document.hidden) clearAllPressedKeys();
    };

    window.addEventListener('blur', onWindowBlur, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('resize', layout, { passive: true });

    // Initial value sync without triggering fresh animation on pre-loaded draft
    if (!stageOnly && value && ta.value !== value) {
      ta.value = value;
    }
    (document.fonts?.ready || Promise.resolve()).then(() => {
      layout();
      if (!stageOnly) render(false);
    });
    layout();
    if (!stageOnly) render(false);

    syncAndRenderRef.current = () => {
      if (!stageOnly) render(false);
    };
    layoutFnRef.current = layout;
    if (!stageOnly) {
      (window as unknown as { refreshWritingStudioLayout?: () => void }).refreshWritingStudioLayout = () => {
        layout();
        render(false);
      };
    }

    // Pre-decode base64 keyboard sprite cleanly during idle time so first keystroke incurs zero atob overhead
    let idleAudioHandle: number | null = null;
    const winIdle = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (!sharedRawAudioBytes) {
      if (typeof winIdle.requestIdleCallback === 'function') {
        idleAudioHandle = winIdle.requestIdleCallback(() => {
          if (!sharedRawAudioBytes) sharedRawAudioBytes = b64ToBuf(AUDIO_B64);
        }, { timeout: 1200 });
      } else {
        idleAudioHandle = window.setTimeout(() => {
          if (!sharedRawAudioBytes) sharedRawAudioBytes = b64ToBuf(AUDIO_B64);
        }, 250);
      }
    }

    return () => {
      if (idleAudioHandle !== null) {
        if (typeof winIdle.cancelIdleCallback === 'function') {
          winIdle.cancelIdleCallback(idleAudioHandle);
        } else {
          clearTimeout(idleAudioHandle);
        }
      }
      clearInterval(blinkInterval);
      clearTimeout(relaxT);
      clearTimeout(squintT);
      for (const p of paws) clearTimeout(p.t);
      clearAllPressedKeys();
      tickerSub.dispose();
      directKeyDownRef.current = null;
      directKeyUpRef.current = null;
      directCharInputRef.current = null;
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (!stageOnly) {
        ta.removeEventListener('input', onInput);
        ta.removeEventListener('keydown', onKeyDown);
        ta.removeEventListener('keyup', onKeyUp);
        ta.removeEventListener('click', onClick);
        ta.removeEventListener('focus', onFocus);
        ta.removeEventListener('blur', onBlur);
        document.removeEventListener('selectionchange', onSelectionChange);
        paper.removeEventListener('mousedown', onPaperMouseDown);
      }
      ro.disconnect();
      window.removeEventListener('resize', layout);
    };
  }, [initAudio, playClick, placeholder, stageOnly, compact]);

  // Sync external `value` prop into textarea when changed from outside (e.g. switching Day or restoring history)
  useEffect(() => {
    const ta = taRef.current;
    if (ta && ta.value !== value) {
      ta.value = value;
      syncAndRenderRef.current?.();
    }
  }, [value]);

  useImperativeHandle(handleRef, () => ({
    handleKeyDown: (e: KeyboardEvent) => {
      directKeyDownRef.current?.(e);
    },
    handleKeyUp: (e: KeyboardEvent) => {
      directKeyUpRef.current?.(e);
    },
    handleCharInput: (char: string) => {
      directCharInputRef.current?.(char);
    },
    refreshLayout: () => {
      layoutFnRef.current?.();
    }
  }), []);

  useEffect(() => {
    if (showStage) {
      requestAnimationFrame(() => {
        layoutFnRef.current?.();
        syncAndRenderRef.current?.();
      });
    }
  }, [showStage]);

  return (
    <section className={`writing-studio-scope notranslate${compact ? ' compact-stage' : ''}`} translate="no">
      <style>{`
        .writing-studio-scope {
          --paper:#E9DCC2; --paper-2:#F1E7D3; --aged:#DCC9A8; --aged-dk:#C9B38E;
          --ink:#181614; --ink-2:#51483D; --ink-3:#796B59; --rule:#493B2D;
          --red:#C92532; --red-dk:#991D27; --red-lt:#E8B7AC;
          color: var(--ink);
        }
        .writing-studio-scope * { box-sizing: border-box; }
        .writing-studio-scope .paper {
          position:relative;background:var(--grain) 0 0/260px,var(--paper-2);
          border:1.5px solid var(--rule);border-radius:3px;min-height:${minHeight}px;cursor:text;
          box-shadow:4px 4px 0 rgba(24,22,20,.2);
          transition:border-color 150ms ease-out;
        }
        .writing-studio-scope .paper.focus {
          border-color:var(--red);
        }
        .writing-studio-scope .field {
          font-family:var(--font-body,'DM Sans'),-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:clamp(15px,1.05vw,16px);line-height:1.625;
          padding:26px 30px;white-space:pre-wrap;overflow-wrap:break-word;word-break:normal;
          letter-spacing:0;margin:0;min-height:${minHeight}px;
        }
        .writing-studio-scope #display { position:relative;color:var(--red); }
        .writing-studio-scope #ta {
          position:absolute;inset:0;width:100%;height:100%;border:0;outline:0;background:none;
          resize:none;color:transparent;caret-color:transparent;overflow:hidden;
        }
        .writing-studio-scope .c { color:var(--red); }
        .writing-studio-scope .c.fresh { animation:writingStudioInk 0.25s cubic-bezier(.22,1,.36,1) both; }
        @keyframes writingStudioInk {
          0%  {opacity:.25}
          100%{opacity:1}
        }
        .writing-studio-scope .ph { color:var(--ink-3);font-size:14px;font-style:normal;font-weight:400;line-height:1.625;opacity:.8; }
        .writing-studio-scope .m { display:inline; }

        .writing-studio-scope .caret {
          position:absolute;left:0;top:0;width:3px;border-radius:1px;pointer-events:none;
          background:var(--red);box-shadow:0 0 6px rgba(201,37,50,.35);opacity:0;will-change:transform;
          transition:opacity .25s;
        }
        .writing-studio-scope .paper.focus .caret { opacity:1; }
        .writing-studio-scope .paper.focus .caret.idle { animation:writingStudioBlink 1.1s ease-in-out infinite; }
        @keyframes writingStudioBlink { 0%,100%{opacity:1} 50%{opacity:.1} }

        .writing-studio-scope .meta {
          display:flex;justify-content:space-between;align-items:center;margin:12px 2px 24px;
          font-size:13.5px;color:var(--ink-2);
        }
        .writing-studio-scope .meta b { color:var(--red);font-weight:700; }
        .writing-studio-scope .meta button {
          font:500 12px 'Oswald',sans-serif;letter-spacing:.12em;text-transform:uppercase;color:var(--ink);
          background:var(--paper-2);border:1.5px solid var(--ink);border-radius:3px;padding:7px 14px;cursor:pointer;
          box-shadow:2px 2px 0 var(--ink);touch-action:manipulation;-webkit-tap-highlight-color:transparent;
          transition:transform 150ms cubic-bezier(.22,1,.36,1),background-color 150ms ease-out,color 150ms ease-out;
        }
        .writing-studio-scope .meta button:hover { background:var(--red);color:#fff; }
        .writing-studio-scope .meta button:active { transform:translate3d(2px,2px,0);transition-duration:55ms; }

        /* ====== BÀN PHÍM: TRANG BÁO ====== */
        .writing-studio-scope .masthead {
          display:flex;justify-content:space-between;align-items:center;padding:6px 2px;margin-bottom:12px;
          border-top:4px double var(--ink);border-bottom:1px solid var(--ink);
          font:500 11.5px 'Oswald',sans-serif;letter-spacing:.22em;text-transform:uppercase;color:var(--ink);
        }
        .writing-studio-scope .masthead b { font-weight:600; }
        .writing-studio-scope .masthead span { color:var(--ink-2); }
        .writing-studio-scope .stage {
          position:relative;padding:14px 14px 18px;border-radius:3px;
          background:var(--fiber) 0 0/520px,var(--grain) 0 0/260px,var(--aged);
          box-shadow:0 0 0 2px var(--ink),7px 7px 0 rgba(24,22,20,.9);
          contain:layout style;
        }
        .writing-studio-scope .stage::before {
          content:"";position:absolute;left:0;right:0;top:0;height:134px;border-radius:3px 3px 0 0;
          background:radial-gradient(rgba(24,22,20,.38) 1.3px,transparent 1.8px) 0 0/6px 6px,var(--red);
          clip-path:polygon(0 0,100% 0,100% 80%,97% 89%,93% 79%,88% 91%,83% 82%,77% 93%,70% 84%,63% 94%,56% 85%,49% 93%,42% 83%,34% 93%,27% 84%,19% 92%,12% 82%,6% 91%,0 82%);
        }
        .writing-studio-scope .stage::after {
          content:"Keep going";position:absolute;left:28px;top:34px;transform:rotate(-6deg);pointer-events:none;
          font:italic 500 27px 'Playfair Display',serif;color:var(--paper-2);
        }
        .writing-studio-scope .stamp {
          position:absolute;right:26px;top:30px;transform:rotate(7deg);z-index:1;pointer-events:none;
          font:600 15px 'Oswald',sans-serif;letter-spacing:.2em;text-transform:uppercase;color:var(--paper-2);
          border:2.5px solid var(--paper-2);padding:3px 10px 3px 14px;border-radius:3px;opacity:.9;
        }
        .writing-studio-scope .mspace { height:128px; }
        .writing-studio-scope #fx {
          position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:5;overflow:visible;
          transform:translate3d(0,0,0);
        }
        .writing-studio-scope #body {
          transform-origin:0px 100px;
          will-change:transform;
        }
        .writing-studio-scope #pawL,
        .writing-studio-scope #pawR,
        .writing-studio-scope .eyes-open {
          will-change:transform;
        }
        .writing-studio-scope #kb {
          contain:layout paint style;
          transform:translate3d(0,0,0);
        }
        .writing-studio-scope .row { display:flex;gap:6px;margin-bottom:8px; }
        .writing-studio-scope .row.last { justify-content:center;margin-bottom:0; }
        .writing-studio-scope .key-wrap {
          flex:var(--w,1) 1 0;min-width:0;height:clamp(30px,5.2vw,42px);position:relative;
        }
        .writing-studio-scope .key-wrap.space { flex:0 0 56%; }
        .writing-studio-scope .key-under {
          position:absolute;inset:0;transform:translate3d(0,3px,0);border-radius:3px;
          background:var(--ink);opacity:1;pointer-events:none;
          transition:opacity 160ms cubic-bezier(.22,1,.36,1);
        }
        .writing-studio-scope .key {
          width:100%;height:100%;display:grid;place-items:center;position:relative;user-select:none;
          font:500 clamp(10px,1.5vw,13px) 'Oswald',sans-serif;letter-spacing:.06em;text-transform:uppercase;
          color:var(--ink);background:var(--grain) 0 0/260px,linear-gradient(#F6EEDC,#EADDC0);
          border:1.5px solid var(--ink);border-radius:3px;
          transform:translate3d(0,0,0);
          transition:transform 160ms cubic-bezier(.22,1,.36,1);
        }
        .writing-studio-scope .key.mod { background:var(--grain) 0 0/260px,#26211D;color:var(--paper-2); }
        .writing-studio-scope .key[data-code="Enter"] { background:var(--grain) 0 0/260px,var(--red);color:#fff; }
        .writing-studio-scope .key.space::after {
          content:"MASTER ENGLISH";font-size:.82em;letter-spacing:.42em;color:var(--ink-3);
        }
        .writing-studio-scope .key-wrap.is-pressed .key-under {
          opacity:0;transition-duration:55ms;
        }
        .writing-studio-scope .key-wrap.is-pressed .key {
          background:var(--red);color:#fff;border-color:var(--ink);
          transform:translate3d(0,3px,0);
          transition-duration:55ms;
        }
        .writing-studio-scope .key-wrap.is-pressed .key.space::after { color:var(--red-lt); }

        .writing-studio-scope #body .eyes-open { opacity:1; }
        .writing-studio-scope #body .eyes-hit,
        .writing-studio-scope #body .eyes-blink { opacity:0; }
        .writing-studio-scope #body.squint .eyes-open,
        .writing-studio-scope #body.blink .eyes-open { opacity:0; }
        .writing-studio-scope #body.squint .eyes-hit { opacity:1; }
        .writing-studio-scope #body.blink:not(.squint) .eyes-blink { opacity:1; }

        .writing-studio-scope .hint {
          margin:20px 4px 0;font-family:var(--font-body,'DM Sans'),sans-serif;font-style:normal;font-weight:400;font-size:12.5px;color:var(--ink-3);text-align:center;
        }
        /* ====== COMPACT STAGE (FOR RIGHT COLUMN OF TRANSLATION DESK — NO CSS ZOOM) ====== */
        .writing-studio-scope.compact-stage .masthead {
          padding:2px 2px;margin-bottom:4px;border-top-width:3px;font-size:10px;letter-spacing:.18em;
        }
        .writing-studio-scope.compact-stage .stage {
          padding:6px 8px 8px;
          box-shadow:0 0 0 1.5px var(--ink),3px 3px 0 rgba(24,22,20,.85);
        }
        .writing-studio-scope.compact-stage .stage::before {
          height:80px;
        }
        .writing-studio-scope.compact-stage .stage::after {
          left:18px;top:16px;font-size:18px;
        }
        .writing-studio-scope.compact-stage .stamp {
          right:16px;top:14px;font-size:11px;padding:1.5px 7px 1.5px 9px;border-width:2px;
        }
        .writing-studio-scope.compact-stage .mspace {
          height:72px;
        }
        .writing-studio-scope.compact-stage .row {
          gap:4px;margin-bottom:4px;
        }
        .writing-studio-scope.compact-stage .row.last {
          margin-bottom:0;
        }
        .writing-studio-scope.compact-stage .key-wrap {
          height:clamp(24px,3dvh,29px);
        }
        .writing-studio-scope.compact-stage .key-under {
          transform:translate3d(0,2px,0);
        }
        .writing-studio-scope.compact-stage .key {
          font-size:clamp(9px,1.05vw,11px);
        }
        .writing-studio-scope.compact-stage .key-wrap.is-pressed .key {
          transform:translate3d(0,2px,0);
        }
        .writing-studio-scope.compact-stage .hint {
          display:none;
        }
        @media (max-width:620px){
          .writing-studio-scope .stage::after,.writing-studio-scope .stamp{display:none}
          .writing-studio-scope .masthead{letter-spacing:.14em}
        }
        @media (prefers-reduced-motion:reduce){
          .writing-studio-scope .c.fresh{animation-duration:.01s}
          .writing-studio-scope .caret{transition:none}
        }
      `}</style>

      <div className="paper" id="paper" ref={paperRef} style={stageOnly ? { display: 'none' } : undefined}>
        <div className="field" id="display" ref={displayRef} aria-hidden="true" />
        <textarea
          className="field"
          id="ta"
          ref={taRef}
          spellCheck={false}
          aria-label="Khung viết bài"
          autoComplete="off"
        />
        <div className="caret" id="caret" ref={caretRef} />
      </div>

      {stageOnly ? null : renderToolbar ? (
        <div className="my-3">
          {renderToolbar({
            soundOn,
            toggleSound,
            showStage,
            toggleStage,
            hasRealAudio: true,
            triggerUploadMp3: () => {}
          })}
        </div>
      ) : (
        <div className="meta">
          <span>
            Số từ: <b id="wc" ref={wcRef}>0</b>
          </span>
          <button
            id="snd"
            type="button"
            aria-pressed={soundOn}
            onClick={toggleSound}
            onMouseDown={e => e.stopPropagation()}
          >
            {soundOn ? '🔊 Âm thanh: bật' : '🔇 Âm thanh: tắt'}
          </button>
        </div>
      )}

      <div className="notranslate" translate="no" style={{ display: showStage ? 'block' : 'none' }}>
        <div className="masthead notranslate" translate="no">
          <b>The Typing Desk</b>
          <span>Keyboard Edition · Nº 01</span>
        </div>
        <div className="stage notranslate" translate="no" id="stage" ref={stageRef}>
          <div className="stamp notranslate" translate="no">Practice</div>
          <svg id="fx" ref={svgRef} xmlns="http://www.w3.org/2000/svg">
            <g id="armL" ref={armLRef}>
              <path className="ao" fill="none" stroke="#181614" strokeWidth="21" strokeLinecap="round" />
              <path className="ai" fill="none" stroke="#F1E7D3" strokeWidth="14" strokeLinecap="round" />
            </g>
            <g id="armR" ref={armRRef}>
              <path className="ao" fill="none" stroke="#181614" strokeWidth="21" strokeLinecap="round" />
              <path className="ai" fill="none" stroke="#F1E7D3" strokeWidth="14" strokeLinecap="round" />
            </g>

            {/* Linh vật "Ruby": mèo đeo kính + tai nghe, in đen trắng + đỏ biên tập */}
            <g id="body" ref={bodyElRef}>
              <defs>
                <clipPath id="hc">
                  <ellipse cx="0" cy="62" rx="62" ry="48" />
                </clipPath>
                <pattern id="ht" width="5" height="5" patternUnits="userSpaceOnUse">
                  <circle cx="2.5" cy="2.5" r="1.15" fill="#181614" />
                </pattern>
              </defs>
              <path
                d="M-52 40 L-48 -4 L-16 24 Z"
                fill="#F1E7D3"
                stroke="#181614"
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
              <path
                d="M52 40 L48 -4 L16 24 Z"
                fill="#181614"
                stroke="#181614"
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
              <path d="M-44 28 L-42 8 L-27 22 Z" fill="#C92532" />
              <path d="M44 28 L42 8 L27 22 Z" fill="#C92532" />
              <ellipse cx="0" cy="62" rx="62" ry="48" fill="#F1E7D3" />
              <g clipPath="url(#hc)">
                <circle cx="40" cy="34" r="24" fill="#181614" />
                <circle cx="-44" cy="90" r="20" fill="#C92532" />
                <circle cx="-12" cy="22" r="10" fill="#796B59" opacity=".8" />
                <ellipse cx="0" cy="112" rx="74" ry="30" fill="url(#ht)" opacity=".55" />
              </g>
              <ellipse cx="0" cy="62" rx="62" ry="48" fill="none" stroke="#181614" strokeWidth="3.5" />
              <g className="eyes-open" ref={eyesGazeRef}>
                <circle cx="-23" cy="60" r="6.5" fill="#181614" />
                <circle cx="23" cy="60" r="6.5" fill="#181614" />
                <circle cx="-21" cy="58" r="2" fill="#fff" />
                <circle cx="25" cy="58" r="2" fill="#fff" />
              </g>
              <g className="eyes-blink" stroke="#181614" strokeWidth="3.5" strokeLinecap="round" fill="none">
                <path d="M-30 61 H-16" />
                <path d="M16 61 H30" />
              </g>
              <g
                className="eyes-hit"
                stroke="#181614"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              >
                <path d="M-30 53 L-17 60 L-30 67" />
                <path d="M30 53 L17 60 L30 67" />
              </g>
              <circle cx="-23" cy="60" r="16" fill="rgba(241,231,211,.25)" stroke="#181614" strokeWidth="3.5" />
              <circle cx="23" cy="60" r="16" fill="rgba(241,231,211,.25)" stroke="#181614" strokeWidth="3.5" />
              <path d="M-8 58 Q0 53 8 58" fill="none" stroke="#181614" strokeWidth="3.5" strokeLinecap="round" />
              <path d="M-4 73 H4 L0 78 Z" fill="#C92532" stroke="#181614" strokeWidth="1.8" strokeLinejoin="round" />
              <path
                d="M0 78 V80 Q-5 85 -10 81 M0 80 Q5 85 10 81"
                fill="none"
                stroke="#181614"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <path d="M-60 62 C-64 -6 64 -6 60 62" fill="none" stroke="#181614" strokeWidth="7.5" strokeLinecap="round" />
              <rect x="-73" y="46" width="19" height="36" rx="9" fill="#181614" />
              <rect x="54" y="46" width="19" height="36" rx="9" fill="#181614" />
              <rect x="-69" y="53" width="9" height="22" rx="4.5" fill="#C92532" />
              <rect x="60" y="53" width="9" height="22" rx="4.5" fill="#C92532" />
            </g>

            <g id="pawL" ref={pawLRef}>
              <circle r="15" fill="#F1E7D3" stroke="#181614" strokeWidth="3.5" />
              <ellipse cy="3" rx="7" ry="5.5" fill="#C92532" />
              <circle cx="-8" cy="-6" r="2.6" fill="#C92532" />
              <circle cy="-9" r="2.6" fill="#C92532" />
              <circle cx="8" cy="-6" r="2.6" fill="#C92532" />
            </g>
            <g id="pawR" ref={pawRRef}>
              <circle r="15" fill="#F1E7D3" stroke="#181614" strokeWidth="3.5" />
              <ellipse cy="3" rx="7" ry="5.5" fill="#C92532" />
              <circle cx="-8" cy="-6" r="2.6" fill="#C92532" />
              <circle cy="-9" r="2.6" fill="#C92532" />
              <circle cx="8" cy="-6" r="2.6" fill="#C92532" />
            </g>
          </svg>
          <div className="mspace" />
          <KeyboardGrid onRegisterKey={registerKeyRef} />
        </div>
        <p className="hint">Mẹo: gõ thử Backspace hay Enter để xem linh vật với tay xa thế nào 🙂</p>
      </div>
    </section>
  );
});
RubyWritingBox.displayName = 'RubyWritingBox';

const noopChange = () => {};

export interface TypingDeskStageProps {
  compact?: boolean;
}

/** Sân khấu bàn phím ảo "The Typing Desk" tái sử dụng nguyên logic của RubyWritingBox (không nhân đôi mã). */
export const TypingDeskStage = React.memo(
  forwardRef<TypingDeskStageHandle, TypingDeskStageProps>(({ compact = false }, ref) => (
    <RubyWritingBox ref={ref} stageOnly compact={compact} value="" onChange={noopChange} />
  ))
);
TypingDeskStage.displayName = 'TypingDeskStage';
