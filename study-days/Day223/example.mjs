// M32 最小闭环（Node 24，不联网）：SSE 服务端 + 带序号事件 + 断线用 Last-Event-ID 补发 + 审批后实时更新 + 虚拟滚动
import http from 'node:http';

const log = [];                                  // 事件日志：seq 就是数组下标 + 1
const subs = new Set();                          // 当前在线的 SSE 连接
const emit = (e) => {
  const ev = { seq: log.length + 1, ...e };
  log.push(ev);
  for (const res of subs) res.write(`id: ${ev.seq}\nevent: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`);
  if (ev.type === 'run.finished') for (const res of subs) res.end();
};
for (let s = 1; s <= 110; s++) {                 // 预先产生 110 步 × 9 = 990 个事件，最后一步需要审批
  emit({ type: 'step.started', step_id: `s${s}` });
  for (let k = 0; k < 7; k++) emit({ type: 'llm.delta', step_id: `s${s}`, text: 'x' });
  emit({ type: 'step.finished', step_id: `s${s}`, status: 'succeeded' });
}
emit({ type: 'approval.requested', approval_id: 'a1', step_id: 's111' });

const server = http.createServer((req, res) => {
  if (req.method === 'POST') {                   // 审批：写入结果事件，Agent 继续跑完
    emit({ type: 'approval.resolved', approval_id: 'a1', status: 'approved' });
    emit({ type: 'run.finished', status: 'succeeded' });
    return res.end('{"ok":true}');
  }
  const last = Number(req.headers['last-event-id'] || 0);
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
  for (const ev of log.slice(last)) res.write(`id: ${ev.seq}\nevent: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`);
  subs.add(res);
  req.on('close', () => subs.delete(res));      // 断开就摘掉，避免往死连接里写
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const view = { lastSeq: 0, received: [], approval: 'none', status: 'running' };
function apply(ev) {                             // 前端 reducer 的简化版：按 seq 去重
  if (ev.seq <= view.lastSeq) return;
  view.lastSeq = ev.seq;
  view.received.push(ev.seq);
  if (ev.type === 'approval.requested') view.approval = 'pending';
  if (ev.type === 'approval.resolved') view.approval = ev.status;
  if (ev.type === 'run.finished') view.status = ev.status;
}

async function connect(stopAt) {
  const ctrl = new AbortController();
  const headers = view.lastSeq ? { 'Last-Event-ID': String(view.lastSeq) } : {};
  const res = await fetch(`${base}/runs/r1/events`, { headers, signal: ctrl.signal });
  let buf = '';
  try {
    for await (const chunk of res.body.pipeThrough(new TextDecoderStream())) {
      buf += chunk;
      const blocks = buf.split('\n\n');
      buf = blocks.pop();                        // 最后半块留到下次拼
      for (const b of blocks) {
        const ev = JSON.parse(b.split('\n').find((l) => l.startsWith('data: ')).slice(6));
        apply(ev);
        if (ev.seq === stopAt) { ctrl.abort(); console.log(`第 1 次连接：读到 seq=${ev.seq} 后断网`); return; }
        if (ev.type === 'approval.requested') {
          console.log(`seq=${ev.seq} 收到审批请求，页面显示按钮，用户点"批准"`);
          await fetch(`${base}/approvals/a1/decision`, { method: 'POST' });
        }
      }
    }
  } catch (e) { if (e.name !== 'AbortError') throw e; }
}

await connect(400);
console.log(`第 2 次连接：带 Last-Event-ID=${view.lastSeq}`);
await connect();
const gaps = view.received.some((s, i) => s !== i + 1);
console.log(`共收到 ${view.received.length} 个事件，服务端 ${log.length} 个，缺失或重复: ${gaps}`);
console.log(`审批状态 ${view.approval}，Run 状态 ${view.status}`);
const rows = Math.ceil(600 / 36) + 1 + 2 * 5;
console.log(`虚拟滚动：${log.length} 行只渲染约 ${rows} 行`);
server.closeAllConnections();
server.close();
