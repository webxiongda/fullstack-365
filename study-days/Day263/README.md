# Day 263 · 执行过程可视化（React）

> 第 38 周 · 实时通信与 Generative UI ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-09-09（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 React 把 Agent 事件流渲染成可展开的执行时间线：纯函数 reducer 折叠事件、按帧批量更新、React.memo 只重渲染变化的步骤、虚拟滚动扛住 1000+ 事件

**为什么值得学**：这是前端经验最能发挥的地方，面试时"1000 个事件页面不卡"比"我会 React"有说服力得多；M38 的验收标准里"能展开每一步""1000 个事件不卡"都要靠今天的三板斧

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
- `node study-days/day.js 263`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 263 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 263 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 263 天：执行过程可视化（React）」，阶段目标：能用 React 把 Agent 事件流渲染成可展开的执行时间线：纯函数 reducer 折叠事件、按帧批量更新、React.memo 只重渲染变化的步骤、虚拟滚动扛住 1000+ 事件。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 1000 个事件的执行页面怎么做到不卡？
2. 为什么 React 18 的自动批处理不够？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| reducer | 纯函数 `(state, event) => newState`，事件流折叠成页面状态。和 Redux、useReducer 是同一个东西 |
| 不可变更新 | 改哪一步就只新建哪一步的对象，其余对象的引用保持不变，React.memo 靠引用比较就能跳过 |
| 按帧批量（rAF batching） | 事件先进队列，每次 requestAnimationFrame（约 16ms）才 dispatch 一次，把几十个事件合成一次渲染 |
| 虚拟滚动 | 只渲染可视区域加上下几行（overscan），其余用一个撑高度的空容器代替 |
| 范式化状态 | `order` 存步骤 id 顺序，`steps` 按 id 存详情，像数据库的主键表 |

**结论**：Agent 一次 Run 能产生上千个事件（每个 `llm.delta` 只有几个字），直接"来一个 setState 一次"会让页面卡死。解决办法是三层：**reducer 不可变更新**（只改变化的那一步）→ **按帧批量 dispatch**（渲染次数从 1001 次降到 126 次）→ **虚拟滚动**（1001 行只渲染 28 行）。今天的 `.mjs` 把这三个函数的逻辑单独跑出来验证，下面是它们在 React 里的样子。

**1. 状态形状：范式化**

```
type Step = { name: string; status: 'running' | 'succeeded' | 'failed'; output: string }
type RunState = { lastSeq: number; status: string; order: string[]; steps: Record<string, Step> }
```

为什么不用数组 `steps: Step[]`？因为 delta 要按 step_id 找到那一步，数组每次都要 `findIndex`，而且改一项要复制整个数组。范式化后改 s100 只新建 `steps` 对象和 s100 本身，s1～s99 的引用不变：今天输出的 `s1 引用不变: true`、`s100: false` 就是这个意思。

**2. reducer 的三条规矩**

- **第一行去重**：`if (ev.seq ` 也有同样问题，正式版把"哪些步骤展开了"存成父组件的一个 `Set`。
- **自动跟随到底部**：只有用户本来就在底部时才自动滚，用户往上翻看时不要抢滚动条。
- **大输出**：工具结果很大时先显示摘要，展开时再请求详情接口，Markdown 渲染做节流。

**5. 怎么证明"不卡"**：Chrome Performance 录 10 秒，看有没有超过 50ms 的长任务（Long Task）、帧率是否稳定；React DevTools Profiler 看一次 flush 里重渲染了几个 StepItem（应该只有 1～2 个）。

**面试这样答：**Agent 一次运行有上千个事件，我分三层处理：事件进 reducer 做不可变更新，状态范式化成 order 加按 id 存的 steps，改一步只换这一步的引用，StepItem 用 memo 跳过其余步骤；SSE 消息先进队列，每个动画帧 dispatch 一次，1000 个事件的渲染次数降到一百多次；列表用虚拟滚动，只渲染可视区加 overscan，展开后用 measureElement 量真实高度。reducer 是纯函数，还能拿事件日志回放任意时刻的页面，方便排查问题。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.mjs` | 完整参考代码，运行输出就是课程真实输出 |
| `day221_run_view_reducer.mjs` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 263        # 打开这一天
node study-days/day.js 263 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
node day221_run_view_reducer.mjs
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 4 | `const initial` |
| 6 | `export function reducer` |
| 26 | `const events` |
| 37 | `const before` |
| 43 | `const a` |
| 47 | `const frames` |
| 51 | `function visibleRange` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```javascript
// 执行过程可视化的"大脑"：纯函数 reducer 把事件折叠成页面状态 + 按帧批量更新 + 虚拟滚动窗口
// 这三个函数原样搬进 React：useReducer(reducer)、rAF 批量 dispatch、useVirtualizer 的计算原理
```

#### 第 2 段 · 原文件第 4 行

```javascript
const initial = { lastSeq: 0, status: 'running', order: [], steps: {} };
```

#### 第 3 段 · 原文件第 6～21 行

```javascript
export function reducer(state, ev) {
  if (ev.seq <= state.lastSeq) return state;                 // 重复 / 补发的旧事件：直接返回原对象
  const next = { ...state, lastSeq: ev.seq };
  const step = state.steps[ev.step_id];
  switch (ev.type) {
    case 'step.started':
      return { ...next, order: [...state.order, ev.step_id],
        steps: { ...state.steps, [ev.step_id]: { name: ev.name, status: 'running', output: '' } } };
    case 'llm.delta':                                         // 只替换变了的那一步，其余步骤引用不变
      return { ...next, steps: { ...state.steps, [ev.step_id]: { ...step, output: step.output + ev.text } } };
    case 'step.finished':
      return { ...next, steps: { ...state.steps, [ev.step_id]: { ...step, status: ev.status } } };
    case 'run.finished':
      return { ...next, status: ev.status };
    default:
      return next;                                            // 不认识的类型：只推进 seq，不崩
```

#### 第 4 段 · 原文件第 22～23 行

```javascript
  }
}
```

#### 第 5 段 · 原文件第 25～34 行

```javascript
// 造 1000 个事件：100 个步骤，每步 started + 8 个 delta + finished
const events = [];
for (let s = 1; s <= 100; s++) {
  const id = `s${s}`;
  events.push({ type: 'step.started', step_id: id, name: s % 3 ? '调用工具' : '思考' });
  for (let k = 0; k < 8; k++) events.push({ type: 'llm.delta', step_id: id, text: `${k}` });
  events.push({ type: 'step.finished', step_id: id, status: s === 42 ? 'failed' : 'succeeded' });
}
events.push({ type: 'run.finished', status: 'failed' });
events.forEach((e, i) => { e.seq = i + 1; });
```

#### 第 6 段 · 原文件第 36～41 行

```javascript
let state = initial;
const before = state;
for (const e of events) state = reducer(state, e);
console.log('事件数', events.length, '步骤数', state.order.length, 'Run 状态', state.status);
console.log('s42', JSON.stringify(state.steps.s42));
console.log('重复事件返回同一个对象:', reducer(state, events[500]) === state, '初始状态未被修改:', before.order.length === 0);
```

#### 第 7 段 · 原文件第 43～44 行

```javascript
const a = reducer(state, { seq: 2000, type: 'llm.delta', step_id: 's100', text: '!' });
console.log('只改 s100，s1 引用不变（React.memo 可跳过）:', a.steps.s1 === state.steps.s1, a.steps.s100 === state.steps.s100);
```

#### 第 8 段 · 原文件第 46～48 行

```javascript
// 按帧批量：事件每 2ms 到一个，每 16ms 一帧才 dispatch 一次
const frames = new Set(events.map((_, i) => Math.floor((i * 2) / 16)));
console.log('逐个 setState 渲染次数', events.length, '按帧批量渲染次数', frames.size);
```

#### 第 9 段 · 原文件第 50～57 行

```javascript
// 虚拟滚动：只渲染可视区 + 上下各 overscan 行
function visibleRange(count, rowHeight, viewport, scrollTop, overscan = 5) {
  const start = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
  const end = Math.min(count - 1, Math.ceil((scrollTop + viewport) / rowHeight) + overscan);
  return { start, end, rendered: end - start + 1, totalHeight: count * rowHeight };
}
console.log('滚到中间', JSON.stringify(visibleRange(1001, 36, 600, 18000)));
console.log('滚到底部', JSON.stringify(visibleRange(1001, 36, 600, 1001 * 36 - 600)));
```

### 参考输出（你的程序最后应该打印出这些）

```text
事件数 1001 步骤数 100 Run 状态 failed
s42 {"name":"思考","status":"failed","output":"01234567"}
重复事件返回同一个对象: true 初始状态未被修改: true
只改 s100，s1 引用不变（React.memo 可跳过）: true false
逐个 setState 渲染次数 1001 按帧批量渲染次数 126
滚到中间 {"start":495,"end":522,"rendered":28,"totalHeight":36036}
滚到底部 {"start":979,"end":1000,"rendered":22,"totalHeight":36036}
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天代码里这一行打印什么？
const a = reducer(state, { seq: 2000, type: "llm.delta", step_id: "s100", text: "!" });
console.log(a.steps.s1 === state.steps.s1, a.steps.s100 === state.steps.s100);
```

- A. true true
- B. true false
- C. false false
- D. false true

<details><summary>答案与解析</summary>

**正确答案：B**。只新建了 s100 的对象，s1 的引用原样保留，所以 React.memo 能跳过 s1。

</details>

### 2. 先作答

# 事件每 2ms 到一个，共 1001 个，每 16ms 一帧 dispatch 一次，今天代码算出的渲染次数是？

- A. 1001
- B. 126
- C. 63
- D. 16

<details><summary>答案与解析</summary>

**正确答案：B**。floor(i*2/16) 的不同取值共 126 个，即总时长约 2000ms / 16ms。

</details>

### 3. 先作答

reducer 收到 seq 小于等于 lastSeq 的事件时，为什么要 return state（原对象），而不是 { ...state }？

- A. 写起来短
- B. 返回原对象引用不变，React 会跳过渲染；展开一个新对象会触发无意义的重渲染
- C. 展开运算符会报错
- D. 为了让 seq 变大

<details><summary>答案与解析</summary>

**正确答案：B**。useReducer 用 Object.is 比较新旧 state。

</details>

### 4. 先作答

虚拟滚动的步骤行里，用 StepItem 自己的 useState 记录"是否展开"，会出什么问题？

- A. 没问题
- B. 行滚出可视区被卸载后 state 丢失，滚回来又折叠了
- C. 展开会更快
- D. 会导致 SSE 断开

<details><summary>答案与解析</summary>

**正确答案：B**。展开状态要提到父组件（比如存一个 Set），或者放进 reducer 状态里。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 1000 个事件的执行页面怎么做到不卡？</summary>

reducer 不可变更新 + 范式化状态，memo 只重渲染变化的步骤；SSE 消息按帧批量 dispatch；列表虚拟滚动只渲染可视区。

</details>

<details><summary>2. 为什么 React 18 的自动批处理不够？</summary>

它只合并同一个任务里的更新，SSE 每条消息是独立的任务，要自己用队列 + requestAnimationFrame 按帧合并。

</details>

## 动手任务

在今天的 `.mjs` 里加两个功能并打印验证：① reducer 支持 `tool.called`，把 tool 和 args 存到对应步骤的 `input` 字段；② 写一个 `expanded: Set` 放在 state 外，模拟"滚出可视区再滚回来，展开状态还在"。如果有现成的 React 项目，再把 `useRunEvents` 和 `RunTimeline` 搭起来，用假事件生成器每 2ms 推一个事件，Profiler 截图看重渲染次数。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在用 React 做 Agent 执行过程的实时时间线（下面粘贴 reducer、useRunEvents 和 RunTimeline）。请你扮演资深前端面试官，从性能（渲染次数、长任务、内存）、正确性（去重、乱序、卸载清理）、体验（自动滚动、展开状态、大输出）三个方面各问我 2 个问题，每次一个，我答完你只点评和给提示，不要直接改我的代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 263 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day262](../Day262/README.md) ｜ [总目录](../INDEX.md) ｜ [Day264 →](../Day264/README.md)
