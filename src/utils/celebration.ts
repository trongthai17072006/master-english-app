// Zero-dependency vintage editorial HTML5 Canvas celebration bursts
// Strictly matches MASTER English palette and pauses/unmounts immediately with zero idle CPU.

const EDITORIAL_PALETTE = [
  '#B32624', // crimson
  '#A67C37', // antique gold
  '#E8C98A', // warm brass
  '#F4EFE6', // parchment
  '#1C1917'  // ink
] as const;

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  height: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  drag: number;
  rotation: number;
  vRot: number;
  shape: 'chip' | 'spark';
}

interface ScheduledBurst {
  fireAt: number;
  x: number;
  y: number;
  count: number;
  speedMin: number;
  speedMax: number;
  lifeMs: number;
  gravity: number;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

class EditorialCelebrationEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private particles: SparkParticle[] = [];
  private scheduled: ScheduledBurst[] = [];
  private rafId: number | null = null;
  private lastTime = 0;
  private dpr = 1;
  private width = 0;
  private height = 0;

  private handleResize = () => {
    if (!this.canvas) return;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.round(this.width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.height * this.dpr));
  };

  private mountCanvas(): boolean {
    if (typeof document === 'undefined') return false;
    if (this.canvas && this.ctx) return true;

    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.pointerEvents = 'none';
    canvas.style.position = 'fixed';
    canvas.style.inset = '0';
    canvas.style.width = '100vw';
    canvas.style.height = '100vh';
    canvas.style.zIndex = '9999';

    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    document.body.appendChild(canvas);
    this.canvas = canvas;
    this.ctx = ctx;
    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    return true;
  }

  private unmountCanvas(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.handleResize);
    if (this.canvas && this.canvas.parentNode) {
      this.canvas.parentNode.removeChild(this.canvas);
    }
    this.canvas = null;
    this.ctx = null;
    this.particles = [];
    this.scheduled = [];
  }

  private spawnBurst(burst: ScheduledBurst): void {
    for (let i = 0; i < burst.count; i++) {
      const angle = (Math.PI * 2 * i) / burst.count + (Math.random() - 0.5) * 0.42;
      const speed = burst.speedMin + Math.random() * (burst.speedMax - burst.speedMin);
      const isSpark = i % 3 === 0;
      const color = EDITORIAL_PALETTE[Math.floor(Math.random() * EDITORIAL_PALETTE.length)];
      const maxLife = burst.lifeMs * (0.78 + Math.random() * 0.34);

      this.particles.push({
        x: burst.x,
        y: burst.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (burst.gravity > 320 ? 70 : 35),
        size: isSpark ? 2.4 + Math.random() * 2.2 : 4.2 + Math.random() * 3.8,
        height: isSpark ? 2.4 : 2.6 + Math.random() * 2.4,
        color,
        alpha: 1,
        life: 0,
        maxLife,
        gravity: burst.gravity,
        drag: isSpark ? 0.94 : 0.96,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 11,
        shape: isSpark ? 'spark' : 'chip'
      });
    }
  }

  private ensureRunning(): void {
    if (this.rafId !== null) return;
    if (!this.mountCanvas()) return;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    if (!this.ctx || !this.canvas) {
      this.unmountCanvas();
      return;
    }

    if (document.hidden) {
      this.unmountCanvas();
      return;
    }

    const dtMs = Math.min(48, Math.max(4, now - this.lastTime));
    const dt = dtMs / 1000;
    this.lastTime = now;

    // Fire any due scheduled bursts
    for (let i = this.scheduled.length - 1; i >= 0; i--) {
      if (now >= this.scheduled[i].fireAt) {
        this.spawnBurst(this.scheduled[i]);
        this.scheduled.splice(i, 1);
      }
    }

    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    const frameScale = dt * 60;

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dtMs;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }

      const damping = Math.pow(p.drag, frameScale);
      p.vx *= damping;
      p.vy = p.vy * damping + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.vRot * dt;

      const progress = p.life / p.maxLife;
      p.alpha = progress < 0.65 ? 1 : Math.max(0, 1 - (progress - 0.65) / 0.35);

      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;

      if (p.shape === 'spark') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.size * 0.5, -p.height * 0.5, p.size, p.height);
      }
      ctx.restore();
    }

    if (this.particles.length === 0 && this.scheduled.length === 0) {
      this.unmountCanvas();
      return;
    }

    this.rafId = requestAnimationFrame(this.tick);
  };

  public enqueue(burst: ScheduledBurst): void {
    if (prefersReducedMotion() || typeof window === 'undefined' || document.hidden) return;
    if (burst.fireAt <= performance.now()) {
      if (!this.mountCanvas()) return;
      this.spawnBurst(burst);
    } else {
      this.scheduled.push(burst);
    }
    this.ensureRunning();
  }
}

const engine = new EditorialCelebrationEngine();

/**
 * Fires 16–22 crisp vintage sparks/confetti chips from the clicked element (or screen center),
 * lasting ~650ms. Respects prefers-reduced-motion and cleans up immediately when done.
 */
export function triggerMiniBurst(
  origin?: { x: number; y: number } | HTMLElement | null
): void {
  if (typeof window === 'undefined' || prefersReducedMotion()) return;

  let x = window.innerWidth * 0.5;
  let y = window.innerHeight * 0.45;

  if (origin) {
    if (typeof HTMLElement !== 'undefined' && origin instanceof HTMLElement) {
      const rect = origin.getBoundingClientRect();
      if (rect.width > 0 || rect.height > 0) {
        x = rect.left + rect.width * 0.5;
        y = rect.top + rect.height * 0.5;
      }
    } else if ('x' in origin && 'y' in origin) {
      x = origin.x;
      y = origin.y;
    }
  }

  engine.enqueue({
    fireAt: performance.now(),
    x,
    y,
    count: 19,
    speedMin: 110,
    speedMax: 290,
    lifeMs: 650,
    gravity: 420
  });
}

/**
 * Fires 2 staggered vintage firework bursts (upper-left & upper-right third, ~64 total particles)
 * with gravity, drag, and smooth fade-out lasting ~1.6s.
 */
export function triggerCompletionFireworks(): void {
  if (typeof window === 'undefined' || prefersReducedMotion()) return;

  const now = performance.now();
  const w = window.innerWidth;
  const h = window.innerHeight;

  engine.enqueue({
    fireAt: now,
    x: w * 0.28,
    y: h * 0.28,
    count: 32,
    speedMin: 120,
    speedMax: 340,
    lifeMs: 1320,
    gravity: 270
  });

  engine.enqueue({
    fireAt: now + 260,
    x: w * 0.72,
    y: h * 0.25,
    count: 32,
    speedMin: 120,
    speedMax: 340,
    lifeMs: 1320,
    gravity: 270
  });
}
