// Synthesized physical bookshelf Foley audio + optional /page-flip.mp3 support
const SFX_STORAGE_KEY = 'mastere_shelf_sfx';

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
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

// 1. Tiếng ma sát bìa cứng khi rê chuột nhấc gáy sách
export function playSpineHover(): void {
  if (!isShelfSfxEnabled()) return;
  const nowMs = performance.now();
  if (nowMs - lastHoverAt < 95) return;
  lastHoverAt = nowMs;

  try {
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
    gain.gain.linearRampToValueAtTime(0.045, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    src.start(t);
    src.stop(t + 0.06);
  } catch {}
}

// 2. Tiếng khấc gỗ trầm nhẹ khi kéo kệ lướt qua vách ngăn tuần
export function playWeekTick(intensity = 0.5): void {
  if (!isShelfSfxEnabled()) return;
  const nowMs = performance.now();
  if (nowMs - lastTickAt < 70) return;
  lastTickAt = nowMs;

  try {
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
  } catch {}
}

// 3. Tiếng lẫy cơ học & gió trầm khi đổi 3 mức thu phóng Gần/Vừa/Xa
export function playZoomStep(direction: 'in' | 'out'): void {
  if (!isShelfSfxEnabled()) return;
  try {
    const ctx = ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const startFreq = direction === 'in' ? 290 : 480;
    const endFreq = direction === 'in' ? 510 : 260;
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + 0.11);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.06, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(t);
    osc.stop(t + 0.13);
  } catch {}
}

function playSynthPageFlutter(ctx: AudioContext): void {
  if (!noiseBuffer) return;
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

// 4. Nhịp 1 (0ms): rút sách khỏi khe gỗ | Nhịp 2 (560ms): bung bìa mở trang giấy
export function playBookPullAndOpen(): void {
  if (!isShelfSfxEnabled()) return;
  try {
    const ctx = ensureContext();
    if (ctx && noiseBuffer) {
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

    setTimeout(() => {
      if (!isShelfSfxEnabled()) return;
      const audio = new Audio('/page-flip.mp3');
      audio.volume = 0.55;
      audio.play().catch(() => {
        const c = ensureContext();
        if (c) playSynthPageFlutter(c);
      });
    }, 540);
  } catch {}
}

// 5. Tiếng đóng dấu mộc "PUBLISHED" đanh gọn
export function playPublishStamp(): void {
  if (!isShelfSfxEnabled()) return;
  try {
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

    const click = ctx.createOscillator();
    click.type = 'triangle';
    click.frequency.setValueAtTime(1850, t);
    click.frequency.exponentialRampToValueAtTime(420, t + 0.025);

    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.09, t);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);

    click.connect(clickGain);
    clickGain.connect(ctx.destination);
    click.start(t);
    click.stop(t + 0.032);
  } catch {}
}

// 6. Nhịp 1 (340ms): gập bìa cứng | Nhịp 2 (780ms): đặt sách cộp nhẹ lên kệ gỗ
export function playBookCloseToShelf(): void {
  if (!isShelfSfxEnabled()) return;
  try {
    setTimeout(() => {
      if (!isShelfSfxEnabled()) return;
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
    }, 340);

    setTimeout(() => {
      if (!isShelfSfxEnabled()) return;
      const ctx = ensureContext();
      if (!ctx) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(180, t);
      osc.frequency.exponentialRampToValueAtTime(64, t + 0.075);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);

      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.09);
    }, 780);
  } catch {}
}
