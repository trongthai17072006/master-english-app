import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { VINTAGE_EDITORIAL_ASSETS } from './VintageNewspaperIllustrations';
import { CoverCatParticles } from './CoverCatParticles';
import { CoverGuestTrial } from './CoverGuestTrial';

const ENABLE_COVER_3D_CAT = true;

interface CinematicSplashHeroProps {
  onEnterWorkspace: (mode?: any) => void;
  onOpenAnalytics?: () => void;
  isAuthenticated?: boolean;
}

export const CinematicSplashHero: React.FC<CinematicSplashHeroProps> = ({
  onEnterWorkspace,
  isAuthenticated = false
}) => {
  const [heroSrc, setHeroSrc] = useState<string>(VINTAGE_EDITORIAL_ASSETS.hero.catLaptop);
  const [isAboutOpen, setIsAboutOpen] = useState<boolean>(false);

  useEffect(() => {
    if (!isAboutOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsAboutOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAboutOpen]);

  return (
    <section className="relative w-full min-h-[calc(100vh-3.5rem)] newspaper-bg text-[#181614] flex flex-col justify-between overflow-hidden select-none">
      {/* Top Vintage Publication Dateline Strip (Only rendered when authenticated) */}
      {isAuthenticated && (
        <div className="w-full border-b-2 border-[#493B2D] bg-[#E9DCC2]/90 px-4 sm:px-8 py-2">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs font-oswald uppercase tracking-[0.14em] text-[#2C2520] font-bold">
            <span>VOL. IV — NO. 60 • THE LONDON &amp; HANOI ACADEMIC EDITION</span>
            <span className="text-[#C92532]">PRICE: DAILY FOCUS &amp; DEDICATION</span>
          </div>
        </div>
      )}

      {/* Exact Approved MASTER ENGLISH Complete Cover Artwork (No duplicate title/mascot/button) */}
      <div className="max-w-[1380px] w-full mx-auto px-3 sm:px-6 lg:px-10 py-4 sm:py-6 flex-1 flex flex-col items-center justify-center gap-5">
        <div className="relative w-full aspect-[16/9] mx-auto overflow-hidden bg-[#F4EFE6]">
          {ENABLE_COVER_3D_CAT ? (
            <CoverCatParticles
              src={heroSrc}
              fallbackSrc={VINTAGE_EDITORIAL_ASSETS.hero.catLaptopEditorial}
              alt="MASTER ENGLISH — BETTER ME. EVERYDAY. — Bắt đầu học"
              className="w-full h-full object-contain block select-none"
            />
          ) : (
            <img
              src={heroSrc}
              onError={() => {
                if (heroSrc !== VINTAGE_EDITORIAL_ASSETS.hero.catLaptopEditorial) {
                  setHeroSrc(VINTAGE_EDITORIAL_ASSETS.hero.catLaptopEditorial);
                }
              }}
              alt="MASTER ENGLISH — BETTER ME. EVERYDAY. — Bắt đầu học"
              className="w-full h-full object-contain block select-none"
            />
          )}

          {/* Responsive Transparent Hotspot over the "Bắt đầu học →" button artwork inside the image */}
          <button
            type="button"
            onClick={() => onEnterWorkspace('dashboard')}
            aria-label="Bắt đầu học"
            title="Bắt đầu học"
            className="absolute z-20 left-[5.2%] top-[58%] w-[22.6%] h-[16%] cursor-pointer bg-transparent hover:bg-[#C92532]/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C92532] rounded-[4px] transition-colors"
          />
        </div>

        {/* Dedicated high-tap-target mobile CTA below the 16:9 cover artwork (hidden on desktop/tablet) */}
        <div className="sm:hidden w-full max-w-sm px-1">
          <button
            type="button"
            onClick={() => onEnterWorkspace('dashboard')}
            className="w-full py-3.5 px-5 bg-[#C92532] active:bg-[#991D27] text-[#F1E7D3] font-oswald uppercase tracking-[0.14em] text-sm font-bold border-2 border-[#181614] shadow-[3px_3px_0px_#181614] rounded-[2px] flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <span>Bắt đầu học ngay</span>
            <span aria-hidden="true">→</span>
          </button>
        </div>

        {/* 60-Second Interactive Guest Trial (Zero-login conversion hook for visitors from social media) */}
        {!isAuthenticated && <CoverGuestTrial onStartFullApp={onEnterWorkspace} />}
      </div>

      {/* Editorial Colophon Footer (Only rendered when authenticated) */}
      {isAuthenticated && (
        <footer className="w-full border-t border-[#1c1917]/30 bg-[#E9DCC2]/90 px-4 sm:px-8 py-2.5">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#51483D]">
            <span className="font-semibold tracking-wide text-[#1c1917]">
              Master English – The Academic Editorial • Independent EdTech Platform
            </span>
            <button
              type="button"
              onClick={() => setIsAboutOpen(true)}
              className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#1c1917] hover:text-[#C8202B] underline underline-offset-4 decoration-[#1c1917]/50 hover:decoration-[#C8202B] transition-colors cursor-pointer"
            >
              Về dự án
            </button>
          </div>
        </footer>
      )}

      {/* Concise "Về dự án" Vintage Editorial Modal */}
      {isAuthenticated && isAboutOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="about-project-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1c1917]/75 backdrop-blur-xs"
          onClick={() => setIsAboutOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[2px] border-2 border-[#1c1917] bg-[#f4e8ce] text-[#1c1917] shadow-[4px_4px_0_#1c1917] overflow-hidden"
          >
            {/* Dark Masthead Bar */}
            <div className="bg-[#1c1917] text-[#f4e8ce] px-5 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em]">
                <span className="inline-block w-2 h-2 bg-[#C8202B]" />
                <span id="about-project-title">VỀ DỰ ÁN</span>
              </div>
              <button
                type="button"
                onClick={() => setIsAboutOpen(false)}
                aria-label="Đóng hộp thoại Về dự án"
                className="p-1 text-[#f4e8ce]/80 hover:text-[#f4e8ce] hover:bg-white/10 rounded-[2px] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Editorial Philosophy & 3 Practical Value Bullets */}
            <div className="p-6 space-y-4">
              <div className="space-y-2 border-b border-[#1c1917]/20 pb-4">
                <h2 className="font-serif font-black text-xl text-[#1c1917] leading-snug">
                  Master English – The Academic Editorial
                </h2>
                <p className="font-dm text-sm text-[#3E362E] leading-relaxed">
                  Nền tảng tự học tiếng Anh độc lập được kiến tạo như một tòa soạn báo học thuật
                  tĩnh lặng — nơi người học bước ra khỏi lối ghi nhớ máy móc để nuôi dưỡng khả năng
                  diễn đạt chuẩn xác, tự nhiên và kỷ luật mỗi ngày.
                </p>
              </div>

              <ul className="space-y-2.5 text-sm font-dm text-[#1c1917]">
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 w-1.5 h-1.5 bg-[#C8202B] shrink-0" />
                  <span>Học từ vựng qua sắc thái và ngữ cảnh thực, chấm dứt dịch từng chữ.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 w-1.5 h-1.5 bg-[#C8202B] shrink-0" />
                  <span>Rèn viết và biên dịch thực chiến trên giấy bản thảo kèm phản hồi biên tập tức thì.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 w-1.5 h-1.5 bg-[#C8202B] shrink-0" />
                  <span>Không gian báo giấy tĩnh lặng chống xao nhãng, nuôi dưỡng kỷ luật tự học mỗi ngày.</span>
                </li>
              </ul>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsAboutOpen(false)}
                  className="px-4 py-2 rounded-[2px] bg-[#C8202B] hover:bg-[#A61B24] text-[#f4e8ce] border border-[#1c1917] shadow-[2px_2px_0_#1c1917] font-oswald text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

