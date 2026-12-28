import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { MilestoneDispatchModal } from '../components/MilestoneDispatchModal';
import {
  SessionRecord,
  ActiveSessionState,
  WordProgressRecord,
  getCompletedSessions,
  saveCompletedSession,
  getActiveSession,
  saveActiveSession,
  getWordProgressMap,
  recordWordInteraction,
  calculateRealStreak,
  getLocalDateString,
  getSavedThemePreference,
  saveThemePreference
} from '../services/learningStorage';
import {
  CORE_TASK_IDS,
  TaskItem,
  RoadmapDay,
  LearningUserState,
  PersistedMilestoneStore,
  loadMilestoneStore,
  saveMilestoneStore,
  createCleanMilestoneStore,
  applyDailyStreakUpdate,
  evaluateDayMilestoneLevelUp,
  calculateVerifiedLevel,
  createDefaultRoadmapDay,
  advanceRoadmapToNextDay
} from '../services/milestoneEngine';
import type { AutoEmailResult } from '../services/gmailService';
import type { VocabItem } from '../data/vocabularyData';
import { getMistakes, getPendingMistakesCount } from '../utils/storage';
import {
  getChallengeOverallSummary,
  ChallengeOverallSummary,
  setActiveChallengeDay
} from '../utils/challengeStorage';
import { deepNormalizeText, normalizeVietnameseText } from '../utils/textNormalization';
import { dataRepository } from '../services/dataRepository';
import { playTier4Stamp, playTier5TimerBell } from '../utils/soundManager';
import {
  getActiveAuthUser,
  deriveCleanDisplayName,
  AUTH_USER_CHANGED_EVENT,
  OWNER_EMAIL,
  ActiveAuthUserIdentity
} from '../utils/userStorageScope';

export interface UserProfileData {
  name: string;
  email: string;
  gender: string;
  dob: string;
  location: string;
  studentCategory: string;
  currentLevel: string;
  examTarget: string;
  targetBand: string;
  wordsPerSessionGoal: number;
  dailyStudyMinutesGoal: number;
  avatarPose: string;
  customAvatarUrl?: string;
  membership: string;
  pressTitle?: string;
  bio?: string;
  badges?: string[];
}

export interface LevelUpCelebrationData {
  dayNumber: number;
  newLevel: number;
}

interface AnalyticsContextType {
  // Theme (Light default, Dark optional)
  isDarkMode: boolean;
  toggleTheme: () => void;

  // Milestone & Centralized LearningState Store (Section IV)
  user: LearningUserState;
  userLevel: number;
  roadmapDays: Record<number, RoadmapDay>;
  currentDayNumber: number;
  setCurrentDayNumber: (dayNumber: number) => void;
  advanceToNextDay: (fromDay?: number) => void;
  session: {
    isRunning: boolean;
    startTime: number | null;
    elapsedSeconds: number;
  };
  completeTask: (dayNumber: number, taskId: string) => void;
  toggleTask: (dayNumber: number, taskId: string) => void;
  cycleTaskStatus: (dayNumber: number, taskId: string) => void;
  updateTaskTitle: (dayNumber: number, taskId: string, newTitle: string) => void;
  addCustomTask: (dayNumber: number, title: string) => void;
  deleteTask: (dayNumber: number, taskId: string) => void;
  checkAndAwardLevel: (dayNumber: number) => boolean;
  levelUpModalData: LevelUpCelebrationData | null;
  closeLevelUpModal: () => void;

  // Session Management (Active Session Engine & Unified Focus Timer)
  activeSession: ActiveSessionState | null;
  activeSessionSeconds: number;
  elapsedSeconds: number;
  remainingSeconds: number;
  targetMinutes: number;
  setTargetMinutes: (mins: number) => void;
  isRunning: boolean;
  togglePause: (modeLabel?: string) => void;
  endAndSaveSession: () => SessionRecord | null;
  formattedActiveSessionTime: string;
  isSessionActive: boolean;
  isSessionPaused: boolean;
  startSession: (initialMode?: string, targetMinutes?: number) => void;
  pauseSession: () => void;
  resumeSession: () => void;
  endSession: () => SessionRecord | null;

  // Historical Data (Strictly Real & Synchronized)
  completedSessions: SessionRecord[];
  wordProgressMap: Record<string, WordProgressRecord>;
  totalUniqueMasteredWords: number;
  totalUniqueWordsInDatabase: number;
  realStreak: number;
  bestStreak: number;
  totalValidStudySecondsAllTime: number;
  mistakesCount: number;
  challengeSummary: ChallengeOverallSummary;
  refreshStorageState: () => void;

  // Real-time Event Recorders
  recordLearningWord: (
    wordId: string,
    word: string,
    action: 'mastered' | 'unmastered' | 'reviewed',
    mode?: string,
    extra?: { ipa?: string; meaning?: string; level?: string }
  ) => void;
  recordQuizEvent: (
    wordId: string,
    word: string,
    isCorrect: boolean,
    mode: string,
    extra?: { ipa?: string; meaning?: string }
  ) => void;
  recordFlashcardFlip: (wordId: string, word: string) => void;
  recordMistakeCleared: (wordId: string) => void;

  // Post-Session Summary Modal & Auto-Email Report State
  lastCompletedSession: SessionRecord | null;
  isSummaryModalOpen: boolean;
  closeSummaryModal: () => void;
  lastEmailReportStatus: AutoEmailResult | null;
  isAutoSendingEmail: boolean;
  retryLastSessionEmail: () => Promise<AutoEmailResult | null>;

  // User Profile
  userProfile: UserProfileData;
  updateUserProfile: (data: Partial<UserProfileData>) => void;
  profileCompletionPercent: number;

  // Toast System
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const defaultProfile: UserProfileData = {
  name: '',
  email: '',
  gender: '',
  dob: '',
  location: '',
  studentCategory: '',
  currentLevel: 'Upper-Intermediate (Band 7.0)',
  examTarget: 'IELTS Academic',
  targetBand: 'BAND 7.0+',
  wordsPerSessionGoal: 15,
  dailyStudyMinutesGoal: 45,
  avatarPose: 'welcome-heart',
  customAvatarUrl: '',
  membership: 'MASTER English Lifetime Pro'
};

function sanitizeLegacyProfile(rawProfile: Partial<UserProfileData>): UserProfileData {
  const merged = deepNormalizeText({ ...defaultProfile, ...rawProfile });
  const activeUser = getActiveAuthUser();
  const isOwnerActive = activeUser?.email?.toLowerCase().trim() === OWNER_EMAIL;

  const isLegacyHardcoded =
    merged.email === OWNER_EMAIL ||
    merged.name === 'Đoàn Trọng Thái' ||
    merged.name === 'Nguyễn Trọng Thái' ||
    merged.name === 'Nguyễn Minh Anh';

  if (isLegacyHardcoded && !isOwnerActive) {
    merged.name = activeUser ? deriveCleanDisplayName(activeUser.email, activeUser.name) : '';
    merged.email = activeUser?.email || '';
    merged.gender = '';
    merged.dob = '';
    merged.location = '';
    merged.studentCategory = '';
  } else if (activeUser) {
    if (!merged.email || merged.email.toLowerCase().trim() !== activeUser.email.toLowerCase().trim()) {
      merged.email = activeUser.email;
    }
    if (!merged.name?.trim()) {
      merged.name = deriveCleanDisplayName(activeUser.email, activeUser.name);
    }
  }

  if (merged.targetBand && merged.targetBand.includes('8.5')) {
    merged.targetBand = merged.targetBand.replace('8.5+', '7.0+').replace('8.5', '7.0+');
  }
  return merged;
}

interface FocusTimerContextType {
  activeSessionSeconds: number;
  elapsedSeconds: number;
  remainingSeconds: number;
  formattedActiveSessionTime: string;
  targetMinutes: number;
  setTargetMinutes: (mins: number) => void;
  isRunning: boolean;
  isSessionActive: boolean;
  isSessionPaused: boolean;
  activeSession: ActiveSessionState | null;
  togglePause: (modeLabel?: string) => void;
  startSession: (initialMode?: string, targetMinutes?: number) => void;
  pauseSession: () => void;
  resumeSession: () => void;
  endAndSaveSession: () => SessionRecord | null;
}

const AnalyticsContext = createContext<AnalyticsContextType | undefined>(undefined);
const FocusTimerContext = createContext<FocusTimerContextType | undefined>(undefined);

export const AnalyticsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // 1. Theme State: Default to 'light'
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    return getSavedThemePreference() === 'dark';
  });

  const toggleTheme = useCallback(() => {
    setIsDarkMode(prev => {
      const next = !prev;
      saveThemePreference(next ? 'dark' : 'light');
      return next;
    });
  }, []);

  // Profile
  const [userProfile, setUserProfile] = useState<UserProfileData>(() => {
    const activeUser = getActiveAuthUser();
    try {
      const saved = localStorage.getItem('master_english_user_profile_v2');
      if (saved) {
        const cleaned = sanitizeLegacyProfile(JSON.parse(saved));
        localStorage.setItem('master_english_user_profile_v2', JSON.stringify(cleaned));
        return cleaned;
      }
    } catch {}
    if (activeUser) {
      const initialForUser = sanitizeLegacyProfile({
        name: deriveCleanDisplayName(activeUser.email, activeUser.name),
        email: activeUser.email
      });
      try {
        localStorage.setItem('master_english_user_profile_v2', JSON.stringify(initialForUser));
      } catch {}
      return initialForUser;
    }
    return deepNormalizeText(defaultProfile);
  });

  // 2. Centralized Milestone Store (Level, Calendar Streak, 60 Roadmap Days)
  const [milestoneStore, setMilestoneStore] = useState<PersistedMilestoneStore>(() =>
    loadMilestoneStore(userProfile.name)
  );
  const milestoneStoreRef = useRef<PersistedMilestoneStore>(milestoneStore);
  useEffect(() => {
    milestoneStoreRef.current = milestoneStore;
  }, [milestoneStore]);
  const [levelUpModalData, setLevelUpModalData] = useState<LevelUpCelebrationData | null>(null);

  // 3. Real Stored Data States
  const [completedSessions, setCompletedSessions] = useState<SessionRecord[]>(() =>
    getCompletedSessions()
  );
  const [wordProgressMap, setWordProgressMap] = useState<Record<string, WordProgressRecord>>(() =>
    getWordProgressMap()
  );
  const [mistakesCount, setMistakesCount] = useState<number>(() => getPendingMistakesCount());
  const [challengeSummary, setChallengeSummary] = useState<ChallengeOverallSummary>(() =>
    getChallengeOverallSummary()
  );

  // 4. Active Session State (Single Source of Truth for all clocks)
  // Strict study-time rules:
  // - Never auto-start a running timer on website open.
  // - If a stale unclosed session remained from a previous crashed/closed visit,
  //   archive its exact frozen accumulatedSeconds (never adding away time) and start fresh at 00:00.
  const [activeSession, setActiveSession] = useState<ActiveSessionState | null>(() => {
    const existing = getActiveSession();
    if (existing) {
      const frozenSec = Math.max(0, Math.floor(Number(existing.accumulatedSeconds) || 0));
      if (frozenSec >= 5) {
        const endTs =
          existing.pausedAt ||
          existing.lastActiveTimestamp ||
          existing.startTime + frozenSec * 1000;
        const archived: SessionRecord = {
          id: existing.id,
          startTime: existing.startTime,
          endTime: Math.max(existing.startTime, endTs),
          durationSeconds: frozenSec,
          targetMinutes: existing.targetMinutes || userProfile.dailyStudyMinutesGoal || 45,
          dateString: getLocalDateString(new Date(existing.startTime)),
          topics: existing.topics?.length ? existing.topics : ['Academic Focus'],
          wordsMastered: existing.wordsMastered || [],
          wordsReviewed: existing.wordsReviewed || [],
          quizQuestionsAnswered: existing.quizQuestionsAnswered || 0,
          quizQuestionsCorrect: existing.quizQuestionsCorrect || 0,
          flashcardsFlipped: existing.flashcardsFlipped || 0,
          mistakesResolved: existing.mistakesResolved || 0,
          status: 'completed'
        };
        try {
          saveCompletedSession(archived);
        } catch {
          // Non-blocking boot archive
        }
      }
      saveActiveSession(null);
    }
    return null;
  });

  const [totalUniqueWordsInDatabase, setTotalUniqueWordsInDatabase] = useState<number>(5213);
  const loadedVocabRef = useRef<VocabItem[]>([]);

  useEffect(() => {
    let active = true;
    let unsubGrandMaster: (() => void) | null = null;
    let removeVocabListener: (() => void) | null = null;

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let idleId: number | null = null;
    let timerId: number | null = null;

    const triggerLoad = () => {
      void Promise.all([
        import('../data/vocabularyData'),
        import('../data/academicLexiconEnrichment'),
        import('../utils/grandMasterAdapter')
      ])
        .then(([vocabMod, enrichMod, gmMod]) => {
          if (!active) return;

          const recomputeCount = () => {
            loadedVocabRef.current = vocabMod.VOCAB_DATABASE;
            const seen = new Set<string>();
            for (const item of enrichMod.getOxford30AsVocabItems()) {
              if (item.word) seen.add(item.word.toLowerCase().trim());
            }
            for (const item of vocabMod.VOCAB_DATABASE) {
              if (item.word) seen.add(item.word.toLowerCase().trim());
            }
            if (seen.size > 0) {
              setTotalUniqueWordsInDatabase(seen.size);
            }
          };

          recomputeCount();
          window.addEventListener(vocabMod.VOCAB_DB_LOADED_EVENT, recomputeCount);
          removeVocabListener = () =>
            window.removeEventListener(vocabMod.VOCAB_DB_LOADED_EVENT, recomputeCount);
          unsubGrandMaster = gmMod.onGrandMasterLoaded(recomputeCount);
          void gmMod.ensureGrandMasterLoaded();
        })
        .catch(() => {
          // Non-blocking background lexicon warmup
        });
    };

    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(triggerLoad, { timeout: 1200 });
    } else {
      timerId = window.setTimeout(triggerLoad, 350);
    }

    return () => {
      active = false;
      unsubGrandMaster?.();
      removeVocabListener?.();
      if (idleId !== null && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleId);
      }
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
    };
  }, []);

  const [activeSessionSeconds, setActiveSessionSeconds] = useState<number>(0);
  const activeSessionSecondsRef = useRef<number>(activeSessionSeconds);
  const activeSessionRef = useRef<ActiveSessionState | null>(activeSession);
  useEffect(() => {
    activeSessionRef.current = activeSession;
  }, [activeSession]);
  useEffect(() => {
    activeSessionSecondsRef.current = activeSessionSeconds;
  }, [activeSessionSeconds]);

  const [targetMinutesState, setTargetMinutesState] = useState<number>(() => {
    const saved = getActiveSession();
    return saved?.targetMinutes || userProfile.dailyStudyMinutesGoal || 45;
  });

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    const normalizedMsg = normalizeVietnameseText(msg);
    setToastMessage(normalizedMsg);
    setTimeout(() => {
      setToastMessage(prev => (prev === normalizedMsg ? null : prev));
    }, 4500);
  }, []);

  const triggerLevelUpCelebration = useCallback(
    (dayNumber: number, newLevel: number) => {
      setLevelUpModalData({ dayNumber, newLevel });
      showToast(
        `Hoàn thành 4/4 nhiệm vụ Ngày ${dayNumber} — Lên cấp Level ${newLevel}.`
      );
    },
    [showToast]
  );

  // Milestone Store Actions (Idempotent Level Engine + Calendar Streak Engine)
  const setCurrentDayNumber = useCallback((dayNumber: number) => {
    const clamped = Math.max(1, Math.min(60, dayNumber));
    const prev = milestoneStoreRef.current;
    const next: PersistedMilestoneStore = {
      ...prev,
      currentDayNumber: clamped,
      roadmapDays: {
        ...prev.roadmapDays,
        [clamped]: prev.roadmapDays[clamped] || createDefaultRoadmapDay(clamped)
      }
    };
    milestoneStoreRef.current = next;
    setMilestoneStore(next);
    saveMilestoneStore(next);
    setActiveChallengeDay(clamped);
    setChallengeSummary(getChallengeOverallSummary());
  }, []);

  const advanceToNextDay = useCallback(
    (fromDay?: number) => {
      const prev = milestoneStoreRef.current;
      const { updatedStore, nextDay } = advanceRoadmapToNextDay(prev, fromDay);
      milestoneStoreRef.current = updatedStore;
      setMilestoneStore(updatedStore);
      saveMilestoneStore(updatedStore);
      setActiveChallengeDay(nextDay);
      setChallengeSummary(getChallengeOverallSummary());
      setLevelUpModalData(null);
      showToast(`Đã chuyển sang Kỳ #${String(nextDay).padStart(2, '0')} / 60.`);
    },
    [showToast]
  );

  const checkAndAwardLevel = useCallback(
    (dayNumber: number): boolean => {
      const clampedDay = Math.max(1, Math.min(60, dayNumber));
      const prev = milestoneStoreRef.current;
      const result = evaluateDayMilestoneLevelUp(prev, clampedDay);
      if (result.leveledUp) {
        milestoneStoreRef.current = result.updatedStore;
        setMilestoneStore(result.updatedStore);
        saveMilestoneStore(result.updatedStore);
        triggerLevelUpCelebration(clampedDay, result.newLevel);
        return true;
      }
      return false;
    },
    [triggerLevelUpCelebration]
  );

  const completeTask = useCallback(
    (dayNumber: number, taskId: string) => {
      const clampedDay = Math.max(1, Math.min(60, dayNumber));
      const prev = milestoneStoreRef.current;
      const dayObj = prev.roadmapDays[clampedDay] || createDefaultRoadmapDay(clampedDay);
      const existingTask = dayObj.tasks.find(t => t.id === taskId);

      if (existingTask && existingTask.completed) {
        const evalRes = evaluateDayMilestoneLevelUp(prev, clampedDay);
        if (evalRes.leveledUp) {
          milestoneStoreRef.current = evalRes.updatedStore;
          setMilestoneStore(evalRes.updatedStore);
          saveMilestoneStore(evalRes.updatedStore);
          playTier4Stamp();
          triggerLevelUpCelebration(clampedDay, evalRes.newLevel);
        }
        return;
      }

      let newlyCompletedTitle: string | null = null;
      const updatedTasks = dayObj.tasks.map(t => {
        if (t.id === taskId) {
          newlyCompletedTitle = t.title;
          return { ...t, completed: true, status: 'done' as const };
        }
        return t;
      });

      const { updatedUser } = applyDailyStreakUpdate(prev.user);

      const intermediateStore: PersistedMilestoneStore = {
        ...prev,
        user: updatedUser,
        roadmapDays: {
          ...prev.roadmapDays,
          [clampedDay]: {
            ...dayObj,
            tasks: updatedTasks
          }
        }
      };

      const evalRes = evaluateDayMilestoneLevelUp(intermediateStore, clampedDay);
      milestoneStoreRef.current = evalRes.updatedStore;
      setMilestoneStore(evalRes.updatedStore);
      saveMilestoneStore(evalRes.updatedStore);

      if (evalRes.leveledUp) {
        playTier4Stamp();
        triggerLevelUpCelebration(clampedDay, evalRes.newLevel);
      } else if (newlyCompletedTitle) {
        playTier4Stamp();
        showToast(`✅ Đã hoàn thành nhiệm vụ: "${newlyCompletedTitle}"`);
      }
    },
    [showToast, triggerLevelUpCelebration]
  );

  const toggleTask = useCallback(
    (dayNumber: number, taskId: string) => {
      const clampedDay = Math.max(1, Math.min(60, dayNumber));
      const prev = milestoneStoreRef.current;
      const dayObj = prev.roadmapDays[clampedDay] || createDefaultRoadmapDay(clampedDay);
      let becameCompleted = false;

      const updatedTasks = dayObj.tasks.map(t => {
        if (t.id !== taskId) return t;
        const nextCompleted = !t.completed;
        if (nextCompleted) becameCompleted = true;
        return {
          ...t,
          completed: nextCompleted,
          status: (nextCompleted ? 'done' : 'todo') as 'done' | 'todo'
        };
      });

      const nextUser = becameCompleted
        ? applyDailyStreakUpdate(prev.user).updatedUser
        : prev.user;

      const intermediateStore: PersistedMilestoneStore = {
        ...prev,
        user: nextUser,
        roadmapDays: {
          ...prev.roadmapDays,
          [clampedDay]: {
            ...dayObj,
            tasks: updatedTasks
            // Note: rewardClaimed is NEVER reset to false when unchecking (strict idempotency!)
          }
        }
      };

      const evalRes = evaluateDayMilestoneLevelUp(intermediateStore, clampedDay);
      milestoneStoreRef.current = evalRes.updatedStore;
      setMilestoneStore(evalRes.updatedStore);
      saveMilestoneStore(evalRes.updatedStore);

      if (evalRes.leveledUp) {
        playTier4Stamp();
        triggerLevelUpCelebration(clampedDay, evalRes.newLevel);
      } else {
        playTier4Stamp();
        showToast('Đã cập nhật trạng thái nhiệm vụ trong ngày!');
      }
    },
    [showToast, triggerLevelUpCelebration]
  );

  const cycleTaskStatus = useCallback(
    (dayNumber: number, taskId: string) => {
      const clampedDay = Math.max(1, Math.min(60, dayNumber));
      const prev = milestoneStoreRef.current;
      const dayObj = prev.roadmapDays[clampedDay] || createDefaultRoadmapDay(clampedDay);
      let becameCompleted = false;

      const updatedTasks = dayObj.tasks.map(t => {
        if (t.id !== taskId) return t;
        const currentSt = t.completed ? 'done' : t.status || 'todo';
        const nextSt: 'done' | 'in_progress' | 'todo' =
          currentSt === 'todo' ? 'in_progress' : currentSt === 'in_progress' ? 'done' : 'todo';
        const nextCompleted = nextSt === 'done';
        if (nextCompleted) becameCompleted = true;
        return {
          ...t,
          status: nextSt,
          completed: nextCompleted
        };
      });

      const nextUser = becameCompleted
        ? applyDailyStreakUpdate(prev.user).updatedUser
        : prev.user;

      const intermediateStore: PersistedMilestoneStore = {
        ...prev,
        user: nextUser,
        roadmapDays: {
          ...prev.roadmapDays,
          [clampedDay]: {
            ...dayObj,
            tasks: updatedTasks
          }
        }
      };

      const evalRes = evaluateDayMilestoneLevelUp(intermediateStore, clampedDay);
      milestoneStoreRef.current = evalRes.updatedStore;
      setMilestoneStore(evalRes.updatedStore);
      saveMilestoneStore(evalRes.updatedStore);

      if (evalRes.leveledUp) {
        playTier4Stamp();
        triggerLevelUpCelebration(clampedDay, evalRes.newLevel);
      }
    },
    [triggerLevelUpCelebration]
  );

  const updateTaskTitle = useCallback(
    (dayNumber: number, taskId: string, newTitle: string) => {
      const trimmed = newTitle.trim();
      if (!trimmed) return;
      const clampedDay = Math.max(1, Math.min(60, dayNumber));
      const prev = milestoneStoreRef.current;
      const dayObj = prev.roadmapDays[clampedDay] || createDefaultRoadmapDay(clampedDay);
      const updatedTasks = dayObj.tasks.map(t =>
        t.id === taskId ? { ...t, title: trimmed } : t
      );
      const nextStore: PersistedMilestoneStore = {
        ...prev,
        roadmapDays: {
          ...prev.roadmapDays,
          [clampedDay]: {
            ...dayObj,
            tasks: updatedTasks
          }
        }
      };
      milestoneStoreRef.current = nextStore;
      setMilestoneStore(nextStore);
      saveMilestoneStore(nextStore);
      showToast('Đã lưu nội dung nhiệm vụ!');
    },
    [showToast]
  );

  const addCustomTask = useCallback(
    (dayNumber: number, title: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      const clampedDay = Math.max(1, Math.min(60, dayNumber));
      const prev = milestoneStoreRef.current;
      const dayObj = prev.roadmapDays[clampedDay] || createDefaultRoadmapDay(clampedDay);
      const newTask: TaskItem = {
        id: `custom_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
        title: trimmed,
        completed: false,
        status: 'todo',
        isCore: dayObj.tasks.filter(t => t.isCore).length < 4
      };
      const nextStore: PersistedMilestoneStore = {
        ...prev,
        roadmapDays: {
          ...prev.roadmapDays,
          [clampedDay]: {
            ...dayObj,
            tasks: [...dayObj.tasks, newTask]
          }
        }
      };
      milestoneStoreRef.current = nextStore;
      setMilestoneStore(nextStore);
      saveMilestoneStore(nextStore);
      showToast(`Đã thêm nhiệm vụ: "${trimmed}"`);
    },
    [showToast]
  );

  const deleteTask = useCallback(
    (dayNumber: number, taskId: string) => {
      const clampedDay = Math.max(1, Math.min(60, dayNumber));
      const prev = milestoneStoreRef.current;
      const dayObj = prev.roadmapDays[clampedDay] || createDefaultRoadmapDay(clampedDay);
      const nextStore: PersistedMilestoneStore = {
        ...prev,
        roadmapDays: {
          ...prev.roadmapDays,
          [clampedDay]: {
            ...dayObj,
            tasks: dayObj.tasks.filter(t => t.id !== taskId)
          }
        }
      };
      milestoneStoreRef.current = nextStore;
      setMilestoneStore(nextStore);
      saveMilestoneStore(nextStore);
      showToast('Đã xóa nhiệm vụ khỏi danh sách!');
    },
    [showToast]
  );

  const refreshStorageState = useCallback(() => {
    const activeUser = getActiveAuthUser();
    let resolvedProfile: UserProfileData = deepNormalizeText(defaultProfile);

    try {
      const savedProfile = localStorage.getItem('master_english_user_profile_v2');
      if (savedProfile) {
        resolvedProfile = sanitizeLegacyProfile(JSON.parse(savedProfile));
        localStorage.setItem('master_english_user_profile_v2', JSON.stringify(resolvedProfile));
      } else if (activeUser) {
        resolvedProfile = sanitizeLegacyProfile({
          name: deriveCleanDisplayName(activeUser.email, activeUser.name),
          email: activeUser.email
        });
        localStorage.setItem('master_english_user_profile_v2', JSON.stringify(resolvedProfile));
      }
    } catch {}

    setUserProfile(resolvedProfile);
    setCompletedSessions(getCompletedSessions());
    setWordProgressMap(getWordProgressMap());
    setMistakesCount(getPendingMistakesCount());
    const updatedChallengeSummary = getChallengeOverallSummary();
    setChallengeSummary(updatedChallengeSummary);
    setIsDarkMode(getSavedThemePreference() === 'dark');
    const loadedMs = loadMilestoneStore(resolvedProfile.name);
    milestoneStoreRef.current = loadedMs;
    setMilestoneStore(loadedMs);

    const savedActive = getActiveSession();
    const inMemoryActive = activeSessionRef.current;
    if (savedActive && inMemoryActive && savedActive.id === inMemoryActive.id) {
      setActiveSession(savedActive);
      const safeSec = Math.max(0, Math.floor(Number(savedActive.accumulatedSeconds) || 0));
      activeSessionSecondsRef.current = safeSec;
      setActiveSessionSeconds(safeSec);
      syncTimerSecondsRef.current?.(safeSec);
      if (savedActive.targetMinutes) {
        setTargetMinutesState(savedActive.targetMinutes);
      }
    } else if (!inMemoryActive) {
      // Never auto-start or resurrect a stale active session on refresh/sync:
      // a new session must always start cleanly from 00:00 when the user begins studying.
      if (savedActive) {
        saveActiveSession(null);
      }
      setActiveSession(null);
      activeSessionSecondsRef.current = 0;
      setActiveSessionSeconds(0);
      syncTimerSecondsRef.current?.(0);
      setTargetMinutesState(resolvedProfile.dailyStudyMinutesGoal || 45);
    }
  }, []);

  // Listen to Cloud Sync, Auth User Switch, Session updates, Active Day sync & Cross-Tab Storage updates
  useEffect(() => {
    const handleCloudSynced = () => {
      refreshStorageState();
    };
    const handleAuthUserChanged = (e: Event) => {
      const customEv = e as CustomEvent<ActiveAuthUserIdentity | null>;
      const nextUser = customEv.detail;
      if (!nextUser) {
        // Complete Sign-Out memory flush: zero out all user states
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setUserProfile(deepNormalizeText(defaultProfile));
        const cleanMs = createCleanMilestoneStore('');
        milestoneStoreRef.current = cleanMs;
        setMilestoneStore(cleanMs);
        setCompletedSessions([]);
        setWordProgressMap({});
        setMistakesCount(0);
        setChallengeSummary(getChallengeOverallSummary());
        setActiveSession(null);
        setActiveSessionSeconds(0);
        setLastCompletedSession(null);
        setLastEmailReportStatus(null);
        setIsSummaryModalOpen(false);
        setLevelUpModalData(null);
        return;
      }
      refreshStorageState();
    };
    const handleSessionUpdated = () => {
      setCompletedSessions(getCompletedSessions());
    };
    const handleWordProgressChanged = () => {
      setWordProgressMap(getWordProgressMap());
    };
    const handleActiveDayChanged = (e: Event) => {
      const customEv = e as CustomEvent<{ day?: number }>;
      const nextDay = customEv.detail?.day;
      setChallengeSummary(getChallengeOverallSummary());
      if (typeof nextDay === 'number' && nextDay >= 1 && nextDay <= 60) {
        const prev = milestoneStoreRef.current;
        if (prev.currentDayNumber === nextDay) return;
        const updated: PersistedMilestoneStore = {
          ...prev,
          currentDayNumber: nextDay,
          roadmapDays: {
            ...prev.roadmapDays,
            [nextDay]: prev.roadmapDays[nextDay] || createDefaultRoadmapDay(nextDay)
          }
        };
        milestoneStoreRef.current = updated;
        setMilestoneStore(updated);
        saveMilestoneStore(updated);
      }
    };
    const handleCrossTabStorage = (e: StorageEvent) => {
      if (
        e.key &&
        (e.key.startsWith('master_english_') ||
          e.key.startsWith('leximaster_') ||
          e.key.startsWith('ielts_60_'))
      ) {
        refreshStorageState();
      }
    };
    window.addEventListener('master-english-cloud-synced', handleCloudSynced);
    window.addEventListener(AUTH_USER_CHANGED_EVENT, handleAuthUserChanged);
    window.addEventListener('master-english-session-updated', handleSessionUpdated);
    window.addEventListener('master-english-word-progress-changed', handleWordProgressChanged);
    window.addEventListener('master-english-active-day-changed', handleActiveDayChanged);
    window.addEventListener('storage', handleCrossTabStorage);
    return () => {
      window.removeEventListener('master-english-cloud-synced', handleCloudSynced);
      window.removeEventListener(AUTH_USER_CHANGED_EVENT, handleAuthUserChanged);
      window.removeEventListener('master-english-session-updated', handleSessionUpdated);
      window.removeEventListener('master-english-word-progress-changed', handleWordProgressChanged);
      window.removeEventListener('master-english-active-day-changed', handleActiveDayChanged);
      window.removeEventListener('storage', handleCrossTabStorage);
    };
  }, [refreshStorageState]);

  // Modal summary state & Auto-email status
  const [lastCompletedSession, setLastCompletedSession] = useState<SessionRecord | null>(() => {
    const existing = getCompletedSessions();
    return existing.length > 0 ? existing[0] : null;
  });
  const [isSummaryModalOpen, setIsSummaryModalOpen] = useState<boolean>(false);
  const [lastEmailReportStatus, setLastEmailReportStatus] = useState<AutoEmailResult | null>(null);
  const [isAutoSendingEmail, setIsAutoSendingEmail] = useState<boolean>(false);

  // Guard ref to prevent duplicate session completion on rapid clicks
  const endingSessionIdRef = useRef<string | null>(null);

  // Timer Ref to tick every second when session is active
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const lastTickTimeRef = useRef<number>(Date.now());
  const syncTimerSecondsRef = useRef<((sec: number) => void) | null>(null);

  const setSyncedTimerSeconds = useCallback((sec: number) => {
    activeSessionSecondsRef.current = sec;
    setActiveSessionSeconds(sec);
    syncTimerSecondsRef.current?.(sec);
  }, []);

  const formatSeconds = useCallback((sec: number): string => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    if (m >= 60) {
      const h = Math.floor(m / 60);
      const remM = m % 60;
      return `${h}h ${String(remM).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
    }
    return `${m}m ${String(s).padStart(2, '0')}s`;
  }, []);

  const dispatchAutoEmailForSession = useCallback(
    async (
      completedSession: SessionRecord,
      updatedAllSessions: SessionRecord[],
      currentWordMap: Record<string, WordProgressRecord>,
      profile: UserProfileData,
      currentStreakVal: number,
      bestStreakVal: number
    ): Promise<AutoEmailResult> => {
      setIsAutoSendingEmail(true);
      try {
        const { triggerPostSessionAutoEmail } = await import('../services/gmailService');
        const res = await triggerPostSessionAutoEmail({
          studentName: profile.name || 'Học viên MASTER English',
          targetBand: profile.targetBand || 'BAND 7.0+',
          recipientEmail: profile.email || '',
          latestSession: completedSession,
          allSessions: updatedAllSessions,
          wordProgressMap: currentWordMap,
          currentStreak: currentStreakVal,
          bestStreak: bestStreakVal,
          configuredSessionTargetMinutes:
            completedSession.targetMinutes || profile.dailyStudyMinutesGoal || 45
        });
        setLastEmailReportStatus(res);
        if (res.status === 'sent') {
          showToast('Đã lưu phiên học thành công! Báo cáo chi tiết đã được gửi về email của bạn.');
        }
        return res;
      } finally {
        setIsAutoSendingEmail(false);
      }
    },
    [showToast]
  );

  // 5. SESSION CONTROLLERS: Start, Pause, Resume, End
  const resumeSession = useCallback(() => {
    const curr = activeSessionRef.current;
    if (!curr || curr.status === 'active') return;

    lastTickTimeRef.current = Date.now();
    const updated: ActiveSessionState = {
      ...curr,
      accumulatedSeconds: activeSessionSecondsRef.current,
      status: 'active',
      pausedAt: null,
      lastActiveTimestamp: Date.now()
    };
    activeSessionRef.current = updated;
    setActiveSession(updated);
    saveActiveSession(updated);
    showToast('▶ Tiếp tục phiên học.');
  }, [showToast]);

  const startSession = useCallback(
    (initialMode = 'Speed Quiz', targetMinutes = 45) => {
      const curr = activeSessionRef.current;
      if (curr) {
        if (curr.status === 'paused') {
          resumeSession();
        }
        return;
      }

      const now = Date.now();
      const newSession: ActiveSessionState = {
        id: `session_${now}_${Math.random().toString(36).substring(2, 6)}`,
        startTime: now,
        lastActiveTimestamp: now,
        accumulatedSeconds: 0,
        targetMinutes,
        status: 'active',
        pausedAt: null,
        topics: [initialMode],
        wordsMastered: [],
        wordsReviewed: [],
        quizQuestionsAnswered: 0,
        quizQuestionsCorrect: 0,
        flashcardsFlipped: 0,
        mistakesResolved: 0
      };

      endingSessionIdRef.current = null;
      lastTickTimeRef.current = now;
      setTargetMinutesState(targetMinutes);
      activeSessionRef.current = newSession;
      setActiveSession(newSession);
      setSyncedTimerSeconds(0);
      saveActiveSession(newSession);
      showToast('🚀 Đã bắt đầu phiên học mới! Bộ đếm thời gian bắt đầu từ 0s.');
    },
    [resumeSession, setSyncedTimerSeconds, showToast]
  );

  const setTargetMinutes = useCallback((mins: number) => {
    const safeMins = [15, 25, 45, 60].includes(mins) ? mins : 45;
    setTargetMinutesState(safeMins);
    setActiveSession(curr => {
      if (!curr) return null;
      const updated: ActiveSessionState = {
        ...curr,
        targetMinutes: safeMins
      };
      activeSessionRef.current = updated;
      saveActiveSession(updated);
      return updated;
    });
    setUserProfile(prev => {
      const updated = { ...prev, dailyStudyMinutesGoal: safeMins };
      try {
        localStorage.setItem('master_english_user_profile_v2', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  const pauseSessionInternal = useCallback(
    (silent = false) => {
      const curr = activeSessionRef.current;
      if (!curr || curr.status === 'paused') return;

      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }

      const exactFrozenSeconds = activeSessionSecondsRef.current;
      const now = Date.now();
      const updated: ActiveSessionState = {
        ...curr,
        accumulatedSeconds: exactFrozenSeconds,
        status: 'paused',
        pausedAt: now,
        lastActiveTimestamp: now
      };
      activeSessionRef.current = updated;
      setSyncedTimerSeconds(exactFrozenSeconds);
      setActiveSession(updated);
      saveActiveSession(updated);
      if (!silent) {
        showToast('⏸ Đã tạm dừng phiên học tại đúng thời điểm hiện tại.');
      }
    },
    [setSyncedTimerSeconds, showToast]
  );

  const pauseSession = useCallback(() => {
    pauseSessionInternal(false);
  }, [pauseSessionInternal]);

  const pauseSessionSilent = useCallback(() => {
    pauseSessionInternal(true);
  }, [pauseSessionInternal]);

  // Stop & persist study time synchronously when closing or reloading the website,
  // and clear ACTIVE_SESSION so reopening always starts a new session from 00:00.
  useEffect(() => {
    const finalizeSessionOnUnload = () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      const curr = activeSessionRef.current;
      if (!curr) {
        saveActiveSession(null);
        return;
      }
      if (endingSessionIdRef.current === curr.id) {
        saveActiveSession(null);
        return;
      }
      endingSessionIdRef.current = curr.id;

      const frozenSeconds = Math.max(0, Math.floor(activeSessionSecondsRef.current || 0));
      if (frozenSeconds >= 5) {
        const now = Date.now();
        const completed: SessionRecord = {
          id: curr.id,
          startTime: curr.startTime,
          endTime: now,
          durationSeconds: frozenSeconds,
          targetMinutes: curr.targetMinutes || userProfile.dailyStudyMinutesGoal || 45,
          dateString: getLocalDateString(new Date(curr.startTime)),
          topics: curr.topics?.length ? curr.topics : ['Academic Focus'],
          wordsMastered: curr.wordsMastered || [],
          wordsReviewed: curr.wordsReviewed || [],
          quizQuestionsAnswered: curr.quizQuestionsAnswered || 0,
          quizQuestionsCorrect: curr.quizQuestionsCorrect || 0,
          flashcardsFlipped: curr.flashcardsFlipped || 0,
          mistakesResolved: curr.mistakesResolved || 0,
          status: 'completed'
        };
        try {
          saveCompletedSession(completed);
        } catch {
          // Best-effort synchronous save during unload
        }
      }
      activeSessionRef.current = null;
      activeSessionSecondsRef.current = 0;
      saveActiveSession(null);
    };

    window.addEventListener('pagehide', finalizeSessionOnUnload);
    window.addEventListener('beforeunload', finalizeSessionOnUnload);
    return () => {
      window.removeEventListener('pagehide', finalizeSessionOnUnload);
      window.removeEventListener('beforeunload', finalizeSessionOnUnload);
    };
  }, [userProfile.dailyStudyMinutesGoal]);

  const endSession = useCallback((): SessionRecord | null => {
    const curr = activeSessionRef.current;
    if (!curr) {
      showToast('Không có phiên học nào đang diễn ra để kết thúc.');
      return null;
    }

    if (endingSessionIdRef.current === curr.id) {
      return null;
    }
    endingSessionIdRef.current = curr.id;

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    const endTime = Date.now();
    const rawActiveSeconds = activeSessionSecondsRef.current;
    const duration = Math.max(1, rawActiveSeconds);

    // Ensure reviewed words during session are also promoted to mastered/learned if user completed session
    const sessionMasteredIds = Array.from(
      new Set([...(curr.wordsMastered || []), ...(curr.wordsReviewed || [])])
    );

    if (sessionMasteredIds.length > 0) {
      const vocabList = loadedVocabRef.current;
      for (const wId of sessionMasteredIds) {
        const vocabMatch = vocabList.find(v => v.id === wId || v.word === wId);
        recordWordInteraction(
          wId,
          vocabMatch?.word || wId,
          'mastered',
          curr.topics[0] || 'Phiên học',
          vocabMatch
            ? { ipa: vocabMatch.ipa, meaning: vocabMatch.meaning, level: vocabMatch.level }
            : undefined
        );
      }
      setWordProgressMap(getWordProgressMap());
    }

    const completed: SessionRecord = {
      id: curr.id,
      startTime: curr.startTime,
      endTime,
      durationSeconds: duration,
      targetMinutes: curr.targetMinutes || userProfile.dailyStudyMinutesGoal || 45,
      dateString: getLocalDateString(new Date(curr.startTime)),
      topics: curr.topics.length > 0 ? curr.topics : ['Tự do'],
      wordsMastered: sessionMasteredIds,
      wordsReviewed: Array.from(new Set(curr.wordsReviewed || [])),
      quizQuestionsAnswered: curr.quizQuestionsAnswered || 0,
      quizQuestionsCorrect: curr.quizQuestionsCorrect || 0,
      flashcardsFlipped: curr.flashcardsFlipped || 0,
      mistakesResolved: curr.mistakesResolved || 0,
      status: 'completed'
    };

    try {
      saveCompletedSession(completed);
      const updatedAll = getCompletedSessions();
      setCompletedSessions(updatedAll);
      saveActiveSession(null);
      activeSessionRef.current = null;
      setActiveSession(null);
      setSyncedTimerTimerReset();
      setLastCompletedSession(completed);
      setLastEmailReportStatus(null);
      setIsSummaryModalOpen(true);

      // Update daily tasks & evaluate whether all 4 core tasks are completed to award +1 Level
      const prevMs = milestoneStoreRef.current;
      const targetDayNum = prevMs.currentDayNumber;
      const dayObj = prevMs.roadmapDays[targetDayNum] || createDefaultRoadmapDay(targetDayNum);
      const updatedTasks = dayObj.tasks.map(t => {
        if (
          t.id === CORE_TASK_IDS.COLLOCATIONS &&
          completed.quizQuestionsAnswered > 0
        ) {
          return { ...t, completed: true, status: 'done' as const };
        }
        if (
          t.id === CORE_TASK_IDS.MISTAKES &&
          (completed.mistakesResolved > 0 ||
            completed.topics.includes('Ngân Hàng Lỗi Sai'))
        ) {
          return { ...t, completed: true, status: 'done' as const };
        }
        if (t.id === CORE_TASK_IDS.VOCAB_15 && completed.wordsMastered.length > 0) {
          return { ...t, completed: true, status: 'done' as const };
        }
        return t;
      });

      const { updatedUser } = applyDailyStreakUpdate(prevMs.user);

      const candidateStore: PersistedMilestoneStore = {
        ...prevMs,
        user: {
          ...updatedUser,
          level: calculateVerifiedLevel(prevMs.roadmapDays, prevMs.completedDays)
        },
        roadmapDays: {
          ...prevMs.roadmapDays,
          [targetDayNum]: {
            ...dayObj,
            tasks: updatedTasks
          }
        }
      };

      const evalRes = evaluateDayMilestoneLevelUp(candidateStore, targetDayNum);
      milestoneStoreRef.current = evalRes.updatedStore;
      setMilestoneStore(evalRes.updatedStore);
      saveMilestoneStore(evalRes.updatedStore);

      if (evalRes.leveledUp && evalRes.claimedDayNumber) {
        playTier4Stamp();
        setLevelUpModalData({
          newLevel: evalRes.newLevel,
          dayNumber: evalRes.claimedDayNumber
        });
      }

      showToast('Đã lưu phiên học thành công!');
      return completed;
    } catch (err: any) {
      endingSessionIdRef.current = null;
      showToast(err.message || 'Lỗi lưu phiên học.');
      return null;
    }
  }, [
    userProfile.dailyStudyMinutesGoal,
    milestoneStore.currentDayNumber,
    showToast
  ]);

  function setSyncedTimerTimerReset() {
    activeSessionSecondsRef.current = 0;
    setActiveSessionSeconds(0);
    syncTimerSecondsRef.current?.(0);
  }

  const effectiveTargetMinutes =
    activeSession?.targetMinutes || targetMinutesState || userProfile.dailyStudyMinutesGoal || 45;
  const isRunning = Boolean(activeSession && activeSession.status === 'active');

  const togglePause = useCallback(
    (modeLabel = 'Academic Focus') => {
      const curr = activeSessionRef.current;
      if (!curr) {
        startSession(modeLabel, effectiveTargetMinutes);
      } else if (curr.status === 'active') {
        pauseSession();
      } else {
        resumeSession();
      }
    },
    [effectiveTargetMinutes, pauseSession, resumeSession, startSession]
  );

  const endAndSaveSession = useCallback((): SessionRecord | null => {
    return endSession();
  }, [endSession]);

  const retryLastSessionEmail = useCallback(async (): Promise<AutoEmailResult | null> => {
    const targetSession = lastCompletedSession || completedSessions[0] || null;
    if (!targetSession) return null;
    const streakCalc = calculateRealStreak(completedSessions);
    const effectiveStreak = Math.max(milestoneStore.user.streak || 1, streakCalc.currentStreak);
    return dispatchAutoEmailForSession(
      targetSession,
      completedSessions,
      wordProgressMap,
      userProfile,
      effectiveStreak,
      Math.max(effectiveStreak, streakCalc.bestStreak)
    );
  }, [
    lastCompletedSession,
    completedSessions,
    wordProgressMap,
    userProfile,
    milestoneStore.user.streak,
    dispatchAutoEmailForSession
  ]);

  const closeSummaryModal = useCallback(() => {
    setIsSummaryModalOpen(false);
  }, []);

  const closeLevelUpModal = useCallback(() => {
    setLevelUpModalData(null);
  }, []);

  // 6. REAL INTERACTION EVENT LOGGERS (with Automatic Task Triggering per Section III.1)
  const recordLearningWord = useCallback(
    (
      wordId: string,
      word: string,
      action: 'mastered' | 'unmastered' | 'reviewed',
      mode = 'Tra cứu',
      extra?: { ipa?: string; meaning?: string; level?: string }
    ) => {
      const { isNewlyMastered } = recordWordInteraction(wordId, word, action, mode, extra);
      setWordProgressMap(getWordProgressMap());

      // Auto-complete "Tra cứu và ghi nhớ 15 từ vựng học thuật" when user masters/saves a word in Dictionary or Spotlight
      if (action === 'mastered') {
        completeTask(milestoneStore.currentDayNumber, CORE_TASK_IDS.VOCAB_15);
      }

      setActiveSession(curr => {
        if (!curr) return null;
        const newMastered =
          (action === 'mastered' || isNewlyMastered) && !curr.wordsMastered.includes(wordId)
            ? [...curr.wordsMastered, wordId]
            : action === 'unmastered'
              ? curr.wordsMastered.filter(id => id !== wordId)
              : curr.wordsMastered;
        const newReviewed = !curr.wordsReviewed.includes(wordId)
          ? [...curr.wordsReviewed, wordId]
          : curr.wordsReviewed;
        const newTopics = !curr.topics.includes(mode) ? [...curr.topics, mode] : curr.topics;

        const updated: ActiveSessionState = {
          ...curr,
          accumulatedSeconds: activeSessionSecondsRef.current,
          wordsMastered: newMastered,
          wordsReviewed: newReviewed,
          topics: newTopics
        };
        activeSessionRef.current = updated;
        saveActiveSession(updated);
        return updated;
      });
    },
    [completeTask, milestoneStore.currentDayNumber]
  );

  const recordQuizEvent = useCallback(
    (
      wordId: string,
      word: string,
      isCorrect: boolean,
      mode: string,
      extra?: { ipa?: string; meaning?: string }
    ) => {
      recordWordInteraction(wordId, word, isCorrect ? 'quiz_correct' : 'quiz_wrong', mode, extra);
      setWordProgressMap(getWordProgressMap());
      setMistakesCount(getPendingMistakesCount());

      // Update active session if running
      setActiveSession(curr => {
        const session = curr || {
          id: `session_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          startTime: Date.now(),
          lastActiveTimestamp: Date.now(),
          accumulatedSeconds: activeSessionSecondsRef.current,
          status: 'active',
          pausedAt: null,
          topics: [mode],
          wordsMastered: [],
          wordsReviewed: [],
          quizQuestionsAnswered: 0,
          quizQuestionsCorrect: 0,
          flashcardsFlipped: 0,
          mistakesResolved: 0
        };

        const updated: ActiveSessionState = {
          ...session,
          accumulatedSeconds: activeSessionSecondsRef.current,
          quizQuestionsAnswered: session.quizQuestionsAnswered + 1,
          quizQuestionsCorrect: isCorrect
            ? session.quizQuestionsCorrect + 1
            : session.quizQuestionsCorrect,
          wordsReviewed: !session.wordsReviewed.includes(wordId)
            ? [...session.wordsReviewed, wordId]
            : session.wordsReviewed,
          topics: !session.topics.includes(mode) ? [...session.topics, mode] : session.topics
        };
        activeSessionRef.current = updated;
        saveActiveSession(updated);
        return updated;
      });
    },
    []
  );

  const recordFlashcardFlip = useCallback((wordId: string, word: string) => {
    recordWordInteraction(wordId, word, 'reviewed', 'Flashcard 3D');
    setWordProgressMap(getWordProgressMap());

    setActiveSession(curr => {
      if (!curr) return null;
      const updated: ActiveSessionState = {
        ...curr,
        accumulatedSeconds: activeSessionSecondsRef.current,
        flashcardsFlipped: curr.flashcardsFlipped + 1,
        wordsReviewed: !curr.wordsReviewed.includes(wordId)
          ? [...curr.wordsReviewed, wordId]
          : curr.wordsReviewed,
        topics: !curr.topics.includes('Flashcard 3D')
          ? [...curr.topics, 'Flashcard 3D']
          : curr.topics
      };
      activeSessionRef.current = updated;
      saveActiveSession(updated);
      return updated;
    });
  }, []);

  const recordMistakeCleared = useCallback(
    (_wordId: string) => {
      setMistakesCount(getPendingMistakesCount());
      // Automatically complete "Ôn tập các câu trong Ngân hàng lỗi sai"
      completeTask(milestoneStore.currentDayNumber, CORE_TASK_IDS.MISTAKES);

      setActiveSession(curr => {
        if (!curr) return null;
        const updated: ActiveSessionState = {
          ...curr,
          accumulatedSeconds: activeSessionSecondsRef.current,
          mistakesResolved: curr.mistakesResolved + 1
        };
        activeSessionRef.current = updated;
        saveActiveSession(updated);
        return updated;
      });
    },
    [completeTask, milestoneStore.currentDayNumber]
  );

  // 7. REAL TOTAL METRICS (Derived strictly from verified data & Milestone Engine)
  const totalUniqueMasteredWords = React.useMemo(
    () =>
      Object.keys(wordProgressMap).filter(
        id => wordProgressMap[id].status === 'mastered'
      ).length,
    [wordProgressMap]
  );

  const { currentStreak: sessionStreak, bestStreak: sessionBestStreak } = React.useMemo(
    () => calculateRealStreak(completedSessions),
    [completedSessions]
  );

  // Unified Calendar Streak (Section II.2)
  const realStreak = Math.max(milestoneStore.user.streak || 0, sessionStreak);
  const bestStreak = Math.max(realStreak, sessionBestStreak);
  const userLevel = Math.max(1, Math.floor(Number(milestoneStore.user.level) || 1));

  const totalValidStudySecondsAllTime = React.useMemo(
    () =>
      completedSessions.reduce(
        (acc, s) => acc + (s.durationSeconds || 0),
        0
      ),
    [completedSessions]
  );

  // 8. PROFILE UPDATE & COMPLETION (strictly calculated from user-entered personal fields)
  const profileCompletionPercent = React.useMemo(() => {
    const userEnteredFields = [
      userProfile.name?.trim(),
      userProfile.email?.trim(),
      userProfile.gender?.trim(),
      userProfile.dob?.trim(),
      userProfile.location?.trim(),
      userProfile.studentCategory?.trim()
    ];
    const filledCount = userEnteredFields.filter(Boolean).length;
    return Math.round((filledCount / userEnteredFields.length) * 100);
  }, [userProfile]);

  const updateUserProfile = useCallback(
    (data: Partial<UserProfileData>) => {
      setUserProfile(prev => {
        const updated = deepNormalizeText({ ...prev, ...data });
        try {
          localStorage.setItem('master_english_user_profile_v2', JSON.stringify(updated));
          void dataRepository.syncUserProfileData(updated, isDarkMode ? 'dark' : 'light');
        } catch (err) {
          console.error('Failed to save profile', err);
        }
        return updated;
      });

      if (data.name && typeof data.name === 'string' && data.name.trim()) {
        const cleanName = data.name.trim();
        setMilestoneStore(curr => {
          if (curr.user.name === cleanName) return curr;
          const next = {
            ...curr,
            user: {
              ...curr.user,
              name: cleanName
            }
          };
          saveMilestoneStore(next);
          return next;
        });
      }
      showToast('✨ Đã lưu thông tin hồ sơ học viên thành công!');
    },
    [isDarkMode, showToast]
  );

  const staticElapsedSeconds = activeSession ? activeSessionSeconds : 0;
  const staticRemainingSeconds = Math.max(0, effectiveTargetMinutes * 60 - staticElapsedSeconds);
  const staticFormattedTime = formatSeconds(activeSessionSeconds);

  const analyticsContextValue = React.useMemo<AnalyticsContextType>(
    () => ({
      isDarkMode,
      toggleTheme,
      user: {
        ...milestoneStore.user,
        name: userProfile.name || milestoneStore.user.name,
        streak: realStreak
      },
      userLevel,
      roadmapDays: milestoneStore.roadmapDays,
      currentDayNumber: milestoneStore.currentDayNumber,
      setCurrentDayNumber,
      advanceToNextDay,
      session: {
        isRunning: Boolean(activeSession && activeSession.status === 'active'),
        startTime: activeSession ? activeSession.startTime : null,
        elapsedSeconds: activeSessionSeconds
      },
      completeTask,
      toggleTask,
      cycleTaskStatus,
      updateTaskTitle,
      addCustomTask,
      deleteTask,
      checkAndAwardLevel,
      levelUpModalData,
      closeLevelUpModal,
      activeSession,
      activeSessionSeconds,
      elapsedSeconds: staticElapsedSeconds,
      remainingSeconds: staticRemainingSeconds,
      targetMinutes: effectiveTargetMinutes,
      setTargetMinutes,
      isRunning,
      togglePause,
      endAndSaveSession,
      formattedActiveSessionTime: staticFormattedTime,
      isSessionActive: Boolean(activeSession && activeSession.status === 'active'),
      isSessionPaused: Boolean(activeSession && activeSession.status === 'paused'),
      startSession,
      pauseSession,
      resumeSession,
      endSession,
      completedSessions,
      wordProgressMap,
      totalUniqueMasteredWords,
      totalUniqueWordsInDatabase,
      realStreak,
      bestStreak,
      totalValidStudySecondsAllTime,
      mistakesCount,
      challengeSummary,
      refreshStorageState,
      recordLearningWord,
      recordQuizEvent,
      recordFlashcardFlip,
      recordMistakeCleared,
      lastCompletedSession,
      isSummaryModalOpen,
      closeSummaryModal,
      lastEmailReportStatus,
      isAutoSendingEmail,
      retryLastSessionEmail,
      userProfile,
      updateUserProfile,
      profileCompletionPercent,
      toastMessage,
      showToast
    }),
    [
      isDarkMode,
      toggleTheme,
      milestoneStore.user,
      milestoneStore.roadmapDays,
      milestoneStore.currentDayNumber,
      userProfile,
      realStreak,
      userLevel,
      setCurrentDayNumber,
      advanceToNextDay,
      activeSession,
      activeSessionSeconds,
      completeTask,
      toggleTask,
      cycleTaskStatus,
      updateTaskTitle,
      addCustomTask,
      deleteTask,
      checkAndAwardLevel,
      levelUpModalData,
      closeLevelUpModal,
      staticElapsedSeconds,
      staticRemainingSeconds,
      effectiveTargetMinutes,
      setTargetMinutes,
      isRunning,
      togglePause,
      endAndSaveSession,
      staticFormattedTime,
      startSession,
      pauseSession,
      resumeSession,
      endSession,
      completedSessions,
      wordProgressMap,
      totalUniqueMasteredWords,
      totalUniqueWordsInDatabase,
      bestStreak,
      totalValidStudySecondsAllTime,
      mistakesCount,
      challengeSummary,
      refreshStorageState,
      recordLearningWord,
      recordQuizEvent,
      recordFlashcardFlip,
      recordMistakeCleared,
      lastCompletedSession,
      isSummaryModalOpen,
      closeSummaryModal,
      lastEmailReportStatus,
      isAutoSendingEmail,
      retryLastSessionEmail,
      updateUserProfile,
      profileCompletionPercent,
      toastMessage,
      showToast
    ]
  );

  return (
    <AnalyticsContext.Provider value={analyticsContextValue}>
      <FocusTimerEngineProvider
        activeSession={activeSession}
        effectiveTargetMinutes={effectiveTargetMinutes}
        setTargetMinutes={setTargetMinutes}
        isRunning={isRunning}
        togglePause={togglePause}
        startSession={startSession}
        pauseSession={pauseSession}
        pauseSessionSilent={pauseSessionSilent}
        resumeSession={resumeSession}
        endAndSaveSession={endAndSaveSession}
        activeSessionRef={activeSessionRef}
        activeSessionSecondsRef={activeSessionSecondsRef}
        syncTimerSecondsRef={syncTimerSecondsRef}
        timerRef={timerRef}
        lastTickTimeRef={lastTickTimeRef}
        formatSeconds={formatSeconds}
      >
        {children}
      </FocusTimerEngineProvider>

      {/* Milestone Daily Dispatch Modal (Newsroom Vintage Editorial) */}
      <MilestoneDispatchModal
        isOpen={Boolean(levelUpModalData)}
        dayNumber={levelUpModalData?.dayNumber ?? 1}
        newLevel={levelUpModalData?.newLevel ?? userLevel}
        streak={realStreak}
        onNextDay={() => {
          advanceToNextDay(levelUpModalData?.dayNumber);
        }}
        onClose={closeLevelUpModal}
      />

      {/* Global Real Toast Notification (GPU-only, zero backdrop-blur repaint) */}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-[#1A1A1A]/95 text-white border border-[#C81E1E]/60 shadow-[3px_3px_0_#181614] text-xs font-semibold flex items-center gap-2 editorial-view-enter">
          <span className="w-2 h-2 rounded-full bg-[#C81E1E]" />
          <span>{toastMessage}</span>
        </div>
      )}
    </AnalyticsContext.Provider>
  );
};

interface FocusTimerEngineProviderProps {
  children: React.ReactNode;
  activeSession: ActiveSessionState | null;
  effectiveTargetMinutes: number;
  setTargetMinutes: (mins: number) => void;
  isRunning: boolean;
  togglePause: (modeLabel?: string) => void;
  startSession: (initialMode?: string, targetMinutes?: number) => void;
  pauseSession: () => void;
  pauseSessionSilent: () => void;
  resumeSession: () => void;
  endAndSaveSession: () => SessionRecord | null;
  activeSessionRef: React.MutableRefObject<ActiveSessionState | null>;
  activeSessionSecondsRef: React.MutableRefObject<number>;
  syncTimerSecondsRef: React.MutableRefObject<((sec: number) => void) | null>;
  timerRef: React.MutableRefObject<NodeJS.Timeout | null>;
  lastTickTimeRef: React.MutableRefObject<number>;
  formatSeconds: (sec: number) => string;
}

const FocusTimerEngineProvider: React.FC<FocusTimerEngineProviderProps> = React.memo(
  ({
    children,
    activeSession,
    effectiveTargetMinutes,
    setTargetMinutes,
    isRunning,
    togglePause,
    startSession,
    pauseSession,
    pauseSessionSilent,
    resumeSession,
    endAndSaveSession,
    activeSessionRef,
    activeSessionSecondsRef,
    syncTimerSecondsRef,
    timerRef,
    lastTickTimeRef,
    formatSeconds
  }) => {
    const [liveSeconds, setLiveSeconds] = useState<number>(() => activeSessionSecondsRef.current);

    useEffect(() => {
      syncTimerSecondsRef.current = (sec: number) => {
        setLiveSeconds(sec);
      };
      return () => {
        syncTimerSecondsRef.current = null;
      };
    }, [syncTimerSecondsRef]);

    useEffect(() => {
      if (!activeSession) {
        setLiveSeconds(0);
      } else if (typeof activeSession.accumulatedSeconds === 'number') {
        setLiveSeconds(activeSessionSecondsRef.current);
      }
    }, [activeSession?.id, activeSession?.status, activeSessionSecondsRef]);

    const lastUserInteractionRef = useRef<number>(Date.now());
    const IDLE_AUTO_PAUSE_MS = 5 * 60 * 1000; // Auto-pause after 5 minutes of no real user activity

    // Track real studying activity (clicks, typing, scrolling, touch, mouse)
    useEffect(() => {
      let lastRecorded = 0;
      const markActive = () => {
        const now = Date.now();
        if (now - lastRecorded >= 1000) {
          lastRecorded = now;
          lastUserInteractionRef.current = now;
        }
      };
      const events: (keyof WindowEventMap)[] = [
        'pointerdown',
        'keydown',
        'scroll',
        'wheel',
        'touchstart',
        'mousemove'
      ];
      events.forEach((ev) => window.addEventListener(ev, markActive, { passive: true }));
      return () => {
        events.forEach((ev) => window.removeEventListener(ev, markActive));
      };
    }, []);

    useEffect(() => {
      if (!activeSession || activeSession.status !== 'active') {
        if (timerRef.current) clearInterval(timerRef.current);
        return;
      }

      const startedAt = Date.now();
      lastTickTimeRef.current = startedAt;
      lastUserInteractionRef.current = startedAt;

      timerRef.current = setInterval(() => {
        // Strictly refuse to count while tab is hidden
        if (document.visibilityState !== 'visible') {
          lastTickTimeRef.current = Date.now();
          return;
        }

        const now = Date.now();

        // Auto-pause if user walked away (idle >= 5 minutes)
        if (now - lastUserInteractionRef.current >= IDLE_AUTO_PAUSE_MS) {
          pauseSessionSilent();
          return;
        }

        // Always advance strictly by +1 real active second — never jump across away/sleep gaps
        if (now - lastTickTimeRef.current < 850) {
          return;
        }
        lastTickTimeRef.current = now;

        const nextSec = activeSessionSecondsRef.current + 1;
        activeSessionSecondsRef.current = nextSec;
        setLiveSeconds(nextSec);

        const curr = activeSessionRef.current;
        if (curr) {
          const updated: ActiveSessionState = {
            ...curr,
            accumulatedSeconds: nextSec,
            lastActiveTimestamp: now
          };
          activeSessionRef.current = updated;
          saveActiveSession(updated);
        }
      }, 1000);

      return () => {
        if (timerRef.current) clearInterval(timerRef.current);
      };
    }, [
      activeSession?.status,
      activeSession?.id,
      activeSessionRef,
      activeSessionSecondsRef,
      lastTickTimeRef,
      pauseSessionSilent,
      timerRef
    ]);

    // Freeze & pause immediately when switching tabs / minimizing; never add away time on return
    useEffect(() => {
      const handleVisibilityChange = () => {
        const now = Date.now();
        lastTickTimeRef.current = now;
        if (document.visibilityState === 'hidden') {
          if (activeSessionRef.current?.status === 'active') {
            pauseSessionSilent();
          }
        } else {
          lastUserInteractionRef.current = now;
        }
      };
      document.addEventListener('visibilitychange', handleVisibilityChange);
      return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
    }, [activeSessionRef, lastTickTimeRef, pauseSessionSilent]);

    const elapsedSeconds = activeSession ? liveSeconds : 0;
    const remainingSeconds = Math.max(0, effectiveTargetMinutes * 60 - elapsedSeconds);

    const prevRemainingTimerRef = useRef<number>(remainingSeconds);
    useEffect(() => {
      if (prevRemainingTimerRef.current > 0 && remainingSeconds === 0 && isRunning) {
        playTier5TimerBell();
      }
      prevRemainingTimerRef.current = remainingSeconds;
    }, [remainingSeconds, isRunning]);

    const timerContextValue = React.useMemo<FocusTimerContextType>(
      () => ({
        activeSessionSeconds: liveSeconds,
        elapsedSeconds,
        remainingSeconds,
        formattedActiveSessionTime: formatSeconds(liveSeconds),
        targetMinutes: effectiveTargetMinutes,
        setTargetMinutes,
        isRunning,
        isSessionActive: Boolean(activeSession && activeSession.status === 'active'),
        isSessionPaused: Boolean(activeSession && activeSession.status === 'paused'),
        activeSession,
        togglePause,
        startSession,
        pauseSession,
        resumeSession,
        endAndSaveSession
      }),
      [
        liveSeconds,
        elapsedSeconds,
        remainingSeconds,
        formatSeconds,
        effectiveTargetMinutes,
        setTargetMinutes,
        isRunning,
        activeSession,
        togglePause,
        startSession,
        pauseSession,
        resumeSession,
        endAndSaveSession
      ]
    );

    return (
      <FocusTimerContext.Provider value={timerContextValue}>
        {children}
      </FocusTimerContext.Provider>
    );
  }
);

export const useAnalytics = () => {
  const context = useContext(AnalyticsContext);
  if (!context) {
    throw new Error('useAnalytics must be used within an AnalyticsProvider');
  }
  return context;
};

export const useFocusTimer = () => {
  const timerCtx = useContext(FocusTimerContext);
  const analyticsCtx = useContext(AnalyticsContext);
  if (timerCtx) {
    return timerCtx;
  }
  if (!analyticsCtx) {
    throw new Error('useFocusTimer must be used within an AnalyticsProvider');
  }
  return {
    activeSessionSeconds: analyticsCtx.activeSessionSeconds,
    elapsedSeconds: analyticsCtx.elapsedSeconds,
    remainingSeconds: analyticsCtx.remainingSeconds,
    formattedActiveSessionTime: analyticsCtx.formattedActiveSessionTime,
    targetMinutes: analyticsCtx.targetMinutes,
    setTargetMinutes: analyticsCtx.setTargetMinutes,
    isRunning: analyticsCtx.isRunning,
    isSessionActive: analyticsCtx.isSessionActive,
    isSessionPaused: analyticsCtx.isSessionPaused,
    activeSession: analyticsCtx.activeSession,
    togglePause: analyticsCtx.togglePause,
    startSession: analyticsCtx.startSession,
    pauseSession: analyticsCtx.pauseSession,
    resumeSession: analyticsCtx.resumeSession,
    endAndSaveSession: analyticsCtx.endAndSaveSession
  };
};


