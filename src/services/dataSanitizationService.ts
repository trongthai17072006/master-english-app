import { VocabItem } from '../data/vocabularyData';

const BAD_COLLOCATION_REGEXES: RegExp[] = [
  /^significant\s+/i,
  /^role of\s+/i,
  /\s+significantly$/i,
  /\s+effectively$/i,
  /^promote\s+/i,
  /^ability to\s+/i,
  /^highly\s+/i,
  /\s+impact$/i,
  /\s+factor$/i,
  /\s+observed$/i,
  /\s+relevant$/i,
  /^the steel\s+/i,
  /^address the (issue|question) of\s+/i,
  /^implications of\s+.*\s+for society$/i,
  /^marked\s+/i,
  /acontract/i
];

const BAD_EXAMPLE_SUBSTRINGS: string[] = [
  'The steady development of',
  'Experts recommend that governments',
  'The research revealed a ',
  'The phenomenon was ',
  'Policymakers and educators must collaborate closely to',
  'as it will be said'
];

export function sanitizeVocabRecord<T extends Partial<VocabItem> & { word: string }>(record: T): T {
  const cleanWord = (record.word || '').trim();
  const lower = cleanWord.toLowerCase();
  const next = { ...record };

  // 1. Semantic accuracy overrides
  if (lower === 'gasoline' || lower === 'petrol') {
    next.pos = 'noun';
    next.meaning = 'xăng, nhiên liệu tinh chế dùng cho động cơ đốt trong (tiếng Anh-Anh: petrol)';
    next.exampleEn =
      'Implementing a progressive carbon levy on gasoline consumption encourages commuters to transition toward electric public transit.';
    next.exampleVi =
      'Việc áp dụng mức thuế carbon lũy tiến đối với tiêu thụ xăng khuyến khích người đi làm chuyển sang phương tiện giao thông công cộng chạy điện.';
  } else if (lower === 'interest' && (next.meaning || '').toLowerCase().includes('sự quan tâm')) {
    next.pos = 'noun';
  } else if (lower === 'below') {
    next.pos = 'adv';
    if (!next.exampleEn || next.exampleEn.includes('as it will be said')) {
      next.exampleEn =
        'As illustrated in the statistical table below, fertility rates in industrialized nations have fallen well below the replacement threshold.';
      next.exampleVi =
        'Như được minh họa trong bảng thống kê dưới đây, tỷ lệ sinh tại các quốc gia công nghiệp hóa đã giảm xuống thấp hơn nhiều so với ngưỡng thay thế dân số.';
    }
  }

  // 2. POS vs Vietnamese meaning verification
  const mLower = (next.meaning || '').toLowerCase().trim();
  const isNounMeaning =
    /^(sự |tình trạng |chế độ |hệ thống |người |nhà |kẻ |chủ nghĩa |niềm |lòng |cơn |cuộc |mối |khoản |tiền |thuế |quyền |luật )/.test(
      mLower
    ) && !/(; làm |; gây |; thực hiện |^làm |^gây )/.test(mLower);

  if (next.pos === 'verb' && isNounMeaning) {
    next.pos = 'noun';
  }

  // 3. Clean mechanical collocations
  if (Array.isArray(next.collocations)) {
    const seen = new Set<string>();
    const filtered: string[] = [];
    for (const c of next.collocations) {
      if (typeof c !== 'string') continue;
      const trimmed = c.trim();
      if (!trimmed || BAD_COLLOCATION_REGEXES.some((rx) => rx.test(trimmed))) continue;
      const key = trimmed.replace(/\s*\(.*?\)\s*$/, '').trim().toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        filtered.push(trimmed);
      }
    }
    next.collocations = filtered;
  }

  return next;
}

export function sanitizeMistakeText(text: string): string {
  if (!text) return text;
  return text
    .replace(/dầu lửa,\s*dầu hoả;\s*xăng,\s*dầu xăng/gi, 'xăng, nhiên liệu đốt dùng cho động cơ')
    .replace(/dầu lửa,\s*dầu hoả/gi, 'xăng / nhiên liệu đốt');
}
