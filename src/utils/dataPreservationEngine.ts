/**
 * MASTER ENGLISH — ABSOLUTE DATA PRESERVATION ENGINE
 * ----------------------------------------------------------------------------
 * 1. Blocks accidental `localStorage.clear()` calls in runtime code.
 * 2. Maintains a canonical unified snapshot under fixed key `master_english_user_data_v1`
 *    (debounced 300ms on every state/draft write + flushed synchronously 0ms on
 *    `beforeunload`, `pagehide`, and `visibilitychange`).
 * 3. Performs non-destructive additive recovery on startup / user switch:
 *    if any tracked progress or manuscript key is missing locally while present in
 *    `master_english_user_data_v1`, restores it without ever overwriting newer data.
 */

import { AUTH_USER_CHANGED_EVENT } from './userStorageScope';

export const CANONICAL_USER_DATA_VAULT_KEY = 'master_english_user_data_v1';
export const AUTO_SAVE_DEBOUNCE_MS = 300;

export const TRACKED_USER_DATA_KEYS = [
  'master_english_translation_desk_v1',
  'master_english_translation_bookmarks_v1',
  'ielts_60_day_challenge_state_v1',
  'master_english_active_challenge_day_v1',
  'user_writing_logs_v1',
  'ielts_challenge_60_reading_listening_v1',
  'master_english_milestone_store_v1',
  'master_english_word_progress_v2',
  'leximaster_mastered_words_v1',
  'master_english_archive_record_cards_v1',
  'master_english_sessions_v2',
  'master_english_active_session_v2',
  'leximaster_stats_v1',
  'leximaster_mistakes_v1',
  'master_english_correction_items_v1',
  'master_english_pdf_lib_saved_v1',
  'master_english_pdf_lib_learned_v2',
  'master_english_pdf_lib_active_v2',
  'master_english_pdf_lib_notes_v1',
  'master_english_pdf_lib_drafts_v1',
  'master_english_vstep_pdf_bank_progress_v1',
  'master_english_user_documents_v1',
  'master_english_workshop_submissions_v1',
  'master_english_user_profile_v2',
  'master_english_press_card_profile_v1',
  'leximaster_card_status_v1',
  'master_english_workspace_todos_v1',
  'master_english_report_recipient_v1',
  'master_english_theme_v2'
] as const;

const TRACKED_KEY_SET = new Set<string>(TRACKED_USER_DATA_KEYS);

export interface MasterUserDataVaultV1 {
  schemaVersion: '1.0.0';
  updated_at: string;
  updatedAtMs: number;
  keyUpdatedAt: Record<string, number>;
  entries: Record<string, string>;
}

let isEngineInstalled = false;
let isInternalVaultWrite = false;
let vaultDebounceTimer: ReturnType<typeof setTimeout> | null = null;
const pendingKeyTimestamps = new Map<string, number>();

type FlushCallback = () => void;
const registeredFlushCallbacks = new Set<FlushCallback>();

/**
 * Register a component-level synchronous draft flush callback to run immediately
 * on `beforeunload`, `pagehide`, and `visibilitychange` (hidden).
 */
export function registerImmediateUnloadFlush(cb: FlushCallback): () => void {
  registeredFlushCallbacks.add(cb);
  return () => {
    registeredFlushCallbacks.delete(cb);
  };
}

function readExistingVault(): MasterUserDataVaultV1 | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(CANONICAL_USER_DATA_VAULT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MasterUserDataVaultV1;
    if (parsed && typeof parsed === 'object' && parsed.entries && typeof parsed.entries === 'object') {
      return parsed;
    }
  } catch {
    // Ignore malformed vault JSON
  }
  return null;
}

/**
 * Synchronously snapshots all tracked user progress & manuscript keys into
 * `master_english_user_data_v1` without overwriting or deleting any primary key.
 */
export function flushUserDataVaultNow(): void {
  if (typeof window === 'undefined' || !window.localStorage || isInternalVaultWrite) return;

  if (vaultDebounceTimer) {
    clearTimeout(vaultDebounceTimer);
    vaultDebounceTimer = null;
  }

  try {
    isInternalVaultWrite = true;
    const prevVault = readExistingVault();
    const keyUpdatedAt: Record<string, number> = { ...(prevVault?.keyUpdatedAt || {}) };
    const entries: Record<string, string> = { ...(prevVault?.entries || {}) };
    const nowMs = Date.now();

    for (const key of TRACKED_USER_DATA_KEYS) {
      const currentVal = window.localStorage.getItem(key);
      if (currentVal !== null && currentVal !== '') {
        const prevVal = entries[key];
        entries[key] = currentVal;
        if (pendingKeyTimestamps.has(key)) {
          keyUpdatedAt[key] = pendingKeyTimestamps.get(key)!;
        } else if (prevVal !== currentVal || !keyUpdatedAt[key]) {
          keyUpdatedAt[key] = nowMs;
        }
      }
    }

    pendingKeyTimestamps.clear();

    const nextVault: MasterUserDataVaultV1 = {
      schemaVersion: '1.0.0',
      updated_at: new Date(nowMs).toISOString(),
      updatedAtMs: nowMs,
      keyUpdatedAt,
      entries
    };

    window.localStorage.setItem(CANONICAL_USER_DATA_VAULT_KEY, JSON.stringify(nextVault));
  } catch {
    // QuotaExceededError or private mode: primary keys are already safely saved, so never throw.
  } finally {
    isInternalVaultWrite = false;
  }
}

export function scheduleUserDataVaultSave(changedKey?: string): void {
  if (typeof window === 'undefined' || isInternalVaultWrite) return;
  if (changedKey) {
    pendingKeyTimestamps.set(changedKey, Date.now());
  }
  if (vaultDebounceTimer) {
    clearTimeout(vaultDebounceTimer);
  }
  vaultDebounceTimer = setTimeout(() => {
    flushUserDataVaultNow();
  }, AUTO_SAVE_DEBOUNCE_MS);
}

/**
 * Non-destructively restores any missing tracked key from `master_english_user_data_v1`
 * and merges draft maps (`master_english_translation_desk_v1`, `ielts_60_day_challenge_state_v1`)
 * by `updatedAt` / `lastSaved` so newer drafts inside the vault are never lost.
 */
export function recoverUserDataFromVault(): void {
  if (typeof window === 'undefined' || !window.localStorage || isInternalVaultWrite) return;
  const vault = readExistingVault();
  if (!vault || !vault.entries) return;

  try {
    isInternalVaultWrite = true;

    for (const key of TRACKED_USER_DATA_KEYS) {
      const vaultRaw = vault.entries[key];
      if (!vaultRaw) continue;

      const currentRaw = window.localStorage.getItem(key);
      if (currentRaw === null || currentRaw === '') {
        window.localStorage.setItem(key, vaultRaw);
        continue;
      }

      // Deep timestamp-aware recovery for Translation Desk manuscripts
      if (key === 'master_english_translation_desk_v1') {
        try {
          const curMap = JSON.parse(currentRaw) || {};
          const vltMap = JSON.parse(vaultRaw) || {};
          let changed = false;
          for (const [storyId, vRec] of Object.entries<any>(vltMap)) {
            if (!vRec || typeof vRec !== 'object') continue;
            const cRec = curMap[storyId];
            const vTs = typeof vRec.updatedAt === 'number' ? vRec.updatedAt : Date.parse(vRec.updatedAt || '') || 0;
            const cTs = cRec
              ? typeof cRec.updatedAt === 'number'
                ? cRec.updatedAt
                : Date.parse(cRec.updatedAt || '') || 0
              : 0;
            if (!cRec || (vTs > cTs && (vRec.text || '').trim().length > 0)) {
              curMap[storyId] = vRec;
              changed = true;
            }
          }
          if (changed) {
            window.localStorage.setItem(key, JSON.stringify(curMap));
          }
        } catch {}
      }

      // Deep timestamp-aware recovery for 60-Day Challenge Writing & Speaking drafts
      if (key === 'ielts_60_day_challenge_state_v1') {
        try {
          const curCh = JSON.parse(currentRaw) || {};
          const vltCh = JSON.parse(vaultRaw) || {};
          let changed = false;

          curCh.writingDrafts = curCh.writingDrafts || {};
          for (const [dayKey, vDraft] of Object.entries<any>(vltCh.writingDrafts || {})) {
            if (!vDraft) continue;
            const cDraft = curCh.writingDrafts[dayKey];
            if (
              (!cDraft || Number(vDraft.lastSaved || 0) > Number(cDraft.lastSaved || 0)) &&
              (vDraft.text || '').trim().length > 0
            ) {
              curCh.writingDrafts[dayKey] = vDraft;
              changed = true;
            }
          }

          curCh.speakingDrafts = curCh.speakingDrafts || {};
          for (const [dayKey, vSpk] of Object.entries<any>(vltCh.speakingDrafts || {})) {
            if (!vSpk) continue;
            const cSpk = curCh.speakingDrafts[dayKey];
            const hasSpkText = Boolean(
              (vSpk.part1Text || '').trim() ||
                (vSpk.part2Text || '').trim() ||
                (vSpk.part3Text || '').trim()
            );
            if (
              (!cSpk || Number(vSpk.lastSaved || 0) > Number(cSpk.lastSaved || 0)) &&
              hasSpkText
            ) {
              curCh.speakingDrafts[dayKey] = vSpk;
              changed = true;
            }
          }

          if (changed) {
            window.localStorage.setItem(key, JSON.stringify(curCh));
          }
        } catch {}
      }
    }
  } catch {
    // Ignore parse/storage errors gracefully
  } finally {
    isInternalVaultWrite = false;
  }
}

function runAllImmediateFlushes(): void {
  registeredFlushCallbacks.forEach((cb) => {
    try {
      cb();
    } catch {
      // Never block unload
    }
  });
  flushUserDataVaultNow();
}

export function installDataPreservationEngine(): void {
  if (isEngineInstalled || typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  isEngineInstalled = true;

  // 1. Block localStorage.clear() permanently on window.localStorage
  const rawClear = Storage.prototype.clear;
  Storage.prototype.clear = function (): void {
    if (this === window.localStorage) {
      console.warn(
        '[DataPreservationEngine] Blocked forbidden localStorage.clear() call to protect user learning data.'
      );
      return;
    }
    return rawClear.call(this);
  };

  // 2. Hook Storage.prototype.setItem to schedule 300ms vault mirror whenever tracked keys change
  const prevSetItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key: string, value: string): void {
    prevSetItem.call(this, key, value);
    if (this === window.localStorage && !isInternalVaultWrite && TRACKED_KEY_SET.has(key)) {
      scheduleUserDataVaultSave(key);
    }
  };

  // 3. Recover any missing/newer drafts from vault immediately at boot & on account switch
  recoverUserDataFromVault();
  flushUserDataVaultNow();

  window.addEventListener(AUTH_USER_CHANGED_EVENT, () => {
    recoverUserDataFromVault();
    flushUserDataVaultNow();
  });

  // 4. Flush all pending manuscript drafts & vault synchronously on tab hide / reload / close
  window.addEventListener('beforeunload', runAllImmediateFlushes);
  window.addEventListener('pagehide', runAllImmediateFlushes);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      runAllImmediateFlushes();
    }
  });
}

installDataPreservationEngine();
