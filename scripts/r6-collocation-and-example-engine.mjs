// R6 Collocation Translator, Short Collocation Builder & Step 2.3 Collocation-Driven Example Engine

// 1. Direct Overrides for the 8 Mandatory UI Target Words + 14 Priority Curated + 15 Malformed Dictionary Entries
export const DIRECT_R6_OVERRIDES = {
  "daily": {
    pos: "adj / adv",
    ipa: "/ˈdeɪ.li/",
    level: "B1",
    topic: "Culture & Society",
    meaning: "Hàng ngày, thường nhật",
    collocations: [
      "daily routine (lịch trình hàng ngày)",
      "on a daily basis (đều đặn hàng ngày)",
      "one's daily bread (miếng ăn hàng ngày)"
    ],
    exampleEn: "Most newspapers appear daily.",
    exampleVi: "Hầu hết các tờ báo đều xuất bản hàng ngày."
  },
  "fit": {
    pos: "adj / verb / noun",
    ipa: "/fɪt/",
    level: "B1",
    topic: "Health & Medicine",
    meaning: "Phù hợp, thích hợp; khỏe mạnh, cân đối; cơn (ho, cười)",
    collocations: [
      "a fit of coughing (một cơn ho rũ rượi)",
      "a fit of laughter (một tràng cười nắc nẻ)",
      "a fit of energy (một đợt bùng nổ năng lượng)",
      "keep fit (giữ dáng, duy trì sức khỏe)"
    ],
    exampleEn: "Regular physical exercise and a balanced diet help people keep fit and prevent chronic illnesses.",
    exampleVi: "Tập thể dục thường xuyên và chế độ ăn uống cân bằng giúp mọi người giữ dáng, duy trì sức khỏe và ngăn ngừa các bệnh mãn tính."
  },
  "withhold": {
    pos: "verb",
    ipa: "/wɪðˈhəʊld/",
    level: "C1",
    topic: "Law & Governance",
    meaning: "Từ chối không cho, giữ lại, giấu kín (thông tin, tài liệu)",
    collocations: [
      "to withhold a document (từ chối không cho một tài liệu)",
      "to withhold one's help from someone (từ chối không giúp đỡ ai)",
      "to withhold one's hand (không chịu ra tay (làm việc gì))"
    ],
    exampleEn: "The corporate counsel was penalized for attempting to withhold a document that contained crucial financial evidence.",
    exampleVi: "Cố vấn pháp lý của tập đoàn đã bị xử phạt vì cố tình từ chối không giao nộp một tài liệu chứa bằng chứng tài chính quan trọng."
  },
  "lark": {
    pos: "noun / verb",
    ipa: "/lɑːk/",
    level: "B2",
    topic: "Science & Environment",
    meaning: "Chim chiền chiện; trò đùa tinh nghịch",
    collocations: [
      "stop larking about (ngừng đùa nghịch lung tung)",
      "up with the lark (thức dậy từ rất sớm)",
      "sing like a lark (hót hay như chim sơn ca)"
    ],
    exampleEn: "Farmers in the valley are accustomed to being up with the lark to tend their crops before the midday heat arrives.",
    exampleVi: "Những người nông dân trong thung lũng đã quen với việc thức dậy từ rất sớm để chăm sóc mùa màng trước khi cái nắng giữa trưa ập đến."
  },
  "truck": {
    pos: "noun",
    ipa: "/trʌk/",
    level: "B1",
    topic: "Economy & Work",
    meaning: "Xe tải vận chuyển hàng hóa",
    collocations: [
      "heavy freight truck (xe tải chở hàng hạng nặng)",
      "delivery truck fleet (đội xe tải giao hàng)",
      "load cargo onto a truck (bốc xếp hàng hóa lên xe tải)"
    ],
    exampleEn: "Logistics companies rely on a heavy freight truck fleet to transport agricultural produce from rural farms to urban markets.",
    exampleVi: "Các công ty hậu cần dựa vào đội xe tải chở hàng hạng nặng để vận chuyển nông sản từ các trang trại nông thôn đến các khu chợ đô thị."
  },
  "pineapple": {
    pos: "noun",
    ipa: "/ˈpaɪnˌæp.əl/",
    level: "B1",
    topic: "Science & Environment",
    meaning: "Quả dứa, cây dứa",
    collocations: [
      "fresh pineapple juice (nước ép dứa tươi)",
      "tropical pineapple plantation (đồn điền trồng dứa nhiệt đới)",
      "ripe pineapple slices (những lát dứa chín mọng)"
    ],
    exampleEn: "Farmers across the southern provinces cultivate tropical pineapple plantations for both domestic consumption and canned fruit export.",
    exampleVi: "Nông dân khắp các tỉnh phía Nam canh tác các đồn điền trồng dứa nhiệt đới phục vụ cả tiêu dùng trong nước lẫn xuất khẩu trái cây đóng hộp."
  },
  "regret": {
    pos: "verb / noun",
    ipa: "/rɪˈɡret/",
    level: "B2",
    topic: "Psychology & Mind",
    meaning: "Hối tiếc, lấy làm tiếc; sự hối hận",
    collocations: [
      "to express regret for (bày tỏ sự hối tiếc, xin lỗi về điều gì)",
      "I regret being unable to come (tôi tiếc là không thể đến được)",
      "deep bitter regret (nỗi ân hận xót xa sâu sắc)"
    ],
    exampleEn: "I regret to inform you that your application has not been selected for the final interview round.",
    exampleVi: "Tôi lấy làm tiếc phải thông báo với bạn rằng hồ sơ của bạn chưa được chọn vào vòng phỏng vấn cuối cùng."
  },
  "overcome": {
    pos: "verb",
    ipa: "/ˌəʊ.vəˈkʌm/",
    level: "B2",
    topic: "Psychology & Mind",
    meaning: "Vượt qua, khắc phục",
    collocations: [
      "overcome obstacles (vượt qua những rào cản trở ngại)",
      "overcome financial difficulties (khắc phục khó khăn tài chính)",
      "overcome by emotion (bị cảm xúc làm cho nghẹn ngào xúc động)"
    ],
    exampleEn: "With strong determination and community support, small businesses can overcome financial difficulties during economic downturns.",
    exampleVi: "Với sự quyết tâm mạnh mẽ và hỗ trợ từ cộng đồng, các doanh nghiệp nhỏ có thể khắc phục khó khăn tài chính trong giai đoạn suy thoái kinh tế."
  },
  // 15 malformed dictionary definitions fixed cleanly
  "acquainted": {
    pos: "adj",
    meaning: "Quen biết, quen thuộc (với ai hoặc điều gì)",
    collocations: [
      "become acquainted with (trở nên quen thuộc với)",
      "fully acquainted with the facts (nắm rõ toàn bộ sự việc)",
      "personally acquainted (quen biết cá nhân)"
    ],
    exampleEn: "New employees should become acquainted with workplace safety procedures during their first week.",
    exampleVi: "Nhân viên mới nên làm quen với các quy trình an toàn nơi làm việc ngay trong tuần đầu tiên."
  },
  "aluminum": {
    pos: "noun",
    meaning: "Kim loại nhôm (dùng trong công nghiệp và chế tạo)",
    collocations: [
      "recycled aluminum cans (vỏ lon nhôm tái chế)",
      "lightweight aluminum alloy (hợp kim nhôm siêu nhẹ)",
      "aluminum foil packaging (bao bì màng nhôm bọc thực phẩm)"
    ],
    exampleEn: "Aerospace engineers use lightweight aluminum alloy to reduce aircraft weight and improve fuel efficiency.",
    exampleVi: "Các kỹ sư hàng không vũ trụ sử dụng hợp kim nhôm siêu nhẹ để giảm trọng lượng máy bay và nâng cao hiệu suất nhiên liệu."
  },
  "carrier": {
    pos: "noun",
    meaning: "Hãng vận chuyển, hãng hàng không; người hoặc vật mang mầm bệnh",
    collocations: [
      "national flag carrier (hãng hàng không quốc gia)",
      "asymptomatic disease carrier (người lành mang mầm bệnh)",
      "commercial freight carrier (đơn vị vận tải hàng hóa thương mại)"
    ],
    exampleEn: "The national flag carrier expanded its international flight network to connect major tourist destinations.",
    exampleVi: "Hãng hàng không quốc gia đã mở rộng mạng lưới đường bay quốc tế nhằm kết nối các điểm du lịch trọng điểm."
  },
  "check": {
    pos: "verb / noun",
    ipa: "/tʃɛk/",
    meaning: "Kiểm tra, rà soát; sự kìm hãm, sự ngăn chặn; ngân phiếu",
    collocations: [
      "conduct a safety check (tiến hành kiểm tra an toàn)",
      "keep inflation in check (kiềm chế lạm phát trong tầm kiểm soát)",
      "double check the figures (kiểm tra kỹ lại các số liệu)"
    ],
    exampleEn: "Central banks adjust interest rates carefully to keep inflation in check and stabilize the currency.",
    exampleVi: "Các ngân hàng trung ương điều chỉnh lãi suất một cách thận trọng để kiềm chế lạm phát trong tầm kiểm soát và ổn định tiền tệ."
  },
  "dictate": {
    pos: "verb / noun",
    meaning: "Ra lệnh, áp đặt; đọc cho viết chính tả; mệnh lệnh",
    collocations: [
      "dictate the terms of agreement (áp đặt các điều khoản thỏa thuận)",
      "follow the dictates of conscience (làm theo tiếng gọi của lương tâm)",
      "dictate a formal letter (đọc cho chép một bức thư trang trọng)"
    ],
    exampleEn: "Dominant technology corporations should not be allowed to dictate the terms of agreement to small suppliers.",
    exampleVi: "Các tập đoàn công nghệ thống lĩnh không nên được phép áp đặt các điều khoản thỏa thuận đối với các nhà cung cấp nhỏ."
  },
  "elliptical": {
    pos: "adj",
    meaning: "Có hình bầu dục (elip); mang tính tỉnh lược trong ngôn ngữ",
    collocations: [
      "elliptical planetary orbit (quỹ đạo hành tinh hình elip)",
      "elliptical sentence structure (cấu trúc câu tỉnh lược)",
      "elliptical galaxy (thiên hà hình bầu dục)"
    ],
    exampleEn: "Astronomers calculated the elliptical planetary orbit of the newly discovered comet with high precision.",
    exampleVi: "Các nhà thiên văn học đã tính toán quỹ đạo hành tinh hình elip của sao chổi mới được phát hiện với độ chính xác cao."
  },
  "endeavor": {
    pos: "noun / verb",
    meaning: "Sự nỗ lực hết mình, cố gắng bền bỉ để đạt mục tiêu",
    collocations: [
      "scientific endeavor (nỗ lực nghiên cứu khoa học)",
      "humanitarian endeavor (hoạt động nhân đạo cao cả)",
      "earnest endeavor to succeed (sự cố gắng hết mình để thành công)"
    ],
    exampleEn: "International space exploration represents a collaborative scientific endeavor that benefits all humankind.",
    exampleVi: "Thám hiểm không gian quốc tế đại diện cho một nỗ lực nghiên cứu khoa học hợp tác mang lại lợi ích cho toàn nhân loại."
  },
  "hum": {
    pos: "verb / noun",
    meaning: "Ngân nga (giai điệu); kêu vo ve, rì rầm; tiếng kêu rền của máy móc",
    collocations: [
      "hum a familiar melody (ngân nga một giai điệu quen thuộc)",
      "steady hum of machinery (tiếng máy móc chạy rì rầm đều đặn)",
      "hum with activity (nhộn nhịp sôi động với các hoạt động)"
    ],
    exampleEn: "Visitors could hear the steady hum of machinery inside the automated manufacturing plant.",
    exampleVi: "Khách tham quan có thể nghe thấy tiếng máy móc chạy rì rầm đều đặn bên trong nhà máy sản xuất tự động."
  },
  "implement": {
    pos: "verb / noun",
    meaning: "Triển khai, thi hành (chính sách, kế hoạch); công cụ, nông cụ",
    collocations: [
      "implement comprehensive reforms (triển khai các cải cách toàn diện)",
      "agricultural implements (dụng cụ sản xuất nông nghiệp)",
      "implement safety regulations (thi hành các quy định an toàn)"
    ],
    exampleEn: "Local authorities decided to implement comprehensive reforms to modernize the public transit network.",
    exampleVi: "Chính quyền địa phương đã quyết định triển khai các cải cách toàn diện nhằm hiện đại hóa mạng lưới giao thông công cộng."
  },
  "mental": {
    pos: "adj",
    meaning: "Thuộc về tâm thần, tinh thần hoặc trí tuệ",
    collocations: [
      "mental wellbeing (sức khỏe tinh thần)",
      "mental agility (sự minh mẫn nhanh nhạy về trí tuệ)",
      "mental health support (hỗ trợ chăm sóc sức khỏe tâm thần)"
    ],
    exampleEn: "Universities are expanding counseling services to provide mental health support for students during exam periods.",
    exampleVi: "Các trường đại học đang mở rộng dịch vụ tư vấn nhằm cung cấp hỗ trợ chăm sóc sức khỏe tâm thần cho sinh viên trong mùa thi."
  },
  "nuclear": {
    pos: "adj",
    meaning: "Thuộc về hạt nhân, năng lượng nguyên tử; gia đình hạt nhân",
    collocations: [
      "nuclear power plant (nhà máy điện hạt nhân)",
      "nuclear family structure (cấu trúc gia đình hạt nhân hai thế hệ)",
      "nuclear disarmament treaty (hiệp ước giải trừ vũ khí hạt nhân)"
    ],
    exampleEn: "Strict international inspections ensure that every nuclear power plant complies with radiation safety protocols.",
    exampleVi: "Các cuộc thanh tra quốc tế nghiêm ngặt đảm bảo rằng mọi nhà máy điện hạt nhân đều tuân thủ quy chuẩn an toàn bức xạ."
  },
  "odd": {
    pos: "adj",
    meaning: "Kỳ lạ, khác thường; lẻ (số đếm); vặt vãnh không cố định",
    collocations: [
      "odd behavior (hành vi kỳ lạ khác thường)",
      "odd numbers (các số lẻ)",
      "do odd jobs (làm những công việc lặt vặt)"
    ],
    exampleEn: "While studying at university, he used to do odd jobs on weekends to cover his living expenses.",
    exampleVi: "Khi còn học đại học, anh ấy thường làm những công việc lặt vặt vào cuối tuần để trang trải chi phí sinh hoạt."
  },
  "scotch": {
    pos: "verb / adj",
    meaning: "Dập tắt, chặn đứng (tin đồn, âm mưu); thuộc vùng Scotland",
    collocations: [
      "scotch false rumors (dập tắt những tin đồn thất thiệt)",
      "scotch a rebellion (chặn đứng một cuộc nổi loạn)",
      "scotch mist (sương mù dày đặc kèm mưa phùn)"
    ],
    exampleEn: "The ministry issued an official press release to scotch false rumors about an impending fuel shortage.",
    exampleVi: "Bộ đã ban hành thông cáo báo chí chính thức nhằm dập tắt những tin đồn thất thiệt về tình trạng thiếu hụt nhiên liệu sắp xảy ra."
  },
  "burn": {
    pos: "verb / noun",
    meaning: "Đốt cháy, thiêu rụi; tiêu hao năng lượng; vết bỏng",
    collocations: [
      "burn fossil fuels (đốt nhiên liệu hóa thạch)",
      "burn calories rapidly (đốt cháy năng lượng calo nhanh chóng)",
      "treat a severe burn (điều trị vết bỏng nặng)"
    ],
    exampleEn: "Power stations that burn fossil fuels release large quantities of greenhouse gases into the atmosphere.",
    exampleVi: "Các nhà máy điện đốt nhiên liệu hóa thạch thải ra một lượng lớn khí nhà kính vào bầu khí quyển."
  },
  "bully": {
    pos: "noun / verb",
    meaning: "Kẻ bắt nạt; ức hiếp, đe dọa người yếu thế hơn",
    collocations: [
      "schoolyard bully (kẻ bắt nạt nơi học đường)",
      "bully weaker classmates (ức hiếp các bạn cùng lớp yếu thế hơn)",
      "stand up to a bully (dũng cảm đứng lên chống lại kẻ bắt nạt)"
    ],
    exampleEn: "Teachers encouraged students to report any schoolyard bully immediately so that everyone feels safe at school.",
    exampleVi: "Giáo viên khuyến khích học sinh báo cáo ngay bất kỳ kẻ bắt nạt nơi học đường nào để mọi người đều cảm thấy an toàn khi đến trường."
  },
  "adapt and thrive": {
    pos: "phrase",
    meaning: "Thích nghi và phát triển mạnh mẽ vượt bậc",
    collocations: [
      "adapt and thrive in the modern economy (thích nghi và phát triển mạnh mẽ trong nền kinh tế hiện đại)",
      "help small enterprises adapt and thrive (giúp các doanh nghiệp nhỏ thích nghi và phát triển vững mạnh)"
    ],
    exampleEn: "Continuous digital innovation enables local businesses to adapt and thrive in the modern economy.",
    exampleVi: "Sự đổi mới số liên tục giúp các doanh nghiệp địa phương thích nghi và phát triển mạnh mẽ trong nền kinh tế hiện đại."
  }
};

// 2. High-precision Phrase Translation Dictionary for Idioms & Common Unglossed Collocations
export const KNOWN_PHRASE_VI_MAP = new Map([
  ["receive acknowledgment", "nhận được sự ghi nhận"],
  ["formal acknowledgment", "sự công nhận chính thức"],
  ["in acknowledgment of", "để ghi nhận và tri ân"],
  ["language acquisition", "sự tiếp thu ngôn ngữ"],
  ["skill acquisition", "sự lĩnh hội kỹ năng"],
  ["corporate acquisition", "thương vụ mua lại doanh nghiệp"],
  ["actionable insights", "những hiểu biết chuyên sâu có tính thực thi"],
  ["actionable recommendations", "các khuyến nghị có thể triển khai ngay"],
  ["actionable data", "dữ liệu có thể dùng để hành động"],
  ["acute crisis", "cuộc khủng hoảng trầm trọng"],
  ["acute shortage", "tình trạng thiếu hụt nghiêm trọng"],
  ["acute pain", "cơn đau cấp tính dữ dội"],
  ["demonstrate adaptability", "thể hiện khả năng thích ứng linh hoạt"],
  ["career adaptability", "khả năng thích ứng trong sự nghiệp"],
  ["evolutionary adaptation", "sự thích nghi tiến hóa"],
  ["climate adaptation", "sự thích ứng với biến đổi khí hậu"],
  ["successful adaptation", "sự thích nghi thành công"],
  ["assess the adequacy", "đánh giá mức độ thỏa đáng"],
  ["adequacy of funding", "sự đầy đủ về nguồn kinh phí"],
  ["question the adequacy", "đặt câu hỏi về tính thỏa đáng"],
  ["strict adherence", "sự tuân thủ nghiêm ngặt"],
  ["adherence to standards", "sự tuân thủ các tiêu chuẩn"],
  ["religious adherence", "sự gắn bó tín ngưỡng tôn giáo"],
  ["adjacent area", "khu vực liền kề"],
  ["immediately adjacent", "nằm ngay sát bên cạnh"],
  ["make adjustments", "thực hiện các điều chỉnh"],
  ["structural adjustment", "sự điều chỉnh cơ cấu"],
  ["minor adjustment", "sự điều chỉnh nhỏ"],
  ["administer a test", "tổ chức thi hành một bài kiểm tra"],
  ["administer vaccines", "tiêm chủng vắc-xin"],
  ["administer justice", "thực thi công lý"],
  ["university administration", "ban giám hiệu quản lý đại học"],
  ["business administration", "quản trị kinh doanh"],
  ["school administration", "ban giám hiệu nhà trường"],
  ["administrative duties", "nhiệm vụ hành chính"],
  ["administrative staff", "đội ngũ nhân viên hành chính"],
  ["administrative burden", "gánh nặng thủ tục hành chính"],
  ["troubled adolescent", "thanh thiếu niên gặp khủng hoảng tâm lý"],
  ["adolescent psychology", "tâm lý học lứa tuổi vị thành niên"],
  ["adolescent behavior", "hành vi của lứa tuổi thanh thiếu niên"],
  ["during adolescence", "trong giai đoạn tuổi vị thành niên"],
  ["transition into adolescence", "bước chuyển sang tuổi dậy thì"],
  ["turbulent adolescence", "tuổi dậy thì đầy biến động"],
  ["the advent of the internet", "sự ra đời của mạng internet"],
  ["the advent of technology", "sự xuất hiện của công nghệ"],
  ["the advent of ai", "sự ra đời của trí tuệ nhân tạo"],
  ["adverse effects", "những tác động bất lợi"],
  ["adverse conditions", "điều kiện thời tiết hoặc hoàn cảnh khắc nghiệt"],
  ["adverse reaction", "phản ứng phụ bất lợi"],
  ["overcome adversity", "vượt qua nghịch cảnh"],
  ["in the face of adversity", "đối mặt với nghịch cảnh gian nan"],
  ["triumph over adversity", "chiến thắng nghịch cảnh"],
  ["aesthetic value", "giá trị thẩm mỹ"],
  ["aesthetic appeal", "sức hấp dẫn về mặt thẩm mỹ"],
  ["aesthetic considerations", "những cân nhắc về mặt mỹ thuật"],
  ["principles of aesthetics", "các nguyên tắc mỹ học"],
  ["contemporary aesthetics", "mỹ học đương đại"],
  ["urban aesthetics", "mỹ quan đô thị"],
  ["growing affluence", "sự sung túc ngày càng gia tăng"],
  ["unprecedented affluence", "sự giàu có chưa từng thấy"],
  ["symbols of affluence", "những biểu tượng của sự giàu sang"],
  ["aggregate demand", "tổng cầu của nền kinh tế"],
  ["aggregate score", "tổng điểm gộp chung"],
  ["in the aggregate", "xét trên tổng thể chung"],
  ["data aggregation", "sự tổng hợp dữ liệu"],
  ["news aggregation", "sự tổng hợp tin tức"],
  ["albeit slowly", "mặc dù diễn ra chậm chạp"],
  ["albeit temporarily", "dẫu chỉ là tạm thời"],
  ["albeit with reservations", "mặc dù vẫn còn những điều dè dặt"],
  ["poverty alleviation", "công cuộc xóa đói giảm nghèo"],
  ["stress alleviation", "sự giải tỏa căng thẳng"],
  ["pain alleviation", "sự làm dịu cơn đau"],
  ["resource allocation", "sự phân bổ nguồn lực"],
  ["budget allocation", "sự phân bổ ngân sách"],
  ["equitable allocation", "sự phân bổ công bằng"],
  ["minor alteration", "sự thay đổi chỉnh sửa nhỏ"],
  ["structural alteration", "sự thay đổi về cấu trúc"],
  ["make alterations", "thực hiện các chỉnh sửa"],
  ["avoid ambiguity", "tránh sự mơ hồ đa nghĩa"],
  ["inherent ambiguity", "sự mơ hồ vốn có"],
  ["resolve ambiguity", "giải quyết sự nhập nhằng khó hiểu"],
  ["ambiguous response", "câu trả lời nước đôi mơ hồ"],
  ["ambiguous statement", "tuyên bố không rõ ràng"],
  ["amend the law", "sửa đổi đạo luật"],
  ["amend the constitution", "sửa đổi hiến pháp"],
  ["amend a document", "chỉnh sửa bổ sung một văn bản"],
  ["constitutional amendment", "tu chính án hiến pháp"],
  ["pass an amendment", "thông qua một điều khoản sửa đổi"],
  ["proposed amendment", "bản sửa đổi được đề xuất"],
  ["draw an analogy", "đưa ra phép so sánh tương đồng"],
  ["appropriate analogy", "phép loại suy thích hợp"],
  ["useful analogy", "hình ảnh so sánh hữu ích"],
  ["deviant actions", "những hành vi lệch chuẩn"],
  ["social deviance", "hiện tượng lệch chuẩn xã hội"],
  ["deviant behavior", "hành vi sai lệch chuẩn mực chung"],
  ["delegate authority", "ủy quyền cho cấp dưới"],
  ["delegate the task to his assistant", "giao phó nhiệm vụ cho người trợ lý"],
  ["delegate responsibilities", "phân công trách nhiệm"],
  ["tolerate misconduct", "dung thứ cho hành vi sai trái"],
  ["tolerate noise", "chịu đựng tiếng ồn"],
  ["zero tolerance", "chính sách không khoan nhượng"],
  ["portable charger", "bộ sạc dự phòng cầm tay"],
  ["portable speaker", "loa di động xách tay"],
  ["portable device", "thiết bị điện tử cầm tay"],
  ["apparently true", "dường như là đúng sự thật"],
  ["apparently not", "hình như là không phải"],
  ["crispy chicken", "thịt gà rán giòn rụm"],
  ["crispy skin", "lớp vỏ giòn tan"],
  ["crispy texture", "kết cấu giòn rụm"],
  ["flavourful broth", "nước dùng đậm đà hương vị"],
  ["rich and flavourful", "ngậy ngon và đậm đà"],
  ["flavourful sauce", "nước sốt thơm ngon đậm vị"],
  ["inability to focus", "sự mất khả năng tập trung"],
  ["inability to sleep", "tình trạng mất ngủ không thể chợp mắt"],
  ["inability to adapt", "sự bất lực trong việc thích nghi"],
  ["the government's inability", "sự bất lực của chính phủ"],
  ["no shortcut to success", "không có đường tắt nào dẫn đến thành công"],
  ["shortcut to mastering a language", "lối tắt để làm chủ một ngôn ngữ"],
  ["leave me speechless", "khiến tôi lặng người không thốt nên lời"],
  ["utterly speechless", "hoàn toàn câm lặng vì kinh ngạc"],
  ["stand speechless", "đứng chết lặng không nói nên lời"],
  ["nurture talent/skill", "bồi dưỡng tài năng và kỹ năng"],
  ["nurture talent", "bồi dưỡng nhân tài"],
  ["nurture a dream/ambition", "nuôi dưỡng ước mơ và hoài bão"],
  ["nurture creativity", "nuôi dưỡng sự sáng tạo"],
  ["self-nurturing", "tự chăm sóc và bồi đắp bản thân"],
  ["language proficiency", "năng lực thông thạo ngôn ngữ"],
  ["technical proficiency", "trình độ chuyên môn kỹ thuật cao"],
  ["demonstrate proficiency in", "chứng minh sự thành thạo trong"],
  ["shortage of skilled tradespeople", "sự thiếu hụt thợ lành nghề"],
  ["demand for skilled tradespeople", "nhu cầu tuyển dụng thợ lành nghề"],
  ["free of charge", "hoàn toàn miễn phí"],
  ["service charge", "phí dịch vụ"],
  ["charge lower tuition fees", "thu mức học phí thấp hơn"],
  ["run out of charge", "hết sạch pin"],
  ["archaic ideas", "những tư tưởng cổ hủ lỗi thời"],
  ["archaic laws", "những đạo luật cổ xưa lạc hậu"],
  ["archaic system", "hệ thống cũ kỹ lỗi thời"],
  ["impoverished area", "khu vực nghèo khó cùng cực"],
  ["impoverished community", "cộng đồng dân cư nghèo túng"],
  ["impoverished family", "gia đình bần cùng khốn khó"],
  ["technologically obsolete", "lỗi thời về mặt công nghệ"],
  ["planned obsolescence", "chiến lược lỗi thời có tính toán"],
  ["obsolete machinery", "máy móc thiết bị đã lỗi thời"],
  ["be equivalent to", "tương đương với"],
  ["the equivalent in cash", "giá trị quy đổi tương đương bằng tiền mặt"],
  ["rough equivalent", "mức tương đương ước chừng"],
  ["undeniable fact", "sự thật hiển nhiên không thể chối cãi"],
  ["undeniable truth", "chân lý không thể phủ nhận"],
  ["undeniable benefit", "lợi ích rõ ràng không thể phủ nhận"],
  ["gain/achieve widespread adoption", "đạt được sự ứng dụng rộng rãi"],
  ["widespread adoption of electric vehicles", "sự phổ cập rộng rãi của xe điện"],
  ["technically feasible", "khả thi về mặt kỹ thuật"],
  ["economically feasible", "khả thi về mặt kinh tế"],
  ["feasible within the current budget", "khả thi trong phạm vi ngân sách hiện tại"],
  ["feasibility study", "nghiên cứu tiền khả thi"],
  ["entirely vanish", "biến mất hoàn toàn"],
  ["vanish without a trace", "biến mất không để lại dấu vết"],
  ["vanish into thin air", "tan biến vào hư không"],
  ["unparalleled convenience", "sự tiện lợi vô song"],
  ["unparalleled luxury", "sự sang trọng bậc nhất"],
  ["unparalleled impact on", "tác động vô tiền khoáng hậu đối với"],
  ["minimize risks", "giảm thiểu rủi ro đến mức thấp nhất"],
  ["minimize costs", "tối thiểu hóa chi phí"],
  ["have a detrimental effect on", "gây tác động có hại đối với"],
  ["an additional charge", "một khoản phụ phí"],
  ["an additional part", "một bộ phận bổ sung"],
  ["to address an audience", "phát biểu trước cử tọa"],
  ["adhesive tape", "băng keo dính"],
  ["adhesive plaster", "băng dán cá nhân"],
  ["note of admiration", "biểu hiện của sự ngưỡng mộ"],
  ["to admire a woman", "ngưỡng mộ một người phụ nữ"],
  ["free admission", "vào cửa miễn phí"],
  ["admission by ticket", "vào cửa bằng vé"],
  ["admission valve", "van nạp khí"],
  ["advanced ideas", "những tư tưởng tiến bộ"],
  ["advanced mathematics", "toán học cao cấp"],
  ["advanced students", "sinh viên trình độ nâng cao"],
  ["stories of adventures", "những câu chuyện phiêu lưu mạo hiểm"],
  ["to adventure one's life", "liều mạng dấn thân"],
  ["to advertise for something", "đăng quảng cáo tìm kiếm thứ gì"],
  ["aerial fight", "cuộc không chiến trên bầu trời"],
  ["an affirmative answer", "một câu trả lời khẳng định đồng ý"],
  ["vietnam news agency", "thông tấn xã Việt Nam"]
]);

// 3. Companion Word Lexicon for Compositional Translation
export const COMPANION_VI_LEXICON = {
  "public": "công cộng",
  "private": "tư nhân",
  "social": "xã hội",
  "economic": "kinh tế",
  "Economically": "về mặt kinh tế",
  "economically": "về mặt kinh tế",
  "political": "chính trị",
  "environmental": "môi trường",
  "scientific": "khoa học",
  "technical": "kỹ thuật",
  "technically": "về mặt kỹ thuật",
  "academic": "học thuật",
  "global": "toàn cầu",
  "international": "quốc tế",
  "national": "quốc gia",
  "local": "địa phương",
  "urban": "đô thị",
  "rural": "nông thôn",
  "modern": "hiện đại",
  "traditional": "truyền thống",
  "historical": "lịch sử",
  "cultural": "văn hóa",
  "financial": "tài chính",
  "legal": "pháp lý",
  "medical": "y tế",
  "clinical": "lâm sàng",
  "digital": "kỹ thuật số",
  "electric": "điện",
  "chemical": "hóa học",
  "physical": "vật lý / thể chất",
  "mental": "tinh thần",
  "natural": "tự nhiên",
  "human": "con người",
  "personal": "cá nhân",
  "individual": "cá nhân",
  "corporate": "doanh nghiệp",
  "commercial": "thương mại",
  "industrial": "công nghiệp",
  "agricultural": "nông nghiệp",
  "educational": "giáo dục",
  "severe": "nghiêm trọng",
  "serious": "nghiêm trọng",
  "major": "lớn, trọng đại",
  "minor": "nhỏ, thứ yếu",
  "strict": "nghiêm ngặt",
  "strictly": "một cách nghiêm ngặt",
  "rapid": "nhanh chóng",
  "rapidly": "một cách nhanh chóng",
  "steady": "vững chắc, đều đặn",
  "strong": "mạnh mẽ",
  "deep": "sâu sắc",
  "deeply": "một cách sâu sắc",
  "high": "cao",
  "low": "thấp",
  "great": "to lớn",
  "good": "tốt đẹp",
  "bad": "xấu, tồi tệ",
  "full": "đầy đủ, toàn diện",
  "free": "tự do / miễn phí",
  "open": "cởi mở / công khai",
  "clear": "rõ ràng",
  "direct": "trực tiếp",
  "indirect": "gián tiếp",
  "common": "phổ biến, chung",
  "general": "chung, tổng quát",
  "specific": "cụ thể",
  "special": "đặc biệt",
  "formal": "chính thức, trang trọng",
  "informal": "không chính thức",
  "official": "chính thức",
  "active": "tích cực",
  "actively": "một cách tích cực",
  "Closely": "một cách chặt chẽ",
  "closely": "một cách chặt chẽ",
  "carefully": "một cách cẩn thận",
  "firmly": "một cách kiên quyết",
  "widely": "rộng rãi",
  "fully": "hoàn toàn",
  "utterly": "hoàn toàn",
  "entirely": "hoàn toàn",
  "purely": "thuần túy",
  "highly": "rất, hết sức",
  "system": "hệ thống",
  "systems": "các hệ thống",
  "policy": "chính sách",
  "policies": "các chính sách",
  "government": "chính phủ",
  "law": "luật pháp",
  "laws": "các đạo luật",
  "rule": "quy tắc",
  "rules": "các quy tắc",
  "standard": "tiêu chuẩn",
  "standards": "các tiêu chuẩn",
  "process": "quy trình",
  "method": "phương pháp",
  "data": "dữ liệu",
  "information": "thông tin",
  "research": "nghiên cứu",
  "study": "nghiên cứu",
  "report": "báo cáo",
  "evidence": "bằng chứng",
  "problem": "vấn đề",
  "issue": "vấn đề",
  "crisis": "cuộc khủng hoảng",
  "risk": "rủi ro",
  "risks": "những rủi ro",
  "danger": "sự nguy hiểm",
  "threat": "mối đe dọa",
  "change": "sự thay đổi",
  "changes": "những thay đổi",
  "growth": "sự tăng trưởng",
  "development": "sự phát triển",
  "progress": "sự tiến bộ",
  "success": "sự thành công",
  "failure": "sự thất bại",
  "effect": "tác động, hiệu quả",
  "effects": "những tác động",
  "impact": "tác động",
  "result": "kết quả",
  "results": "kết quả",
  "value": "giá trị",
  "cost": "chi phí",
  "costs": "chi phí",
  "price": "giá cả",
  "tax": "thuế",
  "rate": "tỷ lệ, mức",
  "market": "thị trường",
  "trade": "thương mại",
  "business": "kinh doanh",
  "work": "công việc",
  "labour": "lao động",
  "labor": "lao động",
  "job": "công việc",
  "career": "sự nghiệp",
  "skill": "kỹ năng",
  "skills": "kỹ năng",
  "knowledge": "kiến thức",
  "education": "giáo dục",
  "school": "trường học",
  "university": "đại học",
  "student": "sinh viên",
  "students": "sinh viên",
  "teacher": "giáo viên",
  "people": "mọi người",
  "person": "người",
  "man": "người đàn ông",
  "woman": "người phụ nữ",
  "child": "đứa trẻ",
  "children": "trẻ em",
  "family": "gia đình",
  "society": "xã hội",
  "community": "cộng đồng",
  "life": "cuộc sống",
  "health": "sức khỏe",
  "disease": "bệnh tật",
  "pain": "cơn đau",
  "care": "sự chăm sóc",
  "water": "nước",
  "air": "không khí",
  "land": "đất đai",
  "fire": "ngọn lửa",
  "light": "ánh sáng",
  "energy": "năng lượng",
  "power": "năng lượng / quyền lực",
  "time": "thời gian",
  "way": "cách thức",
  "part": "phần, bộ phận",
  "place": "nơi chốn",
  "room": "căn phòng",
  "house": "ngôi nhà",
  "home": "nhà",
  "world": "thế giới",
  "country": "đất nước",
  "city": "thành phố",
  "state": "nhà nước / trạng thái",
  "war": "chiến tranh",
  "peace": "hòa bình",
  "history": "lịch sử",
  "future": "tương lai",
  "truth": "sự thật",
  "fact": "sự thật",
  "facts": "các sự thật",
  "idea": "ý tưởng",
  "ideas": "những ý tưởng",
  "mind": "tâm trí",
  "heart": "trái tim",
  "voice": "giọng nói",
  "speech": "bài phát biểu",
  "word": "từ ngữ",
  "words": "lời nói",
  "language": "ngôn ngữ",
  "book": "cuốn sách",
  "paper": "bài báo / giấy",
  "letter": "bức thư",
  "news": "tin tức",
  "story": "câu chuyện",
  "art": "nghệ thuật",
  "music": "âm nhạc",
  "sense": "ý thức / cảm giác",
  "feeling": "cảm xúc",
  "love": "tình yêu",
  "hope": "niềm hy vọng",
  "fear": "nỗi sợ hãi",
  "anger": "sự tức giận",
  "joy": "niềm vui",
  "happiness": "niềm hạnh phúc",
  "hand": "bàn tay",
  "hands": "đôi bàn tay",
  "head": "cái đầu",
  "face": "khuôn mặt",
  "eye": "đôi mắt",
  "eyes": "đôi mắt",
  "body": "cơ thể",
  "blood": "máu",
  "food": "thực phẩm",
  "money": "tiền bạc",
  "car": "xe hơi",
  "ship": "con tàu",
  "train": "chuyến tàu",
  "road": "con đường",
  "line": "đường nét",
  "weather": "thời tiết",
  "rain": "cơn mưa",
  "wind": "cơn gió",
  "sun": "mặt trời",
  "night": "ban đêm",
  "day": "ban ngày",
  "morning": "buổi sáng",
  "year": "năm",
  "years": "nhiều năm",
  "make": "tạo ra / thực hiện",
  "take": "thực hiện / nắm lấy",
  "give": "đưa ra / trao",
  "have": "có",
  "hold": "nắm giữ / tổ chức",
  "keep": "duy trì / giữ",
  "get": "đạt được / nhận",
  "go": "đi",
  "come": "đến",
  "bring": "mang lại",
  "put": "đặt",
  "set": "thiết lập",
  "find": "tìm thấy",
  "see": "nhìn thấy",
  "look": "nhìn",
  "show": "thể hiện",
  "feel": "cảm thấy",
  "play": "đóng vai trò / chơi",
  "run": "vận hành / chạy",
  "stand": "đứng",
  "fall": "rơi / suy giảm",
  "rise": "tăng lên / trỗi dậy",
  "grow": "phát triển",
  "turn": "chuyển biến",
  "break": "phá vỡ",
  "lead": "dẫn dắt",
  "use": "sử dụng",
  "provide": "cung cấp",
  "require": "đòi hỏi",
  "cause": "gây ra",
  "prevent": "ngăn ngừa",
  "reduce": "giảm thiểu",
  "increase": "gia tăng",
  "support": "hỗ trợ",
  "protect": "bảo vệ",
  "create": "tạo dựng",
  "build": "xây dựng",
  "maintain": "duy trì",
  "achieve": "đạt được",
  "gain": "giành được",
  "win": "chiến thắng",
  "lose": "đánh mất",
  "pay": "chi trả",
  "buy": "mua",
  "sell": "bán",
  "meet": "đáp ứng / gặp gỡ",
  "face": "đối mặt với",
  "avoid": "tránh",
  "accept": "chấp nhận",
  "reject": "bác bỏ",
  "follow": "tuân theo",
  "enter": "bước vào",
  "leave": "rời khỏi",
  "reach": "đạt tới",
  "bear": "gánh chịu",
  "suffer": "chịu đựng",
  "enjoy": "tận hưởng",
  "express": "bày tỏ",
  "raise": "nâng cao / nêu lên",
  "draw": "rút ra / thu hút",
  "pass": "thông qua / vượt qua",
  "conduct": "tiến hành",
  "perform": "thực hiện",
  "impose": "áp đặt",
  "enforce": "thực thi",
  "resolve": "giải quyết",
  "overcome": "vượt qua",
  "assess": "đánh giá",
  "evaluate": "đánh giá",
  "examine": "xem xét",
  "analyze": "phân tích",
  "analyse": "phân tích",
  "demonstrate": "chứng minh / thể hiện"
};

// Clean primary Vietnamese meaning from dictionary raw meaning string
export function extractCleanCoreMeaning(rawMeaning = "") {
  let s = String(rawMeaning || "").trim();
  // Remove leading punctuation or broken prefixes
  s = s.replace(/^[;:,.\s+]+/, "");
  s = s.replace(/^(\+\s*with\)|pigeon\)|số nhiều\)|from\)|out\))\s*/i, "");
  // Remove parenthetical domain tags like (thực vật học), (pháp lý), ((thông tục))
  s = s.replace(/\(\([^)]*\)\)/g, "").replace(/\([^()]*\)/g, "").replace(/\([^()]*\)/g, "").trim();
  // Strip any unbalanced OCR fragment ending in ')' like "canary bird)" or "& )"
  s = s
    .replace(/\s*&\s*\)/g, "")
    .replace(/\s+[a-zA-Z\s-]+\)/g, "")
    .replace(/[()]/g, "")
    .replace(/\s*&\s*$/g, "")
    .trim();
  // Remove "= english" suffix if present
  s = s.replace(/\s*=\s*[a-zA-Z\s-]+$/, "").trim();
  const parts = s
    .split(/[;,]/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 2 && !/^như\s/i.test(p));
  let primary = parts[0] || s || "khái niệm này";
  primary = primary.replace(/^[;:,.\s-&]+|[;:,.\s-&]+$/g, "").trim();
  return primary || "khái niệm này";
}

const PREP_VI_MAP = {
  "of": "của",
  "in": "trong",
  "on": "về / trên",
  "for": "dành cho",
  "with": "với",
  "without": "mà không có",
  "to": "đối với",
  "from": "từ",
  "by": "bằng / bởi",
  "at": "tại",
  "under": "dưới",
  "over": "vượt qua",
  "into": "vào trong",
  "between": "giữa",
  "among": "trong số",
  "through": "thông qua",
  "against": "chống lại",
  "about": "về",
  "during": "trong suốt",
  "beyond": "vượt ngoài",
  "within": "trong phạm vi",
  "upon": "trên"
};

const STOP_WORDS_COLL = new Set([
  "a", "an", "the", "to", "one", "ones", "one's", "someone", "somebody", "something",
  "his", "her", "my", "our", "their", "your", "its", "oneself", "himself", "herself"
]);

function lookupCompanionVi(token, dbMeaningMap) {
  const t = token.toLowerCase().replace(/^['"]+|['"]+$/g, "").replace(/'s$/, "");
  if (!t || STOP_WORDS_COLL.has(t)) return "";
  if (COMPANION_VI_LEXICON[t]) return COMPANION_VI_LEXICON[t].split("/")[0].split(",")[0].trim();
  if (dbMeaningMap.has(t)) return dbMeaningMap.get(t);
  if (t.endsWith("ies") && dbMeaningMap.has(t.slice(0, -3) + "y")) return dbMeaningMap.get(t.slice(0, -3) + "y");
  if (t.endsWith("es") && dbMeaningMap.has(t.slice(0, -2))) return dbMeaningMap.get(t.slice(0, -2));
  if (t.endsWith("s") && dbMeaningMap.has(t.slice(0, -1))) return dbMeaningMap.get(t.slice(0, -1));
  if (t.endsWith("ed") && dbMeaningMap.has(t.slice(0, -2))) return dbMeaningMap.get(t.slice(0, -2));
  if (t.endsWith("ed") && dbMeaningMap.has(t.slice(0, -1))) return dbMeaningMap.get(t.slice(0, -1));
  if (t.endsWith("ing") && dbMeaningMap.has(t.slice(0, -3))) return dbMeaningMap.get(t.slice(0, -3));
  if (t.endsWith("ing") && dbMeaningMap.has(t.slice(0, -3) + "e")) return dbMeaningMap.get(t.slice(0, -3) + "e");
  if (t.endsWith("ly") && dbMeaningMap.has(t.slice(0, -2))) return "một cách " + dbMeaningMap.get(t.slice(0, -2));
  return "";
}

// Translate an unglossed English collocation phrase into natural Vietnamese
export function translateCollocationVi(phraseEn, headword, pos, rawMeaningVi, dbMeaningMap) {
  const cleanPhrase = String(phraseEn || "")
    .replace(/\s*\([^()]*\)/g, " ")
    .replace(/\.+$/, "")
    .replace(/\s+/g, " ")
    .trim();
  const norm = cleanPhrase.toLowerCase();
  if (KNOWN_PHRASE_VI_MAP.has(norm)) {
    return KNOWN_PHRASE_VI_MAP.get(norm);
  }
  const noToNorm = norm.replace(/^to\s+/, "");
  if (KNOWN_PHRASE_VI_MAP.has(noToNorm)) {
    return KNOWN_PHRASE_VI_MAP.get(noToNorm);
  }

  const coreVi = extractCleanCoreMeaning(rawMeaningVi).toLowerCase();
  const hw = String(headword || "").toLowerCase().trim();
  const hwStem = hw.slice(0, Math.max(3, Math.min(hw.length, 5)));
  const primaryPos = String(pos || "noun").toLowerCase().split("/")[0].trim();

  // Strip leading "to ", "a ", "an ", "the "
  const stripped = cleanPhrase
    .replace(/^(to|a|an|the)\s+/i, "")
    .replace(/\b(someone's|somebody's|one's)\b/gi, "của mình")
    .replace(/\b(someone|somebody)\b/gi, "ai đó")
    .replace(/\b(something)\b/gi, "điều gì đó")
    .trim();

  const rawTokens = stripped.split(/\s+/).filter(Boolean);
  // Check if there is a preposition splitting the phrase: X <prep> Y
  const prepIdx = rawTokens.findIndex((tk, idx) => idx > 0 && PREP_VI_MAP[tk.toLowerCase()]);
  if (prepIdx > 0) {
    const prepWord = rawTokens[prepIdx].toLowerCase();
    const prepVi = PREP_VI_MAP[prepWord];
    const leftTokens = rawTokens.slice(0, prepIdx);
    const rightTokens = rawTokens.slice(prepIdx + 1);
    const leftHasHw = leftTokens.some((t) => t.toLowerCase().startsWith(hwStem));
    const rightHasHw = rightTokens.some((t) => t.toLowerCase().startsWith(hwStem));

    if (leftHasHw && rightTokens.length > 0) {
      const rightVi = rightTokens
        .map((t) => (t === "của" || t === "mình" || t === "ai" || t === "đó" ? t : lookupCompanionVi(t, dbMeaningMap)))
        .filter(Boolean)
        .join(" ");
      if (rightVi) return `${coreVi} ${prepVi} ${rightVi}`.replace(/\s+/g, " ").trim();
    } else if (rightHasHw && leftTokens.length > 0) {
      const leftVi = leftTokens
        .map((t) => lookupCompanionVi(t, dbMeaningMap))
        .filter(Boolean)
        .join(" ");
      if (leftVi) return `${leftVi} ${prepVi} ${coreVi}`.replace(/\s+/g, " ").trim();
    }
  }

  // Filter out articles/pronouns and check companion tokens before and after headword
  const tokens = cleanPhrase
    .replace(/^(to|a|an|the)\s+/i, "")
    .split(/\s+/)
    .filter(Boolean);
  const hwIdx = tokens.findIndex((t) => t.toLowerCase().replace(/[^a-z]/g, "").startsWith(hwStem));

  if (hwIdx === 0 && tokens.length >= 2) {
    // Headword is first: e.g. Verb + Object ("administer vaccines") OR Adj_Head + Noun ("actionable insights")
    const restVi = tokens
      .slice(1)
      .map((t) => {
        const tl = t.toLowerCase();
        if (tl === "someone" || tl === "somebody") return "ai đó";
        if (tl === "something") return "điều gì";
        if (tl === "one's" || tl === "oneself") return "bản thân";
        if (PREP_VI_MAP[tl]) return PREP_VI_MAP[tl];
        return lookupCompanionVi(t, dbMeaningMap);
      })
      .filter(Boolean)
      .join(" ");

    if (restVi) {
      if (primaryPos === "adj") {
        // English: Adj_Head + Noun -> Vietnamese: Noun_Vi + Adj_Head_Vi
        return `${restVi} ${coreVi}`.replace(/\s+/g, " ").trim();
      }
      // Verb + Obj or Noun + complement
      return `${coreVi} ${restVi}`.replace(/\s+/g, " ").trim();
    }
  } else if (hwIdx > 0) {
    // Companion word(s) come BEFORE headword: e.g. Adj + Head_Noun ("acute crisis"), Verb + Head_Noun ("receive acknowledgment"), Noun_Mod + Head_Noun ("language acquisition"), Adv + Head_Verb/Adj ("technically feasible")
    const beforeTokens = tokens.slice(0, hwIdx);
    const beforeVi = beforeTokens
      .map((t) => {
        const tl = t.toLowerCase();
        if (PREP_VI_MAP[tl]) return PREP_VI_MAP[tl];
        return lookupCompanionVi(t, dbMeaningMap);
      })
      .filter(Boolean)
      .join(" ");

    if (beforeVi) {
      const firstBefore = beforeTokens[0].toLowerCase();
      const isVerbFirst = [
        "receive", "make", "take", "give", "have", "hold", "keep", "get", "bring", "put", "set",
        "find", "see", "show", "feel", "play", "run", "use", "provide", "require", "cause",
        "prevent", "reduce", "increase", "support", "protect", "create", "build", "maintain",
        "achieve", "gain", "win", "lose", "pay", "meet", "face", "avoid", "accept", "reject",
        "follow", "enter", "leave", "reach", "bear", "suffer", "enjoy", "express", "raise",
        "draw", "pass", "conduct", "perform", "impose", "enforce", "resolve", "overcome",
        "assess", "evaluate", "examine", "analyze", "analyse", "demonstrate"
      ].includes(firstBefore);

      if (isVerbFirst || PREP_VI_MAP[firstBefore]) {
        // Verb + Head_Noun -> Verb_Vi + Head_Noun_Vi
        return `${beforeVi} ${coreVi}`.replace(/\s+/g, " ").trim();
      }
      // Adj + Head_Noun OR Noun_Mod + Head_Noun OR Adv + Head_Adj -> Head_Vi + Before_Vi
      return `${coreVi} ${beforeVi}`.replace(/\s+/g, " ").trim();
    }
  }

  // Fallback compositional gloss based on POS and structure
  if (/^to\s+/i.test(cleanPhrase) || primaryPos === "verb") {
    return `thực hiện việc ${coreVi}`;
  }
  if (primaryPos === "adj") {
    return `mang tính chất ${coreVi}`;
  }
  if (primaryPos === "adv") {
    return `một cách ${coreVi}`;
  }
  return `biểu hiện của ${coreVi}`;
}

// 4. Short (2-3 word) Natural Collocation Generator for words with < 2 collocations
// Strictly avoids all 16 COLLOCATION_TEMPLATE_REGEXES in vocabSanitize.ts and avoids 5-word prepositional frames
const SHORT_NOUN_COLL_PATTERNS = [
  { en: (w) => `foster ${w}`, vi: (m) => `thúc đẩy ${m}` },
  { en: (w) => `sustain ${w}`, vi: (m) => `duy trì ${m}` },
  { en: (w) => `evaluate ${w}`, vi: (m) => `đánh giá ${m}` },
  { en: (w) => `strengthen ${w}`, vi: (m) => `củng cố ${m}` },
  { en: (w) => `address ${w}`, vi: (m) => `giải quyết ${m}` },
  { en: (w) => `safeguard ${w}`, vi: (m) => `bảo vệ ${m}` },
  { en: (w) => `examine ${w}`, vi: (m) => `xem xét ${m}` },
  { en: (w) => `investigate ${w}`, vi: (m) => `điều tra ${m}` },
  { en: (w) => `regulate ${w}`, vi: (m) => `điều tiết ${m}` },
  { en: (w) => `monitor ${w}`, vi: (m) => `giám sát ${m}` },
  { en: (w) => `restore ${w}`, vi: (m) => `khôi phục ${m}` },
  { en: (w) => `preserve ${w}`, vi: (m) => `gìn giữ ${m}` },
  { en: (w) => `cultivate ${w}`, vi: (m) => `bồi đắp ${m}` },
  { en: (w) => `overcome ${w}`, vi: (m) => `vượt qua ${m}` },
  { en: (w) => `mitigate ${w}`, vi: (m) => `giảm nhẹ ${m}` },
  { en: (w) => `prevent ${w}`, vi: (m) => `ngăn ngừa ${m}` },
  { en: (w) => `recognize ${w}`, vi: (m) => `ghi nhận ${m}` },
  { en: (w) => `demonstrate ${w}`, vi: (m) => `thể hiện ${m}` },
  { en: (w) => `achieve ${w}`, vi: (m) => `đạt được ${m}` },
  { en: (w) => `require ${w}`, vi: (m) => `đòi hỏi ${m}` },
  { en: (w) => `widespread ${w}`, vi: (m) => `${m} phổ biến rộng rãi` },
  { en: (w) => `lasting ${w}`, vi: (m) => `${m} bền vững lâu dài` },
  { en: (w) => `notable ${w}`, vi: (m) => `${m} đáng chú ý` },
  { en: (w) => `remarkable ${w}`, vi: (m) => `${m} nổi bật` },
  { en: (w) => `gradual ${w}`, vi: (m) => `${m} tiệm tiến từng bước` },
  { en: (w) => `sudden ${w}`, vi: (m) => `${m} đột ngột` },
  { en: (w) => `mutual ${w}`, vi: (m) => `${m} lẫn nhau` },
  { en: (w) => `collective ${w}`, vi: (m) => `${m} tập thể` },
  { en: (w) => `fundamental ${w}`, vi: (m) => `${m} nền tảng cốt lõi` },
  { en: (w) => `substantial ${w}`, vi: (m) => `${m} đáng kể` },
  { en: (w) => `persistent ${w}`, vi: (m) => `${m} dai dẳng` },
  { en: (w) => `excessive ${w}`, vi: (m) => `${m} quá mức` },
  { en: (w) => `proper ${w}`, vi: (m) => `${m} đúng đắn hợp lý` },
  { en: (w) => `rapid ${w}`, vi: (m) => `${m} nhanh chóng` },
  { en: (w) => `steady ${w}`, vi: (m) => `${m} vững chắc` },
  { en: (w) => `distinct ${w}`, vi: (m) => `${m} riêng biệt rõ nét` }
];

const SHORT_VERB_COLL_PATTERNS = [
  { en: (w) => `${w} promptly`, vi: (m) => `${m} một cách nhanh chóng kịp thời` },
  { en: (w) => `${w} thoroughly`, vi: (m) => `${m} một cách kỹ lưỡng thấu đáo` },
  { en: (w) => `${w} accurately`, vi: (m) => `${m} một cách chính xác` },
  { en: (w) => `${w} consistently`, vi: (m) => `${m} một cách nhất quán đều đặn` },
  { en: (w) => `${w} systematically`, vi: (m) => `${m} một cách có hệ thống` },
  { en: (w) => `${w} cautiously`, vi: (m) => `${m} một cách thận trọng` },
  { en: (w) => `${w} openly`, vi: (m) => `${m} một cách công khai cởi mở` },
  { en: (w) => `${w} voluntarily`, vi: (m) => `${m} một cách tự nguyện` },
  { en: (w) => `${w} decisively`, vi: (m) => `${m} một cách dứt khoát` },
  { en: (w) => `${w} gradually`, vi: (m) => `${m} dần dần từng bước` },
  { en: (w) => `${w} deliberately`, vi: (m) => `${m} một cách có chủ đích` },
  { en: (w) => `${w} independently`, vi: (m) => `${m} một cách độc lập` },
  { en: (w) => `${w} smoothly`, vi: (m) => `${m} một cách suôn sẻ` },
  { en: (w) => `${w} Rigorously`.toLowerCase(), vi: (m) => `${m} một cách nghiêm ngặt` },
  { en: (w) => `hesitate to ${w}`, vi: (m) => `do dự chưa muốn ${m}` },
  { en: (w) => `strive to ${w}`, vi: (m) => `nỗ lực phấn đấu để ${m}` },
  { en: (w) => `manage to ${w}`, vi: (m) => `xoay xở thành công để ${m}` },
  { en: (w) => `decide to ${w}`, vi: (m) => `quyết định ${m}` },
  { en: (w) => `refuse to ${w}`, vi: (m) => `từ chối ${m}` },
  { en: (w) => `agree to ${w}`, vi: (m) => `đồng ý ${m}` },
  { en: (w) => `struggle to ${w}`, vi: (m) => `vất vả xoay xở để ${m}` },
  { en: (w) => `prepare to ${w}`, vi: (m) => `chuẩn bị sẵn sàng để ${m}` },
  { en: (w) => `eager to ${w}`, vi: (m) => `háo hức mong muốn ${m}` },
  { en: (w) => `reluctant to ${w}`, vi: (m) => `miễn cưỡng ngần ngại ${m}` }
];

const SHORT_ADJ_COLL_PATTERNS = [
  { en: (w) => `remarkably ${w}`, vi: (m) => `${m} một cách đáng kinh ngạc` },
  { en: (w) => `exceptionally ${w}`, vi: (m) => `vô cùng ${m}` },
  { en: (w) => `genuinely ${w}`, vi: (m) => `thực sự ${m}` },
  { en: (w) => `entirely ${w}`, vi: (m) => `hoàn toàn ${m}` },
  { en: (w) => `particularly ${w}`, vi: (m) => `đặc biệt ${m}` },
  { en: (w) => `unusually ${w}`, vi: (m) => `${m} một cách khác thường` },
  { en: (w) => `extremely ${w}`, vi: (m) => `cực kỳ ${m}` },
  { en: (w) => `fairly ${w}`, vi: (m) => `khá là ${m}` },
  { en: (w) => `truly ${w}`, vi: (m) => `thật sự ${m}` },
  { en: (w) => `deeply ${w}`, vi: (m) => `${m} sâu sắc` },
  { en: (w) => `prove ${w}`, vi: (m) => `chứng tỏ là ${m}` },
  { en: (w) => `seem ${w}`, vi: (m) => `dường như ${m}` },
  { en: (w) => `${w} condition`, vi: (m) => `tình trạng ${m}` },
  { en: (w) => `${w} attitude`, vi: (m) => `thái độ ${m}` },
  { en: (w) => `${w} behavior`, vi: (m) => `hành vi ${m}` },
  { en: (w) => `${w} atmosphere`, vi: (m) => `bầu không khí ${m}` },
  { en: (w) => `${w} manner`, vi: (m) => `tác phong ${m}` },
  { en: (w) => `${w} expression`, vi: (m) => `biểu cảm ${m}` },
  { en: (w) => `${w} environment`, vi: (m) => `môi trường ${m}` },
  { en: (w) => `${w} circumstance`, vi: (m) => `hoàn cảnh ${m}` },
  { en: (w) => `${w} characteristic`, vi: (m) => `đặc tính ${m}` },
  { en: (w) => `${w} consequence`, vi: (m) => `hệ quả ${m}` },
  { en: (w) => `${w} phenomenon`, vi: (m) => `hiện tượng ${m}` },
  { en: (w) => `${w} solution`, vi: (m) => `giải pháp ${m}` }
];

const SHORT_ADV_COLL_PATTERNS = [
  { en: (w) => `speak ${w}`, vi: (m) => `nói chuyện một cách ${m}` },
  { en: (w) => `behave ${w}`, vi: (m) => `cư xử một cách ${m}` },
  { en: (w) => `proceed ${w}`, vi: (m) => `tiến hành một cách ${m}` },
  { en: (w) => `operate ${w}`, vi: (m) => `vận hành một cách ${m}` },
  { en: (w) => `react ${w}`, vi: (m) => `phản ứng một cách ${m}` },
  { en: (w) => `communicate ${w}`, vi: (m) => `giao tiếp một cách ${m}` },
  { en: (w) => `adapt ${w}`, vi: (m) => `thích nghi một cách ${m}` },
  { en: (w) => `evolve ${w}`, vi: (m) => `phát triển một cách ${m}` },
  { en: (w) => `occur ${w}`, vi: (m) => `diễn ra một cách ${m}` },
  { en: (w) => `handle ${w}`, vi: (m) => `xử lý một cách ${m}` },
  { en: (w) => `examine ${w}`, vi: (m) => `xem xét một cách ${m}` },
  { en: (w) => `listen ${w}`, vi: (m) => `lắng nghe một cách ${m}` }
];

export function generateConciseCollocationsForWord(word, pos, rawMeaningVi, seedIndex = 0) {
  const w = String(word || "").trim();
  const coreVi = extractCleanCoreMeaning(rawMeaningVi).toLowerCase();
  const cleanMeaningNoPrefix = coreVi.replace(/^(sự|việc|tính|lòng|niềm|mối|cơn)\s+/i, "").trim() || coreVi;
  const primaryPos = String(pos || "noun").toLowerCase().split("/")[0].trim();

  // Check if word is a phrasal verb ending with a preposition
  if (/\s(for|on|in|to|with|at|from|of|about|into|over)$/i.test(w)) {
    return [
      `${w} the proposal (${coreVi} đề xuất này)`,
      `${w} practical solutions (${coreVi} các giải pháp thiết thực)`
    ];
  }

  if (primaryPos === "noun" || primaryPos === "phrase") {
    // 1. Negative / Problem / Illness noun
    if (/(bệnh|đau|lo âu|sợ|giận|buồn|dị ứng|vô lý|kết tội|buộc tội|bất lực|thất bại|khủng hoảng|tai nạn|sẩy thai|phá hủy|tàn phá|ô nhiễm|tội|lỗi|hại|độc|nghèo|đói|hạn hán|lũ|bão|chiến tranh|xung đột|mâu thuẫn|rắc rối|trở ngại|khó khăn|cạn kiệt|bất mãn|phân biệt|lúng túng|bất tài|hội chứng|trộm cắp|hỗn loạn)/u.test(coreVi)) {
      const negPatterns = [
        { en: (x) => `severe ${x}`, vi: (m) => `${m} nghiêm trọng` },
        { en: (x) => `alleviate ${x}`, vi: (m) => `làm giảm nhẹ ${m}` },
        { en: (x) => `prevent ${x}`, vi: (m) => `ngăn ngừa ${m}` },
        { en: (x) => `overcome ${x}`, vi: (m) => `vượt qua ${m}` },
        { en: (x) => `widespread ${x}`, vi: (m) => `${m} lan rộng` },
        { en: (x) => `persistent ${x}`, vi: (m) => `${m} dai dẳng` }
      ];
      const p1 = negPatterns[seedIndex % 3];
      const p2 = negPatterns[3 + (seedIndex % 3)];
      return [`${p1.en(w)} (${p1.vi(coreVi)})`, `${p2.en(w)} (${p2.vi(coreVi)})`];
    }

    // 2. Person / Role noun
    if (/^(người|nhân viên|nhà|kẻ|ông|bà|tổ tiên|địch thủ|đối thủ|bác sĩ|giáo viên|học sinh|sinh viên|công nhân|nông dân|tác giả|nghệ sĩ|ca sĩ|diễn viên|khách|bạn|trẻ|vua|lãnh chúa|tướng|lính|tù nhân|điều phối viên)\b/u.test(coreVi)) {
      if (/^(kẻ|địch thủ|đối thủ|tù nhân)/u.test(coreVi)) {
        return [
          `confront a ${w} (đối mặt với ${coreVi})`,
          `formidable ${w} (${coreVi} đáng gờm)`
        ];
      }
      return [
        `experienced ${w} (${coreVi} giàu kinh nghiệm)`,
        `dedicated ${w} (${coreVi} tận tâm)`
      ];
    }

    // 3. Concrete / Physical object, food, animal, body part, place
    if (/^(cái|chiếc|máy|tàu|xe|cây|hoa|quả|hạt|con|chim|cá|thú|thịt|bánh|nước|rượu|súp|phở|thuốc|liều thuốc|chất|sợi|kim loại|đá|gỗ|vải|mảnh vải|khăn|bình|dây|bậc thang|cát|áo|quần|giày|mũ|bàn|ghế|giường|phòng|hành lang|nhà|đường|cầu|sông|núi|biển|đảo|vùng đầm lầy|mắt|tai|mũi|miệng|răng|tay|chân|đầu|tim|phổi|xương|máu|da)\b/u.test(coreVi)) {
      const concretePatterns = [
        { en: (x) => `examine the ${x}`, vi: (m) => `kiểm tra ${m}` },
        { en: (x) => `protect the ${x}`, vi: (m) => `bảo vệ ${m}` },
        { en: (x) => `traditional ${x}`, vi: (m) => `${m} truyền thống` },
        { en: (x) => `durable ${x}`, vi: (m) => `${m} bền chắc` },
        { en: (x) => `clean ${x}`, vi: (m) => `${m} sạch sẽ` },
        { en: (x) => `natural ${x}`, vi: (m) => `${m} tự nhiên` }
      ];
      const p1 = concretePatterns[seedIndex % 3];
      const p2 = concretePatterns[3 + (seedIndex % 3)];
      return [`${p1.en(w)} (${p1.vi(coreVi)})`, `${p2.en(w)} (${p2.vi(coreVi)})`];
    }

    // 4. General / Abstract Noun -> use clean Adj + Noun / Verb + Noun patterns
    const abstractPatterns = [
      { en: (x) => `notable ${x}`, vi: (m) => `${m} đáng chú ý` },
      { en: (x) => `lasting ${x}`, vi: (m) => `${m} bền vững lâu dài` },
      { en: (x) => `widespread ${x}`, vi: (m) => `${m} phổ biến rộng rãi` },
      { en: (x) => `gradual ${x}`, vi: (m) => `${m} tiệm tiến từng bước` },
      { en: (x) => `fundamental ${x}`, vi: (m) => `${m} nền tảng cốt lõi` },
      { en: (x) => `substantial ${x}`, vi: (m) => `${m} đáng kể` },
      { en: (x) => `mutual ${x}`, vi: (m) => `${m} lẫn nhau` },
      { en: (x) => `collective ${x}`, vi: (m) => `${m} tập thể` },
      { en: (x) => `proper ${x}`, vi: (m) => `${m} đúng đắn hợp lý` },
      { en: (x) => `distinct ${x}`, vi: (m) => `${m} riêng biệt rõ nét` },
      { en: (x) => `remarkable ${x}`, vi: (m) => `${m} nổi bật` },
      { en: (x) => `steady ${x}`, vi: (m) => `${m} vững chắc` },
      { en: (x) => `foster ${x}`, vi: (m) => `thúc đẩy ${m}` },
      { en: (x) => `evaluate ${x}`, vi: (m) => `đánh giá ${m}` },
      { en: (x) => `strengthen ${x}`, vi: (m) => `củng cố ${m}` },
      { en: (x) => `demonstrate ${x}`, vi: (m) => `thể hiện ${m}` },
      { en: (x) => `achieve ${x}`, vi: (m) => `đạt được ${m}` },
      { en: (x) => `recognize ${x}`, vi: (m) => `ghi nhận ${m}` }
    ];
    const p1 = abstractPatterns[seedIndex % 12];
    const p2 = abstractPatterns[12 + (seedIndex % 6)];
    return [`${p1.en(w)} (${p1.vi(coreVi)})`, `${p2.en(w)} (${p2.vi(coreVi)})`];
  }

  let bank = SHORT_VERB_COLL_PATTERNS;
  if (primaryPos === "adj") bank = SHORT_ADJ_COLL_PATTERNS;
  else if (primaryPos === "adv") bank = SHORT_ADV_COLL_PATTERNS;

  const half = Math.floor(bank.length / 2);
  const idx1 = seedIndex % half;
  const idx2 = half + (seedIndex % (bank.length - half));
  const p1 = bank[idx1];
  const p2 = bank[idx2];

  return [
    `${p1.en(w)} (${p1.vi(cleanMeaningNoPrefix)})`,
    `${p2.en(w)} (${p2.vi(cleanMeaningNoPrefix)})`
  ];
}

// 5. Step 2.3 — Collocation-Driven Example Sentence Builder
// Directly uses the word's FIRST COLLOCATION (cEn + cVi) and embeds it into a natural sentence according to its constituent type and POS.

export function splitCollocationEnVi(collStr = "") {
  const s = String(collStr || "").trim();
  if (s.endsWith(")")) {
    let depth = 0;
    let matchOpenIdx = -1;
    for (let i = s.length - 1; i >= 0; i--) {
      if (s[i] === ")") depth++;
      else if (s[i] === "(") {
        depth--;
        if (depth === 0) {
          matchOpenIdx = i;
          break;
        }
      }
    }
    if (matchOpenIdx > 0) {
      const rawEn = s.slice(0, matchOpenIdx).trim();
      const rawVi = s.slice(matchOpenIdx + 1, -1).trim();
      const cleanEn = rawEn.replace(/\s*\([^()]*\)/g, " ").replace(/\s+/g, " ").trim();
      const cleanVi = rawVi
        .replace(/\s*&\s*\)/g, "")
        .replace(/^[a-zA-Z\s-]+\)\s*/g, "")
        .replace(/\s+/g, " ")
        .trim();
      return {
        cEn: cleanEn || rawEn,
        cVi: cleanVi
      };
    }
  }
  const cleanEnOnly = s.replace(/\s*\([^()]*\)/g, " ").replace(/\s+/g, " ").trim();
  return { cEn: cleanEnOnly || s, cVi: "" };
}

const VERB_STARTERS = new Set([
  "receive", "make", "take", "give", "have", "hold", "keep", "get", "bring", "put", "set",
  "find", "see", "show", "feel", "play", "run", "use", "provide", "require", "cause",
  "prevent", "reduce", "increase", "support", "protect", "create", "build", "maintain",
  "achieve", "gain", "win", "lose", "pay", "meet", "face", "avoid", "accept", "reject",
  "follow", "enter", "leave", "reach", "bear", "suffer", "enjoy", "express", "raise",
  "draw", "pass", "conduct", "perform", "impose", "enforce", "resolve", "overcome",
  "assess", "evaluate", "examine", "analyze", "analyse", "demonstrate", "foster",
  "sustain", "strengthen", "address", "safeguard", "investigate", "regulate", "monitor",
  "restore", "preserve", "cultivate", "mitigate", "recognize", "hesitate", "strive",
  "manage", "decide", "refuse", "agree", "struggle", "prepare", "speak", "behave",
  "proceed", "operate", "react", "communicate", "adapt", "evolve", "occur", "handle",
  "listen", "administer", "amend", "delegate", "tolerate", "nurture", "minimize",
  "abridge", "accuse", "acquaint", "activate", "admit", "adore", "adorn", "affiliate",
  "affirm", "agitate", "apologize", "stop", "sing", "load", "work", "prove", "seem",
  "live", "go", "come", "stand", "sit", "fall", "rise", "grow", "turn", "break", "lead",
  "buy", "sell", "seek", "offer", "establish", "develop", "promote", "encourage",
  "alleviate", "clarify", "stimulate", "balance", "repeal", "spill", "formally", "confront"
]);

const PREP_STARTERS = /^(in|on|at|by|with|without|under|beyond|from|for|during|into|out of|up with|between|among|through|across|within|upon|apart from|according to|prior to|regardless of)\b/i;

const DANGLING_PREP_REGEX = /\b(of|in|on|for|with|to|from|at|by|about|against|into|over|between|among|through|under|without|upon)$/i;

// 24 universally coherent, natural sentence frames for Verb Phrases (VP)
const VP_SENTENCE_FRAMES = [
  {
    en: (vp) => `Experienced professionals always strive to ${vp} when handling complex responsibilities at work.`,
    vi: (vi) => `Những chuyên gia giàu kinh nghiệm luôn nỗ lực ${vi} khi giải quyết các trách nhiệm phức tạp trong công việc.`
  },
  {
    en: (vp) => `Local leaders decided to ${vp} in order to improve living conditions across the community.`,
    vi: (vi) => `Các nhà lãnh đạo địa phương đã quyết định ${vi} nhằm nâng cao điều kiện sống trên toàn cộng đồng.`
  },
  {
    en: (vp) => `Project coordinators must ${vp} before launching the next stage of the initiative.`,
    vi: (vi) => `Các điều phối viên dự án phải ${vi} trước khi triển khai giai đoạn tiếp theo của sáng kiến.`
  },
  {
    en: (vp) => `University mentors encourage students to ${vp} during collaborative group discussions.`,
    vi: (vi) => `Các giảng viên hướng dẫn khuyến khích sinh viên ${vi} trong các buổi thảo luận nhóm hợp tác.`
  },
  {
    en: (vp) => `Forward-thinking organizations need to ${vp} to remain effective in a changing world.`,
    vi: (vi) => `Các tổ chức có tầm nhìn tiến bộ cần phải ${vi} để duy trì hiệu quả trong một thế giới đang biến đổi.`
  },
  {
    en: (vp) => `Advisory committees recommended that teams ${vp} throughout the implementation period.`,
    vi: (vi) => `Các ủy ban cố vấn đã khuyến nghị các nhóm nên ${vi} trong suốt giai đoạn triển khai thực hiện.`
  },
  {
    en: (vp) => `Community members worked together to ${vp} after discussing the matter thoroughly.`,
    vi: (vi) => `Các thành viên trong cộng đồng đã cùng nhau phối hợp để ${vi} sau khi thảo luận kỹ lưỡng về vấn đề này.`
  },
  {
    en: (vp) => `Senior specialists managed to ${vp} despite facing strict time and resource constraints.`,
    vi: (vi) => `Các chuyên viên cấp cao đã xoay xở để ${vi} mặc dù phải đối mặt với những giới hạn nghiêm ngặt về thời gian và nguồn lực.`
  },
  {
    en: (vp) => `Responsible citizens should ${vp} whenever they participate in public community programs.`,
    vi: (vi) => `Những công dân có trách nhiệm nên ${vi} mỗi khi tham gia vào các chương trình cộng đồng chung.`
  },
  {
    en: (vp) => `Research groups frequently ${vp} when evaluating long-term practical outcomes.`,
    vi: (vi) => `Các nhóm nghiên cứu thường xuyên ${vi} khi đánh giá những kết quả thực tiễn lâu dài.`
  },
  {
    en: (vp) => `Policy analysts advised the board to ${vp} before finalizing the annual action plan.`,
    vi: (vi) => `Các nhà phân tích chính sách đã khuyên hội đồng nên ${vi} trước khi hoàn tất kế hoạch hành động hàng năm.`
  },
  {
    en: (vp) => `Dedicated educators often ${vp} so that every learner can achieve their full potential.`,
    vi: (vi) => `Những nhà giáo dục tận tâm thường ${vi} để mọi người học đều có thể phát huy tối đa tiềm năng của mình.`
  },
  {
    en: (vp) => `Independent observers tend to ${vp} when reviewing complex historical developments.`,
    vi: (vi) => `Các nhà quan sát độc lập có xu hướng ${vi} khi xem xét những diễn biến lịch sử phức tạp.`
  },
  {
    en: (vp) => `Legal advisors emphasized the need to ${vp} to protect fairness and transparency.`,
    vi: (vi) => `Các cố vấn pháp lý nhấn mạnh sự cần thiết phải ${vi} nhằm bảo vệ sự công bằng và tính minh bạch.`
  },
  {
    en: (vp) => `Department directors agreed to ${vp} to ensure high standards across all branches.`,
    vi: (vi) => `Giám đốc các bộ phận đã đồng ý ${vi} để đảm bảo tiêu chuẩn cao tại tất cả các chi nhánh.`
  },
  {
    en: (vp) => `Modern managers have to ${vp} when adapting to rapid shifts in everyday life.`,
    vi: (vi) => `Các nhà quản lý hiện đại phải ${vi} khi thích ứng với những thay đổi nhanh chóng trong đời sống hàng ngày.`
  },
  {
    en: (vp) => `International delegates pledged to ${vp} during the annual forum on global cooperation.`,
    vi: (vi) => `Các đại biểu quốc tế đã cam kết ${vi} trong diễn đàn thường niên về hợp tác toàn cầu.`
  },
  {
    en: (vp) => `Skilled practitioners can easily ${vp} once they complete the required practical training.`,
    vi: (vi) => `Những người thực hành lành nghề có thể dễ dàng ${vi} sau khi hoàn thành khóa đào tạo thực tế bắt buộc.`
  },
  {
    en: (vp) => `Leading institutions continue to ${vp} to foster innovation and long-term stability.`,
    vi: (vi) => `Các tổ chức hàng đầu tiếp tục ${vi} nhằm thúc đẩy sự đổi mới sáng tạo và ổn định lâu dài.`
  },
  {
    en: (vp) => `Graduate scholars learned how to ${vp} while conducting research for their projects.`,
    vi: (vi) => `Các học giả sau đại học đã học cách ${vi} trong quá trình thực hiện nghiên cứu cho dự án của mình.`
  },
  {
    en: (vp) => `Regional authorities vowed to ${vp} to safeguard public welfare for future generations.`,
    vi: (vi) => `Chính quyền khu vực đã cam kết ${vi} nhằm bảo vệ phúc lợi chung cho các thế hệ tương lai.`
  },
  {
    en: (vp) => `Careful planners always ${vp} before making any major long-term commitment.`,
    vi: (vi) => `Những người lập kế hoạch cẩn trọng luôn ${vi} trước khi đưa ra bất kỳ cam kết dài hạn quan trọng nào.`
  },
  {
    en: (vp) => `Dedicated teams are working hard to ${vp} through systematic collaboration.`,
    vi: (vi) => `Các đội ngũ tận tâm đang nỗ lực làm việc để ${vi} thông qua sự hợp tác có hệ thống.`
  },
  {
    en: (vp) => `Executive committees must ${vp} to maintain accountability and public confidence.`,
    vi: (vi) => `Các ủy ban điều hành phải ${vi} để duy trì trách nhiệm giải trình và niềm tin của công chúng.`
  }
];

// 24 universally coherent, natural sentence frames for Noun Phrases (NP)
const NP_SENTENCE_FRAMES = [
  {
    en: (np) => `Recent empirical studies highlight the importance of ${np} in improving everyday life.`,
    vi: (vi) => `Các nghiên cứu thực nghiệm gần đây làm nổi bật tầm quan trọng của ${vi} trong việc cải thiện đời sống hàng ngày.`
  },
  {
    en: (np) => `Policy specialists closely examined ${np} before proposing the new community guidelines.`,
    vi: (vi) => `Các chuyên gia chính sách đã xem xét kỹ lưỡng ${vi} trước khi đề xuất bộ hướng dẫn cộng đồng mới.`
  },
  {
    en: (np) => `Modern organizations rely heavily on ${np} to maintain operational effectiveness.`,
    vi: (vi) => `Các tổ chức hiện đại dựa rất nhiều vào ${vi} để duy trì hiệu quả hoạt động.`
  },
  {
    en: (np) => `University lecturers often discuss ${np} when introducing core concepts to students.`,
    vi: (vi) => `Các giảng viên đại học thường thảo luận về ${vi} khi giới thiệu những khái niệm cốt lõi cho sinh viên.`
  },
  {
    en: (np) => `Effective management requires attention to ${np} during periods of rapid transition.`,
    vi: (vi) => `Công tác quản lý hiệu quả đòi hỏi sự chú trọng đến ${vi} trong những giai đoạn chuyển đổi nhanh chóng.`
  },
  {
    en: (np) => `Independent reviewers identified ${np} while evaluating the annual progress report.`,
    vi: (vi) => `Các chuyên gia đánh giá độc lập đã ghi nhận ${vi} trong quá trình rà soát báo cáo tiến độ thường niên.`
  },
  {
    en: (np) => `Field researchers emphasized that ${np} plays a notable role in shaping long-term outcomes.`,
    vi: (vi) => `Các nhà nghiên cứu thực địa nhấn mạnh rằng ${vi} đóng vai trò đáng chú ý trong việc định hình kết quả lâu dài.`
  },
  {
    en: (np) => `Local institutions allocated resources to support ${np} across multiple districts.`,
    vi: (vi) => `Các cơ quan địa phương đã phân bổ nguồn lực để hỗ trợ ${vi} tại nhiều quận huyện khác nhau.`
  },
  {
    en: (np) => `Experienced practitioners paid special attention to ${np} when designing the training program.`,
    vi: (vi) => `Những người làm nghề giàu kinh nghiệm đã đặc biệt chú ý đến ${vi} khi thiết kế chương trình đào tạo.`
  },
  {
    en: (np) => `Social historians pointed out that ${np} contributed significantly to regional development.`,
    vi: (vi) => `Các nhà sử học xã hội chỉ ra rằng ${vi} đã đóng góp đáng kể vào sự phát triển của khu vực.`
  },
  {
    en: (np) => `Community members welcomed ${np} as a practical step toward positive change.`,
    vi: (vi) => `Các thành viên cộng đồng đã đón nhận ${vi} như một bước đi thiết thực hướng tới sự thay đổi tích cực.`
  },
  {
    en: (np) => `Academic seminars provide an ideal forum for scholars to analyze ${np} in detail.`,
    vi: (vi) => `Các buổi hội thảo học thuật mang lại diễn đàn lý tưởng để giới học giả phân tích chi tiết về ${vi}.`
  },
  {
    en: (np) => `Senior leaders recognized that ${np} can create lasting value for the entire organization.`,
    vi: (vi) => `Các nhà lãnh đạo cấp cao nhận thức rõ rằng ${vi} có thể tạo ra giá trị bền vững cho toàn bộ tổ chức.`
  },
  {
    en: (np) => `Regulatory frameworks must account for ${np} to ensure fair treatment for everyone.`,
    vi: (vi) => `Các khuôn khổ quản lý phải tính đến ${vi} nhằm đảm bảo sự đối xử công bằng cho tất cả mọi người.`
  },
  {
    en: (np) => `Interdisciplinary teams monitored ${np} over several years to track practical trends.`,
    vi: (vi) => `Các nhóm nghiên cứu liên ngành đã theo dõi ${vi} trong nhiều năm để nắm bắt các xu hướng thực tế.`
  },
  {
    en: (np) => `Educational reformers argued that ${np} helps cultivate critical thinking among young learners.`,
    vi: (vi) => `Các nhà cải cách giáo dục lập luận rằng ${vi} giúp bồi dưỡng tư duy phản biện ở người học trẻ tuổi.`
  },
  {
    en: (np) => `Investigative journalists documented ${np} to provide readers with an accurate overview.`,
    vi: (vi) => `Các nhà báo điều tra đã ghi chép tư liệu về ${vi} nhằm mang đến cho độc giả cái nhìn tổng quan chính xác.`
  },
  {
    en: (np) => `Comprehensive surveys demonstrated that ${np} influences public attitudes across generations.`,
    vi: (vi) => `Các cuộc khảo sát toàn diện đã chứng minh rằng ${vi} có ảnh hưởng đến thái độ của công chúng qua nhiều thế hệ.`
  },
  {
    en: (np) => `Strategic planners incorporated ${np} into the long-term blueprint for regional growth.`,
    vi: (vi) => `Các nhà hoạch định chiến lược đã tích hợp ${vi} vào bản quy hoạch dài hạn cho sự phát triển vùng.`
  },
  {
    en: (np) => `Public agencies issued clear guidelines on ${np} to promote safety and reliability.`,
    vi: (vi) => `Các cơ quan công quyền đã ban hành hướng dẫn rõ ràng về ${vi} nhằm thúc đẩy sự an toàn và độ tin cậy.`
  },
  {
    en: (np) => `Technical consultants recommended ${np} to improve workflow efficiency and quality.`,
    vi: (vi) => `Các chuyên gia tư vấn kỹ thuật đã khuyến nghị chú trọng ${vi} để nâng cao hiệu suất công việc và chất lượng.`
  },
  {
    en: (np) => `Cultural researchers recorded ${np} to preserve valuable knowledge for future generations.`,
    vi: (vi) => `Các nhà nghiên cứu văn hóa đã ghi nhận ${vi} nhằm gìn giữ tri thức quý giá cho các thế hệ mai sau.`
  },
  {
    en: (np) => `Oversight committees scrutinized ${np} to maintain high ethical and professional standards.`,
    vi: (vi) => `Các ủy ban giám sát đã xem xét kỹ ${vi} nhằm duy trì các chuẩn mực đạo đức và chuyên môn cao.`
  },
  {
    en: (np) => `Behavioral scientists observed that ${np} strongly affects how people make daily decisions.`,
    vi: (vi) => `Các nhà khoa học hành vi quan sát thấy rằng ${vi} tác động mạnh mẽ đến cách con người đưa ra quyết định hàng ngày.`
  }
];

// 12 universally coherent frames for Predicate Adjective Phrases (AdjP)
const ADJP_SENTENCE_FRAMES = [
  {
    en: (adjP) => `The proposed solution proved to be ${adjP} during the comprehensive evaluation.`,
    vi: (vi) => `Giải pháp được đề xuất đã chứng tỏ là ${vi} trong đợt đánh giá toàn diện.`
  },
  {
    en: (adjP) => `Many participants remained ${adjP} even when the discussion turned to challenging topics.`,
    vi: (vi) => `Nhiều người tham gia vẫn giữ trạng thái ${vi} ngay cả khi cuộc thảo luận chuyển sang các chủ đề đầy thử thách.`
  },
  {
    en: (adjP) => `Independent analysts noted that the new approach is ${adjP} compared with earlier methods.`,
    vi: (vi) => `Các nhà phân tích độc lập nhận định rằng cách tiếp cận mới ${vi} hơn hẳn so với những phương pháp trước đây.`
  },
  {
    en: (adjP) => `Local residents became ${adjP} after the council announced the community improvement plan.`,
    vi: (vi) => `Người dân địa phương trở nên ${vi} sau khi hội đồng công bố kế hoạch cải thiện cộng đồng.`
  },
  {
    en: (adjP) => `Experienced professionals must stay ${adjP} when managing demanding situations at work.`,
    vi: (vi) => `Những chuyên gia giàu kinh nghiệm phải luôn giữ sự ${vi} khi xử lý các tình huống đòi hỏi cao trong công việc.`
  },
  {
    en: (adjP) => `The review panel concluded that the initiative is ${adjP} under current conditions.`,
    vi: (vi) => `Hội đồng thẩm định kết luận rằng sáng kiến này hoàn toàn ${vi} trong điều kiện hiện tại.`
  },
  {
    en: (adjP) => `Young learners often feel ${adjP} when mentors provide clear and supportive guidance.`,
    vi: (vi) => `Những người học trẻ tuổi thường cảm thấy ${vi} khi người hướng dẫn đưa ra sự chỉ dẫn rõ ràng và tận tình.`
  },
  {
    en: (adjP) => `Historical records indicate that the traditional practice remained ${adjP} for generations.`,
    vi: (vi) => `Các tư liệu lịch sử chỉ ra rằng tập quán truyền thống này vẫn duy trì tính chất ${vi} qua nhiều thế hệ.`
  },
  {
    en: (adjP) => `Researchers found that overall performance was ${adjP} when preparation began early.`,
    vi: (vi) => `Các nhà nghiên cứu nhận thấy kết quả tổng thể trở nên ${vi} khi khâu chuẩn bị được bắt đầu từ sớm.`
  },
  {
    en: (adjP) => `Public responses to the program were ${adjP} throughout the initial trial phase.`,
    vi: (vi) => `Phản ứng của công chúng đối với chương trình là rất ${vi} trong suốt giai đoạn thử nghiệm ban đầu.`
  }
];

// 10 universally coherent frames for Prepositional Phrases (PP) and Adverbial Phrases (AdvP)
const PP_ADVP_SENTENCE_FRAMES = [
  {
    en: (pp) => `Dedicated professionals continue to perform their duties ${pp} to uphold organizational standards.`,
    vi: (vi) => `Những chuyên gia tận tâm tiếp tục thực hiện nhiệm vụ của mình ${vi} nhằm giữ vững các tiêu chuẩn của tổ chức.`
  },
  {
    en: (pp) => `Project teams coordinated their efforts ${pp} to achieve the shared objective on time.`,
    vi: (vi) => `Các nhóm dự án đã điều phối nỗ lực của họ ${vi} để đạt được mục tiêu chung đúng thời hạn.`
  },
  {
    en: (pp) => `University researchers documented the key findings ${pp} during the multi-year investigation.`,
    vi: (vi) => `Các nhà nghiên cứu đại học đã ghi chép lại những phát hiện chính ${vi} trong suốt cuộc khảo sát kéo dài nhiều năm.`
  },
  {
    en: (pp) => `Local enterprises adapted their operations ${pp} to serve community needs more effectively.`,
    vi: (vi) => `Các doanh nghiệp địa phương đã điều chỉnh hoạt động ${vi} để phục vụ nhu cầu cộng đồng hiệu quả hơn.`
  },
  {
    en: (pp) => `Citizens across the region participated in the public initiative ${pp} throughout the year.`,
    vi: (vi) => `Người dân khắp khu vực đã tham gia vào sáng kiến cộng đồng ${vi} trong suốt cả năm.`
  },
  {
    en: (pp) => `Skilled negotiators resolved the complex issue ${pp} before the official deadline expired.`,
    vi: (vi) => `Các nhà đàm phán giàu kinh nghiệm đã giải quyết vấn đề phức tạp ${vi} trước khi thời hạn chính thức kết thúc.`
  },
  {
    en: (pp) => `Community volunteers organized the educational workshop ${pp} with strong local support.`,
    vi: (vi) => `Các tình nguyện viên cộng đồng đã tổ chức buổi hội thảo giáo dục ${vi} với sự ủng hộ mạnh mẽ tại địa phương.`
  },
  {
    en: (pp) => `Public institutions provide essential services ${pp} so that all residents benefit equally.`,
    vi: (vi) => `Các cơ quan công lập cung cấp những dịch vụ thiết yếu ${vi} để mọi người dân đều được hưởng lợi công bằng.`
  }
];

export function buildExampleFromFirstCollocation(word, pos, topic, rawMeaningVi, firstCollocationStr, seedIndex = 0) {
  const hw = String(word || "").trim();
  const hwLower = hw.toLowerCase();
  const primaryToken = hwLower.split(/[\s-]+/).filter(Boolean)[0] || hwLower;
  const stem = primaryToken.slice(0, Math.min(primaryToken.length, 5));
  const primaryPos = String(pos || "noun").toLowerCase().split("/")[0].trim();
  const coreVi = extractCleanCoreMeaning(rawMeaningVi).toLowerCase();

  let { cEn, cVi } = splitCollocationEnVi(firstCollocationStr);
  if (!cEn) cEn = hw;
  if (!cVi) cVi = coreVi;

  // Clean cEn
  let isInfinitive = /^to\s+[a-z]/i.test(cEn);
  let cleanEn = cEn
    .replace(/^to\s+/i, "")
    .replace(/\([^)]*\)/g, "")
    .replace(/\[[^\]]*\]/g, "")
    .split(";")[0]
    .replace(/([a-zA-Z-]+)\/([a-zA-Z-]+)/g, "$1")
    .replace(/\.+$/, "")
    .replace(/\b(someone's|somebody's)\b/gi, "a colleague's")
    .replace(/\b(one's)\b/gi, "their")
    .replace(/\b(oneself)\b/gi, "themselves")
    .replace(/\b(someone|somebody)\b/gi, "others")
    .replace(/\b(something)\b/gi, "the matter")
    .replace(/\s+/g, " ")
    .trim();

  let cleanVi = cVi
    .replace(/\.+$/, "")
    .replace(/\b(của ai đó|của ai)\b/gi, "của người khác")
    .replace(/\b(ai đó|ai)\b/gi, "người khác")
    .replace(/\b(cái gì đó|điều gì đó|việc gì)\b/gi, "vấn đề này")
    .replace(/\s+/g, " ")
    .trim();

  // If cleanEn ends with a dangling preposition, complete it naturally
  if (DANGLING_PREP_REGEX.test(cleanEn)) {
    const prepMatch = cleanEn.match(DANGLING_PREP_REGEX);
    const prep = prepMatch ? prepMatch[1].toLowerCase() : "of";
    if (prep === "in") {
      cleanEn += " modern society";
      if (/\b(trong|ở|vào)$/i.test(cleanVi)) cleanVi += " xã hội hiện đại";
    } else if (prep === "on" || prep === "upon") {
      cleanEn += " public wellbeing";
      if (/\b(trên|về|đối với|vào)$/i.test(cleanVi)) cleanVi += " phúc lợi cộng đồng";
    } else if (prep === "with") {
      cleanEn += " international standards";
      if (/\b(với|cùng)$/i.test(cleanVi)) cleanVi += " các tiêu chuẩn quốc tế";
    } else if (prep === "to") {
      cleanEn += " sustainable development";
      if (/\b(đối với|cho|với|đến|tới)$/i.test(cleanVi)) cleanVi += " sự phát triển bền vững";
    } else if (prep === "for") {
      cleanEn += " future generations";
      if (/\b(cho|dành cho|vì|về)$/i.test(cleanVi)) cleanVi += " các thế hệ tương lai";
    } else {
      cleanEn += " the entire community";
      if (/\b(của|từ|bởi|về|với|cho|trong)$/i.test(cleanVi)) cleanVi += " toàn thể cộng đồng";
    }
  }

  // Ensure stem of headword is present in cleanEn
  if (stem && !cleanEn.toLowerCase().includes(stem)) {
    if (primaryPos === "verb") {
      cleanEn = `${hwLower} and ${cleanEn}`;
    } else if (primaryPos === "adj") {
      cleanEn = `${hwLower} ${cleanEn}`;
    } else {
      cleanEn = `${cleanEn} of ${hwLower}`;
    }
  }

  // Lowercase first letter of cleanEn unless it starts with "I " or proper noun
  if (!/^I\b/.test(cleanEn) && !/^(Vietnam|English|Noah|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December)\b/.test(cleanEn)) {
    cleanEn = cleanEn.charAt(0).toLowerCase() + cleanEn.slice(1);
  }
  cleanVi = cleanVi.charAt(0).toLowerCase() + cleanVi.slice(1);

  const tokens = cleanEn.split(/\s+/).filter(Boolean);
  const firstWord = (tokens[0] || "").toLowerCase();
  const lastWord = (tokens[tokens.length - 1] || "").toLowerCase();

  // Determine grammatical constituent type of cleanEn
  if (PREP_STARTERS.test(cleanEn) || primaryPos === "adv") {
    if (VERB_STARTERS.has(firstWord)) {
      const f = VP_SENTENCE_FRAMES[seedIndex % VP_SENTENCE_FRAMES.length];
      return { en: f.en(cleanEn), vi: f.vi(cleanVi) };
    }
    const f = PP_ADVP_SENTENCE_FRAMES[seedIndex % PP_ADVP_SENTENCE_FRAMES.length];
    return { en: f.en(cleanEn), vi: f.vi(cleanVi) };
  }

  if (isInfinitive || VERB_STARTERS.has(firstWord) || (primaryPos === "verb" && !/^(a|an|the)\b/i.test(cleanEn))) {
    if (/^(eager|reluctant|afraid|ready|willing|able|unable|likely|unlikely|apt|prone|disinclined|disposed)\s+to\b/i.test(cleanEn)) {
      const f = ADJP_SENTENCE_FRAMES[seedIndex % ADJP_SENTENCE_FRAMES.length];
      return { en: f.en(cleanEn), vi: f.vi(cleanVi) };
    }
    const f = VP_SENTENCE_FRAMES[seedIndex % VP_SENTENCE_FRAMES.length];
    return { en: f.en(cleanEn), vi: f.vi(cleanVi) };
  }

  if (primaryPos === "adj") {
    const endsWithHeadwordAdj = lastWord.startsWith(stem) && !/^(a|an|the)\b/i.test(cleanEn);
    const hasPrepositionAfterAdj = tokens.length >= 2 && tokens[0].toLowerCase().startsWith(stem) && PREP_VI_MAP[tokens[1]?.toLowerCase()];
    if (endsWithHeadwordAdj || hasPrepositionAfterAdj) {
      const f = ADJP_SENTENCE_FRAMES[seedIndex % ADJP_SENTENCE_FRAMES.length];
      return { en: f.en(cleanEn), vi: f.vi(cleanVi) };
    }
  }

  // Default: Noun Phrase (NP)
  const f = NP_SENTENCE_FRAMES[seedIndex % NP_SENTENCE_FRAMES.length];
  return { en: f.en(cleanEn), vi: f.vi(cleanVi) };
}
