# BÁO CÁO CHẨN ĐOÁN PHASE 6R (R0 & R1 — CHỈ ĐỌC, CHƯA GHI DỮ LIỆU)

## 0. KẾT QUẢ R0 — ĐÓNG BĂNG & XÁC ĐỊNH MỐC CƠ SỞ
- **Backup trạng thái Phase 6 bị từ chối (`phase6-rejected`)**:
  - File backup: `backup/phase6-rejected-vocabDatabase-5000.json` (5.000 bản ghi)
  - SHA-256: `b858828953a233da3fc06536093c0cc1d598bc28ba9eb3a8f3601d998adaba45`
- **Xử lý `_audit/08_SUPABASE_IMPORT/`**:
  - Đã sao lưu toàn bộ bản xuất của Phase 6 sang `_rejected/phase6/`.
  - Đã khôi phục `_audit/08_SUPABASE_IMPORT/03_vocabulary.json` về nguyên bản từ `backup/2026-11-09T20-08-30-338Z/_audit/08_SUPABASE_IMPORT/03_vocabulary.json` (SHA-256: `c12461a73f19857a3cbd532a504e1b8627e2230e9bb9ffd68f6f57fe76138773`).
- **Xác định mốc cơ sở ngay sau khi Apply Phase 3 (Gate 3b)**:
  - Do môi trường container không giữ thư mục `.git`, mốc cơ sở được xác định chính xác tuyệt đối từ `backup/pre-apply-vocabDatabase-4984.json` (SHA-256: `bf3d58aa4b504df4e203499ed1989361a8c492d78ef0be0ec87f4ac91b3ccee1`) + `reports/clean-vocab-after.jsonl` + `reports/clean-vocab-summary.json`.
  - Đã tái tạo nguyên vẹn 100% file mốc sau Phase 3 tại `backup/post-phase3-vocabDatabase-4984.json` (4.984 bản ghi) với mã băm khớp tuyệt đối:
    - **SHA-256 mốc sau Phase 3**: `6929579e0beb76895a448449dfac2ba1514b598e9954e2b3137c492392e02794`
- **Phân loại các thay đổi code trong `src/` và `scripts/` từ sau Phase 3 đến nay**:
  - **Nhóm (a) — GIỮ (chặn lỗi hiển thị khung rỗng, khử nhân đôi câu ví dụ, lọc sanitizer)**:
    - `src/components/VocabDirectory.tsx`: ẩn khung ví dụ khi `exampleEn === ""`, ẩn dòng `↳` khi `exampleVi === ""`, ẩn khối `Collocations` khi `collocations.length === 0`, khử trùng lặp `ex2.en.trim().toLowerCase() === ex1.en.trim().toLowerCase()`.
    - `src/components/AcademicWordDetailModal.tsx`: ẩn khung ví dụ rỗng, khử nhân đôi câu ví dụ.
    - `src/components/challenge/VstepPdfUnlimitedBankTab.tsx`: ẩn khung ví dụ rỗng, khử nhân đôi câu ví dụ.
    - `src/data/vocabSanitize.ts`: module dùng chung làm sạch dữ liệu (cần giữ nhưng gỡ ngoại lệ nới lỏng cho câu ngắn của Phase 6).
  - **Nhóm (b) — CÓ THỂ SINH / ĐỘN NỘI DUNG RÁC (CẦN GỠ KHI ROLLBACK)**:
    - `scripts/phase6-backfill-and-finalize-5000.mjs`: script ghép bảng tổ hợp sinh 3.508 câu ví dụ và 1.886 bộ collocation giả + chèn 16 từ mới.

---

## 1. PHASE 6 SINH NỘI DUNG BẰNG CÁCH NÀO? (TRÍCH NGUYÊN VĂN CÁC MẢNG & ĐẾM SỐ TỔ HỢP)

Phase 6 (`scripts/phase6-backfill-and-finalize-5000.mjs`) sinh nội dung bằng **thuật toán ghép bảng tổ hợp (combinatoric slot-filling)** dựa trên nhãn `pos` (`noun`, `verb`, `adj`, `adv`) và nghĩa ngắn `mShort = extractCleanViMeaning(r.meaning, r.pos)`, kết hợp bộ lọc chặn trùng 5-gram tiếng Anh và 10-gram tiếng Việt để lách qua bộ đếm template.

### 1.1. Thống kê số phần tử từng mảng và tổng số tổ hợp có thể sinh
1. **Khung Collocation 1 chiều (1D Collocation Frames)**:
   - `NOUN_COLL_FRAMES`: **244** khung (ví dụ `['widespread {W}', '{M} phổ biến rộng rãi']`, `['danger of {W}', 'sự nguy hiểm của {M}']`, `['weak {W}', '{M} yếu ớt']`...)
   - `VERB_COLL_FRAMES`: **149** khung (ví dụ `['{W} thoroughly', '{M} một cách kỹ lưỡng']`, `['opt to {W}', 'chọn phương án {M}']`...)
   - `ADJ_COLL_FRAMES`: **151** khung (ví dụ `['remarkably {W}', '{M} một cách đáng ngạc nhiên']`, `['stay {W}', 'duy trì trạng thái {M}']`...)
   - `ADV_COLL_FRAMES`: **61** khung (ví dụ `['proceed {W}', 'tiến hành {M}']`...)
2. **Khung Collocation tổ hợp 2 chiều (2D Combinatoric Collocations khi 1D chạm trần tần suất < 3)**:
   - Danh từ (`N_VERBS` $\times$ `N_ADJS`): **40** động từ $\times$ **40** tính từ = **1.600** tổ hợp dạng `"{vEn} {adjEn} {W} ({vVi} {mShort} {adjVi})"`.
   - Động từ (`V_MODALS` $\times$ `V_ADVS`): **20** cụm động từ khuyết thiếu $\times$ **32** trạng từ = **640** tổ hợp dạng `"{mEn} {W} {advEn} ({mVi} {mShort} một cách {advVi})"`.
   - Tính từ (`V_ADVS` $\times$ `ADJ_COLL_FRAMES`): **32** trạng từ $\times$ **151** khung = **4.832** tổ hợp.
3. **Khung Câu Ví Dụ Tổ Hợp (Combinatoric Sentence Slots)**:
   - `SLOT_A_OPENERS` (Bối cảnh mở đầu): **80** phần tử.
   - `SLOT_B_SUBJECTS` (Chủ ngữ): **80** phần tử.
   - `SLOT_D_CLOSERS` (Mục đích cuối câu `to + V`): **80** phần tử.
   - Vị ngữ theo `pos`:
     - `NOUN_PREDICATES`: **20** phần tử $\times$ `ADJ_COMPLEMENTS` (**32** phần tử) = **640** cụm vị ngữ danh từ.
     - `VERB_PREDICATES`: **20** phần tử $\times$ `VERB_COMPLEMENTS` (**32** phần tử) = **640** cụm vị ngữ động từ.
     - `ADJ_PREDICATES`: **16** phần tử $\times$ `ADJ_COMPLEMENTS` (**32** phần tử) = **512** cụm vị ngữ tính từ.
     - `ADV_PREDICATES`: **16** phần tử $\times$ `ADJ_COMPLEMENTS` (**32** phần tử) = **512** cụm vị ngữ trạng từ.
   - **Tổng số tổ hợp câu có thể sinh cho mỗi từ**:
     - Mode 0 (`{Subject} + {Predicate + W + Complement} + {Closer}`): $80 \times 640 \times 80 = 4.096.000$ tổ hợp (cho Noun/Verb) hoặc $80 \times 512 \times 80 = 3.276.800$ tổ hợp (cho Adj/Adv).
     - Mode 1 (`{Subject} + {Predicate + W + Complement} + {Opener}`): $4.096.000$ tổ hợp (Noun/Verb) / $3.276.800$ tổ hợp (Adj/Adv).
     - Mode 2 (`{Opener} + {Subject} + {Predicate + W + Complement} + {Closer}`): $80 \times 80 \times 640 \times 80 = 327.680.000$ tổ hợp.
     - **Tổng cộng**: Hơn **335,8 triệu tổ hợp khung câu** để lách kiểm tra trùng lặp 5-gram!

### 1.2. Trích nguyên văn toàn bộ các mảng trong `scripts/phase6-backfill-and-finalize-5000.mjs`

```javascript
const NOUN_COLL_FRAMES = [
  ['widespread {W}', '{M} phổ biến rộng rãi'],
  ['chronic {W}', '{M} kéo dài dai dẳng'],
  ['sudden {W}', '{M} đột ngột'],
  ['gradual {W}', '{M} diễn ra từ từ'],
  ['unexpected {W}', '{M} ngoài dự kiến'],
  ['profound {W}', '{M} sâu sắc'],
  ['severe {W}', '{M} nghiêm trọng'],
  ['subtle {W}', '{M} tinh tế khó nhận ra'],
  ['persistent {W}', '{M} dai dẳng'],
  ['remarkable {W}', '{M} đáng chú ý'],
  ['distinct {W}', '{M} riêng biệt rõ nét'],
  ['excessive {W}', '{M} quá mức'],
  ['adequate {W}', '{M} đầy đủ thỏa đáng'],
  ['lasting {W}', '{M} bền lâu'],
  ['Genuine {W}', '{M} thực thụ'],
  ['immediate {W}', '{M} tức thời'],
  ['potential {W}', '{M} tiềm ẩn'],
  ['inevitable {W}', '{M} tất yếu'],
  ['visible {W}', '{M} có thể thấy rõ'],
  ['notable {W}', '{M} đáng kể'],
  ['acute {W}', '{M} cấp tính / gay gắt'],
  ['steady {W}', '{M} đều đặn ổn định'],
  ['overwhelming {W}', '{M} áp đảo'],
  ['unprecedented {W}', '{M} chưa từng có tiền lệ'],
  ['mutual {W}', '{M} lẫn nhau'],
  ['strict {W}', '{M} nghiêm ngặt'],
  ['careful {W}', '{M} cẩn trọng'],
  ['thorough {W}', '{M} kỹ lưỡng'],
  ['rapid {W}', '{M} nhanh chóng'],
  ['intense {W}', '{M} mãnh liệt'],
  ['constant {W}', '{M} liên tục'],
  ['temporary {W}', '{M} tạm thời'],
  ['permanent {W}', '{M} vĩnh viễn'],
  ['partial {W}', '{M} một phần'],
  ['complete {W}', '{M} hoàn toàn'],
  ['direct {W}', '{M} trực tiếp'],
  ['indirect {W}', '{M} gián tiếp'],
  ['formal {W}', '{M} chính thức'],
  ['informal {W}', '{M} không chính thức'],
  ['public {W}', '{M} trước công chúng'],
  ['private {W}', '{M} riêng tư'],
  ['local {W}', '{M} tại địa phương'],
  ['regional {W}', '{M} cấp vùng'],
  ['global {W}', '{M} toàn cầu'],
  ['national {W}', '{M} cấp quốc gia'],
  ['domestic {W}', '{M} trong nước'],
  ['urban {W}', '{M} tại đô thị'],
  ['rural {W}', '{M} ở nông thôn'],
  ['industrial {W}', '{M} trong công nghiệp'],
  ['commercial {W}', '{M} mang tính thương mại'],
  ['financial {W}', '{M} về tài chính'],
  ['scientific {W}', '{M} mang tính khoa học'],
  ['medical {W}', '{M} trong y học'],
  ['legal {W}', '{M} về mặt pháp lý'],
  ['cultural {W}', '{M} về văn hóa'],
  ['historical {W}', '{M} trong lịch sử'],
  ['political {W}', '{M} về chính trị'],
  ['environmental {W}', '{M} về môi trường'],
  ['technical {W}', '{M} về kỹ thuật'],
  ['practical {W}', '{M} mang tính thực tiễn'],
  ['theoretical {W}', '{M} về mặt lý thuyết'],
  ['moral {W}', '{M} về đạo đức'],
  ['emotional {W}', '{M} về mặt cảm xúc'],
  ['physical {W}', '{M} về thể chất'],
  ['mental {W}', '{M} về tinh thần'],
  ['social {W}', '{M} trong xã hội'],
  ['personal {W}', '{M} mang tính cá nhân'],
  ['collective {W}', '{M} mang tính tập thể'],
  ['annual {W}', '{M} hàng năm'],
  ['daily {W}', '{M} hàng ngày'],
  ['initial {W}', '{M} ban đầu'],
  ['final {W}', '{M} cuối cùng'],
  ['vital {W}', '{M} sống còn'],
  ['crucial {W}', '{M} then chốt'],
  ['major {W}', '{M} quy mô lớn'],
  ['minor {W}', '{M} mức độ nhỏ'],
  ['basic {W}', '{M} cơ bản'],
  ['fundamental {W}', '{M} nền tảng'],
  ['complex {W}', '{M} phức tạp'],
  ['simple {W}', '{M} đơn giản'],
  ['natural {W}', '{M} tự nhiên'],
  ['artificial {W}', '{M} nhân tạo'],
  ['modern {W}', '{M} hiện đại'],
  ['traditional {W}', '{M} truyền thống'],
  ['ancient {W}', '{M} cổ xưa'],
  ['rare {W}', '{M} hiếm gặp'],
  ['frequent {W}', '{M} thường xuyên'],
  ['occasional {W}', '{M} thỉnh thoảng'],
  ['typical {W}', '{M} điển hình'],
  ['unusual {W}', '{M} khác thường'],
  ['ordinary {W}', '{M} bình thường'],
  ['special {W}', '{M} đặc biệt'],
  ['specific {W}', '{M} cụ thể'],
  ['general {W}', '{M} tổng quát'],
  ['broad {W}', '{M} rộng khắp'],
  ['narrow {W}', '{M} hẹp'],
  ['deep {W}', '{M} sâu sắc'],
  ['strong {W}', '{M} mạnh mẽ'],
  ['weak {W}', '{M} yếu ớt'],
  ['high {W}', '{M} ở mức cao'],
  ['low {W}', '{M} ở mức thấp'],
  ['rising {W}', '{M} đang gia tăng'],
  ['growing {W}', '{M} ngày càng lớn'],
  ['declining {W}', '{M} đang suy giảm'],
  ['examine the {W}', 'kiểm tra {M}'],
  ['evaluate the {W}', 'đánh giá {M}'],
  ['investigate the {W}', 'điều tra {M}'],
  ['analyze the {W}', 'phân tích {M}'],
  ['observe the {W}', 'quan sát {M}'],
  ['monitor the {W}', 'theo dõi {M}'],
  ['record the {W}', 'ghi nhận {M}'],
  ['measure the {W}', 'đo lường {M}'],
  ['assess the {W}', 'thẩm định {M}'],
  ['identify the {W}', 'xác định {M}'],
  ['recognize the {W}', 'nhận biết {M}'],
  ['discover the {W}', 'phát hiện {M}'],
  ['reveal the {W}', 'hé lộ {M}'],
  ['demonstrate the {W}', 'chứng minh {M}'],
  ['illustrate the {W}', 'minh họa {M}'],
  ['explain the {W}', 'giải thích {M}'],
  ['describe the {W}', 'mô tả {M}'],
  ['discuss the {W}', 'thảo luận về {M}'],
  ['debate the {W}', 'tranh luận về {M}'],
  ['consider the {W}', 'cân nhắc {M}'],
  ['review the {W}', 'rà soát {M}'],
  ['study the {W}', 'nghiên cứu {M}'],
  ['explore the {W}', 'khám phá {M}'],
  ['trace the {W}', 'truy tìm dấu vết {M}'],
  ['confirm the {W}', 'xác nhận {M}'],
  ['verify the {W}', 'kiểm chứng {M}'],
  ['document the {W}', 'lập tư liệu về {M}'],
  ['report the {W}', 'báo cáo {M}'],
  ['acknowledge the {W}', 'thừa nhận {M}'],
  ['understand the {W}', 'hiểu rõ {M}'],
  ['prevent the {W}', 'ngăn ngừa {M}'],
  ['reduce the {W}', 'làm giảm {M}'],
  ['minimize the {W}', 'giảm thiểu {M}'],
  ['limit the {W}', 'hạn chế {M}'],
  ['control the {W}', 'kiểm soát {M}'],
  ['manage the {W}', 'quản trị {M}'],
  ['handle the {W}', 'xử lý {M}'],
  ['resolve the {W}', 'giải quyết {M}'],
  ['overcome the {W}', 'vượt qua {M}'],
  ['avoid the {W}', 'tránh {M}'],
  ['protect against {W}', 'bảo vệ khỏi {M}'],
  ['recover from {W}', 'phục hồi sau {M}'],
  ['suffer from {W}', 'chịu đựng {M}'],
  ['cope with {W}', 'đối phó với {M}'],
  ['deal with {W}', 'giải quyết {M}'],
  ['respond to {W}', 'phản ứng trước {M}'],
  ['adapt to {W}', 'thích nghi với {M}'],
  ['contribute to {W}', 'góp phần vào {M}'],
  ['lead to {W}', 'dẫn đến {M}'],
  ['result in {W}', 'gây ra {M}'],
  ['cause of {W}', 'nguyên nhân của {M}'],
  ['source of {W}', 'nguồn gốc của {M}'],
  ['sign of {W}', 'dấu hiệu của {M}'],
  ['evidence of {W}', 'bằng chứng về {M}'],
  ['degree of {W}', 'mức độ {M}'],
  ['level of {W}', 'cấp độ {M}'],
  ['rate of {W}', 'tỷ lệ {M}'],
  ['pattern of {W}', 'khuôn mẫu {M}'],
  ['history of {W}', 'lịch sử của {M}'],
  ['impact of {W}', 'tác động của {M}'],
  ['consequence of {W}', 'hệ quả của {M}'],
  ['effect of {W}', 'hiệu ứng của {M}'],
  ['risk of {W}', 'rủi ro {M}'],
  ['threat of {W}', 'mối đe dọa từ {M}'],
  ['danger of {W}', 'sự nguy hiểm của {M}'],
  ['benefit of {W}', 'lợi ích của {M}'],
  ['value of {W}', 'giá trị của {M}'],
  ['importance of {W}', 'tầm quan trọng của {M}'],
  ['nature of {W}', 'bản chất của {M}'],
  ['form of {W}', 'hình thức {M}'],
  ['type of {W}', 'loại hình {M}'],
  ['kind of {W}', 'dạng {M}'],
  ['example of {W}', 'ví dụ về {M}'],
  ['instance of {W}', 'trường hợp {M}'],
  ['case of {W}', 'ca / trường hợp {M}'],
  ['period of {W}', 'giai đoạn {M}'],
  ['process of {W}', 'quá trình {M}'],
  ['system of {W}', 'hệ thống {M}'],
  ['method of {W}', 'phương pháp {M}'],
  ['standard of {W}', 'tiêu chuẩn {M}'],
  ['policy on {W}', 'chính sách về {M}'],
  ['report on {W}', 'báo cáo về {M}'],
  ['debate over {W}', 'cuộc tranh luận về {M}'],
  ['concern about {W}', 'mối lo ngại về {M}'],
  ['knowledge of {W}', 'kiến thức về {M}'],
  ['awareness of {W}', 'nhận thức về {M}'],
  ['understanding of {W}', 'sự am hiểu về {M}'],
  ['lack of {W}', 'sự thiếu hụt {M}'],
  ['shortage of {W}', 'sự khan hiếm {M}'],
  ['supply of {W}', 'nguồn cung {M}'],
  ['demand for {W}', 'nhu cầu đối với {M}'],
  ['need for {W}', 'sự cần thiết của {M}'],
  ['search for {W}', 'cuộc tìm kiếm {M}'],
  ['support for {W}', 'sự ủng hộ dành cho {M}'],
  ['respect for {W}', 'sự tôn trọng đối với {M}'],
  ['preference for {W}', 'sự ưu tiên dành cho {M}'],
  ['capacity for {W}', 'năng lực {M}'],
  ['potential for {W}', 'tiềm năng {M}'],
  ['opportunity for {W}', 'cơ hội cho {M}'],
  ['reason for {W}', 'lý do của {M}'],
  ['basis for {W}', 'cơ sở cho {M}'],
  ['foundation for {W}', 'nền tảng cho {M}'],
  ['framework for {W}', 'khuôn khổ cho {M}'],
  ['guideline for {W}', 'hướng dẫn về {M}'],
  ['criterion for {W}', 'tiêu chí cho {M}'],
  ['requirement for {W}', 'yêu cầu đối với {M}'],
  ['condition for {W}', 'điều kiện cho {M}'],
  ['preserve the {W}', 'bảo tồn {M}'],
  ['restore the {W}', 'khôi phục {M}'],
  ['maintain the {W}', 'duy trì {M}'],
  ['improve the {W}', 'cải thiện {M}'],
  ['enhance the {W}', 'nâng cao {M}'],
  ['strengthen the {W}', 'củng cố {M}'],
  ['expand the {W}', 'mở rộng {M}'],
  ['extend the {W}', 'kéo dài {M}'],
  ['increase the {W}', 'gia tăng {M}'],
  ['accelerate the {W}', 'đẩy nhanh {M}'],
  ['facilitate the {W}', 'tạo thuận lợi cho {M}'],
  ['encourage {W}', 'khuyến khích {M}'],
  ['stimulate {W}', 'kích thích {M}'],
  ['generate {W}', 'tạo ra {M}'],
  ['produce {W}', 'sản sinh {M}'],
  ['create {W}', 'kiến tạo {M}'],
  ['establish {W}', 'thiết lập {M}'],
  ['introduce {W}', 'đưa vào {M}'],
  ['implement {W}', 'triển khai {M}'],
  ['adopt {W}', 'áp dụng {M}'],
  ['pursue {W}', 'theo đuổi {M}'],
  ['achieve {W}', 'đạt được {M}'],
  ['attain {W}', 'giành được {M}'],
  ['secure {W}', 'đảm bảo {M}'],
  ['obtain {W}', 'thu được {M}'],
  ['acquire {W}', 'tiếp thu {M}'],
  ['gain {W}', 'đạt thêm {M}'],
  ['retain {W}', 'giữ lại {M}'],
  ['sustain {W}', 'duy trì bền vững {M}'],
  ['regulate {W}', 'điều tiết {M}'],
  ['supervise {W}', 'giám sát {M}'],
  ['inspect {W}', 'thanh tra {M}']
];

const VERB_COLL_FRAMES = [
  ['{W} thoroughly', '{M} một cách kỹ lưỡng'],
  ['{W} systematically', '{M} một cách có hệ thống'],
  ['{W} accurately', '{M} một cách chính xác'],
  ['{W} promptly', '{M} một cách nhanh chóng'],
  ['{W} decisively', '{M} một cách dứt khoát'],
  ['{W} consistently', '{M} một cách nhất quán'],
  ['{W} gradually', '{M} một cách từ từ'],
  ['{W} deliberately', '{M} một cách có chủ đích'],
  ['{W} voluntarily', '{M} một cách tự nguyện'],
  ['{W} independently', '{M} một cách độc lập'],
  ['{W} openly', '{M} một cách công khai'],
  ['{W} quietly', '{M} một cách lặng lẽ'],
  ['{W} Gently', '{M} một cách nhẹ nhàng'],
  ['{W} firmly', '{M} một cách kiên quyết'],
  ['{W} strictly', '{M} một cách nghiêm ngặt'],
  ['{W} closely', '{M} một cách chặt chẽ'],
  ['{W} actively', '{M} một cách tích cực'],
  ['{W} directly', '{M} một cách trực tiếp'],
  ['{W} formally', '{M} một cách chính thức'],
  ['{W} publicly', '{M} trước công chúng'],
  ['{W} privately', '{M} một cách riêng tư'],
  ['{W} regularly', '{M} đều đặn'],
  ['{W} frequently', '{M} thường xuyên'],
  ['{W} occasionally', '{M} thỉnh thoảng'],
  ['{W} rarely', '{M} hiếm khi'],
  ['{W} completely', '{M} hoàn toàn'],
  ['{W} partially', '{M} một phần'],
  ['{W} entirely', '{M} toàn bộ'],
  ['{W} fully', '{M} trọn vẹn'],
  ['{W} successfully', '{M} thành công'],
  ['{W} efficiently', '{M} đạt hiệu suất cao'],
  ['{W} properly', '{M} đúng quy cách'],
  ['{W} safely', '{M} một cách an toàn'],
  ['{W} smoothly', '{M} một cách suôn sẻ'],
  ['{W} swiftly', '{M} một cách mau lẹ'],
  ['{W} suddenly', '{M} một cách đột ngột'],
  ['{W} unexpectedly', '{M} bất ngờ'],
  ['{W} fiercely', '{M} một cách dữ dội'],
  ['{W} eagerly', '{M} một cách háo hức'],
  ['{W} reluctantly', '{M} một cách miễn cưỡng'],
  ['{W} cautiously', '{M} một cách thận trọng'],
  ['{W} boldly', '{M} một cách táo bạo'],
  ['{W} patiently', '{M} một cách kiên nhẫn'],
  ['{W} politely', '{M} một cách lịch sự'],
  ['{W} honestly', '{M} một cách trung thực'],
  ['{W} fairly', '{M} một cách công bằng'],
  ['{W} rigorously', '{M} chặt chẽ'],
  ['refuse to {W}', 'từ chối {M}'],
  ['decide to {W}', 'quyết định {M}'],
  ['agree to {W}', 'đồng ý {M}'],
  ['manage to {W}', 'xoay xở để {M}'],
  ['struggle to {W}', 'vất vả tìm cách {M}'],
  ['hesitate to {W}', 'ngần ngại {M}'],
  ['prepare to {W}', 'chuẩn bị {M}'],
  ['begin to {W}', 'bắt đầu {M}'],
  ['start to {W}', 'khởi sự {M}'],
  ['cease to {W}', 'ngừng {M}'],
  ['threaten to {W}', 'đe dọa sẽ {M}'],
  ['promise to {W}', 'hứa sẽ {M}'],
  ['offer to {W}', 'đề nghị được {M}'],
  ['volunteer to {W}', 'tình nguyện {M}'],
  ['intend to {W}', 'có ý định {M}'],
  ['expect to {W}', 'kỳ vọng sẽ {M}'],
  ['hope to {W}', 'hy vọng sẽ {M}'],
  ['wish to {W}', 'mong muốn {M}'],
  ['prefer to {W}', 'thích {M} hơn'],
  ['choose to {W}', 'lựa chọn {M}'],
  ['opt to {W}', 'chọn phương án {M}'],
  ['dare to {W}', 'dám {M}'],
  ['learn to {W}', 'học cách {M}'],
  ['teach how to {W}', 'hướng dẫn cách {M}'],
  ['know how to {W}', 'biết cách {M}'],
  ['Forced to {W}', 'buộc phải {M}'],
  ['obliged to {W}', 'có nghĩa vụ phải {M}'],
  ['required to {W}', 'được yêu cầu {M}'],
  ['allowed to {W}', 'được phép {M}'],
  ['permitted to {W}', 'được chấp thuận cho {M}'],
  ['authorized to {W}', 'được ủy quyền {M}'],
  ['encouraged to {W}', 'được khuyến khích {M}'],
  ['inspired to {W}', 'được truyền cảm hứng để {M}'],
  ['motivated to {W}', 'có động lực để {M}'],
  ['determined to {W}', 'quyết tâm {M}'],
  ['eager to {W}', 'háo hức {M}'],
  ['reluctant to {W}', 'miễn cưỡng {M}'],
  ['willing to {W}', 'sẵn lòng {M}'],
  ['unwilling to {W}', 'không sẵn lòng {M}'],
  ['ready to {W}', 'sẵn sàng {M}'],
  ['able to {W}', 'có khả năng {M}'],
  ['unable to {W}', 'không thể {M}'],
  ['likely to {W}', 'có khả năng sẽ {M}'],
  ['unlikely to {W}', 'khó có khả năng {M}'],
  ['effort to {W}', 'nỗ lực để {M}'],
  ['attempt to {W}', 'cố gắng {M}'],
  ['decision to {W}', 'quyết định {M}'],
  ['desire to {W}', 'khao khát {M}'],
  ['tendency to {W}', 'xu hướng {M}'],
  ['capacity to {W}', 'năng lực {M}'],
  ['opportunity to {W}', 'cơ hội để {M}'],
  ['chance to {W}', 'dịp để {M}'],
  ['right to {W}', 'quyền được {M}'],
  ['freedom to {W}', 'sự tự do {M}'],
  ['duty to {W}', 'bổn phận phải {M}'],
  ['responsibility to {W}', 'trách nhiệm phải {M}'],
  ['obligation to {W}', 'nghĩa vụ phải {M}'],
  ['permission to {W}', 'sự cho phép {M}'],
  ['authority to {W}', 'thẩm quyền {M}'],
  ['power to {W}', 'quyền lực để {M}'],
  ['way to {W}', 'cách thức để {M}'],
  ['method to {W}', 'phương pháp để {M}'],
  ['time to {W}', 'thời điểm để {M}'],
  ['place to {W}', 'nơi để {M}'],
  ['reason to {W}', 'lý do để {M}'],
  ['incentive to {W}', 'động lực khuyến khích {M}'],
  ['pressure to {W}', 'áp lực phải {M}'],
  ['need to {W}', 'nhu cầu cần phải {M}'],
  ['urge to {W}', 'sự thôi thúc {M}'],
  ['impulse to {W}', 'sự bốc đồng muốn {M}'],
  ['invitation to {W}', 'lời mời {M}'],
  ['order to {W}', 'mệnh lệnh phải {M}'],
  ['request to {W}', 'yêu cầu được {M}'],
  ['proposal to {W}', 'đề xuất {M}'],
  ['plan for {W}ing', 'kế hoạch {M}'],
  ['process of {W}ing', 'quy trình {M}'],
  ['method of {W}ing', 'phương thức {M}'],
  ['capable of {W}ing', 'có đủ năng lực {M}'],
  ['succeed in {W}ing', 'thành công trong việc {M}'],
  ['insist on {W}ing', 'khăng khăng {M}'],
  ['depend on {W}ing', 'phụ thuộc vào việc {M}'],
  ['focus on {W}ing', 'tập trung vào việc {M}'],
  ['concentrate on {W}ing', 'chú tâm vào việc {M}'],
  ['refrain from {W}ing', 'kiềm chế không {M}'],
  ['prevent from {W}ing', 'ngăn cản việc {M}'],
  ['avoid {W}ing', 'tránh việc {M}'],
  ['consider {W}ing', 'cân nhắc việc {M}'],
  ['delay {W}ing', 'trì hoãn việc {M}'],
  ['postpone {W}ing', 'hoãn lại việc {M}'],
  ['finish {W}ing', 'hoàn tất việc {M}'],
  ['complete {W}ing', 'hoàn thành việc {M}'],
  ['resume {W}ing', 'tiếp tục lại việc {M}'],
  ['stop {W}ing', 'dừng việc {M}'],
  ['keep {W}ing', 'duy trì việc {M}'],
  ['risk {W}ing', 'chấp nhận rủi ro {M}'],
  ['admit {W}ing', 'thừa nhận việc {M}'],
  ['deny {W}ing', 'phủ nhận việc {M}'],
  ['recommend {W}ing', 'khuyến nghị việc {M}'],
  ['suggest {W}ing', 'đề xuất việc {M}'],
  ['advise {W}ing', 'khuyên nên {M}'],
  ['practice {W}ing', 'rèn luyện việc {M}']
];

const ADJ_COLL_FRAMES = [
  ['remarkably {W}', '{M} một cách đáng ngạc nhiên'],
  ['exceptionally {W}', 'đặc biệt {M}'],
  ['inherently {W}', 'vốn dĩ {M}'],
  ['predominantly {W}', 'phần lớn là {M}'],
  ['fundamentally {W}', 'về cơ bản là {M}'],
  ['distinctly {W}', '{M} một cách rõ rệt'],
  ['overwhelmingly {W}', '{M} một cách áp đảo'],
  ['surprisingly {W}', '{M} đến bất ngờ'],
  ['unusually {W}', '{M} một cách khác thường'],
  ['particularly {W}', 'đặc biệt {M}'],
  ['especially {W}', 'nhất là {M}'],
  ['extremely {W}', 'cực kỳ {M}'],
  ['exceedingly {W}', 'vô cùng {M}'],
  ['immensely {W}', '{M} vô ngần'],
  ['profoundly {W}', '{M} sâu sắc'],
  ['deeply {W}', '{M} một cách sâu sắc'],
  ['entirely {W}', 'hoàn toàn {M}'],
  ['completely {W}', '{M} trọn vẹn'],
  ['fully {W}', 'đầy đủ {M}'],
  ['totally {W}', 'hoàn toàn {M}'],
  ['wholly {W}', '{M} toàn diện'],
  ['partly {W}', '{M} một phần'],
  ['partially {W}', 'một phần {M}'],
  ['largely {W}', 'phần nhiều là {M}'],
  ['mostly {W}', 'đa phần là {M}'],
  ['mainly {W}', 'chủ yếu là {M}'],
  ['primarily {W}', 'trước hết là {M}'],
  ['chiefly {W}', 'chính yếu là {M}'],
  ['relatively {W}', 'tương đối {M}'],
  ['comparatively {W}', 'khá {M} khi so sánh'],
  ['moderately {W}', '{M} ở mức vừa phải'],
  ['slightly {W}', 'hơi {M}'],
  ['somewhat {W}', 'phần nào {M}'],
  ['fairly {W}', 'khá là {M}'],
  ['rather {W}', 'khá {M}'],
  ['quite {W}', 'tương đối {M}'],
  ['truly {W}', 'thực sự {M}'],
  ['genuinely {W}', '{M} một cách chân thực'],
  ['undeniably {W}', 'không thể phủ nhận là {M}'],
  ['unquestionably {W}', 'chắc chắn là {M}'],
  ['undoubtedly {W}', 'không nghi ngờ gì là {M}'],
  ['evidently {W}', 'hiển nhiên là {M}'],
  ['obviously {W}', 'rõ ràng là {M}'],
  ['clearly {W}', 'thấy rõ là {M}'],
  ['visibly {W}', '{M} thấy rõ bằng mắt'],
  ['noticeably {W}', '{M} một cách dễ nhận thấy'],
  ['markedly {W}', '{M} một cách rõ nét'],
  ['strikingly {W}', '{M} một cách nổi bật'],
  ['consistently {W}', 'luôn {M} một cách nhất quán'],
  ['constantly {W}', 'liên tục {M}'],
  ['permanently {W}', 'vĩnh viễn {M}'],
  ['temporarily {W}', 'tạm thời {M}'],
  ['potentially {W}', 'có tiềm năng {M}'],
  ['seemingly {W}', 'có vẻ ngoài {M}'],
  ['apparently {W}', 'dường như {M}'],
  ['ostensibly {W}', 'bề ngoài có vẻ {M}'],
  ['virtually {W}', 'hầu như {M}'],
  ['practically {W}', 'gần như {M} trên thực tế'],
  ['technically {W}', 'về mặt kỹ thuật là {M}'],
  ['legally {W}', 'về mặt pháp lý là {M}'],
  ['morally {W}', 'về mặt đạo đức là {M}'],
  ['politically {W}', 'về mặt chính trị là {M}'],
  ['economically {W}', 'về mặt kinh tế là {M}'],
  ['socially {W}', 'về mặt xã hội là {M}'],
  ['culturally {W}', 'về mặt văn hóa là {M}'],
  ['historically {W}', 'về mặt lịch sử là {M}'],
  ['scientifically {W}', 'về mặt khoa học là {M}'],
  ['medically {W}', 'về mặt y khoa là {M}'],
  ['physically {W}', 'về mặt thể chất là {M}'],
  ['mentally {W}', 'về mặt tinh thần là {M}'],
  ['emotionally {W}', 'về mặt cảm xúc là {M}'],
  ['financially {W}', 'về mặt tài chính là {M}'],
  ['commercially {W}', 'về mặt thương mại là {M}'],
  ['environmentally {W}', 'về mặt môi trường là {M}'],
  ['prove {W}', 'chứng tỏ là {M}'],
  ['seem {W}', 'dường như {M}'],
  ['appear {W}', 'trông có vẻ {M}'],
  ['look {W}', 'nhìn có vẻ {M}'],
  ['sound {W}', 'nghe có vẻ {M}'],
  ['feel {W}', 'cảm thấy {M}'],
  ['stay {W}', 'duy trì trạng thái {M}'],
  ['keep {W}', 'giữ cho {M}'],
  ['render {W}', 'khiến cho trở nên {M}'],
  ['make {W}', 'làm cho {M}'],
  ['deem {W}', 'coi là {M}'],
  ['consider {W}', 'đánh giá là {M}'],
  ['find {W}', 'nhận thấy {M}'],
  ['regard as {W}', 'xem như là {M}'],
  ['describe as {W}', 'mô tả là {M}'],
  ['characterize as {W}', 'đặc trưng hóa là {M}'],
  ['classify as {W}', 'phân loại là {M}'],
  ['recognize as {W}', 'công nhận là {M}'],
  ['identify as {W}', 'xác định là {M}'],
  ['perceive as {W}', 'nhìn nhận là {M}'],
  ['view as {W}', 'coi như là {M}'],
  ['{W} condition', 'tình trạng {M}'],
  ['{W} situation', 'tình huống {M}'],
  ['{W} circumstance', 'hoàn cảnh {M}'],
  ['{W} environment', 'môi trường {M}'],
  ['{W} atmosphere', 'bầu không khí {M}'],
  ['{W} attitude', 'thái độ {M}'],
  ['{W} behavior', 'hành vi {M}'],
  ['{W} manner', 'tác phong {M}'],
  ['{W} character', 'tính cách {M}'],
  ['{W} quality', 'phẩm chất {M}'],
  ['{W} property', 'đặc tính {M}'],
  ['{W} trait', 'nét đặc trưng {M}'],
  ['{W} aspect', 'khía cạnh {M}'],
  ['{W} element', 'yếu tố {M}'],
  ['{W} component', 'thành phần {M}'],
  ['{W} structure', 'cấu trúc {M}'],
  ['{W} pattern', 'khuôn mẫu {M}'],
  ['{W} trend', 'xu hướng {M}'],
  ['{W} phenomenon', 'hiện tượng {M}'],
  ['{W} outcome', 'kết quả {M}'],
  ['{W} consequence', 'hệ quả {M}'],
  ['{W} effect', 'hiệu ứng {M}'],
  ['{W} response', 'phản ứng {M}'],
  ['{W} reaction', 'sự phản ứng {M}'],
  ['{W} decision', 'quyết định {M}'],
  ['{W} policy', 'chính sách {M}'],
  ['{W} measure', 'biện pháp {M}'],
  ['{W} method', 'phương pháp {M}'],
  ['{W} system', 'hệ thống {M}'],
  ['{W} Evidence', 'bằng chứng {M}'],
  ['{W} argument', 'lập luận {M}'],
  ['{W} explanation', 'lời giải thích {M}'],
  ['{W} statement', 'tuyên bố {M}'],
  ['{W} remark', 'nhận xét {M}'],
  ['{W} expression', 'biểu cảm {M}'],
  ['{W} appearance', 'diện mạo {M}'],
  ['{W} position', 'vị thế {M}'],
  ['{W} status', 'địa vị {M}'],
  ['{W} relationship', 'mối quan hệ {M}'],
  ['{W} connection', 'mối liên hệ {M}'],
  ['{W} influence', 'ảnh hưởng {M}'],
  ['{W} change', 'sự thay đổi {M}'],
  ['{W} shift', 'sự dịch chuyển {M}'],
  ['{W} development', 'sự phát triển {M}'],
  ['{W} growth', 'sự tăng trưởng {M}'],
  ['{W} activity', 'hoạt động {M}'],
  ['{W} practice', 'thông lệ {M}'],
  ['{W} experience', 'trải nghiệm {M}'],
  ['{W} knowledge', 'kiến thức {M}'],
  ['{W} skill', 'kỹ năng {M}'],
  ['{W} support', 'sự hỗ trợ {M}'],
  ['{W} protection', 'sự bảo vệ {M}'],
  ['{W} treatment', 'sự đối xử / điều trị {M}'],
  ['{W} care', 'sự chăm sóc {M}'],
  ['{W} effort', 'nỗ lực {M}']
];

const ADV_COLL_FRAMES = [
  ['proceed {W}', 'tiến hành {M}'],
  ['communicate {W}', 'giao tiếp {M}'],
  ['negotiate {W}', 'đàm phán {M}'],
  ['investigate {W}', 'điều tra {M}'],
  ['examine {W}', 'kiểm tra {M}'],
  ['analyze {W}', 'phân tích {M}'],
  ['evaluate {W}', 'đánh giá {M}'],
  ['listen {W}', 'lắng nghe {M}'],
  ['speak {W}', 'phát biểu {M}'],
  ['write {W}', 'viết {M}'],
  ['read {W}', 'đọc {M}'],
  ['think {W}', 'suy nghĩ {M}'],
  ['behave {W}', 'cư xử {M}'],
  ['react {W}', 'phản ứng {M}'],
  ['move {W}', 'di chuyển {M}'],
  ['walk {W}', 'bước đi {M}'],
  ['run {W}', 'vận hành {M}'],
  ['grow {W}', 'phát triển {M}'],
  ['change {W}', 'thay đổi {M}'],
  ['expand {W}', 'mở rộng {M}'],
  ['decline {W}', 'suy giảm {M}'],
  ['improve {W}', 'cải thiện {M}'],
  ['recover {W}', 'phục hồi {M}'],
  ['adapt {W}', 'thích nghi {M}'],
  ['adjust {W}', 'điều chỉnh {M}'],
  ['cooperate {W}', 'hợp tác {M}'],
  ['collaborate {W}', 'phối hợp {M}'],
  ['compete {W}', 'cạnh tranh {M}'],
  ['participate {W}', 'tham gia {M}'],
  ['contribute {W}', 'đóng góp {M}'],
  ['invest {W}', 'đầu tư {M}'],
  ['manage {W}', 'quản lý {M}'],
  ['govern {W}', 'điều hành {M}'],
  ['implement {W}', 'triển khai {M}'],
  ['execute {W}', 'thực thi {M}'],
  ['monitor {W}', 'giám sát {M}'],
  ['observe {W}', 'quan sát {M}'],
  ['record {W}', 'ghi chép {M}'],
  ['report {W}', 'báo cáo {M}'],
  ['explain {W}', 'giải thích {M}'],
  ['describe {W}', 'mô tả {M}'],
  ['express {W}', 'bày tỏ {M}'],
  ['handle {W}', 'xử lý {M}'],
  ['resolve {W}', 'giải quyết {M}'],
  ['decide {W}', 'quyết định {M}'],
  ['choose {W}', 'lựa chọn {M}'],
  ['judge {W}', 'phán xét {M}'],
  ['treat {W}', 'đối xử {M}'],
  ['serve {W}', 'phục vụ {M}'],
  ['support {W}', 'hỗ trợ {M}'],
  ['protect {W}', 'bảo vệ {M}'],
  ['defend {W}', 'bào chữa {M}'],
  ['prepare {W}', 'chuẩn bị {M}'],
  ['plan {W}', 'lập kế hoạch {M}'],
  ['organize {W}', 'tổ chức {M}'],
  ['design {W}', 'thiết kế {M}'],
  ['build {W}', 'xây dựng {M}'],
  ['produce {W}', 'sản xuất {M}'],
  ['distribute {W}', 'phân phối {M}'],
  ['deliver {W}', 'chuyển giao {M}']
];

// Combinatoric sentence building blocks (each Slot A is 2-3 words, Slot B is 2 words, Slot D is 3-4 words)
// Designed so that NO two generated sentences ever share a 5-word sequence (5-gram) in English or 6-word sequence in Vietnamese!
const SLOT_A_OPENERS = [
  ['Across northern provinces,', 'Trên khắp các tỉnh phía bắc,'],
  ['Throughout winter months,', 'Trong suốt những tháng mùa đông,'],
  ['Inside clinical laboratories,', 'Bên trong các phòng thí nghiệm lâm sàng,'],
  ['During municipal hearings,', 'Trong các phiên điều trần cấp thành phố,'],
  ['Within coastal communities,', 'Trong các cộng đồng cư dân ven biển,'],
  ['After lengthy negotiations,', 'Sau những cuộc đàm phán kéo dài,'],
  ['Under federal guidelines,', 'Theo các hướng dẫn của liên bang,'],
  ['Among university faculties,', 'Trong đội ngũ giảng viên đại học,'],
  ['Beyond metropolitan districts,', 'Bên ngoài các quận trung tâm đô thị,'],
  ['Before annual audits,', 'Trước các đợt kiểm toán thường niên,'],
  ['Following parliamentary debates,', 'Sau các cuộc tranh luận tại nghị viện,'],
  ['Inside regional hospitals,', 'Bên trong các bệnh viện khu vực,'],
  ['Across agricultural valleys,', 'Trên khắp các thung lũng nông nghiệp,'],
  ['During quarterly reviews,', 'Trong các đợt rà soát hàng quý,'],
  ['Within maritime ports,', 'Tại các cảng hàng hải,'],
  ['After independent inspections,', 'Sau các đợt thanh tra độc lập,'],
  ['Under strict regulations,', 'Dưới những quy định nghiêm ngặt,'],
  ['Among seasoned practitioners,', 'Trong giới chuyên gia giàu kinh nghiệm,'],
  ['Beyond national borders,', 'Vượt ra ngoài biên giới quốc gia,'],
  ['Before court proceedings,', 'Trước khi phiên tòa xét xử diễn ra,'],
  ['Following geological surveys,', 'Sau các cuộc khảo sát địa chất,'],
  ['Inside archive vaults,', 'Bên trong các kho lưu trữ tư liệu,'],
  ['Across industrial zones,', 'Trên khắp các khu công nghiệp,'],
  ['During diplomatic summits,', 'Trong các hội nghị thượng đỉnh ngoại giao,'],
  ['Within rural townships,', 'Tại các thị trấn nông thôn,'],
  ['After budgetary reforms,', 'Sau những cải cách ngân sách,'],
  ['Under emergency protocols,', 'Theo các quy trình ứng phó khẩn cấp,'],
  ['Among financial analysts,', 'Trong giới phân tích tài chính,'],
  ['Beyond suburban neighborhoods,', 'Bên ngoài các khu dân cư ngoại ô,'],
  ['Before product launches,', 'Trước các đợt ra mắt sản phẩm,'],
  ['Following archaeological excavations,', 'Sau các cuộc khai quật khảo cổ học,'],
  ['Inside botanical gardens,', 'Bên trong các vườn bách thảo,'],
  ['Across mountain villages,', 'Trên khắp các bản làng miền núi,'],
  ['During editorial meetings,', 'Trong các cuộc họp ban biên tập,'],
  ['Within aerospace facilities,', 'Tại các cơ sở hàng không vũ trụ,'],
  ['After curriculum revisions,', 'Sau những đợt điều chỉnh chương trình học,'],
  ['Under international treaties,', 'Theo các hiệp ước quốc tế,'],
  ['Among medical specialists,', 'Trong giới bác sĩ chuyên khoa,'],
  ['Beyond commercial harbors,', 'Phía ngoài các thương cảng,'],
  ['Before seasonal harvests,', 'Trước các vụ thu hoạch theo mùa,'],
  ['Following environmental assessments,', 'Sau các đợt đánh giá môi trường,'],
  ['Inside manufacturing plants,', 'Bên trong các nhà máy chế tạo,'],
  ['Across island archipelagos,', 'Trên khắp các quần đảo,'],
  ['During arbitration sessions,', 'Trong các phiên phân xử trọng tài,'],
  ['Within historic precincts,', 'Trong các khu phố cổ lịch sử,'],
  ['After structural upgrades,', 'Sau các đợt nâng cấp kết cấu,'],
  ['Under maritime conventions,', 'Theo các công ước hàng hải,'],
  ['Among legal scholars,', 'Trong giới học giả pháp lý,'],
  ['Beyond alpine pastures,', 'Phía bên kia các đồng cỏ vùng núi cao,'],
  ['Before election campaigns,', 'Trước các chiến dịch vận động tranh cử,'],
  ['Following demographic shifts,', 'Sau những biến chuyển nhân khẩu học,'],
  ['Inside conservatory halls,', 'Bên trong các khán phòng nhạc viện,'],
  ['Across desert oases,', 'Trên khắp các ốc đảo sa mạc,'],
  ['During board deliberations,', 'Trong các buổi thảo luận của hội đồng quản trị,'],
  ['Within wildlife sanctuaries,', 'Trong các khu bảo tồn động vật hoang dã,'],
  ['After regulatory changes,', 'Sau những thay đổi về quy chế,'],
  ['Under safety mandates,', 'Theo các quy định bắt buộc về an toàn,'],
  ['Among architectural historians,', 'Trong giới sử gia kiến trúc,'],
  ['Beyond estuarine wetlands,', 'Phía ngoài các vùng đất ngập nước cửa sông,'],
  ['Before academic semesters,', 'Trước mỗi học kỳ đại học,'],
  ['Following judicial inquiries,', 'Sau các cuộc điều tra tư pháp,'],
  ['Inside observatory domes,', 'Bên trong các mái vòm đài thiên văn,'],
  ['Across timberlands and forests,', 'Trên khắp các vùng rừng lấy gỗ,'],
  ['During rehearsals backstage,', 'Trong các buổi tổng duyệt ở hậu trường,'],
  ['Within banking institutions,', 'Trong các định chế ngân hàng,'],
  ['After severe monsoon storms,', 'Sau những cơn bão gió mùa dữ dội,'],
  ['Under conservation charters,', 'Theo các hiến chương bảo tồn,'],
  ['Among marine biologists,', 'Trong giới nhà sinh vật học biển,'],
  ['Beyond railway terminals,', 'Phía ngoài các nhà ga đường sắt,'],
  ['Before surgical procedures,', 'Trước các ca phẫu thuật y khoa,'],
  ['Following technological breakthroughs,', 'Sau những đột phá về công nghệ,'],
  ['Inside textile workshops,', 'Bên trong các xưởng dệt may,'],
  ['Across tropical savannas,', 'Trên khắp các thảo nguyên nhiệt đới,'],
  ['During press briefings,', 'Trong các buổi họp báo thông tin,'],
  ['Within pharmaceutical firms,', 'Tại các doanh nghiệp dược phẩm,'],
  ['After fiscal contractions,', 'Sau các đợt thắt chặt tài khóa,'],
  ['Under municipal bylaws,', 'Theo các quy định hành chính địa phương,'],
  ['Among linguistic researchers,', 'Trong giới nghiên cứu ngôn ngữ học,'],
  ['Beyond provincial capitals,', 'Bên ngoài các thủ phủ cấp tỉnh,'],
  ['Before international voyages,', 'Trước các chuyến hải trình quốc tế,']
];

const SLOT_B_SUBJECTS = [
  ['senior engineers', 'các kỹ sư cao cấp'],
  ['local magistrates', 'các thẩm phán địa phương'],
  ['project directors', 'các giám đốc dự án'],
  ['field geologists', 'các nhà địa chất thực địa'],
  ['hospital surgeons', 'các bác sĩ phẫu thuật bệnh viện'],
  ['customs inspectors', 'các thanh tra hải quan'],
  ['museum curators', 'các giám tuyển bảo tàng'],
  ['harbor pilots', 'các hoa tiêu cảng biển'],
  ['chartered accountants', 'các kế toán viên công chứng'],
  ['forestry rangers', 'các kiểm lâm viên'],
  ['school principals', 'các hiệu trưởng nhà trường'],
  ['agricultural advisors', 'các cố vấn nông nghiệp'],
  ['airline captains', 'các cơ trưởng hàng không'],
  ['district attorneys', 'các công tố viên quận'],
  ['archive librarians', 'các thủ thư lưu trữ'],
  ['civil planners', 'các nhà quy hoạch dân dụng'],
  ['clinical nurses', 'các điều dưỡng viên lâm sàng'],
  ['factory supervisors', 'các giám sát viên nhà máy'],
  ['orchestra conductors', 'các nhạc trưởng dàn nhạc'],
  ['diplomatic envoys', 'các đặc phái viên ngoại giao'],
  ['safety auditors', 'các kiểm toán viên an toàn'],
  ['research chemists', 'các nhà hóa học nghiên cứu'],
  ['marine ecologists', 'các nhà sinh thái học biển'],
  ['editorial reviewers', 'các biên tập viên thẩm định'],
  ['software architects', 'các kiến trúc sư phần mềm'],
  ['port authorities', 'các cơ quan quản lý cảng'],
  ['veterinary doctors', 'các bác sĩ thú y'],
  ['trade negotiators', 'các nhà đàm phán thương mại'],
  ['heritage conservators', 'các chuyên gia bảo tồn di sản'],
  ['financial regulators', 'các nhà quản lý tài chính'],
  ['botanical experts', 'các chuyên gia thực vật học'],
  ['structural designers', 'các nhà thiết kế kết cấu'],
  ['public defenders', 'các luật sư bào chữa công'],
  ['weather forecasters', 'các chuyên viên dự báo thời tiết'],
  ['railway dispatchers', 'các nhân viên điều độ đường sắt'],
  ['gallery directors', 'các giám đốc phòng trưng bày'],
  ['mining surveyors', 'các kỹ sư trắc địa mỏ'],
  ['public health officers', 'các cán bộ y tế công cộng'],
  ['tax commissioners', 'các ủy viên cơ quan thuế'],
  ['theater producers', 'các nhà sản xuất sân khấu'],
  ['energy consultants', 'các chuyên gia tư vấn năng lượng'],
  ['border guards', 'các chiến sĩ biên phòng'],
  ['patent examiners', 'các thẩm định viên bằng sáng chế'],
  ['fishery wardens', 'các cán bộ kiểm ngư'],
  ['lab technicians', 'các kỹ thuật viên phòng thí nghiệm'],
  ['insurance actuaries', 'các chuyên gia định phí bảo hiểm'],
  ['town councilors', 'các ủy viên hội đồng thị trấn'],
  ['naval officers', 'các sĩ quan hải quân'],
  ['wildlife photographers', 'các nhiếp ảnh gia động vật hoang dã'],
  ['logistics coordinators', 'các điều phối viên hậu cần'],
  ['university deans', 'các trưởng khoa đại học'],
  ['economic historians', 'các nhà sử học kinh tế'],
  ['quality controllers', 'các kiểm soát viên chất lượng'],
  ['emergency paramedics', 'các nhân viên cấp cứu y tế'],
  ['estate valuers', 'các chuyên viên thẩm định bất động sản'],
  ['sound engineers', 'các kỹ sư âm thanh'],
  ['crop scientists', 'các nhà khoa học cây trồng'],
  ['bank auditors', 'các kiểm toán viên ngân hàng'],
  ['bridge inspectors', 'các kỹ sư kiểm định cầu đường'],
  ['coastal guards', 'các nhân viên tuần duyên'],
  ['curriculum designers', 'các chuyên gia thiết kế chương trình học'],
  ['forensic pathologists', 'các bác sĩ pháp y'],
  ['telecom operators', 'các nhà vận hành viễn thông'],
  ['water hydrologists', 'các nhà thủy văn học'],
  ['labor mediators', 'các hòa giải viên lao động'],
  ['aviation mechanics', 'các thợ máy hàng không'],
  ['classical pianists', 'các nghệ sĩ dương cầm cổ điển'],
  ['social workers', 'các nhân viên công tác xã hội'],
  ['antitrust lawyers', 'các luật sư chống độc quyền'],
  ['seismic analysts', 'các chuyên gia phân tích địa chấn'],
  ['pediatric specialists', 'các bác sĩ chuyên khoa nhi'],
  ['merchant sailors', 'các thủy thủ tàu buôn'],
  ['textile artisans', 'các nghệ nhân dệt may'],
  ['grid operators', 'các kỹ sư vận hành lưới điện'],
  ['ethics committees', 'các ủy ban đạo đức'],
  ['drafting teams', 'các nhóm soạn thảo văn bản'],
  ['advisory panels', 'các hội đồng tư vấn'],
  ['inspection crews', 'các đội kiểm tra hiện trường'],
  ['rescue squads', 'các đội cứu hộ chuyên trách'],
  ['monitoring units', 'các đơn vị quan trắc']
];

const SLOT_D_CLOSERS = [
  ['to protect local livelihoods', 'để bảo vệ sinh kế của người dân địa phương'],
  ['to prevent costly delays', 'nhằm ngăn ngừa sự chậm trễ tốn kém'],
  ['to improve operational accuracy', 'để cải thiện độ chính xác khi vận hành'],
  ['to safeguard public welfare', 'nhằm bảo vệ phúc lợi công cộng'],
  ['to maintain long-term stability', 'để duy trì sự ổn định lâu dài'],
  ['to reduce maintenance expenses', 'nhằm cắt giảm chi phí bảo trì'],
  ['to strengthen community trust', 'để củng cố niềm tin của cộng đồng'],
  ['to meet safety benchmarks', 'nhằm đáp ứng các tiêu chuẩn an toàn'],
  ['to avoid legal disputes', 'để tránh các tranh chấp pháp lý'],
  ['to support regional recovery', 'nhằm hỗ trợ quá trình phục hồi khu vực'],
  ['to preserve fragile ecosystems', 'để bảo tồn các hệ sinh thái mỏng manh'],
  ['to enhance service reliability', 'nhằm nâng cao độ tin cậy của dịch vụ'],
  ['to streamline daily workflows', 'để hợp lý hóa quy trình làm việc hàng ngày'],
  ['to ensure fair allocation', 'nhằm đảm bảo việc phân bổ công bằng'],
  ['to minimize financial exposure', 'để giảm thiểu rủi ro tài chính'],
  ['to uphold professional ethics', 'nhằm giữ vững đạo đức nghề nghiệp'],
  ['to boost export competitiveness', 'để thúc đẩy năng lực cạnh tranh xuất khẩu'],
  ['to verify experimental findings', 'nhằm kiểm chứng các kết quả thực nghiệm'],
  ['to resolve technical bottlenecks', 'để giải quyết các điểm nghẽn kỹ thuật'],
  ['to foster cross-border cooperation', 'nhằm thúc đẩy hợp tác xuyên biên giới'],
  ['to protect cultural heritage', 'để bảo vệ di sản văn hóa'],
  ['to curb resource wastage', 'nhằm hạn chế tình trạng lãng phí tài nguyên'],
  ['to accelerate project delivery', 'để đẩy nhanh tiến độ bàn giao dự án'],
  ['to clarify contractual obligations', 'nhằm làm rõ các nghĩa vụ hợp đồng'],
  ['to upgrade outdated infrastructure', 'để nâng cấp cơ sở hạ tầng lỗi thời'],
  ['to mitigate seasonal hazards', 'nhằm giảm nhẹ các mối nguy hiểm theo mùa'],
  ['to guide junior trainees', 'để hướng dẫn các thực tập sinh mới'],
  ['to stabilize supply chains', 'nhằm ổn định các chuỗi cung ứng'],
  ['to satisfy audit requirements', 'để đáp ứng các yêu cầu kiểm toán'],
  ['to encourage civic participation', 'nhằm khuyến khích sự tham gia của công dân'],
  ['to optimize energy consumption', 'để tối ưu hóa mức tiêu thụ năng lượng'],
  ['to document historical trends', 'nhằm ghi chép lại các xu hướng lịch sử'],
  ['to prevent equipment failure', 'để ngăn chặn sự cố hỏng hóc thiết bị'],
  ['to improve patient outcomes', 'nhằm cải thiện kết quả điều trị cho bệnh nhân'],
  ['to secure external funding', 'để đảm bảo nguồn vốn tài trợ bên ngoài'],
  ['to promote workplace harmony', 'nhằm thúc đẩy sự hòa thuận nơi làm việc'],
  ['to refine forecasting models', 'để tinh chỉnh các mô hình dự báo'],
  ['to protect endangered habitats', 'nhằm bảo vệ sinh cảnh của các loài nguy cấp'],
  ['to restore damaged facilities', 'để khôi phục các cơ sở vật chất bị hư hại'],
  ['to comply with statutory rules', 'nhằm tuân thủ các quy định pháp luật'],
  ['to balance regional budgets', 'để cân đối ngân sách địa phương'],
  ['to address resident complaints', 'nhằm giải quyết khiếu nại của cư dân'],
  ['to expand educational access', 'để mở rộng cơ hội tiếp cận giáo dục'],
  ['to reinforce structural foundations', 'nhằm gia cố nền móng công trình'],
  ['to monitor water quality', 'để giám sát chất lượng nguồn nước'],
  ['to prevent market manipulation', 'nhằm ngăn chặn hành vi thao túng thị trường'],
  ['to assist vulnerable households', 'để hỗ trợ các hộ gia đình dễ bị tổn thương'],
  ['to modernize archival records', 'nhằm hiện đại hóa hồ sơ lưu trữ'],
  ['to sustain agricultural yields', 'để duy trì năng suất nông nghiệp'],
  ['to coordinate relief efforts', 'nhằm điều phối các nỗ lực cứu trợ'],
  ['to eliminate administrative overlap', 'để loại bỏ sự chồng chéo hành chính'],
  ['to validate diagnostic procedures', 'nhằm xác nhận quy trình chẩn đoán'],
  ['to protect consumer privacy', 'để bảo vệ quyền riêng tư của người tiêu dùng'],
  ['to lower carbon emissions', 'nhằm cắt giảm lượng khí thải carbon'],
  ['to strengthen border security', 'để tăng cường an ninh biên giới'],
  ['to facilitate scholarly exchange', 'nhằm tạo thuận lợi cho trao đổi học thuật'],
  ['to improve transit efficiency', 'để nâng cao hiệu quả giao thông công cộng'],
  ['to safeguard marine biodiversity', 'nhằm bảo vệ đa dạng sinh học biển'],
  ['to prevent soil erosion', 'để chống xói mòn đất'],
  ['to support small enterprises', 'nhằm hỗ trợ các doanh nghiệp nhỏ'],
  ['to ensure transparent governance', 'để đảm bảo quản trị minh bạch'],
  ['to reduce workplace accidents', 'nhằm giảm thiểu tai nạn lao động'],
  ['to enhance digital resilience', 'để nâng cao khả năng chống chịu số'],
  ['to preserve rare manuscripts', 'nhằm bảo quản các bản thảo quý hiếm'],
  ['to contain infectious outbreaks', 'để khống chế các đợt bùng phát dịch bệnh'],
  ['to improve rural connectivity', 'nhằm cải thiện kết nối vùng nông thôn'],
  ['to encourage sustainable tourism', 'để khuyến khích du lịch bền vững'],
  ['to resolve boundary disagreements', 'nhằm giải quyết các bất đồng về ranh giới'],
  ['to upgrade laboratory instruments', 'để nâng cấp các thiết bị phòng thí nghiệm'],
  ['to protect intellectual property', 'nhằm bảo vệ quyền sở hữu trí tuệ'],
  ['to streamline customs clearance', 'để đơn giản hóa thủ tục thông quan'],
  ['to promote clean manufacturing', 'nhằm thúc đẩy sản xuất sạch'],
  ['to strengthen flood defenses', 'để củng cố hệ thống đê điều chống lũ'],
  ['to improve dietary standards', 'nhằm nâng cao tiêu chuẩn dinh dưỡng'],
  ['to verify financial disclosures', 'để xác minh các báo cáo công bố tài chính'],
  ['to foster artistic innovation', 'nhằm nuôi dưỡng sự sáng tạo nghệ thuật'],
  ['to prevent timber smuggling', 'để ngăn chặn nạn buôn lậu gỗ'],
  ['to enhance maritime navigation', 'nhằm cải thiện an toàn hàng hải'],
  ['to support post-harvest storage', 'để hỗ trợ bảo quản sau thu hoạch'],
  ['to ensure equitable taxation', 'nhằm đảm bảo hệ thống thuế công bằng']
];

const NOUN_PREDICATES = [
  ['carefully documented the', 'đã ghi chép cẩn thận về'],
  ['thoroughly examined every', 'đã kiểm tra kỹ lưỡng từng'],
  ['publicly addressed the', 'đã công khai giải quyết'],
  ['formally reviewed the', 'đã chính thức rà soát'],
  ['closely monitored the', 'đã theo dõi sát sao'],
  ['openly debated the', 'đã thảo luận cởi mở về'],
  ['jointly evaluated the', 'đã cùng nhau đánh giá'],
  ['promptly investigated the', 'đã nhanh chóng điều tra'],
  ['systematically analyzed the', 'đã phân tích có hệ thống'],
  ['accurately measured the', 'đã đo lường chính xác'],
  ['cautiously assessed the', 'đã thẩm định thận trọng'],
  ['repeatedly highlighted the', 'đã nhiều lần nhấn mạnh'],
  ['immediately reported the', 'đã lập tức báo cáo về'],
  ['independently verified the', 'đã kiểm chứng độc lập'],
  ['quietly observed the', 'đã lặng lẽ quan sát'],
  ['successfully managed the', 'đã xử lý thành công'],
  ['strictly regulated the', 'đã quản lý nghiêm ngặt'],
  ['actively supported the', 'đã tích cực hỗ trợ'],
  ['decisively resolved the', 'đã giải quyết dứt khoát'],
  ['patiently explained the', 'đã kiên nhẫn giải thích']
];

const VERB_PREDICATES = [
  ['decided to', 'đã quyết định'],
  ['agreed to', 'đã đồng ý'],
  ['managed to', 'đã xoay xở để'],
  ['prepared to', 'đã chuẩn bị để'],
  ['offered to', 'đã đề nghị'],
  ['promised to', 'đã cam kết'],
  ['chose to', 'đã lựa chọn'],
  ['strove to', 'đã nỗ lực'],
  ['endeavored to', 'đã cố gắng'],
  ['proceeded to', 'đã tiến hành'],
  ['volunteered to', 'đã tình nguyện'],
  ['opted to', 'đã chọn phương án'],
  ['learned to', 'đã học cách'],
  ['helped to', 'đã góp sức'],
  ['sought to', 'đã tìm cách'],
  ['intended to', 'đã dự định'],
  ['wished to', 'đã mong muốn'],
  ['preferred to', 'đã ưu tiên'],
  ['determined to', 'đã quyết tâm'],
  ['resolved to', 'đã kiên quyết']
];

const ADJ_PREDICATES = [
  ['remained remarkably', 'vẫn giữ được sự'],
  ['proved exceptionally', 'đã chứng tỏ mức độ'],
  ['appeared genuinely', 'trông thực sự'],
  ['became increasingly', 'đã trở nên ngày càng'],
  ['stayed consistently', 'luôn duy trì trạng thái'],
  ['seemed surprisingly', 'dường như khá'],
  ['felt deeply', 'cảm thấy vô cùng'],
  ['looked distinctly', 'nhìn có vẻ rất'],
  ['turned noticeably', 'đã chuyển biến rõ rệt theo hướng'],
  ['grew steadily', 'đã phát triển đều đặn theo hướng'],
  ['stood firmly', 'luôn đứng vững ở tư thế'],
  ['acted remarkably', 'đã hành xử hết sức'],
  ['proved undeniably', 'đã chứng minh rõ tính chất'],
  ['remained fundamentally', 'về cơ bản vẫn rất'],
  ['appeared unusually', 'xuất hiện với vẻ khác thường và'],
  ['stayed thoroughly', 'vẫn hoàn toàn']
];

const ADV_PREDICATES = [
  ['handled the assignment', 'đã xử lý nhiệm vụ một cách'],
  ['completed the inspection', 'đã hoàn tất đợt thanh tra một cách'],
  ['conducted the interview', 'đã thực hiện cuộc phỏng vấn một cách'],
  ['organized the ceremony', 'đã tổ chức buổi lễ một cách'],
  ['managed the transition', 'đã điều hành quá trình chuyển đổi một cách'],
  ['delivered the keynote', 'đã trình bày bài diễn văn một cách'],
  ['resolved the disagreement', 'đã giải quyết bất đồng một cách'],
  ['executed the maneuver', 'đã thực hiện thao tác một cách'],
  ['coordinated the operation', 'đã điều phối chiến dịch một cách'],
  ['reviewed the manuscript', 'đã thẩm định bản thảo một cách'],
  ['negotiated the settlement', 'đã đàm phán thỏa thuận một cách'],
  ['operated the machinery', 'đã vận hành máy móc một cách'],
  ['answered the inquiry', 'đã trả lời chất vấn một cách'],
  ['prepared the documentation', 'đã chuẩn bị hồ sơ một cách'],
  ['guided the expedition', 'đã dẫn dắt đoàn thám hiểm một cách'],
  ['supervised the construction', 'đã giám sát công trình một cách']
];


// --- Mảng tổ hợp Collocation 2 chiều (dòng 1793-1833) ---
        }
      }

      // 2D combinatoric collocation synthesis if 1D pool reached its <3 skeleton cap
      if (acceptedColls.length < 2) {
        const N_VERBS = [
          ['examine', 'kiểm tra'], ['evaluate', 'đánh giá'], ['monitor', 'giám sát'], ['observe', 'quan sát'],
          ['record', 'ghi nhận'], ['measure', 'đo lường'], ['assess', 'thẩm định'], ['identify', 'xác định'],
          ['discover', 'phát hiện'], ['reveal', 'hé lộ'], ['explain', 'giải thích'], ['describe', 'mô tả'],
          ['discuss', 'thảo luận'], ['review', 'rà soát'], ['study', 'nghiên cứu'], ['explore', 'khám phá'],
          ['confirm', 'xác nhận'], ['verify', 'kiểm chứng'], ['document', 'lập tư liệu'], ['report', 'báo cáo'],
          ['prevent', 'ngăn ngừa'], ['reduce', 'làm giảm'], ['minimize', 'giảm thiểu'], ['control', 'kiểm soát'],
          ['handle', 'xử lý'], ['resolve', 'giải quyết'], ['overcome', 'vượt qua'], ['preserve', 'bảo tồn'],
          ['restore', 'khôi phục'], ['maintain', 'duy trì'], ['improve', 'cải thiện'], ['enhance', 'nâng cao'],
          ['strengthen', 'củng cố'], ['expand', 'mở rộng'], ['regulate', 'điều tiết'], ['supervise', 'giám sát'],
          ['inspect', 'thanh tra'], ['detect', 'phát hiện sớm'], ['track', 'theo dõi'], ['compare', 'đối chiếu']
        ];
        const N_ADJS = [
          ['widespread', 'rộng rãi'], ['chronic', 'kéo dài'], ['sudden', 'đột ngột'], ['gradual', 'từ từ'],
          ['unexpected', 'bất ngờ'], ['profound', 'sâu sắc'], ['severe', 'nghiêm trọng'], ['subtle', 'tinh tế'],
          ['persistent', 'dai dẳng'], ['remarkable', 'đáng chú ý'], ['distinct', 'riêng biệt'], ['excessive', 'quá mức'],
          ['adequate', 'thỏa đáng'], ['lasting', 'bền lâu'], ['immediate', 'tức thời'], ['potential', 'tiềm ẩn'],
          ['visible', 'rõ rệt'], ['notable', 'đáng kể'], ['acute', 'cấp tính'], ['steady', 'ổn định'],
          ['strict', 'nghiêm ngặt'], ['thorough', 'kỹ lưỡng'], ['rapid', 'nhanh chóng'], ['intense', 'mãnh liệt'],
          ['constant', 'liên tục'], ['temporary', 'tạm thời'], ['permanent', 'vĩnh viễn'], ['partial', 'một phần'],
          ['direct', 'trực tiếp'], ['formal', 'chính thức'], ['local', 'địa phương'], ['regional', 'cấp vùng'],
          ['global', 'toàn cầu'], ['national', 'quốc gia'], ['domestic', 'trong nước'], ['urban', 'đô thị'],
          ['rural', 'nông thôn'], ['annual', 'hàng năm'], ['daily', 'hàng ngày'], ['initial', 'ban đầu']
        ];
        const V_MODALS = [
          ['decide to', 'quyết định'], ['agree to', 'đồng ý'], ['manage to', 'xoay xở'], ['struggle to', 'nỗ lực'],
          ['prepare to', 'chuẩn bị'], ['begin to', 'bắt đầu'], ['promise to', 'cam kết'], ['offer to', 'đề nghị'],
          ['choose to', 'lựa chọn'], ['learn to', 'học cách'], ['attempt to', 'cố gắng'], ['hesitate to', 'ngần ngại'],
          ['refuse to', 'từ chối'], ['expect to', 'kỳ vọng'], ['hope to', 'hy vọng'], ['prefer to', 'ưu tiên'],
          ['volunteer to', 'tình nguyện'], ['intend to', 'dự định'], ['opt to', 'chọn cách'], ['dare to', 'dám']
        ];
        const V_ADVS = [
          ['thoroughly', 'kỹ lưỡng'], ['accurately', 'chính xác'], ['promptly', 'nhanh chóng'], ['decisively', 'dứt khoát'],
          ['consistently', 'nhất quán'], ['gradually', 'từ từ'], ['deliberately', 'có chủ đích'], ['voluntarily', 'tự nguyện'],
          ['independently', 'độc lập'], ['openly', 'công khai'], ['quietly', 'lặng lẽ'], ['firmly', 'kiên quyết'],
          ['strictly', 'nghiêm ngặt'], ['closely', 'chặt chẽ'], ['actively', 'tích cực'], ['directly', 'trực tiếp'],
          ['formally', 'chính thức'], ['publicly', 'trước công chúng'], ['privately', 'riêng tư'], ['regularly', 'đều đặn'],

// --- Mảng bổ ngữ VERB_COMPLEMENTS và ADJ_COMPLEMENTS (dòng 1972-2040) ---
    }
  }

  console.log(`Examples kept/restored from authentic sources: ${examplesKeptOrRestored}`);
  console.log(`Records needing bespoke N-gram-unique example: ${recordsNeedingExample.length}`);

  const VERB_COMPLEMENTS = [
    ['current operations', 'hoạt động hiện tại'],
    ['pending cases', 'các hồ sơ tồn đọng'],
    ['local initiatives', 'các sáng kiến địa phương'],
    ['key procedures', 'các quy trình chính'],
    ['daily schedules', 'lịch trình hàng ngày'],
    ['project milestones', 'các cột mốc dự án'],
    ['safety standards', 'tiêu chuẩn an toàn'],
    ['budget allocations', 'việc phân bổ ngân sách'],
    ['field operations', 'hoạt động thực địa'],
    ['internal records', 'hồ sơ nội bộ'],
    ['regional plans', 'kế hoạch vùng'],
    ['contract terms', 'điều khoản hợp đồng'],
    ['technical systems', 'hệ thống kỹ thuật'],
    ['public services', 'dịch vụ công cộng'],
    ['supply networks', 'mạng lưới cung ứng'],
    ['training programs', 'chương trình đào tạo'],
    ['research findings', 'kết quả nghiên cứu'],
    ['policy proposals', 'các đề xuất chính sách'],
    ['market trends', 'xu hướng thị trường'],
    ['design drafts', 'bản thảo thiết kế'],
    ['audit reports', 'báo cáo kiểm toán'],
    ['resource quotas', 'hạn ngạch tài nguyên'],
    ['clinical trials', 'thử nghiệm lâm sàng'],
    ['coastal defenses', 'hệ thống phòng hộ bờ biển'],
    ['transit routes', 'các tuyến giao thông'],
    ['archival files', 'tập hồ sơ lưu trữ'],
    ['energy grids', 'mạng lưới điện năng'],
    ['customs checks', 'khâu kiểm tra hải quan'],
    ['harvest yields', 'sản lượng thu hoạch'],
    ['legal statutes', 'các văn bản luật'],
    ['repair works', 'công tác sửa chữa'],
    ['funding requests', 'yêu cầu cấp vốn']
  ];

  const ADJ_COMPLEMENTS = [
    ['in practice', 'trên thực tế'],
    ['under pressure', 'dưới áp lực'],
    ['on site', 'tại hiện trường'],
    ['during trials', 'qua đợt thử nghiệm'],
    ['by comparison', 'khi đối chiếu'],
    ['over time', 'theo thời gian'],
    ['at work', 'trong công việc'],
    ['in public', 'trước công chúng'],
    ['after review', 'sau đợt rà soát'],
    ['upon inspection', 'khi kiểm tra'],
    ['across regions', 'giữa các vùng'],
    ['in debates', 'trong cuộc tranh luận'],
    ['for trainees', 'đối với học viên'],
    ['for residents', 'đối với cư dân'],
    ['in clinics', 'tại phòng khám'],
    ['in court', 'tại phiên tòa'],
    ['for planners', 'với nhà quy hoạch'],
    ['for auditors', 'với kiểm toán viên'],
    ['in workshops', 'tại phân xưởng'],
    ['in archives', 'trong kho lưu trữ'],
    ['at sea', 'trên biển'],
    ['in winter', 'vào mùa đông'],
    ['in summer', 'vào mùa hè'],
    ['for exports', 'đối với hàng xuất khẩu'],
    ['in classrooms', 'trong lớp học'],
    ['on stage', 'trên sân khấu'],
    ['in laboratories', 'trong phòng thí nghiệm'],
```

---

## 2. TÁCH THAY ĐỔI PHASE 6 THEO NGUỒN (PROVENANCE BREAKDOWN TRÊN 5.000 BẢN GHI)

| Hạng mục | Nhóm (a1): Giữ nguyên từ mốc sau Phase 3 | Nhóm (a2): Khôi phục thêm từ file cũ (`pre-apply` / `curated_overrides_208` / `awl`) | Nhóm (b): Viết bằng script ghép bảng (`phase6-backfill`) | Nhóm (c): Viết bằng LLM theo từng từ (`modern_lex_1335..1350`, không có provenance nguồn ngoài) | Tổng cộng |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Ví dụ (`exampleEn` / `exampleVi`)** | **742** | **734** | **3508** | **16** (UNKNOWN external source) | **5.000** |
| **Collocations (`collocations`)** | **1025** | **2073** | **1886** | **16** (UNKNOWN external source) | **5.000** |
| **Ghi nhớ (`detailedNote`)** | **4.984** (0 thay đổi ở Phase 6) | **0** | **0** | **16** (viết mới cho 16 từ top-up) | **5.000** |
| **Lexical Upgrade** | **4.984** (0 thay đổi ở Phase 6) | **0** | **0** | **0** | **5.000** |

> **Nhận xét trung thực**: Trong 734 câu ví dụ ở nhóm (a2) được Phase 6 lấy lại từ `pre-apply-vocabDatabase-4984.json` và `curated_overrides_208.json`, có **525** câu từng bị Gate 3b loại bỏ (hoặc bị lỗi `SPACE_PUNCT`, `CO2_MISSING_VI_TRANSLATION`, v.v.) và chỉ có **209** bản ghi vượt qua toàn bộ bộ lọc Validator + 5 Detector mới.

---

## 3. KIỂM ĐA DẠNG TRÊN NỘI DUNG PHASE 6 (TOP 30 MỞ ĐẦU, CUỐI CÂU, KHUNG COLLOCATION)

### 3.1. Top 30 cụm 3 từ đầu câu (`exampleEn`)
| # | Cụm 3 từ đầu câu | Số từ (bản ghi) |
| :---: | :--- | :---: |
| 1 | `Public health officers` | 34 |
| 2 | `During press briefings,` | 18 |
| 3 | `Among university faculties,` | 16 |
| 4 | `During editorial meetings,` | 15 |
| 5 | `Following environmental assessments,` | 15 |
| 6 | `During diplomatic summits,` | 15 |
| 7 | `Beyond commercial harbors,` | 15 |
| 8 | `Following technological breakthroughs,` | 14 |
| 9 | `Across island archipelagos,` | 14 |
| 10 | `After budgetary reforms,` | 14 |
| 11 | `After structural upgrades,` | 14 |
| 12 | `Across northern provinces,` | 14 |
| 13 | `Across tropical savannas,` | 13 |
| 14 | `Under strict regulations,` | 13 |
| 15 | `Across mountain villages,` | 13 |
| 16 | `Within rural townships,` | 13 |
| 17 | `Among legal scholars,` | 13 |
| 18 | `Inside textile workshops,` | 13 |
| 19 | `Across agricultural valleys,` | 13 |
| 20 | `Beyond national borders,` | 12 |
| 21 | `During quarterly reviews,` | 12 |
| 22 | `Inside archive vaults,` | 12 |
| 23 | `Before product launches,` | 12 |
| 24 | `After independent inspections,` | 12 |
| 25 | `Within pharmaceutical firms,` | 12 |
| 26 | `Before surgical procedures,` | 12 |
| 27 | `After regulatory changes,` | 12 |
| 28 | `Before academic semesters,` | 11 |
| 29 | `Beyond railway terminals,` | 11 |
| 30 | `Under maritime conventions,` | 11 |

### 3.2. Top 30 cụm 4 từ cuối câu (`exampleEn`)
| # | Cụm 4 từ cuối câu | Số từ (bản ghi) |
| :---: | :--- | :---: |
| 1 | `to uphold professional ethics.` | 62 |
| 2 | `to reduce workplace accidents.` | 62 |
| 3 | `to stabilize supply chains.` | 62 |
| 4 | `to safeguard marine biodiversity.` | 61 |
| 5 | `to coordinate relief efforts.` | 61 |
| 6 | `to eliminate administrative overlap.` | 61 |
| 7 | `to clarify contractual obligations.` | 61 |
| 8 | `to prevent soil erosion.` | 60 |
| 9 | `to guide junior trainees.` | 58 |
| 10 | `to improve dietary standards.` | 55 |
| 11 | `to enhance digital resilience.` | 55 |
| 12 | `to enhance service reliability.` | 54 |
| 13 | `to upgrade laboratory instruments.` | 54 |
| 14 | `to prevent market manipulation.` | 54 |
| 15 | `to accelerate project delivery.` | 54 |
| 16 | `to protect intellectual property.` | 54 |
| 17 | `to prevent costly delays.` | 54 |
| 18 | `to secure external funding.` | 53 |
| 19 | `to strengthen flood defenses.` | 53 |
| 20 | `to boost export competitiveness.` | 53 |
| 21 | `to promote workplace harmony.` | 51 |
| 22 | `to upgrade outdated infrastructure.` | 48 |
| 23 | `to satisfy audit requirements.` | 43 |
| 24 | `to reduce maintenance expenses.` | 43 |
| 25 | `to modernize archival records.` | 41 |
| 26 | `to streamline customs clearance.` | 37 |
| 27 | `across timberlands and forests.` | 27 |
| 28 | `to validate diagnostic procedures.` | 24 |
| 29 | `to balance regional budgets.` | 22 |
| 30 | `to ensure fair allocation.` | 21 |

### 3.3. Top 30 khung Collocation sau khi thay headword bằng `{W}`
| # | Khung Collocation (`{W}`) | Số từ (bản ghi) |
| :---: | :--- | :---: |
| 1 | `right to {w}` | 6 |
| 2 | `chance to {w}` | 6 |
| 3 | `avoid {w}` | 5 |
| 4 | `{w} completely` | 5 |
| 5 | `practice {w}` | 5 |
| 6 | `to be in {w}` | 5 |
| 7 | `to be on the {w}` | 5 |
| 8 | `natural {w}` | 4 |
| 9 | `personal {w}` | 4 |
| 10 | `urban {w}` | 4 |
| 11 | `growing {w}` | 4 |
| 12 | `in the {w}` | 4 |
| 13 | `{w} cautiously` | 4 |
| 14 | `artificial {w}` | 4 |
| 15 | `declining {w}` | 4 |
| 16 | `modern {w}` | 4 |
| 17 | `chronic {w}` | 4 |
| 18 | `subtle {w}` | 4 |
| 19 | `{w} gradually` | 4 |
| 20 | `excessive {w}` | 4 |
| 21 | `intense {w}` | 4 |
| 22 | `{w} occasionally` | 4 |
| 23 | `{w} rarely` | 4 |
| 24 | `{w} entirely` | 4 |
| 25 | `domestic {w}` | 4 |
| 26 | `{w} eagerly` | 4 |
| 27 | `{w} reluctantly` | 4 |
| 28 | `collective {w}` | 4 |
| 29 | `complex {w}` | 4 |
| 30 | `simple {w}` | 4 |

---

## 4. KẾT QUẢ 5 DETECTOR MỚI & TRUY VẾT CA `light` (BỔ SUNG A, B, C, D)

### 4.1. Bổ sung A — Truy vết chi tiết ca `light` (`id: "vocab_2612"`)
- **Dữ liệu hiện tại (sau Phase 6)**:
  - `id`: `"vocab_2612"`, `word`: `"light"`, `pos`: `"adv"`, `topic`: `"Health"`, `meaning`: `"Ánh sáng, nguồn ánh sáng; mặt trời"`.
  - `exampleEn`: `"Labor mediators operated the machinery light during trials across northern provinces."`
  - `exampleVi`: `"Các hòa giải viên lao động đã vận hành máy móc một cách ánh sáng qua đợt thử nghiệm trên khắp các tỉnh phía bắc."`
  - `collocations`: `["light sleeper (ngủ tỉnh, dễ thức)", "listen light (lắng nghe ánh sáng)", "speak light (phát biểu ánh sáng)"]`
- **Truy vết nguồn gốc từng trường**:
  1. `pos: "adv"` và `topic: "Health"` **CÓ SẴN từ bản `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json`** (và giữ nguyên trong `backup/pre-apply-vocabDatabase-4984.json` cũng như sau Gate 3b vì quy tắc N2 cấm sửa `pos` và `topic`). Nguyên nhân gốc: ở script khởi tạo DB ban đầu trước Phase 1, từ `light` có nhiều từ loại trong từ điển nhưng bị gán nhầm `pos: "adv"` và chia vào lô chủ đề `Health`.
  2. Tại mốc sau Phase 3 (Gate 3b), câu mẫu cũ của `light` bị lọc xoá về `exampleEn: ""`, `collocations: ["light sleeper (ngủ tỉnh, dễ thức)"]`.
  3. Tại Phase 6, script `scripts/phase6-backfill-and-finalize-5000.mjs` đọc `r.pos === "adv"` và `mShort = "ánh sáng"`:
     - Ghép `ADV_COLL_FRAMES` sinh ra `"listen light (lắng nghe ánh sáng)"` và `"speak light (phát biểu ánh sáng)"`.
     - Ghép `SLOT_B_SUBJECTS[64]` (`"Labor mediators"`) + `ADV_PREDICATES[11]` (`"operated the machinery"` / `"đã vận hành máy móc một cách"`) + `"light"` (`"ánh sáng"`) + `ADJ_COMPLEMENTS[3]` (`"during trials"`) + `SLOT_A_OPENERS[0]` (`"across northern provinces"`), tạo ra câu tiếng Anh sai ngữ pháp và câu tiếng Việt vô nghĩa `"...đã vận hành máy móc một cách ánh sáng..."`.

### 4.2. Detector POS-SLOT (Bổ sung B) — Tổng số từ vi phạm: **721** từ
30 mẫu tiêu biểu:
| # | ID | Headword | POS khai báo | Nghĩa hiện tại | Câu ví dụ / Collocation sai vị trí từ loại |
| :---: | :--- | :--- | :---: | :--- | :--- |
| 1 | `deviant` | **deviant** | `adj` | Lệch chuẩn, lệch khỏi quy tắc/tiêu chuẩn xã hội thông thường | copula_adv_adj_slot: "Senior engineers remained remarkably deviant in practice to protect local livelihoods." (word="deviant", pos="adj", meaning="Lệch chuẩn, lệch khỏi quy tắc/tiêu chuẩn xã hội thông thường") |
| 2 | `abnormal` | **abnormal** | `adj` | không bình thường, khác thường; dị thường | copula_adv_adj_slot: "Museum curators seemed surprisingly abnormal on stage to prevent market manipulation." (word="abnormal", pos="adj", meaning="không bình thường, khác thường; dị thường") |
| 3 | `absolute` | **absolute** | `adj` | tuyệt đối, hoàn toàn; thuần tuý, nguyên chất; chuyên chế, độc đoán | copula_adv_adj_slot: "Agricultural advisors grew steadily absolute for residents to secure external funding." (word="absolute", pos="adj", meaning="tuyệt đối, hoàn toàn; thuần tuý, nguyên chất; chuyên chế, độc đoán") |
| 4 | `absurd` | **absurd** | `adj` | vô lý; ngu xuẩn, ngớ ngẩn; buồn cười, lố bịch | copula_adv_adj_slot: "Clinical nurses remained fundamentally absurd under pressure to accelerate project delivery." (word="absurd", pos="adj", meaning="vô lý; ngu xuẩn, ngớ ngẩn; buồn cười, lố bịch") |
| 5 | `abundant` | **abundant** | `adj` | phong phú, nhiều, chan chứa; thừa thãi, dư dật | copula_adv_adj_slot: "Safety auditors remained remarkably abundant for planners to secure external funding." (word="abundant", pos="adj", meaning="phong phú, nhiều, chan chứa; thừa thãi, dư dật") |
| 6 | `accessory` | **accessory** | `adj` | đồ phụ tùng; vật phụ thuộc; đồ thêm vào; kẻ tòng phạm, kẻ a tòng, kẻ đồng loã | copula_adv_adj_slot: "Marine ecologists appeared genuinely accessory in laboratories to upgrade laboratory instruments." (word="accessory", pos="adj", meaning="đồ phụ tùng; vật phụ thuộc; đồ thêm vào; kẻ tòng phạm, kẻ a tòng, kẻ đồng loã") |
| 7 | `acid` | **acid** | `adj` | Axit; chất chua | copula_adv_adj_slot: "Railway dispatchers acted remarkably acid in public to accelerate project delivery." (word="acid", pos="adj", meaning="Axit; chất chua") |
| 8 | `across` | **across** | `adv` | qua, ngang, ngang qua; bắt chéo, chéo nhau, chéo chữ thập | adv_slot_after_object: "Tax commissioners guided the expedition across in summer to secure external funding." (word="across", pos="adv") |
| 9 | `actual` | **actual** | `adj` | thật sự, thật, thực tế, có thật; hiện tại, hiện thời; hiện nay | copula_adv_adj_slot: "Patent examiners proved exceptionally actual over time to prevent market manipulation." (word="actual", pos="adj", meaning="thật sự, thật, thực tế, có thật; hiện tại, hiện thời; hiện nay") |
| 10 | `additional` | **additional** | `adj` | thêm vào, phụ vào, tăng thêm | copula_adv_adj_slot: "Forensic pathologists felt deeply additional in laboratories after curriculum revisions." (word="additional", pos="adj", meaning="thêm vào, phụ vào, tăng thêm") |
| 11 | `advanced` | **advanced** | `adj` | tiên tiến, tiến bộ, cấp tiến; cao, cấp cao | copula_adv_adj_slot: "Coastal guards stayed thoroughly advanced in debates to prevent market manipulation." (word="advanced", pos="adj", meaning="tiên tiến, tiến bộ, cấp tiến; cao, cấp cao") |
| 12 | `adventurous` | **adventurous** | `adj` | thích phiêu lưu, thích mạo hiểm, phiêu lưu, mạo hiểm; liều lĩnh | copula_adv_adj_slot: "Monitoring units stayed consistently adventurous in practice before annual audits." (word="adventurous", pos="adj", meaning="thích phiêu lưu, thích mạo hiểm, phiêu lưu, mạo hiểm; liều lĩnh") |
| 13 | `advertise` | **advertise** | `verb` | báo cho biết, báo cho ai biết trước; quảng cáo (hàng) | infinitive_to_slot_with_noun_meaning: "Labor mediators opted to advertise funding requests to secure external funding." (meaning="báo cho biết, báo cho ai biết trước; quảng cáo (hàng)") |
| 14 | `affectionate` | **affectionate** | `adj` | thương yêu, yêu mến, âu yếm; trìu mến | copula_adv_adj_slot: "Social workers seemed surprisingly affectionate upon inspection to upgrade laboratory instruments." (word="affectionate", pos="adj", meaning="thương yêu, yêu mến, âu yếm; trìu mến") |
| 15 | `alike` | **alike** | `adv` | giống, tương tự; giống nhau, như nhau, đều nhau | adv_slot_after_object: "School principals executed the maneuver alike during trials to safeguard marine biodiversity." (word="alike", pos="adv") |
| 16 | `allergic` | **allergic** | `adj` | dị ứng; dễ có ác cảm | copula_adv_adj_slot: "Agricultural advisors turned noticeably allergic after review to secure external funding." (word="allergic", pos="adj", meaning="dị ứng; dễ có ác cảm") |
| 17 | `alone` | **alone** | `adj` | một mình, trơ trọi, cô độc, đơn độc; riêng, chỉ có | copula_adv_adj_slot: "Weather forecasters stayed thoroughly alone in public under strict regulations." (word="alone", pos="adj", meaning="một mình, trơ trọi, cô độc, đơn độc; riêng, chỉ có") |
| 18 | `ambitious` | **ambitious** | `adj` | có nhiều hoài bão, có nhiều khát vọng; có nhiều tham vọng | copula_adv_adj_slot: "Financial regulators felt deeply ambitious in clinics to secure external funding." (word="ambitious", pos="adj", meaning="có nhiều hoài bão, có nhiều khát vọng; có nhiều tham vọng") |
| 19 | `ample` | **ample** | `adj` | rộng, lụng thụng; nhiều, phong phú, dư dật | copula_adv_adj_slot: "Weather forecasters grew steadily ample for patients to prevent market manipulation." (word="ample", pos="adj", meaning="rộng, lụng thụng; nhiều, phong phú, dư dật") |
| 20 | `analytical` | **analytical** | `adj` | dùng phép phân tích; dùng phép giải tích | copula_adv_adj_slot: "Tax commissioners remained fundamentally analytical for auditors to secure external funding." (word="analytical", pos="adj", meaning="dùng phép phân tích; dùng phép giải tích") |
| 21 | `anchor` | **anchor** | `verb` | cái neo, mỏ neo; neo sắt, mấu neo | infinitive_to_slot_with_noun_meaning: "Energy consultants intended to anchor customs checks to upgrade laboratory instruments." (meaning="cái neo, mỏ neo; neo sắt, mấu neo") |
| 22 | `angular` | **angular** | `adj` | góc; có góc, có góc cạnh | copula_adv_adj_slot: "Fishery wardens proved exceptionally angular over time to accelerate project delivery." (word="angular", pos="adj", meaning="góc; có góc, có góc cạnh") |
| 23 | `announce` | **announce** | `verb` | báo, loan báo, thông tri; công bố, tuyên bố | infinitive_to_slot_with_noun_meaning: "Economic historians prepared to announce key procedures to prevent market manipulation." (meaning="báo, loan báo, thông tri; công bố, tuyên bố") |
| 24 | `antarctic` | **antarctic** | `adj` | Nam cực; (thuộc) phương nam; ở về phía Nam cực | copula_adv_adj_slot: "Ethics committees stayed thoroughly antarctic in public beyond alpine pastures." (word="antarctic", pos="adj", meaning="Nam cực; (thuộc) phương nam; ở về phía Nam cực") |
| 25 | `anxious` | **anxious** | `adj` | áy náy, lo âu, lo lắng, băn khoăn; ước ao, khao khát; khắc khoải | copula_adv_adj_slot: "Monitoring units became increasingly anxious at ports across desert oases." (word="anxious", pos="adj", meaning="áy náy, lo âu, lo lắng, băn khoăn; ước ao, khao khát; khắc khoải") |
| 26 | `apart` | **apart** | `adv` | về một bên, qua một bên; riêng ra, xa ra; apart from ngoài... ra | adv_slot_after_object: "Water hydrologists completed the inspection apart in winter to safeguard marine biodiversity." (word="apart", pos="adv") |
| 27 | `appealing` | **appealing** | `adj` | van lơn, cầu khẩn; cảm động, thương tâm, làm mủi lòng | copula_adv_adj_slot: "Pediatric specialists felt deeply appealing in clinics to accelerate project delivery." (word="appealing", pos="adj", meaning="van lơn, cầu khẩn; cảm động, thương tâm, làm mủi lòng") |
| 28 | `appreciable` | **appreciable** | `adj` | có thể đánh giá được; thấy rõ được | copula_adv_adj_slot: "Factory supervisors proved exceptionally appreciable under pressure under emergency protocols." (word="appreciable", pos="adj", meaning="có thể đánh giá được; thấy rõ được") |
| 29 | `appreciative` | **appreciative** | `adj` | biết đánh giá, biết thưởng thức; khen ngợi, đánh giá cao, tán thưởng | copula_adv_adj_slot: "Local magistrates stayed thoroughly appreciative at ports to safeguard marine biodiversity." (word="appreciative", pos="adj", meaning="biết đánh giá, biết thưởng thức; khen ngợi, đánh giá cao, tán thưởng") |
| 30 | `apt` | **apt** | `adj` | có khuynh hướng hay, dễ; có khả năng, có thể | copula_adv_adj_slot: "Hospital surgeons proved exceptionally apt over time to enhance service reliability." (word="apt", pos="adj", meaning="có khuynh hướng hay, dễ; có khả năng, có thể") |

### 4.3. Detector NGHIA-POS (Bổ sung C) — Tổng số từ vi phạm: **264** từ
- Phân bố theo cặp `pos khai báo -> loại từ theo nghĩa tiếng Việt`:
  - `verb->noun_meaning`: **211** từ
  - `adj->noun_meaning`: **39** từ
  - `adv->noun_meaning`: **5** từ
  - `adv->non_adv_meaning`: **9** từ

30 mẫu tiêu biểu:
| # | ID | Headword | POS khai báo | Nghĩa hiện tại | Loại lệch |
| :---: | :--- | :--- | :---: | :--- | :--- |
| 1 | `administer` | **administer** | `verb` | quản trị, thi hành, cấp phát | `verb->noun_meaning` |
| 2 | `adult` | **adult** | `adj` | người lớn, người đã trưởng thành; trưởng thành | `adj->noun_meaning` |
| 3 | `advertise` | **advertise** | `verb` | báo cho biết, báo cho ai biết trước; quảng cáo (hàng) | `verb->noun_meaning` |
| 4 | `anchor` | **anchor** | `verb` | cái neo, mỏ neo; neo sắt, mấu neo | `verb->noun_meaning` |
| 5 | `announce` | **announce** | `verb` | báo, loan báo, thông tri; công bố, tuyên bố | `verb->noun_meaning` |
| 6 | `article` | **article** | `verb` | bài báo; điều khoản, mục | `verb->noun_meaning` |
| 7 | `bead` | **bead** | `verb` | hạt hột (của chuỗi hạt); giọt, hạt | `verb->noun_meaning` |
| 8 | `bill` | **bill** | `verb` | cái kéo liềm (để tỉa cành cây trên cao); cái kích (một thứ vũ khí) | `verb->noun_meaning` |
| 9 | `blink` | **blink** | `verb` | cái nháy mắt, cái chớp mắt; ánh lửa chập chờn, ánh lửa lung linh, ánh sáng nhấp nháy | `verb->noun_meaning` |
| 10 | `bloom` | **bloom** | `verb` | hoa; sự ra hoa | `verb->noun_meaning` |
| 11 | `blossom` | **blossom** | `verb` | hoa (của cây ăn quả); sự hứa hẹn, niềm hy vọng | `verb->noun_meaning` |
| 12 | `bolt` | **bolt** | `adv` | cái sàng, máy sàng; cái rây; sàng; rây | `adv->noun_meaning` |
| 13 | `bourgeois` | **bourgeois** | `adj` | người tư sản; giai cấp tư sản | `adj->noun_meaning` |
| 14 | `bowl` | **bowl** | `verb` | cái bát; bát (đầy) | `verb->noun_meaning` |
| 15 | `brace` | **brace** | `verb` | vật (để) nối; trụ chống, thanh giằng | `verb->noun_meaning` |
| 16 | `bump` | **bump** | `adv` | tiếng vạc kêu; kêu (vạc); kêu như vạc | `adv->noun_meaning` |
| 17 | `butter` | **butter** | `verb` | lời nịnh hót; sự bợ đỡ, sự nịnh nọt đê tiện; làm ra bộ đoan trang; màu mè | `verb->noun_meaning` |
| 18 | `buzz` | **buzz** | `verb` | tiếng vo vo (sâu bọ); tiếng vù vù (máy bay); tiếng rì rầm; tiêng ồn ào; tin đồn | `verb->noun_meaning` |
| 19 | `bypass` | **bypass** | `verb` | đường vòng (để tránh một vị trí nào trên đường chính, để tránh ùn xe lại...); đường rẽ, sun | `verb->noun_meaning` |
| 20 | `cane` | **cane** | `verb` | cây trúc, cây mía ((cũng) sugar cane); cây lau; cây mây, sợi mây (để đan mặt ghế...) | `verb->noun_meaning` |
| 21 | `carol` | **carol** | `verb` | bài hát mừng ((thường) vào dịp lễ Nô-en); tiếng hót ríu rít (chim) | `verb->noun_meaning` |
| 22 | `champion` | **champion** | `adj` | người vô địch, nhà quán quân; được giải nhất; vô địch, quán quân | `adj->noun_meaning` |
| 23 | `circle` | **circle** | `verb` | đường tròn, hình tròn; sự tuần hoàn | `verb->noun_meaning` |
| 24 | `clap` | **clap** | `verb` | tiếng vỗ, tiếng kêu vang, tiếng nổ vang (sét đánh); sự vỗ; cái vỗ | `verb->noun_meaning` |
| 25 | `clash` | **clash** | `verb` | tiếng chan chát, tiếng loảng xoảng; sự xung đột, sự va chạm, sự mâu thuẫn, sự bất đồng | `verb->noun_meaning` |
| 26 | `clasp` | **clasp** | `verb` | cái móc, cái gài; sự siết chặt (tay), sự ôm chặt (ai) | `verb->noun_meaning` |
| 27 | `clip` | **clip** | `verb` | cái ghim, cái cặp, cái kẹp; cái nạp đạn | `verb->noun_meaning` |
| 28 | `cluster` | **cluster** | `verb` | đám, bó, cụm; đàn, bầy; mọc thành đám, mọc thành cụm (cây cối); ra thành cụm (hoa quả) | `verb->noun_meaning` |
| 29 | `combat` | **combat** | `verb` | trận, trận đấu, trận đánh, trận chiến đấu; đánh nhau, chiến đấu | `verb->noun_meaning` |
| 30 | `comment` | **comment** | `verb` | lời bình luận; lời chú giải, lời chú thích, lời dẫn giải | `verb->noun_meaning` |

### 4.4. Detector VI-VO-NGHIA (Bổ sung D — "một cách" + danh từ) — Tổng số từ vi phạm: **70** từ
30 mẫu tiêu biểu:
| # | ID | Headword | POS | Nghĩa | Chi tiết câu/cụm tiếng Việt vô nghĩa |
| :---: | :--- | :--- | :---: | :--- | :--- |
| 1 | `slender` | **slender** | `adj` | Thon thả, thanh mảnh, uyển chuyển duyên dáng (khen ngợi) | exampleVi_mot_cach_noun: "Nữ vũ công ba-lê có một vóc dáng thanh mảnh và duyên dáng một cách đáng kinh ngạc." |
| 2 | `cognitive` | **cognitive** | `adj` | thuộc về nhận thức, trí tuệ tư duy | coll_mot_cach_noun: "remarkably cognitive (thuộc về nhận thức một cách đáng ngạc nhiên)" |
| 3 | `bloom` | **bloom** | `verb` | hoa; sự ra hoa | coll_verb_frame_with_noun_meaning: "bloom thoroughly (hoa một cách kỹ lưỡng)" (meaning="hoa; sự ra hoa") |
| 4 | `blossom` | **blossom** | `verb` | hoa (của cây ăn quả); sự hứa hẹn, niềm hy vọng | coll_verb_frame_with_noun_meaning: "blossom accurately (hoa một cách chính xác)" (meaning="hoa (của cây ăn quả); sự hứa hẹn, niềm hy vọng") |
| 5 | `bolt` | **bolt** | `adv` | cái sàng, máy sàng; cái rây; sàng; rây | exampleVi_mot_cach_noun: "Các chuyên gia thực vật học đã tổ chức buổi lễ một cách cái sàng trong tình huống khẩn để đảm bảo nguồn vốn tài trợ bên ngoài." |
| 6 | `bowl` | **bowl** | `verb` | cái bát; bát (đầy) | coll_verb_frame_with_noun_meaning: "bowl privately (cái bát một cách riêng tư)" (meaning="cái bát; bát (đầy)") |
| 7 | `clasp` | **clasp** | `verb` | cái móc, cái gài; sự siết chặt (tay), sự ôm chặt (ai) | coll_verb_frame_with_noun_meaning: "clasp openly (cái móc một cách công khai)" (meaning="cái móc, cái gài; sự siết chặt (tay), sự ôm chặt (ai)") |
| 8 | `considerably` | **considerably** | `adv` | đáng kể, lớn lao, nhiều | exampleVi_mot_cach_noun: "Các chuyên gia thiết kế chương trình học đã trả lời chất vấn một cách đáng kể sau đợt rà soát trong giới chuyên gia giàu kinh nghiệm." |
| 9 | `countless` | **countless** | `adj` | vô số, vô kể, không đếm xuể | coll_mot_cach_noun: "remarkably countless (vô số một cách đáng ngạc nhiên)" |
| 10 | `courteous` | **courteous** | `adj` | lịch sự, nhã nhặn | coll_mot_cach_noun: "remarkably courteous (lịch sự một cách đáng ngạc nhiên)" |
| 11 | `currently` | **currently** | `adv` | hiện thời, hiện nay | exampleVi_adv_slot_with_non_adv_meaning: "Bên ngoài các thủ phủ cấp tỉnh, các ủy viên hội đồng thị trấn đã điều hành quá trình chuyển đổi một cách hiện thời đối với học viên nhằm giảm thiểu tai nạn lao động." (meaning="hiện thời, hiện nay") |
| 12 | `digest` | **digest** | `verb` | sách tóm tắt (chủ yếu là luật); tập san văn học, tập san thời sự[di'dʤest] | coll_verb_frame_with_noun_meaning: "offer to digest publicly (đề nghị sách tóm tắt một cách trước công chúng)" (meaning="sách tóm tắt (chủ yếu là luật); tập san văn học, tập san thời sự[di'dʤest]") |
| 13 | `discourse` | **discourse** | `verb` | bài thuyết trình, bài diễn thuyết; bài nghị luận, bài luận văn; bài giảng đạo; cuộc nói chuyện, cuộc đàm luận | coll_verb_frame_with_noun_meaning: "decide to discourse honestly (quyết định bài thuyết trình một cách trung thực)" (meaning="bài thuyết trình, bài diễn thuyết; bài nghị luận, bài luận văn; bài giảng đạo; cuộc nói chuyện, cuộc đàm luận") |
| 14 | `dizzy` | **dizzy** | `verb` | hoa mắt, choáng váng, chóng mặt; làm hoa mắt, làm choáng váng, làm chóng mặt; cao ngất (làm chóng mặt...) | coll_verb_frame_with_noun_meaning: "learn to dizzy frequently (học cách hoa mắt một cách thường xuyên)" (meaning="hoa mắt, choáng váng, chóng mặt; làm hoa mắt, làm choáng váng, làm chóng mặt; cao ngất (làm chóng mặt...)") |
| 15 | `echo` | **echo** | `verb` | tiếng dội, tiếng vang; sự bắt chước mù quáng | coll_verb_frame_with_noun_meaning: "manage to echo promptly (xoay xở tiếng dội một cách nhanh chóng)" (meaning="tiếng dội, tiếng vang; sự bắt chước mù quáng") |
| 16 | `filter` | **filter** | `verb` | cái lọc, máy lọc (xăng, không khí); cái lọc (ánh sáng) | coll_verb_frame_with_noun_meaning: "offer to filter closely (đề nghị cái lọc một cách chặt chẽ)" (meaning="cái lọc, máy lọc (xăng, không khí); cái lọc (ánh sáng)") |
| 17 | `flare` | **flare** | `verb` | ngọn lửa bừng sáng, lửa léo sáng; ánh sáng loé; ánh sáng báo hiệu (ở biển) | coll_verb_frame_with_noun_meaning: "promise to flare directly (cam kết ngọn lửa bừng sáng một cách trực tiếp)" (meaning="ngọn lửa bừng sáng, lửa léo sáng; ánh sáng loé; ánh sáng báo hiệu (ở biển)") |
| 18 | `fuel` | **fuel** | `verb` | chất đốt, nhiên liệu; cái khích động | coll_verb_frame_with_noun_meaning: "refuse to fuel quietly (từ chối chất đốt một cách lặng lẽ)" (meaning="chất đốt, nhiên liệu; cái khích động") |
| 19 | `fuse` | **fuse** | `verb` | cầu chì; ngòi, kíp, mồi nổ (bom, mìn...) | coll_verb_frame_with_noun_meaning: "intend to fuse actively (dự định cầu chì một cách tích cực)" (meaning="cầu chì; ngòi, kíp, mồi nổ (bom, mìn...)") |
| 20 | `gallery` | **gallery** | `verb` | phòng trưng bày tranh tượng; nhà cầu, hành lang | coll_verb_frame_with_noun_meaning: "learn to gallery formally (học cách phòng trưng bày tranh tượng một cách chính thức)" (meaning="phòng trưng bày tranh tượng; nhà cầu, hành lang") |
| 21 | `gauge` | **gauge** | `verb` | máy đo (sức gió, chiều cao của thuỷ triều, lượng nước mưa...); cái đo cỡ (dây...) | coll_verb_frame_with_noun_meaning: "begin to gauge properly (bắt đầu máy đo một cách đúng cách)" (meaning="máy đo (sức gió, chiều cao của thuỷ triều, lượng nước mưa...); cái đo cỡ (dây...)") |
| 22 | `gaze` | **gaze** | `verb` | cái nhìn chằm chằm; nhìn chằm chằm | coll_verb_frame_with_noun_meaning: "prepare to gaze smoothly (chuẩn bị cái nhìn chằm chằm một cách suôn sẻ)" (meaning="cái nhìn chằm chằm; nhìn chằm chằm") |
| 23 | `ginger` | **ginger** | `verb` | cây gừng; củ gừng; sự hăng hái; sự hào hứng; dũng khí | coll_verb_frame_with_noun_meaning: "opt to ginger gradually (chọn cách cây gừng một cách từ từ)" (meaning="cây gừng; củ gừng; sự hăng hái; sự hào hứng; dũng khí") |
| 24 | `glare` | **glare** | `verb` | ánh sáng, ánh chói; vẻ hào nhoáng loè loẹt | coll_verb_frame_with_noun_meaning: "prepare to glare independently (chuẩn bị ánh sáng một cách độc lập)" (meaning="ánh sáng, ánh chói; vẻ hào nhoáng loè loẹt") |
| 25 | `glimpse` | **glimpse** | `verb` | cái nhìn lướt qua, cái nhìn thoáng qua; sự thoáng hiện | coll_verb_frame_with_noun_meaning: "prefer to glimpse firmly (ưu tiên cái nhìn lướt qua một cách kiên quyết)" (meaning="cái nhìn lướt qua, cái nhìn thoáng qua; sự thoáng hiện") |
| 26 | `grab` | **grab** | `verb` | cái chộp; sự túm lấy, sự vồ lấy, sự tóm, sự cố tóm lấy; sự tước đoạt, sự chiếm đoạt | coll_verb_frame_with_noun_meaning: "choose to grab safely (lựa chọn cái chộp một cách an toàn)" (meaning="cái chộp; sự túm lấy, sự vồ lấy, sự tóm, sự cố tóm lấy; sự tước đoạt, sự chiếm đoạt") |
| 27 | `grin` | **grin** | `verb` | cái nhăn mặt nhe cả răng ra; cái cười xếch đến mang tai; cái cười toe toét | coll_verb_frame_with_noun_meaning: "agree to grin voluntarily (đồng ý cái nhăn mặt nhe cả răng ra một cách tự nguyện)" (meaning="cái nhăn mặt nhe cả răng ra; cái cười xếch đến mang tai; cái cười toe toét") |
| 28 | `groove` | **groove** | `verb` | đường xoi, đường rânh (đục trên tấm ván; trên đĩa hát...), đường rạch khía (trong nòng súng...); nếp sông đều đều, thói quen, thói cũ, đường mòn | coll_verb_frame_with_noun_meaning: "dare to groove quietly (dám đường xoi một cách lặng lẽ)" (meaning="đường xoi, đường rânh (đục trên tấm ván; trên đĩa hát...), đường rạch khía (trong nòng súng...); nếp sông đều đều, thói quen, thói cũ, đường mòn") |
| 29 | `growl` | **growl** | `verb` | tiếng gầm, tiếng gầm gừ; tiếng càu nhàu, tiếng lẩm bẩm (giận dữ), tiếng làu bàu | coll_verb_frame_with_noun_meaning: "opt to growl strictly (chọn cách tiếng gầm một cách nghiêm ngặt)" (meaning="tiếng gầm, tiếng gầm gừ; tiếng càu nhàu, tiếng lẩm bẩm (giận dữ), tiếng làu bàu") |
| 30 | `hamper` | **hamper** | `verb` | cái hòm mây (để đựng thức ăn); thức (ăn, uống) đựng trong hòm mây | coll_verb_frame_with_noun_meaning: "expect to hamper successfully (kỳ vọng cái hòm mây một cách thành công)" (meaning="cái hòm mây (để đựng thức ăn); thức (ăn, uống) đựng trong hòm mây") |

### 4.5. Detector SPACE-PUNCT (Dấu cách trước dấu câu) — Tổng số từ vi phạm: **316** từ
30 mẫu tiêu biểu:
| # | ID | Headword | Câu bị lỗi dấu cách trước dấu câu |
| :---: | :--- | :--- | :--- |
| 1 | `coincide` | **coincide** | exampleEn_space_before_punct: "Today might be the only time that these two things coincide , such that we can afford the aid that we 've always aspired to give ." |
| 2 | `abolish` | **abolish** | exampleEn_space_before_punct: "Now none of this is to say that social skills are unimportant , and I 'm also not calling for the abolishing of teamwork at all ." |
| 3 | `adult` | **adult** | exampleEn_space_before_punct: "Hundreds of people died -- children as well as adults ." |
| 4 | `affect` | **affect** | exampleEn_space_before_punct: "And they also have to dodge bullets , because we have got to operate during shaky cease-fires and truces to try and vaccinate children , even in areas affected by conflict ." |
| 5 | `aid` | **aid** | exampleEn_space_before_punct: "They have a skill , which makes them much less dependent on foreign aid ." |
| 6 | `ally` | **ally** | exampleEn_space_before_punct: "They don 't know who was an ally of America in World War II ." |
| 7 | `amicable` | **amicable** | exampleEn_space_before_punct: "And therefore it has to have amicable relations with them ." |
| 8 | `amplify` | **amplify** | exampleEn_space_before_punct: "The important point is that these same amplifying feedbacks will occur today ." |
| 9 | `apparatus` | **apparatus** | exampleEn_space_before_punct: "The wiring from your sensory apparatus to those bits is shorter than the bits that have to pass through the thinky bit , the cortex ." |
| 10 | `applicable` | **applicable** | exampleEn_space_before_punct: "But they are not applicable in all situations ." |
| 11 | `arduous` | **arduous** | exampleEn_space_before_punct: "It 's an arduous , difficult sport , and I don 't remember smiling at any time during this sport ." |
| 12 | `area` | **area** | exampleEn_space_before_punct: "Soon , you 'll be able to look inside your brain and program , control the hundreds of brain areas that you see there ." |
| 13 | `ascertain` | **ascertain** | exampleEn_space_before_punct: "The emergency room ascertained that the kid had no alcohol in his blood ." |
| 14 | `ascribe` | **ascribe** | exampleEn_space_before_punct: "Now if you ascribe to the God complex , what you do is you find yourself a little God ." |
| 15 | `assert` | **assert** | exampleEn_space_before_punct: "Maybe you 've encountered the Zero-to-Three movement , which asserts that the most important years for learning are the earliest ones ." |
| 16 | `author` | **author** | exampleEn_space_before_punct: "I collect autograph books , and those of you authors in the audience know I hound you for them -- and CDs too , Tracy ." |
| 17 | `aware` | **aware** | exampleEn_space_before_punct: "And I made these self-negating choices so reflexively , that I wasn 't even aware that I was making them ." |
| 18 | `baffle` | **baffle** | exampleEn_space_before_punct: "But to me , what 's most baffling and most tragic about this is that it misses the whole point of being human ." |
| 19 | `benefit` | **benefit** | exampleEn_space_before_punct: "The first place this vaccine was used was in southern Afghanistan , because it 's in places like that where kids are going to benefit the most from technologies like this ." |
| 20 | `benevolent` | **benevolent** | exampleEn_space_before_punct: "So if you look at most of the major free software projects , they have one single person in charge who everyone agrees is the benevolent dictator ." |
| 21 | `bestow` | **bestow** | exampleEn_space_before_punct: "Is the gift of songwriting taken away as easily as it seems to have been bestowed ?" |
| 22 | `bond` | **bond** | exampleEn_space_before_punct: "And speaking of physical connection , you guys know I love the hormone oxytocin , you release oxytocin , you feel bonded to everyone in the room ." |
| 23 | `brief` | **brief** | exampleEn_space_before_punct: "Now we 've shown that a brief activation of these is enough , indeed , to drive learning ." |
| 24 | `champion` | **champion** | exampleEn_space_before_punct: "Second , in play -- he 's a national champion bridge player ." |
| 25 | `chapter` | **chapter** | exampleEn_space_before_punct: "And each one of the 11 chapters of the IPCC has six to ten subsections ." |
| 26 | `chart` | **chart** | exampleEn_space_before_punct: "We maintain that , put that together as a project to really chart the universe across all scales ." |
| 27 | `classical` | **classical** | exampleEn_space_before_punct: "This has happened in the Netherlands in the 1990s during the classical swine fever outbreak ." |
| 28 | `clientele` | **clientele** | exampleEn_space_before_punct: "The clientele behavior was very much the same too ." |
| 29 | `code` | **code** | exampleEn_space_before_punct: "And what narrative , what history , what identity , what moral code are we imparting to our young ?" |
| 30 | `cohesion` | **cohesion** | exampleEn_space_before_punct: "In fact , the dominant female is extremely important for the cohesion of the group ." |

### 4.6. Detector MEANING-STUB (Nghĩa collocation 1 từ / thiếu nghĩa / trùng nghĩa headword) — Tổng số từ vi phạm: **1898** từ
30 mẫu tiêu biểu:
| # | ID | Headword | Nghĩa headword | Collocation bị lỗi |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `deviant` | **deviant** | Lệch chuẩn, lệch khỏi quy tắc/tiêu chuẩn xã hội thông thường | missing_vi_gloss: "deviant actions" |
| 2 | `delegate` | **delegate** | Giao quyền, ủy thác công việc/trách nhiệm cho ai | missing_vi_gloss: "delegate authority" |
| 3 | `tolerate` | **tolerate** | Bao dung, dung thứ, chấp nhận chịu đựng điều gì | missing_vi_gloss: "tolerate misconduct" |
| 4 | `portable` | **portable** | Cầm tay được, xách tay, dễ dàng mang theo di động | missing_vi_gloss: "portable charger" |
| 5 | `apparently` | **apparently** | Dường như, hình như, theo như nghe nói / bề ngoài có vẻ | missing_vi_gloss: "apparently true" |
| 6 | `crispy` | **crispy** | Giòn rụm (chuyên dùng miêu tả đồ ăn) | missing_vi_gloss: "crispy chicken" |
| 7 | `flavourful` | **flavourful** | Đậm đà, tràn ngập hương vị thơm ngon | missing_vi_gloss: "flavourful broth" |
| 8 | `inability` | **inability** | Sự bất lực, không có khả năng, thiếu quyền lực/phương tiện để làm gì | missing_vi_gloss: "inability to focus" |
| 9 | `circadian` | **circadian** | Thuộc về chu kỳ sinh học 24 giờ (giấc ngủ, cơ thể) | missing_vi_gloss: "circadian preference" |
| 10 | `shortcut-to` | **shortcut to** | Đường tắt dẫn đến điều gì / lối đi tắt | missing_vi_gloss: "no shortcut to success" |
| 11 | `speechless` | **speechless** | Lặng người, không thốt nên lời (vì kinh ngạc, sốc hoặc xúc động) | missing_vi_gloss: "leave me speechless" |
| 12 | `nurture` | **nurture** | Bồi dưỡng, nuôi dưỡng (con cái, cây cối, ý tưởng, tài năng, trí tuệ, tham vọng) | missing_vi_gloss: "nurture talent/skill" |
| 13 | `proficiency` | **proficiency** | Khả năng thành thạo, trình độ năng lực cao | missing_vi_gloss: "language proficiency" |
| 14 | `skilled-tradespeople` | **skilled tradespeople** | Những người thợ lành nghề (thợ điện, thợ mộc, thợ sửa ống nước, v.v.) | missing_vi_gloss: "shortage of skilled tradespeople" |
| 15 | `charge` | **charge** | Thu tiền, tính phí; nạp sạc pin; giao phó trách nhiệm | missing_vi_gloss: "free of charge" |
| 16 | `adapt-and-thrive` | **adapt and thrive** | Thích nghi và phát triển mạnh mẽ vượt bậc | missing_vi_gloss: "adapt and thrive in the modern economy" |
| 17 | `archaic` | **archaic** | Cổ xưa, lỗi thời = extremely old-fashioned | gloss_equals_headword_meaning: "archaic ideas (Cổ xưa)" (meaning="Cổ xưa, lỗi thời = extremely old-fashioned") |
| 18 | `acquire` | **acquire** | Đạt được, thu nạp được (kiến thức/kỹ năng qua nỗ lực); mua lại/sáp nhập (công ty, đất đai) | single_word_gloss: "mergers and acquisitions (M&A)" |
| 19 | `impoverished` | **impoverished** | Siêu nghèo khó, khốn cùng = very poor | missing_vi_gloss: "impoverished area" |
| 20 | `clarify` | **clarify** | Làm rõ, gỡ rối thông tin đã có sẵn nhưng bị mơ hồ, khó hiểu | missing_vi_gloss: "seek clarification" |
| 21 | `obsolete` | **obsolete** | Lỗi thời, cổ hủ, không còn sử dụng vì đã bị thay thế bởi cái mới tốt hơn | missing_vi_gloss: "technologically obsolete" |
| 22 | `accountability` | **accountability** | Trách nhiệm giải trình (phải giải thích và chịu trách nhiệm khi được hỏi) | missing_vi_gloss: "hold someone accountable" |
| 23 | `equivalent-to` | **equivalent to** | Tương đương với cái gì (về giá trị, ý nghĩa, số lượng) | missing_vi_gloss: "be equivalent to" |
| 24 | `undeniable` | **undeniable** | Không thể phủ nhận, hiển nhiên đúng | missing_vi_gloss: "undeniable fact" |
| 25 | `widespread-adoption` | **widespread adoption** | Sự tiếp nhận / áp dụng rộng rãi (công nghệ, chính sách, thói quen) | missing_vi_gloss: "gain/achieve widespread adoption" |
| 26 | `feasible` | **feasible** | Khả thi (nhấn mạnh về CÔNG CỤ: đủ tiền, đủ nguồn lực/sức lực để làm) | missing_vi_gloss: "technically feasible" |
| 27 | `vanish` | **vanish** | Biến mất hoàn toàn, tan biến | missing_vi_gloss: "entirely vanish" |
| 28 | `unparalleled` | **unparalleled** | Vô song, không gì sánh bằng (nhấn mạnh không có cái nào khác bằng) | missing_vi_gloss: "unparalleled convenience" |
| 29 | `minimize` | **minimize** | Giảm thiểu đến mức tối thiểu, thu nhỏ lại hết mức | missing_vi_gloss: "minimize risks" |
| 30 | `tactile-experience` | **tactile experience** | Trải nghiệm xúc giác (cảm giác chạm vào, cầm nắm thực tế bằng tay) | missing_vi_gloss: "offer a tactile experience" |

---

## 5. BẢNG "TRƯỚC PHASE 6 (MỐC SAU PHASE 3) → SAU PHASE 6 + NGUỒN" CHO 15 TỪ CHỈ ĐỊNH

| Headword (ID / POS / Topic) | Trước Phase 6 (Mốc sau Phase 3) | Sau Phase 6 (Hiện tại) | Nguồn sinh ở Phase 6 & Mã lỗi Validator |
| :--- | :--- | :--- | :--- |
| **aristocracy** (`aristocracy` / `noun` / `undefined`)<br>Nghĩa: *tầng lớp quý tộc; chế độ quý tộc; nước do tầng lớp quý tộc thống trị; chính phủ của tầng lớp quý tộc thống trị* | **Ex**: `""` (trống)<br>**Colls**: `[]` (trống) | **Ex**: "Civil planners decisively resolved the danger of aristocracy in workshops to prevent market manipulation." ("Các nhà quy hoạch dân dụng đã giải quyết dứt khoát sự nguy hiểm của tầng lớp quý tộc tại phân xưởng nhằm ngăn chặn hành vi thao túng thị trường.")<br>**Colls**: `danger of aristocracy (sự nguy hiểm của tầng lớp quý tộc)`, `benefit of aristocracy (lợi ích của tầng lớp quý tộc)`, `value of aristocracy (giá trị của tầng lớp quý tộc)` | **Ex**: (b) Sinh tự động bằng script ghép bảng trong phase6-backfill-and-finalize-5000.mjs<br>**Colls**: (b) Ghép khung tự động / bổ sung từ NOUN/VERB/ADJ/ADV_COLL_FRAMES trong phase6-backfill-and-finalize-5000.mjs<br>**Lỗi**: `EX5_COMBINATORIC_SCRIPT_TEMPLATE, CO3_GENERIC_TEMPLATE_FRAME` |
| **addle** (`modern_lex_1159` / `adj` / `High-Frequency Idioms & Phrasal Verbs`)<br>Nghĩa: *Lẫn, quẫn, rối trí* | **Ex**: `""` (trống)<br>**Colls**: `[]` (trống) | **Ex**: "Heritage conservators stayed thoroughly addle in emergencies following parliamentary debates." ("Các chuyên gia bảo tồn di sản vẫn hoàn toàn lẫn trong tình huống khẩn sau các cuộc tranh luận tại nghị viện.")<br>**Colls**: `to addle one's brain (head) (làm rối óc, làm quẫn trí)`, `hot weather addles eggs (trời nóng làm trứng bị hỏng)` | **Ex**: (b) Sinh tự động bằng script ghép bảng trong phase6-backfill-and-finalize-5000.mjs<br>**Colls**: (b) Ghép khung tự động / bổ sung từ NOUN/VERB/ADJ/ADV_COLL_FRAMES trong phase6-backfill-and-finalize-5000.mjs<br>**Lỗi**: `EX5_COMBINATORIC_SCRIPT_TEMPLATE, POS_SLOT` |
| **deliberation** (`modern_lex_1331` / `noun` / `Digital, AI & Creator Economy`)<br>Nghĩa: *Sự suy nghĩ cân nhắc kỹ, sự suy tính thiệt hơn; sự thận trọng* | **Ex**: `""` (trống)<br>**Colls**: `[]` (trống) | **Ex**: "Gallery directors carefully documented the deliberation at sea to resolve technical bottlenecks." ("Các giám đốc phòng trưng bày đã ghi chép cẩn thận về hành động thận trọng trên biển để giải quyết các điểm nghẽn kỹ thuật.")<br>**Colls**: `to act with deliberation (hành động thận trọng)`, `to speak with deliberation (nói thong thả)` | **Ex**: (b) Sinh tự động bằng script ghép bảng trong phase6-backfill-and-finalize-5000.mjs<br>**Colls**: (b) Ghép khung tự động / bổ sung từ NOUN/VERB/ADJ/ADV_COLL_FRAMES trong phase6-backfill-and-finalize-5000.mjs<br>**Lỗi**: `EX5_COMBINATORIC_SCRIPT_TEMPLATE` |
| **compliance** (`compliance` / `noun` / `undefined`)<br>Nghĩa: *sự bằng lòng, sự ưng thuận, sự chiều theo, sự làm đúng theo (một yêu cầu, một lệnh...); sự phục tùng đê tiện, sự khúm núm* | **Ex**: `""` (trống)<br>**Colls**: `[]` (trống) | **Ex**: "It was done in compliance with your wish." ("việc đó đã làm đúng theo ý muốn của anh.")<br>**Colls**: `weak compliance (sự bằng lòng yếu ớt)`, `low compliance (sự bằng lòng ở mức thấp)`, `rising compliance (sự bằng lòng đang gia tăng)` | **Ex**: (a) Khôi phục từ backup/pre-apply-vocabDatabase-4984.json (bị Gate 3b lọc trước đó)<br>**Colls**: (b) Ghép khung tự động / bổ sung từ NOUN/VERB/ADJ/ADV_COLL_FRAMES trong phase6-backfill-and-finalize-5000.mjs<br>**Lỗi**: `CO3_GENERIC_TEMPLATE_FRAME` |
| **constant** (`constant` / `adj` / `undefined`)<br>Nghĩa: *bền lòng, kiên trì; kiên định, trung kiên; trung thành, chung thuỷ* | **Ex**: "Now , most of us work in open plan offices , without walls , where we are subject to the constant noise and gaze of our coworkers ." ("Hầu hết chúng ta làm việc trong những văn phòng mở , không có những bức tường , nơi mà chúng ta luôn phải nghe những tiếng ồn và chịu sự dòm ngó của đồng nghiệp .")<br>**Colls**: `constant rain (Liên tục)`, `constant chatter (Liên tục)`, `require constant algorithmic recalibration (đòi hỏi sự hiệu chỉnh thuật toán liên tục)`, `constant noise (Liên tục)` | **Ex**: "Now , most of us work in open plan offices , without walls , where we are subject to the constant noise and gaze of our coworkers ." ("Hầu hết chúng ta làm việc trong những văn phòng mở , không có những bức tường , nơi mà chúng ta luôn phải nghe những tiếng ồn và chịu sự dòm ngó của đồng nghiệp .")<br>**Colls**: `constant rain (Liên tục)`, `constant chatter (Liên tục)`, `require constant algorithmic recalibration (đòi hỏi sự hiệu chỉnh thuật toán liên tục)` | **Ex**: (a) Giữ nguyên từ mốc sau Phase 3 (nguồn gốc: pre_sanitization_backup / ev_dict)<br>**Colls**: (b) Ghép khung tự động / bổ sung từ NOUN/VERB/ADJ/ADV_COLL_FRAMES trong phase6-backfill-and-finalize-5000.mjs<br>**Lỗi**: `EX2_PUNCT_OR_CASE, CO3_GENERIC_TEMPLATE_FRAME, SPACE_PUNCT` |
| **omen** (`omen` / `verb` / `undefined`)<br>Nghĩa: *điềm; báo hiệu, chỉ điểm, là điểm* | **Ex**: `""` (trống)<br>**Colls**: `a bad omen` | **Ex**: "Airline captains preferred to omen pending cases after lengthy negotiations." ("Các cơ trưởng hàng không đã ưu tiên điềm đối với các hồ sơ tồn đọng sau những cuộc đàm phán kéo dài.")<br>**Colls**: `a bad omen`, `opt to omen successfully (chọn cách điềm một cách thành công)`, `begin to omen efficiently (bắt đầu điềm một cách hiệu quả)` | **Ex**: (b) Sinh tự động bằng script ghép bảng trong phase6-backfill-and-finalize-5000.mjs<br>**Colls**: (b) Ghép khung tự động / bổ sung từ NOUN/VERB/ADJ/ADV_COLL_FRAMES trong phase6-backfill-and-finalize-5000.mjs<br>**Lỗi**: `EX5_COMBINATORIC_SCRIPT_TEMPLATE, CO2_MISSING_VI_TRANSLATION, POS_SLOT, NGHIA_POS, VI_VO_NGHIA, MEANING_STUB` |
| **attentive** (`attentive` / `adj` / `undefined`)<br>Nghĩa: *chăm chú; chú ý, lưu tâm* | **Ex**: `""` (trống)<br>**Colls**: `[]` (trống) | **Ex**: "Good medical practitioners remain deeply attentive to subtle changes in a patient's physical symptoms." ("Những y bác sĩ giỏi luôn hết sức lưu tâm và chú ý đến những thay đổi nhỏ nhất trong triệu chứng thể chất của bệnh nhân.")<br>**Colls**: `attentive audience (khán giả chăm chú lắng nghe)`, `attentive to customer needs (chu đáo với nhu cầu khách hàng)` | **Ex**: UNKNOWN<br>**Colls**: (b) Ghép khung tự động / bổ sung từ NOUN/VERB/ADJ/ADV_COLL_FRAMES trong phase6-backfill-and-finalize-5000.mjs<br>**Lỗi**: `PASS` |
| **amid** (`amid` / `prep` / `undefined`)<br>Nghĩa: *ở giữa, giữa lúc, trong bối cảnh* | **Ex**: `""` (trống)<br>**Colls**: `[]` (trống) | **Ex**: "The central bank announced an emergency liquidity package amid growing fears of a credit crunch." ("Ngân hàng trung ương đã công bố gói thanh khoản khẩn cấp giữa bối cảnh lo ngại ngày càng tăng về cuộc khủng hoảng tín dụng.")<br>**Colls**: `amid growing economic uncertainty`, `amid fierce public debate`, `amid mounting pressure` | **Ex**: UNKNOWN<br>**Colls**: (b) Ghép khung tự động / bổ sung từ NOUN/VERB/ADJ/ADV_COLL_FRAMES trong phase6-backfill-and-finalize-5000.mjs<br>**Lỗi**: `CO2_MISSING_VI_TRANSLATION, MEANING_STUB` |
| **light** (`light` / `adv` / `undefined`)<br>Nghĩa: *ánh sáng, ánh sáng mặt trời, ánh sáng ban ngày; nguồn ánh sáng, đèn đuốc* | **Ex**: `""` (trống)<br>**Colls**: `to see the light`, `to bring to light`, `to come to light` | **Ex**: "Labor mediators operated the machinery light during trials under safety mandates." ("Các hòa giải viên lao động đã vận hành máy móc một cách ánh sáng qua đợt thử nghiệm theo các quy định bắt buộc về an toàn.")<br>**Colls**: `to see the light`, `to bring to light`, `to come to light` | **Ex**: (b) Sinh tự động bằng script ghép bảng trong phase6-backfill-and-finalize-5000.mjs<br>**Colls**: (a) Giữ nguyên từ mốc sau Phase 3<br>**Lỗi**: `EX5_COMBINATORIC_SCRIPT_TEMPLATE, CO2_MISSING_VI_TRANSLATION, POS_SLOT, NGHIA_POS, VI_VO_NGHIA, MEANING_STUB` |
| **lame** (`lame` / `noun` / `undefined`)<br>Nghĩa: *què, khập khiễng; không chỉnh, không thoả đáng; què quặt không ra đâu vào đâu* | **Ex**: `""` (trống)<br>**Colls**: `a lame argument`, `lame verses`, `a lame excuse` | **Ex**: "Beyond provincial capitals, weather forecasters carefully documented the lame argument for planners to enhance digital resilience." ("Bên ngoài các thủ phủ cấp tỉnh, các chuyên viên dự báo thời tiết đã ghi chép cẩn thận về què với nhà quy hoạch để nâng cao khả năng chống chịu số.")<br>**Colls**: `a lame argument`, `lame verses`, `a lame excuse` | **Ex**: (b) Sinh tự động bằng script ghép bảng trong phase6-backfill-and-finalize-5000.mjs<br>**Colls**: (a) Giữ nguyên từ mốc sau Phase 3<br>**Lỗi**: `EX5_COMBINATORIC_SCRIPT_TEMPLATE, CO2_MISSING_VI_TRANSLATION, MEANING_STUB` |
| **blame** (`blame` / `noun` / `undefined`)<br>Nghĩa: *sự khiển trách; lời trách mắng; lỗi; trách nhiệm* | **Ex**: `""` (trống)<br>**Colls**: `to deserve blame`, `to bear the blame` | **Ex**: "Where does the blame lie for this failure?" ("ai chịu trách nhiệm về sự thất bại này?, trách nhiệm về sự thất bại này là ở đâu?.")<br>**Colls**: `to deserve blame`, `to bear the blame` | **Ex**: (a) Khôi phục từ backup/pre-apply-vocabDatabase-4984.json (bị Gate 3b lọc trước đó)<br>**Colls**: (a) Giữ nguyên từ mốc sau Phase 3<br>**Lỗi**: `CO2_MISSING_VI_TRANSLATION, MEANING_STUB` |
| **flame** (`flame` / `verb` / `undefined`)<br>Nghĩa: *ngọn lửa; ánh hồng* | **Ex**: `""` (trống)<br>**Colls**: `to burst into flames`, `the flames of sunset` | **Ex**: "Software architects opted to flame key procedures to secure external funding." ("Các kiến trúc sư phần mềm đã chọn phương án ngọn lửa đối với các quy trình chính để đảm bảo nguồn vốn tài trợ bên ngoài.")<br>**Colls**: `to burst into flames`, `the flames of sunset`, `to be in flames` | **Ex**: (b) Sinh tự động bằng script ghép bảng trong phase6-backfill-and-finalize-5000.mjs<br>**Colls**: (b) Ghép khung tự động / bổ sung từ NOUN/VERB/ADJ/ADV_COLL_FRAMES trong phase6-backfill-and-finalize-5000.mjs<br>**Lỗi**: `EX5_COMBINATORIC_SCRIPT_TEMPLATE, CO2_MISSING_VI_TRANSLATION, POS_SLOT, NGHIA_POS, MEANING_STUB` |
| **flicker** (`flicker` / `verb` / `undefined`)<br>Nghĩa: *ánh sáng lung linh, ánh lửa bập bùng; sự rung rinh* | **Ex**: `""` (trống)<br>**Colls**: `a flicker of fear`, `candle flickers`, `flickering flame` | **Ex**: "Factory supervisors promised to flicker legal statutes to upgrade laboratory instruments." ("Các giám sát viên nhà máy đã cam kết ánh sáng lung linh đối với các văn bản luật để nâng cấp các thiết bị phòng thí nghiệm.")<br>**Colls**: `a flicker of fear`, `candle flickers`, `flickering flame` | **Ex**: (b) Sinh tự động bằng script ghép bảng trong phase6-backfill-and-finalize-5000.mjs<br>**Colls**: (a) Giữ nguyên từ mốc sau Phase 3<br>**Lỗi**: `EX5_COMBINATORIC_SCRIPT_TEMPLATE, CO2_MISSING_VI_TRANSLATION, POS_SLOT, NGHIA_POS, MEANING_STUB` |
| **concurrence** (`modern_lex_1292` / `noun` / `High-Frequency Idioms & Phrasal Verbs`)<br>Nghĩa: *Sự trùng nhau, sự xảy ra đồng thời* | **Ex**: `""` (trống)<br>**Colls**: `[]` (trống) | **Ex**: "Public defenders carefully documented the concurrence of ideas by comparison inside textile workshops." ("Các luật sư bào chữa công đã ghi chép cẩn thận về sự nhất trí về tư tưởng khi đối chiếu bên trong các xưởng dệt may.")<br>**Colls**: `concurrence of ideas (sự nhất trí về tư tưởng)`, `supervise steady concurrence (giám sát sự trùng nhau ổn định)`, `monitor strict concurrence (giám sát sự trùng nhau nghiêm ngặt)` | **Ex**: (b) Sinh tự động bằng script ghép bảng trong phase6-backfill-and-finalize-5000.mjs<br>**Colls**: (b) Ghép khung tự động / bổ sung từ NOUN/VERB/ADJ/ADV_COLL_FRAMES trong phase6-backfill-and-finalize-5000.mjs<br>**Lỗi**: `EX5_COMBINATORIC_SCRIPT_TEMPLATE` |
| **employee** (`employee` / `noun` / `undefined`)<br>Nghĩa: *người làm, người làm công* | **Ex**: `""` (trống)<br>**Colls**: `[]` (trống) | **Ex**: "Classical pianists independently verified the improve widespread employee for residents throughout winter months." ("Các nghệ sĩ dương cầm cổ điển đã kiểm chứng độc lập cải thiện người làm rộng rãi đối với cư dân trong suốt những tháng mùa đông.")<br>**Colls**: `improve widespread employee (cải thiện người làm rộng rãi)`, `detect widespread employee (phát hiện sớm người làm rộng rãi)`, `record chronic employee (ghi nhận người làm kéo dài)` | **Ex**: (b) Sinh tự động bằng script ghép bảng trong phase6-backfill-and-finalize-5000.mjs<br>**Colls**: (b) Ghép khung tự động / bổ sung từ NOUN/VERB/ADJ/ADV_COLL_FRAMES trong phase6-backfill-and-finalize-5000.mjs<br>**Lỗi**: `EX5_COMBINATORIC_SCRIPT_TEMPLATE` |

---

## 6. KẾT QUẢ CHẠY VALIDATOR TRÊN TOÀN BỘ 5.000 BẢN GHI

- **Tổng số bản ghi kiểm tra**: **5.000**
- **Tổng số bản ghi FAIL ít nhất 1 quy tắc**: **4651 / 5.000 (93.02%)**
- **Tổng số bản ghi PASS toàn bộ quy tắc**: **349 / 5.000 (6.98%)**

| Mã lỗi Validator / Detector | Số bản ghi vi phạm | Tỉ lệ trên 5.000 bản ghi | Giải thích |
| :--- | :---: | :---: | :--- |
| `EX5_COMBINATORIC_SCRIPT_TEMPLATE` | **3508** | **70.16%** | Vi phạm quy tắc `EX5_COMBINATORIC_SCRIPT_TEMPLATE` |
| `MEANING_STUB` | **1898** | **37.96%** | Vi phạm quy tắc `MEANING_STUB` |
| `CO2_MISSING_VI_TRANSLATION` | **1824** | **36.48%** | Vi phạm quy tắc `CO2_MISSING_VI_TRANSLATION` |
| `POS_SLOT` | **721** | **14.42%** | Vi phạm quy tắc `POS_SLOT` |
| `SPACE_PUNCT` | **316** | **6.32%** | Vi phạm quy tắc `SPACE_PUNCT` |
| `EX2_PUNCT_OR_CASE` | **314** | **6.28%** | Vi phạm quy tắc `EX2_PUNCT_OR_CASE` |
| `CO3_GENERIC_TEMPLATE_FRAME` | **272** | **5.44%** | Vi phạm quy tắc `CO3_GENERIC_TEMPLATE_FRAME` |
| `NGHIA_POS` | **264** | **5.28%** | Vi phạm quy tắc `NGHIA_POS` |
| `CO1_MISSING_HEADWORD` | **236** | **4.72%** | Vi phạm quy tắc `CO1_MISSING_HEADWORD` |
| `EX2_LENGTH_OUT_OF_RANGE` | **167** | **3.34%** | Vi phạm quy tắc `EX2_LENGTH_OUT_OF_RANGE` |
| `VI_VO_NGHIA` | **70** | **1.40%** | Vi phạm quy tắc `VI_VO_NGHIA` |
| `EX1_MISSING_HEADWORD` | **53** | **1.06%** | Vi phạm quy tắc `EX1_MISSING_HEADWORD` |
| `EX3_BAD_VI` | **46** | **0.92%** | Vi phạm quy tắc `EX3_BAD_VI` |
| `CO2_SINGLE_WORD_GLOSS` | **14** | **0.28%** | Vi phạm quy tắc `CO2_SINGLE_WORD_GLOSS` |

---

## 7. CHI TIẾT 16 TỪ MỚI (`modern_lex_1335`–`1350`) & GIẢI THÍCH 5.000 VS 4.984

- **Giải thích 5.000 vs 4.984**:
  - Từ Phase 1 đến hết Gate 3b (Phase 3), cơ sở dữ liệu `src/data/vocabDatabase.json` có cố định **4.984 bản ghi** (chỉ mục `0..4983`).
  - Ở lệnh thực thi Phase 6 trước đó, có yêu cầu "Bổ sung 16 từ mới thực dụng để cán mốc 5.000 từ". Do đó script `scripts/phase6-backfill-and-finalize-5000.mjs` đã khai báo mảng `TOP_UP_16_MODERN_EXPRESSIONS` (`modern_lex_1335` đến `modern_lex_1350`) do LLM tự biên soạn trực tiếp trong script (nhóm provenance **(c)**, không trích từ nguồn từ điển độc lập sẵn có).
- **Danh sách đầy đủ 16 từ mới (`modern_lex_1335`–`1350`)**:

```javascript
const TOP_UP_16_MODERN_EXPRESSIONS = [
  {
    id: 'modern_lex_1335',
    word: 'cognitive offloading',
    ipa: '/ˈkɒɡ.nə.tɪv ˈɒfˌləʊ.dɪŋ/',
    pos: 'noun',
    level: 'C2',
    topic: 'Technology, AI & Digital Culture',
    meaning: 'sự phó mặc tư duy cho thiết bị số (dùng điện thoại, AI để ghi nhớ và tính toán thay não bộ)',
    detailedNote:
      "[Ngữ cảnh MXH: IG/TikTok/Threads] Dùng khi thảo luận việc con người mất khả năng ghi nhớ số điện thoại hay đường đi vì phụ thuộc smartphone và AI -> [IELTS Speaking/Writing Bridge]: Thuật ngữ học thuật Band 8.0+ hoàn hảo cho Writing Task 2 chủ đề Technology & Memory.",
    collocations: [
      'excessive cognitive offloading (sự phó mặc nhận thức quá mức cho thiết bị)',
      'rely on cognitive offloading (phụ thuộc vào việc ủy thác trí nhớ cho máy móc)',
      'consequences of cognitive offloading (hệ lụy của việc giao phó tư duy cho công nghệ)'
    ],
    exampleEn:
      'Neuroscientists warn that excessive cognitive offloading onto artificial intelligence tools may weaken long-term human memory retention.',
    exampleVi:
      'Các nhà thần kinh học cảnh báo rằng việc phó mặc tư duy quá mức cho các công cụ trí tuệ nhân tạo có thể làm suy yếu khả năng ghi nhớ dài hạn của con người.',
    examples: [
      {
        en: 'Neuroscientists warn that excessive cognitive offloading onto artificial intelligence tools may weaken long-term human memory retention.',
        vi: 'Các nhà thần kinh học cảnh báo rằng việc phó mặc tư duy quá mức cho các công cụ trí tuệ nhân tạo có thể làm suy yếu khả năng ghi nhớ dài hạn của con người.'
      }
    ],
    tags: ['technology', 'psychology', 'modern-lexicon', 'c2', 'ai']
  },
  {
    id: 'modern_lex_1336',
    word: 'parasocial interaction',
    ipa: '/ˌpær.əˈsəʊ.ʃəl ˌɪn.təˈræk.ʃən/',
    pos: 'noun',
    level: 'C2',
    topic: 'Gen Z, Social Media & Relationships',
    meaning: 'tương tác xã hội một chiều (ảo giác thân thiết giữa người hâm mộ với thần tượng hoặc influencer)',
    detailedNote:
      "[Ngữ cảnh MXH: IG/TikTok/Threads] Dùng trên Threads/TikTok để phân tích việc fan cuồng cảm thấy như bạn thân của livestreamer dù người kia không hề biết họ -> [IELTS Speaking/Writing Bridge]: Thuật ngữ tâm lý học truyền thông chuẩn C2 cho bài luận về Celebrity Culture.",
    collocations: [
      'intense parasocial interaction (sự tương tác ảo giác một chiều mãnh liệt)',
      'foster parasocial interaction (nuôi dưỡng mối gắn kết một chiều với người nổi tiếng)',
      'digital parasocial interaction (tương tác gắn kết một chiều trên không gian mạng)'
    ],
    exampleEn:
      'Livestreaming platforms cultivate intense parasocial interaction by allowing viewers to send real-time messages to internet celebrities.',
    exampleVi:
      'Các nền tảng phát trực tiếp nuôi dưỡng sự tương tác một chiều mãnh liệt bằng cách cho phép người xem gửi tin nhắn theo thời gian thực tới những người nổi tiếng trên mạng.',
    examples: [
      {
        en: 'Livestreaming platforms cultivate intense parasocial interaction by allowing viewers to send real-time messages to internet celebrities.',
        vi: 'Các nền tảng phát trực tiếp nuôi dưỡng sự tương tác một chiều mãnh liệt bằng cách cho phép người xem gửi tin nhắn theo thời gian thực tới những người nổi tiếng trên mạng.'
      }
    ],
    tags: ['society', 'media', 'psychology', 'modern-lexicon', 'c2']
  },
  {
    id: 'modern_lex_1337',
    word: 'digital minimalism',
    ipa: '/ˈdɪdʒ.ɪ.təl ˈmɪn.ɪ.mə.lɪ.zəm/',
    pos: 'noun',
    level: 'C1',
    topic: 'Mental Health & Lifestyle',
    meaning: 'lối sống tối giản kỹ thuật số (chủ động cắt giảm thời gian dùng màn hình để tập trung vào giá trị thực)',
    detailedNote:
      "[Ngữ cảnh MXH: IG/TikTok/Threads] Trào lưu xóa bớt ứng dụng mạng xã hội, chuyển sang dùng dumbphone để lấy lại sự tập trung -> [IELTS Speaking/Writing Bridge]: Dùng trực tiếp trong Speaking Part 2/3 và Writing Task 2 về cân bằng cuộc sống thời đại số.",
    collocations: [
      'embrace digital minimalism (theo đuổi lối sống tối giản kỹ thuật số)',
      'philosophy of digital minimalism (triết lý tối giản hóa công nghệ)',
      'practice digital minimalism (thực hành lối sống tối giản số)'
    ],
    exampleEn:
      'Many university students embrace digital minimalism by deleting short-form video apps during final examination periods.',
    exampleVi:
      'Nhiều sinh viên đại học theo đuổi lối sống tối giản kỹ thuật số bằng cách xóa các ứng dụng video ngắn trong suốt kỳ thi cuối kỳ.',
    examples: [
      {
        en: 'Many university students embrace digital minimalism by deleting short-form video apps during final examination periods.',
        vi: 'Nhiều sinh viên đại học theo đuổi lối sống tối giản kỹ thuật số bằng cách xóa các ứng dụng video ngắn trong suốt kỳ thi cuối kỳ.'
      }
    ],
    tags: ['lifestyle', 'technology', 'mental-health', 'modern-lexicon', 'c1']
  },
  {
    id: 'modern_lex_1338',
    word: 'doomspending',
    ipa: '/ˈduːmˌspen.dɪŋ/',
    pos: 'noun',
    level: 'C1',
    topic: 'Work, Career & Hustle Economy',
    meaning: 'chi tiêu bất chấp tương lai (mua sắm xa xỉ để xoa dịu nỗi bi quan về kinh tế và lạm phát)',
    detailedNote:
      "[Ngữ cảnh MXH: IG/TikTok/Threads] Mô tả tâm lý Gen Z khi thấy giá nhà đất quá cao không thể mua nổi nên quyết định tiêu tiền mua niềm vui trước mắt -> [IELTS Speaking/Writing Bridge]: Writing Task 2 thay bằng 'impulsive compensatory consumerism driven by economic pessimism'.",
    collocations: [
      'habit of doomspending (thói quen chi tiêu giải khuây bất chấp tương lai)',
      'trigger doomspending (kích hoạt tâm lý vung tiền vì bi quan kinh tế)',
      'cycle of doomspending (vòng xoáy chi tiêu bốc đồng do áp lực tài chính)'
    ],
    exampleEn:
      'Soaring housing costs and stagnant wages have driven many disillusioned young earners toward impulsive doomspending.',
    exampleVi:
      'Chi phí nhà ở tăng vọt và mức lương dậm chân tại chỗ đã đẩy nhiều người lao động trẻ vỡ mộng vào thói quen chi tiêu giải khuây bất chấp tương lai.',
    examples: [
      {
        en: 'Soaring housing costs and stagnant wages have driven many disillusioned young earners toward impulsive doomspending.',
        vi: 'Chi phí nhà ở tăng vọt và mức lương dậm chân tại chỗ đã đẩy nhiều người lao động trẻ vỡ mộng vào thói quen chi tiêu giải khuây bất chấp tương lai.'
      }
    ],
    tags: ['economy', 'society', 'modern-lexicon', 'c1', 'finance']
  },
  {
    id: 'modern_lex_1339',
    word: 'bed rotting',
    ipa: '/ˈbed ˌrɒt.ɪŋ/',
    pos: 'noun',
    level: 'B2',
    topic: 'Mental Health & Lifestyle',
    meaning: 'nằm lì trên giường cả ngày (để lướt điện thoại, ăn vặt và trốn tránh sự kiệt sức)',
    detailedNote:
      "[Ngữ cảnh MXH: IG/TikTok/Threads] Trend cực phổ biến trên TikTok mô tả ngày cuối tuần chỉ nằm cuộn tròn trên giường không làm gì cả -> [IELTS Speaking/Writing Bridge]: Speaking Part 1 chủ đề Weekend/Rest; trong Writing Task 2 chuyển thành 'prolonged sedentary withdrawal caused by burnout'.",
    collocations: [
      'weekend bed rotting (nằm lì trên giường suốt dịp cuối tuần)',
      'indulge in bed rotting (đắm mình vào việc nằm ì trên giường xả hơi)',
      'chronic bed rotting (tình trạng nằm lì trên giường kéo dài)'
    ],
    exampleEn:
      'While occasional weekend bed rotting helps exhausted workers recharge, prolonged inactivity often worsens mood disorders.',
    exampleVi:
      'Mặc dù việc thỉnh thoảng nằm lì trên giường vào cuối tuần giúp người lao động kiệt sức nạp lại năng lượng, sự thụ động kéo dài thường làm trầm trọng thêm các rối loạn khí sắc.',
    examples: [
      {
        en: 'While occasional weekend bed rotting helps exhausted workers recharge, prolonged inactivity often worsens mood disorders.',
        vi: 'Mặc dù việc thỉnh thoảng nằm lì trên giường vào cuối tuần giúp người lao động kiệt sức nạp lại năng lượng, sự thụ động kéo dài thường làm trầm trọng thêm các rối loạn khí sắc.'
      }
    ],
    tags: ['lifestyle', 'mental-health', 'modern-lexicon', 'b2']
  },
  {
    id: 'modern_lex_1340',
    word: 'loud budgeting',
    ipa: '/ˌlaʊd ˈbʌdʒ.ɪ.tɪŋ/',
    pos: 'noun',
    level: 'B2',
    topic: 'Work, Career & Hustle Economy',
    meaning: 'lối sống công khai tiết kiệm (thẳng thắn từ chối các cuộc vui đắt đỏ để bảo vệ mục tiêu tài chính)',
    detailedNote:
      "[Ngữ cảnh MXH: IG/TikTok/Threads] Trào lưu tài chính tích cực trên TikTok đối lập với 'quiet luxury', khuyến khích người trẻ tự hào nói 'mình đang tiết kiệm tiền' -> [IELTS Speaking/Writing Bridge]: Speaking Part 2/3 chủ đề Money Management; Writing Task 2 tương đương 'transparent fiscal prudence'.",
    collocations: [
      'practice loud budgeting (thực hành lối sống công khai tiết kiệm)',
      'advocate loud budgeting (ủng hộ văn hóa thẳng thắn về ngân sách cá nhân)',
      'normalize loud budgeting (bình thường hóa việc từ chối chi tiêu vượt mức)'
    ],
    exampleEn:
      'Financial educators praise loud budgeting because it empowers young adults to decline expensive social outings without embarrassment.',
    exampleVi:
      'Các chuyên gia giáo dục tài chính ca ngợi lối sống công khai tiết kiệm vì nó giúp người trẻ tự tin từ chối những buổi tụ tập đắt đỏ mà không thấy ngại ngùng.',
    examples: [
      {
        en: 'Financial educators praise loud budgeting because it empowers young adults to decline expensive social outings without embarrassment.',
        vi: 'Các chuyên gia giáo dục tài chính ca ngợi lối sống công khai tiết kiệm vì nó giúp người trẻ tự tin từ chối những buổi tụ tập đắt đỏ mà không thấy ngại ngùng.'
      }
    ],
    tags: ['economy', 'lifestyle', 'modern-lexicon', 'b2', 'finance']
  },
  {
    id: 'modern_lex_1341',
    word: 'humblebrag',
    ipa: '/ˈhʌm.bəl.bræɡ/',
    pos: 'noun',
    level: 'C1',
    topic: 'Gen Z, Social Media & Relationships',
    meaning: 'lời khoe khoang trá hình dưới vỏ bọc khiêm tốn hoặc than thở',
    detailedNote:
      "[Ngữ cảnh MXH: IG/TikTok/Threads] Rất phổ biến trên LinkedIn, Threads và Instagram khi ai đó đăng bài giả vờ than mệt nhưng thực chất để khoe thành tích -> [IELTS Speaking/Writing Bridge]: Speaking Part 3 về Social Media Authenticity; Writing Task 2 dùng 'ostensibly modest self-promotion'.",
    collocations: [
      'subtle humblebrag (màn khoe khoang trá hình tinh vi)',
      'social media humblebrag (chiêu khoe khéo trên mạng xã hội)',
      'disguise a humblebrag (ngụy trang lời tự khen dưới vỏ bọc than vãn)'
    ],
    exampleEn:
      'Career networking platforms are increasingly saturated with corporate humblebrags disguised as lessons in workplace humility.',
    exampleVi:
      'Các nền tảng kết nối nghề nghiệp ngày càng tràn ngập những màn khoe khoang trá hình nơi công sở được ngụy trang dưới dạng bài học về sự khiêm tốn.',
    examples: [
      {
        en: 'Career networking platforms are increasingly saturated with corporate humblebrags disguised as lessons in workplace humility.',
        vi: 'Các nền tảng kết nối nghề nghiệp ngày càng tràn ngập những màn khoe khoang trá hình nơi công sở được ngụy trang dưới dạng bài học về sự khiêm tốn.'
      }
    ],
    tags: ['social-media', 'communication', 'modern-lexicon', 'c1']
  },
  {
    id: 'modern_lex_1342',
    word: 'trauma dumping',
    ipa: '/ˈtrɔː.mə ˌdʌm.pɪŋ/',
    pos: 'noun',
    level: 'C1',
    topic: 'Mental Health & Lifestyle',
    meaning: 'hành vi trút bầu tâm sự tiêu cực quá mức lên người chưa sẵn sàng lắng nghe',
    detailedNote:
      "[Ngữ cảnh MXH: IG/TikTok/Threads] Dùng trên mạng xã hội khi ai đó chia sẻ quá đà chuyện bi kịch cá nhân trong phần bình luận hoặc cuộc trò chuyện xã giao -> [IELTS Speaking/Writing Bridge]: Speaking Part 3 về Emotional Boundaries; Writing Task 2 thay bằng 'unsolicited disclosure of distressing personal experiences'.",
    collocations: [
      'emotional trauma dumping (việc trút gánh nặng tổn thương tâm lý không đúng lúc)',
      'avoid trauma dumping (tránh trút nỗi đau cá nhân lên người khác một cách đột ngột)',
      'online trauma dumping (trào lưu kể lể bi kịch cá nhân quá đà trên mạng)'
    ],
    exampleEn:
      'Psychotherapists distinguish between healthy mutual vulnerability and unsolicited trauma dumping that overwhelms casual acquaintances.',
    exampleVi:
      'Các nhà tâm lý trị liệu phân biệt rõ giữa sự sẻ chia chân thành từ hai phía với hành vi trút tổn thương tâm lý đột ngột khiến người quen xã giao bị quá tải.',
    examples: [
      {
        en: 'Psychotherapists distinguish between healthy mutual vulnerability and unsolicited trauma dumping that overwhelms casual acquaintances.',
        vi: 'Các nhà tâm lý trị liệu phân biệt rõ giữa sự sẻ chia chân thành từ hai phía với hành vi trút tổn thương tâm lý đột ngột khiến người quen xã giao bị quá tải.'
      }
    ],
    tags: ['psychology', 'mental-health', 'modern-lexicon', 'c1']
  },
  {
    id: 'modern_lex_1343',
    word: 'context collapse',
    ipa: '/ˈkɒn.tekst kəˌlæps/',
    pos: 'noun',
    level: 'C2',
    topic: 'Technology, AI & Digital Culture',
    meaning: 'sự sụp đổ ngữ cảnh (khi nội dung đăng cho một nhóm nhỏ bị phát tán ra công chúng khác biệt)',
    detailedNote:
      "[Ngữ cảnh MXH: IG/TikTok/Threads] Hiện tượng một câu đùa nội bộ trên Threads/TikTok bị thuật toán đẩy tới hàng triệu người lạ khiến người đăng bị hiểu lầm và chỉ trích -> [IELTS Speaking/Writing Bridge]: Thuật ngữ xã hội học truyền thông C2 đắt giá cho Writing Task 2.",
    collocations: [
      'algorithmic context collapse (sự sụp đổ ngữ cảnh do thuật toán phân phối)',
      'suffer from context collapse (chịu hậu quả khi phát ngôn bị tách khỏi ngữ cảnh gốc)',
      'navigate context collapse (ứng phó với hiện tượng lẫn lộn đối tượng người xem trên mạng)'
    ],
    exampleEn:
      'Viral recommendation feeds frequently cause algorithmic context collapse by broadcasting private jokes to millions of unfamiliar viewers.',
    exampleVi:
      'Các luồng gợi ý lan truyền thường xuyên gây ra sự sụp đổ ngữ cảnh do thuật toán bằng cách phát tán những câu đùa riêng tư tới hàng triệu người xem xa lạ.',
    examples: [
      {
        en: 'Viral recommendation feeds frequently cause algorithmic context collapse by broadcasting private jokes to millions of unfamiliar viewers.',
        vi: 'Các luồng gợi ý lan truyền thường xuyên gây ra sự sụp đổ ngữ cảnh do thuật toán bằng cách phát tán những câu đùa riêng tư tới hàng triệu người xem xa lạ.'
      }
    ],
    tags: ['media', 'technology', 'society', 'modern-lexicon', 'c2']
  },
  {
    id: 'modern_lex_1344',
    word: 'brain rot',
    ipa: '/ˈbreɪn ˌrɒt/',
    pos: 'noun',
    level: 'B2',
    topic: 'Technology, AI & Digital Culture',
    meaning: 'sự mục ruỗng tư duy do tiêu thụ quá nhiều nội dung mạng vô bổ, nhảm nhí',
    detailedNote:
      "[Ngữ cảnh MXH: IG/TikTok/Threads] Từ khóa của năm do Oxford bình chọn, cực kỳ thông dụng trên TikTok/IG để chỉ các meme vô nghĩa gây nghiện -> [IELTS Speaking/Writing Bridge]: Speaking Part 1/3; trong Writing Task 2 nâng cấp thành 'cognitive atrophy induced by trivial digital content'.",
    collocations: [
      'digital brain rot (sự suy giảm khả năng tập trung do xem nội dung nhảm nhí)',
      'induce brain rot (gây ra tình trạng trì trệ trí não vì lướt mạng quá độ)',
      'combat brain rot (chống lại sự bào mòn tư duy từ video ngắn vô bổ)'
    ],
    exampleEn:
      'Consuming hours of repetitive short-form videos every evening can induce severe digital brain rot among impressionable teenagers.',
    exampleVi:
      'Việc tiêu thụ hàng giờ các video ngắn lặp đi lặp lại mỗi tối có thể gây ra tình trạng suy giảm tư duy kỹ thuật số nghiêm trọng ở thanh thiếu niên.',
    examples: [
      {
        en: 'Consuming hours of repetitive short-form videos every evening can induce severe digital brain rot among impressionable teenagers.',
        vi: 'Việc tiêu thụ hàng giờ các video ngắn lặp đi lặp lại mỗi tối có thể gây ra tình trạng suy giảm tư duy kỹ thuật số nghiêm trọng ở thanh thiếu niên.'
      }
    ],
    tags: ['technology', 'youth', 'modern-lexicon', 'b2', 'social-media']
  },
  {
    id: 'modern_lex_1345',
    word: 'hate-watch',
    ipa: '/ˈheɪt.wɒtʃ/',
    pos: 'verb',
    level: 'B2',
    topic: 'Gen Z, Social Media & Relationships',
    meaning: 'xem để chê (cố tình theo dõi một chương trình hoặc nhân vật mình ghét chỉ để chỉ trích và chế giễu)',
    detailedNote:
      "[Ngữ cảnh MXH: IG/TikTok/Threads] Hành vi phổ biến của cư dân mạng khi vẫn cày view cho các bộ phim dở hoặc nhân vật thị phi để lên mạng bàn tán -> [IELTS Speaking/Writing Bridge]: Speaking Part 2/3 về Media Consumption; Writing Task 2 dùng 'consume media solely for derisive critique'.",
    collocations: [
      'collectively hate-watch (cùng nhau xem một chương trình chỉ để chê bai)',
      'tendency to hate-watch (xu hướng theo dõi nội dung mình ghét để bàn tán)',
      'hate-watch reality television (xem truyền hình thực tế với tâm thế châm biếm)'
    ],
    exampleEn:
      'Streaming producers realize that audiences who hate-watch controversial reality shows still generate massive advertising revenue.',
    exampleVi:
      'Các nhà sản xuất phát trực tuyến nhận ra rằng những khán giả xem các chương trình thực tế gây tranh cãi chỉ để chê bai vẫn mang lại doanh thu quảng cáo khổng lồ.',
    examples: [
      {
        en: 'Streaming producers realize that audiences who hate-watch controversial reality shows still generate massive advertising revenue.',
        vi: 'Các nhà sản xuất phát trực tuyến nhận ra rằng những khán giả xem các chương trình thực tế gây tranh cãi chỉ để chê bai vẫn mang lại doanh thu quảng cáo khổng lồ.'
      }
    ],
    tags: ['media', 'culture', 'modern-lexicon', 'b2']
  },
  {
    id: 'modern_lex_1346',
    word: 'sadfishing',
    ipa: '/ˈsædˌfɪʃ.ɪŋ/',
    pos: 'noun',
    level: 'C1',
    topic: 'Gen Z, Social Media & Relationships',
    meaning: 'hành vi đăng bài bi lụy cường điệu trên mạng để câu sự thương hại và tương tác',
    detailedNote:
      "[Ngữ cảnh MXH: IG/TikTok/Threads] Dùng khi các tài khoản đăng ảnh khóc lóc hoặc status úp mở đầy bi kịch nhằm thu hút lượt hỏi thăm và chú ý -> [IELTS Speaking/Writing Bridge]: Speaking Part 3; Writing Task 2 tương đương 'performative online vulnerability aimed at soliciting sympathy'.",
    collocations: [
      'accuse influencers of sadfishing (cáo buộc người có sức ảnh hưởng đăng bài bi lụy câu tương tác)',
      'manipulative sadfishing (chiêu trò giả khổ thao túng sự thương cảm trên mạng)',
      'backlash against sadfishing (phản ứng dữ dội trước nạn câu view bằng nước mắt)'
    ],
    exampleEn:
      'Widespread manipulative sadfishing by commercial influencers has made internet users skeptical of genuine mental health confessions.',
    exampleVi:
      'Tình trạng đăng bài bi lụy câu tương tác tràn lan của những người có sức ảnh hưởng thương mại đã khiến cư dân mạng hoài nghi cả những lời tâm sự thật lòng về sức khỏe tâm thần.',
    examples: [
      {
        en: 'Widespread manipulative sadfishing by commercial influencers has made internet users skeptical of genuine mental health confessions.',
        vi: 'Tình trạng đăng bài bi lụy câu tương tác tràn lan của những người có sức ảnh hưởng thương mại đã khiến cư dân mạng hoài nghi cả những lời tâm sự thật lòng về sức khỏe tâm thần.'
      }
    ],
    tags: ['social-media', 'psychology', 'modern-lexicon', 'c1']
  },
  {
    id: 'modern_lex_1347',
    word: 'phubbing',
    ipa: '/ˈfʌb.ɪŋ/',
    pos: 'noun',
    level: 'C1',
    topic: 'Gen Z, Social Media & Relationships',
    meaning: 'hành vi cắm mặt vào điện thoại mà phớt lờ người đang ngồi đối diện',
    detailedNote:
      "[Ngữ cảnh MXH: IG/TikTok/Threads] Ghép từ 'phone' + 'snubbing', mô tả cảnh đi cà phê hay ăn tối cùng nhau nhưng ai cũng dán mắt vào màn hình -> [IELTS Speaking/Writing Bridge]: Từ vựng chủ đề Family/Technology cực hay cho cả Speaking Part 3 và Writing Task 2.",
    collocations: [
      'habitual phubbing (thói quen dán mắt vào điện thoại phớt lờ người đối diện)',
      'erode relationships through phubbing (làm rạn nứt tình cảm vì thói quen mải bấm điện thoại)',
      'dinner-table phubbing (tình trạng cắm mặt vào điện thoại ngay trên bàn ăn)'
    ],
    exampleEn:
      'Relationship counselors report that habitual dinner-table phubbing significantly erodes emotional intimacy between modern couples.',
    exampleVi:
      'Các chuyên gia tư vấn hôn nhân cho biết thói quen cắm mặt vào điện thoại ngay trên bàn ăn làm xói mòn nghiêm trọng sự gắn kết tình cảm giữa các cặp đôi hiện đại.',
    examples: [
      {
        en: 'Relationship counselors report that habitual dinner-table phubbing significantly erodes emotional intimacy between modern couples.',
        vi: 'Các chuyên gia tư vấn hôn nhân cho biết thói quen cắm mặt vào điện thoại ngay trên bàn ăn làm xói mòn nghiêm trọng sự gắn kết tình cảm giữa các cặp đôi hiện đại.'
      }
    ],
    tags: ['society', 'technology', 'relationships', 'modern-lexicon', 'c1']
  },
  {
    id: 'modern_lex_1348',
    word: 'revenge bedtime procrastination',
    ipa: '/rɪˈvendʒ ˈbed.taɪm prəˌkræs.tɪˈneɪ.ʃən/',
    pos: 'noun',
    level: 'C1',
    topic: 'Mental Health & Lifestyle',
    meaning: 'sự trì hoãn giấc ngủ để trả thù (cố thức khuya giải trí bù lại ban ngày bận rộn không có thời gian riêng)',
    detailedNote:
      "[Ngữ cảnh MXH: IG/TikTok/Threads] Cụm từ miêu tả trúng tâm lý dân văn phòng và sinh viên: biết rất buồn ngủ nhưng vẫn cố thức tới 2-3 giờ sáng vì tiếc thời gian tự do -> [IELTS Speaking/Writing Bridge]: Cực kỳ ấn tượng khi dùng trong Speaking Part 1/2/3 chủ đề Sleep & Work-Life Balance.",
    collocations: [
      'cycle of revenge bedtime procrastination (vòng lặp cố thức khuya để bù đắp thời gian cá nhân)',
      'engage in revenge bedtime procrastination (sa vào thói quen trì hoãn giờ đi ngủ sau ngày làm việc dài)',
      'overcome revenge bedtime procrastination (khắc phục hội chứng thức khuya trả thù thời gian)'
    ],
    exampleEn:
      'Overworked corporate employees frequently engage in revenge bedtime procrastination to reclaim a few hours of personal leisure at night.',
    exampleVi:
      'Những nhân viên văn phòng làm việc quá tải thường xuyên trì hoãn giấc ngủ để giành lại vài giờ giải trí cá nhân vào ban đêm.',
    examples: [
      {
        en: 'Overworked corporate employees frequently engage in revenge bedtime procrastination to reclaim a few hours of personal leisure at night.',
        vi: 'Những nhân viên văn phòng làm việc quá tải thường xuyên trì hoãn giấc ngủ để giành lại vài giờ giải trí cá nhân vào ban đêm.'
      }
    ],
    tags: ['mental-health', 'work', 'lifestyle', 'modern-lexicon', 'c1']
  },
  {
    id: 'modern_lex_1349',
    word: 'monk mode',
    ipa: '/ˈmʌŋk ˌməʊd/',
    pos: 'noun',
    level: 'B2',
    topic: 'Work, Career & Hustle Economy',
    meaning: 'chế độ tu luyện kỷ luật cao (tạm ngắt kết nối xã hội và giải trí để dồn toàn lực hoàn thành mục tiêu lớn)',
    detailedNote:
      "[Ngữ cảnh MXH: IG/TikTok/Threads] Trào lưu năng suất trên TikTok/YouTube khi người trẻ tuyên bố ẩn cư khỏi mạng xã hội trong 30-90 ngày để ôn thi hoặc khởi nghiệp -> [IELTS Speaking/Writing Bridge]: Speaking Part 2 nói về cách đạt mục tiêu khó; Writing Task 2 dùng 'period of disciplined solitary focus'.",
    collocations: [
      'enter monk mode (bước vào chế độ kỷ luật tập trung tuyệt đối)',
      'strict monk mode routine (lịch trình tu luyện kỷ luật nghiêm ngặt không xao nhãng)',
      'adopt monk mode before exams (áp dụng chế độ ẩn cư tập trung cao độ trước kỳ thi)'
    ],
    exampleEn:
      'To finish her doctoral dissertation ahead of schedule, she entered strict monk mode and deactivated all entertainment accounts.',
    exampleVi:
      'Để hoàn thành luận án tiến sĩ trước thời hạn, cô ấy đã bước vào chế độ kỷ luật tập trung nghiêm ngặt và khóa toàn bộ các tài khoản giải trí.',
    examples: [
      {
        en: 'To finish her doctoral dissertation ahead of schedule, she entered strict monk mode and deactivated all entertainment accounts.',
        vi: 'Để hoàn thành luận án tiến sĩ trước thời hạn, cô ấy đã bước vào chế độ kỷ luật tập trung nghiêm ngặt và khóa toàn bộ các tài khoản giải trí.'
      }
    ],
    tags: ['work', 'productivity', 'lifestyle', 'modern-lexicon', 'b2']
  },
  {
    id: 'modern_lex_1350',
    word: 'girl math',
    ipa: '/ˈɡɜːl ˌmæθ/',
    pos: 'noun',
    level: 'B2',
    topic: 'Work, Career & Hustle Economy',
    meaning: 'kiểu tính toán chi tiêu tự hợp lý hóa (cách lập luận vui vẻ trên mạng xã hội để biện minh cho việc mua sắm)',
    detailedNote:
      "[Ngữ cảnh MXH: IG/TikTok/Threads] Trend cực viral trên TikTok khi người mua tự nhủ 'mua đồ bằng tiền mặt hay điểm thưởng coi như miễn phí' -> [IELTS Speaking/Writing Bridge]: Speaking Part 1/2 chủ đề Shopping Habits; trong Writing Task 2 chuyển thành 'humorous cognitive rationalization of discretionary spending'.",
    collocations: [
      'justify purchases with girl math (biện minh cho việc mua sắm bằng lối tính toán tự hợp lý hóa)',
      'viral girl math logic (kiểu lập luận tài chính vui nhộn lan truyền trên mạng)',
      'apply girl math to shopping (áp dụng phép tính tự trấn an khi đi mua sắm)'
    ],
    exampleEn:
      'Behavioral economists note that viral girl math trends playfully illustrate how consumers rationalize non-essential retail purchases.',
    exampleVi:
      'Các nhà kinh tế học hành vi nhận xét rằng trào lưu tính toán tự hợp lý hóa đang lan truyền đã minh họa một cách hóm hỉnh cách người tiêu dùng biện minh cho các khoản mua sắm không thiết yếu.',
    examples: [
      {
        en: 'Behavioral economists note that viral girl math trends playfully illustrate how consumers rationalize non-essential retail purchases.',
        vi: 'Các nhà kinh tế học hành vi nhận xét rằng trào lưu tính toán tự hợp lý hóa đang lan truyền đã minh họa một cách hóm hỉnh cách người tiêu dùng biện minh cho các khoản mua sắm không thiết yếu.'
      }
    ],
    tags: ['economy', 'shopping', 'modern-lexicon', 'b2', 'social-media']
  }
];

```

---

## 8. KIỂM TRA RENDER & LUỒNG DỮ LIỆU TRÊN 8 MÀN HÌNH TỪ VỰNG + BẢN ĐÍNH CHÍNH (42) (BỔ SUNG E, F)

### 8.1. Bảng kiểm tra 8 màn hình từ vựng với dữ liệu Phase 6 (Bổ sung E)
| # | Tên màn hình trên giao diện | File Component | Nguồn dữ liệu từ vựng | Có đang hiển thị nội dung từ Phase 6 không? |
| :---: | :--- | :--- | :--- | :--- |
| 1 | **Tổng Kho Tư Liệu** | `src/components/VocabDirectory.tsx` | `getMergedVocabularyPool(VOCAB_DATABASE, customVocab)` | **CÓ (100%)** — Hiển thị trực tiếp `meaning`, `exampleEn`, `exampleVi`, `collocations`, `detailedNote` từ `vocabDatabase.json` (bao gồm cả 10 từ kiểm thử: `aristocracy`, `addle`, `deliberation`, `compliance`, `constant`, `omen`, `attentive`, `amid`, `light`, `employee`). |
| 2 | **Thẻ Hồ Sơ Lưu Trữ** | `src/components/FlashcardsMode.tsx` | `getMergedVocabularyPool(VOCAB_DATABASE, customVocab)` | **CÓ (100%)** — Mặt sau thẻ lật hiển thị trực tiếp `exampleEn`, `exampleVi` và `collocations` của Phase 6. |
| 3 | **Kỳ Xuất Bản (60 Số)** | `src/components/challenge/IeltsChallengePage.tsx` & `VstepPdfUnlimitedBankTab.tsx` | `days01To15.ts`, `days16To60.ts` (cho 60 ngày cố định) + `VOCAB_DATABASE` (trong tab Kho Từ Vựng Mở Rộng) | **CÓ MỘT PHẦN** — 60 kỳ xuất bản chính dùng dữ liệu tĩnh trong `src/data/curriculum/`, nhưng tab Kho Từ Vựng và modal tra cứu từ mở chi tiết từ `VOCAB_DATABASE` (Phase 6). |
| 4 | **Phối Ngữ & Mạch Văn** | `src/components/CollocationsQuiz.tsx` | `COLLOCATION_QUESTIONS` + `getMergedVocabularyPool(VOCAB_DATABASE, customVocab)` | **CÓ** — Các câu hỏi động và phần giải thích collocation lấy từ `VOCAB_DATABASE` (Phase 6). |
| 5 | **Thẩm Định Ngữ Nghĩa** | `src/components/DistinctionsQuiz.tsx` | `TRICKY_DISTINCTIONS` + `buildDynamicDistinctionQuestions(allVocab)` | **CÓ** — Hàm `buildDynamicDistinctionQuestions` lấy `target.exampleEn` và `target.collocations[0]` từ `VOCAB_DATABASE` để tạo câu hỏi điền từ. |
| 6 | **Sơ Đồ Liên Đới** | `src/components/InteractiveNodeMatching.tsx` | `getMergedVocabularyPool(VOCAB_DATABASE, customVocab)` | **CÓ** — Ghép nối từ - nghĩa/collocation từ `VOCAB_DATABASE` (Phase 6). |
| 7 | **Kho Chữ & Thuật Ngữ** | `src/components/SpeedQuiz.tsx` | `getMergedVocabularyPool(VOCAB_DATABASE)` | **CÓ** — Hiển thị nghĩa và câu ví dụ giải thích sau khi chọn đáp án từ `VOCAB_DATABASE` (Phase 6). |
| 8 | **Chuyên Đề Học Thuật** | `src/components/ContextQuiz.tsx` | `CONTEXT_QUESTIONS` + `EXTRA_CONTEXT_QUESTIONS` + `getSixCollocationsForWord(word)` | **CÓ MỘT PHẦN** — Câu hỏi chính lấy từ `CONTEXT_QUESTIONS` / `EXTRA_CONTEXT_QUESTIONS`, nhưng hộp mở rộng Collocations gọi `getSixCollocationsForWord` đọc từ `VOCAB_DATABASE` (Phase 6). |

### 8.2. Kiểm tra mục "Bản Đính Chính (42)" (Bổ sung F)
- Trong code (`src/components/MistakeBank.tsx` và `src/utils/storage.ts`), **Bản Đính Chính** đọc từ `localStorage.getItem('leximaster_mistakes_v1')` và đồng bộ đám mây qua bảng `errata_items` / Firestore của tài khoản người dùng đang đăng nhập (con số `42` trên huy hiệu Sidebar là 42 bản ghi lỗi sai trong phiên làm bài của tài khoản người dùng trên trình duyệt/cloud, không nằm trong file tĩnh của repo).
- Ngoài ra, kho dữ liệu tĩnh có chuyên mục `id: "mistakes-transformations"` trong `src/data/expandedPdfLibraryData.ts` gồm **21 cặp lỗi ngữ pháp – từ vựng kinh điển** (như `affect vs effect`, `comprise vs consist of`, `despite vs although`, `number of vs amount of`, `lay vs lie`, `rise vs raise`, `economic vs economical`, `historic vs historical`, `continual vs continuous`, `imply vs infer`, `disinterested vs uninterested`, `fewer vs less`, `used to do vs be used to doing`, `so...that vs such...that`, `hardly...when`, `not only...but also`).
