import React, { useEffect, useRef } from 'react';

export interface DevTelemetrySnapshot {
  fps: number;
  p95FrameMs: number;
  maxFrameMs: number;
  longTaskCount: number;
  maxLongTaskMs: number;
  inpMs: number;
  sampleCount: number;
  profilerCommits: Record<string, number>;
}

declare global {
  interface Window {
    __meDevTelemetry?: {
      getSnapshot: () => DevTelemetrySnapshot;
      reset: () => void;
      recordProfilerCommit: (id: string) => void;
    };
  }
}

/**
 * Dev-only FPS, frame budget (p95), Long Task & INP monitor (?fps=1).
 * Strictly no-op / unmounted in production builds (`import.meta.env.DEV`).
 * Updates HUD strictly via textContent refs (0 React re-renders).
 */
export const DevFpsOverlay: React.FC = () => {
  if (!import.meta.env.DEV) return null;
  const isEnabled =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('fps') === '1';
  if (!isEnabled) return null;
  return <DevFpsHudInner />;
};

const DevFpsHudInner: React.FC = () => {
  const hudRef = useRef<HTMLDivElement | null>(null);
  const fpsValRef = useRef<HTMLSpanElement | null>(null);
  const p95ValRef = useRef<HTMLSpanElement | null>(null);
  const ltValRef = useRef<HTMLSpanElement | null>(null);
  const inpValRef = useRef<HTMLSpanElement | null>(null);
  const commitsValRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const MAX_SAMPLES = 180;
    const frameDeltas: number[] = [];
    let epochStartMs = 0;
    let longTaskCount = 0;
    let maxLongTaskMs = 0;
    let maxInpMs = 0;
    const profilerCommits: Record<string, number> = {};

    const computeP95 = (arr: number[]): number => {
      if (arr.length === 0) return 0;
      const sorted = [...arr].sort((a, b) => a - b);
      const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
      return sorted[idx];
    };

    const getSnapshot = (): DevTelemetrySnapshot => {
      const len = frameDeltas.length;
      const avg = len > 0 ? frameDeltas.reduce((s, v) => s + v, 0) / len : 16.67;
      const maxFrame = len > 0 ? Math.max(...frameDeltas) : 0;
      return {
        fps: Math.round(1000 / Math.max(1, avg)),
        p95FrameMs: Number(computeP95(frameDeltas).toFixed(2)),
        maxFrameMs: Number(maxFrame.toFixed(2)),
        longTaskCount,
        maxLongTaskMs: Number(maxLongTaskMs.toFixed(2)),
        inpMs: Number(maxInpMs.toFixed(2)),
        sampleCount: len,
        profilerCommits: { ...profilerCommits }
      };
    };

    window.__meDevTelemetry = {
      getSnapshot,
      reset: () => {
        epochStartMs = performance.now();
        frameDeltas.length = 0;
        longTaskCount = 0;
        maxLongTaskMs = 0;
        maxInpMs = 0;
        for (const k of Object.keys(profilerCommits)) {
          delete profilerCommits[k];
        }
      },
      recordProfilerCommit: (id: string) => {
        profilerCommits[id] = (profilerCommits[id] || 0) + 1;
      }
    };

    let lastT = performance.now();
    let lastHudUpdate = lastT;
    let rafId = 0;
    let disposed = false;

    const tick = (now: number) => {
      if (disposed) return;
      if (!document.hidden) {
        const dt = now - lastT;
        if (dt > 0 && dt < 500) {
          frameDeltas.push(dt);
          if (frameDeltas.length > MAX_SAMPLES) frameDeltas.shift();
        }
        if (now - lastHudUpdate >= 250) {
          lastHudUpdate = now;
          const snap = getSnapshot();
          if (fpsValRef.current) fpsValRef.current.textContent = String(snap.fps);
          if (p95ValRef.current) p95ValRef.current.textContent = `${snap.p95FrameMs}ms`;
          if (ltValRef.current) {
            ltValRef.current.textContent = `${snap.longTaskCount} (${snap.maxLongTaskMs}ms)`;
          }
          if (inpValRef.current) inpValRef.current.textContent = `${snap.inpMs}ms`;
          if (commitsValRef.current) {
            commitsValRef.current.textContent = String(profilerCommits['TranslationDeskPage'] || 0);
          }
        }
      }
      lastT = now;
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    let ltObserver: PerformanceObserver | null = null;
    let evtObserver: PerformanceObserver | null = null;

    if (typeof PerformanceObserver !== 'undefined') {
      try {
        ltObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.startTime < epochStartMs) continue;
            if (entry.duration > 50) {
              longTaskCount++;
              if (entry.duration > maxLongTaskMs) maxLongTaskMs = entry.duration;
            }
          }
        });
        ltObserver.observe({ entryTypes: ['longtask'] });
      } catch {
        // Ignore unsupported longtask observer
      }

      try {
        evtObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.startTime < epochStartMs) continue;
            const dur = entry.duration;
            if (dur > maxInpMs) maxInpMs = dur;
          }
        });
        evtObserver.observe({ type: 'event', durationThreshold: 16, buffered: true } as PerformanceObserverInit);
      } catch {
        // Ignore unsupported event timing observer
      }
    }

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      ltObserver?.disconnect();
      evtObserver?.disconnect();
      delete window.__meDevTelemetry;
    };
  }, []);

  return (
    <div
      ref={hudRef}
      data-dev-fps-overlay="true"
      className="fixed bottom-3 left-3 z-[9999] pointer-events-none select-none border border-[#1C1917] bg-[#1C1917]/95 text-[#F4EFE6] px-2.5 py-1.5 font-mono text-[10px] leading-tight shadow-[2px_2px_0px_#C92532] space-y-0.5"
    >
      <div className="flex items-center gap-3">
        <span>
          FPS: <strong ref={fpsValRef} className="text-[#86efac]">--</strong>
        </span>
        <span>
          p95: <strong ref={p95ValRef} className="text-[#fde047]">--</strong>
        </span>
        <span>
          LT: <strong ref={ltValRef} className="text-[#fca5a5]">0</strong>
        </span>
      </div>
      <div className="flex items-center gap-3 text-[#d6ccb9]">
        <span>
          INP: <strong ref={inpValRef} className="text-[#F4EFE6]">0ms</strong>
        </span>
        <span>
          TD Commits: <strong ref={commitsValRef} className="text-[#93c5fd]">0</strong>
        </span>
      </div>
    </div>
  );
};
