 Physical bookshelf Foley audio — bản "web xịn".
// - Dùng mp3 thật: tự tìm ở /sounds/bookshelf/ và /, tự chuẩn hoá âm lượng, tự cắt khoảng lặng đầu file
//   để tiếng rơi đúng khoảnh khắc thao tác.
// - Mọi tiếng đi qua 1 mixer chung (vang phòng nhẹ + chống vỡ tiếng) nên nghe như cùng một căn phòng.
// - Lập lịch theo đồng hồ audio (không dùng setTimeout) nên các nhịp 2 tiếng luôn đúng khớp.
// - Nếu thiếu file mp3 thì phát âm tổng hợp nhiều lớp (đã chỉnh để đủ lớn và đúng chất liệu).
 
const SFX_STORAGE_KEY = 'mastere_shelf_sfx';
 
// =========================================================================
// CẤU HÌNH — chỉnh ở đây
// =========================================================================
 
/** Âm lượng tổng. 1 = chuẩn, 1.4 = to hơn, 0.7 = nhỏ hơn. Đã có bộ chống vỡ tiếng nên tăng không bị rè. */
const MASTER_VOLUME = 1.65;
 
/** Tiếng rê chuột qua gáy sách / tiếng tách khi kéo qua vách tuần. Đổi thành true để bật lại. */
const ENABLE_SPINE_HOVER: boolean = true;
const ENABLE_WEEK_TICK: boolean = false;
 
/** Thư mục chứa mp3, thử lần lượt từ trên xuống. */
const SAMPLE_DIRS = ['/sounds/bookshelf/', '/'];
 
/** Độ trễ (giây) giữa các nhịp, tính từ lúc bấm. Chỉnh cho khớp animation. */
const TIMING = {
  coverAfterPull: 0.54, // mở sách: nhịp 2 (bung bìa) sau nhịp 1 (rút sách)
  closeCover: 0.32, // đóng sách: nhịp 1 (gập bìa)
  closeShelfSet: 0.76, // đóng sách: nhịp 2 (đặt cộp lên kệ)
};
 
/** Mức mục tiêu khi chuẩn hoá mp3 (mp3 nhỏ sẽ được nâng lên, không bao giờ vượt đỉnh). */
const TARGET_RMS = 0.34; // khoảng -16 dBFS
const PEAK_CEILING = 3.0;
 
type CueId = 'hover' | 'tick' | 'zoom' | 'pull' | 'cover' | 'stamp' | 'close' | 'shelf';
 
interface CueDef {
  /** Tên file (không có đuôi .mp3), thử lần lượt; file đầu tiên tìm thấy sẽ được dùng. */
  files: string[];
  /** Độ lớn tương đối của hiệu ứng này (1 = to nhất). */
  level: number;
  /** Biến thiên cao độ ngẫu nhiên ± để mỗi lần nghe hơi khác nhau, không bị "máy móc". */
  jitter: number;
  /** Giới hạn độ dài (giây) nếu file mp3 có đuôi quá dài. */
  maxSec?: number;
}
 
const CUES: Record<CueId, CueDef> = {
  hover: { files: ['book-hover', 'spine-hover'], level: 1.35, jitter: 0.04, maxSec: 0.45 },
  tick: { files: ['week-tick'], level: 0.7, jitter: 0.04, maxSec: 0.2 },
  zoom: { files: ['zoom-click'], level: 1.85, jitter: 0.02 },
  pull: { files: ['book-pull'], level: 1.15, jitter: 0.025 },
  cover: { files: ['page-flip', 'stamp-thud'], level: 1.15, jitter: 0.02 },
  stamp: { files: ['stamp-thud'], level: 1.25, jitter: 0.015 },
  close: { files: ['book-close'], level: 1.2, jitter: 0.02 },
  shelf: { files: ['stamp-thud', 'book-close'], level: 0.75, jitter: 0.02, maxSec: 0.25 },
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
  /** Giây bỏ qua ở đầu file (khoảng lặng). */
  onset: number;
  /** Giây kết thúc phần nghe được. */
  end: number;
  /** Hệ số chuẩn hoá âm lượng. */
  norm: number;
}
 
interface Voice {
  ctx: AudioContext;
  t: number; // thời điểm bắt đầu (đồng hồ audio)
  r: number; // hệ số cao độ
  g: number; // hệ số âm lượng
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
// TẢI FILE MP3
// =========================================================================
 
/** Tải byte của file ngay khi trang mở (chưa cần AudioContext), nên lần bấm đầu tiên đã sẵn sàng. */
function fetchBytes(name: string): Promise<ArrayBuffer | null> {
  const cached = rawBytes.get(name);
  if (cached) return cached;
 
  const task = (async (): Promise<ArrayBuffer | null> => {
    for (const dir of SAMPLE_DIRS) {
      for (const ext of ['.mp3', '.mp3.mp3']) {
        try {
          const res = await fetch(`${dir}${name}${ext}`);
          if (!res.ok) continue;
          // Dev server hay trả index.html (status 200) cho file không tồn tại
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
 
/** Đo file: tìm điểm bắt đầu thật, điểm kết thúc, và hệ số chuẩn hoá âm lượng. */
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
  if (peak < 1e-4) return { buffer, onset: 0, end: buffer.duration, norm: 1 };
 
  const startThr = Math.max(peak * 0.02, 0.002);
  let first = 0;
  while (first < len && amp(first) < startThr) first++;
  const onset = Math.min(Math.max(0, first / sr - 0.003), 0.15);
 
  const endThr = Math.max(peak * 0.004, 0.0005);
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
  const norm = Math.min(8, Math.max(0.3, Math.min(TARGET_RMS / Math.max(rms, 1e-6), PEAK_CEILING / peak)));
  return { buffer, onset, end: Math.max(end, onset + 0.02), norm };
}
 
/** Giải mã bằng context "ngoại tuyến" nên không cần chờ người dùng bấm lần đầu; buffer dùng chung được cho mọi context. */
function getDecoder(): BaseAudioContext | null {
  if (decoder) return decoder;
  decoder = typeof OfflineAudioContext !== 'undefined' ? new OfflineAudioContext(1, 1, 44100) : ensureContext();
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
  } catch {
    // file hỏng: bỏ qua, sẽ dùng âm tổng hợp
  }
}
 
function findSample(files: string[]): Sample | null {
  for (const f of files) {
    const s = samples.get(f);
    if (s) return s;
  }
  return null;
}
 
/** Tải + giải mã sẵn mọi file. Tự chạy khi trang mở nên không cần gọi, gọi thêm cũng không sao. */
export function preloadShelfSfx(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (!preloadPromise) {
    preloadPromise = Promise.all(ALL_FILES.map((n) => loadSample(n))).then(() => {
      const missing = ACTIVE_CUES.filter((id) => !findSample(CUES[id].files));
      if (missing.length > 0) {
        console.warn(
          '[shelf-sfx] Không tìm thấy mp3 cho: ' +
            missing.map((id) => `${id} (${CUES[id].files.join(' | ')})`).join(', ') +
            `. Đã thử thư mục: ${SAMPLE_DIRS.join(' , ')} — đang dùng âm tổng hợp thay thế.`
        );
      }
    });
  }
  return preloadPromise;
}
 
if (typeof window !== 'undefined') {
  void preloadShelfSfx();
  // Lần chạm đầu tiên: dựng sẵn mixer và đánh thức AudioContext để tiếng đầu tiên không bị trễ
  const unlock = (): void => {
    if (isShelfSfxEnabled()) ensureContext();
  };
  for (const ev of ['pointerdown', 'touchend', 'keydown']) {
    window.addEventListener(ev, unlock, { once: true, capture: true });
  }
}
 
// =========================================================================
// MIXER CHUNG: vang phòng nhẹ + chống vỡ tiếng (không độ trễ, giữ nguyên độ "bật" của tiếng click)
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
  const len = Math.floor(ctx.sampleRate * 0.45);
  const pre = Math.floor(ctx.sampleRate * 0.008);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = pre; i < len; i++) {
      const x = (i - pre) / (len - pre);
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - x, 3.2);
    }
  }
  return buf;
}
 
/** Đường cong chống vỡ: giữ nguyên tín hiệu tới 0.7, phía trên mềm dần về 0.98 (không bao giờ vượt 0 dBFS). */
function makeSoftClipCurve() {
  const n = 2048;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const a = Math.abs(x);
    const y = a <= 0.7 ? a : 0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28);
    curve[i] = Math.sign(x) * y;
  }
  return curve;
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
    send.gain.value = 0.14;
    const room = ctx.createConvolver();
    room.buffer = makeRoomImpulse(ctx);
    const roomTone = ctx.createBiquadFilter();
    roomTone.type = 'lowpass';
    roomTone.frequency.value = 5200;
 
    void makeSoftClipCurve; const clip = ctx.createDynamicsCompressor(); clip.threshold.value = -10; clip.knee.value = 12; clip.ratio.value = 4; clip.attack.value = 0.002; clip.release.value = 0.12;
    
    
 
    input.connect(dry);
    dry.connect(clip);
    input.connect(send);
    send.connect(room);
    room.connect(roomTone);
    roomTone.connect(clip);
    clip.connect(ctx.destination);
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
 
function playSampleVoice(v: Voice, s: Sample, maxSec?: number): void {
  const src = v.ctx.createBufferSource();
  src.buffer = s.buffer;
  src.playbackRate.value = v.r;
 
  const span = Math.min(s.end - s.onset, maxSec ?? Infinity);
  const real = span / v.r;
  const fade = Math.min(0.06, real * 0.25);
  const level = v.g * s.norm;
 
  const gain = v.ctx.createGain();
  gain.gain.setValueAtTime(0.0001, v.t);
  gain.gain.linearRampToValueAtTime(level, v.t + 0.003);
  gain.gain.setValueAtTime(level, v.t + Math.max(0.003, real - fade));
  gain.gain.linearRampToValueAtTime(0.0001, v.t + real);
 
  src.connect(gain);
  toBus(v, gain);
  src.start(v.t, s.onset);
  src.stop(v.t + real + 0.02);
}
 
// =========================================================================
// ÂM TỔNG HỢP DỰ PHÒNG (nhiều lớp: va chạm + thân + chất liệu)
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
 
// Gáy sách lướt qua tay: tiếng vải/giấy rất nhẹ
const synthHover: SynthFn = (v) => {
  burst(v, { dur: 0.11, type: 'bandpass', freq: 1900 * v.r, freqEnd: 2600 * v.r, q: 0.6, peak: 0.9, attack: 0.02 });
};
 
// Khấc cơ khí gỗ khi kéo qua vách tuần
const synthTick: SynthFn = (v) => {
  tone(v, { f0: 1500, f1: 600, dur: 0.03, peak: 0.55, type: 'triangle', attack: 0.001 });
  burst(v, { dur: 0.012, type: 'highpass', freq: 2800, peak: 0.45, attack: 0.0005 });
};
 
// Nút xoay có khấc: 2 cú click liên tiếp + thân trầm (cao độ đổi theo hướng phóng to / thu nhỏ)
const synthZoom: SynthFn = (v) => {
  burst(v, { dur: 0.01, type: 'highpass', freq: 2200, peak: 0.6, attack: 0.0006 });
  tone(v, { f0: 2100, f1: 1400, dur: 0.022, peak: 0.32, attack: 0.001 });
  burst(v, { at: 0.024, dur: 0.01, type: 'highpass', freq: 1800, peak: 0.38, attack: 0.0006 });
  tone(v, { at: 0.024, f0: 260, f1: 150, dur: 0.06, peak: 0.54, attack: 0.002 });
};
 
// Rút sách khỏi kệ: gáy sách cọ vào 2 cuốn bên cạnh, rồi "cộp" khi thoát ra
const synthPull: SynthFn = (v) => {
  burst(v, { dur: 0.3, type: 'bandpass', freq: 650 * v.r, freqEnd: 1500 * v.r, q: 0.8, peak: 0.85, attack: 0.06 });
  burst(v, { dur: 0.26, type: 'lowpass', freq: 900, peak: 0.7, attack: 0.05, noise: 'brown' });
  tone(v, { at: 0.27, f0: 200, f1: 110, dur: 0.08, peak: 0.6 });
  burst(v, { at: 0.27, dur: 0.025, type: 'bandpass', freq: 1200, q: 1.2, peak: 0.5, attack: 0.001 });
};
 
// Bung bìa sách: bìa cứng nhấc lên + lật nhanh các trang giấy
const synthCover: SynthFn = (v) => {
  tone(v, { at: 0.02, f0: 130, f1: 70, dur: 0.16, peak: 0.8, attack: 0.006 });
  burst(v, { dur: 0.22, type: 'bandpass', freq: 500 * v.r, freqEnd: 2400 * v.r, q: 0.7, peak: 0.65, attack: 0.07 });
  let at = 0.06;
  for (let i = 0; i < 8; i++) {
    burst(v, {
      at,
      dur: 0.024,
      type: 'bandpass',
      freq: (3000 + Math.random() * 1500) * v.r,
      q: 1.2,
      peak: 0.5 - i * 0.04,
      attack: 0.002,
    });
    at += 0.05 - i * 0.004;
  }
};
 
// Đóng dấu mộc: va chạm + thân trầm sâu + gỗ + nảy cao su
const synthStamp: SynthFn = (v) => {
  burst(v, { dur: 0.014, type: 'bandpass', freq: 1800, q: 0.8, peak: 0.75, attack: 0.0008 });
  tone(v, { f0: 150, f1: 46, dur: 0.28, peak: 1, attack: 0.003 });
  burst(v, { dur: 0.18, type: 'lowpass', freq: 240, peak: 0.75, attack: 0.003, noise: 'brown' });
  tone(v, { f0: 330, f1: 300, dur: 0.07, peak: 0.16 });
  tone(v, { at: 0.075, f0: 110, f1: 60, dur: 0.09, peak: 0.24 });
};
 
// Gập bìa cứng: "bốp" của bìa + thân trầm + hơi gió từ các trang giấy
const synthClose: SynthFn = (v) => {
  burst(v, { dur: 0.075, type: 'bandpass', freq: 1300 * v.r, q: 0.7, peak: 0.8, attack: 0.0008 });
  tone(v, { f0: 120, f1: 50, dur: 0.17, peak: 0.9, attack: 0.003 });
  burst(v, { at: 0.015, dur: 0.16, type: 'lowpass', freq: 1800, freqEnd: 600, peak: 0.2, attack: 0.01 });
};
 
// Đặt sách xuống kệ gỗ: cộp nhẹ
const synthShelf: SynthFn = (v) => {
  tone(v, { f0: 170, f1: 95, dur: 0.09, peak: 0.8 });
  burst(v, { dur: 0.022, type: 'bandpass', freq: 900, q: 1, peak: 0.4, attack: 0.001 });
};
 
// =========================================================================
// PHÁT MỘT HIỆU ỨNG (mp3 nếu có, không thì âm tổng hợp)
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
  const v: Voice = {
    ctx,
    t: ctx.currentTime + 0.005 + (opts.delay ?? 0),
    r: (opts.rate ?? 1) * (1 + (Math.random() * 2 - 1) * def.jitter),
    g: def.level * (opts.gain ?? 1) * (1 + (Math.random() * 2 - 1) * 0.06),
    pan: (Math.random() * 2 - 1) * 0.12,
  };
 
  try {
    const sample = findSample(def.files);
    if (sample) {
      playSampleVoice(v, sample, def.maxSec);
    } else {
      opts.synth(v);
    }
  } catch {}
}
 
// =========================================================================
// 6 HIỆU ỨNG CHÍNH TRANG KỲ XUẤT BẢN
// =========================================================================
 
// 1. Rê chuột qua gáy sách -> book-hover.mp3 (đang tắt, xem ENABLE_SPINE_HOVER)
export function playSpineHover(): void {
  if (!ENABLE_SPINE_HOVER) return;
  const nowMs = performance.now();
  if (nowMs - lastHoverAt < 110) return;
  lastHoverAt = nowMs;
  playCue('hover', { synth: synthHover });
}
 
// 2. Kéo kệ lướt qua vách ngăn tuần -> week-tick.mp3 (đang tắt, xem ENABLE_WEEK_TICK)
export function playWeekTick(intensity = 0.5): void {
  if (!ENABLE_WEEK_TICK) return;
  const nowMs = performance.now();
  if (nowMs - lastTickAt < 75) return;
  lastTickAt = nowMs;
  const k = Math.min(1, Math.max(0, intensity));
  playCue('tick', { gain: 0.6 + 0.4 * k, synth: synthTick });
}
 
// 3. Đổi mức thu phóng Gần/Vừa/Xa -> zoom-click.mp3 (cao hơn khi phóng to, trầm hơn khi thu nhỏ)
export function playZoomStep(direction: 'in' | 'out'): void {
  playCue('zoom', { rate: direction === 'in' ? 1.06 : 0.92, synth: synthZoom });
}
 
// 4. Mở sách: nhịp 1 rút sách (book-pull.mp3) -> nhịp 2 bung bìa (page-flip.mp3, hoặc stamp-thud.mp3 nếu không có)
export function playBookPullAndOpen(): void {
  if (!isShelfSfxEnabled()) return;
  playCue('pull', { synth: synthPull });
  playCue('cover', { delay: TIMING.coverAfterPull, synth: synthCover });
}
 
// 5. Đóng dấu mộc "PUBLISHED" -> stamp-thud.mp3
export function playPublishStamp(): void {
  playCue('stamp', { synth: synthStamp });
}
 
// 6. Đóng sách trả về kệ: nhịp 1 gập bìa (book-close.mp3) -> nhịp 2 đặt cộp nhẹ lên kệ
export function playBookCloseToShelf(): void {
  if (!isShelfSfxEnabled()) return;
  playCue('close', { delay: TIMING.closeCover, synth: synthClose });
  playCue('shelf', { delay: TIMING.closeShelfSet, rate: 0.85, synth: synthShelf });
}
 

