import React, { useState } from 'react';
import { VINTAGE_EDITORIAL_ASSETS } from './VintageNewspaperIllustrations';
import { CoverCatParticles } from './CoverCatParticles';

const ENABLE_COVER_3D_CAT = true;

interface CinematicSplashHeroProps {
  onEnterWorkspace: (mode?: any) => void;
  onOpenAnalytics?: () => void;
}

export const CinematicSplashHero: React.FC<CinematicSplashHeroProps> = ({
  onEnterWorkspace,
  onOpenAnalytics
}) => {
  const [heroSrc, setHeroSrc] = useState<string>(VINTAGE_EDITORIAL_ASSETS.hero.catLaptop);

  return (
    <section className="relative w-full min-h-[calc(100vh-3.5rem)] newspaper-bg text-[#181614] flex flex-col justify-between overflow-hidden select-none">
      {/* Top Vintage Publication Dateline Strip */}
      <div className="w-full border-b-2 border-[#493B2D] bg-[#E9DCC2]/90 px-4 sm:px-8 py-2">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs font-oswald uppercase tracking-[0.14em] text-[#2C2520] font-bold">
          <span>VOL. IV — NO. 60 • THE LONDON &amp; HANOI ACADEMIC EDITION</span>
          <span className="text-[#C92532]">PRICE: DAILY FOCUS &amp; DEDICATION</span>
        </div>
      </div>

      {/* Exact Approved MASTER ENGLISH Complete Cover Artwork (No duplicate title/mascot/button) */}
      <div className="max-w-[1380px] w-full mx-auto px-3 sm:px-6 lg:px-10 py-4 sm:py-6 flex-1 flex flex-col items-center justify-center gap-5">
        <div className="relative w-full mx-auto overflow-hidden">
          {ENABLE_COVER_3D_CAT ? (
            <CoverCatParticles
              src={heroSrc}
              fallbackSrc={VINTAGE_EDITORIAL_ASSETS.hero.catLaptopEditorial}
              alt="MASTER ENGLISH — BETTER ME. EVERYDAY. — Bắt đầu học"
              className="w-full h-auto object-contain block select-none"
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
              className="w-full h-auto object-contain block select-none"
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
      </div>
    </section>
  );
};

