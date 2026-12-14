import { metric } from '@vercel/functions';

export const DEFAULT_ELEVENLABS_VOICE_ID = (
  process.env.ELEVENLABS_VOICE_ID || 'NaMUH1vcebhHvD4z3Lku'
).trim();
export const DEFAULT_ELEVENLABS_MODEL_ID = (
  process.env.ELEVENLABS_MODEL_ID || 'eleven_multilingual_v2'
).trim();

export function getElevenLabsApiKey(): string {
  const key = (process.env.ELEVENLABS_API_KEY || process.env.XI_API_KEY || '').trim();
  if (!key || key === 'YOUR_ELEVENLABS_API_KEY' || key === 'MY_ELEVENLABS_API_KEY') {
    return '';
  }
  return key;
}

export function getTtsStatusPayload() {
  const apiKey = getElevenLabsApiKey();
  return {
    provider: apiKey ? 'elevenlabs' : 'fallback-stream',
    voiceId: DEFAULT_ELEVENLABS_VOICE_ID,
    modelId: DEFAULT_ELEVENLABS_MODEL_ID,
    configured: Boolean(apiKey),
  };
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
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        },
      });
      if (!resp.ok) return null;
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

export interface TtsSynthesizeResult {
  status: number;
  audioBuffer?: Buffer;
  jsonBody?: Record<string, unknown>;
  headers: Record<string, string>;
}

function recordTtsMetric(provider: string, outcome: string, startedAt: number): void {
  try {
    metric('tts.request.count', 1, { provider, outcome });
    metric('tts.request.duration_ms', Math.round(performance.now() - startedAt), {
      provider,
      outcome,
    });
  } catch {
    // Non-blocking metrics guard
  }
}

export async function handleTtsSynthesize(
  payload: Record<string, unknown>
): Promise<TtsSynthesizeResult> {
  const startedAt = performance.now();
  const rawText = typeof payload?.text === 'string' ? payload.text : '';
  const cleanText = rawText
    .replace(/\(.*?\)/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1500);

  if (!cleanText) {
    recordTtsMetric('none', 'bad_request', startedAt);
    return {
      status: 400,
      jsonBody: {
        error: 'MISSING_TEXT',
        message: 'No text provided for speech synthesis.',
      },
      headers: { 'Content-Type': 'application/json' },
    };
  }

  const voiceId = DEFAULT_ELEVENLABS_VOICE_ID;
  const modelId = DEFAULT_ELEVENLABS_MODEL_ID;
  const apiKey = getElevenLabsApiKey();

  try {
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
        const audioBuffer = Buffer.from(await upstreamResponse.arrayBuffer());
        recordTtsMetric('elevenlabs', 'success', startedAt);
        return {
          status: 200,
          audioBuffer,
          headers: {
            'Content-Type': 'audio/mpeg',
            'Cache-Control': 'public, max-age=86400, s-maxage=86400',
            'X-TTS-Provider': 'elevenlabs',
            'X-TTS-Voice-Id': voiceId,
          },
        };
      } else {
        const errText = await upstreamResponse.text().catch(() => '');
        console.warn(
          `[TTS ElevenLabs Notice] status=${upstreamResponse.status}: ${errText.slice(0, 180)}`
        );
      }
    }

    const fallbackBuffer = await fetchFallbackMp3Buffer(cleanText);
    if (fallbackBuffer && fallbackBuffer.byteLength > 0) {
      recordTtsMetric('fallback_stream', 'success', startedAt);
      return {
        status: 200,
        audioBuffer: fallbackBuffer,
        headers: {
          'Content-Type': 'audio/mpeg',
          'Cache-Control': 'public, max-age=3600, s-maxage=3600',
          'X-TTS-Provider': 'elevenlabs-fallback-stream',
          'X-TTS-Voice-Id': voiceId,
        },
      };
    }

    recordTtsMetric('fallback_stream', 'unavailable', startedAt);
    return {
      status: 503,
      jsonBody: {
        error: 'ELEVENLABS_API_KEY_MISSING',
        voiceId,
        message: 'Speech synthesis upstream is temporarily unavailable.',
      },
      headers: { 'Content-Type': 'application/json' },
    };
  } catch (err) {
    console.error('[TTS Proxy Error]:', err instanceof Error ? err.message : String(err));
    recordTtsMetric('error', 'exception', startedAt);
    return {
      status: 500,
      jsonBody: {
        error: 'TTS_INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Unknown TTS server error',
      },
      headers: { 'Content-Type': 'application/json' },
    };
  }
}
