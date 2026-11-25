# BÁO CÁO TÁC ĐỘNG HIỂN THỊ (DISPLAY IMPACT REPORT)
**Đối chiếu:** `reports/display-before.jsonl` (trước Phase 2) vs `reports/display-after.jsonl` (sau Phase 2)  
**Thời gian tạo:** 2026-11-10T00:16:46.401Z  
**Trạng thái Code:** Nhánh `fix/vocab-phase2` & `fix/vocab-phase3`

---

## 1. TỔNG QUAN TÁC ĐỘNG
- **Tổng số từ trong Display Pool Trước:** **5243**
- **Tổng số từ trong Display Pool Sau:** **5242** (giảm 1 do từ trùng lặp phân biệt hoa-thường được đồng bộ)
- **Tổng số từ có thay đổi dữ liệu hiển thị (Làm sạch an toàn):** **3869** từ

## 2. CHI TIẾT CÁC LỚP ĐƯỢC LÀM SẠCH TẠI RUNTIME (PHASE 2)
1. **Ví dụ mẫu (Template Examples) đã được ngăn chặn:** **3259** câu ví dụ template xoay vòng ("Researchers gathered...", "Scholars actively...", "Addressing... requires...") bị loại bỏ khỏi giao diện người dùng. Khung ví dụ sạch hiển thị trang trọng, không còn nội dung ngô nghê.
2. **Cụm Collocations Template được khử sạch:** **2245** từ có cụm từ ghép giả mạo bị loại bỏ hoặc chuẩn hóa về cụm từ thực.
3. **Ghi chú mẫu (Template Notes) được loại bỏ:** **0** ghi chú cắt cụt (kết thúc bằng `;.`) hoặc văn mẫu chung ("Từ vựng quan trọng cho kỳ thi IELTS...") đã được dọn sạch.
4. **Nâng cấp từ vựng giả (POS_UPGRADE_FALLBACK) đã xóa:** **0** trường hợp bị ép chuỗi cứng ("important factor / issue", "change / affect") đã được gỡ bỏ hoàn toàn; chỉ giữ lại nâng cấp đặc thù của từng từ.

## 3. KẾT LUẬN & ĐẢM BẢO AN TOÀN
- **Không có bất kỳ class CSS / UI layout nào bị thay đổi.**
- **File dữ liệu `src/data/vocabDatabase.json` được giữ nguyên 100% hash SHA-256.**
- Mọi logic làm sạch hiển thị được tập trung tại một nguồn duy nhất: `src/data/vocabSanitize.ts`.
