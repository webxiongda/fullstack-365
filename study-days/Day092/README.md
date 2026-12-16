# Day 092 · Transformer、Token 与上下文窗口

> 第 14 周 · LLM 原理（面试向） ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-03-22（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：说清 Token 是什么、BPE 怎么切词、Transformer 怎么一个字一个字生成，以及上下文窗口满了怎么办

**为什么值得学**：AI 应用岗必问"Token 怎么算""上下文窗口是什么""为什么长对话会忘"；计费、限流、截断策略全都建立在 Token 上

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
- `node study-days/day.js 92`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 92 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 92 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 92 天：Transformer、Token 与上下文窗口」，阶段目标：说清 Token 是什么、BPE 怎么切词、Transformer 怎么一个字一个字生成，以及上下文窗口满了怎么办。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Token 是什么？怎么来的？
2. 自注意力一句话？
3. 上下文超长怎么处理？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**结论**：大模型不认识"字"，只认识 **Token**（词表里的编号）。它做的事情只有一件：**根据前面所有 Token，预测下一个 Token 的概率**，选一个接上，再循环。上下文窗口就是这个循环一次最多能"看见"多少 Token。

**1. Token 与分词**

- 主流用 **BPE**（字节对编码）：从单个字符 / 字节开始，统计语料里出现最多的相邻一对，合并成新 Token，重复几万次得到词表。代码里 4 次合并就让 low、est 变成了整体。
- 常见词是 1 个 Token，生僻词会被切成好几段。经验值：英文约 4 个字符 1 个 Token，中文约 1 个字 1～2 个 Token，不同模型的词表差别很大。
- 精确计数要用模型自己的分词器（如 OpenAI 的 tiktoken），代码里的估算只适合做预算判断。
- Token 决定了**费用**（按输入、输出分别计价，输出通常更贵）和**速度**（输出是一个个生成的）。

**2. Transformer 在做什么（面试够用的版本）**

| 步骤 | 做什么 | 前端类比 |
| --- | --- | --- |
| Embedding | 每个 Token 编号查表变成一个向量（几千维） | id 映射成对象 |
| 位置编码 | 告诉模型每个 Token 在第几位，否则"我打你"和"你打我"一样 | 数组下标 |
| **自注意力** | 每个 Token 生成 Q（我要找什么）、K（我是什么）、V（我的内容），用 Q 和所有 K 算相关度，再按权重汇总 V | 每个组件去订阅它关心的其他组件 |
| 多层堆叠 | 注意力 + 前馈网络重复几十层，越往上理解越抽象 | - |
| 输出层 | 得到词表里每个 Token 的分数（logits），明天讲怎么从分数里选 | - |

- GPT 类模型是 **Decoder-only + 自回归**：每生成一个 Token 就拼回输入继续算，所以输出是"流式"的。
- 每个 Token 只能看见它前面的 Token（因果掩码），不能偷看后面。
- **KV Cache**：前面 Token 的 K、V 算过就缓存起来，生成新 Token 时只算新的那一个，这是推理提速的关键，也是长上下文吃显存的原因。

**3. 上下文窗口**

- 窗口大小 = **输入 + 输出**的 Token 总数上限。128K 的窗口塞了 127K 的输入，就只剩 1K 能输出。
- 注意力的计算量随长度**平方**增长，越长越慢越贵。
- **Lost in the Middle**：信息放在开头和结尾效果最好，放在长文中间容易被忽略。所以 RAG 只放最相关的几段，不是越多越好。
- 请求里的 `max_tokens` 是本次最多生成多少 Token（第 93 天细讲）。输入 + max_tokens 超过窗口时，有的厂商直接报错，有的把输出截断在剩余空间内，以厂商文档为准。
- 模型本身无状态，多轮对话要每次把历史全带上。超出预算时的常见策略：保留 system + 最近 N 轮（代码里的做法）、把早期对话**摘要**成一段、或者把历史存进向量库按需检索。

**面试这样答：**Token 是模型词表里的最小单位，一般用 BPE 从字符开始合并高频片段得到，中文大约一个字一到两个 Token，计费和上下文都按 Token 算。GPT 类模型是 Decoder-only 的 Transformer，核心是自注意力，每个 Token 用 Q 和其他 Token 的 K 算相关度再加权汇总 V；生成时自回归地一次预测一个 Token，用 KV Cache 避免重复计算。上下文窗口是输入加输出的上限，注意力计算随长度平方增长，长文中间的信息容易被忽略，所以多轮对话要做截断、摘要或检索。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.mjs` | 完整参考代码，运行输出就是课程真实输出 |
| `tokens.mjs` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 92        # 打开这一天
node study-days/day.js 92 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
node tokens.mjs
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 3 | `const corpus` |
| 5 | `function trainBpe` |
| 34 | `const estimate` |
| 39 | `function fitWindow` |
| 52 | `const history` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```javascript
// 1) 迷你 BPE：从字符开始，反复把"出现最多的相邻一对"合并成新 token
// 2) 上下文窗口：按 token 预算裁剪对话历史，保留 system 和最近的消息
const corpus = ['low', 'lower', 'lowest', 'newest', 'widest', 'low']
```

#### 第 2 段 · 原文件第 5～20 行

```javascript
function trainBpe(words, merges) {
  let seqs = words.map(w => [...w])
  const rules = []
  for (let k = 0; k < merges; k++) {
    const count = new Map()
    for (const s of seqs) for (let i = 0; i < s.length - 1; i++) {
      const pair = s[i] + ' ' + s[i + 1]
      count.set(pair, (count.get(pair) ?? 0) + 1)
    }
    // 次数最多的一对；并列时按字典序，保证结果确定
    const [best] = [...count].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]
    rules.push(best)
    const [x, y] = best.split(' ')
    seqs = seqs.map(s => {
      const out = []
      for (let i = 0; i < s.length; i++) {
```

#### 第 3 段 · 原文件第 21～27 行

```javascript
        if (s[i] === x && s[i + 1] === y) { out.push(x + y); i++ } else out.push(s[i])
      }
      return out
    })
  }
  return { rules, seqs }
}
```

#### 第 4 段 · 原文件第 29～31 行

```javascript
const { rules, seqs } = trainBpe(corpus, 4)
console.log('合并规则:', rules.join(' | '))
corpus.forEach((w, i) => console.log(`${w.padEnd(7)} → [${seqs[i].join(', ')}]  ${seqs[i].length} 个 token`))
```

#### 第 5 段 · 原文件第 33～37 行

```javascript
// 粗略估算：英文约 4 个字符 1 个 token，中文约 1 个字 1～2 个 token（这里按 1.5 算）
const estimate = text => {
  const zh = (text.match(/[\u4e00-\u9fff]/g) ?? []).length
  return Math.ceil(zh * 1.5 + (text.length - zh) / 4)
}
```

#### 第 6 段 · 原文件第 39～50 行

```javascript
function fitWindow(messages, budget) {
  const [system, ...rest] = messages
  let used = estimate(system.content)
  const kept = []
  for (let i = rest.length - 1; i >= 0; i--) {           // 从最新的往回装
    const t = estimate(rest[i].content)
    if (used + t > budget) break
    used += t
    kept.unshift(rest[i])
  }
  return { kept: [system, ...kept], used, dropped: rest.length - kept.length }
}
```

#### 第 7 段 · 原文件第 52～62 行

```javascript
const history = [
  { role: 'system', content: '你是 Java 面试官' },
  { role: 'user', content: '什么是 JVM？' },
  { role: 'assistant', content: 'JVM 是执行字节码的虚拟机，负责类加载、内存管理和垃圾回收。' },
  { role: 'user', content: 'Redis 为什么快？' },
  { role: 'assistant', content: '纯内存操作、单线程避免锁竞争、IO 多路复用、高效的数据结构。' },
  { role: 'user', content: '那分布式锁怎么做？' },
]
const { kept, used, dropped } = fitWindow(history, 70)
console.log(`预算 70 token：保留 ${kept.length} 条，丢弃最早的 ${dropped} 条，实际占用 ${used}`)
console.log('保留的角色:', kept.map(m => m.role).join(' → '))
```

### 参考输出（你的程序最后应该打印出这些）

```text
合并规则: l o | lo w | e s | es t
low     → [low]  1 个 token
lower   → [low, e, r]  3 个 token
lowest  → [low, est]  2 个 token
newest  → [n, e, w, est]  4 个 token
widest  → [w, i, d, est]  4 个 token
low     → [low]  1 个 token
预算 70 token：保留 4 条，丢弃最早的 2 条，实际占用 68
保留的角色: system → user → assistant → user
```

## 自测题（先作答，再点开答案）

### 1. 先作答

模型上下文窗口 8K，输入已经用了 7.5K Token，max_tokens 设成 2000，会怎样？

- A. 正常输出 2000 Token
- B. 报错或输出被截断在约 500 Token
- C. 自动扩容到 10K

<details><summary>答案与解析</summary>

**正确答案：B**。窗口是输入 + 输出的总和，只剩约 500 Token 的输出空间。max_tokens 是"本次最多生成多少 Token"（第 86 天细讲），超出窗口时有的厂商直接报错、有的截断输出，以文档为准。

</details>

### 2. 先作答

同样一句意思，用中文和英文写，Token 数一般？

- A. 完全一样
- B. 不一样，取决于模型的词表
- C. Token 只和字节数有关

<details><summary>答案与解析</summary>

**正确答案：B**。词表里英文常见词往往是整词；按今天的经验值，老一些的词表里中文一个字可能是 1～2 个 Token，同义中文通常更多，但近年国产模型对中文做了优化，可能反过来。所以只能说取决于词表。

</details>

### 3. 先作答

为什么大模型的回答是"一个字一个字"出来的？

- A. 前端故意做的动画
- B. 自回归生成：每次只预测下一个 Token，拼回去再预测
- C. 网络太慢

<details><summary>答案与解析</summary>

**正确答案：B**。流式输出只是把每步生成的 Token 立即推给前端。

</details>

### 4. 先作答

KV Cache 缓存的是什么？

- A. 用户的历史问题
- B. 前面 Token 在每层注意力里算出的 Key 和 Value
- C. Redis 里的回答

<details><summary>答案与解析</summary>

**正确答案：B**。生成新 Token 时复用之前的 K、V，只算新 Token 自己的，速度大幅提升，代价是显存。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Token 是什么？怎么来的？</summary>

词表里的最小单位，BPE 从字符开始不断合并高频相邻片段得到；计费和窗口都按它算。

</details>

<details><summary>2. 自注意力一句话？</summary>

每个 Token 用自己的 Q 和所有 Token 的 K 算相关度，按权重加权汇总它们的 V。

</details>

<details><summary>3. 上下文超长怎么处理？</summary>

保留 system + 最近几轮，早期对话做摘要或存向量库检索；关键信息放开头或结尾。

</details>

## 动手任务

改造 `tokens.mjs` 的 `fitWindow`：被丢弃的早期消息不要直接扔掉，而是拼成一条 `{ role: "system", content: "之前的对话摘要：..." }`（摘要内容先用"取每条消息前 10 个字"模拟），插在 system 后面，并保证总预算不超。打印最终的角色序列和占用 Token。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我是前端转 AI 应用开发，今天学了 Token、Transformer 和上下文窗口。请你用面试官的口吻问我 4 个问题，难度逐步加深（从"Token 怎么计费"到"为什么注意力是平方复杂度、KV Cache 解决什么"）。一次只问一个，我答完你点评并补充我漏掉的点。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 92 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day091](../Day091/README.md) ｜ [总目录](../INDEX.md) ｜ [Day093 →](../Day093/README.md)
