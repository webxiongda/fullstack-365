// 原理模拟：按 web-vitals 的口径算 LCP / CLS / INP，并演示长任务拆分对 INP 的影响（数据是写死的，输出确定）
const rate = (v, good, poor) => (v <= good ? 'good' : v <= poor ? 'needs-improvement' : 'poor');

// LCP：浏览器会多次上报"更大的元素"，用户第一次输入后停止上报，取最后一个候选
const lcpEntries = [{ t: 800, el: 'h1 标题' }, { t: 1900, el: '首屏 Banner 图' }, { t: 3100, el: '懒加载大图' }];
const firstInput = 2500;
const lcp = lcpEntries.filter(e => e.t < firstInput).at(-1);
console.log(`LCP = ${lcp.t}ms（${lcp.el}）`, rate(lcp.t, 2500, 4000));

// CLS：会话窗口，相邻偏移间隔 < 1s 且窗口总长 <= 5s 算一组，取最大的一组；用户输入后 500ms 内的偏移不算
const shifts = [
  { t: 1000, v: 0.05 }, { t: 1400, v: 0.04 }, { t: 3000, v: 0.02, hadRecentInput: true },
  { t: 6000, v: 0.03 }, { t: 6500, v: 0.03 }, { t: 7200, v: 0.03 }, { t: 8000, v: 0.02 },
];
let windows = [], cur = null;
for (const s of shifts.filter(s => !s.hadRecentInput)) {
  if (cur && s.t - cur.last < 1000 && s.t - cur.start <= 5000) { cur.sum += s.v; cur.last = s.t; }
  else windows.push((cur = { start: s.t, last: s.t, sum: s.v }));
}
const cls = Math.max(...windows.map(w => w.sum));
console.log('CLS 会话窗口', windows.map(w => `${w.start}ms:${w.sum.toFixed(2)}`).join(' '), `-> CLS = ${cls.toFixed(2)}`, rate(cls, 0.1, 0.25));

// INP：一次交互 = 输入延迟 + 事件处理 + 下一帧绘制；页面交互次数多时每 50 次忽略 1 个最差值
const durations = Array.from({ length: 120 }, (_, i) => (i === 7 ? 900 : i === 50 ? 640 : i === 90 ? 380 : 40 + (i % 10) * 12));
const sorted = [...durations].sort((a, b) => b - a);
const inp = sorted[Math.min(Math.floor(durations.length / 50), sorted.length - 1)];
console.log(`120 次交互，最差 3 个 ${sorted.slice(0, 3).join('/')}ms，忽略 ${Math.floor(120 / 50)} 个 -> INP = ${inp}ms`, rate(inp, 200, 500));

// 长任务拆分：点击发生在 120ms，主线程正在跑 300ms 的长任务
function inputDelay(clickAt, chunks) { // 点击要等当前这块任务跑完才能被处理
  let t = 0;
  for (const c of chunks) { if (clickAt < t + c) return t + c - clickAt; t += c; }
  return 0;
}
const processing = 30, paint = 16;
for (const [name, chunks] of [['一个 300ms 长任务', [300]], ['拆成 6 块 50ms 并在块之间 yield', Array(6).fill(50)]]) {
  const delay = inputDelay(120, chunks);
  console.log(`${name}: 输入延迟 ${delay}ms + 处理 ${processing}ms + 绘制 ${paint}ms = ${delay + processing + paint}ms`);
}

// 现场数据看 p75：75% 的访问达标才算这个页面过关
const fieldLcp = [1200, 1800, 2100, 2300, 2400, 2600, 2700, 3900];
const p75 = arr => [...arr].sort((a, b) => a - b)[Math.ceil(arr.length * 0.75) - 1];
console.log(`现场 8 次访问 LCP p75 = ${p75(fieldLcp)}ms`, rate(p75(fieldLcp), 2500, 4000));
