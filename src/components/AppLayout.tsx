import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'motion/react';
import {
  EDITORIAL_SPRING_TAB,
  EDITORIAL_SPRING_TACTILE
} from '../utils/motionEngine';
import { preloadAppViewChunk, preloadWorkspaceModeChunk } from '../utils/routePreloader';
import {
  Newspaper,
  Feather,
  CalendarRange,
  Columns,
  WalletCards,
  Paperclip,
  Scale,
  Waypoints,
  ScrollText,
  Library,
  Stamp,
  IdCard,
  Menu,
  X,
  TrendingUp,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Layers,
  PenLine
} from 'lucide-react';
import { VINTAGE_EDITORIAL_ASSETS } from './VintageNewspaperIllustrations';

export type WorkspaceMode =
  | 'dashboard'
  | 'speed'
  | 'structures'
  | 'flashcards'
  | 'collocations'
  | 'distinctions'
  | 'matching'
  | 'context'
  | 'directory'
  | 'mistakes'
  | 'challenge-60'
  | 'translation-desk';

interface AppLayoutProps {
  activeMode: WorkspaceMode;
  onSelectMode: (mode: WorkspaceMode) => void;
  onOpenProfile: () => void;
  onOpenTutor: () => void;
  onOpenAnalytics?: () => void;
  mistakeCount?: number;
  children: React.ReactNode;
}

interface SidebarNavItem {
  id: WorkspaceMode | 'profile-Action' | 'analytics-Action';
  label: string;
  slimLabel: string;
  icon: React.FC<{ className?: string }>;
  badgeCount?: number;
}

interface SlimTooltipState {
  label: string;
  sublabel?: string;
  badgeCount?: number;
  top: number;
  left: number;
}

interface SlimFlyoutPosition {
  top: number;
  left: number;
}

const DEEP_STUDY_MODES = new Set<WorkspaceMode>([
  'speed',
  'context',
  'structures',
  'collocations',
  'distinctions',
  'matching'
]);

const AUTO_SLIM_MODES = new Set<WorkspaceMode>(['directory', 'translation-desk']);

export const AppLayout: React.FC<AppLayoutProps> = ({
  activeMode,
  onSelectMode,
  onOpenProfile,
  onOpenTutor,
  onOpenAnalytics,
  mistakeCount = 0,
  children
}) => {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isWritingFocusHidden, setIsWritingFocusHidden] = useState(false);
  const [isSlim, setIsSlim] = useState<boolean>(() => AUTO_SLIM_MODES.has(activeMode));
  const [isDeepStudyOpen, setIsDeepStudyOpen] = useState<boolean>(() =>
    DEEP_STUDY_MODES.has(activeMode)
  );
  const [hoveredTooltip, setHoveredTooltip] = useState<SlimTooltipState | null>(null);
  const [slimFlyoutPos, setSlimFlyoutPos] = useState<SlimFlyoutPosition | null>(null);
  const [isSlimFlyoutPinned, setIsSlimFlyoutPinned] = useState(false);

  const flyoutCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flyoutRef = useRef<HTMLDivElement | null>(null);
  const flyoutTriggerRef = useRef<HTMLButtonElement | null>(null);

  const isDeepStudyActive = DEEP_STUDY_MODES.has(activeMode);

  const clearFlyoutCloseTimer = useCallback(() => {
    if (flyoutCloseTimerRef.current) {
      clearTimeout(flyoutCloseTimerRef.current);
      flyoutCloseTimerRef.current = null;
    }
  }, []);

  const closeSlimFlyout = useCallback(() => {
    clearFlyoutCloseTimer();
    setSlimFlyoutPos(null);
    setIsSlimFlyoutPinned(false);
  }, [clearFlyoutCloseTimer]);

  const scheduleSlimFlyoutClose = useCallback(() => {
    clearFlyoutCloseTimer();
    if (isSlimFlyoutPinned) return;
    flyoutCloseTimerRef.current = setTimeout(() => {
      setSlimFlyoutPos(null);
    }, 170);
  }, [clearFlyoutCloseTimer, isSlimFlyoutPinned]);

  useEffect(() => {
    return () => {
      clearFlyoutCloseTimer();
    };
  }, [clearFlyoutCloseTimer]);

  useEffect(() => {
    const handleFocusModeChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ active?: boolean }>;
      setIsWritingFocusHidden(Boolean(customEvent.detail?.active));
    };
    window.addEventListener('master-english-focus-mode', handleFocusModeChange);
    return () => {
      window.removeEventListener('master-english-focus-mode', handleFocusModeChange);
    };
  }, []);

  useEffect(() => {
    if (activeMode !== 'challenge-60' && activeMode !== 'translation-desk') {
      setIsWritingFocusHidden(false);
    }
    // Automatically collapse to Slim Mode (68px) on "Tổng Kho Tư Liệu" and "Bàn Biên Dịch", restore 240px elsewhere
    setIsSlim(AUTO_SLIM_MODES.has(activeMode));
    if (DEEP_STUDY_MODES.has(activeMode)) {
      setIsDeepStudyOpen(true);
    }
    setHoveredTooltip(null);
    closeSlimFlyout();
  }, [activeMode, closeSlimFlyout]);

  // Dismiss Slim Mode flyout on outside click or Escape key
  useEffect(() => {
    if (!slimFlyoutPos) return;
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        flyoutRef.current?.contains(target) ||
        flyoutTriggerRef.current?.contains(target)
      ) {
        return;
      }
      closeSlimFlyout();
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeSlimFlyout();
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [slimFlyoutPos, closeSlimFlyout]);

  const handleLogoNavigateHome = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setIsWritingFocusHidden(false);
    setIsMobileSidebarOpen(false);
    setHoveredTooltip(null);
    closeSlimFlyout();
    window.dispatchEvent(new CustomEvent('navigate-home-trang-nhat'));
  };

  // =========================================================================
  // 3-ZONE SIDEBAR HIERARCHY (ALL 14 EXISTING ROUTES PRESERVED, ZERO DUPLICATES)
  // =========================================================================
  const coreNavItems: SidebarNavItem[] = [
    { id: 'dashboard', label: 'Trang Nhất', slimLabel: 'Trang Nhất', icon: Newspaper },
    { id: 'challenge-60', label: 'Kỳ Xuất Bản (60 Số)', slimLabel: 'Kỳ 60', icon: CalendarRange },
    { id: 'translation-desk', label: 'Bàn Biên Dịch', slimLabel: 'Biên Dịch', icon: PenLine },
    { id: 'directory', label: 'Tổng Kho Tư Liệu', slimLabel: 'Tổng Kho', icon: Library },
    ...(onOpenAnalytics
      ? [
          {
            id: 'analytics-Action' as const,
            label: 'Báo Cáo Phát Hành',
            slimLabel: 'Báo Cáo',
            icon: TrendingUp
          }
        ]
      : [])
  ];

  const deepStudyCluster1: SidebarNavItem[] = [
    { id: 'speed', label: 'Kho Chữ & Thuật Ngữ', slimLabel: 'Kho Chữ', icon: Feather },
    { id: 'context', label: 'Chuyên Đề Học Thuật', slimLabel: 'Chuyên Đề', icon: ScrollText },
    { id: 'structures', label: 'Quy Chuẩn Hành Văn', slimLabel: 'Hành Văn', icon: Columns }
  ];

  const deepStudyCluster2: SidebarNavItem[] = [
    { id: 'collocations', label: 'Phối Ngữ & Mạch Văn', slimLabel: 'Phối Ngữ', icon: Paperclip },
    { id: 'distinctions', label: 'Thẩm Định Ngữ Nghĩa', slimLabel: 'Thẩm Định', icon: Scale },
    { id: 'matching', label: 'Sơ Đồ Liên Đới', slimLabel: 'Sơ Đồ', icon: Waypoints }
  ];

  const bottomNavItems: SidebarNavItem[] = [
    {
      id: 'mistakes',
      label: 'Bản Đính Chính',
      slimLabel: 'Đính Chính',
      icon: Stamp,
      badgeCount: mistakeCount > 0 ? mistakeCount : undefined
    },
    { id: 'flashcards', label: 'Thẻ Hồ Sơ Lưu Trữ', slimLabel: 'Hồ Sơ', icon: WalletCards },
    { id: 'profile-Action', label: 'Thẻ Nhà Báo', slimLabel: 'Nhà Báo', icon: IdCard }
  ];

  const handleSidebarItemClick = (item: SidebarNavItem) => {
    setHoveredTooltip(null);
    closeSlimFlyout();
    if (item.id === 'profile-Action') {
      onOpenProfile();
    } else if (item.id === 'analytics-Action') {
      onOpenAnalytics?.();
    } else {
      onSelectMode(item.id);
    }
    setIsMobileSidebarOpen(false);
  };

  const handleShowTooltip = (
    e: React.MouseEvent<HTMLElement> | React.FocusEvent<HTMLElement>,
    label: string,
    sublabel?: string,
    badgeCount?: number
  ) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setHoveredTooltip({
      label,
      sublabel,
      badgeCount,
      top: rect.top + rect.height / 2,
      left: rect.right + 12
    });
  };

  const handleHideTooltip = () => {
    setHoveredTooltip(null);
  };

  const openSlimFlyoutFromElement = (el: HTMLElement, pin: boolean) => {
    clearFlyoutCloseTimer();
    setHoveredTooltip(null);
    const rect = el.getBoundingClientRect();
    const estimatedHeight = 296;
    const clampedTop = Math.max(
      12,
      Math.min(rect.top - 12, window.innerHeight - estimatedHeight - 12)
    );
    setSlimFlyoutPos({
      top: clampedTop,
      left: rect.right + 10
    });
    if (pin) {
      setIsSlimFlyoutPinned(true);
    }
  };

  const renderNavItem = (item: SidebarNavItem, slim: boolean, compactSubItem = false) => {
    const Icon = item.icon;
    const isItemActive = item.id === activeMode;

    if (slim) {
      return (
        <motion.button
          key={item.id}
          type="button"
          data-motion-spring="true"
          whileTap={{ scale: 0.95 }}
          transition={EDITORIAL_SPRING_TACTILE}
          onClick={() => handleSidebarItemClick(item)}
          onMouseEnter={(e) => {
            if (item.id === 'profile-Action') preloadAppViewChunk('profile');
            else if (item.id === 'analytics-Action') preloadAppViewChunk('analytics');
            else preloadWorkspaceModeChunk(item.id);
            closeSlimFlyout();
            handleShowTooltip(e, item.label, undefined, item.badgeCount);
          }}
          onMouseLeave={handleHideTooltip}
          onFocus={(e) => {
            if (item.id === 'profile-Action') preloadAppViewChunk('profile');
            else if (item.id === 'analytics-Action') preloadAppViewChunk('analytics');
            else preloadWorkspaceModeChunk(item.id);
            handleShowTooltip(e, item.label, undefined, item.badgeCount);
          }}
          onBlur={handleHideTooltip}
          title={item.label}
          aria-label={item.label}
          className={`relative w-full flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-[2px] transition-colors cursor-pointer ${
            isItemActive
              ? 'text-[#F1E7D3] font-bold'
              : 'text-[#F1E7D3]/90 hover:bg-[#51483D]/40 hover:text-[#F1E7D3] font-medium border border-transparent'
          }`}
        >
          {isItemActive && (
            <motion.span
              layoutId="me-sidebar-slim-active-pill"
              transition={EDITORIAL_SPRING_TAB}
              className="absolute inset-0 rounded-[2px] bg-[#B32624] shadow-[2px_2px_0px_#000000] border border-[#181513]"
              style={{ backgroundImage: 'var(--grain)' }}
            />
          )}
          <Icon
            className={`relative z-10 w-[17px] h-[17px] shrink-0 ${
              isItemActive ? 'text-[#F1E7D3]' : 'text-[#DCC9A8]'
            }`}
          />
          <span className="relative z-10 w-full text-center font-dm text-[9px] leading-[1.15] tracking-tight truncate">
            {item.slimLabel}
          </span>
          {item.badgeCount !== undefined && item.badgeCount > 0 && (
            <span
              className={`z-10 absolute top-0.5 right-0.5 min-w-[15px] h-[14px] px-1 text-[9px] font-mono font-bold rounded-[2px] flex items-center justify-center leading-none ${
                isItemActive
                  ? 'bg-[#181513] text-[#F1E7D3] border border-[#F1E7D3]/30'
                  : 'bg-[#B32624] text-[#F1E7D3] shadow-[1px_1px_0px_#000000]'
              }`}
            >
              {item.badgeCount}
            </span>
          )}
        </motion.button>
      );
    }

    return (
      <motion.button
        key={item.id}
        type="button"
        data-motion-spring="true"
        whileHover={{ x: 1.5 }}
        whileTap={{ scale: 0.975 }}
        transition={EDITORIAL_SPRING_TACTILE}
        onPointerEnter={() => {
          if (item.id === 'profile-Action') preloadAppViewChunk('profile');
          else if (item.id === 'analytics-Action') preloadAppViewChunk('analytics');
          else preloadWorkspaceModeChunk(item.id);
        }}
        onFocus={() => {
          if (item.id === 'profile-Action') preloadAppViewChunk('profile');
          else if (item.id === 'analytics-Action') preloadAppViewChunk('analytics');
          else preloadWorkspaceModeChunk(item.id);
        }}
        onClick={() => handleSidebarItemClick(item)}
        className={`relative w-full flex items-center justify-between rounded-[2px] transition-colors cursor-pointer text-left ${
          compactSubItem ? 'px-2 py-[6px] text-[12.5px]' : 'px-2.5 py-[7px] text-[13px]'
        } ${
          isItemActive
            ? 'text-[#F1E7D3] font-bold'
            : 'text-[#F1E7D3]/90 hover:bg-[#51483D]/35 hover:text-[#F1E7D3] font-medium border border-transparent'
        }`}
      >
        {isItemActive && (
          <motion.span
            layoutId="me-sidebar-expanded-active-pill"
            transition={EDITORIAL_SPRING_TAB}
            className="absolute inset-0 rounded-[2px] bg-[#B32624] shadow-[2px_2px_0px_#000000] border border-[#181513]"
            style={{ backgroundImage: 'var(--grain)' }}
          />
        )}
        <div className="relative z-10 flex items-center gap-2.5 min-w-0">
          <Icon
            className={`${compactSubItem ? 'w-[15px] h-[15px]' : 'w-4 h-4'} shrink-0 ${
              isItemActive ? 'text-[#F1E7D3]' : 'text-[#DCC9A8]'
            }`}
          />
          <span className="truncate font-dm">{item.label}</span>
        </div>
        {item.badgeCount !== undefined && item.badgeCount > 0 && (
          <span
            className={`relative z-10 h-[18px] px-[6px] text-[10px] font-mono font-bold rounded-[2px] flex items-center justify-center shrink-0 ml-auto ${
              isItemActive
                ? 'bg-[#181513] text-[#F1E7D3]'
                : 'bg-[#B32624] text-[#F1E7D3]'
            }`}
          >
            {item.badgeCount}
          </span>
        )}
      </motion.button>
    );
  };

  const SHOW_EXPERIMENTAL_UI = false;

  const renderSidebarContent = (slim: boolean) => (
    <div
      className={`flex flex-col justify-between h-full select-none text-[#F1E7D3] overflow-hidden ${
        slim ? 'px-1.5 py-2.5' : 'px-2.5 py-3'
      }`}
    >
      <div className="flex flex-col min-h-0 flex-1">
        {/* 1. Vintage Brand Masthead Logo — Clickable Redirect to Cover Page (Trang Bìa /home) */}
        <a
          href="/home"
          onClick={handleLogoNavigateHome}
          onMouseEnter={
            slim
              ? (e) => {
                  closeSlimFlyout();
                  handleShowTooltip(e, 'MASTER English', 'Về Trang Bìa');
                }
              : undefined
          }
          onMouseLeave={slim ? handleHideTooltip : undefined}
          onFocus={
            slim
              ? (e) => handleShowTooltip(e, 'MASTER English', 'Về Trang Bìa')
              : undefined
          }
          onBlur={slim ? handleHideTooltip : undefined}
          title="Về Trang Bìa (MASTER English)"
          className={`flex items-center pb-3 mb-2 border-b border-[#493B2D]/40 w-full cursor-pointer hover:opacity-90 transition-opacity duration-150 ease-out group no-underline shrink-0 ${
            slim ? 'justify-center px-0' : 'gap-2.5 px-1.5 text-left'
          }`}
        >
          <div
            className="w-9 h-9 rounded-[2px] bg-[#B32624] border border-[#493B2D] flex items-center justify-center text-[#F1E7D3] font-serif font-black text-xl shrink-0 shadow-[2px_2px_0px_#000000] group-hover:scale-[1.03] transition-transform"
            style={{ backgroundImage: 'var(--grain)' }}
          >
            M
          </div>
          {!slim && (
            <div className="leading-none overflow-hidden whitespace-nowrap">
              <span className="block font-oswald font-bold text-[18px] tracking-[0.04em] uppercase text-[#F1E7D3] group-hover:text-[#B32624] transition-colors">
                MASTER
              </span>
              <span className="block font-dm font-bold text-[14px] text-[#F1E7D3] -mt-0.5">
                English
              </span>
            </div>
          )}
        </a>

        {/* 2. 3-Zone Vertical Editorial Navigation */}
        <nav
          onScroll={
            slim
              ? () => {
                  handleHideTooltip();
                  closeSlimFlyout();
                }
              : undefined
          }
          className={`flex-1 min-h-0 flex flex-col overflow-y-auto overflow-x-hidden [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-thumb]:bg-[#493B2D]/70 [&::-webkit-scrollbar-track]:bg-transparent ${
            slim ? '' : 'pr-0.5'
          }`}
          aria-label="Workspace Navigation"
        >
          {/* ZONE 1 — TOP CORE (Always visible, no section header) */}
          <div className={slim ? 'space-y-1' : 'space-y-0.5'}>
            {coreNavItems.map((item) => renderNavItem(item, slim))}
          </div>

          {/* ZONE 2 — MIDDLE COLLAPSIBLE GROUP: "Xưởng Chuyên Sâu" */}
          <div
            className={`my-2 py-2 border-y border-[#493B2D]/45 ${
              slim ? 'space-y-1' : ''
            }`}
          >
            {slim ? (
              <button
                ref={flyoutTriggerRef}
                type="button"
                onClick={(e) => {
                  if (slimFlyoutPos && isSlimFlyoutPinned) {
                    closeSlimFlyout();
                  } else {
                    openSlimFlyoutFromElement(e.currentTarget, true);
                  }
                }}
                onMouseEnter={(e) => openSlimFlyoutFromElement(e.currentTarget, false)}
                onMouseLeave={scheduleSlimFlyoutClose}
                onFocus={(e) => openSlimFlyoutFromElement(e.currentTarget, false)}
                title="Xưởng Chuyên Sâu"
                aria-label="Xưởng Chuyên Sâu"
                aria-expanded={Boolean(slimFlyoutPos)}
                aria-haspopup="menu"
                className={`relative w-full flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-[2px] active:scale-[0.98] transition-[transform,background-color,color,border-color] duration-150 ease-out cursor-pointer ${
                  isDeepStudyActive
                    ? 'bg-[#B32624] text-[#F1E7D3] font-bold shadow-[2px_2px_0px_#000000] border border-[#181513]'
                    : slimFlyoutPos
                      ? 'bg-[#51483D]/55 text-[#F1E7D3] font-semibold border border-[#A67C37]/60'
                      : 'text-[#F1E7D3]/90 hover:bg-[#51483D]/40 hover:text-[#F1E7D3] font-medium border border-transparent'
                }`}
                style={isDeepStudyActive ? { backgroundImage: 'var(--grain)' } : undefined}
              >
                <Layers
                  className={`w-[17px] h-[17px] shrink-0 ${
                    isDeepStudyActive ? 'text-[#F1E7D3]' : 'text-[#A67C37]'
                  }`}
                />
                <span className="w-full text-center font-dm text-[9px] leading-[1.15] tracking-tight truncate">
                  Chuyên sâu
                </span>
                <ChevronRight
                  className={`absolute top-1.5 right-0.5 w-2.5 h-2.5 ${
                    isDeepStudyActive ? 'text-[#F1E7D3]/80' : 'text-[#A67C37]/80'
                  }`}
                />
              </button>
            ) : (
              <div>
                <button
                  type="button"
                  onClick={() => setIsDeepStudyOpen((prev) => !prev)}
                  aria-expanded={isDeepStudyOpen}
                  className={`w-full flex items-center justify-between px-2.5 py-[7px] rounded-[2px] text-[13px] transition-[background-color,color,border-color] duration-150 ease-out cursor-pointer text-left ${
                    isDeepStudyActive && !isDeepStudyOpen
                      ? 'bg-[#51483D]/40 text-[#F1E7D3] font-semibold border border-[#B32624]/60'
                      : 'text-[#F1E7D3]/90 hover:bg-[#51483D]/35 hover:text-[#F1E7D3] font-semibold border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Layers
                      className={`w-4 h-4 shrink-0 ${
                        isDeepStudyActive ? 'text-[#B32624]' : 'text-[#A67C37]'
                      }`}
                    />
                    <span className="truncate font-dm">Xưởng Chuyên Sâu</span>
                    {isDeepStudyActive && !isDeepStudyOpen && (
                      <span
                        className="w-2 h-2 rounded-full bg-[#B32624] shrink-0 shadow-[0_0_6px_rgba(179,38,36,0.85)]"
                        aria-label="Đang mở mục con"
                      />
                    )}
                  </div>
                  <ChevronDown
                    className={`w-3.5 h-3.5 shrink-0 text-[#DCC9A8]/80 transition-transform duration-200 ${
                      isDeepStudyOpen ? 'rotate-180 text-[#A67C37]' : ''
                    }`}
                  />
                </button>

                {isDeepStudyOpen && (
                  <div className="mt-1">
                    <div>
                      <div className="ml-3.5 pl-2.5 border-l border-[#A67C37]/40 space-y-0.5 py-0.5">
                        {/* Cluster 1 */}
                        <div className="space-y-0.5">
                          {deepStudyCluster1.map((item) => renderNavItem(item, false, true))}
                        </div>

                        {/* Subtle cluster hairline separator */}
                        <div className="my-1.5 border-t border-[#493B2D]/40" />

                        {/* Cluster 2 */}
                        <div className="space-y-0.5">
                          {deepStudyCluster2.map((item) => renderNavItem(item, false, true))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ZONE 3 — BOTTOM PERSONAL & REVIEW (Pinned cleanly above AI card with mt-auto) */}
          <div className={`mt-auto pt-1 ${slim ? 'space-y-1' : 'space-y-0.5'}`}>
            {bottomNavItems.map((item) => renderNavItem(item, slim))}
          </div>
        </nav>
      </div>

      {/* 3. Live AI Tutor Editorial Red Card — Full card in Expanded Mode, compact AI button in Slim Mode */}
      <div className="pt-2 shrink-0">
        {slim ? (
          <button
            type="button"
            onClick={() => {
              setHoveredTooltip(null);
              closeSlimFlyout();
              onOpenTutor();
              setIsMobileSidebarOpen(false);
            }}
            onMouseEnter={(e) => {
              closeSlimFlyout();
              handleShowTooltip(
                e,
                'BÀN BIÊN TẬP • AI',
                'Giải đáp từ vựng & ngữ pháp tức thì'
              );
            }}
            onMouseLeave={handleHideTooltip}
            onFocus={(e) =>
              handleShowTooltip(
                e,
                'BÀN BIÊN TẬP • AI',
                'Giải đáp từ vựng & ngữ pháp tức thì'
              )
            }
            onBlur={handleHideTooltip}
            title="BÀN BIÊN TẬP • AI — Giải đáp từ vựng & ngữ pháp tức thì"
            aria-label="BÀN BIÊN TẬP • AI"
            className="w-full rounded-[2px] py-1.5 px-1 bg-[#B32624] hover:bg-[#961E1C] border border-[#A67C37]/80 text-[#F1E7D3] shadow-[2px_2px_0px_#000000] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors"
            style={{ backgroundImage: 'var(--blot), var(--grain)' }}
          >
            <div className="w-7 h-7 shrink-0 bg-[#F3EAD6] rounded-[2px] border border-[#181513] overflow-hidden">
              <img
                src={VINTAGE_EDITORIAL_ASSETS.editorial.quillCatDesk}
                alt="Editorial Tutor"
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover scale-[1.12] mix-blend-multiply block"
              />
            </div>
            <span className="font-oswald font-bold text-[10px] uppercase tracking-wider leading-none text-[#F1E7D3]">
              AI
            </span>
          </button>
        ) : (
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              onOpenTutor();
              setIsMobileSidebarOpen(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpenTutor();
                setIsMobileSidebarOpen(false);
              }
            }}
            className="rounded-[2px] p-2.5 bg-[#B32624] hover:bg-[#961E1C] border-2 border-[#493B2D] text-[#F1E7D3] shadow-[3px_3px_0px_#000000] relative overflow-hidden cursor-pointer transition-colors"
            style={{ backgroundImage: 'var(--blot), var(--grain)' }}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-11 h-11 shrink-0 bg-[#F3EAD6] rounded-[2px] border border-[#181513] overflow-hidden">
                <img
                  src={VINTAGE_EDITORIAL_ASSETS.editorial.quillCatDesk}
                  alt="Editorial Tutor"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover scale-[1.12] mix-blend-multiply block"
                />
              </div>
              <div className="min-w-0">
                <h3 className="text-[12.5px] font-oswald font-bold uppercase tracking-wide text-[#F1E7D3] leading-tight">
                  BÀN BIÊN TẬP • AI
                </h3>
                <p className="text-[10.5px] leading-snug mt-0.5 text-[#F1E7D3]/95 font-dm">
                  Giải đáp từ vựng &amp; ngữ pháp tức thì
                </p>
              </div>
            </div>
            {SHOW_EXPERIMENTAL_UI && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenTutor();
                  setIsMobileSidebarOpen(false);
                }}
                className="mt-2.5 w-full py-1.5 px-3 rounded-[2px] bg-[#F1E7D3] hover:bg-[#E9DCC2] text-[#181614] border border-[#181614] text-xs font-mono font-bold uppercase tracking-wider shadow-[2px_2px_0px_#181614] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Trao đổi ngay</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* 4. Bottom Archival Newspaper Colophon Stamp + Sign Out (Gated behind SHOW_EXPERIMENTAL_UI) */}
        {!slim && SHOW_EXPERIMENTAL_UI && (
          <div className="mt-3 pt-2 border-t border-[#493B2D]/60 text-left space-y-2">
            <button
              type="button"
              onClick={() => {
                setIsMobileSidebarOpen(false);
                window.dispatchEvent(new CustomEvent('master-english-sign-out'));
              }}
              className="w-full py-1.5 px-2.5 rounded-[2px] bg-[#2C2520] hover:bg-[#B32624] text-[#F1E7D3] border border-[#493B2D] text-[11px] font-oswald font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Đăng xuất &amp; Về Trang Bìa</span>
            </button>
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#B32624]">
                THE MASTER CHRONICLE
              </div>
              <div className="font-serif italic text-[11px] text-[#DCC9A8]/85 leading-snug">
                “Better Me. Everyday.” — Ấn bản học thuật IELTS &amp; VSTEP.
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="w-full min-h-[100dvh] newspaper-bg text-[#181614] overflow-x-clip">
      {/* Mobile Sidebar Drawer Overlay */}
      {!isWritingFocusHidden && isMobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#181513]/70"
            onClick={() => setIsMobileSidebarOpen(false)}
          />
          <aside
            className="relative z-10 w-[240px] max-w-[82vw] h-full overflow-hidden bg-[#181513] border-r-2 border-[#493B2D] flex flex-col justify-between"
            style={{ backgroundImage: 'var(--grain)' }}
          >
            <div className="flex justify-end p-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsMobileSidebarOpen(false)}
                className="p-1.5 rounded-[4px] text-[#F1E7D3] hover:bg-[#B32624] cursor-pointer"
                aria-label="Đóng menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0">
              {renderSidebarContent(false)}
            </div>
          </aside>
        </div>
      )}

      {/* Mobile Top Newspaper Strip (Hidden completely during Writing Focus Mode) */}
      {!isWritingFocusHidden && (
        <div className="lg:hidden flex items-center justify-between px-4 py-2.5 bg-[#181513] text-[#F1E7D3] border-b-2 border-[#493B2D]">
          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen(true)}
            className="px-3 py-1.5 rounded-[4px] bg-[#B32624] text-[#F1E7D3] border border-[#F1E7D3]/30 text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <Menu className="w-4 h-4" />
            <span>MENU BÁO CHÍ</span>
          </button>
          <a
            href="/home"
            onClick={handleLogoNavigateHome}
            title="Về Trang Bìa (MASTER English)"
            className="flex items-center gap-2 cursor-pointer hover:opacity-90 transition-opacity no-underline text-[#F1E7D3]"
          >
            <span className="w-6 h-6 rounded-[3px] bg-[#B32624] flex items-center justify-center font-serif font-bold text-xs text-[#F1E7D3]">
              M
            </span>
            <span className="font-oswald font-bold text-sm tracking-wider uppercase">
              MASTER ENGLISH
            </span>
          </a>
        </div>
      )}

      {/* Main Newspaper Layout: Collapsible Left Dark Ink Sidebar + Right 5-Layer Paper Canvas */}
      <div className="flex flex-col lg:flex-row items-stretch min-h-[100dvh] w-full max-w-[1680px] mx-auto">
        {/* Discrete width container so main content width changes cleanly in one step; inner aside slides purely on GPU transform + opacity with contain: layout paint */}
        <div
          aria-hidden={isWritingFocusHidden}
          className={`hidden lg:block shrink-0 relative z-30 ${
            isWritingFocusHidden
              ? 'w-0 overflow-visible pointer-events-none'
              : isSlim
                ? 'w-[68px]'
                : 'w-[240px]'
          }`}
        >
          <aside
            inert={isWritingFocusHidden}
            className={`flex flex-col bg-[#181513] border-r-2 border-[#493B2D] sticky top-0 h-[100dvh] justify-between overflow-visible shadow-[4px_0_12px_rgba(24,21,19,0.18)] [contain:layout_paint] transition-[transform,opacity] duration-150 ease-out ${
              isSlim ? 'w-[68px]' : 'w-[240px]'
            } ${
              isWritingFocusHidden
                ? '-translate-x-full opacity-0 pointer-events-none'
                : 'translate-x-0 opacity-100'
            }`}
            style={{ backgroundImage: 'var(--grain)' }}
          >
            {renderSidebarContent(isSlim)}

            {/* Antique Brass Toggle Handle on the Right Border */}
            <button
              type="button"
              onClick={() => {
                setIsSlim((prev) => !prev);
                setHoveredTooltip(null);
                closeSlimFlyout();
              }}
              aria-label={isSlim ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
              title={isSlim ? 'Mở rộng thanh điều hướng (240px)' : 'Thu gọn thanh biểu tượng (68px)'}
              className="group/handle absolute top-1/2 -translate-y-1/2 -right-[13px] z-40 w-[24px] h-[52px] rounded-[4px] border border-[#181513] flex flex-col items-center justify-center gap-1 cursor-pointer transition-transform duration-150 ease-out active:scale-95"
              style={{
                background:
                  'linear-gradient(180deg, #D2AF68 0%, #A67C37 52%, #7D5920 100%)',
                boxShadow:
                  'inset 0 1px 0 rgba(255, 245, 220, 0.55), inset 0 -1px 0 rgba(40, 26, 8, 0.5), 2px 2px 6px rgba(0, 0, 0, 0.45)'
              }}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#3A2810]/70 shadow-[0_1px_0_rgba(255,244,214,0.45)]" />
              {isSlim ? (
                <ChevronRight className="w-3.5 h-3.5 text-[#181513] stroke-[2.6] transition-transform duration-150 ease-out group-hover/handle:translate-x-[1px]" />
              ) : (
                <ChevronLeft className="w-3.5 h-3.5 text-[#181513] stroke-[2.6] transition-transform duration-150 ease-out group-hover/handle:-translate-x-[1px]" />
              )}
              <span className="w-1.5 h-1.5 rounded-full bg-[#3A2810]/70 shadow-[0_1px_0_rgba(255,244,214,0.45)]" />
            </button>
          </aside>
        </div>

        {/* Slim Mode Floating Dark Vintage Flyout Popover for "Xưởng Chuyên Sâu" */}
        {!isWritingFocusHidden && isSlim && slimFlyoutPos && (
          <div
            ref={flyoutRef}
            role="menu"
            aria-label="Xưởng Chuyên Sâu"
            onMouseEnter={clearFlyoutCloseTimer}
            onMouseLeave={scheduleSlimFlyoutClose}
            className="hidden lg:block fixed z-50 w-[232px] rounded-[3px] bg-[#181513] border border-[#A67C37] text-[#F1E7D3] shadow-[4px_4px_16px_rgba(0,0,0,0.55)] p-2"
            style={{
              top: slimFlyoutPos.top,
              left: slimFlyoutPos.left,
              backgroundImage: 'var(--grain)'
            }}
          >
            <div className="flex items-center justify-between px-2 pb-1.5 mb-1.5 border-b border-[#493B2D]/60">
              <div className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#A67C37]" />
                <span className="font-oswald font-bold text-[11.5px] uppercase tracking-wider text-[#DCC9A8]">
                  Xưởng Chuyên Sâu
                </span>
              </div>
              {isSlimFlyoutPinned && (
                <button
                  type="button"
                  onClick={closeSlimFlyout}
                  aria-label="Đóng danh sách Xưởng Chuyên Sâu"
                  className="p-0.5 text-[#DCC9A8]/70 hover:text-[#F1E7D3] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="space-y-0.5">
              {deepStudyCluster1.map((item) => renderNavItem(item, false, true))}
            </div>
            <div className="my-1.5 border-t border-[#493B2D]/50" />
            <div className="space-y-0.5">
              {deepStudyCluster2.map((item) => renderNavItem(item, false, true))}
            </div>
          </div>
        )}

        {/* Slim Mode Floating Vintage Hover Tooltip */}
        {!isWritingFocusHidden && isSlim && hoveredTooltip && !slimFlyoutPos && (
          <div
            className="hidden lg:flex fixed z-50 -translate-y-1/2 pointer-events-none items-center"
            style={{ top: hoveredTooltip.top, left: hoveredTooltip.left }}
          >
            <div className="w-2 h-2 rotate-45 -mr-1 bg-[#181513] border-l border-b border-[#A67C37]" />
            <div className="px-3 py-1.5 rounded-[3px] bg-[#181513] border border-[#A67C37] text-[#F1E7D3] shadow-[3px_3px_10px_rgba(0,0,0,0.45)] whitespace-nowrap">
              <div className="flex items-center gap-2">
                <span className="font-oswald font-bold text-[12px] uppercase tracking-wide text-[#F1E7D3]">
                  {hoveredTooltip.label}
                </span>
                {hoveredTooltip.badgeCount !== undefined && hoveredTooltip.badgeCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-[2px] bg-[#B32624] text-[#F1E7D3] font-mono text-[10px] font-bold leading-none">
                    {hoveredTooltip.badgeCount}
                  </span>
                )}
              </div>
              {hoveredTooltip.sublabel && (
                <p className="font-dm text-[10.5px] text-[#DCC9A8] leading-tight mt-0.5">
                  {hoveredTooltip.sublabel}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Right Vintage Newspaper Content Viewport */}
        <div
          data-clock-drag-bounds="true"
          className={`flex-1 min-w-0 w-full relative overflow-visible ${
            isWritingFocusHidden
              ? 'px-2 sm:px-4 lg:px-6 py-2 pb-10'
              : 'px-3 sm:px-5 lg:px-7 py-4 pb-16'
          }`}
        >
          {children}
        </div>
      </div>
    </div>
  );
};


