# Day 093 · 采样参数、幻觉与评估

> 第 14 周 · LLM 原理（面试向） ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-03-23（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能算出 softmax 和温度对概率分布的影响，说清 temperature、top_p、top_k 的区别，以及幻觉的成因和应对

**为什么值得学**："temperature 和 top_p 有什么区别""怎么减少幻觉"是 AI 应用岗高频题；参数调错会让抽取任务输出不稳定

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
- `node study-days/day.js 93`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 93 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 93 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 93 天：采样参数、幻觉与评估」，阶段目标：能算出 softmax 和温度对概率分布的影响，说清 temperature、top_p、top_k 的区别，以及幻觉的成因和应对。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. temperature 怎么影响输出？
2. top_k 和 top_p 的区别？
3. 幻觉怎么降低？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| softmax | 把一组分数变成加起来等于 1 的概率 |
| 贪心解码 | 每一步都选概率最高的 Token，temperature 趋近 0 就是它 |
| frequency_penalty | 某个 Token 已出现次数越多，再出现的分数扣得越多 |
| presence_penalty | 只要出现过就扣一次分，鼓励换新内容 |
| seed | 随机种子，固定后相同请求尽量得到相同结果 |
| RAG | 检索增强生成：先查资料再让模型照资料回答，第 99～105 天细讲 |

**结论**：模型每一步输出的是词表里每个 Token 的**分数（logits）**，经过 softmax 变成概率，再按概率**抽签**。采样参数就是在调"抽签的规则"：温度改变概率的**陡峭程度**，top_p / top_k 决定**哪些候选能进抽签箱**。

**1. softmax 与温度**

```
p(i) = exp(logit_i / T) / Σ exp(logit_j / T)
```

- **T 小于 1**：分数差距被放大，最高分的 Token 几乎拿走全部概率，输出稳定、保守。
- **T = 1**：原始分布。
- **T 大于 1**：分布被拉平，低分 Token 也有机会，输出更有创意，也更容易离谱（代码里 T=2 抽出了"香蕉"）。
- **T → 0** 等价于**贪心解码**：永远选最高分。注意 temperature=0 也不保证完全一样，GPU 浮点计算和服务端批处理会带来微小差异。

**2. 截断候选：top_k 与 top_p**

| 参数 | 规则 | 特点 |
| --- | --- | --- |
| top_k | 只保留分数最高的 k 个 | k 固定，分布很尖时也硬塞进 k 个候选 |
| **top_p**（核采样） | 按概率从高到低累加，凑够 p 就停 | 候选数量自适应：分布尖时只留 1 个，分布平时留很多 |

OpenAI 等厂商建议 **temperature 和 top_p 只调一个**。执行顺序一般是：logits 除以温度 → softmax → top_k / top_p 截断 → 重新归一化 → 抽样。

**3. 其他常见参数**

- `max_tokens`：输出上限，防止跑飞烧钱。
- `frequency_penalty` / `presence_penalty`：降低已出现 Token 的分数，减少车轱辘话。
- `stop`：遇到指定字符串就停止。`seed`：部分厂商支持，尽量复现结果。

**场景推荐**：信息抽取、分类、写 SQL、Function Calling 用 0～0.3；客服问答、RAG 用 0.3～0.7；文案、头脑风暴用 0.8～1.2。

**4. 幻觉**

幻觉是模型**一本正经地编造**不存在的事实。根本原因是它在做"概率上最像的接续"，而不是查数据库，它不知道自己不知道。

- 成因：训练数据没有或过时、问题本身有错误前提、采样随机性、上下文太长关键信息被淹没。
- 应对：**RAG** 给出原文并要求"只根据资料回答，找不到就说不知道"；要求**标注引用来源**；事实类任务降低温度；让模型先输出依据再给结论；关键结果用规则或第二个模型**校验**；产品上展示来源链接，让用户能核对。

**面试这样答：**模型每步输出词表上的 logits，softmax 后按概率采样。temperature 是先把 logits 除以 T，T 越小分布越尖、越确定，趋近 0 就是贪心解码；T 越大越平、越发散。top_k 固定保留前 k 个候选，top_p 按累计概率保留，候选数自适应，两者一般只调一个。抽取类任务我用低温，创作类用高温。幻觉是因为模型只做概率接续、不知道自己不知道，我用 RAG 限定资料、要求引用、低温度和结果校验来降低。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.mjs` | 完整参考代码，运行输出就是课程真实输出 |
| `sampling.mjs` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 93        # 打开这一天
node study-days/day.js 93 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
node sampling.mjs
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 3 | `const vocab` |
| 4 | `const logits` |
| 6 | `function softmax` |
| 14 | `const show` |
| 19 | `function topP` |
| 27 | `const p1` |
| 32 | `function sample` |
| 33 | `const rs` |

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```javascript
// 模型每一步都会给词表里每个 token 打一个分（logit），再用 softmax 变成概率去抽样
// 这里演示：温度 temperature 如何改变分布形状，top_p 如何裁掉长尾
const vocab = ['Java', 'Go', 'Python', 'Rust', '香蕉']
const logits = [4.0, 3.0, 2.5, 1.5, -1.0]   // 题目："后端最常用的语言是___"
```

#### 第 2 段 · 原文件第 6～12 行

```javascript
function softmax(xs, t) {
  const scaled = xs.map(x => x / t)
  const max = Math.max(...scaled)             // 减去最大值防止 exp 溢出（数值稳定写法）
  const exps = scaled.map(x => Math.exp(x - max))
  const sum = exps.reduce((a, b) => a + b, 0)
  return exps.map(e => e / sum)
}
```

#### 第 3 段 · 原文件第 14 行

```javascript
const show = ps => vocab.map((w, i) => `${w}:${(ps[i] * 100).toFixed(1)}%`).join('  ')
```

#### 第 4 段 · 原文件第 16 行

```javascript
for (const t of [0.2, 1.0, 2.0]) console.log(`T=${t.toFixed(1)}  ${show(softmax(logits, t))}`)
```

#### 第 5 段 · 原文件第 18～29 行

```javascript
// top_p（核采样）：按概率从高到低累加，凑够 p 就停，只在这些候选里抽
function topP(ps, p) {
  const order = ps.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0])
  const keep = []
  let acc = 0
  for (const [v, i] of order) { keep.push(i); acc += v; if (acc >= p) break }
  const sum = keep.reduce((s, i) => s + ps[i], 0)
  return keep.map(i => `${vocab[i]}:${(ps[i] / sum * 100).toFixed(1)}%`).join('  ')
}
const p1 = softmax(logits, 1.0)
console.log('top_p=0.9 候选  ' + topP(p1, 0.9))
console.log('top_p=0.5 候选  ' + topP(p1, 0.5))
```

#### 第 6 段 · 原文件第 31～35 行

```javascript
// 用固定"随机数"序列模拟抽样，看温度高低对"抽到离谱答案"的影响
function sample(ps, r) { let acc = 0; for (let i = 0; i < ps.length; i++) { acc += ps[i]; if (r < acc) return vocab[i] } return vocab.at(-1) }
const rs = [0.05, 0.35, 0.62, 0.81, 0.93, 0.995]
for (const t of [0.2, 2.0]) console.log(`T=${t.toFixed(1)} 抽 6 次  ${rs.map(r => sample(softmax(logits, t), r)).join(' ')}`)
console.log('T→0 等价于贪心解码：永远选 ' + vocab[logits.indexOf(Math.max(...logits))])
```

### 参考输出（你的程序最后应该打印出这些）

```text
T=0.2  Java:99.3%  Go:0.7%  Python:0.1%  Rust:0.0%  香蕉:0.0%
T=1.0  Java:59.5%  Go:21.9%  Python:13.3%  Rust:4.9%  香蕉:0.4%
T=2.0  Java:40.9%  Go:24.8%  Python:19.3%  Rust:11.7%  香蕉:3.4%
top_p=0.9 候选  Java:62.9%  Go:23.1%  Python:14.0%
top_p=0.5 候选  Java:100.0%
T=0.2 抽 6 次  Java Java Java Java Java Go
T=2.0 抽 6 次  Java Java Go Python Rust 香蕉
T→0 等价于贪心解码：永远选 Java
```

## 自测题（先作答，再点开答案）

### 1. 先作答

做"从简历里抽取姓名、电话、工作年限"的接口，temperature 应该？

- A. 1.5，更有创意
- B. 0～0.3，要稳定
- C. 无所谓

<details><summary>答案与解析</summary>

**正确答案：B**。抽取类任务要求每次结果一致，低温度接近贪心解码。

</details>

### 2. 先作答

top_p = 0.9 的含义是？

- A. 只保留概率最高的 90% 个 Token
- B. 按概率从高到低累加到 0.9 为止，只在这些候选里抽
- C. 有 90% 的概率选第一名

<details><summary>答案与解析</summary>

**正确答案：B**。这叫核采样，候选数量随分布自适应。

</details>

### 3. 先作答

logits = [2, 1]，温度从 1 调到 0.5，第一个 Token 的概率？

- A. 变大
- B. 变小
- C. 不变

<details><summary>答案与解析</summary>

**正确答案：A**。除以 0.5 后差距从 1 变成 2，softmax 后第一名的概率从约 73% 升到约 88%。

</details>

### 4. 先作答

下面哪项对减少幻觉帮助最大？

- A. 把 temperature 调到 2
- B. RAG 提供资料，并要求找不到就回答不知道、标注出处
- C. 把 max_tokens 调大

<details><summary>答案与解析</summary>

**正确答案：B**。给模型可靠的依据并允许它拒答，是最有效的工程手段。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. temperature 怎么影响输出？</summary>

logits 除以 T 再 softmax：T 小分布尖、输出稳定；T 大分布平、更发散；T→0 是贪心。

</details>

<details><summary>2. top_k 和 top_p 的区别？</summary>

top_k 固定保留前 k 个；top_p 按累计概率截断，候选数自适应。一般只调其一。

</details>

<details><summary>3. 幻觉怎么降低？</summary>

RAG 限定资料 + 允许拒答 + 标注引用 + 低温度 + 结果校验。

</details>

## 动手任务

在 `sampling.mjs` 里加上 `topK(ps, k)`，打印 k=2 时的候选和重新归一化后的概率；再实现 `frequency_penalty`：给定已生成的 Token 序列 `["Java","Java","Go"]`，每出现一次就把对应 logit 减 0.8，打印惩罚后 T=1 的分布，观察 Java 的概率变化。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在准备 AI 应用岗面试，今天学了采样参数和幻觉。请你给我 3 个真实业务场景（例如"合同条款抽取""营销文案生成""客服 RAG 问答"），一次一个，让我说 temperature / top_p 怎么设、为什么、如何防止幻觉。你只点评和追问，不要先说答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 93 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day092](../Day092/README.md) ｜ [总目录](../INDEX.md) ｜ [Day094 →](../Day094/README.md)
