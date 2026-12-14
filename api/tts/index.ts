import { handleTtsSynthesize } from '../../lib/server/ttsCore.js';

export async function POST(request: Request): Promise<Response> {
  let payload: Record<string, unknown> = {};
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json(
      { error: 'INVALID_JSON', message: 'Invalid JSON request body.' },
      { status: 400 }
    );
  }

  const result = await handleTtsSynthesize(payload);
  if (result.audioBuffer) {
    return new Response(new Uint8Array(result.audioBuffer), {
      status: result.status,
      headers: result.headers,
    });
  }

  return Response.json(result.jsonBody || { error: 'TTS_ERROR' }, {
    status: result.status,
    headers: result.headers,
  });
}
