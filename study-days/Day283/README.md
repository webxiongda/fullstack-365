# Day 283 · AI 应用前端：流式、长列表与状态

> 第 41 周 · 前端深度复盘 ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-09-22（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能设计一个 AI 对话 / Agent 执行页的前端：用 fetch 流正确解析 SSE（处理半行和半个汉字）、按帧合并 token 渲染、变高虚拟列表和贴底滚动、消息状态机，并讲清每一处的取舍

**为什么值得学**：AI 应用前端岗和 Agent 平台岗都会问"流式输出怎么做、一万条消息怎么不卡"；YokeAgent 控制台的对话、Trace 回放、执行日志三个页面都是这套技术

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. SSE 流式解析有哪两个分块坑？
2. token 很密时怎么保证不卡？
3. 变高虚拟列表怎么找可视范围？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| ReadableStream | fetch 返回的 response.body，可以一块一块读字节，比 EventSource 灵活（能 POST、能带鉴权头） |
| TextDecoder stream 模式 | decode 时传 `{ stream: true }`，把切到一半的多字节字符留到下一块再拼 |
| Last-Event-ID | 断线重连时告诉服务端"我收到第几条了"，服务端从下一条补发 |
| 按帧合并 | token 先进缓冲区，每个 requestAnimationFrame 只 setState 一次 |
| 虚拟列表 | 只渲染可视区域加上下几条缓冲（overscan），其余用占位高度撑开滚动条 |
| 贴底滚动 | 用户本来就在底部时新内容自动滚到底；用户在翻历史时不打扰，显示"有新消息"按钮 |

**结论**：AI 应用前端的难点不在画界面，而在三件事：**流**要解析对、断了能续；**渲染**要跟得上每秒几十个 token，又不能让输入卡顿；**列表**要撑得住上万条变高的消息。每件事都有一个常见错误写法，面试官就是冲这个问的。

#### 1. 流式解析

- **EventSource 还是 fetch**：EventSource 只能 GET、不能自定义请求头，鉴权只能靠 cookie 或 URL 参数；对话要 POST 一大段上下文，所以 AI 应用通常用 `fetch` + `response.body.getReader()` 自己解析。Agent 执行事件流是 GET 订阅，用 EventSource 也可以，好处是浏览器自带重连。
- **两个分块坑**：网络分块不按行切，一个事件可能被切成两块，要用缓冲区攒到 `\n\n` 才处理；分块也可能切在一个汉字的 3 个 UTF-8 字节中间，每块单独 decode 会出现乱码 "�"。今天代码在第 26 字节切开"好"字，用 `stream: true` 解码正常，单独解码结尾是 `你�`。
- **断线续传**：每个事件带 id，前端记住最后一个，重连时放进 `Last-Event-ID` 头（fetch 方案自己加），服务端按序号补发（第 32 周做过）。
- **停止生成**：`AbortController` 中断 fetch，同时调后端的取消接口，否则模型还在后台烧 token。

#### 2. 渲染性能

- **按帧合并**：模型每秒出 30～80 个 token，每个都 setState，一帧里渲染好几次。把 token 先追加到 ref 缓冲，用 requestAnimationFrame 每帧刷一次。今天代码 12 个 token 从渲染 12 次降到 3 次。
- **流式消息和历史消息分开**：正在生成的那一条单独一个组件，历史消息用 memo，token 更新只重渲染最后一条。
- **Markdown 增量渲染**：每来一个 token 就把整段 Markdown 重新解析，长回答越到后面越卡（总工作量是平方级）。按块切分，已经闭合的段落缓存结果，只重新解析最后一块；代码块没闭合时临时补上结束标记再渲染。
- **大量事件进外部 store**：Trace 事件放 Zustand 或自写 store，组件用 `useSyncExternalStore` 订阅自己关心的切片，避免整页重渲染。

#### 3. 长列表

- **定高**：start = floor(scrollTop / 行高)，直接算。
- **变高**：先用估算高度，渲染后用 ResizeObserver 测量真实高度并缓存，维护前缀和数组 offsets，用二分查找 scrollTop 落在哪一条。今天代码 1 万条消息、总高 666680px，滚到中间只渲染 16 条。
- **聊天是倒序列表**：往上加载历史时，新内容插在顶部会把视图往下推，要在 useLayoutEffect 里把 scrollTop 加上新增的高度，保持用户看到的位置不动（scroll anchoring）。
- **贴底**：离底部小于阈值（今天代码用 40px）才自动跟随；否则显示"有新消息"按钮。
- **轻量替代**：几百条的列表可以先试 CSS `content-visibility: auto` 配合 `contain-intrinsic-size`，浏览器跳过屏幕外的渲染，不用改结构。

#### 4. 状态设计

一条助手消息有自己的状态机：`pending → streaming → done | error | aborted`，工具调用卡片还有 `waiting_approval`。服务端数据（会话列表、历史消息）交给 React Query 缓存和重新验证；流式中的临时内容放 ref 和本地 store；用户输入、展开收起这种纯 UI 状态留在组件里。三类状态混在一个大 Context 里，是 AI 应用页面卡顿最常见的原因。

#### 真实写法参考（React + @tanstack/react-virtual v3）

```
function useChatStream() {
  const buf = useRef('')
  const [text, setText] = useState('')
  async function send(body, signal) {
    const res = await fetch('/api/chat', { method: 'POST', body: JSON.stringify(body), signal,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token } })
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
    let raf = 0
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      buf.current += parseDeltas(value)          // 内部维护跨块的行缓冲
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; setText(buf.current) })
    }
  }
  return { text, send }
}

const v = useVirtualizer({ count: messages.length, getScrollElement: () => ref.current,
  estimateSize: () => 80, overscan: 3 })
// 每一行 <div ref={v.measureElement} data-index={i}> 渲染后测量真实高度
```

**面试这样答：**AI 对话页我分三块处理。流式：对话要 POST 和带鉴权头，所以用 fetch 读 ReadableStream，自己按空行切 SSE 事件，用 TextDecoder 的 stream 模式防止汉字被切开，事件带 id，断线带 Last-Event-ID 续传，停止生成用 AbortController 加后端取消。渲染：token 先进缓冲，按 requestAnimationFrame 每帧刷一次，正在生成的消息和历史消息分开渲染，Markdown 只重新解析最后一块。列表：变高虚拟列表，测量高度后维护前缀和，二分找可视范围，往上加载历史时修正 scrollTop，用户在底部才自动跟随。状态上把服务端缓存、流式临时状态和 UI 状态分开管理。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.mjs` | 完整参考代码，运行输出就是课程真实输出 |
| `day283_stream_list.mjs` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 283        # 打开这一天
node study-days/day.js 283 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
node day283_stream_list.mjs
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 3 | `const raw` |
| 4 | `const bytes` |
| 5 | `const cuts` |
| 6 | `const decoder` |
| 20 | `const naive` |
| 24 | `const arrive` |
| 25 | `const frames` |
| 29 | `const N` |
| 30 | `const height` |
| 31 | `const offsets` |
| 33 | `function findIndex` |
| 38 | `function windowAt` |
| 47 | `const follow` |

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～16 行

```javascript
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
```

#### 第 2 段 · 原文件第 17～21 行

```javascript
    console.log(`第 ${i + 1} 块后拼出：${text}`);
  }
}
const naive = new TextDecoder().decode(bytes.slice(0, 26)); // 反例：每块单独解码
console.log('每块单独 decode 的结果结尾:', JSON.stringify(naive.slice(-3)));
```

#### 第 3 段 · 原文件第 23～26 行

```javascript
// 2) 按帧合并：token 每几毫秒来一个，每个都 setState 会导致一帧内多次渲染
const arrive = [2, 5, 9, 12, 15, 21, 24, 30, 33, 36, 41, 47]; // 12 个 token 的到达时间 ms
const frames = new Set(arrive.map(t => Math.ceil(t / 16)));   // 合并到下一帧 requestAnimationFrame 再 flush
console.log(`逐 token 渲染 ${arrive.length} 次，按帧合并后渲染 ${frames.size} 次`);
```

#### 第 4 段 · 原文件第 28～43 行

```javascript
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
```

#### 第 5 段 · 原文件第 44 行

```javascript
for (const top of [0, 123456, offsets[N] - VIEWPORT]) console.log(`scrollTop=${top}`, windowAt(top));
```

#### 第 6 段 · 原文件第 46～49 行

```javascript
// 4) 贴底滚动：用户离底部 < 40px 才自动跟随，否则显示"有新消息"
const follow = (scrollTop, clientH, scrollH) => scrollH - scrollTop - clientH < 40;
console.log('在底部时来新消息 ->', follow(offsets[N] - VIEWPORT, VIEWPORT, offsets[N]) ? '自动滚到底' : '显示新消息按钮');
console.log('翻看历史时来新消息 ->', follow(123456, VIEWPORT, offsets[N]) ? '自动滚到底' : '显示新消息按钮');
```

### 参考输出（你的程序最后应该打印出这些）

```text
第 3 块后拼出：你好
第 5 块后拼出：你好，世界
流结束，lastEventId=3
每块单独 decode 的结果结尾: "\"你�"
逐 token 渲染 12 次，按帧合并后渲染 3 次
总高度 666680 px
scrollTop=0 { start: 0, end: 12, rendered: 13, padTop: 0 }
scrollTop=123456 { start: 1848, end: 1863, rendered: 16, padTop: 123200 }
scrollTop=666080 { start: 9987, end: 9999, rendered: 13, padTop: 665840 }
在底部时来新消息 -> 自动滚到底
翻看历史时来新消息 -> 显示新消息按钮
```

## 自测题（先作答，再点开答案）

### 1. 先作答

// 今天代码里，把前 26 个字节单独 new TextDecoder().decode()，结尾是？

- A. "你好"
- B. "\"你�"
- C. "\"你"

<details><summary>答案与解析</summary>

**正确答案：B**。第 26 字节切在"好"的 3 个字节中间，单独解码把不完整的字节替换成 �；stream: true 会把它留到下一块。

</details>

### 2. 先作答

// 今天代码里 12 个 token 按 16ms 一帧合并后渲染几次？

- A. 12 次
- B. 3 次
- C. 1 次

<details><summary>答案与解析</summary>

**正确答案：B**。到达时间 2～47ms，落在第 1、2、3 帧，Set 去重后是 3。

</details>

### 3. 先作答

对话接口要 POST 一大段上下文并带 Authorization 头，前端用什么读流？

- A. EventSource
- B. fetch + response.body.getReader()
- C. WebSocket 必须的

<details><summary>答案与解析</summary>

**正确答案：B**。EventSource 只能 GET 且不能自定义请求头。

</details>

### 4. 先作答

聊天列表往上加载 50 条历史消息后，用户看到的内容被往下推了，怎么修？

- A. 把 overscan 调大
- B. 在 useLayoutEffect 里把 scrollTop 加上新插入内容的高度
- C. 加载完滚到最底部

<details><summary>答案与解析</summary>

**正确答案：B**。这是 scroll anchoring：插入顶部后补偿滚动位置，绘制前完成就不会闪。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. SSE 流式解析有哪两个分块坑？</summary>

一个事件可能被切成两块，要用缓冲区攒到空行再处理；分块可能切在多字节字符中间，要用 TextDecoder 的 stream 模式。

</details>

<details><summary>2. token 很密时怎么保证不卡？</summary>

先进 ref 缓冲，按 requestAnimationFrame 每帧 setState 一次；流式消息和历史消息分开，历史 memo；Markdown 只重新解析最后一块。

</details>

<details><summary>3. 变高虚拟列表怎么找可视范围？</summary>

先估算高度，渲染后测量并缓存，维护前缀和，二分查找 scrollTop 和 scrollTop + 视口高度对应的下标，再加 overscan。

</details>

## 动手任务

20 分钟：在今天的代码基础上 ① 给 SSE 解析加上对 `event:` 字段的支持（区分 delta 和 tool_call 两种事件）；② 给虚拟列表加"往顶部插入 50 条、每条 60px"后的 scrollTop 补偿计算，打印插入前后可视窗口的第一条是不是同一条消息。交付：代码、输出和一句话说明为什么补偿要在绘制前完成。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一家 AI 应用公司的前端负责人，面试我"AI 对话页 / Agent 执行页前端设计"。请让我先口述整体方案，然后一次一个问题追问：EventSource 和 fetch 流的取舍、分块切到汉字中间怎么办、断线续传、停止生成后端还在跑怎么办、token 每秒 50 个时怎么不卡、Markdown 增量渲染、一万条变高消息的虚拟列表、往上加载历史的位置保持、状态怎么分层。我回答后只指出遗漏和风险，给提示不给答案，最后让我画一张数据流图并点评。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 283 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day282](../Day282/README.md) ｜ [总目录](../INDEX.md) ｜ [Day284 →](../Day284/README.md)
