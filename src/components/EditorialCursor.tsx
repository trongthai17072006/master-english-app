import React, { useEffect, useRef } from 'react';
import '../styles/editorial-cursor.css';

const ACTIVE_CLASS = 'me-cursor-active';
const NATIVE_CONTROL_SELECTOR =
  'input:not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable="true"], [contenteditable=""], .pp-ta, [data-native-cursor]';

/**
 * Isolated Vintage Academic Editorial Custom Cursor System.
 *
 * - Activates exclusively on desktop/laptop fine-pointer devices (`hover: hover` + `pointer: fine`).
 * - Disables completely on touch devices and respects `prefers-reduced-motion`.
 * - Uses native OS-composited SVG cursors (zero tracking lag, exact hotspot, zero click blocking).
 * - Replaces a separate Click cursor with a subtle, non-intrusive 210ms press ring.
 * - Preserves native cursors inside inputs, textareas, selects, and contenteditable editors.
 */
export const EditorialCursor: React.FC = () => {
  const ringRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const finePointerMq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMotionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const root = document.documentElement;

    const syncEnabledClass = () => {
      if (finePointerMq.matches) {
        root.classList.add(ACTIVE_CLASS);
      } else {
        root.classList.remove(ACTIVE_CLASS);
      }
    };

    syncEnabledClass();

    const handlePointerDown = (e: PointerEvent) => {
      // Desktop mouse/pen primary click only; skip touch & reduced-motion
      if (!finePointerMq.matches || reducedMotionMq.matches) return;
      if (e.pointerType === 'touch' || e.button !== 0) return;

      const target = e.target as Element | null;
      if (target && target.closest(NATIVE_CONTROL_SELECTOR)) return;

      const ring = ringRef.current;
      if (!ring) return;

      ring.style.setProperty('--me-px', `${e.clientX}px`);
      ring.style.setProperty('--me-py', `${e.clientY}px`);
      ring.classList.remove('is-active');
      // Trigger CSS animation restart cleanly without React re-render
      void ring.offsetWidth;
      ring.classList.add('is-active');
    };

    const handleAnimationEnd = () => {
      ringRef.current?.classList.remove('is-active');
    };

    const ringEl = ringRef.current;
    ringEl?.addEventListener('animationend', handleAnimationEnd);
    finePointerMq.addEventListener?.('change', syncEnabledClass);
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });

    return () => {
      root.classList.remove(ACTIVE_CLASS);
      ringEl?.removeEventListener('animationend', handleAnimationEnd);
      finePointerMq.removeEventListener?.('change', syncEnabledClass);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, []);

  return <span ref={ringRef} className="me-cursor-press-ring" aria-hidden="true" />;
};
