# Day 286 · 项目 M41：控制台体验打磨

> 第 41 周 · 前端深度复盘 ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-09-25（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M41：打磨 YokeAgent 控制台的 Trace 回放、成本看板、Agent 配置页，做到 Lighthouse 性能分 ≥ 90、空 / 加载 / 错误 / 超时都有处理、移动端能看任务进度、关键页面有 E2E 测试

**为什么值得学**：前端是你相对其他 Agent 岗候选人的强项；平台产品的体验差距体现在异常状态和大数据量下，面试官打开你的演示站，最先看到的就是这些

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M41 的验收标准？
2. 请求状态处理的三个细节？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**。目标是 **M41：控制台体验打磨**，技术栈 **React**。交付物：YokeAgent 控制台的 Trace 回放、成本看板、Agent 配置页体验优化。验收标准（和"项目"页一致）：① Lighthouse 性能分 ≥ 90；② 空状态、加载、错误、超时都有处理；③ 移动端可以查看任务进度；④ 关键页面有 E2E 测试。下面 7 步按顺序做。

**第 1 步：量基线（20 分钟）**：用 Lighthouse（移动端模式）跑三个页面，记下性能分、LCP、TBT、CLS 和 LCP 元素；同时打开第 284 天接入的 web-vitals 上报，看现场 p75。**关键点**：每个页面跑 3 次取中位数，关掉浏览器插件，用生产构建（`vite build && vite preview`），开发模式的分数没有意义。

**第 2 步：统一请求状态（30 分钟）**：写一个 `useRequest`（或者用 React Query 的 `isPending / isError / data`）加一个 `` 组件，所有列表都走它。五种状态各有明确的界面：

| 状态 | 界面 | 坑 |
| --- | --- | --- |
| loading | 200ms 后才出骨架屏，骨架屏和真实内容同尺寸 | 立刻显示会一闪而过；尺寸不同会产生 CLS |
| success | 数据 | 翻页时保留旧数据（placeholderData），不要整页变白 |
| empty | 说明 + 下一步操作（"去创建一个 Agent"） | 空数组和请求失败显示成一样 |
| error | 错误原因 + 重试按钮，保留上次数据 | 只打印 console |
| timeout | 3 秒超时，AbortController 中断，提示重试 | 超时后迟到的响应又把界面改了 |

搜索框快速输入时还有**竞态**：先发的请求后返回会覆盖新结果，只认最后一次请求（请求序号或 AbortController）。下面的代码就是这套逻辑的原理模拟。

**第 3 步：Trace 回放扛住大数据量（30 分钟）**：用 M30 的真实 Trace 造一个 5000 个事件的样本。事件列表用变高虚拟列表（第 283 天）；按 Span 折叠，默认只展开出错和最慢的路径；回放进度用 requestAnimationFrame 推进，事件解析和时间轴计算放进 Web Worker，主线程只渲染。**验证**：DevTools Performance 录一次拖动进度条，不能有超过 50ms 的长任务。

**第 4 步：成本看板（20 分钟）**：聚合放后端（按天、按租户、按模型），前端只拿几百个点；图表库按路由懒加载（`React.lazy`），图表容器先固定高度防 CLS；日期范围切换用 startTransition。

**第 5 步：Agent 配置页（25 分钟）**：表单校验和后端 Pydantic 模型同源（从 OpenAPI 生成 zod schema 或 TS 类型），报错指到具体字段；提交中按钮禁用，并带幂等键防重复提交；有未保存修改离开页面时提示；保存失败回滚乐观更新。

**第 6 步：移动端任务进度（15 分钟）**：任务列表在窄屏变成卡片，只显示状态、当前步骤、耗时和成本；SSE 在页面切到后台时断开、回到前台用 Last-Event-ID 续上（`visibilitychange` 事件）。

**第 7 步：E2E 测试和复测（40 分钟）**：Playwright 覆盖 3 条关键路径（创建 Agent → 发起任务 → 看到 Trace），异常状态用 route mock：

```
import { test, expect } from '@playwright/test'

test('任务列表接口 502 时显示重试，点重试后恢复', async ({ page }) => {
  let fail = true
  await page.route('**/api/runs*', route =>
    fail ? route.fulfill({ status: 502, body: 'bad gateway' }) : route.continue())
  await page.goto('/runs')
  await expect(page.getByText('加载失败')).toBeVisible()
  fail = false
  await page.getByRole('button', { name: '重试' }).click()
  await expect(page.getByTestId('run-row').first()).toBeVisible()
})

test('移动端能看到任务进度', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await page.goto('/runs/r42')
  await expect(page.getByTestId('run-progress')).toBeVisible()
})
```

最后再跑 Lighthouse，三个页面都 ≥ 90，把前后数据填进 README；在 CI 里加 Lighthouse CI，分数低于 90 就失败。

**常见坑汇总**：用开发模式测分数；骨架屏和内容尺寸不同导致 CLS 变差；只测成功路径，异常状态没有 E2E；E2E 依赖真实后端数据，时好时坏；虚拟列表里用 index 当 key，折叠展开后状态错位。

**面试这样答：**控制台打磨我主要做了三件事。第一，所有请求统一成加载、成功、空、错误、超时五种状态，200ms 内返回不显示骨架屏防止闪烁，3 秒超时中断并提示重试，搜索只认最后一次请求，避免竞态覆盖。第二，Trace 回放页 5000 个事件用变高虚拟列表加 Web Worker 预处理，拖动进度条没有长任务；成本看板聚合放后端，图表懒加载并固定容器高度。第三，用 Playwright mock 接口覆盖异常路径和移动端视口，CI 里跑 Lighthouse CI，三个页面性能分从多少提到了 90 以上（用你自己的数据）。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.mjs` | 完整参考代码，运行输出就是课程真实输出 |
| `day286_m41_request_state.mjs` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 286        # 打开这一天
node study-days/day.js 286 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
node day286_m41_request_state.mjs
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 4 | `const timers` |
| 5 | `const setTimer` |
| 6 | `function runUntil` |
| 15 | `const SPINNER_DELAY` |
| 16 | `function createLoader` |
| 39 | `const cases` |

### 分段参考（共 4 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～13 行

```javascript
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
```

#### 第 2 段 · 原文件第 15～30 行

```javascript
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
```

#### 第 3 段 · 原文件第 31～37 行

```javascript
      if (ctl.aborted || id !== seq) return log(`丢弃 ${query} 的过期响应`);
      settled = true;
      if (status >= 400) return log(`状态 error：HTTP ${status}，保留上次数据并显示"重试"`);
      log(items.length ? `状态 success：${items.length} 条` : '状态 empty：显示"还没有运行记录，去创建一个 Agent"');
    });
  };
}
```

#### 第 4 段 · 原文件第 39～52 行

```javascript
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
```

### 参考输出（你的程序最后应该打印出这些）

```text
快速返回
  t=0ms 发起 runs?page=1
  t=120ms 状态 success：3 条
慢请求
  t=0ms 发起 runs?page=2
  t=200ms 显示骨架屏
  t=800ms 状态 success：2 条
空数据
  t=0ms 发起 runs?agent=new
  t=150ms 状态 empty：显示"还没有运行记录，去创建一个 Agent"
服务端错误
  t=0ms 发起 runs?page=3
  t=200ms 显示骨架屏
  t=400ms 状态 error：HTTP 502，保留上次数据并显示"重试"
超时
  t=0ms 发起 traces/r42
  t=200ms 显示骨架屏
  t=3000ms 状态 timeout：请求超时，显示"重试"按钮
  t=5000ms 丢弃 traces/r42 的过期响应
竞态：先搜 a 再搜 ab
  t=0ms 发起 q=a
  t=100ms 发起 q=ab
  t=300ms 显示骨架屏
  t=400ms 状态 success：1 条
  t=900ms 丢弃 q=a 的过期响应
```

## 本周项目里程碑 M41

**控制台体验打磨** ｜ 技术栈：React

YokeAgent 控制台：Trace 回放、成本看板、Agent 配置页体验优化

验收标准：

- [ ] Lighthouse 性能分 ≥ 90
- [ ] 空状态、加载、错误、超时都有处理
- [ ] 移动端可以查看任务进度
- [ ] 关键页面有 E2E 测试

**面试讲法**：前端是我的强项，平台类产品的体验差距往往在异常状态和大数据量下的表现。

## 自测题（先作答，再点开答案）

### 1. 先作答

// 运行今天的代码，"快速返回"（120ms）这个场景显示骨架屏了吗？

- A. 显示了，在 0ms
- B. 没有，200ms 前已经返回 success
- C. 显示了，在 120ms

<details><summary>答案与解析</summary>

**正确答案：B**。骨架屏延迟 200ms，请求 120ms 就返回了，避免一闪而过。

</details>

### 2. 先作答

// 今天代码的竞态场景里，q=a 的响应在 900ms 回来，结果是？

- A. 覆盖成 3 条
- B. 被丢弃，界面保持 q=ab 的 1 条
- C. 和 q=ab 的结果合并

<details><summary>答案与解析</summary>

**正确答案：B**。每次请求有序号，只认最新的；真实代码里还会 abort 旧请求。

</details>

### 3. 先作答

骨架屏的高度和真实列表不一样，最先变差的指标是？

- A. LCP
- B. CLS
- C. TTFB

<details><summary>答案与解析</summary>

**正确答案：B**。内容替换骨架屏时尺寸变化会产生布局偏移。

</details>

### 4. 先作答

E2E 测试怎么稳定地覆盖"接口 502"这种异常状态？

- A. 等后端真的出错
- B. 用 Playwright 的 page.route mock 返回 502
- C. 手动在浏览器里断网

<details><summary>答案与解析</summary>

**正确答案：B**。route mock 可重复、不依赖后端，适合进 CI。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M41 的验收标准？</summary>

Lighthouse 性能分 ≥ 90；空状态、加载、错误、超时都有处理；移动端可以查看任务进度；关键页面有 E2E 测试。

</details>

<details><summary>2. 请求状态处理的三个细节？</summary>

200ms 后才显示骨架屏防闪烁且和内容同尺寸；超时用 AbortController 中断并忽略迟到响应；搜索只认最后一次请求防竞态。

</details>

## 动手任务

按上面 7 步完成 M41，提交到 YokeAgent 仓库：`packages/ui` 里的 `AsyncView` 组件、Trace 页的虚拟列表和 Worker、`e2e/` 下至少 4 个 Playwright 用例（含 502、超时、空数据、移动端视口）、CI 里的 Lighthouse CI 配置；README 加一节"控制台体验"放三个页面优化前后的 Lighthouse 分数和 LCP / INP / CLS。**验收标准**（和"项目"页一致）：① Lighthouse 性能分 ≥ 90；② 空状态、加载、错误、超时都有处理；③ 移动端可以查看任务进度；④ 关键页面有 E2E 测试。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M41 控制台体验打磨：统一了五种请求状态、Trace 回放页 5000 个事件用虚拟列表和 Web Worker、成本看板懒加载、Playwright 覆盖异常路径、Lighthouse CI 守 90 分（粘贴我的前后数据和关键代码）。请你像资深前端面试官做项目深挖：质疑我的 Lighthouse 分数是怎么测的、实验室数据能不能代表真实用户、骨架屏会不会引起 CLS、竞态和超时怎么处理、Worker 和主线程之间传大数据的成本、E2E 为什么不会时好时坏。一次一个问题，只指出问题和追问，不要替我给出结论。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 286 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day285](../Day285/README.md) ｜ [总目录](../INDEX.md) ｜ [Day287 →](../Day287/README.md)
