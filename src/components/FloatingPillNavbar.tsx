import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  EDITORIAL_SPRING_TAB,
  EDITORIAL_SPRING_TACTILE,
  EDITORIAL_SPRING_POP,
  EDITORIAL_BUTTON_HOVER,
  EDITORIAL_BUTTON_TAP
} from '../utils/motionEngine';
import { preloadAppViewChunk, preloadWorkspaceModeChunk } from '../utils/routePreloader';
import {
  BookOpen,
  BarChart3,
  Bot,
  ChevronDown,
  Scale,
  Library,
  Calendar,
  Flame,
  Clock,
  Award,
  Sparkles,
  LogIn,
  LogOut,
  Home,
  Zap,
  GitFork,
  Layers,
  Puzzle,
  Link2,
  ScrollText,
  Stamp
} from 'lucide-react';
import { useAnalytics, useFocusTimer } from '../context/AnalyticsContext';
import { WorkspaceMode } from './WarmLightWorkspace';
import { VINTAGE_EDITORIAL_ASSETS } from './VintageNewspaperIllustrations';

interface FloatingPillNavbarProps {
  activeView: 'home' | 'workspace' | 'analytics';
  activeWorkspaceMode?: WorkspaceMode;
  onSelectView: (view: 'home' | 'workspace' | 'analytics') => void;
  onSelectWorkspaceMode?: (mode: WorkspaceMode) => void;
  onOpenProfile: () => void;
  onOpenAiTutor: () => void;
  isAuthenticated?: boolean;
  onOpenAuthModal?: (intentLabel?: string) => void;
  onSignOut?: () => void;
}

const formatNavbarTimer = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const LiveSessionTimerBadge = React.memo(({ onSelectAnalytics }: { onSelectAnalytics: () => void }) => {
  const { isSessionActive, activeSessionSeconds } = useFocusTimer();
  if (!isSessionActive) return null;
  return (
    <motion.button
      type="button"
      data-motion-spring="true"
      whileHover={EDITORIAL_BUTTON_HOVER}
      whileTap={EDITORIAL_BUTTON_TAP}
      transition={EDITORIAL_SPRING_TACTILE}
      onClick={onSelectAnalytics}
      className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-[#C92532] text-[#F1E7D3] border border-[#181614] font-mono text-xs font-bold shadow-[2px_2px_0px_#000000] cursor-pointer"
      title="Phiên học đang diễn ra"
    >
      <Clock className="w-3.5 h-3.5 animate-pulse" />
      <span>{formatNavbarTimer(activeSessionSeconds)}</span>
    </motion.button>
  );
});

const PRACTICE_MODULE_ITEMS: {
  id: WorkspaceMode;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    id: 'dashboard',
    label: 'Trang Nhất',
    icon: Home
  },
  {
    id: 'speed',
    label: 'Kho Chữ & Thuật Ngữ',
    icon: Zap
  },
  {
    id: 'challenge-60',
    label: 'Kỳ Xuất Bản (60 Số)',
    icon: Calendar
  },
  {
    id: 'structures',
    label: 'Quy Chuẩn Hành Văn',
    icon: GitFork
  },
  {
    id: 'flashcards',
    label: 'Thẻ Hồ Sơ Lưu Trữ',
    icon: Layers
  },
  {
    id: 'collocations',
    label: 'Phối Ngữ & Mạch Văn',
    icon: Puzzle
  },
  {
    id: 'distinctions',
    label: 'Thẩm Định Ngữ Nghĩa',
    icon: Scale
  },
  {
    id: 'matching',
    label: 'Sơ Đồ Liên Đới',
    icon: Link2
  },
  {
    id: 'context',
    label: 'Chuyên Đề Học Thuật',
    icon: ScrollText
  },
  {
    id: 'directory',
    label: 'Tổng Kho Tư Liệu',
    icon: Library
  },
  {
    id: 'mistakes',
    label: 'Bản Đính Chính',
    icon: Stamp
  }
];

export const FloatingPillNavbar: React.FC<FloatingPillNavbarProps> = React.memo(({
  activeView,
  activeWorkspaceMode = 'dashboard',
  onSelectView,
  onSelectWorkspaceMode,
  onOpenProfile,
  onOpenAiTutor,
  isAuthenticated = false,
  onOpenAuthModal,
  onSignOut
}) => {
  const {
    userProfile,
    userLevel,
    realStreak,
    totalUniqueMasteredWords
  } = useAnalytics();

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      setIsDropdownOpen(false);
    }
  }, [isAuthenticated]);

  const handleSelectAnalytics = React.useCallback(() => {
    onSelectView('analytics');
  }, [onSelectView]);

  const isChallengeActive = activeView === 'workspace' && activeWorkspaceMode === 'challenge-60';
  const isPracticeActive = activeView === 'workspace' && activeWorkspaceMode !== 'challenge-60';

  return (
    <header className="sticky top-0 z-40 w-full bg-[#181614] border-b-2 border-[#493B2D] text-[#F1E7D3] shadow-[0_4px_14px_rgba(24,22,20,0.3)] select-none" style={{ backgroundImage: 'var(--grain)' }}>
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
        {/* 1. Brand Masthead Identity */}
        <button
          type="button"
          onClick={() => onSelectView('home')}
          className="flex items-center gap-2.5 text-left cursor-pointer group shrink-0"
        >
          <div className="w-8 h-8 rounded-[4px] bg-[#C92532] border border-[#181614] flex items-center justify-center text-[#F1E7D3] font-serif font-black text-lg shadow-[2px_2px_0px_#000000] group-hover:scale-105 transition-transform">
            M
          </div>
          <div className="flex items-baseline gap-2">
            <span
              className={`font-oswald font-bold text-base sm:text-lg tracking-wider uppercase whitespace-nowrap transition-colors ${
                activeView === 'home' ? 'text-[#C92532]' : 'text-[#F1E7D3] group-hover:text-[#C92532]'
              }`}
            >
              MASTER ENGLISH
            </span>
          </div>
        </button>

        {/* 2. Center Editorial Navigation (Only rendered when authenticated) */}
        {isAuthenticated && (
          <nav className="hidden md:flex items-center gap-1.5 lg:gap-2">
            {/* Trang Bìa */}
            <motion.button
              type="button"
              data-motion-spring="true"
              whileHover={EDITORIAL_BUTTON_HOVER}
              whileTap={EDITORIAL_BUTTON_TAP}
              transition={EDITORIAL_SPRING_TACTILE}
              onClick={() => onSelectView('home')}
              className={`relative px-3.5 py-1.5 rounded-[5px] text-xs font-oswald font-bold uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                activeView === 'home'
                  ? 'text-[#F1E7D3]'
                  : 'text-[#DCC9A8] hover:text-[#F1E7D3] hover:bg-[#2C2520]'
              }`}
            >
              {activeView === 'home' && (
                <motion.span
                  layoutId="me-nav-active-pill"
                  transition={EDITORIAL_SPRING_TAB}
                  className="absolute inset-0 rounded-[5px] bg-[#C92532] border border-[#181614] shadow-[2px_2px_0px_#000000]"
                />
              )}
              <Sparkles className="relative z-10 w-3.5 h-3.5" />
              <span className="relative z-10">Trang Bìa</span>
            </motion.button>

            {/* Workspace Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <motion.button
                type="button"
                data-motion-spring="true"
                whileHover={EDITORIAL_BUTTON_HOVER}
                whileTap={EDITORIAL_BUTTON_TAP}
                transition={EDITORIAL_SPRING_TACTILE}
                onClick={() => setIsDropdownOpen((prev) => !prev)}
                className={`relative px-3.5 py-1.5 rounded-[5px] text-xs font-oswald font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isPracticeActive
                    ? 'text-[#F1E7D3]'
                    : 'text-[#DCC9A8] hover:text-[#F1E7D3] hover:bg-[#2C2520]'
                }`}
              >
                {isPracticeActive && (
                  <motion.span
                    layoutId="me-nav-active-pill"
                    transition={EDITORIAL_SPRING_TAB}
                    className="absolute inset-0 rounded-[5px] bg-[#C92532] border border-[#181614] shadow-[2px_2px_0px_#000000]"
                  />
                )}
                <BookOpen className="relative z-10 w-3.5 h-3.5" />
                <motion.span
                  animate={{ rotate: isDropdownOpen ? 180 : 0 }}
                  transition={EDITORIAL_SPRING_TACTILE}
                  className="relative z-10 inline-flex"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </motion.span>
              </motion.button>

              <AnimatePresence>
                {isDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.97 }}
                    transition={EDITORIAL_SPRING_POP}
                    className="absolute left-0 top-full mt-2 w-72 sm:w-80 rounded-[6px] bg-[#F1E7D3] text-[#181614] border-2 border-[#181614] shadow-[4px_4px_0px_#181614] py-1.5 z-50 overflow-hidden origin-top-left"
                    style={{ backgroundImage: 'var(--grain)' }}
                  >
                    <div className="px-3.5 py-1.5 border-b border-[#493B2D]/30 flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#C92532]">
                        CHUYÊN MỤC TÒA SOẠN
                      </span>
                      <span className="font-serif italic text-[11px] text-[#51483D]">
                        IELTS Band 8.0+
                      </span>
                    </div>
                    <div className="max-h-[390px] overflow-y-auto divide-y divide-[#493B2D]/15">
                      {PRACTICE_MODULE_ITEMS.map((item) => {
                        const Icon = item.icon;
                        const isSelected =
                          activeView === 'workspace' && activeWorkspaceMode === item.id;
                        return (
                          <motion.button
                            key={item.id}
                            type="button"
                            data-motion-spring="true"
                            whileHover={{ x: 2 }}
                            whileTap={{ scale: 0.985 }}
                            transition={EDITORIAL_SPRING_TACTILE}
                            onPointerEnter={() => preloadWorkspaceModeChunk(item.id)}
                            onFocus={() => preloadWorkspaceModeChunk(item.id)}
                            onClick={() => {
                              setIsDropdownOpen(false);
                              if (onSelectWorkspaceMode) {
                                onSelectWorkspaceMode(item.id);
                              } else {
                                onSelectView('workspace');
                              }
                            }}
                            className={`w-full px-3.5 py-2 text-left flex items-center gap-3 transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#C92532]/15 text-[#C92532]'
                                : 'hover:bg-[#E9DCC2] text-[#181614]'
                            }`}
                          >
                            <div
                              className={`w-7 h-7 rounded-[4px] border flex items-center justify-center shrink-0 ${
                                isSelected
                                  ? 'bg-[#C92532] text-[#F1E7D3] border-[#181614] shadow-[1px_1px_0px_#181614]'
                                  : 'bg-[#E9DCC2] text-[#181614] border-[#493B2D]/40'
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                            </div>
                            <div className="min-w-0 flex-1 flex items-center justify-between gap-1">
                              <span className="font-oswald font-bold text-xs uppercase tracking-wide truncate">
                                {item.label}
                              </span>
                            </div>
                          </motion.button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Lộ Trình 60 Ngày */}
            <motion.button
              type="button"
              data-motion-spring="true"
              whileHover={EDITORIAL_BUTTON_HOVER}
              whileTap={EDITORIAL_BUTTON_TAP}
              transition={EDITORIAL_SPRING_TACTILE}
              onPointerEnter={() => preloadWorkspaceModeChunk('challenge-60')}
              onFocus={() => preloadWorkspaceModeChunk('challenge-60')}
              onClick={() => {
                if (onSelectWorkspaceMode) {
                  onSelectWorkspaceMode('challenge-60');
                } else {
                  onSelectView('workspace');
                }
              }}
              className={`relative px-3.5 py-1.5 rounded-[5px] text-xs font-oswald font-bold uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                isChallengeActive
                  ? 'text-[#F1E7D3]'
                  : 'text-[#DCC9A8] hover:text-[#F1E7D3] hover:bg-[#2C2520]'
              }`}
            >
              {isChallengeActive && (
                <motion.span
                  layoutId="me-nav-active-pill"
                  transition={EDITORIAL_SPRING_TAB}
                  className="absolute inset-0 rounded-[5px] bg-[#C92532] border border-[#181614] shadow-[2px_2px_0px_#000000]"
                />
              )}
              <Calendar className="relative z-10 w-3.5 h-3.5" />
              <span className="relative z-10">Lộ Trình 60 Ngày</span>
            </motion.button>

            {/* Analytics */}
            <motion.button
              type="button"
              data-motion-spring="true"
              whileHover={EDITORIAL_BUTTON_HOVER}
              whileTap={EDITORIAL_BUTTON_TAP}
              transition={EDITORIAL_SPRING_TACTILE}
              onPointerEnter={() => preloadAppViewChunk('analytics')}
              onFocus={() => preloadAppViewChunk('analytics')}
              onClick={() => onSelectView('analytics')}
              className={`relative px-3.5 py-1.5 rounded-[5px] text-xs font-oswald font-bold uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                activeView === 'analytics'
                  ? 'text-[#F1E7D3]'
                  : 'text-[#DCC9A8] hover:text-[#F1E7D3] hover:bg-[#2C2520]'
              }`}
            >
              {activeView === 'analytics' && (
                <motion.span
                  layoutId="me-nav-active-pill"
                  transition={EDITORIAL_SPRING_TAB}
                  className="absolute inset-0 rounded-[5px] bg-[#C92532] border border-[#181614] shadow-[2px_2px_0px_#000000]"
                />
              )}
              <BarChart3 className="relative z-10 w-3.5 h-3.5" />
              <span className="relative z-10">Analytics</span>
            </motion.button>
          </nav>
        )}

        {/* 3. Right Status & Action Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {isAuthenticated ? (
            <>
              {/* Active Session Timer Badge (Isolated React.memo component) */}
              <LiveSessionTimerBadge onSelectAnalytics={handleSelectAnalytics} />

              {/* Streak & Mastered Words Pill */}
              <div className="hidden lg:flex items-center gap-2.5 px-3 py-1 rounded-[5px] bg-[#2C2520] border border-[#493B2D] text-xs font-mono font-bold">
                <span className="flex items-center gap-1 text-[#F1E7D3]" title="Chuỗi ngày học liên tiếp">
                  <Flame className="w-3.5 h-3.5 text-[#C92532] fill-[#C92532]" />
                  <span>{realStreak}d</span>
                </span>
                <span className="text-[#493B2D]">|</span>
                <span className="flex items-center gap-1 text-[#F1E7D3]" title="Số từ đã thuộc">
                  <Award className="w-3.5 h-3.5 text-[#C92532]" />
                  <span>{totalUniqueMasteredWords} từ</span>
                </span>
              </div>

              {/* AI Tutor Button */}
              <motion.button
                type="button"
                data-motion-spring="true"
                whileHover={EDITORIAL_BUTTON_HOVER}
                whileTap={EDITORIAL_BUTTON_TAP}
                transition={EDITORIAL_SPRING_TACTILE}
                onPointerEnter={() => preloadAppViewChunk('tutor')}
                onFocus={() => preloadAppViewChunk('tutor')}
                onClick={onOpenAiTutor}
                className="px-3 py-1.5 rounded-[5px] bg-[#C92532] hover:bg-[#991D27] text-[#F1E7D3] border border-[#181614] text-xs font-oswald font-bold uppercase tracking-wider shadow-[2px_2px_0px_#000000] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Bot className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">AI Tutor</span>
              </motion.button>

              {/* Journalist Profile Button */}
              <motion.button
                type="button"
                data-motion-spring="true"
                whileHover={EDITORIAL_BUTTON_HOVER}
                whileTap={EDITORIAL_BUTTON_TAP}
                transition={EDITORIAL_SPRING_TACTILE}
                onPointerEnter={() => preloadAppViewChunk('profile')}
                onFocus={() => preloadAppViewChunk('profile')}
                onClick={onOpenProfile}
                className="flex items-center gap-2 px-2.5 py-1 rounded-[5px] bg-[#F1E7D3] hover:bg-[#E9DCC2] text-[#181614] border border-[#181614] shadow-[2px_2px_0px_#000000] transition-colors cursor-pointer"
              >
                <img
                  src={userProfile.customAvatarUrl || VINTAGE_EDITORIAL_ASSETS.mascot.graduationCap}
                  alt={userProfile.name || 'Học viên'}
                  className="w-6 h-6 rounded-full border border-[#181614] object-cover bg-[#E9DCC2] shrink-0"
                />
                <span className="text-xs font-dm font-bold max-w-[110px] truncate">
                  {userProfile.name || 'Thái Nguyễn'}
                </span>
                <span
                  translate="no"
                  className="notranslate px-1.5 py-0.5 rounded-[2px] bg-[#C92532] text-[#F1E7D3] font-mono text-[9.5px] font-bold leading-none tabular-nums whitespace-nowrap"
                >
                  {`Lv.${Math.max(1, Math.floor(Number(userLevel) || 1))}`}
                </span>
              </motion.button>

              {/* Sign Out Button */}
              {onSignOut && (
                <motion.button
                  type="button"
                  data-motion-spring="true"
                  whileHover={EDITORIAL_BUTTON_HOVER}
                  whileTap={EDITORIAL_BUTTON_TAP}
                  transition={EDITORIAL_SPRING_TACTILE}
                  onClick={onSignOut}
                  className="px-2.5 py-1.5 rounded-[5px] bg-[#2C2520] hover:bg-[#C92532] text-[#F1E7D3] border border-[#493B2D] text-xs font-oswald font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Đăng xuất"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">Đăng Xuất</span>
                </motion.button>
              )}
            </>
          ) : (
            <motion.button
              type="button"
              data-motion-spring="true"
              whileHover={EDITORIAL_BUTTON_HOVER}
              whileTap={EDITORIAL_BUTTON_TAP}
              transition={EDITORIAL_SPRING_TACTILE}
              onClick={() => onOpenAuthModal?.('Trang Chủ Học Tập (Workspace)')}
              className="px-4 py-1.5 rounded-[5px] bg-[#C92532] hover:bg-[#991D27] text-[#F1E7D3] border border-[#181614] text-xs font-oswald font-bold uppercase tracking-wider shadow-[2px_2px_0px_#000000] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              <span>Đăng Nhập / Ghi Danh</span>
            </motion.button>
          )}
        </div>
      </div>
    </header>
  );
});
