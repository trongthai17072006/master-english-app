export const COLLOC_VI_CACHE_STORAGE_KEY = 'mastere_colloc_vi_cache_v1';
export const COLLOC_VI_CACHE_EVENT = 'mastere-colloc-vi-cache-updated';

const ENGLISH_PARTICLE_PAREN_RX =
  /^\((?:out|in|up|down|off|on|away|over|set|forth|back|about|around|through|to|for|of|with|from|into|onto|upon|by|at|sth|sb|something|someone|somebody|oneself|one's|to\s*\/\s*for|for\s*\/\s*to)\)$/i;

const VIETNAMESE_CHAR_RX =
  /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;

let memoryCache: Record<string, string> | null = null;

function normalizeCollocKey(phrase: string): string {
  return String(phrase || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function loadCollocViCache(): Record<string, string> {
  if (memoryCache) return memoryCache;
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(COLLOC_VI_CACHE_STORAGE_KEY);
    if (!raw) {
      memoryCache = {};
      return memoryCache;
    }
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      memoryCache = { ...(parsed as Record<string, string>) };
      return memoryCache;
    }
  } catch {
    // Ignore storage read errors
  }
  memoryCache = {};
  return memoryCache;
}

function saveCollocViCache(next: Record<string, string>): void {
  memoryCache = next;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(COLLOC_VI_CACHE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota/privacy errors
  }
  window.dispatchEvent(new CustomEvent(COLLOC_VI_CACHE_EVENT));
}

/**
 * Trả về true nếu cụm collocation đã có sẵn bản dịch tiếng Việt trong ngoặc `(...)`.
 */
export function hasVietnameseGloss(collocation: string): boolean {
  const str = String(collocation || '').trim();
  const match = str.match(/\(([^()]+)\)\s*$/);
  if (!match) return false;
  const fullParen = `(${match[1].trim()})`;
  if (ENGLISH_PARTICLE_PAREN_RX.test(fullParen)) return false;
  const inner = match[1].trim();
  return VIETNAMESE_CHAR_RX.test(inner) || inner.split(/\s+/).length >= 2;
}

/**
 * Ghép nghĩa tiếng Việt từ cache `mastere_colloc_vi_cache_v1` nếu collocation chưa có phần `(...)`.
 */
export function formatCollocationWithCache(
  rawCollocation: string,
  cacheMap: Record<string, string>
): string {
  const str = String(rawCollocation || '').trim();
  if (!str) return '';
  if (hasVietnameseGloss(str)) return str;
  const cached = cacheMap[normalizeCollocKey(str)];
  return cached ? `${str} (${cached})` : str;
}

/**
 * Kiểm tra thẻ còn ít nhất 1 collocation tiếng Anh chưa có nghĩa tiếng Việt (kể cả trong cache).
 */
export function hasUntranslatedCollocations(
  collocations: string[],
  cacheMap: Record<string, string>
): boolean {
  return collocations.some((c) => {
    const str = String(c || '').trim();
    if (!str || hasVietnameseGloss(str)) return false;
    return !cacheMap[normalizeCollocKey(str)];
  });
}

/**
 * Gọi API AI hiện có (`/api/translate-collocations`) đúng 1 request duy nhất cho cả thẻ
 * để dịch các collocations chưa có nghĩa tiếng Việt và lưu vào localStorage (`mastere_colloc_vi_cache_v1`).
 */
export async function translateCardCollocationsWithAI(params: {
  word: string;
  meaning?: string;
  pos?: string;
  collocations: string[];
}): Promise<Record<string, string>> {
  const currentCache = loadCollocViCache();
  const missing = params.collocations
    .map((c) => String(c || '').trim())
    .filter((c) => c && !hasVietnameseGloss(c) && !currentCache[normalizeCollocKey(c)]);

  if (missing.length === 0) {
    return currentCache;
  }

  const response = await fetch('/api/translate-collocations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      word: params.word,
      meaning: params.meaning || '',
      pos: params.pos || '',
      collocations: missing
    })
  });

  if (!response.ok) {
    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    const errBody = contentType.includes('application/json')
      ? await response.json().catch(() => ({}))
      : {};
    const rawMsg = typeof errBody?.message === 'string' ? errBody.message.trim() : '';
    const isKeyError =
      response.status === 401 ||
      response.status === 403 ||
      errBody?.error === 'GEMINI_API_KEY_NOT_CONFIGURED' ||
      errBody?.error === 'GEMINI_API_KEY_INVALID' ||
      /API_KEY_INVALID|ACCESS_TOKEN_TYPE_UNSUPPORTED|API key not valid/i.test(rawMsg);

    if (isKeyError) {
      throw new Error(
        rawMsg && !rawMsg.startsWith('{')
          ? rawMsg
          : 'Khóa GEMINI_API_KEY chưa hợp lệ hoặc chưa cấu hình trong Settings > Secrets.'
      );
    }

    throw new Error(
      rawMsg && !rawMsg.startsWith('{') ? rawMsg : 'Không thể dịch cụm từ lúc này.'
    );
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    throw new Error('Dịch vụ AI tạm thời không phản hồi đúng định dạng.');
  }

  const data = (await response.json()) as { translations?: Record<string, string> };
  const incoming = data?.translations || {};
  const merged: Record<string, string> = { ...currentCache };
  let added = 0;

  for (const phrase of missing) {
    const key = normalizeCollocKey(phrase);
    const translated = incoming[key] || incoming[phrase] || '';
    const cleanVi = typeof translated === 'string' ? translated.replace(/^\(|\)$/g, '').trim() : '';
    if (cleanVi) {
      merged[key] = cleanVi;
      added++;
    }
  }

  if (added === 0) {
    throw new Error('AI chưa trả về bản dịch phù hợp. Vui lòng thử lại.');
  }

  saveCollocViCache(merged);
  return merged;
}
