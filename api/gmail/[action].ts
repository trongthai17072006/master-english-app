import { handleGmailRequest } from '../../lib/server/gmailOAuthCore.js';

// Single Vercel Function for all Gmail Workspace actions:
// POST /api/gmail/connect · GET /api/gmail/callback · GET /api/gmail/status
// GET /api/gmail/messages · POST /api/gmail/send · POST /api/gmail/disconnect
export async function GET(request: Request): Promise<Response> {
  return handleGmailRequest(request);
}

export async function POST(request: Request): Promise<Response> {
  return handleGmailRequest(request);
}
