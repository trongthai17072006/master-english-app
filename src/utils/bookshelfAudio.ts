// Physical bookshelf Foley audio — Mastered MP3 loudness + Presence EQ + Clean Audio Clock
const SFX_STORAGE_KEY = 'mastere_shelf_sfx';

// =========================================================================
// CẤU HÌNH
// =========================================================================

const MASTER_VOLUME = 0.5;
const ENABLE_SPINE_HOVER: boolean = false;
const ENABLE_WEEK_TICK: boolean = true;

const SAMPLE_DIRS = ['/sounds/bookshelf/', '/'];

const TIMING = {
  coverAfterPull: 0.54,
  closeCover: 0.32,
  closeShelfSet: 0.76,
};

const TARGET_RMS = 0.25;

type CueId = 'hover' | 'tick' | 'zoom' | 'pull' | 'cover' | 'stamp' | 'close' | 'shelf';

interface CueDef {
  files: string[];
  level: number;
  jitter: number;
  maxSec?: number;
  presenceBoostDb?: number;
}

const CUES: Record<CueId, CueDef> = {
  hover: { files: ['book-hover', 'spine-hover'], level: 1.0, jitter: 0.04, maxSec: 0.55, presenceBoostDb: 5 },
  tick: { files: ['week-tick'], level: 0.72, jitter: 0.04, maxSec: 0.25, presenceBoostDb: 0 },
  zoom: { files: ['zoom-click'], level: 0.85, jitter: 0.02, presenceBoostDb: 2 },
  pull: { files: ['book-pull'], level: 0.95, jitter: 0.025 },
  cover: { files: ['page-flip', 'stamp-thud'], level: 0.95, jitter: 0.02 },
  stamp: { files: ['stamp-thud'], level: 1.0, jitter: 0.015 },
  close: { files: [], level: 0.9, jitter: 0.02 },
  shelf: { files: ['stamp-thud'], level: 0.55, jitter: 0.02, maxSec: 0.3 },
};

const ACTIVE_CUES = (Object.keys(CUES) as CueId[]).filter(
  (id) => !(id === 'hover' && !ENABLE_SPINE_HOVER) && !(id === 'tick' && !ENABLE_WEEK_TICK)
);
const ALL_FILES = Array.from(new Set(ACTIVE_CUES.flatMap((id) => CUES[id].files)));

// =========================================================================
// TRẠNG THÁI
// =========================================================================

interface Sample {
  buffer: AudioBuffer;
  onset: number;
  end: number;
}

interface Voice {
  ctx: AudioContext;
  t: number;
  r: number;
  g: number;
  pan: number;
}

type SynthFn = (v: Voice) => void;

let audioCtx: AudioContext | null = null;
let busInput: GainNode | null = null;
let whiteNoise: AudioBuffer | null = null;
let brownNoise: AudioBuffer | null = null;
let preloadPromise: Promise<void> | null = null;
let decoder: BaseAudioContext | null = null;

const rawBytes = new Map<string, Promise<ArrayBuffer | null>>();
const samples = new Map<string, Sample>();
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
  if (next) {
    ensureContext();
  }
  return next;
}

// =========================================================================
// TẢI & MASTER FILE MP3
// =========================================================================

function fetchBytes(name: string): Promise<ArrayBuffer | null> {
  const cached = rawBytes.get(name);
  if (cached) return cached;

  const task = (async (): Promise<ArrayBuffer | null> => {
    for (const dir of SAMPLE_DIRS) {
      for (const ext of ['.mp3', '.mp3.mp3']) {
        try {
          const res = await fetch(`${dir}${name}${ext}`);
          if (!res.ok) continue;
          if ((res.headers.get('content-type') || '').includes('text/html')) continue;
          return await res.arrayBuffer();
        } catch {
          // thử đường dẫn kế tiếp
        }
      }
    }
    return null;
  })();

  rawBytes.set(name, task);
  return task;
}

function analyse(buffer: AudioBuffer): Sample {
  const sr = buffer.sampleRate;
  const len = buffer.length;
  const chans: Float32Array[] = [];
  for (let c = 0; c < buffer.numberOfChannels; c++) chans.push(buffer.getChannelData(c));

  const amp = (i: number): number => {
    let m = 0;
    for (const d of chans) {
      const a = Math.abs(d[i]);
      if (a > m) m = a;
    }
    return m;
  };

  let peak = 0;
  for (let i = 0; i < len; i++) peak = Math.max(peak, amp(i));
  if (peak < 1e-4) return { buffer, onset: 0, end: buffer.duration };

  const startThr = Math.max(peak * 0.025, 0.002);
  let first = 0;
  while (first < len && amp(first) < startThr) first++;
  const onset = Math.max(0, first / sr - 0.002);

  const endThr = Math.max(peak * 0.005, 0.0005);
  let last = len - 1;
  while (last > first && amp(last) < endThr) last--;
  const end = Math.min(buffer.duration, last / sr + 0.03);

  const from = Math.floor(onset * sr);
  const to = Math.min(len, Math.floor(Math.min(end, onset + 0.35) * sr));
  let sum = 0;
  let count = 0;
  for (let i = from; i < to; i++) {
    for (const d of chans) {
      sum += d[i] * d[i];
      count++;
    }
  }
  const rms = count > 0 ? Math.sqrt(sum / count) : peak;

  const normGain = 1 / peak;
  const normalizedRms = rms * normGain;
  const drive = Math.min(6, Math.max(1.25, TARGET_RMS / Math.max(normalizedRms, 0.02)));
  const invTanhDrive = 1 / Math.tanh(drive);

  for (const d of chans) {
    for (let i = 0; i < len; i++) {
      const x = d[i] * normGain;
      d[i] = Math.tanh(x * drive) * invTanhDrive * 0.96;
    }
  }

  return { buffer, onset, end: Math.max(end, onset + 0.03) };
}

function getDecoder(): BaseAudioContext | null {
  if (decoder) return decoder;
  decoder =
    typeof OfflineAudioContext !== 'undefined'
      ? new OfflineAudioContext(1, 1, 44100)
      : ensureContext();
  return decoder;
}

async function loadSample(name: string): Promise<void> {
  if (samples.has(name)) return;
  const bytes = await fetchBytes(name);
  if (!bytes) return;
  try {
    const dec = getDecoder();
    if (!dec) return;
    const decoded = await dec.decodeAudioData(bytes.slice(0));
    samples.set(name, analyse(decoded));
  } catch {}
}

function findSample(files: string[]): Sample | null {
  for (const f of files) {
    const s = samples.get(f);
    if (s) return s;
  }
  return null;
}

export function preloadShelfSfx(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (!preloadPromise) {
    preloadPromise = Promise.all(ALL_FILES.map((n) => loadSample(n))).then(() => {
      // Cue nào cố ý dùng âm tổng hợp (files = []) thì không báo thiếu
      const missing = ACTIVE_CUES.filter(
        (id) => CUES[id].files.length > 0 && !findSample(CUES[id].files)
      );
      if (missing.length > 0) {
        console.warn('[shelf-sfx] Thiếu mp3:', missing.join(', '));
      }
    });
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

// =========================================================================
// MIXER CHUNG: vang phòng nhẹ + safety limiter -1 dB
// =========================================================================

function makeNoise(ctx: AudioContext, brown: boolean): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * 1.5);
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * w) / 1.02;
      data[i] = last * 3.5;
    } else {
      data[i] = w;
    }
  }
  return buf;
}

function makeRoomImpulse(ctx: AudioContext): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * 0.35);
  const pre = Math.floor(ctx.sampleRate * 0.008);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = pre; i < len; i++) {
      const x = (i - pre) / (len - pre);
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - x, 3.4);
    }
  }
  return buf;
}

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  const ctx = audioCtx;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => undefined);
  }
  if (!whiteNoise) whiteNoise = makeNoise(ctx, false);
  if (!brownNoise) brownNoise = makeNoise(ctx, true);
  if (!busInput) {
    const input = ctx.createGain();
    input.gain.value = MASTER_VOLUME;

    const dry = ctx.createGain();
    dry.gain.value = 1;

    const send = ctx.createGain();
    send.gain.value = 0.1;
    const room = ctx.createConvolver();
    room.buffer = makeRoomImpulse(ctx);
    const roomTone = ctx.createBiquadFilter();
    roomTone.type = 'lowpass';
    roomTone.frequency.value = 5000;

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -1;
    limiter.knee.value = 2;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.08;

    input.connect(dry);
    dry.connect(limiter);
    input.connect(send);
    send.connect(room);
    room.connect(roomTone);
    roomTone.connect(limiter);
    limiter.connect(ctx.destination);
    busInput = input;
  }
  return ctx;
}

function toBus(v: Voice, node: AudioNode, pan = v.pan): void {
  if (!busInput) return;
  if (typeof v.ctx.createStereoPanner === 'function') {
    const p = v.ctx.createStereoPanner();
    p.pan.value = pan;
    node.connect(p);
    p.connect(busInput);
  } else {
    node.connect(busInput);
  }
}

// =========================================================================
// PHÁT MP3 THẬT
// =========================================================================

function playSampleVoice(v: Voice, s: Sample, maxSec?: number, presenceBoostDb?: number): void {
  const src = v.ctx.createBufferSource();
  src.buffer = s.buffer;
  src.playbackRate.value = v.r;

  const span = Math.min(s.end - s.onset, maxSec ?? Infinity);
  const real = span / v.r;
  const fade = Math.min(0.05, real * 0.2);

  const gain = v.ctx.createGain();
  gain.gain.setValueAtTime(0.0001, v.t);
  gain.gain.linearRampToValueAtTime(v.g, v.t + 0.002);
  gain.gain.setValueAtTime(v.g, v.t + Math.max(0.002, real - fade));
  gain.gain.linearRampToValueAtTime(0.0001, v.t + real);

  if (presenceBoostDb) {
    const eq = v.ctx.createBiquadFilter();
    eq.type = 'peaking';
    eq.frequency.value = 2600;
    eq.Q.value = 0.85;
    eq.gain.value = presenceBoostDb;
    src.connect(eq);
    eq.connect(gain);
  } else {
    src.connect(gain);
  }

  toBus(v, gain);
  src.start(v.t, s.onset);
  src.stop(v.t + real + 0.02);
}

// =========================================================================
// ÂM TỔNG HỢP DỰ PHÒNG
// =========================================================================

interface BurstOpts {
  at?: number;
  dur: number;
  type: BiquadFilterType;
  freq: number;
  freqEnd?: number;
  q?: number;
  peak: number;
  attack?: number;
  noise?: 'white' | 'brown';
}

function burst(v: Voice, o: BurstOpts): void {
  const buf = o.noise === 'brown' ? brownNoise : whiteNoise;
  if (!buf) return;
  const t = v.t + (o.at ?? 0);
  const src = v.ctx.createBufferSource();
  src.buffer = buf;
  const filter = v.ctx.createBiquadFilter();
  filter.type = o.type;
  filter.frequency.setValueAtTime(o.freq, t);
  if (o.freqEnd) filter.frequency.exponentialRampToValueAtTime(o.freqEnd, t + o.dur);
  filter.Q.value = o.q ?? 0.8;
  const gain = v.ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(o.peak * v.g, t + (o.attack ?? 0.003));
  gain.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  src.connect(filter);
  filter.connect(gain);
  toBus(v, gain);
  src.start(t, Math.random() * (buf.duration - o.dur - 0.05));
  src.stop(t + o.dur + 0.02);
}

interface ToneOpts {
  at?: number;
  f0: number;
  f1: number;
  dur: number;
  peak: number;
  type?: OscillatorType;
  attack?: number;
}

function tone(v: Voice, o: ToneOpts): void {
  const t = v.t + (o.at ?? 0);
  const osc = v.ctx.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.f0 * v.r, t);
  osc.frequency.exponentialRampToValueAtTime(o.f1 * v.r, t + o.dur);
  const gain = v.ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(o.peak * v.g, t + (o.attack ?? 0.003));
  gain.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  osc.connect(gain);
  toBus(v, gain);
  osc.start(t);
  osc.stop(t + o.dur + 0.02);
}

const synthHover: SynthFn = (v) => {
  burst(v, { dur: 0.11, type: 'bandpass', freq: 1900 * v.r, freqEnd: 2600 * v.r, q: 0.6, peak: 0.9, attack: 0.015 });
};

const synthTick: SynthFn = (v) => {
  tone(v, { f0: 1500, f1: 600, dur: 0.03, peak: 0.65, type: 'triangle', attack: 0.001 });
  burst(v, { dur: 0.

$code = @'
// Physical bookshelf Foley audio — Mastered MP3 loudness + Presence EQ + Clean Audio Clock
const SFX_STORAGE_KEY = 'mastere_shelf_sfx';

// =========================================================================
// CẤU HÌNH
// =========================================================================

const MASTER_VOLUME = 0.5;
const ENABLE_SPINE_HOVER: boolean = false;
const ENABLE_WEEK_TICK: boolean = true;

const SAMPLE_DIRS = ['/sounds/bookshelf/', '/'];

const TIMING = {
  coverAfterPull: 0.54,
  closeCover: 0.32,
  closeShelfSet: 0.76,
};

const TARGET_RMS = 0.25;

type CueId = 'hover' | 'tick' | 'zoom' | 'pull' | 'cover' | 'stamp' | 'close' | 'shelf';

interface CueDef {
  files: string[];
  level: number;
  jitter: number;
  maxSec?: number;
  presenceBoostDb?: number;
}

const CUES: Record<CueId, CueDef> = {
  hover: { files: ['book-hover', 'spine-hover'], level: 1.0, jitter: 0.04, maxSec: 0.55, presenceBoostDb: 5 },
  tick: { files: ['week-tick'], level: 0.72, jitter: 0.04, maxSec: 0.25, presenceBoostDb: 0 },
  zoom: { files: ['zoom-click'], level: 0.85, jitter: 0.02, presenceBoostDb: 2 },
  pull: { files: ['book-pull'], level: 0.95, jitter: 0.025 },
  cover: { files: ['page-flip', 'stamp-thud'], level: 0.95, jitter: 0.02 },
  stamp: { files: ['stamp-thud'], level: 1.0, jitter: 0.015 },
  close: { files: [], level: 0.9, jitter: 0.02 },
  shelf: { files: ['stamp-thud'], level: 0.55, jitter: 0.02, maxSec: 0.3 },
};

const ACTIVE_CUES = (Object.keys(CUES) as CueId[]).filter(
  (id) => !(id === 'hover' && !ENABLE_SPINE_HOVER) && !(id === 'tick' && !ENABLE_WEEK_TICK)
);
const ALL_FILES = Array.from(new Set(ACTIVE_CUES.flatMap((id) => CUES[id].files)));

// =========================================================================
// TRẠNG THÁI
// =========================================================================

interface Sample {
  buffer: AudioBuffer;
  onset: number;
  end: number;
}

interface Voice {
  ctx: AudioContext;
  t: number;
  r: number;
  g: number;
  pan: number;
}

type SynthFn = (v: Voice) => void;

let audioCtx: AudioContext | null = null;
let busInput: GainNode | null = null;
let whiteNoise: AudioBuffer | null = null;
let brownNoise: AudioBuffer | null = null;
let preloadPromise: Promise<void> | null = null;
let decoder: BaseAudioContext | null = null;

const rawBytes = new Map<string, Promise<ArrayBuffer | null>>();
const samples = new Map<string, Sample>();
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
  if (next) {
    ensureContext();
  }
  return next;
}

// =========================================================================
// TẢI & MASTER FILE MP3
// =========================================================================

function fetchBytes(name: string): Promise<ArrayBuffer | null> {
  const cached = rawBytes.get(name);
  if (cached) return cached;

  const task = (async (): Promise<ArrayBuffer | null> => {
    for (const dir of SAMPLE_DIRS) {
      for (const ext of ['.mp3', '.mp3.mp3']) {
        try {
          const res = await fetch(`${dir}${name}${ext}`);
          if (!res.ok) continue;
          if ((res.headers.get('content-type') || '').includes('text/html')) continue;
          return await res.arrayBuffer();
        } catch {
          // thử đường dẫn kế tiếp
        }
      }
    }
    return null;
  })();

  rawBytes.set(name, task);
  return task;
}

function analyse(buffer: AudioBuffer): Sample {
  const sr = buffer.sampleRate;
  const len = buffer.length;
  const chans: Float32Array[] = [];
  for (let c = 0; c < buffer.numberOfChannels; c++) chans.push(buffer.getChannelData(c));

  const amp = (i: number): number => {
    let m = 0;
    for (const d of chans) {
      const a = Math.abs(d[i]);
      if (a > m) m = a;
    }
    return m;
  };

  let peak = 0;
  for (let i = 0; i < len; i++) peak = Math.max(peak, amp(i));
  if (peak < 1e-4) return { buffer, onset: 0, end: buffer.duration };

  const startThr = Math.max(peak * 0.025, 0.002);
  let first = 0;
  while (first < len && amp(first) < startThr) first++;
  const onset = Math.max(0, first / sr - 0.002);

  const endThr = Math.max(peak * 0.005, 0.0005);
  let last = len - 1;
  while (last > first && amp(last) < endThr) last--;
  const end = Math.min(buffer.duration, last / sr + 0.03);

  const from = Math.floor(onset * sr);
  const to = Math.min(len, Math.floor(Math.min(end, onset + 0.35) * sr));
  let sum = 0;
  let count = 0;
  for (let i = from; i < to; i++) {
    for (const d of chans) {
      sum += d[i] * d[i];
      count++;
    }
  }
  const rms = count > 0 ? Math.sqrt(sum / count) : peak;

  const normGain = 1 / peak;
  const normalizedRms = rms * normGain;
  const drive = Math.min(6, Math.max(1.25, TARGET_RMS / Math.max(normalizedRms, 0.02)));
  const invTanhDrive = 1 / Math.tanh(drive);

  for (const d of chans) {
    for (let i = 0; i < len; i++) {
      const x = d[i] * normGain;
      d[i] = Math.tanh(x * drive) * invTanhDrive * 0.96;
    }
  }

  return { buffer, onset, end: Math.max(end, onset + 0.03) };
}

function getDecoder(): BaseAudioContext | null {
  if (decoder) return decoder;
  decoder =
    typeof OfflineAudioContext !== 'undefined'
      ? new OfflineAudioContext(1, 1, 44100)
      : ensureContext();
  return decoder;
}

async function loadSample(name: string): Promise<void> {
  if (samples.has(name)) return;
  const bytes = await fetchBytes(name);
  if (!bytes) return;
  try {
    const dec = getDecoder();
    if (!dec) return;
    const decoded = await dec.decodeAudioData(bytes.slice(0));
    samples.set(name, analyse(decoded));
  } catch {}
}

function findSample(files: string[]): Sample | null {
  for (const f of files) {
    const s = samples.get(f);
    if (s) return s;
  }
  return null;
}

export function preloadShelfSfx(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (!preloadPromise) {
    preloadPromise = Promise.all(ALL_FILES.map((n) => loadSample(n))).then(() => {
      // Cue nào cố ý dùng âm tổng hợp (files = []) thì không báo thiếu
      const missing = ACTIVE_CUES.filter(
        (id) => CUES[id].files.length > 0 && !findSample(CUES[id].files)
      );
      if (missing.length > 0) {
        console.warn('[shelf-sfx] Thiếu mp3:', missing.join(', '));
      }
    });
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

// =========================================================================
// MIXER CHUNG: vang phòng nhẹ + safety limiter -1 dB
// =========================================================================

function makeNoise(ctx: AudioContext, brown: boolean): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * 1.5);
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * w) / 1.02;
      data[i] = last * 3.5;
    } else {
      data[i] = w;
    }
  }
  return buf;
}

function makeRoomImpulse(ctx: AudioContext): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * 0.35);
  const pre = Math.floor(ctx.sampleRate * 0.008);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = pre; i < len; i++) {
      const x = (i - pre) / (len - pre);
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - x, 3.4);
    }
  }
  return buf;
}

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  const ctx = audioCtx;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => undefined);
  }
  if (!whiteNoise) whiteNoise = makeNoise(ctx, false);
  if (!brownNoise) brownNoise = makeNoise(ctx, true);
  if (!busInput) {
    const input = ctx.createGain();
    input.gain.value = MASTER_VOLUME;

    const dry = ctx.createGain();
    dry.gain.value = 1;

    const send = ctx.createGain();
    send.gain.value = 0.1;
    const room = ctx.createConvolver();
    room.buffer = makeRoomImpulse(ctx);
    const roomTone = ctx.createBiquadFilter();
    roomTone.type = 'lowpass';
    roomTone.frequency.value = 5000;

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -1;
    limiter.knee.value = 2;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.08;

    input.connect(dry);
    dry.connect(limiter);
    input.connect(send);
    send.connect(room);
    room.connect(roomTone);
    roomTone.connect(limiter);
    limiter.connect(ctx.destination);
    busInput = input;
  }
  return ctx;
}

function toBus(v: Voice, node: AudioNode, pan = v.pan): void {
  if (!busInput) return;
  if (typeof v.ctx.createStereoPanner === 'function') {
    const p = v.ctx.createStereoPanner();
    p.pan.value = pan;
    node.connect(p);
    p.connect(busInput);
  } else {
    node.connect(busInput);
  }
}

// =========================================================================
// PHÁT MP3 THẬT
// =========================================================================

function playSampleVoice(v: Voice, s: Sample, maxSec?: number, presenceBoostDb?: number): void {
  const src = v.ctx.createBufferSource();
  src.buffer = s.buffer;
  src.playbackRate.value = v.r;

  const span = Math.min(s.end - s.onset, maxSec ?? Infinity);
  const real = span / v.r;
  const fade = Math.min(0.05, real * 0.2);

  const gain = v.ctx.createGain();
  gain.gain.setValueAtTime(0.0001, v.t);
  gain.gain.linearRampToValueAtTime(v.g, v.t + 0.002);
  gain.gain.setValueAtTime(v.g, v.t + Math.max(0.002, real - fade));
  gain.gain.linearRampToValueAtTime(0.0001, v.t + real);

  if (presenceBoostDb) {
    const eq = v.ctx.createBiquadFilter();
    eq.type = 'peaking';
    eq.frequency.value = 2600;
    eq.Q.value = 0.85;
    eq.gain.value = presenceBoostDb;
    src.connect(eq);
    eq.connect(gain);
  } else {
    src.connect(gain);
  }

  toBus(v, gain);
  src.start(v.t, s.onset);
  src.stop(v.t + real + 0.02);
}

// =========================================================================
// ÂM TỔNG HỢP DỰ PHÒNG
// =========================================================================

interface BurstOpts {
  at?: number;
  dur: number;
  type: BiquadFilterType;
  freq: number;
  freqEnd?: number;
  q?: number;
  peak: number;
  attack?: number;
  noise?: 'white' | 'brown';
}

function burst(v: Voice, o: BurstOpts): void {
  const buf = o.noise === 'brown' ? brownNoise : whiteNoise;
  if (!buf) return;
  const t = v.t + (o.at ?? 0);
  const src = v.ctx.createBufferSource();
  src.buffer = buf;
  const filter = v.ctx.createBiquadFilter();
  filter.type = o.type;
  filter.frequency.setValueAtTime(o.freq, t);
  if (o.freqEnd) filter.frequency.exponentialRampToValueAtTime(o.freqEnd, t + o.dur);
  filter.Q.value = o.q ?? 0.8;
  const gain = v.ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(o.peak * v.g, t + (o.attack ?? 0.003));
  gain.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  src.connect(filter);
  filter.connect(gain);
  toBus(v, gain);
  src.start(t, Math.random() * (buf.duration - o.dur - 0.05));
  src.stop(t + o.dur + 0.02);
}

interface ToneOpts {
  at?: number;
  f0: number;
  f1: number;
  dur: number;
  peak: number;
  type?: OscillatorType;
  attack?: number;
}

function tone(v: Voice, o: ToneOpts): void {
  const t = v.t + (o.at ?? 0);
  const osc = v.ctx.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.f0 * v.r, t);
  osc.frequency.exponentialRampToValueAtTime(o.f1 * v.r, t + o.dur);
  const gain = v.ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(o.peak * v.g, t + (o.attack ?? 0.003));
  gain.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  osc.connect(gain);
  toBus(v, gain);
  osc.start(t);
  osc.stop(t + o.dur + 0.02);
}

const synthHover: SynthFn = (v) => {
  burst(v, { dur: 0.11, type: 'bandpass', freq: 1900 * v.r, freqEnd: 2600 * v.r, q: 0.6, peak: 0.9, attack: 0.015 });
};

const synthTick: SynthFn = (v) => {
  tone(v, { f0: 1500, f1: 600, dur: 0.03, peak: 0.65, type: 'triangle', attack: 0.001 });
  burst(v, { dur: 0.012, type: 'highpass', freq: 2800, peak: 0.55, attack: 0.0005 });
};

const synthZoom: SynthFn = (v) => {
  burst(v, { dur: 0.012, type: 'highpass', freq: 2200, peak: 0.85, attack: 0.0006 });
  tone(v, { f0: 2100, f1: 1400, dur: 0.025, peak: 0.45, attack: 0.001 });
  burst(v, { at: 0.024, dur: 0.012, type: 'highpass', freq: 1800, peak: 0.55, attack: 0.0006 });
  tone(v, { at: 0.024, f0: 260, f1: 150, dur: 0.06, peak: 0.75, attack: 0.002 });
};

const synthPull: SynthFn = (v) => {
  burst(v, { dur: 0.3, type: 'bandpass', freq: 650 * v.r, freqEnd: 1500 * v.r, q: 0.8, peak: 0.85, attack: 0.06 });
  burst(v, { dur: 0.26, type: 'lowpass', freq: 900, peak: 0.7, attack: 0.05, noise: 'brown' });
  tone(v, { at: 0.27, f0: 200, f1: 110, dur: 0.08, peak: 0.6 });
};

const synthCover: SynthFn = (v) => {
  tone(v, { at: 0.02, f0: 130, f1: 70, dur: 0.16, peak: 0.8, attack: 0.006 });
  burst(v, { dur: 0.22, type: 'bandpass', freq: 500 * v.r, freqEnd: 2400 * v.r, q: 0.7, peak: 0.65, attack: 0.07 });
};

const synthStamp: SynthFn = (v) => {
  burst(v, { dur: 0.014, type: 'bandpass', freq: 1800, q: 0.8, peak: 0.75, attack: 0.0008 });
  tone(v, { f0: 150, f1: 46, dur: 0.28, peak: 1, attack: 0.003 });
};

const synthClose: SynthFn = (v) => {
  burst(v, { dur: 0.075, type: 'bandpass', freq: 1300 * v.r, q: 0.7, peak: 0.8, attack: 0.0008 });
  tone(v, { f0: 120, f1: 50, dur: 0.17, peak: 0.9, attack: 0.003 });
};

const synthShelf: SynthFn = (v) => {
  tone(v, { f0: 170, f1: 95, dur: 0.09, peak: 0.8 });
  burst(v, { dur: 0.022, type: 'bandpass', freq: 900, q: 1, peak: 0.4, attack: 0.001 });
};

// =========================================================================
// PHÁT MỘT HIỆU ỨNG
// =========================================================================

interface PlayOpts {
  delay?: number;
  rate?: number;
  gain?: number;
  synth: SynthFn;
}

function playCue(id: CueId, opts: PlayOpts): void {
  if (!isShelfSfxEnabled()) return;
  const ctx = ensureContext();
  if (!ctx) return;

  const def = CUES[id];
  const trigger = () => {
    const v: Voice = {
      ctx,
      t: ctx.currentTime + 0.004 + (opts.delay ?? 0),
      r: (opts.rate ?? 1) * (1 + (Math.random() * 2 - 1) * def.jitter),
      g: def.level * (opts.gain ?? 1) * (1 + (Math.random() * 2 - 1) * 0.05),
      pan: (Math.random() * 2 - 1) * 0.1,
    };

    try {
      const sample = findSample(def.files);
      if (sample) {
        playSampleVoice(v, sample, def.maxSec, def.presenceBoostDb);
      } else {
        opts.synth(v);
      }
    } catch {}
  };

  if (ctx.state === 'suspended') {
    void ctx.resume().then(trigger).catch(() => undefined);
  } else {
    trigger();
  }
}

// =========================================================================
// 6 HIỆU ỨNG CHÍNH TRANG KỲ XUẤT BẢN
// =========================================================================

export function playSpineHover(): void {
  if (!ENABLE_SPINE_HOVER) return;
  const nowMs = performance.now();
  if (nowMs - lastHoverAt < 110) return;
  lastHoverAt = nowMs;
  playCue('hover', { synth: synthHover });
}

export function playWeekTick(intensity = 0.5): void {
  if (!ENABLE_WEEK_TICK) return;
  const nowMs = performance.now();
  if (nowMs - lastTickAt < 75) return;
  lastTickAt = nowMs;
  const k = Math.min(1, Math.max(0, intensity));
  playCue('tick', { gain: 0.6 + 0.4 * k, synth: synthTick });
}

export function playZoomStep(direction: 'in' | 'out'): void {
  playCue('zoom', { rate: direction === 'in' ? 1.06 : 0.92, synth: synthZoom });
}

export function playBookPullAndOpen(): void {
  if (!isShelfSfxEnabled()) return;
  playCue('pull', { synth: synthPull });
  playCue('cover', { delay: TIMING.coverAfterPull, synth: synthCover });
}

export function playPublishStamp(): void {
  playCue('stamp', { synth: synthStamp });
}

export function playBookCloseToShelf(): void {
  if (!isShelfSfxEnabled()) return;
  playCue('close', { delay: TIMING.closeCover, synth: synthClose });
  playCue('shelf', { delay: TIMING.closeShelfSet, rate: 0.85, synth: synthShelf });
}