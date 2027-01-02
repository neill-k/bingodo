import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.join(__dirname, 'dist');
const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
};

function readRuntimeFirebaseConfig() {
  const apiKey = (process.env.EXPO_PUBLIC_FIREBASE_API_KEY || process.env.FIREBASE_API_KEY || '').trim();
  const authDomain = (process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || process.env.FIREBASE_AUTH_DOMAIN || '').trim();
  const databaseURL = (process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL || process.env.FIREBASE_DATABASE_URL || '').trim();
  const projectId = (process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || '').trim();
  const storageBucket = (process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || process.env.FIREBASE_STORAGE_BUCKET || '').trim();
  const messagingSenderId = (
    process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ||
    process.env.FIREBASE_MESSAGING_SENDER_ID ||
    ''
  ).trim();
  const appId = (process.env.EXPO_PUBLIC_FIREBASE_APP_ID || process.env.FIREBASE_APP_ID || '').trim();
  const measurementId = (
    process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID ||
    process.env.FIREBASE_MEASUREMENT_ID ||
    ''
  ).trim();

  const configured = Boolean(apiKey && authDomain && projectId && appId);
  return {
    configured,
    config: configured
      ? {
          apiKey,
          authDomain,
          ...(databaseURL ? { databaseURL } : {}),
          projectId,
          ...(storageBucket ? { storageBucket } : {}),
          ...(messagingSenderId ? { messagingSenderId } : {}),
          appId,
          ...(measurementId ? { measurementId } : {}),
        }
      : null,
  };
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function serveFile(res, filePath, isHashedAsset) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const cacheControl = isHashedAsset
    ? 'public, max-age=31536000, immutable'
    : ext === '.html'
      ? 'no-cache'
      : 'public, max-age=3600';

  const headers = {
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
    // Required so Firebase signInWithPopup Google OAuth window can communicate back cleanly
    'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  };

  res.writeHead(200, headers);
  const stream = fs.createReadStream(filePath);
  stream.on('error', () => {
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    }
    res.end('Internal server error');
  });
  stream.pipe(res);
}

const server = http.createServer((req, res) => {
  const method = req.method || 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method not allowed');
    return;
  }

  const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(parsedUrl.pathname);

  if (pathname === '/health' || pathname === '/api/health') {
    sendJson(res, 200, { ok: true, app: 'bingodo' });
    return;
  }

  if (pathname === '/api/firebase-config') {
    sendJson(res, 200, readRuntimeFirebaseConfig());
    return;
  }

  // Resolve static file safely within DIST_DIR
  const safeRelative = pathname.replace(/^\/+/, '');
  const candidate = path.resolve(DIST_DIR, safeRelative);
  if (candidate.startsWith(DIST_DIR) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    const isHashed = pathname.startsWith('/_expo/static/');
    serveFile(res, candidate, isHashed);
    return;
  }

  // Try matching static .html route (e.g. /scan -> dist/scan.html if present)
  if (safeRelative && !path.extname(safeRelative)) {
    const htmlCandidate = path.resolve(DIST_DIR, `${safeRelative}.html`);
    if (htmlCandidate.startsWith(DIST_DIR) && fs.existsSync(htmlCandidate) && fs.statSync(htmlCandidate).isFile()) {
      serveFile(res, htmlCandidate, false);
      return;
    }
  }

  // SPA fallback for Expo Router client routes
  const indexHtml = path.join(DIST_DIR, 'index.html');
  if (fs.existsSync(indexHtml)) {
    serveFile(res, indexHtml, false);
    return;
  }

  res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('bingodo web bundle not found. Run `npm run build:web` first.');
});

server.listen(PORT, HOST, () => {
  console.log(`bingodo server listening on http://${HOST}:${PORT}`);
});

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 4000).unref();
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
