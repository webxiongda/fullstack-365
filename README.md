# Fullstack 365 · Java 全栈 × AI 应用研发

一个给**高级前端 / 全栈**用的 365 天学习站：在 140 万用户 C 端业务里把 **Java 全栈**练到能独立交付，再用 **Spring AI + RAG + 可控 Agent** 做出真实上线的 AI 项目，最后补 **Python 双栈**，冲腾讯等大厂资深全栈 / AI 应用研发岗。

一年只打四场主战役：

| 季度 | 周 | 目标 |
|---|---|---|
| **Q1 · Java 业务极速站稳** | 1–13 | Spring Boot、MySQL、Redis、事务、并发、MQ、线上排障，能独立承接组内后端需求且不闯祸 |
| **Q2 · Java + AI 生产落地** | 14–26 | Spring AI、企业 RAG、模型网关、可控 Agent、多端流式；做出 1 个真实上线的 AI 项目，拿到准确率 / TTFT / 成本数据 |
| **Q3 · Python 双栈与 AI 工程壁垒** | 27–39 | FastAPI + LangGraph Sidecar、Evals、Trace、成本与延迟优化、Generative UI + JSBridge |
| **Q4 · 大厂冲刺与履历变现** | 40–52 | 高并发与系统设计、Hot 100、简历三场战役、模拟面试与投递 |

## 这个站有什么

- **365 天课程全部完成**：每天有"一张图看懂"、知识流程图、详细讲解、本课新名词、可运行代码、猜输出题、回忆卡、动手任务。
- **保姆级带学**：每天页面顶部有"照着做就行"的步骤、环境检查、复制即用命令、常见报错排查和完成标准；`study-days/` 的 README 同步生成，打开就能学。
- **Q2 全 Java 主线**：第 18～23、26 周从 Python 语料改写为 Java 版（JDK 21 单文件），第 24 周 LangGraph、第 25 周 Java Agent 工程化、第 159 天前端流式保留 .mjs；新代码在 build 时实际运行并回填输出。
- **259 段代码在 JDK 21 / Python 3.12 / Node 24 上实际运行过**，页面上的输出就是真实输出；依赖固定版本，不联网。
- **52 个项目里程碑**：每个项目日一个可验收交付物，围绕三场战役——140 万用户多端与 Java 业务治理、YokeAgent 生产级 AI 应用、大厂面试与作品包装。
- **每周 10～12 小时**：第 1～5 天课程日（1 小时），第 6 天项目日（3 小时），第 7 天复盘日（2 小时）；Hot 100 每周至少 3 道。
- 主线项目 **YokeAgent**：Java + Spring AI + Python FastAPI Sidecar + PostgreSQL/pgvector + LangGraph + MCP，覆盖流式多端、工具权限、断点续跑、人工审批、Trace、评测与成本。
- 间隔重复复习卡、LeetCode Hot 100 重做队列、AI 模拟面试、投递看板、学习效果统计。
- 旧路线备份：`v1-java-route`（Java 全栈旧版）、`v2-agent-route`（Python/Agent 版）；当前 v3 从两套已验证语料重组，并新增 55 天课程（Java Agent 工程化 / 算法 / JSBridge + Q2 Java AI 主线）。

在线体验：http://47.93.15.207:8090/（作者自己的部署，进度存在你的浏览器里）

## 本地运行

需要 Node 18+；课程代码需要 JDK 21、Python 3.12 和 [uv](https://docs.astral.sh/uv/)。

```bash
npm run dev
# 打开 http://localhost:3905/
```

进度默认保存在浏览器 localStorage；在"设置"页填写同步口令后，会保存到 `server.js` 所在服务器，多设备共享：

- 每份进度有版本号。旧设备上传时服务器返回 409，网页把两边合并（完成的天、答题、复习卡、算法、投递等取并集，删除的记录不会被带回来）后再上传，不会互相覆盖。合并规则在 `web/state.js`。
- 服务器每天第一次覆盖前在 `DATA_DIR/snapshots/` 留一份快照，每个口令保留 7 份。恢复：把快照复制回 `DATA_DIR/<口令哈希>.json`。
- 路线升级到 v3 时，旧课程 / 项目进度自动归档到 `state.archive`，不会串到新课程；算法、求职、面试记录保留。

## 365 天本地文件夹（每天自带例子）

网页负责看懂，`study-days/` 负责一行一行敲会。365 天每天一个文件夹，里面直接放好讲解、完整例子、空白练习文件和期望输出：

```bash
node study-days/day.js 25        # 打开 Day025：README + 练习文件
node study-days/day.js 25 check  # 跑你的代码，和课程真实输出逐行比对
node study-days/day.js 25 done   # 无代码的复盘日 / 项目日，做完标记完成
node study-days/day.js next      # 下一个还没完成的日子
node study-days/day.js status    # 总进度 + 各阶段进度
```

从 [study-days/README.md](study-days/README.md) 开始；365 天清单在 [study-days/INDEX.md](study-days/INDEX.md)。课程更新后运行 `node scripts/build-study-days.js` 重新生成，不会覆盖已经写过的练习文件。

## 飞书每日打卡（每天 11:00 推送）

365 天课程同步成飞书云文档（每天一篇），再用一张飞书多维表格当打卡表。推送由多维表格自动化在飞书云端执行，电脑关机也照常推送：

| 时间 | 推送 | 按钮 |
|---|---|---|
| 每天 11:00 | 📚 今日打卡卡片：日期、阶段、周主题、难度、预计时长、今日目标 | 打开今日学习文档 / ✅ 今日打卡 / 打开打卡表 |
| 每天 22:00 | ⏰ 未打卡提醒，只在当天「已打卡」没勾选时发送 | 同上 |

难度按周递进：第 1～4 周 ★ 入门，第 5～13 周 ★★ 基础，Q2 ★★★ 进阶，Q3 ★★★★ 高阶，Q4 ★★★★★ 冲刺。

```bash
npm run feishu -- setup       # 创建飞书文件夹 + 打卡表（已存在就跳过）
npm run feishu -- docs        # 生成 365 篇飞书文档并写入打卡表；中断后重跑会从断点继续
npm run feishu -- workflows   # 创建或更新 11:00 推送与 22:00 提醒，并启用
npm run feishu -- today       # 预览今天会推送什么（不联网）
npm run feishu -- status      # 看同步进度
```

需要已登录的 `lark-cli`（user 身份）。飞书资源 token 存在 `.feishu/state.json`，不进 Git；推送接收人默认是作者本人，换人时设置环境变量 `FEISHU_OPEN_ID`。课程改版后运行 `docs --force` 重建文档（打卡表里的「已打卡」和「打卡心得」不会被覆盖）。

## 在 VS Code 里练（旧版练习区）

`practice/` 是早期的按天建文件命令，仍然可用。详见 [practice/README.md](practice/README.md)。

```bash
cd practice && uv sync && cd ..   # 第一次：装好和课程同版本的库
node practice/day.js 25           # 建好第 25 天的练习文件并打开 VS Code
node practice/day.js 25 check     # 运行你的代码，和课程真实输出逐行比对
```

## 路线细节

| 季度 | 课程主线 | 项目主线 |
|---|---|---|
| Q1 | Java 语法 → 集合 / 异常 / Stream → Spring Boot → MySQL / MyBatis → Redis / 鉴权 → 并发 / MQ / 排障 → 业务闭环 | 在 140 万用户业务里独立交付 3 个后端需求、2 个量化优化，画全链路架构图 |
| Q2 | LLM 原理 → Spring AI → 企业 RAG → MCP / 工具权限 → 模型网关 → LangGraph → Java Agent 工程化 → AI 全栈上线 | YokeAgent Java 骨架、Spring AI、SSE 多端、RAG、Agent 工程化、真实业务 AI 微创新 |
| Q3 | Python 速通 → asyncio → FastAPI → PostgreSQL / Redis → 部署 → LangGraph 生产化 → 安全 / Trace / Evals → Generative UI / JSBridge → 成本优化 | Java 网关 + Python Sidecar 双栈、评测闭环、端侧工具、成本与延迟数据 |
| Q4 | 高并发 → 系统设计 → Hot 100 算法 → 简历 / 模拟面试 → 投递 | 三场战役包装、压测与容量评估、模拟面试 80 分、正式投递 |

每周节奏：第 1～5 天课程日（1 小时课，可选 1 道 Hot 100），第 6 天项目日（3 小时），第 7 天复盘日（2 小时，闭卷周测 + AI 模拟面试）。

## 主线项目

| 项目 | 内容 |
|---|---|
| **140 万用户业务** | 哈啰 C 端核心业务：Taro 多端合一、JSBridge、Java 全栈改造、缓存 / 事务 / 并发 / MQ / 稳定性治理 |
| **YokeAgent** | 生产级 AI 应用平台：Spring Boot + Spring AI + Python FastAPI Sidecar + PostgreSQL/pgvector + LangGraph + MCP；流式多端、工具权限、断点续跑、人工审批、Trace、评测与成本 |

技术栈：React + TypeScript + Taro、Java 21 + Spring Boot 3 + Spring AI、Python 3.12 + FastAPI、MySQL / PostgreSQL + pgvector、Redis、LangGraph、MCP、Langfuse / OpenTelemetry、Docker、GitHub Actions、阿里云 ECS。

## B 站配套课程

B 站收藏夹已重整为 3 个：01 Java 全栈、02 AI Agent、03 前端归档，共 184 个视频；365 天路线与收藏夹的对应关系见 [bilibili-courses.md](bilibili-courses.md)。

## 网站功能

| 页面 | 作用 |
|---|---|
| 今天 | 今日清单：课程、算法、复习卡、项目、模拟面试 |
| 课程 | 保姆级带学 + 一张图看懂 + 知识流程图（点节点展开）+ 可运行代码 + 猜输出 + 动手任务；大图可放大查看 |
| 计划 | 365 天总表 + 四季度大图 |
| 动画 | 机制动画库：按阶段分组、已看进度、单步播放 / 回退 / 自动播放；课程页当天有动画时置顶 |
| 算法 | Hot 100，按"独立做出 / 看提示 / 看题解"安排重做 |
| 项目 | 52 个里程碑：验收标准、仓库链接、AI Code Review |
| 面试 | AI 面试官连环追问 + 评分 + 薄弱点进复习卡（项目深挖、Java 全栈、Agent 架构、LLM 与 RAG、Python 后端、数据库与中间件、系统设计、前端深度、行为面） |
| 求职 | 投递看板，被问倒的题一键进复习卡 |
| 复习 | 间隔重复卡片（1 / 3 / 7 / 14 / 30 / 60 天）；做错的题自动变成复习卡 |
| 效果 | 题目正确率、复习留存率、错题巩固、各周正确率，给出该补哪里 |

## AI

站内 AI 默认关闭（不需要大模型 Key）。各页面提供可复制的提示词，粘贴到 Kiro、ChatGPT、DeepSeek 等工具里使用；模拟面试可以手动记录分数，薄弱点会自动变成复习卡。以后想开启，在服务器 `/www/wwwroot/fullstack365-data/.env` 配置 `LLM_API_KEY` 和 `AI_PASSCODE` 后 `pm2 restart fullstack365`。

## 开发

- 课程：放在 `web/data/days/wXX.js`（XX 是该文件最后一周，每个文件两周），网页打开某天时才按需下载。生成规范见 `web/data/days/SPEC.md`。
- 路线源数据：`scripts/route-v3.js`（52 周主题、52 个里程碑）、`scripts/route-v3-new-days.js` 与 `scripts/route-v3-q2-weeks-{a,b,c,d}.js`（55 天新课程）；`scripts/build-route-v3.js` 从 `v1-java-route` / `v2-agent-route` 两套语料重组 + 实际运行新代码回填输出，生成 `plan.js`、`project.js`、`days/wXX.js`。
- 其他数据：`data/plan.js` 365 天总表，`data/project.js` 项目里程碑，`data/algo.js` Hot 100，`data/interview.js` 面试提示词，`data/visuals.js` 今天页和计划页的大图；`server.js` 是同步接口，`state.js` 是进度结构、按条目时间戳的多设备合并；`flow.js` 是知识流程图。
- 365 天本地文件夹：`node scripts/build-study-days.js` 从课程数据生成 `study-days/`；`node --test tests/study-days.test.js` 校验结构和 CLI。
- 改了课程后：`npm run build:index` 重建索引。
- 检查：
  - `npm run check`：结构校验 + 全部测试 + 内容审计（提交前跑这个）。
  - `npm run validate`：校验 365 天结构，并实际运行全部 259 段代码（约 1 分钟）。
  - `npm test`：数据一致性、多设备合并、服务端接口、发布包、部署脚本、练习命令。
  - `node scripts/exam.js make` / `grade`：把课程生成闭卷考卷给模拟学员作答，再评分。
- 部署：先 `cp deploy.env.example deploy.env` 填写服务器信息，再 `npm run deploy`：
  - 先跑索引、结构校验、测试和审计，任何一项失败都不部署。
  - `scripts/release.js` 出发布包：首页引用的资源加 `?v=<内容哈希>`，Nginx 对带版本号的资源长期缓存、首页每次回源；统一加 CSP 等安全响应头（`web/security-headers.json`，本地开发服务器用同一份）。
  - 只上传和服务器不同的文件；服务器按 sha256 清单逐个校验完整版本后才切换，Nginx 配置测试不过不切换，切换后健康检查失败自动回滚。
  - `npm run rollback`：线上和上一个版本互换，再执行一次换回来。
- `dashboard.html` 和 `chapters/` 是第一版 Java 路线的内容，保留作参考。

## 许可

[MIT](LICENSE)
