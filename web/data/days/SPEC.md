# 课程内容生成规范（给内容生成子任务）

项目根目录：`/Users/polarbear/Desktop/GitHub项目/fullstack-365`
你只负责**一个文件** `web/data/days/wXX.js`（XX = 这个文件覆盖的最后一周，两位数）和分配给你的天数范围。**不要修改任何其他文件**（app.js、app.css、days.js、visuals.js、plan.js、project.js、tests/、index.js 等都不许动）。

课程按阶段生成：每个阶段开始前一周补齐该阶段的课程，没生成的天在网页上走"AI 讲这一课"。

## 1. 先读这些文件（必读）

| 文件 | 看什么 |
|---|---|
| `scripts/route-v3.js` | v3 路线源数据：4 个阶段（Q1 Java 站稳 → Q2 Java + AI → Q3 Python 双栈 → Q4 大厂冲刺）、52 周主题、源语料映射、52 个里程碑 |
| `scripts/build-route-v3.js` | 用 `v1-java-route` 和 `v2-agent-route` 两套语料 + `route-v3-new-days.js` 生成 `plan.js` / `project.js` / `days/wXX.js`；改路线优先改源数据再重跑 |
| `web/data/plan.js` | 阶段 `PHASES`、每周主题 `WEEKS`、每天的题目。第 n 天 = 第 ceil(n/7) 周；每周第 1～5 天是课程日，第 6 天项目日，第 7 天复盘日 |
| `web/data/project.js` | 每周项目日对应的里程碑 `M[周-1]`：标题、技术栈、交付物、验收标准、面试讲法 |
| `/tmp/fs365-samples/days.js` | **格式和质量样例**（旧路线的第 1～10 天，内容是 Java，只学它的结构、篇幅和写法，不要照抄内容）。第 6 天是项目日样例，第 7 天是复盘日样例 |
| `/tmp/fs365-samples/visuals.js` | **大图样例**，只能用里面出现过的类名 |
| `web/app.css` | 大图组件的样式（`.vis` 开头的部分） |

样例文件不存在时，用 `git show v1-java-route:web/data/days.js` 和 `git show v1-java-route:web/data/visuals.js` 读取。

## 2. 学员是谁

polarBear，8 年以上高级前端 / 全栈（React / TypeScript / Vue3 / Taro / Node），在哈啰 140 万用户 C 端核心业务做多端合一与 JSBridge，正在把 Java 后端补到能独立交付，并做 AI 应用落地。
路线（v3）：Q1 **Java 业务极速站稳**（第 1～13 周）→ Q2 **Java + AI 生产落地**（第 14～26 周）→ Q3 **Python 双栈与 AI 工程壁垒**（第 27～39 周）→ Q4 **大厂冲刺与履历变现**（第 40～52 周）。
目标：腾讯、阿里、字节等大厂的 **资深全栈 / AI 应用研发工程师**。
主线项目：**140 万用户 C 端业务**（多端合一、JSBridge、Java 全栈改造与高并发治理）+ **YokeAgent**（Spring AI / FastAPI Sidecar 生产级 AI 应用平台）。每天的内容尽量说明"这个知识在 140 万用户业务 / YokeAgent 里用在哪"。

- 讲解一律中文、用大白话，先结论后细节，多拿 **JS / TS / Node / 前端** 做对比（例如 JVM 对照 V8，Spring IoC 对照依赖注入容器，asyncio 对照 Event Loop，Pydantic 对照 zod，uv 对照 pnpm）。
- 不要 AI 腔（不要"赋能、抓手、深入探讨、让我们、助力"），不要排比堆砌。
- 内容要达到**社招高级岗面试的深度**，但表达要让小白看懂。

## 3. 文件格式

```js
// 第 A～B 天（第 X～Y 周）
Object.assign(window.DAYS, {
  1: { goal: '...', why: '...', theory: `...`, code: {...}, quiz: [...], recall: [...], task: '...', ai: '...' },
  // ...
});
Object.assign(window.VISUALS, {
  1: `...大图 HTML...`,
  // ...
});
```

文件必须通过 `node --check`。**theory / visuals 用模板字符串时，内容里不能出现反引号和 `${`**（需要时写成 `&#96;`、`&#36;{` 或换成中文引号）。Python 的 f-string 里的 `{}` 没问题，但 `${` 不行。代码 `src` 建议用脚本 `JSON.stringify` 生成，避免转义出错（见第 6 节）。

## 4. 每天的字段

| 字段 | 要求 |
|---|---|
| `goal` | 一句话：今天学完能做到什么 |
| `why` | 一句话：为什么重要（面试 / YokeAgent 里的用处） |
| `theory` | HTML，详细讲解。用 `<p> <ul><li> <table> <code> <pre> <b>`，约 1000～2000 字。课程日开头放"本课新名词"表（`<table class="terms">`，见样例），**最后必须有** `<p><b>面试这样答：</b>……</p>`（30 秒标准回答）。**每个知识小节用 `<h4>标题</h4>` 或 `<p><b>标题</b>` 开头**，网站会自动拆成知识流程图；`标准答案`、`追问链`、`30 秒答：` 这类行内标签不要单独成段做小标题 |
| `code` | 课程日必须有，项目日 / 复盘日可选。见第 5 节 |
| `quiz` | 课程日、项目日 ≥ 3 道；**复盘日 ≥ 5 道，覆盖本周 5 天的内容**。格式 `{ code, opts, ans, explain }`，`code` 是题干（可以是代码或问题），`ans` 是正确选项下标，选项不能重复。猜输出题的答案必须是你实际运行得到的 |
| `recall` | 2～3 张回忆卡 `[问题, 答案]`，答案一两句话，就是面试标准答案的浓缩 |
| `task` | HTML，今天的动手任务，20 分钟内能完成（项目日按 3 小时设计），说清楚交付什么 |
| `ai` | 一段给外部 AI 工具用的提示词：让 AI **提问、点评、给提示，不直接给答案** |

### 不同日子的写法
- **课程日**：按样例第 2～5、8～10 天的写法。
- **项目日**：照样例第 6 天的写法。`goal` 以"项目日 M<周>："开头。`theory` 写成**分步骤指南**（5～8 步，每步说清做什么、关键点、常见坑），可以放关键代码片段；`task` 结尾提醒"到'项目'页填仓库链接、勾验收标准"。必须和 `project.js` 里该周里程碑的交付物、验收标准一致。
- **复盘日**：照样例第 7 天的写法。`theory` 写复盘流程 + 本周知识地图；`quiz` 至少 5 道覆盖本周；`task` 写周复盘文档要求；`ai` 写一段针对本周主题的模拟面试提示词，并在 `theory` 里建议去"面试"页选哪种面试类型（项目深挖 / Agent 架构 / LLM 与 RAG / Python 后端 / 数据库与中间件 / 系统设计 / 前端深度 / 行为面）。

## 5. 代码与验证（最重要）

```js
// 纯标准库
code: { file: 'day03_comprehension.py', verified: true, src: '...', run: 'python day03_comprehension.py', output: '...真实输出...' }
// 需要第三方库：写 deps（必须固定版本），校验器用 uv run --with 安装后运行
code: { file: 'day17_pydantic.py', verified: true, deps: ['pydantic==2.x.y'], src: '...', run: 'uv run --with pydantic==2.x.y python day17_pydantic.py', output: '...' }
// 需要外部服务
code: { file: 'day40_redis_lock.py', verified: false, env: '需要本地 Redis 7', src: '...', run: '...', output: '...预期输出...' }
```

- 语言：Q1 / Q2 Java 主线用 **Java 21**（单文件 `java DayX.java` 直接跑，JDK 21）；Python 主线用 **Python 3.12**（`uv python find 3.12`）；前端 / 端侧用 `.ts` / `.mjs`（Node 24）。代码风格：Java 用 record / 小类 + 中文业务注释；Python 用类型注解、`snake_case`。
- `verified: true` 的条件：**单文件**，能直接运行，且你**已经实际运行过**，`output` 和真实输出**逐行一致**。校验器会重新运行并比对，不一致就报错。
- 第三方库（pydantic、fastapi、httpx、sqlalchemy、aiosqlite、pytest 等）用 `deps` 声明，**必须是 `包名==版本`**，版本写你实际运行时用的那个。统一用这些版本（2026-12-12 解析）：`pydantic==2.14.4` `fastapi==0.167.0` `httpx==0.29.0` `sqlalchemy==2.1.10` `aiosqlite==0.22.1` `pytest==9.2.0` `pyjwt==2.15.1` `alembic==1.20.1`。FastAPI 用 `fastapi.testclient.TestClient`（需要 `httpx`）在脚本里直接调用接口并打印结果；数据库用 SQLite（`sqlite3` 或 `aiosqlite`）代替 PostgreSQL 演示 ORM 和事务，真实 PostgreSQL 写法放 `theory` 的 `<pre>` 里。
- 第 9 周以后常用的库（同样 2026-12-12 解析，统一用这些版本）：`openai==3.66.0` `langgraph==1.3.2` `langgraph-checkpoint-sqlite==3.2.0` `langchain-core==1.9.4` `mcp==2.3.0` `numpy==2.5.5` `opentelemetry-sdk==1.46.1` `openai-agents==0.27.0` `rank-bm25==0.2.2` `jsonschema==4.26.0`。这些库的 API 变化快：**写代码前先在本机装上这个版本实际试，不要凭记忆写 API**，theory 里注明"以 X 版本为准"。
- **不能调用真实大模型、不能联网**。大模型相关的天用"假模型"：写一个按脚本返回固定回复 / 固定 tool_calls 的 FakeLLM 函数或类，或者在脚本里用 `http.server` 起一个本地的 OpenAI 兼容假服务（监听 127.0.0.1 随机端口，SSE 分块返回），再用 httpx / openai SDK 去调它。Embedding 用确定的假向量（例如按字符哈希生成的小维度向量，或手写的几维向量）。LangGraph、MCP（用 SDK 的内存传输 / 同进程 client-server）、OpenAI Agents SDK 都用真实库 + 假模型跑通，标 verified: true。
- 非技术的天（简历、谈薪、面试复盘、行为面等）可以没有 code，但 theory 要给可直接套用的模板 / 话术 / 表格，task 要具体到交付物；技术复盘类的天（如"面试复盘""薄弱点补强"）用"示例面试题 + 标准答案 + 追问链"的形式写，内容要和前面学过的 Java / 数据层 / LLM / Agent / Python 知识对得上。
- 输出必须**确定**：不要打印时间、耗时、随机数、`id()`、对象地址、`set` 的遍历顺序（先 `sorted`）、线程 / 协程交错顺序。并发示例用 `gather` / `join` 后只打印最终结果，或者用 `asyncio.sleep` 制造确定的先后顺序。不要依赖网络。
- 需要外部环境（PostgreSQL、Redis、Docker、Celery、真实大模型）时：
  - **优先用标准库写一个能运行的"原理模拟"**（例如：用 dict 模拟缓存穿透 / 击穿、用 `hmac` 手写 JWT 签名、令牌桶限流、用 asyncio.Queue 模拟任务队列和重试、模拟幂等键），标 `verified: true`；
  - 真实框架写法放进 `theory` 的 `<pre>` 里作为参考；
  - 实在只能用外部服务时，标 `verified: false` 并写清 `env`。
- 代码不超过 80 行。

## 6. 推荐工作流（每天）

1. 在 `/tmp/<你的范围>/dayN/` 写代码文件，用 `$(uv python find 3.12) file.py` 或 `uv run --no-project --python 3.12 --with 包==版本 python file.py` 运行，拿到真实输出。
2. 写一个 Node 脚本读取代码文件和输出，用 `JSON.stringify` 生成 `src` / `output` 字符串，拼进你的 `wXX.js`。
   **先在 /tmp 里生成整个文件，`node --check` 通过后再放进 `web/data/days/`**（先复制成同目录的 `.wXX.js.tmp`，再 `mv` 成 `wXX.js`）。其他子任务在并行写别的文件，半成品文件会让大家的校验都失败。
3. 每写完一周就跑一次校验：
   ```bash
   cd /Users/polarbear/Desktop/GitHub项目/fullstack-365
   node tests/validate-days.js --from A --to B
   ```

## 7. 大图（VISUALS）规则

每天一张，顺序固定：**一句话结论 `tldr` → 生活比喻 `meta` → 1～3 个图形块 → 名词小抄 `gloss`（最后）**。这张大图负责"一眼看懂"；知识点之间的先后关系由 `web/flow.js` 从 theory 的小节标题自动生成流程图，不用在 VISUALS 里重复画。

- 只能用样例里出现过的组件和类名：`tldr` `meta` `vt` `pipe`/`pn`/`ring`/`pa` `nest`/`nb`/`n1`/`n2`/`n3`/`nl` `pair`/`box`/`wrong`/`right` `duo`/`side`/`a`/`b`/`sr`/`ok`/`bad` `traps`/`trap` `cups`/`cup`/`cup-n` `mem`/`mrow`/`vars`/`var`/`ma`/`mo`/`pool`/`heap`/`zl`/`obj` `steps`/`st` `arr`/`al`/`z` `tree`/`tn`/`tk`/`top`/`shared` `gates`/`gt`/`g-in`/`g-chk`/`g-safe` `sock`/`sk-c`/`sk-p`/`sk`/`future` `rec`/`chips`/`lock` `tower`/`roof`/`fl`/`fl-l`/`fl-r`/`base` `wk`/`wd` `gloss`（以及样例里的 `tag` `say` `emo` `txt` 等子元素类名）。用了未定义的类名校验器会报错。
- 颜色用 `style="--c:#6c8cff"` 这类变量（样例里的色值：`#6c8cff #b18cff #f5b94a #3ecf8e #ff6b6b #ff7eb6 #8b91a5`）。
- 比喻卡 `meta .txt` 不超过 80 个汉字。
- **每天换着用不同的图形组件**，不要连续几天都是同一种图。
- 名词小抄 `gloss` 三列：人话 / 术语 / 前端类比（没有类比写 `-`）。
- 不许出现 `<script>`、事件属性、外链图片。

## 8. 完成条件

```bash
node tests/validate-days.js --from A --to B
```
输出 `✅ 全部通过` 且退出码为 0。提醒（⚠）可以有，但"课程日没有代码"要尽量避免。

完成后用 **5 行以内**汇报：文件路径、天数范围、已验证 / 未验证代码段数、校验结果、需要注意的地方。
