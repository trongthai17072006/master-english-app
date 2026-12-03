import { ALL_600_AUTHORITATIVE_SEEDS } from './awlOxford600Corpus';

export type TemplateCategory =
  | 'EXAMPLE_TEMPLATE'
  | 'COLLOCATION_TEMPLATE'
  | 'NOTE_TEMPLATE'
  | 'LEAKED_TAG'
  | 'UPGRADE_FALLBACK';

export interface TemplateSignature {
  id: string;
  category: TemplateCategory;
  reasonCode: string;
  family: string;
  origin: string;
  regex: RegExp;
}

/**
 * BẢNG MẪU DUY NHẤT (SINGLE SOURCE OF TRUTH — R5)
 * Dùng chung cho Runtime (vocabSanitize.ts), Audit (scripts/audit-vocab.mjs) và Cleaner (Phase 3).
 */
export const TEMPLATE_SIGNATURES: readonly TemplateSignature[] = [
  // --- 1. EXAMPLE TEMPLATES ---
  {
    id: 'EX_TMPL_S3_RESEARCHERS_DATA',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'S3-Family-1: Researchers gathered comprehensive data on {W}...',
    origin: 'scripts/sanitize_data.py (L905-923)',
    regex: /Researchers gathered comprehensive data on\b/i,
  },
  {
    id: 'EX_TMPL_S3_RESEARCHERS_DATA_VI',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'S3-Family-1-VI: Các nhà nghiên cứu đã thu thập dữ liệu toàn diện về...',
    origin: 'scripts/sanitize_data.py (L905-923)',
    regex: /Các nhà nghiên cứu đã thu thập dữ liệu toàn diện về\b/i,
  },
  {
    id: 'EX_TMPL_S3_SCHOLARS_MODELS',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'S3-Family-2: Scholars actively {W} theoretical models to evaluate real-world outcomes...',
    origin: 'scripts/sanitize_data.py (L905-923)',
    regex: /Scholars actively .+ theoretical models to evaluate real-world outcomes/i,
  },
  {
    id: 'EX_TMPL_S3_SCHOLARS_MODELS_VI',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'S3-Family-2-VI: Các học giả tích cực ... những mô hình lý thuyết nhằm đánh giá kết quả thực tế...',
    origin: 'scripts/sanitize_data.py (L905-923)',
    regex: /Các học giả tích cực .+ những mô hình lý thuyết nhằm đánh giá kết quả thực tế/i,
  },
  {
    id: 'EX_TMPL_S3_INTL_CONFERENCE',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'S3-Family-3: The international conference presented several {W} perspectives on long-term sustainable development.',
    origin: 'scripts/sanitize_data.py (L905-923)',
    regex: /The international conference presented several .+ perspectives on long-term sustainable development/i,
  },
  {
    id: 'EX_TMPL_S3_INTL_CONFERENCE_VI',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'S3-Family-3-VI: Hội nghị quốc tế đã trình bày một số góc nhìn mang tính...',
    origin: 'scripts/sanitize_data.py (L905-923)',
    regex: /Hội nghị quốc tế đã trình bày một số góc nhìn mang tính\b/i,
  },
  {
    id: 'EX_TMPL_S3_AUTOMATED_SYSTEM',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'S3-Family-4a: The automated system operates {W} under varying operational conditions in the laboratory.',
    origin: 'scripts/sanitize_data.py (L905-923)',
    regex: /The automated system operates .+ under varying operational conditions in the laboratory/i,
  },
  {
    id: 'EX_TMPL_S3_AUTOMATED_SYSTEM_VI',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'S3-Family-4a-VI: Hệ thống tự động vận hành một cách ... dưới các điều kiện hoạt động khác nhau...',
    origin: 'scripts/sanitize_data.py (L905-923)',
    regex: /Hệ thống tự động vận hành một cách .+ dưới các điều kiện hoạt động khác nhau/i,
  },
  {
    id: 'EX_TMPL_S3_SCIENTIFIC_EXPEDITION',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'S3-Family-4b: The scientific expedition observed rare ecological species {W} the protected wildlife sanctuary.',
    origin: 'scripts/sanitize_data.py (L905-923)',
    regex: /The scientific expedition observed rare ecological species .+ the protected wildlife sanctuary/i,
  },
  {
    id: 'EX_TMPL_S3_SCIENTIFIC_EXPEDITION_VI',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'S3-Family-4b-VI: Đoàn thám hiểm khoa học đã quan sát các loài sinh thái quý hiếm...',
    origin: 'scripts/sanitize_data.py (L905-923)',
    regex: /Đoàn thám hiểm khoa học đã quan sát các loài sinh thái quý hiếm/i,
  },
  {
    id: 'EX_TMPL_S3_EDUCATIONAL_HANDBOOK',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'S3-Family-4c: The educational handbook defines {W} in clear terms for university students.',
    origin: 'scripts/sanitize_data.py (L905-923)',
    regex: /The educational handbook defines .+ in clear terms for university students/i,
  },
  {
    id: 'EX_TMPL_S3_EDUCATIONAL_HANDBOOK_VI',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'S3-Family-4c-VI: Cẩm nang giáo dục định nghĩa ... bằng những thuật ngữ rõ ràng...',
    origin: 'scripts/sanitize_data.py (L905-923)',
    regex: /Cẩm nang giáo dục định nghĩa .+ bằng những thuật ngữ rõ ràng/i,
  },
  {
    id: 'EX_TMPL_S3_HALF_TRANSLATED_TOPIC_VI',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'S3-Half-Translated-Topic: ...trong lĩnh vực {english_topic}',
    origin: 'scripts/sanitize_data.py (L905-923)',
    regex: /trong lĩnh vực\s+(environment|education|technology|health|work|economy|society|culture|science|government|media|crime|law|transport|urbanization|globalization|art|sports|psychology|business|lifestyle|academic|general)\b/i,
  },
  {
    id: 'EX_TMPL_CHALLENGE60_ADDRESSING_THEME',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'Challenge60: Addressing {theme} effectively requires a clear understanding of {W}.',
    origin: 'src/data/challenge60Data.ts:convertRepoItemToChallengeWord (L77-89)',
    regex: /Addressing .+ effectively requires a clear understanding of\b/i,
  },
  {
    id: 'EX_TMPL_CHALLENGE60_ADDRESSING_THEME_VI',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'Challenge60-VI: Giải quyết hiệu quả vấn đề ... đòi hỏi sự thấu hiểu sâu sắc về...',
    origin: 'src/data/challenge60Data.ts:convertRepoItemToChallengeWord (L77-89)',
    regex: /Giải quyết hiệu quả vấn đề .+ đòi hỏi sự thấu hiểu sâu sắc về\b/i,
  },
  {
    id: 'EX_TMPL_SEED_ACADEMIC_INSTITUTIONS',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'Seed-Enrichment-1: Academic institutions encourage researchers to {W} when investigating complex phenomena.',
    origin: 'src/data/academicLexiconEnrichment.ts:buildSeedEnrichedEntry (L1755-1770)',
    regex: /Academic institutions encourage researchers to .+ when investigating complex phenomena/i,
  },
  {
    id: 'EX_TMPL_SEED_SCHOLARLY_INVESTIGATIONS',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'Seed-Enrichment-2: Scholarly investigations demonstrate that a {W} remains fundamental in contemporary research.',
    origin: 'src/data/academicLexiconEnrichment.ts:buildSeedEnrichedEntry (L1755-1770)',
    regex: /Scholarly investigations demonstrate that a .+ remains fundamental in contemporary research/i,
  },
  {
    id: 'EX_TMPL_SEED_SCHOLARS_EXAMINED',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'Seed-Enrichment-3: Scholars have closely examined the concept of {W} in contemporary society.',
    origin: 'src/data/academicLexiconEnrichment.ts:buildSeedEnrichedEntry (L1755-1770)',
    regex: /Scholars have closely examined the concept of .+ in contemporary society/i,
  },
  {
    id: 'EX_TMPL_SEED_RESEARCH_PAPER_DEMONSTRATES',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'Seed-Enrichment-4: The research paper demonstrates why experts {aclCollocation} during systematic analysis.',
    origin: 'src/data/academicLexiconEnrichment.ts:buildSeedEnrichedEntry (L1755-1770)',
    regex: /The research paper demonstrates why experts .+ during systematic analysis/i,
  },
  {
    id: 'EX_TMPL_SEED_POLICYMAKERS_COLLABORATE',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'Seed-Enrichment-5: Policymakers and educators must collaborate closely to leverage {W} in a rapidly changing world.',
    origin: 'src/data/academicLexiconEnrichment.ts:buildSeedEnrichedEntry (L1755-1770)',
    regex: /Policymakers and educators must collaborate closely to leverage .+ in a rapidly changing world/i,
  },
  {
    id: 'EX_TMPL_SEED_PREFIX_IELTS_WRITING',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'Seed-Enrichment-VI-Prefix: [IELTS Writing Academic] Các học giả nhấn mạnh tầm quan trọng...',
    origin: 'src/data/academicLexiconEnrichment.ts:buildSeedEnrichedEntry (L1761)',
    regex: /^\[IELTS Writing Academic\]|\bCác học giả nhấn mạnh tầm quan trọng của việc\b/i,
  },
  {
    id: 'EX_TMPL_SEED_PREFIX_PEARSON_ACL',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'Seed-Enrichment-VI-Prefix: [Pearson ACL Collocation] Nghiên cứu cho thấy rõ lý do các chuyên gia...',
    origin: 'src/data/academicLexiconEnrichment.ts:buildSeedEnrichedEntry (L1767)',
    regex: /^\[Pearson ACL Collocation\]|\bNghiên cứu cho thấy rõ lý do các chuyên gia tập trung vào cụm\b/i,
  },
  {
    id: 'EX_TMPL_BUILD3650_EXPERTS_RECOMMEND',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'build_full_3650: Experts recommend that governments {W} policies to address modern challenges.',
    origin: 'scripts/vocab_modules/build_full_3650.py (L256)',
    regex: /Experts recommend that governments .+ policies to address modern challenges/i,
  },
  {
    id: 'EX_TMPL_BUILD3650_CORRELATION',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'build_full_3650: The research revealed a {W} correlation between early education and long-term success.',
    origin: 'scripts/vocab_modules/build_full_3650.py (L259)',
    regex: /The research revealed a .+ correlation between early education and long-term success/i,
  },
  {
    id: 'EX_TMPL_BUILD3650_STEADY_DEVELOPMENT',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'build_full_3650: The steady development of {W} is crucial for sustainable economic prosperity.',
    origin: 'scripts/vocab_modules/build_full_3650.py (L262)',
    regex: /The steady development of .+ is crucial for sustainable economic prosperity/i,
  },
  {
    id: 'EX_TMPL_PILLAR_BUILDERS',
    category: 'EXAMPLE_TEMPLATE',
    reasonCode: 'TEMPLATE_EXAMPLE',
    family: 'p1..p5_builder: Young adults actively discuss / Clinical psychologists emphasize / Engineers optimized...',
    origin: 'scripts/p1_builder.py..p5_builder.py',
    regex: /(Young adults actively discuss the importance of .+ in maintaining mental wellbeing|Clinical psychologists emphasize that mastering .+ serves as a critical buffer|Counselors identified .+ during exploratory dialogue|Engineers optimized the .+ for lower latency|Professionals frequently .+ to achieve better outcomes in modern organizations|It is increasingly .+ for institutions to adapt to global changes|The new policy was implemented .+ across all regional departments)/i,
  },

  // --- 2. COLLOCATION TEMPLATES ---
  {
    id: 'COLL_TMPL_ESSENTIAL_W',
    category: 'COLLOCATION_TEMPLATE',
    reasonCode: 'TEMPLATE_COLLOCATION',
    family: 'essential {W}',
    origin: 'scripts/sanitize_data.py (L842-869)',
    regex: /^essential\s+.+(\s*\(yếu tố\s+.+\s*thiết yếu\))?$/i,
  },
  {
    id: 'COLL_TMPL_W_MANAGEMENT',
    category: 'COLLOCATION_TEMPLATE',
    reasonCode: 'TEMPLATE_COLLOCATION',
    family: '{W} management',
    origin: 'scripts/sanitize_data.py (L842-869)',
    regex: /^.+\s+management(\s*\(quản lý\s+.+\))?$/i,
  },
  {
    id: 'COLL_TMPL_DEVELOP_W',
    category: 'COLLOCATION_TEMPLATE',
    reasonCode: 'TEMPLATE_COLLOCATION',
    family: 'develop {W}',
    origin: 'scripts/sanitize_data.py (L842-869)',
    regex: /^develop\s+.+(\s*\(phát triển\s+.+\))?$/i,
  },
  {
    id: 'COLL_TMPL_W_CAREFULLY',
    category: 'COLLOCATION_TEMPLATE',
    reasonCode: 'TEMPLATE_COLLOCATION',
    family: '{W} carefully',
    origin: 'scripts/sanitize_data.py (L842-869)',
    regex: /^.+\s+carefully(\s*\(.+\s*một cách cẩn thận\))?$/i,
  },
  {
    id: 'COLL_TMPL_PLAN_TO_W',
    category: 'COLLOCATION_TEMPLATE',
    reasonCode: 'TEMPLATE_COLLOCATION',
    family: 'plan to {W}',
    origin: 'scripts/sanitize_data.py (L842-869)',
    regex: /^plan to\s+.+(\s*\(dự định\s+.+\))?$/i,
  },
  {
    id: 'COLL_TMPL_CONTINUE_TO_W',
    category: 'COLLOCATION_TEMPLATE',
    reasonCode: 'TEMPLATE_COLLOCATION',
    family: 'continue to {W}',
    origin: 'scripts/sanitize_data.py (L842-869)',
    regex: /^continue to\s+.+(\s*\(tiếp tục\s+.+\))?$/i,
  },
  {
    id: 'COLL_TMPL_W_FEATURES',
    category: 'COLLOCATION_TEMPLATE',
    reasonCode: 'TEMPLATE_COLLOCATION',
    family: '{W} features',
    origin: 'scripts/sanitize_data.py (L842-869)',
    regex: /^.+\s+features(\s*\(đặc điểm\s+.+\))?$/i,
  },
  {
    id: 'COLL_TMPL_BECOME_W',
    category: 'COLLOCATION_TEMPLATE',
    reasonCode: 'TEMPLATE_COLLOCATION',
    family: 'become {W}',
    origin: 'scripts/sanitize_data.py (L842-869)',
    regex: /^become\s+.+(\s*\(trở nên\s+.+\))?$/i,
  },
  {
    id: 'COLL_TMPL_W_APPROACH',
    category: 'COLLOCATION_TEMPLATE',
    reasonCode: 'TEMPLATE_COLLOCATION',
    family: '{W} approach',
    origin: 'scripts/sanitize_data.py (L842-869)',
    regex: /^.+\s+approach(\s*\(phương pháp\s+.+\))?$/i,
  },
  {
    id: 'COLL_TMPL_W_CLEARLY',
    category: 'COLLOCATION_TEMPLATE',
    reasonCode: 'TEMPLATE_COLLOCATION',
    family: '{W} clearly',
    origin: 'scripts/sanitize_data.py (L842-869)',
    regex: /^.+\s+clearly(\s*\(.+\s*một cách rõ ràng\))?$/i,
  },
  {
    id: 'COLL_TMPL_ACT_W',
    category: 'COLLOCATION_TEMPLATE',
    reasonCode: 'TEMPLATE_COLLOCATION',
    family: 'act {W}',
    origin: 'scripts/sanitize_data.py (L842-869)',
    regex: /^act\s+.+(\s*\(hành động\s+.+\))?$/i,
  },
  {
    id: 'COLL_TMPL_APPEAR_W',
    category: 'COLLOCATION_TEMPLATE',
    reasonCode: 'TEMPLATE_COLLOCATION',
    family: 'appear {W}',
    origin: 'scripts/sanitize_data.py (L842-869)',
    regex: /^appear\s+.+(\s*\(xuất hiện\s+.+\))?$/i,
  },
  {
    id: 'COLL_TMPL_INCREASINGLY_PROFOUNDLY_W',
    category: 'COLLOCATION_TEMPLATE',
    reasonCode: 'TEMPLATE_COLLOCATION',
    family: 'increasingly {W} / profoundly {W}',
    origin: 'src/data/challenge60Data.ts & scripts/sanitize_data.py',
    regex: /^(increasingly|profoundly)\s+.+$/i,
  },
  {
    id: 'COLL_TMPL_PRACTICE_HEALTHY_GENERIC',
    category: 'COLLOCATION_TEMPLATE',
    reasonCode: 'TEMPLATE_COLLOCATION',
    family: 'practice {W} / healthy {W} / {W} strategy|analysis|process|framework|nature|impact|aligned',
    origin: 'scripts/sanitize_data.py (L842-869)',
    regex: /^(practice\s+.+\s*\(thực hành\s+.+\)|healthy\s+.+\s*\(.+\s*lành mạnh\)|.+\s+(strategy|analysis|process|framework|nature|impact|aligned)|(primary|effective|highly|remain|attempt to|fail to|tend to|help to|perform|work|respond)\s+.+|.+\s+(effectively|significantly))$/i,
  },
  {
    id: 'COLL_TMPL_PRE_BACKUP_GENERATORS',
    category: 'COLLOCATION_TEMPLATE',
    reasonCode: 'TEMPLATE_COLLOCATION',
    family: 'significant {W} / role of {W} / promote {W} / ability to {W} / measure {W} / cognitive {W} / positive {W} / secure {W} / standard {W}',
    origin: 'scripts/vocab_modules/generator_helpers.py & pillar builders',
    regex: /^(significant\s+.+|role of\s+.+|promote\s+.+|ability to\s+.+|measure\s+.+|cognitive\s+.+|positive\s+.+|secure\s+.+|standard\s+.+|new\s+.+)$/i,
  },

  // --- 3. NOTE TEMPLATES ---
  {
    id: 'NOTE_TMPL_IELTS_TOPIC_DEF',
    category: 'NOTE_TEMPLATE',
    reasonCode: 'TEMPLATE_NOTE',
    family: 'IELTS {Topic} - {def_en[:90]}.',
    origin: 'scripts/vocab_modules/build_full_3650.py (L283)',
    regex: /^IELTS\s+[A-Za-z]+\s*-\s*/i,
  },
  {
    id: 'NOTE_TMPL_TRUNCATED_SEMICOLON_DOT',
    category: 'NOTE_TEMPLATE',
    reasonCode: 'TEMPLATE_NOTE',
    family: 'Truncated definition ending in ;.',
    origin: 'scripts/vocab_modules/build_full_3650.py (L283)',
    regex: /;\.\s*$/,
  },
  {
    id: 'NOTE_TMPL_CHI_SAC_THAI',
    category: 'NOTE_TEMPLATE',
    reasonCode: 'TEMPLATE_NOTE',
    family: 'Chỉ sắc thái học thuật trọng tâm: "{W}" ({meaning}).',
    origin: 'src/components/VocabDirectory.tsx (L735) & src/data/challenge60Data.ts (L85)',
    regex: /^Chỉ sắc thái học thuật trọng tâm:/i,
  },
  {
    id: 'NOTE_TMPL_SEED_FEYNMAN',
    category: 'NOTE_TEMPLATE',
    reasonCode: 'TEMPLATE_NOTE',
    family: 'Trong văn phong IELTS Academic (Band 7.0-8.5), "{W}" được dùng thay cho...',
    origin: 'src/data/academicLexiconEnrichment.ts:buildSeedEnrichedEntry (L1750)',
    regex: /Trong văn phong IELTS Academic \(Band 7\.0-8\.5\),\s*".+"\s*được dùng thay cho các từ B1 thông thường/i,
  },
  {
    id: 'NOTE_TMPL_GENERIC_IELTS_BOILERPLATE',
    category: 'NOTE_TEMPLATE',
    reasonCode: 'TEMPLATE_NOTE',
    family: 'Từ vựng học thuật quan trọng cho kỳ thi IELTS / Từ vựng thuộc Academic Word List',
    origin: 'scripts/vocab_modules/generator_helpers.py',
    regex: /^(Từ vựng học thuật (quan trọng cho kỳ thi IELTS|Band 7\.5\+ trọng tâm)|Từ vựng thuộc Academic Word List|Thay vì dùng cụm từ phổ thông\b)/i,
  },

  // --- 4. LEAKED INTERNAL TAGS ---
  {
    id: 'TAG_LEAK_CORPUS_BRACKETS',
    category: 'LEAKED_TAG',
    reasonCode: 'LEAKED_TAG',
    family: '[Oxford 5000 (CEFR ...)] / [Pearson ACL Collocation] / [Pearson ACL Corpus] / [AWL Sublist ...] / [IELTS Writing Academic] / • [Nâng cấp từ: ...]',
    origin: 'src/data/academicLexiconEnrichment.ts (L1761, L1767, L1906)',
    regex: /\[(Oxford\s*5000|AWL|Pearson\s*ACL|IELTS\s*Writing\s*Academic|Nâng cấp từ)[^\]]*\]/i,
  },

  // --- 5. HARDCODED UPGRADE FALLBACKS ---
  {
    id: 'UPGRADE_POS_FALLBACK',
    category: 'UPGRADE_FALLBACK',
    reasonCode: 'HARDCODED_UPGRADE',
    family: 'POS_UPGRADE_FALLBACK (important factor / issue, change / affect, important / big, effectively / well, common expression, very / really)',
    origin: 'src/data/academicLexiconEnrichment.ts:POS_UPGRADE_FALLBACK (L1848-1869)',
    regex: /^(important factor \/ issue|change \/ affect|important \/ big|effectively \/ well|common expression|very \/ really|good \/ bad|more and more)(\s*\(B1\))?$/i,
  },
];

const EXAMPLE_TEMPLATE_REGEXES = TEMPLATE_SIGNATURES.filter(
  (s) => s.category === 'EXAMPLE_TEMPLATE'
).map((s) => s.regex);

const COLLOCATION_TEMPLATE_REGEXES = TEMPLATE_SIGNATURES.filter(
  (s) => s.category === 'COLLOCATION_TEMPLATE'
).map((s) => s.regex);

const NOTE_TEMPLATE_REGEXES = TEMPLATE_SIGNATURES.filter(
  (s) => s.category === 'NOTE_TEMPLATE'
).map((s) => s.regex);

const UPGRADE_FALLBACK_REGEXES = TEMPLATE_SIGNATURES.filter(
  (s) => s.category === 'UPGRADE_FALLBACK'
).map((s) => s.regex);

// Precompute frequency of upgradeFromB1 across ALL_600_AUTHORITATIVE_SEEDS to detect >= 5 repeated upgrades
const SEED_UPGRADE_FREQ_MAP: Map<string, number> = (() => {
  const m = new Map<string, number>();
  for (const seed of ALL_600_AUTHORITATIVE_SEEDS) {
    const raw = (seed.upgradeFromB1 || '').replace(/\s*\(B1\)\s*$/i, '').trim().toLowerCase();
    if (raw) {
      m.set(raw, (m.get(raw) || 0) + 1);
    }
  }
  return m;
})();

/**
 * WP2.2 — cleanText(s):
 * NFC; NBSP và khoảng trắng Unicode → dấu cách; xoá ký tự vô hình (U+200B–U+200D, U+2060, U+FEFF); trim.
 */
export function cleanText(s?: string | null): string {
  if (s === null || s === undefined) return '';
  return String(s)
    .normalize('NFC')
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, '')
    .replace(/[\u00A0\s]+/g, ' ')
    .trim();
}

/**
 * WP2.2 — isBlank(s):
 * Sau cleanText, bỏ hết ký tự trích dẫn (" ' “ ” „ ‟ « » ‹ › ‘ ’), khoảng trắng, ↳, gạch (- – — ―)
 * mà không còn chữ/số; hoặc là null/undefined/"null"/"undefined"/"NaN".
 */
export function isBlank(s?: string | null): boolean {
  if (s === null || s === undefined) return true;
  const cleaned = cleanText(String(s));
  if (!cleaned) return true;
  if (/^(null|undefined|nan)$/i.test(cleaned)) return true;
  const stripped = cleaned
    .replace(/["'“”„‟«»‹›‘’↳\-–—―\s]+/g, '')
    .replace(/\b(null|undefined|nan)\b/gi, '');
  return !/[\p{L}\p{N}]/u.test(stripped);
}

/**
 * WP2.2 — norm(s):
 * cleanText + lowercase + bỏ dấu câu/khoảng trắng, dùng để so trùng.
 */
export function norm(s?: string | null): string {
  if (s === null || s === undefined) return '';
  return cleanText(String(s))
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

export interface RawExamplePair {
  en: string;
  vi: string;
}

/**
 * WP2.2 — readExamplePairs(item):
 * Đọc MỌI dạng đang có trong dữ liệu:
 * - exampleEn / exampleVi (hoặc example_en / example_vi)
 * - examples[{en, vi}]
 * - examples[{sentence_en, translation_vi}] của Oxford
 * Trả {en, vi}[] giữ thứ tự.
 */
export function readExamplePairs(item: any): RawExamplePair[] {
  if (!item || typeof item !== 'object') return [];
  const pairs: RawExamplePair[] = [];

  if (typeof item.exampleEn === 'string' || typeof item.exampleVi === 'string') {
    pairs.push({
      en: typeof item.exampleEn === 'string' ? item.exampleEn : '',
      vi: typeof item.exampleVi === 'string' ? item.exampleVi : '',
    });
  } else if (typeof item.example_en === 'string' || typeof item.example_vi === 'string') {
    pairs.push({
      en: typeof item.example_en === 'string' ? item.example_en : '',
      vi: typeof item.example_vi === 'string' ? item.example_vi : '',
    });
  }

  if (Array.isArray(item.examples)) {
    for (const ex of item.examples) {
      if (!ex || typeof ex !== 'object') continue;
      if ('sentence_en' in ex || 'translation_vi' in ex) {
        pairs.push({
          en: typeof ex.sentence_en === 'string' ? ex.sentence_en : '',
          vi: typeof ex.translation_vi === 'string' ? ex.translation_vi : '',
        });
      } else if ('en' in ex || 'vi' in ex) {
        pairs.push({
          en: typeof ex.en === 'string' ? ex.en : '',
          vi: typeof ex.vi === 'string' ? ex.vi : '',
        });
      }
    }
  }

  return pairs;
}

const FINITE_VERB_REGEX =
  /(\b(is|are|was|were|am|be|been|has|have|had|can|could|will|would|shall|should|may|might|must|do|does|did|don't|doesn't|didn't|can't|cannot|won't|wouldn't|shouldn't|couldn't|mustn't|isn't|aren't|wasn't|weren't|haven't|hasn't|hadn't|make|makes|made|take|takes|took|give|gives|gave|keep|keeps|kept|get|gets|got|go|goes|went|come|comes|came|see|sees|saw|know|knows|knew|think|thinks|thought|find|finds|found|show|shows|showed|lead|leads|led|play|plays|played|create|creates|created|provide|provides|provided|require|requires|required|allow|allows|allowed|help|helps|helped|cause|causes|caused|remain|remains|remained|become|becomes|became|serve|serves|served|include|includes|included|involve|involves|involved|represent|represents|represented|reflect|reflects|reflected|demonstrate|demonstrates|demonstrated|indicate|indicates|indicated|suggest|suggests|suggested|reveal|reveals|revealed|ensure|ensures|ensured|support|supports|supported|promote|promotes|promoted|reduce|reduces|reduced|increase|increases|increased|affect|affects|affected|influence|influences|influenced|occur|occurs|occurred|exist|exists|existed|appear|appears|appeared|seem|seems|seemed|need|needs|needed|use|uses|used|work|works|worked|live|lives|lived|feel|feels|felt|try|tries|tried|leave|leaves|left|call|calls|called|carry|carries|hold|holds|adhere|adheres|border|borders|commend|commends|contain|contains|convey|conveys|enhance|enhances|stimulate|stimulates|diminish|diminishes|gathers|gathered|frowned|walked|note|realized|emphasize|advise|disappeared|condemn|view|surprised|wait|fought|experience|suffered|advocate|discourage|encourage|threatens|accelerates|impairs|fuels|gain|counteract|perpetuating|triggered|curb|burdens|rely|contend|lobby|secure|erode|endure|cherish|eliminating|reduces|causes|offers|reconstruct|postponed|developed|monitor|worked|stands|prompted|decided|delivered|expanded|raised|consists|enabled|extend|completed|operate|announced|fallen|discovered|calculated|produce|sparked|spark|halt|halting|deplete|claim|exceeds|check|checks|checked|negate|negates|negated|[a-z]{3,}ed)\b|'(s|re|ve|ll|d|m)\b)/i;

function stripOuterQuotesAndArrows(s: string): string {
  // Preserves R3 substring property: only trims leading/trailing quote characters, arrows, and whitespace
  return cleanText(s)
    .replace(/^["'“”„‟«»‹›‘’↳\s]+/, '')
    .replace(/["'“”„‟«»‹›‘’\s]+$/, '')
    .trim();
}

export function isFragmentSentence(en: string, collocations: string[] = []): boolean {
  const cleaned = stripOuterQuotesAndArrows(en);
  if (!cleaned) return true;

  const normEn = norm(cleaned);
  if (!normEn) return true;

  // 1. Matches one of the word's collocations
  for (const col of collocations) {
    if (!col) continue;
    const colFullNorm = norm(col);
    const colEnOnly = String(col).replace(/\s*\([^)]*\)\s*$/, '').trim();
    const colEnNorm = norm(colEnOnly);
    if ((colFullNorm && normEn === colFullNorm) || (colEnNorm && normEn === colEnNorm)) {
      return true;
    }
  }

  // 2. Token count < 4, or no sentence-ending punctuation and < 8 tokens
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  if (tokens.length < 4) return true;
  const hasEndPunct = /[.!?]["”']?$/.test(cleaned);
  if (!hasEndPunct && tokens.length < 8) return true;

  // 3. Dictionary bracket gloss e.g. "To clarion [forth] the news." or "(shake, rock)"
  if (/\[[^\]]+\]/.test(cleaned) || /\(shake,\s*rock\)/i.test(cleaned)) return true;

  // 4. Infinitive phrase "To <verb> ..." or "Not to <verb> ..." without main clause
  if (/^(Not\s+to|To)\s+[a-z]+\b/i.test(cleaned) && !cleaned.includes(',')) {
    return true;
  }

  // 5. Subjectless modal start ("Must precede this measure by milder ones.", "Should a contingency arise; in case of a contingency.")
  if (
    /^(Must|Can|Could|Should|Would|May|Might|Shall|Will)\s+[a-z]+\b/i.test(cleaned) &&
    !cleaned.endsWith('?')
  ) {
    return true;
  }

  // 6. Subordinate-only fragment ("Although at the same time...", "If that's the way...", "As far as the eyes can reach.")
  if (
    (/^(If|As far as|Although)\b/i.test(cleaned) && !cleaned.includes(',')) ||
    /^When\s+I\s+became\b.+--/i.test(cleaned)
  ) {
    return true;
  }

  // 7. Bare noun phrase + relative/participial/adjectival modifier without main verb
  if (
    /^(The\s+identic\s+room\s+where|A\s+clause\s+which\s+provides|The\s+stuff\s+that\s+heroes|A\s+mountain\s+side\s+grooved\s+by|A\s+proposition\s+too\s+plain\s+to|A\s+desk\s+cluttered\s+up\s+with|A\s+multitude\s+inspired\s+with)\b/i.test(
      cleaned
    )
  ) {
    return true;
  }

  // 8. Nominal dictionary gloss ("The transition from cold to warm weather.", "The proper meaning of a word.") without finite verb
  if (
    /^(The|A|An)\s+[a-z-]+(?:\s+(?:and|or)\s+[a-z-]+|\s+[a-z-]+)?\s+(of|in|on|for|to|with|at|by|from)\b/i.test(cleaned) &&
    !FINITE_VERB_REGEX.test(cleaned)
  ) {
    return true;
  }

  if (!FINITE_VERB_REGEX.test(cleaned) && tokens.length <= 8) {
    return true;
  }

  return false;
}

export interface SanitizedExamplePair {
  en: string;
  vi: string;
  flags?: string[];
}

export type SanitizedExamplesResult = SanitizedExamplePair[] & {
  flags: string[];
};

/**
 * WP2.2 — sanitizeExamples(pairs, word, collocations):
 * (1) bỏ cặp có en blank;
 * (2) en hợp lệ nhưng vi blank hoặc là mẫu → giữ en, vi="" (không hiện dòng ↳); vi hợp lệ mà en blank → bỏ cặp;
 * (3) bỏ cặp khớp TEMPLATE_SIGNATURES;
 * (4) bỏ FRAGMENT: norm(en) trùng collocation, hoặc < 5 token, hoặc không có dấu kết câu mà < 8 token;
 * (5) khử trùng theo norm(en) HOẶC norm(vi), giữ cặp đầu;
 * (6) en không chứa headword hay biến thể (so khớp gốc từ ≥ min(len,5) ký tự) → KHÔNG xoá, chỉ đánh cờ trong flags.
 */
export function sanitizeExamples(
  pairs: RawExamplePair[] | null | undefined,
  word = '',
  collocations: string[] = []
): SanitizedExamplesResult {
  const flags: string[] = [];
  const out: SanitizedExamplePair[] = [];

  if (!Array.isArray(pairs)) {
    return Object.assign(out, { flags });
  }

  const seenEn = new Set<string>();
  const seenVi = new Set<string>();

  const cleanWord = cleanText(word).toLowerCase();
  const primaryToken = cleanWord.split(/[\s-]+/).filter(Boolean)[0] || '';
  const stemLen = Math.min(primaryToken.length, 5);
  const stem = stemLen > 0 ? primaryToken.slice(0, stemLen) : '';

  for (const pair of pairs) {
    if (!pair || typeof pair !== 'object') continue;
    const rawEn = typeof pair.en === 'string' ? pair.en : '';
    const rawVi = typeof pair.vi === 'string' ? pair.vi : '';

    // (1) & (2): Drop if en is blank
    if (isBlank(rawEn)) continue;

    const en = stripOuterQuotesAndArrows(rawEn);
    if (!en || isBlank(en)) continue;

    // (3) Drop if en or rawVi matches EXAMPLE_TEMPLATE
    if (EXAMPLE_TEMPLATE_REGEXES.some((rx) => rx.test(rawEn) || rx.test(en))) {
      continue;
    }
    // If rawVi starts with [IELTS Writing Academic] or [Pearson ACL Collocation], the whole seed pair is a template pair
    if (/^\[(IELTS Writing Academic|Pearson ACL Collocation)\]/i.test(cleanText(rawVi))) {
      continue;
    }

    // (4) Drop FRAGMENT
    if (isFragmentSentence(en, collocations)) {
      continue;
    }

    // Process vi according to (2): if vi is blank or matches a template, keep en with vi=""
    let vi = '';
    if (!isBlank(rawVi)) {
      const candidateVi = stripOuterQuotesAndArrows(rawVi);
      const isViTemplate = EXAMPLE_TEMPLATE_REGEXES.some(
        (rx) => rx.test(rawVi) || rx.test(candidateVi)
      );
      if (!isViTemplate && !isBlank(candidateVi)) {
        vi = candidateVi;
      }
    }

    const nEn = norm(en);
    const nVi = vi ? norm(vi) : '';

    // S2: If EN and VI are identical, drop the corrupted duplicate pair
    if (nEn && nVi && nEn === nVi) {
      continue;
    }

    // (5) Deduplicate by norm(en) OR norm(vi), keeping first
    if (!nEn || seenEn.has(nEn)) continue;
    if (nVi && seenVi.has(nVi)) continue;

    seenEn.add(nEn);
    if (nVi) seenVi.add(nVi);

    // (6) Check headword stem presence without deleting
    const pairFlags: string[] = [];
    if (stem && !en.toLowerCase().includes(stem)) {
      const flagMsg = `MISSING_HEADWORD_IN_EXAMPLE:${cleanWord}`;
      pairFlags.push(flagMsg);
      if (!flags.includes(flagMsg)) {
        flags.push(flagMsg);
      }
    }

    out.push(pairFlags.length > 0 ? { en, vi, flags: pairFlags } : { en, vi });
  }

  return Object.assign(out, { flags });
}

/**
 * WP2.2 — sanitizeCollocations(list, word):
 * Bỏ blank, trùng (norm) và mẫu giả trong TEMPLATE_SIGNATURES.
 * Giữ nguyên định dạng "cụm (nghĩa)" và đảm bảo R3 (chuỗi con của đầu vào sau cleanText).
 */
export function sanitizeCollocations(
  list: string[] | null | undefined,
  word = ''
): string[] {
  if (!Array.isArray(list)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  const wClean = cleanText(word).toLowerCase();

  for (const raw of list) {
    if (typeof raw !== 'string' || isBlank(raw)) continue;
    // Strip leaked "(Pearson ACL)" or "[Pearson ACL...]" prefix/suffix if present, preserving contiguous substring
    let cleaned = cleanText(raw)
      .replace(/^\[(Oxford\s*5000|AWL|Pearson\s*ACL)[^\]]*\]\s*/i, '')
      .replace(/\s*\(Pearson\s*ACL\)$/i, '')
      .trim();
    if (!cleaned || isBlank(cleaned)) continue;

    // Never display auto-generated fallback Vietnamese glosses in parentheses; keep clean English phrase only
    const trailingGlossMatch = cleaned.match(/^(.+?)\s*\(([^()]+)\)\s*$/);
    if (trailingGlossMatch) {
      const glossVi = trailingGlossMatch[2].trim();
      if (
        /^(thực hiện việc|mang tính chất|biểu hiện của)\s+/i.test(glossVi) ||
        /khung thành gồm/i.test(glossVi)
      ) {
        cleaned = trailingGlossMatch[1].trim();
      }
    }
    if (!cleaned || isBlank(cleaned)) continue;

    const enPart = cleaned.replace(/\s*\(.+\)\s*$/, '').trim();
    const wEsc = wClean ? wClean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : '';
    const enForTemplateCheck = wEsc
      ? enPart.replace(new RegExp(`\\b${wEsc}[a-z]*\\b`, 'gi'), '__HEADWORD__')
      : enPart;
    const cleanedForTemplateCheck = wEsc
      ? cleaned.replace(new RegExp(`\\b${wEsc}[a-z]*\\b`, 'gi'), '__HEADWORD__')
      : cleaned;

    if (
      COLLOCATION_TEMPLATE_REGEXES.some(
        (rx) => rx.test(cleanedForTemplateCheck) || rx.test(enForTemplateCheck)
      )
    ) {
      continue;
    }

    // Extra word-specific template check for the 14 explicit WP2.2 patterns
    if (wClean) {
      const enLower = enPart.toLowerCase();
      if (
        enLower === `essential ${wClean}` ||
        enLower === `${wClean} management` ||
        enLower === `develop ${wClean}` ||
        enLower === `${wClean} carefully` ||
        enLower === `plan to ${wClean}` ||
        enLower === `continue to ${wClean}` ||
        enLower === `${wClean} features` ||
        enLower === `become ${wClean}` ||
        enLower === `${wClean} approach` ||
        enLower === `${wClean} clearly` ||
        enLower === `act ${wClean}` ||
        enLower === `appear ${wClean}` ||
        enLower === `increasingly ${wClean}` ||
        enLower === `profoundly ${wClean}`
      ) {
        continue;
      }
    }

    const n = norm(cleaned);
    if (!n || seen.has(n)) continue;
    seen.add(n);
    out.push(cleaned);
  }

  // Drop old script-generated verb/adj template collocations (e.g. "<word> gradually", "prepare to <word>")
  // whenever the card already has at least one genuine non-template collocation.
  if (wClean && out.length > 1) {
    const isSoftTemplateCollocation = (entry: string): boolean => {
      const enLower = entry.replace(/\s*\(.+\)\s*$/, '').trim().toLowerCase();
      return (
        enLower === `${wClean} gradually` ||
        enLower === `prepare to ${wClean}` ||
        enLower === `${wClean} systematically` ||
        enLower === `${wClean} promptly` ||
        enLower === `${wClean} smoothly` ||
        enLower === `${wClean} deliberately` ||
        enLower === `manage to ${wClean}` ||
        enLower === `eager to ${wClean}` ||
        enLower === `tend to ${wClean}` ||
        enLower === `attempt to ${wClean}` ||
        enLower === `strive to ${wClean}` ||
        enLower === `decide to ${wClean}` ||
        enLower === `try to ${wClean}` ||
        enLower === `aim to ${wClean}` ||
        enLower === `seem ${wClean}` ||
        enLower === `remarkably ${wClean}` ||
        enLower === `${wClean} condition`
      );
    };
    const nonTemplate = out.filter((entry) => !isSoftTemplateCollocation(entry));
    if (nonTemplate.length > 0) {
      return nonTemplate;
    }
  }

  return out;
}

/**
 * WP2.2 — sanitizeNote(note):
 * Chỉ gỡ tag rò đã biết: [Oxford 5000 (CEFR …)], [Pearson ACL Collocation], [Pearson ACL Corpus], [AWL Sublist …],
 * [IELTS Writing Academic] đứng đầu, và đoạn • [Nâng cấp từ: …].
 * KHÔNG gỡ nhãn có chủ đích như [IELTS Register Bridge]:, [IELTS Idiom]:.
 * Note khớp mẫu IELTS {Topic} - …;., kết thúc ;., hoặc "Chỉ sắc thái học thuật trọng tâm…" → "".
 * Đảm bảo R3: kết quả luôn là chuỗi con liên tiếp của cleanText(note).
 */
export function sanitizeNote(note?: string | null): string {
  if (isBlank(note)) return '';
  let s = cleanText(note);
  if (!s) return '';

  // Strip known leading leaked tags
  s = s
    .replace(
      /^(?:\[(?:Oxford\s*5000[^\]]*|Pearson\s*ACL[^\]]*|AWL\s*Sublist[^\]]*|IELTS\s*Writing\s*Academic[^\]]*)\]\s*)+/i,
      ''
    )
    .trim();

  // Strip known trailing "• [Nâng cấp từ: ...]" or "[Nâng cấp từ: ...]"
  s = s.replace(/\s*(?:•\s*)?\[Nâng cấp từ:[^\]]*\]\s*$/i, '').trim();

  if (!s || isBlank(s)) return '';

  // Check if entire note (or any pipe-separated segment if it's a pure template note) matches NOTE_TEMPLATE_REGEXES
  if (NOTE_TEMPLATE_REGEXES.some((rx) => rx.test(s))) {
    return '';
  }

  return s;
}

/**
 * WP2.2 — sanitizeUpgrade(upgradeFrom, word):
 * null nếu thuộc các chuỗi fallback cứng hoặc lặp ≥ 5 từ.
 */
export function sanitizeUpgrade(
  upgradeFrom?: string | null,
  word = ''
): string | null {
  if (isBlank(upgradeFrom)) return null;
  const cleaned = cleanText(upgradeFrom);
  if (!cleaned) return null;

  if (UPGRADE_FALLBACK_REGEXES.some((rx) => rx.test(cleaned))) {
    return null;
  }

  const baseUpgrade = cleaned.replace(/\s*\(B1\)\s*$/i, '').trim().toLowerCase();
  if (!baseUpgrade) return null;

  if (word && norm(baseUpgrade) === norm(word)) {
    return null;
  }

  const freq = SEED_UPGRADE_FREQ_MAP.get(baseUpgrade) || 0;
  if (freq >= 5) {
    return null;
  }

  return cleaned;
}

export type FieldProvenanceSource = 'curated' | 'db' | 'seed' | 'custom' | 'none';

export interface FieldProvenance {
  id: FieldProvenanceSource;
  word: FieldProvenanceSource;
  pos: FieldProvenanceSource;
  ipa: FieldProvenanceSource;
  level: FieldProvenanceSource;
  meaning: FieldProvenanceSource;
  collocations: FieldProvenanceSource;
  examples: FieldProvenanceSource;
  detailedNote: FieldProvenanceSource;
  upgradeFrom: FieldProvenanceSource;
  tags: FieldProvenanceSource;
}

export interface MergedVocabEntry {
  id: string;
  word: string;
  pos: any;
  ipa?: string;
  level?: 'B1' | 'B2' | 'C1' | 'C2';
  meaning: string;
  collocations: string[];
  examples: SanitizedExamplePair[];
  exampleEn?: string;
  exampleVi?: string;
  detailedNote?: string;
  distinctionNote?: string;
  upgradeFrom: string | null;
  tags?: string[];
  flags: string[];
  provenance: FieldProvenance;
}

function isPlaceholderIpa(ipa?: string | null, word?: string): boolean {
  if (!ipa || isBlank(ipa)) return true;
  const clean = cleanText(ipa).replace(/\//g, '').trim().toLowerCase();
  if (!clean) return true;
  if (word && clean === cleanText(word).toLowerCase()) return true;
  if (/\d/.test(clean)) return true;
  return false;
}

/**
 * WP2.2 — mergeEntries(curated, db, seed):
 * Gộp nguồn THEO TỪNG TRƯỜNG theo D1:
 * Ưu tiên: Oxford curated (30 từ viết tay) > VOCAB_DATABASE (db) > bản seed (buildSeedEnrichedEntry).
 * Mỗi trường lấy giá trị hợp lệ đầu tiên SAU khi sanitize.
 * Trả kèm provenance từng trường.
 */
export function mergeEntries(
  curated?: any | null,
  db?: any | null,
  seed?: any | null
): MergedVocabEntry {
  const ordered: { label: FieldProvenanceSource; data: any }[] = [
    ...(curated ? [{ label: 'curated' as const, data: curated }] : []),
    ...(db ? [{ label: 'db' as const, data: db }] : []),
    ...(seed ? [{ label: 'seed' as const, data: seed }] : []),
  ];

  const provenance: FieldProvenance = {
    id: 'none',
    word: 'none',
    pos: 'none',
    ipa: 'none',
    level: 'none',
    meaning: 'none',
    collocations: 'none',
    examples: 'none',
    detailedNote: 'none',
    upgradeFrom: 'none',
    tags: 'none',
  };

  if (ordered.length === 0) {
    return {
      id: '',
      word: '',
      pos: 'noun',
      meaning: '',
      collocations: [],
      examples: [],
      upgradeFrom: null,
      flags: [],
      provenance,
    };
  }

  // Preserve db.id whenever db is present so foreign keys / SRS progress never break
  let id = '';
  if (db?.id) {
    id = String(db.id);
    provenance.id = 'db';
  } else if (curated?.id) {
    id = String(curated.id);
    provenance.id = 'curated';
  } else if (seed?.id) {
    id = String(seed.id);
    provenance.id = 'seed';
  }

  // Word (preserve valid English headword "null" / "null and void" which has non-blank meaning)
  let word = '';
  for (const src of ordered) {
    const w = cleanText(src.data.word);
    if (w && (!isBlank(w) || (w.toLowerCase() === 'null' && !isBlank(src.data.meaning)))) {
      word = w;
      provenance.word = src.label;
      break;
    }
  }

  // POS
  let pos: any = 'noun';
  for (const src of ordered) {
    const p = cleanText(src.data.pos);
    if (p && !isBlank(p)) {
      pos = p;
      provenance.pos = src.label;
      break;
    }
  }

  // IPA
  let ipa: string | undefined;
  for (const src of ordered) {
    const cand = src.data.ipa || src.data.ipa_uk;
    if (!isPlaceholderIpa(cand, word)) {
      ipa = cleanText(cand);
      provenance.ipa = src.label;
      break;
    }
  }
  if (!ipa) {
    for (const src of ordered) {
      const cand = src.data.ipa || src.data.ipa_uk;
      if (cand && !isBlank(cand)) {
        ipa = cleanText(cand);
        provenance.ipa = src.label;
        break;
      }
    }
  }

  // Level
  let level: 'B1' | 'B2' | 'C1' | 'C2' | undefined;
  for (const src of ordered) {
    const lvl = cleanText(src.data.level || src.data.cefr_level);
    if (lvl === 'B1' || lvl === 'B2' || lvl === 'C1' || lvl === 'C2') {
      level = lvl;
      provenance.level = src.label;
      break;
    }
  }

  // Meaning
  let meaning = '';
  for (const src of ordered) {
    const m = cleanText(src.data.meaning || src.data.core_meaning_vi);
    if (m && !isBlank(m)) {
      meaning = m;
      provenance.meaning = src.label;
      break;
    }
  }

  // Collocations: take first valid sanitized non-empty collocation list (and supplement unique ones up to 6)
  const mergedCollocations: string[] = [];
  const seenCollNorm = new Set<string>();
  for (const src of ordered) {
    const rawList: string[] = Array.isArray(src.data.collocations)
      ? src.data.collocations.map((c: any) =>
          typeof c === 'string'
            ? c
            : c && typeof c === 'object' && c.phrase
            ? c.meaning_vi
              ? `${cleanText(c.phrase)} (${cleanText(c.meaning_vi)})`
              : cleanText(c.phrase)
            : ''
        )
      : [];
    const sanitized = sanitizeCollocations(rawList, word);
    if (sanitized.length > 0 && provenance.collocations === 'none') {
      provenance.collocations = src.label;
    }
    for (const col of sanitized) {
      const n = norm(col);
      if (n && !seenCollNorm.has(n) && mergedCollocations.length < 6) {
        seenCollNorm.add(n);
        mergedCollocations.push(col);
      }
    }
  }

  // Examples: sanitize each source's examples and pick valid non-duplicate pairs in priority order
  const mergedExamples: SanitizedExamplePair[] = [];
  const mergedFlags: string[] = [];
  const seenExEn = new Set<string>();
  const seenExVi = new Set<string>();

  for (const src of ordered) {
    const rawPairs = readExamplePairs(src.data);
    const sanitized = sanitizeExamples(rawPairs, word, mergedCollocations);
    for (const fl of sanitized.flags) {
      if (!mergedFlags.includes(fl)) mergedFlags.push(fl);
    }
    if (sanitized.length > 0 && provenance.examples === 'none') {
      provenance.examples = src.label;
    }
    for (const ex of sanitized) {
      const nEn = norm(ex.en);
      const nVi = ex.vi ? norm(ex.vi) : '';
      if (!nEn || seenExEn.has(nEn)) continue;
      if (nVi && seenExVi.has(nVi)) continue;
      seenExEn.add(nEn);
      if (nVi) seenExVi.add(nVi);
      mergedExamples.push(ex);
    }
  }

  // DetailedNote: first non-empty sanitized note
  let detailedNote: string | undefined;
  for (const src of ordered) {
    const rawNote = src.data.detailedNote || src.data.feynman_explanation;
    const cleanN = sanitizeNote(rawNote);
    if (cleanN) {
      detailedNote = cleanN;
      provenance.detailedNote = src.label;
      break;
    }
  }

  // UpgradeFrom: first non-null sanitized upgrade
  let upgradeFrom: string | null = null;
  for (const src of ordered) {
    const rawUp = src.data.upgrade_from || src.data.upgradeFrom;
    const cleanUp = sanitizeUpgrade(rawUp, word);
    if (cleanUp) {
      upgradeFrom = cleanUp;
      provenance.upgradeFrom = src.label;
      break;
    }
  }

  // Tags
  const tagSet = new Set<string>();
  for (const src of ordered) {
    const rawTags: string[] = Array.isArray(src.data.tags)
      ? src.data.tags
      : typeof src.data.topic === 'string' && src.data.topic.trim()
      ? [src.data.topic.trim()]
      : [];
    if (rawTags.length > 0 && provenance.tags === 'none') {
      provenance.tags = src.label;
    }
    for (const t of rawTags) {
      const ct = cleanText(t);
      if (ct) tagSet.add(ct);
    }
  }

  return {
    id,
    word,
    pos,
    ipa,
    level,
    meaning,
    collocations: mergedCollocations,
    examples: mergedExamples,
    exampleEn: mergedExamples[0]?.en || undefined,
    exampleVi: mergedExamples[0]?.vi || undefined,
    detailedNote,
    distinctionNote: db?.distinctionNote || curated?.distinctionNote,
    upgradeFrom,
    tags: Array.from(tagSet),
    flags: mergedFlags,
    provenance,
  };
}

// Static registry and cache for getDisplayEntry (WP2.2)
let staticCuratedMap = new Map<string, any>();
let staticDbMap = new Map<string, any>();
let staticSeedMap = new Map<string, any>();
let registeredDbRef: any[] | null = null;
let registeredDbLength = -1;
const displayEntryCache = new Map<string, MergedVocabEntry>();

export function registerStaticPoolSources(
  curatedList: any[],
  dbList: any[],
  seedList: any[]
): void {
  if (
    staticDbMap.size > 0 &&
    registeredDbRef === dbList &&
    Array.isArray(dbList) &&
    dbList.length === registeredDbLength
  ) {
    return;
  }
  registeredDbRef = dbList;
  registeredDbLength = Array.isArray(dbList) ? dbList.length : -1;

  staticCuratedMap = new Map();
  for (const item of curatedList || []) {
    const k = cleanText(item?.word).toLowerCase();
    if (k && !staticCuratedMap.has(k)) staticCuratedMap.set(k, item);
  }
  staticDbMap = new Map();
  for (const item of dbList || []) {
    const k = cleanText(item?.word).toLowerCase();
    if (k && !staticDbMap.has(k)) staticDbMap.set(k, item);
  }
  staticSeedMap = new Map();
  for (const item of seedList || []) {
    const k = cleanText(item?.word).toLowerCase();
    if (k && !staticSeedMap.has(k)) staticSeedMap.set(k, item);
  }
  displayEntryCache.clear();
}

export function clearDisplayEntryCache(): void {
  displayEntryCache.clear();
  registeredDbRef = null;
  registeredDbLength = -1;
}

export function isGrandMasterVocabItem(item: any): boolean {
  if (!item || typeof item !== 'object') return false;
  return Array.isArray(item.tags) && item.tags.includes('grand-master');
}

export function isCustomVocabItem(item: any): boolean {
  if (!item || typeof item !== 'object') return false;
  if (item.isCustom === true) return true;
  if (isGrandMasterVocabItem(item)) return false;
  const idStr = String(item.id || '');
  if (
    idStr.startsWith('custom_') ||
    idStr.startsWith('custom-') ||
    idStr.startsWith('user-custom-')
  ) {
    return true;
  }
  if (Array.isArray(item.tags) && item.tags.includes('custom')) {
    return true;
  }
  return false;
}

/**
 * WP2.2 — getDisplayEntry(item):
 * Pipeline đầy đủ, có cache theo headword cho pool tĩnh (~5.3k từ).
 * Theo R7: Nếu là từ custom do người dùng tự nhập hoặc thẻ chuẩn hóa Grand Master,
 * KHÔNG làm sạch/ghi đè nội dung, chỉ áp dụng isBlank để ẩn khung rỗng khi render.
 */
export function getDisplayEntry(item: any): MergedVocabEntry {
  if (!item) {
    return mergeEntries(null, null, null);
  }

  // If caller passed a string headword
  if (typeof item === 'string') {
    const key = cleanText(item).toLowerCase();
    const cached = displayEntryCache.get(key);
    if (cached) return cached;
    const merged = mergeEntries(
      staticCuratedMap.get(key),
      staticDbMap.get(key),
      staticSeedMap.get(key)
    );
    if (merged.word) displayEntryCache.set(key, merged);
    return merged;
  }

  // R7: Custom user vocabulary & pre-cleaned Grand Master cards are never overwritten/sanitized
  if (isCustomVocabItem(item) || isGrandMasterVocabItem(item)) {
    const rawPairs = readExamplePairs(item).filter((p) => !isBlank(p.en));
    const customExamples: SanitizedExamplePair[] = rawPairs.map((p) => ({
      en: p.en,
      vi: isBlank(p.vi) ? '' : p.vi,
    }));
    const customColls: string[] = Array.isArray(item.collocations)
      ? item.collocations.filter((c: any) => typeof c === 'string' && !isBlank(c))
      : [];
    const customNote = !isBlank(item.detailedNote) ? String(item.detailedNote) : undefined;
    return {
      id: String(item.id || ''),
      word: String(item.word || ''),
      pos: item.pos || 'noun',
      ipa: !isBlank(item.ipa) ? String(item.ipa) : undefined,
      level: item.level,
      meaning: String(item.meaning || ''),
      collocations: customColls,
      examples: customExamples,
      exampleEn: customExamples[0]?.en || undefined,
      exampleVi: customExamples[0]?.vi || undefined,
      detailedNote: customNote,
      distinctionNote: item.distinctionNote,
      upgradeFrom: !isBlank(item.upgradeFrom) ? String(item.upgradeFrom) : null,
      tags: Array.isArray(item.tags) ? item.tags : [],
      flags: [],
      provenance: {
        id: 'custom',
        word: 'custom',
        pos: 'custom',
        ipa: 'custom',
        level: 'custom',
        meaning: 'custom',
        collocations: 'custom',
        examples: 'custom',
        detailedNote: 'custom',
        upgradeFrom: 'custom',
        tags: 'custom',
      },
    };
  }

  const key = cleanText(item.word).toLowerCase();
  const hasStaticSources =
    staticCuratedMap.has(key) || staticDbMap.has(key) || staticSeedMap.has(key);

  if (hasStaticSources) {
    const cached = displayEntryCache.get(key);
    if (cached) return cached;

    const curatedSrc = staticCuratedMap.get(key) || null;
    const dbSrc = staticDbMap.get(key) || (!curatedSrc && !staticSeedMap.has(key) ? item : null);
    const seedSrc = staticSeedMap.get(key) || null;

    const merged = mergeEntries(curatedSrc, dbSrc, seedSrc);
    displayEntryCache.set(key, merged);
    return merged;
  }

  // Ad-hoc item not in static registry (e.g. unit test fixture)
  return mergeEntries(null, item, null);
}

/**
 * D5 — Cơ chế đọc danh sách ID cần lọc khỏi Quiz Pool (data/needsReviewIds.json).
 * Phase 2: file chưa tồn tại → mặc định trả về Set rỗng, import an toàn không lỗi build/runtime.
 * Phase 3: khi data/needsReviewIds.json được tạo, tự động nạp danh sách ID.
 */
const optionalNeedsReviewModules =
  typeof import.meta !== 'undefined' && typeof (import.meta as any).glob === 'function'
    ? (import.meta as any).glob('/data/needsReviewIds.json', { eager: true })
    : {};

export function getNeedsReviewIdSet(): Set<string> {
  const mod = optionalNeedsReviewModules['/data/needsReviewIds.json'] as
    | { default?: string[] }
    | undefined;
  if (mod && Array.isArray(mod.default)) {
    return new Set<string>(mod.default);
  }
  return new Set<string>();
}

export function filterQuizPool<T extends { id: string }>(
  pool: T[],
  minRequiredCount = 8
): T[] {
  const reviewSet = getNeedsReviewIdSet();
  if (reviewSet.size === 0) return pool;
  const filtered = pool.filter((item) => !reviewSet.has(item.id));
  if (filtered.length < minRequiredCount) {
    return pool;
  }
  return filtered;
}
