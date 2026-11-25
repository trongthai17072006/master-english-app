# DISABLED VOCABULARY GENERATORS (PHASE 2 / PHASE 6R)

Các script sinh dữ liệu tự động bằng vòng lặp / ghép bảng tổ hợp (combinatoric slot-filling / template interpolation) dưới đây đã bị **VÔ HIỆU HÓA VĨNH VIỄN** để ngăn tái nhiễm rác dữ liệu:

| STT | Đường dẫn Script | Cơ chế bảo vệ / Trạng thái | Lý do vô hiệu hóa |
| :---: | :--- | :--- | :--- |
| 1 | `scripts/phase6-backfill-and-finalize-5000.mjs` (và `.disabled`) | Đã chèn `throw new Error('DISABLED_GENERATOR...')` ở dòng 1 & tạo bản `.disabled`; không có trong `package.json`/CI | Ghép bảng tổ hợp (`SLOT_A_OPENERS`, `SLOT_B_SUBJECTS`, `SLOT_D_CLOSERS`, `NOUN/VERB/ADJ/ADV_PREDICATES`, `NOUN/VERB/ADJ/ADV_COLL_FRAMES`, `N_VERBS x N_ADJS`, `V_MODALS x V_ADVS`) sinh ra 3.508 câu ví dụ và 1.886 bộ collocation sai ngữ nghĩa / sai vị trí từ loại. |
| 2 | `scripts/sanitize_data.py` | Bị cấm chạy từ Phase 2 | Sinh các họ câu mẫu S3 (`Researchers gathered comprehensive data on...`, `Scholars actively...`, `The automated system operates...`) và ghi đè POS thành `noun`. |
| 3 | `scripts/vocab_modules/build_full_3650.py` | Bị cấm chạy từ Phase 2 | Sinh câu mẫu `The steady development of {W} is crucial...`, `Experts recommend that governments...`. |
| 4 | `scripts/p1_builder.py` .. `scripts/p5_builder.py` | Bị cấm chạy từ Phase 2 | Sinh các câu mẫu `Young adults actively discuss...`, `Clinical psychologists emphasize...`, `Engineers optimized...`. |
| 5 | `scripts/3-expand-to-5000-modern-lexicon.ts` | Bị cấm chạy từ Phase 2 | Sinh các bản ghi `digital protocol N` và câu mẫu lặp. |
