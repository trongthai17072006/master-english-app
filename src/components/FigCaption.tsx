import React from 'react';

export interface FigCaptionProps {
  label: string;
  className?: string;
}

/**
 * Shared Vintage Editorial Engraving Plate Caption ("FIG. II", "FIG. III", ...)
 * Matches Kỳ 60 (`HorizonEngravingHeader`) single source of truth pixel-for-pixel.
 */
export const FigCaption: React.FC<FigCaptionProps> = ({ label, className = '' }) => {
  return (
    <span
      className={`hidden sm:inline-block absolute bottom-2.5 right-3 z-[3] px-2 py-0.5 bg-[var(--paper-editorial-aged,#EADFC8)]/95 border border-[var(--ink,#1B1816)]/80 font-mono text-[9.5px] font-bold uppercase tracking-widest text-[var(--ink,#1B1816)] pointer-events-none select-none ${className}`}
    >
      {label}
    </span>
  );
};

export default FigCaption;
