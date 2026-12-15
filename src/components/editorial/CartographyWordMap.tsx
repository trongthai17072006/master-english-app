import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Compass, Sparkles, Loader2, Volume2, Star, Check } from 'lucide-react';
import { EnrichedWordEntry } from '../../data/academicLexiconEnrichment';
import { VocabItem } from '../../data/vocabularyData';
import { getMasteredWordIds, saveMasteredWordIds } from '../../utils/storage';
import { recordWordInteraction } from '../../services/learningStorage';
import { speakWord } from '../../utils/soundAndSpeech';

interface AiConstellationData {
  synonyms: { term: string; level: string; vi: string }[];
  antonyms: { term: string; vi: string }[];
  collocations: { phrase: string; vi: string }[];
  wordFamily: { term: string; pos: string; vi: string }[];
  nuanceTipVi: string;
}

const constellationCache = new Map<string, AiConstellationData>();

type MapBranch = 'center' | 'collocation' | 'synonym' | 'antonym' | 'family';

interface MapNode {
  id: string;
  label: string;
  sublabel: string;
  vi: string;
  branch: MapBranch;
  x: number;
  y: number;
  illuminated: boolean;
}

export interface CartographyWordMapProps {
  item: VocabItem;
  entry: EnrichedWordEntry;
  isCenterMastered: boolean;
  onToggleCenterMastered?: () => void;
}

const BRANCH_COLORS: Record<MapBranch, { ink: string; fill: string; title: string }> = {
  center: { ink: '#C92532', fill: '#FAF4E6', title: 'TỪ GỐC TRUNG TÂM' },
  collocation: { ink: '#1E5E3A', fill: '#EAF3EC', title: 'PHỐI NGỮ HỌC THUẬT (NORTH)' },
  synonym: { ink: '#C92532', fill: '#FDEEEB', title: 'BẬC ĐỒNG NGHĨA B2→C2 (EAST)' },
  antonym: { ink: '#2C2520', fill: '#EAE2D1', title: 'ĐỐI NGHĨA & TƯƠNG PHẢN (WEST)' },
  family: { ink: '#8A5A19', fill: '#FBF2DE', title: 'HỌ TỪ & NGỮ CẢNH (SOUTH)' }
};

export const CartographyWordMap: React.FC<CartographyWordMapProps> = ({
  item,
  entry,
  isCenterMastered,
  onToggleCenterMastered
}) => {
  const wordKey = entry.word.toLowerCase().trim();
  const [aiData, setAiData] = useState<AiConstellationData | null>(
    () => constellationCache.get(wordKey) || null
  );
  const [isExpanding, setIsExpanding] = useState<boolean>(false);
  const [expandError, setExpandError] = useState<string | null>(null);
  const [masteredSet, setMasteredSet] = useState<Set<string>>(
    () => new Set(getMasteredWordIds().map((w) => w.toLowerCase()))
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string>('center');

  const isTermMastered = (term: string) => {
    const clean = term.toLowerCase().trim();
    return masteredSet.has(clean);
  };

  const nodes = useMemo<MapNode[]>(() => {
    const cx = 400;
    const cy = 245;

    const result: MapNode[] = [
      {
        id: 'center',
        label: entry.word,
        sublabel: `${entry.cefr_level || item.level || 'C1'} • ${entry.pos || item.pos}`,
        vi: entry.core_meaning_vi || item.meaning,
        branch: 'center',
        x: cx,
        y: cy,
        illuminated: isCenterMastered || isTermMastered(entry.word)
      }
    ];

    // 1. North: Collocations (up to 4)
    const collSource =
      aiData?.collocations && aiData.collocations.length > 0
        ? aiData.collocations.slice(0, 4)
        : (entry.collocations || []).slice(0, 4).map((c) => ({
            phrase: c.phrase,
            vi: c.meaning_vi || 'Phối ngữ học thuật trọng tâm'
          }));

    const northAngles = collSource.length === 1
      ? [-90]
      : collSource.length === 2
        ? [-116, -64]
        : collSource.length === 3
          ? [-126, -90, -54]
          : [-132, -104, -76, -48];

    collSource.forEach((c, idx) => {
      const rad = (northAngles[idx] * Math.PI) / 180;
      const rx = 250;
      const ry = 175;
      result.push({
        id: `coll_${idx}`,
        label: c.phrase,
        sublabel: 'Collocation',
        vi: c.vi,
        branch: 'collocation',
        x: Math.round(cx + Math.cos(rad) * rx),
        y: Math.round(cy + Math.sin(rad) * ry),
        illuminated: isCenterMastered || isTermMastered(c.phrase)
      });
    });

    // 2. East: Synonyms (up to 4)
    const synSource =
      aiData?.synonyms && aiData.synonyms.length > 0
        ? aiData.synonyms.slice(0, 4)
        : (item.synonyms || []).slice(0, 4).map((s, idx) => ({
            term: s,
            level: idx === 0 ? 'B2' : idx === 1 ? 'C1' : 'C2',
            vi: 'Từ đồng nghĩa học thuật'
          }));

    const eastAngles = synSource.length === 1
      ? [0]
      : synSource.length === 2
        ? [-24, 24]
        : synSource.length === 3
          ? [-32, 0, 32]
          : [-38, -13, 13, 38];

    synSource.forEach((s, idx) => {
      const rad = (eastAngles[idx] * Math.PI) / 180;
      const rx = 285;
      const ry = 170;
      result.push({
        id: `syn_${idx}`,
        label: s.term,
        sublabel: s.level || 'C1',
        vi: s.vi,
        branch: 'synonym',
        x: Math.round(cx + Math.cos(rad) * rx),
        y: Math.round(cy + Math.sin(rad) * ry),
        illuminated: isTermMastered(s.term)
      });
    });

    // 3. West: Antonyms (up to 3)
    const antSource =
      aiData?.antonyms && aiData.antonyms.length > 0
        ? aiData.antonyms.slice(0, 3)
        : (item.antonyms || []).slice(0, 3).map((a) => ({
            term: a,
            vi: 'Từ trái nghĩa tương phản'
          }));

    const westAngles = antSource.length === 1
      ? [180]
      : antSource.length === 2
        ? [156, 204]
        : [148, 180, 212];

    antSource.forEach((a, idx) => {
      const rad = (westAngles[idx] * Math.PI) / 180;
      const rx = 285;
      const ry = 165;
      result.push({
        id: `ant_${idx}`,
        label: a.term,
        sublabel: 'Antonym',
        vi: a.vi,
        branch: 'antonym',
        x: Math.round(cx + Math.cos(rad) * rx),
        y: Math.round(cy + Math.sin(rad) * ry),
        illuminated: isTermMastered(a.term)
      });
    });

    // 4. South: Word Family / Register Anchors (up to 3)
    const familySource =
      aiData?.wordFamily && aiData.wordFamily.length > 0
        ? aiData.wordFamily.slice(0, 3)
        : [
            {
              term: entry.academic_nuance?.register || 'Academic Register',
              pos: 'Register',
              vi: entry.feynman_explanation || 'Ngữ cảnh học thuật IELTS Writing & Speaking'
            },
            ...(item.tags || []).slice(0, 2).map((tag) => ({
              term: `#${tag}`,
              pos: 'Topic',
              vi: `Chủ đề chuyên ngành: ${tag}`
            }))
          ];

    const southAngles = familySource.length === 1
      ? [90]
      : familySource.length === 2
        ? [65, 115]
        : [54, 90, 126];

    familySource.forEach((f, idx) => {
      const rad = (southAngles[idx] * Math.PI) / 180;
      const rx = 240;
      const ry = 172;
      result.push({
        id: `fam_${idx}`,
        label: f.term,
        sublabel: f.pos,
        vi: f.vi,
        branch: 'family',
        x: Math.round(cx + Math.cos(rad) * rx),
        y: Math.round(cy + Math.sin(rad) * ry),
        illuminated: isTermMastered(f.term)
      });
    });

    return result;
  }, [entry, item, aiData, isCenterMastered, masteredSet]);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || nodes[0];
  const illuminatedCount = nodes.filter((n) => n.illuminated).length;

  const handleExpandWithGemini = async () => {
    setIsExpanding(true);
    setExpandError(null);
    try {
      const resp = await fetch('/api/word-constellation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word: entry.word,
          pos: entry.pos || item.pos,
          meaning: entry.core_meaning_vi || item.meaning
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || (!data.synonyms && !data.collocations)) {
        throw new Error(data?.message || 'Không thể mở rộng hải đồ bằng AI lúc này.');
      }
      const normalized: AiConstellationData = {
        synonyms: Array.isArray(data.synonyms) ? data.synonyms : [],
        antonyms: Array.isArray(data.antonyms) ? data.antonyms : [],
        collocations: Array.isArray(data.collocations) ? data.collocations : [],
        wordFamily: Array.isArray(data.wordFamily) ? data.wordFamily : [],
        nuanceTipVi: typeof data.nuanceTipVi === 'string' ? data.nuanceTipVi : ''
      };
      constellationCache.set(wordKey, normalized);
      setAiData(normalized);
    } catch (err: any) {
      setExpandError(err?.message || 'Lỗi mở rộng hải đồ AI. Vui lòng thử lại.');
    } finally {
      setIsExpanding(false);
    }
  };

  const handleIlluminateNode = (node: MapNode) => {
    if (node.id === 'center' && onToggleCenterMastered) {
      onToggleCenterMastered();
      return;
    }
    const clean = node.label.replace(/^#/, '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    const current = getMasteredWordIds();
    const next = Array.from(new Set([...current, key]));
    saveMasteredWordIds(next);
    recordWordInteraction(key, clean, 'mastered', 'Cartography Word-Web', {
      meaning: node.vi,
      level: node.sublabel
    });
    setMasteredSet(new Set(next.map((w) => w.toLowerCase())));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('master-english-word-progress-changed'));
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Cartography Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#EAE2D1] border-2 border-[#181614] px-3.5 py-2.5">
        <div className="flex items-center gap-2 flex-wrap">
          <Compass className="w-4 h-4 text-[#C92532] shrink-0" />
          <span className="font-oswald font-bold uppercase tracking-wider text-xs text-[#181614]">
            HẢI ĐỒ TRI THỨC TỪ VỰNG
          </span>
          <span className="px-2 py-0.5 bg-[#181614] text-[#F1E7D3] font-mono text-[10px] font-bold">
            ★ ĐÃ THẮP SÁNG {illuminatedCount}/{nodes.length} ĐIỂM
          </span>
        </div>

        <button
          type="button"
          onClick={handleExpandWithGemini}
          disabled={isExpanding}
          className="px-3 py-1.5 bg-[#C92532] hover:bg-[#991D27] disabled:opacity-60 text-[#F1E7D3] border border-[#181614] shadow-[2px_2px_0_#181614] font-mono text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          {isExpanding ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          <span>
            {isExpanding
              ? 'Đang vẽ thêm hải đảo AI...'
              : aiData
                ? 'Vẽ lại Hải Đồ (Gemini AI)'
                : 'Mở Rộng Hải Đồ Bằng Gemini AI'}
          </span>
        </button>
      </div>

      {expandError && (
        <div className="px-3 py-2 bg-[#FDECEA] border border-[#C92532] text-[#991D27] text-xs font-bold">
          {expandError}
        </div>
      )}

      {/* VINTAGE NAUTICAL SVG MAP */}
      <div
        className="relative w-full border-2 border-[#181614] bg-[#F3E8D0] shadow-[inset_0_0_40px_rgba(92,70,40,0.18)] overflow-hidden"
      >
        <svg
          viewBox="0 0 800 490"
          className="w-full h-auto block select-none"
          role="img"
          aria-label={`Hải đồ liên kết từ vựng cho ${entry.word}`}
        >
          <defs>
            <radialGradient id="cartoVignette" cx="50%" cy="50%" r="65%">
              <stop offset="0%" stopColor="#FBF4E4" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#CBB58B" stopOpacity="0.45" />
            </radialGradient>
            <filter id="goldGlow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Parchment Vignette */}
          <rect x="0" y="0" width="800" height="490" fill="url(#cartoVignette)" />

          {/* Double Cartographic Border */}
          <rect x="10" y="10" width="780" height="470" fill="none" stroke="#2b2418" strokeWidth="2" />
          <rect x="16" y="16" width="768" height="458" fill="none" stroke="#493B2D" strokeWidth="0.8" strokeDasharray="6 4" />

          {/* Graticule Concentric Rings & Rhumb Lines */}
          <circle cx="400" cy="245" r="95" fill="none" stroke="#8C7656" strokeWidth="0.7" strokeDasharray="3 5" opacity="0.55" />
          <circle cx="400" cy="245" r="185" fill="none" stroke="#8C7656" strokeWidth="0.7" strokeDasharray="4 6" opacity="0.45" />
          <circle cx="400" cy="245" r="285" fill="none" stroke="#8C7656" strokeWidth="0.6" strokeDasharray="2 6" opacity="0.35" />
          <line x1="20" y1="245" x2="780" y2="245" stroke="#8C7656" strokeWidth="0.6" opacity="0.35" />
          <line x1="400" y1="20" x2="400" y2="470" stroke="#8C7656" strokeWidth="0.6" opacity="0.35" />

          {/* Cardinal Continent Labels */}
          <text x="400" y="34" textAnchor="middle" fill="#1E5E3A" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace" letterSpacing="2">
            ▲ N • COLLOCATIONS (PHỐI NGỮ)
          </text>
          <text x="400" y="466" textAnchor="middle" fill="#8A5A19" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace" letterSpacing="2">
            ▼ S • WORD FAMILY &amp; REGISTER
          </text>
          <text x="768" y="236" textAnchor="end" fill="#C92532" fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace" letterSpacing="1.5">
            E • SYNONYMS ▶
          </text>
          <text x="32" y="236" textAnchor="start" fill="#2C2520" fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace" letterSpacing="1.5">
            ◀ W • ANTONYMS
          </text>

          {/* Antique 8-Point Compass Rose (Bottom Left) */}
          <g transform="translate(68, 422)" opacity="0.7">
            <circle r="24" fill="none" stroke="#493B2D" strokeWidth="1" />
            <circle r="18" fill="none" stroke="#8C7656" strokeWidth="0.6" strokeDasharray="2 2" />
            <polygon points="0,-24 4,-4 0,-8 -4,-4" fill="#C92532" />
            <polygon points="0,24 4,4 0,8 -4,4" fill="#2b2418" />
            <polygon points="24,0 4,-4 8,0 4,4" fill="#2b2418" />
            <polygon points="-24,0 -4,-4 -8,0 -4,4" fill="#2b2418" />
            <circle r="3" fill="#C92532" />
          </g>

          {/* Trade Route Connector Arcs */}
          {nodes.slice(1).map((node, i) => {
            const style = BRANCH_COLORS[node.branch];
            const midX = (400 + node.x) / 2;
            const midY = (245 + node.y) / 2 - (node.y < 245 ? 14 : -14);
            return (
              <motion.path
                key={`edge_${node.id}`}
                d={`M 400 245 Q ${midX} ${midY} ${node.x} ${node.y}`}
                fill="none"
                stroke={node.illuminated ? '#C92532' : style.ink}
                strokeWidth={node.illuminated ? '2.2' : '1.3'}
                strokeDasharray={node.illuminated ? undefined : '5 4'}
                opacity={selectedNodeId === node.id ? 1 : node.illuminated ? 0.85 : 0.5}
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.45, delay: i * 0.04 }}
              />
            );
          })}

          {/* Satellite Island Nodes */}
          {nodes.slice(1).map((node, i) => {
            const style = BRANCH_COLORS[node.branch];
            const isSelected = selectedNodeId === node.id;
            const pillW = Math.min(182, Math.max(106, node.label.length * 7.6 + 26));
            const pillH = 38;

            return (
              <motion.g
                key={node.id}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.25, delay: 0.1 + i * 0.04 }}
                onClick={() => {
                  setSelectedNodeId(node.id);
                  speakWord(node.label.replace(/^#/, ''));
                }}
                style={{ cursor: 'pointer' }}
              >
                {node.illuminated && (
                  <rect
                    x={node.x - pillW / 2 - 4}
                    y={node.y - pillH / 2 - 4}
                    width={pillW + 8}
                    height={pillH + 8}
                    rx="4"
                    fill="none"
                    stroke="#D97706"
                    strokeWidth="2"
                    filter="url(#goldGlow)"
                    opacity="0.9"
                  />
                )}
                <rect
                  x={node.x - pillW / 2}
                  y={node.y - pillH / 2}
                  width={pillW}
                  height={pillH}
                  rx="2"
                  fill={isSelected ? '#181614' : node.illuminated ? '#FFF8E1' : style.fill}
                  stroke={isSelected ? '#C92532' : node.illuminated ? '#C92532' : style.ink}
                  strokeWidth={isSelected ? '2.5' : '1.5'}
                />
                <text
                  x={node.x}
                  y={node.y - 2}
                  textAnchor="middle"
                  fill={isSelected ? '#F1E7D3' : '#181614'}
                  fontSize="12"
                  fontWeight="800"
                  fontFamily="Georgia, Playfair Display, serif"
                >
                  {node.illuminated ? '★ ' : ''}
                  {node.label.length > 22 ? `${node.label.slice(0, 20)}…` : node.label}
                </text>
                <text
                  x={node.x}
                  y={node.y + 12}
                  textAnchor="middle"
                  fill={isSelected ? '#E8C589' : style.ink}
                  fontSize="9"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {node.sublabel.toUpperCase()}
                </text>
              </motion.g>
            );
          })}

          {/* Center Capital Star Node */}
          <g
            onClick={() => {
              setSelectedNodeId('center');
              speakWord(entry.word);
            }}
            style={{ cursor: 'pointer' }}
          >
            {nodes[0].illuminated && (
              <circle
                cx="400"
                cy="245"
                r="62"
                fill="none"
                stroke="#D97706"
                strokeWidth="3"
                filter="url(#goldGlow)"
              />
            )}
            <circle cx="400" cy="245" r="54" fill="#181614" stroke="#C92532" strokeWidth="3" />
            <circle cx="400" cy="245" r="48" fill="none" stroke="#E8C589" strokeWidth="1" strokeDasharray="3 3" />
            <text
              x="400"
              y="241"
              textAnchor="middle"
              fill="#FBF4E4"
              fontSize={entry.word.length > 11 ? '14' : '17'}
              fontWeight="900"
              fontFamily="Georgia, Playfair Display, serif"
            >
              {entry.word}
            </text>
            <text
              x="400"
              y="260"
              textAnchor="middle"
              fill="#E8C589"
              fontSize="9.5"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              {(entry.cefr_level || item.level || 'C1').toUpperCase()} {nodes[0].illuminated ? '• ★' : ''}
            </text>
          </g>
        </svg>
      </div>

      {/* CARTOGRAPHER'S LEGEND INSPECTOR CARD */}
      <div className="p-3.5 bg-[#FAF4E8] border-2 border-[#181614] shadow-[3px_3px_0_#181614] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="px-2 py-0.5 text-[10px] font-mono font-bold uppercase text-[#FBF4E4]"
              style={{ backgroundColor: BRANCH_COLORS[selectedNode.branch].ink }}
            >
              {BRANCH_COLORS[selectedNode.branch].title}
            </span>
            <span className="font-mono text-[10px] font-bold text-[#51483D]">
              {selectedNode.sublabel}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <h4 className="font-serif font-black text-lg text-[#181614]">{selectedNode.label}</h4>
            <button
              type="button"
              onClick={() => speakWord(selectedNode.label.replace(/^#/, ''))}
              className="p-1 bg-[#E9DCC2] hover:bg-[#DCC9A8] border border-[#493B2D] text-[#181614] cursor-pointer"
              title="Nghe phát âm"
            >
              <Volume2 className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-xs sm:text-sm font-dm text-[#3D352B]">{selectedNode.vi}</p>
        </div>

        <button
          type="button"
          onClick={() => handleIlluminateNode(selectedNode)}
          className={`px-3.5 py-2 border-2 border-[#181614] font-mono text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
            selectedNode.illuminated
              ? 'bg-[#1E5E3A] text-[#F1E7D3]'
              : 'bg-[#E9DCC2] hover:bg-[#DCC9A8] text-[#181614]'
          }`}
        >
          {selectedNode.illuminated ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>Đã thắp sáng</span>
            </>
          ) : (
            <>
              <Star className="w-3.5 h-3.5 text-[#C92532]" />
              <span>Thắp sáng điểm này</span>
            </>
          )}
        </button>
      </div>

      {/* AI Nuance Tip Banner when expanded */}
      {aiData?.nuanceTipVi && (
        <div className="p-3 bg-[#E9DCC2] border border-[#493B2D] border-l-4 border-l-[#C92532] text-xs font-dm text-[#181614] leading-relaxed">
          <strong className="font-mono uppercase text-[10px] text-[#C92532] mr-1.5">
            🧭 Ghi chú sắc thái (Gemini AI):
          </strong>
          {aiData.nuanceTipVi}
        </div>
      )}
    </div>
  );
};
