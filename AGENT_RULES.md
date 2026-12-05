# MASTER ENGLISH — QUY TẮC BẢO TOÀN DỮ LIỆU TUYỆT ĐỐI (MANDATORY AGENT RULES)

Tài liệu này là **quy tắc bắt buộc tuyệt đối (Zero-Data-Loss Constitution)** cho mọi AI Agent và lập trình viên khi chỉnh sửa mã nguồn, nâng cấp giao diện, thêm trang/tính năng mới hoặc triển khai bản cập nhật cho ứng dụng **MASTER English**.

---

## 1. NGHIÊM CẤM XÓA HOẶC RESET `localStorage` CỦA NGƯỜI HỌC
1. **TUYỆT ĐỐI CẤM** gọi `localStorage.clear()` ở bất kỳ đâu trong mã nguồn ứng dụng, script khởi tạo hay quy trình cập nhật phiên bản.
2. **TUYỆT ĐỐI CẤM** gọi `localStorage.removeItem(...)` đối với bất kỳ key lưu tiến độ học tập, từ vựng, bài viết nháp (Manuscript / Draft), lịch sử chấm bài, cấu trúc ngữ pháp hoặc hồ sơ người dùng khi chưa có thao tác xác nhận trực tiếp từ người dùng hoặc lệnh rõ ràng của chủ dự án.
3. Khi người dùng đăng xuất (`Sign Out`), chỉ được xóa trạng thái phiên đăng nhập hiện hành (`master_english_active_auth_user_v1`); dữ liệu học tập đã cô lập theo namespace `master_english_${userId}_*` dưới trình duyệt phải được giữ nguyên 100%.

---

## 2. NGHIÊM CẤM ĐỔI TÊN KEY `localStorage` & BẮT BUỘC MIGRATION KHÔNG PHÁ HỦY
1. **TUYỆT ĐỐI CẤM** tự ý đổi tên các key `localStorage` đang sử dụng (danh sách cố định bên dưới):
   - Snapshot tổng hợp cố định: `master_english_user_data_v1`
   - Bàn Biên Dịch (Manuscript / Drafts & Bookmarks): `master_english_translation_desk_v1`, `master_english_translation_bookmarks_v1`
   - Lộ trình 60 ngày (Writing/Speaking Drafts, Submissions, Day Statuses): `ielts_60_day_challenge_state_v1`, `master_english_active_challenge_day_v1`, `user_writing_logs_v1`, `ielts_challenge_60_reading_listening_v1`, `master_english_milestone_store_v1`
   - Từ vựng & Thẻ SRS: `master_english_word_progress_v2`, `leximaster_mastered_words_v1`, `master_english_archive_record_cards_v1`
   - Phiên học & Thống kê Analytics: `master_english_sessions_v2`, `master_english_active_session_v2`, `leximaster_stats_v1`, `master_english_study_activity_logs_v1`
   - Bản Đính Chính (Lỗi sai): `leximaster_mistakes_v1`, `master_english_correction_items_v1`
   - Quy Chuẩn Hành Văn (77 Cấu trúc & Kho PDF): `master_english_pdf_lib_saved_v1`, `master_english_pdf_lib_learned_v2`, `master_english_pdf_lib_active_v2`, `master_english_pdf_lib_notes_v1`, `master_english_pdf_lib_drafts_v1`, `master_english_vstep_pdf_bank_progress_v1`, `master_english_user_documents_v1`, `master_english_workshop_submissions_v1`
   - Hồ sơ & Cài đặt: `master_english_user_profile_v2`, `master_english_press_card_profile_v1`, `leximaster_card_status_v1`, `master_english_workspace_todos_v1`, `master_english_report_recipient_v1`, `master_english_theme_v2`
2. **Quy tắc nâng cấp Schema (Additive Merge Migration)**:
   - Khi thêm trường mới hoặc trang mới, **BẮT BUỘC** viết hàm merge/migration giữ nguyên 100% dữ liệu cũ (`{ ...defaultFields, ...existingUserData }`) và chỉ điền giá trị mặc định cho các trường mới chưa tồn tại.
   - Không bao giờ dùng cơ chế kiểm tra `version` để xóa trắng state cũ khi deploy bản mới.

---

## 3. CƠ CHẾ AUTO-SAVE TỨC THÌ (300ms DEBOUNCE + UNLOAD FLUSH)
1. Mọi thay đổi trên ô nhập văn bản nháp (Manuscript / Essay / Speaking Script / Sentence Draft), đánh dấu từ đã thuộc, hoàn thành nhiệm vụ Lộ trình 60 ngày hoặc nhận kết quả chấm bài phải tự động lưu xuống `localStorage` (cả key chuyên biệt và snapshot `master_english_user_data_v1`) với **debounce tối đa 300ms**.
2. Bắt buộc lắng nghe các sự kiện rời trang / ẩn tab (`beforeunload`, `pagehide`, `visibilitychange` khi `document.visibilityState === 'hidden'`, và React `unmount`) để **flush ngay lập tức (0ms)** toàn bộ bản nháp đang gõ dở xuống `localStorage`.

---

## 4. ĐỒNG BỘ SUPABASE AN TOÀN 2 CHIỀU (SAFE CLOUD SYNC)
1. **Local-First Render**: Khi tải trang, luôn đọc và hiển thị ngay dữ liệu từ `localStorage` trước để giao diện phản hồi tức thì, không bao giờ hiện màn hình trắng hoặc chờ mạng.
2. **So sánh `updated_at` nghiêm ngặt**:
   - Chỉ cập nhật một mục từ Supabase về máy khi bản trên Supabase **thực sự mới hơn** bản dưới máy (`cloudUpdatedAt > localUpdatedAt`) **VÀ** không dùng chuỗi rỗng (`""`, `null`, `[]`) từ server để ghi đè làm mất bản nháp khác rỗng dưới máy.
3. **Chống ghi đè khi lỗi / Offline / Paused**:
   - Nếu Supabase bị lỗi mạng, trả về HTTP khác `2xx`, đang tạm dừng (`paused`), hoặc trả về dữ liệu rỗng: **GIỮ NGUYÊN 100%** bản nháp và tiến độ trong `localStorage`.
4. **Trạng thái hiển thị trung thực**:
   - Chỉ hiển thị trạng thái **"Đã đồng bộ"** khi API Supabase thực sự phản hồi thành công (HTTP `2xx`, không có `error`).
   - Nếu đang offline, chưa cấu hình hoặc API lỗi, bắt buộc hiển thị **"Đã lưu trên máy (Chờ đồng bộ)"**.

---

## 5. NGHIÊM CẤM LỆNH SQL PHÁ HỦY TRÊN SUPABASE
- **TUYỆT ĐỐI CẤM** thực thi các câu lệnh SQL phá hủy dữ liệu (`DROP TABLE`, `TRUNCATE`, `DELETE` hàng loạt hoặc `ALTER TABLE ... DROP COLUMN`) trên cơ sở dữ liệu Supabase khi chưa nhận được lệnh xác nhận rõ ràng, trực tiếp từ chủ dự án.
- Mọi migration SQL chỉ được phép mở rộng không phá hủy (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`).
