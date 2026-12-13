// 原理模拟：SSE 分块解析（含半个汉字）+ 按帧合并渲染 + 变高虚拟列表窗口计算
// 1) SSE 解析：网络分块可能切在一行中间，甚至切在一个汉字的 UTF-8 字节中间
const raw = 'id: 1\ndata: {"delta":"你好"}\n\nid: 2\ndata: {"delta":"，世界"}\n\nid: 3\ndata: [DONE]\n\n';
const bytes = new TextEncoder().encode(raw);
const cuts = [0, 7, 26, 40, 51, bytes.length]; // 第 26 字节正好切在"好"的 3 个字节中间
const decoder = new TextDecoder();
let buf = '', text = '', lastId = null;
for (let i = 0; i < cuts.length - 1; i++) {
  buf += decoder.decode(bytes.slice(cuts[i], cuts[i + 1]), { stream: true }); // stream: true 会把半个字符留到下一块
  let sep;
  while ((sep = buf.indexOf('\n\n')) >= 0) { // 只处理完整的事件，剩下的留在 buf
    const event = buf.slice(0, sep); buf = buf.slice(sep + 2);
    const fields = Object.fromEntries(event.split('\n').map(l => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()]));
    lastId = fields.id; // 断线重连时放进 Last-Event-ID 请求头
    if (fields.data === '[DONE]') { console.log(`流结束，lastEventId=${lastId}`); break; }
    text += JSON.parse(fields.data).delta;
    console.log(`第 ${i + 1} 块后拼出：${text}`);
  }
}
const naive = new TextDecoder().decode(bytes.slice(0, 26)); // 反例：每块单独解码
console.log('每块单独 decode 的结果结尾:', JSON.stringify(naive.slice(-3)));

// 2) 按帧合并：token 每几毫秒来一个，每个都 setState 会导致一帧内多次渲染
const arrive = [2, 5, 9, 12, 15, 21, 24, 30, 33, 36, 41, 47]; // 12 个 token 的到达时间 ms
const frames = new Set(arrive.map(t => Math.ceil(t / 16)));   // 合并到下一帧 requestAnimationFrame 再 flush
console.log(`逐 token 渲染 ${arrive.length} 次，按帧合并后渲染 ${frames.size} 次`);

// 3) 变高虚拟列表：1 万条消息，高度不同，用前缀和 + 二分找可视窗口
const N = 10000, VIEWPORT = 600, OVERSCAN = 3;
const height = i => (i % 5 === 0 ? 120 : i % 3 === 0 ? 80 : 40); // 实际项目里是测量后缓存的高度
const offsets = new Float64Array(N + 1);
for (let i = 0; i < N; i++) offsets[i + 1] = offsets[i] + height(i);
function findIndex(y) { // 第一个底边超过 y 的元素
  let lo = 0, hi = N - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (offsets[mid + 1] <= y) lo = mid + 1; else hi = mid; }
  return lo;
}
function windowAt(scrollTop) {
  const start = Math.max(0, findIndex(scrollTop) - OVERSCAN);
  const end = Math.min(N - 1, findIndex(scrollTop + VIEWPORT) + OVERSCAN);
  return { start, end, rendered: end - start + 1, padTop: offsets[start] };
}
console.log('总高度', offsets[N], 'px');
for (const top of [0, 123456, offsets[N] - VIEWPORT]) console.log(`scrollTop=${top}`, windowAt(top));

// 4) 贴底滚动：用户离底部 < 40px 才自动跟随，否则显示"有新消息"
const follow = (scrollTop, clientH, scrollH) => scrollH - scrollTop - clientH < 40;
console.log('在底部时来新消息 ->', follow(offsets[N] - VIEWPORT, VIEWPORT, offsets[N]) ? '自动滚到底' : '显示新消息按钮');
console.log('翻看历史时来新消息 ->', follow(123456, VIEWPORT, offsets[N]) ? '自动滚到底' : '显示新消息按钮');
