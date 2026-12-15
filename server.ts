import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import {
  GEMINI_MODEL,
  isGeminiConfigured,
  handleAiHarness,
  handleEvaluateEssay,
  handleEvaluateSpeaking,
  handleEvaluateStructureDraft,
  handleTranslateCollocations,
  handleBroadsheetEdition,
  handleWordConstellation,
} from './lib/server/geminiCore.js';
import {
  DEFAULT_ELEVENLABS_VOICE_ID,
  getElevenLabsApiKey,
  getTtsStatusPayload,
  handleTtsSynthesize,
} from './lib/server/ttsCore.js';
import { handleGmailRequest } from './lib/server/gmailOAuthCore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const isProductionEnv = process.env.NODE_ENV === 'production';
  const PORT = Number(process.env.PORT) || (isProductionEnv ? 8080 : 3000);

  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Lightweight security headers (iframe-safe for preview & production)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Gzip-compress large static JSON datasets (/data/*.json, /data_all_50.json) on the fly
  const gzipJsonCache = new Map<string, { mtimeMs: number; gz: Buffer }>();
  app.get(['/data/:file', '/data_all_50.json'], (req, res, next) => {
    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    if (!acceptEncoding.includes('gzip') || !req.path.endsWith('.json')) {
      return next();
    }
    const relPath = req.path.replace(/^\/+/, '');
    if (relPath.includes('..')) return res.status(400).end();
    const distCandidate = path.join(__dirname, 'dist', relPath);
    const publicCandidate = path.join(__dirname, 'public', relPath);
    const targetFile = fs.existsSync(distCandidate)
      ? distCandidate
      : fs.existsSync(publicCandidate)
      ? publicCandidate
      : null;
    if (!targetFile) return next();

    try {
      const stat = fs.statSync(targetFile);
      const cached = gzipJsonCache.get(targetFile);
      let gzBuf: Buffer;
      if (cached && cached.mtimeMs === stat.mtimeMs) {
        gzBuf = cached.gz;
      } else {
        gzBuf = zlib.gzipSync(fs.readFileSync(targetFile), { level: 6 });
        gzipJsonCache.set(targetFile, { mtimeMs: stat.mtimeMs, gz: gzBuf });
      }
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
      return res.status(200).send(gzBuf);
    } catch {
      return next();
    }
  });

  // Health check endpoints
  app.get(['/_health', '/healthz'], (_req, res) => {
    res.status(200).send('OK');
  });

  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      ok: true,
      service: 'master-english-api',
      gemini: {
        configured: isGeminiConfigured(),
        model: GEMINI_MODEL,
      },
      tts: getTtsStatusPayload(),
      timestamp: new Date().toISOString(),
    });
  });

  // --------------------------------------------------------------------------
  // TTS Proxy Endpoints (delegated to shared lib/server/ttsCore)
  // --------------------------------------------------------------------------
  app.get('/api/tts/status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(getTtsStatusPayload());
  });

  app.post('/api/tts', async (req, res) => {
    const result = await handleTtsSynthesize((req.body || {}) as Record<string, unknown>);
    Object.entries(result.headers).forEach(([k, v]) => res.setHeader(k, v));
    if (result.audioBuffer) {
      return res.status(result.status).send(result.audioBuffer);
    }
    return res.status(result.status).json(result.jsonBody || { error: 'TTS_ERROR' });
  });

  // --------------------------------------------------------------------------
  // Gmail Workspace OAuth 2.0 + Gmail API proxy (shared lib/server/gmailOAuthCore)
  // --------------------------------------------------------------------------
  app.all('/api/gmail/:action', async (req, res) => {
    const origin = `${req.protocol}://${req.get('host')}`;
    const headers = new Headers();
    Object.entries(req.headers).forEach(([k, v]) => {
      if (typeof v === 'string') headers.set(k, v);
      else if (Array.isArray(v)) headers.set(k, v.join(', '));
    });
    const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
    const webRequest = new Request(`${origin}${req.originalUrl}`, {
      method: req.method,
      headers,
      body: hasBody ? JSON.stringify(req.body || {}) : undefined,
    });
    const webResponse = await handleGmailRequest(webRequest);
    res.status(webResponse.status);
    webResponse.headers.forEach((value, key) => {
      if (key.toLowerCase() !== 'set-cookie') res.setHeader(key, value);
    });
    const cookies = webResponse.headers.getSetCookie();
    if (cookies.length) res.setHeader('Set-Cookie', cookies);
    res.send(Buffer.from(await webResponse.arrayBuffer()));
  });

  // --------------------------------------------------------------------------
  // Gemini 4 Hydrogen Endpoints (delegated to shared lib/server/geminiCore)
  // --------------------------------------------------------------------------
  app.post('/api/evaluate-essay', async (req, res) => {
    const result = await handleEvaluateEssay((req.body || {}) as Record<string, unknown>);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(result.status).json(result.body);
  });

  app.post('/api/evaluate-speaking', async (req, res) => {
    const result = await handleEvaluateSpeaking((req.body || {}) as Record<string, unknown>);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(result.status).json(result.body);
  });

  app.post('/api/evaluate-structure-draft', async (req, res) => {
    const result = await handleEvaluateStructureDraft((req.body || {}) as Record<string, unknown>);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(result.status).json(result.body);
  });

  app.post('/api/translate-collocations', async (req, res) => {
    const result = await handleTranslateCollocations((req.body || {}) as Record<string, unknown>);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(result.status).json(result.body);
  });

  app.post('/api/ai-harness', async (req, res) => {
    const result = await handleAiHarness((req.body || {}) as Record<string, unknown>);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(result.status).json(result.body);
  });

  app.post('/api/broadsheet-edition', async (req, res) => {
    const result = await handleBroadsheetEdition((req.body || {}) as Record<string, unknown>);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(result.status).json(result.body);
  });

  app.post('/api/word-constellation', async (req, res) => {
    const result = await handleWordConstellation((req.body || {}) as Record<string, unknown>);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(result.status).json(result.body);
  });

  const distPath = path.join(__dirname, 'dist');
  const publicPath = path.join(__dirname, 'public');

  app.get('/sitemap.xml', (_req, res) => {
    const sitemapInDist = path.join(distPath, 'sitemap.xml');
    const sitemapInPublic = path.join(publicPath, 'sitemap.xml');
    const targetFile = fs.existsSync(sitemapInDist) ? sitemapInDist : sitemapInPublic;

    if (fs.existsSync(targetFile)) {
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.status(200).sendFile(targetFile);
    }
    return res.status(404).send('Sitemap not found');
  });

  app.get('/robots.txt', (_req, res) => {
    const robotsInDist = path.join(distPath, 'robots.txt');
    const robotsInPublic = path.join(publicPath, 'robots.txt');
    const targetFile = fs.existsSync(robotsInDist) ? robotsInDist : robotsInPublic;

    if (fs.existsSync(targetFile)) {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.status(200).sendFile(targetFile);
    }
    return res.status(404).send('robots.txt not found');
  });

  app.get('/manifest.json', (_req, res) => {
    const manifestInDist = path.join(distPath, 'manifest.json');
    const manifestInPublic = path.join(publicPath, 'manifest.json');
    const targetFile = fs.existsSync(manifestInDist) ? manifestInDist : manifestInPublic;

    if (fs.existsSync(targetFile)) {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      return res.status(200).sendFile(targetFile);
    }
    return res.status(404).send('manifest.json not found');
  });

  app.get(
    [
      '/favicon.ico',
      '/favicon.png',
      '/apple-touch-icon.png',
      '/assets/brand/favicon.png',
      '/assets/brand/favicon.ico',
      '/assets/brand/favicon-32x32.png',
      '/assets/brand/favicon-16x16.png',
    ],
    (req, res) => {
      const relPath = req.path.replace(/^\/+/, '');
      const distFile = path.join(distPath, relPath);
      const publicFile = path.join(publicPath, relPath);
      const targetFile = fs.existsSync(publicFile)
        ? publicFile
        : fs.existsSync(distFile)
        ? distFile
        : null;

      if (targetFile) {
        res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
        if (req.path.endsWith('.ico')) {
          res.setHeader('Content-Type', 'image/x-icon');
        } else if (req.path.endsWith('.png')) {
          res.setHeader('Content-Type', 'image/png');
        }
        return res.sendFile(targetFile);
      }
      return res.status(404).send('Icon not found');
    }
  );

  if (!isProductionEnv) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const indexHtmlPath = path.join(distPath, 'index.html');
    const hasDistBuild = fs.existsSync(indexHtmlPath);

    if (!hasDistBuild) {
      console.warn(
        '[Startup Warning] dist/index.html not found in production mode. Run `npm run build` before starting.'
      );
    }

    if (fs.existsSync(distPath)) {
      app.use(
        express.static(distPath, {
          etag: true,
          lastModified: true,
          setHeaders(res, filePath) {
            if (
              filePath.includes(`${path.sep}assets${path.sep}`) &&
              /\.[a-f0-9]{8,}\./i.test(path.basename(filePath))
            ) {
              res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            } else if (filePath.endsWith('.html')) {
              res.setHeader('Cache-Control', 'no-cache');
            } else {
              res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
            }
          },
        })
      );
    }

    if (fs.existsSync(publicPath)) {
      app.use(
        express.static(publicPath, {
          etag: true,
          lastModified: true,
          setHeaders(res, filePath) {
            if (filePath.endsWith('.json')) {
              res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
            }
          },
        })
      );
    }

    app.use('/api', (_req, res) => {
      res.status(404).json({ error: 'API_ROUTE_NOT_FOUND' });
    });

    app.get('*', (req, res) => {
      if (
        req.path.startsWith('/data/') ||
        /\.(?:json|js|mjs|css|map|png|jpe?g|webp|gif|svg|ico|mp3|wav|woff2?|ttf)$/i.test(req.path)
      ) {
        return res.status(404).send('Not found');
      }
      if (!fs.existsSync(indexHtmlPath)) {
        return res.status(503).send('Application build not ready.');
      }
      res.setHeader('Cache-Control', 'no-cache');
      return res.sendFile(indexHtmlPath);
    });
  }

  if (!isGeminiConfigured()) {
    console.warn('[Startup Notice] GEMINI_API_KEY is not set; AI endpoints will return 503 until configured.');
  }
  if (!getElevenLabsApiKey()) {
    console.warn('[Startup Notice] ELEVENLABS_API_KEY is not set; TTS endpoint will use fallback audio stream.');
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Server running on http://0.0.0.0:${PORT} [mode=${isProductionEnv ? 'production' : 'development'}, model=${GEMINI_MODEL}, ElevenLabs Voice ID=${DEFAULT_ELEVENLABS_VOICE_ID}]`
    );
  });
}

startServer().catch((err) => {
  console.error('[Server Startup Error]:', err);
});
