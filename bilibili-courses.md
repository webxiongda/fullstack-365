# B 站配套视频课学习计划（2026-12-14 → 2027-12-12）

> 配套路线：`learning-goal.md` 的 52 周 AI Agent 路线。
> 已收藏到 B 站账号 `__PolarBear`：**6 个阶段收藏夹，共 53 个视频**。
> 定位：**站内 365 天课是主线，B 站视频只负责「听不懂时有人讲、想跟敲时有人带」。**

---

## 一、收藏夹

| 收藏夹 | 周次 | 视频数 | 链接 |
|---|---|---:|---|
| 365天·P1 Python基础 | W1–W4 | 7 | [打开](https://space.bilibili.com/184111595/favlist?fid=48512172&ftype=create) |
| 365天·P1 后端与数据库 | W5–W8 | 9 | [打开](https://space.bilibili.com/184111595/favlist?fid=48392250&ftype=create) |
| 365天·P2 LLM应用 | W9–W16 | 9 | [打开](https://space.bilibili.com/184111595/favlist?fid=48302195&ftype=create) |
| 365天·P3 Agent核心 | W17–W26 | 11 | [打开](https://space.bilibili.com/184111595/favlist?fid=48302196&ftype=create) |
| 365天·P4 Agent工程化 | W27–W36 | 7 | [打开](https://space.bilibili.com/184111595/favlist?fid=49052032&ftype=create) |
| 365天·P5-P6 系统设计与面试 | W37–W52 | 10 | [打开](https://space.bilibili.com/184111595/favlist?fid=48752128&ftype=create) |

---

## 二、使用规则（先看这 5 条）

1. **只看当周列出的 P。** 表里写 `P1–P16` 就只看这 16 集，没写的先跳过；不需要从头刷完一门课。
2. **视频不占主线时间。** 周一到周五每天 1 小时站内课 + 20–30 分钟视频；周六 3 小时项目日；周日 2 小时闭卷复盘。
3. **看完立刻写。** 每看完一个知识点，在 `practice/` 或 YokeAgent 里写 10–30 行；写不出来再回看对应 P。
4. **同一时间只开一门系统课。** 李宏毅、斯坦福这类长课只做背景参考，不和当周主线抢时间。
5. **周日关掉视频。** 用站内闭卷周测 + AI 模拟面试检验；能讲出来才算学会，收藏不等于学会。

> 推荐节奏：`1.25–1.5 倍速` → 只看当周 P → 暂停跟敲 → 关掉视频自己写一遍 → 写不出来再回看。

---

## 三、52 周对照表

### P1 Python 后端基本盘（W1–W8）

| 周 | 站内主线 | B 站只看这些 | 项目里程碑 |
|---|---|---|---|
| W1（12/14） | Python 速通 | **林粒粒 P1–P25**（P1–P5 装环境，P8–P24 语法，2 倍速选看）；**隔壁老王《从 pip 到 uv》15 分钟** | YokeAgent 仓库初始化 |
| W2（12/21） | Python 进阶语法 | **黑马 Python 进阶 P2–P24**（类/继承/魔术方法）、**P49–P68**（闭包/装饰器）、**P98–P104**（迭代器/生成器）；Hucci 装饰器 + 生成器各 1 集 | 领域模型：Agent/Task/Run/Step |
| W3（12/28） | 类型系统与工程化 | **隔壁老王《pytest 单元测试》12 分钟**；黑马 FastAPI **P7–P9**（Pydantic 校验）；mypy/ruff 没有专门好课，跟站内 | 配置校验：Agent 配置 Schema |
| W4（1/4） | 并发与 asyncio | **武沛齐《asyncio》P1–P13**（重点 P4 事件循环、P7 Task、P10 混合、P11–P12 迭代器/上下文），P16 FastAPI 异步 | 异步执行器原型 |
| W5（1/11） | FastAPI 入门 | **黑马 FastAPI P1–P16**（路由/参数/响应/中间件/依赖注入） | FastAPI 服务：Agent/Task 接口 |
| W6（1/18） | PostgreSQL 与 ORM | **《一天学完 PostgreSQL》P1–P26**（重点 P9 类型、P13 索引、P19–P26 查询）；**码匠 Bill《SQLAlchemy》P1–P17**；黑马 FastAPI P17–P29（ORM） | 接入 PostgreSQL |
| W7（1/25） | 鉴权与 Redis | **《FastAPI 完整课程》P7–P13**（Alembic/JWT/RBAC/Redis）；**《Redis 极简入门》P1–P18** + P21–P27（持久化） | 用户、JWT 与 RBAC |
| W8（2/1） | 异步任务与部署 | **武沛齐《Celery》P1–P5**；FastAPI 完整课程 P20/P23；**Docker 40 分钟**；**狂神 Nginx P1–P7**；**GitHub Actions 16 分钟** | 异步任务 + 部署上线 |

### P2 LLM 应用 × AI 全栈成型（W9–W16）

| 周 | 站内主线 | B 站只看这些 | 项目里程碑 |
|---|---|---|---|
| W9（2/8） | LLM 基础原理 | **闪客《一小时从 Transformer 到大模型》P1–P8**（1 小时全看）；**吴恩达 LLM P1–P10**；李宏毅 P2–P3/P19/P21 选看 | 流式对话接口 |
| W10（2/15） | 结构化输出与工具调用 | **吴恩达《提示词工程》P1–P10**；**尚硅谷 LangChain P33–P50**（工具调用/结构化输出）；黑马 RAG P8–P16（OpenAI/流式/Prompt） | 工具调用 |
| W11（2/22） | 模型网关 | **尚硅谷 LangChain P11–P24**（多厂商/流式/异步）+ **P61–P74**（错误/重试/Fallback/限流）；黑马 LangGraph P10–P13 | 模型网关 |
| W12（3/1） | Embedding 与向量检索 | **马克《RAG 工作机制》17 分钟**；**《Embedding 与向量数据库》P1–P12**；尚硅谷 LangChain P102–P116（加载/切分/向量库） | 向量检索服务 |
| W13（3/8） | RAG 工程 | **黑马 RAG P17–P54**（RAG 开发 + 项目）；尚硅谷 LangChain P102–P120 选看 | 知识库 RAG |
| W14（3/15） | RAG 评测与优化 | **黑马 RAG P46–P54**；**斯坦福 P3（RAG 全解析）、P12/P15（评测/LLM-as-Judge）**；尚硅谷 LangChain P23–P24（LangSmith 评估） | RAG 评测报告 |
| W15（3/22） | 多轮对话与上下文工程 | **尚硅谷 LangChain P86–P101**（短期/长期记忆、裁剪/摘要）；黑马 RAG P37–P38 | 多轮对话管理 |
| W16（3/29） | AI 全栈整合 | **青戈《AI Agent + RAG + MCP 校园助手》P1–P9**（FastAPI+Vue3+MCP+SSE）；黑马 RAG P55–P67（Agent 部分选看） | AI 全栈 v1 上线 |

### P3 Agent 核心（W17–W26）

| 周 | 站内主线 | B 站只看这些 | 项目里程碑 |
|---|---|---|---|
| W17（4/5） | Agent 入门 | **马克《从零打造简化版 Claude Code》28 分钟**；**付金权《AI Agent 合辑》P1–P11**（token/上下文/LLM/流式）；吴恩达 Agent P1–P8 | 手写 Agent Loop |
| W18（4/12） | 工具系统 | **付金权 P6–P21**（工具/持久化/Agent Loop）；**吴恩达 Agent P14–P18**（工具/MCP） | Tool Registry |
| W19（4/19） | MCP | **马克《MCP 终极指南》27 分钟**；**技术爬爬虾《从零写 MCP》16 分钟**；**青戈《MCP 入门实战》P1–P6** | MCP Server 与 Client |
| W20（4/26） | LangGraph（上） | **尚硅谷 LangGraph P1–P47**（环境/状态/Reducer/边/条件边/循环）；黑马 LangGraph P71–P79 | 用 LangGraph 重写 Runtime |
| W21（5/3） | LangGraph（下） | **尚硅谷 LangGraph P56–P97**（Checkpoint/失败恢复/interrupt/HITL）、**P107–P127**（流式/子图） | 可暂停、可恢复的 Agent |
| W22（5/10） | Agent Memory | **吴恩达《Agent 记忆》P1–P7**；**尚硅谷 LangGraph P78–P81**（长期记忆） | Agent Memory |
| W23（5/17） | 规划与反思 | **吴恩达 Agent P9–P13（反思）、P26–P28（规划）**；**尚硅谷 LangGraph P128–P132**（设计模式） | Planner + Evaluator |
| W24（5/24） | Multi-Agent 模式 | **黑马 LangGraph P42–P43**；**黑马《FastAPI+LangGraph 多 Agent》P170–P192**（Day10–11）；尚硅谷 LangGraph P114–P127（子图） | Multi-Agent 协作 |
| W25（5/31） | Agent SDK 与生态 | **《OpenAI Agents SDK》P1–P7**；吴恩达 Agent P29–P30；黑马 LangGraph P39–P41（MCP） | 技术选型文档 |
| W26（6/7） | Agent 核心面试串讲 | **《Agent 面经》P1–P30**；**徐庶《Agent 48 题》P1–P30**；付金权合辑复盘 | Agent 平台 v2 + 半年复盘 |

### P4 Agent 工程化（W27–W36）

| 周 | 站内主线 | B 站只看这些 | 项目里程碑 |
|---|---|---|---|
| W27（6/14） | 持久化执行 | **《FastAPI+CrewAI+Celery 工作流》28 分钟**；**斯坦福 P1–P2**（架构/上下文工程） | 任务状态机与断点续跑 |
| W28（6/21） | 并发与调度 | **斯坦福 P8**（多智能体）；**黑马多 Agent P66–P96**（Agent/SSE）；FastAPI+CrewAI+Celery 回看 | 调度与限流 |
| W29（6/28） | 安全与沙箱 | **斯坦福 P16**（提示注入/安全护栏）；黑马多 Agent P1–P32（Linux/Docker 选看） | Docker 沙箱 |
| W30（7/5） | 可观测性 | **《Langfuse 企业级指南》P1–P8**（概念/自托管/评估闭环）；**《Agent 系统设计 05》17 分钟** | 全链路 Trace |
| W31（7/12） | Agent 评测 | **斯坦福 P12–P13**（评测/基准）；**《Agent 评测全流程》20 分钟** | Agent 评测流水线 |
| W32（7/19） | 实时通信与前端 | **青戈 AI 全栈 P9（SSE）**；黑马多 Agent P96（SSE）；斯坦福 P2（上下文工程选看） | 执行过程可视化 |
| W33（7/26） | 版本与配置管理 | **Langfuse P25–P26**（评估/观测）；《Agent 面经》P7（Skill 版本管理） | Prompt 与配置版本管理 |
| W34（8/2） | 性能与成本 | **斯坦福 P24**（延迟/成本）；**吴恩达 Agent P24**（延迟/成本）；Langfuse 成本看板 | 性能与成本优化 |
| W35（8/9） | Coding Agent 原理 | **《抓包拆解 Claude Code》13 分钟**；**斯坦福 P17**（SWE-agent/Claude Code）；马克 Agent 回看 | Coding Agent 工具集 |
| W36（8/16） | Agent 工程化面试串讲 | **徐庶 48 题 P1–P30**；**《Agent 面经》P21–P28** | Agent 平台 v3 + 压测 |

### P5 YokeDev × 系统设计 × 包装（W37–W44）

| 周 | 站内主线 | B 站只看这些 | 项目里程碑 |
|---|---|---|---|
| W37（8/23） | 系统设计（上） | **《系统设计 6 个技巧》12 分钟**；**系统设计中文配音 P6–P13**（四步框架/容量/案例）；Scott Shi P1–P5 | YokeDev：需求分析与方案设计 |
| W38（8/30） | 系统设计（下） | **系统设计中文配音 P15–P20**（短链/KV/YouTube/聊天/限流/爬虫）；Scott Shi P2/P4/P5/P9 | YokeDev：编码与测试循环 |
| W39（9/6） | 后端深度补强 | 《一天学完 PostgreSQL》P13/P19–P26 回看；《Redis 极简入门》P21–P27；Scott Shi P11–P22（分区/复制/事务） | YokeDev：Review 与发布 |
| W40（9/13） | 简历与项目包装 | **吴恩达 Agent P25**（开发流程）；系统设计 1175 P7（四步框架）；项目讲述无专门视频，跟站内 | YokeDev 端到端演示 + 简历终版 |
| W41（9/20） | 前端深度复盘 | 青戈 P9（SSE 前端）回看；React 原理跟站内 | 控制台体验打磨 |
| W42（9/27） | Python 八股二轮 | **《Python 面试八股》P1–P27 先刷**（P28 之后是基础课，可跳）；FastAPI 完整课程 P1–P13 回看 | 文档、架构图与 ADR |
| W43（10/4） | AI 八股二轮 | **《Agent 面经》30P**；**徐庶 48 题**；**《AI 面试 100 集》P1–P18、P23–P28** | 技术文章 |
| W44（10/11） | 模拟面试冲刺 | **《我的 AI Agent 面试复盘》36 分钟**；《Agent 面经》P29–P30（字节题） | 作品集终版 |

### P6 投递与面试（W45–W52）

| 周 | 站内主线 | B 站只看这些 | 项目里程碑 |
|---|---|---|---|
| W45（10/18） | 投递与面试（一） | 按面试反馈回看对应收藏夹；**LeetCode Hot100 每天 1 题**（P1 开始） | 面试反馈修复（一） |
| W46（10/25） | 场景题冲刺 | **《Agent 面经》P14–P28**（长任务/失败/评测）；徐庶 P1–P30 | 场景题代码证明 |
| W47（11/1） | 投递与面试（二） | 按反馈回看；LeetCode Hot100 继续 | 面试反馈修复（二） |
| W48（11/8） | 前沿跟进 | **斯坦福 P17–P18**（Coding/主动式 Agent）；**Langfuse P9–P26**（Harness 工程） | 跟进新能力 |
| W49（11/15） | 投递与面试（三） | 系统设计 1175 P7–P13；Scott Shi 案例选看；徐庶 48 题 | 面试反馈修复（三） |
| W50（11/22） | 面试与谈薪 | 《我的 AI Agent 面试复盘》回看；项目讲述跟站内 | 项目讲述稿定稿 |
| W51（11/29） | 查漏补缺 | 按错题本回看对应 P；LeetCode 薄弱题型 | 补短板 |
| W52（12/6） | 下一年路线 | 斯坦福 P18（主动式 Agent）；马克 Agent 回看 | 年度演示与开源 |

---

## 四、每周怎么排（不熬夜版）

| 时间 | 做什么 | 时长 |
|---|---|---|
| 周一至周五 | 站内当天课 1 小时 + 当周视频 20–30 分钟 | 约 6–7 小时 |
| 周六 | YokeAgent 项目日：只做本周里程碑 | 3 小时 |
| 周日 | 闭卷周测 + AI 模拟面试 + 把本周视频代码重写一遍 | 2 小时 |
| 碎片时间 | 通勤/排队看 10 分钟概念视频，不做笔记 | 不计入 |

> 如果某周只剩 3 小时：**站内课优先，视频只看标粗的主线那一门，项目日缩到 1 小时，不做新视频。**

---

## 五、几条提醒

- **不要从 P1 刷到最后一 P。** 这些课加起来超过 300 小时，全看完就变成「收藏式学习」。
- **不要同时开 3 门课。** 每周最多 1 门主线 + 1 门备选；长课（李宏毅/斯坦福）只做背景参考。
- **不要只看不写。** 每看 20 分钟，至少写 10 行代码；写不出来就回看，不要继续往下刷。
- **不要在收藏夹里堆灰。** 每周日打开对应收藏夹，把下周要看的 2–3 个视频移到「最近观看」。
- **视频下架是正常的。** 每个阶段开始前检查一次；下架就在同主题补一个高播放/高收藏的课。

---

## 六、收藏夹里各有什么（速查）

<details>
<summary>365天·P1 Python基础（7）</summary>

- [林粒粒《3小时超快速入门 Python》37P](https://www.bilibili.com/video/BV1Jgf6YvE8e)
- [隔壁老王《从 pip 到 uv》15 分钟](https://www.bilibili.com/video/BV13WGHz8EEz)
- [黑马《Python 语言进阶》162P](https://www.bilibili.com/video/BV1U2WmzfEqp)
- [Hucci《装饰器》10 分钟](https://www.bilibili.com/video/BV1Uz421Z79L)
- [Hucci《迭代器到生成器》12 分钟](https://www.bilibili.com/video/BV1jt421c7yN)
- [隔壁老王《pytest 单元测试》12 分钟](https://www.bilibili.com/video/BV1KZWKz3Ek5)
- [武沛齐《python async 异步编程》18P](https://www.bilibili.com/video/BV1cK4y1E77y)
</details>

<details>
<summary>365天·P1 后端与数据库（9）</summary>

- [黑马《FastAPI 从入门到实战》68P](https://www.bilibili.com/video/BV1zV2QBtE39)
- [《一天学完 PostgreSQL》26P](https://www.bilibili.com/video/BV1av411r7yB)
- [码匠 Bill《SQLAlchemy》17P](https://www.bilibili.com/video/BV1ZfSTYJEp4)
- [《FastAPI 完整课程：JWT、SQLModel、Celery 与部署》24P](https://www.bilibili.com/video/BV19iU4BpEa8)
- [《Redis 极简入门》32P](https://www.bilibili.com/video/BV15L411D7yo)
- [武沛齐《Celery》7P](https://www.bilibili.com/video/BV1jg4y13718)
- [技术爬爬虾《Docker 40 分钟》1 集](https://www.bilibili.com/video/BV1THKyzBER6)
- [狂神《Nginx》7P](https://www.bilibili.com/video/BV1F5411J7vK)
- [技术蛋老师《GitHub Actions》15 分钟](https://www.bilibili.com/video/BV1aT421y7Ar)
</details>

<details>
<summary>365天·P2 LLM应用（9）</summary>

- [闪客《一小时从 Transformer 到大模型》9P](https://www.bilibili.com/video/BV15z4C6SEHT)
- [吴恩达《LLM 大模型教程》59P](https://www.bilibili.com/video/BV1sMEyzhEM3)
- [李宏毅《生成式 AI 导论》42P](https://www.bilibili.com/video/BV1a6j1z6En9)
- [吴恩达《提示词工程》10P](https://www.bilibili.com/video/BV1173jzNELG)
- [马克《RAG 工作机制》17 分钟](https://www.bilibili.com/video/BV1JLN2z4EZQ)
- [《Embedding 与向量数据库》12P](https://www.bilibili.com/video/BV1F1Yf6pE6v)
- [尚硅谷《LangChain 教程》120P](https://www.bilibili.com/video/BV1rv7A6oEeP)
- [黑马《RAG 与 Agent 项目实战》67P](https://www.bilibili.com/video/BV1yjz5BLEoY)
- [青戈《AI Agent + RAG + MCP 校园助手》9P](https://www.bilibili.com/video/BV1puaw6oE6X)
</details>

<details>
<summary>365天·P3 Agent核心（11）</summary>

- [马克《从零打造简化版 Claude Code》28 分钟](https://www.bilibili.com/video/BV1TSg7zuEqR)
- [付金权《AI Agent 开发合辑》22P](https://www.bilibili.com/video/BV1MGnB63Eib)
- [马克《MCP 终极指南》27 分钟](https://www.bilibili.com/video/BV1uronYREWR)
- [技术爬爬虾《从零编写 MCP》16 分钟](https://www.bilibili.com/video/BV1RNTtzMENj)
- [青戈《MCP 入门实战》6P](https://www.bilibili.com/video/BV1N3sB62EiG)
- [尚硅谷《LangGraph 教程》132P](https://www.bilibili.com/video/BV1z3NY66EY1)
- [黑马《LangChain + LangGraph 实战》87P](https://www.bilibili.com/video/BV178w1z7EHQ)
- [吴恩达《Agent 记忆》18P](https://www.bilibili.com/video/BV1Vegf6nEag)
- [黑马《FastAPI + LangGraph 多 Agent》193P](https://www.bilibili.com/video/BV1M3Ws6LEVr)
- [《OpenAI Agents SDK》7P](https://www.bilibili.com/video/BV1Vc7k6pEVu)
- [吴恩达《Agent 智能体》31P](https://www.bilibili.com/video/BV1T916ztENz)
</details>

<details>
<summary>365天·P4 Agent工程化（7）</summary>

- [《FastAPI + CrewAI + Celery 工作流》28 分钟](https://www.bilibili.com/video/BV1P91tY6ELE)
- [斯坦福《如何工程化地构建 AI 智能体》18P](https://www.bilibili.com/video/BV1LpkszXEDu)
- [《Langfuse 企业级指南》26P](https://www.bilibili.com/video/BV1WYx16BEm7)
- [《Agent 系统设计 05：Langfuse 评测闭环》17 分钟](https://www.bilibili.com/video/BV1B8a96PEf6)
- [《Agent 评测全流程》20 分钟](https://www.bilibili.com/video/BV1aGyLzxEKQ)
- [胡泊《大厂如何做 Agent 评测》65 分钟](https://www.bilibili.com/video/BV1RzYj6xEpu)
- [《抓包拆解 Claude Code》13 分钟](https://www.bilibili.com/video/BV1AuzkBREhx)
</details>

<details>
<summary>365天·P5-P6 系统设计与面试（10）</summary>

- [系统设计中文配音 20P](https://www.bilibili.com/video/BV1175g6rEBf)
- [Scott Shi《系统设计面试》25P](https://www.bilibili.com/video/BV1aKETzTEK3)
- [《系统设计面试 6 个技巧》12 分钟](https://www.bilibili.com/video/BV19f4y1a7DZ)
- [《高并发系统设计》16 分钟](https://www.bilibili.com/video/BV1BQS2YtEZ5)
- [《Python 面试八股》74P](https://www.bilibili.com/video/BV16f4y1f7Hg)
- [《Agent 面经》30P](https://www.bilibili.com/video/BV1aQMX6oEni)
- [徐庶《Agent 面试 48 题》48P](https://www.bilibili.com/video/BV1HnJX6MERz)
- [《AI 面试 100 集》109P](https://www.bilibili.com/video/BV1T5326zEyQ)
- [《我的 AI Agent 面试复盘》36 分钟](https://www.bilibili.com/video/BV1hubZ6WEfU)
- [《LeetCode Hot100 动画》100P](https://www.bilibili.com/video/BV1Gjy7zhEA6)
</details>
