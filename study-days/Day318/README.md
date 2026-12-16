# Day 318 · 前端八股连环问

> 第 46 周 · 面试冲刺（一） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-11-03（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能把事件循环、React 渲染、页面加载三条前端链追问到第 5 层，并说清它们和后端知识的联系

**为什么值得学**：高级全栈岗的前端面试不会问 API 用法，而是从事件循环一路追到 React 调度；8 年前端是你最大的底牌，这一关必须拿满分

## 🧑‍🍼 保姆级带学（照着做就行）

> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：node，预计 1 小时。

### 开始前 1 分钟
- 终端输入 `node -v`，确认 ≥ 18
- 在仓库根目录运行命令
- `.mjs` 文件直接用 node 跑，不需要构建

### 手把手步骤
1. 5 分钟：读「先说结论」和今天的目标，合上资料用自己的话复述；说不清先看大图。
2. 10 分钟：读核心讲解，遇到名词查术语表，把不懂的 2 个问题写下来。
3. 25 分钟：打开 Day 文件夹，先猜代码输出并写下来，再按分段参考一行行敲；每 10 行运行一次。
4. 10 分钟：运行 check，和 expected.txt 逐行比对；不一致先看第一条差异。
5. 10 分钟：做 3 道自测题，错题写进 mistakes.md。
6. 10 分钟：完成动手任务，闭卷写 3 句总结：学了什么、哪里卡、明天先做什么。

### 复制即用命令
- `node study-days/day.js 318`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 318 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 318 answer`：卡住 20 分钟后再看参考代码

### 卡住了？常见报错
| 报错/现象 | 怎么排查 |
| --- | --- |
| `SyntaxError: Cannot use import statement outside a module` | 确认文件后缀是 .mjs，或 package.json 里 type=module |
| `ERR_MODULE_NOT_FOUND` | 检查相对路径是否带 ./ 和后缀，依赖是否安装 |
| `TypeError: Cannot read properties of undefined` | 打印上一行变量，确认对象是否为 undefined |

### 完成标准（今天算学会的证据）
- [ ] 能不看资料说出今天的目标
- [ ] 代码/任务完成并留下证据
- [ ] 3 道自测题至少对 2 道，错题已记录
- [ ] 能用自己的话向同事讲 1 分钟
- [ ] 闭卷 3 句总结写完

### 还是不会？复制这段话问 AI 教练
```text
我是 8 年前端，正在学「第 318 天：前端八股连环问」，阶段目标：能把事件循环、React 渲染、页面加载三条前端链追问到第 5 层，并说清它们和后端知识的联系。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 一轮事件循环的顺序？
2. React Scheduler 为什么用 MessageChannel？
3. Fiber 的两个阶段？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| INP | 用户点击 / 输入到下一帧画出来的耗时，衡量交互卡不卡 |
| LCP | 首屏最大那块内容（大图、标题）渲染出来的时间 |
| render / commit | render 算出要改什么，可打断；commit 真正改 DOM，一口气做完 |

**先说结论**：前端八股的深水区都绕着一个问题转：**主线程只有一个，怎么既不卡又不乱**。答题时把这条主线讲出来，比堆知识点有说服力。

**链一：事件循环**（起点："说说宏任务和微任务"）

| 层 | 追问 | 答题要点 |
| --- | --- | --- |
| 1 | 执行顺序？ | 同步代码 → 清空微任务（Promise.then、queueMicrotask）→ 可能渲染 → 下一个宏任务（setTimeout、事件、MessageChannel） |
| 2 | async / await 本质？ | Promise + 生成器的语法糖；await 之前同步执行，await 之后的代码相当于 then 回调，进微任务队列 |
| 3 | Node 和浏览器有什么不同？ | Node 分 timers / poll / check 等阶段，process.nextTick 在每个阶段结束、Promise 微任务之前执行；但在 .mjs 里模块本身跑在微任务里，nextTick 会排到 Promise 后面（今天的代码就演示了这个坑）。原因：.mjs 的模块代码本身是在一个 Promise 任务里执行的，跑完后 V8 会接着清空已排队的 Promise 微任务，Node 之后才去处理 nextTick 队列；.cjs 是普通同步执行，结束后 Node 先清 nextTick 再清 Promise |
| 4 | requestAnimationFrame 什么时候执行？ | 在浏览器决定渲染的那一帧、样式计算和布局之前；一帧约 16.6ms，JS 超过 50ms 就是长任务，会掉帧、拉高 INP |
| 5 | React 怎么利用事件循环？ | Scheduler 用 MessageChannel 做时间切片，每片约 5ms 就让出主线程；不用 setTimeout 是因为嵌套多层后有 4ms 最小延迟，不用 requestIdleCallback 是因为触发时机不稳定 |

**链二：React 渲染**（起点："setState 之后发生了什么"）

| 层 | 追问 | 答题要点 |
| --- | --- | --- |
| 1 | setState 同步还是异步？ | React 18 起默认自动批处理，多次 setState 合并成一次渲染；需要立即读 DOM 时用 flushSync |
| 2 | Fiber 解决什么？ | 把递归渲染改成链表遍历，可以中断和恢复；分 render 阶段（可中断，算差异）和 commit 阶段（不可中断，改 DOM） |
| 3 | diff 怎么做？key 的作用？ | 同层比较、类型不同直接替换、列表靠 key 复用节点；用数组下标做 key，插入头部时会错位复用，输入框内容串行 |
| 4 | 并发特性怎么用？ | useTransition 把搜索结果渲染标为低优先级，输入框保持流畅；useDeferredValue 是值版本 |
| 5 | 线上卡顿怎么查？ | Performance 面板找长任务、React Profiler 看哪个组件渲染多；手段是 memo 拆分、虚拟列表、把重计算放 Web Worker，用 INP / LCP 数据证明效果 |

**链三（快速版）：输入 URL 到页面显示**：DNS 解析 → TCP 三次握手 + TLS → HTTP 请求（强缓存 Cache-Control 命中直接用，否则带 ETag 协商，304 走缓存）→ 解析 HTML 构建 DOM、CSSOM → 布局 → 绘制 → 合成。追问点：为什么 CSS 放头部、JS 加 defer；HTTP/2 多路复用；首屏优化用 SSR / 流式渲染。

**和后端打通**：面全栈岗时主动说一句"这和后端的线程池是同一个问题：有限的执行者怎么调度大量任务"，面试官会觉得你是真的全栈思维。

**面试这样答：**"浏览器主线程一次只跑一个任务：先执行同步代码，再清空所有微任务，然后浏览器可能渲染一帧，再取下一个宏任务。await 后面的代码本质是 then 回调，所以进微任务。React 的 Scheduler 就是利用这一点，用 MessageChannel 发宏任务，每 5ms 让出一次主线程，让输入和渲染有机会插进来，这就是时间切片。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.mjs` | 完整参考代码，运行输出就是课程真实输出 |
| `eventloop.mjs` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 318        # 打开这一天
node study-days/day.js 318 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
node eventloop.mjs
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 2 | `const log` |
| 30 | `const tasks` |
| 32 | `function workLoop` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```javascript
// 事件循环连环问的"现场演示"：同步 → 微任务 → 宏任务，以及 await 后面的代码算什么
const log = []
```

#### 第 2 段 · 原文件第 4 行

```javascript
console.log('1 同步：script 开始')
```

#### 第 3 段 · 原文件第 6～10 行

```javascript
setTimeout(() => {
  console.log('8 宏任务：setTimeout 0')
  // 宏任务里再产生的微任务，会在下一个宏任务之前清空
  Promise.resolve().then(() => console.log('9 微任务：setTimeout 里产生的 then'))
}, 0)
```

#### 第 4 段 · 原文件第 12 行

```javascript
setTimeout(() => console.log('10 宏任务：第二个 setTimeout'), 0)
```

#### 第 5 段 · 原文件第 14～20 行

```javascript
async function load() {
  console.log('2 同步：async 函数体在 await 之前是同步执行的')
  await null
  // await 之后的代码等价于 .then 回调，进微任务队列
  console.log('4 微任务：await 之后的代码')
}
load()
```

#### 第 6 段 · 原文件第 22～25 行

```javascript
Promise.resolve().then(() => console.log('5 微任务：Promise.then'))
queueMicrotask(() => console.log('6 微任务：queueMicrotask'))
// Node 特有：.mjs 模块本身跑在微任务里，nextTick 要等当前微任务队列清空后才执行
process.nextTick(() => console.log('7 nextTick：ESM 里排在 Promise 后面（CommonJS 里会最先）'))
```

#### 第 7 段 · 原文件第 27 行

```javascript
console.log('3 同步：script 结束')
```

#### 第 8 段 · 原文件第 29～39 行

```javascript
// 模拟"时间切片"：把 10 个任务按每片最多 3 个切开，避免一次长任务卡住渲染
const tasks = Array.from({ length: 10 }, (_, i) => i + 1)
let slice = 0
function workLoop() {
  slice++
  const done = tasks.splice(0, 3)
  log.push(`第 ${slice} 片处理 ${done.join(',')}`)
  if (tasks.length) setTimeout(workLoop, 0) // 让出主线程，下一片放到后面的宏任务
  else console.log('11 时间切片完成：' + log.join(' | '))
}
setTimeout(workLoop, 0)
```

### 参考输出（你的程序最后应该打印出这些）

```text
1 同步：script 开始
2 同步：async 函数体在 await 之前是同步执行的
3 同步：script 结束
4 微任务：await 之后的代码
5 微任务：Promise.then
6 微任务：queueMicrotask
7 nextTick：ESM 里排在 Promise 后面（CommonJS 里会最先）
8 宏任务：setTimeout 0
9 微任务：setTimeout 里产生的 then
10 宏任务：第二个 setTimeout
11 时间切片完成：第 1 片处理 1,2,3 | 第 2 片处理 4,5,6 | 第 3 片处理 7,8,9 | 第 4 片处理 10
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
setTimeout(() => console.log('A'), 0)
Promise.resolve().then(() => console.log('B'))
console.log('C')
```

- A. A B C
- B. C B A
- C. C A B

<details><summary>答案与解析</summary>

**正确答案：B**。同步 C 先执行，然后清空微任务 B，最后才是宏任务 A。

</details>

### 2. 看代码，猜输出

```python
async function f() { console.log(1); await null; console.log(2) }
f(); console.log(3)
```

- A. 1 2 3
- B. 1 3 2
- C. 3 1 2

<details><summary>答案与解析</summary>

**正确答案：B**。await 之前同步执行打印 1；await 之后的代码进微任务，等同步的 3 打完才执行。

</details>

### 3. 先作答

在 Node 的 .mjs 文件顶层，process.nextTick 和 Promise.then 谁先执行？

- A. nextTick 先
- B. Promise.then 先
- C. 顺序随机

<details><summary>答案与解析</summary>

**正确答案：B**。ESM 模块本身在微任务中执行，nextTick 要等当前微任务队列清空。换成 CommonJS（.cjs）就是 nextTick 先。

</details>

### 4. 先作答

列表用数组下标做 key，在列表头部插入一项，会出现什么问题？

- A. 没有问题
- B. 节点错位复用，输入框内容对不上行
- C. 页面报错

<details><summary>答案与解析</summary>

**正确答案：B**。下标整体后移，React 认为每个 key 对应的数据都变了，旧 DOM 被复用到错误的数据上。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 一轮事件循环的顺序？</summary>

执行一个宏任务（含同步脚本）→ 清空微任务 → 可能渲染 → 下一个宏任务。

</details>

<details><summary>2. React Scheduler 为什么用 MessageChannel？</summary>

setTimeout 嵌套后有 4ms 最小延迟，requestIdleCallback 时机不稳定；MessageChannel 能立即排一个宏任务，每 5ms 让出主线程。

</details>

<details><summary>3. Fiber 的两个阶段？</summary>

render 阶段可中断，计算差异；commit 阶段不可中断，一次性修改 DOM。

</details>

## 动手任务

① 不运行 `eventloop.mjs`，先在纸上写出你预测的输出顺序，再运行核对。② 把文件复制成 `eventloop.cjs` 再运行，记下 nextTick 的位置变化，写一句话解释原因。③ 在 `interview/frontend-chains.md` 里补上你自己项目中一个"卡顿优化"的真实例子，套用链二第 5 层的格式。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是字节的前端专家面试官，面的是高级全栈岗。请从"宏任务和微任务"开始连环追问到 React Scheduler，再从"setState 之后发生了什么"追问到线上卡顿排查。一次一个问题，答错时只提示方向，不给答案。追问时请故意问一个 Node 和浏览器差异的细节，看我能不能答出来。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 318 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day317](../Day317/README.md) ｜ [总目录](../INDEX.md) ｜ [Day319 →](../Day319/README.md)
