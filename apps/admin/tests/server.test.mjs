import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import http from 'node:http';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from '../serverApp.mjs';

let upstream, upstreamUrl, seen = [];
let app, appUrl, srv;
const dist = mkdtempSync(join(tmpdir(), 'admin-dist-'));
mkdirSync(join(dist, 'assets'));
writeFileSync(join(dist, 'index.html'), '<!doctype html><div id="root"></div>');
writeFileSync(join(dist, 'assets', 'app.js'), 'console.log(1)');

function listen(server) {
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${server.address().port}`)));
}

beforeAll(async () => {
  upstream = http.createServer((req, res) => {
    let body = '';
    req.on('data', c => { body += c; });
    req.on('end', () => {
      seen.push({ method: req.method, url: req.url, headers: req.headers, body });
      res.writeHead(201, { 'content-type': 'application/json', 'x-up': '1' });
      res.end(JSON.stringify({ ok: true }));
    });
  });
  upstreamUrl = await listen(upstream);
  app = createServer({ apiUrl: upstreamUrl, distDir: dist });
  srv = http.createServer(app);
  appUrl = await listen(srv);
});
afterAll(() => { upstream.close(); srv.close(); });

describe('admin server', () => {
  it('forwards /api calls with method, path, query, body and auth', async () => {
    seen = [];
    const r = await fetch(`${appUrl}/api/shop/admin/products?x=1`, {
      method: 'POST', headers: { authorization: 'Bearer t', 'content-type': 'application/json', 'x-forwarded-for': '9.9.9.9' },
      body: JSON.stringify({ a: 1 }),
    });
    expect(r.status).toBe(201);
    expect(await r.json()).toEqual({ ok: true });
    expect(seen[0]).toMatchObject({ method: 'POST', url: '/api/shop/admin/products?x=1', body: '{"a":1}' });
    expect(seen[0].headers.authorization).toBe('Bearer t');
    expect(seen[0].headers['x-forwarded-for']).toMatch(/^9\.9\.9\.9, /);   // client hop appended
  });
  it('serves files and falls back to index.html for app routes', async () => {
    expect(await (await fetch(`${appUrl}/assets/app.js`)).text()).toBe('console.log(1)');
    const page = await fetch(`${appUrl}/club/claims`);
    expect(page.status).toBe(200);
    expect(await page.text()).toContain('id="root"');
    expect(page.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
    expect(page.headers.get('x-content-type-options')).toBe('nosniff');
  });
  it('proxies /api itself too, never answering it with index.html', async () => {
    seen = [];
    const r = await fetch(`${appUrl}/api`);
    expect(seen.length).toBe(1);   // /api itself is proxied too
    expect(r.headers.get('content-type')).toContain('application/json');
  });
  it('answers 502 JSON when the API is down', async () => {
    const down = createServer({ apiUrl: 'http://127.0.0.1:9', distDir: dist });
    const s = http.createServer(down);
    const u = await listen(s);
    const r = await fetch(`${u}/api/health`);
    expect(r.status).toBe(502);
    expect(await r.json()).toEqual({ error: 'api_unreachable' });
    s.close();
  });
  it('fails the browser request when the upstream body is cut short', async () => {
    const cut = http.createServer((req, res) => {
      res.writeHead(200, { 'content-type': 'application/json', 'content-length': '100' });
      res.write('{"partial":');
      setTimeout(() => req.socket.destroy(), 50);
    });
    const cutUrl = await listen(cut);
    const s = http.createServer(createServer({ apiUrl: cutUrl, distDir: dist }));
    const u = await listen(s);
    let body = null, failed = false;
    try {
      const r = await fetch(`${u}/api/cut`);
      body = await r.text();
    } catch { failed = true; }
    s.close(); cut.close();
    expect(failed).toBe(true);
    expect(body).toBeNull();
  });
  it('closes the upstream request when the client aborts', async () => {
    let closedAt = 0;
    let started;
    const startedP = new Promise(r => { started = r; });
    const slow = http.createServer((req, res) => {
      res.on('close', () => { closedAt = Date.now(); });
      started();   // never answers
    });
    const slowUrl = await listen(slow);
    const s = http.createServer(createServer({ apiUrl: slowUrl, distDir: dist }));
    const u = await listen(s);
    const ac = new AbortController();
    const p = fetch(`${u}/api/slow`, { signal: ac.signal }).catch(() => 'aborted');
    await startedP;
    const t0 = Date.now();
    ac.abort();
    expect(await p).toBe('aborted');
    for (let i = 0; i < 40 && !closedAt; i++) await new Promise(r => setTimeout(r, 50));
    s.close(); slow.closeAllConnections?.(); slow.close();
    expect(closedAt).toBeGreaterThan(0);
    expect(closedAt - t0).toBeLessThan(3000);
  });
  it('refuses to start without an API URL', () => {
    expect(() => createServer({ apiUrl: '', distDir: dist })).toThrow(/ZAI_API_URL/);
  });
});
