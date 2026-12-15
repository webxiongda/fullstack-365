# Fullstack 365 · AI 全栈到 AI Agent 开发训练营

一个给**前端 / 全栈工程师转 AI Agent 开发**用的 365 天学习站。前 16 周用 Python 打 AI 全栈基本盘，之后 36 周深挖 Agent，目标是武汉的 AI Agent 开发 / 平台研发岗。每天 1 小时课，每周一个项目里程碑和一次模拟面试。纯静态页面 + 一个零依赖的 Node 同步服务，没有构建步骤。

- 365 天课程全部完成：每天有"一张图看懂"大图、把讲解拆成知识点的知识流程图、详细讲解、本课新名词、可运行代码、猜输出题、回忆卡、动手任务
- 10 个机制动画：生成器暂停恢复、装饰器、事件循环、Semaphore、FastAPI 请求、JWT、Tool Calling、Agent Loop、断点续跑、RAG 等；默认单步播放，关键步骤先猜下一步，猜错和看完复述都会进复习卡
- 313 段代码在 Python 3.12 / Node 24 上实际运行过（大模型用本地假模型，不联网），页面上的输出就是真实输出；依赖都固定版本
- 52 个项目里程碑、6 个阶段；Agent 相关的库（LangGraph、MCP、OpenAI Agents SDK 等）更新快，每个阶段开始前建议重跑校验并按新版本更新课程
- 主线项目 YokeAgent + YokeDev；LeetCode Hot 100 按做题结果安排重做；间隔重复复习卡；学习效果统计

在线体验：http://47.93.15.207:8090/（作者自己的部署，进度存在你的浏览器里）

## 本地运行

需要 Node 18+；课程代码需要 Python 3.12 和 [uv](https://docs.astral.sh/uv/)。

```bash
npm run dev
# 打开 http://localhost:3905/
```

进度默认保存在浏览器 localStorage；在"设置"页填写同步口令后，会保存到 `server.js` 所在服务器，多设备共享：

- 每份进度有版本号。旧设备上传时服务器返回 409，网页把两边合并（完成的天、答题、复习卡、算法、投递等取并集，删除的记录不会被带回来）后再上传，不会互相覆盖。合并规则在 `web/state.js`。
- 服务器每天第一次覆盖前在 `DATA_DIR/snapshots/` 留一份快照，每个口令保留 7 份。恢复：把快照复制回 `DATA_DIR/<口令哈希>.json`。

## 365 天本地文件夹（每个 Day 自带例子）

网页负责看懂，`study-days/` 负责一行一行敲会。365 天每天一个文件夹，里面直接放好讲解、完整例子、空白练习文件和期望输出：

```bash
node study-days/day.js 25        # 打开 Day025：README + 练习文件
node study-days/day.js 25 check  # 跑你的代码，和课程真实输出逐行比对
node study-days/day.js 25 done   # 无代码的复盘日 / 项目日，做完标记完成
node study-days/day.js next      # 下一个还没完成的日子
node study-days/day.js status    # 总进度 + 各阶段进度
```

从 [study-days/README.md](study-days/README.md) 开始；365 天清单在 [study-days/INDEX.md](study-days/INDEX.md)。课程更新后运行 `node scripts/build-study-days.js` 重新生成，不会覆盖已经写过的练习文件。

## 在 VS Code 里练（旧版练习区）

`practice/` 是早期的按天建文件命令，仍然可用。详见 [practice/README.md](practice/README.md)。

```bash
cd practice && uv sync && cd ..   # 第一次：装好和课程同版本的库
node practice/day.js 25           # 建好第 25 天的练习文件并打开 VS Code
node practice/day.js 25 check     # 运行你的代码，和课程真实输出逐行比对
```

## 路线（2026-12-14 开始，每周约 10～12 小时）

| 阶段 | 周 | 结果 |
|---|---|---|
| P1 Python 后端基本盘 | 1–8 | FastAPI + PostgreSQL + Redis + 任务队列，YokeAgent 后端骨架上线 |
| P2 LLM 应用 × AI 全栈成型 | 9–16 | 流式对话、工具调用、模型网关、RAG 与评测；AI 全栈 v1 上线，保底可投 AI 应用全栈岗 |
| P3 Agent 核心 | 17–26 | Agent Loop、Tool Registry、MCP、LangGraph、Checkpoint、Memory、多 Agent；第 26 周先投 2～3 家拿反馈 |
| P4 Agent 工程化 | 27–36 | 断点续跑、调度限流、沙箱、Trace、评测回归、版本管理、成本、压测 |
| P5 YokeDev × 系统设计 × 包装 | 37–44 | AI 研发 Agent 端到端演示，Agent 平台系统设计，第 40 周正式投递 |
| P6 投递与面试 | 45–52 | 集中面试，按反馈补短板 |

| 每周 | 做什么 |
|---|---|
| 第 1～5 天 · 课程日 | 1 小时课，可选 1 道 Hot 100 算法（每周至少 3 道） |
| 第 6 天 · 项目日 | 3 小时，完成 YokeAgent 的一个里程碑 |
| 第 7 天 · 复盘日 | 2 小时，闭卷周测 + AI 模拟面试 |

## B 站配套课程

B 站收藏夹已重整为 3 个：01 Java 全栈、02 AI Agent、03 前端归档，共 184 个视频；Java 12 周快速落地 + AI 52 周路线见 [bilibili-courses.md](bilibili-courses.md)。

旧的 Java 全栈路线（2026-12-09 版）备份在 git tag `v1-java-route`。

## 主线项目

| 项目 | 内容 |
|---|---|
| YokeAgent | 企业级多 Agent 执行平台：Agent 管理、模型网关、Tool / MCP、LangGraph Runtime、Checkpoint 与人工审批、Memory、RAG 知识库、任务队列与断点续跑、权限与沙箱、Trace 与成本 |
| YokeDev | 跑在 YokeAgent 上的 AI 研发 Agent：需求分析 → 方案设计 → 编码 → 测试 → 修复 → Review → 人工审批合并 |

技术栈：React + TypeScript、Python 3.12 + FastAPI、PostgreSQL + pgvector、Redis、LangGraph、MCP、Langfuse / OpenTelemetry、Docker、GitHub Actions、阿里云 ECS。

## 网站功能

| 页面 | 作用 |
|---|---|
| 今天 | 今日清单：课程、算法、复习卡、项目、模拟面试 |
| 课程 | 一张图看懂 + 知识流程图（点节点展开）+ 可运行代码 + 猜输出 + 动手任务；大图可放大查看 |
| 计划 | 365 天总表 + 阶段大图 |
| 动画 | 机制动画库：按阶段分组、已看进度、单步播放 / 回退 / 自动播放；课程页当天有动画时置顶 |
| 算法 | Hot 100，按"独立做出 / 看提示 / 看题解"安排重做 |
| 项目 | 52 个里程碑：验收标准、仓库链接、AI Code Review |
| 面试 | AI 面试官连环追问 + 评分 + 薄弱点进复习卡（项目深挖、Agent 架构、LLM 与 RAG、Python 后端、数据库与中间件、系统设计、前端深度、行为面） |
| 求职 | 投递看板，被问倒的题一键进复习卡 |
| 复习 | 间隔重复卡片（1 / 3 / 7 / 14 / 30 / 60 天）；做错的题自动变成复习卡 |
| 效果 | 题目正确率、复习留存率、错题巩固、各周正确率，给出该补哪里 |

## AI

站内 AI 默认关闭（不需要大模型 Key）。各页面提供可复制的提示词，粘贴到 Kiro、ChatGPT、DeepSeek 等工具里使用；模拟面试可以手动记录分数，薄弱点会自动变成复习卡。以后想开启，在服务器 `/www/wwwroot/fullstack365-data/.env` 配置 `LLM_API_KEY` 和 `AI_PASSCODE` 后 `pm2 restart fullstack365`。

## 开发

- 课程：放在 `web/data/days/wXX.js`（XX 是该文件最后一周，每个文件两周），网页打开某天时才按需下载。生成规范见 `web/data/days/SPEC.md`。每天的大图会由 `web/flow.js` 自动拆成知识流程图：先扫节点，再按需展开讲解。
- 其他数据：`data/plan.js` 365 天总表，`data/project.js` 项目里程碑，`data/algo.js` Hot 100，`data/interview.js` 面试提示词，`data/visuals.js` 今天页和计划页的大图（计划页大图由 plan / project 数据生成）；`server.js` 是同步接口，`state.js` 是进度结构、按条目时间戳的多设备合并；`flow.js` 是知识流程图。
- 365 天本地文件夹：`node scripts/build-study-days.js` 从课程数据生成 `study-days/`（每天 README + example + practice + expected）；`node --test tests/study-days.test.js` 校验结构和 CLI。
- 改了课程后：`npm run build:index` 重建索引（`data/days/index.js` 只放课程文件哈希，`data/days/recall.js` 放全部回忆卡，浏览器按哈希长期缓存、回忆卡按需加载）。
- 检查：
  - `npm run check`：结构校验 + 全部测试 + 内容审计（提交前跑这个，约 10 秒）。
  - `npm run validate`：校验 365 天结构，并实际运行所有标记为已验证的代码（Python 代码用 uv 安装固定版本依赖，约 1 分钟）。
  - `npm test`：数据一致性、多设备合并、服务端接口、发布包、部署脚本、练习命令。
  - `node scripts/exam.js make` / `grade`：把课程生成闭卷考卷给模拟学员作答，再评分。
- 部署：先 `cp deploy.env.example deploy.env` 填写服务器信息，再 `npm run deploy`：
  - 先跑索引、结构校验、测试和审计，任何一项失败都不部署。
  - `scripts/release.js` 出发布包：首页引用的资源加 `?v=<内容哈希>`，Nginx 对带版本号的资源长期缓存、首页每次回源；统一加 CSP 等安全响应头（`web/security-headers.json`，本地开发服务器用同一份）；只放行首页和 js / css。
  - 只上传和服务器不同的文件；服务器按 sha256 清单逐个校验完整版本后才切换，Nginx 配置测试不过不切换，切换后健康检查失败自动回滚。服务器端脚本在 `scripts/remote/`，`tests/deploy.test.js` 用假的 nginx / pm2 在本地跑过。
  - `npm run rollback`：线上和上一个版本互换，再执行一次换回来。
- `dashboard.html` 和 `chapters/` 是第一版 Java 路线的内容，保留作参考。
