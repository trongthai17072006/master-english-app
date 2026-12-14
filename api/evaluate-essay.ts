import { handleEvaluateEssay } from '../lib/server/geminiCore.js';

export async function POST(request: Request): Promise<Response> {
  let payload: Record<string, unknown> = {};
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json(
      { fallback: true, error: 'INVALID_JSON' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const result = await handleEvaluateEssay(payload);
  return Response.json(result.body, {
    status: result.status,
    headers: { 'Cache-Control': 'no-store', ...(result.headers || {}) },
  });
}
