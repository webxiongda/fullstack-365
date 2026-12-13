// 前端流式三件事：SSE 分块解析、未闭合 Markdown 兜底、停止生成（AbortController）
// Node 24 自带 fetch / ReadableStream，和浏览器里的写法一致
import http from 'node:http';
import { EventEmitter } from 'node:events';

const TOKENS = ['## 结论\n', '用 ', '**AbortController**', ' 停止生成。\n\n', '```js\n', 'ctrl.abort()', '\n```\n', '完毕'];
const pace = new EventEmitter(); // 假时钟：客户端处理完一个 token 才放行下一个，输出和机器快慢无关
let serverClosed;
const closedPromise = new Promise(r => (serverClosed = r));

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no' });
  let i = 0;
  const send = () => i < TOKENS.length ? res.write(`data: ${JSON.stringify({ delta: TOKENS[i++] })}\n\n`) : res.end('event: done\ndata: {}\n\n');
  res.on('close', () => { pace.off('next', send); serverClosed(`服务端：连接断开，生成到 ${i}/${TOKENS.length} 就停，不再消耗 token`); });
  pace.on('next', send);
  send();
});

// SSE 解析：TCP 分块不按事件边界切，必须自己攒 buffer，按空行切出完整事件
function createParser(onEvent) {
  let buf = '';
  return chunk => {
    buf += chunk;
    let idx;
    while ((idx = buf.indexOf('\n\n')) >= 0) {
      const raw = buf.slice(0, idx);
      buf = buf.slice(idx + 2);
      const event = raw.match(/^event: (.*)$/m)?.[1] ?? 'message';
      const data = raw.split('\n').filter(l => l.startsWith('data: ')).map(l => l.slice(6)).join('\n');
      onEvent(event, JSON.parse(data));
    }
  };
}

// Markdown 兜底：流到一半代码块还没闭合时，临时补上 ```，避免整页样式错乱
const safeMarkdown = text => ((text.match(/```/g) || []).length % 2 ? text + '\n```' : text);

// 1. 离线验证解析器：一个事件被拆成两块、中文被切在字节中间
const bytes = Buffer.from('data: {"delta":"你好"}\n\n');
const parts = [bytes.subarray(0, 17), bytes.subarray(17)];
const naive = parts.map(p => new TextDecoder().decode(p)).join('');
const decoder = new TextDecoder();
const streamed = parts.map(p => decoder.decode(p, { stream: true })).join('');
console.log('不带 stream:true 解码：', JSON.stringify(naive.trim()));
createParser((e, d) => console.log('带 stream:true + buffer：', e, d.delta))(streamed);

// 2. 真实走一遍 HTTP 流，第 6 个 token 时用户点了"停止"
server.listen(0, '127.0.0.1', async () => {
  const ctrl = new AbortController();
  const res = await fetch(`http://127.0.0.1:${server.address().port}/chat`, { signal: ctrl.signal });
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let text = '', n = 0, stopped = false;
  const parse = createParser((event, data) => {
    if (event !== 'message' || stopped) return;
    text += data.delta;
    n += 1;
    if (n === 4 || n === 6) console.log(`第 ${n} 个 token 后渲染：`, JSON.stringify(safeMarkdown(text)));
    if (n === 6) { stopped = true; ctrl.abort(); } else pace.emit('next');
  });
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parse(dec.decode(value, { stream: true }));
    }
  } catch (e) {
    console.log(`客户端：${e.name}，保留已生成内容，消息状态记为 stopped`);
  }
  console.log(await closedPromise);
  server.close();
});
