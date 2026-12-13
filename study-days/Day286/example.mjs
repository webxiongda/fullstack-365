// 原理模拟：控制台列表请求的五种状态 + 防闪烁 + 超时 + 竞态（虚拟时钟，输出确定）
// 真实项目里这段逻辑放在 useRequest Hook 里，配合 AbortController 和 React Query
let now = 0;
const timers = [];
const setTimer = (ms, fn) => timers.push({ at: now + ms, fn, order: timers.length });
function runUntil(end) { // 按时间先后执行定时器，时间相同按注册顺序
  for (;;) {
    timers.sort((a, b) => a.at - b.at || a.order - b.order);
    if (!timers.length || timers[0].at > end) break;
    const t = timers.shift(); now = t.at; t.fn();
  }
  now = end;
}

const SPINNER_DELAY = 200, TIMEOUT = 3000;
function createLoader() {
  let seq = 0;
  const log = msg => console.log(`  t=${now}ms ${msg}`);
  return function load(query, { delay, status = 200, items = [] }) {
    const id = ++seq, ctl = { aborted: false };
    let settled = false;
    log(`发起 ${query}`);
    // 200ms 内返回就不显示 loading，避免一闪而过；超过才出骨架屏
    setTimer(SPINNER_DELAY, () => { if (!settled && id === seq) log('显示骨架屏'); });
    setTimer(TIMEOUT, () => {
      if (settled || id !== seq) return;
      settled = true; ctl.aborted = true; // 真实代码：controller.abort()
      log('状态 timeout：请求超时，显示"重试"按钮');
    });
    setTimer(delay, () => {
      if (ctl.aborted || id !== seq) return log(`丢弃 ${query} 的过期响应`);
      settled = true;
      if (status >= 400) return log(`状态 error：HTTP ${status}，保留上次数据并显示"重试"`);
      log(items.length ? `状态 success：${items.length} 条` : '状态 empty：显示"还没有运行记录，去创建一个 Agent"');
    });
  };
}

const cases = [
  ['快速返回', load => load('runs?page=1', { delay: 120, items: [1, 2, 3] })],
  ['慢请求', load => load('runs?page=2', { delay: 800, items: [4, 5] })],
  ['空数据', load => load('runs?agent=new', { delay: 150 })],
  ['服务端错误', load => load('runs?page=3', { delay: 400, status: 502 })],
  ['超时', load => load('traces/r42', { delay: 5000, items: [1] })],
  ['竞态：先搜 a 再搜 ab', load => { load('q=a', { delay: 900, items: [1, 2, 3] }); setTimer(100, () => load('q=ab', { delay: 300, items: [1] })); }],
];
for (const [label, run] of cases) {
  now = 0; timers.length = 0;
  console.log(label);
  run(createLoader());
  runUntil(6000);
}
