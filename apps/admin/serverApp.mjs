import express from 'express';
import { join } from 'node:path';
import http from 'node:http';
import https from 'node:https';

/*
 * The admin's web server: built files, SPA fallback, and /api/* forwarded to
 * the club API over the internal network (same origin for the browser).
 */

const HOP = new Set(['connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'host', 'content-length']);

export function createServer({ apiUrl, distDir }) {
  if (!apiUrl) throw new Error('ZAI_API_URL is not set');
  const upstream = new URL(apiUrl);
  const client = upstream.protocol === 'https:' ? https : http;
  const app = express();
  app.disable('x-powered-by');

  app.use((req, res, next) => {
    res.setHeader('Content-Security-Policy', "frame-ancestors 'none'");
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  app.use((req, res, next) => {
    if (req.path !== '/api' && !req.path.startsWith('/api/')) return next();
    const headers = {};
    for (const [k, v] of Object.entries(req.headers)) if (!HOP.has(k)) headers[k] = v;
    const ip = req.socket.remoteAddress || '';
    headers['x-forwarded-for'] = req.headers['x-forwarded-for'] ? `${req.headers['x-forwarded-for']}, ${ip}` : ip;
    headers['x-forwarded-proto'] = req.headers['x-forwarded-proto'] || 'https';
    const out = client.request({
      protocol: upstream.protocol, hostname: upstream.hostname, port: upstream.port,
      method: req.method, path: req.originalUrl, headers, timeout: 30_000,
    }, (up) => {
      const h = { ...up.headers };
      delete h['transfer-encoding']; delete h['connection'];
      res.writeHead(up.statusCode || 502, h);
      // A response cut short upstream must fail for the browser, never end cleanly.
      up.on('aborted', () => res.destroy());
      up.on('error', () => res.destroy());
      up.pipe(res);
    });
    out.on('timeout', () => out.destroy(new Error('timeout')));
    out.on('error', () => {
      if (!res.headersSent) res.status(502).json({ error: 'api_unreachable' });
      else res.destroy();
    });
    // Client went away before we finished: stop the upstream call too.
    res.on('close', () => { if (!res.writableFinished) out.destroy(); });
    req.pipe(out);
  });

  app.use(express.static(distDir, { index: false, maxAge: '1h' }));
  app.get('*', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(join(distDir, 'index.html'));
  });
  return app;
}
