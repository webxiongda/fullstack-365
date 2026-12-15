// 运行：node --test tests/*.test.js
// 用一个假的大模型上游（故意把 SSE 行切碎发送）测试 AI 代理；同步接口测版本冲突、并发写、快照、口令上限
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');

let upstream, app, base, lastUpstreamBody, dir;
const PASS = 'test-pass-123';
const MAX_KEYS = 6;

before(async () => {
  upstream = http.createServer((req, res) => {
    let b = ''; req.on('data', c => (b += c)); req.on('end', async () => {
      lastUpstreamBody = JSON.parse(b);
      if (req.headers.authorization !== 'Bearer fake-key') { res.writeHead(401); return res.end('no'); }
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      const evts = ['你好', '，请', '介绍一下项目'].map(t => `data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\n`);
      const all = ': keep-alive\n\n' + evts.join('') + 'data: [DONE]\n\n';
      for (let i = 0; i < all.length; i += 7) { res.write(all.slice(i, i + 7)); await new Promise(r => setTimeout(r, 2)); }
      res.end();
    });
  });
  await new Promise(r => upstream.listen(0, '127.0.0.1', r));
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fs365-'));
  fs.writeFileSync(path.join(dir, '.env'), `LLM_API_KEY=fake-key\nLLM_BASE_URL=http://127.0.0.1:${upstream.address().port}\nLLM_MODEL=test-model\nAI_PASSCODE="${PASS}"\n`);
  process.env.DATA_DIR = dir;
  process.env.SYNC_MAX_KEYS = String(MAX_KEYS);
  delete process.env.LLM_API_KEY; delete process.env.AI_PASSCODE;
  ({ server: app } = require('../web/server.js'));
  await new Promise(r => app.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${app.address().port}`;
});
after(() => { app.close(); upstream.close(); });

const chat = (body, code = PASS) => fetch(base + '/api/ai/chat', {
  method: 'POST', headers: { 'Content-Type': 'application/json', 'X-AI-Code': code }, body: JSON.stringify(body),
});

test('status 显示已开启，且从 .env 读到模型名', async () => {
  const r = await (await fetch(base + '/api/ai/status')).json();
  assert.deepStrictEqual(r, { enabled: true, model: 'test-model' });
});

test('口令错误返回 401，不调用上游', async () => {
  lastUpstreamBody = null;
  const r = await chat({ messages: [{ role: 'user', content: 'hi' }] }, 'wrong-pass');
  assert.strictEqual(r.status, 401);
  assert.strictEqual(lastUpstreamBody, null);
});

test('非法 messages 返回 400', async () => {
  assert.strictEqual((await chat({ messages: [{ role: 'hacker', content: 'x' }] })).status, 400);
  assert.strictEqual((await chat({ messages: [] })).status, 400);
});

test('对话过长返回 413', async () => {
  const r = await chat({ messages: [{ role: 'user', content: 'a'.repeat(41000) }] });
  assert.strictEqual(r.status, 413);
});

test('流式透传：切碎的 SSE 能完整拼回，且以 done 结束', async () => {
  const r = await chat({ messages: [{ role: 'system', content: 's' }, { role: 'user', content: 'hi' }] });
  assert.strictEqual(r.status, 200);
  const text = await r.text();
  const evts = text.split('\n\n').filter(Boolean).map(l => JSON.parse(l.replace(/^data: /, '')));
  assert.strictEqual(evts.filter(e => e.t).map(e => e.t).join(''), '你好，请介绍一下项目');
  assert.deepStrictEqual(evts.at(-1), { done: true });
  assert.strictEqual(lastUpstreamBody.model, 'test-model');
  assert.strictEqual(lastUpstreamBody.stream, true);
});

// ---------- 同步 ----------
const idOf = key => crypto.createHash('sha256').update('fs365:' + key).digest('hex');
const get = async key => { const r = await fetch(base + '/api/state', { headers: { 'X-Sync-Key': key } }); return { status: r.status, body: await r.json() }; };
const put = async (key, body) => {
  const r = await fetch(base + '/api/state', { method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-Sync-Key': key }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
};
const st = (n, at) => ({ done: { [n]: '2026-12-14' }, updatedAt: at });

test('同步接口：存取一致带版本号，非法请求拒绝', async () => {
  const k = 'sync-key-abc';
  assert.deepStrictEqual((await get(k)).body, { state: null, rev: 0 });
  assert.deepStrictEqual((await put(k, { state: st(1, 9), rev: 0 })).body, { ok: true, rev: 1 });
  assert.deepStrictEqual((await get(k)).body, { state: st(1, 9), rev: 1 });
  assert.strictEqual((await put(k, { state: st(1, 9) })).status, 400, '没带 rev');
  assert.strictEqual((await put(k, { state: { x: 1 }, rev: 1 })).status, 400);
  assert.strictEqual((await put(k, { state: { done: null, updatedAt: 1 }, rev: 1 })).status, 400, 'done 为 null');
  assert.strictEqual((await put(k, { state: [], rev: 1 })).status, 400);
  assert.strictEqual((await put(k, '{bad json')).status, 400);
  assert.strictEqual((await get('short')).status, 400);
});

test('版本冲突：旧设备用旧版本号写入返回 409 和服务器进度，服务器不被覆盖', async () => {
  const k = 'sync-key-conflict';
  await put(k, { state: st(1, 100), rev: 0 });                  // 设备 A 先写，rev → 1
  const r = await put(k, { state: st(2, 200), rev: 0 });        // 设备 B 还拿着 rev 0
  assert.strictEqual(r.status, 409);
  assert.deepStrictEqual([r.body.state, r.body.rev], [st(1, 100), 1]);
  assert.deepStrictEqual((await get(k)).body.state, st(1, 100), '服务器上仍是 A 的进度');
  assert.deepStrictEqual((await put(k, { state: st(2, 200), rev: 1 })).body, { ok: true, rev: 2 }, 'B 合并后用新版本号写入');
});

test('并发写同一个口令：只有一个成功，其余 409，文件完好、不留临时文件', async () => {
  const k = 'sync-key-race';
  await put(k, { state: st(1, 1), rev: 0 });
  const rs = await Promise.all(Array.from({ length: 10 }, (_, i) => put(k, { state: st(i + 2, i + 2), rev: 1 })));
  assert.deepStrictEqual(rs.map(r => r.status).sort(), [200, ...Array(9).fill(409)]);
  const g = await get(k);
  assert.strictEqual(g.body.rev, 2);
  assert.deepStrictEqual(fs.readdirSync(dir).filter(f => f.endsWith('.tmp')), []);
});

test('每天第一次覆盖前留快照，每个口令最多保留 7 份', async () => {
  const k = 'sync-key-snap', id = idOf(k), snaps = path.join(dir, 'snapshots');
  await put(k, { state: st(1, 1), rev: 0 });
  fs.mkdirSync(snaps, { recursive: true });
  for (let d = 1; d <= 9; d++) fs.writeFileSync(path.join(snaps, `${id}.2026-11-0${d}.json`), '{}');
  await put(k, { state: st(2, 2), rev: 1 });
  await put(k, { state: st(3, 3), rev: 2 });                    // 同一天第二次覆盖不再留快照
  const mine = fs.readdirSync(snaps).filter(f => f.startsWith(id)).sort();
  assert.strictEqual(mine.length, 7);
  assert.strictEqual(mine[0], `${id}.2026-11-04.json`, '最旧的被删掉');
  const today = JSON.parse(fs.readFileSync(path.join(snaps, mine.at(-1)), 'utf8'));
  assert.deepStrictEqual(today, { rev: 1, state: st(1, 1) }, '快照是当天第一次覆盖前的版本');
});

test('损坏的进度文件：读取当作空，下一次写入能恢复', async () => {
  const k = 'sync-key-corrupt';
  fs.writeFileSync(path.join(dir, idOf(k) + '.json'), '{"rev":3,"state":');
  assert.deepStrictEqual((await get(k)).body, { state: null, rev: 0 });
  assert.strictEqual((await put(k, { state: st(1, 1), rev: 0 })).status, 200);
  assert.deepStrictEqual((await get(k)).body, { state: st(1, 1), rev: 1 });
});

test('超过 2MB 的进度返回 413，客户端能收到响应', async () => {
  const r = await put('sync-key-big', { state: { done: {}, updatedAt: 1, notes: { 1: 'x'.repeat(2.1 * 1024 * 1024) } }, rev: 0 });
  assert.strictEqual(r.status, 413);
});

const rawGet = (p, headers) => new Promise((ok, fail) => http.get(base + p, { headers }, r => {
  const chunks = []; r.on('data', c => chunks.push(c)); r.on('end', () => ok({ status: r.statusCode, headers: r.headers, body: Buffer.concat(chunks) }));
}).on('error', fail));

test('GET 带 X-Sync-Rev：版本没变返回 204，不下载整份进度', async () => {
  const k = 'sync-key-rev';
  await put(k, { state: st(1, 1), rev: 0 });
  const same = await fetch(base + '/api/state', { headers: { 'X-Sync-Key': k, 'X-Sync-Rev': '1' } });
  assert.strictEqual(same.status, 204);
  assert.strictEqual(await same.text(), '');
  const changed = await fetch(base + '/api/state', { headers: { 'X-Sync-Key': k, 'X-Sync-Rev': '0' } });
  assert.strictEqual(changed.status, 200);
  assert.strictEqual((await changed.json()).rev, 1);
});

test('服务器还没有进度时，带 X-Sync-Rev: 0 也返回 204', async () => {
  const empty = await fetch(base + '/api/state', { headers: { 'X-Sync-Key': 'sync-key-empty-rev', 'X-Sync-Rev': '0' } });
  assert.strictEqual(empty.status, 204);
});

test('进度较大时按 Accept-Encoding: gzip 压缩返回，客户端能正常解开', async () => {
  const k = 'sync-key-abc';                       // 复用已有口令，不占用新的口令配额
  const big = { done: { 1: '2026-12-14' }, updatedAt: 1, notes: { 1: 'x'.repeat(3000) } };
  const cur = await get(k);
  assert.strictEqual((await put(k, { state: big, rev: cur.body.rev })).status, 200);
  const r = await rawGet('/api/state', { 'X-Sync-Key': k, 'Accept-Encoding': 'gzip' });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.headers['content-encoding'], 'gzip');
  assert.deepStrictEqual(JSON.parse(zlib.gunzipSync(r.body).toString()), { state: big, rev: cur.body.rev + 1 });
});

test('同步口令数量有上限：满了新口令返回 507，已有口令照常写', async () => {
  const count = () => fs.readdirSync(dir).filter(f => /^[0-9a-f]{64}\.json$/.test(f)).length;
  for (let i = 0; count() < MAX_KEYS; i++) assert.strictEqual((await put('sync-fill-' + i, { state: st(1, 1), rev: 0 })).status, 200);
  assert.strictEqual((await put('sync-key-one-more', { state: st(1, 1), rev: 0 })).status, 507);
  const g = await get('sync-key-abc');
  assert.strictEqual((await put('sync-key-abc', { state: st(5, 5), rev: g.body.rev })).status, 200);
});

// ---------- 本地静态服务（和线上 Nginx 规则一致） ----------
const raw = p => new Promise((ok, fail) => http.get(base + p, r => { r.resume(); r.on('end', () => ok(r)); }).on('error', fail));

test('本地静态服务：只放行首页和 js / css，带安全响应头', async () => {
  process.env.SERVE_STATIC = '1';
  const headers = require('../web/security-headers.json');
  const home = await raw('/');
  assert.strictEqual(home.statusCode, 200);
  assert.match(home.headers['content-type'], /text\/html/);
  for (const [k, v] of Object.entries(headers)) assert.strictEqual(home.headers[k.toLowerCase()], v, k);
  assert.strictEqual(home.headers['cache-control'], 'no-cache');
  assert.strictEqual((await raw('/app.js?v=123')).statusCode, 200);
  assert.strictEqual((await raw('/data/days/w02.js')).statusCode, 200);
  for (const p of ['/server.js', '/security-headers.json', '/data/days/SPEC.md', '/../web/app.js', '/data-store/x.json', '/%2e%2e/package.json']) {
    assert.strictEqual((await raw(p)).statusCode, 404, p);
  }
  delete process.env.SERVE_STATIC;
});
