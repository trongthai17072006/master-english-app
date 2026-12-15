import { handleWordConstellation } from '../lib/server/geminiCore.js';

export async function POST(request: Request): Promise<Response> {
  let payload: Record<string, unknown> = {};
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json(
      { error: 'INVALID_JSON', message: 'Invalid JSON request body.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const result = await handleWordConstellation(payload);
  return Response.json(result.body, {
    status: result.status,
    headers: { 'Cache-Control': 'no-store', ...(result.headers || {}) },
  });
}
