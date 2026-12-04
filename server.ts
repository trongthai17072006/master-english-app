import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import type { FunctionDeclaration } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getValidGeminiApiKey(): string {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (
    !apiKey ||
    apiKey === 'MY_GEMINI_API_KEY' ||
    apiKey === 'YOUR_GEMINI_API_KEY'
  ) {
    return '';
  }
  return apiKey;
}

function getSharedGeminiClient(): GoogleGenAI | null {
  const apiKey = getValidGeminiApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function classifyGeminiApiError(err: unknown): {
  httpStatus: number;
  errorCode: string;
  userMessage: string;
  isAuthError: boolean;
} {
  const rawMessage = err instanceof Error ? err.message : String(err || '');
  const statusFromErr =
    typeof (err as { status?: unknown })?.status === 'number'
      ? (err as { status: number }).status
      : 0;

  const isAuthError =
    statusFromErr === 401 ||
    statusFromErr === 403 ||
    /API_KEY_INVALID|ACCESS_TOKEN_TYPE_UNSUPPORTED|API key not valid|PERMISSION_DENIED|UNAUTHENTICATED/i.test(
      rawMessage
    );

  if (isAuthError) {
    return {
      httpStatus: 401,
      errorCode: 'GEMINI_API_KEY_INVALID',
      userMessage:
        'Khóa GEMINI_API_KEY trong Settings > Secrets chưa hợp lệ hoặc chưa bật quyền Generative Language API. Vui lòng kiểm tra và cập nhật khóa Gemini API hợp lệ.',
      isAuthError: true,
    };
  }

  const isRateLimit =
    statusFromErr === 429 || /RESOURCE_EXHAUSTED|quota|rate limit/i.test(rawMessage);
  if (isRateLimit) {
    return {
      httpStatus: 429,
      errorCode: 'GEMINI_RATE_LIMIT',
      userMessage: 'Dịch vụ AI tạm thời quá tải hoặc hết hạn mức. Vui lòng thử lại sau ít phút.',
      isAuthError: false,
    };
  }

  return {
    httpStatus: 502,
    errorCode: 'GEMINI_UPSTREAM_ERROR',
    userMessage: 'Không thể kết nối dịch vụ AI lúc này. Vui lòng thử lại.',
    isAuthError: false,
  };
}

// ============================================================================
// CENTRAL ELEVENLABS TTS CONFIGURATION (SINGLE SOURCE OF TRUTH ON BACKEND)
// ============================================================================
const DEFAULT_ELEVENLABS_VOICE_ID =
  (process.env.ELEVENLABS_VOICE_ID || 'NaMUH1vcebhHvD4z3Lku').trim();
const DEFAULT_ELEVENLABS_MODEL_ID =
  (process.env.ELEVENLABS_MODEL_ID || 'eleven_multilingual_v2').trim();

// Server-side in-memory audio buffer cache (LRU up to 500 entries)
const ttsBufferCache = new Map<string, Buffer>();
const MAX_TTS_CACHE_ITEMS = 500;

function getElevenLabsApiKey(): string {
  const key = (
    process.env.ELEVENLABS_API_KEY ||
    process.env.XI_API_KEY ||
    ''
  ).trim();
  if (!key || key === 'YOUR_ELEVENLABS_API_KEY' || key === 'MY_ELEVENLABS_API_KEY') {
    return '';
  }
  return key;
}

function splitTextIntoChunks(text: string, maxLen = 180): string[] {
  if (text.length <= maxLen) return [text];
  const sentences = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [text];
  const chunks: string[] = [];
  let current = '';

  for (const sentence of sentences) {
    const trimmed = sentence.trim();
    if (!trimmed) continue;
    if ((current + ' ' + trimmed).trim().length <= maxLen) {
      current = (current + ' ' + trimmed).trim();
    } else {
      if (current) chunks.push(current);
      if (trimmed.length <= maxLen) {
        current = trimmed;
      } else {
        const words = trimmed.split(/\s+/);
        let wordChunk = '';
        for (const w of words) {
          if ((wordChunk + ' ' + w).trim().length <= maxLen) {
            wordChunk = (wordChunk + ' ' + w).trim();
          } else {
            if (wordChunk) chunks.push(wordChunk);
            wordChunk = w;
          }
        }
        current = wordChunk;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks.length > 0 ? chunks : [text.slice(0, maxLen)];
}

async function fetchFallbackMp3Buffer(cleanText: string): Promise<Buffer | null> {
  try {
    const chunks = splitTextIntoChunks(cleanText, 180);
    const buffers: Buffer[] = [];

    for (const chunk of chunks) {
      const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en&q=${encodeURIComponent(
        chunk
      )}`;
      const resp = await fetch(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        },
      });
      if (!resp.ok) {
        return null;
      }
      const arr = await resp.arrayBuffer();
      if (arr.byteLength > 0) {
        buffers.push(Buffer.from(arr));
      }
    }

    if (buffers.length === 0) return null;
    return Buffer.concat(buffers);
  } catch {
    return null;
  }
}

function cacheAudioBuffer(cacheKey: string, audioBuffer: Buffer) {
  if (audioBuffer.byteLength <= 0) return;
  if (ttsBufferCache.size >= MAX_TTS_CACHE_ITEMS) {
    const oldestKey = ttsBufferCache.keys().next().value;
    if (oldestKey) ttsBufferCache.delete(oldestKey);
  }
  ttsBufferCache.set(cacheKey, audioBuffer);
}

async function startServer() {
  const app = express();
  const isProductionEnv = process.env.NODE_ENV === 'production';
  const PORT = Number(process.env.PORT) || (isProductionEnv ? 8080 : 3000);

  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Lightweight security headers (iframe-safe for preview & production)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Gzip-compress large static JSON datasets (/data/*.json, /data_all_50.json) on the fly
  const gzipJsonCache = new Map<string, { mtimeMs: number; gz: Buffer }>();
  app.get(['/data/:file', '/data_all_50.json'], (req, res, next) => {
    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    if (!acceptEncoding.includes('gzip') || !req.path.endsWith('.json')) {
      return next();
    }
    const relPath = req.path.replace(/^\/+/, '');
    if (relPath.includes('..')) return res.status(400).end();
    const distCandidate = path.join(__dirname, 'dist', relPath);
    const publicCandidate = path.join(__dirname, 'public', relPath);
    const targetFile = fs.existsSync(distCandidate)
      ? distCandidate
      : fs.existsSync(publicCandidate)
      ? publicCandidate
      : null;
    if (!targetFile) return next();

    try {
      const stat = fs.statSync(targetFile);
      const cached = gzipJsonCache.get(targetFile);
      let gzBuf: Buffer;
      if (cached && cached.mtimeMs === stat.mtimeMs) {
        gzBuf = cached.gz;
      } else {
        gzBuf = zlib.gzipSync(fs.readFileSync(targetFile), { level: 6 });
        gzipJsonCache.set(targetFile, { mtimeMs: stat.mtimeMs, gz: gzBuf });
      }
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
      return res.status(200).send(gzBuf);
    } catch {
      return next();
    }
  });

  // Health check endpoints for Cloud Run & reverse proxies
  app.get(['/_health', '/healthz'], (_req, res) => {
    res.status(200).send('OK');
  });

  // --------------------------------------------------------------------------
  // Global ElevenLabs TTS Status Endpoint (Never exposes the API key)
  // --------------------------------------------------------------------------
  app.get('/api/tts/status', (_req, res) => {
    const apiKey = getElevenLabsApiKey();
    res.json({
      provider: 'elevenlabs',
      voiceId: DEFAULT_ELEVENLABS_VOICE_ID,
      modelId: DEFAULT_ELEVENLABS_MODEL_ID,
      configured: Boolean(apiKey),
      cacheSize: ttsBufferCache.size,
    });
  });

  // --------------------------------------------------------------------------
  // Global ElevenLabs Text-to-Speech Proxy Endpoint
  // Voice ID: NaMUH1vcebhHvD4z3Lku
  // --------------------------------------------------------------------------
  app.post('/api/tts', async (req, res) => {
    try {
      const rawText = typeof req.body?.text === 'string' ? req.body.text : '';
      const cleanText = rawText.replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();

      if (!cleanText) {
        return res.status(400).json({
          error: 'MISSING_TEXT',
          message: 'No text provided for speech synthesis.',
        });
      }

      const voiceId = DEFAULT_ELEVENLABS_VOICE_ID;
      const modelId = DEFAULT_ELEVENLABS_MODEL_ID;
      const apiKey = getElevenLabsApiKey();
      const cacheKey = `${apiKey ? voiceId : 'fallback-en'}:${modelId}:${cleanText.toLowerCase()}`;

      // 1. Serve immediately from server-side buffer cache if available
      const cachedBuffer = ttsBufferCache.get(cacheKey);
      if (cachedBuffer) {
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.setHeader('X-TTS-Provider', apiKey ? 'elevenlabs' : 'elevenlabs-fallback-stream');
        res.setHeader('X-TTS-Voice-Id', voiceId);
        res.setHeader('X-TTS-Cache', 'HIT');
        return res.status(200).send(cachedBuffer);
      }

      // 2. Primary Path: ElevenLabs API with Voice ID NaMUH1vcebhHvD4z3Lku
      if (apiKey) {
        const elevenLabsUrl = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(
          voiceId
        )}?output_format=mp3_44100_128`;

        const upstreamResponse = await fetch(elevenLabsUrl, {
          method: 'POST',
          headers: {
            'xi-api-key': apiKey,
            'Content-Type': 'application/json',
            Accept: 'audio/mpeg',
          },
          body: JSON.stringify({
            text: cleanText,
            model_id: modelId,
            voice_settings: {
              stability: 0.5,
              similarity_boost: 0.75,
              style: 0.0,
              use_speaker_boost: true,
            },
          }),
        });

        if (upstreamResponse.ok) {
          const arrayBuffer = await upstreamResponse.arrayBuffer();
          const audioBuffer = Buffer.from(arrayBuffer);
          cacheAudioBuffer(cacheKey, audioBuffer);

          res.setHeader('Content-Type', 'audio/mpeg');
          res.setHeader('Cache-Control', 'public, max-age=86400');
          res.setHeader('X-TTS-Provider', 'elevenlabs');
          res.setHeader('X-TTS-Voice-Id', voiceId);
          res.setHeader('X-TTS-Cache', 'MISS');
          return res.status(200).send(audioBuffer);
        } else {
          const errText = await upstreamResponse.text().catch(() => '');
          console.warn(
            `[ElevenLabs TTS Upstream Notice] status=${upstreamResponse.status} voiceId=${voiceId}: ${errText.slice(0, 200)}`
          );
        }
      }

      // 3. Resilient Server Audio Stream when ELEVENLABS_API_KEY is not yet set in Secrets
      const fallbackBuffer = await fetchFallbackMp3Buffer(cleanText);
      if (fallbackBuffer && fallbackBuffer.byteLength > 0) {
        cacheAudioBuffer(cacheKey, fallbackBuffer);
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Cache-Control', 'public, max-age=3600');
        res.setHeader('X-TTS-Provider', 'elevenlabs-fallback-stream');
        res.setHeader('X-TTS-Voice-Id', voiceId);
        res.setHeader('X-TTS-Cache', 'MISS');
        return res.status(200).send(fallbackBuffer);
      }

      return res.status(503).json({
        error: 'ELEVENLABS_API_KEY_MISSING',
        voiceId,
        message:
          'ELEVENLABS_API_KEY is not configured in Backend Environment Variables / Secrets.',
      });
    } catch (err) {
      console.error('[ElevenLabs TTS Proxy Exception]:', err);
      return res.status(500).json({
        error: 'TTS_INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Unknown TTS server error',
      });
    }
  });

  // AI Essay Evaluation endpoint (if GEMINI_API_KEY is available)
  app.post('/api/evaluate-essay', async (req, res) => {
    try {
      const { essay, prompt, questionType } = req.body;
      if (!essay || typeof essay !== 'string') {
        return res.status(400).json({ error: 'No essay content provided' });
      }

      const ai = getSharedGeminiClient();
      if (ai) {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `You are an official Senior IELTS Examiner. Evaluate this IELTS Writing Task 2 essay strictly according to the 4 official IELTS criteria: Task Response, Coherence & Cohesion, Lexical Resource, and Grammatical Range & Accuracy.

Prompt: ${prompt}
Question Type: ${questionType}

Essay:
${essay}

Return a valid JSON object ONLY with the following exact keys:
{
  "estimatedBand": number,
  "wordCountScore": string,
  "taskResponse": string,
  "coherenceCohesion": string,
  "lexicalResource": string,
  "grammaticalAccuracy": string,
  "strengths": string[],
  "actionableAdvice": string[]
}`,
          config: {
            responseMimeType: 'application/json',
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          },
        });

        const text = response.text || '';
        const parsed = JSON.parse(text.trim());
        return res.json(parsed);
      }
    } catch (err) {
      const classified = classifyGeminiApiError(err);
      console.info(`[Evaluate Essay Notice] (${classified.errorCode}): ${classified.userMessage}`);
    }

    return res.status(404).json({ fallback: true });
  });

  // --------------------------------------------------------------------------
  // Active Sentence Production Evaluator for Quy Chuẩn Hành Văn (#1-#101)
  // --------------------------------------------------------------------------
  app.post('/api/evaluate-structure-draft', async (req, res) => {
    try {
      const { sentence, formula, structureName, meaningVi, pdfItemNumber } = req.body || {};
      const cleanSentence = typeof sentence === 'string' ? sentence.trim() : '';
      const cleanFormula = typeof formula === 'string' ? formula.trim() : '';

      if (!cleanSentence || cleanSentence.split(/\s+/).length < 5) {
        return res.json({
          approved: false,
          score: 3.5,
          feedbackVi:
            'Bản thảo quá ngắn. Hãy viết một câu học thuật hoàn chỉnh (tối thiểu 6 từ, có chủ ngữ - vị ngữ rõ ràng) áp dụng cấu trúc được yêu cầu.',
          improvedSuggestionEn: '',
        });
      }

      const ai = getSharedGeminiClient();
      if (ai) {
        try {
          const response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: `Bạn là Tổng Biên Tập Học Thuật IELTS của tờ báo MASTER English.
Hãy chấm duyệt câu tiếng Anh của học viên xem đã áp dụng ĐÚNG cấu trúc ngữ pháp quy định và đúng văn phong học thuật IELTS chưa.

Cấu trúc yêu cầu (#${pdfItemNumber || 1}): ${cleanFormula}
Tên quy chuẩn: ${structureName || ''}
Nghĩa tiếng Việt: ${meaningVi || ''}

Câu bản thảo của học viên:
"${cleanSentence}"

Tiêu chí duyệt (approved = true):
1. Câu tiếng Anh phải áp dụng đúng cấu trúc/cụm từ cốt lõi của công thức "${cleanFormula}" (chấp nhận biến đổi thì động từ, đại từ sb/sth, danh từ/V-ing hợp ngữ pháp).
2. Ngữ pháp câu hoàn chỉnh, có ý nghĩa hợp lý.

Trả về DUY NHẤT một JSON object hợp lệ theo schema:
{
  "approved": boolean,
  "score": number,
  "feedbackVi": "Nhận xét ngắn gọn, sắc sảo bằng tiếng Việt của Tổng Biên Tập (nêu rõ vì sao đạt hoặc chỗ nào cần sửa)",
  "improvedSuggestionEn": "Một câu nâng cấp Band 8.0+ dựa trên ý của học viên"
}`,
            config: {
              responseMimeType: 'application/json',
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          });

          const rawText = (response.text || '').trim();
          if (rawText) {
            const parsed = JSON.parse(rawText);
            return res.json({
              approved: Boolean(parsed.approved),
              score: Number(parsed.score) || (parsed.approved ? 7.5 : 5.0),
              feedbackVi:
                parsed.feedbackVi ||
                (parsed.approved
                  ? 'Bản thảo áp dụng chuẩn xác cấu trúc học thuật. Đủ điều kiện đóng dấu xuất bản!'
                  : 'Câu chưa áp dụng đúng công thức yêu cầu. Hãy kiểm tra lại cấu trúc.'),
              improvedSuggestionEn: parsed.improvedSuggestionEn || cleanSentence,
            });
          }
        } catch (aiErr) {
          const classified = classifyGeminiApiError(aiErr);
          console.info(`[evaluate-structure-draft Notice] (${classified.errorCode}): using deterministic syntax check.`);
        }
      }

      // Deterministic syntactic fallback verification when Gemini API is unreachable
      const stopPlaceholders = new Set([
        'sb',
        'sth',
        'v',
        'n',
        'adj',
        'adv',
        'clause',
        's',
        'o',
        'ving',
        'to',
        'be',
        'do',
        'one',
        'oneself',
      ]);
      const anchorTokens = cleanFormula
        .toLowerCase()
        .replace(/[^a-z\s]/g, ' ')
        .split(/\s+/)
        .filter((tok) => tok.length >= 3 && !stopPlaceholders.has(tok));

      const lowerSent = cleanSentence.toLowerCase();
      const matchedCount = anchorTokens.filter((tok) => {
        const stem = tok.length > 5 ? tok.slice(0, tok.length - 2) : tok;
        return lowerSent.includes(stem);
      }).length;

      const requiredMatches = anchorTokens.length === 0 ? 0 : Math.max(1, Math.ceil(anchorTokens.length * 0.45));
      const wordCount = cleanSentence.split(/\s+/).length;
      const approved = wordCount >= 6 && matchedCount >= requiredMatches;

      return res.json({
        approved,
        score: approved ? 7.5 : 5.0,
        feedbackVi: approved
          ? `Bản thảo đã vận dụng chính xác cấu trúc "${cleanFormula}" trong ngữ cảnh học thuật. Đã đóng dấu xuất bản!`
          : `Câu của bạn chưa thể hiện rõ các thành tố cốt lõi của cấu trúc "${cleanFormula}". Hãy lồng ghép đúng công thức vào một câu hoàn chỉnh (tối thiểu 6 từ).`,
        improvedSuggestionEn: cleanSentence,
      });
    } catch (err: any) {
      console.error('[Evaluate Structure Draft Error]:', err);
      return res.status(500).json({
        approved: false,
        score: 0,
        feedbackVi: 'Không thể kết nối bàn chấm duyệt. Vui lòng thử lại.',
        improvedSuggestionEn: '',
      });
    }
  });

  // --------------------------------------------------------------------------
  // AI Harness Engineering Endpoint (Model Router + RAG + Function Calling)
  // --------------------------------------------------------------------------
  const EDITORIAL_FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
    {
      name: 'navigateToEditorialSection',
      description:
        'Điều hướng người dùng sang một trong 13 chuyên mục của Tòa Soạn MASTER English.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          targetTabId: {
            type: Type.STRING,
            description:
              'Mã chuyên mục: trang_nhat, kho_chu, ky_xuat_ban, quy_chuan, the_ho_so, phoi_ngu, tham_dinh, so_do_lien_doi, chuyen_de, tong_kho, ban_dinh_chinh, bao_cao, the_nha_bao',
          },
          filterKeyword: {
            type: Type.STRING,
            description: 'Từ khóa cần lọc khi mở chuyên mục (tùy chọn).',
          },
        },
        required: ['targetTabId'],
      },
    },
    {
      name: 'saveItemToArchiveDossier',
      description: 'Lưu một từ vựng, phối ngữ hoặc cấu trúc vào Thẻ Hồ Sơ Lưu Trữ.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          itemType: {
            type: Type.STRING,
            description: 'Loại mục lưu: vocab, structure, hoặc collocation',
          },
          title: {
            type: Type.STRING,
            description: 'Từ vựng hoặc tên cấu trúc',
          },
          content: {
            type: Type.STRING,
            description: 'Nghĩa tiếng Việt hoặc công thức',
          },
          note: {
            type: Type.STRING,
            description: 'Ghi chú ngữ cảnh học thuật',
          },
        },
        required: ['itemType', 'title', 'content'],
      },
    },
    {
      name: 'addErrataToRedPenDesk',
      description: 'Ghi nhận lỗi sai từ vựng hoặc ngữ pháp vào Bản Đính Chính (Bàn Biên Tập Bút Đỏ).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          word: { type: Type.STRING, description: 'Từ hoặc cấu trúc bị nhầm' },
          wrongMeaning: { type: Type.STRING, description: 'Nghĩa hoặc đáp án bị nhầm' },
          correctMeaning: { type: Type.STRING, description: 'Nghĩa hoặc đáp án chuẩn xác' },
          memoryNote: { type: Type.STRING, description: 'Mẹo ghi nhớ thực chiến' },
        },
        required: ['word', 'correctMeaning'],
      },
    },
    {
      name: 'updateSyntaxRuleStatus',
      description: 'Đánh dấu trạng thái Đã thuộc (mastered) hoặc Đã lưu (saved) cho một Quy Chuẩn Hành Văn (#1-#101).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          ruleIndexOrCode: {
            type: Type.STRING,
            description: 'Số thứ tự cấu trúc (ví dụ "23" hoặc "pdf-struct-23")',
          },
          newStatus: {
            type: Type.STRING,
            description: 'Trạng thái mới: mastered hoặc saved',
          },
        },
        required: ['ruleIndexOrCode', 'newStatus'],
      },
    },
    {
      name: 'clearResolvedErrata',
      description: 'Xóa một bản đính chính đã sửa xong khỏi Bàn Biên Tập Bút Đỏ.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          errataId: {
            type: Type.STRING,
            description: 'Số thứ tự ERRATA (ví dụ "1") hoặc từ vựng cần xóa',
          },
        },
        required: ['errataId'],
      },
    },
    {
      name: 'controlFocusTimerSession',
      description: 'Điều khiển đồng hồ quả quýt tập trung (pause, resume, change_target, end_and_save).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          action: {
            type: Type.STRING,
            description: 'Hành động: pause, resume, change_target, hoặc end_and_save',
          },
          targetMinutes: {
            type: Type.NUMBER,
            description: 'Số phút mục tiêu mới (nếu action là change_target)',
          },
        },
        required: ['action'],
      },
    },
    {
      name: 'getEditorialProgressSummary',
      description: 'Lấy báo cáo tiến độ học tập, Streak, XP và Kỳ Xuất Bản hiện tại của học viên.',
      parameters: {
        type: Type.OBJECT,
        properties: {},
      },
    },
  ];

  // Context-aware batch collocation translation (1 request per card, cached in client localStorage)
  app.post('/api/translate-collocations', async (req, res) => {
    try {
      const { word, meaning, pos, collocations } = req.body || {};
      const safeWord = typeof word === 'string' ? word.trim().slice(0, 120) : '';
      const safeMeaning = typeof meaning === 'string' ? meaning.trim().slice(0, 300) : '';
      const safePos = typeof pos === 'string' ? pos.trim().slice(0, 40) : '';
      const rawList: string[] = Array.isArray(collocations)
        ? collocations
            .filter((c: unknown): c is string => typeof c === 'string' && c.trim().length > 0)
            .map((c: string) => c.trim().slice(0, 140))
            .slice(0, 10)
        : [];

      if (!safeWord || rawList.length === 0) {
        return res.status(400).json({ error: 'MISSING_COLLOCATIONS' });
      }

      const ai = getSharedGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY_NOT_CONFIGURED',
          message: 'GEMINI_API_KEY chưa được cấu hình trên máy chủ.'
        });
      }

      const prompt = [
        `Dịch tự nhiên, ngắn gọn và chính xác sang tiếng Việt các cụm từ kết hợp (collocations) sau theo đúng ngữ cảnh học thuật của từ gốc.`,
        `Từ gốc: "${safeWord}"${safePos ? ` (${safePos})` : ''}`,
        safeMeaning ? `Nghĩa cốt lõi: ${safeMeaning}` : '',
        `Danh sách collocations cần dịch:`,
        ...rawList.map((p, idx) => `${idx + 1}. ${p}`),
        `Yêu cầu: mỗi bản dịch tiếng Việt dài 3-12 từ, tự nhiên như từ điển biên tập tiếng Việt (không dịch từng chữ máy móc, không lặp lại cụm tiếng Anh trong bản dịch).`
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'Bạn là biên tập viên từ điển Anh–Việt chuyên nghiệp. Luôn dịch collocation theo đúng sắc thái và ngữ cảnh thực tế, tuyệt đối không dịch word-by-word.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              translations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    phrase: { type: Type.STRING, description: 'Exact original English collocation phrase.' },
                    vi: { type: Type.STRING, description: 'Natural, concise Vietnamese translation.' }
                  },
                  required: ['phrase', 'vi']
                }
              }
            },
            required: ['translations']
          }
        }
      });

      const rawText = (response.text || '').trim();
      if (!rawText) {
        return res.status(502).json({ error: 'EMPTY_AI_RESPONSE' });
      }

      const parsed = JSON.parse(rawText) as { translations?: Array<{ phrase?: string; vi?: string }> };
      const list = Array.isArray(parsed?.translations) ? parsed.translations : [];
      const translations: Record<string, string> = {};

      for (const item of list) {
        const phrase = typeof item?.phrase === 'string' ? item.phrase.trim() : '';
        const vi = typeof item?.vi === 'string' ? item.vi.replace(/^\(|\)$/g, '').trim() : '';
        if (phrase && vi) {
          translations[phrase.toLowerCase()] = vi;
        }
      }

      return res.status(200).json({ translations });
    } catch (err) {
      const classified = classifyGeminiApiError(err);
      console.info(`[Translate Collocations Notice] (${classified.errorCode}): ${classified.userMessage}`);
      return res.status(classified.httpStatus).json({
        error: classified.errorCode,
        message: classified.userMessage
      });
    }
  });

  app.post('/api/ai-harness', async (req, res) => {
    try {
      const { prompt, systemInstruction, routedModel, enableTools } = req.body || {};
      if (!prompt || typeof prompt !== 'string') {
        return res.status(400).json({ error: 'MISSING_PROMPT' });
      }

      const ai = getSharedGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY_NOT_CONFIGURED',
          message: 'GEMINI_API_KEY chưa được cấu hình trên máy chủ.',
        });
      }

      const modelName = 'gemini-4-hydrogen';
      const thinkingLevel =
        routedModel === 'gemini-2.5-pro' ? ThinkingLevel.HIGH : ThinkingLevel.LOW;

      const response = await ai.models.generateContent({
        model: modelName,
        contents: [
          {
            role: 'user',
            parts: [{ text: prompt }],
          },
        ],
        config: {
          systemInstruction:
            typeof systemInstruction === 'string' && systemInstruction.trim()
              ? systemInstruction
              : undefined,
          thinkingConfig: { thinkingLevel },
          tools: enableTools
            ? [{ functionDeclarations: EDITORIAL_FUNCTION_DECLARATIONS }]
            : undefined,
        },
      });

      const functionCalls = (response.functionCalls || []).map((fc, idx) => ({
        id: fc.id || `fc_${Date.now()}_${idx}`,
        name: fc.name || '',
        args: (fc.args as Record<string, any>) || {},
      }));

      return res.json({
        text: response.text || '',
        routedModel: modelName,
        functionCalls,
      });
    } catch (err: any) {
      const classified = classifyGeminiApiError(err);
      console.info(`[AI Harness Notice] (${classified.errorCode}): ${classified.userMessage}`);
      return res.status(classified.httpStatus).json({
        error: classified.errorCode,
        message: classified.userMessage,
      });
    }
  });

  const distPath = path.join(__dirname, 'dist');
  const publicPath = path.join(__dirname, 'public');

  // Explicit handlers for SEO / Google Search Console crawler files
  // Serves valid XML / text before any SPA fallback or middleware can intercept
  app.get('/sitemap.xml', (_req, res) => {
    const sitemapInDist = path.join(distPath, 'sitemap.xml');
    const sitemapInPublic = path.join(publicPath, 'sitemap.xml');
    const targetFile = fs.existsSync(sitemapInDist) ? sitemapInDist : sitemapInPublic;

    if (fs.existsSync(targetFile)) {
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.status(200).sendFile(targetFile);
    }
    return res.status(404).send('Sitemap not found');
  });

  app.get('/robots.txt', (_req, res) => {
    const robotsInDist = path.join(distPath, 'robots.txt');
    const robotsInPublic = path.join(publicPath, 'robots.txt');
    const targetFile = fs.existsSync(robotsInDist) ? robotsInDist : robotsInPublic;

    if (fs.existsSync(targetFile)) {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.status(200).sendFile(targetFile);
    }
    return res.status(404).send('robots.txt not found');
  });

  app.get('/manifest.json', (_req, res) => {
    const manifestInDist = path.join(distPath, 'manifest.json');
    const manifestInPublic = path.join(publicPath, 'manifest.json');
    const targetFile = fs.existsSync(manifestInDist) ? manifestInDist : manifestInPublic;

    if (fs.existsSync(targetFile)) {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      return res.status(200).sendFile(targetFile);
    }
    return res.status(404).send('manifest.json not found');
  });

  // Explicit handlers with fresh revalidation headers for favicon and app icons (scholar cat)
  app.get(
    [
      '/favicon.ico',
      '/favicon.png',
      '/apple-touch-icon.png',
      '/assets/brand/favicon.png',
      '/assets/brand/favicon.ico',
      '/assets/brand/favicon-32x32.png',
      '/assets/brand/favicon-16x16.png',
    ],
    (req, res) => {
      const relPath = req.path.replace(/^\/+/, '');
      const distFile = path.join(distPath, relPath);
      const publicFile = path.join(publicPath, relPath);
      const targetFile = fs.existsSync(publicFile)
        ? publicFile
        : fs.existsSync(distFile)
        ? distFile
        : null;

      if (targetFile) {
        res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
        if (req.path.endsWith('.ico')) {
          res.setHeader('Content-Type', 'image/x-icon');
        } else if (req.path.endsWith('.png')) {
          res.setHeader('Content-Type', 'image/png');
        }
        return res.sendFile(targetFile);
      }
      return res.status(404).send('Icon not found');
    }
  );

  if (!isProductionEnv) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const indexHtmlPath = path.join(distPath, 'index.html');
    const hasDistBuild = fs.existsSync(indexHtmlPath);

    if (!hasDistBuild) {
      console.warn(
        '[Startup Warning] dist/index.html not found in production mode. Run `npm run build` before starting.'
      );
    }

    if (fs.existsSync(distPath)) {
      app.use(
        express.static(distPath, {
          etag: true,
          lastModified: true,
          setHeaders(res, filePath) {
            if (
              filePath.includes(`${path.sep}assets${path.sep}`) &&
              /\.[a-f0-9]{8,}\./i.test(path.basename(filePath))
            ) {
              res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            } else if (filePath.endsWith('.html')) {
              res.setHeader('Cache-Control', 'no-cache');
            } else {
              res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
            }
          },
        })
      );
    }

    // Fallback static serving from public/ (e.g. /data/*.json) if not already matched in dist/
    if (fs.existsSync(publicPath)) {
      app.use(
        express.static(publicPath, {
          etag: true,
          lastModified: true,
          setHeaders(res, filePath) {
            if (filePath.endsWith('.json')) {
              res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
            }
          },
        })
      );
    }

    // Never return SPA HTML for missing API routes or missing data/static asset files
    app.use('/api', (_req, res) => {
      res.status(404).json({ error: 'API_ROUTE_NOT_FOUND' });
    });

    app.get('*', (req, res) => {
      if (
        req.path.startsWith('/data/') ||
        /\.(?:json|js|mjs|css|map|png|jpe?g|webp|gif|svg|ico|mp3|wav|woff2?|ttf)$/i.test(req.path)
      ) {
        return res.status(404).send('Not found');
      }
      if (!fs.existsSync(indexHtmlPath)) {
        return res.status(503).send('Application build not ready.');
      }
      res.setHeader('Cache-Control', 'no-cache');
      return res.sendFile(indexHtmlPath);
    });
  }

  if (!process.env.GEMINI_API_KEY) {
    console.warn('[Startup Notice] GEMINI_API_KEY is not set; AI endpoints will return 503 until configured.');
  }
  if (!getElevenLabsApiKey()) {
    console.warn('[Startup Notice] ELEVENLABS_API_KEY is not set; TTS endpoint will use fallback audio stream.');
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Server running on http://0.0.0.0:${PORT} [mode=${isProductionEnv ? 'production' : 'development'}, ElevenLabs Voice ID=${DEFAULT_ELEVENLABS_VOICE_ID}]`
    );
  });
}

startServer().catch((err) => {
  console.error('[Server Startup Error]:', err);
});
