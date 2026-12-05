import { User } from '@supabase/supabase-js';
import {
  getSupabaseClient,
  getSupabaseConfigStatus,
  isSupabaseConfigured,
  SupabaseConfigStatus
} from './supabaseClient';
import {
  SessionRecord,
  ActiveSessionState,
  WordProgressRecord,
  STORAGE_KEYS as LEARNING_KEYS
} from './learningStorage';
import {
  ChallengeProgressData,
  DayCompletionStatus,
  WritingSubmissionRecord
} from '../utils/challengeStorage';
import { deepNormalizeText } from '../utils/textNormalization';
import { getActiveAuthUser, setActiveAuthUser } from '../utils/userStorageScope';
import {
  EXTENDED_STORAGE_KEYS,
  syncAllExtendedCloudTables,
  syncArchiveRecordCard,
  loadLocalCorrectionItems
} from './cloudSyncModules';

/**
 * MASTER ENGLISH IELTS — DATA REPOSITORY & 2-WAY CLOUD SYNC SERVICE
 *
 * Hợp nhất hoàn toàn về 12 bảng Supabase duy nhất (không trùng lặp):
 * - 5 bảng lõi quản lý trực tiếp bởi DataRepositoryService:
 *   press_card_profiles, study_sessions, active_sessions, challenge_60_progress, workspace_todos
 * - 7 bảng chuyên mục mở rộng quản lý bởi cloudSyncModules.ts:
 *   translation_progress, user_documents, workshop_submissions, study_activity_logs,
 *   correction_items, archive_record_cards, editorial_ai_messages
 */

export type RepositoryAuthState = 'local_mode' | 'unauthenticated' | 'authenticated';
export type RepositorySyncStatus =
  | 'local_only'
  | 'idle'
  | 'checking'
  | 'syncing'
  | 'synced'
  | 'offline_pending'
  | 'error';

export interface PendingSyncMutation {
  id: string;
  entity:
    | 'press_card_profile'
    | 'study_session'
    | 'active_session'
    | 'archive_record_card'
    | 'challenge_60'
    | 'workspace_todos';
  recordId: string;
  updatedAt: number;
  payload: any;
}

export interface CloudSyncSummaryReport {
  syncedAt: string;
  syncedAtLocal: string;
  sessionsSynced: number;
  wordsSynced: number;
  mistakesSynced: number;
  challengeDaysSynced: number;
  todosSynced: number;
  structuresSynced?: number;
  trigger: 'manual' | 'auto_login' | 'online_recovery' | 'visibility_refresh';
}

export interface RepositorySnapshot {
  configStatus: SupabaseConfigStatus;
  authState: RepositoryAuthState;
  syncStatus: RepositorySyncStatus;
  user: {
    id: string;
    email: string;
    provider: string;
  } | null;
  pendingSyncCount: number;
  lastSyncedAt: string | null;
  lastSyncReport: CloudSyncSummaryReport | null;
  lastError: string | null;
}


export interface WorkspaceTodoRecord {
  id: number;
  text: string;
  date: string;
  done: boolean;
}

const PENDING_SYNC_STORAGE_KEY = 'master_english_pending_sync_v1';
const LAST_SYNC_META_STORAGE_KEY = 'master_english_last_cloud_sync_meta_v1';
const PROFILE_UPDATED_AT_KEY = 'master_english_profile_updated_at_v1';

type RepositoryListener = (snapshot: RepositorySnapshot) => void;

function safeReadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return deepNormalizeText(JSON.parse(raw)) as T;
  } catch {
    return fallback;
  }
}

function isSupabaseHttp2xx(res: { error: any; status?: number }): boolean {
  if (res.error) return false;
  if (typeof res.status === 'number' && (res.status < 200 || res.status >= 300)) {
    return false;
  }
  return true;
}

class DataRepositoryService {
  private listeners: Set<RepositoryListener> = new Set();
  private currentUser: User | null = null;
  private syncStatus: RepositorySyncStatus = isSupabaseConfigured() ? 'idle' : 'local_only';
  private lastError: string | null = null;
  private isSyncingNow = false;
  private lastAutoSyncTimestamp = 0;
  private initialized = false;

  constructor() {
    this.initSubscriptions();
  }

  private initSubscriptions(): void {
    if (this.initialized) return;
    this.initialized = true;

    const client = getSupabaseClient();
    if (!client) {
      this.syncStatus = 'local_only';
      return;
    }

    // 1. Kiểm tra phiên đăng nhập hiện có
    client.auth
      .getSession()
      .then(({ data, error }) => {
        if (error) {
          this.lastError = error.message;
        }
        const prevUserId = this.currentUser?.id;
        this.currentUser = data.session?.user ?? null;
        if (this.currentUser) {
          setActiveAuthUser({
            id: this.currentUser.id,
            email: this.currentUser.email || '',
            name:
              (this.currentUser.user_metadata?.full_name as string) ||
              (this.currentUser.user_metadata?.name as string),
            provider: 'supabase'
          });
        }
        this.updateSyncStatusFromQueue();
        this.notifyListeners();

        if (this.currentUser && this.currentUser.id !== prevUserId) {
          void this.syncAllDataWithCloud('auto_login');
        }
      })
      .catch((err) => {
        this.lastError = err?.message || 'Không thể kiểm tra phiên đăng nhập';
        this.notifyListeners();
      });

    // 2. Lắng nghe thay đổi trạng thái đăng nhập (Sign In / Sign Out / Token Refresh)
    client.auth.onAuthStateChange((event, session) => {
      const prevUserId = this.currentUser?.id;
      this.currentUser = session?.user ?? null;
      if (this.currentUser) {
        setActiveAuthUser({
          id: this.currentUser.id,
          email: this.currentUser.email || '',
          name:
            (this.currentUser.user_metadata?.full_name as string) ||
            (this.currentUser.user_metadata?.name as string),
          provider: 'supabase'
        });
      }
      this.updateSyncStatusFromQueue();
      this.notifyListeners();

      if (
        this.currentUser &&
        (event === 'SIGNED_IN' || (event === 'INITIAL_SESSION' && this.currentUser.id !== prevUserId))
      ) {
        void this.syncAllDataWithCloud('auto_login');
      }
    });

    // 3. Tự động đồng bộ khi trình duyệt có mạng trở lại hoặc chuyển đổi thiết bị/tab
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        if (this.currentUser && isSupabaseConfigured()) {
          void this.syncAllDataWithCloud('online_recovery');
        }
      });

      document.addEventListener('visibilitychange', () => {
        if (
          document.visibilityState === 'visible' &&
          this.currentUser &&
          isSupabaseConfigured() &&
          Date.now() - this.lastAutoSyncTimestamp > 45_000
        ) {
          void this.syncAllDataWithCloud('visibility_refresh');
        }
      });
    }
  }

  private updateSyncStatusFromQueue(): void {
    if (!isSupabaseConfigured()) {
      this.syncStatus = 'local_only';
      return;
    }
    const pending = this.getPendingQueue();
    if (pending.length > 0) {
      this.syncStatus = 'offline_pending';
    } else if (this.syncStatus === 'local_only') {
      this.syncStatus = 'idle';
    }
  }

  public getPendingQueue(): PendingSyncMutation[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(PENDING_SYNC_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private savePendingQueue(queue: PendingSyncMutation[]): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(PENDING_SYNC_STORAGE_KEY, JSON.stringify(queue));
      this.updateSyncStatusFromQueue();
      this.notifyListeners();
    } catch (err) {
      console.error('[DataRepository] Không thể lưu hàng đợi đồng bộ:', err);
    }
  }

  public enqueueMutation(mutation: Omit<PendingSyncMutation, 'id'>): void {
    const queue = this.getPendingQueue();
    const compositeId = `${mutation.entity}:${mutation.recordId}`;
    const existingIdx = queue.findIndex((item) => item.id === compositeId);

    const nextItem: PendingSyncMutation = {
      ...mutation,
      id: compositeId
    };

    if (existingIdx >= 0) {
      if (nextItem.updatedAt >= queue[existingIdx].updatedAt) {
        queue[existingIdx] = nextItem;
      }
    } else {
      queue.push(nextItem);
    }

    this.savePendingQueue(queue);
  }

  public getLastSyncMeta(): { lastSyncedAt: string | null; report: CloudSyncSummaryReport | null } {
    if (typeof window === 'undefined') return { lastSyncedAt: null, report: null };
    try {
      const raw = localStorage.getItem(LAST_SYNC_META_STORAGE_KEY);
      if (!raw) return { lastSyncedAt: null, report: null };
      const parsed = JSON.parse(raw);
      return {
        lastSyncedAt: parsed?.lastSyncedAt || null,
        report: parsed?.report || null
      };
    } catch {
      return { lastSyncedAt: null, report: null };
    }
  }

  private saveLastSyncMeta(isoTime: string, report: CloudSyncSummaryReport): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(
        LAST_SYNC_META_STORAGE_KEY,
        JSON.stringify({ lastSyncedAt: isoTime, report })
      );
    } catch {
      // Ignore storage error
    }
  }

  public getSnapshot(): RepositorySnapshot {
    const configStatus = getSupabaseConfigStatus();
    const activeScopedUser = getActiveAuthUser();
    const effectiveUser = this.currentUser
      ? {
          id: this.currentUser.id,
          email: this.currentUser.email || '',
          provider:
            (this.currentUser?.app_metadata?.provider as string) ||
            (this.currentUser?.identities?.[0]?.provider as string) ||
            'email'
        }
      : activeScopedUser
        ? {
            id: activeScopedUser.id,
            email: activeScopedUser.email,
            provider: activeScopedUser.provider
          }
        : null;

    let authState: RepositoryAuthState = 'local_mode';
    if (configStatus.isConfigured || effectiveUser) {
      authState = effectiveUser ? 'authenticated' : 'unauthenticated';
    }

    const meta = this.getLastSyncMeta();

    return {
      configStatus,
      authState,
      syncStatus: this.syncStatus,
      user: effectiveUser,
      pendingSyncCount: this.getPendingQueue().length,
      lastSyncedAt: meta.lastSyncedAt,
      lastSyncReport: meta.report,
      lastError: this.lastError
    };
  }

  public subscribe(listener: RepositoryListener): () => void {
    this.listeners.add(listener);
    const snapshot = this.getSnapshot();
    if (typeof queueMicrotask === 'function') {
      queueMicrotask(() => {
        if (this.listeners.has(listener)) {
          listener(snapshot);
        }
      });
    } else {
      setTimeout(() => {
        if (this.listeners.has(listener)) {
          listener(snapshot);
        }
      }, 0);
    }
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners(): void {
    const snapshot = this.getSnapshot();
    const dispatch = () => {
      this.listeners.forEach((listener) => {
        try {
          listener(snapshot);
        } catch (err) {
          console.error('[DataRepository] Listener error:', err);
        }
      });
    };
    if (typeof queueMicrotask === 'function') {
      queueMicrotask(dispatch);
    } else {
      setTimeout(dispatch, 0);
    }
  }

  private dispatchCloudSyncEvent(): void {
    if (typeof window !== 'undefined') {
      const dispatch = () => {
        window.dispatchEvent(new CustomEvent('master-english-cloud-synced'));
      };
      if (typeof queueMicrotask === 'function') {
        queueMicrotask(dispatch);
      } else {
        setTimeout(dispatch, 0);
      }
    }
  }
  // ==========================================================================
  // THUẬT TOÁN HỢP NHẤT (MERGE) CHỐNG GHI ĐÈ & CHỐNG TRÙNG LẶP
  // ==========================================================================

  public mergeStudySessions(
    localSessions: SessionRecord[],
    cloudSessions: SessionRecord[]
  ): SessionRecord[] {
    const map = new Map<string, SessionRecord>();
    for (const s of cloudSessions) {
      if (s && s.id) {
        map.set(s.id, s);
      }
    }
    for (const s of localSessions) {
      if (!s || !s.id) continue;
      const existing = map.get(s.id);
      if (!existing) {
        map.set(s.id, s);
      } else {
        const localEnd = Number(s.endTime || 0);
        const cloudEnd = Number(existing.endTime || 0);
        const localDur = Number(s.durationSeconds || 0);
        const cloudDur = Number(existing.durationSeconds || 0);
        if (localEnd >= cloudEnd && localDur >= cloudDur) {
          map.set(s.id, s);
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => b.startTime - a.startTime);
  }


  public mergeChallengeProgress(
    localData: ChallengeProgressData,
    cloudData: ChallengeProgressData
  ): ChallengeProgressData {
    const mergedStatuses: Record<number, DayCompletionStatus> = { ...(cloudData.dayStatuses || {}) };
    for (const [dayStr, localSt] of Object.entries(localData.dayStatuses || {})) {
      const day = Number(dayStr);
      const cloudSt = mergedStatuses[day];
      if (!cloudSt) {
        mergedStatuses[day] = localSt;
      } else {
        const vocab = Boolean(localSt?.vocab || cloudSt?.vocab);
        const writing = Boolean(localSt?.writing || cloudSt?.writing);
        const speaking = Boolean(localSt?.speaking || cloudSt?.speaking);
        const completedAt =
          vocab && writing
            ? Math.min(
                localSt?.completedAt || Number.MAX_SAFE_INTEGER,
                cloudSt?.completedAt || Number.MAX_SAFE_INTEGER
              )
            : undefined;
        mergedStatuses[day] = {
          vocab,
          writing,
          speaking,
          completedAt: completedAt === Number.MAX_SAFE_INTEGER ? Date.now() : completedAt
        };
      }
    }

    const mergedDrafts: Record<number, any> = {};
    for (const [dayStr, cloudDraft] of Object.entries(cloudData.writingDrafts || {})) {
      const day = Number(dayStr);
      if (!Number.isFinite(day)) continue;
      mergedDrafts[day] = cloudDraft;
    }
    for (const [dayStr, localDraft] of Object.entries(localData.writingDrafts || {})) {
      const day = Number(dayStr);
      if (!Number.isFinite(day)) continue;
      const cloudDraft = mergedDrafts[day];
      const localHasText = Boolean((localDraft?.text || '').trim().length > 0);
      const cloudHasText = Boolean((cloudDraft?.text || '').trim().length > 0);
      if (!cloudDraft) {
        mergedDrafts[day] = localDraft;
      } else if (localHasText && !cloudHasText) {
        // NEVER overwrite a non-empty local draft with an empty cloud draft
        mergedDrafts[day] = localDraft;
      } else {
        const localSaved = Number(localDraft?.lastSaved || 0);
        const cloudSaved = Number(cloudDraft?.lastSaved || 0);
        // Cloud ONLY wins if cloudSaved is strictly newer (`cloudSaved > localSaved`) and non-empty
        if (localSaved >= cloudSaved) {
          mergedDrafts[day] = localDraft;
        }
      }
    }

    const hasSpkContent = (spk: any) =>
      Boolean(
        (spk?.part1Text || '').trim() ||
          (spk?.part2Text || '').trim() ||
          (spk?.part3Text || '').trim()
      );

    const mergedSpeakingDrafts: Record<number, any> = {};
    for (const [dayStr, cloudSpk] of Object.entries(cloudData.speakingDrafts || {})) {
      const day = Number(dayStr);
      if (!Number.isFinite(day)) continue;
      mergedSpeakingDrafts[day] = cloudSpk;
    }
    for (const [dayStr, localSpk] of Object.entries(localData.speakingDrafts || {})) {
      const day = Number(dayStr);
      if (!Number.isFinite(day)) continue;
      const cloudSpk = mergedSpeakingDrafts[day];
      if (!cloudSpk) {
        mergedSpeakingDrafts[day] = localSpk;
      } else if (hasSpkContent(localSpk) && !hasSpkContent(cloudSpk)) {
        mergedSpeakingDrafts[day] = localSpk;
      } else if (Number(localSpk?.lastSaved || 0) >= Number(cloudSpk?.lastSaved || 0)) {
        mergedSpeakingDrafts[day] = localSpk;
      }
    }

    const mergedHistory: Record<number, WritingSubmissionRecord[]> = {};
    for (const [dayStr, cloudList] of Object.entries(cloudData.writingHistory || {})) {
      const day = Number(dayStr);
      if (!Number.isFinite(day)) continue;
      mergedHistory[day] = Array.isArray(cloudList) ? cloudList : [];
    }
    for (const [dayStr, localList] of Object.entries(localData.writingHistory || {})) {
      const day = Number(dayStr);
      if (!Number.isFinite(day)) continue;
      const cloudList = mergedHistory[day] || [];
      const byId = new Map<string, WritingSubmissionRecord>();
      for (const item of [...cloudList, ...(localList || [])]) {
        if (item && item.id) {
          byId.set(item.id, item);
        }
      }
      mergedHistory[day] = Array.from(byId.values()).sort(
        (a, b) => (b.submittedAt || 0) - (a.submittedAt || 0)
      );
    }

    const mergedSpeakingHistory: Record<number, WritingSubmissionRecord[]> = {};
    for (const [dayStr, cloudList] of Object.entries(cloudData.speakingHistory || {})) {
      const day = Number(dayStr);
      if (!Number.isFinite(day)) continue;
      mergedSpeakingHistory[day] = Array.isArray(cloudList) ? cloudList : [];
    }
    for (const [dayStr, localList] of Object.entries(localData.speakingHistory || {})) {
      const day = Number(dayStr);
      if (!Number.isFinite(day)) continue;
      const cloudList = mergedSpeakingHistory[day] || [];
      const byId = new Map<string, WritingSubmissionRecord>();
      for (const item of [...cloudList, ...(localList || [])]) {
        if (item && item.id) {
          byId.set(item.id, item);
        }
      }
      mergedSpeakingHistory[day] = Array.from(byId.values()).sort(
        (a, b) => (b.submittedAt || 0) - (a.submittedAt || 0)
      );
    }

    const mergedVocab = Array.from(
      new Set([...(cloudData.masteredVocabIds || []), ...(localData.masteredVocabIds || [])])
    );

    return {
      activeDay: Math.max(localData.activeDay || 1, cloudData.activeDay || 1),
      dayStatuses: mergedStatuses,
      writingDrafts: mergedDrafts,
      speakingDrafts: mergedSpeakingDrafts,
      writingHistory: mergedHistory,
      speakingHistory: mergedSpeakingHistory,
      masteredVocabIds: mergedVocab,
      streak: Math.max(localData.streak || 0, cloudData.streak || 0),
      lastActiveDate:
        (localData.lastActiveDate || '') >= (cloudData.lastActiveDate || '')
          ? localData.lastActiveDate
          : cloudData.lastActiveDate
    };
  }

  public mergeWorkspaceTodos(
    localTodos: WorkspaceTodoRecord[],
    cloudTodos: WorkspaceTodoRecord[]
  ): WorkspaceTodoRecord[] {
    const map = new Map<number, WorkspaceTodoRecord>();
    for (const t of cloudTodos) {
      if (t && typeof t.id === 'number') {
        map.set(t.id, t);
      }
    }
    for (const t of localTodos) {
      if (!t || typeof t.id !== 'number') continue;
      const existing = map.get(t.id);
      if (!existing) {
        map.set(t.id, t);
      } else {
        map.set(t.id, {
          ...t,
          done: Boolean(t.done || existing.done)
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.id - b.id);
  }


  // ==========================================================================
  // ĐỒNG BỘ 2 CHIỀU TOÀN DIỆN (PULL + MERGE + PUSH) — PHASE 4 CORE
  // ==========================================================================

  public async syncAllDataWithCloud(
    trigger: CloudSyncSummaryReport['trigger'] = 'manual'
  ): Promise<{
    success: boolean;
    message: string;
    report?: CloudSyncSummaryReport;
  }> {
    const client = getSupabaseClient();
    if (!client || !isSupabaseConfigured()) {
      return {
        success: false,
        message: 'Ứng dụng đang ở Local Mode (chưa cấu hình Supabase). Dữ liệu vẫn được bảo toàn trên trình duyệt.'
      };
    }

    if (!this.currentUser) {
      const { data } = await client.auth.getSession();
      this.currentUser = data.session?.user ?? null;
    }

    if (!this.currentUser) {
      return {
        success: false,
        message: 'Vui lòng đăng nhập tài khoản Cloud trong mục Hồ Sơ trước khi đồng bộ dữ liệu.'
      };
    }

    if (this.isSyncingNow) {
      return {
        success: false,
        message: 'Hệ thống đang thực hiện đồng bộ dữ liệu, vui lòng đợi trong giây lát...'
      };
    }

    this.isSyncingNow = true;
    this.syncStatus = 'syncing';
    this.lastError = null;
    this.notifyListeners();

    const userId = this.currentUser.id;

    try {
      // ----------------------------------------------------------------------
      // BƯỚC 1: KÉO (PULL) DỮ LIỆU TỪ 5 BẢNG LÕI SUPABASE CỦA USER
      // (press_card_profiles, study_sessions, active_sessions, challenge_60_progress, workspace_todos)
      // ----------------------------------------------------------------------
      const [
        profileRes,
        sessionsRes,
        activeSessionRes,
        challengeRes,
        todosRes
      ] = await Promise.all([
        client.from('press_card_profiles').select('*').eq('user_id', userId).maybeSingle(),
        client.from('study_sessions').select('*').eq('user_id', userId),
        client.from('active_sessions').select('*').eq('user_id', userId).maybeSingle(),
        client.from('challenge_60_progress').select('*').eq('user_id', userId).maybeSingle(),
        client.from('workspace_todos').select('*').eq('user_id', userId)
      ]);

      const allSelectOk =
        isSupabaseHttp2xx(profileRes) &&
        isSupabaseHttp2xx(sessionsRes) &&
        isSupabaseHttp2xx(activeSessionRes) &&
        isSupabaseHttp2xx(challengeRes) &&
        isSupabaseHttp2xx(todosRes);

      if (!allSelectOk) {
        const firstError =
          profileRes.error ||
          sessionsRes.error ||
          activeSessionRes.error ||
          challengeRes.error ||
          todosRes.error;
        throw new Error(firstError?.message || 'Máy chủ Supabase tạm dừng hoặc trả về mã lỗi HTTP.');
      }

      // ----------------------------------------------------------------------
      // BƯỚC 2: ĐỌC DỮ LIỆU LOCAL & HỢP NHẤT (MERGE) KHÔNG MẤT DỮ LIỆU
      // ----------------------------------------------------------------------

      // 2.1. Study Sessions (`master_english_sessions_v2`)
      const localSessions = safeReadJson<SessionRecord[]>(LEARNING_KEYS.SESSIONS, []);
      const cloudSessions: SessionRecord[] = (sessionsRes.data || []).map((row: any) => ({
        id: row.id,
        startTime: Number(row.start_time || 0),
        endTime: Number(row.end_time || 0),
        durationSeconds: Number(row.duration_seconds || 0),
        targetMinutes: Number(row.target_minutes || 45),
        dateString: row.date_string || '',
        topics: Array.isArray(row.topics) ? row.topics : [],
        wordsMastered: Array.isArray(row.words_mastered) ? row.words_mastered : [],
        wordsReviewed: Array.isArray(row.words_reviewed) ? row.words_reviewed : [],
        quizQuestionsAnswered: Number(row.quiz_questions_answered || 0),
        quizQuestionsCorrect: Number(row.quiz_questions_correct || 0),
        flashcardsFlipped: Number(row.flashcards_flipped || 0),
        mistakesResolved: Number(row.mistakes_resolved || 0),
        status: 'completed'
      }));
      const mergedSessions = this.mergeStudySessions(localSessions, cloudSessions);
      localStorage.setItem(LEARNING_KEYS.SESSIONS, JSON.stringify(mergedSessions));

      // 2.2. Active Session (`master_english_active_session_v2`)
      const localActive = safeReadJson<ActiveSessionState | null>(LEARNING_KEYS.ACTIVE_SESSION, null);
      const cloudActiveRow = activeSessionRes.data;
      let mergedActive: ActiveSessionState | null = localActive;
      if (
        !localActive &&
        cloudActiveRow &&
        cloudActiveRow.is_active &&
        cloudActiveRow.payload &&
        cloudActiveRow.payload.id
      ) {
        mergedActive = deepNormalizeText(cloudActiveRow.payload);
        localStorage.setItem(LEARNING_KEYS.ACTIVE_SESSION, JSON.stringify(mergedActive));
      } else if (
        localActive &&
        cloudActiveRow?.payload?.id === localActive.id &&
        Number(cloudActiveRow.last_active_timestamp || 0) > Number(localActive.lastActiveTimestamp || 0)
      ) {
        mergedActive = deepNormalizeText(cloudActiveRow.payload);
        localStorage.setItem(LEARNING_KEYS.ACTIVE_SESSION, JSON.stringify(mergedActive));
      }

      // 2.6. 60-Day Challenge (`ielts_60_day_challenge_state_v1`)
      const emptyChallenge: ChallengeProgressData = {
        activeDay: 1,
        dayStatuses: {},
        writingDrafts: {},
        writingHistory: {},
        masteredVocabIds: [],
        streak: 0,
        lastActiveDate: ''
      };
      const localChallenge = safeReadJson<ChallengeProgressData>(
        'ielts_60_day_challenge_state_v1',
        emptyChallenge
      );
      const rawCloudWritingDrafts = (challengeRes.data?.writing_drafts || {}) as Record<string, any>;
      const rawCloudWritingHistory = (challengeRes.data?.writing_history || {}) as Record<string, any>;
      const {
        __speakingDrafts: embeddedSpeakingDrafts,
        __readingListening60: cloudReadingListening60,
        __vstepPdfBank: cloudVstepPdfBank,
        ...cleanCloudWritingDrafts
      } = rawCloudWritingDrafts;
      const { __speakingHistory: embeddedSpeakingHistory, ...cleanCloudWritingHistory } =
        rawCloudWritingHistory;

      const cloudChallenge: ChallengeProgressData = challengeRes.data
        ? {
            activeDay: Number(challengeRes.data.active_day || 1),
            dayStatuses: challengeRes.data.day_statuses || {},
            writingDrafts: cleanCloudWritingDrafts,
            speakingDrafts:
              challengeRes.data.speaking_drafts || embeddedSpeakingDrafts || {},
            writingHistory: cleanCloudWritingHistory,
            speakingHistory:
              challengeRes.data.speaking_history || embeddedSpeakingHistory || {},
            masteredVocabIds: Array.isArray(challengeRes.data.mastered_vocab_ids)
              ? challengeRes.data.mastered_vocab_ids
              : [],
            streak: Number(challengeRes.data.streak || 0),
            lastActiveDate: challengeRes.data.last_active_date || ''
          }
        : emptyChallenge;
      const mergedChallenge = this.mergeChallengeProgress(localChallenge, cloudChallenge);
      localStorage.setItem('ielts_60_day_challenge_state_v1', JSON.stringify(mergedChallenge));

      // 2.6b. Merge Reading & Listening 60-day completions (`ielts_challenge_60_reading_listening_v1`)
      const localRL = safeReadJson<{ listeningDoneDays?: number[]; readingDoneDays?: number[] }>(
        EXTENDED_STORAGE_KEYS.READING_LISTENING_60,
        { listeningDoneDays: [], readingDoneDays: [] }
      );
      const mergedReadingListening60 = {
        listeningDoneDays: Array.from(
          new Set<number>([
            ...(Array.isArray(localRL.listeningDoneDays) ? localRL.listeningDoneDays : []),
            ...(Array.isArray(cloudReadingListening60?.listeningDoneDays)
              ? cloudReadingListening60.listeningDoneDays
              : [])
          ])
        ).sort((a, b) => a - b),
        readingDoneDays: Array.from(
          new Set<number>([
            ...(Array.isArray(localRL.readingDoneDays) ? localRL.readingDoneDays : []),
            ...(Array.isArray(cloudReadingListening60?.readingDoneDays)
              ? cloudReadingListening60.readingDoneDays
              : [])
          ])
        ).sort((a, b) => a - b)
      };
      localStorage.setItem(
        EXTENDED_STORAGE_KEYS.READING_LISTENING_60,
        JSON.stringify(mergedReadingListening60)
      );

      // 2.6c. Merge VSTEP PDF Unlimited Bank Progress (`master_english_vstep_pdf_bank_progress_v1`)
      const localVstepBank = safeReadJson<{
        itemStatus?: Record<string, string>;
        favorites?: string[];
        quizAnswers?: Record<string, string>;
        updatedAt?: number;
      }>(EXTENDED_STORAGE_KEYS.VSTEP_PDF_BANK, {
        itemStatus: {},
        favorites: [],
        quizAnswers: {},
        updatedAt: 0
      });
      const localBankTs = Number(localVstepBank.updatedAt || 0);
      const cloudBankTs = Number(cloudVstepPdfBank?.updatedAt || 0);
      const mergedVstepPdfBank = {
        itemStatus:
          cloudBankTs > localBankTs
            ? { ...(localVstepBank.itemStatus || {}), ...(cloudVstepPdfBank?.itemStatus || {}) }
            : { ...(cloudVstepPdfBank?.itemStatus || {}), ...(localVstepBank.itemStatus || {}) },
        favorites: Array.from(
          new Set<string>([
            ...(Array.isArray(localVstepBank.favorites) ? localVstepBank.favorites : []),
            ...(Array.isArray(cloudVstepPdfBank?.favorites) ? cloudVstepPdfBank.favorites : [])
          ])
        ),
        quizAnswers:
          cloudBankTs > localBankTs
            ? { ...(localVstepBank.quizAnswers || {}), ...(cloudVstepPdfBank?.quizAnswers || {}) }
            : { ...(cloudVstepPdfBank?.quizAnswers || {}), ...(localVstepBank.quizAnswers || {}) },
        updatedAt: Math.max(localBankTs, cloudBankTs, Date.now())
      };
      localStorage.setItem(
        EXTENDED_STORAGE_KEYS.VSTEP_PDF_BANK,
        JSON.stringify(mergedVstepPdfBank)
      );

      // 2.7. Workspace Todos (`master_english_workspace_todos_v1`)
      const localTodos = safeReadJson<WorkspaceTodoRecord[]>(
        'master_english_workspace_todos_v1',
        []
      );
      const cloudTodos: WorkspaceTodoRecord[] = (todosRes.data || []).map((row: any) => ({
        id: Number(row.todo_id),
        text: row.text || '',
        date: row.date || 'Hôm nay',
        done: Boolean(row.done)
      }));
      const mergedTodos = this.mergeWorkspaceTodos(localTodos, cloudTodos);
      if (mergedTodos.length > 0) {
        localStorage.setItem('master_english_workspace_todos_v1', JSON.stringify(mergedTodos));
      }

      // 2.8. Unified Profile & Press Card (`press_card_profiles` -> `master_english_user_profile_v2`, theme, card_status, report_recipient)
      const localProfile = safeReadJson<Record<string, any>>(LEARNING_KEYS.USER_PROFILE, {});
      const localProfileUpdatedAt = Number(localStorage.getItem(PROFILE_UPDATED_AT_KEY) || 0);
      const cloudProfileRow = profileRes.data;
      const cloudCustomData =
        cloudProfileRow?.custom_data && typeof cloudProfileRow.custom_data === 'object'
          ? cloudProfileRow.custom_data
          : {};
      const cloudProfileUpdatedAt = Math.max(
        Number(cloudCustomData.clientUpdatedAt || 0),
        cloudProfileRow?.updated_at ? Date.parse(cloudProfileRow.updated_at) || 0 : 0
      );

      let mergedProfile = { ...localProfile };
      if (cloudProfileRow) {
        const cloudProfileObj = {
          ...(cloudCustomData.profilePayload || {}),
          name: cloudProfileRow.display_name || localProfile.name,
          pressTitle: cloudProfileRow.press_title || localProfile.pressTitle,
          bio: cloudProfileRow.bio ?? localProfile.bio ?? '',
          customAvatarUrl: cloudProfileRow.avatar_url ?? localProfile.customAvatarUrl ?? '',
          targetBand: cloudProfileRow.target_band || localProfile.targetBand,
          badges: Array.isArray(cloudProfileRow.badges)
            ? cloudProfileRow.badges
            : localProfile.badges || [],
          email: cloudCustomData.email || localProfile.email || this.currentUser.email,
          gender: cloudCustomData.gender || localProfile.gender,
          dob: cloudCustomData.dob || localProfile.dob,
          location: cloudCustomData.location || localProfile.location,
          studentCategory: cloudCustomData.studentCategory || localProfile.studentCategory,
          currentLevel: cloudCustomData.currentLevel || localProfile.currentLevel,
          examTarget: cloudCustomData.examTarget || localProfile.examTarget,
          wordsPerSessionGoal: Number(
            cloudCustomData.wordsPerSessionGoal || localProfile.wordsPerSessionGoal || 15
          ),
          dailyStudyMinutesGoal: Number(
            cloudCustomData.dailyStudyMinutesGoal || localProfile.dailyStudyMinutesGoal || 45
          ),
          avatarPose: cloudCustomData.avatarPose || localProfile.avatarPose || 'welcome-heart'
        };

        mergedProfile =
          cloudProfileUpdatedAt > localProfileUpdatedAt
            ? { ...localProfile, ...cloudProfileObj }
            : { ...cloudProfileObj, ...localProfile };

        localStorage.setItem(LEARNING_KEYS.USER_PROFILE, JSON.stringify(mergedProfile));
      }

      const localTheme =
        localStorage.getItem(LEARNING_KEYS.THEME) ||
        cloudCustomData.themePreference ||
        'light';
      localStorage.setItem(LEARNING_KEYS.THEME, localTheme);
      localStorage.setItem(LEARNING_KEYS.THEME_LEGACY, localTheme);

      const localCardStatus = safeReadJson<Record<string, any>>('leximaster_card_status_v1', {});
      const cloudCardStatus =
        cloudCustomData.cardStatusV1 && typeof cloudCustomData.cardStatusV1 === 'object'
          ? cloudCustomData.cardStatusV1
          : {};

      // 2.9. 77 Grammar Structures State (Learned, Saved, Active Position, Custom Sentence Notes)
      const localPdfSaved = safeReadJson<string[]>('master_english_pdf_lib_saved_v1', []);
      const localPdfLearned = safeReadJson<string[]>('master_english_pdf_lib_learned_v2', []);
      const localPdfActive =
        localStorage.getItem('master_english_pdf_lib_active_v2') || 'pdf-item-1';
      const localPdfNotes = safeReadJson<any[]>('master_english_pdf_lib_notes_v1', []);

      const cloudPdfState =
        cloudCustomData.pdfStructuresState ||
        cloudCardStatus?.__pdfStructuresState ||
        {};

      const mergedPdfSaved = Array.from(
        new Set([
          ...(Array.isArray(cloudPdfState.savedIds) ? cloudPdfState.savedIds : []),
          ...localPdfSaved
        ])
      );
      const mergedPdfLearned = Array.from(
        new Set([
          ...(Array.isArray(cloudPdfState.learnedIds) ? cloudPdfState.learnedIds : []),
          ...localPdfLearned
        ])
      );
      const mergedPdfActive =
        localPdfActive && localPdfActive !== 'pdf-item-1'
          ? localPdfActive
          : cloudPdfState.activeStructureId || localPdfActive || 'pdf-item-1';

      const pdfNoteMap = new Map<string, any>();
      if (Array.isArray(cloudPdfState.userNotes)) {
        cloudPdfState.userNotes.forEach((n: any) => {
          if (n && n.id) pdfNoteMap.set(n.id, n);
        });
      }
      localPdfNotes.forEach((n: any) => {
        if (n && n.id) pdfNoteMap.set(n.id, n);
      });
      const mergedPdfNotes = Array.from(pdfNoteMap.values());

      localStorage.setItem('master_english_pdf_lib_saved_v1', JSON.stringify(mergedPdfSaved));
      localStorage.setItem('master_english_pdf_lib_learned_v2', JSON.stringify(mergedPdfLearned));
      localStorage.setItem('master_english_pdf_lib_active_v2', mergedPdfActive);
      localStorage.setItem('master_english_pdf_lib_notes_v1', JSON.stringify(mergedPdfNotes));

      const mergedPdfStructuresState = {
        savedIds: mergedPdfSaved,
        learnedIds: mergedPdfLearned,
        activeStructureId: mergedPdfActive,
        userNotes: mergedPdfNotes,
        updatedAt: Date.now()
      };

      // 2.9b. Milestone Roadmap Progress (`master_english_milestone_store_v1` + `CANONICAL_ACTIVE_DAY_KEY`)
      const localMilestone = safeReadJson<Record<string, any>>(
        'master_english_milestone_store_v1',
        {}
      );
      const cloudMilestone =
        cloudCustomData.milestoneState ||
        cloudCardStatus?.__milestoneState ||
        null;

      const localCompletedSet = new Set<number>(
        Array.isArray(localMilestone?.completedDays)
          ? localMilestone.completedDays.map((n: any) => Math.floor(Number(n))).filter((n: number) => n >= 1 && n <= 60)
          : []
      );
      if (localMilestone?.roadmapDays && typeof localMilestone.roadmapDays === 'object') {
        Object.entries(localMilestone.roadmapDays).forEach(([dayKey, dayVal]: [string, any]) => {
          const d = Number(dayKey);
          if (d >= 1 && d <= 60 && dayVal?.rewardClaimed) {
            localCompletedSet.add(d);
          }
        });
      }
      const cloudCompletedSet = new Set<number>(
        Array.isArray(cloudMilestone?.completedDays)
          ? cloudMilestone.completedDays.map((n: any) => Math.floor(Number(n))).filter((n: number) => n >= 1 && n <= 60)
          : []
      );
      const mergedCompletedDays = Array.from(
        new Set<number>([...Array.from(localCompletedSet), ...Array.from(cloudCompletedSet)])
      ).sort((a, b) => a - b);

      const localMilestoneUpdatedAt = Number(localMilestone?.updatedAt || 0);
      const cloudMilestoneUpdatedAt = Number(cloudMilestone?.updatedAt || 0);
      const localDayNum = Number(localMilestone?.currentDayNumber || 0);
      const cloudDayNum = Number(cloudMilestone?.currentDayNumber || 0);

      let resolvedCurrentDay = Math.max(
        1,
        Math.min(60, mergedChallenge.activeDay || 1)
      );
      if (cloudMilestoneUpdatedAt > localMilestoneUpdatedAt && cloudDayNum >= 1 && cloudDayNum <= 60) {
        resolvedCurrentDay = Math.max(cloudDayNum, mergedChallenge.activeDay || 1);
      } else if (localDayNum >= 1 && localDayNum <= 60) {
        resolvedCurrentDay = Math.max(localDayNum, cloudDayNum || 1, mergedChallenge.activeDay || 1);
      } else if (cloudDayNum >= 1 && cloudDayNum <= 60) {
        resolvedCurrentDay = Math.max(cloudDayNum, mergedChallenge.activeDay || 1);
      }

      const mergedMilestoneLevel = Math.max(
        1 + mergedCompletedDays.length,
        Number(localMilestone?.user?.level || 1),
        Number(cloudMilestone?.level || 1)
      );
      const mergedMilestoneStreak = Math.max(
        Number(localMilestone?.user?.streak || 0),
        Number(cloudMilestone?.streak || 0),
        Number(mergedChallenge.streak || 0)
      );
      const localLastActive = String(localMilestone?.user?.lastActiveDate || '');
      const cloudLastActive = String(cloudMilestone?.lastActiveDate || '');
      const mergedLastActive =
        localLastActive >= cloudLastActive ? localLastActive : cloudLastActive;

      const nextRoadmapDays: Record<number, any> = {
        ...(localMilestone?.roadmapDays || {})
      };
      for (const completedDay of mergedCompletedDays) {
        const existingDay = nextRoadmapDays[completedDay];
        if (existingDay) {
          nextRoadmapDays[completedDay] = {
            ...existingDay,
            rewardClaimed: true
          };
        }
      }
      if (
        cloudMilestoneUpdatedAt > localMilestoneUpdatedAt &&
        Array.isArray(cloudMilestone?.activeDayTasks) &&
        cloudMilestone.activeDayTasks.length > 0
      ) {
        nextRoadmapDays[resolvedCurrentDay] = {
          ...(nextRoadmapDays[resolvedCurrentDay] || { dayNumber: resolvedCurrentDay }),
          dayNumber: resolvedCurrentDay,
          tasks: cloudMilestone.activeDayTasks,
          rewardClaimed:
            Boolean(nextRoadmapDays[resolvedCurrentDay]?.rewardClaimed) ||
            mergedCompletedDays.includes(resolvedCurrentDay)
        };
      }

      const mergedMilestoneStore = {
        ...(localMilestone || {}),
        user: {
          ...(localMilestone?.user || {}),
          name: mergedProfile.name || localMilestone?.user?.name || '',
          level: mergedMilestoneLevel,
          streak: mergedMilestoneStreak,
          lastActiveDate: mergedLastActive
        },
        roadmapDays: nextRoadmapDays,
        currentDayNumber: resolvedCurrentDay,
        completedDays: mergedCompletedDays,
        updatedAt: Math.max(localMilestoneUpdatedAt, cloudMilestoneUpdatedAt, Date.now())
      };

      localStorage.setItem('master_english_active_challenge_day_v1', String(resolvedCurrentDay));
      localStorage.setItem(
        'master_english_milestone_store_v1',
        JSON.stringify(mergedMilestoneStore)
      );

      // Keep mergedChallenge activeDay & streak aligned with resolvedCurrentDay
      mergedChallenge.activeDay = resolvedCurrentDay;
      mergedChallenge.streak = Math.max(mergedChallenge.streak || 0, mergedMilestoneStreak);
      if (mergedLastActive && mergedLastActive >= (mergedChallenge.lastActiveDate || '')) {
        mergedChallenge.lastActiveDate = mergedLastActive;
      }
      localStorage.setItem('ielts_60_day_challenge_state_v1', JSON.stringify(mergedChallenge));

      const mergedMilestonePayload = {
        currentDayNumber: resolvedCurrentDay,
        completedDays: mergedCompletedDays,
        level: mergedMilestoneLevel,
        streak: mergedMilestoneStreak,
        lastActiveDate: mergedLastActive,
        activeDayTasks: nextRoadmapDays[resolvedCurrentDay]?.tasks || [],
        updatedAt: mergedMilestoneStore.updatedAt
      };

      const mergedCardStatus = {
        ...cloudCardStatus,
        ...localCardStatus,
        __pdfStructuresState: mergedPdfStructuresState,
        __milestoneState: mergedMilestonePayload
      };
      localStorage.setItem('leximaster_card_status_v1', JSON.stringify(mergedCardStatus));

      mergedProfile = {
        ...mergedProfile,
        pdfStructuresState: mergedPdfStructuresState,
        milestoneState: mergedMilestonePayload
      };
      localStorage.setItem(LEARNING_KEYS.USER_PROFILE, JSON.stringify(mergedProfile));

      const localRecipient = localStorage.getItem('master_english_report_recipient_v1');
      if (!localRecipient && cloudCustomData.reportRecipient) {
        localStorage.setItem(
          'master_english_report_recipient_v1',
          String(cloudCustomData.reportRecipient)
        );
      }

      // ----------------------------------------------------------------------
      // BƯỚC 3: ĐẨY (PUSH) BẢN HỢP NHẤT HOÀN CHỈNH LÊN 5 BẢNG LÕI + 7 BẢNG MỞ RỘNG
      // ----------------------------------------------------------------------

      // 3.1. Upsert press_card_profiles (Single unified profile + press card table)
      const reportRecipientEmail =
        localStorage.getItem('master_english_report_recipient_v1') ||
        mergedProfile.email ||
        this.currentUser.email ||
        '';
      const nowIso = new Date().toISOString();
      const unifiedPressCardRow = {
        display_name: mergedProfile.name || 'Học Viên IELTS',
        press_title: mergedProfile.pressTitle || 'Phóng viên Tập sự',
        bio: mergedProfile.bio || '',
        avatar_url: mergedProfile.customAvatarUrl || '',
        target_band: mergedProfile.targetBand || 'BAND 7.0+',
        badges: Array.isArray(mergedProfile.badges) ? mergedProfile.badges : [],
        custom_data: {
          email: mergedProfile.email || this.currentUser.email || '',
          gender: mergedProfile.gender || 'Nam',
          dob: mergedProfile.dob || '',
          location: mergedProfile.location || 'Việt Nam',
          studentCategory: mergedProfile.studentCategory || 'Sinh viên Đại học',
          currentLevel: mergedProfile.currentLevel || 'Upper-Intermediate (Band 7.0)',
          examTarget: mergedProfile.examTarget || 'IELTS Academic',
          wordsPerSessionGoal: Number(mergedProfile.wordsPerSessionGoal || 15),
          dailyStudyMinutesGoal: Number(mergedProfile.dailyStudyMinutesGoal || 45),
          avatarPose: mergedProfile.avatarPose || 'welcome-heart',
          themePreference: localTheme,
          reportRecipient: reportRecipientEmail,
          cardStatusV1: mergedCardStatus,
          pdfStructuresState: mergedPdfStructuresState,
          milestoneState: mergedMilestonePayload,
          clientUpdatedAt: Math.max(localProfileUpdatedAt, cloudProfileUpdatedAt, Date.now())
        },
        updated_at: nowIso
      };
      localStorage.setItem(
        EXTENDED_STORAGE_KEYS.PRESS_CARD_PROFILE,
        JSON.stringify(unifiedPressCardRow)
      );
      const profileUpsertRes = await client.from('press_card_profiles').upsert(
        {
          user_id: userId,
          ...unifiedPressCardRow
        },
        { onConflict: 'user_id' }
      );
      if (!isSupabaseHttp2xx(profileUpsertRes)) {
        throw new Error(profileUpsertRes.error?.message || 'Lỗi đồng bộ bảng press_card_profiles');
      }

      // 3.2. Upsert study_sessions
      if (mergedSessions.length > 0) {
        const sessionRows = mergedSessions.map((s) => ({
          user_id: userId,
          id: s.id,
          start_time: s.startTime,
          end_time: s.endTime,
          duration_seconds: s.durationSeconds,
          target_minutes: s.targetMinutes || 45,
          date_string: s.dateString,
          topics: s.topics || [],
          words_mastered: s.wordsMastered || [],
          words_reviewed: s.wordsReviewed || [],
          quiz_questions_answered: s.quizQuestionsAnswered || 0,
          quiz_questions_correct: s.quizQuestionsCorrect || 0,
          flashcards_flipped: s.flashcardsFlipped || 0,
          mistakes_resolved: s.mistakesResolved || 0,
          status: s.status || 'completed',
          raw_payload: s
        }));
        const sessUpsertRes = await client
          .from('study_sessions')
          .upsert(sessionRows, { onConflict: 'user_id,id' });
        if (!isSupabaseHttp2xx(sessUpsertRes)) {
          throw new Error(sessUpsertRes.error?.message || 'Lỗi đồng bộ bảng study_sessions');
        }
      }

      // 3.3. Upsert active_sessions
      const activeUpsertRes = await client.from('active_sessions').upsert(
        {
          user_id: userId,
          session_id: mergedActive?.id || null,
          is_active: Boolean(mergedActive),
          payload: mergedActive,
          last_active_timestamp: mergedActive?.lastActiveTimestamp || Date.now()
        },
        { onConflict: 'user_id' }
      );
      if (!isSupabaseHttp2xx(activeUpsertRes)) {
        throw new Error(activeUpsertRes.error?.message || 'Lỗi đồng bộ bảng active_sessions');
      }

      // 3.4. Upsert challenge_60_progress (single source of truth for 60-day challenge & writing logs)
      const challengeUpsertRes = await client.from('challenge_60_progress').upsert(
        {
          user_id: userId,
          active_day: mergedChallenge.activeDay || 1,
          streak: mergedChallenge.streak || 0,
          last_active_date: mergedChallenge.lastActiveDate || '',
          day_statuses: mergedChallenge.dayStatuses || {},
          writing_drafts: {
            ...(mergedChallenge.writingDrafts || {}),
            __speakingDrafts: mergedChallenge.speakingDrafts || {},
            __readingListening60: mergedReadingListening60,
            __vstepPdfBank: mergedVstepPdfBank
          },
          writing_history: {
            ...(mergedChallenge.writingHistory || {}),
            __speakingHistory: mergedChallenge.speakingHistory || {}
          },
          mastered_vocab_ids: mergedChallenge.masteredVocabIds || [],
          client_updated_at: Date.now()
        },
        { onConflict: 'user_id' }
      );
      if (!isSupabaseHttp2xx(challengeUpsertRes)) {
        throw new Error(challengeUpsertRes.error?.message || 'Lỗi đồng bộ bảng challenge_60_progress');
      }

      // 3.5. Upsert workspace_todos
      if (mergedTodos.length > 0) {
        const todoRows = mergedTodos.map((t) => ({
          user_id: userId,
          todo_id: t.id,
          text: t.text,
          date: t.date || 'Hôm nay',
          done: Boolean(t.done)
        }));
        const todoUpsertRes = await client
          .from('workspace_todos')
          .upsert(todoRows, { onConflict: 'user_id,todo_id' });
        if (!isSupabaseHttp2xx(todoUpsertRes)) {
          throw new Error(todoUpsertRes.error?.message || 'Lỗi đồng bộ bảng workspace_todos');
        }
      }

      // 3.6. Two-way Pull + Merge + Local-to-Cloud Migration for the 7 Extended Tables
      const extendedSummary = await syncAllExtendedCloudTables(client, userId);
      if (!extendedSummary.allSucceeded) {
        throw new Error('Một số bảng chuyên mục trên Supabase chưa phản hồi HTTP 200.');
      }

      // ----------------------------------------------------------------------
      // BƯỚC 4: XÓA HÀNG ĐỢI OFFLINE, LƯU BÁO CÁO & CẬP NHẬT UI TỨC THÌ
      // ----------------------------------------------------------------------
      const now = new Date();
      const isoNow = now.toISOString();
      const localNow = now.toLocaleString('vi-VN', { hour12: false });

      const completedChallengeDays = Object.values(mergedChallenge.dayStatuses || {}).filter(
        (st: any) => st && st.vocab && st.writing
      ).length;

      const finalWordMap = safeReadJson<Record<string, WordProgressRecord>>(
        LEARNING_KEYS.WORD_PROGRESS,
        {}
      );
      const finalMasteredIds = safeReadJson<string[]>('leximaster_mastered_words_v1', []);
      const activeCorrectionsCount = loadLocalCorrectionItems().filter(
        (c) => c.status !== 'resolved'
      ).length;

      const report: CloudSyncSummaryReport = {
        syncedAt: isoNow,
        syncedAtLocal: localNow,
        sessionsSynced: mergedSessions.length,
        wordsSynced: Math.max(
          Object.keys(finalWordMap).length,
          finalMasteredIds.length,
          extendedSummary.archiveCardsSynced
        ),
        mistakesSynced: activeCorrectionsCount,
        challengeDaysSynced: completedChallengeDays,
        todosSynced: mergedTodos.length,
        structuresSynced: mergedPdfLearned.length,
        trigger
      };

      this.savePendingQueue([]);
      this.saveLastSyncMeta(isoNow, report);
      this.lastAutoSyncTimestamp = Date.now();
      this.syncStatus = 'synced';
      this.isSyncingNow = false;
      this.notifyListeners();
      this.dispatchCloudSyncEvent();

      return {
        success: true,
        report,
        message: `Đồng bộ 2 chiều hoàn tất lúc ${localNow}! Đã đồng bộ ${report.sessionsSynced} phiên học, ${report.wordsSynced} thẻ SRS, ${mergedPdfLearned.length}/77 cấu trúc ngữ pháp, ${report.challengeDaysSynced}/60 ngày thử thách và ${report.mistakesSynced} mục đính chính.`
      };
    } catch (err: any) {
      this.isSyncingNow = false;
      this.syncStatus = 'offline_pending';
      this.lastError = err?.message || 'Lỗi đồng bộ dữ liệu với Supabase Cloud';
      this.notifyListeners();
      return {
        success: false,
        message: `Đã lưu trên máy (Chờ đồng bộ) — Dữ liệu trong localStorage được giữ nguyên 100%. (${this.lastError})`
      };
    }
  }

  // ==========================================================================
  // REAL-TIME WRITE-THROUGH METHODS (GỌI TỰ ĐỘNG KHI NGƯỜI DÙNG HỌC TẬP)
  // ==========================================================================

  public async syncCompletedSession(session: SessionRecord): Promise<boolean> {
    const client = getSupabaseClient();
    if (!client || !this.currentUser) {
      this.enqueueMutation({
        entity: 'study_session',
        recordId: session.id,
        updatedAt: session.endTime || Date.now(),
        payload: session
      });
      return false;
    }

    try {
      this.syncStatus = 'syncing';
      this.notifyListeners();

      const upRes = await client.from('study_sessions').upsert(
        {
          user_id: this.currentUser.id,
          id: session.id,
          start_time: session.startTime,
          end_time: session.endTime,
          duration_seconds: session.durationSeconds,
          target_minutes: session.targetMinutes || 45,
          date_string: session.dateString,
          topics: session.topics || [],
          words_mastered: session.wordsMastered || [],
          words_reviewed: session.wordsReviewed || [],
          quiz_questions_answered: session.quizQuestionsAnswered || 0,
          quiz_questions_correct: session.quizQuestionsCorrect || 0,
          flashcards_flipped: session.flashcardsFlipped || 0,
          mistakes_resolved: session.mistakesResolved || 0,
          status: session.status || 'completed',
          raw_payload: session
        },
        { onConflict: 'user_id,id' }
      );

      if (!isSupabaseHttp2xx(upRes)) throw upRes.error || new Error('HTTP status error');

      this.syncStatus = 'synced';
      this.notifyListeners();
      return true;
    } catch (err: any) {
      this.lastError = err?.message || 'Lỗi đồng bộ phiên học';
      this.enqueueMutation({
        entity: 'study_session',
        recordId: session.id,
        updatedAt: session.endTime || Date.now(),
        payload: session
      });
      return false;
    }
  }

  public async syncActiveSession(activeSession: ActiveSessionState | null): Promise<boolean> {
    const client = getSupabaseClient();
    if (!client || !this.currentUser) return false;

    try {
      const { error } = await client.from('active_sessions').upsert(
        {
          user_id: this.currentUser.id,
          session_id: activeSession?.id || null,
          is_active: Boolean(activeSession),
          payload: activeSession,
          last_active_timestamp: activeSession?.lastActiveTimestamp || Date.now()
        },
        { onConflict: 'user_id' }
      );
      return !error;
    } catch {
      return false;
    }
  }

  public async syncWordProgressRecord(record: WordProgressRecord): Promise<boolean> {
    const isMastered = record.status === 'mastered';
    const quality = isMastered
      ? 'mastered'
      : record.status === 'reviewing' || record.status === 'unlearned'
        ? 'hard'
        : 'good';

    const ok = await syncArchiveRecordCard({
      cardKey: `flashcard:${record.wordId}`,
      frontText: record.word || record.wordId,
      backText: `${record.ipa || ''} — ${record.meaning || ''}`.trim(),
      sourceModule: 'archive_cards',
      tags: record.level ? [record.level] : [],
      quality,
      isArchived: isMastered,
      metadata: {
        wordId: record.wordId,
        ipa: record.ipa || '',
        meaning: record.meaning || '',
        level: record.level || '',
        status: record.status || 'learning',
        firstMasteredAt: record.firstMasteredAt || null,
        lastReviewedAt: record.lastReviewedAt || Date.now(),
        history: Array.isArray(record.history) ? record.history.slice(-40) : []
      }
    });

    if (!ok) {
      this.enqueueMutation({
        entity: 'archive_record_card',
        recordId: record.wordId,
        updatedAt: record.lastReviewedAt || Date.now(),
        payload: record
      });
      return false;
    }

    this.syncStatus = 'synced';
    this.notifyListeners();
    return true;
  }

  public async syncChallenge60State(data: ChallengeProgressData): Promise<boolean> {
    const client = getSupabaseClient();
    if (!client || !this.currentUser) {
      this.enqueueMutation({
        entity: 'challenge_60',
        recordId: 'challenge_60',
        updatedAt: Date.now(),
        payload: data
      });
      return false;
    }

    try {
      const localRL = safeReadJson<Record<string, any>>(
        EXTENDED_STORAGE_KEYS.READING_LISTENING_60,
        { listeningDoneDays: [], readingDoneDays: [] }
      );
      const localVstepBank = safeReadJson<Record<string, any>>(
        EXTENDED_STORAGE_KEYS.VSTEP_PDF_BANK,
        { itemStatus: {}, favorites: [], quizAnswers: {}, updatedAt: 0 }
      );

      const payloadRow = {
        user_id: this.currentUser.id,
        active_day: data.activeDay || 1,
        streak: data.streak || 0,
        last_active_date: data.lastActiveDate || '',
        day_statuses: data.dayStatuses || {},
        writing_drafts: {
          ...(data.writingDrafts || {}),
          __speakingDrafts: data.speakingDrafts || {},
          __readingListening60: localRL,
          __vstepPdfBank: localVstepBank
        },
        writing_history: {
          ...(data.writingHistory || {}),
          __speakingHistory: data.speakingHistory || {}
        },
        mastered_vocab_ids: data.masteredVocabIds || [],
        client_updated_at: Date.now()
      };

      const upRes = await client
        .from('challenge_60_progress')
        .upsert(payloadRow, { onConflict: 'user_id' });

      if (!isSupabaseHttp2xx(upRes)) throw upRes.error || new Error('HTTP status error');
      this.syncStatus = 'synced';
      this.notifyListeners();
      return true;
    } catch {
      this.enqueueMutation({
        entity: 'challenge_60',
        recordId: 'challenge_60',
        updatedAt: Date.now(),
        payload: data
      });
      return false;
    }
  }

  public async syncChallengeAuxiliaryState(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    const chData = safeReadJson<ChallengeProgressData>('ielts_60_day_challenge_state_v1', {
      activeDay: 1,
      dayStatuses: {},
      writingDrafts: {},
      writingHistory: {},
      masteredVocabIds: [],
      streak: 0,
      lastActiveDate: ''
    });
    return this.syncChallenge60State(chData);
  }

  public async syncWorkspaceTodosList(todos: WorkspaceTodoRecord[]): Promise<boolean> {
    const client = getSupabaseClient();
    if (!client || !this.currentUser) {
      this.enqueueMutation({
        entity: 'workspace_todos',
        recordId: 'todos',
        updatedAt: Date.now(),
        payload: todos
      });
      return false;
    }

    try {
      const userId = this.currentUser.id;
      const todoRows = todos.map((t) => ({
        user_id: userId,
        todo_id: t.id,
        text: t.text,
        date: t.date || 'Hôm nay',
        done: Boolean(t.done)
      }));
      if (todoRows.length > 0) {
        const { error } = await client
          .from('workspace_todos')
          .upsert(todoRows, { onConflict: 'user_id,todo_id' });
        if (error) throw error;
      }
      this.syncStatus = 'synced';
      this.notifyListeners();
      return true;
    } catch {
      this.enqueueMutation({
        entity: 'workspace_todos',
        recordId: 'todos',
        updatedAt: Date.now(),
        payload: todos
      });
      return false;
    }
  }

  public async syncUserProfileData(
    profile: Record<string, any>,
    themePreference?: 'light' | 'dark'
  ): Promise<boolean> {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const currentTheme =
      themePreference ||
      (typeof window !== 'undefined'
        ? (localStorage.getItem(LEARNING_KEYS.THEME) as 'light' | 'dark') || 'light'
        : 'light');
    const cardStatus = safeReadJson<Record<string, any>>('leximaster_card_status_v1', {});
    const reportRecipient =
      (typeof window !== 'undefined'
        ? localStorage.getItem('master_english_report_recipient_v1')
        : '') ||
      profile.email ||
      '';

    const pressCardPayload = {
      display_name: profile.name || 'Học Viên IELTS',
      press_title: profile.pressTitle || 'Phóng viên Tập sự',
      bio: profile.bio || '',
      avatar_url: profile.customAvatarUrl || '',
      target_band: profile.targetBand || 'BAND 7.0+',
      badges: Array.isArray(profile.badges) ? profile.badges : [],
      custom_data: {
        email: profile.email || this.currentUser?.email || '',
        gender: profile.gender || 'Nam',
        dob: profile.dob || '',
        location: profile.location || 'Việt Nam',
        studentCategory: profile.studentCategory || 'Sinh viên Đại học',
        currentLevel: profile.currentLevel || 'Upper-Intermediate (Band 7.0)',
        examTarget: profile.examTarget || 'IELTS Academic',
        wordsPerSessionGoal: Number(profile.wordsPerSessionGoal || 15),
        dailyStudyMinutesGoal: Number(profile.dailyStudyMinutesGoal || 45),
        avatarPose: profile.avatarPose || 'welcome-heart',
        themePreference: currentTheme,
        reportRecipient,
        cardStatusV1: cardStatus,
        pdfStructuresState: profile.pdfStructuresState || cardStatus.__pdfStructuresState || undefined,
        milestoneState: profile.milestoneState || cardStatus.__milestoneState || undefined,
        clientUpdatedAt: nowMs
      },
      updated_at: nowIso
    };

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(PROFILE_UPDATED_AT_KEY, String(nowMs));
        localStorage.setItem(
          EXTENDED_STORAGE_KEYS.PRESS_CARD_PROFILE,
          JSON.stringify(pressCardPayload)
        );
      } catch {}
    }

    const client = getSupabaseClient();
    if (!client || !this.currentUser) {
      this.enqueueMutation({
        entity: 'press_card_profile',
        recordId: 'profile',
        updatedAt: nowMs,
        payload: { profile, themePreference }
      });
      return false;
    }

    try {
      const upRes = await client.from('press_card_profiles').upsert(
        {
          user_id: this.currentUser.id,
          ...pressCardPayload
        },
        { onConflict: 'user_id' }
      );

      if (!isSupabaseHttp2xx(upRes)) throw upRes.error || new Error('HTTP status error');

      this.syncStatus = 'synced';
      this.notifyListeners();
      return true;
    } catch {
      this.enqueueMutation({
        entity: 'press_card_profile',
        recordId: 'profile',
        updatedAt: nowMs,
        payload: { profile, themePreference }
      });
      return false;
    }
  }

  public async syncPdfStructuresState(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    const savedIds = safeReadJson<string[]>('master_english_pdf_lib_saved_v1', []);
    const learnedIds = safeReadJson<string[]>('master_english_pdf_lib_learned_v2', []);
    const activeStructureId =
      localStorage.getItem('master_english_pdf_lib_active_v2') || 'pdf-item-1';
    const userNotes = safeReadJson<any[]>('master_english_pdf_lib_notes_v1', []);

    const pdfStructuresState = {
      savedIds,
      learnedIds,
      activeStructureId,
      userNotes,
      updatedAt: Date.now()
    };

    try {
      const cardStatus = safeReadJson<Record<string, any>>('leximaster_card_status_v1', {});
      cardStatus.__pdfStructuresState = pdfStructuresState;
      localStorage.setItem('leximaster_card_status_v1', JSON.stringify(cardStatus));

      const profile = safeReadJson<Record<string, any>>(LEARNING_KEYS.USER_PROFILE, {});
      profile.pdfStructuresState = pdfStructuresState;
      localStorage.setItem(LEARNING_KEYS.USER_PROFILE, JSON.stringify(profile));

      return await this.syncUserProfileData(profile);
    } catch {
      return false;
    }
  }

  public async syncMilestoneState(milestoneState: {
    currentDayNumber: number;
    completedDays: number[];
    level: number;
    streak: number;
    lastActiveDate: string;
    activeDayTasks: any[];
    updatedAt: number;
  }): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    try {
      const cardStatus = safeReadJson<Record<string, any>>('leximaster_card_status_v1', {});
      cardStatus.__milestoneState = milestoneState;
      localStorage.setItem('leximaster_card_status_v1', JSON.stringify(cardStatus));

      const profile = safeReadJson<Record<string, any>>(LEARNING_KEYS.USER_PROFILE, {});
      profile.milestoneState = milestoneState;
      localStorage.setItem(LEARNING_KEYS.USER_PROFILE, JSON.stringify(profile));

      // Push both user_profiles (carries milestoneState) and challenge_60_progress (carries active_day & streak)
      const chData = safeReadJson<ChallengeProgressData>('ielts_60_day_challenge_state_v1', {
        activeDay: milestoneState.currentDayNumber,
        dayStatuses: {},
        writingDrafts: {},
        writingHistory: {},
        masteredVocabIds: [],
        streak: milestoneState.streak,
        lastActiveDate: milestoneState.lastActiveDate
      });
      chData.activeDay = milestoneState.currentDayNumber;
      chData.streak = Math.max(chData.streak || 0, milestoneState.streak || 0);
      if (milestoneState.lastActiveDate) {
        chData.lastActiveDate = milestoneState.lastActiveDate;
      }

      const [profileOk] = await Promise.all([
        this.syncUserProfileData(profile),
        this.syncChallenge60State(chData)
      ]);
      return profileOk;
    } catch {
      return false;
    }
  }
}

export const dataRepository = new DataRepositoryService();
