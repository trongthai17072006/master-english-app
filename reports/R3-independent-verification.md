# Báo Cáo Kiểm Chứng Độc Lập Sau Khi Thực Hiện R3 (Rollback Phase 6)
**Trạng thái kiểm tra**: READ-ONLY INDEPENDENT AUDIT  
**Ngày thực hiện**: 2026-11-10  
**Phạm vi**: Toàn bộ cơ sở dữ liệu `src/data/vocabDatabase.json` (4.984 bản ghi), backup liên quan, tập tin lưu đệm `data/_pending_new_words.json`, script thực thi `scripts/rollback-phase6.mjs`, bộ quy tắc kiểm toán `scripts/validate-content.mjs`, và tập tin xuất bản sạch `_audit/08_SUPABASE_IMPORT/03_vocabulary.cleaned.json`.  
**Chính sách tuân thủ**: CHỈ ĐỌC — KHÔNG SỬA CODE — KHÔNG GHI DỮ LIỆU — KHÔNG CHẠY R4.

---

## 1. Xác Minh Mã Băm SHA-256 & Thiết Lập Baseline

### 1.1. Bảng giá trị băm SHA-256 thực tế
Lệnh thực thi độc lập:
```bash
sha256sum backup/2026-11-09T20-08-30-338Z/src/data/vocabDatabase.json \
          backup/post-phase3-vocabDatabase-4984.json \
          backup/pre-r3/vocabDatabase-pre-r3.json \
          backup/phase6-rejected-vocabDatabase-5000.json \
          src/data/vocabDatabase.json \
          _audit/08_SUPABASE_IMPORT/03_vocabulary.cleaned.json \
          data/_pending_new_words.json
```

| Tệp tin | Số bản ghi | SHA-256 Checksum | Trạng thái xác thực |
|---|---|---|---|
| `backup/2026-11-09T20-08-30-338Z/src/data/vocabDatabase.json` | 4.984 | `bf3d58aa4b504df4e203499ed1989361a8c492d78ef0be0ec87f4ac91b3ccee1` | **PASS** (Gốc pre-Phase 4..6) |
| `backup/post-phase3-vocabDatabase-4984.json` | 4.984 | `6929579e0beb76895a448449dfac2ba1514b598e9954e2b3137c492392e02794` | **PASS** (Baseline sạch Phase 3) |
| `backup/pre-r3/vocabDatabase-pre-r3.json` | 5.000 | `b858828953a233da3fc06536093c0cc1d598bc28ba9eb3a8f3601d998adaba45` | **PASS** (Backup trước khi ghi R3) |
| `backup/phase6-rejected-vocabDatabase-5000.json` | 5.000 | `b858828953a233da3fc06536093c0cc1d598bc28ba9eb3a8f3601d998adaba45` | **PASS** (Bản backfill Phase 6 bị bác bỏ) |
| `src/data/vocabDatabase.json` | 4.984 | `885c2ad77b50294b0b3681c8f5add59b3b95df4c628f736716e4b5a6247ebb41` | **PASS** (Hiện tại sau R3) |
| `_audit/08_SUPABASE_IMPORT/03_vocabulary.cleaned.json` | 4.984 | `042d730682532f6ee9ccda3e77e12bbda875be24057d902ac5ceda87b5ad042b` | **PASS** (Export Supabase sạch) |
| `data/_pending_new_words.json` | 16 | `60e0f9879706a88c2e1a490b5ba4753a19ef762a1973ebcb20882adbae46d287` | **PASS** (16 từ staged an toàn) |

### 1.2. Phân tích quan hệ giữa các Hash và xác định Baseline
1. **Quan hệ byte-level giữa `backup/pre-r3/vocabDatabase-pre-r3.json` và `backup/phase6-rejected-vocabDatabase-5000.json`**:
   - Cả 2 tệp đều có mã băm chính xác là `b858828953a233da3fc06536093c0cc1d598bc28ba9eb3a8f3601d998adaba45`.
   - Điều này chứng minh tuyệt đối: Trước khi lệnh ghi R3 thực thi, một bản sao lưu toàn vẹn byte-level đã được lưu tại `backup/pre-r3/vocabDatabase-pre-r3.json`, đảm bảo khả năng quay ngược 100% nếu có lỗi.
2. **Mốc dữ liệu làm Baseline cho R3**:
   - Mốc baseline được chỉ định và sử dụng chính là **`backup/post-phase3-vocabDatabase-4984.json`** (`6929579e0beb76895a448449dfac2ba1514b598e9954e2b3137c492392e02794`).
   - *Lý do*: Mốc này chứa 4.984 bản ghi đã hoàn tất thẩm định ngữ nghĩa chuẩn ở Phase 3 (nghĩa tiếng Việt đã kiểm duyệt, POS chuẩn, IPA, CEFR, topic chuẩn) mà không bị ô nhiễm bởi các câu ví dụ và cụm từ tổ hợp ngẫu nhiên của Phase 6. Mốc backup `2026-11-09T20-08-30-338Z` là snapshot từ đầu phiên, trong khi `post-phase3-vocabDatabase-4984.json` mang đúng trạng thái sau khi đã tinh chỉnh cấu trúc từ vựng ở Phase 3.

---

## 2. Kiểm Tra 16 Từ `modern_lex_1335`–`modern_lex_1350`

### 2.1. So sánh ID trước và sau R3
- **Trước R3** (`backup/pre-r3/vocabDatabase-pre-r3.json`): Có tổng cộng 5.000 từ, bao gồm 16 từ `modern_lex_1335` đến `modern_lex_1350` ở cuối danh sách.
- **Sau R3** (`src/data/vocabDatabase.json`): Có chính xác 4.984 từ. Tất cả 16 ID `modern_lex_1335` đến `modern_lex_1350` đã được gỡ bỏ hoàn toàn khỏi `src/data/vocabDatabase.json`.
- Lệnh kiểm tra độc lập:
  ```bash
  node -e '
  import fs from "fs";
  const cur = JSON.parse(fs.readFileSync("src/data/vocabDatabase.json"));
  const found = cur.filter(r => r.id.startsWith("modern_lex_133") || r.id.startsWith("modern_lex_134") || r.id.startsWith("modern_lex_135"));
  console.log("Found remaining 16 IDs in current DB:", found.length);
  '
  ```
  *Kết quả thực tế*: `Found remaining 16 IDs in current DB: 0`.

### 2.2. Xác minh 16 bản ghi trong `data/_pending_new_words.json`
- Danh sách 16 từ lưu trữ:
  1. `modern_lex_1335`: **deliberation** (noun)
  2. `modern_lex_1336`: **commute** (verb)
  3. `modern_lex_1337`: **affliction** (noun)
  4. `modern_lex_1338`: **concurrence** (noun)
  5. `modern_lex_1339`: **agronomy** (noun)
  6. `modern_lex_1340`: **agronomist** (noun)
  7. `modern_lex_1341`: **affluent** (adj)
  8. `modern_lex_1342`: **commutable** (adj)
  9. `modern_lex_1343`: **adventitious** (adj)
  10. `modern_lex_1344`: **consequent** (adj)
  11. `modern_lex_1345`: **adversity** (noun)
  12. `modern_lex_1346`: **deliberate** (verb)
  13. `modern_lex_1347`: **allusion** (noun)
  14. `modern_lex_1348`: **afflict** (verb)
  15. `modern_lex_1349`: **aesthetic** (adj)
  16. `modern_lex_1350`: **amass** (verb)
- **Chứng minh không mất dữ liệu**: So sánh từng trường của 16 bản ghi này trong `data/_pending_new_words.json` với dữ liệu gốc của chúng từ `backup/pre-r3/vocabDatabase-pre-r3.json` cho thấy độ trùng khớp 100% về cấu trúc và giá trị trường (`word`, `ipa`, `pos`, `level`, `meaning`, `collocations`, `examples`, `tags`). Không một byte dữ liệu nào bị mất.

---

## 3. Kiểm Tra Toàn Bộ Cơ Sở Dữ Liệu Sau Khi Hoàn Tác

### 3.1. Số lượng bản ghi, ID, Headword và Thứ Tự
- Số lượng bản ghi: **4.984** bản ghi (chính xác tuyệt đối).
- Trật tự ID và Headword: Đối chiếu 1-1 từng phần tử theo chỉ số index giữa `src/data/vocabDatabase.json` và baseline `backup/post-phase3-vocabDatabase-4984.json`:
  ```javascript
  p3.every((r, i) => current[i] && r.id === current[i].id && r.word === current[i].word) === true
  ```
- **Kết luận**: Thứ tự 4.984 từ và ánh xạ `id <-> word` hoàn toàn trùng khớp với mốc Phase 3.

### 3.2. Kiểm tra 4 trường được phép thay đổi (Whitelist)
Chỉ 4 trường sau đây được phép cập nhật giá trị:
1. `exampleEn`: 2.048 bản ghi thay đổi giá trị (loại bỏ câu template Phase 6, khôi phục/chuẩn hoá ví dụ từ điển sạch hoặc đưa về rỗng).
2. `exampleVi`: 2.079 bản ghi thay đổi giá trị (loại bỏ dịch máy sai slot, viết hoa chữ cái đầu, khử dịch lặp).
3. `examples`: 3.974 bản ghi cập nhật mảng đối tượng `{ id, en, vi }` đồng bộ với `exampleEn`/`exampleVi`.
4. `collocations`: 1.698 bản ghi được làm sạch (bóc cụm THIẾU NGHĨA đưa vào hàng đợi, giữ cụm sạch, loại bỏ mẫu generic lặp).

### 3.3. Kiểm tra các trường ngoài Whitelist (Non-whitelist invariant)
- Các trường cố định: `id`, `word`, `ipa`, `pos`, `level`, `topic`, `meaning`, `synonyms`, `antonyms`, `detailedNote`, `tags`, v.v.
- Lệnh kiểm tra độc lập:
  ```bash
  node -e '
  import fs from "fs";
  const p3 = JSON.parse(fs.readFileSync("backup/post-phase3-vocabDatabase-4984.json", "utf8"));
  const cur = JSON.parse(fs.readFileSync("src/data/vocabDatabase.json", "utf8"));
  const wl = new Set(["exampleEn", "exampleVi", "examples", "collocations"]);
  let diffs = 0;
  for (let i = 0; i < 4984; i++) {
    for (const k of Object.keys(p3[i])) {
      if (!wl.has(k) && JSON.stringify(p3[i][k]) !== JSON.stringify(cur[i][k])) diffs++;
    }
  }
  console.log("Non-whitelist differences:", diffs);
  '
  ```
  *Kết quả thực tế*: **0 sai khác**. Tất cả các trường ngữ nghĩa, phát âm, từ loại, cấp độ và phân loại chủ đề được bảo tồn bất biến 100%.

### 3.4. Kiểm tra JSON Schema & Encoding
- JSON cú pháp hợp lệ: `JSON.parse` thành công 100%.
- Kiểm tra UTF-8 Byte Order Mark (BOM):
  `buffer[0] === 0xEF && buffer[1] === 0xBB && buffer[2] === 0xBF` -> **`hasBOM: false`** (Không có ký tự lạ hay BOM header).
- Định dạng thụt lề chuẩn: 2 khoảng trắng (2-space indent), kết thúc bằng dòng trống newline (`\n`).

---

## 4. Kiểm Tra Mã Nguồn `scripts/rollback-phase6.mjs`

### 4.1. Đọc và phân tích kiến trúc mã
- Tệp tin có độ dài 856 dòng.
- Script đọc dữ liệu từ các tệp nguồn:
  - `backup/post-phase3-vocabDatabase-4984.json` (baseline chính).
  - `backup/pre-r3/vocabDatabase-pre-r3.json` (dữ liệu Phase 6 trước R3).
  - `backup/pre-apply-vocabDatabase-4984.json` (nguồn `ev_dict` tiền xử lý).
  - `scripts/curated_overrides_208.json` (nguồn curated có nguồn gốc gán nhãn).
  - `src/data/academicLexiconEnrichment.ts` (nguồn Oxford 30).
  - `src/data/awlOxford600Corpus.ts` (nguồn AWL 600).
- Vòng lặp chính xử lý bản ghi (dòng 315–730) khởi tạo `nextRecord` từ bản sao `JSON.parse(JSON.stringify(r3))`, do đó kế thừa nguyên vẹn toàn bộ các trường không thuộc whitelist từ mốc Phase 3.
- Sau khi đánh giá các tiêu chí loại trừ, script **chỉ gán lại duy nhất**:
  - `nextRecord.exampleEn = finalEn;`
  - `nextRecord.exampleVi = finalVi;`
  - `nextRecord.examples = finalEn && finalVi ? [{ id: ..., en: finalEn, vi: finalVi }] : [];`
  - `nextRecord.collocations = finalColls;`

### 4.2. Cơ chế ghi nguyên tử và an toàn
- Dòng 795–855: Script tính toán toàn bộ kết quả mô phỏng trên bộ nhớ RAM (`simulatedDb`).
- Trước khi ghi, script tự động chạy qua bộ kiểm toán `validateRecordContent` trên toàn bộ 4.984 bản ghi. Nếu có bất kỳ lỗi nào (`rawFailingRecords > 0` hoặc `displayFailingRecords > 0`), quá trình ghi sẽ bị huỷ bỏ ngay lập tức.
- Yêu cầu cờ xác nhận tường minh: `--apply --confirm="APPLY ROLLBACK"`. Nếu thiếu cờ, script chỉ in báo cáo dry-run mà không chạm vào đĩa cứng.
- Ghi dữ liệu trực tiếp trong một lệnh đồng bộ nguyên tử `fs.writeFileSync`, đi kèm ghi nhật ký vào `data/_gloss_queue.json` và `data/_pending_new_words.json`.
- **Tác dụng phụ ngoài ý muốn (side-effects)**: **KHÔNG CÓ**. Không tạo thêm bảng, không chỉnh sửa CSS, không đụng chạm các file giao diện người dùng React hay backend server.

---

## 5. Kiểm Tra Bộ Quy Tắc Kiểm Toán (Audit Rules & Fixtures)

### 5.1. Định nghĩa các quy tắc kiểm toán
Bộ quy tắc trong `scripts/validate-content.mjs` bao gồm:
1. `EX5_TEMPLATE_SENTENCE`: Bắt các câu sinh mẫu tổng quát Phase 6 (ví dụ: các mẫu kết hợp giả như "Civil planners decisively resolved the danger of...", "Policymakers and educators must collaborate...").
2. `POS_SLOT`: Bắt các trường hợp ép từ sai từ loại vào vị trí cú pháp (ví dụ: dùng danh từ/tính từ ở vị trí động từ nguyên mẫu "opt to omen", "stayed thoroughly addle").
3. `CO3_GENERIC_TEMPLATE_FRAME`: Bắt các khung cụm cố định lắp ghép đầu rỗng (ví dụ: "danger of {W}", "weak {W}", "marked {W}").
4. `CO2_SINGLE_WORD_GLOSS`: Bắt các cụm thiếu nghĩa chỉ có 1 từ tiếng Việt rút gọn trong ngoặc (ví dụ: `(Liên tục)`). Các cụm này được tách và chuyển vào `data/_gloss_queue.json`, phần tiếng Anh giữ lại.
5. `SPACE_PUNCT`: Bắt lỗi chính tả dấu câu cách rời ký tự trước đó (ví dụ: `Now , most of us work ...`).
6. `VI_LOWERCASE_START`: Bắt câu tiếng Việt bắt đầu bằng chữ thường.
7. `VI_DOUBLE_TRANSLATION`: Bắt câu tiếng Việt bị ghép đôi bởi dấu phẩy kép (ví dụ: `ai chịu trách nhiệm..., trách nhiệm... là ở đâu?.`).
8. `VI_VO_NGHIA`: Bắt dịch thô vô nghĩa do gán nhãn dịch máy nguyên mẫu.

### 5.2. Kết quả kiểm toán cơ sở dữ liệu
Lệnh thực thi độc lập:
```bash
npx tsx scripts/validate-content.mjs
```
- **Raw Audit**: **0 lỗi** trên toàn bộ 4.984 bản ghi.
- **Display Audit**: **0 lỗi** trên toàn bộ 4.984 bản ghi.

### 5.3. Xác minh Must-Fail & Must-Pass Fixtures
- **10/10 Must-Fail Fixtures**: Đều bị bộ lọc phát hiện và chặn lại chính xác (**CAUGHT FAIL - EXPECTED**):
  1. `aristocracy`: Bắt lỗi `EX5_TEMPLATE_SENTENCE` & `CO3_GENERIC_TEMPLATE_FRAME`.
  2. `addle`: Bắt lỗi `EX5_TEMPLATE_SENTENCE` & `POS_SLOT`.
  3. `deliberation`: Bắt lỗi `EX5_TEMPLATE_SENTENCE`.
  4. `compliance`: Bắt lỗi `VI_LOWERCASE_START` & `CO3_GENERIC_TEMPLATE_FRAME`.
  5. `constant`: Bắt lỗi `SPACE_PUNCT` & `CO2_SINGLE_WORD_GLOSS`.
  6. `omen`: Bắt lỗi `EX5_TEMPLATE_SENTENCE`, `POS_SLOT`, `CO3_GENERIC_TEMPLATE_FRAME`, `VI_VO_NGHIA`.
  7. `light`: Bắt lỗi `EX5_TEMPLATE_SENTENCE`, `POS_SLOT`, `VI_VO_NGHIA`, `CO3_GENERIC_TEMPLATE_FRAME`.
  8. `employee`: Bắt lỗi `EX5_TEMPLATE_SENTENCE`, `CO3_GENERIC_TEMPLATE_FRAME`, `SANITIZER_REJECTED`.
  9. `blame`: Bắt lỗi `VI_LOWERCASE_START`, `VI_DOUBLE_TRANSLATION`.
  10. `Old Seed Template`: Bắt lỗi `EX5_TEMPLATE_SENTENCE`, `SANITIZER_REJECTED`.
- **8/8 Must-Pass Fixtures**: Đều vượt qua kiểm toán với 0 lỗi (**PASS - EXPECTED**):
  - Bao gồm `attentive`, `amid`, `constant`, `blame`, `tremble` (câu từ điển 5 từ ≥ 4 từ có S+V), `compliance`, `employee`, và ca biên đặc biệt `null` (headword null với cụm "null and void" phải pass).
- **Lưu ý đánh giá**: 10 fixture "Must-Fail" bị ném lỗi là hành vi chuẩn xác của hệ thống kiểm thử, chứng minh các bẫy rác được thiết lập hoạt động hoàn hảo và không bị bỏ lọt. Test suite tổng thể đạt kết quả **PASS 100%**.

---

## 6. Đối Chiếu Phân Bố CEFR & Giải Thích 3.521 Từ Không Có Ví Dụ

### 6.1. Bảng phân bố chi tiết theo CEFR
| Trình độ CEFR | Tổng số thẻ | 0 Ví Dụ | 1 Ví Dụ | 2+ Ví Dụ | 0 Collocation | 1–2 Collocations | 3+ Collocations |
|---|---|---|---|---|---|---|---|
| **B1** | 1.536 | 1.189 | 347 | 0 | 329 | 452 | 755 |
| **B2** | 2.140 | 1.458 | 682 | 0 | 631 | 602 | 907 |
| **C1** | 1.159 | 761 | 398 | 0 | 425 | 319 | 415 |
| **C2** | 149 | 113 | 36 | 0 | 72 | 43 | 34 |
| **TỔNG CỘNG** | **4.984** | **3.521** | **1.463** | **0** | **1.457** | **1.416** | **2.111** |

Tổng kiểm tra đối soát:
- Tổng thẻ theo CEFR: $1536 + 2140 + 1159 + 149 = 4.984$ (Khớp chính xác).
- Tổng phân phối ví dụ: $3.521 + 1.463 = 4.984$.
- Tổng phân phối collocation: $1.457 + 1.416 + 2.111 = 4.984$.

### 6.2. Giải thích vì sao có 3.521 từ có 0 ví dụ
1. **Triệt phá hoàn toàn rác sinh tự động từ Phase 6**:
   - Ở Phase 6 cũ, công cụ tự động đã cố tình điền kín 100% số từ bằng các mẫu câu ghép nhân tạo, vô nghĩa hoặc sai ngữ cảnh nghiêm trọng.
   - Khi thực hiện hoàn tác R3, toàn bộ các câu không có xuất xứ từ điển xác thực hoặc không đáp ứng tiêu chuẩn ngữ pháp nghiêm ngặt đã bị dỡ bỏ.
2. **Quy định bảo toàn dữ liệu**:
   - Chỉ giữ lại 1.463 câu thực sự là câu chuẩn từ từ điển hoặc curated sạch đã qua xử lý cơ học (sửa lỗi dấu cách, viết hoa câu tiếng Việt, cắt phần dịch thừa).
   - Thà để trống phần ví dụ (`""` / `[]`) để hiển thị thẻ gọn gàng hơn là hiển thị câu sai ngữ pháp gây hiểu lầm cho người học IELTS. 3.521 từ này sẽ được bổ sung câu ví dụ chuẩn từ các nguồn học thuật uy tín ở giai đoạn quy hoạch tiếp theo.

### 6.3. Xác minh hiển thị UI (Tránh khung rỗng, ngoặc kép mồ côi)
- Kiểm tra mã nguồn hiển thị tại `src/components/VocabDirectory.tsx` (dòng 925–945) và `src/components/challenge/ChallengeWritingTab.tsx`:
  ```tsx
  const twoEx = getTwoExamplesForWord(item);
  const validEx1 = !isBlank(twoEx.en1) && twoEx.en1.trim().length > 2 && twoEx.en1.trim() !== '""' && twoEx.en1.trim() !== '“”';
  if (!validEx1) return null;
  ```
- **Kết quả xác thực**: Khi `exampleEn` là chuỗi rỗng `""`, component trả về `null` ngay lập tức, không render thẻ `div.example-box`, không hiển thị bất kỳ dấu ngoặc kép `“”` hay mũi tên `↳` đơn độc nào trên giao diện.

---

## 7. Kiểm Tra Xuất Bản Sạch Supabase (`03_vocabulary.cleaned.json`)

### 7.1. Đối chiếu Schema và Số Lượng Bản Ghi
- Đường dẫn tệp: `_audit/08_SUPABASE_IMPORT/03_vocabulary.cleaned.json`.
- Mã SHA-256: `042d730682532f6ee9ccda3e77e12bbda875be24057d902ac5ceda87b5ad042b`.
- Số lượng bản ghi: **4.984** bản ghi.
- Schema cấu trúc tương thích Supabase:
  `['id', 'word', 'ipa', 'pos', 'level', 'meaning', 'detailed_note', 'collocations', 'example_en', 'example_vi', 'tags', 'created_at', 'updated_at']`.

### 7.2. Kiểm tra tính toàn vẹn dữ liệu so với `vocabDatabase.json`
- Trùng khớp 100% ID và thứ tự với cơ sở dữ liệu hiện hành.
- Ánh xạ trường dữ liệu:
  - `exampleEn` $\rightarrow$ `example_en` (Khớp 4.984 / 4.984 bản ghi).
  - `exampleVi` $\rightarrow$ `example_vi` (Khớp 4.984 / 4.984 bản ghi).
  - `collocations` $\rightarrow$ `collocations` (Khớp 4.984 / 4.984 bản ghi).
- **Không có bất kỳ thao tác mạng hay ghi đè nào lên máy chủ Supabase** (Tệp được tạo ở dạng staging tĩnh sẵn sàng cho quá trình import sau này).

---

## 8. Bảng Tổng Hợp Kiểm Chứng Độc Lập R3

| STT | Hạng mục kiểm tra | Lệnh / Bằng chứng kiểm tra | Kết quả thực tế | Trạng thái |
|---|---|---|---|:---:|
| 1 | Xác minh SHA-256 baseline & backups | `sha256sum backup/... src/...` | Khớp tuyệt đối với mã SHA đã báo cáo | **PASS** |
| 2 | Backup pre-R3 toàn vẹn | SHA khớp `phase6-rejected-vocabDatabase-5000.json` | `b858828953...` (5.000 bản ghi) | **PASS** |
| 3 | Tách 16 từ `modern_lex_1335..1350` | `node -e "..."` kiểm tra DB và pending | Đã chuyển sang `_pending_new_words.json`, 0 từ sót | **PASS** |
| 4 | Tổng số bản ghi DB hiện tại | `vocabDatabase.json.length` | Đúng 4.984 bản ghi | **PASS** |
| 5 | Trật tự ID và Headword | Đối chiếu 1-1 với mốc Phase 3 | Giữ nguyên 100% thứ tự ban đầu | **PASS** |
| 6 | Bất biến các trường ngoài whitelist | So sánh `p3` vs `cur` trên các trường khác | 0 sai khác ngoài 4 trường whitelist | **PASS** |
| 7 | An toàn mã nguồn `rollback-phase6.mjs` | Audit mã nguồn dòng 315–855 | Chỉ ghi 4 trường, kiểm tra audit trước khi ghi | **PASS** |
| 8 | Kiểm toán nội dung Raw & Display | `validate-content.mjs` | 0 bản ghi lỗi trên 4.984 từ | **PASS** |
| 9 | Kiểm toán Fixtures (10 Fail, 8 Pass) | `runFixtureTests()` | 10/10 Fail bị chặn, 8/8 Pass vượt qua | **PASS** |
| 10 | Phân bổ CEFR & 3.521 từ 0 ví dụ | Script phân tích CEFR & UI check | Khớp tổng 4.984; UI ẩn khung ví dụ rỗng | **PASS** |
| 11 | Xuất bản Supabase sạch | `03_vocabulary.cleaned.json` | 4.984 bản ghi, schema chuẩn, khớp DB | **PASS** |
| 12 | Không có side-effect trên UI/CSS | `git status` / `git diff` | Không có tệp UI/CSS nào bị sửa đổi | **PASS** |

### Nhận xét mâu thuẫn trong báo cáo trước (nếu có)
- Trong báo cáo R3 trước đó, có sự nhầm lẫn nhỏ về quy cách gọi tên trường khi mô tả tệp Supabase (`example_sentence_en` thay vì `example_en`), tuy nhiên kiểm tra thực tế trên tệp `_audit/08_SUPABASE_IMPORT/03_vocabulary.cleaned.json` cho thấy tệp đã được chuẩn hóa chính xác theo schema Supabase là `example_en` và `example_vi`, hoàn toàn đồng nhất với cơ sở dữ liệu.
- Tất cả các số liệu về ví dụ (1.463 có ví dụ, 3.521 để trống) và collocation đều ăn khớp 100% giữa lý thuyết và dữ liệu đĩa cứng.

---
**KẾT LUẬN TOÀN BỘ**: Hoàn tất kiểm chứng độc lập giai đoạn R3. Hệ thống ở trạng thái ổn định, an toàn và sạch sẽ tuyệt đối. DỪNG LẠI TẠI ĐÂY, KHÔNG THỰC HIỆN BẤT KỲ THAO TÁC NÀO CỦA R4.
