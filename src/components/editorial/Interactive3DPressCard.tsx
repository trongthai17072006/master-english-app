import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Camera, Edit3, Save, RotateCw, Newspaper, Award, Flame, BookOpen, Download } from 'lucide-react';
import { exportPressCardStoryPng } from '../../utils/pressCardStoryExporter';

export interface Interactive3DPressCardProps {
  displayName: string;
  motto: string;
  avatarSrc: string;
  levelNum: number;
  pressRole: string;
  targetBand: string;
  streak: number;
  bestStreak: number;
  masteredWords: number;
  isEditing: boolean;
  onToggleAvatarPicker: () => void;
  onStartEdit: () => void;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
  onOpenBroadsheet?: () => void;
}

interface SealTierMeta {
  code: string;
  rankEn: string;
  waxOuter: string;
  waxInner: string;
  foilRing: string;
  glyph: 'quill' | 'compass' | 'crown' | 'star';
}

function resolveSealTier(level: number): SealTierMeta {
  if (level >= 15) {
    return {
      code: 'IV',
      rankEn: 'EDITOR-IN-CHIEF',
      waxOuter: '#8B0000',
      waxInner: '#B91C1C',
      foilRing: '#F5C451',
      glyph: 'star'
    };
  }
  if (level >= 8) {
    return {
      code: 'III',
      rankEn: 'SENIOR EDITOR',
      waxOuter: '#7F1D1D',
      waxInner: '#991B1B',
      foilRing: '#E6B85C',
      glyph: 'crown'
    };
  }
  if (level >= 4) {
    return {
      code: 'II',
      rankEn: 'STAFF CORRESPONDENT',
      waxOuter: '#991B1B',
      waxInner: '#B32624',
      foilRing: '#D4A853',
      glyph: 'compass'
    };
  }
  return {
    code: 'I',
    rankEn: 'CUB REPORTER',
    waxOuter: '#9F1D22',
    waxInner: '#C92532',
    foilRing: '#D9B978',
    glyph: 'quill'
  };
}

function WaxSealBadge({
  tier,
  stampPulse,
  onClick
}: {
  tier: SealTierMeta;
  stampPulse: number;
  onClick: () => void;
}) {
  return (
    <motion.button
      key={stampPulse}
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      initial={stampPulse > 0 ? { scale: 1.55, rotate: -18 } : false}
      animate={{ scale: 1, rotate: -6 }}
      whileHover={{ scale: 1.08, rotate: 0 }}
      whileTap={{ scale: 0.92 }}
      transition={{ type: 'spring', stiffness: 420, damping: 18 }}
      title={`Con dấu sáp hạng ${tier.rankEn} — Nhấn để đóng dấu sáp`}
      className="relative w-16 h-16 shrink-0 cursor-pointer focus:outline-none select-none drop-shadow-[0_4px_6px_rgba(24,22,20,0.45)]"
    >
      <svg viewBox="0 0 80 80" className="w-full h-full overflow-visible">
        <defs>
          <radialGradient id={`waxGrad_${tier.code}`} cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor={tier.waxInner} />
            <stop offset="70%" stopColor={tier.waxOuter} />
            <stop offset="100%" stopColor="#4A0A0C" />
          </radialGradient>
        </defs>
        {/* Organic scalloped wax blob */}
        <path
          d="M40,4 C47,3 52,8 59,9 C65,10 69,16 72,22 C76,28 74,34 76,40 C77,47 72,53 71,59 C69,66 63,69 57,72 C51,76 46,74 40,76 C33,77 27,72 21,71 C14,69 11,63 8,57 C4,51 6,46 4,40 C3,33 8,27 9,21 C11,14 17,11 23,8 C29,4 34,6 40,4 Z"
          fill={`url(#waxGrad_${tier.code})`}
          stroke="#3B090A"
          strokeWidth="1.5"
        />
        {/* Pressed Inner Metallic Ring */}
        <circle cx="40" cy="40" r="25" fill="none" stroke={tier.foilRing} strokeWidth="1.8" opacity="0.92" />
        <circle cx="40" cy="40" r="21" fill="none" stroke="#3B090A" strokeWidth="1" opacity="0.55" />

        {/* Rank Emblem */}
        {tier.glyph === 'star' && (
          <polygon
            points="40,22 44.5,34 57,34 47,42 50.8,54 40,46.5 29.2,54 33,42 23,34 35.5,34"
            fill={tier.foilRing}
          />
        )}
        {tier.glyph === 'crown' && (
          <path
            d="M25,49 L27,31 L34,39 L40,26 L46,39 L53,31 L55,49 Z M25,52 L55,52 L55,55 L25,55 Z"
            fill={tier.foilRing}
          />
        )}
        {tier.glyph === 'compass' && (
          <g fill={tier.foilRing}>
            <polygon points="40,21 44,36 40,33 36,36" />
            <polygon points="40,59 44,44 40,47 36,44" opacity="0.75" />
            <polygon points="59,40 44,36 47,40 44,44" opacity="0.75" />
            <polygon points="21,40 36,36 33,40 36,44" opacity="0.75" />
            <circle cx="40" cy="40" r="3" />
          </g>
        )}
        {tier.glyph === 'quill' && (
          <text
            x="40"
            y="49"
            textAnchor="middle"
            fill={tier.foilRing}
            fontFamily="Georgia, serif"
            fontWeight="900"
            fontSize="28"
          >
            M
          </text>
        )}
      </svg>
    </motion.button>
  );
}

export const Interactive3DPressCard: React.FC<Interactive3DPressCardProps> = ({
  displayName,
  motto,
  avatarSrc,
  levelNum,
  pressRole,
  targetBand,
  streak,
  bestStreak,
  masteredWords,
  isEditing,
  onToggleAvatarPicker,
  onStartEdit,
  onSaveEdit,
  onCancelEdit,
  onOpenBroadsheet
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState<{ rx: number; ry: number; gx: number; gy: number; hovering: boolean }>({
    rx: 0,
    ry: 0,
    gx: 50,
    gy: 40,
    hovering: false
  });
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [stampPulse, setStampPulse] = useState<number>(0);

  const tier = resolveSealTier(levelNum);
  const serialId = `ME-${String(levelNum).padStart(2, '0')}${String(masteredWords).padStart(4, '0')}`;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const ry = (px - 0.5) * 14; // max +-7 deg
    const rx = (0.5 - py) * 12; // max +-6 deg
    setTilt({ rx, ry, gx: px * 100, gy: py * 100, hovering: true });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 40, hovering: false });
  };

  const triggerWaxStamp = () => {
    setStampPulse((p) => p + 1);
    try {
      const sfx = new Audio('/stamp-thud.mp3');
      sfx.volume = 0.45;
      void sfx.play().catch(() => {});
    } catch {
      // optional sound
    }
  };

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{ perspective: '1150px' }}
      className="w-full"
    >
      <motion.div
        animate={{
          rotateX: tilt.rx,
          rotateY: isFlipped ? 180 + tilt.ry : tilt.ry
        }}
        transition={{ type: 'spring', stiffness: 260, damping: 22, mass: 0.6 }}
        style={{ transformStyle: 'preserve-3d' }}
        className="relative w-full"
      >
        {/* ================= FRONT FACE: 3D METALLIC BRASS FOIL PRESS CARD ================= */}
        <section
          style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
          className="relative border-2 border-[#1C1917] bg-gradient-to-br from-[#F3E9D4] via-[#EAE0C8] to-[#DFCFAF] p-4 sm:p-5 rounded-none shadow-[6px_6px_0_#1C1917] overflow-hidden"
        >
          {/* Interactive Metallic Brass Foil Glare */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 transition-opacity duration-200 z-10"
            style={{
              opacity: tilt.hovering ? 0.82 : 0.25,
              background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255, 244, 206, 0.68) 0%, rgba(212, 168, 83, 0.26) 32%, transparent 66%)`
            }}
          />
          {/* Subtle Brass Foil Edge Frame */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[5px] border border-[#B08A42]/55 z-10"
          />

          {/* Top Foil Credential Ribbon */}
          <div className="relative z-20 flex items-center justify-between gap-2 pb-3 mb-3 border-b border-[#1C1917]/25">
            <div className="flex items-center gap-2 min-w-0">
              <span className="px-1.5 py-0.5 bg-[#1C1917] text-[#E8C589] font-mono text-[9.5px] font-bold uppercase tracking-[0.16em]">
                PRESS PASS • {serialId}
              </span>
              <span className="hidden sm:inline font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#7A5820] truncate">
                {tier.rankEn}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setIsFlipped(true)}
              className="px-2 py-0.5 bg-[#F4EFE6]/90 hover:bg-[#1C1917] hover:text-[#F4EFE6] text-[#1C1917] border border-[#1C1917] font-mono text-[10px] font-bold uppercase inline-flex items-center gap-1 cursor-pointer transition-colors"
              title="Lật mặt sau Thẻ Nhà Báo"
            >
              <RotateCw className="w-3 h-3" />
              <span>Mặt sau</span>
            </button>
          </div>

          <div className="relative z-20 flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-5">
            {/* Left Column: Engraved Portrait */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={onToggleAvatarPicker}
                className="group relative block p-1 border-2 border-[#1C1917] bg-[#F4EFE6] rounded-none cursor-pointer active:scale-[0.98] transition-colors duration-150 ease-out shadow-[2px_2px_0_#B08A42]"
                title="Đổi chân dung học thuật"
              >
                <div className="relative w-26 h-26 sm:w-28 sm:h-28 aspect-square border border-[#1C1917] overflow-hidden bg-[#F4EFE6] rounded-none">
                  <img
                    src={avatarSrc}
                    alt={displayName}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover scale-[1.08] mix-blend-multiply block"
                  />
                  <div className="absolute inset-0 bg-[#1C1917]/65 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-[#F4EFE6] gap-1">
                    <Camera className="w-4 h-4" />
                    <span className="text-[10px] font-semibold uppercase tracking-widest">
                      Đổi chân dung
                    </span>
                  </div>
                </div>
              </button>
            </div>

            {/* Middle Column: Identity, Role, Target Band, Edit Controls */}
            <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                <span
                  translate="no"
                  className="notranslate px-2 py-0.5 bg-[#F4EFE6] border border-[#1C1917] text-[#1C1917] font-mono text-[10.5px] font-bold uppercase tracking-wider"
                >
                  {`Lv.${levelNum} • ${pressRole}`}
                </span>
                <span
                  translate="no"
                  className="notranslate px-2 py-0.5 bg-[#1C1917] text-[#E8C589] border border-[#1C1917] font-mono text-[10.5px] font-bold uppercase tracking-wider"
                >
                  {targetBand}
                </span>
              </div>

              <div>
                <h2 className="font-serif font-black text-2xl sm:text-[26px] text-[#1C1917] leading-tight tracking-tight truncate">
                  {displayName}
                </h2>
                <p className="font-serif italic text-xs sm:text-sm text-[#57534E] mt-0.5">
                  “{motto}”
                </p>
              </div>

              <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (isEditing) {
                      onSaveEdit();
                    } else {
                      onStartEdit();
                    }
                  }}
                  className="px-3.5 py-1.5 rounded-none bg-[#991B1B] hover:bg-[#7F1D1D] text-[#F4EFE6] border border-[#1C1917] text-[11px] font-semibold uppercase tracking-widest inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98] transition-colors"
                >
                  {isEditing ? (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      <span>LƯU HỒ SƠ</span>
                    </>
                  ) : (
                    <>
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>CHỈNH SỬA HỒ SƠ</span>
                    </>
                  )}
                </button>

                {isEditing && (
                  <button
                    type="button"
                    onClick={onCancelEdit}
                    className="px-3 py-1.5 rounded-none border border-[#1C1917] bg-[#F4EFE6] hover:bg-[#EAE2D1] text-[#1C1917] text-[11px] font-semibold uppercase tracking-widest cursor-pointer"
                  >
                    HỦY
                  </button>
                )}

                {!isEditing && (
                  <button
                    type="button"
                    onClick={() =>
                      exportPressCardStoryPng({
                        displayName,
                        motto,
                        pressRole,
                        targetBand,
                        levelNum,
                        tierCode: tier.code,
                        rankEn: tier.rankEn,
                        streak,
                        bestStreak,
                        masteredWords,
                        serialId
                      })
                    }
                    className="px-3 py-1.5 rounded-none border border-[#1C1917] bg-[#1C1917] hover:bg-[#8C1D18] text-[#F4EFE6] text-[11px] font-mono font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    title="Tải ảnh Thẻ Nhà Báo khổ dọc 9:16 (có watermark mastere.click) để đăng Story"
                  >
                    <Download className="w-3.5 h-3.5 text-[#E8C589]" />
                    <span>Tải Story 9:16</span>
                  </button>
                )}

                {onOpenBroadsheet && !isEditing && (
                  <button
                    type="button"
                    onClick={onOpenBroadsheet}
                    className="px-3 py-1.5 rounded-none border border-[#1C1917] bg-[#F4EFE6]/90 hover:bg-[#1C1917] hover:text-[#F4EFE6] text-[#1C1917] text-[11px] font-mono font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    title="Xuất Trang Nhất báo giấy cá nhân (PNG)"
                  >
                    <Newspaper className="w-3.5 h-3.5 text-[#C92532]" />
                    <span>In Báo Giấy</span>
                  </button>
                )}
              </div>
            </div>

            {/* Right Column: Interactive 3D Embossed Wax Seal */}
            <div className="flex flex-col items-center gap-1 shrink-0 pt-1 sm:pt-0">
              <WaxSealBadge tier={tier} stampPulse={stampPulse} onClick={triggerWaxStamp} />
              <span className="font-mono text-[8.5px] font-bold uppercase tracking-widest text-[#7A5820]">
                SEAL TIER {tier.code}
              </span>
            </div>
          </div>
        </section>

        {/* ================= BACK FACE: OFFICIAL PRESS ACCREDITATION ================= */}
        <section
          style={{
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transform: 'rotateY(180deg)'
          }}
          className="absolute inset-0 border-2 border-[#1C1917] bg-[#1C1917] text-[#F4EFE6] p-4 sm:p-5 rounded-none shadow-[6px_6px_0_#991B1B] flex flex-col justify-between overflow-hidden"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[6px] border border-[#E8C589]/45"
          />

          <div className="relative z-10 flex items-center justify-between gap-2 border-b border-[#E8C589]/30 pb-2">
            <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#E8C589]">
              ★ OFFICIAL ACCREDITATION • MASTER ENGLISH PRESS
            </div>
            <button
              type="button"
              onClick={() => setIsFlipped(false)}
              className="px-2 py-0.5 bg-[#F4EFE6] text-[#1C1917] font-mono text-[10px] font-bold uppercase inline-flex items-center gap-1 cursor-pointer hover:bg-[#E8C589] transition-colors"
            >
              <RotateCw className="w-3 h-3" />
              <span>Mặt trước</span>
            </button>
          </div>

          <div className="relative z-10 grid grid-cols-3 gap-2.5 my-2">
            <div className="p-2.5 bg-[#282420] border border-[#E8C589]/35 text-center">
              <Flame className="w-4 h-4 text-[#C92532] mx-auto mb-1" />
              <div className="font-serif font-black text-lg text-[#F4EFE6]">{streak} ngày</div>
              <div className="font-mono text-[8.5px] uppercase text-[#C9B38E]">
                Kỷ lục: {Math.max(bestStreak, streak)}
              </div>
            </div>
            <div className="p-2.5 bg-[#282420] border border-[#E8C589]/35 text-center">
              <BookOpen className="w-4 h-4 text-[#E8C589] mx-auto mb-1" />
              <div className="font-serif font-black text-lg text-[#F4EFE6]">{masteredWords}</div>
              <div className="font-mono text-[8.5px] uppercase text-[#C9B38E]">Từ vựng SRS</div>
            </div>
            <div className="p-2.5 bg-[#282420] border border-[#E8C589]/35 text-center">
              <Award className="w-4 h-4 text-[#E8C589] mx-auto mb-1" />
              <div className="font-serif font-black text-lg text-[#E8C589]">Lv.{levelNum}</div>
              <div className="font-mono text-[8.5px] uppercase text-[#C9B38E]">{tier.rankEn}</div>
            </div>
          </div>

          <div className="relative z-10 flex items-center justify-between gap-3 pt-2 border-t border-[#E8C589]/30">
            <div className="space-y-0.5">
              <div className="font-mono text-[9px] text-[#C9B38E] uppercase">
                HOLDER: {displayName} • {serialId}
              </div>
              <div className="font-mono text-[8.5px] text-[#8C7B65]">
                VERIFIED DIGITAL CREDENTIAL • MASTERE.CLICK
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  exportPressCardStoryPng({
                    displayName,
                    motto,
                    pressRole,
                    targetBand,
                    levelNum,
                    tierCode: tier.code,
                    rankEn: tier.rankEn,
                    streak,
                    bestStreak,
                    masteredWords,
                    serialId
                  })
                }
                className="px-2.5 py-1.5 bg-[#E8C589] hover:bg-[#F4EFE6] text-[#1C1917] font-mono text-[10px] font-bold uppercase inline-flex items-center gap-1 cursor-pointer transition-colors"
                title="Tải ảnh Story 9:16 (watermark mastere.click)"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Story 9:16</span>
              </button>

              {onOpenBroadsheet && (
                <button
                  type="button"
                  onClick={onOpenBroadsheet}
                  className="px-3 py-1.5 bg-[#C92532] hover:bg-[#991D27] text-[#F4EFE6] font-mono text-[10px] font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                >
                  <Newspaper className="w-3.5 h-3.5" />
                  <span>Xuất Báo Giấy PNG</span>
                </button>
              )}
            </div>
          </div>
        </section>
      </motion.div>
    </div>
  );
};
