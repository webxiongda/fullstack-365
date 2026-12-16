# B 站与网盘课程对照（v3：Java 全栈 × AI 应用研发）

> 更新时间：2026-12-17
> 已重整 B 站账号 __PolarBear 的全部收藏夹：**3 个文件夹，184 个不重复视频**。
> 定位：**Java 全栈打底 + 真实业务 AI 落地 + Python 双栈，一年四场主战役。**
> 下面的「二～四」是 v2（Java / AI Agent 双路线）的历史对照表，保留作选课参考；优先看本节 v3 对照。

## 〇、v3 365 天路线怎么配课

| 季度 | 站内主线 | 收藏夹 | 网盘 / 外部课程（只看对应章节） |
|---|---|---|---|
| **Q1 · Java 业务站稳（W1–13）** | Java 语法速通、Spring Boot、MySQL、Redis、并发、MQ、排障 | 01 Java 全栈 | 网盘《程序员AI编程绿皮书》3 天速通用 AI 读 Java 仓库；Spring Boot / MyBatis / MySQL / Redis 对应章节；只看不敲的课跳过 |
| **Q2 · Java + AI（W14–26）** | Spring AI、企业 RAG、MCP、模型网关、可控 Agent | 01 Java 全栈 + 02 AI Agent | 网盘《jk-2026年企业级 Java + AI 项目实战营》对标 Spring AI 微服务接入；《mksz986-AI Agent 企业应用全能实战课》重点看架构思想；RAG 章节参考《黑马ai大模型v8线下版》 |
| **Q3 · Python 双栈（W27–39）** | Python、FastAPI、LangGraph、Evals、Trace、成本、Generative UI / JSBridge | 02 AI Agent | 网盘《黑马-Python Web开发：FastAPI从入门到实战》2 周速刷；LangGraph / MCP / Langfuse / 评测只挑与本周主题对应的章节 |
| **Q4 · 大厂冲刺（W40–52）** | 高并发、系统设计、Hot 100、简历、模拟面试 | 01 + 02 回看 | 系统设计 6 技巧、Java 高频面试题、LeetCode Hot 100；按面试反馈只回看薄弱章节 |

> 不放进全年主线的：网盘里重叠度高、路线发散的《尚硅谷-Python+AI大模型》和《MK-Java+大数据+AI架构师实战营》，直接移出清单，省出至少 200 小时精力。

## 一、收藏夹（已重整）

| 收藏夹 | 定位 | 视频数 | 链接 |
|---|---|---:|---|
| 01 Java 全栈 · 大厂冲刺 | Java/JVM/并发/Spring/MySQL/Redis/MQ/微服务/项目/八股/算法 | 79 | [打开](https://space.bilibili.com/184111595/favlist?fid=49231903&ftype=create) |
| 02 AI Agent · 高薪落地 | Python/FastAPI/LLM/RAG/LangChain/LangGraph/MCP/Agent/评测/面试 | 73 | [打开](https://space.bilibili.com/184111595/favlist?fid=48392267&ftype=create) |
| 03 已掌握前端 · 归档 | 前端/浏览器/JS/CSS/Vue/React，已掌握，只归档不主学 | 41 | [打开](https://space.bilibili.com/184111595/favlist?fid=48932299&ftype=create) |

> 02 里有 9 个「共用基础设施」视频（Docker/Nginx/CI/Redis/系统设计/Hot100）同时也存在于 01；两条路线各自完整，不用来回找。
> 默认收藏夹已清空，只剩系统占位，不再使用。

## 二、先选路线

| 路线 | 目标岗位 | 主文件夹 | 建议周期 | 说明 |
|---|---|---|---|---|
| Java 全栈 | 大厂 Java 全栈 / 后端开发 | 01 | 12–16 周快速落地 | 你有前端和全栈基础，Java 语法不用从零慢慢学，重点补 JVM/并发/Spring/MySQL/Redis/项目/八股 |
| AI Agent | AI Agent 开发 / 平台研发 | 02 | 52 周 | Python 后端 + LLM/RAG + Agent 工程化，作品是 YokeAgent/YokeDev |
| 前端归档 | 已掌握 | 03 | 不投入 | 面试前需要翻前端八股时再看 |

**建议**：先集中 12–16 周把 Java 全栈打到大厂面试可投状态（01），同时保持 AI 路线每周 2–3 小时不断线；Java 能投后再把主力切回 AI Agent。

## 三、Java 全栈 12 周快速落地

> 目标：12 周后能投大厂 Java 全栈/后端，能讲清 JVM、并发、Spring、MySQL、Redis、微服务、项目、八股。
> 你有前端/全栈经验，W1–W2 的 Java 语法只快速过，不抠细节；重点放在 W3 之后。

| 周 | 主题 | 看哪些课（01 文件夹） | 本周产出 |
|---|---|---|---|
| W1 | Java 语法速通 | 《Java动画速讲》20 集全看；《10 分钟速成 Java》《漫画 Java》选看 | 写 20 个小 demo：集合/IO/多线程 |
| W2 | 集合 + 新特性 | 韩顺平《Java 集合专题》；黑马《JDK 新特性》选看 | 手写 ArrayList/HashMap 简化版 |
| W3 | 并发 + JVM | 黑马《JUC 并发编程》；尚硅谷《JVM 从入门到精通》（重点 GC/类加载/内存模型）；JVM 动画速讲 | 能画 JVM 内存图 + 讲清 GC 流程 |
| W4 | Spring | 尚硅谷《Spring 框架》（IOC/AOP/事务）；Java 底层八股里的 Spring 题 | 手写 IoC/AOP 小例子 |
| W5 | Spring Boot + MyBatis | 尚硅谷《SpringBoot3》；MyBatis/MyBatis-Plus 教程 | 一个带 CRUD 的 Spring Boot 服务 |
| W6 | MySQL + Redis | 尚硅谷《MySQL 高级》（索引/EXPLAIN/锁/MVCC）；黑马《Redis 入门到实战》 | 给 W5 项目加索引、缓存、分布式锁 |
| W7 | 微服务 + MQ | 尚硅谷《SpringCloud》；RocketMQ/Kafka；Seata 分布式事务 | 两个服务 + 一个 MQ 异步链路 |
| W8 | 项目实战 | 黑马《学成在线》；秒杀系统 | 跑通一个微服务项目，写架构图 |
| W9 | Java + AI 差异化 | 尚硅谷《SpringAI》；黑马《LangChain4j》；天机学堂 / RuoYi AI 项目选一个 | 给 Java 项目加一个 AI 能力 |
| W10 | 系统设计 + 八股 | 系统设计 6 技巧；系统设计中文配音；Scott Shi 选看；Java 高频面试题 / Java 八股 | 10 个系统设计题 + 50 道八股 |
| W11 | 算法 + 手写代码 | 力扣 Hot100（每天 2–3 题）；递归/链表/二叉树/DP 专题 | Hot100 过一遍，错题二刷 |
| W12 | 模拟面试 + 简历 | 2026 Java 面试攻略；尚硅谷 Java 面试题；黑马 Java 面试专题；项目讲述 | 简历 v1 + 3 场模拟面试 |

> Java 路线不要从《Java 基础》几百集开始刷；你有编程基础，直接用《Java 动画速讲》过语法，然后进 Spring/MySQL/Redis/项目。
> 每周末做一次「闭卷讲给别人听」：JVM 内存、GC、HashMap、线程池、Spring IOC/AOP、MySQL 索引、Redis 缓存三兄弟、MQ 幂等。

## 四、AI Agent 52 周对照表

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

## 五、怎么用（两条路线通用）

（不熬夜版）

| 时间 | 做什么 | 时长 |
|---|---|---|
| 周一至周五 | 当天主课 1 小时 + 当周视频 20–30 分钟 | 约 6–7 小时 |
| 周六 | 项目日：Java 路线做 Spring/微服务项目；AI 路线做 YokeAgent 里程碑 | 3 小时 |
| 周日 | 闭卷周测 + 模拟面试（按当周路线）+ 把本周视频代码重写一遍 | 2 小时 |
| 碎片时间 | 通勤/排队看 10 分钟概念视频，不做笔记 | 不计入 |

> 如果某周只剩 3 小时：**当天主课优先，视频只看标粗的主线那一门，项目日缩到 1 小时，不做新视频。**

---

## 六、几条提醒

- **不要从 P1 刷到最后一 P。** 这些课加起来超过 300 小时，全看完就变成「收藏式学习」。
- **不要同时开 3 门课。** 每周最多 1 门主线 + 1 门备选；长课（李宏毅/斯坦福/尚硅谷 JVM 等）只做背景参考。
- **不要只看不写。** 每看 20 分钟，至少写 10 行代码；写不出来就回看，不要继续往下刷。
- **不要在收藏夹里堆灰。** 每周日打开对应收藏夹，把下周要看的 2–3 个视频移到「最近观看」。
- **视频下架是正常的。** 每个阶段开始前检查一次；下架就在同主题补一个高播放/高收藏的课。

---

## 七、维护规则

- 01 Java 文件夹只放 Java/后端/大厂面试相关内容；02 AI 文件夹只放 Python/LLM/Agent 相关内容；03 只放已掌握的前端，不再新增。
- 共用基础设施（Docker/Nginx/CI/Redis/系统设计/Hot100）允许同时存在于 01 和 02，避免两条路线互相找课。
- 每个阶段开始前检查一次视频是否下架；下架就按「同主题 + 高收藏 + 近一年」补一个。
- 新视频先判断属于哪条路线，再放进对应文件夹；不要新建第 4 个学习文件夹。
- 这份文档只做学习路线和课程对照，不替代 learning-goal.md / PLAN.md。


---

## 八、v3 365 天路线与收藏夹 / 网盘课程对照

> v3 路线：Q1 Java 业务站稳 → Q2 Java + AI → Q3 Python 双栈 → Q4 大厂冲刺。B 站收藏夹仍然是 01 Java 全栈、02 AI Agent、03 前端归档三个；网盘课只当字典查，不从头刷到尾。

| 季度 | 站内主线 | B 站只看这些（收藏夹） | 网盘 / 课程只查这些 |
|---|---|---|---|
| Q1 W1–13 | Java 语法 → 集合 / 异常 / Stream → Spring Boot → MySQL / MyBatis → Redis / 鉴权 → 并发 / MQ / 排障 | 01 收藏夹：《Java 动画速讲》《Java 集合专题》《JUC 并发》《JVM 从入门到精通》《Spring 框架》《SpringBoot3》《MySQL 高级》《Redis 实战》《SpringCloud / RocketMQ》 | 《程序员 AI 编程绿皮书》只用来固化“AI 读大型 Java 仓库 / 生成单测 / 分析堆栈”工作流 |
| Q2 W14–26 | LLM 原理 → Spring AI → 企业 RAG → MCP / 工具权限 → 模型网关 → Agent 工程化 → AI 全栈上线 | 01 收藏夹的 SpringAI / LangChain4j；02 收藏夹的 LLM 原理、RAG、LangGraph、MCP | 《jk-2026 企业级 Java + AI 项目实战营》对标 Java 微服务接入大模型；《mksz986 AI Agent 企业应用实战课》吸收架构思想；《黑马 AI 大模型 v8》当 RAG 字典查 |
| Q3 W27–39 | Python 速通 → asyncio → FastAPI → PostgreSQL / Redis → 部署 → LangGraph 生产化 → 安全 / Trace / Evals → Generative UI / JSBridge → 成本优化 | 02 收藏夹的 Python 入门、FastAPI、LangGraph、Agent 评测、可观测性；03 收藏夹只查 Taro / JSBridge / 前端深度 | 《黑马-Python Web 开发：FastAPI 从入门到实战》2 周速刷；《黑马 AI 大模型 v8》对应章节当字典查 |
| Q4 W40–52 | 高并发 → 系统设计 → Hot 100 → 简历 / 模拟面试 → 投递 | 01 收藏夹的系统设计、Java 高频面试题、算法 Hot 100；02 收藏夹的 Agent 面经 / 评测 | 简历 / 谈薪按站内模板，不额外囤课 |

**移出全年清单**：《尚硅谷-Python+AI 大模型》与《MK-Java+大数据+AI 架构师实战营》——与上面重叠度高、路线发散，省出至少 200 小时。

**每周用法**：课程日按站内当天主题走，B 站只挑 1 个对应章节（20–30 分钟）作补充；项目日以交付物为准，不看新视频；复盘日闭卷 + 模拟面试。不要从 P1 刷到最后一 P。
