# BÁO CÁO KIỂM TOÁN DỮ LIỆU TỪ VỰNG TOÀN HỆ THỐNG (MASTER ENGLISH)

- **Thời điểm kiểm toán**: `2026-11-10T00:07:00.832Z`
- **Chế độ**: READ-ONLY (Chưa chỉnh sửa bất kỳ dữ liệu hay mã nguồn nào)
- **Tổng số bản ghi**:
  - `src/data/vocabDatabase.json`: **4984** headwords
  - `src/data/existingVocab.json`: **104** headwords
  - `VOCAB_DATABASE` (runtime `src/data/vocabularyData.ts`): **5000** headwords
  - `AUTHORITATIVE_600_LEXICON` (`src/data/academicLexiconEnrichment.ts`): **744** headwords
  - **UI Combined Pool** (`VocabDirectory`, `FlashcardsMode`, v.v.): **5242** headwords

---

## 1. BẢN ĐỒ LUỒNG DỮ LIỆU (DATA FLOW MAP — MỤC 1.1)

| Màn hình / Component | Nguồn dữ liệu nạp | Các hàm biến đổi / Fallback tại Runtime & Render |
| :--- | :--- | :--- |
| **Tổng Kho Tư Liệu** (`src/components/VocabDirectory.tsx`) | `[...getOxford30AsVocabItems(), ...customVocab, ...VOCAB_DATABASE]` (dedup theo `word`, tổng **5.282** từ) | • `oxfordItems` đặt TRƯỚC `VOCAB_DATABASE` (L143) nên **ghi đè 318 từ** trong `vocabDatabase.json`.<br>• `getTwoExamplesForWord(item)` (L962) trả về `en1, vi1, en2, vi2`.<br>• `getSixCollocationsForWord(item)` (L961).<br>• `resolveEnrichedWordEntry(item)` (L1036) bơm `POS_UPGRADE_FALLBACK` (`important factor / issue (B1)`, `change / affect (B1)`).<br>• Render cứng `“{twoEx.en1}”` & `↳ {twoEx.vi1}` (L971–1027) kể cả khi rỗng.<br>• Fallback `detailedNote` (L735): `Chỉ sắc thái học thuật trọng tâm: "{word}" ({meaning}).` |
| **Thẻ Hồ Sơ Lưu Trữ** (`src/components/FlashcardsMode.tsx`) | `[...getOxford30AsVocabItems(), ...customVocab, ...VOCAB_DATABASE]` (L61) | • `getTwoExamplesForWord(currentCard)` (L554) + render cứng 2 khung `“{twoEx.en1}”` / `“{twoEx.en2}”` kèm `↳` (L557–578).<br>• `getSixCollocationsForWord(currentCard)` (L542). |
| **Kỳ Xuất Bản (60 Số)** (`src/components/challenge/ChallengeVocabularyTab.tsx` & `src/data/challenge60Data.ts`) | `VOCAB_DATABASE` + `CHALLENGE_60_DAYS` (`challenge60Data.ts`) | • `ChallengeVocabularyTab.tsx` (L514–541) gọi `getTwoExamplesForWord` và render cứng 2 khung `“{twoEx.en1}”` / `“{twoEx.en2}”` kèm `↳`.<br>• `challenge60Data.ts` (L77–89) có fallback template: `Addressing {theme} effectively requires a clear understanding of {w}.` |
| **Kho Chữ & Thuật Ngữ** (`src/components/SpeedQuiz.tsx`) | `[...getOxford30AsVocabItems(), ...customVocab, ...VOCAB_DATABASE]` (L85) | • Dùng `word`, `meaning`, `ipa`, `pos`, `level`, `exampleEn` để tạo câu hỏi trắc nghiệm tốc độ. |
| **Phối Ngữ & Mạch Văn** (`src/components/CollocationsQuiz.tsx`) | `FULL_COLLOCATION_POOL` + `[...getOxford30AsVocabItems(), ...VOCAB_DATABASE]` (L114) | • Trích xuất `item.collocations` (bị nhiễm template `plan to {W}`, `essential {W}` từ `vocabDatabase.json`). |
| **Sơ Đồ Liên Đới** (`src/components/InteractiveNodeMatching.tsx`) | `[...getOxford30AsVocabItems(), ...customVocab, ...VOCAB_DATABASE]` (L109) | • Ghép cặp `word` ↔ `meaning` (bị ảnh hưởng bởi nghĩa cổ/sai POS trong `vocabDatabase.json`). |
| **Chuyên Đề Học Thuật** (`src/components/ContextQuiz.tsx`) | `EXTENDED_CONTEXT_PASSAGES` + `VOCAB_DATABASE` | • Dùng đoạn văn cố định + tra cứu từ vựng từ `VOCAB_DATABASE`. |
| **Bản Đính Chính** (`src/components/MistakeBank.tsx`) | `localStorage` (`getMistakeBank()`) | • Lưu lịch sử câu trả lời sai của học viên trong các bài Quiz (`MistakeRecord[]`), không phải danh sách báo lỗi từ điển. |
| **Modal Hồ Sơ Oxford (3 ngữ cảnh)** (`src/components/AcademicWordDetailModal.tsx`) | `resolveEnrichedWordEntry(item)` (`src/data/academicLexiconEnrichment.ts`) | • Hiển thị `feynman_explanation`, `upgrade_from`, 3 `examples`, 6 `collocations` (bị nhiễm template từ `buildSeedEnrichedEntry` & `POS_UPGRADE_FALLBACK`). |

---

## 2. TỔNG HỢP KẾT QUẢ KIỂM TOÁN THEO LOẠI LỖI (MỤC 1.3 & 1.5)

| Mã lỗi (Detector) | Số lượng từ lỗi | Tỷ lệ (/ 4.984 từ) | Tầng gây lỗi | Phân loại xử lý |
| :--- | :---: | :---: | :--- | :--- |
| **`EMPTY_EXAMPLE`** | **4280** | **85.87%** | JSON (schema mismatch on 1,009 modern_lex_* items) | `AUTO_FIX_DETERMINISTIC` |
| **`DUP_EXAMPLE`** | **0** | **0%** | Runtime (academicLexiconEnrichment.ts:getTwoExamplesForWord sets en2 = en1 when not in 570 corpus, and sets both en1 & en2 = examples[1] when in 570 corpus) | `AUTO_FIX_DETERMINISTIC` |
| **`TEMPLATE_EXAMPLE`** | **2374** | **47.63%** | JSON (scripts/sanitize_data.py L905-923, scripts/vocab_modules/build_full_3650.py L224, scripts/p1..p5_builder.py) | `QUARANTINE_AND_RESTORE_TRUSTED` |
| **`TEMPLATE_COLLOCATION`** | **1961** | **39.35%** | JSON (scripts/sanitize_data.py L842-869 generated fake POS templates like "plan to exclaim", "essential hobby", "renewable features") | `QUARANTINE_AND_RESTORE_TRUSTED` |
| **`TEMPLATE_NOTE`** | **4654** | **93.38%** | JSON (build_full_3650.py L283 "IELTS {Topic} - {def_en[:90]}." truncated at 90 chars) | `QUARANTINE_AND_CLEAN` |
| **`FRAGMENT_EXAMPLE`** | **1456** | **29.21%** | Parser / Sanitizer (scripts/vocab_modules/build_full_3650.py L218-226 & scripts/sanitize_data.py L101-125 promoted ev_dict.txt "=" usage phrases into sentences by capitalizing and adding a period) | `QUARANTINE_TO_COLLOCATION` |
| **`LEAKED_TAG`** | **60** | **1.2%** | Runtime (academicLexiconEnrichment.ts:getAuthoritative600AsVocabItems L1906 & buildSeedEnrichedEntry L1761,1767) | `AUTO_FIX_DETERMINISTIC` |
| **`HARDCODED_UPGRADE`** | **0** | **0%** | Runtime (src/data/academicLexiconEnrichment.ts:POS_UPGRADE_FALLBACK L1848-1869 & resolveEnrichedWordEntry L1971-1996 | `AUTO_FIX_DETERMINISTIC` |
| **`POS_FORMAT`** | **2** | **0.04%** | JSON (src/data/vocabDatabase.json) | `AUTO_FIX_DETERMINISTIC` |
| **`SCHEMA_MISMATCH_AND_SYNONYM_CORRUPTION`** | **1274** | **25.56%** | JSON (1,009 modern_lex_* entries in src/data/vocabDatabase.json have examples:[{en,vi}] & topic:"..." instead of exampleEn/exampleVi/tags/detailedNote, and Vietnamese definitions inside synonyms[]) | `AUTO_FIX_DETERMINISTIC` |
| **`POS_MEANING_MISMATCH`** | **290** | **5.82%** | Parser (scripts/vocab_modules/build_full_3650.py L203-217 overwrote current_pos with the LAST POS section in ev_dict.txt while keeping meanings[:2] from the FIRST POS section) | `FLAG_ONLY_NEEDS_REVIEW` |
| **`ARCHAIC_OR_MERGED_MEANING`** | **1334** | **26.77%** | Parser (build_full_3650.py took first 2 lines of ev_dict.txt including "(sử học) con ngựa nhỏ" for hobby; modern_lex_* replacement took the LAST "- ..." idiom sub-definition in ev_dict.txt such as "Bạn nối khố" for marrow and "Búa gỗ (cho người bán đấu giá)" for hammer) | `FLAG_ONLY_NEEDS_REVIEW` |
| **`TOPIC_MISMATCH`** | **1487** | **29.84%** | Parser (build_full_3650.py:determine_topic L142-169 matched substring "ai" inside words like "exclaim"/"explain"/"maintain" -> "technology", used hash(word)%len(topics) fallback, and modern_lex_* omitted tags[] -> UI defaulted to "Academic") | `FLAG_ONLY_NEEDS_REVIEW` |
| **`RUNTIME_OVERWRITE`** | **928** | **18.62%** | Runtime & Component Merge (VocabDirectory.tsx / FlashcardsMode.tsx prepend getOxford30AsVocabItems() before VOCAB_DATABASE, overwriting 318 words; getTwoExamplesForWord & resolveEnrichedWordEntry overwrite fields at runtime) | `AUTO_FIX_DETERMINISTIC` |

### Kiểm toán riêng khối 600 từ Oxford/AWL (`getOxford30AsVocabItems()`)
- Tổng số bản ghi trong `AUTHORITATIVE_600_LEXICON`: **744** (gồm 30 từ handcrafted + 570 từ sinh qua `buildSeedEnrichedEntry()`)
- Số từ trùng với `vocabDatabase.json` đang bị `oxfordItems` ghi đè ở UI: **0** từ
- Số từ có ví dụ 1 & 2 trùng hệt nhau ở runtime (`en1 === en2`): **0 / 600** từ (do `getAuthoritative600AsVocabItems` gán `exampleEn = examples[1]` và `getTwoExamplesForWord` cũng gán `en2 = examples[1]`)
- Số từ dùng câu ví dụ template (`Academic institutions encourage researchers to...` / `The research paper demonstrates why experts...`): **0 / 600** từ
- Số từ bị rò nhãn nội bộ (`[Oxford 5000...]`, `[Pearson ACL Collocation]`, `[IELTS Writing Academic]`): **0 / 600** từ

---

## 3. CHI TIẾT NGUYÊN NHÂN GỐC & 10 MẪU ĐẠI DIỆN CHO TỪNG LOẠI LỖI

### EMPTY_EXAMPLE (4280 bản ghi — 85.87%)
- **Tầng gây lỗi**: JSON (schema mismatch on 1,009 modern_lex_* items) + Runtime (getTwoExamplesForWord ignores item.examples) + Render (VocabDirectory.tsx / FlashcardsMode.tsx / ChallengeVocabularyTab.tsx render “” and ↳ unconditionally)
- **File & Hàm chịu trách nhiệm**: `src/data/vocabDatabase.json + src/data/academicLexiconEnrichment.ts:getTwoExamplesForWord() + src/components/VocabDirectory.tsx:L970-1030`
- **Hướng xử lý**: AUTO_FIX_DETERMINISTIC (normalize schema + runtime fallback + render guard: never display empty “” or ↳)
- **10 mẫu đại diện**:
```json
[
  {
    "id": "deviant",
    "word": "deviant",
    "rawExampleEn": "The organization doesn't tolerate deviant behaviors.",
    "rawExampleVi": "Tổ chức không chấp nhận các hành vi lệch chuẩn.",
    "hasExamplesArray": 0,
    "runtimeEn1": "",
    "runtimeVi1": ""
  },
  {
    "id": "portable",
    "word": "portable",
    "rawExampleEn": "I always carry a portable charger when traveling.",
    "rawExampleVi": "Tôi luôn mang theo một chiếc sạc dự phòng khi đi du lịch.",
    "hasExamplesArray": 0,
    "runtimeEn1": "",
    "runtimeVi1": ""
  },
  {
    "id": "enduring",
    "word": "enduring",
    "rawExampleEn": "The traditional values of perseverance and honesty hold enduring importance.",
    "rawExampleVi": "Các giá trị truyền thống về lòng kiên trì và sự trung thực luôn giữ tầm quan trọng trường tồn.",
    "hasExamplesArray": 0,
    "runtimeEn1": "",
    "runtimeVi1": ""
  },
  {
    "id": "stringent",
    "word": "stringent",
    "rawExampleEn": "The laboratory adheres to stringent safety regulations to prevent cross-contamination.",
    "rawExampleVi": "Phòng thí nghiệm tuân thủ các quy định an toàn nghiêm ngặt để ngăn ngừa sự nhiễm khuẩn chéo.",
    "hasExamplesArray": 0,
    "runtimeEn1": "",
    "runtimeVi1": ""
  },
  {
    "id": "accumulation",
    "word": "accumulation",
    "rawExampleEn": "The accumulation of plastic waste poses a grave threat to marine life.",
    "rawExampleVi": "Sự tích tụ rác thải nhựa gây ra mối đe dọa nghiêm trọng đối với sinh vật biển.",
    "hasExamplesArray": 0,
    "runtimeEn1": "",
    "runtimeVi1": ""
  },
  {
    "id": "accuracy",
    "word": "accuracy",
    "rawExampleEn": "The sensor measures atmospheric pressure with extraordinary accuracy.",
    "rawExampleVi": "Cảm biến đo áp suất khí quyển với độ chính xác phi thường.",
    "hasExamplesArray": 0,
    "runtimeEn1": "",
    "runtimeVi1": ""
  },
  {
    "id": "adverse",
    "word": "adverse",
    "rawExampleEn": "Extreme droughts exert adverse impacts on agricultural productivity.",
    "rawExampleVi": "Hạn hán khắc nghiệt gây ra những tác động bất lợi đến năng suất nông nghiệp.",
    "hasExamplesArray": 0,
    "runtimeEn1": "",
    "runtimeVi1": ""
  },
  {
    "id": "aesthetics",
    "word": "aesthetics",
    "rawExampleEn": "Landscaping enhances urban aesthetics while reducing environmental stress.",
    "rawExampleVi": "Cảnh quan cây xanh nâng cao mỹ quan đô thị đồng thời làm giảm áp lực môi trường.",
    "hasExamplesArray": 0,
    "runtimeEn1": "",
    "runtimeVi1": ""
  },
  {
    "id": "assume",
    "word": "assume",
    "rawExampleEn": "Scientists cannot assume causation merely from statistical correlation.",
    "rawExampleVi": "Các nhà khoa học không thể giả định mối quan hệ nhân quả chỉ từ tương quan thống kê.",
    "hasExamplesArray": 0,
    "runtimeEn1": "",
    "runtimeVi1": ""
  },
  {
    "id": "circulation",
    "word": "circulation",
    "rawExampleEn": "Aerobic workouts stimulate cardiovascular circulation and diminish hypertension.",
    "rawExampleVi": "Các bài tập thể dục nhịp điệu kích thích tuần hoàn tim mạch và làm giảm huyết áp cao.",
    "hasExamplesArray": 0,
    "runtimeEn1": "",
    "runtimeVi1": ""
  }
]
```

### DUP_EXAMPLE (0 bản ghi — 0%)
- **Tầng gây lỗi**: Runtime (academicLexiconEnrichment.ts:getTwoExamplesForWord sets en2 = en1 when not in 570 corpus, and sets both en1 & en2 = examples[1] when in 570 corpus)
- **File & Hàm chịu trách nhiệm**: `src/data/academicLexiconEnrichment.ts:getTwoExamplesForWord() (L2027-2045) & getAuthoritative600AsVocabItems() (L1904)`
- **Hướng xử lý**: AUTO_FIX_DETERMINISTIC (fix getTwoExamplesForWord so en2 is empty when no distinct 2nd example exists, and use examples[0] vs examples[1] for corpus items; UI renders 1 box instead of 2 identical boxes)
- **10 mẫu đại diện**:
```json
[]
```

### TEMPLATE_EXAMPLE (2374 bản ghi — 47.63%)
- **Tầng gây lỗi**: JSON (scripts/sanitize_data.py L905-923, scripts/vocab_modules/build_full_3650.py L224, scripts/p1..p5_builder.py) + Runtime (src/data/academicLexiconEnrichment.ts:buildSeedEnrichedEntry L1755-1770)
- **File & Hàm chịu trách nhiệm**: `scripts/sanitize_data.py:L905-923 + src/data/academicLexiconEnrichment.ts:buildSeedEnrichedEntry() (L1755-1770)`
- **Hướng xử lý**: QUARANTINE_AND_RESTORE_TRUSTED (move fake template examples to data/_quarantine/ and restore real examples from pre-sanitization backup / corpus where valid; hide empty slot if none)
- **10 mẫu đại diện**:
```json
[
  {
    "id": "abandonment",
    "word": "abandonment",
    "pattern": "Regex: Researchers gathered comprehensive data on\\b",
    "exampleEn": "Researchers gathered comprehensive data on abandonment to better understand changes in education.",
    "exampleVi": "Các nhà nghiên cứu đã thu thập dữ liệu toàn diện về sự bỏ để hiểu rõ hơn những thay đổi trong lĩnh vực education."
  },
  {
    "id": "abnormal",
    "word": "abnormal",
    "pattern": "Regex: The international conference presented several .+ perspectives on long-term sustainable development",
    "exampleEn": "The international conference presented several abnormal perspectives on long-term sustainable development.",
    "exampleVi": "Hội nghị quốc tế đã trình bày một số góc nhìn mang tính không bình thường về sự phát triển bền vững lâu dài."
  },
  {
    "id": "abolition",
    "word": "abolition",
    "pattern": "Regex: Researchers gathered comprehensive data on\\b",
    "exampleEn": "Researchers gathered comprehensive data on abolition to better understand changes in work.",
    "exampleVi": "Các nhà nghiên cứu đã thu thập dữ liệu toàn diện về sự thủ tiêu để hiểu rõ hơn những thay đổi trong lĩnh vực work."
  },
  {
    "id": "abortion",
    "word": "abortion",
    "pattern": "Regex: Researchers gathered comprehensive data on\\b",
    "exampleEn": "Researchers gathered comprehensive data on abortion to better understand changes in technology.",
    "exampleVi": "Các nhà nghiên cứu đã thu thập dữ liệu toàn diện về sự sẩy thai để hiểu rõ hơn những thay đổi trong lĩnh vực technology."
  },
  {
    "id": "abortive",
    "word": "abortive",
    "pattern": "Regex: The international conference presented several .+ perspectives on long-term sustainable development",
    "exampleEn": "The international conference presented several abortive perspectives on long-term sustainable development.",
    "exampleVi": "Hội nghị quốc tế đã trình bày một số góc nhìn mang tính đẻ non về sự phát triển bền vững lâu dài."
  },
  {
    "id": "abrogate",
    "word": "abrogate",
    "pattern": "Regex: Scholars actively .+ theoretical models to evaluate real-world outcomes in modern\\b",
    "exampleEn": "Scholars actively abrogate theoretical models to evaluate real-world outcomes in modern environment.",
    "exampleVi": "Các học giả tích cực bãi bỏ những mô hình lý thuyết nhằm đánh giá kết quả thực tế trong lĩnh vực environment hiện đại."
  },
  {
    "id": "absolutely",
    "word": "absolutely",
    "pattern": "Regex: The automated system operates .+ under varying operational conditions in the laboratory",
    "exampleEn": "The automated system operates absolutely under varying operational conditions in the laboratory.",
    "exampleVi": "Hệ thống tự động vận hành tuyệt đối dưới những điều kiện hoạt động khác nhau trong phòng thí nghiệm."
  },
  {
    "id": "absorption",
    "word": "absorption",
    "pattern": "Regex: Researchers gathered comprehensive data on\\b",
    "exampleEn": "Researchers gathered comprehensive data on absorption to better understand changes in health.",
    "exampleVi": "Các nhà nghiên cứu đã thu thập dữ liệu toàn diện về sự hút để hiểu rõ hơn những thay đổi trong lĩnh vực health."
  },
  {
    "id": "absurd",
    "word": "absurd",
    "pattern": "Regex: The international conference presented several .+ perspectives on long-term sustainable development",
    "exampleEn": "The international conference presented several absurd perspectives on long-term sustainable development.",
    "exampleVi": "Hội nghị quốc tế đã trình bày một số góc nhìn mang tính vô lý về sự phát triển bền vững lâu dài."
  },
  {
    "id": "absurdity",
    "word": "absurdity",
    "pattern": "Regex: Researchers gathered comprehensive data on\\b",
    "exampleEn": "Researchers gathered comprehensive data on absurdity to better understand changes in law.",
    "exampleVi": "Các nhà nghiên cứu đã thu thập dữ liệu toàn diện về sự vô lý để hiểu rõ hơn những thay đổi trong lĩnh vực law."
  }
]
```

### TEMPLATE_COLLOCATION (1961 bản ghi — 39.35%)
- **Tầng gây lỗi**: JSON (scripts/sanitize_data.py L842-869 generated fake POS templates like "plan to exclaim", "essential hobby", "renewable features") + Runtime (academicLexiconEnrichment.ts:getSixCollocationsForWord)
- **File & Hàm chịu trách nhiệm**: `scripts/sanitize_data.py:L842-869 + src/data/academicLexiconEnrichment.ts:getSixCollocationsForWord() (L2051-2085)`
- **Hướng xử lý**: QUARANTINE_AND_RESTORE_TRUSTED (quarantine template collocations to data/_quarantine/, restore valid ev_dict.txt collocations from backup where available)
- **10 mẫu đại diện**:
```json
[
  {
    "id": "deviant",
    "word": "deviant",
    "pos": "adj",
    "pattern": "Skeleton (5 words): {W} behavior",
    "collocations": [
      "deviant behavior",
      "deviant actions",
      "social deviance"
    ]
  },
  {
    "id": "shortcut-to",
    "word": "shortcut to",
    "pos": "phrase",
    "pattern": "Skeleton (7 words): empirical analysis of {W} ({VI})",
    "collocations": [
      "no shortcut to success",
      "shortcut to mastering a language",
      "empirical analysis of shortcut to (phân tích thực nghiệm về Đường tắt dẫn đến điều gì / lối đi tắt)",
      "mitigate the risks of shortcut to (giảm thiểu rủi ro liên quan đến Đường tắt dẫn đến điều gì / lối đi tắt)"
    ]
  },
  {
    "id": "skilled-tradespeople",
    "word": "skilled tradespeople",
    "pos": "phrase",
    "pattern": "Skeleton (7 words): empirical analysis of {W} ({VI})",
    "collocations": [
      "shortage of skilled tradespeople",
      "demand for skilled tradespeople",
      "empirical analysis of skilled tradespeople (phân tích thực nghiệm về Những người thợ lành nghề (thợ điện)",
      "mitigate the risks of skilled tradespeople (giảm thiểu rủi ro liên quan đến Những người thợ lành nghề (thợ điện)"
    ]
  },
  {
    "id": "adapt-and-thrive",
    "word": "adapt and thrive",
    "pos": "phrase",
    "pattern": "Skeleton (7 words): empirical analysis of {W} ({VI})",
    "collocations": [
      "adapt and thrive in the modern economy",
      "empirical analysis of adapt and thrive (phân tích thực nghiệm về Thích nghi và phát triển mạnh mẽ vượt bậc)",
      "mitigate the risks of adapt and thrive (giảm thiểu rủi ro liên quan đến Thích nghi và phát triển mạnh mẽ vượt bậc)",
      "long-term adapt and thrive in business (Thích nghi và phát triển mạnh mẽ vượt bậc dài hạn trong lĩnh vực business)"
    ]
  },
  {
    "id": "incorporate",
    "word": "incorporate",
    "pos": "verb",
    "pattern": "Skeleton (23 words): {W} {T}",
    "collocations": [
      "incorporate features into",
      "incorporate technology",
      "fully incorporate"
    ]
  },
  {
    "id": "compelling",
    "word": "compelling",
    "pos": "adj",
    "pattern": "Skeleton (5 words): {W} evidence",
    "collocations": [
      "compelling evidence",
      "compelling reason",
      "more compelling"
    ]
  },
  {
    "id": "widespread-adoption",
    "word": "widespread adoption",
    "pos": "phrase",
    "pattern": "Skeleton (7 words): empirical analysis of {W} ({VI})",
    "collocations": [
      "gain/achieve widespread adoption",
      "widespread adoption of electric vehicles",
      "empirical analysis of widespread adoption (phân tích thực nghiệm về Sự tiếp nhận / áp dụng rộng rãi (công nghệ)",
      "mitigate the risks of widespread adoption (giảm thiểu rủi ro liên quan đến Sự tiếp nhận / áp dụng rộng rãi (công nghệ)"
    ]
  },
  {
    "id": "tactile-experience",
    "word": "tactile experience",
    "pos": "phrase",
    "pattern": "Skeleton (7 words): empirical analysis of {W} ({VI})",
    "collocations": [
      "offer a tactile experience",
      "rich tactile feedback",
      "empirical analysis of tactile experience (phân tích thực nghiệm về Trải nghiệm xúc giác (cảm giác chạm vào)",
      "mitigate the risks of tactile experience (giảm thiểu rủi ro liên quan đến Trải nghiệm xúc giác (cảm giác chạm vào)"
    ]
  },
  {
    "id": "thriving",
    "word": "thriving",
    "pos": "adj",
    "pattern": "Skeleton (23 words): {W} {T}",
    "collocations": [
      "thriving business",
      "thriving economy",
      "thriving ecosystem"
    ]
  },
  {
    "id": "tackle",
    "word": "tackle",
    "pos": "verb",
    "pattern": "Skeleton (23 words): {W} {T}",
    "collocations": [
      "tackle tough issues",
      "tackle climate change",
      "tackle crime"
    ]
  }
]
```

### TEMPLATE_NOTE (4654 bản ghi — 93.38%)
- **Tầng gây lỗi**: JSON (build_full_3650.py L283 "IELTS {Topic} - {def_en[:90]}." truncated at 90 chars) + Runtime (academicLexiconEnrichment.ts:buildSeedEnrichedEntry & getAuthoritative600AsVocabItems) + Render (VocabDirectory.tsx L735 "Chỉ sắc thái học thuật trọng tâm...")
- **File & Hàm chịu trách nhiệm**: `scripts/vocab_modules/build_full_3650.py:L283 + src/data/academicLexiconEnrichment.ts:L1774,L1906 + src/components/VocabDirectory.tsx:L735`
- **Hướng xử lý**: QUARANTINE_AND_CLEAN (quarantine truncated/template notes, remove fallback template note in VocabDirectory.tsx)
- **10 mẫu đại diện**:
```json
[
  {
    "id": "abandonment",
    "word": "abandonment",
    "pattern": "Regex: ^IELTS\\s+[A-Za-z]+\\s*-\\s*",
    "detailedNote": "IELTS Education - giving up completely; freedom from constraint."
  },
  {
    "id": "abbreviation",
    "word": "abbreviation",
    "pattern": "Regex: ^IELTS\\s+[A-Za-z]+\\s*-\\s*",
    "detailedNote": "IELTS Culture - shortening something by omitting parts of it."
  },
  {
    "id": "abeyance",
    "word": "abeyance",
    "pattern": "Regex: ^IELTS\\s+[A-Za-z]+\\s*-\\s*",
    "detailedNote": "IELTS Environment - suspended action; temporary cessation or suspension."
  },
  {
    "id": "abide",
    "word": "abide",
    "pattern": "Regex: ^IELTS\\s+[A-Za-z]+\\s*-\\s*",
    "detailedNote": "IELTS Environment - endure; put up with; bear; tolerate."
  },
  {
    "id": "ability",
    "word": "ability",
    "pattern": "Regex: ^IELTS\\s+[A-Za-z]+\\s*-\\s*",
    "detailedNote": "IELTS Health - capacity; skill."
  },
  {
    "id": "abnormal",
    "word": "abnormal",
    "pattern": "Regex: ^IELTS\\s+[A-Za-z]+\\s*-\\s*",
    "detailedNote": "IELTS Psychology - unusual; not typical; not normal."
  },
  {
    "id": "aboard",
    "word": "aboard",
    "pattern": "Regex: ^IELTS\\s+[A-Za-z]+\\s*-\\s*",
    "detailedNote": "IELTS Education - on a ship, train, plane or other vehicle; in or into a group, organization, or business."
  },
  {
    "id": "abolish",
    "word": "abolish",
    "pattern": "Regex: ^IELTS\\s+[A-Za-z]+\\s*-\\s*",
    "detailedNote": "IELTS Society - cancel; put an end to; destroy completely."
  },
  {
    "id": "abolition",
    "word": "abolition",
    "pattern": "Regex: ^IELTS\\s+[A-Za-z]+\\s*-\\s*",
    "detailedNote": "IELTS Work - ending; act of abolishing; act of doing away with."
  },
  {
    "id": "abortion",
    "word": "abortion",
    "pattern": "Regex: ^IELTS\\s+[A-Za-z]+\\s*-\\s*",
    "detailedNote": "IELTS Technology - termination of pregnancy; failure of a plan."
  }
]
```

### FRAGMENT_EXAMPLE (1456 bản ghi — 29.21%)
- **Tầng gây lỗi**: Parser / Sanitizer (scripts/vocab_modules/build_full_3650.py L218-226 & scripts/sanitize_data.py L101-125 promoted ev_dict.txt "=" usage phrases into sentences by capitalizing and adding a period)
- **File & Hàm chịu trách nhiệm**: `scripts/vocab_modules/build_full_3650.py:parse_ev_dict() + scripts/sanitize_data.py:L101-125`
- **Hướng xử lý**: QUARANTINE_TO_COLLOCATION (demote phrase fragments that are collocations/usages out of exampleEn/exampleVi into data/_quarantine/ or collocations)
- **10 mẫu đại diện**:
```json
[
  {
    "id": "abeyance",
    "word": "abeyance",
    "reason": "Infinitive phrase starting with \"To ...\" without finite main clause",
    "exampleEn": "To be in abeyance; to fall into abeyance.",
    "exampleVi": "bị đình chỉ, bị hoãn lại, tạm thời không được áp dụng.",
    "collocations": [
      "work in abeyance",
      "lands in abeyance"
    ]
  },
  {
    "id": "ability",
    "word": "ability",
    "reason": "Infinitive phrase starting with \"To ...\" without finite main clause",
    "exampleEn": "To be best of one's ability.",
    "exampleVi": "với tư cách khả năng của mình.",
    "collocations": [
      "a man of abilities",
      "a man of abilities (một người tài năng)"
    ]
  },
  {
    "id": "abolish",
    "word": "abolish",
    "reason": "Infinitive phrase starting with \"To ...\" without finite main clause",
    "exampleEn": "To abolish the exploitation of man by man.",
    "exampleVi": "thủ tiêu chế độ người bóc lột người.",
    "collocations": [
      "to abolish acontract",
      "to abolish acontract (huỷ bỏ một bản giao kèo)"
    ]
  },
  {
    "id": "abridge",
    "word": "abridge",
    "reason": "Infinitive phrase starting with \"To ...\" without finite main clause",
    "exampleEn": "To abridge somebody of his rights.",
    "exampleVi": "tước quyền lợi của ai.",
    "collocations": [
      "abridge carefully (rút ngắn lại một cách cẩn thận)",
      "plan to abridge (dự định rút ngắn lại)",
      "continue to abridge (tiếp tục rút ngắn lại)"
    ]
  },
  {
    "id": "absence",
    "word": "absence",
    "reason": "Infinitive phrase starting with \"To ...\" without finite main clause",
    "exampleEn": "To have a long absence from school.",
    "exampleVi": "nghỉ học lâu.",
    "collocations": [
      "absence of mind",
      "absence without leave"
    ]
  },
  {
    "id": "absorb",
    "word": "absorb",
    "reason": "Infinitive phrase starting with \"To ...\" without finite main clause",
    "exampleEn": "To be absorbed in the study of Marxism-Leninism.",
    "exampleVi": "miệt mài nghiên cứu chủ nghĩa Mác-Lênin.",
    "collocations": [
      "absorb carefully (hút một cách cẩn thận)",
      "plan to absorb (dự định hút)",
      "continue to absorb (tiếp tục hút)"
    ]
  },
  {
    "id": "accusation",
    "word": "accusation",
    "reason": "Infinitive phrase starting with \"To ...\" without finite main clause",
    "exampleEn": "To be under an accusation of.",
    "exampleVi": "bị kết tội về, bị buộc tội về.",
    "collocations": [
      "essential accusation (yếu tố sự kết tội thiết yếu)",
      "accusation management (quản lý sự kết tội)",
      "develop accusation (phát triển sự kết tội)"
    ]
  },
  {
    "id": "acquaint",
    "word": "acquaint",
    "reason": "Infinitive phrase starting with \"To ...\" without finite main clause",
    "exampleEn": "To acquaint somebody with a piece of news.",
    "exampleVi": "báo cho ai biết một tin gì.",
    "collocations": [
      "acquaint carefully (làm quen một cách cẩn thận)",
      "plan to acquaint (dự định làm quen)",
      "continue to acquaint (tiếp tục làm quen)"
    ]
  },
  {
    "id": "acquaintance",
    "word": "acquaintance",
    "reason": "Infinitive phrase starting with \"To ...\" without finite main clause",
    "exampleEn": "To have a good acquaintance with Vietnam.",
    "exampleVi": "hiểu biết rất rõ về Việt Nam.",
    "collocations": [
      "an old acquaintance",
      "an old acquaintance (một người quen cũ)"
    ]
  },
  {
    "id": "address",
    "word": "address",
    "reason": "Infinitive phrase starting with \"To ...\" without finite main clause",
    "exampleEn": "To pay one's addresses to a lady.",
    "exampleVi": "tán tỉnh một bà, tỏ tình với một bà.",
    "collocations": [
      "to a letter",
      "to oneself to someone",
      "to address an audience"
    ]
  }
]
```

### LEAKED_TAG (60 bản ghi — 1.2%)
- **Tầng gây lỗi**: Runtime (academicLexiconEnrichment.ts:getAuthoritative600AsVocabItems L1906 & buildSeedEnrichedEntry L1761,1767) + JSON (modern_lex_* detailedNote)
- **File & Hàm chịu trách nhiệm**: `src/data/academicLexiconEnrichment.ts:L1761,L1767,L1906 + src/data/vocabDatabase.json`
- **Hướng xử lý**: AUTO_FIX_DETERMINISTIC (strip internal bracket tags [Oxford 5000...], [AWL...], [Pearson ACL...], [IELTS Writing Academic], [Nâng cấp từ:...] from displayed text)
- **10 mẫu đại diện**:
```json
[
  {
    "id": "modern_lex_0001",
    "word": "doomscrolling",
    "matchedTag": "[Ngữ cảnh MXH: IG/TikTok/Threads]",
    "sampleText": "[Ngữ cảnh MXH: IG/TikTok/Threads] Thường dùng để mô tả thói quen thức khuya lướt newfeed ngập tràn tin xấu -> [IELTS Speaking/Writing Bridge]: Speaking Part 1/3; Writing Task 2 thay bằng 'compulsive consumption of distressing digital content'."
  },
  {
    "id": "modern_lex_0002",
    "word": "echo chamber",
    "matchedTag": "[Ngữ cảnh MXH: IG/TikTok/Threads]",
    "sampleText": "[Ngữ cảnh MXH: IG/TikTok/Threads] Dùng khi chỉ trích thuật toán phân phối nội dung khiến người xem bị thiên kiến -> [IELTS Speaking/Writing Bridge]: Writing Task 2 chủ đề Media/Society; tương đương 'ideological bubble' hoặc 'intellectual isolation'."
  },
  {
    "id": "modern_lex_0003",
    "word": "rage-bait",
    "matchedTag": "[Ngữ cảnh MXH: IG/TikTok/Threads]",
    "sampleText": "[Ngữ cảnh MXH: IG/TikTok/Threads] Dùng phổ biến trên Threads và TikTok để cảnh báo video cố tình giật gân -> [IELTS Speaking/Writing Bridge]: Speaking Part 3; Writing Task 2 tương đương 'deliberately inflammatory digital media'."
  },
  {
    "id": "modern_lex_0004",
    "word": "clout chasing",
    "matchedTag": "[Ngữ cảnh MXH: IG/TikTok/Threads]",
    "sampleText": "[Ngữ cảnh MXH: IG/TikTok/Threads] Cụm từ cửa miệng của Gen Z khi châm biếm người làm lố để câu view -> [IELTS Speaking/Writing Bridge]: Speaking Part 2/3 nói về fame/influencers; Writing Task 2 thay bằng 'superficial quest for internet notoriety'."
  },
  {
    "id": "modern_lex_0005",
    "word": "algorithmic bias",
    "matchedTag": "[Ngữ cảnh MXH: IG/TikTok/Threads]",
    "sampleText": "[Ngữ cảnh MXH: IG/TikTok/Threads] Dùng trong các bài thảo luận công nghệ, trí tuệ nhân tạo và phân biệt đối xử trên feed -> [IELTS Speaking/Writing Bridge]: Writing Task 2 chủ đề AI/Technology Band 8.0+."
  },
  {
    "id": "modern_lex_0006",
    "word": "parasocial relationship",
    "matchedTag": "[Ngữ cảnh MXH: IG/TikTok/Threads]",
    "sampleText": "[Ngữ cảnh MXH: IG/TikTok/Threads] Dùng để giải thích tâm lý fan cuồng bênh vực thần tượng trên TikTok và YouTube -> [IELTS Speaking/Writing Bridge]: Speaking Part 3 và Writing Task 2 về Celebrity Culture."
  },
  {
    "id": "modern_lex_0007",
    "word": "digital footprint",
    "matchedTag": "[Ngữ cảnh MXH: IG/TikTok/Threads]",
    "sampleText": "[Ngữ cảnh MXH: IG/TikTok/Threads] Nhắc nhở về bảo mật danh tính và quản lý hồ sơ cá nhân khi xin việc -> [IELTS Speaking/Writing Bridge]: Writing Task 2 chủ đề Internet & Privacy."
  },
  {
    "id": "modern_lex_0008",
    "word": "cancel culture",
    "matchedTag": "[Ngữ cảnh MXH: IG/TikTok/Threads]",
    "sampleText": "[Ngữ cảnh MXH: IG/TikTok/Threads] Dùng khi thảo luận các làn sóng phản ứng và tẩy chay nhãn hàng hoặc nghệ sĩ -> [IELTS Speaking/Writing Bridge]: Speaking Part 3 và Writing Task 2; có thể dùng 'public ostracism' hoặc 'collective digital boycotting'."
  },
  {
    "id": "modern_lex_0009",
    "word": "virtue signaling",
    "matchedTag": "[Ngữ cảnh MXH: IG/TikTok/Threads]",
    "sampleText": "[Ngữ cảnh MXH: IG/TikTok/Threads] Dùng châm biếm các bài đăng tỏ vẻ đạo đức trên Threads hoặc Facebook -> [IELTS Speaking/Writing Bridge]: Điểm Lexical Resource Band 8.5 trong Writing Task 2; tương đương 'performative morality'."
  },
  {
    "id": "modern_lex_0010",
    "word": "hot take",
    "matchedTag": "[Ngữ cảnh MXH: IG/TikTok/Threads]",
    "sampleText": "[Ngữ cảnh MXH: IG/TikTok/Threads] Dùng mở đầu bài viết khi chuẩn bị nêu ý kiến gây bão trên Threads và X -> [IELTS Speaking/Writing Bridge]: Speaking Part 1/2 rất tự nhiên; trong Writing thay bằng 'controversial viewpoint' hoặc 'unconventional stance'."
  }
]
```

### HARDCODED_UPGRADE (0 bản ghi — 0%)
- **Tầng gây lỗi**: Runtime (src/data/academicLexiconEnrichment.ts:POS_UPGRADE_FALLBACK L1848-1869 & resolveEnrichedWordEntry L1971-1996 + src/data/awlOxford600Corpus.ts)
- **File & Hàm chịu trách nhiệm**: `src/data/academicLexiconEnrichment.ts:POS_UPGRADE_FALLBACK & resolveEnrichedWordEntry()`
- **Hướng xử lý**: AUTO_FIX_DETERMINISTIC (remove POS_UPGRADE_FALLBACK and generic/literal nonsense upgrades; only show Lexical Upgrade when a verified bespoke synonym upgrade exists)
- **10 mẫu đại diện**:
```json
[]
```

### POS_FORMAT (2 bản ghi — 0.04%)
- **Tầng gây lỗi**: JSON (src/data/vocabDatabase.json)
- **File & Hàm chịu trách nhiệm**: `src/data/vocabDatabase.json`
- **Hướng xử lý**: AUTO_FIX_DETERMINISTIC
- **10 mẫu đại diện**:
```json
[
  {
    "id": "there-will-be",
    "word": "There will be + Danh từ",
    "pos": "grammar"
  },
  {
    "id": "emphatic-do",
    "word": "Emphatic Do / Did",
    "pos": "grammar"
  }
]
```

### SCHEMA_MISMATCH_AND_SYNONYM_CORRUPTION (1274 bản ghi — 25.56%)
- **Tầng gây lỗi**: JSON (1,009 modern_lex_* entries in src/data/vocabDatabase.json have examples:[{en,vi}] & topic:"..." instead of exampleEn/exampleVi/tags/detailedNote, and Vietnamese definitions inside synonyms[])
- **File & Hàm chịu trách nhiệm**: `src/data/vocabDatabase.json (modern_lex_0011..modern_lex_1334)`
- **Hướng xử lý**: AUTO_FIX_DETERMINISTIC (normalize schema keys to match standard VocabItem schema and quarantine non-English definitions out of synonyms[])
- **10 mẫu đại diện**:
```json
[
  {
    "id": "modern_lex_0061",
    "word": "abhorrence",
    "hasExamplesArray": true,
    "hasTopicWithoutTags": true,
    "hasVietnameseSynonyms": true,
    "synonyms": [
      "điều ghê tởm; cái bị ghét cay ghét đắng"
    ]
  },
  {
    "id": "modern_lex_0062",
    "word": "abhorrent",
    "hasExamplesArray": true,
    "hasTopicWithoutTags": true,
    "hasVietnameseSynonyms": true,
    "synonyms": [
      "trái với, mâu thuẫn với, không hợp với"
    ]
  },
  {
    "id": "modern_lex_0063",
    "word": "aboriginal",
    "hasExamplesArray": true,
    "hasTopicWithoutTags": true,
    "hasVietnameseSynonyms": true,
    "synonyms": [
      "ban sơ, nguyên thuỷ, cổ sơ"
    ]
  },
  {
    "id": "modern_lex_0064",
    "word": "abroad",
    "hasExamplesArray": true,
    "hasTopicWithoutTags": true,
    "hasVietnameseSynonyms": true,
    "synonyms": [
      "khắp nơi, đang truyền đi khắp nơi"
    ]
  },
  {
    "id": "modern_lex_0065",
    "word": "absolve",
    "hasExamplesArray": true,
    "hasTopicWithoutTags": true,
    "hasVietnameseSynonyms": true,
    "synonyms": [
      "giải, giải phóng, cởi gỡ"
    ]
  },
  {
    "id": "modern_lex_0066",
    "word": "accent",
    "hasExamplesArray": true,
    "hasTopicWithoutTags": true,
    "hasVietnameseSynonyms": true,
    "synonyms": [
      "dấu trọng âm"
    ]
  },
  {
    "id": "modern_lex_0067",
    "word": "accession",
    "hasExamplesArray": true,
    "hasTopicWithoutTags": true,
    "hasVietnameseSynonyms": true,
    "synonyms": [
      "sự lên ngôi, sự nhậm chức; sự đến, sự đạt tới"
    ]
  },
  {
    "id": "modern_lex_0068",
    "word": "accredit",
    "hasExamplesArray": true,
    "hasTopicWithoutTags": true,
    "hasVietnameseSynonyms": true,
    "synonyms": [
      "làm cho được tín nhiệm, gây uy tín cho (ai...)"
    ]
  },
  {
    "id": "modern_lex_0069",
    "word": "accustomed",
    "hasExamplesArray": true,
    "hasTopicWithoutTags": true,
    "hasVietnameseSynonyms": true,
    "synonyms": [
      "quen với; thành thói quen, thành thường lệ"
    ]
  },
  {
    "id": "modern_lex_0070",
    "word": "acquiesce",
    "hasExamplesArray": true,
    "hasTopicWithoutTags": true,
    "hasVietnameseSynonyms": true,
    "synonyms": [
      "bằng lòng, ưng thuận, đồng ý; bằng lòng ngầm, mặc nhận"
    ]
  }
]
```

### POS_MEANING_MISMATCH (290 bản ghi — 5.82%)
- **Tầng gây lỗi**: Parser (scripts/vocab_modules/build_full_3650.py L203-217 overwrote current_pos with the LAST POS section in ev_dict.txt while keeping meanings[:2] from the FIRST POS section)
- **File & Hàm chịu trách nhiệm**: `scripts/vocab_modules/build_full_3650.py:parse_ev_dict() (L203-217)`
- **Hướng xử lý**: FLAG_ONLY_NEEDS_REVIEW (or deterministic re-parse from ev_dict.txt matching first POS with first meaning if approved)
- **10 mẫu đại diện**:
```json
[
  {
    "id": "calculate",
    "word": "calculate",
    "pos": "verb",
    "meaning": "tính toán số liệu, suy tính kỹ lưỡng",
    "reason": "POS is \"verb\" but meaning begins with a Vietnamese noun gloss"
  },
  {
    "id": "adult",
    "word": "adult",
    "pos": "adj",
    "meaning": "người lớn, người đã trưởng thành; trưởng thành",
    "reason": "POS is \"adj\" but meaning begins with a Vietnamese noun gloss"
  },
  {
    "id": "anchor",
    "word": "anchor",
    "pos": "verb",
    "meaning": "cái neo, mỏ neo; neo sắt, mấu neo",
    "reason": "POS is \"verb\" but meaning begins with a Vietnamese noun gloss"
  },
  {
    "id": "bill",
    "word": "bill",
    "pos": "verb",
    "meaning": "cái kéo liềm (để tỉa cành cây trên cao); cái kích (một thứ vũ khí)",
    "reason": "POS is \"verb\" but meaning begins with a Vietnamese noun gloss"
  },
  {
    "id": "blink",
    "word": "blink",
    "pos": "verb",
    "meaning": "cái nháy mắt, cái chớp mắt; ánh lửa chập chờn, ánh lửa lung linh, ánh sáng nhấp nháy",
    "reason": "POS is \"verb\" but meaning begins with a Vietnamese noun gloss"
  },
  {
    "id": "bourgeois",
    "word": "bourgeois",
    "pos": "adj",
    "meaning": "người tư sản; giai cấp tư sản",
    "reason": "POS is \"adj\" but meaning begins with a Vietnamese noun gloss"
  },
  {
    "id": "bowl",
    "word": "bowl",
    "pos": "verb",
    "meaning": "cái bát; bát (đầy)",
    "reason": "POS is \"verb\" but meaning begins with a Vietnamese noun gloss"
  },
  {
    "id": "brace",
    "word": "brace",
    "pos": "verb",
    "meaning": "vật (để) nối; trụ chống, thanh giằng",
    "reason": "POS is \"verb\" but meaning begins with a Vietnamese noun gloss"
  },
  {
    "id": "bug",
    "word": "bug",
    "pos": "verb",
    "meaning": "con rệp; sâu bọ",
    "reason": "POS is \"verb\" but meaning begins with a Vietnamese noun gloss"
  },
  {
    "id": "champion",
    "word": "champion",
    "pos": "adj",
    "meaning": "người vô địch, nhà quán quân; được giải nhất; vô địch, quán quân",
    "reason": "POS is \"adj\" but meaning begins with a Vietnamese noun gloss"
  }
]
```

### ARCHAIC_OR_MERGED_MEANING (1334 bản ghi — 26.77%)
- **Tầng gây lỗi**: Parser (build_full_3650.py took first 2 lines of ev_dict.txt including "(sử học) con ngựa nhỏ" for hobby; modern_lex_* replacement took the LAST "- ..." idiom sub-definition in ev_dict.txt such as "Bạn nối khố" for marrow and "Búa gỗ (cho người bán đấu giá)" for hammer)
- **File & Hàm chịu trách nhiệm**: `scripts/vocab_modules/build_full_3650.py:L211 + modern_lex_* ev_dict replacement`
- **Hướng xử lý**: FLAG_ONLY_NEEDS_REVIEW (requires trusted dictionary sense selection)
- **10 mẫu đại diện**:
```json
[
  {
    "id": "admire",
    "word": "admire",
    "pos": "verb",
    "meaning": "ngắm nhìn một cách vui thích; khâm phục, ((thông tục)) thán phục, cảm phục; hâm mộ, ngưỡng mộ; khen ngợi, ca tụng",
    "reason": "Contains archaic/specialized dictionary sense tag from ev_dict.txt"
  },
  {
    "id": "bait",
    "word": "bait",
    "pos": "verb",
    "meaning": "bate; mồi, bả ((nghĩa đen) & (nghĩa bóng))",
    "reason": "Contains archaic/specialized dictionary sense tag from ev_dict.txt"
  },
  {
    "id": "bare",
    "word": "bare",
    "pos": "verb",
    "meaning": "trần, trần truồng, trọc; trống không, rỗng, trơ trụi; (nghĩa bóng) nghèo nàn, xác xơ",
    "reason": "Contains archaic/specialized dictionary sense tag from ev_dict.txt"
  },
  {
    "id": "bond",
    "word": "bond",
    "pos": "verb",
    "meaning": "dây đai, đay buộc; ((nghĩa bóng)) mối quan hệ, mối ràng buộc; giao kèo, khế ước, lời cam kết",
    "reason": "Contains archaic/specialized dictionary sense tag from ev_dict.txt"
  },
  {
    "id": "carrot",
    "word": "carrot",
    "pos": "noun",
    "meaning": "cây cà rốt; củ cà rốt; (từ lóng) tóc đỏ hoe; người tóc đỏ hoe",
    "reason": "Contains archaic/specialized dictionary sense tag from ev_dict.txt"
  },
  {
    "id": "column",
    "word": "column",
    "pos": "noun",
    "meaning": "cột, trụ ((nghĩa đen) & (nghĩa bóng)); hàng dọc; đội hình hàng dọc (đơn vị bộ đội, tàu chiến)",
    "reason": "Contains archaic/specialized dictionary sense tag from ev_dict.txt"
  },
  {
    "id": "corrode",
    "word": "corrode",
    "pos": "verb",
    "meaning": "gặm mòn ((nghĩa đen) & (nghĩa bóng)); mòn dần, ruỗng ra",
    "reason": "Contains archaic/specialized dictionary sense tag from ev_dict.txt"
  },
  {
    "id": "crown",
    "word": "crown",
    "pos": "verb",
    "meaning": "mũ miện; vua, ngôi vua; vòng hoa, vòng lá (đội trên đầu); (nghĩa bóng) phần thưởng",
    "reason": "Contains archaic/specialized dictionary sense tag from ev_dict.txt"
  },
  {
    "id": "dazzle",
    "word": "dazzle",
    "pos": "noun",
    "meaning": "sự loá mắt, sự chói mắt, sự hoa mắt, sự quáng mắt ((nghĩa đen) & (nghĩa bóng)); ánh sáng chói",
    "reason": "Contains archaic/specialized dictionary sense tag from ev_dict.txt"
  },
  {
    "id": "deviate",
    "word": "deviate",
    "pos": "verb",
    "meaning": "trệch, lệch, trệch hướng; (nghĩa bóng) sai đường, lạc đường, lạc lối, xa rời",
    "reason": "Contains archaic/specialized dictionary sense tag from ev_dict.txt"
  }
]
```

### TOPIC_MISMATCH (1487 bản ghi — 29.84%)
- **Tầng gây lỗi**: Parser (build_full_3650.py:determine_topic L142-169 matched substring "ai" inside words like "exclaim"/"explain"/"maintain" -> "technology", used hash(word)%len(topics) fallback, and modern_lex_* omitted tags[] -> UI defaulted to "Academic")
- **File & Hàm chịu trách nhiệm**: `scripts/vocab_modules/build_full_3650.py:determine_topic() (L142-169) + src/components/VocabDirectory.tsx:L732`
- **Hướng xử lý**: FLAG_ONLY_NEEDS_REVIEW (except normalizing topic->tags[] on modern_lex_*)
- **10 mẫu đại diện**:
```json
[
  {
    "id": "availability",
    "word": "availability",
    "assignedTopic": "technology",
    "reason": "Substring \"ai\" inside word/meaning falsely triggered \"technology\" topic in build_full_3650.py"
  },
  {
    "id": "abortion",
    "word": "abortion",
    "assignedTopic": "technology",
    "reason": "Substring \"ai\" inside word/meaning falsely triggered \"technology\" topic in build_full_3650.py"
  },
  {
    "id": "accident",
    "word": "accident",
    "assignedTopic": "technology",
    "reason": "Substring \"ai\" inside word/meaning falsely triggered \"technology\" topic in build_full_3650.py"
  },
  {
    "id": "accrue",
    "word": "accrue",
    "assignedTopic": "technology",
    "reason": "Substring \"ai\" inside word/meaning falsely triggered \"technology\" topic in build_full_3650.py"
  },
  {
    "id": "acquaint",
    "word": "acquaint",
    "assignedTopic": "technology",
    "reason": "Substring \"ai\" inside word/meaning falsely triggered \"technology\" topic in build_full_3650.py"
  },
  {
    "id": "acquaintance",
    "word": "acquaintance",
    "assignedTopic": "technology",
    "reason": "Substring \"ai\" inside word/meaning falsely triggered \"technology\" topic in build_full_3650.py"
  },
  {
    "id": "acquainted",
    "word": "acquainted",
    "assignedTopic": "technology",
    "reason": "Substring \"ai\" inside word/meaning falsely triggered \"technology\" topic in build_full_3650.py"
  },
  {
    "id": "advertise",
    "word": "advertise",
    "assignedTopic": "technology",
    "reason": "Substring \"ai\" inside word/meaning falsely triggered \"technology\" topic in build_full_3650.py"
  },
  {
    "id": "agent",
    "word": "agent",
    "assignedTopic": "technology",
    "reason": "Substring \"ai\" inside word/meaning falsely triggered \"technology\" topic in build_full_3650.py"
  },
  {
    "id": "aid",
    "word": "aid",
    "assignedTopic": "technology",
    "reason": "Substring \"ai\" inside word/meaning falsely triggered \"technology\" topic in build_full_3650.py"
  }
]
```

### RUNTIME_OVERWRITE (928 bản ghi — 18.62%)
- **Tầng gây lỗi**: Runtime & Component Merge (VocabDirectory.tsx / FlashcardsMode.tsx prepend getOxford30AsVocabItems() before VOCAB_DATABASE, overwriting 318 words; getTwoExamplesForWord & resolveEnrichedWordEntry overwrite fields at runtime)
- **File & Hàm chịu trách nhiệm**: `src/components/VocabDirectory.tsx:L143, src/components/FlashcardsMode.tsx:L61, src/data/academicLexiconEnrichment.ts:getTwoExamplesForWord(), resolveEnrichedWordEntry()`
- **Hướng xử lý**: AUTO_FIX_DETERMINISTIC (fix merge priority and runtime helper functions)
- **10 mẫu đại diện**:
```json
[
  {
    "id": "modern_lex_0061",
    "word": "abhorrence",
    "reason": "item.examples[] in JSON ignored by getTwoExamplesForWord(), resulting in empty UI examples"
  },
  {
    "id": "modern_lex_0062",
    "word": "abhorrent",
    "reason": "item.examples[] in JSON ignored by getTwoExamplesForWord(), resulting in empty UI examples"
  },
  {
    "id": "modern_lex_0063",
    "word": "aboriginal",
    "reason": "item.examples[] in JSON ignored by getTwoExamplesForWord(), resulting in empty UI examples"
  },
  {
    "id": "modern_lex_0065",
    "word": "absolve",
    "reason": "item.examples[] in JSON ignored by getTwoExamplesForWord(), resulting in empty UI examples"
  },
  {
    "id": "modern_lex_0067",
    "word": "accession",
    "reason": "item.examples[] in JSON ignored by getTwoExamplesForWord(), resulting in empty UI examples"
  },
  {
    "id": "modern_lex_0068",
    "word": "accredit",
    "reason": "item.examples[] in JSON ignored by getTwoExamplesForWord(), resulting in empty UI examples"
  },
  {
    "id": "modern_lex_0069",
    "word": "accustomed",
    "reason": "item.examples[] in JSON ignored by getTwoExamplesForWord(), resulting in empty UI examples"
  },
  {
    "id": "modern_lex_0070",
    "word": "acquiesce",
    "reason": "item.examples[] in JSON ignored by getTwoExamplesForWord(), resulting in empty UI examples"
  },
  {
    "id": "modern_lex_0071",
    "word": "acquit",
    "reason": "item.examples[] in JSON ignored by getTwoExamplesForWord(), resulting in empty UI examples"
  },
  {
    "id": "modern_lex_0073",
    "word": "addict",
    "reason": "item.examples[] in JSON ignored by getTwoExamplesForWord(), resulting in empty UI examples"
  }
]
```
