# BÁO CÁO ĐỐI SOÁT & ĐỒNG BỘ POOL DỮ LIỆU (POOL RECONCILIATION)
**Thời gian tạo:** 2026-11-10T00:16:46.401Z  
**Trạng thái Pool:** Hoàn tất đồng bộ đa nguồn theo Quyết định D1 & D5

---

## 1. NGUỒN DỮ LIỆU & QUY MÔ
| Lớp / Nguồn Dữ Liệu | Số Bản Ghi | Mục Đích Sử Dụng |
| :--- | :---: | :--- |
| **`src/data/vocabDatabase.json`** | **4.984** | Kho dữ liệu tĩnh cơ sở (Baseline) |
| **`VOCAB_DATABASE` (runtime)** | **5.000** | Kho từ vựng gộp field-by-field từ `vocabDatabase.json` + `existingVocab.json` |
| **`ALL_600_AUTHORITATIVE_SEEDS`** | **744** | Bộ hạt nhân học thuật IELTS / Oxford 600 từ |
| **`getMergedVocabularyPool()`** | **5.242** | Toàn bộ kho từ vựng hợp nhất dùng chung cho toàn bộ ứng dụng |
| **`filterQuizPool()` (NeedsReview Loại Trừ)** | **3.831** | Pool từ vựng dùng cho các trò chơi trắc nghiệm & SpeedQuiz (loại trừ từ gắn cờ) |

---

## 2. QUY TẮC ĐỒNG BỘ (DECISION D1 & D5)
1. **D1 — Field-by-Field Priority**: Không đảo cứng thứ tự mảng. Mỗi trường lấy giá trị hợp lệ đầu tiên sau khi sanitize:
   `Oxford Curated (30 từ) > VOCAB_DATABASE (5.000 từ) > Seed Enriched (600 từ)`.
2. **D5 — Quiz Pool Isolation**: Tất cả 1.411 từ nằm trong danh sách cần rà soát (`needsReviewIds`) đều được cách ly khỏi bộ câu hỏi tự động của SpeedQuiz, CollocationsQuiz, ContextQuiz, DistinctionsQuiz để học sinh không gặp câu hỏi lỗi.

Tất cả component UI (`VocabDirectory`, `FlashcardsMode`, `AcademicWordDetailModal`, `ChallengeVocabularyTab`, v.v.) hiện đã đọc dữ liệu qua `getMergedVocabularyPool()` đồng bộ 100%.
