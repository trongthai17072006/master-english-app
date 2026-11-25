# BÁO CÁO CHẨN ĐOÁN BỔ SUNG TOÀN DIỆN (5.213 BẢN GHI — READ-ONLY)

## MỤC 1: PHÁT HIỆN TEMPLATE "GHI NHỚ NHANH" (`detailedNote`)
- **Tổng số bản ghi toàn DB**: `5213`
- **Số từ dính khung `TEMPLATE_NOTE` (xuất hiện ở $\ge 3$ từ sau khi thay `{W}`, `{T}`, `{LVL}`)**: **`5005` từ**
- **Số từ có `detailedNote` riêng (không lặp khung $\ge 3$ lần)**: **`208` từ** (trong đó: **`132` từ** ghi chú học thuật/ngữ pháp riêng biệt và **`76` từ** thuộc bộ Modern Lexicon có nhãn `[Ngữ cảnh MXH: IG/TikTok/Threads]` với giải thích riêng cho từng từ).

### Top 10 Khung `TEMPLATE_NOTE` và Nguồn Sinh:
| # | Khung Template (`{W}`, `{T}`, `{LVL}`) | Số từ | Script / Bước sinh ra |
| :---: | :--- | :---: | :--- |
| 1 | `[IELTS Register Bridge] Từ vựng học thuật chủ đề {T}, giúp nâng cấp diễn đạt chuẩn {LVL} trong IELTS Writing và Speaking.` | **4477** | scripts/sync-external-vocab.mjs (dòng 463 — fallback khi detailedNote trống trên toàn DB) |
| 2 | `[IELTS Register Bridge] Từ vựng học thuật trọng tâm chủ đề {T}, ứng dụng trực tiếp trong IELTS Writing Task 2 và Speaking P{T} 3.` | **315** | scripts/sync-external-vocab.mjs (dòng 134 — gán cho từ có sẵn trong DB khớp với all_clean_vocab_combined.json) |
| 3 | `[IELTS Register Bridge] Thuật ngữ học thuật chuẩn CEFR {LVL} thuộc chủ đề {T}; nâng cấp diễn đạt tự nhiên trong bài thi IELTS.` | **213** | scripts/sync-external-vocab.mjs (dòng 152 — sinh cho 213 thẻ mới từ all_clean_vocab_combined.json) |

### 20 Mẫu `detailedNote` có nội dung riêng biệt của từ (`non-template`):
1. **deviant** (`id: deviant`, `adj`, `C1`): `Dạng động từ là "deviate" (lệch khỏi). Danh từ chỉ người là "a deviate".`
2. **delegate** (`id: delegate`, `verb`, `B2`): `Cấu trúc thông dụng: delegate something to somebody.`
3. **tolerate** (`id: tolerate`, `verb`, `B2`): `Thường dùng trong các câu thể hiện chính sách hoặc giới hạn chịu đựng.`
4. **acclaim** (`id: acclaim`, `noun`, `C1`): `Tính từ cực hay dùng: acclaimed author / acclaimed movie (được ca ngợi).`
5. **portable** (`id: portable`, `adj`, `B1`): `Ghép với thiết bị công nghệ hàng ngày.`
6. **apparently** (`id: apparently`, `adv`, `B2`): `Dùng rất tự nhiên trong văn nói và viết để dẫn ý khi chưa kiểm chứng 100%.`
7. **crispy** (`id: crispy`, `adj`, `B1`): `Phân biệt: Dùng chuyên cho đồ ăn chiên giòn, nướng giòn.`
8. **flavourful** (`id: flavourful`, `adj`, `B2`): `Từ chất lượng cao để miêu tả món ăn thay cho từ "delicious" quá phổ thông.`
9. **inability** (`id: inability`, `noun`, `C1`): `Ăn điểm IELTS Band 7+: Danh từ hóa từ "can't / unable to". CẤU TRÚC BẮT BUỘC: inability + TO DO sth. KHÔNG dùng "inability of doing"!`
10. **circadian** (`id: circadian`, `adj`, `C1`): `Từ vựng chuyên sâu chủ đề Health & Sleep.`
11. **shortcut to** (`id: shortcut-to`, `phrase`, `B2`): `Lưu ý: shortcut TO something / doing something (giới từ to).`
12. **speechless** (`id: speechless`, `adj`, `B2`): `Từ bắt buộc học cho cả đời thường lẫn văn viết. Cụm ăn điểm: "leave someone speechless" hoặc "be speechless". Thường đi kèm trạng từ "utterly / completely speechless".`
13. **nurture** (`id: nurture`, `verb`, `C1`): `Từ vựng cốt lõi cho IELTS Writing Task 2 chủ đề giáo dục và phát triển nhân lực.`
14. **proficiency** (`id: proficiency`, `noun`, `C1`): `Các động từ đi kèm: achieve / attain / demonstrate / improve proficiency.`
15. **skilled tradespeople** (`id: skilled-tradespeople`, `phrase`, `C1`): `Cụm từ rất hay gặp trong bài thi IELTS về chủ đề thị trường lao động và đào tạo nghề.`
16. **charge** (`id: charge`, `verb`, `B1`): `Các cụm từ cố định: free of charge (miễn phí), service charge (phí dịch vụ), charge tuition fees.`
17. **adapt and thrive** (`id: adapt-and-thrive`, `phrase`, `C1`): `Cặp từ sóng đôi kinh điển trong bài luận về thay đổi công nghệ hoặc thị trường.`
18. **archaic** (`id: archaic`, `adj`, `C2`): `Dùng để chỉ quan điểm, luật lệ hoặc hệ thống đã quá cũ kỹ, không còn phù hợp hiện đại.`
19. **acquire** (`id: acquire`, `verb`, `C1`): `Ngoại động từ thuần túy. Thay vì nói learn/get skills (bình dân), nâng band lên "acquire knowledge/skills". Lưu ý: Tránh nhầm với "require" (yêu cầu).`
20. **impoverished** (`id: impoverished`, `adj`, `C1`): `Từ vựng học thuật cao cấp để thay thế "very poor" trong IELTS Writing Task 2.`

---

## MỤC 2: ĐỀ XUẤT XỬ LÝ `TEMPLATE_NOTE` (CHƯA THỰC THI — CHỜ LỆNH)
1. **Cách ly (`Quarantine`)**: Đưa toàn bộ **`5005`** trường `detailedNote` thuộc diện `TEMPLATE_NOTE` vào `data/_quarantine/detailed_notes_quarantine.jsonl` với `reason_code: "TEMPLATE_NOTE"` (kèm `id`, `word`, `original_note`, `skeleton`).
2. **Làm sạch trường dữ liệu**: Đặt `detailedNote: ""` trên `5005` bản ghi đó trong `src/data/vocabDatabase.json` (chỉ giữ lại các ghi chú có nội dung riêng thực sự của từ). không tự sinh note mới.
3. **Cơ chế ẩn tự động trên UI**: Trên `FlashcardsMode.tsx`, `VocabDirectory.tsx` và `ChallengeVocabularyTab.tsx`, khối **"Ghi nhớ nhanh"** đã có sẵn điều kiện `{Boolean(noteText) && (...)}` nên sẽ tự động ẩn hoàn toàn cả container khi `detailedNote` rỗng mà không cần sửa đổi bất kỳ `className` hay CSS nào.

---

## MỤC 3: KẾT QUẢ 6 DETECTOR BỔ SUNG TRÊN 5.213 BẢN GHI

### 3a. `COLLOCATION_FRAME` (Khuôn `<adj/adv> + {W} + <prep> + <context>` hoặc dài $\ge 5$ từ)
- **Tổng số từ bị gắn cờ**: **`3134` từ**
- **Nguyên nhân**: Sinh từ ma trận tổ hợp `SAFE_NOUN_MODIFIERS (50) x SAFE_CONTEXT_PHRASES (50)` trong `scripts/sync-external-vocab.mjs` (khi thay riêng `{W}` thì mỗi cụm đầy đủ chỉ lặp 1–2 lần để lách ngưỡng `clusterSize < 5`, nhưng khi gom theo cụm giới từ đuôi `{MOD} {W} in/within/across/during ...` thì lặp ~32–115 lần mỗi đuôi).

#### Top 30 Khung Collocation (gom theo cấu trúc `{MOD} {W} <cụm giới từ bối cảnh>` & chính xác `{W}`):
| # | Khung Collocation | Số lần xuất hiện | Mẫu ví dụ |
| :---: | :--- | :---: | :--- |
| 1 | `{MOD} {W} in municipal governance` | **98** | `unprecedented abnormal in municipal governance (không bình thường chưa từng có tiền lệ trong quản trị đô thị)`; `profound alignment in municipal governance (sự sắp thẳng hàng sâu sắc về mặt nhận thức trong quản trị đô thị)`; `constructive announcer in municipal governance (người loan báo mang tính xây dựng tích cực trong quản trị đô thị)` |
| 2 | `{MOD} {W} during constitutional debates` | **98** | `legitimate actively during constitutional debates (tích cực hoạt động hợp pháp và chính đáng trong các cuộc tranh luận hiến pháp)`; `feasible alert during constitutional debates (tỉnh táo có tính khả thi cao trong các cuộc tranh luận hiến pháp)`; `thorough annex during constitutional debates (phụ vào kỹ lưỡng và thấu đáo trong các cuộc tranh luận hiến pháp)` |
| 3 | `{MOD} {W} within pediatric wards` | **98** | `constructive actually within pediatric wards (thực sự mang tính xây dựng tích cực tại các khoa nhi bệnh viện)`; `legitimate alert within pediatric wards (tỉnh táo hợp pháp và chính đáng tại các khoa nhi bệnh viện)`; `feasible annex within pediatric wards (phụ vào có tính khả thi cao tại các khoa nhi bệnh viện)` |
| 4 | `{MOD} {W} within scholarly circles` | **97** | `tangible abnormal within scholarly circles (không bình thường hữu hình và rõ nét trong giới nghiên cứu học thuật)`; `unprecedented actually within scholarly circles (thực sự chưa từng có tiền lệ trong giới nghiên cứu học thuật)`; `profound announcer within scholarly circles (người loan báo sâu sắc về mặt nhận thức trong giới nghiên cứu học thuật)` |
| 5 | `{MOD} {W} across coastal provinces` | **97** | `intricate abnormal across coastal provinces (không bình thường phức tạp và tinh vi trên khắp các tỉnh ven biển)`; `tangible additive across coastal provinces (để cộng vào hữu hình và rõ nét trên khắp các tỉnh ven biển)`; `unprecedented alignment across coastal provinces (sự sắp thẳng hàng chưa từng có tiền lệ trên khắp các tỉnh ven biển)` |
| 6 | `{MOD} {W} during bilateral summits` | **97** | `enduring abortion during bilateral summits (sự sẩy thai bền bỉ qua thời gian trong các hội nghị thượng đỉnh song phương)`; `intricate additive during bilateral summits (để cộng vào phức tạp và tinh vi trong các hội nghị thượng đỉnh song phương)`; `tangible alignment during bilateral summits (sự sắp thẳng hàng hữu hình và rõ nét trong các hội nghị thượng đỉnh song phương)` |
| 7 | `{MOD} {W} among postgraduate fellows` | **97** | `overarching abortion among postgraduate fellows (sự sẩy thai bao trùm toàn diện giữa các nghiên cứu sinh sau đại học)`; `enduring additive among postgraduate fellows (để cộng vào bền bỉ qua thời gian giữa các nghiên cứu sinh sau đại học)`; `intricate allergic among postgraduate fellows (dị ứng phức tạp và tinh vi giữa các nghiên cứu sinh sau đại học)` |
| 8 | `{MOD} {W} inside archival repositories` | **97** | `pronounced abortion inside archival repositories (sự sẩy thai rõ rệt và dễ nhận thấy bên trong các kho lưu trữ tư liệu)`; `overarching admit inside archival repositories (nhận vào bao trùm toàn diện bên trong các kho lưu trữ tư liệu)`; `enduring allergic inside archival repositories (dị ứng bền bỉ qua thời gian bên trong các kho lưu trữ tư liệu)` |
| 9 | `{MOD} {W} throughout fiscal quarters` | **97** | `formidable abridge throughout fiscal quarters (rút ngắn lại đáng gờm và to lớn trong suốt các quý tài chính)`; `pronounced admit throughout fiscal quarters (nhận vào rõ rệt và dễ nhận thấy trong suốt các quý tài chính)`; `overarching allergic throughout fiscal quarters (dị ứng bao trùm toàn diện trong suốt các quý tài chính)` |
| 10 | `{MOD} {W} under regulatory scrutiny` | **97** | `indispensable abridge under regulatory scrutiny (rút ngắn lại không thể thiếu được dưới sự giám sát pháp lý)`; `formidable admit under regulatory scrutiny (nhận vào đáng gờm và to lớn dưới sự giám sát pháp lý)`; `pronounced allergy under regulatory scrutiny (dị ứng rõ rệt và dễ nhận thấy dưới sự giám sát pháp lý)` |
| 11 | `{MOD} {W} within clinical settings` | **97** | `verifiable abridge within clinical settings (rút ngắn lại có thể kiểm chứng thực tế trong môi trường thăm khám lâm sàng)`; `indispensable admittedly within clinical settings (phải nhận không thể thiếu được trong môi trường thăm khám lâm sàng)`; `formidable allergy within clinical settings (dị ứng đáng gờm và to lớn trong môi trường thăm khám lâm sàng)` |
| 12 | `{MOD} {W} across metropolitan hubs` | **97** | `stringent absorption across metropolitan hubs (sự hút nghiêm ngặt và chặt chẽ trên khắp các trung tâm đô thị lớn)`; `verifiable admittedly across metropolitan hubs (phải nhận có thể kiểm chứng thực tế trên khắp các trung tâm đô thị lớn)`; `indispensable allergy across metropolitan hubs (dị ứng không thể thiếu được trên khắp các trung tâm đô thị lớn)` |
| 13 | `{MOD} {W} during parliamentary hearings` | **97** | `robust absorption during parliamentary hearings (sự hút vững vàng và mạnh mẽ trong các phiên điều trần quốc hội)`; `stringent admittedly during parliamentary hearings (phải nhận nghiêm ngặt và chặt chẽ trong các phiên điều trần quốc hội)`; `verifiable alliance during parliamentary hearings (sự liên minh có thể kiểm chứng thực tế trong các phiên điều trần quốc hội)` |
| 14 | `{MOD} {W} among artisanal guilds` | **97** | `subtle absorption among artisanal guilds (sự hút tinh tế và kín đáo giữa các phường hội thủ công)`; `robust adore among artisanal guilds (kính yêu vững vàng và mạnh mẽ giữa các phường hội thủ công)`; `stringent alliance among artisanal guilds (sự liên minh nghiêm ngặt và chặt chẽ giữa các phường hội thủ công)` |
| 15 | `{MOD} {W} within maritime commerce` | **97** | `acute absurd within maritime commerce (vô lý sâu sắc và cấp bách trong thương mại hàng hải)`; `subtle adore within maritime commerce (kính yêu tinh tế và kín đáo trong thương mại hàng hải)`; `robust alliance within maritime commerce (sự liên minh vững vàng và mạnh mẽ trong thương mại hàng hải)` |
| 16 | `{MOD} {W} across agrarian regions` | **97** | `unwavering absurd across agrarian regions (vô lý kiên định không lay chuyển trên khắp các vùng nông nghiệp)`; `acute adore across agrarian regions (kính yêu sâu sắc và cấp bách trên khắp các vùng nông nghiệp)`; `subtle alternation across agrarian regions (sự xen nhau tinh tế và kín đáo trên khắp các vùng nông nghiệp)` |
| 17 | `{MOD} {W} during diplomatic negotiations` | **97** | `multifaceted absurd during diplomatic negotiations (vô lý đa chiều và nhiều khía cạnh trong các cuộc đàm phán ngoại giao)`; `unwavering adorn during diplomatic negotiations (tô điểm kiên định không lay chuyển trong các cuộc đàm phán ngoại giao)`; `acute alternation during diplomatic negotiations (sự xen nhau sâu sắc và cấp bách trong các cuộc đàm phán ngoại giao)` |
| 18 | `{MOD} {W} within pedagogical curricula` | **97** | `far-reaching absurdity within pedagogical curricula (sự vô lý có tầm ảnh hưởng sâu rộng trong chương trình giảng dạy sư phạm)`; `multifaceted adorn within pedagogical curricula (tô điểm đa chiều và nhiều khía cạnh trong chương trình giảng dạy sư phạm)`; `unwavering alternation within pedagogical curricula (sự xen nhau kiên định không lay chuyển trong chương trình giảng dạy sư phạm)` |
| 19 | `{MOD} {W} across renewable sectors` | **97** | `deep-seated absurdity across renewable sectors (sự vô lý ăn sâu bám rễ lâu dài trên khắp các lĩnh vực năng lượng tái tạo)`; `far-reaching adorn across renewable sectors (tô điểm có tầm ảnh hưởng sâu rộng trên khắp các lĩnh vực năng lượng tái tạo)`; `multifaceted aluminum across renewable sectors (aluminium đa chiều và nhiều khía cạnh trên khắp các lĩnh vực năng lượng tái tạo)` |
| 20 | `{MOD} {W} during forensic audits` | **97** | `compelling absurdity during forensic audits (sự vô lý thuyết phục và cuốn hút trong các đợt kiểm toán chuyên sâu)`; `deep-seated adventurous during forensic audits (thích phiêu lưu ăn sâu bám rễ lâu dài trong các đợt kiểm toán chuyên sâu)`; `far-reaching aluminum during forensic audits (aluminium có tầm ảnh hưởng sâu rộng trong các đợt kiểm toán chuyên sâu)` |
| 21 | `{MOD} {W} within botanical reserves` | **97** | `concerted accessory within botanical reserves (đồ phụ tùng phối hợp đồng bộ trong các khu bảo tồn thực vật)`; `compelling adventurous within botanical reserves (thích phiêu lưu thuyết phục và cuốn hút trong các khu bảo tồn thực vật)`; `deep-seated aluminum within botanical reserves (aluminium ăn sâu bám rễ lâu dài trong các khu bảo tồn thực vật)` |
| 22 | `{MOD} {W} across industrial corridors` | **97** | `pivotal accessory across industrial corridors (đồ phụ tùng then chốt và quyết định trên khắp các hành lang công nghiệp)`; `concerted adventurous across industrial corridors (thích phiêu lưu phối hợp đồng bộ trên khắp các hành lang công nghiệp)`; `compelling amaze across industrial corridors (làm kinh ngạc thuyết phục và cuốn hút trên khắp các hành lang công nghiệp)` |
| 23 | `{MOD} {W} during judicial proceedings` | **97** | `rigorous accessory during judicial proceedings (đồ phụ tùng khắt khe và chuẩn mực trong quá trình tố tụng tư pháp)`; `pivotal adversary during judicial proceedings (kẻ địch then chốt và quyết định trong quá trình tố tụng tư pháp)`; `concerted amaze during judicial proceedings (làm kinh ngạc phối hợp đồng bộ trong quá trình tố tụng tư pháp)` |
| 24 | `{MOD} {W} within astronomical observatories` | **97** | `notable accidental within astronomical observatories (tình cờ đáng chú ý trong thực tiễn tại các đài quan sát thiên văn)`; `rigorous adversary within astronomical observatories (kẻ địch khắt khe và chuẩn mực tại các đài quan sát thiên văn)`; `pivotal amaze within astronomical observatories (làm kinh ngạc then chốt và quyết định tại các đài quan sát thiên văn)` |
| 25 | `{MOD} {W} across humanitarian missions` | **97** | `coherent accidental across humanitarian missions (tình cờ mạch lạc và chặt chẽ trong các phái bộ nhân đạo)`; `notable adversary across humanitarian missions (kẻ địch đáng chú ý trong thực tiễn trong các phái bộ nhân đạo)`; `rigorous amazement across humanitarian missions (sự kinh ngạc khắt khe và chuẩn mực trong các phái bộ nhân đạo)` |
| 26 | `{MOD} {W} during archaeological digs` | **97** | `pragmatic accidental during archaeological digs (tình cờ thực tế và khả thi trong các đợt khai quật khảo cổ)`; `coherent advisable during archaeological digs (nên mạch lạc và chặt chẽ trong các đợt khai quật khảo cổ)`; `notable amazement during archaeological digs (sự kinh ngạc đáng chú ý trong thực tiễn trong các đợt khai quật khảo cổ)` |
| 27 | `{MOD} {W} within culinary traditions` | **97** | `viable accidentally within culinary traditions (tình cờ khả thi trong dài hạn trong truyền thống nghệ thuật ẩm thực)`; `pragmatic advisable within culinary traditions (nên thực tế và khả thi trong truyền thống nghệ thuật ẩm thực)`; `coherent amazement within culinary traditions (sự kinh ngạc mạch lạc và chặt chẽ trong truyền thống nghệ thuật ẩm thực)` |
| 28 | `{MOD} {W} across logistics networks` | **97** | `equitable accidentally across logistics networks (tình cờ công bằng và bình đẳng trên khắp mạng lưới hậu cần vận tải)`; `viable advisable across logistics networks (nên khả thi trong dài hạn trên khắp mạng lưới hậu cần vận tải)`; `pragmatic ambition across logistics networks (hoài bão thực tế và khả thi trên khắp mạng lưới hậu cần vận tải)` |
| 29 | `{MOD} {W} during theatrical rehearsals` | **97** | `transparent accidentally during theatrical rehearsals (tình cờ minh bạch và rõ ràng trong các buổi tổng duyệt sân khấu)`; `equitable affiliate during theatrical rehearsals (nhận làm chi nhánh công bằng và bình đẳng trong các buổi tổng duyệt sân khấu)`; `viable ambition during theatrical rehearsals (hoài bão khả thi trong dài hạn trong các buổi tổng duyệt sân khấu)` |
| 30 | `{MOD} {W} within ecological sanctuaries` | **97** | `authentic accountant within ecological sanctuaries (nhân viên kế toán chân thực và nguyên bản trong các khu bảo tồn sinh thái)`; `transparent affiliate within ecological sanctuaries (nhận làm chi nhánh minh bạch và rõ ràng trong các khu bảo tồn sinh thái)`; `equitable ambition within ecological sanctuaries (hoài bão công bằng và bình đẳng trong các khu bảo tồn sinh thái)` |

#### 30 Mẫu Bản Ghi dính `COLLOCATION_FRAME`:
1. **delegate** (`delegate`, `verb`): `delegate the task to his assistant (biểu hiện giao quyền trong danh mục đầu tư tài chính)`
2. **acclaim** (`acclaim`, `noun`): `garner widespread critical acclaim globally (nhận được sự tán dương rộng rãi của giới phê bình toàn cầu)`
3. **shortcut to** (`shortcut-to`, `phrase`): `shortcut to mastering a language (biểu hiện đường tắt dẫn đến điều gì / lối đi tắt trên khắp các vùng đất ngập nước)`
4. **adapt and thrive** (`adapt-and-thrive`, `phrase`): `adapt and thrive in the modern economy (biểu hiện thích nghi và phát triển mạnh mẽ vượt bậc giữa các nghiên cứu sinh sau đại học)`, `long-term adapt and thrive in business (Thích nghi và phát triển mạnh mẽ vượt bậc dài hạn trong lĩnh vực business)`
5. **clarify** (`clarify`, `verb`): `clarify the underlying theoretical premise (làm sáng tỏ tiền đề lý thuyết nền tảng)`
6. **compelling** (`compelling`, `adj`): `present compelling empirical evidence for reform (trình bày bằng chứng thực nghiệm đầy sức thuyết phục cho cải cách)`
7. **widespread adoption** (`widespread-adoption`, `phrase`): `widespread adoption of electric vehicles (biểu hiện sự tiếp nhận / áp dụng rộng rãi trong các khu bảo tồn thực vật)`
8. **feasible** (`feasible`, `adj`): `feasible within the current budget (biểu hiện khả thi trong chương trình giảng dạy sư phạm)`
9. **sentimental value** (`sentimental-value`, `phrase`): `hold a lot of sentimental value (biểu hiện giá trị tình cảm / giá trị tinh thần gắn liền với kỷ niệm trong các đợt kiểm toán chuyên sâu)`, `of sentimental value to someone (biểu hiện giá trị tình cảm / giá trị tinh thần gắn liền với kỷ niệm trên khắp các hành lang công nghiệp)`
10. **alleviate** (`alleviate`, `verb`): `alleviate the burden on taxpayers (giảm bớt gánh nặng cho người nộp thuế)`, `decisively alleviate extreme rural poverty (xoa dịu hiệu quả tình trạng nghèo cùng cực ở nông thôn)`
11. **remedy** (`remedy`, `noun`): `home remedy for sore throat (biểu hiện phương thuốc dân gian trên khắp mạng lưới hậu cần vận tải)`
12. **imperative** (`imperative`, `adj`): `it is imperative to recognize (biểu hiện tối quan trọng trong các phòng thí nghiệm y sinh)`
13. **profound** (`profound`, `adj`): `have a profound impact on (biểu hiện sâu sắc trên mạng lưới viễn thông)`
14. **compel** (`compel`, `verb`): `compel someone to do sth (biểu hiện ép buộc trong các buổi thực hành hướng nghiệp)`
15. **the advent of** (`advent-of`, `phrase`): `the advent of the internet (biểu hiện sự ra đời trong quá trình biên tập học thuật)`, `the advent of modern medicine (biểu hiện sự ra đời trong nghiên cứu điền dã ngôn ngữ học)`
16. **inevitable** (`inevitable`, `adj`): `accept technological disruption as inevitable (chấp nhận sự đột phá công nghệ như một điều tất yếu)`
17. **exert** (`exert`, `verb`): `exert a profound influence on (biểu hiện áp đặt trong các đợt diễn tập an ninh mạng)`
18. **the strains** (`strain`, `noun`): `strain on the public health system (biểu hiện sự căng thẳng trên chuỗi cung ứng bán lẻ)`
19. **resilience** (`resilience`, `noun`): `demonstrate resilience in the face of adversity (thể hiện bản lĩnh kiên cường trước nghịch cảnh)`
20. **mitigate** (`mitigate`, `verb`): `mitigate the effects of climate change (biểu hiện giảm nhẹ tác hại trong môi trường thăm khám lâm sàng)`
21. **doubt vs suspicion** (`doubt-vs-suspicion`, `noun`): `under suspicion of murder (biểu hiện doubt: nghi ngờ tính đúng/sai logic trong các cuộc khảo sát địa chất)`
22. **coerce** (`coerce`, `verb`): `unlawfully coerce employees into waiving rights (cưỡng ép bất hợp pháp người lao động từ bỏ quyền lợi)`
23. **accommodate** (`accommodate`, `verb`): `accommodate a large number of people (Đáp ứng nhu cầu đa dạng)`
24. **cater to** (`cater-to`, `verb`): `cater to the needs of (biểu hiện chiều chuộng tại các khoa nhi bệnh viện)`, `cater to a younger demographic (biểu hiện chiều chuộng trong môi trường thăm khám lâm sàng)`
25. **interfere with** (`interfere-with`, `verb`): `interfere in private matters (biểu hiện can thiệp trong thương mại hàng hải)`
26. **absorbed in** (`absorbed-in`, `adj`): `absorbed in a book (biểu hiện đắm chìm bên trong các kho lưu trữ tư liệu)`
27. **detrimental** (`detrimental`, `adj`): `have a detrimental effect on (biểu hiện gây hại trong các cuộc đàm phán ngoại giao)`, `to the detriment of his health (biểu hiện gây hại trong các khu bảo tồn thực vật)`
28. **pose** (`pose`, `verb`): `pose a serious danger to coastal cities (biểu hiện đặt ra trên mạng lưới viễn thông)`
29. **serenity** (`serenity`, `noun`): `feel a sense of serenity (biểu hiện sự thanh thản trong các cuộc đàm phán ngoại giao)`
30. **by far** (`by-far`, `phrase`): `by far the most effective (biểu hiện vượt trội hơn hẳn trên khắp các hành lang công nghiệp)`

### 3b. `EXAMPLE_SKELETON` (Khung câu ví dụ sau khi thay `{W}`)
- **Tổng số từ dùng câu ví dụ tổ hợp ma trận (`ACADEMIC_SUBJECTS x ACADEMIC_CLAUSES`)**: **`3721` từ**
- **Nguyên nhân**: Ma trận `80 chủ ngữ x 80 mệnh đề vị ngữ` trong `scripts/sync-external-vocab.mjs` tạo ra câu có `exactSkeleton` xuất hiện 1 lần, nhưng có **80 khung vị ngữ cố định** (mỗi khung vị ngữ lặp lại trên ~46–47 từ).

#### Top 30 Khung Vị Ngữ Câu Ví Dụ (`{SUBJECT} + <predicate> + {W} + <tail>`):
| # | Khung Câu Ví Dụ | Số từ | Mẫu câu |
| :---: | :--- | :---: | :--- |
| 1 | `{SUBJECT} published new empirical findings regarding {W} after three years of longitudinal observation.` | **47** | `Regional hydrologists published new empirical findings regarding deviant after three years of longitudinal observation.` |
| 2 | `{SUBJECT} debated the practical implications of {W} during the annual policy symposium.` | **47** | `Constitutional scholars debated the practical implications of detrimental during the annual policy symposium.` |
| 3 | `{SUBJECT} highlighted the structural relevance of {W} within modern institutional reforms.` | **47** | `Biomedical engineers highlighted the structural relevance of abeyance within modern institutional reforms.` |
| 4 | `{SUBJECT} scrutinized every subtle nuance of {W} before drafting the charter.` | **47** | `Agricultural economists scrutinized every subtle nuance of ability before drafting the charter.` |
| 5 | `{SUBJECT} recognized the pivotal role of {W} in sustaining regional stability.` | **47** | `Urban sociologists recognized the pivotal role of abnormal in sustaining regional stability.` |
| 6 | `{SUBJECT} investigated how local communities perceive {W} across different demographic cohorts.` | **47** | `Maritime historians investigated how local communities perceive abortion across different demographic cohorts.` |
| 7 | `{SUBJECT} clarified the conceptual boundaries of {W} in their peer-reviewed monograph.` | **47** | `Clinical neurologists clarified the conceptual boundaries of abridge in their peer-reviewed monograph.` |
| 8 | `{SUBJECT} appraised the strategic viability of {W} prior to allocating venture capital.` | **47** | `Glaciology expedition teams appraised the strategic viability of advanced prior to allocating venture capital.` |
| 9 | `{SUBJECT} contextualized the rapid emergence of {W} within global knowledge economies.` | **47** | `Intellectual property attorneys contextualized the rapid emergence of adventure within global knowledge economies.` |
| 10 | `{SUBJECT} investigated the underlying causes of {W} through interdisciplinary case studies.` | **47** | `Geriatric care specialists investigated the underlying causes of adventurous through interdisciplinary case studies.` |
| 11 | `{SUBJECT} articulated a coherent vision for {W} during the plenary parliamentary session.` | **47** | `Agronomic field officers articulated a coherent vision for adversary during the plenary parliamentary session.` |
| 12 | `{SUBJECT} observed distinct behavioral patterns around {W} during controlled laboratory experiments.` | **47** | `Cartographic archivists observed distinct behavioral patterns around advertise during controlled laboratory experiments.` |
| 13 | `{SUBJECT} cataloged regional manifestations of {W} for the national ethnographic museum.` | **47** | `Bioethics committee members cataloged regional manifestations of aerial for the national ethnographic museum.` |
| 14 | `{SUBJECT} assessed how macroeconomic shocks affect {W} across export-oriented industries.` | **47** | `Metallurgical researchers assessed how macroeconomic shocks affect affectionate across export-oriented industries.` |
| 15 | `{SUBJECT} highlighted the pedagogical value of {W} in postgraduate seminar curricula.` | **47** | `Humanitarian logistics officers highlighted the pedagogical value of affiliate in postgraduate seminar curricula.` |
| 16 | `{SUBJECT} confirmed the durability and relevance of {W} through rigorous stress testing.` | **47** | `Ethnomusicology professors confirmed the durability and relevance of affirm through rigorous stress testing.` |
| 17 | `{SUBJECT} synthesized diverse scholarly viewpoints on {W} in the annual research compendium.` | **47** | `Clean water technologists synthesized diverse scholarly viewpoints on affirmative in the annual research compendium.` |
| 18 | `{SUBJECT} charted the institutional trajectory of {W} over the past half-century.` | **47** | `Macroeconomic modellers charted the institutional trajectory of agency over the past half-century.` |
| 19 | `{SUBJECT} examined the legal ramifications of {W} under updated international treaties.` | **47** | `Wildlife conservation wardens examined the legal ramifications of agent under updated international treaties.` |
| 20 | `{SUBJECT} underscored the urgent necessity of {W} for long-term ecological balance.` | **47** | `Digital forensics investigators underscored the urgent necessity of aggressive for long-term ecological balance.` |
| 21 | `{SUBJECT} evaluated how fiscal incentives alter {W} within clean technology markets.` | **47** | `Civic engagement facilitators evaluated how fiscal incentives alter agitate within clean technology markets.` |
| 22 | `{SUBJECT} dissected the rhetorical strategies behind {W} in televised political debates.` | **47** | `Orthopedic rehabilitation therapists dissected the rhetorical strategies behind agony in televised political debates.` |
| 23 | `{SUBJECT} verified the empirical accuracy of {W} using independent census datasets.` | **47** | `Paleoclimate reconstruction scientists verified the empirical accuracy of agriculture using independent census datasets.` |
| 24 | `{SUBJECT} illuminated the historical roots of {W} through comparative archival research.` | **47** | `Maritime safety inspectors illuminated the historical roots of ailment through comparative archival research.` |
| 25 | `{SUBJECT} detailed the operational challenges surrounding {W} in remote mountainous provinces.` | **47** | `Bilingual curriculum developers detailed the operational challenges surrounding air in remote mountainous provinces.` |
| 26 | `{SUBJECT} reassessed the long-standing significance of {W} in light of recent archaeological discoveries.` | **47** | `Precision agriculture pioneers reassessed the long-standing significance of aircraft in light of recent archaeological discoveries.` |
| 27 | `{SUBJECT} demonstrated the transformative potential of {W} across public healthcare networks.` | **47** | `Antitrust regulatory counsel demonstrated the transformative potential of aisle across public healthcare networks.` |
| 28 | `{SUBJECT} analyzed how supply bottlenecks constrain {W} during peak manufacturing cycles.` | **47** | `Renewable grid operators analyzed how supply bottlenecks constrain alarm during peak manufacturing cycles.` |
| 29 | `{SUBJECT} explored the intricate interplay involving {W} within temperate forest biomes.` | **47** | `Disaster resilience coordinators explored the intricate interplay involving alert within temperate forest biomes.` |
| 30 | `{SUBJECT} consolidated international standards governing {W} to streamline cross-border compliance.` | **47** | `Neuropsychology clinicians consolidated international standards governing alignment to streamline cross-border compliance.` |

#### 30 Mẫu Bản Ghi dính `EXAMPLE_SKELETON`:
1. **deviant** (`deviant`): `Regional hydrologists published new empirical findings regarding deviant after three years of longitudinal observation.` — *Các nhà thủy văn học khu vực đã công bố các phát hiện thực nghiệm mới liên quan đến lệch chuẩn sau ba năm quan sát dọc dài hạn.*
2. **detrimental** (`detrimental`): `Constitutional scholars debated the practical implications of detrimental during the annual policy symposium.` — *Các học giả hiến pháp đã tranh luận về những hệ quả thực tiễn của gây hại trong hội nghị chuyên đề chính sách thường niên.*
3. **abeyance** (`abeyance`): `Biomedical engineers highlighted the structural relevance of abeyance within modern institutional reforms.` — *Các kỹ sư y sinh đã làm nổi bật sự liên quan mang tính cấu trúc của sự đọng lại trong các cuộc cải cách thể chế hiện đại.*
4. **ability** (`ability`): `Agricultural economists scrutinized every subtle nuance of ability before drafting the charter.` — *Các nhà kinh tế học nông nghiệp đã xem xét kỹ lưỡng từng sắc thái tinh tế của năng lực trước khi soạn thảo hiến chương.*
5. **abnormal** (`abnormal`): `Urban sociologists recognized the pivotal role of abnormal in sustaining regional stability.` — *Các nhà xã hội học đô thị đã ghi nhận vai trò then chốt của không bình thường trong việc duy trì sự ổn định khu vực.*
6. **abortion** (`abortion`): `Maritime historians investigated how local communities perceive abortion across different demographic cohorts.` — *Các sử gia hàng hải đã điều tra cách cộng đồng địa phương nhìn nhận sự sẩy thai qua các nhóm nhân khẩu học khác nhau.*
7. **abridge** (`abridge`): `Clinical neurologists clarified the conceptual boundaries of abridge in their peer-reviewed monograph.` — *Các bác sĩ thần kinh học lâm sàng đã làm sáng tỏ ranh giới khái niệm của rút ngắn lại trong chuyên khảo được bình duyệt của họ.*
8. **absence** (`absence`): `Environmental toxicologists synthesized historical evidence concerning absence from eighteenth-century provincial archives.` — *Các chuyên gia độc học môi trường đã tổng hợp các bằng chứng lịch sử liên quan đến sự vắng mặt từ các kho lưu trữ cấp tỉnh thế kỷ mười tám.*
9. **absolute** (`absolute`): `Educational psychologists presented compelling arguments about absolute at the bilateral summit in Geneva.` — *Các nhà tâm lý học giáo dục đã trình bày những lập luận thuyết phục về tuyệt đối tại hội nghị thượng đỉnh song phương ở Geneva.*
10. **absolutely** (`absolutely`): `Forensic accountants traced the gradual evolution of absolutely across three consecutive decades.` — *Các chuyên gia kế toán pháp y đã lần theo sự tiến triển tuần tự của tuyệt đối qua ba thập kỷ liên tiếp.*
11. **absorb** (`absorb`): `Astrophysics researchers measured the socioeconomic ripple effects of absorb within rural manufacturing districts.` — *Các nhà nghiên cứu vật lý thiên văn đã đo lường hiệu ứng lan tỏa kinh tế xã hội của hút tại các huyện sản xuất nông thôn.*
12. **absorption** (`absorption`): `Cultural anthropologists evaluated the long-term sustainability of absorption under fluctuating market conditions.` — *Các nhà nhân học văn hóa đã đánh giá tính bền vững dài hạn của sự hút dưới các điều kiện thị trường biến động.*
13. **absurd** (`absurd`): `Industrial designers uncovered previously overlooked aspects of absurd through high-resolution satellite telemetry.` — *Các nhà thiết kế công nghiệp đã khám phá ra những khía cạnh từng bị bỏ qua của vô lý thông qua dữ liệu viễn thám vệ tinh độ phân giải cao.*
14. **absurdity** (`absurdity`): `Public health epidemiologists formulated rigorous guidelines governing absurdity to safeguard public accountability.` — *Các nhà dịch tễ học y tế công cộng đã xây dựng các nguyên tắc nghiêm ngặt điều chỉnh sự vô lý nhằm bảo vệ trách nhiệm giải trình trước công chúng.*
15. **abundance** (`abundance`): `Renewable energy analysts compared cross-national variations in abundance using standardized econometric models.` — *Các nhà phân tích năng lượng tái tạo đã so sánh sự khác biệt xuyên quốc gia về sự nhiều bằng cách sử dụng các mô hình kinh tế lượng chuẩn hóa.*
16. **abundant** (`abundant`): `Computational linguists emphasized the ethical dimensions of abundant when advising legislative committees.` — *Các nhà ngôn ngữ học tính toán đã nhấn mạnh các chiều cạnh đạo đức của phong phú khi tư vấn cho các ủy ban lập pháp.*
17. **acceleration** (`acceleration`): `Marine biologists verified the statistical significance of acceleration across twelve independent field trials.` — *Các nhà sinh vật học biển đã xác minh ý nghĩa thống kê của sự làm nhanh thêm qua mười hai đợt thử nghiệm thực địa độc lập.*
18. **accessory** (`accessory`): `Monetary policy advisors mapped the spatial distribution of accessory throughout the coastal watershed.` — *Các cố vấn chính sách tiền tệ đã lập bản đồ phân bố không gian của đồ phụ tùng trên toàn bộ lưu vực ven biển.*
19. **accident** (`accident`): `Architectural preservationists questioned conventional assumptions surrounding accident in contemporary academic discourse.` — *Các chuyên gia bảo tồn kiến trúc đã đặt dấu hỏi về những giả định truyền thống xoay quanh sự rủi ro trong diễn ngôn học thuật đương đại.*
20. **accidental** (`accidental`): `Pediatric nutritionists demonstrated how regulatory frameworks shape accidental within emerging industrial sectors.` — *Các chuyên gia dinh dưỡng nhi khoa đã chứng minh cách các khung pháp lý định hình tình cờ trong các lĩnh vực công nghiệp mới nổi.*
21. **accidentally** (`accidentally`): `Geotechnical surveyors identified strong correlations involving accidentally during multi-center cohort studies.` — *Các kỹ sư khảo sát địa kỹ thuật đã xác định mối tương quan chặt chẽ liên quan đến tình cờ trong các nghiên cứu đoàn hệ đa trung tâm.*
22. **accountant** (`accountant`): `International trade lawyers addressed stakeholder concerns regarding accountant through transparent public consultations.` — *Các luật sư thương mại quốc tế đã giải quyết mối quan ngại của các bên liên quan về nhân viên kế toán thông qua các đợt tham vấn cộng đồng minh bạch.*
23. **accounting** (`accounting`): `Behavioral economists outlined pragmatic solutions for managing accounting amid shifting demographic pressures.` — *Các nhà kinh tế học hành vi đã phác thảo các giải pháp thực tế liên quan đến sự thanh toán giữa những áp lực dịch chuyển nhân khẩu học.*
24. **accrue** (`accrue`): `Atmospheric physicists compiled exhaustive documentation on accrue for the international heritage registry.` — *Các nhà vật lý khí quyển đã biên soạn bộ tư liệu toàn diện về đổ dồn về cho danh mục di sản quốc tế.*
25. **accusation** (`accusation`): `Museum curators analyzed the institutional mechanisms behind accusation in post-industrial metropolitan regions.` — *Các giám tuyển bảo tàng đã phân tích các cơ chế thể chế đằng sau sự kết tội tại các vùng đô thị hậu công nghiệp.*
26. **accuse** (`accuse`): `Supply chain coordinators assessed the ecological footprint associated with accuse across vulnerable island ecosystems.` — *Các điều phối viên chuỗi cung ứng đã đánh giá dấu chân sinh thái gắn liền với buộc tội trên các hệ sinh thái đảo dễ bị tổn thương.*
27. **acid** (`acid`): `Cybersecurity architects explored the psychological underpinnings of acid among adolescent student populations.` — *Các kiến trúc sư an ninh mạng đã khám phá nền tảng tâm lý học của axit trong nhóm học sinh lứa tuổi thanh thiếu niên.*
28. **acquaint** (`acquaint`): `Botanical taxonomists reconciled conflicting interpretations of acquaint within the constitutional tribunal.` — *Các nhà phân loại thực vật học đã dung hòa những cách diễn giải trái chiều về làm quen bên trong tòa án hiến pháp.*
29. **acquaintance** (`acquaintance`): `Labor market statisticians quantified the fiscal impact of acquaintance on municipal infrastructure budgets.` — *Các nhà thống kê thị trường lao động đã lượng hóa tác động tài khóa của sự biết đối với ngân sách hạ tầng đô thị.*
30. **across** (`across`): `Classical philologists forecasted future trajectories concerning across using ensemble simulation algorithms.` — *Các nhà ngữ văn cổ điển đã dự báo quỹ đạo phát triển tương lai liên quan đến qua bằng các thuật toán mô phỏng tổ hợp.*

### 3c. `IPA_FAKE` (IPA trùng chính tả headword, thiếu ký tự phiên âm hoặc chứa ký tự Latin phi-IPA `c/q/x/y`)
- **Tổng số từ bị gắn cờ**: **`232` từ**

#### 30 Mẫu Bản Ghi dính `IPA_FAKE`:
1. **assorted** (`assorted`): IPA=`/assorted/` — Lý do: `IDENTICAL_TO_HEADWORD`
2. **ballroom** (`ballroom`): IPA=`/ballroom/` — Lý do: `IDENTICAL_TO_HEADWORD, NO_STRESS_AND_NO_PHONETIC_CHARS`
3. **behavior** (`behavior`): IPA=`/behavior/` — Lý do: `IDENTICAL_TO_HEADWORD`
4. **bent** (`bent`): IPA=`/bent/` — Lý do: `IDENTICAL_TO_HEADWORD`
5. **bet** (`bet`): IPA=`/bet/` — Lý do: `IDENTICAL_TO_HEADWORD`
6. **bid** (`bid`): IPA=`/bid/` — Lý do: `IDENTICAL_TO_HEADWORD`
7. **biologist** (`biologist`): IPA=`/biologist/` — Lý do: `IDENTICAL_TO_HEADWORD`
8. **bodyguard** (`bodyguard`): IPA=`/bodyguard/` — Lý do: `IDENTICAL_TO_HEADWORD, CONTAINS_NON_IPA_LATIN_CHARS_(c/q/x/y)`
9. **brilliance** (`brilliance`): IPA=`/brilliance/` — Lý do: `IDENTICAL_TO_HEADWORD, CONTAINS_NON_IPA_LATIN_CHARS_(c/q/x/y)`
10. **brim** (`brim`): IPA=`/brim/` — Lý do: `IDENTICAL_TO_HEADWORD`
11. **brisk** (`brisk`): IPA=`/brisk/` — Lý do: `IDENTICAL_TO_HEADWORD`
12. **cassette** (`cassette`): IPA=`/cassette/` — Lý do: `IDENTICAL_TO_HEADWORD, CONTAINS_NON_IPA_LATIN_CHARS_(c/q/x/y)`
13. **clientele** (`clientele`): IPA=`/clientele/` — Lý do: `IDENTICAL_TO_HEADWORD, CONTAINS_NON_IPA_LATIN_CHARS_(c/q/x/y)`
14. **comparatively** (`comparatively`): IPA=`/comparatively/` — Lý do: `IDENTICAL_TO_HEADWORD, CONTAINS_NON_IPA_LATIN_CHARS_(c/q/x/y)`
15. **concept** (`concept`): IPA=`/concept/` — Lý do: `IDENTICAL_TO_HEADWORD, CONTAINS_NON_IPA_LATIN_CHARS_(c/q/x/y)`
16. **converse** (`converse`): IPA=`/converse/` — Lý do: `IDENTICAL_TO_HEADWORD, CONTAINS_NON_IPA_LATIN_CHARS_(c/q/x/y)`
17. **conversely** (`conversely`): IPA=`/conversely/` — Lý do: `IDENTICAL_TO_HEADWORD, CONTAINS_NON_IPA_LATIN_CHARS_(c/q/x/y)`
18. **conversion** (`conversion`): IPA=`/conversion/` — Lý do: `IDENTICAL_TO_HEADWORD, CONTAINS_NON_IPA_LATIN_CHARS_(c/q/x/y)`
19. **cooperation** (`cooperation`): IPA=`/cooperation/` — Lý do: `IDENTICAL_TO_HEADWORD, CONTAINS_NON_IPA_LATIN_CHARS_(c/q/x/y)`
20. **cooperative** (`cooperative`): IPA=`/cooperative/` — Lý do: `IDENTICAL_TO_HEADWORD, CONTAINS_NON_IPA_LATIN_CHARS_(c/q/x/y)`
21. **coordinate** (`coordinate`): IPA=`/coordinate/` — Lý do: `IDENTICAL_TO_HEADWORD, CONTAINS_NON_IPA_LATIN_CHARS_(c/q/x/y)`
22. **cricket** (`cricket`): IPA=`/cricket/` — Lý do: `IDENTICAL_TO_HEADWORD, CONTAINS_NON_IPA_LATIN_CHARS_(c/q/x/y)`
23. **currently** (`currently`): IPA=`/currently/` — Lý do: `IDENTICAL_TO_HEADWORD, CONTAINS_NON_IPA_LATIN_CHARS_(c/q/x/y)`
24. **customs** (`customs`): IPA=`/customs/` — Lý do: `IDENTICAL_TO_HEADWORD, CONTAINS_NON_IPA_LATIN_CHARS_(c/q/x/y)`
25. **definitely** (`definitely`): IPA=`/definitely/` — Lý do: `IDENTICAL_TO_HEADWORD, CONTAINS_NON_IPA_LATIN_CHARS_(c/q/x/y)`
26. **dent** (`dent`): IPA=`/dent/` — Lý do: `IDENTICAL_TO_HEADWORD`
27. **dim** (`dim`): IPA=`/dim/` — Lý do: `IDENTICAL_TO_HEADWORD`
28. **dip** (`dip`): IPA=`/dip/` — Lý do: `IDENTICAL_TO_HEADWORD`
29. **disinclined** (`disinclined`): IPA=`/disinclined/` — Lý do: `IDENTICAL_TO_HEADWORD, CONTAINS_NON_IPA_LATIN_CHARS_(c/q/x/y)`
30. **disposed** (`disposed`): IPA=`/disposed/` — Lý do: `IDENTICAL_TO_HEADWORD`

### 3d. `CEFR_SANITY` (Từ vựng cơ bản A1–A2 bị gán nhãn B2–C2)
- **Tổng số từ bị gắn cờ**: **`264` từ**

#### 30 Mẫu Bản Ghi dính `CEFR_SANITY`:
1. **attack** (`attack`, POS=`noun`, Level=`B2`, Topic=`Environment & Climate`): `cuộc tấn công, sự công kích; cơn bộc phát`
2. **barrel** (`barrel`, POS=`verb`, Level=`B2`, Topic=`Technology & AI`): `thùng tròn, thùng rượu; thùng (lượng chứa trong thùng)`
3. **become** (`become`, POS=`verb`, Level=`B2`, Topic=`Health & Medicine`): `trở nên, trở thành; vừa, hợp, thích hợp, xứng`
4. **blanket** (`blanket`, POS=`verb`, Level=`B2`, Topic=`Society & Urban`): `mền, chăn; lớp phủ`
5. **border** (`border`, POS=`verb`, Level=`B2`, Topic=`Culture & Arts`): `bờ, mép, vỉa, lề; biên giới`
6. **breath** (`breath`, POS=`noun`, Level=`B2`, Topic=`Technology & AI`): `hơi thở, hơi; cơn gió nhẹ; làn hương thoảng`
7. **breathe** (`breathe`, POS=`verb`, Level=`B2`, Topic=`Technology & AI`): `hít, thở; thốt ra, nói lộ ra`
8. **bucket** (`bucket`, POS=`verb`, Level=`B2`, Topic=`Environment & Climate`): `thùng, xô (để múc nước); pittông (ống bơm)`
9. **business** (`business`, POS=`noun`, Level=`B2`, Topic=`Economy & Business`): `việc buôn bán, việc kinh doanh, việc thương mại; công tác, nghề nghiệp; công việc, nhiệm vụ việc phải làm`
10. **butter** (`butter`, POS=`verb`, Level=`B2`, Topic=`Technology & AI`): `lời nịnh hót; sự bợ đỡ, sự nịnh nọt đê tiện; làm ra bộ đoan trang; màu mè`
11. **cafeteria** (`cafeteria`, POS=`noun`, Level=`C1`, Topic=`Psychology & Mind`): `quán ăn tự phục vụ`
12. **canary** (`canary`, POS=`noun`, Level=`B2`, Topic=`Society & Urban`): `chim bạch yến ((cũng) canary bird); rượu vang canari ((cũng) canary wine)`
13. **capital** (`capital`, POS=`adj`, Level=`B2`, Topic=`Environment & Climate`): `thủ đô, thủ phủ; chữ viết hoa`
14. **careful** (`careful`, POS=`adj`, Level=`B2`, Topic=`Psychology & Mind`): `cẩn thận, thận trọng, biết giữ gìn, biết lưu ý; kỹ lưỡng, chu đáo`
15. **careless** (`careless`, POS=`adj`, Level=`B2`, Topic=`Culture & Arts`): `không để ý, không lưu ý, không chú ý, sơ ý, không cẩn thận, cẩu thả; không chính xác; vô tư, không lo nghĩ`
16. **carrot** (`carrot`, POS=`noun`, Level=`B2`, Topic=`Environment & Climate`): `cây cà rốt; củ cà rốt; (từ lóng) tóc đỏ hoe; người tóc đỏ hoe`
17. **circle** (`circle`, POS=`verb`, Level=`B2`, Topic=`Society & Urban`): `đường tròn, hình tròn; sự tuần hoàn`
18. **company** (`company`, POS=`noun`, Level=`B2`, Topic=`Economy & Business`): `sự cùng đi; sự cùng ở; sự có bầu có bạn; khách, khách khứa`
19. **compare** (`compare`, POS=`noun`, Level=`B2`, Topic=`Education & Pedagogy`): `so, đối chiếu; so sánh`
20. **compass** (`compass`, POS=`verb`, Level=`B2`, Topic=`Technology & AI`): `com-pa ((cũng) a pair of compasses); la bàn`
21. **concert** (`concert`, POS=`noun`, Level=`B2`, Topic=`Culture & Arts`): `sự phối hợp, sự hoà hợp; buổi hoà nhạc`
22. **corner** (`corner`, POS=`verb`, Level=`B2`, Topic=`Work & Employment`): `góc (tường, nhà, phố...); nơi kín đáo, xó xỉnh; chỗ ẩn náu, chỗ giấu giếm`
23. **couple** (`couple`, POS=`verb`, Level=`B2`, Topic=`Technology & AI`): `đôi, cặp; đôi vợ chồng; cặp nam nữ (đã lấy nhau hoặc đã đính hôn); cặp nam nữ nhảy quốc tế`
24. **create** (`create`, POS=`verb`, Level=`B2`, Topic=`Economy & Business`): `tạo, tạo nên, tạo ra, tạo thành, sáng tạo; gây ra, làm`
25. **cupboard** (`cupboard`, POS=`noun`, Level=`B2`, Topic=`Psychology & Mind`): `tủ (có ngăn), tủ búp phê; mối tình vờ vịt (vì lợi)`
26. **cushion** (`cushion`, POS=`verb`, Level=`B2`, Topic=`Health & Medicine`): `cái đệm, cái nệm; đường biên bàn bi a`
27. **custom** (`custom`, POS=`noun`, Level=`B2`, Topic=`Society & Urban`): `phong tục, tục lệ; luật pháp theo tục lệ`
28. **dangerous** (`dangerous`, POS=`adj`, Level=`C1`, Topic=`Economy & Business`): `nguy hiểm; hiểm nghèo, nguy ngập, nguy cấp (bệnh); nham hiểm, lợi hại, dữ tợn`
29. **dentist** (`dentist`, POS=`noun`, Level=`B2`, Topic=`Psychology & Mind`): `thầy thuốc chữa răng; thợ trồng răng`
30. **differ** (`differ`, POS=`verb`, Level=`B2`, Topic=`Culture & Arts`): `+ from) khác, không giống; không đồng ý, không tán thành, bất đồng`

### 3e. `POS_MEANING` Mismatch & Nghĩa cổ/hiếm đứng đầu
- **Tổng số từ bị gắn cờ**: **`350` từ**

#### 30 Mẫu Bản Ghi dính `POS_MEANING`:
1. **administer** (`administer`, POS=`verb`): `quản trị, thi hành, cấp phát` — Lý do: `pos="verb" nhưng nghĩa bắt đầu bằng dấu hiệu danh từ ("quản trị")`
2. **alternative** (`alternative`, POS=`noun`): `giải pháp thay thế` — Lý do: `pos="noun" nhưng nghĩa bắt đầu bằng "giải pháp thay thế"`
3. **acquainted** (`acquainted`, POS=`adj`): `+ with) quen biết, quen thuộc (với)` — Lý do: `MALFORMED_DICTIONARY_PREFIX_PAREN`
4. **adult** (`adult`, POS=`adj`): `người lớn, người đã trưởng thành; trưởng thành` — Lý do: `pos="adj" nhưng nghĩa bắt đầu bằng dấu hiệu danh từ ("người lớn")`
5. **advertise** (`advertise`, POS=`verb`): `báo cho biết, báo cho ai biết trước; quảng cáo (hàng)` — Lý do: `pos="verb" nhưng nghĩa bắt đầu bằng dấu hiệu danh từ ("báo cho biết")`
6. **anchor** (`anchor`, POS=`verb`): `cái neo, mỏ neo; neo sắt, mấu neo` — Lý do: `pos="verb" nhưng nghĩa bắt đầu bằng dấu hiệu danh từ ("cái neo")`
7. **announce** (`announce`, POS=`verb`): `báo, loan báo, thông tri; công bố, tuyên bố` — Lý do: `pos="verb" nhưng nghĩa bắt đầu bằng dấu hiệu danh từ ("báo")`
8. **article** (`article`, POS=`verb`): `bài báo; điều khoản, mục` — Lý do: `pos="verb" nhưng nghĩa bắt đầu bằng dấu hiệu danh từ ("bài báo")`
9. **bead** (`bead`, POS=`verb`): `hạt hột (của chuỗi hạt); giọt, hạt` — Lý do: `pos="verb" nhưng nghĩa bắt đầu bằng dấu hiệu danh từ ("hạt hột (của chuỗi hạt)")`
10. **bill** (`bill`, POS=`verb`): `cái kéo liềm (để tỉa cành cây trên cao); cái kích (một thứ vũ khí)` — Lý do: `pos="verb" nhưng nghĩa bắt đầu bằng dấu hiệu danh từ ("cái kéo liềm (để tỉa cành cây trên cao)")`
11. **blink** (`blink`, POS=`verb`): `cái nháy mắt, cái chớp mắt; ánh lửa chập chờn, ánh lửa lung linh, ánh sáng nhấp nháy` — Lý do: `pos="verb" nhưng nghĩa bắt đầu bằng dấu hiệu danh từ ("cái nháy mắt")`
12. **bloom** (`bloom`, POS=`verb`): `hoa; sự ra hoa` — Lý do: `pos="verb" nhưng nghĩa bắt đầu bằng dấu hiệu danh từ ("hoa")`
13. **blossom** (`blossom`, POS=`verb`): `hoa (của cây ăn quả); sự hứa hẹn, niềm hy vọng` — Lý do: `pos="verb" nhưng nghĩa bắt đầu bằng dấu hiệu danh từ ("hoa (của cây ăn quả)")`
14. **blunder** (`blunder`, POS=`noun`): `sai lầm ngớ ngẩn, sơ suất nghiêm trọng do bất cẩn` — Lý do: `pos="noun" nhưng nghĩa bắt đầu bằng "sai lầm ngớ ngẩn"`
15. **bolt** (`bolt`, POS=`adv`): `cái sàng, máy sàng; cái rây; sàng; rây` — Lý do: `pos="adv" nhưng nghĩa bắt đầu bằng dấu hiệu danh từ ("cái sàng")`
16. **bourgeois** (`bourgeois`, POS=`adj`): `người tư sản; giai cấp tư sản` — Lý do: `pos="adj" nhưng nghĩa bắt đầu bằng dấu hiệu danh từ ("người tư sản")`
17. **bowl** (`bowl`, POS=`verb`): `cái bát; bát (đầy)` — Lý do: `pos="verb" nhưng nghĩa bắt đầu bằng dấu hiệu danh từ ("cái bát")`
18. **brace** (`brace`, POS=`verb`): `vật (để) nối; trụ chống, thanh giằng` — Lý do: `pos="verb" nhưng nghĩa bắt đầu bằng dấu hiệu danh từ ("vật (để) nối")`
19. **brilliant** (`brilliant`, POS=`noun`): `sáng chói, chói loà; rực rỡ; tài giỏi, lỗi lạc` — Lý do: `pos="noun" nhưng nghĩa bắt đầu bằng "sáng chói"`
20. **bump** (`bump`, POS=`adv`): `tiếng vạc kêu; kêu (vạc); kêu như vạc` — Lý do: `pos="adv" nhưng nghĩa bắt đầu bằng dấu hiệu danh từ ("tiếng vạc kêu")`
21. **butter** (`butter`, POS=`verb`): `lời nịnh hót; sự bợ đỡ, sự nịnh nọt đê tiện; làm ra bộ đoan trang; màu mè` — Lý do: `pos="verb" nhưng nghĩa bắt đầu bằng dấu hiệu danh từ ("lời nịnh hót")`
22. **buzz** (`buzz`, POS=`verb`): `tiếng vo vo (sâu bọ); tiếng vù vù (máy bay); tiếng rì rầm; tiêng ồn ào; tin đồn` — Lý do: `pos="verb" nhưng nghĩa bắt đầu bằng dấu hiệu danh từ ("tiếng vo vo (sâu bọ)")`
23. **bypass** (`bypass`, POS=`verb`): `đường vòng (để tránh một vị trí nào trên đường chính, để tránh ùn xe lại...); đường rẽ, sun` — Lý do: `pos="verb" nhưng nghĩa bắt đầu bằng dấu hiệu danh từ ("đường vòng (để tránh một vị trí nào trên đường chính")`
24. **canary** (`canary`, POS=`noun`): `chim bạch yến ((cũng) canary bird); rượu vang canari ((cũng) canary wine)` — Lý do: `ARCHAIC_OR_RARE_SENSE_FIRST`
25. **cane** (`cane`, POS=`verb`): `cây trúc, cây mía ((cũng) sugar cane); cây lau; cây mây, sợi mây (để đan mặt ghế...)` — Lý do: `pos="verb" nhưng nghĩa bắt đầu bằng dấu hiệu danh từ ("cây trúc")`
26. **carol** (`carol`, POS=`verb`): `bài hát mừng ((thường) vào dịp lễ Nô-en); tiếng hót ríu rít (chim)` — Lý do: `pos="verb" nhưng nghĩa bắt đầu bằng dấu hiệu danh từ ("bài hát mừng ((thường) vào dịp lễ nô-en)"), ARCHAIC_OR_RARE_SENSE_FIRST`
27. **carrier** (`carrier`, POS=`noun`): `pigeon); người đưa, người mang; người chuyên chở` — Lý do: `MALFORMED_DICTIONARY_PREFIX_PAREN`
28. **cemetery** (`cemetery`, POS=`noun`): `nghĩa trang, nghĩa địa` — Lý do: `pos="noun" nhưng nghĩa bắt đầu bằng "nghĩa trang"`
29. **certainty** (`certainty`, POS=`noun`): `điều chắc chắn; vật đã nắm trong tay` — Lý do: `pos="noun" nhưng nghĩa bắt đầu bằng "điều chắc chắn"`
30. **champion** (`champion`, POS=`adj`): `người vô địch, nhà quán quân; được giải nhất; vô địch, quán quân` — Lý do: `pos="adj" nhưng nghĩa bắt đầu bằng dấu hiệu danh từ ("người vô địch")`

### 3f. `TOPIC_SANITY` (Chủ đề không khớp với nghĩa thực tế của từ)
- **Tổng số từ bị gắn cờ**: **`46` từ**

#### 30 Mẫu Bản Ghi dính `TOPIC_SANITY`:
1. **blanket** (`blanket`, POS=`verb`, Topic=`Society & Urban`): `mền, chăn; lớp phủ` — Lý do: `HOUSEHOLD_OBJECT_IN_ACADEMIC_TOPIC (word="blanket", topic="Society & Urban")`
2. **canary** (`canary`, POS=`noun`, Topic=`Society & Urban`): `chim bạch yến ((cũng) canary bird); rượu vang canari ((cũng) canary wine)` — Lý do: `ANIMAL_PLANT_IN_NON_ENV_TOPIC (word="canary", topic="Society & Urban")`
3. **circle** (`circle`, POS=`verb`, Topic=`Society & Urban`): `đường tròn, hình tròn; sự tuần hoàn` — Lý do: `FOOD_FRUIT_DISH_IN_WRONG_TOPIC (word="circle", topic="Society & Urban")`
4. **doll** (`doll`, POS=`verb`, Topic=`Society & Urban`): `con búp bê ((nghĩa đen) & (nghĩa bóng)); diện, mặc quần áo đẹp` — Lý do: `HOUSEHOLD_OBJECT_IN_ACADEMIC_TOPIC (word="doll", topic="Society & Urban")`
5. **outlandish** (`outlandish`, POS=`adj`, Topic=`Society & Urban`): `của người nước ngoài; xa xôi, hẻo lánh` — Lý do: `FOOD_FRUIT_DISH_IN_WRONG_TOPIC (word="outlandish", topic="Society & Urban")`
6. **curtain** (`modern_lex_0208`, POS=`verb`, Topic=`Society & Urban`): `Màn cửa` — Lý do: `HOUSEHOLD_OBJECT_IN_ACADEMIC_TOPIC (word="curtain", topic="Society & Urban")`
7. **drum** (`modern_lex_0262`, POS=`verb`, Topic=`Society & Urban`): `Cái trống` — Lý do: `FOOD_FRUIT_DISH_IN_WRONG_TOPIC (word="drum", topic="Society & Urban")`
8. **fill** (`modern_lex_0289`, POS=`verb`, Topic=`Society & Urban`): `Cái làm đầy; cái đủ để nhồi đầy` — Lý do: `FOOD_FRUIT_DISH_IN_WRONG_TOPIC (word="fill", topic="Society & Urban")`
9. **front** (`modern_lex_0319`, POS=`verb`, Topic=`Society & Urban`): `Cái trán` — Lý do: `FOOD_FRUIT_DISH_IN_WRONG_TOPIC (word="front", topic="Society & Urban")`
10. **hitch** (`modern_lex_0364`, POS=`verb`, Topic=`Society & Urban`): `Cái giật mạnh bất ngờ, cái đẩy mạnh bất ngờ, cái kéo mạnh bất ngờ` — Lý do: `FOOD_FRUIT_DISH_IN_WRONG_TOPIC (word="hitch", topic="Society & Urban")`
11. **look** (`modern_lex_0450`, POS=`verb`, Topic=`Society & Urban`): `Cái nhìn, cái ngó, cái dòm` — Lý do: `FOOD_FRUIT_DISH_IN_WRONG_TOPIC (word="look", topic="Society & Urban")`
12. **manner** (`modern_lex_0463`, POS=`noun`, Topic=`Society & Urban`): `Cách, lối, kiểu` — Lý do: `FOOD_FRUIT_DISH_IN_WRONG_TOPIC (word="manner", topic="Society & Urban")`
13. **quick** (`modern_lex_0580`, POS=`adv`, Topic=`Society & Urban`): `Thịt mềm (dưới móng tay, móng chân, trong vết thương)` — Lý do: `FOOD_FRUIT_DISH_IN_WRONG_TOPIC (word="quick", topic="Society & Urban")`
14. **rasp** (`modern_lex_0588`, POS=`verb`, Topic=`Society & Urban`): `Cái giũa gỗ` — Lý do: `FOOD_FRUIT_DISH_IN_WRONG_TOPIC (word="rasp", topic="Society & Urban")`
15. **ring** (`modern_lex_0626`, POS=`verb`, Topic=`Society & Urban`): `Cái nhẫn` — Lý do: `FOOD_FRUIT_DISH_IN_WRONG_TOPIC (word="ring", topic="Society & Urban")`
16. **salt** (`modern_lex_0649`, POS=`verb`, Topic=`Society & Urban`): `Muối` — Lý do: `FOOD_FRUIT_DISH_IN_WRONG_TOPIC (word="salt", topic="Society & Urban")`
17. **slap** (`modern_lex_0718`, POS=`adv`, Topic=`Society & Urban`): `Cái vỗ, cái đập (bằng bàn tay)` — Lý do: `FOOD_FRUIT_DISH_IN_WRONG_TOPIC (word="slap", topic="Society & Urban")`
18. **slit** (`modern_lex_0726`, POS=`verb`, Topic=`Society & Urban`): `Đường rạch, khe hở, kẻ hở` — Lý do: `FOOD_FRUIT_DISH_IN_WRONG_TOPIC (word="slit", topic="Society & Urban")`
19. **smite** (`modern_lex_0736`, POS=`verb`, Topic=`Society & Urban`): `Cái đánh cái đập` — Lý do: `FOOD_FRUIT_DISH_IN_WRONG_TOPIC (word="smite", topic="Society & Urban")`
20. **smitten** (`modern_lex_0737`, POS=`verb`, Topic=`Society & Urban`): `Cái đánh cái đập` — Lý do: `FOOD_FRUIT_DISH_IN_WRONG_TOPIC (word="smitten", topic="Society & Urban")`
21. **snatch** (`modern_lex_0743`, POS=`verb`, Topic=`Society & Urban`): `Cái nắm lấy, cái vồ lấy` — Lý do: `FOOD_FRUIT_DISH_IN_WRONG_TOPIC (word="snatch", topic="Society & Urban")`
22. **spit** (`modern_lex_0782`, POS=`noun`, Topic=`Society & Urban`): `Cái xiên (nướng thịt trong lò quay)` — Lý do: `FOOD_FRUIT_DISH_IN_WRONG_TOPIC (word="spit", topic="Society & Urban")`
23. **spoon** (`modern_lex_0788`, POS=`verb`, Topic=`Society & Urban`): `Cái thìa` — Lý do: `FOOD_FRUIT_DISH_IN_WRONG_TOPIC (word="spoon", topic="Society & Urban"), HOUSEHOLD_OBJECT_IN_ACADEMIC_TOPIC (word="spoon", topic="Society & Urban")`
24. **stick** (`modern_lex_0818`, POS=`verb`, Topic=`Society & Urban`): `Cái gậy` — Lý do: `FOOD_FRUIT_DISH_IN_WRONG_TOPIC (word="stick", topic="Society & Urban")`
25. **streak** (`modern_lex_0835`, POS=`verb`, Topic=`Society & Urban`): `Đường sọc, vệt` — Lý do: `FOOD_FRUIT_DISH_IN_WRONG_TOPIC (word="streak", topic="Society & Urban")`
26. **stuck** (`modern_lex_0852`, POS=`verb`, Topic=`Society & Urban`): `Cái gậy` — Lý do: `FOOD_FRUIT_DISH_IN_WRONG_TOPIC (word="stuck", topic="Society & Urban")`
27. **swim** (`modern_lex_0885`, POS=`verb`, Topic=`Society & Urban`): `Bơi lội, lướt trên mặt nước` — Lý do: `FOOD_FRUIT_DISH_IN_WRONG_TOPIC (word="swim", topic="Society & Urban")`
28. **table** (`modern_lex_0891`, POS=`verb`, Topic=`Society & Urban`): `Cái bàn` — Lý do: `FOOD_FRUIT_DISH_IN_WRONG_TOPIC (word="table", topic="Society & Urban")`
29. **thank** (`modern_lex_0910`, POS=`verb`, Topic=`Society & Urban`): `Cám ơn, biết ơn` — Lý do: `FOOD_FRUIT_DISH_IN_WRONG_TOPIC (word="thank", topic="Society & Urban")`
30. **truck** (`modern_lex_0986`, POS=`verb`, Topic=`Society & Urban`): `Trao đổi, đổi chác buôn bán` — Lý do: `VEHICLE_TRANSPORT_IN_SOCIETY_OR_EDU (word="truck", topic="Society & Urban")`

---

## MỤC 4: TRUY VẾT "MỐC PHASE 3 → HIỆN TẠI + NGUỒN" CHO `truck`, `pineapple`, `regret`, `overcome`

### Từ: `truck`
| Mốc dữ liệu | ID | POS | Level | Topic | Meaning | Detailed Note | Collocations | Example EN |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **preSanitize_3650** | *(không có)* | - | - | - | - | - | - | - |
| **postPhase3_4984** | `modern_lex_0986` | `verb` | `B1` | `High-Frequency Idioms & Phrasal Verbs` | Sự trao đổi, sự đổi chác | `` | [] | *(trống)* |
| **phase6Rejected_5000** | `modern_lex_0986` | `verb` | `B1` | `High-Frequency Idioms & Phrasal Verbs` | Sự trao đổi, sự đổi chác | `` | ["to have no truck with (không có quan hệ gì với, không có dính dáng gì đến)","hope to truck independently (hy vọng sự trao đổi một cách độc lập)","agree to truck openly (đồng ý sự trao đổi một cách công khai)"] | Inspection crews preferred to truck internal records beyond provincial capitals. |
| **preR4_4984** | *(không có)* | - | - | - | - | - | - | - |
| **preSyncExternal_5000** | `modern_lex_0986` | `verb` | `B1` | `Society & Urban` | Trao đổi, đổi chác buôn bán | `` | [] | *(trống)* |
| **current_5213** | `modern_lex_0986` | `verb` | `B1` | `Society & Urban` | Trao đổi, đổi chác buôn bán | `[IELTS Register Bridge] Từ vựng học thuật chủ đề Society & Urban, giúp nâng cấp diễn đạt chuẩn C1 trong IELTS Writing và Speaking.` | ["timely truck within ecological sanctuaries (trao đổi kịp thời và đúng lúc trong các khu bảo tồn sinh thái)","thorough truck across telecommunications grids (trao đổi kỹ lưỡng và thấu đáo trên mạng lưới viễn thông)","feasible truck during municipal elections (trao đổi có tính khả thi cao trong các cuộc bầu cử địa phương)"] | Renewable energy analysts confirmed the durability and relevance of truck through rigorous stress testing. |

### Từ: `pineapple`
| Mốc dữ liệu | ID | POS | Level | Topic | Meaning | Detailed Note | Collocations | Example EN |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **preSanitize_3650** | `pineapple` | `noun` | `C1` | `` | quả dứa; cây dứa | `IELTS Education - large sweet fleshy tropical fruit with a terminal tuft of stiff leaves.` | ["significant pineapple","role of pineapple","promote pineapple"] | The steady development of pineapple is crucial for sustainable economic prosperity. |
| **postPhase3_4984** | `pineapple` | `noun` | `C1` | `` | quả dứa; cây dứa | `` | [] | *(trống)* |
| **phase6Rejected_5000** | `pineapple` | `noun` | `C1` | `` | quả dứa; cây dứa | `` | ["document chronic pineapple (lập tư liệu quả dứa kéo dài)","resolve chronic pineapple (giải quyết quả dứa kéo dài)","strengthen chronic pineapple (củng cố quả dứa kéo dài)"] | Beyond commercial harbors, veterinary doctors decisively resolved the document chronic pineapple in workshops to enhance digital resilience. |
| **preR4_4984** | *(không có)* | - | - | - | - | - | - | - |
| **preSyncExternal_5000** | `pineapple` | `noun` | `C1` | `Education & Pedagogy` | quả dứa; cây dứa | `` | [] | *(trống)* |
| **current_5213** | `pineapple` | `noun` | `C1` | `Education & Pedagogy` | quả dứa; cây dứa | `[IELTS Register Bridge] Từ vựng học thuật chủ đề Education & Pedagogy, giúp nâng cấp diễn đạt chuẩn C1 trong IELTS Writing và Speaking.` | ["unwavering pineapple within biomedical labs (quả dứa kiên định không lay chuyển trong các phòng thí nghiệm y sinh)","multifaceted pineapple across heritage districts (quả dứa đa chiều và nhiều khía cạnh trên khắp các khu phố di sản)","far-reaching pineapple during vocational workshops (quả dứa có tầm ảnh hưởng sâu rộng trong các buổi thực hành hướng nghiệp)"] | Wildlife conservation wardens highlighted the structural relevance of pineapple within modern institutional reforms. |

### Từ: `regret`
| Mốc dữ liệu | ID | POS | Level | Topic | Meaning | Detailed Note | Collocations | Example EN |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **preSanitize_3650** | *(không có)* | - | - | - | - | - | - | - |
| **postPhase3_4984** | `modern_lex_0602` | `verb` | `B2` | `High-Frequency Idioms & Phrasal Verbs` | Lòng thương tiếc | `` | [] | *(trống)* |
| **phase6Rejected_5000** | `modern_lex_0602` | `verb` | `B2` | `High-Frequency Idioms & Phrasal Verbs` | Lòng thương tiếc | `` | ["to express regret for (xin lỗi)","I regret being unable to came (tôi tiếc là không thể đến được)","I regret to inform you that (tôi lấy làm tiếc báo để ông hay rằng)"] | I express my regret for what I have done. |
| **preR4_4984** | *(không có)* | - | - | - | - | - | - | - |
| **preSyncExternal_5000** | `modern_lex_0602` | `verb` | `B2` | `Society & Urban` | Lòng thương tiếc | `` | ["to express regret for (xin lỗi)","I regret being unable to came (tôi tiếc là không thể đến được)","I regret to inform you that (tôi lấy làm tiếc báo để ông hay rằng)"] | I express my regret for what I have done. |
| **current_5213** | `modern_lex_0602` | `verb` | `B2` | `Society & Urban` | Lòng thương tiếc | `[IELTS Register Bridge] Từ vựng học thuật chủ đề Society & Urban, giúp nâng cấp diễn đạt chuẩn C1 trong IELTS Writing và Speaking.` | ["to express regret for (xin lỗi)","I regret being unable to came (tôi tiếc là không thể đến được)","I regret to inform you that (tôi lấy làm tiếc báo để ông hay rằng)"] | I express my regret for what I have done. |

### Từ: `overcome`
| Mốc dữ liệu | ID | POS | Level | Topic | Meaning | Detailed Note | Collocations | Example EN |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **preSanitize_3650** | `overcome` | `adj` | `B2` | `` | thắng, chiến thắng; vượt qua, khắc phục (khó khăn...) | `IELTS Technology - defeat another in competition or conflict; conquer; prevail over.` | ["overcome by hunger","highly overcome","overcome impact"] | The research revealed a overcome correlation between early education and long-term success. |
| **postPhase3_4984** | `overcome` | `adj` | `B2` | `` | thắng, chiến thắng; vượt qua, khắc phục (khó khăn...) | `` | ["overcome by hunger"] | *(trống)* |
| **phase6Rejected_5000** | `overcome` | `adj` | `B2` | `` | thắng, chiến thắng; vượt qua, khắc phục (khó khăn...) | `` | ["overcome by hunger","gradually somewhat overcome (phần nào thắng từ từ)","strictly somewhat overcome (phần nào thắng nghiêm ngặt)"] | Merchant sailors acted remarkably overcome in public inside regional hospitals. |
| **preR4_4984** | *(không có)* | - | - | - | - | - | - | - |
| **preSyncExternal_5000** | `overcome` | `adj` | `B2` | `Technology & AI` | thắng, chiến thắng; vượt qua, khắc phục (khó khăn...) | `` | ["overcome by hunger"] | *(trống)* |
| **current_5213** | `overcome` | `adj` | `B2` | `Technology & AI` | thắng, chiến thắng; vượt qua, khắc phục (khó khăn...) | `[IELTS Register Bridge] Từ vựng học thuật trọng tâm chủ đề Technology & AI, ứng dụng trực tiếp trong IELTS Writing Task 2 và Speaking Part 3.` | ["overcome by hunger (biểu hiện thắng trên khắp mạng lưới hậu cần vận tải)"] | Public health epidemiologists monitored seasonal fluctuations involving overcome at high-altitude monitoring stations. |

---

## MỤC 5: XÁC NHẬN TRẠNG THÁI SUPABASE IMPORT
- **Xác nhận**: File `_audit/08_SUPABASE_IMPORT/03_vocabulary.cleaned.json` **CHƯA ĐƯỢC NHẬP** lên Supabase (chỉ mới được xuất cục bộ trên ổ đĩa trong bước trước).
- **Cam kết**: Tuyệt đối **KHÔNG** nhập file này lên Supabase.
