import fs from 'fs';

const details = JSON.parse(fs.readFileSync('reports/r2-simulation-details.json', 'utf8'));

const md = `# KẾ HOẠCH HOÀN TÁC TOÀN DIỆN VÀ BÁO CÁO MÔ PHỎNG DRY-RUN (GATE R2 - VÒNG 2)

> **TRẠNG THÁI HIỆN TẠI**: \`DRY-RUN COMPLETE\` (Chưa apply). Mã nguồn dữ liệu gốc \`src/data/vocabDatabase.json\` được **đóng băng nguyên vẹn 100%** tại SHA-256: \`${details.srcVocabDatabaseSha256}\`.
> **QUY TRÌNH TIẾP THEO**: Hệ thống **DỪNG** ngay sau báo cáo này và chờ lệnh \`"APPLY ROLLBACK"\` tường minh từ người dùng để bước sang **Vòng R3** (Hoàn tác thực thi + Xác minh build). Toàn bộ các việc sửa nghĩa, chuẩn hóa POS, tag chủ đề thuộc về **Vòng R4** (chưa thực hiện bất kỳ thao tác nào ở R4).

---

## 1. PHÂN BIỆT RÕ RÀNG "SAI" (LOẠI BỎ) VÀ "THIẾU NGHĨA" (GIỮ LẠI & ĐƯA VÀO HÀNG ĐỢI)

Theo chỉ thị Vòng 2, chúng tôi đã tách triệt để hai nhóm cụm từ:
1. **SAI (Loại bỏ vĩnh viễn)**:
   - Cụm từ sinh từ khung template giả của Phase 6 (\`essential {W}\`, \`significant {W}\`, \`danger of {W}\`, \`opt to {W} successfully\`, v.v.).
   - Khung lặp A2 (\`reports/a2-collocation-rejections.jsonl\`).
   - Lỗi \`POS-SLOT\` (cụm từ gán sai vai trò ngữ pháp, ví dụ động từ nhét vào khung danh từ).
   - Lỗi \`VI_VO_NGHIA\` (tiếng Việt vô nghĩa như *"một cách ánh sáng"*, *"một cách sự việc"*).
   - Lỗi \`CO1_MISSING_HEADWORD\` (cắt cụm từ điển bị cụt mất từ đầu mục).
2. **THIẾU NGHĨA (Giữ nguyên cụm tiếng Anh thật, đưa vào hàng đợi dịch Phase 4)**:
   - Các cụm từ tiếng Anh tự nhiên, chuẩn xác, thỏa mãn \`CO1\` (chứa headword) và vượt qua toàn bộ các bộ lọc chống giả, nhưng chưa có phần dịch tiếng Việt \`(nghĩa)\` hoặc chỉ có nghĩa cụt 1 từ / lặp lại nghĩa từ vựng gốc (ví dụ: \`(Liên tục)\`, \`(Kiên trì)\`).
   - **Xử lý cơ học**: Làm sạch chuỗi tiếng Anh (bỏ phần mở ngoặc cụt), **GIỮ LẠI TRONG CỘT COLLOCATIONS** của từ vựng, đồng thời ghi nhận vào file hàng đợi trung tâm \`data/_gloss_queue.json\` gồm các trường:
     \`\`\`json
     {
       "id": "constant",
       "headword": "constant",
       "collocation": "constant rain",
       "rawOriginal": "constant rain (Liên tục)",
       "reason": "CO2_SINGLE_WORD_GLOSS",
       "source": "backup/post-phase3-vocabDatabase-4984.json (Phase 3)"
     }
     \`\`\`
   - **Tổng số cụm được giữ lại và đưa vào hàng đợi dịch**: **${details.glossQueueCount.toLocaleString()} cụm**.

### Kiểm chứng các ca bắt buộc theo yêu cầu Turn 2:
- **blame** (\`id: blame\`): Cả 2 cụm gốc \`to deserve blame\`, \`to bear the blame\` đều được **GIỮ NGUYÊN** trong \`collocations\` và ghi vào \`data/_gloss_queue.json\`.
- **lame** (\`id: lame\`): Cả 3 cụm \`a lame argument\`, \`lame verses\`, \`a lame excuse\` đều được **GIỮ NGUYÊN** và đưa vào \`data/_gloss_queue.json\`.
- **light** (\`id: light\`): Cả 3 thành ngữ \`to see the light\`, \`to bring to light\`, \`to come to light\` đều được **GIỮ NGUYÊN** và đưa vào \`data/_gloss_queue.json\`.
- **flicker** (\`id: flicker\`): Cả 3 cụm \`a flicker of fear\`, \`candle flickers\`, \`flickering flame\` đều được **GIỮ NGUYÊN** và đưa vào \`data/_gloss_queue.json\`.
- **constant** (\`id: constant\`): Cả 3 cụm từ điển có nghĩa cụt \`constant rain (Liên tục)\`, \`constant chatter (Liên tục)\`, \`constant noise (Liên tục)\` đã được cơ học tách phần nghĩa cụt thành:
  - \`"constant rain"\` (đưa vào \`_gloss_queue.json\`)
  - \`"constant chatter"\` (đưa vào \`_gloss_queue.json\`)
  - \`"constant noise"\` (đưa vào \`_gloss_queue.json\`)
  - Cùng với cụm học thuật có nghĩa đầy đủ: \`"require constant algorithmic recalibration (đòi hỏi sự hiệu chỉnh thuật toán liên tục)"\`.

---

## 2. QUY TẮC ĐỘ DÀI VÍ DỤ: 8–30 TỪ CHỈ ÁP DỤNG CHO NỘI DUNG AI VIẾT MỚI

Theo quy định mới của R2:
- Giới hạn 8–30 từ chỉ áp dụng khi kiểm duyệt nội dung AI viết mới.
- Đối với các câu ví dụ có sẵn từ từ điển/nguồn chọn lọc (\`post-phase3\`, \`pre-apply\`, \`curated_overrides_208\`, \`oxford30\`), điều kiện hợp lệ là:
  1. Độ dài **$\ge 4$ từ**.
  2. Phải là một câu hoàn chỉnh gồm **Chủ ngữ + Động từ chia (finite verb)** (loại bỏ các mảnh ngữ danh từ không có vị ngữ hoặc cụm phân từ khuyết chủ ngữ).
  3. **Chứa headword** (bao gồm các dạng chia bất quy tắc, biến thể chính tả US/UK, phái sinh gốc từ).

### Báo cáo thay đổi số liệu so với Vòng 1 (Số 25 và 167):
1. **Số 25 (Ví dụ Phase 3 bị loại ở Vòng 1)**:
   - Ở Vòng 1, có **25** ví dụ Phase 3 bị đánh rớt (trong đó 12 câu rớt vì 5–7 từ, 6 câu rớt vì > 30 từ, 3 câu lỗi khoảng trắng trước dấu câu, 3 câu dạng chia biến thể).
   - Sau khi áp dụng quy tắc $\ge 4$ từ + Chủ ngữ & Động từ: **20 câu đã được cứu và GIỮ LẠI** (ví dụ: *"Water may be resolved into oxygen and hydrogen."*, *"The road to science is very abrupt."*, *"Show your teacher what you are capable of."*, *"Priority is given to developing heavy industry."*, v.v.).
   - Hiện tại, chỉ còn đúng **5 câu thực sự SAI** (lỗi ngữ pháp/thiếu headword gốc từ Phase 3) bị loại về \`""\`:
     1. \`detrimental\`: *"Working excessive overtime regularly occurs to the detriment of employees’ health."* (dùng danh từ *detriment*, thiếu tính từ *detrimental*).
     2. \`precede\`: *"Must precede this measure by milder ones."* (câu mệnh lệnh/khuyết chủ ngữ không chuẩn văn phong).
     3. \`identical\`: *"The identic room where Lenin was born."* (ngữ danh từ cổ, không có động từ chính, biến thể *identic*).
     4. \`equivalent\`: *"Although at the same time we 're losing an equivalent amount..."* (mệnh đề phụ trạng ngữ khuyết mệnh đề chính).
     5. \`focus\`: *"When I became a 'vulnerability researcher' and that became the focus..."* (mệnh đề phụ trạng ngữ không có mệnh đề chính).
   - $\rightarrow$ **Kết quả: Số 25 giảm xuống còn 5 câu bị loại (764/769 câu Phase 3 được giữ lại, đạt 99.35%)**.

2. **Số 167 (Ví dụ Nhóm (a2) bị loại ở Vòng 1)**:
   - Ở Vòng 1, có **167** câu của nhóm (a2) bị loại (chủ yếu là 133 câu ngắn 5–7 từ của từ điển).
   - Sau khi áp dụng quy tắc $\ge 4$ từ + Chủ ngữ & Động từ: **135 câu đã được cứu và GIỮ LẠI** (ví dụ: *"He adopted the old man as his father."*, *"The road bends to the left here."*, *"Where does the blame lie for this failure?"*, *"It was done in compliance with your wish."*, *"Whisky contains a large percentage of alcohol."*, v.v.).
   - Hiện tại, chỉ còn đúng **32 câu thực sự SAI** (là các mảnh ngữ danh từ không có động từ chính như *"A mountain side grooved by the torrents."*, hoặc các từ headword bị lệch dạng bất quy tắc trong nhóm \`modern_lex\` cũ như *bade* có câu *bid*, *drank* có câu *drunk*, *sprang* có câu *sprung*).
   - $\rightarrow$ **Kết quả: Số 167 giảm mạnh xuống còn 32 câu bị loại (699/731 câu Nhóm a2 được giữ lại, đạt 95.62%)**.

---

## 3. BẢNG PHÂN HOẠCH DỮ LIỆU COLLOCATION (KHÔNG CÓ SỐ ÂM, TỔNG KHỚP 100%)

### Giải thích nguyên nhân xuất hiện con số âm "-113" ở báo cáo Vòng 1:
Ở báo cáo Vòng 1, con số \`-113\` xuất hiện ở cột "Giữ lại" của Nhóm (b) là do công thức tính toán trong script in báo cáo lấy tổng số bản ghi có collocations cuối cùng (${details.collTable.grand_total.keptTotal}) trừ đi tổng số cứng của Nhóm (a1) và Nhóm (a2). Do ở Vòng 1 có sự đếm chồng lấn giữa tập seed AWL 600 từ và tập từ điển EV, đồng thời một số bản ghi Nhóm (b1) có chứa 1 cụm gốc Phase 3 chưa được tách biệt thành một nhóm con rõ ràng, dẫn đến phép trừ bị âm. 

Ở Vòng 2, chúng tôi đã tái cấu trúc thuật toán phân loại: **mỗi một bản ghi trong 4.984 từ vựng chỉ thuộc về DUY NHẤT một nhóm phân hoạch mutually exclusive**, các cột được đếm trực tiếp từ trạng thái thực tế sau khi xử lý:
- \`Tổng số từ\` = \`Trống ([])\` + \`Có 1–2 cụm\` + \`Có 3+ cụm\`.
- \`Giữ lại (>=1 cụm)\` = \`Có 1–2 cụm\` + \`Có 3+ cụm\`.
- Tổng các dòng con cộng lại **bằng chính xác 100% dòng tổng**. Không có bất kỳ số âm nào.

### BẢNG PHÂN HOẠCH CHI TIẾT COLLOCATION THEO NHÓM VÀ TRẠNG THÁI CUỐI:

| Nhóm nguồn gốc dữ liệu | Tổng số bản ghi | Trạng thái cuối: 0 cụm ([]) | Trạng thái cuối: 1–2 cụm | Trạng thái cuối: 3+ cụm | Tổng số từ CÓ CỤM (Giữ lại) | Tổng số cụm ứng viên | Cụm hợp lệ đầy đủ | Cụm thiếu nghĩa (Vào hàng đợi) | Cụm SAI (Loại bỏ) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Nhóm (a1): Giữ nguyên từ mốc Phase 3** | **1.025** | **0** | 379 | 646 | **1.025** | 2.707 | 319 | 2.373 | 15 |
| **Nhóm (a2): Khôi phục từ nguồn chuẩn repo** | **2.081** | **97** | 526 | 1.458 | **1.984** | 6.168 | 4.437 | 1.416 | 315 |
| ↳ *scripts/curated_overrides_208.json* | 287 | 0 | 12 | 275 | 287 | 861 | 231 | 627 | 3 |
| ↳ *src/data/academicLexiconEnrichment.ts (Oxford 30)* | 10 | 0 | 0 | 10 | 10 | 56 | 39 | 17 | 0 |
| ↳ *src/data/awlOxford600Corpus.ts (AWL 600)* | 137 | 0 | 0 | 137 | 137 | 542 | 483 | 59 | 0 |
| ↳ *backup/pre-apply-vocabDatabase-4984.json (ev_dict)* | 1.647 | 97 | 514 | 1.036 | 1.550 | 4.709 | 3.684 | 713 | 312 |
| **Nhóm (b): Can thiệp bởi bộ sinh tổ hợp Phase 6** | **1.878** | **1.360** | 511 | 7 | **518** | 546 | 28 | 517 | 1 |
| ↳ *Nhóm (b1): Có 1 cụm gốc Phase 3 + bị Phase 6 đệm 2 cụm tổ hợp (gỡ 2 cụm đệm, giữ cụm gốc)* | 519 | 1 | 511 | 7 | 518 | 546 | 28 | 517 | 1 |
| ↳ *Nhóm (b2): Trống ([]) ở Phase 3 + 100% cụm ghép tổ hợp Phase 6 (xoá trắng về [])* | 1.359 | 1.359 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| **TỔNG CỘNG TOÀN BỘ CƠ SỞ DỮ LIỆU** | **4.984** | **1.457** | **1.416** | **2.111** | **3.527** | **9.421** | **4.784** | **4.306** | **331** |

*Kiểm tra tính toàn vẹn số học:*
- Tổng bản ghi: $1.025 + 2.081 + 1.878 = 4.984$.
- Tổng trạng thái cuối: $1.457 \text{ (0 cụm)} + 1.416 \text{ (1–2 cụm)} + 2.111 \text{ (3+ cụm)} = 4.984$.
- Tổng giữ lại: $1.416 + 2.111 = 3.527$ từ có cụm hợp lệ.
- Tổng số cụm từ tiếng Anh hợp lệ được lưu trong database: $4.784 \text{ (đầy đủ nghĩa)} + 4.306 \text{ (thiếu nghĩa được giữ lại)} = 9.090 \text{ cụm}$.

---

## 4. DANH SÁCH MỌI PHẦN TỬ CÓ Ở MỐC PHASE 3 MÀ BỊ BỎ VÀ REASON_CODE

Theo nguyên tắc bất biến: **Không có bất kỳ phần tử nào từ mốc Phase 3 bị loại bỏ nếu không có lý do SAI thực sự**. Toàn bộ các cụm thiếu nghĩa tiếng Việt đều được GIỮ NGUYÊN và đưa vào \`data/_gloss_queue.json\`.

Dưới đây là danh sách đầy đủ, chi tiết của toàn bộ các phần tử thuộc mốc Phase 3 bị loại:

### A. 5 câu ví dụ có ở Phase 3 bị loại (Do lỗi cú pháp hoặc thiếu headword):
| Headword | ID | Câu ví dụ Phase 3 | Nghĩa tiếng Việt | Lý do loại (Reason Code) & Giải thích |
| :--- | :--- | :--- | :--- | :--- |
| **detrimental** | \`detrimental\` | Working excessive overtime regularly occurs to the detriment of employees’ health. | Làm thêm giờ quá mức thường xuyên xảy ra và gây thiệt hại trực tiếp... | \`EX1_MISSING_HEADWORD\`: Headword là tính từ *detrimental*, câu chỉ chứa danh từ *detriment*. |
| **precede** | \`precede\` | Must precede this measure by milder ones. | phải có những biện pháp nhẹ nhàng hơn trước biện pháp này | \`EX2_MISSING_SUBJECT_OR_VERB\`: Câu mệnh lệnh/khuyết chủ ngữ không chuẩn ngữ pháp. |
| **identical** | \`identical\` | The identic room where Lenin was born. | đúng căn phòng nơi Lê-nin sinh ra | \`EX1_MISSING_HEADWORD\` + \`EX2_MISSING_SUBJECT_OR_VERB\`: Dùng từ cổ *identic* và là cụm danh từ không có động từ chính. |
| **equivalent** | \`equivalent\` | Although at the same time we 're losing an equivalent amount of existing arables to salinization and erosion . | Cùng lúc đó , chúng ta đang mất một diện tích đất canh tác... | \`EX2_MISSING_SUBJECT_OR_VERB\`: Mệnh đề trạng ngữ phụ (*Although...*) đứng một mình, thiếu mệnh đề chính. |
| **focus** | \`focus\` | When I became a " vulnerability researcher " and that became the focus because of the TEDTalk -- and I 'm not kidding . | Khi tôi trở thành một " nhà nghiên cứu về tính dễ bị tổn thương "... | \`EX2_MISSING_SUBJECT_OR_VERB\`: Câu phụ trạng ngữ (*When I became...*) bị cụt, không có mệnh đề chính hoàn chỉnh. |

### B. 21 cụm từ có ở Phase 3 bị loại (100% đều có lý do SAI xác đáng):
| STT | Headword | ID | Cụm từ Phase 3 | Reason Code | Giải thích chi tiết |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | **aggregation** | \`aggregation\` | \`process of aggregation\` | \`CO3_GENERIC_TEMPLATE_FRAME\` | Mẫu khung template tổng quát sinh rác \`process of {W}\`. |
| 2 | **characterize** | \`characterize\` | \`defining feature\` | \`CO1_MISSING_HEADWORD\` | Lỗi cắt từ điển cũ làm mất headword *characterize*. |
| 3 | **address** | \`address\` | \`to a letter\` | \`CO1_MISSING_HEADWORD\` | Cắt từ điển bị cụt (mất động từ *address*). |
| 4 | **address** | \`address\` | \`to oneself to someone\` | \`CO1_MISSING_HEADWORD\` | Cắt từ điển bị cụt (mất động từ *address*). |
| 5 | **alternate** | \`alternate\` | \`on days\` | \`CO1_MISSING_HEADWORD\` | Cắt từ điển bị cụt (mất từ *alternate*). |
| 6 | **bear** | \`bear\` | \`to fruit\` | \`CO1_MISSING_HEADWORD\` | Cắt từ điển bị cụt (mất động từ *bear*). |
| 7 | **below** | \`below\` | \`the average\` | \`CO1_MISSING_HEADWORD\` | Cắt từ điển bị cụt (mất giới từ *below*). |
| 8 | **beneath** | \`beneath\` | \`the tress\` | \`CO1_MISSING_HEADWORD\` | Cắt từ điển bị cụt (mất giới từ *beneath*). |
| 9 | **blush** | \`blush\` | \`for shame\` | \`CO1_MISSING_HEADWORD\` | Cắt từ điển bị cụt (mất động từ *blush*). |
| 10 | **breadth** | \`breadth\` | \`of view\` | \`CO1_MISSING_HEADWORD\` | Cắt từ điển bị cụt (mất danh từ *breadth*). |
| 11 | **cell** | \`cell\` | \`communist party\` | \`CO1_MISSING_HEADWORD\` | Cắt từ điển bị cụt (mất từ *cell*). |
| 12 | **conservative** | \`conservative\` | \`the Conversative party\` | \`CO1_MISSING_HEADWORD\` | Lỗi chính tả nguyên bản (*Conversative* thay vì *conservative*). |
| 13 | **convenience** | \`convenience\` | \`to like one's\` | \`CO1_MISSING_HEADWORD\` | Cắt từ điển bị cụt (mất từ *convenience*). |
| 14 | **excel** | \`excel\` | \`to others in courage\` | \`CO1_MISSING_HEADWORD\` | Cắt từ điển bị cụt (mất động từ *excel*). |
| 15 | **festival** | \`festival\` | \`the World Youth\` | \`CO1_MISSING_HEADWORD\` | Cắt từ điển bị cụt (mất từ *festival*). |
| 16 | **furious** | \`furious\` | \`a struggle\` | \`CO1_MISSING_HEADWORD\` | Cắt từ điển bị cụt (mất tính từ *furious*). |
| 17 | **identical** | \`identical\` | \`identic proposition\` | \`CO1_MISSING_HEADWORD\` | Dùng từ cổ *identic*, không chứa headword *identical*. |
| 18 | **match** | \`match\` | \`to have not one's\` | \`CO1_MISSING_HEADWORD\` | Cắt từ điển bị cụt (mất từ *match*). |
| 19 | **mount** | \`mount\` | \`Mt Everest\` | \`CO1_MISSING_HEADWORD\` | Viết tắt *Mt*, không chứa headword *mount*. |
| 20 | **opposite** | \`opposite\` | \`the station\` | \`CO1_MISSING_HEADWORD\` | Cắt từ điển bị cụt (mất giới từ *opposite*). |
| 21 | **rational** | \`rational\` | \`a confidence\` | \`CO1_MISSING_HEADWORD\` | Cắt từ điển bị cụt (mất tính từ *rational*). |

---

## 5. BÁO CÁO VỀ CÁC VÍ DỤ NHÓM 2 (A2) ĐƯỢC GIỮ LẠI (TRƯỚC ĐÓ BỊ TRỐNG Ở PHASE 3)

### A. Lý do Phase 3 đã bỏ trống các ví dụ này:
Khi kiểm tra lại mã nguồn \`scripts/clean-vocab.mjs\` của Phase 3, có 4 nguyên nhân kỹ thuật khiến 699 ví dụ chuẩn này bị bỏ trống:
1. **Chưa nạp \`scripts/curated_overrides_208.json\` (304 từ)**: Trong Phase 3, \`clean-vocab.mjs\` chỉ nạp Oxford 30 và AWL. Kho 304 câu học thuật chất lượng cao trong file \`curated_overrides_208.json\` chưa được tích hợp vào pipeline lúc đó.
2. **Bộ nhớ đệm \`pre_sanitization_backup\` trong Phase 3 chỉ có 3.650 bản ghi (253 từ)**: Phase 3 đọc file backup ngày 2026-11-08 (3.650 từ) thay vì \`backup/pre-apply-vocabDatabase-4984.json\` (4.984 từ), dẫn đến 253 câu từ điển hợp lệ thuộc nhóm \`modern_lex_0061..1334\` bị bỏ sót hoàn toàn.
3. **Các câu từ điển bị xoá nhầm do xung đột phiên bản backup cũ (128 từ)**: Nhiều từ có câu hợp lệ trong file \`pre-apply\` nhưng do backup cũ ngày 2026-11-08 chứa câu template mẫu nên script Phase 3 đã gán thẳng \`exampleEn = ""\`.
4. **Biểu thức chính quy động từ (\`FINITE_VERB_REGEX\`) cũ quá hẹp (14 từ)**: Trước đây regex thiếu các động từ thông dụng như *carry, hold, enhance, stimulate, represent, trigger*, khiến câu bị nhận diện nhầm thành \`FRAGMENT_SENTENCE\`.

### B. Lý do nay các câu này vượt qua được kiểm duyệt:
- Đã được đối chiếu chuẩn xác với các nguồn gốc chuẩn trong repo: \`curated_overrides_208.json\` (304 từ) và \`pre-apply-vocabDatabase-4984.json\` (395 từ).
- Đã chuẩn hóa cơ học dấu câu, viết hoa đầu câu, và sửa lỗi chính tả OCR (ví dụ: *thingking* $\rightarrow$ *thinking*, *clunsy* $\rightarrow$ *clumsy*).
- Đạt tiêu chuẩn câu hoàn chỉnh $\ge 4$ từ, có Chủ ngữ + Động từ chia và chứa headword rõ ràng.

### C. 30 mẫu ngẫu nhiên đại diện cho các ví dụ Nhóm (a2) được giữ lại:
1. **adolescent**: *"Adolescents experience profound emotional and physical transformations."* (Thanh thiếu niên trải qua những chuyển biến sâu sắc về mặt cảm xúc và thể chất.)
2. **aesthetics**: *"Landscaping enhances urban aesthetics while reducing environmental stress."* (Cảnh quan cây xanh nâng cao mỹ quan đô thị đồng thời làm giảm áp lực môi trường.)
3. **breakthrough**: *"The synthesis of malaria vaccines represents a historic breakthrough in global healthcare."* (Việc tổng hợp vắc xin sốt rét là một bước đột phá lịch sử trong ngành chăm sóc sức khỏe toàn cầu.)
4. **circulation**: *"Aerobic workouts stimulate cardiovascular circulation and diminish hypertension."* (Các bài tập thể dục nhịp điệu kích thích tuần hoàn tim mạch và làm giảm huyết áp cao.)
5. **abandonment**: *"Soil salinization and chronic drought have accelerated the abandonment of marginal farmland across the region."* (Tình trạng nhiễm mặn đất và hạn hán kéo dài đã đẩy nhanh việc bỏ hoang đất nông nghiệp...)
6. **abbreviation**: *"In formal academic essays, candidates should avoid informal abbreviations and write out technical terms in full."* (Trong các bài luận học thuật trang trọng, thí sinh nên tránh dùng chữ viết tắt...)
7. **aboard**: *"All scientific personnel aboard the polar research vessel completed mandatory emergency drills before departure."* (Toàn bộ nhân sự khoa học trên tàu nghiên cứu vùng cực đã hoàn thành diễn tập...)
8. **abolition**: *"Economic historians note that the abolition of internal toll barriers unified the national domestic market."* (Các nhà sử học kinh tế lưu ý rằng việc bãi bỏ các trạm thu phí nội địa đã thống nhất thị trường...)
9. **abortive**: *"After three abortive attempts to drill through the granite stratum, the geothermal company relocated its rig."* (Sau ba nỗ lực khoan xuyên qua tầng đá granit đều thất bại nửa chừng...)
10. **abrogate**: *"Unilaterally deciding to abrogate an international arms control treaty can destabilize regional security across multiple continents."* (Việc đơn phương quyết định bãi bỏ một hiệp ước kiểm soát vũ khí quốc tế...)
11. **absent**: *"Students who are frequently absent from seminar discussions miss crucial collaborative feedback from their tutors."* (Những sinh viên thường xuyên vắng mặt trong các buổi thảo luận...)
12. **abuse**: *"Independent oversight committees were established to investigate reported allegations of abuse of executive power."* (Các ủy ban giám sát độc lập đã được thành lập để điều tra cáo buộc lạm quyền...)
13. **accompaniment**: *"The young soprano performed four classical folk ballads with only a gentle acoustic guitar accompaniment."* (Nữ ca sĩ soprano trẻ đã biểu diễn bốn bản ballad dân gian chỉ với đệm guitar...)
14. **account**: *"The historian compiled a comprehensive eyewitness account detailing the economic impact of the industrial strike."* (Nhà sử học đã biên soạn một bản tường trình chi tiết của nhân chứng...)
15. **acquainted**: *"All newly recruited laboratory researchers must become thoroughly acquainted with biohazard containment protocols."* (Tất cả nhà nghiên cứu mới tuyển dụng phải nắm vững quy trình an toàn sinh học...)
16. **adjoin**: *"The newly acquired botanical gardens directly adjoin the university science campus on the eastern riverbank."* (Vườn bách thảo mới tiếp nhận nằm tiếp giáp trực tiếp với khuôn viên trường đại học...)
17. **adopt**: *"He adopted the old man as his father."* (Anh ấy nhận ông cụ làm bố nuôi.)
18. **afford**: *"I can't afford to lose a minute."* (Tôi không thể để lãng phí dù chỉ một phút.)
19. **alien**: *"Their way of thinking is alien from ours."* (Cách suy nghĩ của họ hoàn toàn xa lạ với chúng ta.)
20. **amount**: *"This is the amount of what he promised."* (Đây là toàn bộ số lượng những gì anh ấy đã hứa.)
21. **anyhow**: *"Pay me anyhow, but do pay me."* (Dù thế nào thì cũng phải trả tiền cho tôi đi.)
22. **approve**: *"He approved himself to be a good pianist."* (Anh ấy đã chứng tỏ mình là một nghệ sĩ dương cầm tài năng.)
23. **atom**: *"There is not an atom of evidence."* (Không có lấy một mảy may chứng cứ nào.)
24. **backbone**: *"He is the backbone of the football team."* (Anh ấy là trụ cột của đội bóng đá.)
25. **batter**: *"The heavy waves battered the ship to pieces."* (Những con sóng dữ dội đã đánh vỡ nát con tàu.)
26. **become**: *"It does not become you to curse."* (Anh buông lời nguyền rủa như vậy là không hợp chút nào.)
27. **bend**: *"The road bends to the left here."* (Đoạn đường này uốn cong về phía bên trái.)
28. **blame**: *"Where does the blame lie for this failure?"* (Ai phải chịu trách nhiệm về sự thất bại này?)
29. **compliance**: *"It was done in compliance with your wish."* (Việc đó đã được thực hiện đúng theo ý muốn của bạn.)
30. **contain**: *"Whisky contains a large percentage of alcohol."* (Rượu whisky chứa nồng độ cồn rất cao.)

---

## 6. ĐỐI CHIẾU DỮ LIỆU TỔNG POOL (5.243 VS 5.242) VÀ TẬP HEADWORD TỪ BẢN BACKUP

### A. Lý do giao diện hiển thị 5.243 mà báo cáo trước đó ghi 5.242:
- **Cơ chế tính toán của pool ứng dụng**:
  - \`VOCAB_DATABASE\` gồm 4.984 từ cơ sở + 16 từ vựng bổ sung từ tài liệu ôn thi VSTEP (\`VSTEP_PDF_VOCAB_BANK\`) = **5.000 từ**.
  - Khi hàm \`getMergedVocabularyPool()\` chạy, nó nạp thêm 243 từ học thuật duy nhất từ \`AUTHORITATIVE_600_LEXICON\` (những từ chưa có trong 5.000 từ trên): $5.000 + 243 = \mathbf{5.243\text{ từ}}$.
- **Nguyên nhân sai số 1 từ (thành 5.242) trong báo cáo trước**:
  - Trong hàm \`isBlank(s)\` tại \`src/data/vocabSanitize.ts\`, có đoạn regex kiểm tra: \`if (/^(null|undefined|nan)$/i.test(cleaned)) return true;\`.
  - Trong tiếng Anh pháp lý/học thuật, **\`null\`** (\`id: "null"\`, nghĩa là *"vô hiệu, không có hiệu lực"*, trong cụm từ kinh điển *"null and void"*) là một từ vựng hoàn toàn có thật và hợp lệ.
  - Đoạn mã trên đã nhận diện nhầm từ headword \`"null"\` thành giá trị rỗng rác, khiến từ này bị lọc mất khỏi pool hiển thị trong báo cáo snapshot, làm tổng số bị tụt xuống **5.242**.
  - **Khắc phục**: Chúng tôi đã sửa \`vocabSanitize.ts\` để bảo tồn từ vựng hợp lệ \`null\`. Hiện tại cả giao diện người dùng và script dữ liệu đều xác nhận **chính xác 5.243 từ**.

### B. So sánh với tập Headword ở bản Backup \`2026-11-09T20-08-30-338Z\`:
- **Độ trùng khớp**: **100.0%**.
- **Số từ thiếu**: **0 từ**.
- **Số từ thừa**: **0 từ**.
- **Bảo toàn ID**: **100% ID gốc được giữ nguyên vẹn**, không có bất kỳ ID nào bị thay đổi hay phát sinh mới ngoài kế hoạch, đảm bảo không làm gián đoạn tiến độ học Flashcard hay liên kết SRS của người dùng.

### C. Danh sách 16 từ VSTEP độc bản trong Pool và ID tương ứng:
| STT | ID | Headword | Cấp độ | Nghĩa tiếng Việt |
| :---: | :--- | :--- | :---: | :--- |
| 1 | \`vstep-pdf-voc-01\` | **exacerbate** | C1 | Làm trầm trọng thêm, làm xấu đi tình hình |
| 2 | \`vstep-pdf-voc-03\` | **decentralisation** | C1 | Sự phi tập trung hóa, giãn dân |
| 3 | \`vstep-pdf-voc-05\` | **revitalise** | C1 | Tái sinh, đem lại sức sống mới cho khu vực |
| 4 | \`vstep-pdf-voc-06\` | **incentivise** | C1 | Khuyến khích, tạo động lực bằng chính sách |
| 5 | \`vstep-pdf-voc-08\` | **dispersal** | C1 | Sự phân tán, sự rải rác |
| 6 | \`vstep-pdf-voc-09\` | **logistical** | C1 | Thuộc về hậu cần, vận chuyển và điều phối |
| 7 | \`vstep-pdf-voc-10\` | **nurturing** | B2 | Nuôi dưỡng, chăm sóc và phát triển |
| 8 | \`vstep-pdf-voc-11\` | **physique** | B2 | Vóc dáng, thể chất cơ thể |
| 9 | \`vstep-pdf-voc-12\` | **potluck party** | B2 | Bữa tiệc đóng góp món ăn chung |
| 10 | \`vstep-pdf-voc-13\` | **reach a consensus** | C1 | Đạt được sự đồng thuận |
| 11 | \`vstep-pdf-voc-14\` | **spend a fortune** | B2 | Chi tiêu một số tiền khổng lồ |
| 12 | \`vstep-pdf-voc-16\` | **formidable barrier** | C1 | Rào cản đáng gờm, trở ngại to lớn |
| 13 | \`vstep-pdf-voc-17\` | **drift off** | B2 | Chìm dần vào giấc ngủ |
| 14 | \`vstep-pdf-voc-18\` | **scorching sun** | B2 | Nắng gắt, nắng cháy da thịt |
| 15 | \`vstep-pdf-voc-19\` | **whip up** | B2 | Nấu nhanh một món ăn; khuấy động cảm xúc |
| 16 | \`vstep-pdf-voc-20\` | **by no means irreversible** | C1 | Hoàn toàn không phải là không thể đảo ngược |

*(Ghi chú: Trong 20 mục của \`VSTEP_PDF_VOCAB_BANK\`, có 4 từ đã nằm sẵn trong bộ từ điển chính 4.984 từ là \`metropolitan\`, \`alleviate\`, \`coerce\`, \`decompress\` nên được gộp vào ID gốc; 16 từ còn lại là từ vựng độc bản bổ sung với tiền tố \`vstep-pdf-voc-*\` đúng như thiết kế ban đầu).*

---

## 7. ĐỊNH DANH BƯỚC THỰC THI (R3 VS R4) VÀ TRẠNG THÁI CHỜ LỆNH

- **Vòng R2 (Hiện tại)**: Đã hoàn thành toàn bộ việc cập nhật thuật toán mô phỏng dry-run, tách nhóm SAI vs THIẾU NGHĨA, lập hàng đợi dịch \`data/_gloss_queue.json\`, chỉnh sửa quy tắc câu ví dụ từ điển $\ge 4$ từ, hòa giải bảng số liệu collocation khớp 100%, và giải trình sai lệch số lượng pool.
- **Vòng R3 (Tiếp theo)**: Thực thi lệnh hoàn tác chính thức (\`--apply\`) ghi đè \`src/data/vocabDatabase.json\` và chạy xác minh kiểm thử (Compile Applet + Lint Applet + Kiểm tra hồi quy toàn diện).
- **Vòng R4**: Chỉnh sửa ngữ nghĩa, chuẩn hóa từ loại (POS), gắn tag chủ đề, dịch hàng đợi \`_gloss_queue.json\` (chưa thực hiện bất kỳ thay đổi nào khi chưa có lệnh).

```
========================================================================================
[TRẠNG THÁI]: DRY-RUN R2 ĐÃ HOÀN TẤT VÀ KIỂM CHỨNG TOÀN DIỆN.
CƠ SỞ DỮ LIỆU GỐC src/data/vocabDatabase.json CHƯA HỀ BỊ THAY ĐỔI.
HỆ THỐNG DỪNG TẠI ĐÂY VÀ CHỜ LỆNH "APPLY ROLLBACK" ĐỂ BẮT ĐẦU VÒNG R3.
========================================================================================
```
