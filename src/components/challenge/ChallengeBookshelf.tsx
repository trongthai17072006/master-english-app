import React, {
  startTransition,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import { createPortal } from 'react-dom';
import { Calendar, CheckCircle2, Minus, Plus, Volume2, VolumeX } from 'lucide-react';
import {
  isShelfSfxEnabled,
  playBookCloseToShelf,
  playBookPullAndOpen,
  playPublishStamp,
  playSpineHover,
  playWeekTick,
  playZoomStep,
  toggleShelfSfx
} from '../../utils/bookshelfAudio';
import { ChallengeDay } from '../../data/challenge60Data';
import { DayCompletionStatus } from '../../utils/challengeStorage';
import './ChallengeBookshelf.css';

// =========================================================================
// HẰNG SỐ PHA A — KỆ SÁCH LIỀN MẠCH, THU PHÓNG, QUÁN TÍNH & TỰ TRƯỢT MÉP
// =========================================================================
export const EDGE_ZONE_RATIO = 0.14; // tỉ lệ vùng mép theo độ rộng khung (kẹp 80..200px)
export const EDGE_ZONE_MIN_PX = 80;
export const EDGE_ZONE_MAX_PX = 200;
export const EDGE_DWELL_MS = 200; // phải đứng trong vùng mép >= 200ms mới bắt đầu trượt
export const EDGE_MAX_SPEED = 900; // tốc độ tự trượt tối đa sát mép (px/s)
export const EDGE_RAMP_MS = 180; // thời gian tăng tốc mượt khi bắt đầu tự trượt
export const EDGE_STOP_MS = 220; // thời gian giảm tốc êm rồi dừng khi rời mép / nhấn chuột

export const DRAG_THRESHOLD_PX = 6; // ngưỡng bắt đầu kéo trước khi setPointerCapture
export const INERTIA_TAU_MS = 320; // hằng số tắt dần quán tính e^(-dt/tau), tau ≈ 320ms
export const INERTIA_STOP_VEL = 8; // ngưỡng vận tốc dừng hẳn (px/s)
export const MAX_DT_SEC = 0.032; // kẹp dt thực <= 32ms
export const PROGRAMMATIC_SCROLL_MS = 450; // trượt mượt khi chọn tuần / Back to today
export const CLIP_SLIDE_BEFORE_OPEN_MS = 200; // trượt đưa gáy bị khuất vào khung trước khi mở

// =========================================================================
// HẰNG SỐ PHA B — ÁNH SÁNG, PARALLAX TƯỜNG, LÒ XO ĐÀN HỒI & ZOOM KHÔNG GIAN
// =========================================================================
export const WALL_PARALLAX = 0.85;
export const HOVER_LIFT_PX = 18;
export const HOVER_TILT_DEG = 5;
export const HOVER_SPRING_MS = 340;
export const HOVER_OVERSHOOT = 1.45;
export const RUBBER_RESISTANCE = 0.35;
export const RUBBER_MAX_PX = 90;
export const SPRING_STIFFNESS = 220;
export const SPRING_DAMPING_RATIO = 0.8;
export const ZOOM_MS = 320;
export const WALL_ZOOM_FACTOR = 0.5;
export const SHADOW_REST_OPACITY = 0.35;
export const SHADOW_HOVER_OPACITY = 0.18;
export const SHEEN_OPACITY = 0.28;

export type BookshelfSectionId =
  | 'vocab'
  | 'reading-listening'
  | 'writing'
  | 'speaking'
  | 'pdf-knowledge-bank';

export type ShelfMode =
  | 'idle'
  | 'dragging'
  | 'inertia'
  | 'edge'
  | 'zooming'
  | 'opening'
  | 'opened'
  | 'closing';

export type ZoomLevel = 0 | 1 | 2; // 0 = Gần (~7 cuốn), 1 = Vừa (~14 cuốn), 2 = Xa (~30 cuốn)

export interface ChallengeBookshelfProps {
  allDays: ChallengeDay[];
  activeDayNumber: number;
  todayDayNumber: number;
  activeSection: BookshelfSectionId;
  dayStatuses: Record<number, DayCompletionStatus>;
  listeningDoneDays: number[];
  readingDoneDays: number[];
  onSelectDay: (day: number) => void;
  onSelectSection: (section: BookshelfSectionId) => void;
  onToggleDayCompleted: (day: number) => boolean;
  onScrollToWorkspace: () => void;
}

const SPINE_PALETTE = [
  '#8C1D18', // Editorial Crimson
  '#2B241E', // Carbon Espresso Ink
  '#493B2D', // Warm Walnut Rule
  '#6E1511', // Deep Oxblood Press
  '#3A3128', // Aged Leather Umber
  '#991D27', // Burgundy Stamp
  '#241F1B'  // Broadsheet Charcoal
];

const SPINE_BASE_HEIGHTS = [198, 208, 194, 212, 200, 206, 196];
const ZOOM_HEIGHT_RATIOS: Record<ZoomLevel, number> = { 0: 1.0, 1: 0.9, 2: 0.8 };
const ZOOM_LABELS: Record<ZoomLevel, string> = {
  0: 'Mức nhìn Gần',
  1: 'Mức nhìn Vừa',
  2: 'Mức nhìn Xa'
};

interface OpenBookSnapshot {
  dayData: ChallengeDay;
  dayIndex: number;
  originRect: DOMRect;
  W: number;
  H: number;
  T: number;
  s: number;
  dx: number;
  dy: number;
  isNarrow: boolean;
  spineColor: string;
}

interface CachedShelfLayout {
  viewportWidth: number;
  totalTrackWidth: number;
  maxPos: number;
  spineWidth: number;
  gapPx: number;
  dividerWidth: number;
  trackPad: number;
  spineCenters: number[];
  spineWidths: number[];
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function easeInOutCubic(u: number): number {
  const t = clamp(u, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// Fast Newton-Raphson solver for cubic-bezier(x1, y1, x2, y2) used for spatial zoom in rAF
function evalCubicBezier(x1: number, y1: number, x2: number, y2: number, x: number): number {
  const u = clamp(x, 0, 1);
  if (u <= 0 || u >= 1) return u;
  let t = u;
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  for (let i = 0; i < 5; i++) {
    const curX = ((ax * t + bx) * t + cx) * t - u;
    if (Math.abs(curX) < 1e-4) break;
    const dX = (3 * ax * t + 2 * bx) * t + cx;
    if (Math.abs(dX) < 1e-5) break;
    t -= curX / dX;
  }
  t = clamp(t, 0, 1);
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  return ((ay * t + by) * t + cy) * t;
}

function isReducedMotionPreferred(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function computeBookGeometry(originRect: DOMRect): Omit<OpenBookSnapshot, 'dayData' | 'dayIndex' | 'spineColor'> {
  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 800;
  const isNarrow = vw < 720;
  const maxH = Math.min(450, Math.max(300, vh - 96));
  const maxW = isNarrow ? Math.max(220, vw - 32) : Math.max(220, (vw - 48) / 2);
  const W = Math.round(Math.min(maxH / 1.38, maxW));
  const H = Math.round(1.38 * W);
  const s = Math.max(0.18, originRect.height / H);
  const T = Math.max(18, originRect.width / s);
  const spineCenterX = originRect.left + originRect.width / 2;
  const spineCenterY = originRect.top + originRect.height / 2;
  const dx = spineCenterX - vw / 2;
  const dy = spineCenterY - vh / 2;

  return {
    originRect,
    W,
    H,
    T,
    s,
    dx,
    dy,
    isNarrow
  };
}

function computeZoomMetrics(viewportWidth: number, zoom: ZoomLevel) {
  const vw = Math.max(280, viewportWidth || 960);
  const isMobile = vw < 600;
  const trackPad = isMobile ? 8 : 16;
  const nearGap = isMobile ? 4 : 9;
  const nearDivider = isMobile ? 16 : 22;
  const usableNear = Math.max(240, vw - trackPad * 2 - nearDivider - nearGap * 7);
  const nearSpineW = clamp(Math.round(usableNear / 7), isMobile ? 40 : 56, 112);

  if (zoom === 0) {
    return {
      spineWidth: nearSpineW,
      gapPx: nearGap,
      dividerWidth: nearDivider,
      trackPad
    };
  }
  if (zoom === 1) {
    const midGap = isMobile ? 3 : 5;
    const midDivider = isMobile ? 14 : 16;
    const midSpineW = Math.max(26, Math.round(nearSpineW * 0.5));
    return {
      spineWidth: midSpineW,
      gapPx: midGap,
      dividerWidth: midDivider,
      trackPad
    };
  }
  const farGap = isMobile ? 2 : 2;
  const farDivider = isMobile ? 11 : 12;
  const farSpineW = Math.max(26, Math.round(nearSpineW * 0.27));
  return {
    spineWidth: farSpineW,
    gapPx: farGap,
    dividerWidth: farDivider,
    trackPad
  };
}

interface SpineButtonProps {
  dayData: ChallengeDay;
  idx: number;
  initialTabIndex: number;
  isDone: boolean;
  isToday: boolean;
  isUpcoming: boolean;
  isSelected: boolean;
  isHiddenForFlight: boolean;
  spineColor: string;
  baseH: number;
  showWeekDivider: boolean;
  weekNum: number;
  registerRef: (day: number, el: HTMLButtonElement | null) => void;
  onActivate: (dayData: ChallengeDay, idx: number, el: HTMLButtonElement) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => void;
  onFocusSpine: (idx: number, dayData: ChallengeDay, el: HTMLButtonElement) => void;
  onHoverSpine: (dayData: ChallengeDay, el: HTMLButtonElement) => void;
  onLeaveSpine: (el: HTMLButtonElement) => void;
}

const SpineButton = React.memo<SpineButtonProps>(
  ({
    dayData,
    idx,
    initialTabIndex,
    isDone,
    isToday,
    isUpcoming,
    isSelected,
    isHiddenForFlight,
    spineColor,
    baseH,
    showWeekDivider,
    weekNum,
    registerRef,
    onActivate,
    onKeyDown,
    onFocusSpine,
    onHoverSpine,
    onLeaveSpine
  }) => {
    const statusSuffix = isDone ? ' — Đã hoàn thành' : isToday ? ' — Hôm nay' : '';
    const a11yLabel = `KỲ #${pad2(dayData.day)}: ${dayData.themeEn}${statusSuffix}`;

    return (
      <>
        {showWeekDivider && (
          <div className="cbs-week-marker" aria-hidden="true">
            <span className="cbs-week-marker-label">{`Tuần ${weekNum}`}</span>
          </div>
        )}

        <button
          ref={(el) => registerRef(dayData.day, el)}
          type="button"
          data-day={dayData.day}
          data-index={idx}
          tabIndex={initialTabIndex}
          title={a11yLabel}
          aria-label={a11yLabel}
          onClick={(e) => onActivate(dayData, idx, e.currentTarget)}
          onKeyDown={(e) => onKeyDown(e, idx)}
          onFocus={(e) => onFocusSpine(idx, dayData, e.currentTarget)}
          onBlur={(e) => onLeaveSpine(e.currentTarget)}
          onMouseEnter={(e) => onHoverSpine(dayData, e.currentTarget)}
          onMouseLeave={(e) => onLeaveSpine(e.currentTarget)}
          className={`cbs-spine${isUpcoming ? ' is-upcoming' : ''}${isSelected ? ' is-selected' : ''}`}
          style={
            {
              '--spine-bg': spineColor,
              '--spine-base-h': `${baseH}px`,
              visibility: isHiddenForFlight ? 'hidden' : 'visible'
            } as React.CSSProperties
          }
        >
          {isToday && !isDone && <span className="cbs-bookmark-ribbon" aria-hidden="true" />}

          <span className="cbs-spine-code" aria-hidden="true">
            <span className="cbs-spine-prefix">KỲ #</span>
            {pad2(dayData.day)}
          </span>

          <span className="cbs-spine-title">{dayData.themeEn}</span>

          <span className="cbs-spine-foot" aria-hidden="true">
            {isDone && <span className="cbs-done-dot">✓</span>}
          </span>
        </button>
      </>
    );
  }
);

export const ChallengeBookshelf: React.FC<ChallengeBookshelfProps> = ({
  allDays,
  activeDayNumber,
  todayDayNumber,
  activeSection,
  dayStatuses,
  listeningDoneDays,
  readingDoneDays,
  onSelectDay,
  onSelectSection,
  onToggleDayCompleted,
  onScrollToWorkspace
}) => {
  const maxDay = allDays.length || 60;
  const totalWeeks = Math.max(1, Math.ceil(maxDay / 7));

  const findDayIndex = useCallback(
    (dayNum: number) => {
      const idx = allDays.findIndex((d) => d.day === dayNum);
      return idx >= 0 ? idx : 0;
    },
    [allDays]
  );

  const initialTodayIdx = findDayIndex(todayDayNumber);

  // Zoom state (0 = Near, 1 = Mid, 2 = Far — never persisted)
  const [zoomLevel, setZoomLevel] = useState<ZoomLevel>(0);
  const zoomLevelRef = useRef<ZoomLevel>(0);
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(() => isShelfSfxEnabled());

  // Roving tabindex index (only ONE spine has tabIndex=0 — updated via DOM ref)
  const rovingIndexRef = useRef<number>(initialTodayIdx);

  // Portal & discrete states (NEVER mutated per rAF frame)
  const [openBook, setOpenBook] = useState<OpenBookSnapshot | null>(null);
  const [hiddenSpineDay, setHiddenSpineDay] = useState<number | null>(null);
  const [justStampedDay, setJustStampedDay] = useState<number | null>(null);

  const allDaysRef = useRef<ChallengeDay[]>(allDays);
  allDaysRef.current = allDays;

  const shellRef = useRef<HTMLDivElement | null>(null);
  const caseRef = useRef<HTMLDivElement | null>(null);
  const wallZoomRef = useRef<HTMLDivElement | null>(null);
  const wallRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const zoomLayerRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const leftCueRef = useRef<HTMLDivElement | null>(null);
  const rightCueRef = useRef<HTMLDivElement | null>(null);
  const farTooltipRef = useRef<HTMLDivElement | null>(null);
  const hoveredSpineElRef = useRef<HTMLButtonElement | null>(null);

  const headingSpanRef = useRef<HTMLSpanElement | null>(null);
  const weekSelectRef = useRef<HTMLSelectElement | null>(null);
  const liveRegionRef = useRef<HTMLSpanElement | null>(null);
  const zoomLiveRef = useRef<HTMLSpanElement | null>(null);

  const spineRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const originSpineElRef = useRef<HTMLButtonElement | null>(null);

  const backdropRef = useRef<HTMLDivElement | null>(null);
  const deskShadowRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const bookRef = useRef<HTMLDivElement | null>(null);
  const coverRef = useRef<HTMLDivElement | null>(null);
  const coverSheenRef = useRef<HTMLDivElement | null>(null);
  const coverShadeRef = useRef<HTMLDivElement | null>(null);
  const stampRef = useRef<HTMLDivElement | null>(null);

  // Unified State Machine & Single Track Position / Anchor Refs
  const modeRef = useRef<ShelfMode>('idle');
  const posRef = useRef<number>(0); // logical clamped [0, maxPos] for getAnchor()
  const visualPosRef = useRef<number>(0); // displayed track offset (may include ±RUBBER_MAX_PX overscroll)
  const anchorIndexRef = useRef<number>(initialTodayIdx);
  const anchorRelRatioRef = useRef<number>(0.5);
  const currentCenterWeekRef = useRef<number>(
    Math.min(totalWeeks, Math.max(1, Math.floor((todayDayNumber - 1) / 7) + 1))
  );
  const initialCenteredRef = useRef<boolean>(false);
  const dirtyLayoutWhileOpenRef = useRef<boolean>(false);

  const layoutCacheRef = useRef<CachedShelfLayout>({
    viewportWidth: 960,
    totalTrackWidth: 960,
    maxPos: 0,
    spineWidth: 92,
    gapPx: 9,
    dividerWidth: 22,
    trackPad: 16,
    spineCenters: [],
    spineWidths: []
  });

  // Single rAF loop state
  const shelfRafRef = useRef<number>(0);
  const lastTickTimeRef = useRef<number>(0);
  const trackWillChangeActiveRef = useRef<boolean>(false);

  // Programmatic smooth scroll state (runs under 'idle' as lowest priority)
  const progScrollRef = useRef<{
    active: boolean;
    fromPos: number;
    toPos: number;
    elapsedMs: number;
    durationMs: number;
    announceWeek: boolean;
    onComplete?: () => void;
  }>({
    active: false,
    fromPos: 0,
    toPos: 0,
    elapsedMs: 0,
    durationMs: PROGRAMMATIC_SCROLL_MS,
    announceWeek: false
  });

  // Drag, inertia & damped spring sub-branch inside 'inertia' (no extra ShelfMode!)
  const dragInfoRef = useRef<{
    active: boolean;
    pointerId: number;
    pointerType: string;
    startX: number;
    startY: number;
    startPos: number;
    targetPos: number;
    moved: boolean;
    captured: boolean;
    samples: { x: number; t: number }[];
  }>({
    active: false,
    pointerId: -1,
    pointerType: 'mouse',
    startX: 0,
    startY: 0,
    startPos: 0,
    targetPos: 0,
    moved: false,
    captured: false,
    samples: []
  });
  const suppressNextClickRef = useRef<boolean>(false);
  const suppressClickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inertiaVelRef = useRef<number>(0);
  const springStateRef = useRef<{
    active: boolean;
    boundary: number;
    x: number;
    v: number;
    crossings: number;
  }>({
    active: false,
    boundary: 0,
    x: 0,
    v: 0,
    crossings: 0
  });

  // Edge auto-scroll refs (viewport rect ONLY read in pointermove, never in rAF)
  const pointerViewportRectRef = useRef<{ left: number; width: number }>({ left: 0, width: 960 });
  const edgeStateRef = useRef<{
    inShelf: boolean;
    side: -1 | 0 | 1;
    depth: number;
    dwellTimer: ReturnType<typeof setTimeout> | null;
    speed: number;
    stopping: boolean;
    stopStartSpeed: number;
    stopElapsedMs: number;
  }>({
    inShelf: false,
    side: 0,
    depth: 0,
    dwellTimer: null,
    speed: 0,
    stopping: false,
    stopStartSpeed: 0,
    stopElapsedMs: 0
  });

  // Spatial zoom state driven inside the single tickShelfRaf controller (60Hz wall-clock, 0 extra loops)
  const pendingZoomTransitionRef = useRef<{
    anchorIdx: number;
    screenOffsetX: number;
    oldSpineW: number;
    fromZoom: ZoomLevel;
    toZoom: ZoomLevel;
  } | null>(null);
  const zoomRafStateRef = useRef<{
    active: boolean;
    startMs: number;
    startTrackScale: number;
    startWallScale: number;
  }>({
    active: false,
    startMs: 0,
    startTrackScale: 1,
    startWallScale: 1
  });

  // Book overlay WAAPI animations
  const bookAnimsRef = useRef<Animation[]>([]);
  const autoCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const weekOptions = useMemo(() => {
    const list: { week: number; startDay: number; endDay: number }[] = [];
    for (let w = 1; w <= totalWeeks; w++) {
      const startDay = (w - 1) * 7 + 1;
      const endDay = Math.min(maxDay, startDay + 6);
      list.push({ week: w, startDay, endDay });
    }
    return list;
  }, [totalWeeks, maxDay]);

  const setEdgeCueActive = useCallback((side: -1 | 0 | 1) => {
    if (leftCueRef.current) {
      leftCueRef.current.classList.toggle('is-active', side === -1);
    }
    if (rightCueRef.current) {
      rightCueRef.current.classList.toggle('is-active', side === 1);
    }
  }, []);

  const setTrackWillChange = useCallback((active: boolean) => {
    if (trackWillChangeActiveRef.current === active) return;
    trackWillChangeActiveRef.current = active;
    if (trackRef.current) {
      trackRef.current.style.willChange = active ? 'transform' : '';
    }
    if (wallRef.current) {
      wallRef.current.style.willChange = active ? 'transform' : '';
    }
  }, []);

  const syncHoverMotionLock = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const m = modeRef.current;
    const locked =
      m === 'dragging' ||
      m === 'edge' ||
      m === 'opening' ||
      m === 'opened' ||
      m === 'closing' ||
      (m === 'inertia' && (springStateRef.current.active || Math.abs(inertiaVelRef.current) > 100));
    if (vp.classList.contains('is-motion-locked') !== locked) {
      vp.classList.toggle('is-motion-locked', locked);
    }
    if (locked && hoveredSpineElRef.current) {
      hoveredSpineElRef.current.style.willChange = '';
      hoveredSpineElRef.current = null;
    }
  }, []);

  const setShellInert = useCallback((inert: boolean) => {
    const el = shellRef.current as (HTMLDivElement & { inert?: boolean }) | null;
    if (!el) return;
    el.inert = inert;
    if (inert) el.setAttribute('inert', '');
    else el.removeAttribute('inert');
  }, []);

  const showFarTooltip = useCallback((text: string, x: number, y: number) => {
    const el = farTooltipRef.current;
    if (!el) return;
    el.textContent = text;
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate3d(-50%, -100%, 0)`;
    el.classList.add('is-visible');
  }, []);

  const hideFarTooltip = useCallback(() => {
    farTooltipRef.current?.classList.remove('is-visible');
  }, []);

  const updateRovingTabIndex = useCallback((nextIdx: number) => {
    const days = allDaysRef.current;
    if (!days.length) return;
    const clamped = clamp(nextIdx, 0, days.length - 1);
    const prevIdx = rovingIndexRef.current;
    if (prevIdx !== clamped) {
      const prevDay = days[prevIdx]?.day;
      if (prevDay !== undefined) {
        const prevBtn = spineRefs.current.get(prevDay);
        if (prevBtn) prevBtn.tabIndex = -1;
      }
    }
    rovingIndexRef.current = clamped;
    const nextDay = days[clamped]?.day;
    if (nextDay !== undefined) {
      const nextBtn = spineRefs.current.get(nextDay);
      if (nextBtn) nextBtn.tabIndex = 0;
    }
  }, []);

  // =========================================================================
  // SUPPLEMENT A: SHARED ANCHOR & SINGLE TRACK + WALL PARALLAX WRITER
  // =========================================================================
  const getAnchor = useCallback((): number => {
    const { viewportWidth, spineCenters } = layoutCacheRef.current;
    const count = spineCenters.length;
    if (count === 0) return 0;
    const viewCenterInTrack = posRef.current + viewportWidth * 0.5;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < count; i++) {
      const dist = Math.abs(spineCenters[i] - viewCenterInTrack);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    anchorIndexRef.current = bestIdx;
    return bestIdx;
  }, []);

  const syncCenterWeekDom = useCallback(
    (announcePolite = false) => {
      const idx = getAnchor();
      const dayItem = allDaysRef.current[idx];
      if (!dayItem) return;
      const w = Math.min(totalWeeks, Math.max(1, Math.floor((dayItem.day - 1) / 7) + 1));
      if (w !== currentCenterWeekRef.current) {
        if (
          modeRef.current === 'dragging' ||
          modeRef.current === 'inertia' ||
          modeRef.current === 'edge'
        ) {
          playWeekTick(Math.min(1, Math.abs(inertiaVelRef.current) / 1800 + 0.35));
        }
        currentCenterWeekRef.current = w;
        const startDay = (w - 1) * 7 + 1;
        const endDay = Math.min(maxDay, startDay + 6);
        const text = `Lịch Trình Xuất Bản — Tuần ${w} (KỲ #${pad2(startDay)} - KỲ #${pad2(endDay)})`;
        if (headingSpanRef.current) {
          headingSpanRef.current.textContent = text;
        }
        if (weekSelectRef.current) {
          weekSelectRef.current.value = String(w);
        }
        if (announcePolite && liveRegionRef.current) {
          liveRegionRef.current.textContent = text;
        }
      } else if (announcePolite && liveRegionRef.current && headingSpanRef.current) {
        liveRegionRef.current.textContent = headingSpanRef.current.textContent || '';
      }
    },
    [getAnchor, maxDay, totalWeeks]
  );

  // THE SINGLE WRITER THAT EVER MUTATES trackRef.current.style.transform (+ synchronous wall parallax)
  const writeTrackTransform = useCallback(
    (rawPos: number, announcePolite = false, preserveAnchorRatio = false, allowOverscroll = false) => {
      const { maxPos, spineCenters, viewportWidth } = layoutCacheRef.current;
      const reduced = isReducedMotionPreferred();
      const clampedLogical = clamp(rawPos, 0, maxPos);
      const visualPos =
        allowOverscroll && !reduced
          ? clamp(rawPos, -RUBBER_MAX_PX, maxPos + RUBBER_MAX_PX)
          : clampedLogical;

      posRef.current = clampedLogical;
      visualPosRef.current = visualPos;

      const track = trackRef.current;
      if (track) {
        track.style.transform = `translate3d(${-visualPos.toFixed(2)}px, 0px, 0px)`;
      }
      const wall = wallRef.current;
      if (wall) {
        wall.style.transform = reduced
          ? 'translate3d(0px, 0px, 0px)'
          : `translate3d(${(-visualPos * WALL_PARALLAX).toFixed(2)}px, 0px, 0px)`;
      }

      syncCenterWeekDom(announcePolite);
      if (!preserveAnchorRatio && spineCenters.length > 0) {
        const idx = anchorIndexRef.current;
        anchorRelRatioRef.current =
          ((spineCenters[idx] ?? 0) - clampedLogical) / Math.max(1, viewportWidth);
      }
    },
    [syncCenterWeekDom]
  );

  // =========================================================================
  // CACHED ARITHMETIC + DOM LAYOUT MEASUREMENT (MOUNT, RESIZE, ZOOM ONLY)
  // =========================================================================
  const rebuildLayoutCache = useCallback((zoom: ZoomLevel): CachedShelfLayout => {
    const vp = viewportRef.current;
    // Read layout ONCE BEFORE writing any CSS custom properties (0 forced reflow!)
    const vpRect = vp ? vp.getBoundingClientRect() : null;
    const vw = vpRect && vpRect.width > 0 ? vpRect.width : vp ? vp.clientWidth || 960 : 960;
    if (vpRect) {
      pointerViewportRectRef.current = { left: vpRect.left, width: vw };
    }
    const metrics = computeZoomMetrics(vw, zoom);
    const { spineWidth, gapPx, dividerWidth, trackPad } = metrics;

    const days = allDaysRef.current;
    const spineCenters = new Array<number>(days.length);
    const spineWidths = new Array<number>(days.length);

    let cursorX = trackPad;
    for (let i = 0; i < days.length; i++) {
      if (i > 0 && i % 7 === 0) {
        cursorX += dividerWidth + gapPx;
      }
      spineCenters[i] = cursorX + spineWidth * 0.5;
      spineWidths[i] = spineWidth;
      cursorX += spineWidth + (i < days.length - 1 ? gapPx : 0);
    }
    const totalTrackWidth = cursorX + trackPad;
    const maxPos = Math.max(0, totalTrackWidth - vw);

    if (vp) {
      const heightRatio = ZOOM_HEIGHT_RATIOS[zoom];
      const maxRowH = Math.round(216 * heightRatio);
      const divH = Math.round(152 * heightRatio);
      vp.style.setProperty('--cbs-spine-w', `${spineWidth}px`);
      vp.style.setProperty('--cbs-h-scale', String(heightRatio));
      vp.style.setProperty('--cbs-row-min-h', `${maxRowH}px`);
      vp.style.setProperty('--cbs-track-pad', `${trackPad}px`);
      vp.style.setProperty('--cbs-gap', `${gapPx}px`);
      vp.style.setProperty('--cbs-divider-w', `${dividerWidth}px`);
      vp.style.setProperty('--cbs-divider-h', `${divH}px`);
    }

    const nextCache: CachedShelfLayout = {
      viewportWidth: vw,
      totalTrackWidth,
      maxPos,
      spineWidth,
      gapPx,
      dividerWidth,
      trackPad,
      spineCenters,
      spineWidths
    };
    layoutCacheRef.current = nextCache;
    return nextCache;
  }, []);

  // =========================================================================
  // SUPPLEMENT B: UNIFIED STATE MACHINE & SINGLE rAF CONTROLLER
  // =========================================================================
  const clearEdgeDwellTimer = useCallback(() => {
    if (edgeStateRef.current.dwellTimer) {
      clearTimeout(edgeStateRef.current.dwellTimer);
      edgeStateRef.current.dwellTimer = null;
    }
  }, []);

  const stopShelfRaf = useCallback(() => {
    if (shelfRafRef.current !== 0) {
      cancelAnimationFrame(shelfRafRef.current);
      shelfRafRef.current = 0;
    }
    setTrackWillChange(false);
  }, [setTrackWillChange]);

  const finishZoomImmediately = useCallback(() => {
    zoomRafStateRef.current.active = false;
    if (zoomLayerRef.current) {
      zoomLayerRef.current.style.transform = '';
      zoomLayerRef.current.style.willChange = '';
    }
    if (wallZoomRef.current) {
      wallZoomRef.current.style.transform = '';
      wallZoomRef.current.style.willChange = '';
    }
    if (modeRef.current === 'zooming') {
      modeRef.current = 'idle';
    }
  }, []);

  const transition = useCallback(
    (to: ShelfMode) => {
      const prev = modeRef.current;
      if (prev === to && to !== 'idle') {
        syncHoverMotionLock();
        return;
      }

      if (prev === 'zooming' && to !== 'zooming') {
        finishZoomImmediately();
      }
      if (prev === 'edge' && to !== 'edge') {
        clearEdgeDwellTimer();
        edgeStateRef.current.speed = 0;
        edgeStateRef.current.stopping = false;
        setEdgeCueActive(0);
      }
      if (prev === 'inertia' && to !== 'inertia') {
        inertiaVelRef.current = 0;
        springStateRef.current.active = false;
        // Ensure visual position is clamped cleanly if exiting overscroll early
        if (Math.abs(visualPosRef.current - posRef.current) > 0.05 && to !== 'dragging') {
          writeTrackTransform(posRef.current, false, false, false);
        }
      }
      if (prev === 'dragging' && to !== 'dragging') {
        viewportRef.current?.classList.remove('is-dragging');
      }
      if (to !== 'idle') {
        progScrollRef.current.active = false;
        progScrollRef.current.onComplete = undefined;
      }

      modeRef.current = to;
      syncHoverMotionLock();

      const bookLocked = to === 'opening' || to === 'opened' || to === 'closing';
      setShellInert(bookLocked);

      if (bookLocked) {
        clearEdgeDwellTimer();
        inertiaVelRef.current = 0;
        springStateRef.current.active = false;
        edgeStateRef.current.speed = 0;
        edgeStateRef.current.stopping = false;
        setEdgeCueActive(0);
        stopShelfRaf();
      }
    },
    [
      clearEdgeDwellTimer,
      finishZoomImmediately,
      setEdgeCueActive,
      setShellInert,
      stopShelfRaf,
      syncHoverMotionLock,
      writeTrackTransform
    ]
  );

  const tickShelfRaf = useCallback(
    (now: number) => {
      shelfRafRef.current = 0;
      if (typeof document !== 'undefined' && document.hidden) {
        return;
      }

      const dt = clamp((now - lastTickTimeRef.current) / 1000 || 0.016, 0.001, MAX_DT_SEC);
      lastTickTimeRef.current = now;

      const mode = modeRef.current;
      const { maxPos } = layoutCacheRef.current;
      let keepRunning = false;

      if (mode === 'zooming' && zoomRafStateRef.current.active) {
        const zs = zoomRafStateRef.current;
        const u = clamp((now - zs.startMs) / ZOOM_MS, 0, 1);
        const e = evalCubicBezier(0.2, 0.8, 0.2, 1, u);
        const curTrackScale = zs.startTrackScale + (1 - zs.startTrackScale) * e;
        const curWallScale = zs.startWallScale + (1 - zs.startWallScale) * e;

        if (zoomLayerRef.current) {
          zoomLayerRef.current.style.transform = `scale3d(${curTrackScale.toFixed(4)}, ${curTrackScale.toFixed(4)}, 1)`;
        }
        if (wallZoomRef.current) {
          wallZoomRef.current.style.transform = `scale3d(${curWallScale.toFixed(4)}, ${curWallScale.toFixed(4)}, 1)`;
        }

        if (u >= 1) {
          finishZoomImmediately();
        } else {
          keepRunning = true;
        }
      } else if (mode === 'dragging') {
        writeTrackTransform(dragInfoRef.current.targetPos, false, false, true);
        keepRunning = dragInfoRef.current.active;
      } else if (mode === 'edge') {
        const es = edgeStateRef.current;
        if (es.stopping) {
          es.stopElapsedMs += dt * 1000;
          const u = clamp(es.stopElapsedMs / EDGE_STOP_MS, 0, 1);
          es.speed = es.stopStartSpeed * (1 - u);
          const nextPos = clamp(posRef.current + es.side * es.speed * dt, 0, maxPos);
          writeTrackTransform(nextPos, false, false, false);
          if (
            u >= 1 ||
            es.speed < 4 ||
            (es.side < 0 && nextPos <= 0) ||
            (es.side > 0 && nextPos >= maxPos)
          ) {
            es.speed = 0;
            es.stopping = false;
            transition('idle');
          } else {
            keepRunning = true;
          }
        } else if (es.side !== 0) {
          const targetSpeed = EDGE_MAX_SPEED * (0.22 + 0.78 * es.depth * es.depth);
          const rampStep = (EDGE_MAX_SPEED / (EDGE_RAMP_MS / 1000)) * dt;
          if (es.speed < targetSpeed) {
            es.speed = Math.min(targetSpeed, es.speed + rampStep);
          } else {
            es.speed = Math.max(targetSpeed, es.speed - rampStep);
          }
          const nextPos = clamp(posRef.current + es.side * es.speed * dt, 0, maxPos);
          writeTrackTransform(nextPos, false, false, false);
          if ((es.side < 0 && nextPos <= 0) || (es.side > 0 && nextPos >= maxPos)) {
            es.speed = 0;
            setEdgeCueActive(0);
            transition('idle');
          } else {
            keepRunning = true;
          }
        } else {
          transition('idle');
        }
      } else if (mode === 'inertia') {
        // Sub-branch 1: Damped spring return from rubber-band overscroll
        if (springStateRef.current.active) {
          const sp = springStateRef.current;
          const c = 2 * SPRING_DAMPING_RATIO * Math.sqrt(SPRING_STIFFNESS);
          const h = dt * 0.5;
          for (let step = 0; step < 2; step++) {
            const prevX = sp.x;
            const acc = -SPRING_STIFFNESS * sp.x - c * sp.v;
            sp.v += acc * h;
            sp.x = clamp(sp.x + sp.v * h, -RUBBER_MAX_PX, RUBBER_MAX_PX);
            if ((prevX < 0 && sp.x > 0) || (prevX > 0 && sp.x < 0)) {
              sp.crossings += 1;
            }
          }

          if (sp.crossings > 1 || (Math.abs(sp.x) < 0.35 && Math.abs(sp.v) < 6)) {
            sp.active = false;
            sp.x = 0;
            sp.v = 0;
            inertiaVelRef.current = 0;
            writeTrackTransform(sp.boundary, false, false, false);
            transition('idle');
          } else {
            writeTrackTransform(sp.boundary + sp.x, false, false, true);
            keepRunning = true;
          }
        } else {
          // Sub-branch 2: Exponential inertia decay inside [0, maxPos]
          const decay = Math.exp((-dt * 1000) / INERTIA_TAU_MS);
          inertiaVelRef.current *= decay;
          const candidate = visualPosRef.current + inertiaVelRef.current * dt;

          if ((candidate < 0 || candidate > maxPos) && !isReducedMotionPreferred()) {
            const boundary = candidate < 0 ? 0 : maxPos;
            springStateRef.current = {
              active: true,
              boundary,
              x: clamp((candidate - boundary) * RUBBER_RESISTANCE, -RUBBER_MAX_PX, RUBBER_MAX_PX),
              v: clamp(inertiaVelRef.current * RUBBER_RESISTANCE, -900, 900),
              crossings: 0
            };
            writeTrackTransform(boundary + springStateRef.current.x, false, false, true);
            syncHoverMotionLock();
            keepRunning = true;
          } else {
            const nextPos = clamp(candidate, 0, maxPos);
            writeTrackTransform(nextPos, false, false, false);
            syncHoverMotionLock();
            if (Math.abs(inertiaVelRef.current) < INERTIA_STOP_VEL || nextPos !== candidate) {
              inertiaVelRef.current = 0;
              transition('idle');
            } else {
              keepRunning = true;
            }
          }
        }
      } else if (mode === 'idle' && progScrollRef.current.active) {
        const ps = progScrollRef.current;
        ps.elapsedMs += dt * 1000;
        const u = clamp(ps.elapsedMs / ps.durationMs, 0, 1);
        const e = easeInOutCubic(u);
        const nextPos = ps.fromPos + (ps.toPos - ps.fromPos) * e;
        writeTrackTransform(nextPos, u >= 1 && ps.announceWeek, false, false);
        if (u >= 1) {
          ps.active = false;
          const doneCb = ps.onComplete;
          ps.onComplete = undefined;
          doneCb?.();
        } else {
          keepRunning = true;
        }
      }

      if (keepRunning && (typeof document === 'undefined' || !document.hidden)) {
        if (mode !== 'zooming') setTrackWillChange(true);
        shelfRafRef.current = requestAnimationFrame(tickShelfRaf);
      } else {
        setTrackWillChange(false);
      }
    },
    [
      finishZoomImmediately,
      setEdgeCueActive,
      setTrackWillChange,
      syncHoverMotionLock,
      transition,
      writeTrackTransform
    ]
  );

  const wakeShelfRaf = useCallback(() => {
    if (typeof window === 'undefined' || (typeof document !== 'undefined' && document.hidden)) return;
    if (shelfRafRef.current !== 0) return;
    lastTickTimeRef.current = performance.now();
    if (modeRef.current !== 'zooming') {
      setTrackWillChange(true);
    }
    shelfRafRef.current = requestAnimationFrame(tickShelfRaf);
  }, [setTrackWillChange, tickShelfRaf]);

  // Shared programmatic scroll helper used by week select, Back to today, and keyboard focus
  const scrollToIndex = useCallback(
    (
      dayIdx: number,
      opts?: {
        durationMs?: number;
        announceWeek?: boolean;
        targetPosOverride?: number;
        onComplete?: () => void;
      }
    ) => {
      const m = modeRef.current;
      if (m === 'opening' || m === 'opened' || m === 'closing' || m === 'dragging') {
        return;
      }
      if (m === 'edge' && !edgeStateRef.current.stopping && edgeStateRef.current.inShelf) {
        return;
      }
      if (m === 'zooming') {
        finishZoomImmediately();
      }
      if (m === 'inertia' || m === 'edge') {
        transition('idle');
      }

      const { spineCenters, viewportWidth, maxPos } = layoutCacheRef.current;
      if (spineCenters.length === 0) return;
      const safeIdx = clamp(dayIdx, 0, spineCenters.length - 1);
      const desiredPos =
        opts?.targetPosOverride !== undefined
          ? clamp(opts.targetPosOverride, 0, maxPos)
          : clamp(spineCenters[safeIdx] - viewportWidth * 0.5, 0, maxPos);

      const durationMs = opts?.durationMs ?? PROGRAMMATIC_SCROLL_MS;
      const announceWeek = Boolean(opts?.announceWeek);

      if (isReducedMotionPreferred() || durationMs <= 0 || Math.abs(desiredPos - posRef.current) < 0.5) {
        progScrollRef.current.active = false;
        writeTrackTransform(desiredPos, announceWeek, false, false);
        opts?.onComplete?.();
        return;
      }

      progScrollRef.current = {
        active: true,
        fromPos: posRef.current,
        toPos: desiredPos,
        elapsedMs: 0,
        durationMs,
        announceWeek,
        onComplete: opts?.onComplete
      };
      wakeShelfRaf();
    },
    [finishZoomImmediately, transition, wakeShelfRaf, writeTrackTransform]
  );

  // =========================================================================
  // INITIAL MOUNT, SPATIAL ZOOM ANCHOR PRESERVATION, RESIZE & VISIBILITYCHANGE
  // =========================================================================
  useLayoutEffect(() => {
    const cache = rebuildLayoutCache(zoomLevel);
    zoomLevelRef.current = zoomLevel;

    if (!initialCenteredRef.current) {
      initialCenteredRef.current = true;
      if (viewportRef.current) {
        viewportRef.current.dataset.detailZoom = String(zoomLevel);
      }
      const startIdx = findDayIndex(todayDayNumber);
      anchorIndexRef.current = startIdx;
      const startPos = clamp(
        (cache.spineCenters[startIdx] ?? 0) - cache.viewportWidth * 0.5,
        0,
        cache.maxPos
      );
      writeTrackTransform(startPos, false, false, false);
      return;
    }

    const pending = pendingZoomTransitionRef.current;
    if (pending) {
      pendingZoomTransitionRef.current = null;
      const nextCenter = cache.spineCenters[pending.anchorIdx] ?? 0;
      const anchoredPos = clamp(nextCenter - pending.screenOffsetX, 0, cache.maxPos);
      writeTrackTransform(anchoredPos, false, false, false);

      // Keep focused spine inside viewport if zoom shifted bounds
      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl?.classList.contains('cbs-spine')) {
        const fDay = Number(activeEl.dataset.day);
        const fIdx = allDaysRef.current.findIndex((x) => x.day === fDay);
        if (fIdx >= 0) {
          const leftInVp = cache.spineCenters[fIdx] - cache.spineWidths[fIdx] * 0.5 - posRef.current;
          const rightInVp = cache.spineCenters[fIdx] + cache.spineWidths[fIdx] * 0.5 - posRef.current;
          if (leftInVp < 6 || rightInVp > cache.viewportWidth - 6) {
            const adj = clamp(cache.spineCenters[fIdx] - cache.viewportWidth * 0.5, 0, cache.maxPos);
            writeTrackTransform(adj, false, false, false);
          }
        }
      }

      const zLayer = zoomLayerRef.current;
      const wZoom = wallZoomRef.current;
      const vp = viewportRef.current;
      const r = cache.spineWidth / Math.max(1, pending.oldSpineW);

      if (vp) {
        vp.dataset.detailZoom = String(pending.toZoom);
      }

      if (zLayer && wZoom && !isReducedMotionPreferred() && Math.abs(r - 1) > 0.02) {
        const originX = (cache.spineCenters[pending.anchorIdx] ?? 0) - posRef.current;
        // Budget threshold simplification: cap spatial scale delta to ±12% so Blink stays in its 1x glyph raster bucket (0 mid-zoom re-raster stalls)
        const cappedDelta = clamp(1 / r - 1, -0.12, 0.12);
        const startTrackScale = 1 + cappedDelta;
        const startWallScale = 1 + cappedDelta * WALL_ZOOM_FACTOR;

        zLayer.style.willChange = 'transform';
        zLayer.style.transformOrigin = `${originX.toFixed(2)}px 100%`;
        zLayer.style.transform = `scale3d(${startTrackScale.toFixed(4)}, ${startTrackScale.toFixed(4)}, 1)`;

        wZoom.style.willChange = 'transform';
        wZoom.style.transformOrigin = `${originX.toFixed(2)}px 100%`;
        wZoom.style.transform = `scale3d(${startWallScale.toFixed(4)}, ${startWallScale.toFixed(4)}, 1)`;

        zoomRafStateRef.current = {
          active: true,
          startMs: performance.now(),
          startTrackScale,
          startWallScale
        };
        wakeShelfRaf();
      } else {
        finishZoomImmediately();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoomLevel, allDays.length]);

  const changeZoom = useCallback(
    (nextZoom: ZoomLevel) => {
      const clampedZoom = clamp(nextZoom, 0, 2) as ZoomLevel;
      if (clampedZoom === zoomLevelRef.current) return;
      playZoomStep(clampedZoom < zoomLevelRef.current ? 'in' : 'out');
      const m = modeRef.current;
      if (m === 'opening' || m === 'opened' || m === 'closing') return;

      if (m === 'dragging') {
        dragInfoRef.current.active = false;
        viewportRef.current?.classList.remove('is-dragging');
      }
      if (m === 'zooming') {
        finishZoomImmediately();
      }
      transition('zooming');
      stopShelfRaf();

      const anchorIdx = getAnchor();
      const oldCache = layoutCacheRef.current;
      const oldCenter = oldCache.spineCenters[anchorIdx] ?? posRef.current + oldCache.viewportWidth * 0.5;
      const screenOffsetX = oldCenter - posRef.current;

      pendingZoomTransitionRef.current = {
        anchorIdx,
        screenOffsetX,
        oldSpineW: oldCache.spineWidth,
        fromZoom: zoomLevelRef.current,
        toZoom: clampedZoom
      };
      hideFarTooltip();
      setZoomLevel(clampedZoom);
      if (zoomLiveRef.current) {
        zoomLiveRef.current.textContent = ZOOM_LABELS[clampedZoom];
      }
    },
    [finishZoomImmediately, getAnchor, hideFarTooltip, stopShelfRaf, transition]
  );

  // ResizeObserver coalesced by rAF + visibilitychange listener
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;

    let resizeRaf = 0;
    const handleCoalescedResize = () => {
      const m = modeRef.current;
      if (m === 'opening' || m === 'closing') {
        dirtyLayoutWhileOpenRef.current = true;
        return;
      }
      if (m === 'opened') {
        dirtyLayoutWhileOpenRef.current = true;
        setOpenBook((prev) => {
          if (!prev) return null;
          const geo = computeBookGeometry(prev.originRect);
          const halfT = (geo.T / 2).toFixed(2);
          const targetStageX = geo.isNarrow ? 0 : geo.W / 2;
          if (stageRef.current) {
            stageRef.current.style.transform = `translate3d(${targetStageX}px, 0px, 0px)`;
          }
          if (coverRef.current) {
            coverRef.current.style.transform = `translateZ(${halfT}px) rotateY(-176deg)`;
          }
          if (deskShadowRef.current) {
            deskShadowRef.current.style.transform = `translate3d(0px, ${Math.round(geo.H * 0.44)}px, 0px) scale3d(1, 1, 1)`;
          }
          return { ...prev, ...geo };
        });
        return;
      }

      const anchorIdx = anchorIndexRef.current;
      const relRatio = anchorRelRatioRef.current;

      const nextCache = rebuildLayoutCache(zoomLevelRef.current);
      if (m === 'dragging' && dragInfoRef.current.active) {
        dragInfoRef.current.targetPos = clamp(dragInfoRef.current.targetPos, 0, nextCache.maxPos);
        writeTrackTransform(dragInfoRef.current.targetPos, false, false, false);
      } else {
        const nextCenter = nextCache.spineCenters[anchorIdx] ?? 0;
        const nextPos = clamp(nextCenter - relRatio * nextCache.viewportWidth, 0, nextCache.maxPos);
        writeTrackTransform(nextPos, false, true, false);
      }
    };

    let lastObservedVpWidth = vp.clientWidth || Math.round(vp.getBoundingClientRect().width);
    const ro = new ResizeObserver(() => {
      const curW = vp.clientWidth || Math.round(vp.getBoundingClientRect().width);
      if (Math.abs(curW - lastObservedVpWidth) < 0.5) return;
      lastObservedVpWidth = curW;

      const m = modeRef.current;
      if (m !== 'opening' && m !== 'opened' && m !== 'closing') {
        if (m === 'inertia' || m === 'edge' || m === 'zooming') {
          transition('idle');
          stopShelfRaf();
        } else if (m === 'idle' && progScrollRef.current.active) {
          progScrollRef.current.active = false;
          stopShelfRaf();
        }
      }

      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        handleCoalescedResize();
      });
    });
    ro.observe(vp);

    const onVisibilityChange = () => {
      if (document.hidden) {
        const d = dragInfoRef.current;
        if (d.active && d.captured && viewportRef.current) {
          try {
            viewportRef.current.releasePointerCapture(d.pointerId);
          } catch {}
        }
        d.active = false;
        d.captured = false;
        clearEdgeDwellTimer();
        edgeStateRef.current.inShelf = false;
        edgeStateRef.current.side = 0;
        edgeStateRef.current.speed = 0;
        edgeStateRef.current.stopping = false;
        inertiaVelRef.current = 0;
        springStateRef.current.active = false;
        progScrollRef.current.active = false;
        setEdgeCueActive(0);
        stopShelfRaf();
        const m = modeRef.current;
        if (m !== 'opening' && m !== 'opened' && m !== 'closing') {
          transition('idle');
        }
      } else {
        const m = modeRef.current;
        if (m !== 'opening' && m !== 'opened' && m !== 'closing') {
          const oldCache = layoutCacheRef.current;
          const anchorIdx = anchorIndexRef.current;
          const oldCenter = oldCache.spineCenters[anchorIdx] ?? 0;
          const relOffset = oldCenter - posRef.current;
          const nextCache = rebuildLayoutCache(zoomLevelRef.current);
          const nextCenter = nextCache.spineCenters[anchorIdx] ?? 0;
          writeTrackTransform(clamp(nextCenter - relOffset, 0, nextCache.maxPos), false, true, false);
        }
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [
    clearEdgeDwellTimer,
    rebuildLayoutCache,
    setEdgeCueActive,
    stopShelfRaf,
    transition,
    writeTrackTransform
  ]);

  // Non-passive wheel listener on viewport: Ctrl+wheel zooms, deltaX / Shift+wheel pans horizontally
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;

    const onWheel = (e: WheelEvent) => {
      const m = modeRef.current;
      if (m === 'opening' || m === 'opened' || m === 'closing') return;

      if (e.ctrlKey) {
        e.preventDefault();
        if (e.deltaY > 0) {
          changeZoom((zoomLevelRef.current + 1) as ZoomLevel);
        } else if (e.deltaY < 0) {
          changeZoom((zoomLevelRef.current - 1) as ZoomLevel);
        }
        return;
      }

      const horizDelta =
        Math.abs(e.deltaX) > Math.abs(e.deltaY)
          ? e.deltaX
          : e.shiftKey && e.deltaY !== 0
            ? e.deltaY
            : 0;

      if (horizDelta !== 0) {
        e.preventDefault();
        if (m === 'zooming') finishZoomImmediately();
        if (m === 'inertia' || m === 'edge') transition('idle');
        progScrollRef.current.active = false;
        writeTrackTransform(posRef.current + horizDelta, false, false, false);
      }
    };

    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => vp.removeEventListener('wheel', onWheel);
  }, [changeZoom, finishZoomImmediately, transition, writeTrackTransform]);

  // Sync shelf position when activeDayNumber changes externally
  const lastExternalDayRef = useRef<number>(activeDayNumber);
  useEffect(() => {
    if (lastExternalDayRef.current !== activeDayNumber) {
      lastExternalDayRef.current = activeDayNumber;
      const m = modeRef.current;
      if (m === 'idle') {
        const idx = findDayIndex(activeDayNumber);
        updateRovingTabIndex(idx);
        scrollToIndex(idx, { durationMs: PROGRAMMATIC_SCROLL_MS });
      }
    }
  }, [activeDayNumber, findDayIndex, scrollToIndex, updateRovingTabIndex]);

  // =========================================================================
  // POINTER DRAG, RUBBER-BAND, INERTIA & EDGE AUTO-SCROLL HANDLERS
  // =========================================================================
  const beginEdgeStopIfRunning = useCallback(() => {
    clearEdgeDwellTimer();
    const es = edgeStateRef.current;
    es.side = 0;
    es.depth = 0;
    setEdgeCueActive(0);
    if (modeRef.current === 'edge') {
      if (es.speed > 6 && !isReducedMotionPreferred()) {
        es.stopping = true;
        es.stopStartSpeed = es.speed;
        es.stopElapsedMs = 0;
        wakeShelfRaf();
      } else {
        es.speed = 0;
        es.stopping = false;
        transition('idle');
      }
    }
  }, [clearEdgeDwellTimer, setEdgeCueActive, transition, wakeShelfRaf]);

  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const m = modeRef.current;
    if (m === 'opening' || m === 'opened' || m === 'closing') return;

    if (m === 'zooming') {
      finishZoomImmediately();
      stopShelfRaf();
    }

    clearEdgeDwellTimer();
    if (m === 'edge' || m === 'inertia') {
      edgeStateRef.current.speed = 0;
      edgeStateRef.current.stopping = false;
      springStateRef.current.active = false;
      setEdgeCueActive(0);
      transition('idle');
      stopShelfRaf();
    } else if (progScrollRef.current.active) {
      progScrollRef.current.active = false;
      stopShelfRaf();
    }

    const now = performance.now();
    dragInfoRef.current = {
      active: true,
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      startX: e.clientX,
      startY: e.clientY,
      startPos: posRef.current,
      targetPos: posRef.current,
      moved: false,
      captured: false,
      samples: [{ x: e.clientX, t: now }]
    };
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const vp = viewportRef.current;
    if (!vp) return;

    const m = modeRef.current;
    const d = dragInfoRef.current;

    // 1. Active pointer drag handling (with rubber-band resistance past [0, maxPos])
    if (d.active && d.pointerId === e.pointerId) {
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;

      if (!d.moved) {
        if (d.pointerType === 'touch' && Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > DRAG_THRESHOLD_PX) {
          d.active = false;
          return;
        }
        if (Math.abs(dx) >= DRAG_THRESHOLD_PX) {
          d.moved = true;
          suppressNextClickRef.current = true;
          if (suppressClickTimerRef.current) clearTimeout(suppressClickTimerRef.current);
          try {
            vp.setPointerCapture(e.pointerId);
            d.captured = true;
          } catch {}
          vp.classList.add('is-dragging');
          hideFarTooltip();
          transition('dragging');
        } else {
          return;
        }
      }

      const now = performance.now();
      d.samples.push({ x: e.clientX, t: now });
      while (d.samples.length > 2 && now - d.samples[0].t > 120) {
        d.samples.shift();
      }

      const maxPos = layoutCacheRef.current.maxPos;
      const unclamped = d.startPos - dx;
      if (isReducedMotionPreferred()) {
        d.targetPos = clamp(unclamped, 0, maxPos);
      } else if (unclamped < 0) {
        d.targetPos = clamp(unclamped * RUBBER_RESISTANCE, -RUBBER_MAX_PX, 0);
      } else if (unclamped > maxPos) {
        d.targetPos = maxPos + clamp((unclamped - maxPos) * RUBBER_RESISTANCE, 0, RUBBER_MAX_PX);
      } else {
        d.targetPos = unclamped;
      }

      wakeShelfRaf();
      return;
    }

    // 2. Mouse-only edge auto-scroll detection
    if (
      e.pointerType !== 'mouse' ||
      m === 'dragging' ||
      m === 'zooming' ||
      m === 'opening' ||
      m === 'opened' ||
      m === 'closing' ||
      isReducedMotionPreferred() ||
      (typeof document !== 'undefined' && document.hidden)
    ) {
      return;
    }

    const rect = vp.getBoundingClientRect();
    pointerViewportRectRef.current = { left: rect.left, width: rect.width };
    const es = edgeStateRef.current;
    es.inShelf = true;

    const x = e.clientX - rect.left;
    const zoneW = clamp(rect.width * EDGE_ZONE_RATIO, EDGE_ZONE_MIN_PX, EDGE_ZONE_MAX_PX);
    let nextSide: -1 | 0 | 1 = 0;
    let nextDepth = 0;

    if (x >= 0 && x <= zoneW && posRef.current > 0.5) {
      nextSide = -1;
      nextDepth = clamp(1 - x / zoneW, 0, 1);
    } else if (x >= rect.width - zoneW && x <= rect.width && posRef.current < layoutCacheRef.current.maxPos - 0.5) {
      nextSide = 1;
      nextDepth = clamp(1 - (rect.width - x) / zoneW, 0, 1);
    }

    if (nextSide === 0) {
      beginEdgeStopIfRunning();
      return;
    }

    const prevSide = es.side;
    es.side = nextSide;
    es.depth = nextDepth;

    if (modeRef.current === 'edge') {
      es.stopping = false;
      setEdgeCueActive(nextSide);
      wakeShelfRaf();
      return;
    }

    if (prevSide !== nextSide || !es.dwellTimer) {
      clearEdgeDwellTimer();
      es.dwellTimer = setTimeout(() => {
        es.dwellTimer = null;
        const curMode = modeRef.current;
        if (
          !es.inShelf ||
          es.side === 0 ||
          curMode === 'dragging' ||
          curMode === 'zooming' ||
          curMode === 'opening' ||
          curMode === 'opened' ||
          curMode === 'closing' ||
          isReducedMotionPreferred() ||
          (typeof document !== 'undefined' && document.hidden)
        ) {
          return;
        }
        const maxP = layoutCacheRef.current.maxPos;
        if ((es.side < 0 && posRef.current <= 0.5) || (es.side > 0 && posRef.current >= maxP - 0.5)) {
          return;
        }
        es.speed = 0;
        es.stopping = false;
        transition('edge');
        setEdgeCueActive(es.side);
        wakeShelfRaf();
      }, EDGE_DWELL_MS);
    }
  };

  const finishPointerDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragInfoRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;

    const vp = viewportRef.current;
    if (d.captured && vp) {
      try {
        vp.releasePointerCapture(e.pointerId);
      } catch {}
    }
    vp?.classList.remove('is-dragging');
    const wasMoved = d.moved;
    d.active = false;
    d.captured = false;
    d.moved = false;

    if (!wasMoved) {
      return;
    }

    suppressClickTimerRef.current = setTimeout(() => {
      suppressNextClickRef.current = false;
      suppressClickTimerRef.current = null;
    }, 160);

    const now = performance.now();
    d.samples.push({ x: e.clientX, t: now });
    const recent = d.samples.filter((s) => now - s.t <= 110);

    let vel = 0;
    if (recent.length >= 2) {
      const first = recent[0];
      const last = recent[recent.length - 1];
      const dtSec = (last.t - first.t) / 1000;
      if (dtSec > 0.004) {
        vel = -(last.x - first.x) / dtSec;
      }
    }

    const maxPos = layoutCacheRef.current.maxPos;
    const vis = visualPosRef.current;
    const reduced = isReducedMotionPreferred();

    // If released while overscrolled beyond [0, maxPos], return via damped spring inside 'inertia'
    if ((vis < -0.2 || vis > maxPos + 0.2) && !reduced) {
      const boundary = vis < 0 ? 0 : maxPos;
      springStateRef.current = {
        active: true,
        boundary,
        x: vis - boundary,
        v: clamp(vel * RUBBER_RESISTANCE, -900, 900),
        crossings: 0
      };
      inertiaVelRef.current = 0;
      transition('inertia');
      wakeShelfRaf();
      return;
    }

    if (Math.abs(vel) > INERTIA_STOP_VEL && !reduced) {
      springStateRef.current.active = false;
      inertiaVelRef.current = clamp(vel, -3800, 3800);
      transition('inertia');
      wakeShelfRaf();
    } else {
      springStateRef.current.active = false;
      inertiaVelRef.current = 0;
      writeTrackTransform(clamp(vis, 0, maxPos), false, false, false);
      transition('idle');
    }
  };

  const handleViewportPointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') {
      edgeStateRef.current.inShelf = false;
      hideFarTooltip();
      if (!dragInfoRef.current.active) {
        beginEdgeStopIfRunning();
      }
    }
  };

  const handleViewportClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (suppressNextClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressNextClickRef.current = false;
      if (suppressClickTimerRef.current) {
        clearTimeout(suppressClickTimerRef.current);
        suppressClickTimerRef.current = null;
      }
    }
  };

  // =========================================================================
  // 3D BOOK OPEN / CLOSE PORTAL (PRESERVING EXACT FLIP + SHADOW & COVER SHEEN)
  // =========================================================================
  const cancelBookAnimations = useCallback(() => {
    for (const a of bookAnimsRef.current) {
      try {
        a.cancel();
      } catch {}
    }
    bookAnimsRef.current = [];
  }, []);

  const launchFlipOpenForSpine = useCallback(
    (dayData: ChallengeDay, dayIdx: number, el: HTMLButtonElement) => {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const geo = computeBookGeometry(rect);
      const spineColor = SPINE_PALETTE[(dayData.day - 1) % SPINE_PALETTE.length];
      originSpineElRef.current = el;
      updateRovingTabIndex(dayIdx);
      hideFarTooltip();
      playBookPullAndOpen();
      transition('opening');
      setHiddenSpineDay(dayData.day);
      setJustStampedDay(null);
      setOpenBook({
        dayData,
        dayIndex: dayIdx,
        spineColor,
        ...geo
      });
    },
    [hideFarTooltip, transition, updateRovingTabIndex]
  );

  const handleActivateSpineStable = useCallback(
    (dayData: ChallengeDay, dayIdx: number, el: HTMLButtonElement) => {
      if (suppressNextClickRef.current) return;
      const m = modeRef.current;
      if (m === 'opening' || m === 'opened' || m === 'closing') return;
      if (m === 'zooming') {
        finishZoomImmediately();
        stopShelfRaf();
      }
      if (m === 'edge' || m === 'inertia') {
        transition('idle');
        stopShelfRaf();
      }

      const { spineCenters, spineWidths, viewportWidth, maxPos } = layoutCacheRef.current;
      const cx = spineCenters[dayIdx] ?? 0;
      const halfW = (spineWidths[dayIdx] ?? 40) * 0.5;
      const leftInVp = cx - halfW - posRef.current;
      const rightInVp = cx + halfW - posRef.current;
      const edgePad = 8;

      if (leftInVp < edgePad || rightInVp > viewportWidth - edgePad) {
        const targetPos = clamp(
          leftInVp < edgePad ? cx - halfW - edgePad : cx + halfW - (viewportWidth - edgePad),
          0,
          maxPos
        );
        scrollToIndex(dayIdx, {
          durationMs: CLIP_SLIDE_BEFORE_OPEN_MS,
          targetPosOverride: targetPos,
          onComplete: () => {
            const latestEl = spineRefs.current.get(dayData.day) || el;
            launchFlipOpenForSpine(dayData, dayIdx, latestEl);
          }
        });
        return;
      }

      launchFlipOpenForSpine(dayData, dayIdx, el);
    },
    [finishZoomImmediately, launchFlipOpenForSpine, scrollToIndex, stopShelfRaf, transition]
  );

  // Run 3D FLIP open sequence right after portal mounts (exact Phase A FLIP + desk shadow & cover sheen)
  useEffect(() => {
    if (!openBook || modeRef.current !== 'opening') return;
    const backdrop = backdropRef.current;
    const deskShadow = deskShadowRef.current;
    const stage = stageRef.current;
    const book = bookRef.current;
    const cover = coverRef.current;
    const sheen = coverSheenRef.current;
    const shade = coverShadeRef.current;
    if (!backdrop || !stage || !book || !cover) return;

    cancelBookAnimations();

    const { W, H, T, s, dx, dy, isNarrow, dayData } = openBook;
    const reduced = isReducedMotionPreferred();
    const halfT = (T / 2).toFixed(2);
    const targetStageX = isNarrow ? 0 : W / 2;
    const finalShadowY = Math.round(H * 0.44);

    if (reduced || typeof book.animate !== 'function') {
      backdrop.style.opacity = '1';
      if (deskShadow) {
        deskShadow.style.opacity = '0.42';
        deskShadow.style.transform = `translate3d(0px, ${finalShadowY}px, 0px) scale3d(1, 1, 1)`;
      }
      stage.style.transform = `translate3d(${targetStageX}px, 0px, 0px)`;
      book.style.transform = 'translate3d(0px, 0px, 0px) scale3d(1, 1, 1) rotateY(0deg)';
      cover.style.transform = `translateZ(${halfT}px) rotateY(-176deg)`;
      transition('opened');
      requestAnimationFrame(() => {
        startTransition(() => {
          onSelectDay(dayData.day);
        });
      });
      return;
    }

    backdrop.style.willChange = 'opacity';
    stage.style.willChange = 'transform';
    book.style.willChange = 'transform';
    cover.style.willChange = 'transform';
    if (deskShadow) deskShadow.style.willChange = 'transform, opacity';
    if (sheen) sheen.style.willChange = 'transform, opacity';
    if (shade) shade.style.willChange = 'opacity';

    stage.style.transform = 'translate3d(0px, 0px, 0px)';
    cover.style.transform = `translateZ(${halfT}px) rotateY(0deg)`;

    const sPull = (s + (1 - s) * 0.22).toFixed(4);
    const shScale0X = Math.max(0.16, s * 0.48).toFixed(3);
    const shScale0Y = Math.max(0.16, s * 0.34).toFixed(3);

    const anims: Animation[] = [];

    anims.push(
      backdrop.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 420,
        easing: 'ease-out',
        fill: 'forwards'
      })
    );

    if (deskShadow) {
      anims.push(
        deskShadow.animate(
          [
            {
              offset: 0,
              opacity: 0.12,
              transform: `translate3d(${dx.toFixed(2)}px, ${(dy + 22).toFixed(2)}px, 0px) scale3d(${shScale0X}, ${shScale0Y}, 1)`
            },
            {
              offset: 0.55,
              opacity: 0.3,
              transform: `translate3d(${(dx * 0.25).toFixed(2)}px, ${finalShadowY}px, 0px) scale3d(0.76, 0.85, 1)`
            },
            {
              offset: 1,
              opacity: 0.44,
              transform: `translate3d(0px, ${finalShadowY}px, 0px) scale3d(1, 1, 1)`
            }
          ],
          {
            duration: 1180,
            easing: 'cubic-bezier(.3, .8, .25, 1)',
            fill: 'forwards'
          }
        )
      );
    }

    // Exact same FLIP book flight keyframes & timing as Phase A
    anims.push(
      book.animate(
        [
          {
            offset: 0,
            transform: `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0px) scale3d(${s.toFixed(4)}, ${s.toFixed(4)}, ${s.toFixed(4)}) rotateY(90deg)`
          },
          {
            offset: 0.2,
            transform: `translate3d(${(dx * 0.78).toFixed(2)}px, ${(dy * 0.78).toFixed(2)}px, 140px) scale3d(${sPull}, ${sPull}, ${sPull}) rotateY(72deg)`
          },
          {
            offset: 1,
            transform: 'translate3d(0px, 0px, 0px) scale3d(1, 1, 1) rotateY(0deg)'
          }
        ],
        {
          duration: 980,
          easing: 'cubic-bezier(.3, .8, .25, 1)',
          fill: 'forwards'
        }
      )
    );

    // Exact same cover rotation & stage centering keyframes & timing as Phase A
    anims.push(
      cover.animate(
        [
          { transform: `translateZ(${halfT}px) rotateY(0deg)` },
          { transform: `translateZ(${halfT}px) rotateY(-176deg)` }
        ],
        {
          delay: 560,
          duration: 880,
          easing: 'cubic-bezier(.3, .8, .25, 1)',
          fill: 'forwards'
        }
      )
    );

    anims.push(
      stage.animate(
        [
          { transform: 'translate3d(0px, 0px, 0px)' },
          { transform: `translate3d(${targetStageX}px, 0px, 0px)` }
        ],
        {
          delay: 560,
          duration: 880,
          easing: 'cubic-bezier(.3, .8, .25, 1)',
          fill: 'forwards'
        }
      )
    );

    // Cover light sheen sweep (-100% -> 100%) capped at SHEEN_OPACITY = 0.28
    if (sheen) {
      anims.push(
        sheen.animate(
          [
            { offset: 0, opacity: 0.06, transform: 'translate3d(-100%, 0px, 0px)' },
            { offset: 0.45, opacity: SHEEN_OPACITY, transform: 'translate3d(0%, 0px, 0px)' },
            { offset: 1, opacity: 0, transform: 'translate3d(100%, 0px, 0px)' }
          ],
          {
            delay: 60,
            duration: 960,
            easing: 'cubic-bezier(.25, .75, .3, 1)',
            fill: 'forwards'
          }
        )
      );
    }

    // Cover progressive darkening as it opens away from the light source
    if (shade) {
      anims.push(
        shade.animate([{ opacity: 0 }, { opacity: 0.36 }], {
          delay: 560,
          duration: 820,
          easing: 'ease-out',
          fill: 'forwards'
        })
      );
    }

    bookAnimsRef.current = anims;

    let cancelled = false;
    void Promise.all(anims.map((a) => a.finished.catch(() => undefined))).then(() => {
      if (cancelled || modeRef.current !== 'opening') return;
      backdrop.style.opacity = '1';
      if (deskShadow) {
        deskShadow.style.opacity = '0.44';
        deskShadow.style.transform = `translate3d(0px, ${finalShadowY}px, 0px) scale3d(1, 1, 1)`;
        deskShadow.style.willChange = '';
      }
      stage.style.transform = `translate3d(${targetStageX}px, 0px, 0px)`;
      book.style.transform = 'translate3d(0px, 0px, 0px) scale3d(1, 1, 1) rotateY(0deg)';
      cover.style.transform = `translateZ(${halfT}px) rotateY(-176deg)`;

      cancelBookAnimations();
      backdrop.style.willChange = '';
      stage.style.willChange = '';
      book.style.willChange = '';
      cover.style.willChange = '';
      if (sheen) sheen.style.willChange = '';
      if (shade) shade.style.willChange = '';
      transition('opened');

      requestAnimationFrame(() => {
        startTransition(() => {
          onSelectDay(dayData.day);
        });
      });
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openBook]);

  const closeOpenBook = useCallback(
    (options?: { restoreFocus?: boolean; afterClose?: () => void }) => {
      if (!openBook || modeRef.current === 'closing') return;
      if (autoCloseTimerRef.current) {
        clearTimeout(autoCloseTimerRef.current);
        autoCloseTimerRef.current = null;
      }

      const restoreFocus = options?.restoreFocus !== false;
      const afterClose = options?.afterClose;

      const backdrop = backdropRef.current;
      const deskShadow = deskShadowRef.current;
      const stage = stageRef.current;
      const book = bookRef.current;
      const cover = coverRef.current;
      const spineEl = spineRefs.current.get(openBook.dayData.day) || originSpineElRef.current;

      const liveRect = spineEl ? spineEl.getBoundingClientRect() : openBook.originRect;
      const geo = liveRect.width > 0 ? computeBookGeometry(liveRect) : openBook;
      const halfT = (openBook.T / 2).toFixed(2);
      const currentStageX = openBook.isNarrow ? 0 : openBook.W / 2;
      const currentShadowY = Math.round(openBook.H * 0.44);

      const finishClose = () => {
        cancelBookAnimations();
        if (backdrop) backdrop.style.willChange = '';
        if (deskShadow) deskShadow.style.willChange = '';
        if (stage) stage.style.willChange = '';
        if (book) book.style.willChange = '';
        if (cover) cover.style.willChange = '';
        if (spineEl) {
          spineEl.style.visibility = 'visible';
        }
        setHiddenSpineDay(null);
        setJustStampedDay(null);
        setOpenBook(null);
        transition('idle');

        if (dirtyLayoutWhileOpenRef.current) {
          dirtyLayoutWhileOpenRef.current = false;
          const anchorIdx = anchorIndexRef.current;
          const relRatio = anchorRelRatioRef.current;
          const nextCache = rebuildLayoutCache(zoomLevelRef.current);
          const nextCenter = nextCache.spineCenters[anchorIdx] ?? 0;
          writeTrackTransform(
            clamp(nextCenter - relRatio * nextCache.viewportWidth, 0, nextCache.maxPos),
            false,
            true,
            false
          );
        }

        if (afterClose) {
          afterClose();
        } else if (restoreFocus && spineEl) {
          spineEl.focus({ preventScroll: true });
          requestAnimationFrame(() => {
            const latestSpine = spineRefs.current.get(openBook.dayData.day) || spineEl;
            latestSpine.style.visibility = 'visible';
            latestSpine.focus({ preventScroll: true });
          });
        }
      };

      if (
        !backdrop ||
        !stage ||
        !book ||
        !cover ||
        isReducedMotionPreferred() ||
        typeof book.animate !== 'function'
      ) {
        finishClose();
        return;
      }

      transition('closing');
      playBookCloseToShelf();
      cancelBookAnimations();

      backdrop.style.willChange = 'opacity';
      if (deskShadow) deskShadow.style.willChange = 'transform, opacity';
      stage.style.willChange = 'transform';
      book.style.willChange = 'transform';
      cover.style.willChange = 'transform';

      const sPull = (geo.s + (1 - geo.s) * 0.22).toFixed(4);
      const anims: Animation[] = [];

      anims.push(
        cover.animate(
          [
            { transform: `translateZ(${halfT}px) rotateY(-176deg)` },
            { transform: `translateZ(${halfT}px) rotateY(0deg)` }
          ],
          {
            duration: 420,
            easing: 'cubic-bezier(.4, 0, .2, 1)',
            fill: 'forwards'
          }
        )
      );

      anims.push(
        stage.animate(
          [
            { transform: `translate3d(${currentStageX}px, 0px, 0px)` },
            { transform: 'translate3d(0px, 0px, 0px)' }
          ],
          {
            duration: 420,
            easing: 'cubic-bezier(.4, 0, .2, 1)',
            fill: 'forwards'
          }
        )
      );

      anims.push(
        book.animate(
          [
            {
              offset: 0,
              transform: 'translate3d(0px, 0px, 0px) scale3d(1, 1, 1) rotateY(0deg)'
            },
            {
              offset: 0.72,
              transform: `translate3d(${(geo.dx * 0.78).toFixed(2)}px, ${(geo.dy * 0.78).toFixed(2)}px, 120px) scale3d(${sPull}, ${sPull}, ${sPull}) rotateY(72deg)`
            },
            {
              offset: 1,
              transform: `translate3d(${geo.dx.toFixed(2)}px, ${geo.dy.toFixed(2)}px, 0px) scale3d(${geo.s.toFixed(4)}, ${geo.s.toFixed(4)}, ${geo.s.toFixed(4)}) rotateY(90deg)`
            }
          ],
          {
            delay: 280,
            duration: 560,
            easing: 'cubic-bezier(.3, .8, .25, 1)',
            fill: 'forwards'
          }
        )
      );

      if (deskShadow) {
        anims.push(
          deskShadow.animate(
            [
              {
                opacity: 0.44,
                transform: `translate3d(0px, ${currentShadowY}px, 0px) scale3d(1, 1, 1)`
              },
              {
                opacity: 0,
                transform: `translate3d(${geo.dx.toFixed(2)}px, ${(geo.dy + 20).toFixed(2)}px, 0px) scale3d(0.22, 0.2, 1)`
              }
            ],
            {
              delay: 240,
              duration: 540,
              easing: 'ease-in',
              fill: 'forwards'
            }
          )
        );
      }

      anims.push(
        backdrop.animate([{ opacity: 1 }, { opacity: 0 }], {
          delay: 320,
          duration: 460,
          easing: 'ease-in',
          fill: 'forwards'
        })
      );

      bookAnimsRef.current = anims;
      void Promise.all(anims.map((a) => a.finished.catch(() => undefined))).then(() => {
        finishClose();
      });
    },
    [cancelBookAnimations, openBook, rebuildLayoutCache, transition, writeTrackTransform]
  );

  useEffect(() => {
    if (!openBook) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeOpenBook({ restoreFocus: true });
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [openBook, closeOpenBook]);

  useEffect(() => {
    return () => {
      if (autoCloseTimerRef.current) clearTimeout(autoCloseTimerRef.current);
      if (suppressClickTimerRef.current) clearTimeout(suppressClickTimerRef.current);
      clearEdgeDwellTimer();
      stopShelfRaf();
      finishZoomImmediately();
      cancelBookAnimations();
    };
  }, [cancelBookAnimations, clearEdgeDwellTimer, finishZoomImmediately, stopShelfRaf]);

  // =========================================================================
  // CONTROLS: WEEK SELECT, BACK TO TODAY, KEYBOARD ROVING TABINDEX & FOCUS
  // =========================================================================
  const handleWeekSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const m = modeRef.current;
    if (m === 'opening' || m === 'opened' || m === 'closing') return;
    const w = clamp(Number(e.target.value), 1, totalWeeks);
    const firstDayNum = (w - 1) * 7 + 1;
    const firstIdx = findDayIndex(firstDayNum);
    updateRovingTabIndex(firstIdx);
    scrollToIndex(firstIdx, { durationMs: PROGRAMMATIC_SCROLL_MS, announceWeek: true });
  };

  const handleBackToToday = () => {
    const m = modeRef.current;
    if (m === 'opening' || m === 'opened' || m === 'closing') return;
    const tIdx = findDayIndex(todayDayNumber);
    updateRovingTabIndex(tIdx);
    scrollToIndex(tIdx, {
      durationMs: PROGRAMMATIC_SCROLL_MS,
      announceWeek: true,
      onComplete: () => {
        spineRefs.current.get(todayDayNumber)?.focus({ preventScroll: true });
      }
    });
    onSelectDay(todayDayNumber);
  };

  const registerSpineRef = useCallback((dayNum: number, el: HTMLButtonElement | null) => {
    if (el) spineRefs.current.set(dayNum, el);
    else spineRefs.current.delete(dayNum);
  }, []);

  const focusSpineAtIndex = useCallback(
    (nextIdx: number) => {
      const days = allDaysRef.current;
      const clampedIdx = clamp(nextIdx, 0, days.length - 1);
      updateRovingTabIndex(clampedIdx);
      const targetDay = days[clampedIdx]?.day;
      if (targetDay !== undefined) {
        spineRefs.current.get(targetDay)?.focus({ preventScroll: true });
      }
    },
    [updateRovingTabIndex]
  );

  const handleSpineKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        focusSpineAtIndex(idx + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        focusSpineAtIndex(idx - 1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        focusSpineAtIndex(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        focusSpineAtIndex(allDaysRef.current.length - 1);
      }
    },
    [focusSpineAtIndex]
  );

  const handleSpineFocus = useCallback(
    (idx: number, dayData: ChallengeDay, el: HTMLButtonElement) => {
      updateRovingTabIndex(idx);

      const { spineCenters, spineWidths, viewportWidth, maxPos } = layoutCacheRef.current;
      const cx = spineCenters[idx] ?? 0;
      const halfW = (spineWidths[idx] ?? 40) * 0.5;
      const leftInVp = cx - halfW - posRef.current;
      const rightInVp = cx + halfW - posRef.current;
      const pad = 12;

      if (leftInVp < pad || rightInVp > viewportWidth - pad) {
        const targetPos = clamp(
          leftInVp < pad ? cx - halfW - pad : cx + halfW - (viewportWidth - pad),
          0,
          maxPos
        );
        scrollToIndex(idx, {
          durationMs: 220,
          announceWeek: true,
          targetPosOverride: targetPos
        });
      }

      if (zoomLevelRef.current === 2) {
        const r = el.getBoundingClientRect();
        showFarTooltip(`KỲ #${pad2(dayData.day)}: ${dayData.themeEn}`, r.left + r.width / 2, r.top - 8);
      }
    },
    [scrollToIndex, showFarTooltip, updateRovingTabIndex]
  );

  const handleSpineMouseEnter = useCallback(
    (dayData: ChallengeDay, el: HTMLButtonElement) => {
      const m = modeRef.current;
      if (m !== 'dragging' && m !== 'edge' && m !== 'opening' && m !== 'opened' && m !== 'closing') {
        playSpineHover();
        if (hoveredSpineElRef.current && hoveredSpineElRef.current !== el) {
          hoveredSpineElRef.current.style.willChange = '';
        }
        hoveredSpineElRef.current = el;
        el.style.willChange = 'transform';
      }
      if (zoomLevelRef.current === 2 && m !== 'dragging') {
        const r = el.getBoundingClientRect();
        showFarTooltip(`KỲ #${pad2(dayData.day)}: ${dayData.themeEn}`, r.left + r.width / 2, r.top - 8);
      }
    },
    [showFarTooltip]
  );

  const handleSpineLeaveOrBlur = useCallback(
    (el: HTMLButtonElement) => {
      if (hoveredSpineElRef.current === el) {
        hoveredSpineElRef.current = null;
      }
      el.style.willChange = '';
      hideFarTooltip();
    },
    [hideFarTooltip]
  );

  const handlePickSectionInBook = (dayNum: number, section: BookshelfSectionId) => {
    closeOpenBook({
      restoreFocus: false,
      afterClose: () => {
        onSelectDay(dayNum);
        onSelectSection(section);
        requestAnimationFrame(() => {
          onScrollToWorkspace();
        });
      }
    });
  };

  const handleStampAndComplete = (dayNum: number) => {
    const nowDone = onToggleDayCompleted(dayNum);
    if (nowDone) {
      playPublishStamp();
      setJustStampedDay(dayNum);
      requestAnimationFrame(() => {
        const stampEl = stampRef.current;
        if (stampEl && !isReducedMotionPreferred() && typeof stampEl.animate === 'function') {
          stampEl.style.willChange = 'transform, opacity';
          const anim = stampEl.animate(
            [
              { transform: 'rotate(-14deg) scale3d(2.6, 2.6, 1)', opacity: 0 },
              { transform: 'rotate(-14deg) scale3d(1, 1, 1)', opacity: 1 }
            ],
            {
              duration: 380,
              easing: 'cubic-bezier(.2, 1.3, .3, 1)',
              fill: 'forwards'
            }
          );
          anim.onfinish = () => {
            stampEl.style.willChange = '';
          };
        }
      });

      if (autoCloseTimerRef.current) clearTimeout(autoCloseTimerRef.current);
      autoCloseTimerRef.current = setTimeout(() => {
        autoCloseTimerRef.current = null;
        closeOpenBook({ restoreFocus: true });
      }, 1100);
    } else {
      setJustStampedDay(null);
      if (autoCloseTimerRef.current) {
        clearTimeout(autoCloseTimerRef.current);
        autoCloseTimerRef.current = null;
      }
    }
  };

  // =========================================================================
  // RENDER 3D OPEN BOOK PORTAL
  // =========================================================================
  const renderOpenBookPortal = () => {
    if (!openBook || typeof document === 'undefined') return null;

    const { dayData, W, H, T, s, spineColor } = openBook;
    const d = dayData.day;
    const st = dayStatuses[d];
    const isVocabDone = Boolean(st?.vocab);
    const isWritingDone = Boolean(st?.writing);
    const isSpeakingDone = Boolean(st?.speaking);
    const isRLDone =
      (listeningDoneDays.includes(d) || isVocabDone) &&
      (readingDoneDays.includes(d) || isVocabDone);
    const isDayDone = isVocabDone && isWritingDone;
    const isPartial = (isVocabDone || isWritingDone || isSpeakingDone) && !isDayDone;

    const invScale = 1 / s;
    const spineCodePx = Math.min(28, Math.max(10, 9.5 * invScale));
    const spineTitlePx = Math.min(34, Math.max(11, 12 * invScale));

    const menuItems: { id: BookshelfSectionId; label: string; done: boolean }[] = [
      { id: 'vocab', label: '1. Từ Vựng Học Thuật (15 Từ)', done: isVocabDone },
      { id: 'reading-listening', label: '2. Reading & Listening Ngữ Cảnh', done: isRLDone },
      { id: 'writing', label: '3. Writing (IELTS Task 2)', done: isWritingDone },
      { id: 'speaking', label: '4. Speaking (Part 1, 2 & 3)', done: isSpeakingDone },
      { id: 'pdf-knowledge-bank', label: '5. Ngân Hàng Kiến Thức PDF (83 Trang)', done: false }
    ];

    const fullTitle = `${dayData.themeEn} (${dayData.title || dayData.themeVi})`;

    return createPortal(
      <div
        className="cbs-overlay"
        role="dialog"
        aria-modal="true"
        aria-label={`KỲ #${pad2(d)}: ${dayData.themeEn}`}
        onMouseDown={(e) => {
          if (e.target === e.currentTarget || e.target === backdropRef.current) {
            closeOpenBook({ restoreFocus: true });
          }
        }}
      >
        <div ref={backdropRef} className="cbs-backdrop" />
        <div ref={deskShadowRef} className="cbs-desk-shadow" aria-hidden="true" />

        <div ref={stageRef} className="cbs-stage">
          <div
            ref={bookRef}
            className="cbs-book"
            style={
              {
                left: `${-W / 2}px`,
                top: `${-H / 2}px`,
                width: `${W}px`,
                height: `${H}px`,
                '--spine-bg': spineColor
              } as React.CSSProperties
            }
          >
            {/* (a) 3D Spine Face */}
            <div
              className="cbs-face-spine"
              aria-hidden="true"
              style={{
                left: `${(W - T) / 2}px`,
                width: `${T}px`,
                height: `${H}px`,
                transform: `rotateY(-90deg) translateZ(${W / 2}px)`
              }}
            >
              <span className="cbs-face-spine-code" style={{ fontSize: `${spineCodePx.toFixed(1)}px` }}>
                KỲ #{pad2(d)}
              </span>
              <span className="cbs-face-spine-title" style={{ fontSize: `${spineTitlePx.toFixed(1)}px` }}>
                {dayData.themeEn}
              </span>
              <span className="cbs-spine-foot">
                {isDayDone && <span className="cbs-done-dot">✓</span>}
              </span>
            </div>

            {/* (b) Right Page */}
            <div
              className="cbs-page-right"
              style={{
                transform: `translateZ(${(T / 2 - 1).toFixed(2)}px)`
              }}
            >
              <div>
                <div className="cbs-right-top">
                  <span className="cbs-right-issue">KỲ #{pad2(d)}</span>
                  <button
                    type="button"
                    onClick={() => closeOpenBook({ restoreFocus: true })}
                    className="cbs-close-btn"
                    aria-label="Close"
                  >
                    Close
                  </button>
                </div>

                <div className="cbs-mobile-summary">
                  <div className="cbs-mobile-title">{fullTitle}</div>
                  <p className="cbs-mobile-desc">{dayData.description}</p>
                  {dayData.speaking?.sourceType === 'vstep_28_bank' && (
                    <span className="cbs-exam-badge">
                      🎙️ Kèm Đề Thi VSTEP (Đề {dayData.speaking.originalTestId})
                    </span>
                  )}
                </div>
              </div>

              <div className="cbs-menu-list" role="menu" aria-label={`KỲ #${pad2(d)} sections`}>
                {menuItems.map((item) => {
                  const isCurrentTab = d === activeDayNumber && activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitem"
                      onClick={() => handlePickSectionInBook(d, item.id)}
                      className={`cbs-menu-item${isCurrentTab ? ' is-active-tab' : ''}`}
                    >
                      <span>{item.label}</span>
                      {item.done && <span className="cbs-menu-check">✓</span>}
                    </button>
                  );
                })}
              </div>

              {(isDayDone || justStampedDay === d) && (
                <div ref={stampRef} className="cbs-published-stamp" aria-label="PUBLISHED">
                  PUBLISHED
                </div>
              )}

              <div className="cbs-right-footer">
                <button
                  type="button"
                  onClick={() => handleStampAndComplete(d)}
                  className={`cbs-complete-btn${isDayDone ? ' is-done' : ''}`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{isDayDone ? `Đã xuất bản KỲ #${pad2(d)}` : 'Đánh dấu hoàn thành'}</span>
                </button>
              </div>
            </div>

            {/* (c) Left-Hinged Cover */}
            <div
              ref={coverRef}
              className="cbs-cover"
              style={{
                transform: `translateZ(${(T / 2).toFixed(2)}px) rotateY(0deg)`
              }}
            >
              <div className="cbs-cover-front" aria-hidden="true">
                <div ref={coverSheenRef} className="cbs-cover-sheen" />
                <div ref={coverShadeRef} className="cbs-cover-shade" />
                <div className="cbs-cover-frame">
                  <span className="cbs-cover-issue">KỲ #{pad2(d)}</span>
                  <div className="cbs-cover-title">{dayData.themeEn}</div>
                  <div className="cbs-cover-sub">{dayData.title || dayData.themeVi}</div>
                </div>
              </div>

              <div className="cbs-cover-back">
                <div className="space-y-2">
                  <div className="cbs-left-kicker">
                    <span>KỲ #{pad2(d)}</span>
                    {isPartial && <span className="cbs-status-tag">Đang học</span>}
                  </div>
                  <h3 className="cbs-left-heading">{fullTitle}</h3>
                  <p className="cbs-left-desc">{dayData.description}</p>
                </div>

                <div className="cbs-meta-stack">
                  {dayData.speaking?.sourceType === 'vstep_28_bank' && (
                    <span className="cbs-exam-badge">
                      🎙️ Kèm Đề Thi VSTEP (Đề {dayData.speaking.originalTestId})
                    </span>
                  )}
                  {dayData.writing?.questionType && (
                    <div className="cbs-writing-format">
                      <strong>Dạng bài:</strong> <span>{dayData.writing.questionType}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>,
      document.body
    );
  };

  const initialWeek = Math.min(totalWeeks, Math.max(1, Math.floor((todayDayNumber - 1) / 7) + 1));
  const initialStartDay = (initialWeek - 1) * 7 + 1;
  const initialEndDay = Math.min(maxDay, initialStartDay + 6);

  return (
    <div className="cbs-root">
      <span ref={liveRegionRef} className="cbs-sr-only" aria-live="polite" />
      <span ref={zoomLiveRef} className="cbs-sr-only" aria-live="polite">
        {ZOOM_LABELS[zoomLevel]}
      </span>

      <div ref={shellRef} className="cbs-shell">
        <div className="cbs-header-bar">
          <h2 className="text-base sm:text-lg font-extrabold text-[#181614] flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#C92532] shrink-0" />
            <span ref={headingSpanRef}>
              {`Lịch Trình Xuất Bản — Tuần ${initialWeek} (KỲ #${pad2(initialStartDay)} - KỲ #${pad2(
                initialEndDay
              )})`}
            </span>
          </h2>

          <div className="cbs-controls">
            <button
              type="button"
              className="cbs-zoom-btn"
              style={{
                border: '1px solid #493B2D',
                borderRadius: '2px',
                backgroundColor: '#F1E7D3',
                height: '28px',
                width: '28px'
              }}
              onClick={() => setSfxEnabled(toggleShelfSfx())}
              title={sfxEnabled ? 'Tắt âm thanh kệ sách' : 'Bật âm thanh kệ sách'}
              aria-label={sfxEnabled ? 'Tắt âm thanh kệ sách' : 'Bật âm thanh kệ sách'}
            >
              {sfxEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>

            <div
              className="cbs-zoom-group"
              role="group"
              aria-label={`Thu phóng kệ sách (${ZOOM_LABELS[zoomLevel]})`}
            >
              <button
                type="button"
                className="cbs-zoom-btn"
                disabled={zoomLevel >= 2}
                onClick={() => changeZoom((zoomLevel + 1) as ZoomLevel)}
                aria-label="Thu nhỏ kệ sách (nhìn nhiều sách hơn)"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                className="cbs-zoom-btn"
                disabled={zoomLevel <= 0}
                onClick={() => changeZoom((zoomLevel - 1) as ZoomLevel)}
                aria-label="Phóng to kệ sách (nhìn gần hơn)"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <select
              ref={weekSelectRef}
              className="cbs-week-select"
              defaultValue={initialWeek}
              onChange={handleWeekSelectChange}
              aria-label="Chọn tuần nhảy nhanh"
            >
              {weekOptions.map((opt) => (
                <option key={opt.week} value={opt.week}>
                  {`Tuần ${opt.week}/${totalWeeks}: ${pad2(opt.startDay)}-${pad2(opt.endDay)}`}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="cbs-today-link"
              onClick={handleBackToToday}
              aria-label="Back to today"
            >
              Back to today
            </button>
          </div>
        </div>

        {/* Continuous Seamless Shelf Case with Parallax Wall & Warm Top-Left Lighting */}
        <div ref={caseRef} className="cbs-case">
          <div ref={wallZoomRef} className="cbs-wall-zoom" aria-hidden="true">
            <div ref={wallRef} className="cbs-wall" />
          </div>

          <div
            ref={viewportRef}
            className="cbs-viewport"
            data-zoom={zoomLevel}
            data-detail-zoom={zoomLevel}
            onPointerDown={handleViewportPointerDown}
            onPointerMove={handleViewportPointerMove}
            onPointerUp={finishPointerDrag}
            onPointerCancel={finishPointerDrag}
            onPointerLeave={handleViewportPointerLeave}
            onClickCapture={handleViewportClickCapture}
          >
            <div ref={leftCueRef} className="cbs-edge-cue cbs-edge-cue-left" aria-hidden="true">
              <span className="cbs-edge-cue-badge">‹</span>
            </div>
            <div ref={rightCueRef} className="cbs-edge-cue cbs-edge-cue-right" aria-hidden="true">
              <span className="cbs-edge-cue-badge">›</span>
            </div>

            <div ref={zoomLayerRef} className="cbs-zoom-layer">
              <div ref={trackRef} className="cbs-track" role="list" aria-label="Kệ sách lộ trình 60 ngày">
                {allDays.map((d, idx) => {
                  const st = dayStatuses[d.day];
                  const isDone = Boolean(st?.vocab && st?.writing);
                  const isToday = d.day === todayDayNumber;
                  const isUpcoming = d.day > todayDayNumber && !isDone;
                  const isSelected = d.day === activeDayNumber;
                  const spineColor = SPINE_PALETTE[(d.day - 1) % SPINE_PALETTE.length];
                  const baseH = SPINE_BASE_HEIGHTS[(d.day - 1) % SPINE_BASE_HEIGHTS.length];
                  const isHiddenForFlight = hiddenSpineDay === d.day;
                  const weekNum = Math.floor(idx / 7) + 1;
                  const showWeekDivider = idx > 0 && idx % 7 === 0;

                  return (
                    <SpineButton
                      key={d.day}
                      dayData={d}
                      idx={idx}
                      initialTabIndex={idx === rovingIndexRef.current ? 0 : -1}
                      isDone={isDone}
                      isToday={isToday}
                      isUpcoming={isUpcoming}
                      isSelected={isSelected}
                      isHiddenForFlight={isHiddenForFlight}
                      spineColor={spineColor}
                      baseH={baseH}
                      showWeekDivider={showWeekDivider}
                      weekNum={weekNum}
                      registerRef={registerSpineRef}
                      onActivate={handleActivateSpineStable}
                      onKeyDown={handleSpineKeyDown}
                      onFocusSpine={handleSpineFocus}
                      onHoverSpine={handleSpineMouseEnter}
                      onLeaveSpine={handleSpineLeaveOrBlur}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          <div className="cbs-wood-plank" aria-hidden="true" />
        </div>
      </div>

      {typeof document !== 'undefined' &&
        createPortal(
          <div ref={farTooltipRef} className="cbs-far-tooltip" role="tooltip" />,
          document.body
        )}

      {renderOpenBookPortal()}
    </div>
  );
};
