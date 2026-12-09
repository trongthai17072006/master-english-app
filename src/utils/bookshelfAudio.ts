// Mastered Physical Bookshelf Foley Audio — 30ms RMS Loudness Targeting + Soft-Clipper
const SFX_STORAGE_KEY = 'mastere_shelf_sfx';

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
  /** Độ to mục tiêu tính theo 30ms RMS (dBFS). Càng gần 0 càng to. */
  targetDb: number;
  jitter: number;
  maxSec?: number;
}

const CUES: Record<CueId, CueDef> = {
  hover: { files: ['book-hover', 'spine-hover'], targetDb: -12.5, jitter: 0.04, maxSec: 0.48 },
  tick: { files: ['week-tick'], targetDb: -13.0, jitter: 0.04, maxSec: 0.25 },
  zoom: { files: ['zoom-click'], targetDb: -8.5, jitter: 0.02 },
  pull: { files: ['book-pull'], targetDb: -11.0, jitter: 0.025 },
  cover: { files: ['page-flip', 'stamp-thud'], targetDb: -11.0, jitter: 0.02 },
  stamp: { files: ['stamp-thud'], targetDb: -8.0, jitter: 0.015 },
  close: { files: ['book-close'], targetDb: -9.0, jitter: 0.02 },
  shelf: { files: ['stamp-thud', 'book-close'], targetDb: -13.0, jitter: 0.02, maxSec: 0.28 },
};

let audioCtx: AudioContext | null = null;
let decoder: BaseAudioContext | null = null;
let preloadPromise: Promise<void> | null = null;

const rawBytes = new Map<string, Promise<ArrayBuffer | null>>();
const decodedRaw = new Map<string, Promise<AudioBuffer | null>>();
const masteredCues = new Map<CueId, AudioBuffer>();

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
          const res = await fetch(`${dir}${name}${ext}`);
          if (!res.ok) continue;
          if ((res.headers.get('content-type') || '').includes('text/html')) continue;
          return await res.arrayBuffer();
        } catch {}
      }
    }
    return null;
  })();

  rawBytes.set(name, task);
  return task;
}

function decodeRawFile(name: string): Promise<AudioBuffer | null> {
  const cached = decodedRaw.get(name);
  if (cached) return cached;

  const task = (async (): Promise<AudioBuffer | null> => {
    const bytes = await fetchBytes(name);
    if (!bytes) return null;
    try {
      const dec = getDecoder();
      if (!dec) return null;
      return await dec.decodeAudioData(bytes.slice(0));
    } catch {
      return null;
    }
  })();

  decodedRaw.set(name, task);
  return task;
}

/** Bo tròn đỉnh vượt 0.65 về trần 0.96 để nâng thân âm thanh +45 dB mà không vỡ tiếng. */
function softClip(x: number): number {
  const a = Math.abs(x);
  if (a <= 0.65) return x;
  return Math.sign(x) * (0.65 + 0.31 * Math.tanh((a - 0.65) / 0.31));
}

/** Tính độ to RMS lớn nhất theo cửa sổ trượt (tính chính xác độ to tai người nghe). */
function maxWindowRms(chans: Float32Array[], win: number): number {
  const len = chans[0].length;
  const numCh = chans.length;
  const w = Math.max(1, Math.min(win, len));
  const prefix = new Float64Array(len + 1);
  for (let i = 0; i < len; i++) {
    let sq = 0;
    for (let c = 0; c < numCh; c++) {
      const v = chans[c][i];
      sq += v * v;
    }
    prefix[i + 1] = prefix[i] + sq / numCh;
  }
  let maxMeanSq = 0;
  for (let i = 0; i <= len - w; i++) {
    const meanSq = (prefix[i + w] - prefix[i]) / w;
    if (meanSq > maxMeanSq) maxMeanSq = meanSq;
  }
  return Math.sqrt(maxMeanSq);
}

/** Cắt sạch khoảng lặng đầu/cuối bằng 10ms RMS + nâng đúng targetDb (30ms RMS). */
function masterCueBuffer(
  raw: AudioBuffer,
  targetDb: number,
  maxSec?: number
): AudioBuffer {
  const sr = raw.sampleRate;
  const len = raw.length;
  const numCh = raw.numberOfChannels;

  const srcChans: Float32Array[] = [];
  for (let c = 0; c < numCh; c++) srcChans.push(raw.getChannelData(c));

  // 1. Dựng đường bao 10ms RMS để bỏ qua xung nhiễu 1 mẫu và tìm đúng điểm bắt đầu thật
  const w10 = Math.max(1, Math.min(Math.round(sr * 0.01), len));
  const prefix = new Float64Array(len + 1);
  for (let i = 0; i < len; i++) {
    let sq = 0;
    for (let c = 0; c < numCh; c++) {
      const v = srcChans[c][i];
      sq += v * v;
    }
    prefix[i + 1] = prefix[i] + sq / numCh;
  }

  let maxRms10 = 0;
  for (let i = 0; i <= len - w10; i++) {
    const r = Math.sqrt((prefix[i + w10] - prefix[i]) / w10);
    if (r > maxRms10) maxRms10 = r;
  }
  if (maxRms10 < 1e-6) return raw;

  const onsetThr = maxRms10 * 0.05;
  let first = 0;
  for (let i = 0; i <= len - w10; i++) {
    if (Math.sqrt((prefix[i + w10] - prefix[i]) / w10) >= onsetThr) {
      first = i;
      break;
    }
  }
  const startIdx = Math.max(0, first - Math.round(sr * 0.003));

  const endThr = maxRms10 * 0.025;
  let last = len - w10;
  for (let i = len - w10; i >= first; i--) {
    if (Math.sqrt((prefix[i + w10] - prefix[i]) / w10) >= endThr) {
      last = i + w10;
      break;
    }
  }
  let endIdx = Math.min(len, last + Math.round(sr * 0.04));
  if (maxSec !== undefined) {
    endIdx = Math.min(endIdx, startIdx + Math.round(sr * maxSec));
  }
  const outLen = Math.max(Math.round(sr * 0.03), endIdx - startIdx);

  // 2. Cắt sang buffer mới (bỏ hẳn khoảng lặng + nhiễu nền ngoài vùng tiếng chính)
  const workChans: Float32Array[] = [];
  for (let c = 0; c < numCh; c++) {
    const arr = new Float32Array(outLen);
    const src = srcChans[c];
    for (let i = 0; i < outLen && startIdx + i < len; i++) {
      arr[i] = src[startIdx + i];
    }
    workChans.push(arr);
  }

  // 3. Nâng độ to thực (30ms RMS) về đúng targetDb qua 3 vòng lặp + softClip (tối đa +54 dB)
  const w30 = Math.max(1, Math.min(Math.round(sr * 0.03), outLen));
  const targetRms = Math.pow(10, targetDb / 20);

  for (let pass = 0; pass < 3; pass++) {
    const curRms = maxWindowRms(workChans, w30);
    if (curRms < 1e-6) break;
    const gain = Math.min(500, targetRms / curRms);
    if (Math.abs(20 * Math.log10(gain)) < 0.25) break;
    for (let c = 0; c < numCh; c++) {
      const d = workChans[c];
      for (let i = 0; i < outLen; i++) {
        d[i] = softClip(d[i] * gain);
      }
    }
  }

  // 4. Fade-in 3ms và fade-out 30ms để cắt sạch tiếng tách và nhiễu nền cuối file
  const fadeIn = Math.min(Math.round(sr * 0.003), Math.floor(outLen * 0.15));
  const fadeOut = Math.min(Math.round(sr * 0.03), Math.floor(outLen * 0.3));
  for (let c = 0; c < numCh; c++) {
    const d = workChans[c];
    for (let i = 0; i < fadeIn; i++) d[i] *= i / fadeIn;
    for (let i = 0; i < fadeOut; i++) d[outLen - 1 - i] *= i / fadeOut;
  }

  const dec = getDecoder();
  if (!dec) return raw;
  const outBuf = dec.createBuffer(numCh, outLen, sr);
  for (let c = 0; c < numCh; c++) {
    const dst = outBuf.getChannelData(c);
    const src = workChans[c];
    for (let i = 0; i < outLen; i++) dst[i] = src[i];
  }
  return outBuf;
}

async function prepareCue(id: CueId): Promise<void> {
  if (masteredCues.has(id)) return;
  const def = CUES[id];
  for (const name of def.files) {
    const raw = await decodeRawFile(name);
    if (raw) {
      masteredCues.set(id, masterCueBuffer(raw, def.targetDb, def.maxSec));
      return;
    }
  }
}

export function preloadShelfSfx(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (!preloadPromise) {
    const ids = Object.keys(CUES) as CueId[];
    preloadPromise = Promise.all(ids.map((id) => prepareCue(id))).then(() => undefined);
  }
  return preloadPromise;
}

if (typeof window !== 'undefined') {
  void preloadShelfSfx();
  const unlock = (): void => {
    if (!isShelfSfxEnabled()) return;
    const ctx = ensureContext();
    if (ctx && ctx.state === 'running') {
      for (const ev of ['pointerdown', 'mousedown', 'click', 'touchend', 'keydown']) {
        window.removeEventListener(ev, unlock, true);
      }
    }
  };
  for (const ev of ['pointerdown', 'mousedown', 'click', 'touchend', 'keydown']) {
    window.addEventListener(ev, unlock, { capture: true });
  }
}

function playCue(id: CueId, opts?: { delay?: number; rate?: number; gain?: number }): void {
  if (!isShelfSfxEnabled()) return;
  const ctx = ensureContext();
  if (!ctx) return;

  const def = CUES[id];
  const trigger = (buf: AudioBuffer) => {
    try {
      const t = ctx.currentTime + 0.002 + (opts?.delay ?? 0);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = (opts?.rate ?? 1) * (1 + (Math.random() * 2 - 1) * def.jitter);

      const g = ctx.createGain();
      g.gain.setValueAtTime(opts?.gain ?? 1, t);

      src.connect(g);
      g.connect(ctx.destination);
      src.start(t);
    } catch {}
  };

  const run = (buf: AudioBuffer) => {
    if (ctx.state === 'suspended') {
      void ctx.resume().then(() => trigger(buf)).catch(() => undefined);
    } else {
      trigger(buf);
    }
  };

  const ready = masteredCues.get(id);
  if (ready) {
    run(ready);
  } else {
    void prepareCue(id).then(() => {
      const loaded = masteredCues.get(id);
      if (loaded) run(loaded);
    });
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
  playCue('hover');
}

export function playWeekTick(intensity = 0.5): void {
  if (!ENABLE_WEEK_TICK) return;
  const nowMs = performance.now();
  if (nowMs - lastTickAt < 75) return;
  lastTickAt = nowMs;
  const k = Math.min(1, Math.max(0, intensity));
  playCue('tick', { gain: 0.75 + 0.25 * k });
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