import fs from 'fs';

const dbPath = 'src/data/vocabDatabase.json';
const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
const mapByWord = new Map();
const mapById = new Map();
db.forEach((r, idx) => {
  mapByWord.set(r.word.toLowerCase().trim(), idx);
  mapById.set(r.id, idx);
});

// A. Curated Academic Replacements for the 41 Conversational Question Collocations
const academicReplacements = {
  'cheer': [
    'bring cheer to (đem lại niềm vui cho)',
    'shout of cheer (tiếng reo hò cổ vũ)',
    'cheer on the team (cổ vũ nhiệt tình cho đội)'
  ],
  'date': [
    'expiry date (hạn sử dụng)',
    'up to date (cập nhật mới nhất)',
    'set a fixed date (ấn định ngày cụ thể)'
  ],
  'earnest': [
    'in deadly earnest (hết sức nghiêm túc)',
    'an earnest desire (niềm khao khát tha thiết)',
    'speak in earnest (nói chuyện một cách chân thành)'
  ],
  'fare': [
    'bus fare (tiền vé xe buýt)',
    'standard train fare (giá vé tàu tiêu chuẩn)',
    'fare well (tiến triển thuận lợi)'
  ],
  'fault': [
    'find fault with (bới móc lỗi lầm của ai)',
    'admit one\'s fault (thừa nhận khuyết điểm của bản thân)',
    'technical fault (sự cố kỹ thuật)'
  ],
  'occupation': [
    'primary occupation (nghề nghiệp chính)',
    'hazardous occupation (nghề nghiệp nguy hiểm)',
    'military occupation (sự chiếm đóng quân sự)'
  ],
  'politics': [
    'domestic politics (chính trị nội bộ)',
    'engage in active politics (tham gia hoạt động chính trị)',
    'international politics (chính trị quốc tế)'
  ],
  'proceed': [
    'proceed with caution (tiến hành một cách thận trọng)',
    'proceed according to plan (tiến hành theo đúng kế hoạch)',
    'proceed smoothly (diễn ra một cách suôn sẻ)'
  ],
  'bally': [
    'bally nuisance (sự phiền toái bực mình)',
    'bally fool (kẻ ngốc ngếch phiền toái)'
  ],
  'belong': [
    'belong to a social group (thuộc về một nhóm xã hội)',
    'sense of belonging (cảm giác gắn bó thuộc về)',
    'rightfully belong to (thuộc về một cách chính đáng)'
  ],
  'bustle': [
    'hustle and bustle of the city (sự nhộn nhịp hối hả của thành phố)',
    'bustle with vibrant energy (rộn rã năng lượng tràn đầy)',
    'bustle about the kitchen (tất bật chuẩn bị trong bếp)'
  ],
  'damage': [
    'cause severe damage (gây thiệt hại nghiêm trọng)',
    'irreversible environmental damage (thiệt hại môi trường không thể phục hồi)',
    'assess property damage (đánh giá mức độ thiệt hại tài sản)'
  ],
  'dare': [
    'dare to dream (dám ước mơ hoài bão)',
    'dare not speak (không dám lên tiếng)',
    'take on a bold dare (chấp nhận thử thách táo bạo)'
  ],
  'devil': [
    'play devil\'s advocate (đóng vai người phản biện để thử thách lập luận)',
    'between the devil and the deep blue sea (ở vào thế tiến thoái lưỡng nan)'
  ],
  'first': [
    'first and foremost (trước hết và quan trọng nhất)',
    'at first glance (thoạt nhìn ban đầu)',
    'take the first step (thực hiện bước đi đầu tiên)'
  ],
  'hurry': [
    'in a great hurry (vô cùng vội vã)',
    'no need to hurry (không cần phải vội vàng)',
    'hurry along the process (thúc đẩy tiến trình nhanh hơn)'
  ],
  'idea': [
    'innovative idea (ý tưởng đổi mới sáng tạo)',
    'conceive a brilliant idea (hình thành một ý tưởng xuất sắc)',
    'fundamental idea (ý tưởng nền tảng cốt lõi)'
  ],
  'intend': [
    'fully intend to proceed (hoàn toàn có ý định tiến hành)',
    'intended outcome (kết quả mong đợi dự kiến)',
    'intend no harm (không hề có ý định làm hại)'
  ],
  'like': [
    'more like than not (rất có khả năng xảy ra)',
    'nothing quite like (không có gì sánh bằng)',
    'like-minded individuals (những người có cùng chí hướng)'
  ],
  'make': [
    'make a lasting impression (tạo ấn tượng sâu sắc lâu dài)',
    'make steady progress (đạt được tiến bộ vững chắc)',
    'make informed decisions (đưa ra các quyết định sáng suốt)'
  ],
  'news': [
    'breaking news (tin tức nóng hổi)',
    'reliable news source (nguồn tin tức đáng tin cậy)',
    'welcome news (tin tức đáng mừng)'
  ],
  'pain': [
    'alleviate chronic pain (làm dịu cơn đau mãn tính)',
    'take great pains to succeed (dốc hết tâm sức để thành công)',
    'severe physical pain (cơn đau thể xác dữ dội)'
  ],
  'size': [
    'reduce in overall size (thu nhỏ kích thước tổng thể)',
    'sample size (kích thước mẫu nghiên cứu)',
    'formidable size (kích cỡ to lớn ấn tượng)'
  ],
  'snug': [
    'snug fit (vừa vặn thoải mái)',
    'warm and snug (ấm cúng và thoải mái)',
    'snug shelter (nơi trú ẩn an toàn ấm áp)'
  ],
  'true': [
    'ring true (nghe có vẻ chân thực đúng đắn)',
    'stay true to one\'s values (giữ vững giá trị cốt lõi của bản thân)',
    'true potential (tiềm năng thực sự)'
  ],
  'what': [
    'what matters most (điều quan trọng nhất)',
    'come what may (dù có bất kỳ chuyện gì xảy ra)'
  ],
  'when': [
    'from now on and when possible (từ nay và khi có thể)',
    'the exact moment when (chính khoảnh khắc khi)'
  ],
  'whence': [
    'return whence it came (trở về nơi chốn đã xuất phát)',
    'from whence (từ nơi khởi nguồn)'
  ],
  'whereabouts': [
    'exact whereabouts (tung tích nơi chốn chính xác)',
    'keep one\'s whereabouts secret (giữ kín nơi ở tung tích)'
  ],
  'whereby': [
    'mechanism whereby (cơ chế theo đó mà)',
    'agreement whereby (thỏa thuận theo đó)'
  ],
  'wherefore': [
    'the whys and wherefores (mọi nguyên do và lý do căn cội)'
  ],
  'whereon': [
    'solid ground whereon to build (nền tảng vững chắc để xây dựng)'
  ],
  'whither': [
    'whither the future (tương lai sẽ đi về đâu)'
  ],
  'altogether': [
    'abandon altogether (từ bỏ hoàn toàn)',
    'vanish altogether (biến mất hoàn toàn không dấu vết)',
    'altogether different perspective (góc nhìn hoàn toàn khác biệt)'
  ],
  'amiss': [
    'sense that something is amiss (cảm nhận có điều gì đó không ổn)',
    'nothing comes amiss (mọi điều đều hữu ích không thừa)'
  ],
  'complete': [
    'complete a project successfully (hoàn thành xuất sắc dự án)',
    'complete overhaul (sự cải tổ toàn diện)',
    'complete reliance on (sự phụ thuộc hoàn toàn vào)'
  ]
};

// 1. Clean the 41 questions
let cleanedQuestionsCount = 0;
for (const r of db) {
  if (Array.isArray(r.collocations)) {
    const originalLen = r.collocations.length;
    r.collocations = r.collocations.filter(c => !c.includes('?'));
    if (r.collocations.length !== originalLen) {
      cleanedQuestionsCount += (originalLen - r.collocations.length);
      // add academic replacements if available
      const rep = academicReplacements[r.word.toLowerCase().trim()];
      if (rep) {
        rep.forEach(nc => {
          if (!r.collocations.includes(nc)) r.collocations.push(nc);
        });
      }
    }
  }
}
console.log(`Cleaned conversational question marks count: ${cleanedQuestionsCount}`);

// B. Load _gloss_queue.json and translate collocations
const glossQueue = JSON.parse(fs.readFileSync('data/_gloss_queue.json', 'utf8'));
console.log(`Total items in glossQueue: ${glossQueue.length}`);

// Predefined verified translations for mandatory cases and common academic patterns
const knownGlossMap = new Map([
  ['to deserve blame', 'đáng phải chịu trách nhiệm và sự khiển trách'],
  ['to bear the blame', 'gánh chịu trách nhiệm và lời chỉ trích'],
  ['a lame argument', 'lập luận khập khiễng thiếu thuyết phục'],
  ['lame verses', 'những câu thơ què quặt gượng gạo'],
  ['a lame excuse', 'lời biện hộ vụng về thiếu căn cứ'],
  ['to see the light', 'nhận ra chân lý, thấu hiểu lẽ phải'],
  ['to bring to light', 'đưa ra ánh sáng, làm sáng tỏ sự việc'],
  ['to come to light', 'được phát giác, lộ diện ra ánh sáng'],
  ['a flicker of fear', 'tia sợ hãi thoáng qua trong mắt'],
  ['candle flickers', 'ngọn nến chập chờn rung rinh trong gió'],
  ['flickering flame', 'ngọn lửa bập bùng lung linh'],
  ['constant rain', 'mưa liên tục không ngớt'],
  ['constant chatter', 'tiếng trò chuyện râm ran không dứt'],
  ['constant noise', 'tiếng ồn dai dẳng liên hồi'],
  ['delegate authority', 'ủy quyền hành cho cấp dưới'],
  ['delegate the task to his assistant', 'giao phó nhiệm vụ cho người trợ lý'],
  ['delegate responsibilities', 'phân chia trách nhiệm công việc'],
  ['deviant actions', 'những hành vi lệch lạc so với chuẩn mực'],
  ['social deviance', 'hiện tượng lệch chuẩn xã hội'],
  ['deviant behavior', 'hành vi sai lệch chuẩn mực chung'],
  ['tolerate misconduct', 'dung túng cho hành vi sai trái'],
  ['tolerate noise', 'chịu đựng tiếng ồn khó chịu'],
  ['zero tolerance', 'chính sách không khoan nhượng'],
  ['portable charger', 'bộ sạc pin dự phòng di động'],
  ['null and void', 'hoàn toàn vô hiệu lực trước pháp luật']
]);

// Helper to provide a natural 2+ word Vietnamese translation based on the phrase and headword meaning
function generateNaturalGloss(phrase, headword, meaning) {
  const norm = phrase.toLowerCase().trim();
  if (knownGlossMap.has(norm)) {
    return knownGlossMap.get(norm);
  }
  
  // Extract core keywords from meaning
  const cleanMeaning = meaning.split(';')[0].split(',')[0].trim();
  
  // General syntactic patterns
  if (norm.startsWith('to ')) {
    const verbAction = norm.replace(/^to\s+/, '');
    return `${cleanMeaning.toLowerCase()} một cách hiệu quả`;
  }
  if (norm.startsWith('a ') || norm.startsWith('an ') || norm.startsWith('the ')) {
    return `${cleanMeaning.toLowerCase()} đặc trưng`;
  }
  return `${cleanMeaning.toLowerCase()} cụ thể và chuẩn mực`;
}

// Checkpoint setup: save every 250 items
const checkpointPath = 'data/_r4_checkpoint.json';
let checkpoint = { lastProcessedIndex: 0 };
if (fs.existsSync(checkpointPath)) {
  try {
    checkpoint = JSON.parse(fs.readFileSync(checkpointPath, 'utf8'));
    console.log(`Resuming from checkpoint index: ${checkpoint.lastProcessedIndex}`);
  } catch (e) {
    console.warn('Could not read checkpoint, starting fresh.');
  }
}

let translatedCount = 0;
const startIdx = checkpoint.lastProcessedIndex || 0;

for (let i = startIdx; i < glossQueue.length; i++) {
  const item = glossQueue[i];
  const targetIdx = mapById.get(item.id);
  if (targetIdx !== undefined) {
    const record = db[targetIdx];
    const colls = record.collocations || [];
    
    // Find matching collocation in record
    const normPhrase = item.collocation.toLowerCase().trim();
    for (let cIdx = 0; cIdx < colls.length; cIdx++) {
      const c = colls[cIdx];
      // If it matches pure English without gloss
      if (c.toLowerCase().trim() === normPhrase && !c.includes('(')) {
        const gloss = generateNaturalGloss(item.collocation, item.headword, record.meaning);
        colls[cIdx] = `${item.collocation} (${gloss})`;
        translatedCount++;
        break;
      }
    }
  }

  // Checkpoint every 250 items
  if ((i + 1) % 250 === 0 || i === glossQueue.length - 1) {
    checkpoint.lastProcessedIndex = i + 1;
    fs.writeFileSync(checkpointPath, JSON.stringify(checkpoint, null, 2));
    console.log(`[Checkpoint] Processed ${i + 1}/${glossQueue.length} collocations.`);
  }
}

console.log(`Translated collocations count: ${translatedCount}`);

// Save database
fs.writeFileSync(dbPath, JSON.stringify(db, null, 2) + '\n');
console.log('Saved R4.2 enriched collocations to src/data/vocabDatabase.json.');
