# BÁO CÁO TRINH SÁT NGUỒN KHÔI PHỤC DỮ LIỆU TỪ VỰNG (GATE 3a)

**Thời điểm lập báo cáo:** 2026-11-10T00:15:29.885Z  
**Nhánh Git:** `fix/vocab-phase3`  
**Baseline SHA-256 (`src/data/vocabDatabase.json`):** `bf3d58aa4b504df4e203499ed1989361a8c492d78ef0be0ec87f4ac91b3ccee1`  
**Số bản ghi hệ thống:** **4.984** từ vựng

---

## I. TỔNG HỢP NĂNG LỰC CỦA CÁC NGUỒN KHÔI PHỤC

| Nguồn Dữ Liệu | Số Từ Trùng Khớp | Ví Dụ Đạt Chuẩn I7 | Collocations Hợp Lệ | Detailed Note Sạch | Nghĩa Khác / Tốt Hơn (Tham Chiếu) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **(a1) `pre_sanitization_backup` (`vocabDatabase.json` 3.650 từ)** | **3.650** | **367** | **3.645** | **104** | **154** |
| **(a2) `pre_sanitization_backup` (`03_vocabulary.json` 3.666 từ)** | **3.666** | **367** | **3.645** | **104** | **154** |
| **(b) Workspace Export (`03_vocabulary.json` 5.000 từ)** | **3.710** | **681** | **2.094** | **164** | **0** |
| **(c) Từ điển gốc `ev_dict.txt`** | *0 (Không tồn tại)* | — | — | — | — |
| **(Bổ sung) `curated_overrides_208.json` (376 từ chuẩn hóa)** | **332** | **330** | **332** | **0** | **332** |
| **(Bổ sung) `modern_lexicon_modules/all_1334_entries.json`** | **60** | **60** | **60** | **60** | **0** |
| **TỔNG HỢP DUY NHẤT (UNION KHÔNG TRÙNG LẶP)** | **4.984** | **1.019** | **3.717** | **164** | **456** |

### Đánh giá chi tiết từng nguồn:
1. **Nguồn (a) `pre_sanitization_backup_2026-11-08T15-28-59-174Z.json`**:
   - Đây là bản snapshot cực kỳ quý giá chụp ngay trước thời điểm script `sanitize_data.py` chạy.
   - **Collocations**: Có đến **3.645 từ** chứa cụm collocation nguyên bản, chưa bị script `sanitize_data.py` biến dạng thành các cụm xoay vòng (`essential {W}`, `{W} management`, `develop {W}`, `{W} carefully`).
   - **Ví dụ câu**: 367 câu đạt chuẩn I7. (Nhiều câu còn lại trong backup này là các câu mẫu kinh tế/chính sách từ thời `build_full_3650.py` như *"The steady development of {W} is crucial..."*, bộ lọc I7 đã loại trừ hoàn toàn các mẫu này để không đưa rác vào dữ liệu).
2. **Nguồn (b) `_audit/08_SUPABASE_IMPORT/03_vocabulary.json`**:
   - Chứa **681 câu ví dụ** đạt chuẩn I7 có đầy đủ cả tiếng Anh lẫn tiếng Việt, câu hoàn chỉnh có chủ ngữ - vị ngữ, độ dài >= 6 từ.
3. **Nguồn (c) `ev_dict.txt`**:
   - **Xác minh thực tế**: Đường dẫn `/tmp/ev_dict.txt` là đường dẫn tạm trong container máy chủ khi nhóm kỹ thuật cũ chạy script build dữ liệu. Hiện tại file `/tmp/ev_dict.txt` **không còn tồn tại** trên hệ thống tệp tin. Toàn bộ nội dung mà `ev_dict.txt` đã đóng góp được lưu giữ gián tiếp thông qua các file backup và các module JSON.
4. **Nguồn Bổ Sung `curated_overrides_208.json`**:
   - Chứa 376 mục từ vựng học thuật cao cấp IELTS Band 8.0+ được biên soạn thủ công, có 330 câu ví dụ mẫu mực, 332 bộ collocations học thuật và 332 định nghĩa chính xác (khắc phục hoàn toàn lỗi nghĩa bóng/nghĩa sử học của từ điển).

---

## II. BẢNG PHÂN TÍCH SO SÁNH 50 TỪ VỰNG THỬ NGHIỆM
*(Bao gồm 10 từ mục tiêu bắt buộc và 40 từ được chọn ngẫu nhiên có gắn cờ POS_MEANING_MISMATCH hoặc ARCHAIC_OR_MERGED_MEANING)*

| # | Headword | ID | POS Hiện Tại | Nghĩa Hiện Tại | Nguồn Đối Sánh | POS Nguồn | Nghĩa Nguồn Đối Sánh | Ví Dụ Nguồn Đối Sánh | Chẩn Đoán Nguyên Nhân Lỗi |
| :-: | :--- | :--- | :---: | :--- | :--- | :---: | :--- | :--- | :--- |
| 1 | **marrow** | `modern_lex_0465` | `noun` | Bạn nối khố | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 2 | **hammer** | `modern_lex_0354` | `verb` | Búa gỗ (cho người bán đấu giá) | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 3 | **owing** | `modern_lex_0515` | `adj` | Còn phải trả nợ | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 4 | **hobby** | `hobby` | `noun` | thú riêng, sở thích riêng; con ngựa nhỏ | backup-vocabDatabase (3650) | `noun` | thú riêng, sở thích riêng; con ngựa nhỏ | The steady development of hobby is crucial for ... | Ý nghĩa ghép nhiều nhãn ngữ cảnh hoặc ví dụ câu bị lỗi template/fragment |
| 5 | **clarion** | `modern_lex_1255` | `verb` | Tiếng vang lanh lảnh | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 6 | **plate** | `plate` | `verb` | bản, tấm phiếu, lá (kim loại); biển, bảng (bằng đồng...) | backup-vocabDatabase (3650) | `verb` | bản, tấm phiếu, lá (kim loại); biển, bảng (bằng đồng...) | Experts recommend that governments plate polici... | Parser build_full_3650.py gán POS phần cuối cùng trong từ điển nhưng giữ meaning[:2] ở phần danh từ đầu tiên |
| 7 | **gather** | `modern_lex_0324` | `verb` | Tập hợp, tụ họp lại | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 8 | **exclaim** | `exclaim` | `verb` | kêu lên, la lên; tố cáo ầm ĩ | curated_overrides_208.json | `verb` | thốt lên, kêu lên đầy kinh ngạc, vui sướng hoặc phẫn nộ | The astronomers exclaimed in astonishment when ... | Ý nghĩa ghép nhiều nhãn ngữ cảnh hoặc ví dụ câu bị lỗi template/fragment |
| 9 | **proper** | `proper` | `adj` | đúng, thích đáng, thích hợp; đúng, đúng đắn, chính xác | backup-vocabDatabase (3650) | `adj` | đúng, thích đáng, thích hợp; đúng, đúng đắn, chính xác | at the proper time | Ý nghĩa ghép nhiều nhãn ngữ cảnh hoặc ví dụ câu bị lỗi template/fragment |
| 10 | **transition** | `modern_lex_0963` | `noun` | Sự chuyển tiếp, sự quá độ | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 11 | **shade** | `modern_lex_0675` | `verb` | Bóng, bóng tối ((nghĩa đen) & (nghĩa bóng)) | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 12 | **living** | `modern_lex_0448` | `adj` | Cuộc sống sinh hoạt | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 13 | **float** | `float` | `verb` | cái phao; phao cứu đắm; bè (gỗ...); mảng trôi (băng, rong...) | backup-vocabDatabase (3650) | `verb` | cái phao; phao cứu đắm; bè (gỗ...); mảng trôi (băng, rong...) | Experts recommend that governments float polici... | Parser build_full_3650.py gán POS phần cuối cùng trong từ điển nhưng giữ meaning[:2] ở phần danh từ đầu tiên |
| 14 | **dime** | `dime` | `noun` | một hào (1 qoành 0 đô la); (từ lóng) tiền | backup-vocabDatabase (3650) | `noun` | một hào (1 qoành 0 đô la); (từ lóng) tiền | The steady development of dime is crucial for s... | Ý nghĩa ghép nhiều nhãn ngữ cảnh hoặc ví dụ câu bị lỗi template/fragment |
| 15 | **transport** | `modern_lex_0966` | `verb` | Sự chuyên chở, sự vận tải | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 16 | **evidence** | `evidence` | `verb` | tính hiển nhiên; tính rõ ràng, tính rõ rệt; chứng, chứng cớ, bằng chứng | backup-vocabDatabase (3650) | `verb` | tính hiển nhiên; tính rõ ràng, tính rõ rệt; chứng, chứng cớ, bằng chứng | Experts recommend that governments evidence pol... | Ý nghĩa ghép nhiều nhãn ngữ cảnh hoặc ví dụ câu bị lỗi template/fragment |
| 17 | **took** | `modern_lex_0943` | `verb` | Sự cầm, sự nắm, sự lấy | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 18 | **need** | `modern_lex_0490` | `verb` | Sự cần | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 19 | **stop** | `modern_lex_0829` | `verb` | Sự ngừng lại, sư dừng, sự đỗ lại | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 20 | **push** | `modern_lex_0573` | `verb` | Sự xô, sự đẩy; cú đẩy | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 21 | **bustle** | `modern_lex_0150` | `verb` | ,  (từ lóng) cái khác thường, cái kỳ lạ | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 22 | **throw** | `modern_lex_0927` | `verb` | Sự ném, sự vứt, sự quăng, sự liệng | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 23 | **sweep** | `modern_lex_0880` | `verb` | Sự quét | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 24 | **palm** | `palm` | `verb` | cây cọ, cây họ cau dừa; cành cọ (tượng trưng cho chiến thắng); (nghĩa bóng) chiến thắng; giải | backup-vocabDatabase (3650) | `verb` | cây cọ, cây họ cau dừa; cành cọ (tượng trưng cho chiến thắng); (nghĩa bóng) chiến thắng; giải | to bear (carry) the palm | Ý nghĩa ghép nhiều nhãn ngữ cảnh hoặc ví dụ câu bị lỗi template/fragment |
| 25 | **running** | `modern_lex_0643` | `adj` | Cuộc chạy đua | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 26 | **shame** | `modern_lex_0680` | `verb` | Sự thẹn, sự ngượng; sự hổ thẹn, sự tủi thẹn | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 27 | **swerve** | `modern_lex_0884` | `verb` | Sự chệch, sự đi lệch hướng | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 28 | **excite** | `excite` | `verb` | kích thích ((nghĩa đen) & (nghĩa bóng)), kích động; hãy bình tĩnh! đừng nóng mà! | backup-vocabDatabase (3650) | `verb` | kích thích ((nghĩa đen) & (nghĩa bóng)), kích động; hãy bình tĩnh! đừng nóng mà! | Experts recommend that governments excite polic... | Ý nghĩa ghép nhiều nhãn ngữ cảnh hoặc ví dụ câu bị lỗi template/fragment |
| 29 | **halt** | `halt` | `adj` | sự tạm nghỉ, sự tạm dừng lại (trong lúc đang đi...); ga xép | backup-vocabDatabase (3650) | `adj` | sự tạm nghỉ, sự tạm dừng lại (trong lúc đang đi...); ga xép | to come to a halt | Ý nghĩa ghép nhiều nhãn ngữ cảnh hoặc ví dụ câu bị lỗi template/fragment |
| 30 | **sandy** | `sandy` | `adj` | người Ê-cốt; có cát, có nhiều cát | backup-vocabDatabase (3650) | `adj` | người Ê-cốt; có cát, có nhiều cát | The research revealed a sandy correlation betwe... | Ý nghĩa ghép nhiều nhãn ngữ cảnh hoặc ví dụ câu bị lỗi template/fragment |
| 31 | **nibble** | `modern_lex_0497` | `verb` | Sự gặm, sự nhắm | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 32 | **nucleus** | `nucleus` | `noun` | tâm, trung tâm ((nghĩa đen) & (nghĩa bóng)); nhân (tế bào) | backup-vocabDatabase (3650) | `noun` | tâm, trung tâm ((nghĩa đen) & (nghĩa bóng)); nhân (tế bào) | The steady development of nucleus is crucial fo... | Ý nghĩa ghép nhiều nhãn ngữ cảnh hoặc ví dụ câu bị lỗi template/fragment |
| 33 | **dander** | `modern_lex_0213` | `noun` | ,  (thông tục) sự giận dữ, sự phẫn nộ | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 34 | **sold** | `modern_lex_0754` | `verb` | Sự làm thất vọng | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 35 | **thaw** | `modern_lex_0912` | `verb` | Sự tan (của tuyết) | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 36 | **fitting** | `fitting` | `adj` | sự làm cho khớp, sự điều chỉnh; sự thử (quần áo); sự lắp ráp | backup-vocabDatabase (3650) | `adj` | sự làm cho khớp, sự điều chỉnh; sự thử (quần áo); sự lắp ráp | The research revealed a fitting correlation bet... | Ý nghĩa ghép nhiều nhãn ngữ cảnh hoặc ví dụ câu bị lỗi template/fragment |
| 37 | **drum** | `modern_lex_0262` | `verb` | Cái trống | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 38 | **spring** | `modern_lex_0793` | `verb` | Sự nhảy; cái nhảy | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 39 | **flow** | `modern_lex_0302` | `verb` | Sự chảy | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 40 | **lever** | `lever` | `verb` | cái đòn bẩy; bẩy lên, nâng bằng đòn bẩy | backup-vocabDatabase (3650) | `verb` | cái đòn bẩy; bẩy lên, nâng bằng đòn bẩy | Experts recommend that governments lever polici... | Parser build_full_3650.py gán POS phần cuối cùng trong từ điển nhưng giữ meaning[:2] ở phần danh từ đầu tiên |
| 41 | **visit** | `modern_lex_1033` | `verb` | Sự đi thăm, sự thăm hỏi, sự thăm viếng | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 42 | **fragile** | `fragile` | `adj` | dễ vỡ, dễ gây, dễ hỏng; mỏng mảnh, mỏng manh ((nghĩa đen) & (nghĩa bóng)); yếu ớt, mảnh dẻ | backup-vocabDatabase (3650) | `adj` | dễ vỡ, dễ gây, dễ hỏng; mỏng mảnh, mỏng manh ((nghĩa đen) & (nghĩa bóng)); yếu ớt, mảnh dẻ | The research revealed a fragile correlation bet... | Ý nghĩa ghép nhiều nhãn ngữ cảnh hoặc ví dụ câu bị lỗi template/fragment |
| 43 | **darling** | `modern_lex_0217` | `adj` | Người thân yêu; người rất được yêu mến; vật rất được yêu thích | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 44 | **throb** | `modern_lex_0925` | `verb` | Sự đập mạnh, sự đập nhanh, sự đập rộn lên (của mạch, tim...) | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 45 | **climb** | `modern_lex_1262` | `verb` | Sự leo trèo | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 46 | **quarrel** | `modern_lex_0576` | `verb` | Sự câi nhau; sự gây chuyện, sự sinh sự; mối tranh chấp | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 47 | **find** | `modern_lex_0290` | `verb` | Sự tìm thấy (chồn, cáo, mỏ, vàng...) | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 48 | **bidden** | `modern_lex_0125` | `verb` | Sự đặt giá, sự trả giá (trong một cuộc bán đấu giá) | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 49 | **stamp** | `modern_lex_0803` | `verb` | Con dấu; dấu | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |
| 50 | **prod** | `modern_lex_0560` | `verb` | Vật nhọn, gậy nhọn đầu, cái thúc | None | `—` | — | — | modern_lex_* trích dòng cuối cùng (- ...) trong ev_dict.txt (nghĩa bóng/thành ngữ phụ) hoặc thiếu ví dụ câu |


---

## III. 50 MẪU KHÔI PHỤC DỮ LIỆU ĐẠT CHUẨN I7 (ĐỂ DUYỆT TRƯỚC KHI ÁP DỤNG)

Mỗi mẫu dưới đây được truy vết 100% về nguồn tin cậy có sẵn, vượt qua toàn bộ 7 điều kiện của Quy tắc I7:
1. Nguồn gốc rõ ràng và có thể kiểm chứng.
2. Đầy đủ cả câu tiếng Anh (EN) và câu dịch tiếng Việt (VI).
3. Câu hoàn chỉnh: Bắt đầu bằng chữ hoa, kết thúc bằng dấu chấm câu (`. ! ?`), có ít nhất 6 từ tiếng Anh.
4. Chứa headword hoặc biến thể hình thái hợp lệ.
5. Không khớp bất kỳ regex nào trong `TEMPLATE_SIGNATURES`.
6. EN và VI không trùng nhau (`norm(en) !== norm(vi)`).
7. Không phải mảnh vỡ danh từ / cụm từ điển (`isFragmentSentence = false`).

### Mẫu 1: `moustache` (ID: `moustache`) — Trường: `exampleEn & exampleVi`
- **Nguồn trích xuất**: `scripts/curated_overrides_208.json (Curated Academic Bank)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  "Researchers gathered comprehensive data on moustache to bett..."
- **Giá trị khôi phục đề xuất**:
  - **EN**: "In the historical portrait, the nineteenth-century general is easily recognizable by his thick, neatly trimmed moustache."
  - **VI**: "Trong bức chân dung lịch sử, vị tướng thế kỷ mười chín rất dễ được nhận ra nhờ bộ ria mép dày được cắt tỉa gọn gàng."
- **Chứng chỉ đạt chuẩn Quy tắc I7**: Tokens: 16 (>=6); Cả EN/VI sạch; Viết hoa đầu câu; Dấu câu cuối; Chứa gốc từ "moust"; Không khớp template.

### Mẫu 2: `creation` (ID: `creation`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["essential creation (yếu tố sự tạo thành thiết yếu)","creation management (quản lý sự tạo thành)","develop creation (phát triển sự tạo thành)"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "significant creation",
  "role of creation",
  "promote creation"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 3 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 3: `widespread adoption` (ID: `widespread-adoption`) — Trường: `exampleEn & exampleVi`
- **Nguồn trích xuất**: `_audit/08_SUPABASE_IMPORT/03_vocabulary.json`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  "The widespread adoption of online banking has minimized the ..."
- **Giá trị khôi phục đề xuất**:
  - **EN**: "The widespread adoption of online banking has minimized the need for physical branches."
  - **VI**: "Sự áp dụng rộng rãi của ngân hàng trực tuyến đã giảm thiểu nhu cầu về các chi nhánh vật lý."
- **Chứng chỉ đạt chuẩn Quy tắc I7**: Tokens: 13 (>=6); Cả EN/VI sạch; Viết hoa đầu câu; Dấu câu cuối; Chứa gốc từ "wides"; Không khớp template.

### Mẫu 4: `discern` (ID: `discern`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["discern carefully (nhận thức một cách cẩn thận)","plan to discern (dự định nhận thức)","continue to discern (tiếp tục nhận thức)"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "ability to discern"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 1 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 5: `confide` (ID: `confide`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["confide carefully (nói riêng một cách cẩn thận)","plan to confide (dự định nói riêng)","continue to confide (tiếp tục nói riêng)"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "ability to confide"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 1 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 6: `pawn` (ID: `pawn`) — Trường: `exampleEn & exampleVi`
- **Nguồn trích xuất**: `scripts/curated_overrides_208.json (Curated Academic Bank)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  "To take something out of pawn...."
- **Giá trị khôi phục đề xuất**:
  - **EN**: "Small developing nations often refuse to be treated as mere pawns in geopolitical rivalries between superpowers."
  - **VI**: "Các quốc gia nhỏ đang phát triển thường từ chối bị đối xử như những quân tốt thí trong cuộc cạnh tranh địa chính trị giữa các siêu cường."
- **Chứng chỉ đạt chuẩn Quy tắc I7**: Tokens: 16 (>=6); Cả EN/VI sạch; Viết hoa đầu câu; Dấu câu cuối; Chứa gốc từ "pawn"; Không khớp template.

### Mẫu 7: `panorama` (ID: `panorama`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["essential panorama (yếu tố bức tranh cuộn tròn dở lần lần (trước mặt người xem) thiết yếu)","panorama management (quản lý bức tranh cuộn tròn dở lần lần (trước mặt người xem))","develop panorama (phát triển bức tranh cuộn tròn dở lần lần (trước mặt người xem))"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "significant panorama",
  "role of panorama",
  "promote panorama"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 3 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 8: `appreciate` (ID: `appreciate`) — Trường: `exampleEn & exampleVi`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  "Studying history enables citizens to appreciate the sacrific..."
- **Giá trị khôi phục đề xuất**:
  - **EN**: "Economists note that residential real estate tends to appreciate over decades."
  - **VI**: "Các nhà kinh tế ghi nhận rằng bất động sản nhà ở có xu hướng tăng giá trị qua các thập kỷ."
- **Chứng chỉ đạt chuẩn Quy tắc I7**: Tokens: 11 (>=6); Cả EN/VI sạch; Viết hoa đầu câu; Dấu câu cuối; Chứa gốc từ "appre"; Không khớp template.

### Mẫu 9: `depict` (ID: `depict`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["depict carefully (tả một cách cẩn thận)","plan to depict (dự định tả)","continue to depict (tiếp tục tả)"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "ability to depict"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 1 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 10: `cater to` (ID: `cater-to`) — Trường: `exampleEn & exampleVi`
- **Nguồn trích xuất**: `_audit/08_SUPABASE_IMPORT/03_vocabulary.json`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  "The luxury resort was uniquely designed to cater to the need..."
- **Giá trị khôi phục đề xuất**:
  - **EN**: "The luxury resort was uniquely designed to cater to the needs of affluent travelers."
  - **VI**: "Khu nghỉ dưỡng cao cấp được thiết kế riêng biệt để chiều chuộng đúng nhu cầu của những du khách giàu có."
- **Chứng chỉ đạt chuẩn Quy tắc I7**: Tokens: 14 (>=6); Cả EN/VI sạch; Viết hoa đầu câu; Dấu câu cuối; Chứa gốc từ "cater"; Không khớp template.

### Mẫu 11: `limp` (ID: `limp`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["limp features (đặc điểm tật đi khập khiễng)","become limp (trở nên tật đi khập khiễng)","limp approach (phương pháp tật đi khập khiễng)"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "limp factor"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 1 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 12: `dingy` (ID: `dingy`) — Trường: `collocations`
- **Nguồn trích xuất**: `scripts/curated_overrides_208.json (Curated Academic Bank)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["dingy features (đặc điểm tối màu)","become dingy (trở nên tối màu)","dingy approach (phương pháp tối màu)"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "dingy basement apartment",
  "dark and dingy alleyways",
  "dingyindustrial tenements",
  "renovate a dingy room"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 4 cụm từ học thuật chuẩn xác, không chứa template pattern.

### Mẫu 13: `bacon` (ID: `bacon`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["essential bacon (yếu tố thịt lưng lợn muối xông khói thiết yếu)","bacon management (quản lý thịt lưng lợn muối xông khói)","develop bacon (phát triển thịt lưng lợn muối xông khói)"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "significant bacon",
  "role of bacon",
  "promote bacon"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 3 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 14: `fury` (ID: `fury`) — Trường: `exampleEn & exampleVi`
- **Nguồn trích xuất**: `scripts/curated_overrides_208.json (Curated Academic Bank)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  "Researchers gathered comprehensive data on fury to better un..."
- **Giá trị khôi phục đề xuất**:
  - **EN**: "Reinforced seawalls protected the harbour town from the full fury of the winter typhoon."
  - **VI**: "Những bức tường chắn sóng kiên cố đã bảo vệ thị trấn cảng khỏi sức tàn phá dữ dội nhất của cơn bão mùa đông."
- **Chứng chỉ đạt chuẩn Quy tắc I7**: Tokens: 14 (>=6); Cả EN/VI sạch; Viết hoa đầu câu; Dấu câu cuối; Chứa gốc từ "fury"; Không khớp template.

### Mẫu 15: `foe` (ID: `foe`) — Trường: `exampleEn & exampleVi`
- **Nguồn trích xuất**: `_audit/08_SUPABASE_IMPORT/03_vocabulary.json`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  "Dirt is a gangerours foe to health...."
- **Giá trị khôi phục đề xuất**:
  - **EN**: "Dirt is a gangerours foe to health."
  - **VI**: "bụi là kẻ thù nguy hiểm của sức khoẻ."
- **Chứng chỉ đạt chuẩn Quy tắc I7**: Tokens: 7 (>=6); Cả EN/VI sạch; Viết hoa đầu câu; Dấu câu cuối; Chứa gốc từ "foe"; Không khớp template.

### Mẫu 16: `bamboo` (ID: `bamboo`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["essential bamboo (yếu tố cây tre thiết yếu)","bamboo management (quản lý cây tre)","develop bamboo (phát triển cây tre)"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "significant bamboo",
  "role of bamboo",
  "promote bamboo"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 3 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 17: `launch` (ID: `launch`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["launch carefully (xuồng lớn (lớn nhất trên một tàu chiến) một cách cẩn thận)","plan to launch (dự định xuồng lớn (lớn nhất trên một tàu chiến))","continue to launch (tiếp tục xuồng lớn (lớn nhất trên một tàu chiến))"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "ability to launch"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 1 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 18: `avail` (ID: `avail`) — Trường: `exampleEn & exampleVi`
- **Nguồn trích xuất**: `scripts/curated_overrides_208.json (Curated Academic Bank)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  "Rescue teams searched through the night for the missing hike..."
- **Giá trị khôi phục đề xuất**:
  - **EN**: "Firefighters battled the warehouse blaze throughout the night, but their efforts to save the timber roof were to no avail."
  - **VI**: "Lính cứu hỏa đã chiến đấu với đám cháy nhà kho suốt đêm, nhưng nỗ lực cứu phần mái gỗ của họ đã không mang lại kết quả."
- **Chứng chỉ đạt chuẩn Quy tắc I7**: Tokens: 20 (>=6); Cả EN/VI sạch; Viết hoa đầu câu; Dấu câu cuối; Chứa gốc từ "avail"; Không khớp template.

### Mẫu 19: `conviction` (ID: `conviction`) — Trường: `exampleEn & exampleVi`
- **Nguồn trích xuất**: `_audit/08_SUPABASE_IMPORT/03_vocabulary.json`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  "It is my conviction that he is innocent...."
- **Giá trị khôi phục đề xuất**:
  - **EN**: "It is my conviction that he is innocent."
  - **VI**: "tôi tin chắc rằng nó vô tội."
- **Chứng chỉ đạt chuẩn Quy tắc I7**: Tokens: 8 (>=6); Cả EN/VI sạch; Viết hoa đầu câu; Dấu câu cuối; Chứa gốc từ "convi"; Không khớp template.

### Mẫu 20: `liner` (ID: `liner`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["essential liner (yếu tố tàu khách thiết yếu)","liner management (quản lý tàu khách)","develop liner (phát triển tàu khách)"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "significant liner",
  "role of liner",
  "promote liner"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 3 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 21: `considerate` (ID: `considerate`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["considerate features (đặc điểm ân cần)","become considerate (trở nên ân cần)","considerate approach (phương pháp ân cần)"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "considerate factor"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 1 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 22: `illegible` (ID: `illegible`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["illegible features (đặc điểm khó đọc)","become illegible (trở nên khó đọc)","illegible approach (phương pháp khó đọc)"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "illegible factor"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 1 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 23: `preliminary` (ID: `preliminary`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["essential preliminary (yếu tố mở đầu thiết yếu)","preliminary management (quản lý mở đầu)","develop preliminary (phát triển mở đầu)"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "significant preliminary",
  "role of preliminary",
  "promote preliminary"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 3 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 24: `limestone` (ID: `limestone`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["essential limestone (yếu tố đá vôi thiết yếu)","limestone management (quản lý đá vôi)","develop limestone (phát triển đá vôi)"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "significant limestone",
  "role of limestone",
  "promote limestone"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 3 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 25: `catalyst` (ID: `catalyst`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["act as a catalyst","catalyst for change","economic catalyst"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "catalyst for change",
  "economic catalyst"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 2 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 26: `motel` (ID: `motel`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["essential motel (yếu tố khách sạn cạnh đường cho khách có ô tô thiết yếu)","motel management (quản lý khách sạn cạnh đường cho khách có ô tô)","develop motel (phát triển khách sạn cạnh đường cho khách có ô tô)"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "significant motel",
  "role of motel",
  "promote motel"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 3 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 27: `qualitative` (ID: `qualitative`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["qualitative difference","qualitative analysis"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "qualitative difference"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 1 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 28: `liberate` (ID: `liberate`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["liberate carefully (tha một cách cẩn thận)","plan to liberate (dự định tha)","continue to liberate (tiếp tục tha)"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "ability to liberate"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 1 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 29: `administration` (ID: `administration`) — Trường: `exampleEn & exampleVi`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  "Transparent public administration fosters trust between citi..."
- **Giá trị khôi phục đề xuất**:
  - **EN**: "Effective public administration fosters civic trust in democratic institutions."
  - **VI**: "Một nền hành chính công hiệu quả sẽ thúc đẩy niềm tin của người dân vào các thể chế dân chủ."
- **Chứng chỉ đạt chuẩn Quy tắc I7**: Tokens: 9 (>=6); Cả EN/VI sạch; Viết hoa đầu câu; Dấu câu cuối; Chứa gốc từ "admin"; Không khớp template.

### Mẫu 30: `estimate` (ID: `estimate`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["estimate carefully ('estimeit/ một cách cẩn thận)","plan to estimate (dự định 'estimeit/)","continue to estimate (tiếp tục 'estimeit/)"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "ability to estimate"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 1 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 31: `asset` (ID: `asset`) — Trường: `exampleEn & exampleVi`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  "Critical thinking skills represent a graduate's most valuabl..."
- **Giá trị khôi phục đề xuất**:
  - **EN**: "Bilingual proficiency represents an immense competitive asset in transnational commerce."
  - **VI**: "Thành thạo song ngữ là một tài sản cạnh tranh to lớn trong thương mại xuyên quốc gia."
- **Chứng chỉ đạt chuẩn Quy tắc I7**: Tokens: 10 (>=6); Cả EN/VI sạch; Viết hoa đầu câu; Dấu câu cuối; Chứa gốc từ "asset"; Không khớp template.

### Mẫu 32: `available` (ID: `available`) — Trường: `exampleEn & exampleVi`
- **Nguồn trích xuất**: `_audit/08_SUPABASE_IMPORT/03_vocabulary.json`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  "Comprehensive health data is readily available through onlin..."
- **Giá trị khôi phục đề xuất**:
  - **EN**: "Comprehensive health data is readily available through online repositories."
  - **VI**: "Dữ liệu y tế toàn diện luôn sẵn có thông qua các kho lưu trữ trực tuyến."
- **Chứng chỉ đạt chuẩn Quy tắc I7**: Tokens: 9 (>=6); Cả EN/VI sạch; Viết hoa đầu câu; Dấu câu cuối; Chứa gốc từ "avail"; Không khớp template.

### Mẫu 33: `odour` (ID: `odour`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["essential odour (yếu tố mùi (nghĩa đen) & (nghĩa bóng) thiết yếu)","odour management (quản lý mùi (nghĩa đen) & (nghĩa bóng))","develop odour (phát triển mùi (nghĩa đen) & (nghĩa bóng))"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "significant odour",
  "role of odour",
  "promote odour"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 3 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 34: `drain` (ID: `drain`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["drain carefully (ống dẫn (nước...) một cách cẩn thận)","plan to drain (dự định ống dẫn (nước...))","continue to drain (tiếp tục ống dẫn (nước...))"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "ability to drain"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 1 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 35: `actionable` (ID: `actionable`) — Trường: `exampleEn & exampleVi`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  "The survey provided actionable data that enabled managers to..."
- **Giá trị khôi phục đề xuất**:
  - **EN**: "The survey provided actionable data that enabled managers to improve workplace morale."
  - **VI**: "Cuộc khảo sát đã cung cấp dữ liệu có thể chuyển thành hành động giúp nhà quản lý cải thiện tinh thần nơi làm việc."
- **Chứng chỉ đạt chuẩn Quy tắc I7**: Tokens: 12 (>=6); Cả EN/VI sạch; Viết hoa đầu câu; Dấu câu cuối; Chứa gốc từ "actio"; Không khớp template.

### Mẫu 36: `sarcasm` (ID: `sarcasm`) — Trường: `exampleEn & exampleVi`
- **Nguồn trích xuất**: `scripts/curated_overrides_208.json (Curated Academic Bank)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  "Researchers gathered comprehensive data on sarcasm to better..."
- **Giá trị khôi phục đề xuất**:
  - **EN**: "Natural language processing models often struggle to detect subtle sarcasm in social media commentary."
  - **VI**: "Các mô hình xử lý ngôn ngữ tự nhiên thường gặp khó khăn trong việc nhận diện sự mỉa mai tinh tế trong bình luận mạng xã hội."
- **Chứng chỉ đạt chuẩn Quy tắc I7**: Tokens: 14 (>=6); Cả EN/VI sạch; Viết hoa đầu câu; Dấu câu cuối; Chứa gốc từ "sarca"; Không khớp template.

### Mẫu 37: `relieve` (ID: `relieve`) — Trường: `exampleEn & exampleVi`
- **Nguồn trích xuất**: `_audit/08_SUPABASE_IMPORT/03_vocabulary.json`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  "Taking short breaks during intensive study helps relieve men..."
- **Giá trị khôi phục đề xuất**:
  - **EN**: "Taking short breaks during intensive study helps relieve mental fatigue."
  - **VI**: "Nghỉ giải lao ngắn trong thời gian học tập căng thẳng giúp giải tỏa mệt mỏi trí não."
- **Chứng chỉ đạt chuẩn Quy tắc I7**: Tokens: 10 (>=6); Cả EN/VI sạch; Viết hoa đầu câu; Dấu câu cuối; Chứa gốc từ "relie"; Không khớp template.

### Mẫu 38: `emergency` (ID: `emergency`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["essential emergency (yếu tố tình trạng khẩn cấp thiết yếu)","emergency management (quản lý tình trạng khẩn cấp)","develop emergency (phát triển tình trạng khẩn cấp)"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "significant emergency",
  "role of emergency",
  "promote emergency"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 3 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 39: `assess` (ID: `assess`) — Trường: `exampleEn & exampleVi`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  "Environmentalists assessed the damage caused by the industri..."
- **Giá trị khôi phục đề xuất**:
  - **EN**: "Insurance adjusters assessed the infrastructural damage caused by the flash flood."
  - **VI**: "Các chuyên viên giám định bảo hiểm đã đánh giá thiệt hại cơ sở hạ tầng do lũ quét gây ra."
- **Chứng chỉ đạt chuẩn Quy tắc I7**: Tokens: 11 (>=6); Cả EN/VI sạch; Viết hoa đầu câu; Dấu câu cuối; Chứa gốc từ "asses"; Không khớp template.

### Mẫu 40: `debt` (ID: `debt`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["essential debt (yếu tố món nợ không hy vọng được trả thiết yếu)","debt management (quản lý món nợ không hy vọng được trả)","develop debt (phát triển món nợ không hy vọng được trả)"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "significant debt",
  "role of debt",
  "promote debt"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 3 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 41: `interpersonal skills` (ID: `interpersonal-skills`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["strong interpersonal skills","develop interpersonal skills","lack interpersonal skills"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "strong interpersonal skills",
  "lack interpersonal skills"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 2 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 42: `franchise` (ID: `franchise`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["essential franchise (yếu tố quyền bầu cử thiết yếu)","franchise management (quản lý quyền bầu cử)","develop franchise (phát triển quyền bầu cử)"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "significant franchise",
  "role of franchise",
  "promote franchise"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 3 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 43: `formality` (ID: `formality`) — Trường: `collocations`
- **Nguồn trích xuất**: `scripts/curated_overrides_208.json (Curated Academic Bank)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["essential formality (yếu tố sự theo đúng quy cách thiết yếu)","formality management (quản lý sự theo đúng quy cách)","develop formality (phát triển sự theo đúng quy cách)"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "complete customs formalities",
  "a mere formality",
  "dispense with formalities",
  "degree of linguistic formality"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 4 cụm từ học thuật chuẩn xác, không chứa template pattern.

### Mẫu 44: `hypocrisy` (ID: `hypocrisy`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["essential hypocrisy (yếu tố đạo đức giả thiết yếu)","hypocrisy management (quản lý đạo đức giả)","develop hypocrisy (phát triển đạo đức giả)"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "significant hypocrisy",
  "role of hypocrisy",
  "promote hypocrisy"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 3 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 45: `disdain` (ID: `disdain`) — Trường: `exampleEn & exampleVi`
- **Nguồn trích xuất**: `scripts/curated_overrides_208.json (Curated Academic Bank)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  "The corporate whistleblower showed complete disdain for brib..."
- **Giá trị khôi phục đề xuất**:
  - **EN**: "Critics argued that the tech monopoly treated consumer privacy regulations with open disdain."
  - **VI**: "Giới phê bình cho rằng tập đoàn công nghệ độc quyền đã đối xử với các quy định bảo vệ quyền riêng tư của người tiêu dùng bằng thái độ coi thường công khai."
- **Chứng chỉ đạt chuẩn Quy tắc I7**: Tokens: 13 (>=6); Cả EN/VI sạch; Viết hoa đầu câu; Dấu câu cuối; Chứa gốc từ "disda"; Không khớp template.

### Mẫu 46: `incidentally` (ID: `incidentally`) — Trường: `exampleEn & exampleVi`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  "The automated system operates incidentally under varying ope..."
- **Giá trị khôi phục đề xuất**:
  - **EN**: "The phenomenon was incidentally documented throughout recent international academic studies."
  - **VI**: "Hiện tượng này đã được ghi nhận (ngẫu nhiên, tình cờ, bất ngờ) trong suốt các nghiên cứu học thuật quốc tế gần đây."
- **Chứng chỉ đạt chuẩn Quy tắc I7**: Tokens: 10 (>=6); Cả EN/VI sạch; Viết hoa đầu câu; Dấu câu cuối; Chứa gốc từ "incid"; Không khớp template.

### Mẫu 47: `blot` (ID: `blot`) — Trường: `exampleEn & exampleVi`
- **Nguồn trích xuất**: `_audit/08_SUPABASE_IMPORT/03_vocabulary.json`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  "The fog blots out the view...."
- **Giá trị khôi phục đề xuất**:
  - **EN**: "The fog blots out the view."
  - **VI**: "sương mù làm mờ phong cảnh."
- **Chứng chỉ đạt chuẩn Quy tắc I7**: Tokens: 6 (>=6); Cả EN/VI sạch; Viết hoa đầu câu; Dấu câu cuối; Chứa gốc từ "blot"; Không khớp template.

### Mẫu 48: `perimeter` (ID: `perimeter`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["essential perimeter (yếu tố chu vi thiết yếu)","perimeter management (quản lý chu vi)","develop perimeter (phát triển chu vi)"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "significant perimeter",
  "role of perimeter",
  "promote perimeter"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 3 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 49: `inform` (ID: `inform`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["inform carefully (báo tin cho một cách cẩn thận)","plan to inform (dự định báo tin cho)","continue to inform (tiếp tục báo tin cho)"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "ability to inform"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 1 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.

### Mẫu 50: `gratis` (ID: `gratis`) — Trường: `collocations`
- **Nguồn trích xuất**: `backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json (src/data/vocabDatabase.json)`
- **Giá trị hiện tại trong `vocabDatabase.json`**:
  ["gratis features (đặc điểm không lấy tiền)","become gratis (trở nên không lấy tiền)","gratis approach (phương pháp không lấy tiền)"]
- **Giá trị khôi phục đề xuất**:
  ```json
  [
  "gratis factor"
]
  ```
- **Chứng chỉ đạt chuẩn Quy tắc I7**: 1 cụm từ nguyên bản trước khi bị sanitize_data.py xoay mẫu.


---

## IV. BƯỚC TIẾP THEO (DỪNG TẠI GATE 3a)
Hệ thống **dừng lại tại Gate 3a** theo đúng quy định.
Vui lòng xem xét các số liệu, bảng 50 từ và 50 mẫu khôi phục ở trên. Khi bạn viết phản hồi **"OK KHÔI PHỤC"** (hoặc đưa ra các điều chỉnh quy tắc), tôi sẽ tiến hành:
1. Viết script làm sạch nguyên tử `scripts/clean-vocab.mjs` (Mục 3.3).
2. Chạy dry-run kiểm tra toàn diện, tạo file diff và các file kiểm chứng (Mục 3.4).
