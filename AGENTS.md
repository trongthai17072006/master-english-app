---
description: Mandatory zero-data-loss rules for localStorage, schema migrations, 300ms auto-save, and safe Supabase sync in MASTER English.
---

# MASTER ENGLISH — MANDATORY DATA PRESERVATION RULES

Every edit, refactor, new page, or deployment in this repository MUST strictly obey `AGENT_RULES.md` and `.antigravity/rules.md`:

1. **NEVER clear or delete user `localStorage`**:
   - NEVER call `localStorage.clear()` or remove user learning progress / manuscript draft keys on startup, deploy, or version bump.
2. **NEVER rename existing `localStorage` keys**:
   - Keep all canonical keys (`master_english_user_data_v1`, `master_english_translation_desk_v1`, `ielts_60_day_challenge_state_v1`, `master_english_word_progress_v2`, `leximaster_mastered_words_v1`, `master_english_sessions_v2`, `master_english_user_profile_v2`, etc.) permanently stable.
   - Any schema evolution MUST use non-destructive additive merge/migration (preserving 100% of existing fields and filling defaults only for newly added fields).
3. **300ms Auto-Save + Immediate Unload Flush**:
   - Every manuscript/draft input and progress update MUST save to `localStorage` within **300ms debounce**, and MUST flush synchronously (`0ms`) on `beforeunload`, `pagehide`, `visibilitychange` (`hidden`), and component unmount.
4. **Safe Two-Way Supabase Sync**:
   - Always render immediately from `localStorage` first.
   - Compare `updated_at` per item: only pull from Supabase when `cloudUpdatedAt > localUpdatedAt`, and NEVER overwrite non-empty local drafts/progress with empty/null server payloads or when Supabase errors / is paused.
   - Only display `"Đã đồng bộ"` when the Supabase API actually succeeds (HTTP 2xx, no error); otherwise show `"Đã lưu trên máy (Chờ đồng bộ)"`.
5. **NEVER run destructive SQL on Supabase**:
   - `DROP TABLE`, `TRUNCATE`, bulk `DELETE`, and destructive `ALTER TABLE` statements are strictly forbidden without explicit owner confirmation.
