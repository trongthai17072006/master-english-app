// Physical bookshelf Foley audio using real MP3 buffers + Web Audio fallback
const SFX_STORAGE_KEY = 'mastere_shelf_sfx';

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let lastHoverAt = 0;
let lastTickAt = 0;

const decodedBuffers = new Map<string, AudioBuffer>();
const loadingBuffers = new Map<string, Promise<AudioBuffer | null>>();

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

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => undefined);
  }
  if (!noiseBuffer && audioCtx) {
    const length = Math.floor(audioCtx.sampleRate * 0.6);
    const buf = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuffer = buf;
  }
  return audioCtx;
}

function loadSample(baseName: string, ctx: AudioContext): Promise<AudioBuffer | null> {
  const cached = decodedBuffers.get(baseName);
  if (cached) return Promise.resolve(cached);
  const inflight = loadingBuffers.get(baseName);
  if (inflight) return inflight;

  const task = (async (): Promise<AudioBuffer | null> => {
    const urls = [`/${baseName}.mp3`, `/${baseName}.mp3.mp3`];
    for (const url of urls) {
      try {
        const res = await fetch(url, { cache: 'force-cache' });
        if (!res.ok) continue;
        const arr = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arr.slice(0));
        decodedBuffers.set(baseName, decoded);
        return decoded;
      } catch {
        // try next candidate
      }
    }
    return null;
  })();

  loadingBuffers.set(baseName, task);
  void task.finally(() => loadingBuffers.delete(baseName));
  return task;
}

function playSample(
  baseName: string,
  volume: number,
  playbackRate = 1,
  fallback?: () => void,
  maxDurationSec?: number
): void {
  const ctx = ensureContext();
  if (!ctx) return;

  const playNow = (buf: AudioBuffer) => {
    try {
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = playbackRate;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, t);
      if (maxDurationSec && buf.duration > maxDurationSec) {
        gain.gain.setValueAtTime(volume, t + Math.max(0.02, maxDurationSec - 0.04));
        gain.gain.linearRampToValueAtTime(0.0001, t + maxDurationSec);
      }

      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(t);
      if (maxDurationSec && buf.duration > maxDurationSec) {
        src.stop(t + maxDurationSec + 0.01);
      }
    } catch {}
  };

  const cached = decodedBuffers.get(baseName);
  if (cached) {
    playNow(cached);
    return;
  }

  void loadSample(baseName, ctx).then((buf) => {
    if (buf) {
      playNow(buf);
    } else {
      fallback?.();
    }
  });
}

// =========================================================================
// FALLBACK TỔNG HỢP (chỉ chạy nếu file .mp3 tương ứng chưa có trong public/)
// =========================================================================

function synthSpineHover(): void {
  const ctx = ensureContext();
  if (!ctx || !noiseBuffer) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(950, t);
  filter.frequency.exponentialRampToValueAtTime(1450, t + 0.045);
  filter.Q.value = 2.4;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(0.04, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(t);
  src.stop(t + 0.06);
}

function synthWeekTick(intensity = 0.5): void {
  const ctx = ensureContext();
  if (!ctx) return;
  const t = ctx.currentTime;
  const vol = Math.min(0.09, Math.max(0.025, 0.03 + intensity * 0.05));
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(220, t);
  osc.frequency.exponentialRampToValueAtTime(78, t + 0.035);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.038);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.042);
}

function synthZoomStep(direction: 'in' | 'out'): void {
  const ctx = ensureContext();
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(direction === 'in' ? 290 : 480, t);
  osc.frequency.exponentialRampToValueAtTime(direction === 'in' ? 510 : 260, t + 0.11);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(0.06, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.13);
}

function synthBookPull(): void {
  const ctx = ensureContext();
  if (!ctx || !noiseBuffer) return;
  const t = ctx.currentTime;
  const slide = ctx.createBufferSource();
  slide.buffer = noiseBuffer;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(420, t);
  lp.frequency.exponentialRampToValueAtTime(860, t + 0.16);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.09, t + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
  slide.connect(lp);
  lp.connect(g);
  g.connect(ctx.destination);
  slide.start(t);
  slide.stop(t + 0.2);
}

function synthPageFlutter(): void {
  const ctx = ensureContext();
  if (!ctx || !noiseBuffer) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1350, t);
  filter.frequency.exponentialRampToValueAtTime(2650, t + 0.16);
  filter.frequency.exponentialRampToValueAtTime(1100, t + 0.36);
  filter.Q.value = 1.6;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(0.14, t + 0.05);
  gain.gain.linearRampToValueAtTime(0.11, t + 0.18);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(t);
  src.stop(t + 0.4);
}

function synthPublishStamp(): void {
  const ctx = ensureContext();
  if (!ctx) return;
  const t = ctx.currentTime;
  const thud = ctx.createOscillator();
  thud.type = 'sine';
  thud.frequency.setValueAtTime(165, t);
  thud.frequency.exponentialRampToValueAtTime(44, t + 0.11);
  const thudGain = ctx.createGain();
  thudGain.gain.setValueAtTime(0.0001, t);
  thudGain.gain.linearRampToValueAtTime(0.22, t + 0.006);
  thudGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  thud.connect(thudGain);
  thudGain.connect(ctx.destination);
  thud.start(t);
  thud.stop(t + 0.13);
}

function synthBookClose(): void {
  const ctx = ensureContext();
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(135, t);
  osc.frequency.exponentialRampToValueAtTime(52, t + 0.09);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.14, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.11);
}

// =========================================================================
// 6 HIỆU ỨNG CHÍNH TRANG KỲ XUẤT BẢN
// =========================================================================

// 1. Rê chuột nhấc nhẹ gáy sách -> /book-hover.mp3 (cắt gọn 0.22s, âm lượng nhỏ để không ồn)
export function playSpineHover(): void {
  if (!isShelfSfxEnabled()) return;
  const nowMs = performance.now();
  if (nowMs - lastHoverAt < 110) return;
  lastHoverAt = nowMs;

  const rate = 0.96 + Math.random() * 0.08;
  playSample('book-hover', 0.18, rate, synthSpineHover, 0.22);
}

// 2. Kéo kệ lướt qua vách ngăn tuần -> /week-tick.mp3
export function playWeekTick(intensity = 0.5): void {
  if (!isShelfSfxEnabled()) return;
  const nowMs = performance.now();
  if (nowMs - lastTickAt < 75) return;
  lastTickAt = nowMs;

  const vol = Math.min(0.4, Math.max(0.18, 0.18 + intensity * 0.2));
  const rate = 0.95 + Math.random() * 0.1;
  playSample('week-tick', vol, rate, () => synthWeekTick(intensity), 0.18);
}

// 3. Đổi 3 mức thu phóng Gần/Vừa/Xa -> /zoom-click.mp3 (DSLR lens twist click)
export function playZoomStep(direction: 'in' | 'out'): void {
  if (!isShelfSfxEnabled()) return;
  const rate = direction === 'in' ? 1.06 : 0.92;
  playSample('zoom-click', 0.45, rate, () => synthZoomStep(direction));
}

// 4. Mở sách: Nhịp 1 (0ms) rút sách /book-pull.mp3 | Nhịp 2 (540ms) bung trang /page-flip.mp3
export function playBookPullAndOpen(): void {
  if (!isShelfSfxEnabled()) return;
  playSample('book-pull', 0.55, 1, synthBookPull);

  setTimeout(() => {
    if (!isShelfSfxEnabled()) return;
    playSample('page-flip', 0.5, 1, synthPageFlutter);
  }, 540);
}

// 5. Đóng dấu mộc "PUBLISHED" -> /stamp-thud.mp3
export function playPublishStamp(): void {
  if (!isShelfSfxEnabled()) return;
  playSample('stamp-thud', 0.65, 1, synthPublishStamp);
}

// 6. Đóng sách trả về kệ: Nhịp 1 (320ms) gập bìa /book-close.mp3 | Nhịp 2 (760ms) đặt cộp nhẹ lên kệ
export function playBookCloseToShelf(): void {
  if (!isShelfSfxEnabled()) return;
  setTimeout(() => {
    if (!isShelfSfxEnabled()) return;
    playSample('book-close', 0.6, 1, synthBookClose);
  }, 320);

  setTimeout(() => {
    if (!isShelfSfxEnabled()) return;
    playSample('book-pull', 0.28, 0.88, synthBookClose, 0.25);
  }, 760);
}