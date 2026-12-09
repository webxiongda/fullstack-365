// 运行：node --test tests/*.test.js
// 用一个假的大模型上游（故意把 SSE 行切碎发送）测试 AI 代理和同步接口
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

let upstream, app, base, lastUpstreamBody;
const PASS = 'test-pass-123';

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
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fs365-'));
  fs.writeFileSync(path.join(dir, '.env'), `LLM_API_KEY=fake-key\nLLM_BASE_URL=http://127.0.0.1:${upstream.address().port}\nLLM_MODEL=test-model\nAI_PASSCODE="${PASS}"\n`);
  process.env.DATA_DIR = dir;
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

test('同步接口：存取一致，非法 state 拒绝', async () => {
  const h = { 'Content-Type': 'application/json', 'X-Sync-Key': 'sync-key-abc' };
  const s = { done: { 1: '2026-12-09' }, updatedAt: 9 };
  assert.strictEqual((await fetch(base + '/api/state', { method: 'PUT', headers: h, body: JSON.stringify({ state: s }) })).status, 200);
  assert.deepStrictEqual((await (await fetch(base + '/api/state', { headers: h })).json()).state, s);
  assert.strictEqual((await fetch(base + '/api/state', { method: 'PUT', headers: h, body: JSON.stringify({ state: { x: 1 } }) })).status, 400);
  assert.strictEqual((await fetch(base + '/api/state', { headers: { 'X-Sync-Key': 'short' } })).status, 400);
});
