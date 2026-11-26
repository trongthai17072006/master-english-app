import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface AccentProps {
  className?: string;
}

/**
 * Tactile scalloped crimson wax seal with embossed antique-gold "M" monogram.
 */
export const CrimsonWaxSeal: React.FC<{ className?: string; letter?: string }> = ({
  className = 'w-12 h-12',
  letter = 'M',
}) => (
  <svg
    viewBox="0 0 80 80"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`drop-shadow-[0_4px_8px_rgba(62,15,14,0.38)] select-none pointer-events-none ${className}`}
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="waxBodyGrad" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#C4332F" />
        <stop offset="55%" stopColor="#9E2422" />
        <stop offset="100%" stopColor="#6B1413" />
      </radialGradient>
      <radialGradient id="waxInnerGrad" cx="65%" cy="70%" r="65%">
        <stop offset="0%" stopColor="#B82B28" />
        <stop offset="100%" stopColor="#7A1816" />
      </radialGradient>
    </defs>

    {/* Organic scalloped wax edge */}
    <path
      d="M40 4C44.5 4 47 7.5 51.5 8.5C56 9.5 60 7.5 63.5 11C67 14.5 66 19 69 22.5C72 26 76 28.5 76 34C76 38.5 73 41.5 73.5 46C74 50.5 76 54.5 72.5 58.5C69 62.5 64.5 62.5 61.5 66C58.5 69.5 57.5 74 52.5 75C47.5 76 44.5 73 40 73.5C35.5 74 32 76.5 27.5 74.5C23 72.5 22.5 68 18.5 65C14.5 62 10 62 8 57.5C6 53 9 49 8 44.5C7 40 4 37.5 5 32.5C6 27.5 10.5 26 12.5 21.5C14.5 17 14.5 12.5 19 10C23.5 7.5 27 10 31.5 8.5C36 7 35.5 4 40 4Z"
      fill="url(#waxBodyGrad)"
      stroke="#5C100F"
      strokeWidth="1.2"
    />
    {/* Raised outer wax lip highlight */}
    <circle cx="40" cy="40" r="26.5" stroke="#DE5A56" strokeWidth="1.1" opacity="0.45" />
    {/* Recessed inner stamp well */}
    <circle cx="40" cy="40" r="23.5" fill="url(#waxInnerGrad)" stroke="#5B100F" strokeWidth="1.4" />
    <circle cx="40" cy="40" r="19.5" stroke="#E8C98A" strokeWidth="0.7" opacity="0.45" strokeDasharray="2 2" />
    {/* Embossed serif monogram */}
    <text
      x="40"
      y="48"
      textAnchor="middle"
      fill="#F3DCA8"
      fontFamily="Georgia, 'Times New Roman', serif"
      fontWeight="700"
      fontSize="26"
      style={{ letterSpacing: '-0.02em' }}
    >
      {letter}
    </text>
  </svg>
);

/**
 * Refined British academic sepia feather quill & ink bottle for Press Credentials and modals.
 */
export const EditorialQuillInkwell: React.FC<AccentProps> = ({ className = 'w-28 h-36' }) => (
  <svg
    viewBox="0 0 120 155"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`mix-blend-multiply select-none pointer-events-none ${className}`}
    aria-hidden="true"
  >
    {/* Ground shadow */}
    <ellipse cx="56" cy="141" rx="34" ry="6.5" fill="#3B2E22" opacity="0.18" />

    {/* Tall vintage feather quill */}
    <path
      d="M57 105C63 75 78 39 112 8C103 38 91 66 68 91L57 105Z"
      fill="#DEC8A2"
      stroke="#3B2E22"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path
      d="M58 103C54 83 62 56 80 34C89 23 100 14 112 8"
      stroke="#3B2E22"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    {/* Fine engraving barbs */}
    <path
      d="M67 82L79 73M72 70L86 60M78 58L93 48M84 46L99 36M92 34L104 25"
      stroke="#4E3D2D"
      strokeWidth="0.95"
      strokeLinecap="round"
    />
    <path
      d="M65 78L62 67M70 66L68 55M77 54L75 44M85 41L84 32"
      stroke="#6B5642"
      strokeWidth="0.85"
      strokeLinecap="round"
    />

    {/* Faceted inkwell bottle */}
    {/* Brass/Glass collar */}
    <rect x="43" y="92" width="26" height="8" rx="2" fill="#E8D8BC" stroke="#3B2E22" strokeWidth="1.5" />
    <path d="M46 100H66" stroke="#3B2E22" strokeWidth="1.3" />
    {/* Bottle shoulders & base */}
    <path
      d="M44 100L30 109V135C30 138 32.5 140 36 140H76C79.5 140 82 138 82 135V109L68 100H44Z"
      fill="#F5EBDA"
      stroke="#3B2E22"
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
    {/* Ink reservoir */}
    <path
      d="M33 115H79V134C79 136 77.5 137.5 75 137.5H37C34.5 137.5 33 136 33 134V115Z"
      fill="#2C231B"
      opacity="0.88"
    />
    {/* Specular glass facets */}
    <path d="M38 110V133M43 110V129" stroke="#FAF4E6" strokeWidth="1.4" opacity="0.65" strokeLinecap="round" />
    <path d="M72 110V133" stroke="#9B856A" strokeWidth="1" opacity="0.6" />
    <path d="M33 115C46 112.5 66 112.5 79 115" stroke="#FAF4E6" strokeWidth="0.8" opacity="0.5" />
  </svg>
);

/**
 * Vintage sepia pen-and-ink Big Ben / Westminster architectural engraving
 * for the Login modal left panel & Press Credentials subtle watermark.
 */
export const BritishTowerEngraving: React.FC<AccentProps> = ({ className = 'w-full h-full' }) => (
  <svg
    viewBox="0 0 260 320"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`mix-blend-multiply select-none pointer-events-none ${className}`}
    aria-hidden="true"
  >
    {/* Sky etching strokes */}
    <path d="M24 64H84M38 74H96M172 54H236M184 65H228" stroke="#9A8568" strokeWidth="0.7" opacity="0.55" />

    {/* Main Clock Tower Spire */}
    <path d="M132 18L147 74H117L132 18Z" fill="#E6D7BC" fillOpacity="0.55" stroke="#3B2E22" strokeWidth="1.5" />
    <path d="M132 6V18" stroke="#3B2E22" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M132 18V74M125 46H139M121 60H143" stroke="#6E5A44" strokeWidth="0.8" />

    {/* Lantern belfry */}
    <rect x="112" y="74" width="40" height="22" fill="#EFE2C9" fillOpacity="0.65" stroke="#3B2E22" strokeWidth="1.4" />
    <path d="M120 74V96M128 74V96M136 74V96M144 74V96" stroke="#5A4837" strokeWidth="0.95" />

    {/* Clock chamber */}
    <rect x="100" y="96" width="64" height="62" fill="#F5EBDA" stroke="#3B2E22" strokeWidth="1.7" />
    <path d="M96 96H168M96 158H168" stroke="#3B2E22" strokeWidth="2" />
    <circle cx="132" cy="127" r="22" fill="#FAF4E6" stroke="#3B2E22" strokeWidth="1.6" />
    <circle cx="132" cy="127" r="17.5" stroke="#6E5A44" strokeWidth="0.85" strokeDasharray="2 2.4" />
    {/* Clock hands */}
    <path d="M132 127V113M132 127L143 132" stroke="#3B2E22" strokeWidth="1.6" strokeLinecap="round" />
    <circle cx="132" cy="127" r="2" fill="#3B2E22" />

    {/* Gothic shaft */}
    <rect x="104" y="158" width="56" height="144" fill="#EFE1C7" fillOpacity="0.5" stroke="#3B2E22" strokeWidth="1.6" />
    <path d="M113 158V302M122 158V302M132 158V302M142 158V302M151 158V302" stroke="#5A4837" strokeWidth="0.95" />
    <path d="M104 184H160M104 214H160M104 244H160M104 274H160" stroke="#5A4837" strokeWidth="0.9" />

    {/* Right Westminster wing */}
    <path
      d="M160 218H232V302M174 218V192L182 174L190 192V218M208 218V198L214 184L220 198V218"
      stroke="#3B2E22"
      strokeWidth="1.3"
      fill="#EADBC0"
      fillOpacity="0.4"
    />
    <path d="M170 234V302M184 234V302M198 234V302M212 234V302M224 234V302" stroke="#6E5A44" strokeWidth="0.85" />

    {/* Left botanical tree foliage etching */}
    <path
      d="M16 302C10 282 18 258 34 252C32 232 48 216 66 220C76 206 96 212 98 232C108 242 106 266 94 278C98 288 94 298 86 302"
      fill="#DFCEAE"
      fillOpacity="0.55"
      stroke="#4E3D2D"
      strokeWidth="1.25"
    />
    <path d="M56 302V258M56 276L40 264M56 268L74 254M56 286L70 278" stroke="#3B2E22" strokeWidth="1.2" strokeLinecap="round" />

    {/* Ground baseline */}
    <path d="M8 302H252" stroke="#3B2E22" strokeWidth="1.5" />
    <path d="M24 309H124M148 309H236" stroke="#8C775C" strokeWidth="0.85" opacity="0.65" />
  </svg>
);

/**
 * Vintage editorial completion ink stamp ("ĐÃ HOÀN TẤT" / "XUẤT BẢN")
 * with crisp stamp-down animation respecting prefers-reduced-motion.
 */
export const VintageCompletionStamp: React.FC<{
  label?: string;
  sublabel?: string;
  className?: string;
}> = ({ label = 'ĐÃ HOÀN TẤT', sublabel = 'XUẤT BẢN', className = '' }) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      initial={
        prefersReducedMotion
          ? { opacity: 1, scale: 1, rotate: -10 }
          : { opacity: 0, scale: 1.55, rotate: -22 }
      }
      animate={{ opacity: 0.94, scale: 1, rotate: -10 }}
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : { type: 'spring', stiffness: 280, damping: 20, delay: 0.22 }
      }
      className={`select-none pointer-events-none ${className}`}
      aria-label={label}
    >
      <div className="relative px-3.5 py-1.5 rounded border-2 border-[#9E2422] bg-[#FAF4E6]/85 shadow-[0_2px_6px_rgba(158,36,34,0.16)]">
        <div className="border border-dashed border-[#9E2422]/75 px-2.5 py-0.5 text-center">
          <div className="text-[11px] font-black tracking-[0.2em] uppercase text-[#9E2422] leading-tight whitespace-nowrap">
            {label}
          </div>
          <div className="text-[8px] font-bold tracking-[0.28em] uppercase text-[#9E2422]/80 mt-0.5">
            • {sublabel} •
          </div>
        </div>
      </div>
    </motion.div>
  );
};

/**
 * Delicate antique sepia corner filigree ornament for double-bordered parchment frames.
 */
export const ParchmentCornerFiligree: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5 text-[#9E8A6E]',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`select-none pointer-events-none ${className}`}
    aria-hidden="true"
  >
    <path d="M2 12V2H12" stroke="currentColor" strokeWidth="1.2" />
    <path d="M5 10V5H10" stroke="currentColor" strokeWidth="0.8" opacity="0.7" />
    <circle cx="5" cy="5" r="1.1" fill="currentColor" />
  </svg>
);

/**
 * Official 4-color Google "G" SVG icon for the Continue with Google button.
 */
export const GoogleColorIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
    />
  </svg>
);
