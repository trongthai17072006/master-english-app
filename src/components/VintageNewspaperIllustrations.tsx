import React from 'react';

/**
 * Authentic Vintage Newspaper Halftone & Printmaker Engraving Illustrations
 * Designed using the official MASTER English palette:
 * - Paper: #E9DCC2, #F1E7D3, #DCC9A8, #C9B38E
 * - Ink: #181614, #51483D, #796B59, #493B2D
 * - Editorial Red: #C92532, #991D27, #E8B7AC
 */

export const VintageScholarCatIllustration: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 220 200"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`select-none ${className}`}
    aria-hidden="true"
  >
    <defs>
      <pattern id="scholar-dots" width="4" height="4" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="1" fill="#181614" fillOpacity="0.25" />
      </pattern>
    </defs>

    {/* Classical Columns / Library Backdrop */}
    <rect x="18" y="24" width="16" height="145" fill="#DCC9A8" stroke="#493B2D" strokeWidth="2" />
    <line x1="23" y1="28" x2="23" y2="165" stroke="#493B2D" strokeWidth="1.2" />
    <line x1="29" y1="28" x2="29" y2="165" stroke="#493B2D" strokeWidth="1.2" />

    {/* Cat Ears */}
    <path d="M62 72L52 28L92 50Z" fill="#DCC9A8" stroke="#181614" strokeWidth="4" />
    <path d="M158 72L168 28L128 50Z" fill="#DCC9A8" stroke="#181614" strokeWidth="4" />

    {/* Academic Mortarboard Graduation Cap */}
    <polygon points="110,8 176,28 110,48 44,28" fill="#181614" stroke="#181614" strokeWidth="3" />
    <path d="M78 39V56C78 62 142 62 142 56V39" fill="#181614" stroke="#F1E7D3" strokeWidth="1.5" />
    {/* Red Tassel */}
    <path d="M110 28L158 38V68" stroke="#C92532" strokeWidth="3.5" strokeLinecap="round" />
    <circle cx="158" cy="70" r="4" fill="#C92532" />

    {/* Cat Head */}
    <ellipse cx="110" cy="98" rx="54" ry="45" fill="#F1E7D3" stroke="#181614" strokeWidth="4" />
    <ellipse cx="110" cy="98" rx="51" ry="42" fill="url(#scholar-dots)" />

    {/* Spectacles & Eyes */}
    <circle cx="88" cy="95" r="11" fill="#181614" />
    <circle cx="85" cy="91" r="3.5" fill="#F1E7D3" />
    <circle cx="132" cy="95" r="11" fill="#181614" />
    <circle cx="129" cy="91" r="3.5" fill="#F1E7D3" />
    <circle cx="88" cy="95" r="18" stroke="#181614" strokeWidth="3.5" fill="none" />
    <circle cx="132" cy="95" r="18" stroke="#181614" strokeWidth="3.5" fill="none" />
    <line x1="106" y1="95" x2="114" y2="95" stroke="#181614" strokeWidth="3.5" />

    {/* Nose & Smile */}
    <polygon points="106,108 114,108 110,114" fill="#C92532" />
    <path d="M100 118C104 123 116 123 120 118" stroke="#181614" strokeWidth="3" strokeLinecap="round" />

    {/* Open Hardcover Book in Front */}
    <path d="M46 146L110 158L174 146V186L110 196L46 186V146Z" fill="#C92532" stroke="#181614" strokeWidth="3.5" />
    <path d="M52 140L110 153L168 140V180L110 190L52 180V140Z" fill="#F1E7D3" stroke="#181614" strokeWidth="3" />
    <line x1="110" y1="153" x2="110" y2="190" stroke="#181614" strokeWidth="3" />
    {/* Paws holding book */}
    <ellipse cx="64" cy="162" rx="12" ry="9" fill="#F1E7D3" stroke="#181614" strokeWidth="3" />
    <ellipse cx="156" cy="162" rx="12" ry="9" fill="#F1E7D3" stroke="#181614" strokeWidth="3" />
  </svg>
);

export const VintageTowerBridgeEngraving: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 220 200"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`select-none ${className}`}
    aria-hidden="true"
  >
    {/* Vintage Engraving of Tower Bridge & Books */}
    <g stroke="#181614" strokeWidth="2">
      {/* Left Tower */}
      <path d="M46 42L34 12H58L46 42Z" fill="#51483D" />
      <rect x="32" y="42" width="28" height="96" fill="#DCC9A8" />
      <line x1="39" y1="48" x2="39" y2="120" />
      <line x1="53" y1="48" x2="53" y2="120" />
      {/* Right Tower */}
      <path d="M154 42L142 12H166L154 42Z" fill="#51483D" />
      <rect x="140" y="42" width="28" height="96" fill="#DCC9A8" />
      <line x1="147" y1="48" x2="147" y2="120" />
      <line x1="161" y1="48" x2="161" y2="120" />
      {/* High Walkways */}
      <line x1="60" y1="56" x2="140" y2="56" strokeWidth="3.5" />
      <line x1="60" y1="64" x2="140" y2="64" strokeWidth="2" />
      {/* Suspension Cables */}
      <path d="M4 118Q20 96 32 72" fill="none" strokeWidth="2.5" />
      <path d="M168 72Q184 96 208 118" fill="none" strokeWidth="2.5" />
      {/* Bascule Roadway */}
      <line x1="4" y1="122" x2="208" y2="122" strokeWidth="4" />
      {/* Piers */}
      <rect x="26" y="138" width="40" height="24" fill="#796B59" />
      <rect x="134" y="138" width="40" height="24" fill="#79A8" />
    </g>
    {/* Stacked Vintage Books in Foreground */}
    <g transform="translate(88, 134)">
      <rect x="0" y="36" width="116" height="18" rx="2" fill="#C92532" stroke="#181614" strokeWidth="2.5" />
      <rect x="8" y="18" width="102" height="18" rx="2" fill="#F1E7D3" stroke="#181614" strokeWidth="2.5" />
      <rect x="16" y="0" width="88" height="18" rx="2" fill="#51483D" stroke="#181614" strokeWidth="2.5" />
    </g>
  </svg>
);

export const VintageInkwellQuillEngraving: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 120 120"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`select-none ${className}`}
    aria-hidden="true"
  >
    {/* Feather Quill */}
    <path
      d="M48 76C58 44 82 18 106 8C98 32 82 56 54 78Z"
      fill="#DCC9A8"
      stroke="#181614"
      strokeWidth="2.5"
    />
    <path d="M42 86L104 10" stroke="#181614" strokeWidth="2.5" strokeLinecap="round" />
    {/* Glass & Brass Inkwell */}
    <rect x="28" y="66" width="28" height="10" rx="2" fill="#796B59" stroke="#181614" strokeWidth="2.5" />
    <path d="M20 76H64L70 108H14L20 76Z" fill="#181614" stroke="#181614" strokeWidth="2.5" />
    <rect x="26" y="84" width="32" height="16" fill="#F1E7D3" stroke="#181614" strokeWidth="1.5" />
    <text x="31" y="96" fill="#181614" fontFamily="'Playfair Display', serif" fontWeight="700" fontSize="10">INK</text>
  </svg>
);

/**
 * Centralized Asset Registry for the Consolidated 2K Vintage Editorial Illustrations
 * Located in /public/assets/vintage-editorial/{hero,editorial,architecture,mascot}/
 */
export const VINTAGE_EDITORIAL_ASSETS = {
  hero: {
    catLaptop: '/Cat_typing_on_laptop_cbc58ca4_2K.jpg_7d13e2fe_2K.jpg',
    catLaptopEditorial: '/assets/vintage-editorial/hero/master-english-cat-laptop.jpg',
  },
  editorial: {
    quillCatDesk: '/assets/engravings/media_1793811814509_8e1a0a56.webp',
  },
  architecture: {
    bigBen: '/assets/engravings/media_1793811851379_f0af845e.jpg',
    towerBridgeLondon: '/assets/engravings/tower-bridge-london.jpg',
    londonRedTelephoneBooth: '/assets/engravings/media_1793811756011_b1e728ae.jpg',
    fansipanMountainPagoda: '/assets/engravings/media_1793811753703_9c8a0c28.jpg',
    himalayaMonasteryPilgrimage: '/assets/engravings/media_1793811758027_1241b438.webp',
    statueOfLiberty: '/assets/engravings/media_1793811759869_032b41e1.jpg',
    empireState: '/assets/engravings/media_1793811783266_536da3d9.jpg',
    eiffelTower: '/assets/engravings/media_1793811854733_ff0469e4.jpg',
    christRedeemer: '/assets/engravings/media_1793811779491_5535d5a2.jpg',
    tokyoTower: '/assets/engravings/tokyo-tower.jpg',
    pyramidsGiza: '/assets/engravings/pyramids-giza.jpg',
    tajMahal: '/assets/engravings/taj-mahal.jpg',
    colosseum: '/assets/engravings/colosseum.jpg',
    sydneyOperaHouse: '/assets/engravings/media_1793811786405_92512a1a.jpg',
    japaneseCoveredBridge: '/assets/engravings/media_1793811785155_7bd64c72.jpg',
    onePillarPagoda: '/assets/engravings/media_1793811857019_aa8b3c02.jpg',
    saigonNotreDame: '/assets/engravings/media_1793811853284_46df672f.jpg',
    khueVanCac: '/assets/engravings/media_1793811781405_06f70de0.webp',
  },
  mascot: {
    compass: '/assets/engravings/media_1793811820951_bf81ab82.webp',
    oilLamp: '/assets/engravings/media_1793811817772_fbaf0cee.jpg',
    dictionaryArmchair: '/assets/engravings/media_1793811819338_c2158141.jpg',
    nearBooks: '/assets/engravings/media_1793811822599_e91b8190.jpg',
    graduationCap: '/assets/engravings/media_1793811812608_a204e6ab.webp',
    scholarReadingDesk: '/assets/engravings/media_1793811812608_a204e6ab.webp',
    redHourglass: '/assets/engravings/media_1793811816204_28d89c59.jpg',
    glassesBook: '/assets/engravings/media_1793811812608_a204e6ab.webp',
    scroll: '/assets/engravings/media_1793811814509_8e1a0a56.webp',
    sleepingBook: '/assets/engravings/media_1793811817772_fbaf0cee.jpg',
    butterflyMagnifier: '/assets/engravings/media_1793811820951_bf81ab82.webp',
    library: '/assets/engravings/media_1793811820951_bf81ab82.webp',
    telescope: '/assets/engravings/media_1793811820951_bf81ab82.webp',
    catTelescope: '/assets/engravings/media_1793811820951_bf81ab82.webp',
    writingQuill: '/assets/engravings/media_1793811814509_8e1a0a56.webp',
  },
  objects: {
    typewriter: '/assets/engravings/media_1793811814509_8e1a0a56.webp',
    hourglass: '/assets/engravings/media_1793811816204_28d89c59.jpg',
  },
} as const;

export interface VintageEngravingFrameProps {
  src: string;
  alt: string;
  caption?: string;
  figureCode?: string;
  className?: string;
  imgClassName?: string;
  aspectClass?: string;
  framed?: boolean;
  showFrameBorder?: boolean;
}

/**
 * Renders 2K vintage parchment illustrations seamlessly integrated into the newspaper surface
 * using `mix-blend-mode: multiply` and soft radial masking (`mask-radial-soft`) so illustrations
 * appear printed directly onto aged paper without harsh pasted rectangular boxes.
 */
export const VintageEngravingFrame: React.FC<VintageEngravingFrameProps> = ({
  src,
  alt,
  caption,
  figureCode,
  className = '',
  imgClassName = 'w-full h-full object-cover scale-[1.12] object-center vintage-print-seamless mask-radial-soft',
  aspectClass = '',
  framed = true,
  showFrameBorder = true,
}) => {
  const [hasError, setHasError] = React.useState(false);

  React.useEffect(() => {
    setHasError(false);
  }, [src]);

  if (!framed || !showFrameBorder) {
    return (
      <div className={`relative select-none overflow-hidden ${aspectClass} ${className}`}>
        {hasError ? (
          <VintageInkwellQuillEngraving className="w-full h-full" />
        ) : (
          <img
            src={src}
            alt={alt}
            loading="lazy"
            decoding="async"
            onError={() => setHasError(true)}
            className={`select-none pointer-events-none block vintage-print-seamless mask-radial-soft ${imgClassName}`}
          />
        )}
      </div>
    );
  }

  return (
    <figure
      className={`relative select-none overflow-hidden ${aspectClass} ${className}`}
    >
      <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
        {figureCode && (
          <span className="absolute top-1 left-1.5 z-10 font-mono text-[10px] font-bold uppercase tracking-widest text-[#181614] bg-[#F1E7D3]/90 px-1.5 py-0.5 border border-[#493B2D]/60">
            {figureCode}
          </span>
        )}
        {hasError ? (
          <VintageInkwellQuillEngraving className="w-full h-full max-h-24" />
        ) : (
          <img
            src={src}
            alt={alt}
            loading="lazy"
            decoding="async"
            onError={() => setHasError(true)}
            className={`select-none pointer-events-none block ${imgClassName}`}
          />
        )}
      </div>
      {caption && (
        <figcaption className="px-2 py-1 border-t border-[#493B2D]/40 text-[11px] font-serif italic font-semibold text-[#2C2520] text-center leading-tight">
          {caption}
        </figcaption>
      )}
    </figure>
  );
};



