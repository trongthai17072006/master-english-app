# MASTER ENGLISH — QUY TẮC BẢO TOÀN DỮ LIỆU TUYỆT ĐỐI (.antigravity/rules.md)

Mọi lần chỉnh sửa code, thêm trang/tính năng mới hoặc deploy cho dự án **MASTER English** bắt buộc tuân thủ nghiêm ngặt các quy tắc bất biến sau:

1. **CẤM XÓA `localStorage`**:
   - Tuyệt đối CẤM dùng `localStorage.clear()` hoặc xóa các key lưu tiến độ học tập, từ vựng, bài viết nháp (Manuscript / Draft), lịch sử chấm bài, cấu trúc ngữ pháp của người dùng.
   - Tuyệt đối không viết logic reset `localStorage` khi cập nhật phiên bản code mới.

2. **CẤM ĐỔI TÊN KEY `localStorage` & BẮT BUỘC MERGE MIGRATION**:
   - Giữ cố định vĩnh viễn tất cả các key `localStorage` hiện hành (bao gồm `master_english_user_data_v1`, `master_english_translation_desk_v1`, `ielts_60_day_challenge_state_v1`, `master_english_word_progress_v2`, `leximaster_mastered_words_v1`, `master_english_sessions_v2`, `master_english_user_profile_v2`, v.v.).
   - Khi nâng cấp schema dữ liệu, bắt buộc dùng hàm merge không phá hủy (giữ nguyên toàn bộ dữ liệu cũ của người học và chỉ bổ sung giá trị mặc định cho trường mới).

3. **AUTO-SAVE 300ms & FLUSH KHI ĐÓNG TAB / CHUYỂN TRANG**:
   - Mọi thao tác gõ bản nháp (Manuscript / Writing / Speaking / Practice Sentence), đánh dấu từ vựng, hoàn thành bài Lộ trình 60 ngày hoặc chấm bài AI phải lưu vào `localStorage` sau tối đa **300ms** (debounce) và flush tức thì (`0ms`) khi xảy ra `beforeunload`, `pagehide`, `visibilitychange` hoặc unmount component.

4. **SAFE CLOUD SYNC VỚI SUPABASE (CHỐNG GHI ĐÈ NGƯỢC)**:
   - Luôn đọc và hiển thị ngay dữ liệu từ `localStorage` trước khi gọi mạng.
   - Luôn so sánh mốc thời gian `updated_at`: chỉ nhận dữ liệu từ Supabase khi `cloud.updated_at > local.updated_at` và không bao giờ dùng dữ liệu rỗng (`null`, `[]`, `""`) từ server để ghi đè lên bản nháp/tiến độ đang có trên máy.
   - Khi Supabase lỗi, mất mạng hoặc tạm dừng (`paused`): giữ nguyên 100% dữ liệu dưới máy; chỉ hiển thị **"Đã đồng bộ"** khi API Supabase trả về HTTP `2xx` thành công, ngược lại báo **"Đã lưu trên máy (Chờ đồng bộ)"**.

5. **CẤM SQL PHÁ HỦY TRÊN SUPABASE**:
   - Tuyệt đối CẤM chạy `DROP TABLE`, `TRUNCATE`, `DELETE` hàng loạt hoặc xóa cột trên Supabase nếu chưa có xác nhận trực tiếp từ chủ dự án.
