// Direct High-Gain Physical Bookshelf Foley Audio
const SFX_STORAGE_KEY = 'mastere_shelf_sfx';

const MASTER_GAIN = 2.4;
const ENABLE_SPINE_HOVER = true;
const ENABLE_WEEK_TICK = true;

const SAMPLE_DIRS = ['/sounds/bookshelf/', '/'];

const TIMING = {
  coverAfterPull: 0.54,
  closeCover: 0.32,
  closeShelfSet: 0.76,
};

type CueId = 'hover' | 'tick' | 'zoom' | 'pull' | 'cover' | 'stamp' | 'close' | 'shelf';

interface CueDef {
  files: string[];
  gain: number;
  jitter: number;
  maxSec?: number;
}

const CUES: Record<CueId, CueDef> = {
  hover: { files: ['book-hover', 'spine-hover'], gain: 1.25, jitter: 0.04 },
  tick: { files: ['week-tick'], gain: 1.0, jitter: 0.04, maxSec: 0.35 },
  zoom: { files: ['zoom-click'], gain: 1.4, jitter: 0.02 },
  pull: { files: ['book-pull'], gain: 1.2, jitter: 0.025 },
  cover: { files: ['page-flip', 'stamp-thud'], gain: 1.2, jitter: 0.02 },
  stamp: { files: ['stamp-thud'], gain: 1.3, jitter: 0.015 },
  close: { files: ['book-close'], gain: 1.25, jitter: 0.02 },
  shelf: { files: ['stamp-thud', 'book-close'], gain: 0.85, jitter: 0.02, maxSec: 0.4 },
};

interface Sample {
  buffer: AudioBuffer;
  onset: number;
  end: number;
}

let audioCtx: AudioContext | null = null;
let decoder: BaseAudioContext | null = null;
let preloadPromise: Promise<void> | null = null;

const rawBytes = new Map<string, Promise<ArrayBuffer | null>>();
const samples = new Map<string, Sample>();
const htmlAudioPool = new Map<string, HTMLAudioElement>();

let lastHoverAt = 0;
let lastTickAt = 0;

export function isShelfSfxEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(SFX_STORAGE_KEY) !== '0';
  } catch {
    return true;
  }
}

export function toggleShelfSfx(): boolean {
  const next = !isShelfSfxEnabled();
  try {
    window.localStorage.setItem(SFX_STORAGE_KEY, next ? '1' : '0');
  } catch {}
  if (next) ensureContext();
  return next;
}

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => undefined);
  }
  return audioCtx;
}

function getDecoder(): BaseAudioContext | null {
  if (decoder) return decoder;
  decoder =
    typeof OfflineAudioContext !== 'undefined'
      ? new OfflineAudioContext(1, 1, 44100)
      : ensureContext();
  return decoder;
}

function fetchBytes(name: string): Promise<ArrayBuffer | null> {
  const cached = rawBytes.get(name);
  if (cached) return cached;

  const task = (async (): Promise<ArrayBuffer | null> => {
    for (const dir of SAMPLE_DIRS) {
      for (const ext of ['.mp3', '.mp3.mp3']) {
        try {
          const url = `${dir}${name}${ext}`;
          const res = await fetch(url);
          if (!res.ok) continue;
          if ((res.headers.get('content-type') || '').includes('text/html')) continue;
          if (typeof Audio !== 'undefined' && !htmlAudioPool.has(name)) {
            const el = new Audio(url);
            el.preload = 'auto';
            el.volume = 1.0;
            htmlAudioPool.set(name, el);
          }
          return await res.arrayBuffer();
        } catch {}
      }
    }
    return null;
  })();

  rawBytes.set(name, task);
  return task;
}

function normalizeAndTrim(buffer: AudioBuffer): Sample {
  const sr = buffer.sampleRate;
  const len = buffer.length;
  const chans: Float32Array[] = [];
  for (let c = 0; c < buffer.numberOfChannels; c++) chans.push(buffer.getChannelData(c));

  let peak = 0;
  for (let i = 0; i < len; i++) {
    for (const d of chans) {
      const a = Math.abs(d[i]);
      if (a > peak) peak = a;
    }
  }
  if (peak < 1e-4) return { buffer, onset: 0, end: buffer.duration };

  // Chỉ cắt khoảng lặng số tuyệt đối ở đầu file để giữ trọn tiếng chạm nhẹ
  const startThr = peak * 0.005;
  let first = 0;
  while (first < len) {
    let m = 0;
    for (const d of chans) m = Math.max(m, Math.abs(d[first]));
    if (m >= startThr) break;
    first++;
  }
  const onset = Math.max(0, first / sr - 0.002);

  // Kéo đỉnh sóng về 0.98 (full-scale)
  const norm = 0.98 / peak;
  for (const d of chans) {
    for (let i = 0; i < len; i++) {
      d[i] = Math.max(-1, Math.min(1, d[i] * norm));
    }
  }

  return { buffer, onset, end: buffer.duration };
}

async function loadSample(name: string): Promise<void> {
  if (samples.has(name)) return;
  const bytes = await fetchBytes(name);
  if (!bytes) return;
  try {
    const dec = getDecoder();
    if (!dec) return;
    const decoded = await dec.decodeAudioData(bytes.slice(0));
    samples.set(name, normalizeAndTrim(decoded));
  } catch {}
}

export function preloadShelfSfx(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (!preloadPromise) {
    const allFiles = Array.from(new Set(Object.values(CUES).flatMap((c) => c.files)));
    preloadPromise = Promise.all(allFiles.map((n) => loadSample(n))).then(() => undefined);
  }
  return preloadPromise;
}

if (typeof window !== 'undefined') {
  void preloadShelfSfx();
  const unlock = (): void => {
    if (isShelfSfxEnabled()) ensureContext();
  };
  for (const ev of ['pointerdown', 'mousedown', 'click', 'touchend', 'keydown']) {
    window.addEventListener(ev, unlock, { once: true, capture: true });
  }
}

function playHtmlFallback(files: string[], rate: number): void {
  for (const f of files) {
    const base = htmlAudioPool.get(f);
    if (base) {
      const clone = base.cloneNode(true) as HTMLAudioElement;
      clone.volume = 1.0;
      clone.playbackRate = rate;
      void clone.play().catch(() => undefined);
      return;
    }
  }
}

function playCue(id: CueId, opts?: { delay?: number; rate?: number; gainMult?: number }): void {
  if (!isShelfSfxEnabled()) return;
  const def = CUES[id];
  const rate = (opts?.rate ?? 1) * (1 + (Math.random() * 2 - 1) * def.jitter);
  const ctx = ensureContext();

  let sample: Sample | null = null;
  for (const f of def.files) {
    const s = samples.get(f);
    if (s) {
      sample = s;
      break;
    }
  }

  if (!ctx || !sample) {
    const delayMs = Math.round((opts?.delay ?? 0) * 1000);
    if (delayMs > 0) {
      setTimeout(() => playHtmlFallback(def.files, rate), delayMs);
    } else {
      playHtmlFallback(def.files, rate);
    }
    return;
  }

  const startVoice = () => {
    try {
      const t = ctx.currentTime + 0.002 + (opts?.delay ?? 0);
      const src = ctx.createBufferSource();
      src.buffer = sample!.buffer;
      src.playbackRate.value = rate;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(MASTER_GAIN * def.gain * (opts?.gainMult ?? 1), t);

      // Đi thẳng ra loa (ctx.destination) — không qua compressor/reverb làm nhỏ tiếng
      src.connect(gain);
      gain.connect(ctx.destination);

      const span = Math.min(sample!.end - sample!.onset, def.maxSec ?? Infinity);
      src.start(t, sample!.onset, span);
    } catch {}
  };

  if (ctx.state === 'suspended') {
    void ctx.resume().then(startVoice).catch(() => playHtmlFallback(def.files, rate));
  } else {
    startVoice();
  }
}

export function playSpineHover(): void {
  if (!ENABLE_SPINE_HOVER) return;
  const nowMs = performance.now();
  if (nowMs - lastHoverAt < 120) return;
  lastHoverAt = nowMs;
  playCue('hover');
}

export function playWeekTick(intensity = 0.5): void {
  if (!ENABLE_WEEK_TICK) return;
  const nowMs = performance.now();
  if (nowMs - lastTickAt < 80) return;
  lastTickAt = nowMs;
  const k = Math.min(1, Math.max(0, intensity));
  playCue('tick', { gainMult: 0.7 + 0.3 * k });
}

export function playZoomStep(direction: 'in' | 'out'): void {
  playCue('zoom', { rate: direction === 'in' ? 1.06 : 0.92 });
}

export function playBookPullAndOpen(): void {
  if (!isShelfSfxEnabled()) return;
  playCue('pull');
  playCue('cover', { delay: TIMING.coverAfterPull });
}

export function playPublishStamp(): void {
  playCue('stamp');
}

export function playBookCloseToShelf(): void {
  if (!isShelfSfxEnabled()) return;
  playCue('close', { delay: TIMING.closeCover });
  playCue('shelf', { delay: TIMING.closeShelfSet, rate: 0.85 });
}