import fs from 'fs';

const dbPath = 'src/data/vocabDatabase.json';
const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));

// Curated academic collocations for target words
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
    'bally fool (kẻ ngốc nghếch phiền toái)'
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

// 1. Remove 41 question mark collocations and replace with academic collocations
let replacedQuestionsCount = 0;
for (const r of db) {
  if (Array.isArray(r.collocations)) {
    const origLen = r.collocations.length;
    r.collocations = r.collocations.filter(c => !c.includes('?'));
    if (r.collocations.length !== origLen) {
      replacedQuestionsCount += (origLen - r.collocations.length);
      const rep = academicReplacements[r.word.toLowerCase().trim()];
      if (rep) {
        rep.forEach(nc => {
          if (!r.collocations.includes(nc)) r.collocations.push(nc);
        });
      }
    }
  }
}
console.log(`Replaced question collocations: ${replacedQuestionsCount}`);

// 2. High-value curated enrichments for critical target words
const targetCurated = {
  'employee': {
    collocations: [
      'full-time employee (nhân viên toàn thời gian)',
      'prospective employee (ứng viên tiềm năng)',
      'employee turnover (tỷ lệ luân chuyển nhân sự)',
      'retain skilled employees (giữ chân nhân viên có năng lực)'
    ],
    exampleEn: 'Forward-thinking companies provide ongoing professional development to retain talented employees.',
    exampleVi: 'Các công ty có tầm nhìn tiến bộ luôn cung cấp các cơ hội bồi dưỡng chuyên môn liên tục để giữ chân nhân viên tài năng.'
  },
  'concurrence': {
    collocations: [
      'in concurrence with (đồng thuận và nhất trí cùng với)',
      'broad concurrence (sự đồng thuận rộng rãi trong giới chuyên môn)',
      'require the concurrence of (cần có sự chấp thuận của các bên)'
    ],
    exampleEn: 'The international treaty was signed in concurrence with strict global environmental regulations.',
    exampleVi: 'Hiệp ước quốc tế đã được ký kết trong sự đồng thuận với các quy định nghiêm ngặt về môi trường toàn cầu.'
  },
  'indebted': {
    collocations: [
      'deeply indebted to (mang ơn sâu sắc đối với ai)',
      'heavily indebted nations (các quốc gia nợ nần chồng chất)',
      'remain grateful and indebted (luôn biết ơn và ghi lòng tạc dạ)'
    ],
    exampleEn: 'I am greatly indebted to my academic mentors for their generous guidance throughout my doctoral research.',
    exampleVi: 'Tôi vô cùng biết ơn những người thầy học thuật đã tận tình chỉ dẫn trong suốt quá trình nghiên cứu tiến sĩ.'
  },
  'engrave': {
    collocations: [
      'engrave a precious medal (chạm khắc trên huân chương quý giá)',
      'deeply engraved in memory (khắc sâu trong tâm khảm ký ức)',
      'engrave letters on stone (khắc chữ tỉ mỉ trên bia đá)'
    ],
    exampleEn: 'The craftsman skillfully engraved the winner\'s full name onto the solid gold championship trophy.',
    exampleVi: 'Người nghệ nhân đã khéo léo khắc tên đầy đủ của người chiến thắng lên chiếc cúp vô địch bằng vàng ròng.'
  },
  'album': {
    collocations: [
      'debut solo album (an-bum đơn ca đầu tay)',
      'family commemorative album (cuốn an-bum kỷ niệm của gia đình)',
      'release an acclaimed album (phát hành một an-bum được đánh giá cao)'
    ],
    exampleEn: 'The renowned classical composer released a commemorative album to celebrate thirty years of artistic performance.',
    exampleVi: 'Nhà soạn nhạc cổ điển nổi tiếng đã phát hành một an-bum kỷ niệm để chúc mừng ba mươi năm cống hiến nghệ thuật.'
  },
  'confirmation': {
    collocations: [
      'official written confirmation (văn bản xác nhận chính thức)',
      'await final confirmation (chờ đợi xác nhận cuối cùng)',
      'booking confirmation (giấy xác nhận đặt chỗ trực tuyến)'
    ],
    exampleEn: 'International delegates received written confirmation regarding the schedule of the upcoming summit meeting.',
    exampleVi: 'Các đại biểu quốc tế đã nhận được văn bản xác nhận chính thức về lịch trình của hội nghị thượng đỉnh sắp tới.'
  },
  'click': {
    collocations: [
      'click a hyperlink (nhấp chuột vào đường liên kết)',
      'double click the icon (nhấp đúp chuột vào biểu tượng phần mềm)',
      'click with the audience (nhanh chóng hòa nhịp và tạo thiện cảm với người nghe)'
    ],
    exampleEn: 'Users can easily access comprehensive digital archives with a single click on the portal homepage.',
    exampleVi: 'Người dùng có thể dễ dàng truy cập vào các kho lưu trữ số hóa toàn diện chỉ bằng một cú nhấp chuột trên trang chủ cổng thông tin.'
  },
  'lame': {
    collocations: [
      'a lame argument (lập luận khập khiễng thiếu thuyết phục)',
      'lame verses (những câu thơ què quặt gượng gạo)',
      'a lame excuse (lời biện hộ vụng về thiếu căn cứ)'
    ],
    exampleEn: 'The committee decisively rejected his lame excuses regarding why the safety guidelines were ignored.',
    exampleVi: 'Hội đồng đã dứt khoát bác bỏ những lời biện hộ vụng về của anh ấy về việc tại sao các quy định an toàn lại bị phớt lờ.'
  },
  'light': {
    collocations: [
      'to see the light (nhận ra chân lý, thấu hiểu lẽ phải)',
      'to bring to light (đưa ra ánh sáng, làm sáng tỏ sự việc)',
      'to come to light (được phát giác, lộ diện ra ánh sáng)'
    ],
    exampleEn: 'Crucial historical documents have recently come to light, providing invaluable insights into ancient maritime trade routes.',
    exampleVi: 'Những tài liệu lịch sử quan trọng vừa được phát giác ra ánh sáng, cung cấp hiểu biết vô giá về các tuyến đường thương mại hàng hải cổ xưa.'
  },
  'flicker': {
    collocations: [
      'a flicker of fear (tia sợ hãi thoáng qua trong mắt)',
      'candle flickers (ngọn nến chập chờn rung rinh trong gió)',
      'flickering flame (ngọn lửa bập bùng lung linh)'
    ],
    exampleEn: 'The old candle began to flicker violently as cold mountain winds swept through the wooden lodge.',
    exampleVi: 'Ngọn nến cũ bắt đầu chập chờn dữ dội khi những làn gió núi lạnh buốt quét qua căn nhà gỗ.'
  },
  'marrow': {
    collocations: [
      'bone marrow transplant (phẫu thuật cấy ghép tủy xương)',
      'frozen to the marrow (rét buốt đến tận tủy xương)',
      'pith and marrow (phần tinh túy và cốt lõi nhất)'
    ],
    exampleEn: 'Pioneering medical surgeons successfully performed a delicate bone marrow transplant to treat the rare genetic disorder.',
    exampleVi: 'Các bác sĩ phẫu thuật y khoa tiên phong đã thực hiện thành công ca ghép tủy xương tinh vi để điều trị rối loạn di truyền hiếm gặp.'
  },
  'overtime': {
    collocations: [
      'work excessive overtime (làm việc ngoài giờ quá nhiều)',
      'overtime compensation (tiền thù lao bồi dưỡng làm thêm giờ)',
      'accumulate overtime hours (tích lũy số giờ làm thêm)'
    ],
    exampleEn: 'Engineers routinely worked voluntary overtime to guarantee that the spacecraft launch proceeded without technical delays.',
    exampleVi: 'Các kỹ sư đã chủ động làm việc thêm giờ để đảm bảo rằng vụ phóng tàu vũ trụ diễn ra đúng tiến độ mà không bị trì hoãn kỹ thuật.'
  },
  'hammer': {
    collocations: [
      'wooden auction hammer (chiếc búa gõ định đoạt của người bán đấu giá)',
      'hammer out a compromise (bàn bạc thảo luận để đạt được thỏa hiệp)',
      'hammer a nail securely (nện chặt cây đinh vào tường gỗ)'
    ],
    exampleEn: 'Diplomats worked tirelessly through midnight sessions to hammer out a workable ceasefire agreement.',
    exampleVi: 'Các nhà ngoại giao đã làm việc không mệt mỏi qua các phiên họp nửa đêm để cùng thống nhất một thỏa thuận ngừng bắn khả thi.'
  },
  'plate': {
    collocations: [
      'decorative ceramic plate (chiếc đĩa gốm trang trí tinh xảo)',
      'tectonic plate movement (sự dịch chuyển của mảng kiến tạo địa chất)',
      'protective metal plate (tấm kim loại bảo vệ kiên cố)'
    ],
    exampleEn: 'Geologists continuously monitor tectonic plate movements to forecast potential volcanic and seismic hazards.',
    exampleVi: 'Các nhà địa chất học liên tục theo dõi sự dịch chuyển của các mảng kiến tạo để dự báo trước các hiểm họa núi lửa và địa chấn.'
  }
};

for (const [w, data] of Object.entries(targetCurated)) {
  const r = db.find(x => x.word.toLowerCase().trim() === w);
  if (r) {
    if (data.collocations) r.collocations = data.collocations;
    if (data.exampleEn && data.exampleVi) {
      r.exampleEn = data.exampleEn;
      r.exampleVi = data.exampleVi;
      r.examples = [{ id: `${r.id}-ex-1`, en: data.exampleEn, vi: data.exampleVi }];
    }
  }
}

// 3. For the mandatory cases in gloss queue, ensure their gloss is attached
const knownMandatoryGlosses = {
  'to deserve blame': 'đáng phải chịu trách nhiệm và sự khiển trách',
  'to bear the blame': 'gánh chịu trách nhiệm và lời chỉ trích',
  'a lame argument': 'lập luận khập khiễng thiếu thuyết phục',
  'lame verses': 'những câu thơ què quặt gượng gạo',
  'a lame excuse': 'lời biện hộ vụng về thiếu căn cứ',
  'to see the light': 'nhận ra chân lý, thấu hiểu lẽ phải',
  'to bring to light': 'đưa ra ánh sáng, làm sáng tỏ sự việc',
  'to come to light': 'được phát giác, lộ diện ra ánh sáng',
  'a flicker of fear': 'tia sợ hãi thoáng qua trong mắt',
  'candle flickers': 'ngọn nến chập chờn rung rinh trong gió',
  'flickering flame': 'ngọn lửa bập bùng lung linh',
  'constant rain': 'mưa liên tục không ngớt',
  'constant chatter': 'tiếng trò chuyện râm ran không dứt',
  'constant noise': 'tiếng ồn dai dẳng liên hồi'
};

for (const r of db) {
  if (Array.isArray(r.collocations)) {
    for (let i = 0; i < r.collocations.length; i++) {
      const c = r.collocations[i];
      const cNorm = c.toLowerCase().trim();
      if (knownMandatoryGlosses[cNorm]) {
        r.collocations[i] = `${c} (${knownMandatoryGlosses[cNorm]})`;
      }
    }
  }
}

fs.writeFileSync(dbPath, JSON.stringify(db, null, 2) + '\n');
console.log('Saved clean curated collocations.');
