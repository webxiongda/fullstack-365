# Day 313 · 整理作品集与 GitHub

> 第 45 周 · 简历与项目包装 ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-10-29（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：把主线项目仓库整理成面试官 30 秒能看懂的作品集：README、在线 Demo、架构图、规范的提交记录，且没有任何密钥泄露

**为什么值得学**：大厂面试官会点开简历上的 GitHub 链接；仓库是你真的写过代码的直接证据，一个乱的仓库比没有更减分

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
- `node study-days/day.js 313`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 313 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 313 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 313 天：整理作品集与 GitHub」，阶段目标：把主线项目仓库整理成面试官 30 秒能看懂的作品集：README、在线 Demo、架构图、规范的提交记录，且没有任何密钥泄露。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 面试官 30 秒看仓库看什么？
2. 密钥泄露后的处理顺序？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| BFF | 专给前端用的一层接口聚合，React / Taro 的接口路由就能做 |
| pgvector | PostgreSQL 的向量扩展，在普通数据库里存向量、做相似度检索 |
| MQ | 见第 289 天：消息队列 |
| git filter-repo | 改写 Git 历史的工具，能把某个文件从所有历史提交里抹掉 |
| 强推 | git push --force：用本地改写后的历史覆盖远端，别人要重新拉 |
| CI 徽章 | README 上显示"构建通过 / 失败"的小图标，由 CI 自动更新 |

**结论**：面试官打开仓库只看 30 秒到 2 分钟，看的是 **README 首屏、在线 Demo、目录结构、最近的提交**。作品集的目标是让他在这段时间里确认三件事：项目真能跑、架构清楚、代码像工程师写的。

**README 结构**（从上到下，越重要越靠前）：

| 位置 | 内容 | 为什么 |
| --- | --- | --- |
| 首屏 | 项目名 + 一句话介绍 + 在线 Demo 链接 + 测试账号 + 一张动图 | 不往下滚也知道这是什么 |
| 功能 | 5～8 条核心功能，每条一行 | 快速判断复杂度 |
| 架构 | 一张架构图：React / Taro BFF → Spring Boot → MySQL / Redis / pgvector / MQ → 模型网关 | 和简历、面试讲法对上 |
| 快速开始 | 一条命令：`docker compose up -d` | 工程化是否合格 |
| 技术难点 | 3 条，每条链接到 docs 里的详细文章 | 面试会照着问，提前把答案放好 |
| 性能与评估 | 压测报告、Web Vitals 对比、评估集命中率 | 有数据才可信 |
| 其他 | Roadmap、License | 开源仓库的基本规范 |

**GitHub 主页**：

- 个人简介写定位："Full-stack Engineer · React / Java / AI Apps"，和简历求职意向一致。
- 置顶（Pinned）6 个仓库，主线项目放第一。学习仓库、Fork 的仓库不要置顶。
- 可以加一个 profile README，三四行介绍自己 + 主线项目链接。
- 提交信息规范（`feat:` `fix:` `refactor:`），有分支和 PR 记录更好。不用刻意刷绿格子。

**仓库卫生清单**：

- `.env` 在 `.gitignore` 里，`.env.example` 只放占位值。
- 没有 `node_modules`、`target`、`.DS_Store` 之类的生成文件。
- 有 CI（lint + test）并在 README 放状态徽章。
- 有 LICENSE 文件。

**密钥泄露怎么处理**：一旦把 API Key push 上去，按顺序做：① 立刻到厂商后台作废这个 Key；② 生成新 Key，只放环境变量；③ 用 `git filter-repo` 清理历史，再强推；④ 检查账单有没有异常调用。**只删文件不够**，历史提交里还在，公开仓库被扫到通常只需要几分钟。

**在线 Demo 的安全**：公开 Demo 会被人刷你的模型额度。要加测试账号、按 IP 限流、每日 Token 上限，超了直接返回友好提示。

**作品集的其他形式**：2～3 篇技术文章（把难点展开写）、一个 3 分钟演示视频、一份系统设计文档（明天的项目日就做它）。

示例代码给 README 做体检：检查 7 个必备区块，扫描常见密钥格式，发现后只提示有几处疑似密钥和怎么处理，**不打印密钥本身**。原因：终端输出和 CI 日志都会被保存、截图、分享，把密钥打印出来等于再泄露一次。

**面试这样答：**被问"介绍一下你 GitHub 上的这个项目"："这是我的 YokeAgent，README 首屏有在线 Demo 和测试账号。架构是 React / Taro 做 BFF，Spring Boot 做业务服务，MySQL 存业务数据，pgvector 存向量，Redis 做缓存和配额，MQ 做文档异步入库。一条 docker compose 命令就能本地跑起来。技术难点和压测报告都写在 docs 目录，您可以直接看混合检索那篇，里面有评估集的前后对比。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.mjs` | 完整参考代码，运行输出就是课程真实输出 |
| `readme-check.mjs` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 313        # 打开这一天
node study-days/day.js 313 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
node readme-check.mjs
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 3 | `const readme` |
| 17 | `const SECTIONS` |
| 27 | `const SECRETS` |
| 37 | `const leaks` |

### 分段参考（共 4 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～14 行

```javascript
// 作品集 README 体检：面试官打开仓库 30 秒内要看到什么？顺便扫一遍有没有泄露密钥
// 演示用的假密钥在运行时拼出来，源码里不出现完整的密钥格式
const readme = `# AI 知识库问答平台
在线 Demo：https://demo.example.com （测试账号见下方）
![对话页截图](docs/chat.png)
## 架构
![架构图](docs/arch.png)
## 快速开始
docker compose up -d
## 技术难点
1. 流式输出分包解析 2. 混合检索 + 重排 3. 多租户 Token 配额
## 配置
LLM_API_KEY=${'sk-' + 'demo'.repeat(5)}
`
```

#### 第 2 段 · 原文件第 16～27 行

```javascript
// 必备区块：[名称, 检查规则, 为什么需要]
const SECTIONS = [
  ['在线 Demo', /demo|在线体验/i, '面试官不会本地跑你的项目'],
  ['截图 / 动图', /!\[.*\]\(.*\.(png|gif|jpg)\)/, '没有 Demo 时，截图是第一印象'],
  ['架构图', /架构/, '一张图说明前端、BFF、Java 服务、数据库的关系'],
  ['快速开始', /快速开始|quick start/i, '一条命令能跑起来，说明工程化合格'],
  ['技术难点', /难点|亮点/, '和简历上的亮点对应，面试会照着问'],
  ['性能 / 评估数据', /压测|评估|QPS|P99|LCP|命中率/i, '有数据才可信'],
  ['License', /license|许可/i, '开源仓库的基本规范'],
]
// 常见密钥格式：OpenAI 风格 sk-、AWS AK、私钥头、明文 password
const SECRETS = [/sk-[A-Za-z0-9]{16,}/, /AKIA[0-9A-Z]{16}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /password\s*[:=]\s*\S+/i]
```

#### 第 3 段 · 原文件第 29～35 行

```javascript
let ok = 0
for (const [name, re, why] of SECTIONS) {
  const has = re.test(readme)
  if (has) ok++
  console.log(`${has ? '✓' : '✗'} ${name}${has ? '' : '：' + why}`)
}
console.log(`完整度 ${ok}/${SECTIONS.length}`)
```

#### 第 4 段 · 原文件第 37～42 行

```javascript
const leaks = SECRETS.filter(re => re.test(readme))
if (leaks.length) {
  // 只提示数量和处理办法，不打印密钥本身，避免在终端 / CI 日志里二次泄露
  console.log(`⚠ 发现 ${leaks.length} 处疑似密钥：立刻作废重发，并用 git filter-repo 清理历史`)
  console.log('README 里改成占位：LLM_API_KEY=<在 .env 里配置>')
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
✓ 在线 Demo
✓ 截图 / 动图
✓ 架构图
✓ 快速开始
✓ 技术难点
✗ 性能 / 评估数据：有数据才可信
✗ License：开源仓库的基本规范
完整度 5/7
⚠ 发现 1 处疑似密钥：立刻作废重发，并用 git filter-repo 清理历史
README 里改成占位：LLM_API_KEY=<在 .env 里配置>
```

## 自测题（先作答，再点开答案）

### 1. 先作答

你不小心把 API Key push 到了公开仓库，第一步应该？

- A. 删掉文件再提交一次
- B. 立刻到厂商后台作废这个 Key
- C. 把仓库设成私有就行
- D. 等有异常调用再说

<details><summary>答案与解析</summary>

**正确答案：B**。先止损。删文件不会清掉历史，设私有前可能已经被扫到。

</details>

### 2. 先作答

README 首屏最应该放什么？

- A. 完整的目录结构
- B. 一句话介绍 + 在线 Demo + 测试账号 + 动图
- C. 开发日志

<details><summary>答案与解析</summary>

**正确答案：B**。面试官不往下滚也要知道这是什么、能不能用。

</details>

### 3. 先作答

公开的在线 Demo 最大的风险是？

- A. 被人刷模型额度
- B. 页面太好看
- C. GitHub 不允许

<details><summary>答案与解析</summary>

**正确答案：A**。要加测试账号、限流和每日 Token 上限。

</details>

### 4. 先作答

示例代码发现疑似密钥时，为什么不把密钥打印出来？

- A. 打印太长
- B. 避免在终端日志、CI 日志里二次泄露
- C. 无法打印

<details><summary>答案与解析</summary>

**正确答案：B**。终端日志、CI 日志都会被保存和分享，只提示数量和处理办法更安全。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 面试官 30 秒看仓库看什么？</summary>

README 首屏（介绍、Demo、截图）、架构图、能否一条命令跑起来、提交记录是否规范。

</details>

<details><summary>2. 密钥泄露后的处理顺序？</summary>

先作废旧 Key，再生成新 Key 放环境变量，用 git filter-repo 清理历史并强推，最后查账单。

</details>

## 动手任务

① 把主线项目的 README 贴进示例代码的 `readme`，跑一遍，补齐缺失的区块。② 检查 `.gitignore`、`.env.example`，确认没有真实密钥。③ GitHub 主页置顶主线项目，简介改成和简历一致的定位。交付：更新后的 README 首屏截图 + 体检结果 7/7。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
这是我主线项目的 GitHub 仓库 README（粘贴）。请你扮演一位只有 1 分钟时间的大厂面试官：告诉我看完首屏你对这个项目的第一印象、你会点开哪个链接、哪里让你想关掉页面。然后问我 2 个你看完 README 后最想问的问题，一次一个。不要替我改 README。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 313 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day312](../Day312/README.md) ｜ [总目录](../INDEX.md) ｜ [Day314 →](../Day314/README.md)
