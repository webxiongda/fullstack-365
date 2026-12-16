# Day 330 · JD 分析与岗位匹配

> 第 48 周 · 投递与面试（一） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-11-15（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能把一份大厂 AI 应用 / 高级全栈 JD 拆成必须项、加分项和隐含要求，用打分小工具算出匹配度，决定马上投、改简历再投还是先补

**为什么值得学**：大厂同一岗位投一次被筛掉，半年内很难再投；投前对齐 JD，简历过筛率和面试“问到会的”概率都会明显提高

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
- `node study-days/day.js 330`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 330 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 330 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 330 天：JD 分析与岗位匹配」，阶段目标：能把一份大厂 AI 应用 / 高级全栈 JD 拆成必须项、加分项和隐含要求，用打分小工具算出匹配度，决定马上投、改简历再投还是先补。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 怎么拆一份 JD？
2. 什么时候不该投？
3. 关键词匹配有哪两个技术坑？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| P99 | 把请求耗时从快到慢排，第 99% 位置的耗时；只有最慢的 1% 比它慢，比平均值更能看出卡顿 |
| BFF | Backend For Frontend，专门给某个前端拼装接口的中间层，常用 Node 写 |
| owner 意识 | 把事情当成自己的：从需求、上线到出故障都管到底，不等人安排 |
| 后行断言 (?<!x) | 正则写法：要求当前位置“前面不是 x”，只检查不吃字符，和 (?!x) 方向相反 |

先说结论：**JD 不是用来“看看要求”的，是用来拆的**。拆成三样东西：必须项（不会就直接挂）、加分项（会了能加分，谈薪时也多一个议价筹码）、隐含要求（JD 没明写，但面试一定考）。

**一份 JD 的四个部分**

| 部分 | 读什么 | 面试怎么考 |
| --- | --- | --- |
| 岗位职责 | 你进去要做什么业务、在哪一层（应用 / 平台 / 基础架构） | 项目深挖：“你做过类似的吗” |
| 任职要求 | 必须项。出现“熟练 / 精通 / 深入理解”的词要重点准备原理 | 八股 + 原理追问 |
| 加分项 | 有就加分，没有不致命 | 聊天式提问，答得好直接升一档 |
| 隐含信号 | “从 0 到 1”“大规模”“推动跨团队” | 系统设计、行为面 |

**大厂两类岗位的能力模型**（把 JD 里的词归到这五层，看自己哪层薄）

| 层 | AI 应用岗常见词 | 高级全栈岗常见词 |
| --- | --- | --- |
| 语言与框架 | Python / TS / Java，Spring Boot | Java、TS、React / Vue、Node |
| 数据与中间件 | 向量数据库、Redis、MySQL | MySQL、Redis、Kafka / RocketMQ |
| AI 工程 | RAG、Agent、Prompt、评估、微调了解 | 大模型接入（加分项） |
| 系统设计 | 高并发推理网关、成本控制 | 高并发、高可用、微服务 |
| 软素质 | 快速试错、业务理解 | owner 意识、跨团队推进 |

**隐含要求怎么读**

- “负责从 0 到 1 搭建”：一定问架构选型和为什么这么选，准备一个“我放弃了某方案”的故事。
- “有大规模 C 端经验”：一定问数字，QPS、P99、日活，没有数字就是减分。
- “关注 AI 前沿”：会问最近看过什么论文 / 开源项目，以及你在项目里试过没有。
- “良好的沟通与推动能力”：行为面会问一次跨团队冲突。

**匹配打分规则**（今天的代码就是这套规则）：必须项每个 3 分，加分项每个 1 分；先做同义词归一（SpringBoot = spring boot，检索增强 = RAG）；英文词要按“整词”匹配，否则 java 会误命中 javascript。结论分三档：

| 条件 | 结论 |
| --- | --- |
| 缺必须项 ≥ 2 个 | C 先补再投（分数再高也不投） |
| 得分 ≥ 75% | A 马上投 |
| 60%～75% | B 改简历后投：把已有能力换成 JD 的说法、调顺序 |

前端类比：这就像给一个需求做“验收清单对照”，先把 PRD 拆成可勾选的条目，再一条条对自己的实现。

**两个常见坑**：一是为了命中关键词，在技能栏堆没用过的技术，面试一问就露；二是只投最想去的岗位，没有练手。顺序建议：先投 2～3 个匹配度 B 档的岗位练手，再投 A 档的目标岗。

**面试这样答：**（被问“你为什么觉得自己适合这个岗位”）“这个岗位要的是 RAG 和后端工程能力。我做过一个 YokeAgent项目，检索、缓存、模型网关都是我自己设计的，问答 P99 从 2300ms 降到 420ms。另外我有 8 年前端经验，能独立把前端交互、Node BFF 和 Java 服务串起来。JD 里提到的 Kafka 我项目里用的是 RocketMQ，两者的差别和选型理由我可以展开讲。”

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.mjs` | 完整参考代码，运行输出就是课程真实输出 |
| `jd-match.mjs` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 330        # 打开这一天
node study-days/day.js 330 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
node jd-match.mjs
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 2 | `const SYNONYMS` |
| 7 | `const word` |
| 8 | `const norm` |
| 14 | `const jd` |
| 19 | `const resume` |
| 22 | `function score` |
| 36 | `const r` |
| 44 | `const jd2` |
| 45 | `const r2` |

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～12 行

```javascript
// JD 关键词匹配打分：必须项权重 3、加分项权重 1，同义词归一后看简历覆盖了多少
const SYNONYMS = { // 同义词 → 标准词，JD 和简历写法不一样也能对上
  'springboot': 'spring boot', 'k8s': 'kubernetes', 'llm': '大模型',
  'retrieval-augmented': 'rag', '检索增强': 'rag', '向量库': '向量数据库', 'ts': 'typescript',
}
// 英文词两边不能紧挨字母：防止 ts 误伤 results、java 误命中 javascript
const word = k => new RegExp(`(?<![a-z])${k.replace(/[.+]/g, '\\$&')}(?![a-z])`, 'g')
const norm = s => {
  let t = s.toLowerCase()
  for (const [k, v] of Object.entries(SYNONYMS)) t = t.replace(word(k), v)
  return t
}
```

#### 第 2 段 · 原文件第 14～20 行

```javascript
const jd = {
  title: '字节 · AI 应用高级全栈',
  must: ['java', 'spring boot', 'mysql', 'redis', 'rag', '大模型', 'typescript'], // 任职要求
  plus: ['agent', '向量数据库', 'kafka', 'kubernetes', '性能优化', '高并发'], // 加分项
}
const resume = `7 年前端，2 年全栈，熟悉 JavaScript。TS + React，Java / SpringBoot 后端，MySQL、Redis 缓存。
主导 AI 知识库：检索增强问答、向量库选型、LLM 网关，问答 P99 从 2300ms 降到 420ms（性能优化）。`
```

#### 第 3 段 · 原文件第 22～34 行

```javascript
function score(jd, resume) {
  const text = norm(resume)
  const hit = k => word(norm(k)).test(text)
  const rows = [...jd.must.map(k => ({ k, w: 3, type: '必须' })), ...jd.plus.map(k => ({ k, w: 1, type: '加分' }))]
  const total = rows.reduce((s, r) => s + r.w, 0)
  const got = rows.filter(r => hit(r.k)).reduce((s, r) => s + r.w, 0)
  const missMust = rows.filter(r => r.type === '必须' && !hit(r.k)).map(r => r.k)
  const missPlus = rows.filter(r => r.type === '加分' && !hit(r.k)).map(r => r.k)
  const pct = Math.round((got / total) * 100)
  // 必须项缺 2 个以上：先补再投；否则按分数分档
  const level = missMust.length >= 2 ? 'C 先补再投' : pct >= 75 ? 'A 马上投' : pct >= 60 ? 'B 改简历后投' : 'C 先补再投'
  return { pct, got, total, missMust, missPlus, level }
}
```

#### 第 4 段 · 原文件第 36～41 行

```javascript
const r = score(jd, resume)
console.log(`岗位：${jd.title}`)
console.log(`得分：${r.got}/${r.total}（${r.pct}%）`)
console.log(`缺必须项：${r.missMust.join('、') || '无'}`)
console.log(`缺加分项：${r.missPlus.join('、') || '无'}`)
console.log(`结论：${r.level}`)
```

#### 第 5 段 · 原文件第 43～46 行

```javascript
// 第二份 JD：同一份简历，岗位换成偏基础架构的
const jd2 = { title: '阿里 · 后端基础架构', must: ['java', 'jvm', 'kafka', 'kubernetes', '高并发'], plus: ['go', 'mysql'] }
const r2 = score(jd2, resume)
console.log(`岗位：${jd2.title} → ${r2.pct}%，缺必须项 ${r2.missMust.length} 个，${r2.level}`)
```

### 参考输出（你的程序最后应该打印出这些）

```text
岗位：字节 · AI 应用高级全栈
得分：23/27（85%）
缺必须项：无
缺加分项：agent、kafka、kubernetes、高并发
结论：A 马上投
岗位：阿里 · 后端基础架构 → 24%，缺必须项 4 个，C 先补再投
```

## 自测题（先作答，再点开答案）

### 1. 先作答

关键词匹配用 text.includes("java")，简历里只写了“熟悉 JavaScript”。结果会？

- A. 不命中，没问题
- B. 误命中，把 JS 经验当成了 Java
- C. 程序报错

<details><summary>答案与解析</summary>

**正确答案：B**。"javascript" 包含子串 "java"。英文关键词要按整词匹配（前后不能紧挨字母），今天代码里的 word() 就是干这个的。

</details>

### 2. 先作答

某 JD 匹配度 82%，但缺了 2 个必须项（Kafka、Kubernetes）。最合理的做法？

- A. 分数高，马上投
- B. 先补这 2 项（至少能讲清原理和一个练手项目）再投
- C. 技能栏直接写上这 2 项
- D. 放弃这家公司

<details><summary>答案与解析</summary>

**正确答案：B**。必须项缺得多，简历可能过筛，但一面大概率挂，还会占掉半年的投递机会。

</details>

### 3. 先作答

JD 写“负责从 0 到 1 搭建 AI 平台”，面试最可能重点考什么？

- A. 手写快排
- B. 架构选型和取舍：为什么这么设计、放弃了什么方案
- C. 前端 CSS 细节
- D. 学历背景

<details><summary>答案与解析</summary>

**正确答案：B**。“从 0 到 1”是隐含信号，面试官要确认你能自己做技术决策。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 怎么拆一份 JD？</summary>

拆成必须项、加分项、隐含要求三类，再归到语言框架、数据中间件、AI 工程、系统设计、软素质五层能力，看哪层薄。

</details>

<details><summary>2. 什么时候不该投？</summary>

缺 2 个以上必须项时先补再投；同岗位半年内通常只能投一次，不要浪费。

</details>

<details><summary>3. 关键词匹配有哪两个技术坑？</summary>

同义词要归一（SpringBoot = spring boot）；英文词要整词匹配，防止 java 命中 javascript。

</details>

## 动手任务

① 从腾讯、阿里、字节、百度各找 1 份 AI 应用或高级全栈 JD，按必须项 / 加分项 / 隐含要求抄成表。② 把 `jd-match.mjs` 里的 `jd` 换成这 4 份、`resume` 换成你的简历文本，跑出 4 个分数和档位。③ A 档的投递，B 档的写下“简历要改哪两处”，C 档的写下“先补什么”。④ 每投一家就到“求职”页加一条记录（公司、岗位、JD 链接、投递日期）。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一位大厂技术招聘经理。我会贴一份目标 JD 和我的简历（脱敏）。请你：1) 先让我自己说出这份 JD 的 3 个必须项和 1 个隐含要求，再点评我拆得对不对 2) 指出简历里和 JD 对不上的地方，只说问题不帮我改写 3) 预测一面最可能问的 3 个问题，让我逐个先答，你再点评。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 330 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day329](../Day329/README.md) ｜ [总目录](../INDEX.md) ｜ [Day331 →](../Day331/README.md)
