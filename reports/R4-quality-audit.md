# BÁO CÁO KIỂM TOÁN CHẤT LƯỢNG DỮ LIỆU TỪ VỰNG — R4
**(READ-ONLY POST-R3 DATA QUALITY AUDIT — TUYỆT ĐỐI KHÔNG SỬA DỮ LIỆU)**

- **Ngày thực hiện**: 2026-11-10
- **Phạm vi kiểm toán**: Toàn bộ 4.984 bản ghi trong `src/data/vocabDatabase.json`
- **Mã băm SHA-256**: `885c2ad77b50294b0b3681c8f5add59b3b95df4c628f736716e4b5a6247ebb41` (Bảo toàn bất biến)
- **Chính sách**: CHỈ ĐỌC — KHÔNG SỬA DỮ LIỆU — KHÔNG CHẠY SCRIPT GHI — KHÔNG TỰ ĐỘNG THÊM VÍ DỤ — KHÔNG CHUYỂN SANG R5.

---

## 1. TỔNG QUAN SỐ LIỆU KIỂM TOÁN

| Chỉ số tổng thể | Số lượng | Tỷ lệ (%) | Ghi chú kỹ thuật |
|---|---|---|---|
| **Tổng số bản ghi kiểm tra** | **4.984** | **100.0%** | Khớp 100% với baseline sạch sau R3 |
| Bản ghi có ví dụ hợp lệ | 1.463 | 29.35% | Câu từ điển/curated sạch, không có template sinh rác |
| Bản ghi **chưa có ví dụ** | **3.521** | **70.65%** | Đã dọn sạch rác ghép Phase 6, hiện đang để trống |
| Bản ghi có đầy đủ nghĩa tiếng Việt | 4.982 | 99.96% | Nghĩa tự nhiên, có dấu câu rõ ràng |
| Bản ghi có nghĩa quá ngắn (Stub <= 3 ký tự) | 2 | 0.04% | `employer` ("chủ"), `oxygen` ("Oxy") |
| Bản ghi có POS cú pháp hợp lệ | 4.984 | 100.0% | Gồm noun (2.080), verb (2.006), adj (727), adv (140), phrase (16), prep (10), idiom (3), grammar (2) |
| Bản ghi POS nghi vấn không khớp nghĩa | 30 | 0.60% | Động từ nhưng định nghĩa thuần danh từ "Sự..." hoặc ngược lại |
| Bản ghi có Collocations (≥ 1 cụm) | 3.527 | 70.77% | Tổng cộng 9.090 cụm từ tự nhiên |
| Bản ghi **chưa có Collocation** (0 cụm) | 1.457 | 29.23% | Đã gỡ bỏ khung mẫu giả, cần bù đắp từ điển |
| Cụm từ Collocation chưa có dịch nghĩa VI | 4.302 | 47.33% | Đã lưu vào hàng đợi `_gloss_queue.json`, giữ nguyên cụm EN |
| Bản ghi có trường `topic` trực tiếp | 1.274 | 25.56% | 5 nhóm chủ đề chuyên sâu IELTS & Pop Culture |
| Bản ghi dùng `tags` thay thế cho topic | 3.710 | 74.44% | Có mảng `tags` nhưng trường `topic` trực tiếp đang `undefined` |

---

## 2. PHÂN LOẠI MỨC ĐỘ NGHIÊM TRỌNG (SEVERITY MATRIX)

Theo chuẩn kiểm toán chất lượng học liệu:

- **🔴 CRITICAL (Nguy cơ làm sai lệch kiến thức người học)**:
  - **0 trường hợp**. Sau đợt thanh lọc R3, không còn câu ví dụ nào gán sai từ loại nghiêm trọng (như "operated machinery light" = "vận hành máy móc một cách ánh sáng") hoặc câu vô nghĩa gây hiểu lầm.
- **🟠 HIGH (Thiếu hoặc sai dữ liệu quan trọng)**:
  - **3.521 bản ghi thiếu câu ví dụ**: Chiếm 70.65% cơ sở dữ liệu. Người học không có câu ngữ cảnh minh hoạ trực quan.
  - **2 bản ghi nghĩa stub**: `employer` ("chủ" - quá vắn tắt, thiếu sắc thái "người sử dụng lao động") và `oxygen` ("Oxy" - chỉ ghi ký hiệu/tên rút gọn).
  - **30 bản ghi POS/Nghĩa lệch tầng**: Động từ nhưng chỉ ghi nghĩa danh từ (ví dụ: `build` -> "Sự xây dựng", `flow` -> "Sự chảy", `fail` -> "Sự hỏng thi").
- **🟡 MEDIUM (Chất lượng dữ liệu chưa đồng bộ, cần bổ sung)**:
  - **1.457 bản ghi thiếu Collocations**: Người học không có cụm từ đi kèm để học Lexical Resource.
  - **4.302 cụm từ Collocation chưa có nghĩa tiếng Việt**: Tuy ngữ liệu tiếng Anh tự nhiên 100%, nhưng thiếu nghĩa tiếng Việt bổ trợ.
  - **41 cụm Collocation mang dạng câu hỏi giao tiếp cổ**: (ví dụ: `what cheer this morning?`, `what's the date today?`, `how fares it?`) — Thừa hưởng từ `ev_dict` cũ, cần lọc sang thẻ Speaking giao tiếp thay vì Collocation học thuật IELTS.
  - **58 câu ví dụ dạng biến thể/ngữ pháp đặc biệt**: Headword xuất hiện ở dạng chia thì (`accelerating`, `defied`) hoặc cấu trúc phrasal verb/distinction mà regex so khớp thô không nhận diện được.
- **🔵 LOW (Tính nhất quán cấu trúc cơ sở dữ liệu)**:
  - **3.710 bản ghi thiếu trường `topic` trực tiếp**: Hiện tại giao diện phải fallback qua `tags[0]` hoặc fallback mặc định `'Academic'`. Cần chuẩn hóa trường `topic` tường minh.

---

## 3. PHÂN TÍCH CHUYÊN SÂU 3.521 TỪ CHƯA CÓ VÍ DỤ

### 3.1. Phân bố theo Cấp Độ CEFR
| Trình độ | Số lượng từ thiếu ví dụ | Tổng số từ trong cấp độ | Tỷ lệ thiếu ví dụ |
|---|---|---|---|
| **B1** | 1.189 | 1.536 | 77.41% |
| **B2** | 1.458 | 2.140 | 68.13% |
| **C1** | 761 | 1.159 | 65.66% |
| **C2** | 113 | 149 | 75.84% |
| **TỔNG** | **3.521** | **4.984** | **70.65%** |

### 3.2. Phân bố theo Nguồn Gốc và Tiền Tố ID
- **Nhóm từ kho từ vựng hiện đại (`modern_lex_0001` .. `modern_lex_1334`)**: **1.010 từ** (chiếm 28.69% nhóm thiếu ví dụ).
- **Nhóm từ kho chuẩn Oxford / IELTS cơ sở (ID dạng slug headword)**: **2.511 từ** (chiếm 71.31% nhóm thiếu ví dụ).

### 3.3. Tình trạng Collocations của 3.521 từ này
- Có **3+ Collocations**: **1.365 từ** (38.77%) — Người học vẫn học được cụm từ dù thiếu câu hoàn chỉnh.
- Có **1–2 Collocations**: **996 từ** (28.29%).
- **Không có cả Ví Dụ lẫn Collocation (Thẻ chỉ có Nghĩa + IPA)**: **1.160 từ** (32.95%) — Đây là **nhóm rỗng nòng cốt** cần được ưu tiên số 1 trong kế hoạch bổ sung.

---

## 4. CHI TIẾT BẰNG CHỨNG KIỂM TOÁN TỪNG TRƯỜNG

### 4.1. Trường Meaning (Nghĩa)
- **Stub (Nghĩa quá cụt - HIGH)**:
  1. `employer` (ID: `employer`, POS: `noun`): `chủ` $\rightarrow$ Đề xuất duyệt: *"Người sử dụng lao động, chủ thuê lao động"*.
  2. `oxygen` (ID: `oxygen`, POS: `noun`): `Oxy` $\rightarrow$ Đề xuất duyệt: *"Khí ô-xy, dưỡng khí"*.
- **Nghĩa phân tách đa nghĩa**: Hầu hết các bản ghi đã được định dạng chuẩn bằng dấu chấm phẩy (`;`), phản ánh phân tách sắc thái tốt.

### 4.2. Trường Part of Speech & POS Mismatch (HIGH & NEEDS_REVIEW)
Danh sách 15 mẫu tiêu biểu nghi vấn lệch POS giữa nhãn ngữ pháp và bản dịch nghĩa tiếng Việt:

| ID | Headword | POS hiện tại | Bản dịch nghĩa hiện tại | Nhận định kiểm toán |
|---|---|---|---|---|
| `modern_lex_0143` | `build` | `verb` | Sự xây dựng | Định nghĩa bằng danh từ "Sự..." thay vì động từ "Xây dựng" |
| `modern_lex_0144` | `built` | `verb` | Sự xây dựng | Dạng quá khứ, định nghĩa danh từ |
| `modern_lex_0276` | `fail` | `verb` | Sự hỏng thi | Định nghĩa danh từ |
| `modern_lex_0282` | `feel` | `verb` | Sự sờ mó | Định nghĩa danh từ |
| `modern_lex_0302` | `flow` | `verb` | Sự chảy | Định nghĩa danh từ |
| `modern_lex_0420` | `lack` | `verb` | Sự thiếu | Định nghĩa danh từ |
| `modern_lex_0433` | `leapt` | `verb` | Sự nhảy | Định nghĩa danh từ |
| `modern_lex_0434` | `leave` | `verb` | Sự cho phép | Định nghĩa danh từ (nghĩa cổ/nghĩa hẹp) |
| `modern_lex_0490` | `need` | `verb` | Sự cần | Định nghĩa danh từ |
| `modern_lex_0614` | `requisition` | `verb` | Sự yêu cầu | Định nghĩa danh từ |
| `modern_lex_0688` | `shew` | `verb` | Sự bày tỏ | Dạng chính tả cổ của show, định nghĩa danh từ |
| `modern_lex_0700` | `show` | `verb` | Sự bày tỏ | Định nghĩa danh từ |
| `modern_lex_0705` | `shuffle` | `verb` | Sự kéo lê chân | Định nghĩa danh từ |
| `modern_lex_0859` | `want` | `verb` | Sự thiếu | Định nghĩa danh từ |
| `modern_lex_0863` | `wear` | `verb` | Sự mặc | Định nghĩa danh từ |

*Nguyên nhân*: Các bản ghi nhóm `modern_lex` được sinh từ từ điển song ngữ Anh-Việt cũ (`ev_dict`), vốn dịch mục từ gốc theo danh từ trước động từ, nhưng POS lại được gán là `verb`.

### 4.3. Trường Collocations (MEDIUM)
- **Tổng số**: 9.090 cụm.
- **Trùng lặp nội bộ (Duplicate)**: **0 cụm** (Không có từ nào bị lặp lại cụm collocation giống nhau).
- **Cụm dạng câu hỏi thoại (41 cụm)**:
  - `cheer`: `what cheer this morning?`
  - `date`: `what's the date today?`
  - `earnest`: `are you in earnest?`
  - `occupation`: `what is your occupation?`
  - `politics`: `what are your politics?`
  - `proceed`: `how shall we proceed? (Tiến hành)`
  - `bally`: `whose bally fault is that? (ai mắc cái lỗi khỉ này?)`
  *Nhận định*: Đây là các mẫu đàm thoại văn nói từ điển thế kỷ 20, không mang giá trị Collocation học thuật chuẩn cho bài thi IELTS Writing/Speaking hiện đại.

### 4.4. Trường Examples (MEDIUM & VERIFIED)
- **Số câu hiện có**: 1.463 câu.
- **Kiểm tra mẫu template giả Phase 6**: **0 câu** chứa dấu hiệu ghép rác ("civil planners...", "gallery directors...", "policymakers and educators...").
- **Kiểm tra 58 trường hợp biến thể hình vị**:
  - `accelerate`: Câu ví dụ dùng danh động từ *"accelerating economic growth"* $\rightarrow$ **Hợp lệ về mặt cú pháp học thuật**.
  - `strain`: Thẻ là `the strains`, câu ví dụ dùng số ít *"an enormous strain"* $\rightarrow$ **Hợp lệ**.
  - `defy`: Câu ví dụ dùng thì quá khứ *"defied the odds"* $\rightarrow$ **Hợp lệ**.
  - `interfere with`: Câu ví dụ dùng thì hiện tại đơn ngôi thứ ba *"street noise interferes with students"* $\rightarrow$ **Hợp lệ**.

---

## 5. ĐỀ XUẤT THỨ TỰ ƯU TIÊN XỬ LÝ (ROADMAP GỢI Ý)

Khi có chỉ thị triển khai các giai đoạn tiếp theo, kiến nghị phân bổ thứ tự xử lý:

1. **Ưu tiên 1 (High Quality Polish - R4.1)**:
   - Sửa 2 từ nghĩa stub (`employer`, `oxygen`).
   - Chuẩn hoá bản dịch nghĩa động từ cho 30 từ `modern_lex` (chuyển "Sự xây dựng" $\rightarrow$ "Xây dựng, thiết lập"; "Sự thiếu" $\rightarrow$ "Thiếu, cần").
   - Gán trường `topic` đồng bộ từ `tags[0]` cho 3.710 từ đang để trống `topic` trực tiếp.
2. **Ưu tiên 2 (Collocation Academic Enrichment - R4.2)**:
   - Dịch bổ sung nghĩa tiếng Việt cho 4.302 cụm Collocation đã có trong `data/_gloss_queue.json`.
   - Lọc và thay thế 41 cụm đàm thoại cổ dạng câu hỏi bằng cụm danh từ/động từ học thuật chuẩn IELTS.
3. **Ưu tiên 3 (Curated Corpus Example Ingestion - Giai đoạn riêng biệt)**:
   - Lập pipeline tiếp nhận câu ví dụ chuẩn từ các bộ từ điển uy tín (Oxford Learner's Dictionaries, Cambridge Academic Corpus, BNC) cho **1.160 từ hoàn toàn rỗng** (0 ví dụ, 0 collocation) trước, sau đó tiếp tục cho phần còn lại trong 3.521 từ.
   - Tuyệt đối áp dụng kiểm toán đa tầng để ngăn chặn tái nhiễm mẫu câu ghép nhân tạo.

---

## 6. XÁC NHẬN KIỂM SOÁT TÍNH NGUYÊN VẸN HỆ THỐNG

Lệnh kiểm tra độc lập sau khi hoàn tất kiểm toán:
```bash
sha256sum src/data/vocabDatabase.json
```
- **Số bản ghi**: Đúng **4.984** bản ghi.
- **SHA-256 thực tế**: `885c2ad77b50294b0b3681c8f5add59b3b95df4c628f736716e4b5a6247ebb41` (Trùng khớp 100%, không bị sửa đổi một ký tự nào).
- **Tình trạng file gốc**: Không có file dữ liệu nào bị thay đổi hay xóa bỏ.
- **Tình trạng backup/quarantine**: Giữ nguyên toàn bộ `backup/`, `data/_pending_new_words.json`, `data/_gloss_queue.json`.
- **Script ghi dữ liệu**: Không có script ghi dữ liệu nào được chạy.

---
**KẾT THÚC BÁO CÁO R4 — DỪNG LẠI CHỜ PHÊ DUYỆT CỦA NGƯỜI DÙNG.**
