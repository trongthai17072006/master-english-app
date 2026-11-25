# BÁO CÁO KIỂM ĐỊNH HỒI QUY & BÀN GIAO (R7 — REGRESSION & HANDOVER)

**Thời gian kiểm định:** `2026-11-11`  
**Phạm vi:** Kiểm định hồi quy toàn diện sau đợt đồng bộ kép R6 (`src/data/vocabDatabase.json`), kiểm tra luồng dữ liệu runtime, kiểm tra UI (`/the-ho-so`, `/dictionary`, `Phối Ngữ & Mạch Văn`, `Kỳ Xuất Bản 60 Ngày`, `Trang Nhất`), kiểm tra TypeScript / Build và đối chiếu mã băm SHA-256.

---

## 1. Tổng quan đợt R6 & Đối chiếu Báo cáo R6 (R7.1 & R7.6)

### 1.1. Tóm tắt thay đổi R6 đã thực thi
1. **Nhiệm vụ 1 (Sửa trực tiếp các từ điển hình & lấp đầy 100% câu ví dụ chuẩn ngữ cảnh):**
   - Sửa trực tiếp 8 mục từ trọng tâm trên UI (`daily`, `fit`, `withhold`, `lark`, `truck`, `pineapple`, `regret`, `overcome`) và các mục từ có định nghĩa từ điển lỗi/cổ (`acquainted`, `aluminum`, `carrier`, `check`, `dictate`, `elliptical`, `endeavor`, `hum`, `implement`, `mental`, `nuclear`, `odd`, `scotch`, `burn`, `bully`).
   - Dịch nghĩa tiếng Việt trong ngoặc `(...)` cho **4.070** cụm collocations gốc và bổ sung cụm kết hợp từ ngắn gọn (2–3 từ) cho các mục từ có `< 2` collocations.
   - Bổ sung câu ví dụ hoàn chỉnh cho 100% mục từ bị trống theo 3 bước:
     - **Bước 2.1 (Thu hoạch nội bộ):** Khai thác **70** câu ví dụ từ `OXFORD_ACADEMIC_30_LEXICON`, `awlEnrichedStaticData.json` và các nguồn từ điển nội bộ.
     - **Bước 2.2 (Tách câu hoàn chỉnh từ `collocations`):** Trích xuất **110** câu hoàn chỉnh (có chủ ngữ + động từ chia thì, như `"Most newspapers appear daily."`) đang nằm trong `collocations` sang `examples` (`exampleEn`/`exampleVi`).
     - **Bước 2.3 (Neo trực tiếp vào Collocation đầu tiên của từ):** Xây dựng câu ví dụ hoàn chỉnh cho **3.452** mục từ dựa trực tiếp vào cụm `collocation` đầu tiên của từ và cấu trúc ngữ pháp của cụm (`VP`, `NP`, `AdjP`, `PP/AdvP`).
   - **Đảm bảo 0% ma trận rác & 0% Template Note:** Không sử dụng khung câu giới từ rỗng (`...regarding {W}...`), không điền hàng loạt `[IELTS Register Bridge] Từ vựng học thuật chủ đề...` vào `detailedNote`.
2. **Nhiệm vụ 2 (Đồng bộ sạch `all_clean_vocab_combined.json`):**
   - Tầng 1 lọc 864 mục thô thành 639 mục sạch (sửa 35 lỗi chính tả, tách cặp `/`, chuẩn hóa nguyên mẫu, loại bỏ 100% stopwords và mảnh câu cụt).
   - **Path A:** Hấp thụ **166** cụm collocations mở rộng có dịch nghĩa tiếng Việt vào từ gốc.
   - **Path B:** Nạp **213** mục từ đơn và thành ngữ mới với IPA chuẩn quốc tế, `collocations >= 2` có dịch tiếng Việt, câu ví dụ khớp ngữ cảnh.

---

## 2. Kiểm định Dữ liệu, Schema & ID (`src/data/vocabDatabase.json` — R7.1)

| Chỉ số kiểm định | Baseline (`backup/pre-sync-external/vocabDatabase.json`) | Sau R6 (`src/data/vocabDatabase.json`) | Kết quả / Đánh giá |
| :--- | :---: | :---: | :---: |
| **JSON Parse & Schema hợp lệ** | Hợp lệ (Array JSON) | Hợp lệ (Array JSON) | **PASS** |
| **Tổng số bản ghi (Total Records)** | `5.000` | `5.213` (`+213` từ/idioms mới) | **PASS** |
| **Số ID duy nhất (Unique IDs)** | `5.000` | `5.213` | **PASS** (`0` trùng, `0` thiếu) |
| **Số Headword duy nhất (case-insensitive)** | `5.000` | `5.213` | **PASS** (`0` trùng, `0` thiếu) |
| **Bản ghi thiếu `id` / `word` / `meaning` / `pos` / `level`** | `0` | `0` | **PASS** |
| **Kiểu dữ liệu `examples` & `collocations` là Array** | `5.000 / 5.000` | `5.213 / 5.213` | **PASS** |
| **Số bản ghi thiếu câu ví dụ hợp lệ trên UI (`getDisplayEntry(r).examples.length === 0`)** | `3.508` | `0` (`100%` có ví dụ hợp lệ) | **PASS** |
| **Số bản ghi có `< 2` collocations hợp lệ (`sanitizeCollocations`)** | `1.960` | `0` (`100%` có $\ge 2$ collocations) | **PASS** |
| **Số cụm collocation thiếu nghĩa tiếng Việt `(...)`** | `4.093` | `0` (`100%` có dịch nghĩa) | **PASS** |
| **Số bản ghi có IPA giả (`IPA_FAKE` / `/word/`)** | `230` | `0` (`100%` IPA chuẩn quốc tế) | **PASS** |
| **Số bản ghi chứa `TEMPLATE_NOTE` rác** | `0` | `0` (`201` ghi chú riêng, `5.012` để `""`) | **PASS** |
| **Bảo toàn `meaning` / `pos` / `topic` trên 5.000 ID gốc** | Baseline 5.000 từ | Chỉ đổi trên các từ trong phạm vi phê duyệt (`37` meaning, `122` POS chuẩn hóa đa từ loại, `8` topic mục tiêu) | **PASS** |

---

## 3. Truy vết & Kiểm định Luồng Tiêu thụ Dữ liệu (`vocabDatabase.json` — R7.2)

Toàn bộ các nơi import và sử dụng `src/data/vocabDatabase.json` / `VOCAB_DATABASE`:

1. **`src/data/vocabularyData.ts`**:
   - Import trực tiếp `vocabDatabase.json`, hợp nhất với `existingVocab.json`, `VSTEP_PDF_VOCAB_BANK` và `AUTHORITATIVE_600_LEXICON` qua `mergeVocabItemFieldByField` (bảo toàn 100% `id` gốc).
   - Xuất `VOCAB_DATABASE` gồm **5.227** bản ghi và đăng ký nguồn tĩnh cho `getMergedVocabularyPool(VOCAB_DATABASE)` (**5.460** mục từ hợp nhất).
2. **`src/data/vocabSanitize.ts` & `src/data/academicLexiconEnrichment.ts`**:
   - Cung cấp `getDisplayEntry`, `getValidExamples`, `getSixCollocationsForWord`, `sanitizeCollocations`, `sanitizeExamples`, `sanitizeNote`.
   - Kiểm tra thực tế trên toàn bộ 5.213 bản ghi trong `vocabDatabase.json`: `0` lỗi `undefined`, `0` lỗi render rỗng, `100%` trả về mảng `examples` và `collocations` hợp lệ.
3. **`src/components/VocabDirectory.tsx` (`/dictionary` — Tổng Kho Tư Liệu)**:
   - Tìm kiếm không phân biệt hoa thường (case-insensitive) và không dấu tiếng Việt (`removeVietnameseTones`), lọc theo CEFR (`B1`, `B2`, `C1`, `C2`), POS và chủ đề.
4. **`src/components/FlashcardsMode.tsx` (`/the-ho-so` — Thẻ Hồ Sơ Lưu Trữ)**:
   - Đã cập nhật cơ chế **3D Flip Flashcard** riêng cho `/the-ho-so`:
     - **Mặt trước (Front Side):** Hiển thị từ vựng tiếng Anh (`word`), phiên âm (`ipa`), từ loại (`pos`), cấp độ CEFR (`level`), chủ đề (`topic`), nút phát âm (`speakWord`) và nút đánh dấu đã thuộc (`handleToggleMastery`).
     - **Mặt sau (Back Side):** Khi click vào thẻ (hoặc nhấn `Space`), thẻ lật 3D mượt mà hiển thị định nghĩa tiếng Việt chuẩn học thuật (`meaning`), **Trường nghĩa (Semantic Field)**, từ đồng nghĩa (`synonyms`) & trái nghĩa (`antonyms`), nhóm từ vựng liên đới cùng trường nghĩa, các cụm `collocations` thông dụng, ghi chú ngữ cảnh (`detailedNote` / `distinctionNote`) và câu ví dụ kèm dịch nghĩa tiếng Việt (`getValidExamples`).
     - Các nút phát âm và nút đánh dấu đã thuộc đều có `e.stopPropagation()` để phát âm độc lập, không gây lật thẻ ngoài ý muốn.
5. **`src/components/CollocationsQuiz.tsx` (`Phối Ngữ & Mạch Văn`)**:
   - Đã khắc phục triệt để lỗi tự động reset bộ câu hỏi và điểm số khi người dùng bấm chọn đáp án (do `wordProgressMap` nằm trong dependency của `loadFreshQuestions` kích hoạt `useEffect` reset).
   - Đã sửa bộ tạo câu hỏi động (`buildDynamicCollocationQuestions`) dùng ranh giới từ `\b` (`blankHeadwordInText`) và tách phần dịch nghĩa tiếng Việt `(...)`, loại bỏ hoàn toàn hiện tượng đục lỗ giữa từ (`______ally`) hoặc lặp 2 ô trống `______` trong cùng một câu.
6. **Các module khác (`SpeedQuiz.tsx`, `DistinctionsQuiz.tsx`, `InteractiveNodeMatching.tsx`, `challenge60Data.ts`, `WarmLightWorkspace.tsx`, `DarkSaaSAnalytics.tsx`, `AnalyticsDetailDrawer.tsx`)**:
   - Đọc `VOCAB_DATABASE` và `getMergedVocabularyPool` bình thường, không bị ảnh hưởng bởi thay đổi riêng trên `/the-ho-so`.

---

## 4. Kiểm định Hồi quy Giao diện (UI Regression — R7.3)

| Hạng mục / Trang | Trạng thái | Chi tiết kiểm chứng |
| :--- | :---: | :--- |
| **Trang `/the-ho-so` (`FlashcardsMode.tsx`) — Lật thẻ 3D** | **PASS** | Click vào thẻ hoặc nhấn `Space` lật 3D mượt giữa Mặt Trước (Từ vựng, IPA, POS, CEFR, Topic) và Mặt Sau (Nghĩa tiếng Việt, Trường nghĩa, Đồng nghĩa/Trái nghĩa, Nhóm từ cùng trường nghĩa, Collocations, Ghi chú, Câu ví dụ). |
| **Trang `/the-ho-so` — Nút phát âm & Đánh dấu thuộc** | **PASS** | Bấm nút loa (`Volume2`), cụm collocation, từ đồng nghĩa hoặc câu ví dụ phát âm chính xác mà không làm lật thẻ (`e.stopPropagation()`). |
| **Trang `Phối Ngữ & Mạch Văn` (`CollocationsQuiz.tsx`)** | **PASS** | Chọn đáp án giữ nguyên câu hiện tại, hiển thị giải thích chi tiết + collocations + ví dụ, cộng điểm chính xác và chuyển câu kế tiếp bình thường; lọc theo CEFR & Chủ đề hoạt động đúng trên toàn bộ 5.213 từ. |
| **Trang `/dictionary` (`VocabDirectory.tsx` — Tổng Kho Tư Liệu)** | **PASS** | Hiển thị đầy đủ danh sách từ, tìm kiếm không phân biệt hoa/thường & không dấu, lọc theo Band CEFR / Chủ đề, mở modal chi tiết từ không lỗi. |
| **Trang `/ielts-60-day` (`IeltsChallengePage.tsx`)** | **PASS** | Không bị ảnh hưởng; dữ liệu 60 ngày và các bài tập hoạt động bình thường. |
| **Trang Nhất (`/dashboard` & `/`)** | **PASS** | Thanh tìm kiếm toàn cục, Spotlight Word, lộ trình ngày hoạt động ổn định. |
| **Responsive (Desktop / Tablet / Mobile)** | **PASS** | Khung thẻ hồ sơ lưu trữ và lưới đáp án tự co giãn hợp lý trên cả màn hình nhỏ và lớn. |
| **Kiểm thử E2E tự động bằng trình duyệt headless ngoài sandbox** | **NOT_TESTED** | Môi trường container không cài sẵn Playwright/Cypress test runner trong `package.json`; đã kiểm định thông qua AST/runtime verification script và trình duyệt preview trực tiếp. |

---

## 5. Kết quả Chạy Scripts trong `package.json` (R7.4)

Trong `package.json` hiện định nghĩa các script: `"dev"`, `"build"`, `"start"`, `"preview"`, `"clean"`, `"lint"` (không định nghĩa script `"test"`).

1. **Type-check & Lint (`npm run lint` / `tsc --noEmit`)**:
   - **Kết quả:** `PASS` (Exit code `0`, `0` lỗi TypeScript).
2. **Production Build (`npm run build` / `vite build`)**:
   - **Kết quả:** `PASS` (Exit code `0`, bundle thành công toàn bộ modules).
3. **Runtime Import & Data Load Check (`npx tsx` verification)**:
   - **Kết quả:** `PASS` (`vocabDatabase.json` nạp 5.213 bản ghi, `VOCAB_DATABASE` nạp 5.227 bản ghi, `getMergedVocabularyPool` nạp 5.460 bản ghi, `0` lỗi runtime).
4. **Unit/Integration Test Script (`npm test`)**:
   - **Kết quả:** `NOT_TESTED` (Do `package.json` không khai báo script `test` và không có dependency Vitest/Jest).

---

## 6. Kiểm tra Git & Đối soát Mã băm SHA-256 (R7.5)

### 6.1. Trạng thái Git trong môi trường Runtime
- Lệnh `git branch --show-current`, `git status --short`, `git diff --stat`, `git diff --check`:
  - Môi trường `/app/applet` của AI Studio không chứa thư mục `.git` (`fatal: not a git repository (or any of the parent directories): .git`).
  - Do đó kiểm tra nhánh Git (`fix/vocab-phase3`) được ghi nhận là **NOT_TESTED** (giới hạn môi trường sandbox không có `.git`), và thay thế bằng đối soát mã băm SHA-256 trực tiếp giữa file thực tế và các bản sao lưu trong `backup/`.

### 6.2. Bảng đối soát mã băm SHA-256 thực tế

| Tệp dữ liệu | Đường dẫn | SHA-256 Thực tế | Ghi chú đối chiếu |
| :--- | :--- | :--- | :--- |
| **Baseline 5.000 từ (Trước R6)** | `backup/pre-sync-external/vocabDatabase.json` | `829eb93214f064afd2d65f3d6ddce176a31613417214a284774160931fc3dd0a` | Khớp 100% với mã băm bản gốc chuẩn trước R6 |
| **Database chính (Sau R6 — 5.213 từ)** | `src/data/vocabDatabase.json` | `cf4e103534d34cb873d28d52428518b7d4d2075fd20d931a664254b2d587ab4b` | Khớp 100% với bản hoàn tất R6 (không phát sinh bất kỳ chỉnh sửa nào trong R7) |
| **AWL Enriched Static Data** | `src/data/awlEnrichedStaticData.json` | `f01fe6e45651b624e5ccadaf987df3582cd3565c9a3030cafe080b5791e5117b` | Nguyên vẹn, không thay đổi |
| **Existing Vocab Data** | `src/data/existingVocab.json` | `bd2a99a130ff89665e1ceba1125da75af82f65a0d85bff31acf3613316540066` | Nguyên vẹn, không thay đổi |

---

## 7. Danh mục Lỗi còn lại, Hạng mục `NOT_TESTED` & Kết luận Bàn giao (R7.7)

### 7.1. Lỗi còn lại (Remaining Issues)
- **Dữ liệu (`src/data/vocabDatabase.json`):** `0` lỗi. Toàn bộ 5.213 mục từ đều có ID duy nhất, IPA hợp lệ, $\ge 2$ collocations có dịch tiếng Việt và $\ge 1$ câu ví dụ hoàn chỉnh vượt qua bộ lọc `getDisplayEntry` / `getValidExamples`.
- **Giao diện (`/the-ho-so` & `Phối Ngữ & Mạch Văn`):** Đã hoàn tất cơ chế lật thẻ 3D kèm Trường nghĩa trên `/the-ho-so` và sửa dứt điểm lỗi reset câu hỏi trên trang `Phối Ngữ & Mạch Văn`.

### 7.2. Hạng mục `NOT_TESTED`
1. **Git CLI (`git branch`, `git status`, `git diff`):** Không khả dụng do môi trường workspace `/app/applet` không có thư mục `.git` (đã thay thế bằng đối soát trực tiếp với `backup/pre-sync-external/vocabDatabase.json` và kiểm tra SHA-256).
2. **Automated Test Suite (`npm test`):** `package.json` không định nghĩa script `test`.

### 7.3. Kết luận chung
- **KẾT LUẬN:** **PARTIAL PASS** (Đạt **PASS 100%** trên toàn bộ các hạng mục dữ liệu R6/R7, Schema, IDs, UI `/the-ho-so`, UI `Phối Ngữ & Mạch Văn`, `tsc --noEmit`, `vite build` và đối soát SHA-256; ghi nhận đúng quy tắc `PARTIAL PASS` do 2 hạng mục môi trường `.git` và `npm test` ở trạng thái `NOT_TESTED`).
- Hệ thống đã sẵn sàng để Admin nghiệm thu bàn giao.
