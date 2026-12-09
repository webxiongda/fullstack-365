// Fullstack 365 服务端：零依赖
//   GET/PUT /api/state      进度同步（头部 X-Sync-Key）
//   GET     /api/ai/status  AI 是否已配置
//   POST    /api/ai/chat    AI 对话，流式 SSE（头部 X-AI-Code）
//   GET     /api/health
// 密钥只放在 DATA_DIR/.env（不在站点目录、不进 Git）：
//   LLM_API_KEY=...  LLM_BASE_URL=https://api.deepseek.com  LLM_MODEL=deepseek-flash  AI_PASSCODE=至少8位
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT || 3005);
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data-store');
fs.mkdirSync(DATA_DIR, { recursive: true });

// 读取 DATA_DIR/.env，不覆盖已有环境变量
try {
  for (const line of fs.readFileSync(path.join(DATA_DIR, '.env'), 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
} catch { /* 没有 .env 时 AI 功能关闭 */ }

const cfg = {
  key: process.env.LLM_API_KEY || '',
  base: (process.env.LLM_BASE_URL || 'https://api.deepseek.com').replace(/\/+$/, ''),
  model: process.env.LLM_MODEL || 'deepseek-flash',
  pass: process.env.AI_PASSCODE || '',
  dailyCap: Number(process.env.AI_DAILY_CAP || 300),
};
const aiEnabled = () => !!(cfg.key && cfg.pass.length >= 8);

const MAX_STATE = 2 * 1024 * 1024;
const MAX_AI_BODY = 64 * 1024;
const MAX_AI_CHARS = 40000;

// 限流：API 每 IP 每分钟 120 次；AI 每 IP 每 10 分钟 40 次 + 全站每天上限
const hits = new Map(), aiHits = new Map();
let aiDay = '', aiCount = 0;
setInterval(() => hits.clear(), 60_000).unref();
setInterval(() => aiHits.clear(), 600_000).unref();

const send = (res, code, obj) => {
  if (res.headersSent) return res.end();
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
};
const sha = s => crypto.createHash('sha256').update(s).digest();
const safeEq = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));

function readBody(req, res, limit, cb) {
  let size = 0; const chunks = [];
  req.on('data', c => {
    size += c.length;
    if (size > limit) { send(res, 413, { error: 'too large' }); req.destroy(); return; }
    chunks.push(c);
  });
  req.on('end', () => {
    if (res.writableEnded) return;
    try { cb(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { send(res, 400, { error: 'bad json' }); }
  });
}

// ---------- 进度同步 ----------
function handleState(req, res) {
  const key = String(req.headers['x-sync-key'] || '');
  if (key.length < 8 || key.length > 200) return send(res, 400, { error: 'invalid key' });
  const id = crypto.createHash('sha256').update('fs365:' + key).digest('hex');
  const file = path.join(DATA_DIR, id + '.json');
  if (req.method === 'GET') {
    return fs.readFile(file, 'utf8', (err, txt) => {
      if (err) return send(res, 200, { state: null });
      try { send(res, 200, { state: JSON.parse(txt) }); } catch { send(res, 500, { error: 'corrupt' }); }
    });
  }
  if (req.method === 'PUT') {
    return readBody(req, res, MAX_STATE, body => {
      const s = body && body.state;
      if (!s || typeof s !== 'object' || typeof s.done !== 'object' || typeof s.updatedAt !== 'number') return send(res, 400, { error: 'bad state' });
      const tmp = file + '.tmp';
      fs.writeFile(tmp, JSON.stringify(s), err => {
        if (err) return send(res, 500, { error: 'write failed' });
        fs.rename(tmp, file, e2 => (e2 ? send(res, 500, { error: 'write failed' }) : send(res, 200, { ok: true })));
      });
    });
  }
  send(res, 405, { error: 'method not allowed' });
}

// ---------- AI 对话 ----------
function handleChat(req, res, ip) {
  if (req.method !== 'POST') return send(res, 405, { error: 'method not allowed' });
  if (!aiEnabled()) return send(res, 503, { error: 'ai disabled' });
  const code = String(req.headers['x-ai-code'] || '');
  if (!code || !safeEq(code, cfg.pass)) return send(res, 401, { error: 'bad ai code' });
  const n = (aiHits.get(ip) || 0) + 1; aiHits.set(ip, n);
  if (n > 40) return send(res, 429, { error: 'too many ai requests' });
  const today = new Date().toISOString().slice(0, 10);
  if (aiDay !== today) { aiDay = today; aiCount = 0; }
  if (++aiCount > cfg.dailyCap) return send(res, 429, { error: 'daily cap reached' });

  readBody(req, res, MAX_AI_BODY, async body => {
    const msgs = Array.isArray(body.messages) ? body.messages : null;
    const ok = msgs && msgs.length > 0 && msgs.length <= 60 &&
      msgs.every(m => m && ['system', 'user', 'assistant'].includes(m.role) && typeof m.content === 'string');
    if (!ok) return send(res, 400, { error: 'bad messages' });
    if (msgs.reduce((s, m) => s + m.content.length, 0) > MAX_AI_CHARS) return send(res, 413, { error: 'conversation too long' });

    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 120_000);
    res.on('close', () => ac.abort());   // 浏览器取消时同时取消上游
    let upstream;
    try {
      upstream = await fetch(cfg.base + '/chat/completions', {
        method: 'POST', signal: ac.signal,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + cfg.key },
        body: JSON.stringify({ model: cfg.model, messages: msgs, stream: true, max_tokens: 1800, temperature: 0.6 }),
      });
    } catch (e) {
      clearTimeout(timer);
      return send(res, 502, { error: 'upstream unreachable' });
    }
    if (!upstream.ok || !upstream.body) {
      clearTimeout(timer);
      const text = await upstream.text().catch(() => '');
      console.error('upstream', upstream.status, text.slice(0, 300));
      return send(res, 502, { error: 'upstream ' + upstream.status });
    }
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
    const out = obj => res.write('data: ' + JSON.stringify(obj) + '\n\n');
    const dec = new TextDecoder(); let buf = '';
    try {
      for await (const chunk of upstream.body) {
        buf += dec.decode(chunk, { stream: true });
        const lines = buf.split('\n'); buf = lines.pop();     // 最后一行可能不完整，留到下次拼接
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data:')) continue;
          const data = line.slice(5).trim();
          if (data === '[DONE]') continue;
          try {
            const t = JSON.parse(data).choices?.[0]?.delta?.content;
            if (t) out({ t });
          } catch { /* 忽略无法解析的行 */ }
        }
      }
      out({ done: true });
    } catch (e) {
      if (!res.writableEnded) out({ error: ac.signal.aborted ? 'timeout or cancelled' : 'stream broken' });
    } finally {
      clearTimeout(timer);
      res.end();
    }
  });
}

// ---------- 静态文件（仅本地调试；线上由 Nginx 提供） ----------
function serveStatic(url, res) {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const p = path.normalize(path.join(__dirname, url === '/' ? 'index.html' : url));
  if (!p.startsWith(__dirname + path.sep) || p.endsWith('server.js')) return send(res, 403, { error: 'forbidden' });
  fs.readFile(p, (err, buf) => {
    if (err) return send(res, 404, { error: 'not found' });
    res.writeHead(200, { 'Content-Type': (types[path.extname(p)] || 'text/plain') + '; charset=utf-8' });
    res.end(buf);
  });
}

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  const ip = String(req.headers['x-real-ip'] || req.socket.remoteAddress);
  if (url.startsWith('/api/')) {
    const n = (hits.get(ip) || 0) + 1; hits.set(ip, n);
    if (n > 120) return send(res, 429, { error: 'too many requests' });
  }
  if (url === '/api/health') return send(res, 200, { ok: true });
  if (url === '/api/ai/status') return send(res, 200, { enabled: aiEnabled(), model: aiEnabled() ? cfg.model : null });
  if (url === '/api/ai/chat') return handleChat(req, res, ip);
  if (url === '/api/state') return handleState(req, res);
  if (!url.startsWith('/api/') && process.env.SERVE_STATIC) return serveStatic(url, res);
  send(res, 404, { error: 'not found' });
});

if (require.main === module) server.listen(PORT, '127.0.0.1', () => console.log('fs365 on', PORT, 'ai', aiEnabled() ? cfg.model : 'off'));
module.exports = { server };
