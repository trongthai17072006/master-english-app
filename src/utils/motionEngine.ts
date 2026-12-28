/**
 * Unified 60/90/120/144Hz GPU Motion Kernel
 * - Single shared requestAnimationFrame loop for Pencil + Ruby Cat + Paws + Gaze + Caret
 * - Fixed 1/240s semi-implicit Euler spring integration with dt clamped <= 32ms + linear state interpolation
 * - Auto-sleeps when all active springs rest below threshold; auto-pauses on document.hidden
 */

import { startTransition } from 'react';

export const SPRING_SUBSTEP_DT = 1 / 240;
export const MAX_FRAME_DT = 0.032;

/**
 * Shared 120fps GPU Spring Physics Presets for `motion/react` (free open-source Motion).
 * Tuned to match FixedStepSpring (stiffness ~480, dampingRatio ~0.86) and strictly limited
 * to GPU-composited properties (`transform` and `opacity`) — zero layout/box-shadow repaint.
 */
export const EDITORIAL_SPRING_TACTILE = {
  type: 'spring' as const,
  stiffness: 520,
  damping: 30,
  mass: 0.65
};

export const EDITORIAL_SPRING_TAB = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 32,
  mass: 0.72
};

export const EDITORIAL_SPRING_POP = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 26,
  mass: 0.7
};

export const EDITORIAL_BUTTON_HOVER = { y: -1.5, scale: 1.015 } as const;
export const EDITORIAL_BUTTON_TAP = { y: 0.5, scale: 0.962 } as const;
export const EDITORIAL_OPTION_HOVER = { y: -1.5, scale: 1.008 } as const;
export const EDITORIAL_OPTION_TAP = { y: 0.5, scale: 0.975 } as const;

export class FixedStepSpring {
  pos: number;
  prevPos: number;
  target: number;
  vel: number;
  stiffness: number;
  dampingRatio: number;
  private dampingCoeff: number;
  private epsPos: number;
  private epsVel: number;

  constructor(
    initial = 0,
    stiffness = 480,
    dampingRatio = 0.86,
    epsPos = 0.035,
    epsVel = 0.05
  ) {
    this.pos = initial;
    this.prevPos = initial;
    this.target = initial;
    this.vel = 0;
    this.stiffness = stiffness;
    this.dampingRatio = dampingRatio;
    this.dampingCoeff = 2 * dampingRatio * Math.sqrt(stiffness);
    this.epsPos = epsPos;
    this.epsVel = epsVel;
  }

  setTuning(stiffness: number, dampingRatio: number): void {
    if (this.stiffness === stiffness && this.dampingRatio === dampingRatio) return;
    this.stiffness = stiffness;
    this.dampingRatio = dampingRatio;
    this.dampingCoeff = 2 * dampingRatio * Math.sqrt(stiffness);
  }

  snap(value: number): void {
    this.pos = value;
    this.prevPos = value;
    this.target = value;
    this.vel = 0;
  }

  stepFixed(h: number): void {
    this.prevPos = this.pos;
    const accel = this.stiffness * (this.target - this.pos) - this.dampingCoeff * this.vel;
    this.vel += accel * h;
    this.pos += this.vel * h;
  }

  getInterpolated(alpha: number): number {
    return this.prevPos + (this.pos - this.prevPos) * alpha;
  }

  isAtRest(): boolean {
    return (
      Math.abs(this.target - this.pos) < this.epsPos &&
      Math.abs(this.vel) < this.epsVel
    );
  }

  settleToTarget(): void {
    this.pos = this.target;
    this.prevPos = this.target;
    this.vel = 0;
  }
}

export interface MotionSubscriber {
  stepFixed: (h: number) => void;
  render: (now: number, interpAlpha: number, reducedMotion: boolean) => boolean;
}

class SharedMotionTicker {
  private subscribers = new Map<symbol, { active: boolean; sub: MotionSubscriber }>();
  private rafId = 0;
  private lastNow = 0;
  private accumulator = 0;
  private visibilityBound = false;
  private reducedMotionQuery: MediaQueryList | null = null;
  private reducedMotion = false;

  private initEnvironment(): void {
    if (typeof window === 'undefined' || this.visibilityBound) return;
    this.visibilityBound = true;

    if (typeof window.matchMedia === 'function') {
      this.reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.reducedMotion = this.reducedMotionQuery.matches;
      const onMotionPrefChange = (e: MediaQueryListEvent) => {
        this.reducedMotion = e.matches;
      };
      if (typeof this.reducedMotionQuery.addEventListener === 'function') {
        this.reducedMotionQuery.addEventListener('change', onMotionPrefChange);
      }
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (this.rafId !== 0) {
          cancelAnimationFrame(this.rafId);
          this.rafId = 0;
        }
      } else {
        this.startLoopIfNeeded();
      }
    });
  }

  isReducedMotion(): boolean {
    this.initEnvironment();
    return this.reducedMotion;
  }

  subscribe(sub: MotionSubscriber): { wake: () => void; dispose: () => void } {
    this.initEnvironment();
    const id = Symbol('motion-sub');
    this.subscribers.set(id, { active: false, sub });

    const wake = () => {
      const entry = this.subscribers.get(id);
      if (!entry) return;
      entry.active = true;
      this.startLoopIfNeeded();
    };

    const dispose = () => {
      this.subscribers.delete(id);
      if (this.subscribers.size === 0 && this.rafId !== 0) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
    };

    return { wake, dispose };
  }

  private hasAnyActive(): boolean {
    for (const entry of this.subscribers.values()) {
      if (entry.active) return true;
    }
    return false;
  }

  private startLoopIfNeeded(): void {
    if (
      typeof window === 'undefined' ||
      document.hidden ||
      this.rafId !== 0 ||
      !this.hasAnyActive()
    ) {
      return;
    }
    this.lastNow = performance.now();
    this.accumulator = 0;
    this.rafId = requestAnimationFrame(this.tick);
  }

  private tick = (now: number): void => {
    this.rafId = 0;
    if (typeof document !== 'undefined' && document.hidden) {
      return;
    }

    const rawDt = (now - this.lastNow) / 1000;
    this.lastNow = now;
    const clampedDt =
      Number.isFinite(rawDt) && rawDt > 0
        ? Math.min(MAX_FRAME_DT, rawDt)
        : SPRING_SUBSTEP_DT;

    this.accumulator += clampedDt;
    // Cap accumulated steps cleanly to avoid spiral of death on background wakeups
    const maxAccum = MAX_FRAME_DT * 1.5;
    if (this.accumulator > maxAccum) {
      this.accumulator = maxAccum;
    }

    let steps = 0;
    while (this.accumulator >= SPRING_SUBSTEP_DT && steps < 10) {
      for (const entry of this.subscribers.values()) {
        if (entry.active) {
          entry.sub.stepFixed(SPRING_SUBSTEP_DT);
        }
      }
      this.accumulator -= SPRING_SUBSTEP_DT;
      steps++;
    }

    const interpAlpha = Math.max(0, Math.min(1, this.accumulator / SPRING_SUBSTEP_DT));
    let anyRemaining = false;

    for (const entry of this.subscribers.values()) {
      if (!entry.active) continue;
      const keepGoing = entry.sub.render(now, interpAlpha, this.reducedMotion);
      if (keepGoing) {
        anyRemaining = true;
      } else {
        entry.active = false;
      }
    }

    if (anyRemaining && !document.hidden) {
      this.rafId = requestAnimationFrame(this.tick);
    } else {
      this.accumulator = 0;
    }
  };
}

export const sharedMotionTicker = new SharedMotionTicker();

/**
 * Installs zero-re-render pointerdown tactile press feedback on interactive controls.
 * Uses class `.is-pressing` synchronously on pointerdown (no wait for click, 0 React state).
 */
let pointerTactileInstalled = false;
export function ensurePointerTactileDelegate(): void {
  if (typeof document === 'undefined' || pointerTactileInstalled) return;
  pointerTactileInstalled = true;

  let activeTarget: HTMLElement | null = null;

  const clearActive = () => {
    if (activeTarget) {
      activeTarget.classList.remove('is-pressing');
      activeTarget = null;
    }
  };

  document.addEventListener(
    'pointerdown',
    (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const raw = e.target;
      if (!(raw instanceof Element)) return;
      const el = raw.closest<HTMLElement>(
        'button:not(:disabled), [role="button"]:not([aria-disabled="true"]), .tactile-card'
      );
      if (!el || el.hasAttribute('data-no-tactile')) return;
      if (activeTarget && activeTarget !== el) {
        activeTarget.classList.remove('is-pressing');
      }
      activeTarget = el;
      el.classList.add('is-pressing');
    },
    { passive: true, capture: true }
  );

  window.addEventListener('pointerup', clearActive, { passive: true, capture: true });
  window.addEventListener('pointercancel', clearActive, { passive: true, capture: true });
  window.addEventListener('blur', clearActive, { passive: true });
}

/**
 * Applies a screen/tab state update synchronously.
 * Deliberately avoids full-document View Transition snapshots (they stall the
 * main thread + compositor on large pages); the lightweight `.editorial-view-enter`
 * opacity/transform fade in index.css handles the visual entrance instead.
 */
export function runSmoothViewTransition(updateFn: () => void): void {
  startTransition(() => {
    updateFn();
  });
}

/**
 * Single shared Web Audio context across Writing Desk modules (PencilPaper + RubyWritingBox).
 * Prevents spawning duplicate Chromium audio sinks and ensures first-keystroke INP stays <16ms
 * by deferring cold AudioContext creation slightly off synchronous keydown/input frames.
 */
let sharedStudioAudioCtx: AudioContext | null = null;
let sharedStudioResumeHooked = false;
let audioWarmTimer: number | null = null;

export function getSharedStudioAudioContextIfReady(): AudioContext | null {
  if (sharedStudioAudioCtx && sharedStudioAudioCtx.state !== 'closed') {
    return sharedStudioAudioCtx;
  }
  return null;
}

export function ensureSharedStudioAudioContextSync(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (sharedStudioAudioCtx && sharedStudioAudioCtx.state !== 'closed') {
    if (sharedStudioAudioCtx.state === 'suspended') {
      sharedStudioAudioCtx.resume().catch(() => {});
    }
    return sharedStudioAudioCtx;
  }
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    sharedStudioAudioCtx = new Ctor();
    if (!sharedStudioResumeHooked) {
      sharedStudioResumeHooked = true;
      const resumeFn = () => {
        if (sharedStudioAudioCtx && sharedStudioAudioCtx.state === 'suspended') {
          sharedStudioAudioCtx.resume().catch(() => {});
        }
      };
      window.addEventListener('pointerdown', resumeFn, { once: true, passive: true, capture: true });
      window.addEventListener('keydown', resumeFn, { once: true, passive: true, capture: true });
    }
    return sharedStudioAudioCtx;
  } catch {
    return null;
  }
}

export function scheduleSharedStudioAudioContext(onReady?: (ctx: AudioContext) => void, delayMs = 120): void {
  if (typeof window === 'undefined') return;
  const existing = getSharedStudioAudioContextIfReady();
  if (existing) {
    if (existing.state === 'suspended') existing.resume().catch(() => {});
    onReady?.(existing);
    return;
  }
  if (audioWarmTimer !== null) {
    if (onReady) {
      window.setTimeout(() => {
        const ctx = getSharedStudioAudioContextIfReady();
        if (ctx) onReady(ctx);
      }, delayMs + 20);
    }
    return;
  }
  audioWarmTimer = window.setTimeout(() => {
    audioWarmTimer = null;
    const ctx = ensureSharedStudioAudioContextSync();
    if (ctx) onReady?.(ctx);
  }, delayMs);
}
