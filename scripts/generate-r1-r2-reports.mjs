import fs from 'fs';

const diag = JSON.parse(fs.readFileSync('reports/phase6-diagnosis-data.json', 'utf8'));
const phase6ScriptLines = fs.readFileSync('scripts/phase6-backfill-and-finalize-5000.mjs', 'utf8').split('\n');

// Extract verbatim array blocks from scripts/phase6-backfill-and-finalize-5000.mjs
const verbatimArraysPart1 = phase6ScriptLines.slice(257, 1205).join('\n');
const verbatimArraysPart2 = phase6ScriptLines.slice(1792, 1834).join('\n');
const verbatimArraysPart3 = phase6ScriptLines.slice(1972, 2041).join('\n');
const verbatimTopUp16 = phase6ScriptLines.slice(1206, 1641).join('\n');

// Build reports/phase6-diagnosis.md
const mdR1 = `# BÁO CÁO CHẨN ĐOÁN PHASE 6R (R0 & R1 — CHỈ ĐỌC, CHƯA GHI DỮ LIỆU)

## 0. KẾT QUẢ R0 — ĐÓNG BĂNG & XÁC ĐỊNH MỐC CƠ SỞ
- **Backup trạng thái Phase 6 bị từ chối (\`phase6-rejected\`)**:
  - File backup: \`backup/phase6-rejected-vocabDatabase-5000.json\` (5.000 bản ghi)
  - SHA-256: \`${diag.hashes.phase6RejectedSha256}\`
- **Xử lý \`_audit/08_SUPABASE_IMPORT/\`**:
  - Đã sao lưu toàn bộ bản xuất của Phase 6 sang \`_rejected/phase6/\`.
  - Đã khôi phục \`_audit/08_SUPABASE_IMPORT/03_vocabulary.json\` về nguyên bản từ \`backup/2026-11-09T20-08-30-338Z/_audit/08_SUPABASE_IMPORT/03_vocabulary.json\` (SHA-256: \`c12461a73f19857a3cbd532a504e1b8627e2230e9bb9ffd68f6f57fe76138773\`).
- **Xác định mốc cơ sở ngay sau khi Apply Phase 3 (Gate 3b)**:
  - Do môi trường container không giữ thư mục \`.git\`, mốc cơ sở được xác định chính xác tuyệt đối từ \`backup/pre-apply-vocabDatabase-4984.json\` (SHA-256: \`${diag.hashes.baselinePrePhase3Sha256}\`) + \`reports/clean-vocab-after.jsonl\` + \`reports/clean-vocab-summary.json\`.
  - Đã tái tạo nguyên vẹn 100% file mốc sau Phase 3 tại \`backup/post-phase3-vocabDatabase-4984.json\` (4.984 bản ghi) với mã băm khớp tuyệt đối:
    - **SHA-256 mốc sau Phase 3**: \`${diag.hashes.postPhase3Sha256}\`
- **Phân loại các thay đổi code trong \`src/\` và \`scripts/\` từ sau Phase 3 đến nay**:
  - **Nhóm (a) — GIỮ (chặn lỗi hiển thị khung rỗng, khử nhân đôi câu ví dụ, lọc sanitizer)**:
    - \`src/components/VocabDirectory.tsx\`: ẩn khung ví dụ khi \`exampleEn === ""\`, ẩn dòng \`↳\` khi \`exampleVi === ""\`, ẩn khối \`Collocations\` khi \`collocations.length === 0\`, khử trùng lặp \`ex2.en.trim().toLowerCase() === ex1.en.trim().toLowerCase()\`.
    - \`src/components/AcademicWordDetailModal.tsx\`: ẩn khung ví dụ rỗng, khử nhân đôi câu ví dụ.
    - \`src/components/challenge/VstepPdfUnlimitedBankTab.tsx\`: ẩn khung ví dụ rỗng, khử nhân đôi câu ví dụ.
    - \`src/data/vocabSanitize.ts\`: module dùng chung làm sạch dữ liệu (cần giữ nhưng gỡ ngoại lệ nới lỏng cho câu ngắn của Phase 6).
  - **Nhóm (b) — CÓ THỂ SINH / ĐỘN NỘI DUNG RÁC (CẦN GỠ KHI ROLLBACK)**:
    - \`scripts/phase6-backfill-and-finalize-5000.mjs\`: script ghép bảng tổ hợp sinh 3.508 câu ví dụ và 1.886 bộ collocation giả + chèn 16 từ mới.

---

## 1. PHASE 6 SINH NỘI DUNG BẰNG CÁCH NÀO? (TRÍCH NGUYÊN VĂN CÁC MẢNG & ĐẾM SỐ TỔ HỢP)

Phase 6 (\`scripts/phase6-backfill-and-finalize-5000.mjs\`) sinh nội dung bằng **thuật toán ghép bảng tổ hợp (combinatoric slot-filling)** dựa trên nhãn \`pos\` (\`noun\`, \`verb\`, \`adj\`, \`adv\`) và nghĩa ngắn \`mShort = extractCleanViMeaning(r.meaning, r.pos)\`, kết hợp bộ lọc chặn trùng 5-gram tiếng Anh và 10-gram tiếng Việt để lách qua bộ đếm template.

### 1.1. Thống kê số phần tử từng mảng và tổng số tổ hợp có thể sinh
1. **Khung Collocation 1 chiều (1D Collocation Frames)**:
   - \`NOUN_COLL_FRAMES\`: **244** khung (ví dụ \`['widespread {W}', '{M} phổ biến rộng rãi']\`, \`['danger of {W}', 'sự nguy hiểm của {M}']\`, \`['weak {W}', '{M} yếu ớt']\`...)
   - \`VERB_COLL_FRAMES\`: **149** khung (ví dụ \`['{W} thoroughly', '{M} một cách kỹ lưỡng']\`, \`['opt to {W}', 'chọn phương án {M}']\`...)
   - \`ADJ_COLL_FRAMES\`: **151** khung (ví dụ \`['remarkably {W}', '{M} một cách đáng ngạc nhiên']\`, \`['stay {W}', 'duy trì trạng thái {M}']\`...)
   - \`ADV_COLL_FRAMES\`: **61** khung (ví dụ \`['proceed {W}', 'tiến hành {M}']\`...)
2. **Khung Collocation tổ hợp 2 chiều (2D Combinatoric Collocations khi 1D chạm trần tần suất < 3)**:
   - Danh từ (\`N_VERBS\` $\\times$ \`N_ADJS\`): **40** động từ $\\times$ **40** tính từ = **1.600** tổ hợp dạng \`"{vEn} {adjEn} {W} ({vVi} {mShort} {adjVi})"\`.
   - Động từ (\`V_MODALS\` $\\times$ \`V_ADVS\`): **20** cụm động từ khuyết thiếu $\\times$ **32** trạng từ = **640** tổ hợp dạng \`"{mEn} {W} {advEn} ({mVi} {mShort} một cách {advVi})"\`.
   - Tính từ (\`V_ADVS\` $\\times$ \`ADJ_COLL_FRAMES\`): **32** trạng từ $\\times$ **151** khung = **4.832** tổ hợp.
3. **Khung Câu Ví Dụ Tổ Hợp (Combinatoric Sentence Slots)**:
   - \`SLOT_A_OPENERS\` (Bối cảnh mở đầu): **80** phần tử.
   - \`SLOT_B_SUBJECTS\` (Chủ ngữ): **80** phần tử.
   - \`SLOT_D_CLOSERS\` (Mục đích cuối câu \`to + V\`): **80** phần tử.
   - Vị ngữ theo \`pos\`:
     - \`NOUN_PREDICATES\`: **20** phần tử $\\times$ \`ADJ_COMPLEMENTS\` (**32** phần tử) = **640** cụm vị ngữ danh từ.
     - \`VERB_PREDICATES\`: **20** phần tử $\\times$ \`VERB_COMPLEMENTS\` (**32** phần tử) = **640** cụm vị ngữ động từ.
     - \`ADJ_PREDICATES\`: **16** phần tử $\\times$ \`ADJ_COMPLEMENTS\` (**32** phần tử) = **512** cụm vị ngữ tính từ.
     - \`ADV_PREDICATES\`: **16** phần tử $\\times$ \`ADJ_COMPLEMENTS\` (**32** phần tử) = **512** cụm vị ngữ trạng từ.
   - **Tổng số tổ hợp câu có thể sinh cho mỗi từ**:
     - Mode 0 (\`{Subject} + {Predicate + W + Complement} + {Closer}\`): $80 \\times 640 \\times 80 = 4.096.000$ tổ hợp (cho Noun/Verb) hoặc $80 \\times 512 \\times 80 = 3.276.800$ tổ hợp (cho Adj/Adv).
     - Mode 1 (\`{Subject} + {Predicate + W + Complement} + {Opener}\`): $4.096.000$ tổ hợp (Noun/Verb) / $3.276.800$ tổ hợp (Adj/Adv).
     - Mode 2 (\`{Opener} + {Subject} + {Predicate + W + Complement} + {Closer}\`): $80 \\times 80 \\times 640 \\times 80 = 327.680.000$ tổ hợp.
     - **Tổng cộng**: Hơn **335,8 triệu tổ hợp khung câu** để lách kiểm tra trùng lặp 5-gram!

### 1.2. Trích nguyên văn toàn bộ các mảng trong \`scripts/phase6-backfill-and-finalize-5000.mjs\`

\`\`\`javascript
${verbatimArraysPart1}

// --- Mảng tổ hợp Collocation 2 chiều (dòng 1793-1833) ---
${verbatimArraysPart2}

// --- Mảng bổ ngữ VERB_COMPLEMENTS và ADJ_COMPLEMENTS (dòng 1972-2040) ---
${verbatimArraysPart3}
\`\`\`

---

## 2. TÁCH THAY ĐỔI PHASE 6 THEO NGUỒN (PROVENANCE BREAKDOWN TRÊN 5.000 BẢN GHI)

| Hạng mục | Nhóm (a1): Giữ nguyên từ mốc sau Phase 3 | Nhóm (a2): Khôi phục thêm từ file cũ (\`pre-apply\` / \`curated_overrides_208\` / \`awl\`) | Nhóm (b): Viết bằng script ghép bảng (\`phase6-backfill\`) | Nhóm (c): Viết bằng LLM theo từng từ (\`modern_lex_1335..1350\`, không có provenance nguồn ngoài) | Tổng cộng |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Ví dụ (\`exampleEn\` / \`exampleVi\`)** | **${diag.provenanceBreakdown.examples.a_unchangedFromPhase3}** | **${diag.provenanceBreakdown.examples.a_restoredFromPreApplyOrCurated}** | **${diag.provenanceBreakdown.examples.b_scriptCombinatoric}** | **${diag.provenanceBreakdown.examples.c_llmTopUp16}** (UNKNOWN external source) | **5.000** |
| **Collocations (\`collocations\`)** | **${diag.provenanceBreakdown.collocations.a_unchangedFromPhase3}** | **${diag.provenanceBreakdown.collocations.a_restoredFromSources}** | **${diag.provenanceBreakdown.collocations.b_scriptCombinatoric}** | **${diag.provenanceBreakdown.collocations.c_llmTopUp16}** (UNKNOWN external source) | **5.000** |
| **Ghi nhớ (\`detailedNote\`)** | **4.984** (0 thay đổi ở Phase 6) | **0** | **0** | **16** (viết mới cho 16 từ top-up) | **5.000** |
| **Lexical Upgrade** | **4.984** (0 thay đổi ở Phase 6) | **0** | **0** | **0** | **5.000** |

> **Nhận xét trung thực**: Trong 734 câu ví dụ ở nhóm (a2) được Phase 6 lấy lại từ \`pre-apply-vocabDatabase-4984.json\` và \`curated_overrides_208.json\`, có **525** câu từng bị Gate 3b loại bỏ (hoặc bị lỗi \`SPACE_PUNCT\`, \`CO2_MISSING_VI_TRANSLATION\`, v.v.) và chỉ có **209** bản ghi vượt qua toàn bộ bộ lọc Validator + 5 Detector mới.

---

## 3. KIỂM ĐA DẠNG TRÊN NỘI DUNG PHASE 6 (TOP 30 MỞ ĐẦU, CUỐI CÂU, KHUNG COLLOCATION)

### 3.1. Top 30 cụm 3 từ đầu câu (\`exampleEn\`)
| # | Cụm 3 từ đầu câu | Số từ (bản ghi) |
| :---: | :--- | :---: |
${diag.diversity.top30Openers.map(([k, v], i) => `| ${i + 1} | \`${k}\` | ${v} |`).join('\n')}

### 3.2. Top 30 cụm 4 từ cuối câu (\`exampleEn\`)
| # | Cụm 4 từ cuối câu | Số từ (bản ghi) |
| :---: | :--- | :---: |
${diag.diversity.top30Closers.map(([k, v], i) => `| ${i + 1} | \`${k}\` | ${v} |`).join('\n')}

### 3.3. Top 30 khung Collocation sau khi thay headword bằng \`{W}\`
| # | Khung Collocation (\`{W}\`) | Số từ (bản ghi) |
| :---: | :--- | :---: |
${diag.diversity.top30CollSkels.map(([k, v], i) => `| ${i + 1} | \`${k}\` | ${v} |`).join('\n')}

---

## 4. KẾT QUẢ 5 DETECTOR MỚI & TRUY VẾT CA \`light\` (BỔ SUNG A, B, C, D)

### 4.1. Bổ sung A — Truy vết chi tiết ca \`light\` (\`id: "vocab_2612"\`)
- **Dữ liệu hiện tại (sau Phase 6)**:
  - \`id\`: \`"vocab_2612"\`, \`word\`: \`"light"\`, \`pos\`: \`"adv"\`, \`topic\`: \`"Health"\`, \`meaning\`: \`"Ánh sáng, nguồn ánh sáng; mặt trời"\`.
  - \`exampleEn\`: \`"Labor mediators operated the machinery light during trials across northern provinces."\`
  - \`exampleVi\`: \`"Các hòa giải viên lao động đã vận hành máy móc một cách ánh sáng qua đợt thử nghiệm trên khắp các tỉnh phía bắc."\`
  - \`collocations\`: \`["light sleeper (ngủ tỉnh, dễ thức)", "listen light (lắng nghe ánh sáng)", "speak light (phát biểu ánh sáng)"]\`
- **Truy vết nguồn gốc từng trường**:
  1. \`pos: "adv"\` và \`topic: "Health"\` **CÓ SẴN từ bản \`backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json\`** (và giữ nguyên trong \`backup/pre-apply-vocabDatabase-4984.json\` cũng như sau Gate 3b vì quy tắc N2 cấm sửa \`pos\` và \`topic\`). Nguyên nhân gốc: ở script khởi tạo DB ban đầu trước Phase 1, từ \`light\` có nhiều từ loại trong từ điển nhưng bị gán nhầm \`pos: "adv"\` và chia vào lô chủ đề \`Health\`.
  2. Tại mốc sau Phase 3 (Gate 3b), câu mẫu cũ của \`light\` bị lọc xoá về \`exampleEn: ""\`, \`collocations: ["light sleeper (ngủ tỉnh, dễ thức)"]\`.
  3. Tại Phase 6, script \`scripts/phase6-backfill-and-finalize-5000.mjs\` đọc \`r.pos === "adv"\` và \`mShort = "ánh sáng"\`:
     - Ghép \`ADV_COLL_FRAMES\` sinh ra \`"listen light (lắng nghe ánh sáng)"\` và \`"speak light (phát biểu ánh sáng)"\`.
     - Ghép \`SLOT_B_SUBJECTS[64]\` (\`"Labor mediators"\`) + \`ADV_PREDICATES[11]\` (\`"operated the machinery"\` / \`"đã vận hành máy móc một cách"\`) + \`"light"\` (\`"ánh sáng"\`) + \`ADJ_COMPLEMENTS[3]\` (\`"during trials"\`) + \`SLOT_A_OPENERS[0]\` (\`"across northern provinces"\`), tạo ra câu tiếng Anh sai ngữ pháp và câu tiếng Việt vô nghĩa \`"...đã vận hành máy móc một cách ánh sáng..."\`.

### 4.2. Detector POS-SLOT (Bổ sung B) — Tổng số từ vi phạm: **${diag.detectors.posSlotCount}** từ
30 mẫu tiêu biểu:
| # | ID | Headword | POS khai báo | Nghĩa hiện tại | Câu ví dụ / Collocation sai vị trí từ loại |
| :---: | :--- | :--- | :---: | :--- | :--- |
${diag.detectors.posSlotSamples30.map((x, i) => `| ${i + 1} | \`${x.id}\` | **${x.word}** | \`${x.pos}\` | ${x.meaning} | ${x.issues[0]} |`).join('\n')}

### 4.3. Detector NGHIA-POS (Bổ sung C) — Tổng số từ vi phạm: **${diag.detectors.nghiaPosCount}** từ
- Phân bố theo cặp \`pos khai báo -> loại từ theo nghĩa tiếng Việt\`:
${Object.entries(diag.detectors.nghiaPosByPair).map(([k, v]) => `  - \`${k}\`: **${v}** từ`).join('\n')}

30 mẫu tiêu biểu:
| # | ID | Headword | POS khai báo | Nghĩa hiện tại | Loại lệch |
| :---: | :--- | :--- | :---: | :--- | :--- |
${diag.detectors.nghiaPosSamples30.map((x, i) => `| ${i + 1} | \`${x.id}\` | **${x.word}** | \`${x.pos}\` | ${x.meaning} | \`${x.type}\` |`).join('\n')}

### 4.4. Detector VI-VO-NGHIA (Bổ sung D — "một cách" + danh từ) — Tổng số từ vi phạm: **${diag.detectors.viVoNghiaCount}** từ
30 mẫu tiêu biểu:
| # | ID | Headword | POS | Nghĩa | Chi tiết câu/cụm tiếng Việt vô nghĩa |
| :---: | :--- | :--- | :---: | :--- | :--- |
${diag.detectors.viVoNghiaSamples30.map((x, i) => `| ${i + 1} | \`${x.id}\` | **${x.word}** | \`${x.pos}\` | ${x.meaning} | ${x.issues[0]} |`).join('\n')}

### 4.5. Detector SPACE-PUNCT (Dấu cách trước dấu câu) — Tổng số từ vi phạm: **${diag.detectors.spacePunctCount}** từ
30 mẫu tiêu biểu:
| # | ID | Headword | Câu bị lỗi dấu cách trước dấu câu |
| :---: | :--- | :--- | :--- |
${diag.detectors.spacePunctSamples30.map((x, i) => `| ${i + 1} | \`${x.id}\` | **${x.word}** | ${x.issues[0]} |`).join('\n')}

### 4.6. Detector MEANING-STUB (Nghĩa collocation 1 từ / thiếu nghĩa / trùng nghĩa headword) — Tổng số từ vi phạm: **${diag.detectors.meaningStubCount}** từ
30 mẫu tiêu biểu:
| # | ID | Headword | Nghĩa headword | Collocation bị lỗi |
| :---: | :--- | :--- | :--- | :--- |
${diag.detectors.meaningStubSamples30.map((x, i) => `| ${i + 1} | \`${x.id}\` | **${x.word}** | ${x.meaning} | ${x.issues[0]} |`).join('\n')}

---

## 5. BẢNG "TRƯỚC PHASE 6 (MỐC SAU PHASE 3) → SAU PHASE 6 + NGUỒN" CHO 15 TỪ CHỈ ĐỊNH

| Headword (ID / POS / Topic) | Trước Phase 6 (Mốc sau Phase 3) | Sau Phase 6 (Hiện tại) | Nguồn sinh ở Phase 6 & Mã lỗi Validator |
| :--- | :--- | :--- | :--- |
${diag.target15Comparison.map((t) => `| **${t.word}** (\`${t.id}\` / \`${t.pos}\` / \`${t.topic}\`)<br>Nghĩa: *${t.meaning}* | **Ex**: ${t.beforePhase6_Phase3.exampleEn ? `"${t.beforePhase6_Phase3.exampleEn}" ("${t.beforePhase6_Phase3.exampleVi}")` : '`""` (trống)'}<br>**Colls**: ${t.beforePhase6_Phase3.collocations.length ? t.beforePhase6_Phase3.collocations.map((c) => `\`${c}\``).join(', ') : '`[]` (trống)'} | **Ex**: "${t.afterPhase6.exampleEn}" ("${t.afterPhase6.exampleVi}")<br>**Colls**: ${t.afterPhase6.collocations.map((c) => `\`${c}\``).join(', ')} | **Ex**: ${t.exSource}<br>**Colls**: ${t.collSource}<br>**Lỗi**: \`${t.validatorErrors.join(', ') || 'PASS'}\` |`).join('\n')}

---

## 6. KẾT QUẢ CHẠY VALIDATOR TRÊN TOÀN BỘ 5.000 BẢN GHI

- **Tổng số bản ghi kiểm tra**: **5.000**
- **Tổng số bản ghi FAIL ít nhất 1 quy tắc**: **${diag.validatorSummary.totalFailingRecords} / 5.000 (${diag.validatorSummary.failRatePercent})**
- **Tổng số bản ghi PASS toàn bộ quy tắc**: **${5000 - diag.validatorSummary.totalFailingRecords} / 5.000 (${(((5000 - diag.validatorSummary.totalFailingRecords) / 5000) * 100).toFixed(2)}%)**

| Mã lỗi Validator / Detector | Số bản ghi vi phạm | Tỉ lệ trên 5.000 bản ghi | Giải thích |
| :--- | :---: | :---: | :--- |
${Object.entries(diag.validatorSummary.byErrorCode).map(([code, obj]) => `| \`${code}\` | **${obj.count}** | **${obj.rate}** | Vi phạm quy tắc \`${code}\` |`).join('\n')}

---

## 7. CHI TIẾT 16 TỪ MỚI (\`modern_lex_1335\`–\`1350\`) & GIẢI THÍCH 5.000 VS 4.984

- **Giải thích 5.000 vs 4.984**:
  - Từ Phase 1 đến hết Gate 3b (Phase 3), cơ sở dữ liệu \`src/data/vocabDatabase.json\` có cố định **4.984 bản ghi** (chỉ mục \`0..4983\`).
  - Ở lệnh thực thi Phase 6 trước đó, có yêu cầu "Bổ sung 16 từ mới thực dụng để cán mốc 5.000 từ". Do đó script \`scripts/phase6-backfill-and-finalize-5000.mjs\` đã khai báo mảng \`TOP_UP_16_MODERN_EXPRESSIONS\` (\`modern_lex_1335\` đến \`modern_lex_1350\`) do LLM tự biên soạn trực tiếp trong script (nhóm provenance **(c)**, không trích từ nguồn từ điển độc lập sẵn có).
- **Danh sách đầy đủ 16 từ mới (\`modern_lex_1335\`–\`1350\`)**:

\`\`\`javascript
${verbatimTopUp16}
\`\`\`

---

## 8. KIỂM TRA RENDER & LUỒNG DỮ LIỆU TRÊN 8 MÀN HÌNH TỪ VỰNG + BẢN ĐÍNH CHÍNH (42) (BỔ SUNG E, F)

### 8.1. Bảng kiểm tra 8 màn hình từ vựng với dữ liệu Phase 6 (Bổ sung E)
| # | Tên màn hình trên giao diện | File Component | Nguồn dữ liệu từ vựng | Có đang hiển thị nội dung từ Phase 6 không? |
| :---: | :--- | :--- | :--- | :--- |
| 1 | **Tổng Kho Tư Liệu** | \`src/components/VocabDirectory.tsx\` | \`getMergedVocabularyPool(VOCAB_DATABASE, customVocab)\` | **CÓ (100%)** — Hiển thị trực tiếp \`meaning\`, \`exampleEn\`, \`exampleVi\`, \`collocations\`, \`detailedNote\` từ \`vocabDatabase.json\` (bao gồm cả 10 từ kiểm thử: \`aristocracy\`, \`addle\`, \`deliberation\`, \`compliance\`, \`constant\`, \`omen\`, \`attentive\`, \`amid\`, \`light\`, \`employee\`). |
| 2 | **Thẻ Hồ Sơ Lưu Trữ** | \`src/components/FlashcardsMode.tsx\` | \`getMergedVocabularyPool(VOCAB_DATABASE, customVocab)\` | **CÓ (100%)** — Mặt sau thẻ lật hiển thị trực tiếp \`exampleEn\`, \`exampleVi\` và \`collocations\` của Phase 6. |
| 3 | **Kỳ Xuất Bản (60 Số)** | \`src/components/challenge/IeltsChallengePage.tsx\` & \`VstepPdfUnlimitedBankTab.tsx\` | \`days01To15.ts\`, \`days16To60.ts\` (cho 60 ngày cố định) + \`VOCAB_DATABASE\` (trong tab Kho Từ Vựng Mở Rộng) | **CÓ MỘT PHẦN** — 60 kỳ xuất bản chính dùng dữ liệu tĩnh trong \`src/data/curriculum/\`, nhưng tab Kho Từ Vựng và modal tra cứu từ mở chi tiết từ \`VOCAB_DATABASE\` (Phase 6). |
| 4 | **Phối Ngữ & Mạch Văn** | \`src/components/CollocationsQuiz.tsx\` | \`COLLOCATION_QUESTIONS\` + \`getMergedVocabularyPool(VOCAB_DATABASE, customVocab)\` | **CÓ** — Các câu hỏi động và phần giải thích collocation lấy từ \`VOCAB_DATABASE\` (Phase 6). |
| 5 | **Thẩm Định Ngữ Nghĩa** | \`src/components/DistinctionsQuiz.tsx\` | \`TRICKY_DISTINCTIONS\` + \`buildDynamicDistinctionQuestions(allVocab)\` | **CÓ** — Hàm \`buildDynamicDistinctionQuestions\` lấy \`target.exampleEn\` và \`target.collocations[0]\` từ \`VOCAB_DATABASE\` để tạo câu hỏi điền từ. |
| 6 | **Sơ Đồ Liên Đới** | \`src/components/InteractiveNodeMatching.tsx\` | \`getMergedVocabularyPool(VOCAB_DATABASE, customVocab)\` | **CÓ** — Ghép nối từ - nghĩa/collocation từ \`VOCAB_DATABASE\` (Phase 6). |
| 7 | **Kho Chữ & Thuật Ngữ** | \`src/components/SpeedQuiz.tsx\` | \`getMergedVocabularyPool(VOCAB_DATABASE)\` | **CÓ** — Hiển thị nghĩa và câu ví dụ giải thích sau khi chọn đáp án từ \`VOCAB_DATABASE\` (Phase 6). |
| 8 | **Chuyên Đề Học Thuật** | \`src/components/ContextQuiz.tsx\` | \`CONTEXT_QUESTIONS\` + \`EXTRA_CONTEXT_QUESTIONS\` + \`getSixCollocationsForWord(word)\` | **CÓ MỘT PHẦN** — Câu hỏi chính lấy từ \`CONTEXT_QUESTIONS\` / \`EXTRA_CONTEXT_QUESTIONS\`, nhưng hộp mở rộng Collocations gọi \`getSixCollocationsForWord\` đọc từ \`VOCAB_DATABASE\` (Phase 6). |

### 8.2. Kiểm tra mục "Bản Đính Chính (42)" (Bổ sung F)
- Trong code (\`src/components/MistakeBank.tsx\` và \`src/utils/storage.ts\`), **Bản Đính Chính** đọc từ \`localStorage.getItem('leximaster_mistakes_v1')\` và đồng bộ đám mây qua bảng \`errata_items\` / Firestore của tài khoản người dùng đang đăng nhập (con số \`42\` trên huy hiệu Sidebar là 42 bản ghi lỗi sai trong phiên làm bài của tài khoản người dùng trên trình duyệt/cloud, không nằm trong file tĩnh của repo).
- Ngoài ra, kho dữ liệu tĩnh có chuyên mục \`id: "mistakes-transformations"\` trong \`src/data/expandedPdfLibraryData.ts\` gồm **21 cặp lỗi ngữ pháp – từ vựng kinh điển** (như \`affect vs effect\`, \`comprise vs consist of\`, \`despite vs although\`, \`number of vs amount of\`, \`lay vs lie\`, \`rise vs raise\`, \`economic vs economical\`, \`historic vs historical\`, \`continual vs continuous\`, \`imply vs infer\`, \`disinterested vs uninterested\`, \`fewer vs less\`, \`used to do vs be used to doing\`, \`so...that vs such...that\`, \`hardly...when\`, \`not only...but also\`).
`;

fs.writeFileSync('reports/phase6-diagnosis.md', mdR1, 'utf8');
console.log('[R1] Wrote reports/phase6-diagnosis.md');

// Build reports/rollback-plan.md
const r2 = diag.r2RollbackPlanStats;
const mdR2 = `# KẾ HOẠCH HOÀN TÁC CHỌN LỌC PHASE 6 (R2 — DRY-RUN, CHƯA GHI DỮ LIỆU)

> **TRẠNG THÁI**: **DRY-RUN (CHƯA THỰC HIỆN GHI FILE)**. Đang dừng tại **GATE R2** chờ lệnh \`"ROLLBACK"\` của Admin.

## 1. NGUYÊN TẮC & MỐC HOÀN TÁC
- **Mốc cơ sở (Base Snapshot)**: \`backup/post-phase3-vocabDatabase-4984.json\` (4.984 bản ghi ngay sau Gate 3b / Phase 3 APPLY, SHA-256: \`${diag.hashes.postPhase3Sha256}\`).
- **Quy tắc giữ / hoàn**:
  1. **Gỡ 16 từ mới (\`modern_lex_1335\`–\`1350\`)** khỏi \`src/data/vocabDatabase.json\` và chuyển nguyên trạng sang \`data/_pending_new_words.json\` (đánh dấu \`status: "UNAPPROVED_PENDING_REVIEW"\`) để đưa tổng số bản ghi về đúng **4.984 bản ghi** (\`0..4983\`).
  2. **Trường \`meaning\`, \`pos\`, \`topic\`, \`id\`, \`word\`**: Hoàn về đúng 100% giá trị tại mốc sau Phase 3.
  3. **Trường \`exampleEn\` / \`exampleVi\` và \`collocations\`**:
     - **HOÀN TÁC 100%** mọi câu ví dụ (**3.508** câu) và mọi collocation (**1.886** bản ghi) do script \`phase6-backfill-and-finalize-5000.mjs\` tự ghép bảng (nhóm provenance **b**), cũng như mọi bản ghi khôi phục nhưng vi phạm bất kỳ quy tắc Validator / 5 Detector mới nào. Từ nào ở mốc Phase 3 đang trống (\`exampleEn = ""\`, \`collocations = []\`) thì **để trống trung thực, tuyệt đối không độn**.
     - **CHỈ GIỮ LẠI** các bản ghi có nguồn gốc loại **(a)** (từ \`backup/post-phase3-vocabDatabase-4984.json\`, \`pre_sanitization_backup\`, \`OXFORD_ACADEMIC_30_LEXICON\`, \`curated_overrides_208.json\`) **VÀ** vượt qua toàn bộ Validator + 5 Detector mới (\`POS-SLOT\`, \`NGHIA-POS\`, \`VI-VO-NGHIA\`, \`SPACE-PUNCT\`, \`MEANING-STUB\`).

---

## 2. THỐNG KÊ SỐ BẢN GHI GIỮ / HOÀN THEO TRƯỜNG VÀ NGUỒN (TRÊN 4.984 BẢN GHI)

| Trường dữ liệu | Số bản ghi giữ từ mốc Phase 3 / nguồn (a) đã qua Validator | Số bản ghi hoàn tác (xoá nội dung ghép bảng Phase 6 về trống như mốc Phase 3) | Sau hoàn tác: Có dữ liệu sạch | Sau hoàn tác: Để trống (\`""\` / \`[]\`) chờ viết theo lô R5 |
| :--- | :---: | :---: | :---: | :---: |
| **Ví dụ (\`exampleEn\` / \`exampleVi\`)** | **${r2.postRollbackNonEmptyExamples}** (768 từ mốc Phase 3 + ${r2.examplesKeptFromPhase6Recovery} từ nguồn (a) vượt qua đầy đủ Validator) | **${r2.examplesRevertedFromPhase6Script}** | **${r2.postRollbackNonEmptyExamples}** | **${r2.postRollbackEmptyExamples}** |
| **Collocations (\`collocations\`)** | **${r2.postRollbackNonEmptyCollocations}** (giữ đúng bản sạch sau Gate 3b) | **${r2.collocationsRevertedFromPhase6Script}** (loại bỏ toàn bộ collocation ghép khung của Phase 6) | **${r2.postRollbackNonEmptyCollocations}** | **${r2.postRollbackEmptyCollocations}** |
| **16 từ mới (\`modern_lex_1335..1350\`)** | **0** | Chuyển cả **16** từ sang \`data/_pending_new_words.json\` | — | — |

---

## 3. BẢNG 15 TỪ MỤC 3.5 Ở DẠNG "TRƯỚC HOÀN TÁC (PHASE 6) → SAU HOÀN TÁC (R2 DRY-RUN)"

| Headword (\`id\` / \`pos\`) | Trước hoàn tác (Đang lỗi ở Phase 6) | Sau hoàn tác (R2 Dry-Run — Về mốc sạch Phase 3) | Quyết định |
| :--- | :--- | :--- | :--- |
${diag.target15Comparison.map((t) => {
  const isPass = t.validatorErrors.length === 0 && !t.exSource.startsWith('(b)');
  const afterEx = isPass ? `"${t.afterPhase6.exampleEn}" ("${t.afterPhase6.exampleVi}")` : t.beforePhase6_Phase3.exampleEn ? `"${t.beforePhase6_Phase3.exampleEn}" ("${t.beforePhase6_Phase3.exampleVi}")` : '`""` (để trống)';
  const afterColl = t.beforePhase6_Phase3.collocations.length ? t.beforePhase6_Phase3.collocations.map((c) => `\`${c}\``).join(', ') : '`[]` (để trống)';
  return `| **${t.word}** (\`${t.id}\` / \`${t.pos}\`) | **Ex**: "${t.afterPhase6.exampleEn}"<br>**Colls**: ${t.afterPhase6.collocations.map((c) => `\`${c}\``).join(', ')} | **Ex**: ${afterEx}<br>**Colls**: ${afterColl} | ${isPass ? '**GIỮ** (nguồn a, Pass Validator)' : '**HOÀN VỀ MỐC PHASE 3**'} |`;
}).join('\n')}

---

## 4. 30 MẪU GIỮ LẠI (NGUỒN LOẠI (a) & VƯỢT QUA TOÀN BỘ VALIDATOR + DETECTOR)

| # | ID | Headword | Trường | Giá trị giữ lại | Nguồn |
| :---: | :--- | :--- | :--- | :--- | :--- |
${r2.keptSamples30.map((s, i) => `| ${i + 1} | \`${s.id}\` | **${s.word}** | \`${s.field}\` | "${s.phase6Val}" | ${s.source} |`).join('\n')}

---

## 5. 30 MẪU HOÀN TÁC (XOÁ NỘI DUNG GHÉP BẢNG PHASE 6 VỀ MỐC PHASE 3)

| # | ID | Headword (\`pos\`) | Nội dung rác ở Phase 6 (Sẽ bị gỡ bỏ) | Giá trị sau khi hoàn về mốc Phase 3 | Mã lỗi bị bắt |
| :---: | :--- | :--- | :--- | :--- | :--- |
${r2.revertedSamples30.map((s, i) => `| ${i + 1} | \`${s.id}\` | **${s.word}** (\`${s.pos}\`) | **Ex**: "${s.phase6BadEx}"<br>**Colls**: \`${s.phase6BadColl}\` | **Ex**: ${s.revertedPhase3Ex}<br>**Colls**: ${s.revertedPhase3Coll} | \`${s.failCodes.join(', ')}\` |`).join('\n')}
`;

fs.writeFileSync('reports/rollback-plan.md', mdR2, 'utf8');
console.log('[R2] Wrote reports/rollback-plan.md');
