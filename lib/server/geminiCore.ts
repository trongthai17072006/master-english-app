import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import type { FunctionDeclaration } from '@google/genai';
import { metric } from '@vercel/functions';

export const GEMINI_MODEL = 'gemini-4-hydrogen' as const;

export interface HandlerJsonResult<T = Record<string, unknown>> {
  status: number;
  body: T;
  headers?: Record<string, string>;
}

export function getValidGeminiApiKey(): string {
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

export function isGeminiConfigured(): boolean {
  return Boolean(getValidGeminiApiKey());
}

export function getSharedGeminiClient(): GoogleGenAI | null {
  const apiKey = getValidGeminiApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    vertexai: false,
  });
}

export function classifyGeminiApiError(err: unknown): {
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
        'Khóa GEMINI_API_KEY trên máy chủ chưa hợp lệ hoặc chưa bật quyền Generative Language API. Vui lòng kiểm tra biến môi trường GEMINI_API_KEY.',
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

  const isOverloaded =
    statusFromErr === 503 || /UNAVAILABLE|high demand|overloaded/i.test(rawMessage);
  if (isOverloaded) {
    return {
      httpStatus: 503,
      errorCode: 'GEMINI_OVERLOADED',
      userMessage: 'Máy chủ AI đang có lượng truy cập cao tạm thời. Vui lòng thử lại sau vài giây.',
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

async function generateContentResilient(
  ai: GoogleGenAI,
  params: Parameters<GoogleGenAI['models']['generateContent']>[0]
) {
  try {
    return await ai.models.generateContent(params);
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err || '');
    const status = typeof (err as { status?: unknown })?.status === 'number'
      ? (err as { status: number }).status
      : 0;
    const isTransient =
      status === 503 || status === 429 || /UNAVAILABLE|high demand|overloaded/i.test(rawMsg);
    if (!isTransient) throw err;
    return await ai.models.generateContent(params);
  }
}

export function parseJsonSafely<T>(rawText: string): T | null {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) return null;
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export const EDITORIAL_FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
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
    description:
      'Đánh dấu trạng thái Đã thuộc (mastered) hoặc Đã lưu (saved) cho một Quy Chuẩn Hành Văn (#1-#101).',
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
    description:
      'Điều khiển đồng hồ quả quýt tập trung (pause, resume, change_target, end_and_save).',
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
    description:
      'Lấy báo cáo tiến độ học tập, Streak, XP và Kỳ Xuất Bản hiện tại của học viên.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
];

function recordAiMetric(endpoint: string, outcome: string, startedAt: number): void {
  try {
    metric('ai.request.count', 1, { endpoint, outcome, model: GEMINI_MODEL });
    metric('ai.request.duration_ms', Math.round(performance.now() - startedAt), {
      endpoint,
      outcome,
      model: GEMINI_MODEL,
    });
  } catch {
    // Non-blocking metrics guard
  }
}

export async function handleAiHarness(payload: Record<string, unknown>): Promise<HandlerJsonResult> {
  const startedAt = performance.now();
  const prompt = typeof payload?.prompt === 'string' ? payload.prompt.trim().slice(0, 24000) : '';
  const systemInstruction =
    typeof payload?.systemInstruction === 'string'
      ? payload.systemInstruction.trim().slice(0, 8000)
      : '';
  const routedModel = typeof payload?.routedModel === 'string' ? payload.routedModel : '';
  const enableTools = Boolean(payload?.enableTools);
  const jsonMode = Boolean(payload?.jsonMode);

  if (!prompt) {
    recordAiMetric('ai_harness', 'bad_request', startedAt);
    return { status: 400, body: { error: 'MISSING_PROMPT' } };
  }

  const ai = getSharedGeminiClient();
  if (!ai) {
    recordAiMetric('ai_harness', 'unconfigured', startedAt);
    return {
      status: 503,
      body: {
        error: 'GEMINI_API_KEY_NOT_CONFIGURED',
        message: 'GEMINI_API_KEY chưa được cấu hình trên máy chủ.',
      },
    };
  }

  try {
    const thinkingConfig =
      routedModel === 'gemini-2.5-pro'
        ? { thinkingLevel: ThinkingLevel.LOW }
        : { thinkingBudget: 0 };

    const response = await generateContentResilient(ai, {
      model: GEMINI_MODEL,
      contents: [
        {
          role: 'user',
          parts: [{ text: prompt }],
        },
      ],
      config: {
        systemInstruction: systemInstruction || undefined,
        thinkingConfig,
        responseMimeType: jsonMode && !enableTools ? 'application/json' : undefined,
        tools: enableTools
          ? [{ functionDeclarations: EDITORIAL_FUNCTION_DECLARATIONS }]
          : undefined,
      },
    });

    const functionCalls = (response.functionCalls || []).map((fc, idx) => ({
      id: fc.id || `fc_${Date.now()}_${idx}`,
      name: fc.name || '',
      args: (fc.args as Record<string, unknown>) || {},
    }));

    recordAiMetric('ai_harness', 'success', startedAt);
    return {
      status: 200,
      body: {
        text: response.text || '',
        routedModel: GEMINI_MODEL,
        functionCalls,
      },
    };
  } catch (err) {
    const classified = classifyGeminiApiError(err);
    console.error(`[AI Harness Error] (${classified.errorCode}):`, err instanceof Error ? err.message : String(err));
    recordAiMetric('ai_harness', classified.errorCode.toLowerCase(), startedAt);
    return {
      status: classified.httpStatus,
      body: {
        error: classified.errorCode,
        message: classified.userMessage,
      },
    };
  }
}

export async function handleEvaluateEssay(payload: Record<string, unknown>): Promise<HandlerJsonResult> {
  const startedAt = performance.now();
  const essay = typeof payload?.essay === 'string' ? payload.essay.trim().slice(0, 16000) : '';
  const prompt = typeof payload?.prompt === 'string' ? payload.prompt.trim().slice(0, 2000) : '';
  const questionType =
    typeof payload?.questionType === 'string' ? payload.questionType.trim().slice(0, 200) : '';
  const targetCollocations = Array.isArray(payload?.targetCollocations)
    ? payload.targetCollocations
        .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
        .slice(0, 20)
    : [];

  if (!essay) {
    recordAiMetric('evaluate_essay', 'bad_request', startedAt);
    return { status: 400, body: { error: 'No essay content provided' } };
  }

  const ai = getSharedGeminiClient();
  if (!ai) {
    recordAiMetric('evaluate_essay', 'unconfigured', startedAt);
    return { status: 503, body: { fallback: true, error: 'GEMINI_API_KEY_NOT_CONFIGURED' } };
  }

  try {
    const response = await generateContentResilient(ai, {
      model: GEMINI_MODEL,
      contents: `You are an official Senior IELTS Examiner. Evaluate this IELTS Writing Task 2 essay strictly according to the 4 official IELTS criteria: Task Response, Coherence & Cohesion, Lexical Resource, and Grammatical Range & Accuracy. Write feedback clearly in Vietnamese (with exact English quotes/upgrades from the candidate's essay).

Prompt: ${prompt}
Question Type: ${questionType}
${targetCollocations.length > 0 ? `Target Topic Collocations: ${targetCollocations.join(', ')}\n` : ''}
Essay:
${essay}`,
      config: {
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            estimatedBand: { type: Type.NUMBER, description: 'IELTS band score from 4.0 to 9.0 in 0.5 steps' },
            wordCountScore: { type: Type.STRING, description: 'Assessment of word count and task length in Vietnamese' },
            taskResponse: { type: Type.STRING, description: 'Detailed Task Response feedback in Vietnamese' },
            coherenceCohesion: { type: Type.STRING, description: 'Detailed Coherence & Cohesion feedback in Vietnamese' },
            lexicalResource: { type: Type.STRING, description: 'Detailed Lexical Resource feedback in Vietnamese' },
            grammaticalAccuracy: { type: Type.STRING, description: 'Detailed Grammatical Range & Accuracy feedback in Vietnamese' },
            strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            actionableAdvice: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            'estimatedBand',
            'wordCountScore',
            'taskResponse',
            'coherenceCohesion',
            'lexicalResource',
            'grammaticalAccuracy',
            'strengths',
            'actionableAdvice',
          ],
        },
      },
    });

    const parsed = parseJsonSafely<Record<string, unknown>>(response.text || '');
    if (parsed && typeof parsed.estimatedBand === 'number') {
      recordAiMetric('evaluate_essay', 'success', startedAt);
      return { status: 200, body: { ...parsed, model: GEMINI_MODEL } };
    }

    recordAiMetric('evaluate_essay', 'parse_error', startedAt);
    return { status: 502, body: { fallback: true, error: 'INVALID_AI_JSON' } };
  } catch (err) {
    const classified = classifyGeminiApiError(err);
    console.error(`[Evaluate Essay Error] (${classified.errorCode}):`, err instanceof Error ? err.message : String(err));
    recordAiMetric('evaluate_essay', classified.errorCode.toLowerCase(), startedAt);
    return {
      status: classified.httpStatus,
      body: {
        fallback: true,
        error: classified.errorCode,
        message: classified.userMessage,
      },
    };
  }
}

export async function handleEvaluateSpeaking(payload: Record<string, unknown>): Promise<HandlerJsonResult> {
  const startedAt = performance.now();
  const part1 = typeof payload?.part1 === 'string' ? payload.part1.trim().slice(0, 6000) : '';
  const part2 = typeof payload?.part2 === 'string' ? payload.part2.trim().slice(0, 6000) : '';
  const part3 = typeof payload?.part3 === 'string' ? payload.part3.trim().slice(0, 6000) : '';
  const topicTitle =
    typeof payload?.topicTitle === 'string' ? payload.topicTitle.trim().slice(0, 300) : '';
  const targetVocab = Array.isArray(payload?.targetVocab)
    ? payload.targetVocab
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .slice(0, 20)
    : [];

  const combined = [
    part1 ? `[PART 1 — Social Interaction]\n${part1}` : '',
    part2 ? `[PART 2 — Solution Discussion]\n${part2}` : '',
    part3 ? `[PART 3 — Topic Development]\n${part3}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  if (!combined || combined.split(/\s+/).length < 15) {
    recordAiMetric('evaluate_speaking', 'bad_request', startedAt);
    return {
      status: 400,
      body: {
        error: 'SCRIPT_TOO_SHORT',
        message: 'Kịch bản Speaking cần tối thiểu 15 từ để Giám khảo AI có thể phân tích chi tiết.',
      },
    };
  }

  const ai = getSharedGeminiClient();
  if (!ai) {
    recordAiMetric('evaluate_speaking', 'unconfigured', startedAt);
    return {
      status: 503,
      body: {
        error: 'GEMINI_API_KEY_NOT_CONFIGURED',
        message: 'GEMINI_API_KEY chưa được cấu hình trên máy chủ.',
      },
    };
  }

  try {
    const response = await generateContentResilient(ai, {
      model: GEMINI_MODEL,
      contents: `Bạn là Giám khảo IELTS & VSTEP Speaking cấp cao của tòa soạn MASTER English.
Hãy chấm duyệt kịch bản bài nói tiếng Anh dưới đây của học viên theo 4 tiêu chí chuẩn khảo thí (Fluency & Coherence, Lexical Resource, Grammatical Range & Accuracy, Spoken Naturalness / Delivery Tips).

Chủ đề ngày học: ${topicTitle || 'VSTEP / IELTS Speaking'}
Từ vựng mục tiêu khuyến khích dùng: ${targetVocab.length > 0 ? targetVocab.join(', ') : '(không bắt buộc)'}

--- KỊCH BẢN SPEAKING CỦA HỌC VIÊN ---
${combined}

Yêu cầu:
- Trả lời nhận xét bằng tiếng Việt sắc sảo, khích lệ, chỉ rõ điểm mạnh và lỗi cụ thể trích từ bài nói.
- Đề xuất 2-4 câu/cụm nâng cấp tự nhiên chuẩn văn nói Band 7.5–8.5 (kèm nghĩa tiếng Việt ngắn gọn).`,
      config: {
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingBudget: 0 },
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            estimatedBand: { type: Type.NUMBER, description: 'Estimated IELTS Speaking band (4.0 to 9.0 in 0.5 increments)' },
            cefrLevel: { type: Type.STRING, description: 'Estimated CEFR level e.g. B1, B1+, B2, B2+, C1' },
            overallSummary: { type: Type.STRING, description: '2-3 sentence Vietnamese overview of speaking quality' },
            fluencyCoherence: { type: Type.STRING, description: 'Vietnamese assessment of flow, linking & idea development' },
            lexicalResource: { type: Type.STRING, description: 'Vietnamese assessment of vocabulary richness & target words' },
            grammaticalRange: { type: Type.STRING, description: 'Vietnamese assessment of grammar accuracy & variety' },
            spokenUpgrades: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2-4 specific upgrades: original -> natural Band 8.0 spoken upgrade (brief Vietnamese explanation)',
            },
            deliveryTips: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2-3 actionable pronunciation, stress, intonation or pacing tips in Vietnamese',
            },
          },
          required: [
            'estimatedBand',
            'cefrLevel',
            'overallSummary',
            'fluencyCoherence',
            'lexicalResource',
            'grammaticalRange',
            'spokenUpgrades',
            'deliveryTips',
          ],
        },
      },
    });

    const parsed = parseJsonSafely<Record<string, unknown>>(response.text || '');
    if (parsed && typeof parsed.estimatedBand === 'number') {
      recordAiMetric('evaluate_speaking', 'success', startedAt);
      return { status: 200, body: { ...parsed, model: GEMINI_MODEL } };
    }

    recordAiMetric('evaluate_speaking', 'parse_error', startedAt);
    return {
      status: 502,
      body: { error: 'EMPTY_AI_RESPONSE', message: 'Giám khảo AI chưa trả về kết quả hợp lệ. Vui lòng thử lại.' },
    };
  } catch (err) {
    const classified = classifyGeminiApiError(err);
    console.error(`[Evaluate Speaking Error] (${classified.errorCode}):`, err instanceof Error ? err.message : String(err));
    recordAiMetric('evaluate_speaking', classified.errorCode.toLowerCase(), startedAt);
    return {
      status: classified.httpStatus,
      body: {
        error: classified.errorCode,
        message: classified.userMessage,
      },
    };
  }
}

export async function handleEvaluateStructureDraft(
  payload: Record<string, unknown>
): Promise<HandlerJsonResult> {
  const startedAt = performance.now();
  const cleanSentence = typeof payload?.sentence === 'string' ? payload.sentence.trim().slice(0, 2000) : '';
  const cleanFormula = typeof payload?.formula === 'string' ? payload.formula.trim().slice(0, 400) : '';
  const structureName =
    typeof payload?.structureName === 'string' ? payload.structureName.trim().slice(0, 300) : '';
  const meaningVi =
    typeof payload?.meaningVi === 'string' ? payload.meaningVi.trim().slice(0, 400) : '';
  const pdfItemNumber = Number(payload?.pdfItemNumber) || 1;

  if (!cleanSentence || cleanSentence.split(/\s+/).length < 5) {
    recordAiMetric('evaluate_structure', 'too_short', startedAt);
    return {
      status: 200,
      body: {
        approved: false,
        score: 3.5,
        feedbackVi:
          'Bản thảo quá ngắn. Hãy viết một câu học thuật hoàn chỉnh (tối thiểu 6 từ, có chủ ngữ - vị ngữ rõ ràng) áp dụng cấu trúc được yêu cầu.',
        improvedSuggestionEn: '',
      },
    };
  }

  const ai = getSharedGeminiClient();
  if (ai) {
    try {
      const response = await generateContentResilient(ai, {
        model: GEMINI_MODEL,
        contents: `Bạn là Tổng Biên Tập Học Thuật IELTS của tờ báo MASTER English.
Hãy chấm duyệt câu tiếng Anh của học viên xem đã áp dụng ĐÚNG cấu trúc ngữ pháp quy định và đúng văn phong học thuật IELTS chưa.

Cấu trúc yêu cầu (#${pdfItemNumber}): ${cleanFormula}
Tên quy chuẩn: ${structureName}
Nghĩa tiếng Việt: ${meaningVi}

Câu bản thảo của học viên:
"${cleanSentence}"

Tiêu chí duyệt (approved = true):
1. Câu tiếng Anh phải áp dụng đúng cấu trúc/cụm từ cốt lõi của công thức "${cleanFormula}" (chấp nhận biến đổi thì động từ, đại từ sb/sth, danh từ/V-ing hợp ngữ pháp).
2. Ngữ pháp câu hoàn chỉnh, có ý nghĩa hợp lý.`,
        config: {
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingBudget: 0 },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              approved: { type: Type.BOOLEAN },
              score: { type: Type.NUMBER },
              feedbackVi: { type: Type.STRING },
              improvedSuggestionEn: { type: Type.STRING },
            },
            required: ['approved', 'score', 'feedbackVi', 'improvedSuggestionEn'],
          },
        },
      });

      const parsed = parseJsonSafely<{
        approved?: boolean;
        score?: number;
        feedbackVi?: string;
        improvedSuggestionEn?: string;
      }>(response.text || '');

      if (parsed) {
        recordAiMetric('evaluate_structure', 'success', startedAt);
        return {
          status: 200,
          body: {
            approved: Boolean(parsed.approved),
            score: Number(parsed.score) || (parsed.approved ? 7.5 : 5.0),
            feedbackVi:
              parsed.feedbackVi ||
              (parsed.approved
                ? 'Bản thảo áp dụng chuẩn xác cấu trúc học thuật. Đủ điều kiện đóng dấu xuất bản!'
                : 'Câu chưa áp dụng đúng công thức yêu cầu. Hãy kiểm tra lại cấu trúc.'),
            improvedSuggestionEn: parsed.improvedSuggestionEn || cleanSentence,
            model: GEMINI_MODEL,
          },
        };
      }
    } catch (aiErr) {
      const classified = classifyGeminiApiError(aiErr);
      console.warn(
        `[evaluate-structure-draft Fallback] (${classified.errorCode}): using deterministic syntax check.`
      );
      recordAiMetric('evaluate_structure', 'fallback', startedAt);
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

  const requiredMatches =
    anchorTokens.length === 0 ? 0 : Math.max(1, Math.ceil(anchorTokens.length * 0.45));
  const wordCount = cleanSentence.split(/\s+/).length;
  const approved = wordCount >= 6 && matchedCount >= requiredMatches;

  return {
    status: 200,
    body: {
      approved,
      score: approved ? 7.5 : 5.0,
      feedbackVi: approved
        ? `Bản thảo đã vận dụng chính xác cấu trúc "${cleanFormula}" trong ngữ cảnh học thuật. Đã đóng dấu xuất bản!`
        : `Câu của bạn chưa thể hiện rõ các thành tố cốt lõi của cấu trúc "${cleanFormula}". Hãy lồng ghép đúng công thức vào một câu hoàn chỉnh (tối thiểu 6 từ).`,
      improvedSuggestionEn: cleanSentence,
    },
  };
}

export async function handleTranslateCollocations(
  payload: Record<string, unknown>
): Promise<HandlerJsonResult> {
  const startedAt = performance.now();
  const safeWord = typeof payload?.word === 'string' ? payload.word.trim().slice(0, 120) : '';
  const safeMeaning =
    typeof payload?.meaning === 'string' ? payload.meaning.trim().slice(0, 300) : '';
  const safePos = typeof payload?.pos === 'string' ? payload.pos.trim().slice(0, 40) : '';
  const rawList: string[] = Array.isArray(payload?.collocations)
    ? payload.collocations
        .filter((c: unknown): c is string => typeof c === 'string' && c.trim().length > 0)
        .map((c: string) => c.trim().slice(0, 140))
        .slice(0, 10)
    : [];

  if (!safeWord || rawList.length === 0) {
    recordAiMetric('translate_collocations', 'bad_request', startedAt);
    return { status: 400, body: { error: 'MISSING_COLLOCATIONS' } };
  }

  const ai = getSharedGeminiClient();
  if (!ai) {
    recordAiMetric('translate_collocations', 'unconfigured', startedAt);
    return {
      status: 503,
      body: {
        error: 'GEMINI_API_KEY_NOT_CONFIGURED',
        message: 'GEMINI_API_KEY chưa được cấu hình trên máy chủ.',
      },
    };
  }

  try {
    const prompt = [
      `Dịch tự nhiên, ngắn gọn và chính xác sang tiếng Việt các cụm từ kết hợp (collocations) sau theo đúng ngữ cảnh học thuật của từ gốc.`,
      `Từ gốc: "${safeWord}"${safePos ? ` (${safePos})` : ''}`,
      safeMeaning ? `Nghĩa cốt lõi: ${safeMeaning}` : '',
      `Danh sách collocations cần dịch:`,
      ...rawList.map((p, idx) => `${idx + 1}. ${p}`),
      `Yêu cầu: mỗi bản dịch tiếng Việt dài 3-12 từ, tự nhiên như từ điển biên tập tiếng Việt (không dịch từng chữ máy móc, không lặp lại cụm tiếng Anh trong bản dịch).`,
    ]
      .filter(Boolean)
      .join('\n');

    const response = await generateContentResilient(ai, {
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        systemInstruction:
          'Bạn là biên tập viên từ điển Anh–Việt chuyên nghiệp. Luôn dịch collocation theo đúng sắc thái và ngữ cảnh thực tế, tuyệt đối không dịch word-by-word.',
        thinkingConfig: { thinkingBudget: 0 },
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
                  vi: { type: Type.STRING, description: 'Natural, concise Vietnamese translation.' },
                },
                required: ['phrase', 'vi'],
              },
            },
          },
          required: ['translations'],
        },
      },
    });

    const parsed = parseJsonSafely<{ translations?: Array<{ phrase?: string; vi?: string }> }>(
      response.text || ''
    );
    if (!parsed) {
      recordAiMetric('translate_collocations', 'empty_response', startedAt);
      return { status: 502, body: { error: 'EMPTY_AI_RESPONSE' } };
    }

    const list = Array.isArray(parsed.translations) ? parsed.translations : [];
    const translations: Record<string, string> = {};

    for (const item of list) {
      const phrase = typeof item?.phrase === 'string' ? item.phrase.trim() : '';
      const vi = typeof item?.vi === 'string' ? item.vi.replace(/^\(|\)$/g, '').trim() : '';
      if (phrase && vi) {
        translations[phrase.toLowerCase()] = vi;
      }
    }

    recordAiMetric('translate_collocations', 'success', startedAt);
    return { status: 200, body: { translations, model: GEMINI_MODEL } };
  } catch (err) {
    const classified = classifyGeminiApiError(err);
    console.error(
      `[Translate Collocations Error] (${classified.errorCode}):`,
      err instanceof Error ? err.message : String(err)
    );
    recordAiMetric('translate_collocations', classified.errorCode.toLowerCase(), startedAt);
    return {
      status: classified.httpStatus,
      body: {
        error: classified.errorCode,
        message: classified.userMessage,
      },
    };
  }
}

export async function handleBroadsheetEdition(
  payload: Record<string, unknown>
): Promise<HandlerJsonResult> {
  const startedAt = performance.now();
  const studentName =
    typeof payload?.studentName === 'string' && payload.studentName.trim()
      ? payload.studentName.trim().slice(0, 80)
      : 'Mastere Correspondent';
  const totalMinutes = Math.max(0, Number(payload?.totalMinutes) || 0);
  const streak = Math.max(0, Number(payload?.streak) || 0);
  const level = Math.max(1, Number(payload?.level) || 1);
  const targetBand =
    typeof payload?.targetBand === 'string' && payload.targetBand.trim()
      ? payload.targetBand.trim().slice(0, 30)
      : 'BAND 7.5+';
  const masteredWords = Array.isArray(payload?.masteredWords)
    ? payload.masteredWords
        .filter((w): w is string => typeof w === 'string' && w.trim().length > 0)
        .slice(0, 12)
    : [];
  const bestQuote =
    typeof payload?.bestQuote === 'string' ? payload.bestQuote.trim().slice(0, 400) : '';

  const ai = getSharedGeminiClient();
  if (!ai) {
    recordAiMetric('broadsheet_edition', 'unconfigured', startedAt);
    return {
      status: 503,
      body: {
        error: 'GEMINI_API_KEY_NOT_CONFIGURED',
        message: 'GEMINI_API_KEY chưa được cấu hình trên máy chủ.',
      },
    };
  }

  try {
    const response = await generateContentResilient(ai, {
      model: GEMINI_MODEL,
      contents: `Bạn là Tổng Biên Tập tờ báo học thuật cổ điển "THE MASTERE CHRONICLE" (phong cách The Economist / The New Yorker).
Hãy viết nội dung Trang Nhất ấn phẩm cá nhân cho học viên sau dựa trên thành tích học tiếng Anh thực tế của họ:

- Nhà báo / Học viên: ${studentName}
- Cấp độ: Lv.${level} | Mục tiêu: ${targetBand}
- Thời lượng tập trung tuần qua: ${totalMinutes} phút | Chuỗi học: ${streak} ngày liên tiếp
- Các từ vựng học thuật vừa chinh phục: ${masteredWords.length > 0 ? masteredWords.join(', ') : 'academic mastery, resilience, nuance'}
- Trích dẫn học viên từng viết (nếu có): ${bestQuote || '(chưa có — hãy tạo 1 câu châm ngôn tiếng Anh học thuật ngắn gọn, sang trọng có lồng 1-2 từ học viên vừa học)'}

Yêu cầu:
- headlineEn: Tiêu đề trang nhất tiếng Anh IN HOA, ngắn gọn 6-11 từ, sắc sảo, đậm chất báo chí học thuật (KHÔNG dùng emoji).
- subheadlineVi: 1 câu tít phụ tiếng Việt trang trọng (14-24 từ).
- editorNoteVi: 2 câu nhận xét tinh tế của Tổng Biên Tập bằng tiếng Việt, khích lệ kỷ luật học thuật.
- quoteHighlight: 1 câu trích dẫn tiếng Anh xuất sắc (12-26 từ; nếu học viên đã có câu viết, giữ tinh thần và trau chuốt nhẹ cho chuẩn Band 8.0+).`,
      config: {
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingBudget: 0 },
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headlineEn: { type: Type.STRING },
            subheadlineVi: { type: Type.STRING },
            editorNoteVi: { type: Type.STRING },
            quoteHighlight: { type: Type.STRING },
          },
          required: ['headlineEn', 'subheadlineVi', 'editorNoteVi', 'quoteHighlight'],
        },
      },
    });

    const parsed = parseJsonSafely<{
      headlineEn?: string;
      subheadlineVi?: string;
      editorNoteVi?: string;
      quoteHighlight?: string;
    }>(response.text || '');

    if (parsed?.headlineEn) {
      recordAiMetric('broadsheet_edition', 'success', startedAt);
      return { status: 200, body: { ...parsed, model: GEMINI_MODEL } };
    }

    recordAiMetric('broadsheet_edition', 'parse_error', startedAt);
    return { status: 502, body: { error: 'EMPTY_AI_RESPONSE' } };
  } catch (err) {
    const classified = classifyGeminiApiError(err);
    console.error(
      `[Broadsheet Edition Error] (${classified.errorCode}):`,
      err instanceof Error ? err.message : String(err)
    );
    recordAiMetric('broadsheet_edition', classified.errorCode.toLowerCase(), startedAt);
    return {
      status: classified.httpStatus,
      body: { error: classified.errorCode, message: classified.userMessage },
    };
  }
}

export async function handleWordConstellation(
  payload: Record<string, unknown>
): Promise<HandlerJsonResult> {
  const startedAt = performance.now();
  const word = typeof payload?.word === 'string' ? payload.word.trim().slice(0, 80) : '';
  const pos = typeof payload?.pos === 'string' ? payload.pos.trim().slice(0, 40) : '';
  const meaning = typeof payload?.meaning === 'string' ? payload.meaning.trim().slice(0, 240) : '';

  if (!word) {
    recordAiMetric('word_constellation', 'bad_request', startedAt);
    return { status: 400, body: { error: 'MISSING_WORD' } };
  }

  const ai = getSharedGeminiClient();
  if (!ai) {
    recordAiMetric('word_constellation', 'unconfigured', startedAt);
    return {
      status: 503,
      body: {
        error: 'GEMINI_API_KEY_NOT_CONFIGURED',
        message: 'GEMINI_API_KEY chưa được cấu hình trên máy chủ.',
      },
    };
  }

  try {
    const response = await generateContentResilient(ai, {
      model: GEMINI_MODEL,
      contents: `Bạn là nhà từ điển học thuật IELTS/Oxford của MASTER English.
Hãy lập bản đồ mạng lưới từ vựng (Lexical Constellation) chính xác cho từ: "${word}"${pos ? ` (${pos})` : ''}${meaning ? ` — nghĩa: ${meaning}` : ''}.
Trả về JSON chuẩn gồm:
- synonyms: 3-4 từ đồng nghĩa học thuật xếp theo cấp độ (B2, C1, C2) kèm nghĩa tiếng Việt ngắn (3-8 từ)
- antonyms: 2-3 từ trái nghĩa chuẩn xác kèm nghĩa tiếng Việt ngắn
- collocations: 3-4 cụm phối ngữ IELTS ăn điểm kèm nghĩa tiếng Việt ngắn
- wordFamily: 2-3 từ cùng họ (danh/động/tính/trạng từ) kèm loại từ và nghĩa ngắn
- nuanceTipVi: 1-2 câu mẹo phân biệt sắc thái thực chiến bằng tiếng Việt.`,
      config: {
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingBudget: 0 },
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            synonyms: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  term: { type: Type.STRING },
                  level: { type: Type.STRING },
                  vi: { type: Type.STRING },
                },
                required: ['term', 'level', 'vi'],
              },
            },
            antonyms: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  term: { type: Type.STRING },
                  vi: { type: Type.STRING },
                },
                required: ['term', 'vi'],
              },
            },
            collocations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  phrase: { type: Type.STRING },
                  vi: { type: Type.STRING },
                },
                required: ['phrase', 'vi'],
              },
            },
            wordFamily: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  term: { type: Type.STRING },
                  pos: { type: Type.STRING },
                  vi: { type: Type.STRING },
                },
                required: ['term', 'pos', 'vi'],
              },
            },
            nuanceTipVi: { type: Type.STRING },
          },
          required: ['synonyms', 'antonyms', 'collocations', 'wordFamily', 'nuanceTipVi'],
        },
      },
    });

    const parsed = parseJsonSafely<Record<string, unknown>>(response.text || '');
    if (parsed) {
      recordAiMetric('word_constellation', 'success', startedAt);
      return { status: 200, body: { ...parsed, model: GEMINI_MODEL } };
    }

    recordAiMetric('word_constellation', 'parse_error', startedAt);
    return { status: 502, body: { error: 'EMPTY_AI_RESPONSE' } };
  } catch (err) {
    const classified = classifyGeminiApiError(err);
    console.error(
      `[Word Constellation Error] (${classified.errorCode}):`,
      err instanceof Error ? err.message : String(err)
    );
    recordAiMetric('word_constellation', classified.errorCode.toLowerCase(), startedAt);
    return {
      status: classified.httpStatus,
      body: { error: classified.errorCode, message: classified.userMessage },
    };
  }
}
