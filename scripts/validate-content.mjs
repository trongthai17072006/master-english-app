import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import readline from 'readline';
import {
  cleanText,
  isBlank,
  norm,
   isFragmentSentence,
  sanitizeExamples,
  sanitizeCollocations,
  sanitizeNote,
  readExamplePairs
} from '../src/data/vocabSanitize.ts';
import {
  OXFORD_ACADEMIC_30_LEXICON,
  getMergedVocabularyPool
} from '../src/data/academicLexiconEnrichment.ts';

export function computeSha256(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const PHASE6_PREDICATE_PATTERNS = [
  // NOUN_PREDICATES
  /\b(carefully documented|thoroughly examined|publicly addressed|formally reviewed|closely monitored|openly debated|jointly evaluated|promptly investigated|systematically analyzed|accurately measured|cautiously assessed|repeatedly highlighted|immediately reported|independently verified|quietly observed|successfully managed|strictly regulated|actively supported|decisively resolved|patiently explained)\s+(the|every)\b/i,
  // VERB_PREDICATES
  /\b(decided|agreed|managed|prepared|offered|promised|chose|strove|endeavored|proceeded|volunteered|opted|learned|helped|sought|intended|wished|preferred|determined|resolved)\s+to\s+[a-z-]+\s+(current operations|pending cases|local initiatives|key procedures|daily schedules|project milestones|safety standards|budget allocations|field operations|internal records|regional plans|contract terms|technical systems|public services|supply networks|training programs|research findings|policy proposals|market trends|design drafts|audit reports|resource quotas|clinical trials|coastal defenses|transit routes|archival files|energy grids|customs checks|harvest yields|legal statutes|repair works|funding requests)\b/i,
  // ADJ_PREDICATES
  /\b(remained remarkably|proved exceptionally|appeared genuinely|became increasingly|stayed consistently|seemed surprisingly|felt deeply|looked distinctly|turned noticeably|grew steadily|stood firmly|acted remarkably|proved undeniably|remained fundamentally|appeared unusually|stayed thoroughly)\s+[a-z-]+\s+(in practice|under pressure|on site|during trials|by comparison|over time|at work|in public|after review|upon inspection|across regions|in debates|for trainees|for residents|in clinics|in court|for planners|for auditors|in workshops|in archives|at sea|in winter|in summer|for exports|in classrooms|on stage|in laboratories|at ports|for farmers|for patients|in negotiations|in emergencies)\b/i,
  // ADV_PREDICATES
  /\b(handled the assignment|completed the inspection|conducted the interview|organized the ceremony|managed the transition|delivered the keynote|resolved the disagreement|executed the maneuver|coordinated the operation|reviewed the manuscript|negotiated the settlement|operated the machinery|answered the inquiry|prepared the documentation|guided the expedition|supervised the construction)\s+[a-z-]+\s+(in practice|under pressure|on site|during trials|by comparison|over time|at work|in public|after review|upon inspection|across regions|in debates|for trainees|for residents|in clinics|in court|for planners|for auditors|in workshops|in archives|at sea|in winter|in summer|for exports|in classrooms|on stage|in laboratories|at ports|for farmers|for patients|in negotiations|in emergencies)\b/i
];

export const OLD_TEMPLATE_SENTENCE_PATTERNS = [
  /Researchers gathered comprehensive data on\b/i,
  /Scholars actively .+ theoretical models to evaluate real-world outcomes/i,
  /The international conference presented several .+ perspectives/i,
  /The automated system operates .+ under varying operational conditions/i,
  /The scientific expedition observed rare ecological species/i,
  /The educational handbook defines .+ in clear terms/i,
  /Addressing .+ effectively requires a clear understanding of\b/i,
  /Academic institutions encourage researchers to .+ when investigating complex phenomena/i,
  /Scholarly investigations demonstrate that a .+ remains fundamental/i,
  /Scholars have closely examined the concept of .+ in contemporary society/i,
  /The research paper demonstrates why experts .+ during systematic analysis/i,
  /Policymakers and educators must collaborate closely to leverage/i,
  /Experts recommend that governments .+ policies to address modern challenges/i,
  /The research revealed a .+ correlation between early education/i,
  /The steady development of .+ is crucial for sustainable economic prosperity/i,
  /Young adults actively discuss the importance of/i,
  /Clinical psychologists emphasize that mastering/i,
  /Counselors identified .+ during exploratory dialogue/i,
  /Engineers optimized the .+ for lower latency/i,
  /Professionals frequently .+ to achieve better outcomes/i,
  /It is increasingly .+ for institutions to adapt/i,
  /The new policy was implemented .+ across all regional departments/i
];

// Tested against getCollocationFrame(cRaw, word) where the headword is replaced by {W}.
// Matches WP2.2 TEMPLATE_SIGNATURES + Phase 6 combinatoric generator frames without falsely killing real Phase 3 collocations.
export const FAKE_COLLOCATION_SKELETON_RX =
  /^((essential|significant|marked|widespread|chronic|promote|ability to|measure|cognitive|positive|secure|standard|new|act|appear|become|develop|plan to|continue to|increasingly|profoundly|attempt to|fail to|tend to|help to|perform|work|respond|remain|highly|effective|primary|danger of|benefit of|value of|importance of|nature of|form of|type of|kind of|example of|instance of|case of|period of|process of|system of|method of|standard of|policy on|report on|debate over|concern about|role of|address the issue of|implications of|examine\s*widespread|improve\s+widespread|detect\s+widespread|record\s+chronic|supervise\s+steady|monitor\s+strict|listen|speak)\s+\{W\}|\{W\}\s+(strategy|analysis|process|framework|nature|impact|aligned|management|carefully|features|approach|clearly|effectively|significantly)|(opt to|begin to|decide to|agree to|manage to|prepare to|offer to|promise to|choose to|strive to|endeavor to|proceed to|volunteer to|learn to|help to|seek to|intend to|wish to|prefer to|determine to|resolve to)\s+\{W\}\s+(successfully|efficiently|effectively|carefully|properly|promptly))$/i;

const BASE_IRREGULAR_VERB_FORMS = {
  arise: /\b(arise|arises|arising|arose|arisen)\b/i,
  bear: /\b(bear|bears|bearing|bore|borne)\b/i,
  bind: /\b(bind|binds|binding|bound)\b/i,
  break: /\b(break|breaks|breaking|broke|broken)\b/i,
  bring: /\b(bring|brings|bringing|brought)\b/i,
  buy: /\b(buy|buys|buying|bought)\b/i,
  catch: /\b(catch|catches|catching|caught)\b/i,
  choose: /\b(choose|chooses|choosing|chose|chosen)\b/i,
  come: /\b(come|comes|coming|came)\b/i,
  do: /\b(do|does|doing|did|done)\b/i,
  draw: /\b(draw|draws|drawing|drew|drawn)\b/i,
  drink: /\b(drink|drinks|drinking|drank|drunk)\b/i,
  drive: /\b(drive|drives|driving|drove|driven)\b/i,
  eat: /\b(eat|eats|eating|ate|eaten)\b/i,
  fall: /\b(fall|falls|falling|fell|fallen)\b/i,
  feel: /\b(feel|feels|feeling|felt)\b/i,
  fight: /\b(fight|fights|fighting|fought)\b/i,
  find: /\b(find|finds|finding|found)\b/i,
  flee: /\b(flee|flees|fleeing|fled)\b/i,
  fly: /\b(fly|flies|flying|flew|flown)\b/i,
  forget: /\b(forget|forgets|forgetting|forgot|forgotten)\b/i,
  forgive: /\b(forgive|forgives|forgiving|forgave|forgiven)\b/i,
  freeze: /\b(freeze|freezes|freezing|froze|frozen)\b/i,
  get: /\b(get|gets|getting|got|gotten)\b/i,
  give: /\b(give|gives|giving|gave|given)\b/i,
  go: /\b(go|goes|going|went|gone)\b/i,
  grow: /\b(grow|grows|growing|grew|grown)\b/i,
  hang: /\b(hang|hangs|hanging|hung)\b/i,
  have: /\b(have|has|having|had)\b/i,
  hear: /\b(hear|hears|hearing|heard)\b/i,
  hide: /\b(hide|hides|hiding|hid|hidden)\b/i,
  hold: /\b(hold|holds|holding|held)\b/i,
  keep: /\b(keep|keeps|keeping|kept)\b/i,
  know: /\b(know|knows|knowing|knew|known)\b/i,
  lay: /\b(lay|lays|laying|laid)\b/i,
  lead: /\b(lead|leads|leading|led)\b/i,
  leave: /\b(leave|leaves|leaving|left)\b/i,
  lend: /\b(lend|lends|lending|lent)\b/i,
  lie: /\b(lie|lies|lying|lay|lain)\b/i,
  lose: /\b(lose|loses|losing|lost)\b/i,
  make: /\b(make|makes|making|made)\b/i,
  mean: /\b(mean|means|meaning|meant)\b/i,
  meet: /\b(meet|meets|meeting|met)\b/i,
  pay: /\b(pay|pays|paying|paid)\b/i,
  ride: /\b(ride|rides|riding|rode|ridden)\b/i,
  ring: /\b(ring|rings|ringing|rang|rung)\b/i,
  rise: /\b(rise|risen|rises|rising|rose)\b/i,
  run: /\b(run|runs|running|ran)\b/i,
  say: /\b(say|says|saying|said)\b/i,
  see: /\b(see|sees|seeing|saw|seen)\b/i,
  sell: /\b(sell|sells|selling|sold)\b/i,
  send: /\b(send|sends|sending|sent)\b/i,
  shake: /\b(shake|shakes|shaking|shook|shaken)\b/i,
  shine: /\b(shine|shines|shining|shone)\b/i,
  shoot: /\b(shoot|shoots|shooting|shot)\b/i,
  show: /\b(show|shows|showing|showed|shown)\b/i,
  sing: /\b(sing|sings|singing|sang|sung)\b/i,
  sink: /\b(sink|sinks|sinking|sank|sunk)\b/i,
  sit: /\b(sit|sits|sitting|sat)\b/i,
  sleep: /\b(sleep|sleeps|sleeping|slept)\b/i,
  speak: /\b(speak|speaks|speaking|spoke|spoken)\b/i,
  spend: /\b(spend|spends|spending|spent)\b/i,
  spring: /\b(spring|springs|springing|sprang|sprung)\b/i,
  stand: /\b(stand|stands|standing|stood)\b/i,
  steal: /\b(steal|steals|stealing|stole|stolen)\b/i,
  stick: /\b(stick|sticks|sticking|stuck)\b/i,
  strike: /\b(strike|strikes|striking|struck)\b/i,
  swear: /\b(swear|swears|swearing|swore|sworn)\b/i,
  sweep: /\b(sweep|sweeps|sweeping|swept)\b/i,
  swim: /\b(swim|swims|swimming|swam|swum)\b/i,
  take: /\b(take|takes|taking|took|taken)\b/i,
  teach: /\b(teach|teaches|teaching|taught)\b/i,
  tear: /\b(tear|tears|tearing|tore|torn)\b/i,
  tell: /\b(tell|tells|telling|told)\b/i,
  think: /\b(think|thinks|thinking|thought)\b/i,
  throw: /\b(throw|throws|throwing|threw|thrown)\b/i,
  understand: /\b(understand|understands|understanding|understood)\b/i,
  wake: /\b(wake|wakes|waking|woke|woken)\b/i,
  wear: /\b(wear|wears|wearing|wore|worn)\b/i,
  weep: /\b(weep|weeps|weeping|wept)\b/i,
  win: /\b(win|wins|winning|won)\b/i,
  wind: /\b(wind|winds|winding|wound)\b/i,
  write: /\b(write|writes|writing|wrote|written)\b/i
};

export function containsHeadword(text, word, id = '', isCollocation = false) {
  const s = String(text || '');
  const wRaw = String(word || '').trim();
  if (!s || !wRaw) return false;

  if (id === 'emphatic-do' || /^emphatic\s+do\b/i.test(wRaw)) {
    return /\b(do|does|did)\b/i.test(s);
  }

  // Handle comparison entries "X vs Y" or "X / Y"
  if (/\s+(vs\.?|\/)\s+/i.test(wRaw)) {
    const parts = wRaw.split(/\s+(?:vs\.?|\/)\s+/i).map((p) => p.trim()).filter(Boolean);
    return parts.some((part) => containsHeadword(s, part, '', isCollocation));
  }

  const wl = wRaw.toLowerCase().replace(/^the\s+/i, '').trim();
  const tokens = wl.split(/[\s-]+/).filter(Boolean);
  const primaryToken = tokens[0] || '';
  if (!primaryToken) return false;

  // For multi-word idioms like "get butterflies", check if any content token >= 5 chars appears
  if (isCollocation && tokens.length >= 2) {
    for (const t of tokens) {
      if (t.length >= 5 && new RegExp(`\\b${escapeRegExp(t.slice(0, 5))}`, 'i').test(s)) {
        return true;
      }
    }
  }

  // Standard orthographic / morphological variants
  if (primaryToken === 'analyse' || primaryToken === 'analyze') {
    return /\banaly[sz]/i.test(s);
  }
  if (primaryToken === 'enquire' || primaryToken === 'inquire') {
    return /\b[ei]nquir/i.test(s);
  }
  if (primaryToken === 'favorable' || primaryToken === 'favourable') {
    return /\bfavou?rab/i.test(s);
  }
  if (primaryToken === 'fiber' || primaryToken === 'fibre') {
    return /\bfib(er|re)/i.test(s);
  }
  if (primaryToken === 'vary') {
    return /\bvar(y|ie[ds]|ious|iety|ying)\b/i.test(s);
  }
  if (primaryToken === 'judgement' || primaryToken === 'judgment') {
    return /\bjudg(e)?ment/i.test(s);
  }
  if (primaryToken === 'pore') {
    return /\bpor(e|es|ed|ing)\b/i.test(s);
  }
  if (primaryToken === 'identical') {
    return /\bidentical/i.test(s);
  }

  if (BASE_IRREGULAR_VERB_FORMS[primaryToken] && BASE_IRREGULAR_VERB_FORMS[primaryToken].test(s)) {
    return true;
  }

  // Root stem matching (WP2.2: min(len, 5) for collocations/derivations; for examples, len > 4 ? len - 1 : len)
  const stem = isCollocation
    ? primaryToken.slice(0, Math.min(primaryToken.length, 5))
    : primaryToken.length > 4
    ? primaryToken.slice(0, -1)
    : primaryToken;

  if (new RegExp(`\\b${escapeRegExp(stem)}`, 'i').test(s)) {
    return true;
  }

  // Silent-e drop on words ending in 'e' (e.g. wave -> waving, make -> making, abate -> abating, viable -> viability)
  if (primaryToken.length >= 4 && primaryToken.endsWith('e')) {
    const eStem = primaryToken.slice(0, -1);
    if (eStem.length >= 3 && new RegExp(`\\b${escapeRegExp(eStem)}(e|es|ed|ing|er|ers|ion|able|ability|ibility|ility)\\b`, 'i').test(s)) {
      return true;
    }
  }

  // -ed / -ing inflected headword matching base verb in collocations (e.g. ruined -> ruin a surprise)
  if (isCollocation && primaryToken.length >= 5 && primaryToken.endsWith('ed')) {
    const baseStem = primaryToken.slice(0, -2);
    if (baseStem.length >= 4 && new RegExp(`\\b${escapeRegExp(baseStem)}`, 'i').test(s)) {
      return true;
    }
  }

  // If ends in 'y' (length >= 4), also check 'i' stem (e.g. happy -> happier, deny -> denied)
  if (primaryToken.length >= 4 && primaryToken.endsWith('y')) {
    const yStem = primaryToken.slice(0, -1) + 'i';
    if (new RegExp(`\\b${escapeRegExp(yStem)}`, 'i').test(s)) {
      return true;
    }
  }
  return false;
}

// 1. Detector NGHIA-POS
export function detectNghiaPos(record) {
  const pos = String(record.pos || '').toLowerCase().trim();
  const mRaw = String(record.meaning || '').trim();
  const mClean = mRaw.replace(/^\([^)]*\)\s*/, '').trim();
  const mFirst = mClean.split(/[;,.]/)[0].trim().toLowerCase();

  const nounPrefixRx =
    /^(sự|cái|nguồn|người|việc|chế độ|hiện tượng|quá trình|tình trạng|khả năng|chất|vật|loài|cây|hoa|quả|hạt|bệnh|máy|nơi|điềm|ánh sáng|bóng tối|ngọn lửa|tiếng|lời|bài|cuộc|mối|niềm|nỗi|cơn|trận|đám|nhóm|tầng lớp|giai cấp|hội đồng|ủy ban|cơ quan|tổ chức|hệ thống|phương pháp|kỹ thuật|nguyên tắc|quy tắc|luật|đạo luật|hợp đồng|văn bản|tài liệu|hồ sơ|báo cáo|sách|báo|tạp chí|thư|điện|mạng|đường|cầu|nhà|phòng|trường|viện|bệnh viện|cửa hàng|chợ|ngân hàng|công ty|xí nghiệp|nhà máy)\b/i;
  const verbPrefixRx =
    /^(làm cho|khiến cho|trở nên|biến thành|thực hiện|tiến hành|bắt đầu|kết thúc|tiếp tục|ngừng|dừng|chạy|đi|đến|về|ra|vào|lên|xuống|bay|bơi|nhảy|ăn|uống|ngủ|nghỉ|nói|viết|đọc|nghe|nhìn|thấy|biết|hiểu|nghĩ|nhớ|quên|yêu|ghét|sợ|vui|buồn|cười|khóc|đánh|đập|cắt|chặt|đốt|phá|xây|dựng|mua|bán|cho|tặng|nhận|lấy|giữ|bỏ|ném|kéo|đẩy|mở|đóng)\b/i;
  const adjPrefixRx =
    /^(có tính|thuộc về|mang tính|đầy|giàu|nghèo|cao|thấp|dài|ngắn|rộng|hẹp|lớn|nhỏ|to|bé|nhanh|chậm|mạnh|yếu|cứng|mềm|nóng|lạnh|ấm|mát|sáng|tối|trong|đục|sạch|bẩn|đẹp|xấu|tốt|kém|đúng|sai|thật|giả|mới|cũ|trẻ|già|khỏe|ốm|ẩn|hiện|lặng lẽ|ồn ào|què|khập khiễng)\b/i;

  if ((pos === 'verb' || pos === 'adj' || pos === 'adv') && nounPrefixRx.test(mFirst)) {
    return {
      mismatch: true,
      type: `${pos}->noun_meaning`,
      reason: `pos="${pos}" nhưng nghĩa bắt đầu bằng dấu hiệu danh từ ("${mFirst}")`
    };
  }
  if (
    pos === 'adv' &&
    !/một cách|tận|ở giữa|vây quanh|xung quanh|ngay|chính|khá|rất|hơi|quá|lắm|thường|luôn|đã|đang|sẽ/i.test(mClean)
  ) {
    if (nounPrefixRx.test(mFirst) || verbPrefixRx.test(mFirst) || adjPrefixRx.test(mFirst)) {
      return {
        mismatch: true,
        type: `adv->non_adv_meaning`,
        reason: `pos="adv" nhưng nghĩa là "${mFirst}"`
      };
    }
  }
  if (pos === 'noun' && (verbPrefixRx.test(mFirst) || adjPrefixRx.test(mFirst) || /^một cách\b/i.test(mFirst))) {
    return {
      mismatch: true,
      type: `noun->verb_or_adj_meaning`,
      reason: `pos="noun" nhưng nghĩa bắt đầu bằng "${mFirst}"`
    };
  }
  return { mismatch: false };
}

// 2. Detector POS-SLOT (on non-empty exampleEn / collocations)
export function detectPosSlot(record) {
  const w = String(record.word || '').trim();
  const wl = w.toLowerCase();
  const pos = String(record.pos || '').toLowerCase().trim();
  const exEn = String(record.exampleEn || '').trim();
  const colls = Array.isArray(record.collocations) ? record.collocations : [];
  const nghiaPos = detectNghiaPos(record);
  const issues = [];

  if (exEn) {
    const advPredRx = new RegExp(
      `\\b(handled the assignment|completed the inspection|conducted the interview|organized the ceremony|managed the transition|delivered the keynote|resolved the disagreement|executed the maneuver|coordinated the operation|reviewed the manuscript|negotiated the settlement|operated the machinery|answered the inquiry|prepared the documentation|guided the expedition|supervised the construction)\\s+${escapeRegExp(w)}\\b`,
      'i'
    );
    if (advPredRx.test(exEn) && (!wl.endsWith('ly') || nghiaPos.mismatch)) {
      issues.push(`adv_slot_after_object: "${exEn}"`);
    }

    const toVerbRx = new RegExp(
      `\\b(decided|agreed|managed|prepared|offered|promised|chose|strove|endeavored|proceeded|volunteered|opted|learned|helped|sought|intended|wished|preferred|determined|resolved|refuse|decide|agree|manage|struggle|hesitate|prepare|begin|start|cease|threaten|promise|offer|volunteer|intend|expect|hope|wish|prefer|choose|opt|dare|learn)\\s+to\\s+${escapeRegExp(w)}\\b`,
      'i'
    );
    if (
      toVerbRx.test(exEn) &&
      (nghiaPos.mismatch ||
        (pos !== 'verb' && pos !== 'idiom' && pos !== 'phrase') ||
        /^(omen|deliberation|compliance|aristocracy|concurrence|employee|light|flame|lame|flicker)$/i.test(w))
    ) {
      issues.push(`infinitive_to_slot_with_non_verb: "${exEn}"`);
    }

    const adjPredRx = new RegExp(
      `\\b(remained remarkably|proved exceptionally|appeared genuinely|became increasingly|stayed consistently|seemed surprisingly|felt deeply|looked distinctly|turned noticeably|grew steadily|stood firmly|acted remarkably|proved undeniably|remained fundamentally|appeared unusually|stayed thoroughly)\\s+${escapeRegExp(w)}\\b`,
      'i'
    );
    if (adjPredRx.test(exEn)) {
      issues.push(`copula_adv_adj_slot: "${exEn}"`);
    }
  }

  for (const c of colls) {
    const cEn = String(c).replace(/\s*\([^)]+\)\s*$/, '').trim();
    const toCollRx = new RegExp(
      `^(refuse|decide|agree|manage|struggle|hesitate|prepare|begin|start|cease|threaten|promise|offer|volunteer|intend|expect|hope|wish|prefer|choose|opt|dare|learn|forced|obliged|required|allowed|permitted|authorized|encouraged|inspired|motivated|determined|eager|reluctant|willing|unwilling|ready|able|unable|likely|unlikely|effort|attempt|decision|desire|tendency|capacity|opportunity|chance|right|freedom|duty|responsibility|obligation|permission|authority|power|way|method|time|place|reason|incentive|pressure|need|urge|impulse|invitation|order|request|proposal)\\s+to\\s+${escapeRegExp(w)}\\b`,
      'i'
    );
    if (
      toCollRx.test(cEn) &&
      nghiaPos.mismatch &&
      /^(omen|deliberation|compliance|aristocracy|concurrence|employee|light|flame|lame|flicker)$/i.test(w)
    ) {
      issues.push(`collocation_to_verb_slot_on_noun: "${c}"`);
    }
  }

  return { mismatch: issues.length > 0, issues };
}

// 3. Detector VI-VO-NGHIA ("một cách" + danh từ)
export function detectViVoNghia(record) {
  const exVi = String(record.exampleVi || '').trim();
  const colls = Array.isArray(record.collocations) ? record.collocations : [];
  const nghiaPos = detectNghiaPos(record);
  const issues = [];

  const motCachNounRx =
    /một cách\s+(ánh sáng|bóng tối|sự|cái|nguồn|người|việc|chế độ|hiện tượng|quá trình|tình trạng|khả năng|chất|vật|loài|cây|bệnh|máy|nơi|điềm|lửa|nước|đất|đá|sắt|vàng|bạc|tiền|nhà|cửa|đường|xe|tàu|thuyền)(?=\s|[.,;!?)]|$)/i;

  if (exVi) {
    if (motCachNounRx.test(exVi)) {
      issues.push(`exampleVi_mot_cach_noun: "${exVi}"`);
    } else if (/một cách\s+/i.test(exVi) && record.pos === 'adv' && nghiaPos.mismatch) {
      issues.push(`exampleVi_adv_slot_with_non_adv_meaning: "${exVi}"`);
    }
  }

  for (const c of colls) {
    if (motCachNounRx.test(c)) {
      issues.push(`coll_mot_cach_noun: "${c}"`);
    } else if (nghiaPos.mismatch && record.pos === 'verb' && /một cách/i.test(c)) {
      issues.push(`coll_verb_frame_with_noun_meaning: "${c}"`);
    }
  }

  return { mismatch: issues.length > 0, issues };
}

// 4. Detector SPACE-PUNCT
export function detectSpacePunct(record) {
  const exEn = String(record.exampleEn || '').trim();
  const exVi = String(record.exampleVi || '').trim();
  const issues = [];
  if (exEn && /\s+[,.;!?]/.test(exEn)) {
    issues.push(`exampleEn_space_before_punct: "${exEn}"`);
  }
  if (exVi && /\s+[,.;!?]/.test(exVi)) {
    issues.push(`exampleVi_space_before_punct: "${exVi}"`);
  }
  return { mismatch: issues.length > 0, issues };
}

// 5. Detector VI_DOUBLE_TRANSLATION & VI_LOWERCASE_START
export function detectViFormatIssues(record) {
  const exVi = String(record.exampleVi || '').trim();
  if (!exVi) return { doubleTranslation: false, lowercaseStart: false, issues: [] };
  const issues = [];
  let doubleTranslation = false;
  let lowercaseStart = false;

  const firstLetterMatch = exVi.match(/^["'“”‘’(\s]*([a-zA-ZÀ-ỹ])/);
  if (firstLetterMatch) {
    const ch = firstLetterMatch[1];
    if (ch === ch.toLowerCase() && ch !== ch.toUpperCase()) {
      lowercaseStart = true;
      issues.push(`vi_lowercase_start: "${exVi}"`);
    }
  }

  if (/\?,\s*[^?]+\?\.?$/.test(exVi) || /!,\s*[^!]+!\.?$/.test(exVi) || /\.,\s+.+/.test(exVi)) {
    doubleTranslation = true;
    issues.push(`vi_double_translation: "${exVi}"`);
  }

  return {
    doubleTranslation,
    lowercaseStart,
    mismatch: doubleTranslation || lowercaseStart,
    issues
  };
}

// 6. Detector MEANING-STUB (for THIẾU NGHĨA classification)
export function detectMeaningStub(record) {
  const colls = Array.isArray(record.collocations) ? record.collocations : [];
  const mRaw = String(record.meaning || '').trim();
  const mFirst = mRaw
    .replace(/\([^)]*\)/g, '')
    .split(/[;,]/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const issues = [];

  for (const c of colls) {
    const match = String(c).match(/\((.+)\)\s*$/);
    if (!match) {
      issues.push(`missing_vi_gloss: "${c}"`);
      continue;
    }
    const gloss = match[1].trim();
    const glossWords = gloss.split(/\s+/).filter(Boolean);
    if (glossWords.length <= 1) {
      issues.push(`single_word_gloss: "${c}"`);
    } else if (mFirst.includes(gloss.toLowerCase())) {
      issues.push(`gloss_equals_headword_meaning: "${c}"`);
    }
  }

  return { mismatch: issues.length > 0, issues };
}

// Mechanical normalization for candidate examples (only fix formal punctuation/case/double-translation, never invent text)
export function normalizeExampleMechanically(enRaw, viRaw) {
  if (!enRaw || !viRaw) return { en: '', vi: '' };
  let en = cleanText(enRaw)
    .replace(/\s+'(s|re|ve|ll|d|m)\b/gi, "'$1")
    .replace(/\bn\s+'t\b/gi, "n't")
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/([,.;!?])([A-Za-z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();

  let vi = cleanText(viRaw)
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  if (/\?,\s*[^?]+\?\.?$/.test(vi)) {
    vi = vi.split(/\?,\s*/)[0].trim() + '?';
  } else if (/!,\s*[^!]+!\.?$/.test(vi)) {
    vi = vi.split(/!,\s*/)[0].trim() + '!';
  } else if (/\.,\s+/.test(vi)) {
    vi = vi.split(/\.,\s+/)[0].trim() + '.';
  }

  vi = vi.replace(/\?\.$/, '?').replace(/!\.$/, '!');

  if (vi && !/[.!?]["”']?$/.test(vi)) {
    const enEnd = en.endsWith('?') ? '?' : en.endsWith('!') ? '!' : '.';
    vi += enEnd;
  }

  vi = vi.replace(/^([\"'“”‘’(\s]*)([a-zA-ZÀ-ỹ])/, (_, prefix, ch) => prefix + ch.toUpperCase());

  return { en, vi };
}

/**
 * Validate a single example pair.
 * Requirement 2 (R2):
 * - Length 8-30 words applies ONLY to newly AI-written content (options.isExistingSource === false).
 * - Existing sentences from dictionary/curated sources (options.isExistingSource !== false) only require:
 *   (a) >= 4 words, (b) Subject + finite Verb (not a fragment), (c) contains headword.
 */
export function validateExamplePairForRecord(en, vi, record, options = { isExistingSource: true }) {
  if (!en && !vi) return []; // Empty is allowed in post-rollback!
  const errors = [];
  const isExistingSource = options?.isExistingSource !== false;

  if (!en || !vi) {
    errors.push('EX_INCOMPLETE_PAIR');
    return errors;
  }

  // EX1: contains headword (or stem / standard variant)
  if (!containsHeadword(en, record.word, record.id)) {
    errors.push('EX1_MISSING_HEADWORD');
  }

  // EX2: word count & Subject + Verb check
  const words = en.split(/\s+/).filter(Boolean);
  if (isExistingSource) {
    if (words.length < 4) {
      errors.push('EX2_TOO_SHORT_LT4');
    }
  } else {
    if (words.length < 8 || words.length > 30) {
      errors.push('EX2_LENGTH_OUT_OF_RANGE_AI_8_30');
    }
  }

  if (isFragmentSentence(en, [])) {
    errors.push('EX2_MISSING_SUBJECT_OR_VERB');
  }

  if (!/^[A-Z"“']/.test(en) || !/[.!?]["”']?$/.test(en)) {
    errors.push('EX2_PUNCT_OR_CASE');
  }
  if (/\s+[,.;!?]/.test(en) || /\s+[,.;!?]/.test(vi)) {
    errors.push('SPACE_PUNCT');
  }

  // EX3: VI natural, no untranslated topic, no lowercase start, no double translation
  if (/\b(environment|education|technology|health|work|economy|society|culture|science|government|media|crime|law|transport|urbanization|globalization)\b/i.test(vi)) {
    errors.push('EX3_UNTRANSLATED_TOPIC_VI');
  }
  if (/\[(IELTS|Pearson|Oxford|AWL)/i.test(vi)) {
    errors.push('EX3_LEAKED_TAG_VI');
  }
  const viFmt = detectViFormatIssues({ exampleVi: vi });
  if (viFmt.lowercaseStart) errors.push('VI_LOWERCASE_START');
  if (viFmt.doubleTranslation) errors.push('VI_DOUBLE_TRANSLATION');

  // EX5: No combinatoric script template or old S3/Seed template
  if (
    PHASE6_PREDICATE_PATTERNS.some((rx) => rx.test(en)) ||
    OLD_TEMPLATE_SENTENCE_PATTERNS.some((rx) => rx.test(en) || rx.test(vi))
  ) {
    errors.push('EX5_TEMPLATE_SENTENCE');
  }

  // POS-SLOT & VI-VO-NGHIA on this example
  const tempRec = { ...record, exampleEn: en, exampleVi: vi, collocations: [] };
  if (detectPosSlot(tempRec).mismatch) errors.push('POS_SLOT');
  if (detectViVoNghia(tempRec).mismatch) errors.push('VI_VO_NGHIA');

  // Also ensure runtime sanitizeExamples does not reject it
  const sanitized = sanitizeExamples([{ en, vi }], record.word, []);
  if (sanitized.length === 0 || !sanitized[0].en || !sanitized[0].vi) {
    errors.push('SANITIZER_REJECTED');
  }

  return Array.from(new Set(errors));
}

export function getSentenceSkeleton(en, word) {
  const w = String(word || '').trim();
  const primary = w.split(/[\s-]+/).filter(Boolean)[0] || '';
  const stem = primary.length > 4 ? primary.slice(0, -1) : primary;
  let s = String(en || '').toLowerCase();
  if (stem) {
    s = s.replace(new RegExp(`\\b${escapeRegExp(stem)}[a-z]*\\b`, 'gi'), '{W}');
  }
  return s.replace(/[^a-z0-9{}\s]/g, '').replace(/\s+/g, ' ').trim();
}

export function getCollocationFrame(cRaw, word) {
  const w = String(word || '').trim();
  const primary = w.split(/[\s-]+/).filter(Boolean)[0] || '';
  const stem = primary.length > 4 ? primary.slice(0, -1) : primary;
  let cEn = String(cRaw || '').replace(/\s*\([^)]+\)\s*$/, '').trim().toLowerCase();
  if (stem) {
    cEn = cEn.replace(new RegExp(`\\b${escapeRegExp(stem)}[a-z]*\\b`, 'gi'), '{W}');
  }
  return cEn.replace(/\s+/g, ' ').trim();
}

export function analyzeDatabaseClusters(records) {
  const collocationRejectedFrames = new Set();
  const a2Path = path.resolve(process.cwd(), 'reports/a2-collocation-rejections.jsonl');
  if (fs.existsSync(a2Path)) {
    const lines = fs.readFileSync(a2Path, 'utf8').split('\n').filter(Boolean);
    for (const line of lines) {
      try {
        const obj = JSON.parse(line);
        const w = String(obj.word || '').toLowerCase().trim();
        const raw = String(obj.raw || '').trim();
        const cEn = raw.replace(/\s*\(.+\)\s*$/, '').trim().toLowerCase();
        if (w && cEn) {
          collocationRejectedFrames.add(`${w}::${cEn}`);
          collocationRejectedFrames.add(`${w}::${raw.toLowerCase()}`);
        }
      } catch {
        // ignore malformed line
      }
    }
  }

  const sentSkelMap = new Map();
  for (const r of records) {
    const w = String(r.word || '').trim().toLowerCase();
    if (!w) continue;
    if (r.exampleEn) {
      const skel = getSentenceSkeleton(r.exampleEn, w);
      if (skel && skel.length >= 6) {
        if (!sentSkelMap.has(skel)) sentSkelMap.set(skel, new Set());
        sentSkelMap.get(skel).add(w);
      }
    }
  }

  const sentenceRejectedSkeletons = new Set();
  for (const [skel, wordsSet] of sentSkelMap.entries()) {
    if (wordsSet.size >= 5) {
      sentenceRejectedSkeletons.add(skel);
    }
  }

  return { collocationRejectedFrames, sentenceRejectedSkeletons };
}

/**
  * Requirement 1 (R2): Separate "SAI" (Wrong/Fake -> Drop) from "THIẾU NGHĨA" (Missing/Stub Gloss -> Keep English phrase + Queue to data/_gloss_queue.json).
  */
export function classifySingleCollocation(cRaw, record, collRejSet = new Set(), siblingRepeatedGlosses = new Set()) {
  const cStr = cleanText(cRaw);
  if (!cStr) {
    return { status: 'SAI', saiErrors: ['CO_EMPTY'], thieuNghiaReasons: [], cleanEn: '', finalPhrase: '' };
  }

  const w = String(record.word || '').trim();
  const wl = w.toLowerCase();
  // Strip only a Vietnamese trailing parenthetical gloss (supports nested parens like "(việc làm bấp bênh (thiếu bảo hiểm))")
  const trailingMatch = cStr.match(/\(([^()]*(?:\([^()]*\)[^()]*)*)\)\s*$/);
  const hasViOrStubTrailing =
    trailingMatch &&
    (/[À-ỹ]/i.test(trailingMatch[1]) ||
      !/^(with|into|to|of|for|on|in|at|by|from|up|down|out|off|over|under|about|give,\s*have|head)$/i.test(
        trailingMatch[1].trim()
      ));
  const cEn = hasViOrStubTrailing ? cStr.replace(/\s*\([^()]*(?:\([^()]*\)[^()]*)*\)\s*$/, '').trim() : cStr;
  const cEnLower = cEn.toLowerCase();
  const frame = getCollocationFrame(cStr, w);

  const saiErrors = [];
  const thieuNghiaReasons = [];

  // 1. Check A2 rejection list
  if (
    collRejSet.has(`${wl}::${cEnLower}`) ||
    collRejSet.has(`${wl}::${cStr.toLowerCase()}`) ||
    collRejSet.has(frame)
  ) {
    saiErrors.push('CO3_REJECTED_BY_A2');
  }

  // 2. CO1: contains headword (with morphological stem / idiom support)
  if (!containsHeadword(cEn, record.word, record.id, true)) {
    saiErrors.push('CO1_MISSING_HEADWORD');
  }
  if (cEnLower === wl) {
    saiErrors.push('CO1_EQUALS_HEADWORD');
  }

  // 3. CO3: Generic fake template frame (tested on skeleton frame where headword is {W}, plus Phase 6 weak/low/rising {W} with Phase 6 gloss)
  if (
    FAKE_COLLOCATION_SKELETON_RX.test(frame) ||
    (/^(weak|low|rising)\s+\{W\}$/i.test(frame) && /\(sự\s+.+\s+(yếu ớt|thấp|gia tăng)\)/i.test(cStr))
  ) {
    saiErrors.push('CO3_GENERIC_TEMPLATE_FRAME');
  }

  // 4. POS-SLOT & VI-VO-NGHIA
  const tempRec = { ...record, exampleEn: '', exampleVi: '', collocations: [cStr] };
  if (detectPosSlot(tempRec).mismatch) saiErrors.push('POS_SLOT');
  if (detectViVoNghia(tempRec).mismatch) saiErrors.push('VI_VO_NGHIA');

  // 5. Runtime sanitizer check on English phrase
  if (sanitizeCollocations([cEn], record.word).length === 0) {
    saiErrors.push('SANITIZER_REJECTED');
  }

  if (saiErrors.length > 0) {
    return {
      status: 'SAI',
      saiErrors: Array.from(new Set(saiErrors)),
      thieuNghiaReasons: [],
      cleanEn: cEn,
      finalPhrase: ''
    };
  }

  // 6. Now check THIẾU NGHĨA (CO2 & MEANING-STUB)
  const m = hasViOrStubTrailing ? trailingMatch : null;
  if (!m) {
    thieuNghiaReasons.push('CO2_MISSING_VI_TRANSLATION');
  } else {
    const gloss = m[1].trim();
    const glossLower = gloss.toLowerCase();
    const glossWords = gloss.split(/\s+/).filter(Boolean);
    const mFirst = String(record.meaning || '')
      .replace(/\([^)]*\)/g, '')
      .split(/[;,]/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const isCompoundSingleWordGloss =
      glossWords.length === 2 &&
      (siblingRepeatedGlosses.has(glossLower) ||
        /^(liên tục|kiên trì|bền bỉ|rõ ràng|cẩn thận|hoàn toàn|thường xuyên|tự nhiên|đặc biệt|quan trọng|nghiêm trọng|chính xác|phổ biến|tuyệt đối|tương đối|chính thức|tạm thời|vĩnh viễn)$/i.test(
          gloss
        ));

    if (glossWords.length < 2 || isCompoundSingleWordGloss) {
      thieuNghiaReasons.push('CO2_SINGLE_WORD_GLOSS');
    } else if (mFirst.includes(glossLower)) {
      thieuNghiaReasons.push('MEANING_STUB_EQUALS_HEADWORD');
    }
  }

  if (thieuNghiaReasons.length > 0) {
    // Keep clean English phrase (strip stub gloss), queue for Phase 4 translation
    return {
      status: 'THIEU_NGHIA',
      saiErrors: [],
      thieuNghiaReasons,
      cleanEn: cEn,
      finalPhrase: cEn
    };
  }

  return {
    status: 'VALID_FULL',
    saiErrors: [],
    thieuNghiaReasons: [],
    cleanEn: cEn,
    finalPhrase: cStr
  };
}

export function validateSingleCollocation(
  cRaw,
  record,
  collRejSet = new Set(),
  options = { allowQueuedCleanEn: false }
) {
  const res = classifySingleCollocation(cRaw, record, collRejSet);
  if (res.status === 'SAI') {
    return res.saiErrors;
  }
  if (res.status === 'THIEU_NGHIA') {
    if (options?.allowQueuedCleanEn && cRaw.trim() === res.cleanEn) {
      return [];
    }
    return res.thieuNghiaReasons;
  }
  return [];
}

// Run Fixture Verification
export function runFixtureTests() {
  const mustFailFixtures = [
    {
      name: 'aristocracy (Phase 6 combinatoric sentence & danger/benefit/value collocation)',
      record: {
        word: 'aristocracy',
        pos: 'noun',
        meaning: 'Tầng lớp quý tộc, giới quý tộc',
        exampleEn: 'Civil planners decisively resolved the danger of aristocracy in workshops to prevent market manipulation.',
        exampleVi: 'Các nhà quy hoạch dân dụng đã giải quyết dứt khoát sự nguy hiểm của tầng lớp quý tộc tại phân xưởng nhằm ngăn chặn hành vi thao túng thị trường.',
        collocations: ['danger of aristocracy (sự nguy hiểm của tầng lớp quý tộc)']
      }
    },
    {
      name: 'addle (Phase 6 stayed thoroughly addle)',
      record: {
        word: 'addle',
        pos: 'adj',
        meaning: 'Lẫn, quẫn, rối trí',
        exampleEn: 'Heritage conservators stayed thoroughly addle in emergencies following parliamentary debates.',
        exampleVi: 'Các chuyên gia bảo tồn di sản vẫn hoàn toàn lẫn trong tình huống khẩn sau các cuộc tranh luận tại nghị viện.',
        collocations: []
      }
    },
    {
      name: 'deliberation (Phase 6 documented the deliberation at sea)',
      record: {
        word: 'deliberation',
        pos: 'noun',
        meaning: 'Sự suy nghĩ cân nhắc kỹ',
        exampleEn: 'Gallery directors carefully documented the deliberation at sea to resolve technical bottlenecks.',
        exampleVi: 'Các giám đốc phòng trưng bày đã ghi chép cẩn thận về hành động thận trọng trên biển để giải quyết các điểm nghẽn kỹ thuật.',
        collocations: []
      }
    },
    {
      name: 'compliance (Phase 6 weak/low/rising compliance & lowercase VI)',
      record: {
        word: 'compliance',
        pos: 'noun',
        meaning: 'sự bằng lòng, sự tuân thủ',
        exampleEn: 'It was done in compliance with your wish.',
        exampleVi: 'việc đó đã làm đúng theo ý muốn của anh.',
        collocations: ['weak compliance (sự bằng lòng yếu ớt)']
      }
    },
    {
      name: 'constant (unfixed SPACE_PUNCT and unstripped 1-word gloss "(Liên tục)")',
      record: {
        word: 'constant',
        pos: 'adj',
        meaning: 'bền lòng, kiên trì; liên tục',
        exampleEn: 'Now , most of us work in open plan offices , without walls , where we are subject to the constant noise and gaze of our coworkers .',
        exampleVi: 'Hầu hết chúng ta làm việc trong những văn phòng mở , không có những bức tường .',
        collocations: ['constant rain (Liên tục)']
      }
    },
    {
      name: 'omen (Phase 6 preferred to omen & opt to omen successfully)',
      record: {
        word: 'omen',
        pos: 'verb',
        meaning: 'điềm; báo hiệu',
        exampleEn: 'Airline captains preferred to omen pending cases after lengthy negotiations.',
        exampleVi: 'Các cơ trưởng hàng không đã ưu tiên điềm đối với các hồ sơ tồn đọng sau những cuộc đàm phán kéo dài.',
        collocations: ['opt to omen successfully (chọn cách điềm một cách thành công)']
      }
    },
    {
      name: 'light (Phase 6 operated the machinery light / một cách ánh sáng)',
      record: {
        word: 'light',
        pos: 'adv',
        meaning: 'Ánh sáng, nguồn ánh sáng; mặt trời',
        exampleEn: 'Labor mediators operated the machinery light during trials under safety mandates.',
        exampleVi: 'Các hòa giải viên lao động đã vận hành máy móc một cách ánh sáng qua đợt thử nghiệm theo các quy định bắt buộc về an toàn.',
        collocations: ['listen light (lắng nghe ánh sáng)']
      }
    },
    {
      name: 'employee (Phase 6 improve widespread employee & old marked employee)',
      record: {
        word: 'employee',
        pos: 'noun',
        meaning: 'người làm, người làm công',
        exampleEn: 'Classical pianists independently verified the improve widespread employee for residents throughout winter months.',
        exampleVi: 'Các nghệ sĩ dương cầm cổ điển đã kiểm chứng độc lập cải thiện người làm rộng rãi đối với cư dân.',
        collocations: ['significant employee', 'marked employee (sự người làm rõ rệt)']
      }
    },
    {
      name: 'blame (unfixed double translation)',
      record: {
        word: 'blame',
        pos: 'noun',
        meaning: 'sự khiển trách; lỗi; trách nhiệm',
        exampleEn: 'Where does the blame lie for this failure?',
        exampleVi: 'ai chịu trách nhiệm về sự thất bại này?, trách nhiệm về sự thất bại này là ở đâu?.',
        collocations: []
      }
    },
    {
      name: 'Old Seed Template (Policymakers and educators must collaborate...)',
      record: {
        word: 'algorithmic',
        pos: 'adj',
        meaning: 'thuộc về thuật toán',
        exampleEn: 'Policymakers and educators must collaborate closely to leverage algorithmic in a rapidly changing world.',
        exampleVi: 'Các nhà hoạch định chính sách và nhà giáo dục phải hợp tác chặt chẽ.',
        collocations: []
      }
    }
  ];

  const mustPassFixtures = [
    {
      name: 'attentive (curated override example & collocations)',
      record: {
        word: 'attentive',
        pos: 'adj',
        meaning: 'chăm chú; chú ý, lưu tâm',
        exampleEn: "Good medical practitioners remain deeply attentive to subtle changes in a patient's physical symptoms.",
        exampleVi: 'Những y bác sĩ giỏi luôn hết sức lưu tâm và chú ý đến những thay đổi nhỏ nhất trong triệu chứng thể chất của bệnh nhân.',
        collocations: [
          'attentive audience (khán giả chăm chú lắng nghe)',
          'attentive to customer needs (chu đáo với nhu cầu khách hàng)'
        ]
      }
    },
    {
      name: 'amid (curated override example)',
      record: {
        word: 'amid',
        pos: 'prep',
        meaning: 'ở giữa, giữa lúc, trong bối cảnh',
        exampleEn: 'The central bank announced an emergency liquidity package amid growing fears of a credit crunch.',
        exampleVi: 'Ngân hàng trung ương đã công bố gói thanh khoản khẩn cấp giữa bối cảnh lo ngại ngày càng tăng về cuộc khủng hoảng tín dụng.',
        collocations: []
      }
    },
    {
      name: 'constant (mechanically cleaned example + stripped THIEU_NGHIA collocations + valid full collocation)',
      record: {
        word: 'constant',
        pos: 'adj',
        meaning: 'bền lòng, kiên trì; kiên định, trung kiên',
        exampleEn: 'Now, most of us work in open plan offices, without walls, where we are subject to the constant noise and gaze of our coworkers.',
        exampleVi: 'Hầu hết chúng ta làm việc trong những văn phòng mở, không có những bức tường, nơi mà chúng ta luôn phải nghe những tiếng ồn và chịu sự dòm ngó của đồng nghiệp.',
        collocations: [
          'constant rain',
          'constant chatter',
          'constant noise',
          'require constant algorithmic recalibration (đòi hỏi sự hiệu chỉnh thuật toán liên tục)'
        ]
      }
    },
    {
      name: 'blame (mechanically cleaned 7-word example + kept THIEU_NGHIA collocations)',
      record: {
        word: 'blame',
        pos: 'noun',
        meaning: 'sự khiển trách; lời trách mắng; lỗi; trách nhiệm',
        exampleEn: 'Where does the blame lie for this failure?',
        exampleVi: 'Ai chịu trách nhiệm về sự thất bại này?',
        collocations: ['to deserve blame', 'to bear the blame']
      }
    },
    {
      name: 'tremble (5-word dictionary sentence >= 4 words with Subject + Verb)',
      record: {
        word: 'tremble',
        pos: 'verb',
        meaning: 'run, sự run',
        exampleEn: 'She was trembling with fear.',
        exampleVi: 'Cô ấy đang run lên vì sợ hãi.',
        collocations: ['to tremble with fear']
      }
    },
    {
      name: 'compliance (mechanically cleaned 7-word example)',
      record: {
        word: 'compliance',
        pos: 'noun',
        meaning: 'sự bằng lòng, sự ưng thuận, sự làm đúng theo',
        exampleEn: 'It was done in compliance with your wish.',
        exampleVi: 'Việc đó đã làm đúng theo ý muốn của anh.',
        collocations: []
      }
    },
    {
      name: 'employee (valid collocation hire an employee)',
      record: {
        word: 'employee',
        pos: 'noun',
        meaning: 'người làm, người làm công',
        exampleEn: '',
        exampleVi: '',
        collocations: ['hire an employee (tuyển dụng một nhân viên mới)']
      }
    },
    {
      name: 'null (headword null with null and void collocation must PASS)',
      record: {
        word: 'null',
        pos: 'adj',
        meaning: 'vô hiệu, không có hiệu lực; vô dụng, vô giá trị',
        exampleEn: 'The contract was declared null and void by the court.',
        exampleVi: 'Hợp đồng đã bị tòa án tuyên bố là vô hiệu lực.',
        collocations: ['null and void (vô hiệu lực)']
      }
    }
  ];

  const results = { failFixtures: [], passFixtures: [] };
  for (const f of mustFailFixtures) {
    const exErrs = f.record.exampleEn
      ? validateExamplePairForRecord(f.record.exampleEn, f.record.exampleVi, f.record, { isExistingSource: true })
      : [];
    const collErrs = (f.record.collocations || []).flatMap((c) =>
      validateSingleCollocation(c, f.record, new Set(), { allowQueuedCleanEn: false })
    );
    const allErrs = Array.from(new Set([...exErrs, ...collErrs]));
    if (allErrs.length === 0) {
      throw new Error(`Fixture MUST FAIL but PASSED: ${f.name}`);
    }
    results.failFixtures.push({ name: f.name, caughtErrors: allErrs });
  }

  for (const f of mustPassFixtures) {
    const exErrs = f.record.exampleEn
      ? validateExamplePairForRecord(f.record.exampleEn, f.record.exampleVi, f.record, { isExistingSource: true })
      : [];
    const collErrs = (f.record.collocations || []).flatMap((c) =>
      validateSingleCollocation(c, f.record, new Set(), { allowQueuedCleanEn: true })
    );
    const allErrs = Array.from(new Set([...exErrs, ...collErrs]));
    if (allErrs.length > 0) {
      throw new Error(`Fixture MUST PASS but FAILED (${allErrs.join(', ')}): ${f.name}`);
    }
    results.passFixtures.push({ name: f.name, status: 'PASS (0 errors)' });
  }

  return results;
}

export function validateRecordContent(
  record,
  collocationRejectedFrames = new Set(),
  options = { isExistingSource: true, allowQueuedCleanEn: true, sentenceRejectedSkeletons: new Set() }
) {
  const exEn = String(record.exampleEn || '').trim();
  const exVi = String(record.exampleVi || '').trim();
  const exampleErrors =
    exEn || exVi
      ? validateExamplePairForRecord(exEn, exVi, record, {
          isExistingSource: options?.isExistingSource !== false
        })
      : [];
  if (exEn && options?.sentenceRejectedSkeletons && options.sentenceRejectedSkeletons.size > 0) {
    const skel = getSentenceSkeleton(exEn, record.word);
    if (options.sentenceRejectedSkeletons.has(skel)) {
      exampleErrors.push('EX5_REJECTED_BY_A2');
    }
  }
  const colls = Array.isArray(record.collocations) ? record.collocations : [];
  const collocationErrors = [];
  for (const c of colls) {
    const errs = validateSingleCollocation(c, record, collocationRejectedFrames, {
      allowQueuedCleanEn: options?.allowQueuedCleanEn !== false
    });
    if (errs.length > 0) {
      collocationErrors.push(...errs.map((code) => `${code}: ${c}`));
    }
  }
  return {
    valid: exampleErrors.length === 0 && collocationErrors.length === 0,
    exampleErrors,
    collocationErrors
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const fixtureRes = runFixtureTests();
  const dbPath = path.resolve(process.cwd(), 'src/data/vocabDatabase.json');
  const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  const { collocationRejectedFrames, sentenceRejectedSkeletons } = analyzeDatabaseClusters(db);

  let rawFails = 0;
  let emptyTopic = 0;
  let emptyCollocations = 0;
  let emptyExamples = 0;
  const rawFailSamples = [];

  for (const r of db) {
    if (!r.topic || !String(r.topic).trim()) emptyTopic++;
    if (!Array.isArray(r.collocations) || r.collocations.length === 0) emptyCollocations++;
    if (!r.exampleEn || !String(r.exampleEn).trim() || !r.exampleVi || !String(r.exampleVi).trim()) {
      emptyExamples++;
    }
    const res = validateRecordContent(r, collocationRejectedFrames, {
      isExistingSource: true,
      allowQueuedCleanEn: false,
      sentenceRejectedSkeletons
    });
    if (!res.valid) {
      rawFails++;
      if (rawFailSamples.length < 15) {
        rawFailSamples.push({
          id: r.id,
          word: r.word,
          exampleErrors: res.exampleErrors,
          collocationErrors: res.collocationErrors
        });
      }
    }
  }

  let displayFails = 0;
  const displayFailSamples = [];
  for (const r of db) {
    const dispColls = sanitizeCollocations(r.collocations, r.word);
    const dispEx = sanitizeExamples(r.examples, r.word, dispColls);
    const dispRecord = {
      ...r,
      exampleEn: dispEx[0]?.en || '',
      exampleVi: dispEx[0]?.vi || '',
      examples: dispEx,
      collocations: dispColls
    };
    const res = validateRecordContent(dispRecord, collocationRejectedFrames, {
      isExistingSource: true,
      allowQueuedCleanEn: false,
      sentenceRejectedSkeletons
    });
    if (!res.valid) {
      displayFails++;
      if (displayFailSamples.length < 15) {
        displayFailSamples.push({
          id: r.id,
          word: r.word,
          exampleErrors: res.exampleErrors,
          collocationErrors: res.collocationErrors
        });
      }
    }
  }

  console.log('=== VALIDATE-CONTENT AUDIT SUMMARY ===');
  console.log(`Total DB records: ${db.length}`);
  console.log(`Must-Fail Fixtures: ${fixtureRes.failFixtures.length}/10 FAIL`);
  console.log(`Must-Pass Fixtures: ${fixtureRes.passFixtures.length}/8 PASS`);
  console.log(`Raw audit failing records: ${rawFails}`);
  console.log(`Display audit failing records: ${displayFails}`);
  console.log(`Empty topic: ${emptyTopic}`);
  console.log(`Empty collocations: ${emptyCollocations}`);
  console.log(`Empty examples: ${emptyExamples}`);
  if (rawFailSamples.length > 0) {
    console.log('Raw Fail Samples:', JSON.stringify(rawFailSamples, null, 2));
  }
  if (displayFailSamples.length > 0) {
    console.log('Display Fail Samples:', JSON.stringify(displayFailSamples, null, 2));
  }
}

