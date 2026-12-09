# MASTER ENGLISH — QUY TẮC BẢO TOÀN DỮ LIỆU TUYỆT ĐỐI (.antigravity/rules.md)

Mọi lần chỉnh sửa code, thêm trang/tính năng mới hoặc deploy cho dự án **MASTER English** bắt buộc tuân thủ nghiêm ngặt các quy tắc bất biến sau:

1. **CẤM XÓA `localStorage`**:
   - Tuyệt đối CẤM dùng `localStorage.clear()` hoặc xóa các key lưu tiến độ học tập, từ vựng, bài viết nháp (Manuscript / Draft), lịch sử chấm bài, cấu trúc ngữ pháp của người dùng.
   - Tuyệt đối không viết logic reset `localStorage` khi cập nhật phiên bản code mới.

2. **CẤM ĐỔI TÊN KEY `localStorage` & BẮT BUỘC MERGE MIGRATION**:
   - Giữ cố định vĩnh viễn tất cả các key `localStorage` hiện hành (bao gồm `master_english_user_data_v1`, `master_english_translation_desk_v1`, `ielts_60_day_challenge_state_v1`, `master_english_word_progress_v2`, `leximaster_mastered_words_v1`, `master_english_sessions_v2`, `master_english_user_profile_v2`, v.v.).
   - Khi nâng cấp schema dữ liệu, bắt buộc dùng hàm merge không phá hủy (giữ nguyên toàn bộ dữ liệu cũ của người học và chỉ bổ sung giá trị mặc định cho trường mới).

3. **AUTO-SAVE 300ms & FLUSH KHI ĐÓNG TAB / CHUYỂN TRANG**:
   - Mọi thao tác gõ bản nháp (Manuscript / Writing / Speaking / Practice Sentence), đánh dấu từ vựng, hoàn thành bài Lộ trình 60 ngày hoặc chấm bài AI phải lưu vào `localStorage` sau tối đa **300ms** (debounce) và flush tức thì (`0ms`) khi xảy ra `beforeunload`, `pagehide`, `visibilitychange` hoặc unmount component.

4. **SAFE CLOUD SYNC VỚI SUPABASE (CHỐNG GHI ĐÈ NGƯỢC)**:
   - Luôn đọc và hiển thị ngay dữ liệu từ `localStorage` trước khi gọi mạng.
   - Luôn so sánh mốc thời gian `updated_at`: chỉ nhận dữ liệu từ Supabase khi `cloud.updated_at > local.updated_at` và không bao giờ dùng dữ liệu rỗng (`null`, `[]`, `""`) từ server để ghi đè lên bản nháp/tiến độ đang có trên máy.
   - Khi Supabase lỗi, mất mạng hoặc tạm dừng (`paused`): giữ nguyên 100% dữ liệu dưới máy; chỉ hiển thị **"Đã đồng bộ"** khi API Supabase trả về HTTP `2xx` thành công, ngược lại báo **"Đã lưu trên máy (Chờ đồng bộ)"**.

5. **CẤM SQL PHÁ HỦY TRÊN SUPABASE**:
   - Tuyệt đối CẤM chạy `DROP TABLE`, `TRUNCATE`, `DELETE` hàng loạt hoặc xóa cột trên Supabase nếu chưa có xác nhận trực tiếp từ chủ dự án.

6. **CẤM XÓA HOẶC CẮT BỚT DỮ LIỆU GỐC TRONG MÃ NGUỒN (`src/data/*`)**:
   - Tuyệt đối CẤM xóa phần tử cũ, cắt ngắn mảng hoặc thay thế toàn bộ nội dung trong các file kho dữ liệu gốc (`vocabularyData.ts`, `expandedPdfLibraryData.ts`, `vstepPdfKnowledgeBankData.ts`, `doubledWorkspaceData.ts`, `academicLexiconEnrichment.ts`, `challenge60Data.ts`, `rubyTypingAudioB64.ts` và toàn bộ dữ liệu GrandMaster).
   - Khi thêm dữ liệu mới: bắt buộc **thêm nối tiếp (append)** hoặc **gộp chống trùng qua `Map` / adapter**; giữ nguyên toàn bộ ID và bản ghi cũ.
   - Mọi thao tác xóa trên 10 dòng dữ liệu hoặc đổi cấu trúc (schema) đều phải liệt kê phần bị ảnh hưởng và chờ xác nhận trực tiếp trước khi sửa.

7. **BẢN ĐỒ CẤU TRÚC DỮ LIỆU HIỆN HÀNH**:
   - **Kho từ vựng học thuật (3.866+ mục):** `src/data/vocabularyData.ts` (`VOCAB_DATABASE`, `TRICKY_DISTINCTIONS`, `COLLOCATION_QUESTIONS`, `CONTEXT_QUESTIONS`) + `src/data/academicLexiconEnrichment.ts` (`OXFORD_ACADEMIC_30_LEXICON`, `AUTHORITATIVE_600_LEXICON`) + `src/data/doubledWorkspaceData.ts` (`EXTRA_*`).
   - **Kho cấu trúc ngữ pháp & Đề thi (101+ quy chuẩn PDF & VSTEP):** `src/data/expandedPdfLibraryData.ts` (`EXPANDED_PDF_KNOWLEDGE_LIBRARY`), `src/data/vstepPdfKnowledgeBankData.ts`, `src/data/challenge60Data.ts` (`CHALLENGE_60_DAYS`).
   - **Adapter gộp động & Đồng bộ Cloud:** `src/utils/grandMasterAdapter.ts` (`getGrandMasterVocabItems`, `getGrandMasterGrammarStructures`), `src/services/dataRepository.ts`, `src/utils/storage.ts`, `src/utils/challengeStorage.ts`, `src/services/learningStorage.ts`, `src/services/milestoneEngine.ts`.
   - **13 Chuyên mục Tòa Soạn ↔ Bảng Supabase (`src/services/aiHarnessService.ts`):** `trang_nhat` (`dashboard`), `kho_chu` (`speed` → `challenge_vocab`), `ky_xuat_ban` (`challenge-60` → `user_progress`), `quy_chuan` (`structures` → `structures`), `the_ho_so` (`flashcards` → `user_progress`), `phoi_ngu` (`collocations`), `tham_dinh` (`distinctions`), `so_do_lien_doi` (`matching`), `chuyen_de` (`context`), `tong_kho` (`directory`), `ban_dinh_chinh` (`mistakes` → `errata_items`), `bao_cao` (`analytics`), `the_nha_bao` (`profile` → `user_progress`).
   - **Môi trường Windows PowerShell:** Luôn dùng `npm.cmd` và `npx.cmd` thay cho `npm` và `npx`.
8. **DANH SÁCH FILE DỮ LIỆU & SERVICE HIỆN CÓ (src/data, src/utils, src/services)**:
``text

``

8. **DANH SÁCH FILE DỮ LIỆU & SERVICE HIỆN CÓ (src/data, src/utils, src/services)**:
``text

``

8. **DANH SÁCH FILE DỮ LIỆU & SERVICE HIỆN CÓ (src/data, src/utils, src/services)**:
``text
src/data/academicLexiconEnrichment.ts
src/data/awlOxford600Corpus.ts
src/data/challenge60Data.ts
src/data/doubledWorkspaceData.ts
src/data/expandedPdfLibraryData.ts
src/data/rubyTypingAudioB64.ts
src/data/vocabDatabase.json
src/data/vocabSanitize.ts
src/data/vocabularyData.ts
src/data/vstepPdfKnowledgeBankData.ts
src/data/curriculum/academicPassageAndEssayEngine.ts
src/data/curriculum/days01To15.ts
src/data/curriculum/days16To60.ts
src/data/curriculum/speakingSets1To5.ts
src/data/curriculum/topicContentBuilder.ts
src/data/curriculum/types.ts
src/data/curriculum/vstep28SpeakingBank.ts
src/data/curriculum/vstep28SpeakingBankPart2.ts
src/data/curriculum/vstep28SpeakingBankPart3.ts
src/data/curriculum/vstep28SpeakingBankPart4.ts
src/utils/adminAuth.ts
src/utils/bookshelfAudio.ts
src/utils/celebration.ts
src/utils/challengeStorage.ts
src/utils/collocationTranslateCache.ts
src/utils/dataPreservationEngine.ts
src/utils/grandMasterAdapter.ts
src/utils/highlightTargetWords.tsx
src/utils/lazyWithRetry.ts
src/utils/motionEngine.ts
src/utils/questionPool.ts
src/utils/shuffle.ts
src/utils/soundAndSpeech.ts
src/utils/soundManager.ts
src/utils/storage.ts
src/utils/textNormalization.ts
src/utils/userStorageScope.ts
src/utils/writingEvaluator.ts
src/services/aiHarnessService.ts
src/services/backupService.ts
src/services/cloudSyncModules.ts
src/services/customContentStore.ts
src/services/dataRepository.ts
src/services/dataSanitizationService.ts
src/services/gmailService.ts
src/services/learningStorage.ts
src/services/milestoneEngine.ts
src/services/supabaseClient.ts
``
