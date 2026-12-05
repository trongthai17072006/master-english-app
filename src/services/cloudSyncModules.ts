/**
 * Extended Cloud Sync Modules for the 8 Supabase Tables
 * 1. translation_progress
 * 2. user_documents
 * 3. workshop_submissions
 * 4. study_activity_logs
 * 5. correction_items
 * 6. archive_record_cards
 * 7. press_card_profiles
 * 8. editorial_ai_messages
 *
 * Principles:
 * - Guest-safe: works smoothly with localStorage when unauthenticated, zero console errors.
 * - Authenticated two-way sync: Local-First write + non-blocking Supabase sync.
 * - First-login Local-to-Cloud migration: scans localStorage, merges non-destructively with cloud rows,
 *   and upserts/inserts missing or newer records to Supabase.
 * - Strict RLS alignment: every query scopes explicitly by verified auth.uid().
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseClient } from './supabaseClient';
import { deepNormalizeText } from '../utils/textNormalization';

// ============================================================================
// LOCAL STORAGE KEYS
// ============================================================================

export const EXTENDED_STORAGE_KEYS = {
  TRANSLATION_DESK: 'master_english_translation_desk_v1',
  TRANSLATION_BOOKMARKS: 'master_english_translation_bookmarks_v1',
  USER_DOCUMENTS: 'master_english_user_documents_v1',
  WORKSHOP_SUBMISSIONS: 'master_english_workshop_submissions_v1',
  STUDY_ACTIVITY_LOGS: 'master_english_study_activity_logs_v1',
  CORRECTION_ITEMS: 'master_english_correction_items_v1',
  ARCHIVE_RECORD_CARDS: 'master_english_archive_record_cards_v1',
  PRESS_CARD_PROFILE: 'master_english_press_card_profile_v1',
  EDITORIAL_AI_MESSAGES: 'master_english_editorial_ai_messages_v1',
  READING_LISTENING_60: 'ielts_challenge_60_reading_listening_v1',
  VSTEP_PDF_BANK: 'master_english_vstep_pdf_bank_progress_v1',
  PDF_LIB_SAVED: 'master_english_pdf_lib_saved_v1',
  PDF_LIB_LEARNED: 'master_english_pdf_lib_learned_v2',
  PDF_LIB_NOTES: 'master_english_pdf_lib_notes_v1',
  LEGACY_MISTAKES: 'leximaster_mistakes_v1'
} as const;

export const EXTENDED_CLOUD_TABLES = [
  'translation_progress',
  'user_documents',
  'workshop_submissions',
  'study_activity_logs',
  'correction_items',
  'archive_record_cards',
  'press_card_profiles',
  'editorial_ai_messages'
] as const;

// ============================================================================
// TYPES
// ============================================================================

export interface TranslationProgressLocalRecord {
  text: string;
  completed: boolean;
  completedAt?: string | null;
  savedChunks?: { en: string; vi: string }[];
  score?: number | null;
  category?: string;
  level?: string;
  updatedAt: number;
  aiReview?: any | null;
}

export interface UserDocumentRecord {
  doc_key: string;
  title: string;
  category: string;
  content: string;
  notes: string;
  is_bookmarked: boolean;
  is_read: boolean;
  metadata: Record<string, any>;
  updated_at: string;
}

export type WorkshopModuleType =
  | 'word_glossary'
  | 'academic_topics'
  | 'administrative_regulations'
  | 'language_mixing_writing'
  | 'semantic_appraisal'
  | 'joint_party_diagram';

export interface WorkshopSubmissionRecord {
  id?: string;
  workshop_type: WorkshopModuleType;
  item_id: string;
  title: string;
  user_content: string;
  payload: Record<string, any>;
  ai_feedback?: any | null;
  score?: number | null;
  is_bookmarked: boolean;
  status: 'in_progress' | 'completed' | 'reviewed';
  created_at: string;
  updated_at: string;
}

export interface StudyActivityLogRecord {
  client_id: string;
  activity_date: string; // YYYY-MM-DD
  module:
    | 'issue_60'
    | 'translation_desk'
    | 'specialized_workshop'
    | 'correction'
    | 'archive_cards'
    | 'document_repository';
  action: string;
  reference_id: string;
  duration_seconds: number;
  metadata: Record<string, any>;
  created_at: string;
}

export type CorrectionStatus = 'pending' | 'reviewed' | 'resolved';

export interface CorrectionItemRecord {
  source_ref_id: string;
  source_module: string;
  error_type: string;
  original_text: string;
  corrected_text: string;
  explanation: string;
  status: CorrectionStatus;
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface ArchiveRecordCard {
  card_key: string;
  front_text: string;
  back_text: string;
  source_module: string;
  tags: string[];
  srs_level: number;
  ease_factor: number;
  interval_days: number;
  next_review_at: string;
  review_count: number;
  is_archived: boolean;
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface PressCardProfileRecord {
  display_name: string;
  press_title: string;
  bio: string;
  avatar_url: string;
  target_band: string;
  badges: string[];
  custom_data: Record<string, any>;
  updated_at: string;
}

export interface EditorialAiMessageRecord {
  client_id: string;
  session_id: string;
  role: 'user' | 'assistant';
  content: string;
  context_module: string;
  metadata: Record<string, any>;
  created_at: string;
}

export interface ExtendedSyncSummary {
  translationSynced: number;
  documentsSynced: number;
  workshopsSynced: number;
  activityLogsSynced: number;
  correctionsSynced: number;
  archiveCardsSynced: number;
  aiMessagesSynced: number;
  allSucceeded: boolean;
}

function isSupabaseHttp2xx(res: { error: any; status?: number }): boolean {
  if (res.error) return false;
  if (typeof res.status === 'number' && (res.status < 200 || res.status >= 300)) {
    return false;
  }
  return true;
}

// ============================================================================
// SAFE UTILITIES & INPUT SANITIZATION
// ============================================================================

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

function safeWriteJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Gracefully ignore storage quota / private mode issues
  }
}

function clampString(value: unknown, maxLen = 20000): string {
  if (typeof value !== 'string') return '';
  return value.length > maxLen ? value.slice(0, maxLen) : value;
}

function toIsoString(input?: number | string | null): string {
  if (!input) return new Date().toISOString();
  if (typeof input === 'number') {
    const d = new Date(input);
    return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
  }
  const d = new Date(input);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

function toEpochMs(input?: number | string | null): number {
  if (!input) return 0;
  if (typeof input === 'number') return Number.isFinite(input) ? input : 0;
  const parsed = Date.parse(input);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function getLocalDateIso(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function getAuthenticatedClientAndUser(): Promise<{
  client: SupabaseClient;
  userId: string;
} | null> {
  try {
    const client = getSupabaseClient();
    if (!client) return null;
    const { data, error } = await client.auth.getSession();
    if (error || !data.session?.user?.id) return null;
    return { client, userId: data.session.user.id };
  } catch {
    return null;
  }
}

export async function isCloudUserAuthenticated(): Promise<boolean> {
  const auth = await getAuthenticatedClientAndUser();
  return Boolean(auth);
}

// ============================================================================
// 1. TRANSLATION PROGRESS (`translation_progress`)
//    UNIQUE(user_id, article_id)
// ============================================================================

export async function syncTranslationProgressRecord(params: {
  articleId: string | number;
  category?: string;
  level?: string;
  status: 'not_started' | 'in_progress' | 'completed';
  isBookmarked: boolean;
  userDraft: string;
  aiFeedback?: any | null;
  savedChunks?: { en: string; vi: string }[];
  score?: number | null;
  completedAt?: string | null;
}): Promise<boolean> {
  const auth = await getAuthenticatedClientAndUser();
  if (!auth) return false;

  try {
    const articleIdStr = String(params.articleId).trim();
    if (!articleIdStr) return false;

    const nowIso = new Date().toISOString();
    const res = await auth.client.from('translation_progress').upsert(
      {
        user_id: auth.userId,
        article_id: articleIdStr,
        category: clampString(params.category || 'general', 120),
        level: clampString(params.level || 'B2', 32),
        status: params.status,
        is_bookmarked: Boolean(params.isBookmarked),
        user_draft: clampString(params.userDraft, 30000),
        ai_feedback: params.aiFeedback ?? null,
        saved_chunks: Array.isArray(params.savedChunks) ? params.savedChunks.slice(0, 100) : [],
        score: typeof params.score === 'number' && Number.isFinite(params.score) ? params.score : null,
        completed_at: params.status === 'completed' ? (params.completedAt || nowIso) : null,
        updated_at: nowIso
      },
      { onConflict: 'user_id,article_id' }
    );
    return isSupabaseHttp2xx(res);
  } catch {
    return false;
  }
}

export async function pullAndMergeTranslationProgress(
  client: SupabaseClient,
  userId: string
): Promise<{ count: number; ok: boolean }> {
  try {
    const selRes = await client
      .from('translation_progress')
      .select('*')
      .eq('user_id', userId);
    if (!isSupabaseHttp2xx(selRes)) return { count: 0, ok: false };
    const data = selRes.data;

    const localDesk = safeReadJson<Record<string, TranslationProgressLocalRecord>>(
      EXTENDED_STORAGE_KEYS.TRANSLATION_DESK,
      {}
    );
    const localBookmarks = new Set<number>(
      safeReadJson<number[]>(EXTENDED_STORAGE_KEYS.TRANSLATION_BOOKMARKS, []).filter(
        (n) => typeof n === 'number' && Number.isFinite(n)
      )
    );

    const cloudMap = new Map<string, any>();
    for (const row of data || []) {
      if (row && row.article_id != null) {
        cloudMap.set(String(row.article_id), row);
      }
    }

    const mergedDesk: Record<string, TranslationProgressLocalRecord> = { ...localDesk };
    const mergedBookmarks = new Set<number>(localBookmarks);
    const toUpsert: any[] = [];

    const allArticleIds = new Set<string>([
      ...Object.keys(localDesk),
      ...Array.from(localBookmarks).map((n) => String(n)),
      ...Array.from(cloudMap.keys())
    ]);

    for (const articleId of allArticleIds) {
      const localRec = localDesk[articleId];
      const cloudRow = cloudMap.get(articleId);
      const numericId = Number(articleId);

      const localUpdatedAt = toEpochMs(localRec?.updatedAt);
      const cloudUpdatedAt = toEpochMs(cloudRow?.updated_at);
      const localHasText = Boolean(localRec?.text && localRec.text.trim().length > 0);
      const cloudHasText = Boolean(
        typeof cloudRow?.user_draft === 'string' && cloudRow.user_draft.trim().length > 0
      );

      // Strict Safe Sync: Cloud ONLY updates local when cloud is strictly newer (`cloudUpdatedAt > localUpdatedAt`)
      // AND never overwrites a non-empty local manuscript with an empty cloud draft.
      if (cloudRow && (!localRec || (cloudUpdatedAt > localUpdatedAt && (cloudHasText || !localHasText)))) {
        const savedChunks = Array.isArray(cloudRow.saved_chunks) && cloudRow.saved_chunks.length > 0
          ? cloudRow.saved_chunks
          : localRec?.savedChunks || [];
        const mergedCompleted =
          cloudRow.status === 'completed' || Boolean(localRec?.completed);
        const mergedDraft = cloudHasText ? cloudRow.user_draft : localRec?.text || '';

        mergedDesk[articleId] = {
          text: mergedDraft,
          completed: mergedCompleted,
          completedAt: cloudRow.completed_at || localRec?.completedAt || null,
          savedChunks,
          score: typeof cloudRow.score === 'number' ? cloudRow.score : (localRec?.score ?? null),
          category: cloudRow.category || localRec?.category,
          level: cloudRow.level || localRec?.level,
          updatedAt: Math.max(cloudUpdatedAt, localUpdatedAt) || Date.now(),
          aiReview: cloudRow.ai_feedback ?? localRec?.aiReview ?? null
        };

        if (Number.isFinite(numericId)) {
          if (cloudRow.is_bookmarked) {
            mergedBookmarks.add(numericId);
          } else if (cloudUpdatedAt > localUpdatedAt && !localRec) {
            mergedBookmarks.delete(numericId);
          }
        }
      } else if (localRec || (Number.isFinite(numericId) && localBookmarks.has(numericId))) {
        // Local is newer or missing on cloud -> migrate to cloud
        const isBookmarked =
          (Number.isFinite(numericId) && mergedBookmarks.has(numericId)) ||
          Boolean(cloudRow?.is_bookmarked);
        if (isBookmarked && Number.isFinite(numericId)) {
          mergedBookmarks.add(numericId);
        }
        const draftText = localRec?.text || cloudRow?.user_draft || '';
        const completed = Boolean(localRec?.completed) || cloudRow?.status === 'completed';
        const status: 'not_started' | 'in_progress' | 'completed' = completed
          ? 'completed'
          : draftText.trim().length > 0
            ? 'in_progress'
            : 'not_started';

        toUpsert.push({
          user_id: userId,
          article_id: articleId,
          category: clampString(localRec?.category || cloudRow?.category || 'general', 120),
          level: clampString(localRec?.level || cloudRow?.level || 'B2', 32),
          status,
          is_bookmarked: isBookmarked,
          user_draft: clampString(draftText, 30000),
          ai_feedback: localRec?.aiReview ?? cloudRow?.ai_feedback ?? null,
          saved_chunks: localRec?.savedChunks || cloudRow?.saved_chunks || [],
          score:
            typeof localRec?.score === 'number'
              ? localRec.score
              : typeof cloudRow?.score === 'number'
                ? cloudRow.score
                : null,
          completed_at: completed
            ? localRec?.completedAt || cloudRow?.completed_at || new Date().toISOString()
            : null,
          updated_at: toIsoString(localUpdatedAt || Date.now())
        });
      }
    }

    safeWriteJson(EXTENDED_STORAGE_KEYS.TRANSLATION_DESK, mergedDesk);
    safeWriteJson(EXTENDED_STORAGE_KEYS.TRANSLATION_BOOKMARKS, Array.from(mergedBookmarks));

    let upsertOk = true;
    if (toUpsert.length > 0) {
      const upRes = await client
        .from('translation_progress')
        .upsert(toUpsert, { onConflict: 'user_id,article_id' });
      upsertOk = isSupabaseHttp2xx(upRes);
    }

    return { count: allArticleIds.size, ok: upsertOk };
  } catch {
    return { count: 0, ok: false };
  }
}

// ============================================================================
// 2. USER DOCUMENTS (`user_documents`)
//    UNIQUE(user_id, doc_key)
// ============================================================================

export function loadLocalUserDocuments(): Record<string, UserDocumentRecord> {
  return safeReadJson<Record<string, UserDocumentRecord>>(
    EXTENDED_STORAGE_KEYS.USER_DOCUMENTS,
    {}
  );
}

export async function syncUserDocumentRecord(
  doc: Omit<UserDocumentRecord, 'updated_at'> & { updated_at?: string }
): Promise<boolean> {
  const docKey = clampString(doc.doc_key, 180).trim();
  if (!docKey) return false;

  const nowIso = doc.updated_at || new Date().toISOString();
  const normalized: UserDocumentRecord = {
    doc_key: docKey,
    title: clampString(doc.title || docKey, 300),
    category: clampString(doc.category || 'general', 100),
    content: clampString(doc.content || '', 30000),
    notes: clampString(doc.notes || '', 15000),
    is_bookmarked: Boolean(doc.is_bookmarked),
    is_read: Boolean(doc.is_read),
    metadata: doc.metadata && typeof doc.metadata === 'object' ? doc.metadata : {},
    updated_at: nowIso
  };

  // Local-first mirror
  const current = loadLocalUserDocuments();
  current[docKey] = normalized;
  safeWriteJson(EXTENDED_STORAGE_KEYS.USER_DOCUMENTS, current);

  const auth = await getAuthenticatedClientAndUser();
  if (!auth) return false;

  try {
    const res = await auth.client.from('user_documents').upsert(
      {
        user_id: auth.userId,
        ...normalized
      },
      { onConflict: 'user_id,doc_key' }
    );
    return isSupabaseHttp2xx(res);
  } catch {
    return false;
  }
}

export async function pullAndMergeUserDocuments(
  client: SupabaseClient,
  userId: string
): Promise<{ count: number; ok: boolean }> {
  try {
    const selRes = await client
      .from('user_documents')
      .select('*')
      .eq('user_id', userId);
    if (!isSupabaseHttp2xx(selRes)) return { count: 0, ok: false };
    const data = selRes.data;

    const localDocs = loadLocalUserDocuments();

    // Bridge legacy PDF library saved/learned/notes into localDocs if not yet migrated
    const legacySavedIds = safeReadJson<string[]>(EXTENDED_STORAGE_KEYS.PDF_LIB_SAVED, []);
    const legacyLearnedIds = safeReadJson<string[]>(EXTENDED_STORAGE_KEYS.PDF_LIB_LEARNED, []);
    const legacyNotes = safeReadJson<any[]>(EXTENDED_STORAGE_KEYS.PDF_LIB_NOTES, []);

    const legacyPdfIds = new Set<string>([...legacySavedIds, ...legacyLearnedIds]);
    for (const pdfId of legacyPdfIds) {
      const key = `pdf_structure:${pdfId}`;
      if (!localDocs[key]) {
        localDocs[key] = {
          doc_key: key,
          title: pdfId,
          category: 'administrative_regulations',
          content: '',
          notes: '',
          is_bookmarked: legacySavedIds.includes(pdfId),
          is_read: legacyLearnedIds.includes(pdfId),
          metadata: { source: 'pdf_library', itemId: pdfId },
          updated_at: new Date().toISOString()
        };
      }
    }

    for (const note of legacyNotes) {
      if (!note || !note.id) continue;
      const key = `pdf_note:${note.id}`;
      if (!localDocs[key]) {
        localDocs[key] = {
          doc_key: key,
          title: clampString(note.title || 'Ghi chú học thuật', 300),
          category: clampString(note.category || 'notes', 100),
          content: clampString(note.content || '', 20000),
          notes: clampString(note.content || '', 15000),
          is_bookmarked: true,
          is_read: true,
          metadata: { source: 'pdf_note', noteId: note.id, createdAt: note.createdAt },
          updated_at: toIsoString(note.createdAt || Date.now())
        };
      }
    }

    const cloudMap = new Map<string, any>();
    for (const row of data || []) {
      if (row && row.doc_key) cloudMap.set(String(row.doc_key), row);
    }

    const merged: Record<string, UserDocumentRecord> = {};
    const toUpsert: any[] = [];
    const allKeys = new Set<string>([...Object.keys(localDocs), ...Array.from(cloudMap.keys())]);

    for (const key of allKeys) {
      const localRec = localDocs[key];
      const cloudRow = cloudMap.get(key);
      const localTs = toEpochMs(localRec?.updated_at);
      const cloudTs = toEpochMs(cloudRow?.updated_at);

      if (cloudRow && (!localRec || cloudTs > localTs)) {
        merged[key] = {
          doc_key: key,
          title: cloudRow.title || localRec?.title || key,
          category: cloudRow.category || localRec?.category || 'general',
          content:
            typeof cloudRow.content === 'string' && cloudRow.content.length > 0
              ? cloudRow.content
              : localRec?.content ?? '',
          notes:
            typeof cloudRow.notes === 'string' && cloudRow.notes.length > 0
              ? cloudRow.notes
              : localRec?.notes ?? '',
          is_bookmarked: Boolean(cloudRow.is_bookmarked || localRec?.is_bookmarked),
          is_read: Boolean(cloudRow.is_read || localRec?.is_read),
          metadata: cloudRow.metadata && typeof cloudRow.metadata === 'object' ? cloudRow.metadata : {},
          updated_at: toIsoString(cloudRow.updated_at)
        };
      } else if (localRec) {
        merged[key] = localRec;
        toUpsert.push({
          user_id: userId,
          ...localRec
        });
      }
    }

    safeWriteJson(EXTENDED_STORAGE_KEYS.USER_DOCUMENTS, merged);

    // Mirror cloud PDF structure statuses back to PDF library keys so UI reflects synced bookmarks/read state
    const syncedSaved = new Set<string>(legacySavedIds);
    const syncedLearned = new Set<string>(legacyLearnedIds);
    const syncedNotesMap = new Map<string, any>();
    for (const n of legacyNotes) {
      if (n && n.id) syncedNotesMap.set(String(n.id), n);
    }

    for (const rec of Object.values(merged)) {
      if (rec.doc_key.startsWith('pdf_structure:')) {
        const pdfId = rec.doc_key.slice('pdf_structure:'.length);
        if (rec.is_bookmarked) syncedSaved.add(pdfId);
        if (rec.is_read) syncedLearned.add(pdfId);
      } else if (rec.doc_key.startsWith('pdf_note:')) {
        const noteId = rec.doc_key.slice('pdf_note:'.length);
        if (!syncedNotesMap.has(noteId)) {
          syncedNotesMap.set(noteId, {
            id: noteId,
            title: rec.title,
            category: rec.category || 'Ghi chú',
            content: rec.notes || rec.content,
            createdAt: toEpochMs(rec.updated_at) || Date.now()
          });
        }
      }
    }

    safeWriteJson(EXTENDED_STORAGE_KEYS.PDF_LIB_SAVED, Array.from(syncedSaved));
    safeWriteJson(EXTENDED_STORAGE_KEYS.PDF_LIB_LEARNED, Array.from(syncedLearned));
    safeWriteJson(EXTENDED_STORAGE_KEYS.PDF_LIB_NOTES, Array.from(syncedNotesMap.values()));

    let upsertOk = true;
    if (toUpsert.length > 0) {
      const upRes = await client
        .from('user_documents')
        .upsert(toUpsert, { onConflict: 'user_id,doc_key' });
      upsertOk = isSupabaseHttp2xx(upRes);
    }

    return { count: allKeys.size, ok: upsertOk };
  } catch {
    return { count: 0, ok: false };
  }
}

// ============================================================================
// 3. WORKSHOP SUBMISSIONS (`workshop_submissions`)
//    No composite unique constraint -> select-then-update-or-insert by (user_id, workshop_type, item_id)
// ============================================================================

export function loadLocalWorkshopSubmissions(
  workshopType?: WorkshopModuleType
): WorkshopSubmissionRecord[] {
  const list = safeReadJson<WorkshopSubmissionRecord[]>(
    EXTENDED_STORAGE_KEYS.WORKSHOP_SUBMISSIONS,
    []
  );
  if (!workshopType) return list;
  return list.filter((item) => item.workshop_type === workshopType);
}

export async function syncWorkshopSubmission(params: {
  workshop_type: WorkshopModuleType;
  item_id: string;
  title: string;
  user_content?: string;
  payload?: Record<string, any>;
  ai_feedback?: any | null;
  score?: number | null;
  is_bookmarked?: boolean;
  status?: 'in_progress' | 'completed' | 'reviewed';
}): Promise<boolean> {
  const itemId = clampString(params.item_id, 180).trim();
  if (!itemId) return false;

  const nowIso = new Date().toISOString();
  const record: WorkshopSubmissionRecord = {
    workshop_type: params.workshop_type,
    item_id: itemId,
    title: clampString(params.title || itemId, 300),
    user_content: clampString(params.user_content || '', 25000),
    payload: params.payload && typeof params.payload === 'object' ? params.payload : {},
    ai_feedback: params.ai_feedback ?? null,
    score: typeof params.score === 'number' && Number.isFinite(params.score) ? params.score : null,
    is_bookmarked: Boolean(params.is_bookmarked),
    status: params.status || 'completed',
    created_at: nowIso,
    updated_at: nowIso
  };

  // Update local mirror (deduplicate by workshop_type + item_id)
  const existing = loadLocalWorkshopSubmissions();
  const idx = existing.findIndex(
    (s) => s.workshop_type === record.workshop_type && s.item_id === record.item_id
  );
  if (idx >= 0) {
    record.created_at = existing[idx].created_at || nowIso;
    existing[idx] = { ...existing[idx], ...record };
  } else {
    existing.unshift(record);
  }
  safeWriteJson(EXTENDED_STORAGE_KEYS.WORKSHOP_SUBMISSIONS, existing.slice(0, 300));

  const auth = await getAuthenticatedClientAndUser();
  if (!auth) return false;

  try {
    const { data: found, error: findErr } = await auth.client
      .from('workshop_submissions')
      .select('id')
      .eq('user_id', auth.userId)
      .eq('workshop_type', record.workshop_type)
      .eq('item_id', record.item_id)
      .order('updated_at', { ascending: false })
      .limit(1);

    if (findErr) return false;

    if (found && found.length > 0 && found[0].id != null) {
      const { error } = await auth.client
        .from('workshop_submissions')
        .update({
          title: record.title,
          user_content: record.user_content,
          payload: record.payload,
          ai_feedback: record.ai_feedback,
          score: record.score,
          is_bookmarked: record.is_bookmarked,
          status: record.status,
          updated_at: nowIso
        })
        .eq('id', found[0].id)
        .eq('user_id', auth.userId);
      return !error;
    } else {
      const { error } = await auth.client.from('workshop_submissions').insert({
        user_id: auth.userId,
        workshop_type: record.workshop_type,
        item_id: record.item_id,
        title: record.title,
        user_content: record.user_content,
        payload: record.payload,
        ai_feedback: record.ai_feedback,
        score: record.score,
        is_bookmarked: record.is_bookmarked,
        status: record.status,
        created_at: record.created_at,
        updated_at: nowIso
      });
      return !error;
    }
  } catch {
    return false;
  }
}

export async function pullAndMergeWorkshopSubmissions(
  client: SupabaseClient,
  userId: string
): Promise<{ count: number; ok: boolean }> {
  try {
    const selRes = await client
      .from('workshop_submissions')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });
    if (!isSupabaseHttp2xx(selRes)) return { count: 0, ok: false };
    const data = selRes.data;

    const localList = loadLocalWorkshopSubmissions();
    const mapKey = (w: { workshop_type: string; item_id: string }) =>
      `${w.workshop_type}::${w.item_id}`;

    const cloudMap = new Map<string, any>();
    for (const row of data || []) {
      if (!row || !row.workshop_type || !row.item_id) continue;
      const k = mapKey(row);
      if (!cloudMap.has(k)) cloudMap.set(k, row);
    }

    const mergedMap = new Map<string, WorkshopSubmissionRecord>();

    for (const [k, row] of cloudMap.entries()) {
      mergedMap.set(k, {
        id: row.id ? String(row.id) : undefined,
        workshop_type: row.workshop_type as WorkshopModuleType,
        item_id: String(row.item_id),
        title: row.title || String(row.item_id),
        user_content: row.user_content || '',
        payload: row.payload && typeof row.payload === 'object' ? row.payload : {},
        ai_feedback: row.ai_feedback ?? null,
        score: typeof row.score === 'number' ? row.score : null,
        is_bookmarked: Boolean(row.is_bookmarked),
        status: (row.status as WorkshopSubmissionRecord['status']) || 'completed',
        created_at: toIsoString(row.created_at),
        updated_at: toIsoString(row.updated_at)
      });
    }

    const toInsert: any[] = [];
    for (const localItem of localList) {
      if (!localItem || !localItem.workshop_type || !localItem.item_id) continue;
      const k = mapKey(localItem);
      const cloudRow = cloudMap.get(k);
      if (!cloudRow) {
        mergedMap.set(k, localItem);
        toInsert.push({
          user_id: userId,
          workshop_type: localItem.workshop_type,
          item_id: localItem.item_id,
          title: localItem.title,
          user_content: localItem.user_content,
          payload: localItem.payload,
          ai_feedback: localItem.ai_feedback ?? null,
          score: localItem.score ?? null,
          is_bookmarked: Boolean(localItem.is_bookmarked),
          status: localItem.status || 'completed',
          created_at: toIsoString(localItem.created_at),
          updated_at: toIsoString(localItem.updated_at)
        });
      } else if (
        toEpochMs(localItem.updated_at) >= toEpochMs(cloudRow.updated_at) ||
        (Boolean(localItem.user_content?.trim()) && !cloudRow.user_content?.trim())
      ) {
        mergedMap.set(k, { ...localItem, id: cloudRow.id ? String(cloudRow.id) : undefined });
        if (
          cloudRow.id != null &&
          toEpochMs(localItem.updated_at) > toEpochMs(cloudRow.updated_at)
        ) {
          await client
            .from('workshop_submissions')
            .update({
              title: localItem.title,
              user_content: localItem.user_content,
              payload: localItem.payload,
              ai_feedback: localItem.ai_feedback ?? null,
              score: localItem.score ?? null,
              is_bookmarked: Boolean(localItem.is_bookmarked),
              status: localItem.status || 'completed',
              updated_at: toIsoString(localItem.updated_at)
            })
            .eq('id', cloudRow.id)
            .eq('user_id', userId);
        }
      }
    }

    let insertOk = true;
    if (toInsert.length > 0) {
      const insRes = await client.from('workshop_submissions').insert(toInsert);
      insertOk = isSupabaseHttp2xx(insRes);
    }

    const finalList = Array.from(mergedMap.values()).sort(
      (a, b) => toEpochMs(b.updated_at) - toEpochMs(a.updated_at)
    );
    safeWriteJson(EXTENDED_STORAGE_KEYS.WORKSHOP_SUBMISSIONS, finalList.slice(0, 300));
    return { count: finalList.length, ok: insertOk };
  } catch {
    return { count: 0, ok: false };
  }
}

// ============================================================================
// 4. STUDY ACTIVITY LOGS (`study_activity_logs`)
//    Append-only, deduplicated by metadata.client_id
// ============================================================================

export function getLocalStudyActivityLogs(): StudyActivityLogRecord[] {
  return safeReadJson<StudyActivityLogRecord[]>(
    EXTENDED_STORAGE_KEYS.STUDY_ACTIVITY_LOGS,
    []
  );
}

export async function logStudyActivity(params: {
  module: StudyActivityLogRecord['module'];
  action: string;
  referenceId: string;
  durationSeconds?: number;
  metadata?: Record<string, any>;
}): Promise<boolean> {
  const nowIso = new Date().toISOString();
  const clientId = `act_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const entry: StudyActivityLogRecord = {
    client_id: clientId,
    activity_date: getLocalDateIso(),
    module: params.module,
    action: clampString(params.action || 'completed', 120),
    reference_id: clampString(params.referenceId || '', 180),
    duration_seconds: Math.max(0, Math.round(Number(params.durationSeconds || 0))),
    metadata: {
      ...(params.metadata && typeof params.metadata === 'object' ? params.metadata : {}),
      client_id: clientId
    },
    created_at: nowIso
  };

  const current = getLocalStudyActivityLogs();
  safeWriteJson(EXTENDED_STORAGE_KEYS.STUDY_ACTIVITY_LOGS, [entry, ...current].slice(0, 500));

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('master-english-activity-logged', { detail: entry }));
  }

  const auth = await getAuthenticatedClientAndUser();
  if (!auth) return false;

  try {
    const { error } = await auth.client.from('study_activity_logs').insert({
      user_id: auth.userId,
      activity_date: entry.activity_date,
      module: entry.module,
      action: entry.action,
      reference_id: entry.reference_id,
      duration_seconds: entry.duration_seconds,
      metadata: entry.metadata,
      created_at: entry.created_at
    });
    return !error;
  } catch {
    return false;
  }
}

export async function pullAndMergeStudyActivityLogs(
  client: SupabaseClient,
  userId: string
): Promise<{ count: number; ok: boolean }> {
  try {
    const selRes = await client
      .from('study_activity_logs')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(500);
    if (!isSupabaseHttp2xx(selRes)) return { count: 0, ok: false };
    const data = selRes.data;

    const localLogs = getLocalStudyActivityLogs();
    const seenClientIds = new Set<string>();
    const merged: StudyActivityLogRecord[] = [];

    for (const row of data || []) {
      const cid =
        (row.metadata && typeof row.metadata.client_id === 'string' && row.metadata.client_id) ||
        `cloud_${row.id || `${row.created_at}_${row.module}_${row.reference_id}`}`;
      if (seenClientIds.has(cid)) continue;
      seenClientIds.add(cid);
      merged.push({
        client_id: cid,
        activity_date: row.activity_date || getLocalDateIso(new Date(row.created_at || Date.now())),
        module: (row.module as StudyActivityLogRecord['module']) || 'specialized_workshop',
        action: row.action || 'completed',
        reference_id: row.reference_id || '',
        duration_seconds: Math.max(0, Number(row.duration_seconds || 0)),
        metadata: row.metadata && typeof row.metadata === 'object' ? row.metadata : { client_id: cid },
        created_at: toIsoString(row.created_at)
      });
    }

    const toInsert: any[] = [];
    for (const localLog of localLogs) {
      if (!localLog) continue;
      const cid = localLog.client_id || localLog.metadata?.client_id;
      if (!cid || seenClientIds.has(cid)) continue;
      seenClientIds.add(cid);
      merged.push(localLog);
      toInsert.push({
        user_id: userId,
        activity_date: localLog.activity_date || getLocalDateIso(),
        module: localLog.module,
        action: localLog.action,
        reference_id: localLog.reference_id,
        duration_seconds: Math.max(0, Number(localLog.duration_seconds || 0)),
        metadata: { ...(localLog.metadata || {}), client_id: cid },
        created_at: toIsoString(localLog.created_at)
      });
    }

    let insertOk = true;
    if (toInsert.length > 0) {
      const insRes = await client.from('study_activity_logs').insert(toInsert.slice(0, 200));
      insertOk = isSupabaseHttp2xx(insRes);
    }

    merged.sort((a, b) => toEpochMs(b.created_at) - toEpochMs(a.created_at));
    safeWriteJson(EXTENDED_STORAGE_KEYS.STUDY_ACTIVITY_LOGS, merged.slice(0, 500));
    return { count: merged.length, ok: insertOk };
  } catch {
    return { count: 0, ok: false };
  }
}

// ============================================================================
// 5. CORRECTION ITEMS (`correction_items`)
//    Tracks pending / reviewed / resolved status alongside mistakes_notebook
// ============================================================================

export function loadLocalCorrectionItems(): CorrectionItemRecord[] {
  return safeReadJson<CorrectionItemRecord[]>(EXTENDED_STORAGE_KEYS.CORRECTION_ITEMS, []);
}

export function getPendingCorrectionItemsCount(): number {
  const corrections = loadLocalCorrectionItems();
  const legacyMistakes = safeReadJson<any[]>(EXTENDED_STORAGE_KEYS.LEGACY_MISTAKES, []);

  // Build unified pending count using source_ref_id so there's no double-counting
  const statusMap = new Map<string, CorrectionStatus>();
  for (const m of legacyMistakes) {
    if (m && m.id) {
      statusMap.set(String(m.id), (m.status as CorrectionStatus) || 'pending');
    }
  }
  for (const c of corrections) {
    if (c && c.source_ref_id) {
      statusMap.set(String(c.source_ref_id), c.status || 'pending');
    }
  }

  let pending = 0;
  for (const st of statusMap.values()) {
    if (st === 'pending') pending += 1;
  }
  return pending;
}

export async function syncCorrectionItemRecord(params: {
  sourceRefId: string;
  sourceModule: string;
  errorType?: string;
  originalText: string;
  correctedText: string;
  explanation?: string;
  status?: CorrectionStatus;
  metadata?: Record<string, any>;
}): Promise<boolean> {
  const refId = clampString(params.sourceRefId, 180).trim();
  if (!refId) return false;

  const nowIso = new Date().toISOString();
  const status: CorrectionStatus = params.status || 'pending';

  const record: CorrectionItemRecord = {
    source_ref_id: refId,
    source_module: clampString(params.sourceModule || 'Quiz', 120),
    error_type: clampString(params.errorType || 'vocabulary_usage', 100),
    original_text: clampString(params.originalText, 2000),
    corrected_text: clampString(params.correctedText, 2000),
    explanation: clampString(params.explanation || '', 4000),
    status,
    metadata: params.metadata && typeof params.metadata === 'object' ? params.metadata : {},
    created_at: nowIso,
    updated_at: nowIso
  };

  // Update local mirror
  const current = loadLocalCorrectionItems();
  const idx = current.findIndex((c) => c.source_ref_id === refId);
  if (idx >= 0) {
    record.created_at = current[idx].created_at || nowIso;
    current[idx] = { ...current[idx], ...record };
  } else {
    current.unshift(record);
  }
  safeWriteJson(EXTENDED_STORAGE_KEYS.CORRECTION_ITEMS, current.slice(0, 300));

  const auth = await getAuthenticatedClientAndUser();
  if (!auth) return false;

  try {
    const { data: found, error: findErr } = await auth.client
      .from('correction_items')
      .select('id')
      .eq('user_id', auth.userId)
      .eq('source_ref_id', refId)
      .limit(1);

    if (findErr) return false;

    if (found && found.length > 0 && found[0].id != null) {
      const { error } = await auth.client
        .from('correction_items')
        .update({
          source_module: record.source_module,
          error_type: record.error_type,
          original_text: record.original_text,
          corrected_text: record.corrected_text,
          explanation: record.explanation,
          status: record.status,
          metadata: record.metadata,
          updated_at: nowIso
        })
        .eq('id', found[0].id)
        .eq('user_id', auth.userId);
      return !error;
    } else {
      const { error } = await auth.client.from('correction_items').insert({
        user_id: auth.userId,
        source_module: record.source_module,
        source_ref_id: record.source_ref_id,
        error_type: record.error_type,
        original_text: record.original_text,
        corrected_text: record.corrected_text,
        explanation: record.explanation,
        status: record.status,
        metadata: record.metadata,
        created_at: record.created_at,
        updated_at: nowIso
      });
      return !error;
    }
  } catch {
    return false;
  }
}

export async function updateCorrectionItemStatus(
  sourceRefId: string,
  status: CorrectionStatus
): Promise<boolean> {
  const refId = clampString(sourceRefId, 180).trim();
  if (!refId) return false;
  const nowIso = new Date().toISOString();

  const current = loadLocalCorrectionItems();
  const idx = current.findIndex((c) => c.source_ref_id === refId);
  if (idx >= 0) {
    current[idx] = { ...current[idx], status, updated_at: nowIso };
    safeWriteJson(EXTENDED_STORAGE_KEYS.CORRECTION_ITEMS, current);
  }

  const auth = await getAuthenticatedClientAndUser();
  if (!auth) return false;

  try {
    const { error } = await auth.client
      .from('correction_items')
      .update({ status, updated_at: nowIso })
      .eq('user_id', auth.userId)
      .eq('source_ref_id', refId);
    return !error;
  } catch {
    return false;
  }
}

export async function resolveAllCorrectionItemsCloud(): Promise<boolean> {
  const nowIso = new Date().toISOString();
  const current = loadLocalCorrectionItems().map((c) => ({
    ...c,
    status: 'resolved' as CorrectionStatus,
    updated_at: nowIso
  }));
  safeWriteJson(EXTENDED_STORAGE_KEYS.CORRECTION_ITEMS, current);

  const auth = await getAuthenticatedClientAndUser();
  if (!auth) return false;

  try {
    const { error } = await auth.client
      .from('correction_items')
      .update({ status: 'resolved', updated_at: nowIso })
      .eq('user_id', auth.userId)
      .neq('status', 'resolved');
    return !error;
  } catch {
    return false;
  }
}

export async function pullAndMergeCorrectionItems(
  client: SupabaseClient,
  userId: string
): Promise<{ count: number; ok: boolean }> {
  try {
    const selRes = await client
      .from('correction_items')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });
    if (!isSupabaseHttp2xx(selRes)) return { count: 0, ok: false };
    const data = selRes.data;

    const localCorrections = loadLocalCorrectionItems();
    const legacyMistakes = safeReadJson<any[]>(EXTENDED_STORAGE_KEYS.LEGACY_MISTAKES, []);

    const cloudMap = new Map<string, any>();
    for (const row of data || []) {
      if (row && row.source_ref_id) {
        cloudMap.set(String(row.source_ref_id), row);
      }
    }

    // Seed localCorrections from any legacy mistakes not yet represented
    const localMap = new Map<string, CorrectionItemRecord>();
    for (const c of localCorrections) {
      if (c && c.source_ref_id) localMap.set(c.source_ref_id, c);
    }
    for (const m of legacyMistakes) {
      if (!m || !m.id || localMap.has(String(m.id))) continue;
      localMap.set(String(m.id), {
        source_ref_id: String(m.id),
        source_module: m.sourceMode || 'Quiz',
        error_type: m.errorType || 'vocabulary_usage',
        original_text: m.userAnswer || m.question || '',
        corrected_text: m.correctAnswer || '',
        explanation: m.explanation || '',
        status: (m.status as CorrectionStatus) || 'pending',
        metadata: { question: m.question || '', wordId: m.wordId || null },
        created_at: toIsoString(m.timestamp || Date.now()),
        updated_at: toIsoString(m.timestamp || Date.now())
      });
    }

    const mergedMap = new Map<string, CorrectionItemRecord>();
    const toInsert: any[] = [];

    const allIds = new Set<string>([...Array.from(localMap.keys()), ...Array.from(cloudMap.keys())]);
    for (const refId of allIds) {
      const localRec = localMap.get(refId);
      const cloudRow = cloudMap.get(refId);
      const localTs = toEpochMs(localRec?.updated_at);
      const cloudTs = toEpochMs(cloudRow?.updated_at);

      if (cloudRow && (!localRec || cloudTs > localTs)) {
        mergedMap.set(refId, {
          source_ref_id: refId,
          source_module: cloudRow.source_module || 'Quiz',
          error_type: cloudRow.error_type || 'vocabulary_usage',
          original_text: cloudRow.original_text || '',
          corrected_text: cloudRow.corrected_text || '',
          explanation: cloudRow.explanation || '',
          status: (cloudRow.status as CorrectionStatus) || 'pending',
          metadata: cloudRow.metadata && typeof cloudRow.metadata === 'object' ? cloudRow.metadata : {},
          created_at: toIsoString(cloudRow.created_at),
          updated_at: toIsoString(cloudRow.updated_at)
        });
      } else if (localRec) {
        mergedMap.set(refId, localRec);
        if (!cloudRow) {
          toInsert.push({
            user_id: userId,
            source_module: localRec.source_module,
            source_ref_id: localRec.source_ref_id,
            error_type: localRec.error_type,
            original_text: localRec.original_text,
            corrected_text: localRec.corrected_text,
            explanation: localRec.explanation,
            status: localRec.status,
            metadata: localRec.metadata,
            created_at: localRec.created_at,
            updated_at: localRec.updated_at
          });
        } else if (cloudRow.id != null) {
          await client
            .from('correction_items')
            .update({
              status: localRec.status,
              explanation: localRec.explanation,
              updated_at: localRec.updated_at
            })
            .eq('id', cloudRow.id)
            .eq('user_id', userId);
        }
      }
    }

    let insertOk = true;
    if (toInsert.length > 0) {
      const insRes = await client.from('correction_items').insert(toInsert);
      insertOk = isSupabaseHttp2xx(insRes);
    }

    const finalCorrections = Array.from(mergedMap.values()).sort(
      (a, b) => toEpochMs(b.updated_at) - toEpochMs(a.updated_at)
    );
    safeWriteJson(EXTENDED_STORAGE_KEYS.CORRECTION_ITEMS, finalCorrections.slice(0, 300));

    // Sync pending/reviewed correction items back into leximaster_mistakes_v1 so MistakeBank shows them
    const legacyById = new Map<string, any>();
    for (const m of legacyMistakes) {
      if (m && m.id) legacyById.set(String(m.id), m);
    }

    const rebuiltMistakes: any[] = [];
    for (const item of finalCorrections) {
      if (item.status === 'resolved') continue;
      const existing = legacyById.get(item.source_ref_id);
      rebuiltMistakes.push({
        id: item.source_ref_id,
        wordId: existing?.wordId || item.metadata?.wordId || undefined,
        question: existing?.question || item.metadata?.question || item.original_text,
        userAnswer: existing?.userAnswer || item.original_text,
        correctAnswer: existing?.correctAnswer || item.corrected_text,
        explanation: existing?.explanation || item.explanation,
        sourceMode: existing?.sourceMode || item.source_module,
        timestamp: existing?.timestamp || toEpochMs(item.created_at) || Date.now(),
        status: item.status
      });
    }
    safeWriteJson(EXTENDED_STORAGE_KEYS.LEGACY_MISTAKES, rebuiltMistakes.slice(0, 150));

    return { count: finalCorrections.length, ok: insertOk };
  } catch {
    return { count: 0, ok: false };
  }
}

// ============================================================================
// 6. ARCHIVE RECORD CARDS (`archive_record_cards`)
//    UNIQUE(user_id, card_key) — Clean SM-2 SRS sync without duplicating word_progress
// ============================================================================

export function loadLocalArchiveCards(): Record<string, ArchiveRecordCard> {
  return safeReadJson<Record<string, ArchiveRecordCard>>(
    EXTENDED_STORAGE_KEYS.ARCHIVE_RECORD_CARDS,
    {}
  );
}

export function computeNextSrsCardState(
  existing: ArchiveRecordCard | undefined,
  quality: 'hard' | 'good' | 'mastered'
): {
  srs_level: number;
  ease_factor: number;
  interval_days: number;
  next_review_at: string;
  review_count: number;
} {
  const prevLevel = existing?.srs_level ?? 0;
  const prevEase = existing?.ease_factor ?? 2.5;
  const prevInterval = existing?.interval_days ?? 0;
  const reviewCount = (existing?.review_count ?? 0) + 1;

  let srsLevel = prevLevel;
  let easeFactor = prevEase;
  let intervalDays = prevInterval;

  if (quality === 'hard') {
    srsLevel = Math.max(0, prevLevel - 1);
    easeFactor = Math.max(1.3, Number((prevEase - 0.2).toFixed(2)));
    intervalDays = 1;
  } else if (quality === 'good') {
    srsLevel = prevLevel + 1;
    easeFactor = Math.max(1.3, Number((prevEase + 0.05).toFixed(2)));
    intervalDays = prevInterval <= 0 ? 1 : prevInterval === 1 ? 3 : Math.round(prevInterval * easeFactor);
  } else {
    // mastered
    srsLevel = Math.max(prevLevel + 1, 3);
    easeFactor = Math.min(3.0, Number((prevEase + 0.15).toFixed(2)));
    intervalDays = prevInterval < 6 ? 7 : Math.round(prevInterval * easeFactor);
  }

  const nextReview = new Date(Date.now() + intervalDays * 24 * 60 * 60 * 1000).toISOString();
  return {
    srs_level: srsLevel,
    ease_factor: easeFactor,
    interval_days: intervalDays,
    next_review_at: nextReview,
    review_count: reviewCount
  };
}

export async function syncArchiveRecordCard(params: {
  cardKey: string;
  frontText: string;
  backText: string;
  sourceModule?: string;
  tags?: string[];
  quality?: 'hard' | 'good' | 'mastered';
  isArchived?: boolean;
  metadata?: Record<string, any>;
}): Promise<boolean> {
  const cardKey = clampString(params.cardKey, 180).trim();
  if (!cardKey) return false;

  const current = loadLocalArchiveCards();
  const existing = current[cardKey];
  const nowIso = new Date().toISOString();

  const srs = params.quality
    ? computeNextSrsCardState(existing, params.quality)
    : {
        srs_level: existing?.srs_level ?? 0,
        ease_factor: existing?.ease_factor ?? 2.5,
        interval_days: existing?.interval_days ?? 1,
        next_review_at: existing?.next_review_at ?? nowIso,
        review_count: existing?.review_count ?? 1
      };

  const record: ArchiveRecordCard = {
    card_key: cardKey,
    front_text: clampString(params.frontText || cardKey, 1000),
    back_text: clampString(params.backText || '', 3000),
    source_module: clampString(params.sourceModule || 'archive_cards', 100),
    tags: Array.isArray(params.tags) ? params.tags.slice(0, 20) : existing?.tags || [],
    srs_level: srs.srs_level,
    ease_factor: srs.ease_factor,
    interval_days: srs.interval_days,
    next_review_at: srs.next_review_at,
    review_count: srs.review_count,
    is_archived: params.isArchived ?? existing?.is_archived ?? false,
    metadata: {
      ...(existing?.metadata || {}),
      ...(params.metadata && typeof params.metadata === 'object' ? params.metadata : {})
    },
    created_at: existing?.created_at || nowIso,
    updated_at: nowIso
  };

  current[cardKey] = record;
  safeWriteJson(EXTENDED_STORAGE_KEYS.ARCHIVE_RECORD_CARDS, current);

  const auth = await getAuthenticatedClientAndUser();
  if (!auth) return false;

  try {
    const res = await auth.client.from('archive_record_cards').upsert(
      {
        user_id: auth.userId,
        ...record
      },
      { onConflict: 'user_id,card_key' }
    );
    return isSupabaseHttp2xx(res);
  } catch {
    return false;
  }
}

export async function pullAndMergeArchiveRecordCards(
  client: SupabaseClient,
  userId: string
): Promise<{ count: number; ok: boolean }> {
  try {
    const selRes = await client
      .from('archive_record_cards')
      .select('*')
      .eq('user_id', userId);
    if (!isSupabaseHttp2xx(selRes)) return { count: 0, ok: false };
    const data = selRes.data;

    const WORD_PROGRESS_KEY = 'master_english_word_progress_v2';
    const MASTERED_WORDS_KEY = 'leximaster_mastered_words_v1';

    const localCards = loadLocalArchiveCards();
    const localWordMap = safeReadJson<Record<string, any>>(WORD_PROGRESS_KEY, {});
    const localMasteredIds = safeReadJson<string[]>(MASTERED_WORDS_KEY, []);

    const normalizeWordId = (cardKey: string, meta?: any): string => {
      if (meta && typeof meta.wordId === 'string' && meta.wordId.trim()) {
        return meta.wordId.trim();
      }
      return cardKey.replace(/^flashcard:/i, '').trim();
    };

    // Seed localCards from any local word_progress entries not yet mirrored in archive_record_cards
    const seededLocalCards: Record<string, ArchiveRecordCard> = { ...localCards };
    for (const [wordId, rec] of Object.entries(localWordMap)) {
      if (!rec || !wordId) continue;
      const existingKey = seededLocalCards[`flashcard:${wordId}`]
        ? `flashcard:${wordId}`
        : wordId;
      const existing = seededLocalCards[existingKey];
      const recUpdatedIso = toIsoString(rec.lastReviewedAt || Date.now());
      if (!existing || toEpochMs(recUpdatedIso) > toEpochMs(existing.updated_at)) {
        const isMastered = rec.status === 'mastered';
        seededLocalCards[existingKey] = {
          card_key: existingKey,
          front_text: clampString(rec.word || existing?.front_text || wordId, 1000),
          back_text: clampString(
            `${rec.ipa || ''} — ${rec.meaning || ''}`.trim() || existing?.back_text || '',
            3000
          ),
          source_module: existing?.source_module || 'archive_cards',
          tags: Array.isArray(existing?.tags) && existing.tags.length > 0
            ? existing.tags
            : rec.level
              ? [rec.level]
              : [],
          srs_level: existing?.srs_level ?? (isMastered ? 3 : rec.status === 'learning' ? 1 : 0),
          ease_factor: existing?.ease_factor ?? 2.5,
          interval_days: existing?.interval_days ?? (isMastered ? 7 : 1),
          next_review_at: existing?.next_review_at || rec.nextReviewAt || recUpdatedIso,
          review_count: Math.max(Number(existing?.review_count || 0), Number(rec.timesReviewed || 0)),
          is_archived: isMastered,
          metadata: {
            ...(existing?.metadata || {}),
            wordId,
            ipa: rec.ipa || existing?.metadata?.ipa || '',
            meaning: rec.meaning || existing?.metadata?.meaning || '',
            level: rec.level || existing?.metadata?.level || '',
            status: rec.status || (isMastered ? 'mastered' : 'learning'),
            firstMasteredAt: rec.firstMasteredAt || existing?.metadata?.firstMasteredAt || null,
            lastReviewedAt: rec.lastReviewedAt || Date.now(),
            history: Array.isArray(rec.history) ? rec.history.slice(-40) : existing?.metadata?.history || []
          },
          created_at: existing?.created_at || recUpdatedIso,
          updated_at: recUpdatedIso
        };
      }
    }

    const cloudMap = new Map<string, any>();
    for (const row of data || []) {
      if (row && row.card_key) cloudMap.set(String(row.card_key), row);
    }

    const merged: Record<string, ArchiveRecordCard> = {};
    const toUpsert: any[] = [];
    const allKeys = new Set<string>([
      ...Object.keys(seededLocalCards),
      ...Array.from(cloudMap.keys())
    ]);

    for (const key of allKeys) {
      const localRec = seededLocalCards[key];
      const cloudRow = cloudMap.get(key);
      const localTs = toEpochMs(localRec?.updated_at);
      const cloudTs = toEpochMs(cloudRow?.updated_at);

      if (cloudRow && (!localRec || cloudTs > localTs)) {
        const mergedMeta = {
          ...(localRec?.metadata || {}),
          ...(cloudRow.metadata && typeof cloudRow.metadata === 'object' ? cloudRow.metadata : {})
        };
        merged[key] = {
          card_key: key,
          front_text: cloudRow.front_text || localRec?.front_text || key,
          back_text: cloudRow.back_text || localRec?.back_text || '',
          source_module: cloudRow.source_module || 'archive_cards',
          tags: Array.isArray(cloudRow.tags) ? cloudRow.tags : [],
          srs_level: Number(cloudRow.srs_level || 0),
          ease_factor: Number(cloudRow.ease_factor || 2.5),
          interval_days: Number(cloudRow.interval_days || 1),
          next_review_at: toIsoString(cloudRow.next_review_at),
          review_count: Math.max(Number(cloudRow.review_count || 0), Number(localRec?.review_count || 0)),
          is_archived: Boolean(cloudRow.is_archived),
          metadata: mergedMeta,
          created_at: toIsoString(cloudRow.created_at),
          updated_at: toIsoString(cloudRow.updated_at)
        };
      } else if (localRec) {
        merged[key] = localRec;
        toUpsert.push({
          user_id: userId,
          ...localRec
        });
      }
    }

    safeWriteJson(EXTENDED_STORAGE_KEYS.ARCHIVE_RECORD_CARDS, merged);

    // Hydrate master_english_word_progress_v2 & leximaster_mastered_words_v1 from unified archive_record_cards
    const rebuiltWordMap: Record<string, any> = { ...localWordMap };
    for (const [cardKey, card] of Object.entries(merged)) {
      const wordId = normalizeWordId(cardKey, card.metadata);
      if (!wordId) continue;
      const existingWord = rebuiltWordMap[wordId];
      const cardTs = Number(card.metadata?.lastReviewedAt || toEpochMs(card.updated_at) || Date.now());
      const existingTs = Number(existingWord?.lastReviewedAt || 0);
      const resolvedStatus =
        card.metadata?.status ||
        (card.is_archived ? 'mastered' : card.review_count > 0 ? 'learning' : 'unlearned');

      if (!existingWord || cardTs > existingTs) {
        const mergedHistoryMap = new Map<string, any>();
        for (const h of [
          ...(Array.isArray(existingWord?.history) ? existingWord.history : []),
          ...(Array.isArray(card.metadata?.history) ? card.metadata.history : [])
        ]) {
          if (h && h.timestamp) {
            mergedHistoryMap.set(`${h.timestamp}_${h.action}`, h);
          }
        }
        rebuiltWordMap[wordId] = {
          wordId,
          word: card.front_text || existingWord?.word || wordId,
          ipa: card.metadata?.ipa || existingWord?.ipa || undefined,
          meaning: card.metadata?.meaning || existingWord?.meaning || undefined,
          level: card.metadata?.level || card.tags?.[0] || existingWord?.level || undefined,
          status: resolvedStatus,
          timesReviewed: Math.max(Number(existingWord?.timesReviewed || 0), Number(card.review_count || 0)),
          firstMasteredAt:
            card.metadata?.firstMasteredAt ||
            existingWord?.firstMasteredAt ||
            (resolvedStatus === 'mastered' ? cardTs : null),
          lastReviewedAt: Math.max(cardTs, existingTs),
          nextReviewAt: card.next_review_at || existingWord?.nextReviewAt,
          srsLevel: card.srs_level,
          history: Array.from(mergedHistoryMap.values()).sort((a, b) => a.timestamp - b.timestamp)
        };
      }
    }

    safeWriteJson(WORD_PROGRESS_KEY, rebuiltWordMap);

    const srsMasteredIds = Object.keys(rebuiltWordMap).filter(
      (id) => rebuiltWordMap[id]?.status === 'mastered'
    );
    const mergedMasteredIds = Array.from(new Set([...localMasteredIds, ...srsMasteredIds]));
    safeWriteJson(MASTERED_WORDS_KEY, mergedMasteredIds);

    let upsertOk = true;
    if (toUpsert.length > 0) {
      const upRes = await client
        .from('archive_record_cards')
        .upsert(toUpsert, { onConflict: 'user_id,card_key' });
      upsertOk = isSupabaseHttp2xx(upRes);
    }

    return { count: allKeys.size, ok: upsertOk };
  } catch {
    return { count: 0, ok: false };
  }
}

// ============================================================================
// 7. PRESS CARD PROFILES (`press_card_profiles`)
//    Consolidated as the SINGLE profile table in dataRepository.ts
// ============================================================================

export function loadLocalPressCardProfile(): PressCardProfileRecord | null {
  return safeReadJson<PressCardProfileRecord | null>(
    EXTENDED_STORAGE_KEYS.PRESS_CARD_PROFILE,
    null
  );
}

// ============================================================================
// 8. EDITORIAL AI MESSAGES (`editorial_ai_messages`)
//    Append-only chat history deduplicated by metadata.client_id
// ============================================================================

export function loadLocalEditorialAiMessages(sessionId?: string): EditorialAiMessageRecord[] {
  const list = safeReadJson<EditorialAiMessageRecord[]>(
    EXTENDED_STORAGE_KEYS.EDITORIAL_AI_MESSAGES,
    []
  );
  if (!sessionId) return list;
  return list.filter((m) => m.session_id === sessionId);
}

export async function appendEditorialAiMessage(params: {
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  contextModule?: string;
  metadata?: Record<string, any>;
  clientId?: string;
}): Promise<boolean> {
  const content = clampString(params.content, 12000).trim();
  if (!content) return false;

  const nowIso = new Date().toISOString();
  const clientId =
    params.clientId || `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const record: EditorialAiMessageRecord = {
    client_id: clientId,
    session_id: clampString(params.sessionId || 'default_editorial_session', 120),
    role: params.role,
    content,
    context_module: clampString(params.contextModule || 'trang_nhat', 100),
    metadata: {
      ...(params.metadata && typeof params.metadata === 'object' ? params.metadata : {}),
      client_id: clientId
    },
    created_at: nowIso
  };

  const current = loadLocalEditorialAiMessages();
  if (!current.some((m) => m.client_id === clientId)) {
    current.push(record);
    safeWriteJson(EXTENDED_STORAGE_KEYS.EDITORIAL_AI_MESSAGES, current.slice(-200));
  }

  const auth = await getAuthenticatedClientAndUser();
  if (!auth) return false;

  try {
    const { error } = await auth.client.from('editorial_ai_messages').insert({
      user_id: auth.userId,
      session_id: record.session_id,
      role: record.role,
      content: record.content,
      context_module: record.context_module,
      metadata: record.metadata,
      created_at: record.created_at
    });
    return !error;
  } catch {
    return false;
  }
}


export async function pullAndMergeEditorialAiMessages(
  client: SupabaseClient,
  userId: string
): Promise<{ count: number; ok: boolean }> {
  try {
    const selRes = await client
      .from('editorial_ai_messages')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true })
      .limit(200);
    if (!isSupabaseHttp2xx(selRes)) return { count: 0, ok: false };
    const data = selRes.data;

    const localMsgs = loadLocalEditorialAiMessages();
    const seenIds = new Set<string>();
    const merged: EditorialAiMessageRecord[] = [];

    for (const row of data || []) {
      const cid =
        (row.metadata && typeof row.metadata.client_id === 'string' && row.metadata.client_id) ||
        `cloud_msg_${row.id || `${row.created_at}_${row.role}`}`;
      if (seenIds.has(cid)) continue;
      seenIds.add(cid);
      merged.push({
        client_id: cid,
        session_id: row.session_id || 'default_editorial_session',
        role: row.role === 'user' ? 'user' : 'assistant',
        content: row.content || '',
        context_module: row.context_module || 'trang_nhat',
        metadata: row.metadata && typeof row.metadata === 'object' ? row.metadata : { client_id: cid },
        created_at: toIsoString(row.created_at)
      });
    }

    const toInsert: any[] = [];
    for (const localMsg of localMsgs) {
      if (!localMsg || !localMsg.content) continue;
      const cid = localMsg.client_id || localMsg.metadata?.client_id;
      if (!cid || seenIds.has(cid)) continue;
      seenIds.add(cid);
      merged.push(localMsg);
      toInsert.push({
        user_id: userId,
        session_id: localMsg.session_id || 'default_editorial_session',
        role: localMsg.role,
        content: localMsg.content,
        context_module: localMsg.context_module || 'trang_nhat',
        metadata: { ...(localMsg.metadata || {}), client_id: cid },
        created_at: toIsoString(localMsg.created_at)
      });
    }

    let insertOk = true;
    if (toInsert.length > 0) {
      const insRes = await client.from('editorial_ai_messages').insert(toInsert.slice(0, 100));
      insertOk = isSupabaseHttp2xx(insRes);
    }

    merged.sort((a, b) => toEpochMs(a.created_at) - toEpochMs(b.created_at));
    safeWriteJson(EXTENDED_STORAGE_KEYS.EDITORIAL_AI_MESSAGES, merged.slice(-200));
    return { count: merged.length, ok: insertOk };
  } catch {
    return { count: 0, ok: false };
  }
}

// ============================================================================
// ORCHESTRATOR: SYNC EXTENDED CLOUD TABLES ON LOGIN / REFRESH / ONLINE RECOVERY
// (press_card_profiles is synced directly as the single profile table in dataRepository.ts)
// ============================================================================

export async function syncAllExtendedCloudTables(
  client: SupabaseClient,
  userId: string
): Promise<ExtendedSyncSummary> {
  const [
    translationRes,
    documentsRes,
    workshopsRes,
    activityLogsRes,
    correctionsRes,
    archiveCardsRes,
    aiMessagesRes
  ] = await Promise.all([
    pullAndMergeTranslationProgress(client, userId),
    pullAndMergeUserDocuments(client, userId),
    pullAndMergeWorkshopSubmissions(client, userId),
    pullAndMergeStudyActivityLogs(client, userId),
    pullAndMergeCorrectionItems(client, userId),
    pullAndMergeArchiveRecordCards(client, userId),
    pullAndMergeEditorialAiMessages(client, userId)
  ]);

  return {
    translationSynced: translationRes.count,
    documentsSynced: documentsRes.count,
    workshopsSynced: workshopsRes.count,
    activityLogsSynced: activityLogsRes.count,
    correctionsSynced: correctionsRes.count,
    archiveCardsSynced: archiveCardsRes.count,
    aiMessagesSynced: aiMessagesRes.count,
    allSucceeded:
      translationRes.ok &&
      documentsRes.ok &&
      workshopsRes.ok &&
      activityLogsRes.ok &&
      correctionsRes.ok &&
      archiveCardsRes.ok &&
      aiMessagesRes.ok
  };
}
