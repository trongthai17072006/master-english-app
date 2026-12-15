/**
 * Gmail Workspace — Google OAuth 2.0 (Authorization Code + PKCE) & Gmail API proxy.
 *
 * Security model
 * - GOOGLE_OAUTH_CLIENT_SECRET and Google refresh tokens never leave the server.
 * - Refresh tokens are stored in Supabase `public.gmail_connections` as AES-256-GCM
 *   ciphertext. The key (GMAIL_TOKEN_ENCRYPTION_KEY) exists only in server env.
 * - Every API call (except the OAuth callback) requires the caller's Supabase access
 *   token (Authorization: Bearer). Rows are read/written with that token, so RLS
 *   guarantees a user can only reach their own connection.
 * - The OAuth callback is protected by `state` + PKCE + a short-lived encrypted
 *   HttpOnly transaction cookie bound to the browser that started the flow.
 * - Access tokens live only in this process memory (short cache) and are never
 *   returned to the browser.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { metric } from '@vercel/functions';

export const GMAIL_SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
] as const;

const TX_COOKIE = 'me_gmail_oauth_tx';
const TX_TTL_SECONDS = 600;
const MAX_HTML_BYTES = 900_000;
const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
const GMAIL_API = 'https://gmail.googleapis.com/gmail/v1/users/me';

// ---------------------------------------------------------------------------
// Env & helpers
// ---------------------------------------------------------------------------
function env(name: string): string {
  return (process.env[name] || '').trim();
}

function getSupabaseUrl(): string {
  return (env('SUPABASE_URL') || env('VITE_SUPABASE_URL')).replace(/\/+$/, '');
}

function getSupabaseAnonKey(): string {
  return env('SUPABASE_ANON_KEY') || env('VITE_SUPABASE_ANON_KEY');
}

export function getGmailConfigStatus() {
  const missing: string[] = [];
  if (!env('GOOGLE_OAUTH_CLIENT_ID')) missing.push('GOOGLE_OAUTH_CLIENT_ID');
  if (!env('GOOGLE_OAUTH_CLIENT_SECRET')) missing.push('GOOGLE_OAUTH_CLIENT_SECRET');
  if (!env('GMAIL_TOKEN_ENCRYPTION_KEY')) missing.push('GMAIL_TOKEN_ENCRYPTION_KEY');
  if (!getSupabaseUrl()) missing.push('SUPABASE_URL');
  if (!getSupabaseAnonKey()) missing.push('SUPABASE_ANON_KEY');
  return { configured: missing.length === 0, missing };
}

function getEncryptionKey(): Buffer {
  const raw = env('GMAIL_TOKEN_ENCRYPTION_KEY');
  if (!raw) throw new GmailError(503, 'GMAIL_NOT_CONFIGURED', 'Thiếu GMAIL_TOKEN_ENCRYPTION_KEY.');
  // Accept base64 (32 bytes) or derive a 32-byte key from any passphrase.
  try {
    const b = Buffer.from(raw, 'base64');
    if (b.length === 32) return b;
  } catch {
    // fall through
  }
  return createHash('sha256').update(raw, 'utf8').digest();
}

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${iv.toString('base64url')}.${tag.toString('base64url')}.${enc.toString('base64url')}`;
}

export function decryptSecret(payload: string): string {
  const parts = payload.split('.');
  if (parts.length !== 4 || parts[0] !== 'v1') throw new Error('BAD_CIPHERTEXT');
  const [, ivB64, tagB64, dataB64] = parts;
  const decipher = createDecipheriv('aes-256-gcm', getEncryptionKey(), Buffer.from(ivB64, 'base64url'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64url')), decipher.final()]).toString('utf8');
}

export class GmailError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string
  ) {
    super(message);
  }
}

function json(body: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', ...extraHeaders },
  });
}

function recordMetric(action: string, outcome: string, startedAt: number): void {
  try {
    metric('gmail.request.count', 1, { action, outcome });
    metric('gmail.request.duration_ms', Math.round(performance.now() - startedAt), { action, outcome });
  } catch {
    // metrics are best-effort
  }
}

function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

function isSecureRequest(url: URL): boolean {
  return url.protocol === 'https:';
}

function txCookie(value: string, url: URL, maxAge: number): string {
  return [
    `${TX_COOKIE}=${encodeURIComponent(value)}`,
    'Path=/api/gmail',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
    isSecureRequest(url) ? 'Secure' : '',
  ]
    .filter(Boolean)
    .join('; ');
}

function getRedirectUri(url: URL): string {
  return env('GMAIL_OAUTH_REDIRECT_URI') || `${url.origin}/api/gmail/callback`;
}

/** Only allow same-origin relative return paths (prevents open redirects). */
function sanitizeReturnTo(value: unknown): string {
  if (typeof value !== 'string') return '/';
  const v = value.trim();
  if (!v.startsWith('/') || v.startsWith('//') || v.includes('\\')) return '/';
  return v.slice(0, 512);
}

function withQuery(path: string, key: string, value: string): string {
  const [base, hash = ''] = path.split('#');
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}${key}=${encodeURIComponent(value)}${hash ? `#${hash}` : ''}`;
}

function stripHeaderBreaks(v: string): string {
  return v.replace(/[\r\n]+/g, ' ').trim();
}

// ---------------------------------------------------------------------------
// Supabase (user-scoped, RLS enforced)
// ---------------------------------------------------------------------------
interface SupabaseUser {
  id: string;
  email?: string;
}

function getBearer(request: Request): string {
  const h = request.headers.get('authorization') || '';
  const m = /^Bearer\s+(.+)$/i.exec(h);
  return m ? m[1].trim() : '';
}

async function requireSupabaseUser(token: string): Promise<SupabaseUser> {
  if (!token) throw new GmailError(401, 'APP_AUTH_REQUIRED', 'Vui lòng đăng nhập tài khoản Master English trước.');
  const res = await fetch(`${getSupabaseUrl()}/auth/v1/user`, {
    headers: { apikey: getSupabaseAnonKey(), Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new GmailError(401, 'APP_AUTH_REQUIRED', 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
  const user = (await res.json()) as SupabaseUser;
  if (!user?.id) throw new GmailError(401, 'APP_AUTH_REQUIRED', 'Không xác định được người dùng.');
  return user;
}

function restHeaders(token: string, extra: Record<string, string> = {}): Record<string, string> {
  return {
    apikey: getSupabaseAnonKey(),
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

interface ConnectionRow {
  user_id: string;
  google_email: string;
  encrypted_refresh_token: string;
  granted_scopes: string[];
  updated_at: string;
}

async function getConnection(token: string, userId: string): Promise<ConnectionRow | null> {
  const res = await fetch(
    `${getSupabaseUrl()}/rest/v1/gmail_connections?user_id=eq.${encodeURIComponent(userId)}&select=*`,
    { headers: restHeaders(token) }
  );
  if (!res.ok) throw new GmailError(502, 'DB_ERROR', `Không đọc được kết nối Gmail (${res.status}).`);
  const rows = (await res.json()) as ConnectionRow[];
  return rows[0] || null;
}

async function upsertConnection(
  token: string,
  row: Omit<ConnectionRow, 'updated_at'>
): Promise<void> {
  const res = await fetch(`${getSupabaseUrl()}/rest/v1/gmail_connections?on_conflict=user_id`, {
    method: 'POST',
    headers: restHeaders(token, { Prefer: 'resolution=merge-duplicates,return=minimal' }),
    body: JSON.stringify({ ...row, updated_at: new Date().toISOString() }),
  });
  if (!res.ok) {
    throw new GmailError(502, 'DB_ERROR', `Không lưu được kết nối Gmail (${res.status}).`);
  }
}

async function deleteConnection(token: string, userId: string): Promise<void> {
  const res = await fetch(
    `${getSupabaseUrl()}/rest/v1/gmail_connections?user_id=eq.${encodeURIComponent(userId)}`,
    { method: 'DELETE', headers: restHeaders(token, { Prefer: 'return=minimal' }) }
  );
  if (!res.ok) throw new GmailError(502, 'DB_ERROR', `Không xóa được kết nối Gmail (${res.status}).`);
}

// ---------------------------------------------------------------------------
// Google OAuth
// ---------------------------------------------------------------------------
interface GoogleTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
}

const accessTokenCache = new Map<string, { token: string; expiresAt: number }>();

async function googleTokenRequest(params: Record<string, string>): Promise<GoogleTokenResponse> {
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env('GOOGLE_OAUTH_CLIENT_ID'),
      client_secret: env('GOOGLE_OAUTH_CLIENT_SECRET'),
      ...params,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as GoogleTokenResponse;
  if (!res.ok && !data.error) data.error = `http_${res.status}`;
  return data;
}

/**
 * Returns a valid access token for the user, refreshing with the stored refresh token.
 * If Google reports the grant as revoked/expired, the stored connection is removed and
 * GMAIL_NEEDS_AUTH is thrown so the UI can ask the user to reconnect.
 */
async function getAccessTokenForUser(token: string, userId: string): Promise<{ accessToken: string; email: string }> {
  const conn = await getConnection(token, userId);
  if (!conn) throw new GmailError(401, 'GMAIL_NEEDS_AUTH', 'Chưa kết nối Gmail.');

  const cacheKey = `${userId}:${conn.updated_at}`;
  const cached = accessTokenCache.get(cacheKey);
  if (cached && cached.expiresAt - 60_000 > Date.now()) {
    return { accessToken: cached.token, email: conn.google_email };
  }

  let refreshToken: string;
  try {
    refreshToken = decryptSecret(conn.encrypted_refresh_token);
  } catch {
    await deleteConnection(token, userId).catch(() => {});
    throw new GmailError(401, 'GMAIL_NEEDS_AUTH', 'Kết nối Gmail không hợp lệ. Vui lòng kết nối lại.');
  }

  const data = await googleTokenRequest({ grant_type: 'refresh_token', refresh_token: refreshToken });
  if (data.error || !data.access_token) {
    if (data.error === 'invalid_grant') {
      await deleteConnection(token, userId).catch(() => {});
      throw new GmailError(401, 'GMAIL_NEEDS_AUTH', 'Quyền Gmail đã hết hạn hoặc bị thu hồi. Vui lòng kết nối lại.');
    }
    throw new GmailError(502, 'GOOGLE_TOKEN_ERROR', `Không làm mới được access token (${data.error}).`);
  }

  accessTokenCache.set(cacheKey, {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
  });
  return { accessToken: data.access_token, email: conn.google_email };
}

async function gmailFetch(accessToken: string, path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${GMAIL_API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${accessToken}`, ...(init.headers || {}) },
  });
}

async function throwGmailApiError(res: Response, fallback: string): Promise<never> {
  let detail = '';
  try {
    const body = (await res.json()) as { error?: { message?: string } };
    detail = body?.error?.message || '';
  } catch {
    // ignore
  }
  if (res.status === 401) {
    throw new GmailError(401, 'GMAIL_NEEDS_AUTH', 'Phiên Gmail không hợp lệ. Vui lòng kết nối lại.');
  }
  if (res.status === 403) {
    throw new GmailError(403, 'GMAIL_FORBIDDEN', detail || 'Thiếu quyền Gmail hoặc Gmail API chưa được bật.');
  }
  throw new GmailError(502, 'GMAIL_API_ERROR', `${fallback} (${res.status}${detail ? `: ${detail}` : ''})`);
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------
async function actionConnect(request: Request, url: URL): Promise<Response> {
  const sbToken = getBearer(request);
  const user = await requireSupabaseUser(sbToken);
  const body = (await request.json().catch(() => ({}))) as { returnTo?: unknown; loginHint?: unknown };

  const nonce = randomBytes(24).toString('base64url');
  const verifier = randomBytes(48).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const tx = encryptSecret(
    JSON.stringify({
      nonce,
      verifier,
      userId: user.id,
      sbToken,
      returnTo: sanitizeReturnTo(body.returnTo),
      exp: Date.now() + TX_TTL_SECONDS * 1000,
    })
  );

  const auth = new URL(GOOGLE_AUTH_URL);
  auth.searchParams.set('client_id', env('GOOGLE_OAUTH_CLIENT_ID'));
  auth.searchParams.set('redirect_uri', getRedirectUri(url));
  auth.searchParams.set('response_type', 'code');
  auth.searchParams.set('scope', GMAIL_SCOPES.join(' '));
  auth.searchParams.set('access_type', 'offline');
  auth.searchParams.set('prompt', 'consent');
  auth.searchParams.set('include_granted_scopes', 'true');
  auth.searchParams.set('state', nonce);
  auth.searchParams.set('code_challenge', challenge);
  auth.searchParams.set('code_challenge_method', 'S256');
  const hint = typeof body.loginHint === 'string' ? body.loginHint.trim() : user.email || '';
  if (hint && /^[^\s@]+@[^\s@]+$/.test(hint)) auth.searchParams.set('login_hint', hint);

  return json({ url: auth.toString() }, 200, { 'Set-Cookie': txCookie(tx, url, TX_TTL_SECONDS) });
}

async function actionCallback(request: Request, url: URL): Promise<Response> {
  const clearCookie = txCookie('', url, 0);
  const redirect = (path: string) =>
    new Response(null, {
      status: 302,
      headers: { Location: path, 'Set-Cookie': clearCookie, 'Cache-Control': 'no-store' },
    });

  const rawTx = parseCookies(request.headers.get('cookie'))[TX_COOKIE];
  if (!rawTx) return redirect(withQuery('/', 'gmail', 'error_session'));

  let tx: { nonce: string; verifier: string; userId: string; sbToken: string; returnTo: string; exp: number };
  try {
    tx = JSON.parse(decryptSecret(rawTx));
  } catch {
    return redirect(withQuery('/', 'gmail', 'error_session'));
  }
  const back = (status: string) => redirect(withQuery(sanitizeReturnTo(tx.returnTo), 'gmail', status));

  if (!tx.exp || tx.exp < Date.now()) return back('error_expired');
  if (url.searchParams.get('state') !== tx.nonce) return back('error_state');
  if (url.searchParams.get('error')) return back('denied');

  const code = url.searchParams.get('code');
  if (!code) return back('error_code');

  const data = await googleTokenRequest({
    grant_type: 'authorization_code',
    code,
    code_verifier: tx.verifier,
    redirect_uri: getRedirectUri(url),
  });
  if (data.error || !data.access_token) return back('error_token');

  const granted = (data.scope || '').split(/\s+/).filter(Boolean);
  const missingScope = GMAIL_SCOPES.some((s) => !granted.includes(s));
  if (missingScope) {
    // User unticked a permission on the consent screen: revoke & ask again.
    await fetch(`${GOOGLE_REVOKE_URL}?token=${encodeURIComponent(data.access_token)}`, { method: 'POST' }).catch(() => {});
    return back('error_scope');
  }
  if (!data.refresh_token) return back('error_refresh');

  const profileRes = await gmailFetch(data.access_token, '/profile');
  if (!profileRes.ok) return back('error_profile');
  const profile = (await profileRes.json()) as { emailAddress?: string };

  try {
    await upsertConnection(tx.sbToken, {
      user_id: tx.userId,
      google_email: profile.emailAddress || '',
      encrypted_refresh_token: encryptSecret(data.refresh_token),
      granted_scopes: granted,
    });
  } catch {
    return back('error_save');
  }
  return back('connected');
}

async function actionStatus(request: Request): Promise<Response> {
  const sbToken = getBearer(request);
  const user = await requireSupabaseUser(sbToken);
  const conn = await getConnection(sbToken, user.id);
  return json({
    configured: true,
    connected: Boolean(conn),
    email: conn?.google_email || null,
    scopes: conn?.granted_scopes || [],
    connectedAt: conn?.updated_at || null,
  });
}

async function actionMessages(request: Request, url: URL): Promise<Response> {
  const sbToken = getBearer(request);
  const user = await requireSupabaseUser(sbToken);
  const { accessToken } = await getAccessTokenForUser(sbToken, user.id);
  const max = Math.min(20, Math.max(1, Number(url.searchParams.get('max')) || 6));

  const listRes = await gmailFetch(accessToken, `/messages?maxResults=${max}&labelIds=INBOX`);
  if (!listRes.ok) await throwGmailApiError(listRes, 'Không tải được hộp thư');
  const list = (await listRes.json()) as { messages?: { id: string; threadId: string }[] };

  const messages = await Promise.all(
    (list.messages || []).map(async (m) => {
      const r = await gmailFetch(
        accessToken,
        `/messages/${encodeURIComponent(m.id)}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`
      );
      if (!r.ok) {
        return { id: m.id, threadId: m.threadId, snippet: '', subject: '(Không có tiêu đề)', from: 'Unknown', date: '' };
      }
      const d = (await r.json()) as {
        id: string;
        threadId: string;
        snippet?: string;
        payload?: { headers?: { name: string; value: string }[] };
      };
      const headers = d.payload?.headers || [];
      const h = (name: string) => headers.find((x) => x.name.toLowerCase() === name.toLowerCase())?.value || '';
      return {
        id: d.id,
        threadId: d.threadId,
        snippet: d.snippet || '',
        subject: h('Subject') || '(Không có tiêu đề)',
        from: h('From') || 'Unknown',
        date: h('Date') || '',
      };
    })
  );
  return json({ messages });
}

function encodeMimeHeader(value: string): string {
  return `=?UTF-8?B?${Buffer.from(stripHeaderBreaks(value), 'utf8').toString('base64')}?=`;
}

async function actionSend(request: Request): Promise<Response> {
  const sbToken = getBearer(request);
  const user = await requireSupabaseUser(sbToken);
  const body = (await request.json().catch(() => ({}))) as { to?: unknown; subject?: unknown; html?: unknown };

  const to = typeof body.to === 'string' ? stripHeaderBreaks(body.to) : '';
  const subject = typeof body.subject === 'string' ? body.subject.slice(0, 300) : '';
  const html = typeof body.html === 'string' ? body.html : '';
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(to)) {
    throw new GmailError(400, 'INVALID_RECIPIENT', 'Địa chỉ email người nhận không hợp lệ.');
  }
  if (!subject.trim()) throw new GmailError(400, 'INVALID_SUBJECT', 'Thiếu tiêu đề email.');
  if (!html.trim() || Buffer.byteLength(html, 'utf8') > MAX_HTML_BYTES) {
    throw new GmailError(400, 'INVALID_BODY', 'Nội dung email trống hoặc quá lớn.');
  }

  const { accessToken, email } = await getAccessTokenForUser(sbToken, user.id);
  const mime = [
    `From: ${email}`,
    `To: ${to}`,
    `Subject: ${encodeMimeHeader(subject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(html, 'utf8').toString('base64').replace(/.{76}/g, '$&\r\n'),
  ].join('\r\n');

  const res = await gmailFetch(accessToken, '/messages/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw: Buffer.from(mime, 'utf8').toString('base64url') }),
  });
  if (!res.ok) await throwGmailApiError(res, 'Gửi email thất bại');
  const sent = (await res.json()) as { id: string; threadId: string; labelIds?: string[] };
  return json({ id: sent.id, threadId: sent.threadId, labelIds: sent.labelIds || [], from: email, to });
}

async function actionDisconnect(request: Request): Promise<Response> {
  const sbToken = getBearer(request);
  const user = await requireSupabaseUser(sbToken);
  const conn = await getConnection(sbToken, user.id);
  let revoked = false;
  if (conn) {
    try {
      const refreshToken = decryptSecret(conn.encrypted_refresh_token);
      const r = await fetch(`${GOOGLE_REVOKE_URL}?token=${encodeURIComponent(refreshToken)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      });
      revoked = r.ok;
    } catch {
      // still delete locally
    }
    await deleteConnection(sbToken, user.id);
    for (const k of accessTokenCache.keys()) if (k.startsWith(`${user.id}:`)) accessTokenCache.delete(k);
  }
  return json({ disconnected: true, revoked });
}

// ---------------------------------------------------------------------------
// Router (shared by Vercel Function and local Express dev server)
// ---------------------------------------------------------------------------
const ROUTES: Record<string, { method: 'GET' | 'POST'; run: (req: Request, url: URL) => Promise<Response> }> = {
  connect: { method: 'POST', run: actionConnect },
  callback: { method: 'GET', run: actionCallback },
  status: { method: 'GET', run: (req) => actionStatus(req) },
  messages: { method: 'GET', run: actionMessages },
  send: { method: 'POST', run: (req) => actionSend(req) },
  disconnect: { method: 'POST', run: (req) => actionDisconnect(req) },
};

export async function handleGmailRequest(request: Request): Promise<Response> {
  const startedAt = performance.now();
  const url = new URL(request.url);
  const action = url.pathname.replace(/\/+$/, '').split('/').pop() || '';
  const route = ROUTES[action];
  if (!route) return json({ error: 'NOT_FOUND' }, 404);
  if (request.method !== route.method) return json({ error: 'METHOD_NOT_ALLOWED' }, 405, { Allow: route.method });

  const cfg = getGmailConfigStatus();
  if (!cfg.configured) {
    recordMetric(action, 'unconfigured', startedAt);
    if (action === 'status') return json({ configured: false, connected: false, email: null, missing: cfg.missing });
    if (action === 'callback') return Response.redirect(`${url.origin}/?gmail=error_config`, 302);
    return json({ error: 'GMAIL_NOT_CONFIGURED', message: 'Máy chủ chưa cấu hình Google OAuth.' }, 503);
  }

  try {
    const res = await route.run(request, url);
    recordMetric(action, res.status < 400 ? 'success' : `http_${res.status}`, startedAt);
    return res;
  } catch (err) {
    if (err instanceof GmailError) {
      recordMetric(action, err.code.toLowerCase(), startedAt);
      return json({ error: err.code, message: err.message }, err.status);
    }
    recordMetric(action, 'internal_error', startedAt);
    console.error('[gmail]', action, err instanceof Error ? err.message : err);
    return json({ error: 'INTERNAL_ERROR', message: 'Lỗi máy chủ Gmail.' }, 500);
  }
}
