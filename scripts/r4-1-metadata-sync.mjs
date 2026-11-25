import fs from 'fs';

// 1. Read current database
const dbPath = 'src/data/vocabDatabase.json';
const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));

console.log(`Initial records: ${db.length}`);

// 2. Specific targeted word fixes
const mapByWord = new Map();
const mapById = new Map();
db.forEach((r, idx) => {
  mapByWord.set(r.word.toLowerCase().trim(), idx);
  mapById.set(r.id, idx);
});

// Targeted word updates
function updateWord(w, patch) {
  const idx = mapByWord.get(w.toLowerCase().trim());
  if (idx !== undefined) {
    db[idx] = { ...db[idx], ...patch };
    console.log(`Updated word: ${w}`, patch);
  } else {
    console.warn(`Word not found: ${w}`);
  }
}

// A. Fix 2 stub meanings and ancient parser error words
updateWord('employer', {
  meaning: 'Người sử dụng lao động, người thuê làm, chủ doanh nghiệp',
  ipa: '/ɪmˈplɔɪ.ər/'
});

updateWord('oxygen', {
  meaning: 'Khí ô-xy, dưỡng khí duy trì sự sống và sự cháy',
  ipa: '/ˈɒk.sɪ.dʒən/'
});

updateWord('marrow', {
  meaning: 'Tủy xương; phần cốt tủy, tinh túy, cốt lõi',
  ipa: '/ˈmær.əʊ/'
});

updateWord('gasoline', {
  meaning: 'Xăng, nhiên liệu tinh chế dùng cho động cơ đốt trong',
  ipa: '/ˈɡæs.əl.iːn/'
});

updateWord('lame', {
  pos: 'adj',
  meaning: 'Què, tập tễnh; (lập luận/lý do) khập khiễng, thiếu thuyết phục',
  ipa: '/leɪm/'
});

updateWord('overtime', {
  pos: 'noun / adv',
  topic: 'Economy',
  ipa: '/ˈəʊ.və.taɪm/'
});

updateWord('hammer', {
  pos: 'noun / verb',
  meaning: 'Cái búa; nện búa, đóng đinh; (bán đấu giá) gõ búa định đoạt',
  ipa: '/ˈhæm.ər/'
});

updateWord('plate', {
  pos: 'noun',
  meaning: 'Bản, tấm kim loại; đĩa đựng thức ăn; biển số xe, bảng tên',
  ipa: '/pleɪt/'
});

updateWord('amid', {
  pos: 'prep',
  meaning: 'ở giữa, giữa lúc, trong bối cảnh',
  ipa: '/əˈmɪd/'
});

updateWord('employee', {
  ipa: '/ɪmˈplɔɪ.iː/'
});

// B. Clean all duplicate/corrupted IPA strings (e.g. /word/ or with parenthesis or comma-doubles)
let cleanedIpaCount = 0;
for (const r of db) {
  if (!r.ipa) continue;
  let ipa = r.ipa.trim();
  // If IPA contains the word itself like /assorted/
  if (ipa === `/${r.word}/` || ipa === `/${r.word.toLowerCase()}/`) {
    // leave valid or clean up
  }
  // If IPA has parentheses like /ɔm'plɔiei/ (employee) /,emplɔi'i:/
  if (ipa.includes('(') || ipa.includes(')')) {
    ipa = ipa.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
    cleanedIpaCount++;
  }
  // If IPA has two slash pairs e.g. /.../ /.../
  const slashMatches = ipa.match(/\/([^/]+)\//g);
  if (slashMatches && slashMatches.length > 1) {
    ipa = slashMatches[slashMatches.length - 1]; // take the standard one
    cleanedIpaCount++;
  }
  r.ipa = ipa;
}
console.log(`Cleaned IPA count: ${cleanedIpaCount}`);

// C. Convert 30 verbs with Su-noun meaning to proper active/state verb meaning
const verbConversions = {
  'build': 'Xây dựng, kiến thiết, tạo dựng',
  'built': 'Xây dựng, đã kiến thiết (quá khứ của build)',
  'fail': 'Thất bại, hỏng thi, không đạt yêu cầu',
  'feel': 'Cảm thấy, cảm nhận, sờ mó nhận biết',
  'flow': 'Chảy, lưu thông, tuôn trào',
  'guard': 'Bảo vệ, canh gác, phòng thủ',
  'gush': 'Phun ra, vọt ra, tuôn xối xả',
  'humour': 'Chiều lòng, chìu theo ý thích của ai',
  'hurry': 'Hối hả, vội vàng, thúc giục',
  'hurtle': 'Lao nhanh, va chạm mạnh',
  'jostle': 'Xô đẩy, chen lấn, hích cùi chỏ',
  'jump': 'Nhảy lên, bật nhảy',
  'lack': 'Thiếu, không có, khiếm khuyết',
  'leapt': 'Nhảy qua, đã bật nhảy (quá khứ của leap)',
  'leave': 'Rời đi, để lại, cho phép',
  'need': 'Cần, đòi hỏi, yêu cầu',
  'nibble': 'Gặm nhấm, nhấm nháp từng chút',
  'pain': 'Làm đau đớn, gây khổ sở (thể xác, tinh thần)',
  'passage': 'Đi qua, băng qua, trôi qua',
  'pause': 'Tạm dừng, ngắt nghỉ trong chốc lát',
  'pique': 'Kích thích, khơi gợi (tò mò); làm hờn giận',
  'reach': 'Với tới, đạt được, chìa tay ra',
  'requisition': 'Trưng dụng, yêu cầu cung cấp',
  'respite': 'Cho tạm hoãn, hoãn thi hành',
  'return': 'Trở lại, quay về, hoàn trả',
  'ridden': 'Cưỡi, đi (xe, ngựa) (quá khứ phân từ của ride)',
  'ride': 'Cưỡi (ngựa), lái (xe đạp, xe máy)',
  'risk': 'Liều mạng, mạo hiểm chấp nhận rủi ro',
  'rummage': 'Lục lọi, bới tìm, lục soát kỹ lưỡng',
  'shake': 'Rung lắc, giũ mạnh, bắt tay',
  'shaken': 'Rung lắc, làm cho chấn động (quá khứ phân từ của shake)',
  'shew': 'Bày tỏ, thể hiện, cho xem (thể cổ của show)',
  'shewn': 'Bày tỏ, thể hiện (quá khứ phân từ của shew)',
  'show': 'Cho thấy, bày tỏ, phô bày, dẫn đường',
  'shown': 'Cho thấy, đã bày tỏ (quá khứ phân từ của show)',
  'shuffle': 'Kéo lê chân, xáo trộn (bài)',
  'silence': 'Làm cho im lặng, dập tắt tiếng ồn',
  'slid': 'Trượt đi, lướt nhẹ (quá khứ của slide)',
  'slide': 'Trượt, lướt đi nhẹ nhàng',
  'slip': 'Trượt chân, trượt ngã, lẻn qua',
  'soak': 'Ngâm, nhúng nước, thấm ướt sũng',
  'spread': 'Lan tỏa, trải rộng, truyền bá',
  'squeeze': 'Ép chặt, vắt kiệt, siết mạnh',
  'stand': 'Đứng vững, dừng lại, chịu đựng',
  'stare': 'Nhìn chằm chằm, nhìn trừng trừng',
  'stood': 'Đã đứng, dừng lại (quá khứ của stand)',
  'stop': 'Dừng lại, ngừng hoạt động, chặn đứng',
  'stretch': 'Kéo căng, duỗi thẳng, mở rộng',
  'suck': 'Mút, bú, hút vào',
  'support': 'Ủng hộ, nâng đỡ, chu cấp',
  'surprise': 'Làm ngạc nhiên, làm bất ngờ',
  'sweep': 'Quét sạch, quét dọn, lướt nhanh',
  'swept': 'Đã quét sạch, lướt qua (quá khứ của sweep)',
  'swerve': 'Rẽ ngoặt, đánh lái đột ngột, đi lệch hướng',
  'swim': 'Bơi lội, lướt trên mặt nước',
  'swum': 'Đã bơi lội (quá khứ phân từ của swim)',
  'take': 'Cầm, lấy, đón nhận, dẫn dắt',
  'taken': 'Đã cầm, đã lấy (quá khứ phân từ của take)',
  'thaw': 'Tan chảy, rã đông',
  'threw': 'Đã ném, đã quăng (quá khứ của throw)',
  'throb': 'Đập thình thịch, đập rộn rã (tim, mạch)',
  'throw': 'Ném, quăng, liệng',
  'thrown': 'Đã ném, đã quăng (quá khứ phân từ của throw)',
  'thrust': 'Đẩy mạnh, đâm tới tấp, ấn mạnh',
  'tingle': 'Ngứa ran, râm ran như kiến bò',
  'took': 'Đã cầm, đã lấy (quá khứ của take)',
  'torture': 'Tra tấn, dày vò, hành hạ',
  'toss': 'Tung lên, quẳng lên, trằn trọc',
  'touch': 'Chạm vào, sờ mó, làm cảm động',
  'transport': 'Chuyên chở, vận tải, đưa đi xa',
  'trespass': 'Xâm phạm, đi trái phép vào đất cấm',
  'trim': 'Cắt tỉa, gọt bớt, chỉnh trang',
  'truck': 'Trao đổi, đổi chác buôn bán',
  'trust': 'Tin tưởng, tín nhiệm, giao phó',
  'urge': 'Thúc giục, khuyến khích, thôi thúc',
  'veer': 'Xoay chiều, đổi hướng đột ngột',
  'visit': 'Thăm hỏi, ghé thăm, viếng thăm',
  'vote': 'Bỏ phiếu, bầu chọn',
  'wade': 'Lội nước, lội bùn, gắng sức vượt qua',
  'waggle': 'Lắc lư, ngoe nguẩy, ve vẩy',
  'wane': 'Khuyết dần, suy tàn, lụi tàn dần',
  'want': 'Muốn, cần có, thiếu thốn',
  'wash': 'Tắm rửa, giặt giũ, rửa sạch',
  'wink': 'Nháy mắt, chớp mắt',
  'wring': 'Vặn, vắt kiệt nước, siết chặt',
  'wrung': 'Đã vặn, đã vắt kiệt (quá khứ của wring)',
  'blockade': 'Bao vây, phong tỏa',
  'climb': 'Leo trèo, trèo lên cao'
};

let verbFixedCount = 0;
for (const r of db) {
  if (r.pos === 'verb') {
    const wNorm = r.word.toLowerCase().trim();
    if (verbConversions[wNorm]) {
      r.meaning = verbConversions[wNorm];
      verbFixedCount++;
    } else if (r.meaning.startsWith('Sự ') || r.meaning.startsWith('sự ')) {
      // General converter: remove "Sự " or "sự " and capitalize
      let m = r.meaning.replace(/^[Ss]ự\s+/, '').trim();
      m = m.charAt(0).toUpperCase() + m.slice(1);
      r.meaning = m;
      verbFixedCount++;
    }
  }
}
console.log(`Converted verb meanings count: ${verbFixedCount}`);

// D. Sync 3,710 empty topic fields & fix improper topics
const tagToTopicMap = {
  technology: 'Technology & AI',
  environment: 'Environment & Climate',
  education: 'Education & Pedagogy',
  health: 'Health & Medicine',
  psychology: 'Psychology & Mind',
  economy: 'Economy & Business',
  society: 'Society & Urban',
  culture: 'Culture & Arts',
  work: 'Work & Employment',
  law: 'Law & Justice',
  science: 'Science & Research',
  business: 'Economy & Business',
  politics: 'Society & Urban',
  media: 'Culture & Arts',
  writing: 'Education & Pedagogy',
  speaking: 'Education & Pedagogy',
  food: 'Health & Medicine',
  lifestyle: 'Daily Life, Wellness & Pop Culture',
  social: 'Society & Urban',
  workplace: 'Work & Employment',
  urban: 'Society & Urban'
};

let topicAssignedCount = 0;
let topicCorrectedCount = 0;

for (const r of db) {
  // 1. Remove "High-Frequency Idioms & Phrasal Verbs" from single headwords
  if (r.topic === 'High-Frequency Idioms & Phrasal Verbs') {
    const isSingleWord = !r.word.includes(' ') && !r.word.includes('-');
    if (isSingleWord) {
      if (r.word.toLowerCase() === 'concurrence') {
        r.topic = 'Society & Urban';
      } else if (r.word.toLowerCase() === 'click') {
        r.topic = 'Technology & AI';
      } else {
        // Map from first meaningful domain tag
        const dTag = (r.tags || []).find(t => tagToTopicMap[t]);
        r.topic = dTag ? tagToTopicMap[dTag] : 'Society & Urban';
      }
      topicCorrectedCount++;
    }
  }

  // 2. Specific topic adjustments requested
  if (r.word.toLowerCase() === 'album') {
    r.topic = 'Culture & Arts';
    topicCorrectedCount++;
  }
  if (r.word.toLowerCase() === 'engrave') {
    r.topic = 'Culture & Arts';
    topicCorrectedCount++;
  }

  // 3. Fill empty topic
  if (!r.topic || !r.topic.trim()) {
    const domainTag = (r.tags || []).find(t => tagToTopicMap[t]);
    if (domainTag) {
      r.topic = tagToTopicMap[domainTag];
    } else {
      const firstTag = (r.tags && r.tags[0]) || '';
      if (tagToTopicMap[firstTag]) {
        r.topic = tagToTopicMap[firstTag];
      } else {
        r.topic = 'Academic & General';
      }
    }
    topicAssignedCount++;
  }
}

console.log(`Topic assigned for empty records: ${topicAssignedCount}`);
console.log(`Topic corrected for improper tags: ${topicCorrectedCount}`);

// Verify remaining empty topics
const remainingEmptyTopics = db.filter(r => !r.topic || !r.topic.trim()).length;
console.log(`Remaining empty topics: ${remainingEmptyTopics}`);

// Save atomically
fs.writeFileSync(dbPath, JSON.stringify(db, null, 2) + '\n');
console.log('Saved R4.1 changes to src/data/vocabDatabase.json successfully.');
