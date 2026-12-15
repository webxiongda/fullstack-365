// Fullstack 365 服务端：零依赖
//   GET/PUT /api/state      进度同步（头部 X-Sync-Key）。带版本号 rev：PUT 时 rev 和服务器不一致返回 409 + 服务器进度，
//                           客户端合并（web/state.js）后用新 rev 重试，旧设备不会覆盖新进度
//   GET     /api/ai/status  AI 是否已配置
//   POST    /api/ai/chat    AI 对话，流式 SSE（头部 X-AI-Code）
//   GET     /api/health
// 密钥只放在 DATA_DIR/.env（不在站点目录、不进 Git）：
//   LLM_API_KEY=...  LLM_BASE_URL=https://api.deepseek.com  LLM_MODEL=deepseek-flash  AI_PASSCODE=至少8位
// 进度文件：DATA_DIR/<口令哈希>.json，内容 { rev, state }。每天第一次覆盖前在 DATA_DIR/snapshots/ 留一份快照（每个口令保留 7 份），
// 恢复：把快照复制回 DATA_DIR/<口令哈希>.json 即可（rev 会从快照里的值继续）。
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const SECURITY_HEADERS = require('./security-headers.json');

const PORT = Number(process.env.PORT || 3005);
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data-store');
const SNAP_DIR = path.join(DATA_DIR, 'snapshots');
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
const MAX_KEYS = Number(process.env.SYNC_MAX_KEYS || 20);   // 最多多少个同步口令（防止有人随手造口令把磁盘写满）
const SNAP_KEEP = 7;

// 限流：API 每 IP 每分钟 120 次；AI 每 IP 每 10 分钟 40 次 + 全站每天上限
const hits = new Map(), aiHits = new Map();
let aiDay = '', aiCount = 0;
setInterval(() => hits.clear(), 60_000).unref();
setInterval(() => aiHits.clear(), 600_000).unref();

const send = (res, code, obj) => {
  if (res.headersSent) return res.end();
  const body = Buffer.from(JSON.stringify(obj));
  const accept = String((res.req && res.req.headers['accept-encoding']) || '');
  const gz = body.length > 1024 && /\bgzip\b/.test(accept);
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
  if (gz) { headers['Content-Encoding'] = 'gzip'; headers.Vary = 'Accept-Encoding'; }
  res.writeHead(code, headers);
  res.end(gz ? zlib.gzipSync(body) : body);
};
const sha = s => crypto.createHash('sha256').update(s).digest();
const safeEq = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));
const ymd = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// 读完整个请求体再处理；超过上限时丢弃内容、读完后返回 413（中途断开连接会让 Nginx 报 502，客户端看不到原因）
function readBody(req, res, limit, cb) {
  let size = 0; const chunks = [];
  req.on('data', c => { size += c.length; if (size <= limit) chunks.push(c); });
  req.on('end', () => {
    if (res.writableEnded) return;
    if (size > limit) return send(res, 413, { error: 'too large' });
    let body;
    try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return send(res, 400, { error: 'bad json' }); }
    Promise.resolve().then(() => cb(body)).catch(e => { console.error('handler error', e); send(res, 500, { error: 'server error' }); });
  });
}

// ---------- 进度同步 ----------
const ID_FILE = /^[0-9a-f]{64}\.json$/;
const validState = s => !!s && typeof s === 'object' && !Array.isArray(s) && !!s.done && typeof s.done === 'object' && !Array.isArray(s.done) && typeof s.updatedAt === 'number';

// 读进度文件：不存在返回 null；旧格式（直接存 state）当作 rev 0；内容损坏当作空，下次写入前会先留快照
function readEntry(file) {
  let txt;
  try { txt = fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
  try {
    const j = JSON.parse(txt);
    return Number.isInteger(j.rev) && j.state && typeof j.state === 'object' ? j : { rev: 0, state: j };
  } catch {
    console.error('corrupt state file', path.basename(file));
    return { rev: 0, state: null };
  }
}

// 每天第一次覆盖前留一份快照：误操作、客户端 bug 时可以手动恢复
function snapshot(file, id) {
  fs.mkdirSync(SNAP_DIR, { recursive: true });
  const snap = path.join(SNAP_DIR, `${id}.${ymd()}.json`);
  if (fs.existsSync(snap)) return;
  fs.copyFileSync(file, snap);
  const mine = fs.readdirSync(SNAP_DIR).filter(f => f.startsWith(id + '.')).sort();
  for (const f of mine.slice(0, -SNAP_KEEP)) fs.unlinkSync(path.join(SNAP_DIR, f));
}

function handleState(req, res) {
  const key = String(req.headers['x-sync-key'] || '');
  if (key.length < 8 || key.length > 200) return send(res, 400, { error: 'invalid key' });
  const id = crypto.createHash('sha256').update('fs365:' + key).digest('hex');
  const file = path.join(DATA_DIR, id + '.json');
  if (req.method === 'GET') {
    let cur;
    try { cur = readEntry(file); } catch { return send(res, 500, { error: 'read failed' }); }
    const rev = cur ? cur.rev : 0;
    // 客户端带上自己最后见过的版本号；服务器没变化就回 204，省掉整份进度的下载
    const want = Number(req.headers['x-sync-rev']);
    if (Number.isInteger(want) && want === rev && (!cur || cur.state)) {
      res.writeHead(204, { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      return res.end();
    }
    return send(res, 200, { state: cur ? cur.state : null, rev });
  }
  if (req.method === 'PUT') {
    return readBody(req, res, MAX_STATE, body => {
      const s = body && body.state, base = body && body.rev;
      if (!validState(s)) return send(res, 400, { error: 'bad state' });
      if (!Number.isInteger(base) || base < 0) return send(res, 400, { error: 'rev required' });
      // 从读版本号到写完文件全是同步调用：Node 单线程，这段执行时不会插进别的请求，比较和写入是原子的
      let cur;
      try { cur = readEntry(file); } catch { return send(res, 500, { error: 'read failed' }); }
      const rev = cur ? cur.rev : 0;
      if (base !== rev) return send(res, 409, { error: 'conflict', state: cur ? cur.state : null, rev });
      if (!cur && fs.readdirSync(DATA_DIR).filter(f => ID_FILE.test(f)).length >= MAX_KEYS) return send(res, 507, { error: 'too many sync keys' });
      const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
      try {
        if (cur) snapshot(file, id);
        fs.writeFileSync(tmp, JSON.stringify({ rev: rev + 1, state: s }));
        fs.renameSync(tmp, file);
      } catch (e) {
        fs.rmSync(tmp, { force: true });
        console.error('write failed', e.message);
        return send(res, 500, { error: 'write failed' });
      }
      send(res, 200, { ok: true, rev: rev + 1 });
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

// ---------- 静态文件（仅本地调试；线上由 Nginx 提供，规则相同：只放行首页和 js / css，带同样的安全响应头） ----------
const STATIC_FILE = /^\/[\w./-]+\.(js|css)$/;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
function serveStatic(url, res) {
  if (url === '/') url = '/index.html';
  if (url !== '/index.html' && (!STATIC_FILE.test(url) || url === '/server.js')) return send(res, 404, { error: 'not found' });
  const p = path.normalize(path.join(__dirname, url));
  if (!p.startsWith(__dirname + path.sep)) return send(res, 404, { error: 'not found' });
  fs.readFile(p, (err, buf) => {
    if (err) return send(res, 404, { error: 'not found' });
    res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': TYPES[path.extname(p)] + '; charset=utf-8', 'Cache-Control': 'no-cache' });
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
module.exports = { server, SECURITY_HEADERS };
