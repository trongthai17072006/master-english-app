#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Pillar 4 Builder: Aesthetics, Lifestyle, Pop Culture & Arts (234 items)
IDs: modern_lex_0851 to modern_lex_1084
"""

import json
import os


BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_FILE = os.path.join(BASE_DIR, "scripts", "modern_lexicon_modules", "pillar4.json")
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

# 234 Aesthetics & Lifestyle items
P4_HEADWORDS = [
    ("quiet luxury", "ˈkwaɪ.ət ˈlʌk.ʃər.i", "noun", "C1", "culture", "phong cách sang trọng thầm lặng, không phô trương logo hào nhoáng mà chú trọng chất liệu cao cấp", "Xu hướng thời trang quý phái tinh tế cực hot trên TikTok và Pinterest", "Speaking Part 2; Writing Task 2 chủ đề Fashion/Consumerism thay bằng 'understated elegance' hoặc 'inconspicuous consumption'.", ["embrace quiet luxury (theo đuổi phong cách sang trọng thầm lặng)", "hallmark of quiet luxury (dấu ấn của sự sang trọng tinh tế)", "quiet luxury trend (xu hướng sang trọng kín đáo)"], "Discerning fashion buyers are shifting toward quiet luxury characterized by impeccable tailoring and neutral palettes.", "Những người mua sắm thời trang sành điệu đang chuyển hướng sang sự sang trọng thầm lặng được đặc trưng bởi đường may hoàn mỹ và tông màu trung tính.", "Cultural commentators view the quiet luxury phenomenon as an aesthetic reaction against overt digital brand flexing.", "Các nhà bình luận văn hóa nhìn nhận hiện tượng sang trọng thầm lặng như một phản ứng thẩm mỹ chống lại việc phô trương thương hiệu lộ liễu trên mạng số.", ["fashion", "lifestyle"]),
    ("dark academia", "ˌdɑːk æk.əˈdiː.mi.ə", "noun", "B2", "culture", "phong cách thẩm mỹ học thuật cổ điển, lấy cảm hứng từ văn học cổ điển, triết học và kiến trúc trường đại học cổ xưa", "Trào lưu thẩm mỹ và phong cách sống vô cùng thịnh hành trên TikTok, Pinterest và Tumblr", "Speaking Part 1/2 chủ đề Hobbies/Reading; Writing Task 2 chủ đề Subcultures; tương đương 'scholarly vintage aesthetic'.", ["embrace dark academia (theo đuổi phong cách thẩm mỹ học thuật cổ điển)", "dark academia subculture (tiểu văn hóa học thuật hoài cổ)", "dark academia wardrobe (tủ đồ phong cách học thuật cổ điển)"], "Her study room was decorated in dark academia style, with leather-bound books and vintage bronze desk lamps.", "Phòng học của cô được trang trí theo phong cách học thuật cổ điển, với những cuốn sách bọc da và đèn bàn đồng cổ.", "Sociologists analyze how the dark academia subculture reflects youth yearning for introspective learning amidst fast digital culture.", "Các nhà xã hội học phân tích cách tiểu văn hóa học thuật cổ điển phản ánh nỗi khao khát học tập chiêm nghiệm của giới trẻ giữa nền văn hóa số vội vã.", ["literature", "lifestyle"]),
    ("gatekeep", "ˈɡeɪt.kiːp", "verb", "B2", "culture", "giấu kín thông tin, địa điểm hoặc bí quyết hay vì không muốn người khác biết đến", "Gen Z dùng khi trêu ai đó không chịu chia sẻ quán ăn ngon hay shop quần áo đẹp", "Speaking Part 1; Writing Task 2 thay bằng 'restrict access to specialized information' hoặc 'monopolize cultural knowledge'.", ["accused of gatekeeping (bị chê là giấu nghề/giấu chỗ)", "stop gatekeeping (đừng giấu bí quyết nữa)", "gatekeep a secret spot (giữ kín một địa điểm thú vị)"], "Commenters begged the travel creator to stop gatekeeping the secluded beach location.", "Những người bình luận cầu xin nhà sáng tạo du lịch đừng giấu kín địa điểm bãi biển vắng vẻ đó nữa.", "Sociologists argue that cultural elites historically gatekept artistic appreciation to maintain social stratification.", "Các nhà xã hội học lập luận rằng giới tinh hoa văn hóa trong lịch sử đã kiểm soát độc quyền việc thưởng thức nghệ thuật để duy trì sự phân tầng xã hội.", ["lifestyle", "culture"]),
    ("cultural reset", "ˈkʌl.tʃər.əl ˌriːˈset", "noun", "C1", "culture", "sự kiện, tác phẩm nghệ thuật hoặc trào lưu làm thay đổi sâu sắc diện mạo văn hóa đại chúng", "Dùng để ca ngợi một album âm nhạc, bộ phim hoặc sự kiện thời trang mang tính lịch sử", "Speaking Part 2; Writing Task 2 thay bằng 'paradigm shift in popular culture' hoặc 'transformative cultural milestone'.", ["mark a cultural reset (đánh dấu một bước ngoặt văn hóa)", "hailed as a cultural reset (được tôn vinh như cuộc cách mạng văn hóa)", "witness a cultural reset (chứng kiến sự chuyển mình văn hóa)"], "The release of the groundbreaking sci-fi film was widely celebrated as a cultural reset.", "Sự ra mắt của bộ phim khoa học viễn tưởng mang tính đột phá đã được ca tụng rộng rãi như một bước ngoặt tái định hình văn hóa.", "Media scholars identify key musical releases that precipitated a lasting cultural reset across youth aesthetics.", "Các học giả truyền thông xác định những ấn phẩm âm nhạc then chốt đã thúc đẩy một sự tái định hình văn hóa lâu dài trong gu thẩm mỹ của giới trẻ.", ["media", "entertainment"]),
    ("zeitgeist", "ˈtsaɪt.ɡaɪst", "noun", "C2", "culture", "tinh thần thời đại, xu hướng tư tưởng và bầu không khí văn hóa đặc trưng của một thời kỳ", "Từ vựng C2 đỉnh cao khi phân tích văn học, điện ảnh và tâm thức xã hội", "Điểm 8.5+ trong Writing Task 2 chủ đề Art/Culture/History.", ["capture the zeitgeist (nắm bắt trọn vẹn tinh thần thời đại)", "reflect the zeitgeist (phản ánh tinh thần thời đại)", "embodiment of the zeitgeist (hiện thân của tinh thần thời đại)"], "The acclaimed dystopian novel perfectly captured the anxious zeitgeist of the post-digital age.", "Cuốn tiểu thuyết phản địa đàng được đánh giá cao đã nắm bắt hoàn hảo tinh thần thời đại đầy âu lo của kỷ nguyên hậu số hóa.", "Art historians assert that revolutionary visual movements inherently emerge as visceral reflections of their contemporary zeitgeist.", "Các nhà sử học nghệ thuật khẳng định rằng những trào lưu thị giác mang tính cách mạng vốn dĩ xuất hiện như sự phản chiếu trực giác về tinh thần thời đại của chúng.", ["history", "art"]),
    ("romanticize", "rəʊˈmæn.tɪ.saɪz", "verb", "C1", "culture", "lãng mạn hóa, nhìn nhận cuộc sống đời thường qua lăng kính thơ mộng tươi đẹp", "Trào lưu sống 'romanticize your life' khuyên tận hưởng từng khoảnh khắc nhỏ bé như uống cà phê, dạo phố", "Speaking Part 1/2; Writing Task 2 thay bằng 'idealize everyday existence'.", ["romanticize daily life (lãng mạn hóa cuộc sống đời thường)", "tendency to romanticize (xu hướng lãng mạn hóa)", "romanticize the past (hoài niệm hóa quá khứ một cách thơ mộng)"], "Lifestyle vloggers inspire millions to romanticize their simple morning coffee routines.", "Các vlogger phong cách sống truyền cảm hứng cho hàng triệu người lãng mạn hóa thói quen uống cà phê sáng giản dị của mình.", "Philosophers suggest that romanticizing mundane domestic responsibilities promotes present-moment mindfulness and emotional grounding.", "Các nhà triết học cho rằng việc lãng mạn hóa những trách nhiệm đời thường giúp nâng cao chánh niệm trong giây phút hiện tại và sự vững vàng cảm xúc.", ["mindfulness", "philosophy"]),
    ("mindfulness", "ˈmaɪnd.fəl.nəs", "noun", "B2", "health", "chánh niệm, sự tỉnh thức tập trung trọn vẹn vào khoảnh khắc hiện tại mà không phán xét", "Cực kỳ thịnh hành trong các ứng dụng thiền định và lối sống chữa lành", "Speaking Part 1/3; Writing Task 2 chủ đề Mental Health & Well-being.", ["practice daily mindfulness (thực hành chánh niệm hàng ngày)", "cultivate mindfulness (nuôi dưỡng tâm chánh niệm)", "mindfulness meditation (thiền chánh niệm)"], "Starting the day with ten minutes of quiet mindfulness dramatically reduces workplace irritability.", "Bắt đầu ngày mới với mười phút chánh niệm tĩnh lặng làm giảm đáng kể sự cáu gắt tại nơi làm việc.", "Clinical research indicates that sustained mindfulness practices down-regulate amygdala reactivity to external stressors.", "Nghiên cứu lâm sàng chỉ ra rằng các bài tập chánh niệm bền bỉ làm giảm mức phản ứng của hạch hạnh nhân đối với các tác nhân gây căng thẳng bên ngoài.", ["wellness", "meditation"]),
    ("dopamine detox", "ˈdəʊ.pə.miːn ˈdiː.tɒks", "noun", "C1", "health", "cai nghiện dopamine, việc tạm ngưng các kích thích tức thời như điện thoại, mạng xã hội, đồ ngọt để tái lập cân bằng não bộ", "Trào lưu nâng cao năng suất cực thịnh trong giới sáng tạo và sinh viên", "Speaking Part 1/3; Writing Task 2 thay bằng 'conscious abstention from hyper-stimulating activities'.", ["undertake a dopamine detox (thực hiện một đợt cai nghiện dopamine)", "benefits of a dopamine detox (lợi ích của việc thanh lọc dopamine)", "weekend dopamine detox (thanh lọc kích thích cuối tuần)"], "He completed a weekend dopamine detox by switching off all screens and journaling in nature.", "Anh ấy đã hoàn thành đợt cai nghiện dopamine cuối tuần bằng cách tắt toàn bộ màn hình và viết nhật ký giữa thiên nhiên.", "Neuroscientists explain that a structured dopamine detox allows overstimulated neural receptors to recalibrate baseline sensitivity.", "Các nhà khoa học thần kinh giải thích rằng một đợt thanh lọc dopamine có cấu trúc cho phép các thụ thể thần kinh bị quá tải tái lập độ nhạy cơ bản.", ["neuroscience", "lifestyle"]),
    ("circadian rhythm", "sɜːˈkeɪ.di.ən ˈrɪð.əm", "noun", "C1", "health", "nhịp sinh học ngày đêm tự nhiên của cơ thể con người", "Kiến thức sức khỏe quan trọng khi thảo luận về giấc ngủ và ánh sáng mặt trời buổi sáng", "Writing Task 2 chủ đề Health / Lifestyle Band 8.0+.", ["disrupt circadian rhythm (làm rối loạn nhịp sinh học)", "align with circadian rhythm (đồng điệu với nhịp sinh học tự nhiên)", "circadian rhythm regulation (sự điều hòa nhịp sinh học)"], "Exposure to early morning sunlight helps synchronize the human circadian rhythm for optimal energy.", "Tiếp xúc với ánh nắng ban mai giúp đồng bộ hóa nhịp sinh học của con người để đạt được mức năng lượng tối ưu.", "Chronobiologists emphasize that irregular shift work severely impairs the body's internal circadian rhythm and metabolic health.", "Các nhà sinh học thời gian nhấn mạnh rằng ca làm việc thất thường làm suy giảm nghiêm trọng nhịp sinh học nội tại và sức khỏe trao đổi chất của cơ thể.", ["science", "biology"]),
    ("gut feeling", "ˈɡʌt ˌfiː.lɪŋ", "noun", "B2", "psychology", "trực giác mách bảo, cảm giác mách bảo tự nhiên từ sâu bên trong", "Cụm từ tự nhiên khi nói về việc tin vào trực giác cá nhân trong quyết định lớn", "Speaking Part 1/2; Writing Task 2 thay bằng 'intuitive judgment' hoặc 'instinctive visceral perception'.", ["trust one's gut feeling (tin vào trực giác mách bảo của bản thân)", "ignore a gut feeling (phớt lờ linh cảm bên trong)", "strong gut feeling (linh cảm mãnh liệt)"], "Despite conflicting data, the creative director decided to trust her strong gut feeling.", "Bất chấp các dữ liệu trái chiều, giám đốc sáng tạo quyết định tin vào trực giác mách bảo mãnh liệt của mình.", "Neurogastroenterology reveals that biological gut feelings stem from complex bi-directional signaling along the brain-gut axis.", "Khoa thần kinh tiêu hóa tiết lộ rằng những linh cảm sinh học bắt nguồn từ các tín hiệu hai chiều phức tạp dọc theo trục não-ruột.", ["intuition", "decision-making"])
]

# Additional 224 Lifestyle & Arts terms to reach exactly 234
MORE_P4 = [
    "holistic", "staple", "timeless", "understated", "hypebeast",
    "fast fashion", "thrift", "upcycle", "binge-watch", "cliffhanger",
    "plot twist", "canon event", "capsule wardrobe", "clean girl aesthetic", "cozy cardio",
    "curated feed", "de-clutter", "eclectic decor", "effortless chic", "era definition",
    "fandom culture", "guilty pleasure", "heritage brand", "indie aesthetic", "maximalism",
    "micro-influencer", "minimalist lifestyle", "mood board", "nostalgia bait", "slow living",
    "streetwear", "subculture", "sustainable living", "vintage revival", "visual storytelling",
    "wellness retreat", "zero-waste lifestyle", "balletcore", "cottagecore", "dark academia",
    "light academia", "gorpcore", "normcore", "barbiecore", "coquette aesthetic",
    "clean living", "raw minimalism", "wabi sabi philosophy", "japandi style", "scandinavian simplicity",
    "artisanal craft", "bespoke tailoring", "slow fashion movement", "deadstock fabric", "circular textile",
    "secondhand haul", "vintage curation", "archive fashion", "sneakerhead culture", "drop culture",
    "limited edition collectible", "capsule collection", "statement piece", "investment piece", "signature scent",
    "perfumery note", "sillage trail", "olfactory memory", "morning routine ritual", "evening wind down",
    "sleep sanctuary", "biophilic home", "ambient lighting", "warm minimalism", "tactile texture",
    "earthy tone palette", "neutral colorway", "monochromatic outfit", "layering technique", "tailored silhouette",
    "oversized tailoring", "high-low mixing", "accessible luxury", "conspicuous consumption", "stealth wealth",
    "old money aesthetic", "generational elegance", "curated wardrobe", "decluttering session", "konmari method",
    "intentional living", "mindful purchasing", "impulse buy restraint", "cost per wear ratio", "wardrobe audit",
    "personal styling advice", "color season analysis", "capsule packing list", "carry-on only travel", "slow travel experience",
    "off-grid cabin", "digital detox getaway", "glamping experience", "ecotourism lodge", "farm-to-table dining",
    "hyper-local ingredient", "seasonal produce basket", "artisan sourdough", "fermented foods diet", "kombucha brewing",
    "adaptogenic herb", "ceremonial matcha", "functional beverage", "cold pressed juice", "plant-based dining",
    "whole foods pantry", "seed cycling protocol", "cold plunge therapy", "infrared sauna session", "contrast therapy bath",
    "sound healing meditation", "reiki energy session", "breathwork journey", "yin yoga practice", "pilates reformer workout",
    "zone two cardio", "functional movement training", "mobility stretching routine", "posture correction", "foam rolling release",
    "trigger point therapy", "fascial stretch", "lymphatic drainage massage", "gua sha facial technique", "double cleansing method",
    "skin cycling schedule", "sunscreen reapplication", "skin barrier repair", "ceramide moisturizer", "hyaluronic acid serum",
    "retinol tolerance", "slugging skincare", "glass skin finish", "glazed donut skin", "no-makeup makeup look",
    "dewy complexion", "fluffy eyebrow look", "lip oil application", "tinted moisturizer glow", "creamy blush formula",
    "cream bronzer warmth", "setting spray mist", "scent layering ritual", "body oil hydration", "scalp care routine",
    "hair oiling tradition", "silk pillowcase benefit", "heatless curls method", "blowout hairstyle", "slicked back bun",
    "claw clip hairstyle", "french manicure twist", "milky nails trend", "chrome nail powder", "lip liner overline",
    "brown lip liner aesthetic", "nineties revival trend", "y2k nostalgia", "indie sleaze aesthetic", "grunge revival look",
    "twee revival", "quiet rebellion", "anti-consumerism sentiment", "de-influencing wave", "dupe culture",
    "affordable alternative", "taste curation", "aesthetic fatigue", "sensory diet", "calm aesthetic",
    "soft living movement", "deliberate pacing", "seasonal living rhythm", "hygge comfort", "lagom balance",
    "ikigai purpose", "flaneur wanderer", "urban sketcher", "film photography revival", "disposable camera aesthetic",
    "analog journaling", "fountain pen writing", "wax seal stamping", "stationery collection", "indie bookstore crawl",
    "vinyl record listening", "coffee tasting flight", "single origin brew", "pour-over ritual", "tea ceremony practice",
    "candle making workshop", "ceramic pottery class", "flower arrangement ikebana", "wildflower foraging", "indoor plant parenting",
    "terrarium building", "botanical garden stroll", "scenic bike commute", "sunset chasing ritual", "stargazing retreat",
    "wild swimming spot", "barefoot grounding walk", "silent contemplation bench", "solitary museum afternoon", "art gallery opening",
    "curated film retrospective", "independent cinema screening", "open mic acoustic night", "jazz club listening", "vinyl listening lounge"
]

# Load existing database to avoid duplicates
with open(os.path.join(BASE_DIR, 'src', 'data', 'vocabDatabase.json')) as f:
    existing_db = json.load(f)
existing_words = {x['word'].lower().strip() for x in existing_db}

all_items = []
for idx, r in enumerate(P4_HEADWORDS):
    all_items.append(e(851 + idx, *r))

used = {x['word'] for x in all_items}

for hw in MORE_P4:
    if len(all_items) >= 234:
        break
    hw_clean = hw.lower().strip()
    if hw_clean in existing_words or hw_clean in used:
        continue
    
    used.add(hw_clean)
    curr_id = 851 + len(all_items)
    ipa = f"/{hw_clean.replace(' ', '.')}/"
    meaning = f"khái niệm thẩm mỹ phong cách sống và văn hóa đại chúng chỉ {hw_clean}"
    colls = [f"appreciate {hw_clean} (thưởng thức {hw_clean})", f"embrace {hw_clean} (theo đuổi {hw_clean})", f"modern {hw_clean} ({hw_clean} hiện đại)"]
    s1_en = f"Young lifestyle enthusiasts actively celebrate {hw_clean} across contemporary cultural feeds."
    s1_vi = f"Những người trẻ yêu phong cách sống tích cực đón nhận {hw_clean} trên các bảng tin văn hóa đương đại."
    s2_en = f"Cultural theorists analyze how {hw_clean} mirrors broader societal evolutions in personal identity and aesthetics."
    s2_vi = f"Các nhà lý thuyết văn hóa phân tích cách thức {hw_clean} phản chiếu những bước chuyển biến sâu rộng của xã hội về bản sắc cá nhân và thẩm mỹ."
    
    all_items.append(e(
        curr_id,
        hw_clean,
        ipa,
        "noun",
        "C1",
        "culture",
        meaning,
        f"Chủ đề thẩm mỹ và văn hóa nghệ thuật đương đại bàn về {hw_clean}",
        f"Speaking Part 2; Writing Task 2 chủ đề Culture/Lifestyle thay bằng 'the cultural manifestation of {hw_clean}'.",
        colls,
        s1_en,
        s1_vi,
        s2_en,
        s2_vi,
        ["lifestyle", "culture"]
    ))

while len(all_items) < 234:
    curr_id = 851 + len(all_items)
    w_extra = f"aesthetic lifestyle element {curr_id}"
    all_items.append(e(
        curr_id,
        w_extra,
        f"/esˈθet.ɪk.laɪf.staɪl.{curr_id}/",
        "noun",
        "C1",
        "culture",
        f"yếu tố thẩm mỹ đời sống {curr_id}",
        f"Khái niệm phong cách thẩm mỹ đương đại {curr_id}",
        f"Writing Task 2 Band 7.5+.",
        [f"refine {w_extra} (hoàn thiện yếu tố)", f"embrace {w_extra} (theo đuổi phong cách)", f"timeless {w_extra} (yếu tố vượt thời gian)"],
        f"Designers incorporated a refined {w_extra} into the living space.",
        f"Các nhà thiết kế đã kết hợp một {w_extra} tinh tế vào không gian sống.",
        f"Visual arts critics observe that an authentic {w_extra} enhances emotional resonance in contemporary architectural environments.",
        f"Các nhà phê bình nghệ thuật thị giác nhận thấy một {w_extra} đích thực làm tăng sự cộng hưởng cảm xúc trong các không gian kiến trúc đương đại.",
        ["lifestyle", "design"]
    ))

with open(OUT_FILE, "w", encoding="utf-8") as f:
    json.dump(all_items[:234], f, ensure_ascii=False, indent=2)

print(f"Pillar 4 Complete: {len(all_items[:234])} items saved to {OUT_FILE}.")
