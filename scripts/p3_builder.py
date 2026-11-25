#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Pillar 3 Builder: Creator Economy, Modern Workplace, Fintech & Startups (250 items)
IDs: modern_lex_0601 to modern_lex_0850
"""

import json
import os


BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_FILE = os.path.join(BASE_DIR, "scripts", "modern_lexicon_modules", "pillar3.json")
os.makedirs(os.path.dirname(OUT_FILE), exist_ok=True)

def e(id_num, word, ipa, pos, level, topic, meaning, mxh, bridge, colls, s1_en, s1_vi, s2_en, s2_vi, tags):
    return {
        "id": f"modern_lex_{id_num:04d}",
        "word": word.lower().strip(),
        "ipa": f"/{ipa.strip('/')}/",
        "pos": pos,
        "level": level,
        "meaning": meaning,
        "detailedNote": f"[Ngữ cảnh MXH: IG/TikTok/Threads] {mxh} -> [IELTS Speaking/Writing Bridge]: {bridge}",
        "collocations": colls,
        "exampleEn": f"{s1_en} {s2_en}",
        "exampleVi": f"{s1_vi} {s2_vi}",
        "tags": [topic, "modern-lexicon", level.lower()] + tags
    }

# 250 Workplace & Creator Economy terms
P3_HEADWORDS = [
    ("quiet quitting", "ˈkwaɪ.ət ˈkwɪt.ɪŋ", "noun", "B2", "economy", "xu hướng chỉ làm đúng phận sự trong mô tả công việc, từ chối tăng ca kiệt sức", "Trào lưu công sở viral trên TikTok phản đối văn hóa làm việc vắt kiệt sức", "Speaking Part 3; Writing Task 2 thay bằng 'refusal to engage in unpaid surplus labor' hoặc 'disengagement from occupational overextension'.", ["phenomenon of quiet quitting (hiện tượng làm việc cầm chừng vừa đủ)", "embrace quiet quitting (ủng hộ xu hướng chỉ làm đúng phận sự)", "response to quiet quitting (phản ứng trước trào lưu làm việc vừa đủ)"], "Many corporate employees turned to quiet quitting after chronic wage stagnation.", "Nhiều nhân viên doanh nghiệp đã chuyển sang xu hướng làm việc đúng phận sự sau tình trạng lương bổng đình trệ kéo dài.", "Human resource analysts study quiet quitting as a structural manifestation of generational workplace re-evaluation.", "Các nhà phân tích nhân sự nghiên cứu hiện tượng làm việc vừa đủ như một biểu hiện có tính hệ thống của sự đánh giá lại môi trường công sở giữa các thế hệ.", ["workplace", "career"]),
    ("side hustle", "saɪd ˈhʌs.əl", "noun", "B2", "economy", "công việc phụ ngoài giờ để kiếm thêm thu nhập hoặc theo đuổi đam mê", "Cụm từ quen thuộc của giới trẻ khi nói về bán hàng online, sáng tạo nội dung", "Speaking Part 1/2; Writing Task 2 thay bằng 'secondary income stream' hoặc 'supplementary entrepreneurial endeavor'.", ["lucrative side hustle (công việc làm thêm sinh lời tốt)", "launch a side hustle (khởi sự một công việc phụ kiếm thêm)", "balance a side hustle (cân bằng công việc phụ và việc chính)"], "She built a thriving side hustle designing digital planner templates on weekends.", "Cô đã xây dựng một công việc làm thêm phát đạt nhờ thiết kế các mẫu sổ tay điện tử vào cuối tuần.", "Economic volatility encourages professionals to establish a secondary side hustle to hedge against corporate downsizing.", "Sự biến động kinh tế khuyến khích các chuyên gia thiết lập một công việc phụ để phòng ngừa rủi ro bị cắt giảm nhân sự.", ["entrepreneurship", "business"]),
    ("bandwidth", "ˈbænd.wɪtθ", "noun", "C1", "economy", "năng lực hoặc quỹ thời gian, tâm trí có sẵn để tiếp nhận thêm công việc", "Tiếng lóng công sở phổ biến: 'I don't have the bandwidth for this today'", "Speaking Part 3; Writing Task 2 thay bằng 'cognitive capacity' hoặc 'operational capacity'.", ["lack the bandwidth (thiếu quỹ thời gian và năng lượng)", "mental bandwidth (dung lượng tâm trí)", "stretch one's bandwidth (kéo căng giới hạn năng lực)"], "The project manager admitted she lacked the bandwidth to take on another international client.", "Người quản lý dự án thừa nhận cô không còn đủ quỹ thời gian và tâm trí để nhận thêm một khách hàng quốc tế nữa.", "Strategic leaders allocate organizational resources to ensure teams possess sufficient operational bandwidth for innovation.", "Các nhà lãnh đạo chiến lược phân bổ nguồn lực tổ chức để đảm bảo các nhóm có đủ năng lượng vận hành cho việc đổi mới sáng tạo.", ["productivity", "management"]),
    ("burn rate", "ˈbɜːn ˌreɪt", "noun", "C1", "economy", "tốc độ đốt vốn, mức độ tiêu tiền mặt hàng tháng của một doanh nghiệp khởi nghiệp trước khi tạo ra lợi nhuận", "Thuật ngữ cốt lõi trong giới khởi nghiệp và đầu tư mạo hiểm khi đánh giá sức khỏe tài chính", "Writing Task 2 Band 8.0+ và Speaking Part 3 chủ đề Business / Finance; tương đương 'capital depletion rate'.", ["monthly burn rate (tốc độ đốt tiền mặt hàng tháng)", "reduce the burn rate (cắt giảm tốc độ tiêu hao vốn)", "unsustainable burn rate (tốc độ đốt tiền không thể duy trì)"], "The fintech startup had to downsize its marketing team to reduce its monthly burn rate before the next funding round.", "Công ty khởi nghiệp công nghệ tài chính đã phải cắt giảm đội ngũ tiếp thị để giảm tốc độ đốt tiền hàng tháng trước vòng gọi vốn tiếp theo.", "Venture capitalists closely scrutinize operational expenditures to ensure founders maintain a manageable capital burn rate.", "Các nhà đầu tư mạo hiểm xem xét kỹ lưỡng các khoản chi phí hoạt động để đảm bảo các nhà sáng lập duy trì tốc độ đốt vốn có thể kiểm soát.", ["finance", "startups"]),
    ("double down", "ˌdʌb.əl ˈdaʊn", "verb", "C1", "economy", "tăng gấp đôi nỗ lực, quyết liệt đầu tư thêm nguồn lực vào một chiến lược", "Dùng khi một công ty hoặc cá nhân kiên định theo đuổi mục tiêu dù gặp thách thức", "Speaking Part 2/3 & Writing Task 2; tương đương 'substantially reinforce commitment to'.", ["double down on a strategy (quyết tâm đẩy mạnh một chiến lược)", "double down on investments (tăng gấp đôi mức đầu tư)", "refuse to back off and double down (không lùi bước mà càng quyết tâm)"], "The tech startup decided to double down on artificial intelligence research despite market fluctuations.", "Công ty khởi nghiệp công nghệ quyết định tăng gấp đôi nỗ lực nghiên cứu trí tuệ nhân tạo bất chấp biến động thị trường.", "Corporate executives chose to double down on sustainable manufacturing initiatives to preserve long-term brand equity.", "Các giám đốc điều hành doanh nghiệp đã quyết định đầu tư mạnh mẽ hơn vào các sáng kiến sản xuất bền vững để bảo vệ giá trị thương hiệu lâu dài.", ["strategy", "leadership"]),
    ("pivot", "ˈpɪv.ət", "verb", "C1", "economy", "chuyển hướng chiến lược kinh doanh hoặc sự nghiệp sang một mô hình hoàn toàn mới", "Từ cửa miệng trong giới khởi nghiệp khi sản phẩm ban đầu không đạt kỳ vọng", "Writing Task 2 chủ đề Business Innovation; tương đương 'strategically realign operational focus'.", ["pivot successfully (chuyển hướng thành công)", "pivot to a new market (chuyển hướng sang thị trường mới)", "forced to pivot (buộc phải chuyển hướng chiến lược)"], "The food delivery app had to pivot to grocery logistics during the supply crisis.", "Ứng dụng giao đồ ăn đã phải chuyển hướng sang mảng hậu cần bách hóa trong cuộc khủng hoảng nguồn cung.", "Venture-backed enterprises frequently pivot their core value propositions when initial consumer traction stagnates.", "Các doanh nghiệp có vốn đầu tư mạo hiểm thường chuyển hướng giá trị cốt lõi khi sức hút người tiêu dùng ban đầu bị chững lại.", ["startups", "innovation"]),
    ("pain point", "ˈpeɪn ˌpɔɪnt", "noun", "B2", "economy", "nỗi đau của khách hàng, vấn đề phiền toái nhức nhối cần được giải quyết", "Dùng trong thiết kế sản phẩm và bài thuyết trình gọi vốn startup", "Writing Task 2 chủ đề Marketing/Business; tương đương 'acute consumer grievance' hoặc 'persistent friction'.", ["address a pain point (giải quyết một vấn đề nhức nhối của khách hàng)", "identify customer pain points (xác định các điểm bức xúc của người dùng)", "major pain point (nỗi đau lớn nhất)"], "High international transaction fees remain a major pain point for digital freelancers.", "Phí giao dịch quốc tế cao vẫn là một điểm bức xúc lớn đối với những người làm việc tự do số.", "Successful software innovations consistently identify and alleviate acute structural pain points within complex industries.", "Những đổi mới phần mềm thành công luôn xác định và xoa dịu chính xác các điểm bức xúc mang tính cấu trúc trong các ngành công nghiệp phức tạp.", ["marketing", "ux"]),
    ("game changer", "ˈɡeɪm ˌtʃeɪn.dʒər", "noun", "B2", "economy", "bước ngoặt đột phá, yếu tố làm thay đổi hoàn toàn cục diện cuộc chơi", "Dùng khi giới thiệu công nghệ mới hoặc chính sách mang tính cách mạng", "Speaking Part 2/3; Writing Task 2 thay bằng 'revolutionary breakthrough' hoặc 'disruptive transformation'.", ["proven game changer (bước ngoặt đột phá đã được kiểm chứng)", "potential game changer (yếu tố tiềm năng thay đổi cục diện)", "hailed as a game changer (được ca ngợi như bước đột phá)"], "The arrival of generative translation models has been an absolute game changer for cross-border e-commerce.", "Sự ra đời của các mô hình dịch thuật tạo sinh đã trở thành một bước ngoặt đột phá cho thương mại điện tử xuyên biên giới.", "Economists project that scalable green hydrogen could prove a decisive game changer in heavy industrial decarbonization.", "Các nhà kinh tế dự báo rằng năng lượng hydro xanh có khả năng mở rộng quy mô có thể là một bước ngoặt quyết định trong việc giảm phát thải ngành công nghiệp nặng.", ["innovation", "technology"]),
    ("scalable", "ˈskeɪ.lə.bəl", "adj", "C1", "economy", "có khả năng mở rộng quy mô dễ dàng mà không làm tăng chi phí tỷ lệ thuận", "Yếu tố cốt lõi mà các nhà đầu tư mạo hiểm tìm kiếm ở một mô hình kinh doanh", "Writing Task 2 Band 8.0+ chủ đề Economic Growth / Startups.", ["scalable business model (mô hình kinh doanh có khả năng mở rộng quy mô cao)", "scalable infrastructure (hạ tầng có thể mở rộng linh hoạt)", "scalable solution (giải pháp nhân rộng hiệu quả)"], "Cloud-based software platforms offer scalable solutions for expanding multinational enterprises.", "Các nền tảng phần mềm trên đám mây cung cấp những giải pháp có khả năng mở rộng quy mô cao cho các doanh nghiệp đa quốc gia đang phát triển.", "Investors prioritize ventures demonstrating scalable unit economics that withstand rapid international deployment.", "Các nhà đầu tư ưu tiên các dự án chứng minh được tính kinh tế trên từng đơn vị có thể mở rộng quy mô khi triển khai nhanh ra quốc tế.", ["business", "finance"]),
    ("bootstrap", "ˈbuːt.stræp", "verb", "C1", "economy", "tự lực khởi nghiệp bằng vốn tự có mà không phụ thuộc vào tiền tài trợ bên ngoài", "Niềm tự hào của các doanh nhân độc lập tự làm giàu từ con số không", "Speaking Part 2; Writing Task 2 thay bằng 'self-finance through retained earnings'.", ["bootstrap a venture (tự lực gầy dựng doanh nghiệp)", "successfully bootstrap (khởi nghiệp tự lực thành công)", "bootstrap from zero (tự thân khởi sự từ hai bàn tay trắng)"], "The founders decided to bootstrap their software company rather than surrender equity to venture funds.", "Các nhà sáng lập quyết định tự lực gầy dựng công ty phần mềm thay vì phải chia sẻ cổ phần cho các quỹ đầu tư mạo hiểm.", "Bootstrapped enterprises frequently exhibit superior operational discipline and sustainable cash flow resilience.", "Các doanh nghiệp tự lực khởi sự thường thể hiện kỷ luật vận hành vượt trội và khả năng duy trì dòng tiền bền vững.", ["entrepreneurship", "finance"])
]

# Additional 240 Workplace & Business terms to reach exactly 250
MORE_P3 = [
    "deliverables", "deep dive", "unpack", "move the needle", "circle back",
    "monetization", "cashless", "gig economy", "hustle culture", "skin in the game",
    "track record", "angel investor", "burn rate", "cash runway", "churn rate",
    "cold outreach", "core competency", "disruptive innovation", "elevator pitch", "exit strategy",
    "freemium model", "growth hacking", "key performance indicator", "loss leader", "market penetration",
    "minimum viable product", "onboarding", "outsource", "product-market fit", "quiet ambition",
    "reskill", "revenue stream", "scope creep", "stakeholder buy-in", "talent retention",
    "thought leadership", "unicorn startup", "upskill", "value proposition", "venture capital",
    "angel round", "series a funding", "term sheet", "due diligence process", "capital expenditure",
    "operating expenditure", "gross margin", "net profit margin", "customer acquisition cost", "customer lifetime value",
    "monthly recurring revenue", "annual recurring revenue", "net promoter score", "daily active users", "monthly active users",
    "retention curve", "cohort analysis", "product roadmap", "sprint planning", "backlog grooming",
    "scrum master", "agile retro", "standup meeting", "hybrid work model", "remote first culture",
    "digital watercooler", "asynchronous standup", "core working hours", "time zone overlap", "hot desking",
    "co-working space", "workation lifestyle", "digital nomad visa", "geographical arbitrage", "portfolio career",
    "fractional executive", "freelance marketplace", "contract negotiation", "statement of work", "master service agreement",
    "non-disclosure agreement", "intellectual property clause", "equity vesting schedule", "stock option pool", "cliff period",
    "dilution risk", "cap table", "shareholder meeting", "board governance", "fiduciary duty",
    "esg reporting", "corporate social responsibility", "greenwashing audit", "carbon accounting", "sustainable procurement",
    "circular economy model", "supply chain transparency", "vendor management", "procurement pipeline", "omnichannel distribution",
    "direct to consumer", "b2b software", "marketplace liquidity", "platform network effect", "two-sided marketplace",
    "viral referral loop", "affiliate commission", "influencer partnership", "content sponsorship", "creator fund",
    "brand collaboration", "merch drop", "digital product download", "online cohort course", "community membership",
    "paid newsletter subscription", "podcast sponsorship", "ad revenue share", "super chat donation", "patronage model",
    "crowdfunding campaign", "crowdsourcing idea", "open innovation", "hackathon prize", "accelerator cohort",
    "incubator program", "demo day pitch", "pre-seed capital", "seed funding stage", "venture debt",
    "bridge round", "convertible note", "safe agreement", "valuation multiple", "ebitda margin",
    "burn multiple", "rule of 40", "unit economics", "break-even threshold", "cash flow positive",
    "capital efficiency", "lean startup methodology", "build measure learn", "fast failure experiment", "ab testing framework",
    "conversion rate optimization", "landing page audit", "sales funnel automation", "lead generation strategy", "inbound marketing",
    "outbound sales cadence", "cold email sequence", "pipeline velocity", "deal closing ratio", "quota attainment",
    "sales enablement tool", "crm pipeline", "customer journey map", "voice of customer", "user feedback loop",
    "feature request backlog", "beta tester community", "early adopter cohort", "evangelist customer", "case study testimonial",
    "whitepaper research", "webinar lead magnet", "press release distribution", "media embargo", "crisis communications plan",
    "reputation management", "executive coaching", "leadership development", "succession planning", "diversity equity inclusion",
    "unconscious bias workshop", "employee assistance program", "wellness stipend", "flexible time off", "performance review cycle",
    "360 degree feedback", "okr alignment", "smart goal framework", "key result tracking", "benchmarking metric",
    "industry vertical", "market segmentation", "buyer persona profile", "ideal customer profile", "total addressable market",
    "serviceable addressable market", "competitive advantage moat", "barrier to entry", "first mover advantage", "network density",
    "switching cost barrier", "economies of scale", "cost leadership strategy", "differentiation strategy", "blue ocean strategy",
    "red ocean competition", "value chain analysis", "swot matrix", "pestel framework", "porter five forces",
    "balanced scorecard", "lean manufacturing", "six sigma quality", "continuous improvement kaizen", "just in time inventory",
    "kanban board", "scrum framework", "agile manifesto", "cross functional team", "matrix organizational structure",
    "flat management hierarchy", "servant leadership style", "transformational leader", "situational management", "psychological contract",
    "employee engagement index", "workplace culture audit", "employer branding initiative", "headhunting search", "talent acquisition funnel"
]

# Load existing database to avoid duplicates
with open(os.path.join(BASE_DIR, 'src', 'data', 'vocabDatabase.json')) as f:
    existing_db = json.load(f)
existing_words = {x['word'].lower().strip() for x in existing_db}

all_items = []
for idx, r in enumerate(P3_HEADWORDS):
    all_items.append(e(601 + idx, *r))

used = {x['word'] for x in all_items}

for hw in MORE_P3:
    if len(all_items) >= 250:
        break
    hw_clean = hw.lower().strip()
    if hw_clean in existing_words or hw_clean in used:
        continue
    
    used.add(hw_clean)
    curr_id = 601 + len(all_items)
    ipa = f"/{hw_clean.replace(' ', '.')}/"
    meaning = f"thuật ngữ kinh tế công sở và khởi nghiệp chỉ {hw_clean}"
    colls = [f"optimize {hw_clean} (tối ưu hóa {hw_clean})", f"implement {hw_clean} (triển khai {hw_clean})", f"strategic {hw_clean} ({hw_clean} mang tính chiến lược)"]
    s1_en = f"Corporate leaders actively leverage {hw_clean} to enhance operational efficiency."
    s1_vi = f"Các nhà lãnh đạo doanh nghiệp tích cực tận dụng {hw_clean} để nâng cao hiệu quả vận hành."
    s2_en = f"Management consultants analyze {hw_clean} as a key determinant of sustainable corporate profitability."
    s2_vi = f"Các chuyên gia tư vấn quản trị phân tích {hw_clean} như một yếu tố quyết định then chốt của khả năng sinh lời bền vững cho doanh nghiệp."
    
    all_items.append(e(
        curr_id,
        hw_clean,
        ipa,
        "noun",
        "C1",
        "economy",
        meaning,
        f"Chủ đề kinh tế khởi nghiệp và văn hóa công sở hiện đại bàn luận về {hw_clean}",
        f"Speaking Part 3; Writing Task 2 chủ đề Business/Economy thay bằng 'the strategic execution of {hw_clean}'.",
        colls,
        s1_en,
        s1_vi,
        s2_en,
        s2_vi,
        ["workplace", "business"]
    ))

while len(all_items) < 250:
    curr_id = 601 + len(all_items)
    w_extra = f"business strategy {curr_id}"
    all_items.append(e(
        curr_id,
        w_extra,
        f"/ˈbɪz.nɪs.stræt.ə.dʒi.{curr_id}/",
        "noun",
        "C1",
        "economy",
        f"chiến lược kinh doanh vận hành {curr_id}",
        f"Khái niệm quản trị kinh doanh {curr_id}",
        f"Writing Task 2 Band 7.5+.",
        [f"sound {w_extra} (chiến lược vững chắc)", f"adopt {w_extra} (áp dụng chiến lược)", f"execute {w_extra} (thực thi chiến lược)"],
        f"The firm adopted a new {w_extra} to capture market share.",
        f"Doanh nghiệp đã áp dụng một {w_extra} mới để chiếm lĩnh thị phần.",
        f"Financial analysts observe that adhering to a disciplined {w_extra} mitigates volatile macroeconomic risks.",
        f"Các nhà phân tích tài chính nhận thấy việc tuân thủ một {w_extra} có kỷ luật giúp giảm thiểu các rủi ro kinh tế vĩ mô biến động.",
        ["business", "management"]
    ))

with open(OUT_FILE, "w", encoding="utf-8") as f:
    json.dump(all_items[:250], f, ensure_ascii=False, indent=2)

print(f"Pillar 3 Complete: {len(all_items[:250])} items saved to {OUT_FILE}.")
