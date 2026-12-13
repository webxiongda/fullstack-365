# Day 282 · Hooks 原理与闭包陷阱

> 第 41 周 · 前端深度复盘 ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-09-21（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能讲清 Hooks 在 fiber 上是怎么存的（memoizedState 单向链表、按调用顺序对应），解释"Hook 不能写在条件里"、批处理、函数式更新和闭包陷阱的根因，并给出 4 种修闭包陷阱的办法

**为什么值得学**：Hooks 原理和闭包陷阱是 React 面试里追问最深的一块；YokeAgent 控制台订阅 SSE、定时刷新任务状态都写在 useEffect 里，闭包读到旧值是最常见的线上 bug

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Hook 为什么不能写在条件里？
2. 闭包陷阱是什么，怎么修？
3. setCount(count + 1) 调 3 次和 setCount(c => c + 1) 调 3 次区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| memoizedState | fiber 上的一个字段，函数组件的所有 Hook 节点按调用顺序串成链表挂在这里 |
| dispatcher | React 内部的一组 Hook 实现，首次渲染用 mount 版本，更新时换成 update 版本，组件外调用时是"报错"版本 |
| 更新队列 | setState 不会立刻改值，而是往这个 Hook 的队列里放一个 update，下次渲染时按顺序算出新值 |
| 闭包陷阱 stale closure | 回调函数记住的是它被创建那次渲染的变量，之后渲染了很多次，它读到的还是旧值 |
| Object.is | 依赖数组和 state 比较用的相等判断，对象和数组只比引用 |
| useEffectEvent | React 19.2 起稳定的 Hook，包一层后在 effect 里总能读到最新的 props / state，又不用写进依赖 |

**结论**：函数组件每次渲染都是重新执行一遍函数，状态不存在函数里，而是存在 fiber 的 `memoizedState` 链表上。React 不知道 Hook 的名字，只认**第几个**，所以调用顺序必须每次一样；每次渲染都有自己的 props 和 state 快照，回调闭包住哪次渲染的快照，就读到哪次的值。这两句话能解释 Hooks 的绝大多数"坑"。

#### 链表结构和两个阶段

- **首次渲染（mount）**：每调用一个 Hook 就新建一个节点 `{ memoizedState, queue, next }` 接到链表尾部。今天代码打印出的链表是 `state -> ref -> effect`。
- **更新渲染（update）**：不新建，按顺序沿 next 往后走，第 N 次调用就拿第 N 个节点。如果某次渲染因为 if 少调了一个，后面的全部错位。今天代码里 Bad 组件第二次渲染读到的是第一个 Hook 的值 'A'；真实 React 会报 "Rendered fewer hooks than expected"。ESLint 的 rules-of-hooks 规则在写代码时就能拦住。
- **为什么组件外调用 Hook 会报 Invalid hook call**：React 只在渲染组件期间把 dispatcher 设成真实实现，其他时候是一个调用即报错的版本。

#### useState：批处理与函数式更新

- 同一个事件里连续 setState，React 18 只渲染一次，渲染时把队列里的 update 依次算完。
- `setCount(count + 1)` 调三次，三次读的都是本次渲染的快照 0，结果是 1；`setCount(c => c + 1)` 每次拿队列里上一个结果，结果是 +3。今天代码分别得到 1 和 4。
- 新值和旧值 `Object.is` 相等时 React 会跳过这次渲染（bailout）。所以直接改对象再 set 同一个引用，界面不会更新。

#### useEffect / useLayoutEffect

- effect 也是链表上的节点，存着上次的依赖。渲染时用 Object.is 逐项比较依赖，有变化才标记"需要执行"，执行时机在 commit 之后。
- useEffect 在浏览器绘制之后异步执行，不阻塞绘制；useLayoutEffect 在改完 DOM、绘制之前同步执行，适合读布局、同步改样式防止闪烁（比如虚拟列表测量高度后修正滚动位置）。
- 下一次执行 effect 之前、组件卸载时，先执行上一次返回的清理函数。开发环境 StrictMode 会故意"挂载 → 清理 → 再挂载"一次，用来暴露没写清理的订阅。
- 依赖里放每次渲染都新建的对象或函数，effect 每次都会执行，再在里面 setState 就是死循环。

#### 闭包陷阱和 4 种修法

```
// ❌ 依赖写 []，回调永远记住第一次渲染的 count = 0
useEffect(() => {
  const id = setInterval(() => console.log(count), 1000)
  return () => clearInterval(id)
}, [])

// ① 只需要基于旧值算新值：函数式更新，根本不读闭包里的 count
setCount(c => c + 1)
// ② 依赖写全：count 变了就重新订阅（代价是频繁清理和重建）
useEffect(() => { /* ... */ }, [count])
// ③ useRef 存最新值：ref 对象在所有渲染之间是同一个
const latest = useRef(count)
latest.current = count            // 严格来说应放进 useLayoutEffect 里赋值
// ④ React 19.2+：useEffectEvent，读最新值但不触发重新订阅
const onTick = useEffectEvent(() => console.log(count))
useEffect(() => {
  const id = setInterval(() => onTick(), 1000)
  return () => clearInterval(id)
}, [])
```

今天代码里定时器回调打印 `count=0，ref.current=4`，就是闭包和 ref 的区别。

#### useMemo / useCallback 和 React Compiler

两者都是把值存在 Hook 节点上，依赖没变就返回上次的引用，目的是让 memo 子组件、effect 依赖保持稳定，而不是"让计算更快"。React Compiler（2025 年发布 1.0）在编译期自动插入这类缓存，开了它以后大部分手写 useMemo 可以去掉，但"每次渲染是快照"这个模型不变，闭包陷阱照样存在。

**YokeAgent 里用在哪**：控制台订阅任务事件流时，effect 里建 EventSource、清理函数里 close；收到事件后按当前筛选条件过滤，筛选条件用 useEffectEvent 读最新值，不然每改一次筛选就断开重连一次 SSE。

#### 追问链

- 追问：为什么 React 不用 Hook 名字做 key？→ 设计上保持 API 简单、方便自定义 Hook 任意组合；代价是顺序约束，用 lint 规则兜底。Vue 的 setup 只执行一次，没有这个约束。
- 追问：自定义 Hook 的状态在组件之间共享吗？→ 不共享，自定义 Hook 只是把 Hook 调用抽成函数，每个组件调用时在自己的 fiber 上建自己的节点。
- 追问：setState 之后立刻读 state 为什么是旧值？→ 当前渲染的快照不会变，新值要等下次渲染。

**面试这样答：**函数组件的状态存在 fiber 的 memoizedState 上，所有 Hook 按调用顺序串成一个单向链表，首次渲染新建节点，更新时按顺序取，所以 Hook 不能写在条件和循环里，否则会错位。setState 只是往队列里放 update，React 18 会批处理，渲染时依次计算，基于旧值计算要用函数式更新。每次渲染都是一份 props 和 state 的快照，effect 或定时器的回调闭包住哪次渲染就读哪次的值，这就是闭包陷阱，修法有函数式更新、依赖写全、用 ref 存最新值，React 19.2 以后还可以用 useEffectEvent。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.mjs` | 完整参考代码，运行输出就是课程真实输出 |
| `day282_hooks.mjs` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 282        # 打开这一天
node study-days/day.js 282 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
node day282_hooks.mjs
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 3 | `const effects` |
| 5 | `function nextHook` |
| 14 | `function useState` |
| 22 | `function useRef` |
| 27 | `function useEffect` |
| 34 | `function render` |
| 40 | `const chain` |
| 42 | `function Counter` |
| 52 | `const counter` |
| 63 | `function Bad` |
| 68 | `const bad` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```javascript
// 原理模拟：Hooks 是挂在 fiber.memoizedState 上的单向链表，按调用顺序一一对应
let fiber = null, cursor = null, isMount = true;
const effects = [], timers = [];
```

#### 第 2 段 · 原文件第 5～20 行

```javascript
function nextHook(kind) {
  if (isMount) { // 首次渲染：新建节点，接到链表尾部
    const hook = { kind, memoizedState: undefined, queue: [], next: null };
    if (cursor) cursor.next = hook; else fiber.memoizedState = hook;
    return (cursor = hook);
  }
  cursor = cursor ? cursor.next : fiber.memoizedState; // 更新：只按顺序往后走，不看名字
  return cursor;
}
function useState(init) {
  const hook = nextHook('state');
  if (isMount) hook.memoizedState = init;
  for (const action of hook.queue) // 批处理：一次渲染里把排队的更新按顺序算完
    hook.memoizedState = typeof action === 'function' ? action(hook.memoizedState) : action;
  hook.queue = [];
  return [hook.memoizedState, action => hook.queue.push(action)];
```

#### 第 3 段 · 原文件第 21～36 行

```javascript
}
function useRef(init) {
  const hook = nextHook('ref');
  if (isMount) hook.memoizedState = { current: init };
  return hook.memoizedState;
}
function useEffect(create, deps) {
  const hook = nextHook('effect');
  const prev = hook.memoizedState;
  const changed = !prev || deps.some((d, i) => !Object.is(d, prev[i])); // 依赖用 Object.is 浅比较
  if (changed) effects.push(create);
  hook.memoizedState = deps;
}
function render(f, Comp, props) {
  fiber = f; cursor = null; isMount = !f.memoizedState;
  const out = Comp(props);
```

#### 第 4 段 · 原文件第 37～40 行

```javascript
  effects.splice(0).forEach(fn => fn()); // commit 之后才执行 effect
  return out;
}
const chain = f => { const k = []; for (let h = f.memoizedState; h; h = h.next) k.push(h.kind); return k.join(' -> '); };
```

#### 第 5 段 · 原文件第 42～50 行

```javascript
function Counter() {
  const [count, setCount] = useState(0);
  const latest = useRef(count);
  latest.current = count;
  useEffect(() => { // 依赖写成 []：只在挂载时注册一次，闭包永远记住第一次渲染的 count
    timers.push(() => console.log(`定时器回调：闭包里 count=${count}，ref.current=${latest.current}`));
  }, []);
  return { count, setCount };
}
```

#### 第 6 段 · 原文件第 52～61 行

```javascript
const counter = { memoizedState: null };
let ui = render(counter, Counter);
console.log('挂载后 hook 链表:', chain(counter));
for (let i = 0; i < 3; i++) ui.setCount(ui.count + 1); // 三次都基于同一个快照 count=0
ui = render(counter, Counter);
console.log('setCount(count + 1) 调 3 次 ->', ui.count);
for (let i = 0; i < 3; i++) ui.setCount(c => c + 1);   // 函数式更新：基于队列里上一次的结果
ui = render(counter, Counter);
console.log('setCount(c => c + 1) 调 3 次 ->', ui.count);
timers.forEach(t => t());
```

#### 第 7 段 · 原文件第 63～70 行

```javascript
function Bad({ show }) { // 反例：把 Hook 写在 if 里
  if (show) useState('A');
  const [b] = useState('B');
  return b;
}
const bad = { memoizedState: null };
console.log('Bad 首次渲染 b =', render(bad, Bad, { show: true }));
console.log('Bad 第二次渲染 b =', render(bad, Bad, { show: false }), '（顺序错位，读到了第 1 个 Hook 的值）');
```

### 参考输出（你的程序最后应该打印出这些）

```text
挂载后 hook 链表: state -> ref -> effect
setCount(count + 1) 调 3 次 -> 1
setCount(c => c + 1) 调 3 次 -> 4
定时器回调：闭包里 count=0，ref.current=4
Bad 首次渲染 b = B
Bad 第二次渲染 b = A （顺序错位，读到了第 1 个 Hook 的值）
```

## 自测题（先作答，再点开答案）

### 1. 先作答

// 运行今天的代码，三次 setCount(ui.count + 1) 之后 count 是？

- A. 3
- B. 1
- C. 0

<details><summary>答案与解析</summary>

**正确答案：B**。三次都读本次渲染的快照 0，队列里是三个"设成 1"的 update，结果是 1。

</details>

### 2. 先作答

// 今天代码里 Bad 组件第二次渲染（show=false）得到 b = ?

- A. 'B'
- B. 'A'
- C. undefined

<details><summary>答案与解析</summary>

**正确答案：B**。第一个 useState 被跳过，useState('B') 拿到的是链表上第 1 个节点，值是 'A'。

</details>

### 3. 看代码，猜输出

```python
useEffect(() => { const id = setInterval(() => setCount(count + 1), 1000); return () => clearInterval(id) }, [])
// 运行 5 秒后 count 是？
```

- A. 5
- B. 1
- C. 0

<details><summary>答案与解析</summary>

**正确答案：B**。回调闭包里的 count 永远是 0，每秒都把它设成 1。改成 setCount(c =&gt; c + 1) 就能每秒加一。

</details>

### 4. 先作答

要在 DOM 更新后、浏览器绘制前读取元素高度并修正滚动位置，用哪个？

- A. useEffect
- B. useLayoutEffect
- C. useMemo

<details><summary>答案与解析</summary>

**正确答案：B**。useLayoutEffect 在 commit 改完 DOM 后同步执行，绘制前完成修正，避免闪烁。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Hook 为什么不能写在条件里？</summary>

Hook 按调用顺序存在 fiber.memoizedState 的链表上，更新时按顺序取，条件跳过一个就整体错位。

</details>

<details><summary>2. 闭包陷阱是什么，怎么修？</summary>

回调记住的是创建时那次渲染的快照，之后读到旧值。修法：函数式更新、依赖写全、useRef 存最新值、React 19.2 的 useEffectEvent。

</details>

<details><summary>3. setCount(count + 1) 调 3 次和 setCount(c =&gt; c + 1) 调 3 次区别？</summary>

前者三次都基于同一个快照，只加 1；后者每次基于队列里上一个结果，加 3。

</details>

## 动手任务

20 分钟：① 在今天的代码里实现 `useMemo(factory, deps)`（存 `[value, deps]`，依赖不变返回旧值），并打印两次渲染返回的是否是同一个引用；② 在 YokeAgent 控制台里找一个用了 setInterval 或 EventSource 的组件，检查有没有闭包陷阱和漏写的清理函数，写下问题和修法。交付：代码和输出、一段 5 行以内的检查结论。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一位资深 React 面试官，考我 Hooks 原理。请一次问一个问题：从"useState 的状态存在哪里"开始，依次追问 Hook 链表与调用顺序、dispatcher、批处理与函数式更新、useEffect 依赖比较和清理时机、useLayoutEffect 的场景、闭包陷阱的 4 种修法、React Compiler 会不会消除闭包陷阱。每个问题让我先口述，答错时只说"哪一步不对"并给一个提示，不要直接给标准答案；最后出一道"看代码找 bug"题（定时器 + 依赖数组）考我。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 282 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day281](../Day281/README.md) ｜ [总目录](../INDEX.md) ｜ [Day283 →](../Day283/README.md)
