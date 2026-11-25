# BÁO CÁO ĐỐI SOÁT ĐỒNG BỘ TỪ VỰNG NGOÀI (3-TIER SMART SYNC REPORT)

## 1. TỔNG QUAN & MÃ BĂM SHA-256
- **File đầu vào**: `all_clean_vocab_combined.json` (864 mục thô)
- **Backup trước đồng bộ**: `backup/pre-sync-external/vocabDatabase.json` (5.000 bản ghi — SHA-256: `829eb93214f064afd2d65f3d6ddce176a31613417214a284774160931fc3dd0a`)
- **Database sau đồng bộ**: `src/data/vocabDatabase.json` (5213 bản ghi — SHA-256: `4ebd98134aff6048ef265d06f500606574654e0585763623baa037669db02521`)
- **Supabase Export**: `_audit/08_SUPABASE_IMPORT/03_vocabulary.cleaned.json` (5213 bản ghi — SHA-256: `97dfeb7cb5a78309c8286a602dd23b1e91eee0e59800f47db8572eb864271cac`)

---

## 2. THỐNG KÊ TẦNG 1: KHỬ NHIỄU & CHUẨN HÓA (PRE-SYNC SANITIZATION)
| Hạng mục xử lý | Số lượng | Ví dụ tiêu biểu |
| :--- | :---: | :--- |
| **Tổng số mục đầu vào thô** | 864 | `"a subcription"`, `"widespead adoption"`, `"calls for / ask for"` |
| **1. Sửa lỗi chính tả (Auto-Correct)** | 35 | "a subcription" -> "subscription", "absorted" -> "absorbed", "accomodate" -> "accommodate", "approve by" -> "approve", "at frist glance" -> "at first glance" |
| **2. Tách mục gộp (Split Slash)** | 6 | "calls for / ask for" -> ["call for", "ask for"], "dependable / reliable" -> ["dependable", "reliable"], "get in / get on" -> ["get in", "get on"], "indicate / show" -> ["indicate", "show"], "raise / lift" -> ["raise", "lift"] |
| **3. Đưa về nguyên mẫu (Lemmatize)** | 54 | "a barrel" -> "barrel", "a deviant" -> "deviant", "absorbed" -> "absorb", "accelerating" -> "accelerate", "admitted" -> "admit" |
| **4. Loại bỏ mảnh câu cụt & hư từ (Blacklist)** | 222 | "a", "a citizen of nowhere", "a far greater", "a favour to ask of you", "a great deal of" |
| **Tổng số mục sạch duy nhất sau Tầng 1** | **639** | Sẵn sàng định tuyến Tầng 2 |

---

## 3. THỐNG KÊ TẦNG 2: ĐỊNH TUYẾN KÉP (DUAL-PATH ROUTING)
| Tuyến định tuyến | Số lượng | Mô tả & Ví dụ thực tế |
| :--- | :---: | :--- |
| **Nhánh A — Hấp thụ Collocation (Path A)** | **166** | Đưa vào mảng `collocations` của từ gốc trong DB: "a blend of" -> [blend] "a harmonious blend of (sự pha trộn hài hòa của)"; "a catchphrase and a slogan" -> [catchphrase] "memorable campaign catchphrase (khẩu hiệu chiến dịch đáng nhớ)"; "a governmental perspective" -> [perspective] "from a governmental perspective (từ góc độ quản lý của chính phủ)"; "a multitude of" -> [multitude] "a vast multitude of options (một vô số lựa chọn phong phú)" |
| **Nhánh B1 — Bổ sung vào Headword có sẵn** | **276** | Giữ nguyên ID gốc, làm giàu dữ liệu 4 tầng: barrel (id: barrel), deviant (id: deviant), abrupt (id: abrupt), absolutely (id: absolutely), absorb (id: absorb) |
| **Nhánh B2 — Tạo mới Thẻ từ & Thành ngữ R4** | **213** | Tạo mới đầy đủ 4 tầng chuẩn R4: a night owl (id: ext_sync_a_night_owl), subscription (id: ext_sync_subscription), abort (id: ext_sync_abort), adorable (id: ext_sync_adorable), alcohol (id: ext_sync_alcohol) |

---

## 4. THỐNG KÊ HOÀN THIỆN TOÀN KHO R4 & KIỂM ĐỊNH TẦNG 3 (VALIDATION GATE)
- **Số cụm từ được dịch và chuẩn hóa nghĩa tiếng Việt**: 4136
- **Số bản ghi được lấp đầy Collocations (`>= 3` cụm chuẩn)**: 1618
- **Số bản ghi được lấp đầy Câu ví dụ học thuật (8–30 từ, Subject + finite Verb)**: 3721
- **Checkpoint bảo toàn tiến độ**: `data/_r4_checkpoint.json` (cập nhật mỗi 250 bản ghi, đạt `5213/5213`).
- **Kết quả chạy `npx tsx scripts/validate-content.mjs`**:
  - `Must-Fail Fixtures: 10/10 FAIL`
  - `Must-Pass Fixtures: 8/8 PASS`
  - `Raw audit failing records: 0`
  - `Display audit failing records: 0`
  - `Empty topic: 0`
  - `Empty collocations: 0`
  - `Empty examples: 0`
