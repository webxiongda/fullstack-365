# Day 340 · 薄弱点补强（四）

> 第 49 周 · 投递与面试（二） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-11-25（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：补强 AI 应用的两个高频追问：RAG 怎么评估（Recall@k、MRR、忠实度、黄金集）、Agent 怎么做可靠（步数上限、参数校验、重复调用检测、写操作确认）

**为什么值得学**：AI 应用岗面试一定会问“你怎么知道效果好”和“Agent 出错了怎么办”。答“我们试了一下感觉不错”基本等于没做过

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
- `node study-days/day.js 340`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 340 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 340 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 340 天：薄弱点补强（四）」，阶段目标：补强 AI 应用的两个高频追问：RAG 怎么评估（Recall@k、MRR、忠实度、黄金集）、Agent 怎么做可靠（步数上限、参数校验、重复调用检测、写操作确认）。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. RAG 评估分哪两段？各看什么指标？
2. 黄金集怎么建？
3. Agent 的护栏有哪些？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| rerank | 见第 41 天 Rerank |
| embedding | 见第 27 天 |
| 幻觉 | 模型编出资料里没有的内容，还说得像真的一样 |
| 幂等 / 幂等键 | 做 1 次和做 N 次结果一样；幂等键是请求唯一 ID，服务端见过就直接返回上次结果 |
| trace | 一次任务每一步（调模型、调工具）都带同一个 ID 记下来，像 Network 面板瀑布图 |
| tool_calls | 模型返回里“要调哪个工具、传什么参数”的字段，真正执行的是应用 |
| 多跳推理 | 见第 335 天 |
| 位置偏差 | LLM 评委倾向给排在前面（或后面）的答案高分，和内容好坏无关 |

先说结论：**RAG 要分开评估检索和生成**，先确认“该找的资料找到了没有”，再看“回答有没有照着资料说”。Agent 的可靠性靠**代码里的护栏**，不能靠 prompt 里写“请不要死循环”。

**RAG 评估：两段、四个指标**

| 段 | 指标 | 怎么算 | 说明 |
| --- | --- | --- | --- |
| 检索 | Recall@k | 前 k 个结果里包含了多少比例的正确块 | 最重要，没召回后面全白搭 |
| 检索 | MRR | 第一个正确结果排名的倒数，取平均 | 看排得靠不靠前，rerank 主要优化它 |
| 生成 | 忠实度 | 回答里的每句话能否在检索到的资料里找到依据 | 衡量幻觉 |
| 生成 | 答案相关性 / 引用正确率 | 回答是否切题、引用编号是否指向真的依据 | 可用 LLM 打分 + 人工抽检 |

今天的代码：4 道题，第 2 题正确块有 2 个只召回 1 个，第 3 题完全没召回，Recall@3 = (1 + 0.5 + 0 + 1) / 4 = 0.625；MRR = (1 + 1/2 + 0 + 1/3) / 4 ≈ 0.458。

**黄金集怎么建**：从线上日志抽 100～200 个真实问题；人工标出每题的正确答案块；放 20% 难例（多跳推理、同义改写、知识库里没有答案的）；黄金集要做版本管理，切块策略变了要重新标。

**LLM 当评委的注意点**：固定评审模型和 prompt；每次抽 10% 人工复核，看和人工判断的一致率；多个候选对比时随机打乱顺序，防止位置偏差。

**指标差了怎么排查**：完全没召回 → 查切块大小、embedding 模型、查询改写；召回了但排在后面 → 加 rerank；排在前面但回答错 → 查 prompt、上下文太长被截断。**先查检索再换模型**。

**Agent 可靠性：六道护栏**

| 护栏 | 防什么 |
| --- | --- |
| 最大步数 / token 预算 | 无限循环、费用失控 |
| 工具参数 schema 校验 | 模型漏参数、类型错，错误回给模型而不是直接调用 |
| 重复调用检测 | 同一个失败调用原样重试 |
| 超时 + 只对幂等工具重试 | 查询可以重试，下单不能盲目重试 |
| 写操作人工确认 + 幂等键 | 误删、重复扣款 |
| 全链路 trace | 每一步的输入、输出、耗时都记录，出错能回放 |

线上指标：任务成功率、平均步数、转人工率、单次任务成本。今天的代码演示了其中三道：漏参数时不调用工具、同一调用重复 3 次判定死循环、乱试不同参数时靠最大步数兜底。

前端类比：Agent 循环就像一个 `while` 加 `switch` 的状态机，护栏就是循环里的 `if (count > max) break` 和参数校验，和表单提交前用 zod 校验一样。

**面试这样答：**（“你怎么评估 RAG 效果”）“我把检索和生成分开评。检索用自己建的黄金集，200 个真实问题、人工标了正确块，看 Recall@5 和 MRR；生成看忠实度和引用正确率，用 LLM 打分，每次抽 10% 人工复核。每次改切块、换模型、加 rerank 都先跑一遍和基线对比。上线后看点赞率、转人工率和无答案率。我们最开始 Recall@5 只有 0.62，排查发现是切块太大，调整切块加查询改写后到了 0.81。”

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.mjs` | 完整参考代码，运行输出就是课程真实输出 |
| `rag-agent-eval.mjs` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 340        # 打开这一天
node study-days/day.js 340 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
node rag-agent-eval.mjs
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 3 | `const golden` |
| 9 | `function evalRetrieval` |
| 19 | `const e` |
| 24 | `const tools` |
| 28 | `const plan` |
| 35 | `function runAgent` |

### 分段参考（共 4 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～16 行

```javascript
// AI 应用补强：① 用黄金集算检索的 Recall@3 和 MRR ② 给 Agent 循环加三道护栏
// ---------- ① RAG 检索评估：每道题标注"正确答案在哪些块" ----------
const golden = [
  { q: '退款多久到账', relevant: ['c12'], retrieved: ['c12', 'c40', 'c07'] },
  { q: '发票抬头怎么改', relevant: ['c31', 'c32'], retrieved: ['c05', 'c31', 'c88'] },
  { q: '会员能否转让', relevant: ['c77'], retrieved: ['c02', 'c03', 'c04'] },
  { q: '海外能否发货', relevant: ['c55'], retrieved: ['c09', 'c10', 'c55'] },
]
function evalRetrieval(rows, k = 3) {
  let recall = 0, mrr = 0
  for (const r of rows) {
    const top = r.retrieved.slice(0, k)
    recall += r.relevant.filter(id => top.includes(id)).length / r.relevant.length
    const rank = top.findIndex(id => r.relevant.includes(id)) // 第一个命中的位置
    mrr += rank >= 0 ? 1 / (rank + 1) : 0
  }
```

#### 第 2 段 · 原文件第 17～21 行

```javascript
  return { recall: recall / rows.length, mrr: mrr / rows.length, miss: rows.filter(r => !r.retrieved.slice(0, k).some(id => r.relevant.includes(id))).map(r => r.q) }
}
const e = evalRetrieval(golden)
console.log(`Recall@3 = ${e.recall.toFixed(3)}，MRR = ${e.mrr.toFixed(3)}`)
console.log(`完全没召回：${e.miss.join('、')} → 先查切块和召回，别急着换模型`)
```

#### 第 3 段 · 原文件第 23～38 行

```javascript
// ---------- ② Agent 护栏：最大步数、重复调用检测、工具参数校验 ----------
const tools = {
  search_order: { required: ['orderId'], run: a => (a.orderId === 'A1' ? { status: '已发货' } : { error: '订单不存在' }) },
}
// 模拟模型每一步的决策（真实场景来自大模型的 tool_calls）
const plan = [
  { tool: 'search_order', args: {} },                    // 漏参数
  { tool: 'search_order', args: { orderId: 'B9' } },
  { tool: 'search_order', args: { orderId: 'B9' } },     // 原样重试同一个失败调用
  { tool: 'search_order', args: { orderId: 'B9' } },
  { tool: 'search_order', args: { orderId: 'A1' } },
]
function runAgent(steps, maxSteps = 4) {
  const seen = new Map()
  for (let i = 0; i < steps.length; i++) {
    if (i >= maxSteps) return `第 ${i + 1} 步：超过最大步数 ${maxSteps}，停止并转人工`
```

#### 第 4 段 · 原文件第 39～53 行

```javascript
    const { tool, args } = steps[i]
    const missing = tools[tool].required.filter(f => !(f in args))
    if (missing.length) { console.log(`第 ${i + 1} 步：参数缺 ${missing.join(',')}，把错误回给模型，不调用工具`); continue }
    const sig = tool + JSON.stringify(args)
    seen.set(sig, (seen.get(sig) ?? 0) + 1)
    if (seen.get(sig) > 2) return `第 ${i + 1} 步：同一调用已重复 ${seen.get(sig)} 次，判定死循环，停止`
    const out = tools[tool].run(args)
    console.log(`第 ${i + 1} 步：${tool}(${JSON.stringify(args)}) → ${JSON.stringify(out)}`)
    if (!out.error) return '完成：' + out.status
  }
  return '计划用完仍未完成'
}
console.log(runAgent(plan))
// 换一种失败：每次换个订单号乱试，重复检测拦不住，靠最大步数兜底
console.log(runAgent(['C1', 'C2', 'C3', 'C4', 'A1'].map(id => ({ tool: 'search_order', args: { orderId: id } })), 3))
```

### 参考输出（你的程序最后应该打印出这些）

```text
Recall@3 = 0.625，MRR = 0.458
完全没召回：会员能否转让 → 先查切块和召回，别急着换模型
第 1 步：参数缺 orderId，把错误回给模型，不调用工具
第 2 步：search_order({"orderId":"B9"}) → {"error":"订单不存在"}
第 3 步：search_order({"orderId":"B9"}) → {"error":"订单不存在"}
第 4 步：同一调用已重复 3 次，判定死循环，停止
第 1 步：search_order({"orderId":"C1"}) → {"error":"订单不存在"}
第 2 步：search_order({"orderId":"C2"}) → {"error":"订单不存在"}
第 3 步：search_order({"orderId":"C3"}) → {"error":"订单不存在"}
第 4 步：超过最大步数 3，停止并转人工
```

## 自测题（先作答，再点开答案）

### 1. 先作答

一道题有 2 个正确块，检索 Top3 是 [错, 对, 错]。这道题的 Recall@3 和倒数排名各是？

- A. 1 和 1
- B. 0.5 和 0.5
- C. 0.5 和 1

<details><summary>答案与解析</summary>

**正确答案：B**。2 个正确块只召回 1 个，召回率 0.5；第一个正确结果在第 2 位，倒数排名 1/2。

</details>

### 2. 先作答

RAG 上线后用户反馈“答非所问”，评估发现 Recall@5 只有 0.4。第一步应该？

- A. 换更大的生成模型
- B. 检查切块、embedding 和查询改写，先把召回提上来
- C. 加长 prompt

<details><summary>答案与解析</summary>

**正确答案：B**。资料都没找到，生成模型再强也答不对。

</details>

### 3. 先作答

Agent 调用“退款”工具时网络超时，最安全的做法是？

- A. 立即自动重试 3 次
- B. 带幂等键重试，或先查询退款状态再决定；高风险操作需要人工确认
- C. 告诉用户失败了，忽略

<details><summary>答案与解析</summary>

**正确答案：B**。写操作盲目重试可能重复退款，必须有幂等键或先查状态。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. RAG 评估分哪两段？各看什么指标？</summary>

检索看 Recall@k 和 MRR；生成看忠实度、答案相关性和引用正确率。

</details>

<details><summary>2. 黄金集怎么建？</summary>

从线上日志抽 100～200 个真实问题，人工标正确块，放 20% 难例，做版本管理。

</details>

<details><summary>3. Agent 的护栏有哪些？</summary>

最大步数和预算、参数 schema 校验、重复调用检测、只对幂等工具重试、写操作人工确认 + 幂等键、全链路 trace。

</details>

## 动手任务

① 运行 `rag-agent-eval.mjs`，给 `golden` 加 2 道题，让 Recall@3 变成 0.5，先手算再运行验证。② 给 `runAgent` 加第四道护栏：写操作类工具（比如 `refund`）调用前必须返回“待确认”，不直接执行。③ 用你项目的真实问题建 20 题的迷你黄金集，记下当前 Recall@5 作为基线。④ 面试里被问到 AI 评估答不上的，到“求职”页记录并加入复习卡。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是字节 AI 应用方向的面试官。请先问我“你的 RAG 项目怎么评估效果”，然后根据我的回答追问：指标怎么算、黄金集怎么来、LLM 打分靠不靠谱、指标差了怎么排查。接着问 Agent 可靠性：死循环、参数错误、写操作超时分别怎么处理。每次只问一个问题，我答完你只指出漏洞，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 340 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day339](../Day339/README.md) ｜ [总目录](../INDEX.md) ｜ [Day341 →](../Day341/README.md)
