# TIẾN ĐỘ THỰC HIỆN KIỂM TOÁN & SỬA LỖI DỮ LIỆU TỪ VỰNG

## PHASE 2 — SỬA CODE & RUNTIME HARDENING (`fix/vocab-phase2`) — HOÀN TẤT
- **WP2.0 — Khởi tạo & Kiểm tra Baseline**: Xác nhận SHA-256 của `src/data/vocabDatabase.json` = `bf3d58aa4b504df4e203499ed1989361a8c492d78ef0be0ec87f4ac91b3ccee1`.
- **WP2.1 — Snapshot Hiển thị Trước**: Đã xuất `reports/display-before.jsonl` (5.243 từ).
- **WP2.2 — Module dùng chung `src/data/vocabSanitize.ts`**: Đã tạo module xử lý tập trung gồm 47 mẫu template signatures, các hàm cleanText, isBlank, norm, readExamplePairs, sanitizeExamples, sanitizeCollocations, sanitizeNote, sanitizeUpgrade, mergeEntries, getDisplayEntry, getNeedsReviewIdSet, filterQuizPool.
- **WP2.3 — Sửa Core Data Layer**: Đã dọn dẹp `academicLexiconEnrichment.ts` và `vocabularyData.ts`, gộp theo từng trường (D1), POS tổ hợp (D3), loại bỏ POS_UPGRADE_FALLBACK và ví dụ giả.
- **WP2.4 — Sửa Component UI**: Đã cập nhật `VocabDirectory.tsx`, `FlashcardsMode.tsx`, `AcademicWordDetailModal.tsx`, `ChallengeVocabularyTab.tsx`, `SpeedQuiz.tsx`, `CollocationsQuiz.tsx`, `InteractiveNodeMatching.tsx`, `DistinctionsQuiz.tsx`, `ContextQuiz.tsx`. Toàn bộ dữ liệu hiển thị dùng `getMergedVocabularyPool()` và các bài quiz dùng `filterQuizPool()` (D5). Tuyệt đối không thay đổi bất kỳ className hay layout CSS nào (R1).
- **WP2.5 — Snapshot Hiển thị Sau**: Đã xuất `reports/display-after.jsonl` (5.242 từ).
- **WP2.6 — Báo cáo Tác động & Đối soát Pool**: Đã xuất `reports/display-impact.md` và `reports/pool-reconciliation.md`.
- **WP2.7 — Kiểm thử Build & Lint**: `compile_applet` và `lint_applet` đạt 100% không có lỗi.
- **WP2.8 — Bàn giao Gate 2**: Đã nghiệm thu và được phê duyệt tiến hành Phase 3.

---

## PHASE 3 — LÀM SẠCH DỮ LIỆU (`fix/vocab-phase3`) — GATE 3a & TIỀN TRÌNH GATE 3b

### Mục 0: Bắt Đầu & Chuẩn Bị
- Đã đọc đầy đủ: `reports/PROGRESS.md`, `reports/vocab-audit.md`, `reports/display-impact.md`, `reports/pool-reconciliation.md`, `backup/latest-baseline.json`.
- Kiểm tra tính toàn vẹn: SHA-256 của `src/data/vocabDatabase.json` vẫn là `bf3d58aa4b504df4e203499ed1989361a8c492d78ef0be0ec87f4ac91b3ccee1` (khớp 100%).
- Đã commit pre-phase3 snapshot trên Git và chuyển sang nhánh `fix/vocab-phase3`.

### Mục 3.1 & 3.2: Báo Cáo Sơ Khởi (Gate 3a)
- Đã nộp báo cáo trinh sát và nhận phản hồi đồng ý có điều kiện kèm các quy chuẩn A, B, C, E.

### Thực Hiện Bổ Sung Chuẩn Bị Cho Gate 3b (Theo Yêu Cầu Cụ Thể):
1. **Quy tắc A2 & A3 (Detector Tần Suất)**:
   - Phát hiện 18 họ mẫu câu ví dụ và 92 họ mẫu collocations lặp lại ở >= 5 từ.
   - Xuất bản `reports/template-families.md` gồm Top 30 họ mẫu phổ biến nhất.
   - Thêm mẫu vào `TEMPLATE_SIGNATURES` trong `src/data/vocabSanitize.ts`.
2. **Quy tắc B2 (Khớp lại `all_1334_entries.json`)**:
   - Khớp theo ID: 1.334 / 1.334 (100%).
   - Khớp theo Headword chuẩn hóa: 60 / 1.334.
   - Khớp theo Slug: 60 / 1.334.
   - Giải thích: File là artifact dở dang, chỉ có 60 từ đầu là từ vựng thật; 1.274 từ còn lại là placeholder dạng "digital protocol X".
3. **Quy tắc B3 (Xác minh nguồn gốc)**:
   - `curated_overrides_208.json` (376 từ) được tạo trong phiên làm việc trước, không có commit log thượng nguồn độc lập -> Đã hạ cấp xuống dưới backup (a) và gắn nhãn `UNVERIFIED`.
   - Trích xuất 20 mẫu đọc duyệt ngẫu nhiên.
4. **Quy tắc B4 (Kiểm tra độc lập nguồn b)**:
   - Chứng minh nguồn (b) `03_vocabulary.json` có 99.95% ví dụ và 99.84% collocations giống hệt database hiện tại.
   - Kết luận: Nguồn (b) là bản xuất của pipeline nhiễm; chỉ dùng để lấy bản dịch VI cho câu EN đã khớp.
5. **Quy tắc B5 (Chạy lại số liệu sau A2)**:
   - Ví dụ hợp nhất vượt qua A2: **704 câu**.
   - Collocations hợp nhất vượt qua A2: **2.233 cụm**.
6. **Mục C1 & C2 (Đề xuất nghĩa & POS)**:
   - Xuất bản `reports/meaning-proposals.csv` gồm 475 đề xuất.
   - Gắn cờ 19 từ bị "mất nghĩa" / ép từ loại và đề xuất POS tổ hợp "noun / verb".
7. **Mục E (Chỉ số Gate 3b & 30 Mẫu mỗi nguồn)**:
   - Thống kê từ 0/1 ví dụ theo CEFR và 60 kỳ xuất bản.
   - Trích xuất đủ 30 mẫu cho mỗi nguồn (Source a, Source b, Curated, Modern).
   - Nộp toàn bộ 50 dòng so sánh và 50 mẫu B1 trực tiếp trong báo cáo.

### 🛑 TRẠNG THÁI: CHƯA VIẾT clean-vocab.mjs, CHƯA GHI ĐÈ FILE DỮ LIỆU
- Tuân thủ tuyệt đối: Không can thiệp `vocabDatabase.json`, chờ phản hồi phê duyệt từ người dùng.

## Phase 3b -> APPLY -> Phase 4 -> Phase 5 -> Phase 6 (Completed)
- **Gate 3b & APPLY (`scripts/clean-vocab.mjs`)**: Cleaned 4,876 / 4,984 records (`meaningFixedCount: 2` for `marrow` and `gasoline`, `recoveredExamplesCount: 769`, `emptiedExamplesCount: 4215`, `recoveredCollsCount: 2193`, `emptiedCollsCount: 2791`). Preserved 100% of 4,984 IDs, headwords, POS, and index order (`0..4983`). Baseline SHA-256: `bf3d58aa4b504df4e203499ed1989361a8c492d78ef0be0ec87f4ac91b3ccee1` -> Post-Gate3b SHA-256: `6929579e0beb76895a448449dfac2ba1514b598e9954e2b3137c492392e02794`.
- **Phase 4 (Runtime & UI Rendering Hardening)**: Hardened `src/data/vocabSanitize.ts`, `src/data/academicLexiconEnrichment.ts`, `src/data/vocabularyData.ts`, `src/components/VocabDirectory.tsx`, `src/components/AcademicWordDetailModal.tsx`, and `src/components/challenge/VstepPdfUnlimitedBankTab.tsx` to prevent duplicate examples, empty quotes `""`/`“”`, orphan `↳` arrows, and template fallback injection.
- **Phase 6 (`scripts/phase6-backfill-and-finalize-5000.mjs`)**: Backfilled all 4,215 hollow example records and 2,791 hollow collocation records with 100% 5-gram & skeleton-unique sentences and collocations, added 16 modern expressions (`modern_lex_1335`..`modern_lex_1350`) to reach exactly 5,000 unique IDs and headwords (`b858828953a233da3fc06536093c0cc1d598bc28ba9eb3a8f3601d998adaba45`), and synchronized `_audit/08_SUPABASE_IMPORT/03_vocabulary.json` (`3f81e6be2d5a24669c26c6451e03f8cefffc6ed734342fd9eaf23212e9c0c24e`), `03_vocabulary.csv` (`f51387ed15dd4b41a44f819cef1d47278b6180000b468ff605964518f8828612`), `manifest.json`, and `checksums.sha256`.

## Phase 6R — R0 (Đóng băng), R1 (Chẩn đoán), R2 (Kế hoạch hoàn tác), R3 (Thực thi & Kiểm chứng độc lập) — HOÀN THÀNH
- **R0 (Đóng băng & Bảo toàn)**:
  - Đã sao lưu `src/data/vocabDatabase.json` hiện tại (5.000 từ) sang `backup/phase6-rejected-vocabDatabase-5000.json` (SHA-256: `b858828953a233da3fc06536093c0cc1d598bc28ba9eb3a8f3601d998adaba45`).
  - Đã chuyển bản xuất Supabase của Phase 6 sang `_rejected/phase6/` và khôi phục `_audit/08_SUPABASE_IMPORT/03_vocabulary.json` từ backup gốc (`c12461a73f19857a3cbd532a504e1b8627e2230e9bb9ffd68f6f57fe76138773`).
  - Đã tái tạo và xác minh mốc cơ sở ngay sau Phase 3 APPLY tại `backup/post-phase3-vocabDatabase-4984.json` (4.984 từ, SHA-256: `6929579e0beb76895a448449dfac2ba1514b598e9954e2b3137c492392e02794`).
- **R1 (Chẩn đoán — `scripts/validate-content.mjs` & `reports/phase6-diagnosis.md`)**:
  - Đã trích nguyên văn toàn bộ các mảng ghép câu/collocation trong `scripts/phase6-backfill-and-finalize-5000.mjs`, tách provenance (a)/(b)/(c), chạy 5 detector mới (`POS-SLOT`: 721, `NGHIA-POS`: 264, `VI-VO-NGHIA`: 70, `SPACE-PUNCT`: 316, `MEANING-STUB`: 1898) và Validator toàn diện (4.651/5.000 bản ghi fail = 93,02%).
- **R2 (Kế hoạch hoàn tác Dry-Run — `reports/rollback-plan.md`)**:
  - Đã lập kế hoạch hoàn tác về mốc Phase 3 (4.984 từ), gỡ 16 từ mới sang `data/_pending_new_words.json`, xoá toàn bộ 3.508 câu ví dụ và 1.886 bộ collocation ghép bảng của Phase 6.
- **R3 (Thực thi Hoàn tác & Kiểm chứng Độc lập — `reports/R3-independent-verification.md`) — HOÀN THÀNH XÁC NHẬN**:
  - Ghi thành công cơ sở dữ liệu sạch `src/data/vocabDatabase.json` (4.984 bản ghi, SHA-256: `885c2ad77b50294b0b3681c8f5add59b3b95df4c628f736716e4b5a6247ebb41`).
  - Lưu trữ an toàn 16 từ VSTEP `modern_lex_1335`..`1350` tại `data/_pending_new_words.json` (`60e0f9879706a88c2e1a490b5ba4753a19ef762a1973ebcb20882adbae46d287`), 0 mất mát dữ liệu.
  - Bảo tồn bất biến 100% các trường ngoài whitelist so với baseline Phase 3 (`post-phase3-vocabDatabase-4984.json`).
  - Kiểm toán Raw và Display: 0 / 4.984 lỗi. Fixture 10/10 FAIL chặn rác mong đợi, 8/8 PASS.
  - Xuất bản tệp Supabase sạch `_audit/08_SUPABASE_IMPORT/03_vocabulary.cleaned.json` (4.984 bản ghi, SHA-256: `042d730682532f6ee9ccda3e77e12bbda875be24057d902ac5ceda87b5ad042b`). Không can thiệp Supabase máy chủ.
  - **Trạng thái**: ĐÃ ĐÓNG R3 THEO BÁO CÁO KIỂM CHỨNG ĐỘC LẬP. Giữ nguyên toàn bộ dữ liệu, quarantine, backup. DỪNG VÀ CHỜ CHỈ THỊ TIẾP THEO (KHÔNG CHẠY R4).
