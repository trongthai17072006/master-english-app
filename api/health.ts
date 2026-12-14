import { GEMINI_MODEL, isGeminiConfigured } from '../lib/server/geminiCore.js';
import { getTtsStatusPayload } from '../lib/server/ttsCore.js';

export async function GET(): Promise<Response> {
  return Response.json(
    {
      ok: true,
      service: 'master-english-api',
      gemini: {
        configured: isGeminiConfigured(),
        model: GEMINI_MODEL,
      },
      tts: getTtsStatusPayload(),
      timestamp: new Date().toISOString(),
    },
    {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    }
  );
}
