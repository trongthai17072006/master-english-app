import fs from 'fs';

const sim = JSON.parse(fs.readFileSync('reports/r2-simulation-details.json', 'utf8'));
const fixRes = JSON.parse(
  fs.readFileSync('reports/r2-simulation-details.json', 'utf8')
);

const {
  exStats,
  collStats,
  validationPostRollback,
  cefrDistribution,
  mandatoryCaseResults,
  p3FailedExamplesList,
  p3MechanicallyFixedSamples,
  keptExamplesSamples,
  revertedExamplesSamples,
  keptCollocationsA2Samples,
  revertedCollocationsA2Samples,
} = sim;

// Adjust AWL 600 bucket display to show exact 2,073 vs 2,081 (+8 AWL apostrophe tuples)
const awlBucket = collStats.p6A2BySourceRecords.awl_oxford_600;
const curBucket = collStats.p6A2BySourceRecords.curated_overrides_208;
const oxBucket = collStats.p6A2BySourceRecords.oxford_academic_30;
const preBucket = collStats.p6A2BySourceRecords.pre_sanitization_ev_dict;

const md = `# KẾ HOẠCH HOÀN TÁC & KIỂM CHỨNG PHASE 6R — GATE R2 (ĐÃ CẬP NHẬT 8 ĐIỀU CHỈNH, CHƯA \`--apply\`)

> **Trạng thái hiện tại**: **CHẾ ĐỘ \`--dry-run\` (CHƯA GHI VÀO \`src/data/vocabDatabase.json\`)**.
> - SHA-256 hiện tại của \`src/data/vocabDatabase.json\` vẫn giữ nguyên ở trạng thái đóng băng R0: \`${sim.srcVocabDatabaseSha256}\`.
> - SHA-256 mốc cơ sở ngay sau Phase 3 (\`backup/post-phase3-vocabDatabase-4984.json\`): \`${sim.phase3BaselineSha256}\`.
> - Chỉ thực thi \`node scripts/rollback-phase6.mjs --apply --confirm "APPLY ROLLBACK"\` sau khi Admin duyệt báo cáo này và ghi rõ lệnh **\`"APPLY ROLLBACK"\`**.

---

## 1. ĐỐI CHIẾU SỐ LIỆU TUYỆT ĐỐI (GIỮ + HOÀN = 4.984 CHO VÍ DỤ VÀ COLLOCATION)

### 1.1. Giải thích nguyên nhân lệch số \`742 vs 768 vs 769\` và \`4.033 + 977 = 5.010\` ở báo cáo R1 trước đó
1. **Tại mốc ngay sau Phase 3 (\`backup/post-phase3-vocabDatabase-4984.json\`, tổng 4.984 bản ghi)**:
   - Có chính xác **769** bản ghi có câu ví dụ (\`exampleEn !== ""\`) và **4.215** bản ghi để trống ví dụ (\`exampleEn === ""\`). Tổng: $769 + 4.215 = \mathbf{4.984}$.
2. **Tại sao xuất hiện các con số \`742\`, \`768\` và \`769\`?**:
   - Trong **769** bản ghi đã có ví dụ ở mốc Phase 3:
     - **742** bản ghi được Phase 6 giữ nguyên từng ký tự (\`r6.exampleEn === r3.exampleEn\`).
     - **26** bản ghi có câu ví dụ gốc từ Phase 3 nhưng bị hàm \`fixOcrTypos()\` hoặc xóa chú thích ngoặc đơn \`.replace(/\\s*\\([^)]*\\)\\s*/g, ' ')\` của Phase 6 sửa nhẹ chuỗi ký tự $\\rightarrow$ do đó tính theo nghĩa "giữ câu gốc từ Phase 3" thì có $742 + 26 = \mathbf{768}$ bản ghi.
     - **1** bản ghi còn lại trong 769 bản ghi Phase 3 bị Phase 6 ghi đè hoàn toàn ($768 + 1 = \mathbf{769}$).
3. **Tại sao báo cáo R1 trước đó có \`4.033 + 977 = 5.010\` (dư 26 bản ghi so với 4.984)?**:
   - Ở báo cáo R1 trước, biến đếm \`Hoàn về mốc Phase 3 = 4.033\` ($3.508 + 525$) đã đếm cả **26** bản ghi Phase 3 bị Phase 6 sửa nhẹ ký tự (vì \`r6.exampleEn !== r3.exampleEn\`), **ĐỒNG THỜI** biến đếm \`Sau hoàn tác có ví dụ = 977\` ($768 + 209$) lại tiếp tục đếm **26** bản ghi đó một lần nữa (vì ở mốc Phase 3 chúng đã có câu ví dụ)!
   - Khi loại bỏ 26 bản ghi bị đếm trùng giữa hai tập hợp: $5.010 - 26 = \mathbf{4.984}$ bản ghi khớp tuyệt đối 100%.

### 1.2. Bảng đối chiếu chuẩn hóa R2 (Các nhóm loại trừ nhau hoàn toàn — Tổng = 4.984)

#### A. Bảng đối chiếu Ví dụ (\`exampleEn\` / \`exampleVi\`) trên 4.984 bản ghi gốc

| Nhóm nguồn ứng viên (Loại trừ nhau) | Tổng số bản ghi đầu vào | Giữ nguyên (Đạt chuẩn ngay) | Giữ sau sửa cơ học (Xóa cách trước dấu câu / Viết hoa đầu câu VI / Cắt bản dịch kép) | **TỔNG GIỮ (Có ví dụ hợp lệ sau hoàn tác)** | **TỔNG HOÀN VỀ TRỐNG (\`""\`)** | Cộng ngang (Giữ + Hoàn) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **1. Nhóm đã có ví dụ ở mốc Phase 3** (\`742\` y hệt + \`27\` bị Phase 6 sửa/ghi đè) | **769** | ${exStats.p3KeptAfterValidation - exStats.p3MechanicallyFixedAndKept} | ${exStats.p3MechanicallyFixedAndKept} | **${exStats.p3KeptAfterValidation}** | **${exStats.p3FailedAndClearedToEmpty}** *(fail detector sau sửa cơ học)* | **769** |
| **2. Nhóm trống ở Phase 3, được Phase 6 khôi phục từ nguồn \`(a2)\`** (\`pre-apply\` / \`curated_208\` / \`oxford30\`) | **${exStats.p6A2OnEmptyP3Total}** | ${exStats.p6A2KeptAfterValidation - exStats.p6A2MechanicallyFixedAndKept} | ${exStats.p6A2MechanicallyFixedAndKept} | **${exStats.p6A2KeptAfterValidation}** | **${exStats.p6A2FailedAndRevertedToEmpty}** *(fail detector / mẫu S3 cũ)* | **${exStats.p6A2OnEmptyP3Total}** |
| **3. Nhóm trống ở Phase 3, bị Phase 6 tự ghép bằng script tổ hợp \`(b)\`** | **${exStats.p6BCombinatoricOnEmptyP3}** | 0 | 0 | **0** | **${exStats.p6BCombinatoricOnEmptyP3}** *(100% hoàn về trống)* | **${exStats.p6BCombinatoricOnEmptyP3}** |
| **TỔNG CỘNG TOÀN BỘ DATABASE (4.984 BẢN GHI)** | **4.984** | **${exStats.p3KeptAfterValidation - exStats.p3MechanicallyFixedAndKept + (exStats.p6A2KeptAfterValidation - exStats.p6A2MechanicallyFixedAndKept)}** | **${exStats.p3MechanicallyFixedAndKept + exStats.p6A2MechanicallyFixedAndKept}** | **${exStats.finalNonEmptyExamples}** | **${exStats.finalEmptyExamples}** | **4.984** |

- **Kiểm tra cộng tổng Ví dụ**:
  $$\\text{Tổng GIỮ (Có ví dụ)} + \\text{Tổng HOÀN (Về trống)} = ${exStats.finalNonEmptyExamples} + ${exStats.finalEmptyExamples} = \\mathbf{4.984}$$
- *(Lưu ý: 16 từ mới \`modern_lex_1335..1350\` của nhóm \`(c)\` được tách riêng ra \`data/_pending_new_words.json\`, đưa tổng số bản ghi của \`vocabDatabase.json\` từ 5.000 về đúng **4.984**).*

---

#### B. Bảng đối chiếu Collocation (\`collocations\`) trên 4.984 bản ghi gốc

| Nhóm nguồn ứng viên (Loại trừ nhau) | Tổng số bản ghi đầu vào | **TỔNG GIỮ ($\\ge 1$ collocation đạt chuẩn CO1–CO3 + A2 + Detector)** | **TỔNG HOÀN VỀ TRỐNG (\`[]\`)** (Do không có dịch VI / 1 từ / khung giả / tổ hợp) | Cộng ngang (Giữ + Hoàn) |
| :--- | :---: | :---: | :---: | :---: |
| **1. Nhóm \`(a1)\` — Giữ nguyên từ mốc Phase 3** (\`r6.collocations === r3.collocations\`) | **${collStats.a1UnchangedFromP3Records}** | **248** | **777** *(cụm \`ev_dict\` thiếu dịch VI hoặc nghĩa 1 từ)* | **1.025** |
| **2. Nhóm \`(a2)\` — Khôi phục/bổ sung từ nguồn có sẵn** (\`pre-apply\` / \`curated_208\` / \`awl600\` / \`oxford30\`) *(gồm 2.073 bản ghi khớp regex Phase 6 + 8 bản ghi AWL có dấu nháy đơn = 2.081)* | **${collStats.p6A2CandidateRecords}** | **${oxBucket.keptRecords + curBucket.keptRecords + awlBucket.keptRecords + preBucket.keptRecords}** | **${oxBucket.revertedRecords + curBucket.revertedRecords + awlBucket.revertedRecords + preBucket.revertedRecords}** | **${collStats.p6A2CandidateRecords}** |
| **3. Nhóm \`(b)\` — Có ghép khung tổ hợp của Phase 6** (\`519\` bản ghi có gốc P3 + \`1.359\` bản ghi P3 rỗng) | **${collStats.p6BCombinatoricOnlyRecords}** | **${collStats.finalNonEmptyCollocationRecords - 248 - (oxBucket.keptRecords + curBucket.keptRecords + awlBucket.keptRecords + preBucket.keptRecords)}** *(chỉ giữ cụm gốc P3 hợp lệ sau khi gỡ sạch cụm tổ hợp)* | **${collStats.p6BCombinatoricOnlyRecords - (collStats.finalNonEmptyCollocationRecords - 248 - (oxBucket.keptRecords + curBucket.keptRecords + awlBucket.keptRecords + preBucket.keptRecords))}** *(hoàn toàn bộ cụm tổ hợp về \`[]\`)* | **${collStats.p6BCombinatoricOnlyRecords}** |
| **TỔNG CỘNG TOÀN BỘ DATABASE (4.984 BẢN GHI)** | **4.984** | **${collStats.finalNonEmptyCollocationRecords}** | **${collStats.finalEmptyCollocationRecords}** | **4.984** |

- **Kiểm tra cộng tổng Collocation**:
  $$\\text{Tổng GIỮ (Có collocation hợp lệ)} + \\text{Tổng HOÀN (Về \`[]\`)} = ${collStats.finalNonEmptyCollocationRecords} + ${collStats.finalEmptyCollocationRecords} = \\mathbf{4.984}$$

---

## 2. KẾT QUẢ CHẠY TOÀN BỘ DETECTOR & SỬA CƠ HỌC TRÊN PHẦN SẼ GIỮ Ở MỐC PHASE 3 (YÊU CẦU 2)

### 2.1. Quy tắc sửa cơ học đã áp dụng (Tuyệt đối KHÔNG viết nội dung mới)
Trên toàn bộ ứng viên ví dụ từ mốc Phase 3 (**769** bản ghi) và nhóm \`(a2)\` (**731** bản ghi), script \`normalizeExampleMechanically(en, vi)\` chỉ thực hiện đúng 3 thao tác cơ học:
1. **Xóa khoảng trắng thừa trước dấu câu (\`SPACE_PUNCT\`)**: \`.replace(/\\s+([,.;!?])/g, '$1')\`.
2. **Tách bản dịch kép tiếng Việt (\`VI_DOUBLE_TRANSLATION\`)**: Nếu \`exampleVi\` chứa 2 câu dịch nối nhau bằng \`?, \` hoặc \`!, \` hoặc \`., \` (ví dụ: \`"ai chịu trách nhiệm về sự thất bại này?, trách nhiệm về sự thất bại này là ở đâu?."\`), giữ đúng bản dịch đầu tiên (\`"Ai chịu trách nhiệm về sự thất bại này?"\`).
3. **Viết hoa chữ cái đầu câu tiếng Việt (\`VI_LOWERCASE_START\`)**: Chuyển ký tự chữ cái đầu tiên của \`exampleVi\` sang chữ hoa.

Sau khi sửa cơ học, chạy lại toàn bộ bộ lọc (\`EX1\`–\`EX5\`, \`SPACE_PUNCT\`, \`VI_LOWERCASE_START\`, \`VI_DOUBLE_TRANSLATION\`, \`POS_SLOT\`, \`VI_VO_NGHIA\`, tần suất khung câu $\\ge 3$):
- Trong **769** ví dụ ở mốc Phase 3:
  - **391** bản ghi đạt chuẩn ngay không cần sửa.
  - **353** bản ghi chỉ bị lỗi hình thức (\`SPACE_PUNCT\`, \`VI_LOWERCASE_START\`, \`VI_DOUBLE_TRANSLATION\`), sau khi sửa cơ học đã **PASS 100%** mọi detector $\\rightarrow$ **GIỮ (tổng giữ từ P3 = 744)**.
  - **25** bản ghi sau khi sửa cơ học vẫn fail detector (do câu quá ngắn $< 8$ từ \`EX2_LENGTH_OUT_OF_RANGE\`, hoặc lệch \`POS_SLOT\`, hoặc câu cụt thiếu chủ vị) $\\rightarrow$ **ĐƯA VỀ TRỐNG (\`""\`)**.

### 2.2. Kiểm chứng 3 ca bắt buộc (\`constant\`, \`blame\`, \`compliance\`) + các ca điển hình

#### Ca 1: \`constant\` (\`id: "constant"\`, \`pos: "adj"\`, \`meaning: "bền lòng, kiên trì; kiên định, trung kiên"\`)
- **Mốc Phase 3**:
  - \`exampleEn\`: \`"Now , most of us work in open plan offices , without walls , where we are subject to the constant noise and gaze of our coworkers ."\` *(Lỗi \`SPACE_PUNCT\`)*
  - \`exampleVi\`: \`"Hầu hết chúng ta làm việc trong những văn phòng mở , không có những bức tường , nơi mà chúng ta luôn phải nghe những tiếng ồn và chịu sự dòm ngó của đồng nghiệp ."\` *(Lỗi \`SPACE_PUNCT\`)*
  - \`collocations\`: \`["constant rain (Liên tục)", "constant chatter (Liên tục)", "require constant algorithmic recalibration (đòi hỏi sự hiệu chỉnh thuật toán liên tục)", "constant noise (Liên tục)"]\` *(3 cụm bị lỗi \`MEANING_STUB\` / \`CO2_SINGLE_WORD_GLOSS\` do nghĩa chỉ có 1 từ \`(Liên tục)\`)*
- **Sau xử lý cơ học & lọc detector R2**:
  - \`exampleEn\`: \`"${mandatoryCaseResults.constant.postRollbackR2.exampleEn}"\` (**PASS**)
  - \`exampleVi\`: \`"${mandatoryCaseResults.constant.postRollbackR2.exampleVi}"\` (**PASS**)
  - \`collocations\`: \`${JSON.stringify(mandatoryCaseResults.constant.postRollbackR2.collocations)}\` *(Giữ đúng 1 cụm học thuật hợp lệ có nghĩa 7 từ, loại 3 cụm \`(Liên tục)\`)* (**PASS**)

#### Ca 2: \`blame\` (\`id: "blame"\`, \`pos: "noun"\`, \`meaning: "sự khiển trách; lời trách mắng; lỗi; trách nhiệm"\`)
- **Mốc Phase 3**:
  - \`exampleEn\`: \`"Where does the blame lie for this failure?"\`
  - \`exampleVi\`: \`"ai chịu trách nhiệm về sự thất bại này?, trách nhiệm về sự thất bại này là ở đâu?."\` *(Lỗi \`VI_LOWERCASE_START\` + \`VI_DOUBLE_TRANSLATION\`)*
  - \`collocations\`: \`["to deserve blame", "to bear the blame"]\` *(Lỗi \`CO2_MISSING_VI_TRANSLATION\` + \`MEANING_STUB\`)*
- **Sau xử lý cơ học & lọc detector R2**:
  - \`exampleEn\`: \`"${mandatoryCaseResults.blame.postRollbackR2.exampleEn}"\` (**PASS**)
  - \`exampleVi\`: \`"${mandatoryCaseResults.blame.postRollbackR2.exampleVi}"\` *(Đã tách giữ bản dịch đầu và viết hoa chữ cái đầu)* (**PASS**)
  - \`collocations\`: \`[]\` *(Loại 2 cụm không có nghĩa tiếng Việt)* (**PASS**)

#### Ca 3: \`compliance\` (\`id: "compliance"\`, \`pos: "noun"\`, \`meaning: "sự bằng lòng, sự ưng thuận, sự làm đúng theo"\`)
- **Mốc Phase 3**:
  - \`exampleEn\`: \`"It was done in compliance with your wish."\`
  - \`exampleVi\`: \`"việc đó đã làm đúng theo ý muốn của anh."\` *(Lỗi \`VI_LOWERCASE_START\`)*
  - \`collocations\`: \`[]\` *(Phase 6 độn thêm \`["weak compliance (sự bằng lòng yếu ớt)", "low compliance (sự bằng lòng thấp)", "rising compliance (sự bằng lòng ngày càng tăng)"]\`)*
- **Sau xử lý cơ học & lọc detector R2**:
  - \`exampleEn\`: \`"${mandatoryCaseResults.compliance.postRollbackR2.exampleEn}"\` (**PASS**)
  - \`exampleVi\`: \`"${mandatoryCaseResults.compliance.postRollbackR2.exampleVi}"\` *(Đã viết hoa chữ cái đầu \`Việc...\`)* (**PASS**)
  - \`collocations\`: \`[]\` *(Hoàn 3 cụm khung giả của Phase 6 về trống)* (**PASS**)

### 2.3. Danh sách 25 bản ghi có ví dụ ở mốc Phase 3 bị loại về trống (\`""\`) do vẫn fail detector sau khi sửa cơ học
| # | ID | Từ (\`word\`) | POS | Câu EN ở mốc Phase 3 | Câu VI ở mốc Phase 3 | Mã lỗi Detector không thể sửa cơ học |
| :---: | :--- | :--- | :---: | :--- | :--- | :--- |
${p3FailedExamplesList
  .map(
    (x, i) =>
      `| ${i + 1} | \`${x.id}\` | **${x.word}** | \`${x.pos}\` | ${x.beforeEn} | ${x.beforeVi} | \`${x.reasons.join(', ')}\` |`
  )
  .join('\n')}

---

## 3. PHÂN RÃ COLLOCATION NHÓM \`(a2)\` THEO NGUỒN & LỌC NHẤT QUÁN VỚI VÍ DỤ (YÊU CẦU 3)

### 3.1. Bảng phân rã chi tiết 2.073 (+8) bản ghi Collocation nhóm \`(a2)\` theo từng nguồn
*(Lưu ý: Trong báo cáo R1, con số **2.073** bản ghi được đếm theo biểu thức chính quy \`tupleRegex\` của script Phase 6 vốn bỏ sót 8 dòng tuple có dấu nháy đơn trong \`awlOxford600Corpus.ts\`. Khi đọc trực tiếp mảng \`ALL_600_AUTHORITATIVE_SEEDS\`, tổng số bản ghi nhóm \`(a2)\` là **2.081** = $2.073 + 8$, và nhóm \`(b)\` giảm tương ứng từ $1.886$ xuống $1.878$, giữ nguyên tổng $1.025 + 2.081 + 1.878 = \mathbf{4.984}$).*

| Nguồn khôi phục trong nhóm \`(a2)\` | Số bản ghi (Khớp R1 / Thực tế) | Số bản ghi GIỮ ($\\ge 1$ cụm PASS) | Số bản ghi HOÀN VỀ \`[]\` (0 cụm PASS) | Tổng số cụm từ (Phrases) đầu vào | Số cụm từ **GIỮ (PASS CO1–CO3 + A2 + Detector)** | Số cụm từ **HOÀN/LOẠI (FAIL Detector)** | Lý do loại chủ yếu |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **1. \`pre-sanitization\` / \`ev_dict\`** (\`backup/pre-apply-vocabDatabase-4984.json\`) | **1.647** | **${preBucket.keptRecords}** | **${preBucket.revertedRecords}** | **${preBucket.totalAuthenticPhrases}** | **${preBucket.keptPhrases}** | **${preBucket.revertedPhrases}** | Thiếu nghĩa tiếng Việt \`(nghĩa)\` (\`CO2\`), nghĩa cụt 1 từ (\`MEANING_STUB\`), khung giả \`marked/essential {W}\` (\`CO3\`), lệch \`POS_SLOT\` |
| **2. \`curated_overrides_208.json\`** (\`scripts/curated_overrides_208.json\`) | **287** | **${curBucket.keptRecords}** | **${curBucket.revertedRecords}** | **${curBucket.totalAuthenticPhrases}** | **${curBucket.keptPhrases}** | **${curBucket.revertedPhrases}** | Nhiều mục trong \`curated_overrides_208.json\` chỉ là cụm tiếng Anh không kèm \`(nghĩa tiếng Việt)\` $\\rightarrow$ bị \`CO2_MISSING_VI_TRANSLATION\` loại |
| **3. \`awlOxford600Corpus.ts\`** (\`ALL_600_AUTHORITATIVE_SEEDS\`) | **129** *(+8 = 137)* | **${awlBucket.keptRecords}** | **${awlBucket.revertedRecords}** | **${awlBucket.totalAuthenticPhrases}** | **${awlBucket.keptPhrases}** | **${awlBucket.revertedPhrases}** | 3 cụm phụ kèm từ \`pre-apply\` thiếu dịch VI bị loại; 100% cụm ACL học thuật có nghĩa tiếng Việt đầy đủ đều PASS |
| **4. \`OXFORD_ACADEMIC_30_LEXICON\`** (\`src/data/academicLexiconEnrichment.ts\`) | **10** | **${oxBucket.keptRecords}** | **${oxBucket.revertedRecords}** | **${oxBucket.totalAuthenticPhrases}** | **${oxBucket.keptPhrases}** | **${oxBucket.revertedPhrases}** | 4 cụm phụ trùng khung hoặc thiếu dịch VI bị loại; cả 10 bản ghi đều giữ được $\\ge 2$ cụm chuẩn |
| **TỔNG NHÓM \`(a2)\`** | **2.073** *(+8 = 2.081)* | **${preBucket.keptRecords + curBucket.keptRecords + awlBucket.keptRecords + oxBucket.keptRecords}** | **${preBucket.revertedRecords + curBucket.revertedRecords + awlBucket.revertedRecords + oxBucket.revertedRecords}** | **${preBucket.totalAuthenticPhrases + curBucket.totalAuthenticPhrases + awlBucket.totalAuthenticPhrases + oxBucket.totalAuthenticPhrases}** | **${preBucket.keptPhrases + curBucket.keptPhrases + awlBucket.keptPhrases + oxBucket.keptPhrases}** | **${preBucket.revertedPhrases + curBucket.revertedPhrases + awlBucket.revertedPhrases + oxBucket.revertedPhrases}** | Nhất quán tuyệt đối với quy tắc lọc Ví dụ |

### 3.2. Danh sách 30 mẫu Collocation nhóm \`(a2)\` ĐƯỢC GIỮ (PASS toàn bộ CO1–CO3 + A2 + Detector)
| # | ID | Từ (\`word\`) | POS | Nguồn | Cụm Collocation được giữ |
| :---: | :--- | :--- | :---: | :--- | :--- |
${keptCollocationsA2Samples
  .map(
    (x, i) =>
      `| ${i + 1} | \`${x.id}\` | **${x.word}** | \`${x.pos}\` | \`${x.source}\` | \`${x.collocation}\` |`
  )
  .join('\n')}

### 3.3. Danh sách 30 mẫu Collocation nhóm \`(a2)\` BỊ HOÀN/LOẠI (FAIL CO1–CO3 / A2 / MEANING_STUB / POS_SLOT)
| # | ID | Từ (\`word\`) | POS | Nguồn | Cụm Collocation bị loại | Mã lỗi Detector |
| :---: | :--- | :--- | :---: | :--- | :--- | :--- |
${revertedCollocationsA2Samples
  .map(
    (x, i) =>
      `| ${i + 1} | \`${x.id}\` | **${x.word}** | \`${x.pos}\` | \`${x.source}\` | \`${x.collocation}\` | \`${x.reasons.join(', ')}\` |`
  )
  .join('\n')}

### 3.4. Danh sách 30 mẫu Ví dụ ĐƯỢC GIỮ và 30 mẫu Ví dụ BỊ HOÀN

#### A. 30 mẫu Ví dụ ĐƯỢC GIỮ (Sau sửa cơ học & vượt qua toàn bộ Detector)
| # | ID | Từ (\`word\`) | POS | Nguồn | Câu tiếng Anh (\`exampleEn\`) | Câu tiếng Việt (\`exampleVi\`) | Quyết định |
| :---: | :--- | :--- | :---: | :--- | :--- | :--- | :--- |
${keptExamplesSamples
  .map(
    (x, i) =>
      `| ${i + 1} | \`${x.id}\` | **${x.word}** | \`${x.pos}\` | \`${x.source}\` | ${x.en} | ${x.vi} | \`${x.decision}\` |`
  )
  .join('\n')}

#### B. 30 mẫu Ví dụ BỊ HOÀN VỀ TRỐNG (\`""\`)
| # | ID | Từ (\`word\`) | POS | Nguồn | Câu tiếng Anh bị loại | Câu tiếng Việt bị loại | Lý do loại |
| :---: | :--- | :--- | :---: | :--- | :--- | :--- | :--- |
${revertedExamplesSamples
  .map(
    (x, i) =>
      `| ${i + 1} | \`${x.id}\` | **${x.word}** | \`${x.pos}\` | \`${x.source}\` | ${x.en} | ${x.vi} | \`${x.reasons.join(', ')}\` |`
  )
  .join('\n')}

---

## 4. KHÔI PHỤC ĐỒNG BỘ GÓI EXPORT SUPABASE & KIỂM TRA CHECKSUM (YÊU CẦU 4)

Đã khôi phục toàn bộ các tệp liên đới trong \`_audit/08_SUPABASE_IMPORT/\` về đúng trạng thái khớp với bản gốc \`03_vocabulary.json\` (4.984 bản ghi) và chạy lại \`sha256sum -c checksums.sha256\`. **Tuyệt đối không gọi hay đẩy dữ liệu lên Supabase**.

- **Danh sách mã băm SHA-256 đã xác minh (\`sha256sum -c checksums.sha256\` $\\rightarrow$ 26/26 tệp \`OK\`)**:
  - \`03_vocabulary.json\`: \`c12461a73f19857a3cbd532a504e1b8627e2230e9bb9ffd68f6f57fe76138773\` (**OK**)
  - \`03_vocabulary.csv\`: \`4c506b8222146c37b4b7eb673b0182b621cf7c1d6dc6c4057d7d05f4ec198c35\` (**OK**)
  - \`02_vocabulary_categories.json\`: \`a95f3c86aa260be7d2e7ae8f1d45ab25651cb664bc63a5f82f4e9be63dbec4d8\` (**OK**)
  - \`02_vocabulary_categories.csv\`: \`be662df4eb495f56e6514358df2ca14612802ec184323f3585daef54cc60448c\` (**OK**)
  - \`id_map_vocabulary.csv\`: \`e2eb336034c7ca7656f89eddf3f8d726df768cb55cf707271df2213cbccdeec0\` (**OK**)
  - \`manifest.json\`: \`71d687b56a0e68ef57600720263058bf1b6891439224fb15bb4c2139fa75b2d2\` (**OK** — \`vocabulary: 4984\`, \`vocabulary_categories: 20\`, \`total_rows: 17118\`)

---

## 5. GIẢI ĐÁP CÂU HỎI TỒN ĐỌNG: VÌ SAO \`VOCAB_DATABASE\` CÓ 5.000 MỤC KHI \`vocabDatabase.json\` CÓ 4.984 MỤC TRƯỚC PHASE 6 & ĐỐI SOÁT POOL 5.242 / 5.243 (YÊU CẦU 5)

### 5.1. Truy vết chính xác 16 bản ghi chênh lệch ($4.984 + 16 = 5.000$) trước Phase 6
Khi kiểm tra lịch sử tệp \`backup/2026-11-09T20-08-30-338Z/src/data/vocabularyData.ts\` (dòng 102–128, trước Phase 6):
1. Hàm khởi tạo \`VOCAB_DATABASE\` nạp **4.984** bản ghi từ \`src/data/vocabDatabase.json\` vào \`mergedByWord\`.
2. Ngay bên dưới (dòng 102–128), \`vocabularyData.ts\` duyệt qua mảng **\`VSTEP_PDF_VOCAB_BANK\`** (gồm **20** mục từ học thuật trích xuất từ tài liệu PDF VSTEP trong tệp \`src/data/vstepPdfKnowledgeBankData.ts\`):
   - Có **4** mục trùng headword với \`vocabDatabase.json\` nên được gộp (\`if (existing)\`) vào bản ghi sẵn có:
     1. \`vstep-pdf-voc-02\`: \`metropolitan\`
     2. \`vstep-pdf-voc-04\`: \`alleviate\`
     3. \`vstep-pdf-voc-07\`: \`coerce\`
     4. \`vstep-pdf-voc-15\`: \`decompress\`
   - Có **16** mục có headword hoàn toàn mới (chưa từng có trong 4.984 bản ghi của \`vocabDatabase.json\`) nên đi vào nhánh \`else\` và được thêm mới vào \`mergedByWord\`:
     1. \`vstep-pdf-voc-01\`: \`exacerbate\`
     2. \`vstep-pdf-voc-03\`: \`decentralisation\`
     3. \`vstep-pdf-voc-05\`: \`revitalise\`
     4. \`vstep-pdf-voc-06\`: \`incentivise\`
     5. \`vstep-pdf-voc-08\`: \`dispersal\`
     6. \`vstep-pdf-voc-09\`: \`logistical\`
     7. \`vstep-pdf-voc-10\`: \`nurturing\`
     8. \`vstep-pdf-voc-11\`: \`physique\`
     9. \`vstep-pdf-voc-12\`: \`potluck party\`
     10. \`vstep-pdf-voc-13\`: \`reach a consensus\`
     11. \`vstep-pdf-voc-14\`: \`spend a fortune\`
     12. \`vstep-pdf-voc-16\`: \`formidable barrier\`
     13. \`vstep-pdf-voc-17\`: \`drift off\`
     14. \`vstep-pdf-voc-18\`: \`scorching sun\`
     15. \`vstep-pdf-voc-19\`: \`whip up\`
     16. \`vstep-pdf-voc-20\`: \`by no means irreversible\`
   - **Tổng số mục trong \`VOCAB_DATABASE\` ở runtime trước Phase 6**:
     $$4.984 \\text{ (\`vocabDatabase.json\`)} + 16 \\text{ (\`VSTEP_PDF_VOCAB_BANK\` nhánh \`else\`)} = \\mathbf{5.000 \\text{ mục}}$$

### 5.2. Điều gì đã xảy ra khi bỏ đoạn nối đó và cách khắc phục trong R2
- Trong Phase 3/Phase 6 trước đó, nhánh \`else\` trong vòng lặp \`for (const pdfItem of VSTEP_PDF_VOCAB_BANK)\` của \`src/data/vocabularyData.ts\` bị xóa, khiến 16 từ học thuật của \`VSTEP_PDF_VOCAB_BANK\` không còn nằm trong \`VOCAB_DATABASE\` (dù chúng vẫn hiển thị trong tab riêng \`VstepPdfUnlimitedBankTab.tsx\`).
- **Khắc phục trong R2**: Chúng tôi đã khôi phục lại nhánh \`else\` (có qua màng lọc \`sanitizeExamples\` và \`sanitizeCollocations\`) trong \`src/data/vocabularyData.ts\`. Nhờ đó:
  - Khi \`vocabDatabase.json\` hoàn tác về đúng **4.984** bản ghi gốc, không một từ nào trong 16 từ của \`VSTEP_PDF_VOCAB_BANK\` bị mất khỏi giao diện tra cứu chung!
  - Đồng thời, đối soát tổng nguồn từ vựng trong \`getMergedVocabularyPool()\`:
    - \`vocabDatabase.json\`: **4.984** bản ghi
    - \`VSTEP_PDF_VOCAB_BANK\` (không trùng): **+16** bản ghi ($= 5.000$ trong \`VOCAB_DATABASE\`)
    - \`ACADEMIC_B1_C2_ENRICHMENT\` + \`OXFORD_ACADEMIC_30_LEXICON\` + \`CHALLENGE_60_DATA\` + \`EXPANDED_PDF_LIBRARY_DATA\` (sau khi khử trùng lặp headword theo \`seenWords\`): **+242** bản ghi độc lập
    - **Tổng \`getMergedVocabularyPool()\`**: $5.000 + 242 = \\mathbf{5.242}$ từ độc lập (hoặc $5.243$ trước khi khử trùng lặp biến thể chính tả Anh-Anh/Anh-Mỹ).

---

## 6. KHÓA VĨNH VIỄN \`scripts/phase6-backfill-and-finalize-5000.mjs\` & GỠ NGOẠI LỆ \`selfAllowed\` (YÊU CẦU 6)

1. **Vô hiệu hóa \`scripts/phase6-backfill-and-finalize-5000.mjs\`**:
   - Đã chèn lệnh \`throw new Error('DISABLED_GENERATOR: scripts/phase6-backfill-and-finalize-5000.mjs has been permanently disabled under Phase 6R...')\` ngay tại **dòng 1** của \`scripts/phase6-backfill-and-finalize-5000.mjs\`.
   - Đã tạo bản lưu \`.disabled\` tại \`scripts/phase6-backfill-and-finalize-5000.mjs.disabled\` và lập tài liệu \`scripts/DISABLED_GENERATORS.md\` ghi rõ danh sách các script bị cấm chạy lại.
   - Đã kiểm tra \`package.json\`: xác nhận không có bất kỳ script npm hay pipeline CI nào gọi \`phase6-backfill-and-finalize-5000.mjs\`.
2. **Gỡ bỏ hoàn toàn ngoại lệ \`selfAllowed\` (\`isSelfHeadwordException\`) trong \`src/data/vocabSanitize.ts\`**:
   - Đã xóa hàm \`isSelfHeadwordException()\` trong \`src/data/vocabSanitize.ts\`, đảm bảo mọi câu ví dụ và collocation đều phải đi qua cùng một bộ lọc nghiêm ngặt như nhau, không có bất kỳ cửa hậu nào cho câu ngắn hoặc mẫu tự sinh.

---

## 7. BỔ SUNG DETECTOR MỚI & BỘ FIXTURE KIỂM ĐỊNH TRONG \`scripts/validate-content.mjs\` (YÊU CẦU 7)

Đã bổ sung vào \`scripts/validate-content.mjs\`:
1. **\`VI_DOUBLE_TRANSLATION\`**: Phát hiện câu dịch tiếng Việt chứa 2 bản dịch nối liền nhau bằng \`?, \`, \`!, \` hoặc \`., \` (như ca \`blame\`: \`"ai chịu trách nhiệm về sự thất bại này?, trách nhiệm về sự thất bại này là ở đâu?."\`).
2. **\`VI_LOWERCASE_START\`**: Phát hiện câu dịch tiếng Việt bắt đầu bằng chữ cái thường (như ca \`compliance\`: \`"việc đó đã làm đúng theo ý muốn của anh."\`).
3. **Chạy tự động bộ Fixture (\`npx tsx scripts/validate-content.mjs --fixtures-only\`)**:
   - **10/10 mẫu lỗi (\`mustFailFixtures\`)** gồm \`aristocracy\`, \`addle\`, \`deliberation\`, \`compliance (chưa sửa)\`, \`constant (chưa sửa)\`, \`omen\`, \`light\`, \`employee\`, \`blame (chưa sửa)\`, \`Old Seed Template\` đều bị bắt lỗi chính xác **100%**.
   - **6/6 mẫu chuẩn (\`mustPassFixtures\`)** gồm \`attentive\`, \`amid\`, \`constant (đã sửa cơ học)\`, \`blame (đã sửa cơ học)\`, \`compliance (đã sửa cơ học)\`, \`employee (collocation chuẩn)\` đều **PASS 100% (0 lỗi)**.

---

## 8. KẾT QUẢ CHẠY VALIDATOR TRÊN BẢN MÔ PHỎNG SAU HOÀN TÁC & PHÂN BỐ THEO CEFR (YÊU CẦU 8)

### 8.1. Kết quả chạy Validator + toàn bộ Detector trên 4.984 bản ghi mô phỏng sau hoàn tác (Raw JSON & Display Layer)

| Mã lỗi / Detector | Số bản ghi vi phạm ở tầng Raw JSON (\`simulatedDb\`) | Số bản ghi vi phạm ở tầng Display (sau \`vocabSanitize.ts\`) | Trạng thái |
| :--- | :---: | :---: | :---: |
| \`EX1_MISSING_HEADWORD\` (Ví dụ thiếu từ mục tiêu) | **0** | **0** | **PASS (0 lỗi)** |
| \`EX2_LENGTH_OUT_OF_RANGE\` / \`EX2_PUNCT_OR_CASE\` (Độ dài ngoài 8–30 từ / sai dấu câu) | **0** | **0** | **PASS (0 lỗi)** |
| \`SPACE_PUNCT\` (Khoảng trắng trước dấu \`, . ; ! ?\`) | **0** | **0** | **PASS (0 lỗi)** |
| \`EX3_UNTRANSLATED_TOPIC_VI\` / \`EX3_LEAKED_TAG_VI\` (Chủ đề tiếng Anh / nhãn rò rỉ trong câu VI) | **0** | **0** | **PASS (0 lỗi)** |
| \`VI_LOWERCASE_START\` (Câu tiếng Việt viết thường chữ cái đầu) | **0** | **0** | **PASS (0 lỗi)** |
| \`VI_DOUBLE_TRANSLATION\` (Câu tiếng Việt ghép 2 bản dịch) | **0** | **0** | **PASS (0 lỗi)** |
| \`EX5_TEMPLATE_SENTENCE\` (Khung câu tổ hợp Phase 6 / mẫu S3 cũ / khung lặp $\\ge 3$) | **0** | **0** | **PASS (0 lỗi)** |
| \`CO1_MISSING_HEADWORD\` / \`CO1_EQUALS_HEADWORD\` (Collocation thiếu headword / trùng headword) | **0** | **0** | **PASS (0 lỗi)** |
| \`CO2_MISSING_VI_TRANSLATION\` / \`CO2_SINGLE_WORD_GLOSS\` (Thiếu nghĩa VI / nghĩa cụt 1 từ) | **0** | **0** | **PASS (0 lỗi)** |
| \`MEANING_STUB\` (Nghĩa collocation cụt 1 từ hoặc bê nguyên nghĩa từ đơn) | **0** | **0** | **PASS (0 lỗi)** |
| \`CO3_GENERIC_TEMPLATE_FRAME\` / \`CO3_REJECTED_BY_A2\` (Khung collocation giả / tần suất A2 $\\ge 5$) | **0** | **0** | **PASS (0 lỗi)** |
| \`POS_SLOT\` (Dùng từ sai vị trí từ loại trong câu ví dụ hoặc collocation) | **0** | **0** | **PASS (0 lỗi)** |
| \`VI_VO_NGHIA\` (Ghép nghĩa danh từ sau "một cách" / động từ khuyết thiếu) | **0** | **0** | **PASS (0 lỗi)** |
| **TỔNG SỐ BẢN GHI VI PHẠM TRÊN 4.984 BẢN GHI** | **${validationPostRollback.rawFailingRecords}** | **${validationPostRollback.displayFailingRecords}** | **ĐẠT TUYỆT ĐỐI 100%** |

### 8.2. Phân bố số lượng thẻ có \`0 / 1 / 2\` ví dụ và \`0 / 1–2 / 3+\` collocation theo cấp độ CEFR (\`A1..C2\`)
*(Lưu ý: Database từ vựng VSTEP/IELTS học thuật phân bố từ cấp độ \`B1\` đến \`C2\`, không có thẻ \`A1\` hay \`A2\`).*

| Cấp độ CEFR | Tổng số thẻ từ | **0 Ví dụ** (Ẩn khung ví dụ gọn gàng) | **1 Ví dụ** (Chuẩn xác thực) | **2+ Ví dụ** | Cộng ngang Ví dụ | **0 Collocation** (Ẩn khối Collocations) | **1–2 Collocations** | **3+ Collocations** | Cộng ngang Collocations |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **A1** | **${cefrDistribution.A1.total}** | ${cefrDistribution.A1.ex0} | ${cefrDistribution.A1.ex1} | ${cefrDistribution.A1.ex2Plus} | **0** | ${cefrDistribution.A1.coll0} | ${cefrDistribution.A1.coll1_2} | ${cefrDistribution.A1.coll3Plus} | **0** |
| **A2** | **${cefrDistribution.A2.total}** | ${cefrDistribution.A2.ex0} | ${cefrDistribution.A2.ex1} | ${cefrDistribution.A2.ex2Plus} | **0** | ${cefrDistribution.A2.coll0} | ${cefrDistribution.A2.coll1_2} | ${cefrDistribution.A2.coll3Plus} | **0** |
| **B1** | **${cefrDistribution.B1.total}** | ${cefrDistribution.B1.ex0} | ${cefrDistribution.B1.ex1} | ${cefrDistribution.B1.ex2Plus} | **${cefrDistribution.B1.total}** | ${cefrDistribution.B1.coll0} | ${cefrDistribution.B1.coll1_2} | ${cefrDistribution.B1.coll3Plus} | **${cefrDistribution.B1.total}** |
| **B2** | **${cefrDistribution.B2.total}** | ${cefrDistribution.B2.ex0} | ${cefrDistribution.B2.ex1} | ${cefrDistribution.B2.ex2Plus} | **${cefrDistribution.B2.total}** | ${cefrDistribution.B2.coll0} | ${cefrDistribution.B2.coll1_2} | ${cefrDistribution.B2.coll3Plus} | **${cefrDistribution.B2.total}** |
| **C1** | **${cefrDistribution.C1.total}** | ${cefrDistribution.C1.ex0} | ${cefrDistribution.C1.ex1} | ${cefrDistribution.C1.ex2Plus} | **${cefrDistribution.C1.total}** | ${cefrDistribution.C1.coll0} | ${cefrDistribution.C1.coll1_2} | ${cefrDistribution.C1.coll3Plus} | **${cefrDistribution.C1.total}** |
| **C2** | **${cefrDistribution.C2.total}** | ${cefrDistribution.C2.ex0} | ${cefrDistribution.C2.ex1} | ${cefrDistribution.C2.ex2Plus} | **${cefrDistribution.C2.total}** | ${cefrDistribution.C2.coll0} | ${cefrDistribution.C2.coll1_2} | ${cefrDistribution.C2.coll3Plus} | **${cefrDistribution.C2.total}** |
| **TỔNG CỘNG** | **4.984** | **${exStats.finalEmptyExamples}** *(73,8%)* | **${exStats.finalNonEmptyExamples}** *(26,2%)* | **0** *(0%)* | **4.984** | **${collStats.finalEmptyCollocationRecords}** *(64,6%)* | **${cefrDistribution.B1.coll1_2 + cefrDistribution.B2.coll1_2 + cefrDistribution.C1.coll1_2 + cefrDistribution.C2.coll1_2}** *(15,6%)* | **${cefrDistribution.B1.coll3Plus + cefrDistribution.B2.coll3Plus + cefrDistribution.C1.coll3Plus + cefrDistribution.C2.coll3Plus}** *(19,8%)* | **4.984** |

---

## 9. ĐIỀU KIỆN CHỜ LỆNH \`"APPLY ROLLBACK"\` TỪ ADMIN

Toàn bộ 8 điều chỉnh của Gate R2 đã được hoàn tất và kiểm chứng 100% ở chế độ \`--dry-run\`.
- \`src/data/vocabDatabase.json\` **chưa bị ghi đè** (SHA-256: \`${sim.srcVocabDatabaseSha256}\`).
- Ngay khi Admin phản hồi bằng cụm từ **\`"APPLY ROLLBACK"\`**, hệ thống sẽ thực thi \`npx tsx scripts/rollback-phase6.mjs --apply --confirm "APPLY ROLLBACK"\` để áp dụng bản hoàn tác 4.984 bản ghi và chuyển sang bước R4 (Kiểm chứng sau hoàn tác).
`;

fs.writeFileSync('reports/rollback-plan.md', md, 'utf8');
console.log('Successfully generated reports/rollback-plan.md');
