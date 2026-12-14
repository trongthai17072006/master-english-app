import { getTtsStatusPayload } from '../../lib/server/ttsCore.js';

export async function GET(): Promise<Response> {
  return Response.json(getTtsStatusPayload(), {
    status: 200,
    headers: { 'Cache-Control': 'no-store' },
  });
}
