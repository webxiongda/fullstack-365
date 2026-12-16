# Fullstack 365 产品化计划（2026-12-09）

目标：学习站从"每天学 1 小时"升级为"拿 offer 的完整产品"。双线并行：工作日学 Java/后端/面试，项目日用 TS 先做 AI 项目，第 12 周上线后开始投 AI 应用 / 大前端岗，之后把后端迁到 Java 冲高级全栈。

| # | 步骤 | 验证方式 | 状态 |
|---|------|---------|------|
| 1 | 重排 365 天路线：每周 5 天课 + 1 项目日 + 1 复盘/模拟面试日 | 脚本校验 52 周 × 7 天 + D365，编号连续 | ✅ |
| 2 | 项目页：52 个周里程碑，含验收标准、GitHub 链接、AI review | 浏览器：提交链接、改状态、刷新后仍在 | ✅ |
| 3 | 算法页：LeetCode Hot 100，每天 1 题，按结果安排重做 | 脚本校验 100 题唯一、链接 200；浏览器：记录结果后进入重做队列 | ✅ |
| 4 | 模拟面试页：AI 连环追问 + 评分 + 历史；未配置 AI 时可复制提示词 | 本地 mock 大模型跑通流式对话和评分解析 | ✅ |
| 5 | 求职页：投递看板 + 面试复盘一键加复习卡 | 浏览器：新增、改阶段、删除 | ✅ |
| 6 | 服务端 AI 代理：口令校验、限流、流式透传，密钥只放服务器 .env | node 测试：无口令 401、超长 413、mock 上游流式透传 | ✅ |
| 7 | 第 6 天改为项目日 M1，第 7 天加模拟面试；大图同步更新 | 代码对 mock SSE 实际运行 | ✅ |
| 8 | 部署 + 线上验证 | 外网 curl + 浏览器 | ✅ |

## 待用户决定
- 大模型 API Key：放到服务器 `/www/wwwroot/fullstack365-data/.env`（见 README），不配置时 AI 功能退化为"复制提示词"。

## 第二轮：365 天课程全量生成 + 自测优化（2026-12-09）

| # | 步骤 | 验证方式 | 状态 |
|---|------|---------|------|
| 1 | 写生成规范和校验器，26 个子任务并行生成第 11～365 天 | `node tests/validate-days.js` 全量两轮通过，309 段代码实际运行一致 | ✅ |
| 2 | 课程按需加载（首屏不再下载 4 MB） | 浏览器：打开第 11 天才加载 w02.js | ✅ |
| 3 | 选项固定打乱（原来 79% 的答案是 B） | 打乱后 A/B/C/D 分布 478/517/412/93，点正确选项判对 | ✅ |
| 4 | 第 1～10 天补"面试这样答" | 校验通过 | ✅ |
| 5 | 窄屏行内代码换行 | 390px 下 7 个原问题页无溢出 | ✅ |
| 6 | 部署前自动检查 + 并行分片上传 + API 重试 | 部署成功，服务器校验包 sha256 | ✅ |

## 第三轮：模拟学员闭卷测试 + 修复（2026-12-09）

| # | 步骤 | 验证方式 | 状态 |
|---|------|---------|------|
| 1 | 扩写第 2、3、5、7、8 天 | 审计：无少于 300 字的讲解 | ✅ |
| 2 | 15 名模拟学员闭卷答 1500 题，收集 643 条反馈 | 评分器反例：全选 A 得 35.7%，标准答案 100% | ✅ |
| 3 | 10 个修复任务逐条处理；270 天加"本课新名词"表 | 全量校验 309 段代码通过 | ✅ |
| 4 | 新学员重考 324 道问题题目 | 无疑问答对：0 → 280 道（86%） | ✅ |
| 5 | 答错自动进复习卡 + 学习效果页 | 浏览器：4 题 1 对 → 25%，不重复加卡 | ✅ |

## 第四轮：路线改为「AI 全栈基本盘 → AI Agent 开发」（2026-12-12）

依据：用户提供的职业方案（武汉、12 个月、Python + React + PostgreSQL + Agent Runtime + MCP + Multi-Agent，目标 30–40K）。
定位：前 16 周打 AI 全栈基本盘（保底可投 AI 应用全栈），之后 36 周深挖 Agent，冲 AI Agent 开发 / 平台研发。
旧 Java 路线已备份为 git tag `v1-java-route`。

| # | 步骤 | 验证方式 | 状态 |
|---|------|---------|------|
| 1 | 备份旧路线 | `git tag -l` 有 `v1-java-route` | ✅ |
| 2 | 重写 `plan.js`：6 阶段、52 周 × 5 课、7 个里程碑，开始日期 2026-12-14（周一） | `node --test tests/data.test.js` | ✅ |
| 3 | 重写 `project.js`：YokeAgent（W1–36）+ YokeDev（W37–44）+ 面试反馈打磨（W45–52） | 同上，52 个里程碑、每个 ≥ 3 条验收 | ✅ |
| 4 | 更新面试题型 / 目标公司、学习方法页、站内提示词、学习目标、README；旧进度自动归档 | 浏览器：旧进度不串到新课程 | ✅ |
| 5 | 校验器支持 Python 3.12 实际运行；按阶段生成课程，未生成的天走"AI 讲这一课" | 反例：故意改错 output，校验报错 | ✅ |
| 6 | 生成第 1～8 周（第 1～56 天）Python 后端课程，4 个子任务并行 | `node tests/validate-days.js` 全过 | ✅ |
| 7 | 全量测试 + 浏览器自测 + 推送 GitHub | 测试输出、截图 | ✅ |
| 8 | 部署 ECS（需用户确认） | 外网 curl | ✅ |

后续：每个阶段开始前一周生成下一阶段课程（第 8 周生成第 9～16 周，以此类推）。

## 第五轮：补齐第 57～365 天课程 + 自测 + 部署（2026-12-12）

用户要求：所有任务完成、自测好用后部署到阿里云。

| # | 步骤 | 验证方式 | 状态 |
|---|------|---------|------|
| 1 | SPEC 补充第 9 周以后的规则：固定库版本、假模型、不联网、非技术日写法 | - | ✅ |
| 2 | 22 个子任务分 3 批生成 w10～w52（第 57～365 天） | 每批 `node tests/validate-days.js --from A --to B` | ✅ |
| 3 | 全量校验（实际运行全部代码）+ 测试 + 审计 + 全局自测 | 退出码 0 | ✅ |
| 4 | 浏览器自测：365 天全部打开、窄屏、做题、完成、复习、面试、求职、同步 | ego-browser | ✅ |
| 5 | 文案改为"365 天课程全部完成"，推送 GitHub | ls-remote 与 HEAD 一致 | ✅ |
| 6 | `bash deploy.sh` 部署 ECS + 外网验证 | curl 线上页面和课程文件 | ✅ |

## 第六轮：VS Code 练习区 + 学习前全量自测（2026-12-12）

| # | 步骤 | 验证方式 | 状态 |
|---|------|---------|------|
| 1 | `practice/day.js`：建练习文件、check 比对真实输出、answer、next、status | `node --test tests/practice.test.js`（含反例） | ✅ |
| 2 | `practice/pyproject.toml` 固定全部课程依赖，VS Code 设置指向 `.venv` | `uv lock` / `uv sync` 成功 | ✅ |
| 3 | 313 天参考代码走练习路径全部 check 通过；修复第 25 天取消顺序不确定 | 全量校验连跑 3 次全过 | ✅ |
| 4 | 课程页加"在 VS Code 里敲一遍"命令框 | 线上 365 天 × 两种宽度全部渲染、无溢出 | ✅ |
| 5 | 部署 + 推送 | 线上 app.js 含新代码，ls-remote 一致 | ✅ |

## 第七轮：整体优化 + 部署（2026-12-12）

用户要求：自己找优化点直接做，做完部署阿里云。基线：19 个测试全过、365 天结构校验通过。

| # | 问题（已复现） | 优化 | 验证方式 | 状态 |
|---|---|---|---|---|
| 1 | 答一道猜输出题整页重绘：详细讲解收起、已揭晓的输出重新模糊、页面跳走 761px | 只局部更新这道题和进度数字 | 浏览器：答题前后 details 仍展开、输出仍可见、题目位置不变 | ✅ |
| 2 | 路线改版后 `VISUALS.hour` / `VISUALS.plan` 丢失，今天页、计划页大图是空的 | 按新路线重写，计划页大图由 PLAN / PROJECT 数据生成 | data.test 新增：两张图存在且只用已定义的 CSS 类（反例：旧文件测试失败）；浏览器量 1280 / 390 宽度下的尺寸和溢出（屏幕锁定，截图不可用） | ✅ |
| 3 | 同步是整份覆盖：旧设备一保存就覆盖新进度；"开启同步"点取消会覆盖服务器 | 服务器版本号 + 409 冲突 + 客户端逐字段合并后重试；开启同步时自动合并 | state.test（合并不丢任一边进度，含反例）+ server.test（409）+ 浏览器两个源模拟两台设备 | ✅ |
| 4 | 并发写同一个临时文件可能写坏；没有备份；任意口令都能建文件 | 同步临界区 + 唯一临时文件；每天一份快照（保留 7 份）；最多 20 个同步口令 | server.test：并发只有一个成功、快照生成、超额 507、超大 413 | ✅ |
| 5 | 静态资源每次都要回源校验；无安全响应头 | 发布时给资源加 `?v=哈希`，带版本的长期缓存、首页 no-cache；CSP 等安全头（开发服务器同一份） | release.test；部署后 curl 看响应头；浏览器无 CSP 报错 | ✅ |
| 6 | 部署：`nginx -t` 失败不会中止且坏配置留在磁盘；每次全量上传约 5MB | 先测配置再切换，失败自动恢复；只传变化文件，服务器按清单全量校验 sha256；健康检查失败自动回滚；`--rollback` | tests/deploy.test.js 用假 nginx / pm2 跑 6 个场景（含 5 个反例）；实际部署见第 10 步 | ✅ |
| 7 | 手机端 10 个导航只露出 4 个，"复习"角标看不到 | 当前页自动滚到可见 + 右侧渐隐提示 | 浏览器 390px 宽度逐页检查 | ✅ |
| 8 | 小问题：favicon 404、原生控件是浅色、项目阶段 4+2 排布、计划页"蓝色是课程日"但格子不是蓝色 | 补齐 | 浏览器量尺寸：项目阶段 1280 宽 3 列 2 行、390 宽 2 列 3 行；课程日格子蓝色 | ✅ |
| 9 | 只有 `npm run dev` | 加 `test` / `check` / `deploy` / `rollback`，更新 README | 命令实际运行 | ✅ |
| 10 | 部署 + 外网核对 + 回滚演练 | `npm run deploy`，再 `--rollback` 两次 | 外网 curl：首页与发布包一致、缓存头、安全头 | ✅ |

自测记录：`npm run check` 49 个测试全过（原来 19 个）；`npm run validate` 313 段代码实际运行一致；
浏览器（ego-browser）：答题后详细讲解保持展开、输出保持揭晓、题目位置偏移 0px；两个源模拟两台设备，旧设备上传 PUT 409 → 合并 → PUT 200，
两边进度都在，删掉的投递不回来；"开启同步"点取消服务器和本地都不变；390px 宽度 10 个页面当前导航都可见，无横向溢出，无 CSP 报错；导出下载、坏 JSON 导入不崩溃。
部署记录：首次部署 41 个文件里 9 个有变化，变更包 128KB、15 个分片（原来每次全量上传）；线上首页和本地发布包逐字节一致，
带版本号的资源 `immutable` 长期缓存、首页 `no-cache`，5 个安全响应头和 `web/security-headers.json` 一致，server.js / 清单 / nginx.conf / SPEC.md 外网 404；
`--rollback` 切回优化前版本、再切回新版本都通过外网核对；之后无改动重部署只传 1 个分片。线上浏览器只读检查：按需加载带 ?v=，无 CSP 报错、无脚本错误。

## 第八轮：机制动画学习子系统（2026-12-13）

用户要求：以学习效率为主，从动画维度优化；授权我直接决策并实施。
定位：不做"365 天 × 手动动画"（成本高、被动观看还容易造成会了的错觉），做一个可持续扩展的机制动画子系统：
**步骤化动画（可前进/后退/自动播放）+ 关键步骤先预测 + 看完复述进间隔重复**。

| # | 步骤 | 验证方式 | 状态 |
|---|------|---------|------|
| 1 | 新增 `web/anim.js` 播放器：单步/自动/速度/键盘、FLIP 元素位移、减少动态效果适配、预测闸门、复述卡 | `node --check`；浏览器实测播放、回退、预测答错、键盘、reduced-motion | ✅ |
| 2 | 新增 `web/data/anims.js`：10 个核心机制动画（生成器、装饰器、事件循环、Semaphore、FastAPI 请求、JWT、Tool Calling、Agent Loop、Checkpoint、RAG） | `node --test tests/anim.test.js`：id/天数唯一、步骤完整、HTML 闭合、data-k 唯一、预测选项合法、反例 | ✅ |
| 3 | 课程页接入：有关联动画的天在"一张图看懂"上方先播动画；动画结束/预测答错写入复习卡 | 浏览器第 10/23/65/185 天：播放、答题、进复习卡、刷新后已看状态还在 | ✅ |
| 4 | 新增"动画"页 + 导航：按阶段分组、已看进度、单独播放页；今天页有当天动画入口 | 浏览器 1280 / 390：列表、播放、导航可见、无横向溢出 | ✅ |
| 5 | 学习闭环：`state.anim` 多设备合并、效果页显示已看数、方法页补"分段动画 + 先猜后看"依据 | state.test 新增合并用例；浏览器效果页数字、method 文案 | ✅ |
| 6 | 文档与扩展规范：README、`web/data/anim/SPEC.md`（后续阶段照模板补） | 文档链接可点、模板能被测试识别 | ✅ |
| 7 | 全量自测 + 推送 GitHub；部署阿里云待确认 | `npm test` / `npm run check` / 全局自测；ego-browser | ✅ 推送 / ⏳ 部署 |

自测记录（2026-12-13）：
- `npm test`：57 个测试全过（新增 anim.test 7 个、state 合并 1 个）。
- `npm run check`：结构校验 + 56 个测试 + 内容审计全过（HTML 结构问题 0）。
- `npm run validate`：313 段课程代码本次实际运行，输出全部一致。
- 全局规则自测：`python3 -m unittest discover -s ~/.agents/tests -v`，46 个通过（1 skipped）。
- ego-browser（Profile 1 独立 task space）：10 个动画逐个走完全部步骤、预测题、复述卡；
  第 10/11/23/26/32/43/65/89/115/185 天课程页动画在总结图之前；1280 / 390 宽度无横向溢出；
  键盘 ←/→、预测闸门、自动播放、reduced-motion（自动播放按钮禁用）、刷新后已看状态持久化、
  key 路由离开时自动播放被停止，均已实际验证。

## 第九轮：365 天本地文件夹 + 逐行练习（2026-12-13）

用户要求：把每天的学习列成 Day1～Day365，每个文件夹自身带例子，方便一行一行敲，预备工作全部做好，直接打开就能快速掌握。

| # | 步骤 | 验证方式 | 状态 |
|---|------|---------|------|
| 1 | 新增 `scripts/lib/html2md.js`：课程 `theory` / `task` 的受限 HTML → Markdown，保护 `<pre>` 里的 `<2`、表格、列表、实体 | `node --test tests/study-days.test.js`：pre / 表格 / 列表 / `<T>` 反例 | ✅ |
| 2 | 新增 `scripts/build-study-days.js`：从 `web/data` 生成 365 个 `study-days/DayNNN/`，每天 README + example + 空白练习 + expected；项目日附里程碑，复盘日说明无代码 | 生成 365 天；`--check` 和课程数据一致 | ✅ |
| 3 | 新增 `study-days/day.js`：打开、check 逐行比对、answer、next、status；进度单独存 `.progress.json` | CLI 正例 / 反例 / 空文件 / 无代码日 / status | ✅ |
| 4 | 新增 `study-days/INDEX.md`：365 天按阶段 / 周排好，带本地勾选框和 README 链接 | 365 行、链接全部存在 | ✅ |
| 5 | 接入文档与命令：根 README、practice README、`npm run build:study` / `study` / `check:study` | 命令实际运行 | ✅ |
| 6 | 全量自测：365 天结构、313 天代码与真实输出、CLI、HTML 转换、生成物无漂移 | `node --test tests/study-days.test.js`；`npm test`；`npm run validate` | ✅ |

自测记录（2026-12-13）：
- `node --test tests/study-days.test.js`：9 个通过（365 天结构、313 天 example/expected 与课程数据一致、52 天无代码、Markdown 转换、365 行索引、生成物 `--check`、CLI 正反例）。
- `npm test`：66 个测试通过。
- `npm run check`：365 天结构校验 + 66 个测试 + 内容审计通过（HTML 结构问题 0）。
- `npm run validate`：313 段课程代码本次实际运行，输出全部一致。
- 抽查生成后的文件夹：Day001、Day017（pydantic 依赖）、Day103（.mjs）、Day365 用 `study-days/day.js N check` 全部通过。
- 反例验证：手动改坏 Day001 的 `expected.txt` 后，结构测试和 `--check` 都按预期失败；恢复后重新通过。
- 全局规则自测：`python3 -m unittest discover -s ~/.agents/tests -v` 46 个中 45 个通过；唯一失败是 `test_06_effective_agents_use_max`（检查本机 OpenCode 全局 agent 配置，与本仓库改动无关）。

## 第十轮：365 天路线重构为「Java 全栈 × AI 应用研发」（2026-12-17）

依据：用户给出的 12 个月规划——Q1 Java 业务极速站稳、Q2 Java + AI 深度落地、Q3 Python 双栈 + AI 工程壁垒、Q4 大厂冲刺；结合 140 万用户 C 端业务、Taro 多端与 JSBridge 优势，目标腾讯等大厂资深全栈 / AI 应用研发。
路线：4 个季度阶段、52 周、365 天；旧路线备份为 git tag `v2-agent-route`，Java 旧路线为 `v1-java-route`。

| # | 步骤 | 验证方式 | 状态 |
|---|---|---|---|
| 1 | 备份当前路线：`git tag v2-agent-route` | `git tag -l` 有 v1/v2 | ✅ |
| 2 | 新建 `scripts/route-v3.js`：4 阶段、52 周主题与源语料映射、52 个项目里程碑（三场战役） | 节点加载 plan/project；阶段覆盖 52 周、里程碑 52 个 | ✅ |
| 3 | 新建 `scripts/route-v3-new-days.js`：21 天新课程（Q1 业务闭环 5 天、Java Agent 工程化 5 天、Hot 100 算法 10 天、JSBridge × AI 1 天） | 21 段新代码在 JDK 21 / Node 24 实际运行，输出一致 | ✅ |
| 4 | 新建 `scripts/build-route-v3.js`：从 v1（Java 全栈）和 v2（Python / LLM / Agent）两套已验证语料重组 365 天；项目日 / 复盘日 / 年度日自动生成 | `node tests/validate-days.js` 全过：259 段代码实际运行一致 | ✅ |
| 5 | 更新计划页与路线文案：`visuals.js`、`interview.js`、`method.js`、`app.js`（新 ROUTE 归档旧进度）、`index.html`、`README.md` | `node --test tests/data.test.js`；浏览器首页 / 计划 / 面试 / 项目 | ✅ |
| 6 | 更新测试：路线断言（Java + Python + Agent 都在计划）、面试类型含 Java、study-days / practice 测试适配多语言（py / java / mjs） | `npm test` 全过 | ✅ |
| 7 | 重建本地文件夹与索引：`node scripts/build-study-days.js --force-practice`、`node scripts/build-index.js` | `--check` 通过；365 个 Day 文件夹、无代码日清理旧文件 | ✅ |
| 8 | 内容审计：HTML 结构、AI 腔、讲解篇幅、知识流程图 ≥2 节 | `node tests/audit-content.js` + `node --test tests/flow.test.js` | ✅ |
| 9 | 浏览器自测：365 天按需加载、首页、计划、项目、面试、算法、复习、窄屏 | ego-browser 1280 / 390 宽度，无横向溢出 | ✅ |
| 10 | 部署 ECS + 外网核对 | `npm run deploy`（45 个文件、168 个分片）→ 外网核对通过；curl 首页标题为新路线 | ✅ |

## 第十轮：365 天路线重构为「Java 全栈 × AI 应用研发」（2026-12-17）

依据：用户给出的 12 个月规划——Q1 Java 业务极速站稳、Q2 Java + AI 深度落地、Q3 Python 双栈 + AI 工程壁垒、Q4 大厂冲刺；结合 140 万用户 C 端业务、Taro 多端与 JSBridge 优势，目标腾讯等大厂资深全栈 / AI 应用研发。
路线：4 个季度阶段、52 周、365 天；旧路线备份为 git tag `v2-agent-route`，Java 旧路线为 `v1-java-route`。

| # | 步骤 | 验证方式 | 状态 |
|---|---|---|---|
| 1 | 备份当前路线：`git tag v2-agent-route` | `git tag -l` 有 v1/v2 | ✅ |
| 2 | 新建 `scripts/route-v3.js`：4 阶段、52 周主题与源语料映射、52 个项目里程碑（三场战役） | 节点加载 plan/project；阶段覆盖 52 周、里程碑 52 个 | ✅ |
| 3 | 新建 `scripts/route-v3-new-days.js`：21 天新课程（Q1 业务闭环 5 天、Java Agent 工程化 5 天、Hot 100 算法 10 天、JSBridge × AI 1 天） | 21 段新代码在 JDK 21 / Node 24 实际运行，输出一致 | ✅ |
| 4 | 新建 `scripts/build-route-v3.js`：从 v1（Java 全栈）和 v2（Python / LLM / Agent）两套已验证语料重组 365 天；项目日 / 复盘日 / 年度日自动生成 | `node tests/validate-days.js` 全过：259 段代码实际运行一致 | ✅ |
| 5 | 更新计划页与路线文案：`visuals.js`、`interview.js`、`method.js`、`app.js`（新 ROUTE 归档旧进度）、`index.html`、`README.md` | `node --test tests/data.test.js`；浏览器首页 / 计划 / 面试 / 项目 | ✅ |
| 6 | 更新测试：路线断言（Java + Python + Agent 都在计划）、面试类型含 Java、study-days / practice 测试适配多语言（py / java / mjs） | `npm test` 全过 | ✅ |
| 7 | 重建本地文件夹与索引：`node scripts/build-study-days.js --force-practice`、`node scripts/build-index.js` | `--check` 通过；365 个 Day 文件夹、无代码日清理旧文件 | ✅ |
| 8 | 内容审计：HTML 结构、AI 腔、讲解篇幅、知识流程图 ≥2 节 | `node tests/audit-content.js` + `node --test tests/flow.test.js` | ✅ |
| 9 | 浏览器自测：365 天按需加载、首页、计划、项目、面试、算法、复习、窄屏 | ego-browser 1280 / 390 宽度，无横向溢出 | ✅ |
| 10 | 部署 ECS + 外网核对 | `npm run deploy`（45 个文件、168 个分片）→ 外网核对通过；curl 首页标题为新路线 | ✅ |


自测记录（2026-12-17）：
- `npm run validate`：校验第 1～365 天，代码已验证 259 段（本次实际运行 259 段），✅ 全部通过；唯一提醒是第 82 天（分布锁课）无代码。
- `npm run check`：82 个测试全过；内容审计 HTML 结构问题 0，AI 腔用词 0，讲解平均 1534 字、最短 420 字（无少于 300 字的天）。
- `node scripts/build-study-days.js --check`：365 个 Day 文件夹与课程数据一致；`--force-practice` 重建后无代码日不再残留旧练习文件。
- 浏览器（ego-browser，Profile 1 独立 task space）：首页、Day1 / Day85 / Day264 / Day295、计划页（4 个阶段）、项目页（52 个里程碑）、面试页（Java 全栈）、算法页全部加载；1280 与 390 宽度均无横向溢出。
- 部署：`npm run deploy` 成功，外网 `http://47.93.15.207:8090/` 首页 200，标题为「Fullstack 365 · Java 全栈 × AI 应用研发」，发布包与线上首页一致（部署脚本自动核对）。
- 全局规则自测：`python3 -m unittest discover -s ~/.agents/tests -v` 共 46 项，3 项失败（test_agent_setup 的 config/agents 数量断言，1 skipped），均是本机 OpenCode 全局配置检查，与本仓库改动无关；其余 42 项通过。
