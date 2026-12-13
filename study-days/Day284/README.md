# Day 284 · 性能优化与 Web Vitals

> 第 41 周 · 前端深度复盘 ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-09-23（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能说出 LCP、INP、CLS 的定义、阈值和统计口径（会话窗口、每 50 次忽略 1 个最差值、p75），按"拆解 → 定位 → 优化"讲清每个指标怎么优化，并用模拟代码算出三个指标和长任务拆分的效果

**为什么值得学**："你做过哪些性能优化、用什么指标衡量"是资深前端必问题；M41 的验收标准就是 Lighthouse ≥ 90，面试时要拿出优化前后的 Web Vitals 数据

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. LCP、INP、CLS 的"好"阈值？
2. INP 由哪三段组成，怎么优化？
3. CLS 怎么统计？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| LCP 最大内容绘制 | 视口里最大的图片或文字块画出来的时间，代表"主要内容出来了"。好 ≤ 2.5s，差 > 4s |
| INP 交互到下一次绘制 | 整个访问期间点击、按键到画面更新的延迟，取接近最差的那次。好 ≤ 200ms，差 > 500ms。2024 年 3 月起替代 FID |
| CLS 累计布局偏移 | 页面元素意外移动的程度，按会话窗口取最大的一组。好 ≤ 0.1，差 > 0.25 |
| p75 | 把所有真实用户的数据排序取第 75 百分位，75% 的访问达标这个页面才算"好" |
| 长任务 Long Task | 主线程上超过 50ms 的任务，期间用户的点击只能排队 |
| 实验室数据 / 现场数据 | Lighthouse 在固定环境跑出来的是实验室数据；真实用户浏览器上报的是现场数据（CrUX、web-vitals 库） |

**结论**：三个核心指标分别回答"内容出来得快不快（LCP）、点了有没有反应（INP）、页面稳不稳（CLS）"。优化的套路都一样：**先拆解，再定位最大的那一段，最后对症下药**，并且以现场数据的 p75 为准，不要只盯 Lighthouse 分数。

#### LCP：拆成 4 段看

| 段 | 含义 | 常见优化 |
| --- | --- | --- |
| TTFB | 首字节时间 | CDN、SSR 流式输出、接口缓存 |
| 资源加载延迟 | HTML 到开始下载 LCP 图片 | `<link rel="preload">`、`fetchpriority="high"`，首屏图片不要 lazy |
| 资源加载时长 | 图片本身下载 | AVIF / WebP、合适尺寸的 srcset、压缩 |
| 元素渲染延迟 | 下载完到画出来 | 减少阻塞渲染的 CSS / JS，字体 font-display: swap |

统计口径：浏览器在加载过程中会多次上报"更大的元素"，用户第一次交互后停止上报，取最后一个候选。今天代码里 3100ms 的懒加载大图出现在第一次输入（2500ms）之后，不算，LCP 是 1900ms 的 Banner。

#### INP：一次交互的三段时间

**输入延迟**（主线程忙，事件排队）+ **处理时间**（事件回调执行）+ **呈现延迟**（重新渲染、布局、绘制）。统计时取整个访问里接近最差的一次：交互次数多时每 50 次忽略 1 个最差值，避免一次偶发卡顿决定结果。今天代码 120 次交互忽略 2 个，INP 取第 3 差的 380ms。

- **拆长任务**：大循环中间让出主线程，用 `scheduler.yield()`（Chrome 129 起支持，不支持时退回 `setTimeout(0)`）。今天代码里同一个点击，300ms 长任务时输入延迟 180ms，拆成 50ms 一块后只要 30ms，总 INP 从 226ms 降到 76ms。
- **先给反馈再干活**：点击后先改按钮状态，重计算放进 startTransition 或下一帧。
- **减少呈现延迟**：DOM 节点太多（Trace 页上万个节点）就上虚拟列表；避免在回调里读写布局交替（强制同步布局）。
- **定位工具**：DevTools Performance 面板看交互对应的长任务；现场数据用 web-vitals 的 attribution 版本，能拿到是哪个元素、哪段时间最长。

#### CLS：会话窗口

相邻两次偏移间隔小于 1 秒、窗口总长不超过 5 秒的算一组，取分数最大的一组；用户输入后 500ms 内的偏移是"预期的"，不算。今天代码分成两组 0.09 和 0.11，CLS = 0.11。常见原因和修法：图片不写宽高（加 width / height 或 aspect-ratio）、骨架屏和真实内容尺寸不一样、广告或提示条插到内容上方（预留位置或放到底部）、字体切换导致文字重排（size-adjust）、用 top / height 做动画（改用 transform）。

#### 实验室和现场

Lighthouse 导航模式测不了 INP，用总阻塞时间 TBT 近似；它的分数是在固定网络和 CPU 降速下跑的，适合做 CI 回归门禁（Lighthouse CI）。真实体验看现场数据：

```
import { onLCP, onINP, onCLS } from 'web-vitals/attribution'

function report(metric) {
  const body = JSON.stringify({ name: metric.name, value: metric.value, rating: metric.rating,
    page: location.pathname, target: metric.attribution?.interactionTarget })
  navigator.sendBeacon('/api/vitals', body)   // 页面关闭时也能发出去
}
onLCP(report); onINP(report); onCLS(report)
```

后端按页面算 p75（今天代码 8 次访问 LCP 的 p75 是 2600ms，虽然一半以上的访问都在 2.5 秒内，这个页面仍然"需要改进"）。

**YokeAgent 里用在哪**：控制台三个页面接入 web-vitals 上报到自己的 FastAPI，成本看板的图表懒加载、骨架屏和图表同尺寸防 CLS，Trace 页用虚拟列表降 INP，M41 用 Lighthouse CI 守住 90 分。

**面试这样答：**我用 Web Vitals 衡量性能：LCP 看主要内容多快出来，INP 看交互多快有反馈，CLS 看页面稳不稳，以现场数据 p75 为准，Lighthouse 只做 CI 门禁。优化时先拆解：LCP 拆成 TTFB、资源加载延迟、加载时长、渲染延迟，通常靠预加载和 fetchpriority 提前 LCP 图片；INP 拆成输入延迟、处理和呈现，主要靠拆长任务、先给反馈再计算、虚拟列表减 DOM；CLS 靠给图片和骨架屏固定尺寸。上报用 web-vitals 的 attribution 版本，能定位到具体元素。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.mjs` | 完整参考代码，运行输出就是课程真实输出 |
| `day284_web_vitals.mjs` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 284        # 打开这一天
node study-days/day.js 284 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
node day284_web_vitals.mjs
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 2 | `const rate` |
| 5 | `const lcpEntries` |
| 6 | `const firstInput` |
| 7 | `const lcp` |
| 11 | `const shifts` |
| 20 | `const cls` |
| 24 | `const durations` |
| 25 | `const sorted` |
| 26 | `const inp` |
| 30 | `function inputDelay` |
| 35 | `const processing` |
| 42 | `const fieldLcp` |
| 43 | `const p75` |

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```javascript
// 原理模拟：按 web-vitals 的口径算 LCP / CLS / INP，并演示长任务拆分对 INP 的影响（数据是写死的，输出确定）
const rate = (v, good, poor) => (v <= good ? 'good' : v <= poor ? 'needs-improvement' : 'poor');
```

#### 第 2 段 · 原文件第 4～8 行

```javascript
// LCP：浏览器会多次上报"更大的元素"，用户第一次输入后停止上报，取最后一个候选
const lcpEntries = [{ t: 800, el: 'h1 标题' }, { t: 1900, el: '首屏 Banner 图' }, { t: 3100, el: '懒加载大图' }];
const firstInput = 2500;
const lcp = lcpEntries.filter(e => e.t < firstInput).at(-1);
console.log(`LCP = ${lcp.t}ms（${lcp.el}）`, rate(lcp.t, 2500, 4000));
```

#### 第 3 段 · 原文件第 10～21 行

```javascript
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
```

#### 第 4 段 · 原文件第 23～27 行

```javascript
// INP：一次交互 = 输入延迟 + 事件处理 + 下一帧绘制；页面交互次数多时每 50 次忽略 1 个最差值
const durations = Array.from({ length: 120 }, (_, i) => (i === 7 ? 900 : i === 50 ? 640 : i === 90 ? 380 : 40 + (i % 10) * 12));
const sorted = [...durations].sort((a, b) => b - a);
const inp = sorted[Math.min(Math.floor(durations.length / 50), sorted.length - 1)];
console.log(`120 次交互，最差 3 个 ${sorted.slice(0, 3).join('/')}ms，忽略 ${Math.floor(120 / 50)} 个 -> INP = ${inp}ms`, rate(inp, 200, 500));
```

#### 第 5 段 · 原文件第 29～39 行

```javascript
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
```

#### 第 6 段 · 原文件第 41～44 行

```javascript
// 现场数据看 p75：75% 的访问达标才算这个页面过关
const fieldLcp = [1200, 1800, 2100, 2300, 2400, 2600, 2700, 3900];
const p75 = arr => [...arr].sort((a, b) => a - b)[Math.ceil(arr.length * 0.75) - 1];
console.log(`现场 8 次访问 LCP p75 = ${p75(fieldLcp)}ms`, rate(p75(fieldLcp), 2500, 4000));
```

### 参考输出（你的程序最后应该打印出这些）

```text
LCP = 1900ms（首屏 Banner 图） good
CLS 会话窗口 1000ms:0.09 6000ms:0.11 -> CLS = 0.11 needs-improvement
120 次交互，最差 3 个 900/640/380ms，忽略 2 个 -> INP = 380ms needs-improvement
一个 300ms 长任务: 输入延迟 180ms + 处理 30ms + 绘制 16ms = 226ms
拆成 6 块 50ms 并在块之间 yield: 输入延迟 30ms + 处理 30ms + 绘制 16ms = 76ms
现场 8 次访问 LCP p75 = 2600ms needs-improvement
```

## 自测题（先作答，再点开答案）

### 1. 先作答

// 运行今天的代码，LCP 是多少？

- A. 3100ms（懒加载大图）
- B. 1900ms（首屏 Banner 图）
- C. 800ms（h1 标题）

<details><summary>答案与解析</summary>

**正确答案：B**。用户 2500ms 第一次输入后停止上报，3100ms 的候选不算，取输入前最后一个候选。

</details>

### 2. 先作答

// 今天代码里，把 300ms 长任务拆成 6 块 50ms 后，这次点击的总延迟是？

- A. 226ms
- B. 76ms
- C. 46ms

<details><summary>答案与解析</summary>

**正确答案：B**。点击在 120ms，等当前这块跑到 150ms，输入延迟 30ms，再加处理 30ms 和绘制 16ms。

</details>

### 3. 先作答

下面哪种做法最可能让 CLS 变差？

- A. 图片写了 width 和 height
- B. 接口返回后在列表上方插入一条提示横幅
- C. 动画用 transform: translateY

<details><summary>答案与解析</summary>

**正确答案：B**。内容上方插入元素会把下面的内容往下推，产生布局偏移。

</details>

### 4. 先作答

页面 8 次真实访问中 5 次 LCP ≤ 2.5s，这个页面的 LCP 评级看什么？

- A. 平均值
- B. 中位数
- C. p75

<details><summary>答案与解析</summary>

**正确答案：C**。Web Vitals 以 p75 判断，今天代码 p75 是 2600ms，评级 needs-improvement。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. LCP、INP、CLS 的"好"阈值？</summary>

LCP ≤ 2.5s，INP ≤ 200ms，CLS ≤ 0.1，按现场数据的 p75 判断。

</details>

<details><summary>2. INP 由哪三段组成，怎么优化？</summary>

输入延迟 + 处理时间 + 呈现延迟；拆长任务（scheduler.yield）、先给反馈再计算（startTransition）、减少 DOM（虚拟列表）、避免强制同步布局。

</details>

<details><summary>3. CLS 怎么统计？</summary>

间隔小于 1 秒、总长不超过 5 秒的偏移归为一个会话窗口，取最大的一组；用户输入后 500ms 内的偏移不算。

</details>

## 动手任务

20 分钟：① 用 Chrome DevTools 的 Lighthouse 跑一次 YokeAgent 控制台首页，记下 LCP、TBT、CLS 和 LCP 元素；② 在今天的代码里加一组你自己页面的数据（至少 5 个 layout-shift），算出 CLS；③ 写下针对最差指标的一个优化方案（改哪段代码、预期从多少降到多少）。交付：Lighthouse 截图、代码输出、3 行优化方案。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是资深前端性能面试官。请让我讲一次"我做过的性能优化"，然后一次一个问题追问：用什么指标、实验室和现场数据的区别、LCP 怎么拆解、为什么首屏图不能懒加载、INP 和 FID 的区别、INP 的三段怎么定位、长任务怎么拆、CLS 的会话窗口、为什么以 p75 判断、怎么防止优化成果被后续提交破坏。我回答不具体（没有数字、没有工具）时追问"你怎么知道的"，只给提示不给答案，最后指出我讲法里最缺数据的地方。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 284 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day283](../Day283/README.md) ｜ [总目录](../INDEX.md) ｜ [Day285 →](../Day285/README.md)
