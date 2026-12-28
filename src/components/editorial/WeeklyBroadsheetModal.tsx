import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  EDITORIAL_SPRING_TAB,
  EDITORIAL_SPRING_TACTILE,
  EDITORIAL_SPRING_POP,
  EDITORIAL_BUTTON_HOVER,
  EDITORIAL_BUTTON_TAP
} from '../../utils/motionEngine';
import { X, Download, Sparkles, Loader2, Newspaper, Check, Quote } from 'lucide-react';
import { useAnalytics } from '../../context/AnalyticsContext';
import { getLocalDateString } from '../../services/learningStorage';
import { VOCAB_DATABASE, useVocabDatabase } from '../../data/vocabularyData';

export interface WeeklyBroadsheetModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type ExportAspect = '4:5' | '9:16';

interface BroadsheetCopy {
  headlineEn: string;
  subheadlineVi: string;
  editorNoteVi: string;
  quoteHighlight: string;
  isAiGenerated: boolean;
}

function getEditionVolumeNumber(): number {
  const now = new Date();
  const startOfYear = new Date(now.getFullYear(), 0, 1);
  const diffDays = Math.floor((now.getTime() - startOfYear.getTime()) / 86_400_000);
  return Math.max(1, Math.ceil((diffDays + startOfYear.getDay() + 1) / 7));
}

function extractBestUserQuote(): string {
  if (typeof window === 'undefined') return '';
  try {
    const rawDesk = localStorage.getItem('master_english_translation_desk_v1');
    if (rawDesk) {
      const parsed = JSON.parse(rawDesk) as Record<string, { text?: string }>;
      for (const rec of Object.values(parsed || {})) {
        const text = typeof rec?.text === 'string' ? rec.text.trim() : '';
        if (text.length >= 45) {
          const firstSentence = text.match(/[^.!?]+[.!?]/)?.[0]?.trim() || text.slice(0, 140);
          if (firstSentence.length >= 35 && firstSentence.length <= 185) {
            return firstSentence;
          }
        }
      }
    }
    const rawChal = localStorage.getItem('ielts_60_day_challenge_state_v1');
    if (rawChal) {
      const parsed = JSON.parse(rawChal) as { writingDrafts?: Record<string, { text?: string }> };
      for (const draft of Object.values(parsed?.writingDrafts || {})) {
        const text = typeof draft?.text === 'string' ? draft.text.trim() : '';
        if (text.length >= 45) {
          const firstSentence = text.match(/[^.!?]+[.!?]/)?.[0]?.trim() || text.slice(0, 140);
          if (firstSentence.length >= 35 && firstSentence.length <= 185) {
            return firstSentence;
          }
        }
      }
    }
  } catch {
    // Ignore storage read issues
  }
  return '';
}

function nfc(text: string): string {
  return String(text || '').normalize('NFC');
}

function isInternalCodeToken(raw: string): boolean {
  const s = raw.trim();
  if (!s) return true;
  // Reject internal storage/database IDs like modern_lex_0367, custom_vocab_123, spot-conducive, etc.
  if (/[_]/.test(s)) return true;
  if (/^(modern|vocab|custom|spot|day|item|card|word)[-_]?\d+/i.test(s)) return true;
  if (/^\d+$/.test(s)) return true;
  return false;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = nfc(text).trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.length > lines.join(' ').split(/\s+/).length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[.,;:\s]+$/, '')}…`;
  }
  return lines;
}

export const WeeklyBroadsheetModal: React.FC<WeeklyBroadsheetModalProps> = ({
  isOpen,
  onClose
}) => {
  const {
    userProfile,
    userLevel,
    realStreak,
    completedSessions,
    wordProgressMap,
    totalUniqueMasteredWords
  } = useAnalytics();

  const [aspect, setAspect] = useState<ExportAspect>('9:16');
  const [isGeneratingAi, setIsGeneratingAi] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);

  // Ensure full VOCAB_DATABASE is loaded so IDs like modern_lex_0367 resolve to real words & meanings
  const { version: vocabDbVersion } = useVocabDatabase();

  const weeklyStats = useMemo(() => {
    const dayLabels = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
    const bars: { label: string; minutes: number }[] = [];
    let totalSec = 0;

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dStr = getLocalDateString(d);
      const matching = completedSessions.filter((s) => s.dateString === dStr);
      const sec = matching.reduce((acc, s) => acc + (s.durationSeconds || 0), 0);
      totalSec += sec;
      bars.push({
        label: dayLabels[d.getDay()],
        minutes: Math.round(sec / 60)
      });
    }

    // Build lookup maps from real VOCAB_DATABASE so we NEVER leak raw IDs or fake levels
    const byId = new Map<string, (typeof VOCAB_DATABASE)[number]>();
    const byWord = new Map<string, (typeof VOCAB_DATABASE)[number]>();
    for (const v of VOCAB_DATABASE) {
      if (!v) continue;
      if (v.id) byId.set(v.id.toLowerCase(), v);
      if (v.word) byWord.set(v.word.trim().toLowerCase(), v);
    }

    const seenDisplayWords = new Set<string>();
    const resolvedWords: { word: string; ipa: string; level: string; meaning: string }[] = [];

    const sortedProgress = Object.values(wordProgressMap)
      .filter((w) => w && (w.status === 'mastered' || w.timesReviewed > 0))
      .sort((a, b) => (b.lastReviewedAt || 0) - (a.lastReviewedAt || 0));

    for (const w of sortedProgress) {
      const idKey = (w.wordId || '').trim().toLowerCase();
      const rawWordKey = (w.word || '').trim().toLowerCase();
      const matched = byId.get(idKey) || byId.get(rawWordKey) || byWord.get(rawWordKey);

      const displayWord = nfc((matched?.word || w.word || '').trim());
      if (isInternalCodeToken(displayWord)) continue;

      const dedupeKey = displayWord.toLowerCase();
      if (seenDisplayWords.has(dedupeKey)) continue;

      const rawMeaning = nfc((matched?.meaning || w.meaning || '').trim());
      // Skip entries without a real concise Vietnamese meaning so we never show repetitive filler
      if (!rawMeaning || rawMeaning.toLowerCase() === 'thuật ngữ học thuật trọng tâm') continue;

      seenDisplayWords.add(dedupeKey);
      resolvedWords.push({
        word: displayWord,
        ipa: matched?.ipa || w.ipa || '',
        level: matched?.level || w.level || 'B2',
        meaning: rawMeaning
      });

      if (resolvedWords.length >= 6) break;
    }

    const curatedFallback = [
      { word: 'conducive', ipa: '/kənˈdjuː.sɪv/', level: 'C1', meaning: 'có lợi, tạo điều kiện thuận lợi cho' },
      { word: 'mitigate', ipa: '/ˈmɪt.ɪ.ɡeɪt/', level: 'C1', meaning: 'giảm nhẹ rủi ro, tác động tiêu cực' },
      { word: 'indispensable', ipa: '/ˌɪn.dɪˈspen.sə.bəl/', level: 'C1', meaning: 'không thể thiếu, thiết yếu' },
      { word: 'ubiquitous', ipa: '/juːˈbɪk.wɪ.təs/', level: 'C2', meaning: 'phổ biến khắp mọi nơi' },
      { word: 'impeccable', ipa: '/ɪmˈpek.ə.bəl/', level: 'C2', meaning: 'hoàn hảo, chuẩn mực không tì vết' },
      { word: 'pragmatic', ipa: '/præɡˈmæt.ɪk/', level: 'C1', meaning: 'thực tế, dựa trên hiệu quả thực tiễn' }
    ];

    for (const fb of curatedFallback) {
      if (resolvedWords.length >= 4) break;
      if (!seenDisplayWords.has(fb.word.toLowerCase())) {
        seenDisplayWords.add(fb.word.toLowerCase());
        resolvedWords.push(fb);
      }
    }

    return {
      bars,
      totalMinutesWeek: Math.round(totalSec / 60),
      featuredWords: resolvedWords,
      bestQuote:
        extractBestUserQuote() ||
        'Disciplined daily expression transforms passive vocabulary into effortless academic fluency.'
    };
  }, [completedSessions, wordProgressMap, vocabDbVersion]);

  const studentName = userProfile.name?.trim() || 'Phóng Viên Mastere';
  const targetBand = userProfile.targetBand?.trim() || 'BAND 8.0+';
  const pressTitle = userProfile.pressTitle?.trim() || 'Academic Correspondent';
  const issueNo = getEditionVolumeNumber();
  const dateLabel = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).toUpperCase();

  const [copy, setCopy] = useState<BroadsheetCopy>(() => ({
    headlineEn:
      realStreak >= 3
        ? `SCHOLAR SUSTAINS ${realStreak}-DAY UNBROKEN ACADEMIC STREAK`
        : `${studentName.toUpperCase()} ADVANCES TOWARD ${targetBand} MASTERY`,
    subheadlineVi: `Tổng kết kỳ xuất bản #${issueNo}: ${weeklyStats.totalMinutesWeek} phút tập trung sâu và ${totalUniqueMasteredWords} mục từ học thuật đã biên mục.`,
    editorNoteVi: `Phóng viên ${studentName} (Lv.${userLevel}) đang giữ nhịp độ kỷ luật đáng nể tại tòa soạn Master English. Mỗi bản thảo viết tay và từ vựng đã lưu là một viên gạch vững chắc hướng tới ${targetBand}.`,
    quoteHighlight: weeklyStats.bestQuote,
    isAiGenerated: false
  }));

  if (!isOpen) return null;

  const handleGenerateAiHeadline = async () => {
    setIsGeneratingAi(true);
    setAiError(null);
    try {
      const resp = await fetch('/api/broadsheet-edition', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName,
          totalMinutes: weeklyStats.totalMinutesWeek,
          streak: realStreak,
          level: userLevel,
          targetBand,
          masteredWords: weeklyStats.featuredWords.map((w) => w.word),
          bestQuote: copy.quoteHighlight
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.headlineEn) {
        throw new Error(data?.message || 'Không thể kết nối Tổng Biên Tập AI lúc này.');
      }
      setCopy({
        headlineEn: String(data.headlineEn).toUpperCase(),
        subheadlineVi: String(data.subheadlineVi || copy.subheadlineVi),
        editorNoteVi: String(data.editorNoteVi || copy.editorNoteVi),
        quoteHighlight: String(data.quoteHighlight || copy.quoteHighlight),
        isAiGenerated: true
      });
    } catch (err: any) {
      setAiError(err?.message || 'Lỗi tạo tít báo AI. Vui lòng thử lại.');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const handleExportPng = async (overrideAspect?: ExportAspect) => {
    try {
      await document.fonts?.ready;
    } catch {
      // proceed with loaded fonts
    }
    const targetAspect = overrideAspect || aspect;
    const width = 1080;
    const height = targetAspect === '9:16' ? 1920 : 1350;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isStory = targetAspect === '9:16';
    const FONT_SERIF = '"Playfair Display", "Times New Roman", serif';
    const FONT_VI = '"DM Sans", "Segoe UI", -apple-system, BlinkMacSystemFont, sans-serif';
    const FONT_MONO = '"JetBrains Mono", Consolas, monospace';

    // 1. Aged Broadsheet Parchment Base + Vignette
    ctx.fillStyle = '#EFE3C8';
    ctx.fillRect(0, 0, width, height);

    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      width * 0.15,
      width * 0.5,
      height * 0.5,
      height * 0.72
    );
    grad.addColorStop(0, 'rgba(255, 251, 240, 0.45)');
    grad.addColorStop(1, 'rgba(130, 98, 56, 0.22)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle newsprint grain dots
    ctx.fillStyle = 'rgba(24, 22, 20, 0.035)';
    for (let i = 0; i < 900; i++) {
      const gx = (i * 197.3) % width;
      const gy = (i * 311.7) % height;
      ctx.fillRect(gx, gy, 2, 2);
    }

    // 2. Outer Double Broadsheet Frame
    const pad = 48;
    ctx.strokeStyle = '#181614';
    ctx.lineWidth = 4;
    ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(pad + 10, pad + 10, width - (pad + 10) * 2, height - (pad + 10) * 2);

    const innerX = pad + 38;
    const innerW = width - innerX * 2;
    let y = pad + (isStory ? 74 : 58);

    // 3. Top Dateline Ribbon
    ctx.fillStyle = '#181614';
    ctx.fillRect(innerX, y - 30, innerW, 38);
    ctx.fillStyle = '#F4EBD7';
    ctx.font = `700 18px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(nfc(`VOL. IV • ISSUE #${String(issueNo).padStart(2, '0')} • ${dateLabel}`), innerX + 16, y - 5);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#E8C589';
    ctx.fillText(nfc(`TARGET: ${targetBand.toUpperCase()}`), innerX + innerW - 16, y - 5);

    // 4. Masthead Title
    y += isStory ? 80 : 64;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#181614';
    ctx.font = `900 64px ${FONT_SERIF}`;
    ctx.fillText('THE MASTERE CHRONICLE', width / 2, y);

    y += 26;
    ctx.fillStyle = '#991B1B';
    ctx.font = `700 17px ${FONT_MONO}`;
    ctx.fillText('THE ACADEMIC EDITORIAL • OFFICIAL WEEKLY CORRESPONDENT EDITION', width / 2, y);

    // Double ink rule
    y += 16;
    ctx.fillStyle = '#181614';
    ctx.fillRect(innerX, y, innerW, 4);
    ctx.fillRect(innerX, y + 8, innerW, 1.5);

    // 5. Correspondent Byline Strip
    y += 38;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#51483D';
    ctx.font = `700 18px ${FONT_MONO}`;
    ctx.fillText(nfc(`CORRESPONDENT: ${studentName.toUpperCase()}`), innerX, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#991B1B';
    ctx.fillText(nfc(`LV.${userLevel} • ${pressTitle.toUpperCase()}`), innerX + innerW, y);

    y += 14;
    ctx.fillStyle = '#493B2D';
    ctx.fillRect(innerX, y, innerW, 1.5);

    // 6. Main Front-Page Headline
    y += isStory ? 62 : 52;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#181614';
    ctx.font = `900 48px ${FONT_SERIF}`;
    const headlineLines = wrapCanvasText(ctx, copy.headlineEn, innerW - 16, 3);
    for (const line of headlineLines) {
      ctx.fillText(line, width / 2, y);
      y += 56;
    }

    // Subheadline Deck (Vietnamese-safe NFC + DM Sans — zero split diacritics)
    y += 2;
    ctx.fillStyle = '#493B2D';
    ctx.font = `600 22px ${FONT_VI}`;
    const subLines = wrapCanvasText(ctx, copy.subheadlineVi, innerW - 36, 2);
    for (const line of subLines) {
      ctx.fillText(line, width / 2, y);
      y += 30;
    }

    // 7. Key 3 KPI Metric Strip
    y += isStory ? 22 : 12;
    const kpiH = 100;
    const kpiW = (innerW - 24) / 3;
    const kpis = [
      { label: 'CHUỖI KỶ LUẬT', value: `${realStreak} NGÀY`, accent: '#C92532' },
      { label: 'TẬP TRUNG 7 NGÀY', value: `${weeklyStats.totalMinutesWeek} PHÚT`, accent: '#181614' },
      { label: 'TỪ VỰNG ĐÃ LƯU', value: `${totalUniqueMasteredWords} TỪ`, accent: '#1E5E3A' }
    ];
    kpis.forEach((k, idx) => {
      const kx = innerX + idx * (kpiW + 12);
      ctx.fillStyle = '#F7EFE0';
      ctx.fillRect(kx, y, kpiW, kpiH);
      ctx.strokeStyle = '#181614';
      ctx.lineWidth = 2;
      ctx.strokeRect(kx, y, kpiW, kpiH);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#51483D';
      ctx.font = `700 15px ${FONT_MONO}`;
      ctx.fillText(nfc(k.label), kx + kpiW / 2, y + 32);

      ctx.fillStyle = k.accent;
      ctx.font = `900 34px ${FONT_SERIF}`;
      ctx.fillText(nfc(k.value), kx + kpiW / 2, y + 76);
    });

    y += kpiH + (isStory ? 30 : 22);

    // 8. Quote of the Issue Box
    const quoteBoxH = isStory ? 200 : 160;
    ctx.fillStyle = '#E5D5B5';
    ctx.fillRect(innerX, y, innerW, quoteBoxH);
    ctx.fillStyle = '#C92532';
    ctx.fillRect(innerX, y, 10, quoteBoxH);
    ctx.strokeStyle = '#493B2D';
    ctx.lineWidth = 2;
    ctx.strokeRect(innerX, y, innerW, quoteBoxH);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#C92532';
    ctx.font = `700 16px ${FONT_MONO}`;
    ctx.fillText(nfc('★ QUOTE OF THE ISSUE — TRÍCH DẪN BẢN THẢO'), innerX + 28, y + 34);

    ctx.fillStyle = '#181614';
    ctx.font = `italic 700 26px ${FONT_SERIF}`;
    const quoteLines = wrapCanvasText(ctx, `“${copy.quoteHighlight}”`, innerW - 60, isStory ? 3 : 3);
    let qy = y + 76;
    for (const line of quoteLines) {
      ctx.fillText(line, innerX + 28, qy);
      qy += 36;
    }

    y += quoteBoxH + (isStory ? 30 : 22);

    // 9. Two-Column Editorial Section: Left = 7-Day Woodcut Chart, Right = Lexicon Dossier
    const colGap = 28;
    const colW = (innerW - colGap) / 2;
    const sectionH = isStory ? 396 : 268;

    // Left Box: 7-Day Activity Bars
    ctx.fillStyle = '#F7EFE0';
    ctx.fillRect(innerX, y, colW, sectionH);
    ctx.strokeStyle = '#181614';
    ctx.lineWidth = 2;
    ctx.strokeRect(innerX, y, colW, sectionH);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#181614';
    ctx.font = `700 16px ${FONT_MONO}`;
    ctx.fillText(nfc('NHỊP ĐỘ 7 KỲ XUẤT BẢN (PHÚT)'), innerX + 20, y + 34);

    const maxMin = Math.max(15, ...weeklyStats.bars.map((b) => b.minutes));
    const chartTop = y + 66;
    const chartBottom = y + sectionH - 52;
    const chartH = chartBottom - chartTop;
    const barGap = 14;
    const barW = (colW - 40 - barGap * 6) / 7;

    weeklyStats.bars.forEach((b, idx) => {
      const bx = innerX + 20 + idx * (barW + barGap);
      const bh = Math.max(8, Math.round((b.minutes / maxMin) * chartH));
      const by = chartBottom - bh;

      ctx.fillStyle = b.minutes >= maxMin && b.minutes > 0 ? '#C92532' : b.minutes > 0 ? '#2C2520' : '#D5C3A1';
      ctx.fillRect(bx, by, barW, bh);
      ctx.strokeStyle = '#181614';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, barW, bh);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#51483D';
      ctx.font = `700 14px ${FONT_MONO}`;
      ctx.fillText(nfc(b.label), bx + barW / 2, chartBottom + 24);
      if (b.minutes > 0) {
        ctx.fillStyle = '#181614';
        ctx.font = `700 13px ${FONT_MONO}`;
        ctx.fillText(`${b.minutes}`, bx + barW / 2, by - 8);
      }
    });

    // Right Box: Featured Lexicon Words (Clean real words + concise Vietnamese meaning)
    const rx = innerX + colW + colGap;
    ctx.fillStyle = '#F7EFE0';
    ctx.fillRect(rx, y, colW, sectionH);
    ctx.strokeStyle = '#181614';
    ctx.lineWidth = 2;
    ctx.strokeRect(rx, y, colW, sectionH);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#C92532';
    ctx.font = `700 16px ${FONT_MONO}`;
    ctx.fillText(nfc('TỪ VỰNG HỌC THUẬT TIÊU BIỂU'), rx + 20, y + 34);

    let wy = y + 70;
    const wordsToShow = weeklyStats.featuredWords.slice(0, isStory ? 6 : 4);
    for (const item of wordsToShow) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#181614';
      ctx.font = `700 21px ${FONT_SERIF}`;
      const wordLabel = wrapCanvasText(ctx, `• ${item.word}`, colW - 88, 1)[0] || `• ${item.word}`;
      ctx.fillText(wordLabel, rx + 20, wy);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#991B1B';
      ctx.font = `700 14px ${FONT_MONO}`;
      ctx.fillText(nfc(item.level || 'B2'), rx + colW - 20, wy - 2);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#51483D';
      ctx.font = `500 15px ${FONT_VI}`;
      const meaningLine = wrapCanvasText(ctx, item.meaning, colW - 44, 1)[0] || '';
      ctx.fillText(meaningLine, rx + 34, wy + 21);

      wy += isStory ? 53 : 48;
    }

    // 10. Chief Editor Note (on 9:16 Story — cleanly positioned ABOVE the stamp & footer)
    if (isStory) {
      y += sectionH + 26;
      const noteBoxH = 176;
      ctx.fillStyle = '#EFE3C8';
      ctx.fillRect(innerX, y, innerW, noteBoxH);
      ctx.strokeStyle = '#493B2D';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(innerX, y, innerW, noteBoxH);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#991B1B';
      ctx.font = `700 16px ${FONT_MONO}`;
      ctx.fillText(nfc('LỜI BÌNH TỔNG BIÊN TẬP'), innerX + 24, y + 34);

      ctx.fillStyle = '#181614';
      ctx.font = `500 21px ${FONT_VI}`;
      const noteLines = wrapCanvasText(ctx, copy.editorNoteVi, innerW - 48, 4);
      let ny = y + 68;
      for (const line of noteLines) {
        ctx.fillText(line, innerX + 24, ny);
        ny += 29;
      }
    }

    // 11. Rotated Crimson Rubber Stamp — guaranteed clear of Editor's Note & Footer
    const footerTopY = height - pad - 88;
    const stampCenterY = isStory ? footerTopY - 72 : footerTopY - 46;
    ctx.save();
    ctx.translate(width - 210, stampCenterY);
    ctx.rotate(-0.14);
    ctx.strokeStyle = '#C92532';
    ctx.lineWidth = 4.5;
    ctx.strokeRect(-118, -42, 236, 84);
    ctx.lineWidth = 1.8;
    ctx.strokeRect(-110, -34, 220, 68);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#C92532';
    ctx.font = `700 14px ${FONT_MONO}`;
    ctx.fillText('VERIFIED BY MASTERE', 0, -12);
    ctx.font = `900 28px ${FONT_SERIF}`;
    ctx.fillText('PUBLISHED', 0, 17);
    ctx.font = `700 12px ${FONT_MONO}`;
    ctx.fillText(nfc(dateLabel), 0, 32);
    ctx.restore();

    // 12. Prominent Editorial Colophon Footer with unmistakable `mastere.click` badge
    ctx.fillStyle = '#181614';
    ctx.fillRect(innerX, footerTopY, innerW, 2);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#51483D';
    ctx.font = `700 17px ${FONT_MONO}`;
    ctx.fillText('MASTER ENGLISH • THE ACADEMIC EDITORIAL', innerX, footerTopY + 42);

    const pillW = 248;
    const pillH = 44;
    const pillX = innerX + innerW - pillW;
    const pillY = footerTopY + 14;
    ctx.fillStyle = '#181614';
    ctx.fillRect(pillX, pillY, pillW, pillH);
    ctx.strokeStyle = '#8C1D18';
    ctx.lineWidth = 2;
    ctx.strokeRect(pillX + 4, pillY + 4, pillW - 8, pillH - 8);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#F3EAD6';
    ctx.font = `900 22px ${FONT_MONO}`;
    ctx.fillText('mastere.click', pillX + pillW / 2, pillY + 30);

    // Trigger PNG download
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    const tag = isStory ? 'story-9x16' : 'post-4x5';
    a.download = `mastere-chronicle-${tag}-${getLocalDateString()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    try {
      const sfx = new Audio('/stamp-thud.mp3');
      sfx.volume = 0.4;
      void sfx.play().catch(() => {});
    } catch {
      // optional
    }

    setExportSuccess(`Đã xuất ấn phẩm HD (${width}×${height}px PNG)! Sẵn sàng chia sẻ lên Story/Facebook.`);
    setTimeout(() => setExportSuccess(null), 5000);
  };

  const maxBarMin = Math.max(10, ...weeklyStats.bars.map((b) => b.minutes));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#181614]/82 overflow-y-auto"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={EDITORIAL_SPRING_POP}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl bg-[#F4EFE6] border-2 border-[#181614] shadow-[8px_8px_0_#181614] overflow-hidden my-auto max-h-[92vh] flex flex-col"
      >
        {/* Modal Masthead */}
        <div className="bg-[#181614] text-[#F4EFE6] px-5 py-3 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.16em]">
            <Newspaper className="w-4 h-4 text-[#C92532]" />
            <span>XƯỞNG IN ẤN PHẨM BÁO GIẤY • THE WEEKLY MASTERE BROADSHEET</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng xưởng in ấn phẩm"
            className="p-1 text-[#F4EFE6]/80 hover:text-[#F4EFE6] hover:bg-[#C92532] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body Grid: Left Controls, Right Live Broadsheet Preview */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* LEFT CONTROLS */}
          <div className="lg:col-span-5 space-y-4">
            <div className="p-3.5 bg-[#EAE2D1] border border-[#181614] space-y-2.5">
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#991B1B]">
                1. Chọn khổ giấy xuất ảnh PNG HD
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(['4:5', '9:16'] as ExportAspect[]).map((opt) => (
                  <motion.button
                    key={opt}
                    type="button"
                    data-motion-spring="true"
                    whileTap={EDITORIAL_BUTTON_TAP}
                    transition={EDITORIAL_SPRING_TACTILE}
                    onClick={() => setAspect(opt)}
                    className={`relative px-3 py-2 border font-mono text-xs font-bold uppercase cursor-pointer transition-colors ${
                      aspect === opt
                        ? 'text-[#F4EFE6] border-[#181614]'
                        : 'bg-[#F4EFE6] text-[#181614] border-[#493B2D] hover:bg-[#E9DCC2]'
                    }`}
                  >
                    {aspect === opt && (
                      <motion.span
                        layoutId="me-broadsheet-aspect-tab"
                        transition={EDITORIAL_SPRING_TAB}
                        className="absolute inset-0 bg-[#181614]"
                      />
                    )}
                    <span className="relative z-10">
                      {opt === '4:5' ? 'Post 4:5 (1080×1350)' : 'Story 9:16 (1080×1920)'}
                    </span>
                  </motion.button>
                ))}
              </div>
            </div>

            <div className="p-3.5 bg-[#EAE2D1] border border-[#181614] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#991B1B]">
                  2. Biên tập tít báo bằng Gemini AI
                </span>
                {copy.isAiGenerated && (
                  <span className="px-1.5 py-0.5 bg-[#1E5E3A] text-[#F4EFE6] font-mono text-[9px] font-bold uppercase">
                    GEMINI 4
                  </span>
                )}
              </div>
              <p className="text-xs font-dm text-[#51483D] leading-relaxed">
                Tổng Biên Tập AI đọc chuỗi ngày, giờ học và từ vựng C1/C2 thực tế của bạn tuần này để giật tít báo kiểu <em>The Economist</em>.
              </p>
              <button
                type="button"
                onClick={handleGenerateAiHeadline}
                disabled={isGeneratingAi}
                className="w-full py-2.5 px-4 bg-[#C92532] hover:bg-[#991D27] disabled:opacity-60 text-[#F4EFE6] border border-[#181614] shadow-[3px_3px_0_#181614] font-oswald uppercase tracking-wider text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                {isGeneratingAi ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>{isGeneratingAi ? 'Tổng Biên Tập AI đang viết tít...' : 'AI Viết Tít Báo & Lời Bình Mới'}</span>
              </button>
              {aiError && (
                <p className="text-[11px] font-dm text-[#C92532] font-semibold">{aiError}</p>
              )}
            </div>

            <div className="p-3.5 bg-[#FAF4E8] border border-[#493B2D] space-y-2">
              <label className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#181614]">
                <Quote className="w-3.5 h-3.5 text-[#C92532]" />
                <span>3. Tùy chỉnh Quote of the Issue</span>
              </label>
              <textarea
                rows={3}
                value={copy.quoteHighlight}
                onChange={(e) => setCopy((prev) => ({ ...prev, quoteHighlight: e.target.value }))}
                className="w-full p-2.5 bg-[#fbf6e8] border border-[#493B2D] text-xs font-serif italic text-[#181614] focus:outline-none focus:border-[#C92532]"
                placeholder="Nhập câu tiếng Anh tâm đắc nhất của bạn tuần này..."
              />
            </div>

            <div className="space-y-2">
              <motion.button
                type="button"
                data-motion-spring="true"
                whileHover={EDITORIAL_BUTTON_HOVER}
                whileTap={EDITORIAL_BUTTON_TAP}
                transition={EDITORIAL_SPRING_TACTILE}
                onClick={() => void handleExportPng('9:16')}
                className="w-full py-3 px-4 bg-[#8C1D18] hover:bg-[#6E1511] text-[#F4EFE6] border-2 border-[#181614] shadow-[4px_4px_0_#181614] font-oswald uppercase tracking-wider text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Tải Nhanh Ảnh Khoe Story 9:16 (mastere.click)</span>
              </motion.button>

              <motion.button
                type="button"
                data-motion-spring="true"
                whileHover={EDITORIAL_BUTTON_HOVER}
                whileTap={EDITORIAL_BUTTON_TAP}
                transition={EDITORIAL_SPRING_TACTILE}
                onClick={() => void handleExportPng()}
                className="w-full py-2.5 px-4 bg-[#1E5E3A] hover:bg-[#15442a] text-[#F4EFE6] border-2 border-[#181614] shadow-[3px_3px_0_#181614] font-oswald uppercase tracking-wider text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Tải Ảnh Ấn Phẩm PNG ({aspect})</span>
              </motion.button>
            </div>

            {exportSuccess && (
              <div className="p-2.5 bg-[#DCE6D5] border border-[#1E5E3A] text-[#1E5E3A] text-xs font-bold flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>{exportSuccess}</span>
              </div>
            )}
          </div>

          {/* RIGHT LIVE BROADSHEET FRONT-PAGE PREVIEW */}
          <div className="lg:col-span-7 flex items-start justify-center">
            <div className="w-full max-w-[460px] bg-[#EFE3C8] border-2 border-[#181614] p-2.5 shadow-[6px_6px_0_#2b2418] text-[#181614]">
              <div className="border border-[#181614] p-4 sm:p-5 space-y-3 relative overflow-hidden">
                {/* Dateline */}
                <div className="bg-[#181614] text-[#F4EBD7] px-2.5 py-1 flex items-center justify-between font-mono text-[9px] font-bold uppercase tracking-wider">
                  <span>VOL. IV • ISSUE #{String(issueNo).padStart(2, '0')} • {dateLabel}</span>
                  <span className="text-[#E8C589]">{targetBand}</span>
                </div>

                {/* Masthead */}
                <div className="text-center border-b-2 border-[#181614] pb-2">
                  <div className="font-serif font-black text-2xl sm:text-[28px] tracking-tight leading-none">
                    THE MASTERE CHRONICLE
                  </div>
                  <div className="font-mono text-[8.5px] font-bold uppercase tracking-[0.18em] text-[#991B1B] mt-1">
                    THE ACADEMIC EDITORIAL • WEEKLY CORRESPONDENT EDITION
                  </div>
                </div>

                {/* Byline */}
                <div className="flex items-center justify-between font-mono text-[9.5px] font-bold uppercase border-b border-[#493B2D]/60 pb-1.5">
                  <span className="text-[#51483D] truncate">{studentName}</span>
                  <span className="text-[#991B1B] shrink-0">LV.{userLevel} • {pressTitle}</span>
                </div>

                {/* Headline */}
                <div className="text-center space-y-1 py-1">
                  <h3 className="font-serif font-black text-lg sm:text-xl leading-tight uppercase tracking-tight">
                    {copy.headlineEn}
                  </h3>
                  <p className="font-serif italic text-[11px] text-[#493B2D] leading-snug">
                    {copy.subheadlineVi}
                  </p>
                </div>

                {/* 3 KPI Tiles */}
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-[#F7EFE0] border border-[#181614] py-2 px-1">
                    <div className="font-mono text-[8px] font-bold text-[#51483D]">CHUỖI</div>
                    <div className="font-serif font-black text-base text-[#C92532]">{realStreak} ngày</div>
                  </div>
                  <div className="bg-[#F7EFE0] border border-[#181614] py-2 px-1">
                    <div className="font-mono text-[8px] font-bold text-[#51483D]">7 NGÀY QUA</div>
                    <div className="font-serif font-black text-base text-[#181614]">{weeklyStats.totalMinutesWeek}m</div>
                  </div>
                  <div className="bg-[#F7EFE0] border border-[#181614] py-2 px-1">
                    <div className="font-mono text-[8px] font-bold text-[#51483D]">TỪ ĐÃ LƯU</div>
                    <div className="font-serif font-black text-base text-[#1E5E3A]">{totalUniqueMasteredWords}</div>
                  </div>
                </div>

                {/* Quote of the Issue */}
                <div className="bg-[#E5D5B5] border border-[#493B2D] border-l-4 border-l-[#C92532] p-2.5 space-y-1">
                  <div className="font-mono text-[8.5px] font-bold uppercase tracking-wider text-[#C92532]">
                    ★ QUOTE OF THE ISSUE
                  </div>
                  <p className="font-serif italic font-bold text-xs text-[#181614] leading-relaxed">
                    “{copy.quoteHighlight}”
                  </p>
                </div>

                {/* 2-Column Mini Chart & Featured Words */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="bg-[#F7EFE0] border border-[#181614] p-2.5 flex flex-col justify-between">
                    <div className="font-mono text-[8px] font-bold uppercase text-[#181614] mb-2">
                      NHỊP ĐỘ 7 KỲ (PHÚT)
                    </div>
                    <div className="flex items-end justify-between gap-1 h-20 pt-2">
                      {weeklyStats.bars.map((b, i) => {
                        const pct = Math.max(8, Math.round((b.minutes / maxBarMin) * 100));
                        return (
                          <div key={i} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                            <div
                              className="w-full border border-[#181614]"
                              style={{
                                height: `${pct}%`,
                                backgroundColor:
                                  b.minutes >= maxBarMin && b.minutes > 0
                                    ? '#C92532'
                                    : b.minutes > 0
                                      ? '#2C2520'
                                      : '#D5C3A1'
                              }}
                            />
                            <span className="font-mono text-[7.5px] font-bold text-[#51483D]">{b.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="bg-[#F7EFE0] border border-[#181614] p-2.5 space-y-1">
                    <div className="font-mono text-[8px] font-bold uppercase text-[#C92532]">
                      TỪ VỰNG TIÊU BIỂU
                    </div>
                    {weeklyStats.featuredWords.slice(0, 4).map((w, i) => (
                      <div key={i} className="flex items-baseline justify-between gap-1 border-b border-dotted border-[#493B2D]/40 pb-0.5">
                        <span className="font-serif font-bold text-[11px] text-[#181614] truncate">
                          {w.word}
                        </span>
                        <span className="font-mono text-[8px] font-bold text-[#991B1B] shrink-0">
                          {w.level}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Editor Note */}
                <p className="text-[10.5px] font-serif text-[#2C2520] leading-relaxed border-t border-[#493B2D]/40 pt-2">
                  <strong className="font-mono text-[9px] uppercase text-[#991B1B]">Lời Tổng Biên Tập: </strong>
                  {copy.editorNoteVi}
                </p>

                {/* Stamp & Footer */}
                <div className="flex items-end justify-between pt-1">
                  <span className="font-mono text-[8.5px] font-bold uppercase text-[#51483D]">
                    mastere.click
                  </span>
                  <div className="-rotate-[10deg] border-2 border-[#C92532] px-2 py-0.5 text-center bg-[#EFE3C8]/80">
                    <div className="font-oswald font-black text-xs tracking-[0.14em] text-[#C92532] leading-tight">
                      PUBLISHED
                    </div>
                    <div className="font-mono text-[7px] font-bold text-[#C92532]">{dateLabel}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
