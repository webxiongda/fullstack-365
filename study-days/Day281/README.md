# Day 281 · React 渲染机制与 Fiber

> 第 41 周 · 前端深度复盘 ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-09-20（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能讲清 React 从 setState 到屏幕更新的完整链路（调度 → render → commit），说明 Fiber 链表为什么能让渲染可中断、Lane 怎么决定谁先渲染，并用一段模拟代码演示 5ms 时间切片和高优先级插队

**为什么值得学**："Fiber 是什么、并发渲染怎么做到的"是资深前端面试的必考题；YokeAgent 控制台的 Trace 回放、流式输出都要靠 startTransition / useDeferredValue 保证输入框不卡

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Fiber 为什么能让渲染可中断？
2. 一次 setState 到屏幕更新经过哪几步？
3. startTransition 和 useDeferredValue 怎么选？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Fiber | 一个组件实例对应的一个工作单元对象，存着 type、props、state、要做的 DOM 操作，以及 child / sibling / return 三个指针 |
| 双缓存 current / workInProgress | current 树对应屏幕上的内容，workInProgress 树在内存里构建，commit 时把根指针一换就切过去 |
| Lane | 用位掩码表示的优先级，SyncLane 最高，Transition 较低，一个数字里可以同时挂好几个待处理的优先级 |
| 时间切片 / shouldYield | 每做完一个 fiber 检查一下时间，默认超过 5ms 就把主线程还给浏览器 |
| render 阶段 / commit 阶段 | render 算出"要改什么"，纯计算、可中断、可重来；commit 真正改 DOM，同步、不可中断 |
| bailout | props、state、context 都没变的子树直接复用，不重新执行组件函数 |

**结论**：React 15 用递归遍历组件树，调用栈一旦开始就停不下来，一次大更新会卡住主线程几十上百毫秒。Fiber 把递归改成**链表上的循环**：进度就是一个 workInProgress 指针，随时可以停、可以丢弃重来。再配合 Scheduler 的 5ms 时间切片和 Lane 优先级，React 18 起才有了"并发渲染"：低优先级的大更新分片做，用户打字这种高优先级更新可以插队。

#### 一次更新的完整链路

1. **触发**：`setState` 创建一个 update 挂到 fiber 的更新队列上，按触发场景分配 lane（点击、输入是 SyncLane，`startTransition` 里的是 TransitionLane），并沿 return 指针往上给祖先标记 childLanes，告诉根节点"下面有活"。
2. **调度**：`ensureRootIsScheduled` 取出最高优先级的 lane。SyncLane 放进微任务里批量执行（React 18 的自动批处理就是这么来的）；其余 lane 交给 Scheduler，用 `MessageChannel` 发宏任务。不用 setTimeout，是因为嵌套调用有 4ms 的最小延迟；不用 requestIdleCallback，是因为它触发频率不稳定、Safari 长期不支持。
3. **render 阶段**：`workLoopConcurrent` 就是 `while (wip !== null && !shouldYield()) performUnitOfWork(wip)`。每个单元先 beginWork：执行组件函数、对比新旧子节点、打上增删改的 flags；没有 child 时 completeWork：创建或更新 DOM 节点（还没挂到页面上），把子树的 flags 冒泡到父节点。
4. **commit 阶段**：同步执行，分三步：before mutation（读取 DOM 快照）、mutation（真正改 DOM）、layout（执行 useLayoutEffect、绑定 ref），然后把 `root.current` 指向新树。useEffect 在浏览器绘制之后异步执行。

#### 几个高频细节

- **为什么 render 阶段可以丢弃重来**：它只做计算不碰 DOM，所以被高优先级打断后直接扔掉 workInProgress，稍后从根重新开始（今天代码里 Transition 已完成的 4 个 fiber 被丢掉）。这也要求组件函数是纯的，StrictMode 在开发环境故意调用两次就是为了暴露副作用。
- **低优先级会不会一直被插队**：每个 lane 有过期时间，等太久就标记为过期，按同步方式一次做完，避免饥饿。
- **时间切片不是万能的**：shouldYield 只在两个工作单元之间检查。今天代码里第三片从 15ms 做到 21ms，超出了 5ms，因为单个 Item 本身就要 2ms。真实项目里一个组件 render 要 50ms，切片也救不了，要拆组件、useMemo 或把计算挪到 Web Worker。
- **Diff 的三条假设**：只比较同一层；type 不同就整棵子树替换；同层列表靠 key 识别移动。用数组下标当 key，插入到头部时所有项都被认为"内容变了"，输入框状态还会错位。
- **双缓存**：current 和 workInProgress 两棵树的 fiber 通过 alternate 互相指向，更新时复用对象而不是每次新建，减少 GC。

#### 真实 React 写法：让输入框不被大列表拖慢

```
import { useState, useTransition, useDeferredValue, memo } from 'react'

function TraceSearch({ events }) {
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')
  const [isPending, startTransition] = useTransition()

  const onChange = e => {
    setText(e.target.value)                        // SyncLane：输入框马上更新
    startTransition(() => setQuery(e.target.value)) // TransitionLane：过滤结果可以被打断
  }
  return (
    <>
      <input value={text} onChange={onChange} />
      {isPending && <span>筛选中…</span>}
      <EventList events={events} query={query} />
    </>
  )
}
// 拿不到 setState 的场景（比如 query 来自 props）用 useDeferredValue(query)
const EventList = memo(function EventList({ events, query }) { /* 渲染几千条 */ })
```

**今天代码演示了什么**：Transition 更新从 0ms 开始分片渲染，做完 App、Header、List、Item#1 用掉 5ms 后让出主线程；6ms 时用户打字，SyncLane（位掩码 0000001）比 TransitionLane（1000000）优先级高，`lanes & -lanes` 取出最低位就是它。Sync 更新不切片，3ms 做完并同步 commit；然后 Transition 从根重新开始，分三片做完 8 个 fiber，最后一次性 commit。

**YokeAgent 里用在哪**：控制台的 Trace 回放页有几千个事件，过滤、搜索放进 startTransition；流式输出时 token 很密，消息列表用 useDeferredValue 渲染，保证"停止生成"按钮随时点得动。

#### 追问链

- 追问：React 18 的自动批处理和 17 有什么区别？→ 17 只在 React 事件回调里批处理，setTimeout、Promise 里每次 setState 都渲染一次；18 用 createRoot 后所有场景都批处理，需要立即渲染时用 flushSync。
- 追问：并发渲染会不会让用户看到"一半新一半旧"的界面？→ 不会，render 在内存里做，commit 一次性切换；但外部 store 在两次切片之间变了会导致撕裂（tearing），所以 Redux、Zustand 都改用 useSyncExternalStore 订阅。
- 追问：Vue 为什么不需要 Fiber？→ Vue 靠响应式依赖追踪精确知道哪个组件要更新，更新粒度小，单次更新通常很快；React 默认从根往下比较，更新范围大，才需要可中断。

**面试这样答：**Fiber 是 React 把组件树改成链表结构的工作单元，每个 fiber 有 child、sibling、return 三个指针，所以遍历可以用循环代替递归，进度保存在 workInProgress 指针上，随时能停。一次 setState 会按场景分配 lane，Scheduler 用 MessageChannel 调度，render 阶段每做完一个 fiber 检查是否超过 5ms，超过就让出主线程；高优先级更新来了会丢弃低优先级的半成品从根重来，因为 render 是纯计算没有副作用。commit 阶段同步改 DOM，不可中断，保证界面一致。项目里我用 startTransition 把 Trace 过滤标成低优先级，输入框就不会被几千条事件的渲染拖慢。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.mjs` | 完整参考代码，运行输出就是课程真实输出 |
| `day281_fiber_scheduler.mjs` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 281        # 打开这一天
node study-days/day.js 281 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
node day281_fiber_scheduler.mjs
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 2 | `const SyncLane` |
| 3 | `const COST` |
| 4 | `const FRAME` |
| 7 | `function build` |
| 18 | `function next` |
| 23 | `const highestLane` |
| 26 | `const jobs` |
| 27 | `const arrivals` |
| 33 | `function receive` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```javascript
// 原理模拟：Fiber 三指针链表 + 5ms 时间切片 + Lane 优先级打断（虚拟时钟，输出确定）
const SyncLane = 0b0000001, TransitionLane = 0b1000000; // 位越低优先级越高（和 React 一样）
const COST = { App: 1, Header: 1, Input: 1, List: 1, Item: 2, Footer: 1 }; // 每个组件 render 的虚拟耗时 ms
const FRAME = 5; // Scheduler 默认每个时间片 5ms，用完就让出主线程
```

#### 第 2 段 · 原文件第 6～21 行

```javascript
// 把嵌套描述变成 child / sibling / return 链表，这样遍历可以随时暂停、随时继续
function build([name, kids = []], ret = null) {
  const fiber = { name, child: null, sibling: null, return: ret };
  let prev = null;
  for (const k of kids) {
    const c = build(k, fiber);
    if (prev) prev.sibling = c; else fiber.child = c;
    prev = c;
  }
  return fiber;
}
// 深度优先的下一个工作单元：先 child，再 sibling，都没有就沿 return 往上找叔叔节点
function next(f) {
  if (f.child) return f.child;
  for (let n = f; n; n = n.return) if (n.sibling) return n.sibling;
  return null;
```

#### 第 3 段 · 原文件第 22～23 行

```javascript
}
const highestLane = lanes => lanes & -lanes; // 取最低位的 1，就是最高优先级
```

#### 第 4 段 · 原文件第 25～31 行

```javascript
let now = 0, pendingLanes = 0;
const jobs = new Map(); // lane -> 正在进行的渲染（workInProgress 指针）
const arrivals = [
  { at: 0, lane: TransitionLane, label: 'startTransition: 渲染搜索结果', tree: ['App', [['Header'], ['List', [['Item#1'], ['Item#2'], ['Item#3'], ['Item#4']]], ['Footer']]] },
  { at: 6, lane: SyncLane, label: '用户在输入框打字', tree: ['App', [['Header', [['Input']]]]] },
];
let current = null; // 当前正在渲染的 lane
```

#### 第 5 段 · 原文件第 33～40 行

```javascript
function receive() {
  while (arrivals.length && arrivals[0].at <= now) {
    const a = arrivals.shift();
    pendingLanes |= a.lane;
    jobs.set(a.lane, { ...a, root: build(a.tree), wip: null, done: 0 });
    console.log(`t=${now}ms 收到更新 lane=${a.lane.toString(2).padStart(7, '0')} ${a.label}`);
  }
}
```

#### 第 6 段 · 原文件第 42～57 行

```javascript
receive();
while (pendingLanes) {
  const lane = highestLane(pendingLanes);
  const job = jobs.get(lane);
  if (current !== null && current !== lane) {
    const old = jobs.get(current);
    console.log(`  高优先级插队：丢弃 Transition 渲染已完成的 ${old.done} 个 fiber，之后从根重新开始`);
    old.wip = null; old.done = 0;
  }
  current = lane;
  if (!job.wip && job.done === 0) job.wip = job.root;
  const start = now, names = [];
  // SyncLane 不切片，一口气做完；Transition 每 5ms 检查一次 shouldYield
  while (job.wip && (lane === SyncLane || now - start < FRAME)) {
    now += COST[job.wip.name.split('#')[0]];
    names.push(job.wip.name); job.done++;
```

#### 第 7 段 · 原文件第 58～70 行

```javascript
    job.wip = next(job.wip);
  }
  console.log(`t=${start}~${now}ms render ${lane === SyncLane ? '[Sync]' : '[Transition]'} ${names.join(' ')}`);
  if (job.wip) {
    console.log('  时间片用完，让出主线程（浏览器去处理输入和绘制）');
    now += 1; receive();
    continue;
  }
  console.log(`  commit：同步一次性提交 ${job.done} 个 fiber 的变更，不可打断`);
  pendingLanes &= ~lane; jobs.delete(lane); current = null;
  receive();
}
console.log(`全部完成 t=${now}ms`);
```

### 参考输出（你的程序最后应该打印出这些）

```text
t=0ms 收到更新 lane=1000000 startTransition: 渲染搜索结果
t=0~5ms render [Transition] App Header List Item#1
  时间片用完，让出主线程（浏览器去处理输入和绘制）
t=6ms 收到更新 lane=0000001 用户在输入框打字
  高优先级插队：丢弃 Transition 渲染已完成的 4 个 fiber，之后从根重新开始
t=6~9ms render [Sync] App Header Input
  commit：同步一次性提交 3 个 fiber 的变更，不可打断
t=9~14ms render [Transition] App Header List Item#1
  时间片用完，让出主线程（浏览器去处理输入和绘制）
t=15~21ms render [Transition] Item#2 Item#3 Item#4
  时间片用完，让出主线程（浏览器去处理输入和绘制）
t=22~23ms render [Transition] Footer
  commit：同步一次性提交 8 个 fiber 的变更，不可打断
全部完成 t=23ms
```

## 自测题（先作答，再点开答案）

### 1. 先作答

// 运行今天的代码，Sync 更新插队之后，Transition 渲染怎么继续？

- A. 从 Item#2 接着往下做
- B. 丢弃已完成的 4 个 fiber，从根 App 重新开始
- C. 和 Sync 更新合并成一次渲染

<details><summary>答案与解析</summary>

**正确答案：B**。代码输出"丢弃 Transition 渲染已完成的 4 个 fiber"，之后 t=9~14ms 又从 App 开始。render 阶段没有副作用，所以可以安全重来。

</details>

### 2. 先作答

// 今天代码里 t=15~21ms 这一片用了 6ms，超过了 5ms，为什么？

- A. Scheduler 的时间片本来就是 6ms
- B. shouldYield 只在两个 fiber 之间检查，单个 fiber 做到一半不会停
- C. Sync 更新占用了 1ms

<details><summary>答案与解析</summary>

**正确答案：B**。15ms 开始，做完 Item#2、Item#3 到 19ms 仍不足 5ms，于是继续做 Item#4 到 21ms。单个组件太慢时切片也救不了。

</details>

### 3. 先作答

下面哪个阶段可以被高优先级更新打断？

- A. commit 阶段的 mutation 子阶段
- B. render 阶段（beginWork / completeWork）
- C. useLayoutEffect 执行期间

<details><summary>答案与解析</summary>

**正确答案：B**。render 是纯计算可以重来；commit 要保证 DOM 一致，同步执行到底。

</details>

### 4. 先作答

React 的 Scheduler 在浏览器里主要用什么来安排下一个时间片？

- A. requestIdleCallback
- B. setTimeout(fn, 0)
- C. MessageChannel 宏任务

<details><summary>答案与解析</summary>

**正确答案：C**。setTimeout 嵌套有 4ms 最小延迟，requestIdleCallback 触发不稳定，所以用 MessageChannel。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Fiber 为什么能让渲染可中断？</summary>

递归改成链表循环，fiber 有 child / sibling / return 指针，进度存在 workInProgress 上；render 阶段是纯计算，每个单元之间检查 shouldYield（默认 5ms），被打断可以丢弃重来。

</details>

<details><summary>2. 一次 setState 到屏幕更新经过哪几步？</summary>

创建 update 并分配 lane → 向上标记 → Scheduler 调度 → render（beginWork 执行组件和 diff，completeWork 建 DOM、冒泡 flags）→ commit 同步改 DOM、执行 layout effect → 绘制后执行 useEffect。

</details>

<details><summary>3. startTransition 和 useDeferredValue 怎么选？</summary>

能拿到 setState 时用 startTransition 把更新标成低优先级；值来自 props 或拿不到 setter 时用 useDeferredValue 得到一个"慢半拍"的版本。

</details>

## 动手任务

20 分钟：① 运行今天的代码，在 `arrivals` 里再加一个 `at: 16` 的 SyncLane 更新，预测输出后再运行验证；② 给 Transition 加"过期防饥饿"：等待超过 20ms 就不再切片、一次做完，打印出触发点；③ 用 React DevTools Profiler 录一次 YokeAgent 控制台的搜索输入，截图里标出哪次 commit 最慢。交付：修改后的代码和输出、Profiler 截图、3 句话说明"为什么 render 可以重来而 commit 不行"。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一位大厂资深前端面试官，正在考我 React 渲染机制和 Fiber。请一次只问一个问题，从"一次 setState 到屏幕更新经过了什么"开始，根据我的回答追问 Lane 优先级、时间切片、双缓存、commit 为什么不可中断、自动批处理、tearing 和 useSyncExternalStore。我答错时只指出哪里不对、给一个提示让我再想，不要直接给答案；问完 6 个问题后给我打分（满分 10），并指出我最需要补的 2 个点。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 281 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day280](../Day280/README.md) ｜ [总目录](../INDEX.md) ｜ [Day282 →](../Day282/README.md)
