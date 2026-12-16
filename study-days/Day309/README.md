# Day 309 · 简历结构与关键词

> 第 45 周 · 简历与项目包装 ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-10-25（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：按大厂"高级全栈 / AI 应用岗"的筛选逻辑写出一页简历骨架，并用脚本算出简历对目标 JD 的关键词覆盖率

**为什么值得学**：简历要先过 HR 和系统的关键词筛选，再过面试官 30 秒扫读；8 年前端转全栈，定位写不清会被直接分到纯前端岗位池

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
- `node study-days/day.js 309`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 309 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 309 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 309 天：简历结构与关键词」，阶段目标：按大厂"高级全栈 / AI 应用岗"的筛选逻辑写出一页简历骨架，并用脚本算出简历对目标 JD 的关键词覆盖率。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 简历要过哪两关？
2. 关键词怎么写？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**结论**：简历是一份让面试官决定"要不要约你聊"的广告，不是工作日志。它要过两关：第一关是 HR 和招聘系统按 JD 的**硬技能关键词**筛选；第二关是面试官 30 秒扫读，只看**求职意向、最近一段经历、主线项目的第一行**。

| 模块 | 写什么 | 常见坑 |
| --- | --- | --- |
| ① 头部 | 姓名、电话、邮箱、GitHub、在线 Demo；求职意向写"高级全栈工程师（AI 应用方向）" | 写"前端开发"，被分到前端池 |
| ② 个人优势 | 3～4 行：年限 + 方向、技术栈分层（前端 / 后端 / AI）、一个最强亮点带数据 | "热爱学习、抗压能力强" |
| ③ 专业技能 | 按"精通 / 熟悉 / 了解"三档分组，用词和 JD 保持一致 | 平铺 30 个技术名词，看不出深浅 |
| ④ 工作经历 | 倒序，每段 2～4 条成果，动作 + 技术 + 结果 | 写成岗位职责说明书 |
| ⑤ 项目经历 | 主线项目放第一，约占 1/3 篇幅：一句背景、一句职责、3～5 条亮点 | 按时间罗列 8 个项目，每个一行 |
| ⑥ 教育背景 | 学校、专业、时间，一行 | 放在最前面占地方 |

8 年经验写 **1～2 页**。超过 2 页，面试官只会看第一页。

**关键词策略**：

- 收集 5～10 份目标岗位 JD，统计反复出现的硬技能词，比如 Java、Spring Boot、Redis、RAG、向量数据库、高并发。
- **用 JD 的原词**。JD 写"Spring Boot"，就别写"Spring 全家桶"。很多筛选系统不会把 Spring Boot 推断成 Java，所以要写成"Java（Spring Boot）"。示例代码里简历明明用了 Spring Boot，Java 还是被判缺失，就是这个原因。
- 关键词要出现在**项目描述**里，不能只堆在技能列表。面试官看到"熟悉 Redis"会去项目里找你用 Redis 解决了什么。
- **没做过的不写**。面试官会按简历逐行追问，一个答不上的词会拉低整份简历的可信度。

**改写前后对比**：

| 改写前 | 改写后 |
| --- | --- |
| 求职意向：前端开发工程师 | 求职意向：高级全栈工程师（AI 应用方向） |
| 熟悉 React、Vue、Java、Spring、MySQL、Redis、Kafka、Docker…… | 前端（精通）：React / TypeScript / React / Taro；后端（熟悉）：Java（Spring Boot）、MySQL、Redis；AI（熟悉）：RAG、向量检索、Prompt 工程 |
| 负责公司 AI 项目开发 | 独立设计并上线 YokeAgent（React / Taro + Spring Boot + pgvector），混合检索让命中率从 X% 提升到 Y% |

**简历模板**（X / Y 是占位，投递前必须换成你压测、埋点、评估集里的真实数字；测不出来的就先去测，不要编）：

```
polarBear | 电话 | 邮箱 | GitHub | 在线 Demo
求职意向：高级全栈工程师（AI 应用方向）

个人优势
- 8 年前端（React / TypeScript），近一年转全栈：Java / Spring Boot、MySQL、Redis、MQ
- 独立完成 YokeAgent从 0 到上线：RAG 混合检索、流式对话、多租户配额
- 一句最强亮点 + 数据：例如 P99 从 X 毫秒降到 Y 毫秒

专业技能（精通 / 熟悉 / 了解 三档）
工作经历（倒序，每段 2～4 条成果）
项目经历（主线项目第一）
教育背景
```

**前端类比**：关键词筛选很像 SEO，搜索引擎先按关键词召回，再按内容质量排序。关键词决定能不能被看到，内容决定能不能被约面。

**面试这样答：**被问"你到底是前端还是后端？"："我是 8 年前端出身、现在做全栈的工程师。前端是我的深度，React 和性能优化做过很多线上项目；过去一年我系统学了 Java 后端，用 Spring Boot、MySQL、Redis、MQ 把自己的 YokeAgent平台从 Node 迁到 Java 并做了高并发改造。我的优势是能一个人把 AI 应用从页面、接口到模型调用完整做出来，并且知道每一层的性能和成本在哪。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.mjs` | 完整参考代码，运行输出就是课程真实输出 |
| `jd-keywords.mjs` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 309        # 打开这一天
node study-days/day.js 309 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
node jd-keywords.mjs
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 3 | `const jd` |
| 7 | `const resume` |
| 11 | `const KEYWORDS` |
| 20 | `const hit` |
| 24 | `const lower` |
| 25 | `const inJd` |
| 26 | `const covered` |
| 27 | `const missing` |

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～5 行

```javascript
// 简历关键词覆盖率检查：JD 里的硬关键词，简历里出现了几个？缺哪些？
// 用法：把 JD 和简历文本贴进来，node jd-keywords.mjs
const jd = `岗位：高级全栈工程师（AI 应用方向）
要求：精通 React / TypeScript，熟悉 Node.js；掌握 Java、Spring Boot、MySQL、Redis；
有 RAG、向量数据库、Prompt 工程经验；了解 Kafka 或 RocketMQ；有性能优化和高并发经验优先。`
```

#### 第 2 段 · 原文件第 7～8 行

```javascript
const resume = `7 年前端，主导 AI 知识库问答平台：React + TypeScript 前端，Spring Boot + MySQL + Redis 后端；
实现 RAG 检索与引用溯源，向量库用 pgvector；首屏 LCP 从 X 秒降到 Y 秒。`
```

#### 第 3 段 · 原文件第 10～17 行

```javascript
// 关键词表：一个概念可能有多种写法（同义词），命中任意一个就算覆盖
const KEYWORDS = {
  React: ['react'], TypeScript: ['typescript', 'ts'], 'Node.js': ['node.js', 'node'],
  Java: ['java'], 'Spring Boot': ['spring boot', 'springboot'], MySQL: ['mysql'], Redis: ['redis'],
  RAG: ['rag', '检索增强'], 向量数据库: ['向量数据库', '向量库', 'pgvector', 'milvus'],
  Prompt: ['prompt', '提示词'], 消息队列: ['kafka', 'rocketmq', '消息队列', 'mq'],
  性能优化: ['性能优化', 'lcp', 'inp', '首屏'], 高并发: ['高并发', 'qps', '压测'],
}
```

#### 第 4 段 · 原文件第 19～22 行

```javascript
// 英文词按单词边界匹配，避免 "ts" 命中 "requests"；中文直接包含即可
const hit = (text, word) => /^[a-z.\s]+$/.test(word)
  ? new RegExp(`(^|[^a-z])${word.replace('.', '\\.')}([^a-z]|$)`).test(text)
  : text.includes(word)
```

#### 第 5 段 · 原文件第 24～27 行

```javascript
const lower = s => s.toLowerCase()
const inJd = Object.keys(KEYWORDS).filter(k => KEYWORDS[k].some(w => hit(lower(jd), w)))
const covered = inJd.filter(k => KEYWORDS[k].some(w => hit(lower(resume), w)))
const missing = inJd.filter(k => !covered.includes(k))
```

#### 第 6 段 · 原文件第 29～33 行

```javascript
console.log(`JD 关键词 ${inJd.length} 个，简历覆盖 ${covered.length} 个，覆盖率 ${Math.round((covered.length / inJd.length) * 100)}%`)
console.log('已覆盖：' + covered.join('、'))
console.log('缺失：' + missing.join('、'))
// 缺失项只有两种处理：真做过就补进项目描述；没做过就别写，面试会被追问
for (const k of missing) console.log(`- ${k}：做过就写进项目经历，没做过不要硬塞`)
```

### 参考输出（你的程序最后应该打印出这些）

```text
JD 关键词 13 个，简历覆盖 8 个，覆盖率 62%
已覆盖：React、TypeScript、Spring Boot、MySQL、Redis、RAG、向量数据库、性能优化
缺失：Node.js、Java、Prompt、消息队列、高并发
- Node.js：做过就写进项目经历，没做过不要硬塞
- Java：做过就写进项目经历，没做过不要硬塞
- Prompt：做过就写进项目经历，没做过不要硬塞
- 消息队列：做过就写进项目经历，没做过不要硬塞
- 高并发：做过就写进项目经历，没做过不要硬塞
```

## 自测题（先作答，再点开答案）

### 1. 先作答

JD 写"熟悉 Spring Boot"，你的技能栏应该怎么写？

- A. Spring 全家桶
- B. SSM 框架
- C. Java（Spring Boot）
- D. 后端开发

<details><summary>答案与解析</summary>

**正确答案：C**。用 JD 原词，同时把语言名写出来，筛选系统不会自动推断。

</details>

### 2. 先作答

技能栏写了只看过教程、没在项目里用过的 Kafka，最可能的后果是？

- A. 加分，显得技术面广
- B. 面试被追问细节答不上，整份简历的可信度下降
- C. 没有任何影响

<details><summary>答案与解析</summary>

**正确答案：B**。面试官会按简历逐行追问，没做过的不要写。

</details>

### 3. 先作答

示例脚本里简历写了 Spring Boot，为什么还输出"缺失：Java"？

- A. 脚本有 bug
- B. 关键词按原词匹配，Spring Boot 不会被推断成 Java
- C. Java 不重要

<details><summary>答案与解析</summary>

**正确答案：B**。这正是要演示的点：系统只认字面关键词，要写成"Java（Spring Boot）"。

</details>

### 4. 先作答

7 年经验投高级全栈，主线项目在简历里应该？

- A. 放在项目经历第一位，约占 1/3 篇幅
- B. 放在最后，按时间顺序
- C. 只在技能栏提一句

<details><summary>答案与解析</summary>

**正确答案：A**。主线项目是你转全栈的核心证据，要放在面试官 30 秒内会看到的位置。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 简历要过哪两关？</summary>

第一关 HR / 系统按 JD 关键词筛选；第二关面试官 30 秒扫读求职意向、最近经历和主线项目第一行。

</details>

<details><summary>2. 关键词怎么写？</summary>

用 JD 原词，写进项目描述而不只是技能栏；Spring Boot 要写成"Java（Spring Boot）"；没做过的不写。

</details>

## 动手任务

① 找 3 份目标岗位（腾讯 / 阿里 / 字节 / 百度的高级全栈或 AI 应用岗）JD，把示例代码里的 `jd` 换成它们、`KEYWORDS` 换成你统计出的高频词。② 把你现在的简历贴进 `resume`，跑出覆盖率。③ 按模板重写头部、个人优势、专业技能三块，存成 `resume/v3.md`。交付：改写后的三块内容 + 改写前后两次覆盖率。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我是 8 年前端转全栈，目标是大厂高级全栈 / AI 应用岗。下面是一份目标 JD 和我简历的头部、个人优势、技能栏（粘贴）。请你分别扮演 HR 和技术面试官，各用 30 秒扫读后告诉我：你会把我归到哪个岗位池、哪个词最加分、哪个词最减分、你最想追问哪一行。不要替我改写，只提问和点评。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 309 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day308](../Day308/README.md) ｜ [总目录](../INDEX.md) ｜ [Day310 →](../Day310/README.md)
