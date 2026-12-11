// 365 天计划：52 周 × 7 天 + 第 365 天年度总结
// 路线（2026-12-12 改版）：先打「AI 全栈基本盘」，再深挖 Agent，目标武汉 AI Agent 开发 / 平台研发岗
//   第 1～16 周：Python 后端 + LLM / RAG，做完就是能上线的 AI 全栈工程师（保底可投 AI 应用全栈岗）
//   第 17～36 周：Agent Runtime、MCP、LangGraph、多 Agent、工程化（核心壁垒）
//   第 37～52 周：YokeDev、系统设计、作品包装、投递与面试
// 每周节奏（约 10 小时）：
//   第 1～5 天：课程日（1 小时课，算法可选 1 道）
//   第 6 天：项目日（3 小时）——主线项目 YokeAgent 的一个里程碑
//   第 7 天：复盘日（2 小时）——闭卷周测 + AI 模拟面试
// 旧的 Java 路线已备份为 git tag v1-java-route
window.PLAN = (() => {
  const START = '2026-12-14';

  const PHASES = [
    { id: 'P1', name: 'Python 后端基本盘', weeks: [1, 8], color: '#3ecf8e',
      goal: '能独立写出带鉴权、数据库、缓存、异步任务的 FastAPI 服务，并部署上线' },
    { id: 'P2', name: 'LLM 应用 × AI 全栈成型', weeks: [9, 16], color: '#6c8cff',
      goal: '流式对话、工具调用、模型网关、RAG 知识库和评测；第 16 周 AI 全栈 v1 上线，保底可投 AI 应用全栈岗' },
    { id: 'P3', name: 'Agent 核心', weeks: [17, 26], color: '#b18cff',
      goal: '手写 Agent Loop 和工具系统，掌握 MCP、LangGraph、Checkpoint、Memory、多 Agent；第 26 周开始投 2～3 家拿反馈' },
    { id: 'P4', name: 'Agent 工程化', weeks: [27, 36], color: '#f5b94a',
      goal: '持久化执行、调度限流、沙箱与权限、Trace、评测回归、成本控制，从 Demo 变成平台' },
    { id: 'P5', name: 'YokeDev × 系统设计 × 包装', weeks: [37, 44], color: '#ff7eb6',
      goal: '做完 AI 研发 Agent，能白板设计 Agent 平台；第 40 周简历终版，开始正式投递' },
    { id: 'P6', name: '投递与面试', weeks: [45, 52], color: '#ff6b6b',
      goal: '集中面试，按反馈补短板，拿到武汉 AI Agent 开发岗 offer' },
  ];

  // [周主题, [第 1～5 天课程]]
  const WEEKS = [
    // ---------- P1 Python 后端基本盘（第 1～8 周）----------
    ['Python 速通（对照 TS）', ['uv、虚拟环境与第一个 Python 项目', '变量、类型与真假值：和 JS 不一样的坑', 'list / dict / set / tuple 与推导式', '函数：默认参数陷阱、*args / **kwargs、作用域', '模块、包与 import 机制']],
    ['Python 进阶语法', ['类、继承与 dataclass', '魔术方法与鸭子类型', '迭代器与生成器 yield', '闭包与装饰器', '上下文管理器 with 与异常体系']],
    ['类型系统与工程化', ['Type Hints 与 mypy / pyright', '泛型、Protocol 与 TypedDict', 'Pydantic v2：校验与序列化', 'pytest：fixture、参数化与 mock', 'ruff、pre-commit 与项目规范']],
    ['并发与 asyncio', ['GIL、多线程与多进程', 'asyncio 事件循环：对照 JS Event Loop', 'async / await、Task 与 gather', '超时、取消与 TaskGroup', 'Semaphore 并发上限与 httpx 异步请求']],
    ['FastAPI 入门', ['FastAPI 第一个接口与路由', '路径参数、查询参数、请求体与响应模型', '依赖注入 Depends', '统一异常处理与中间件', 'lifespan、CORS 与 OpenAPI 文档']],
    ['PostgreSQL 与 ORM', ['PostgreSQL：建表、约束与 JSONB', 'SQL：Join、聚合与窗口函数', '索引、EXPLAIN 与慢查询', 'SQLAlchemy 2.0 异步 ORM', 'Alembic 迁移与事务']],
    ['鉴权与 Redis', ['JWT 签发与校验', 'RBAC 权限与多租户数据隔离', 'Redis 数据结构与缓存', '缓存穿透、击穿、雪崩与一致性', 'Redis 分布式锁与限流']],
    ['异步任务与部署', ['任务队列：Celery 与 arq 选型', '任务重试、幂等与死信', 'Dockerfile 与 docker compose', 'Linux 常用命令与 Nginx 反向代理', 'GitHub Actions CI 与部署到 ECS']],
    // ---------- P2 LLM 应用 × AI 全栈成型（第 9～16 周）----------
    ['LLM 基础原理', ['Transformer、Token 与上下文窗口', '采样参数与幻觉', 'Prompt 工程：角色、示例与分隔符', 'Chat Completions API 与多轮消息', '流式输出：SSE 协议与前端渲染']],
    ['结构化输出与工具调用', ['JSON Schema 与 Structured Output', 'Tool Calling 完整调用链', '并行工具调用与错误回传', 'Pydantic 生成 Schema 与校验失败重试', 'Token 计数与成本计算']],
    ['模型网关', ['OpenAI 兼容协议与多厂商适配', '超时、重试与指数退避', 'Fallback 与模型路由', 'Prompt 缓存与语义缓存', '用量统计、配额与限流']],
    ['Embedding 与向量检索', ['Embedding 原理与相似度', 'pgvector：存储与 HNSW / IVFFlat 索引', '关键词检索：BM25 与全文检索', '混合检索与 RRF 融合', 'Rerank 重排']],
    ['RAG 工程', ['文档解析：PDF、Word、Markdown', '切片策略：固定长度、语义与父子块', '元数据过滤与多租户知识库', '查询改写与多路召回', '引用来源与答案溯源']],
    ['RAG 评测与优化', ['评测集怎么建', '召回率、MRR 与命中率', '忠实度与答案相关性：LLM-as-Judge', 'RAG 常见失败模式与排查', 'GraphRAG 与 Agentic RAG 概览']],
    ['多轮对话与上下文工程', ['会话存储与消息裁剪', '上下文压缩与摘要', 'Context Engineering 原则', '提示注入与内容安全', '前端：流式渲染、Markdown 与停止生成']],
    ['AI 全栈整合', ['React + FastAPI 流式全链路', '文件上传与异步解析任务', 'AI 应用的错误处理与降级体验', '首 Token 时延与吞吐', 'AI 全栈面试串讲']],
    // ---------- P3 Agent 核心（第 17～26 周）----------
    ['Agent 入门', ['Agent 和普通 LLM 调用的区别', 'ReAct：推理与行动循环', '手写 Agent Loop（上）：最小循环', '手写 Agent Loop（下）：步数、预算与超时', 'Agent 失败模式：死循环、幻觉工具、参数错误']],
    ['工具系统', ['Tool Registry 设计', '工具参数校验与错误回传', '工具执行超时与重试', '工具权限分级与人工确认', '工具结果裁剪与上下文预算']],
    ['MCP', ['MCP 协议：Host / Client / Server', 'Tools、Resources 与 Prompts', '用 Python SDK 写 MCP Server', 'MCP Client 接入 Agent', '传输方式与鉴权：stdio / Streamable HTTP']],
    ['LangGraph（上）', ['为什么需要状态图', 'StateGraph：State、Node 与 Edge', '条件边与循环', 'Reducer 与状态合并', '工具调用节点']],
    ['LangGraph（下）', ['Checkpoint 与持久化', 'Human-in-the-loop：interrupt 与恢复', '子图与模块化', '流式事件输出', '时间旅行与状态回放']],
    ['Agent Memory', ['短期记忆：会话状态', '长期记忆：语义、情景与程序记忆', '记忆写入策略与遗忘', '用户画像与个性化', '记忆的隐私与权限']],
    ['规划与反思', ['Plan-and-Execute', '任务分解与依赖图', 'Reflection 与自我修正', 'Evaluator：结果验证', 'Workflow 还是 Agent：什么时候不用 Agent']],
    ['Multi-Agent 模式', ['Supervisor 模式', 'Handoff 与路由', 'Planner / Executor / Reviewer', 'Agent 间通信与共享状态', '多 Agent 的成本与稳定性取舍']],
    ['Agent SDK 与生态', ['OpenAI Agents SDK', 'Claude Agent SDK 与 Skills', 'LangGraph 与自研 Runtime 怎么选', 'A2A 协议概览', '读源码：开源 Coding Agent 的主循环']],
    ['Agent 核心面试串讲', ['Agent 基础高频题', '工具与 MCP 高频题', 'LangGraph 与状态管理高频题', 'Memory 与 RAG 结合高频题', '半年复盘：把 Agent Runtime 讲清楚']],
    // ---------- P4 Agent 工程化（第 27～36 周）----------
    ['持久化执行', ['长任务的问题：崩溃、重启与超时', '任务状态机设计', '断点续跑与幂等键', 'Temporal：Workflow 与 Activity', '事件溯源与执行日志']],
    ['并发与调度', ['任务队列与 Worker 池', '并发控制与公平调度', '模型 API 限流与令牌桶', '优先级、取消与超时传播', '背压与过载保护']],
    ['安全与沙箱', ['Agent 威胁模型', '间接提示注入与防御', 'Docker 沙箱与资源限制', '文件系统与网络隔离', '密钥管理与审计日志']],
    ['可观测性', ['Trace、Span 与 OpenTelemetry', 'Langfuse 接入', 'Token 与成本看板', '日志、指标与告警', '执行回放']],
    ['Agent 评测', ['为什么 Agent 难评测', '离线评测集与任务成功率', '轨迹评测：工具选择与步骤', '回归测试与 CI 集成', '在线评测与 A/B 实验']],
    ['实时通信与前端', ['SSE 还是 WebSocket', 'Agent 事件协议设计', '断线重连与事件补发', '执行过程可视化（React）', '人工审批交互设计']],
    ['版本与配置管理', ['Prompt 版本管理', 'Agent 配置与灰度发布', '模型升级的回归风险', '多租户配置隔离', 'Feature Flag 与回滚']],
    ['性能与成本', ['Agent 时延拆解', '并行工具调用与推测执行', '上下文压缩与缓存命中', '小模型路由', '成本预算与熔断']],
    ['Coding Agent 原理', ['Coding Agent 架构：读、改、跑、验', '代码检索：AST、ripgrep 与 Repo Map', '文件编辑：diff / patch 策略', '测试驱动的修复循环', 'Git 分支隔离与 worktree']],
    ['Agent 工程化面试串讲', ['持久化执行与幂等高频题', '并发与限流高频题', '安全与沙箱高频题', '可观测与评测高频题', 'Agent 工程化场景题']],
    // ---------- P5 YokeDev × 系统设计 × 包装（第 37～44 周）----------
    ['系统设计（上）', ['系统设计答题框架', '设计企业级 Agent 平台', '设计支持 1000 个并发任务的 Agent 系统', '设计可暂停恢复的 Agent 系统', '设计多租户 RAG 知识库']],
    ['系统设计（下）', ['设计统一模型网关', '设计多 Agent 任务调度系统', '设计 AI Coding 平台', '设计 AI 客服系统', '容量估算与瓶颈分析']],
    ['后端深度补强', ['PostgreSQL：MVCC、隔离级别与锁', 'Redis 持久化与集群', '消息队列：Kafka / RabbitMQ 与可靠投递', '分布式：CAP、一致性与分布式事务', '网络：TCP、HTTP/2 与 HTTPS']],
    ['简历与项目包装', ['JD 拆解：武汉目标公司的岗位要求', '简历结构与关键词', '用 STAR 讲 YokeAgent', '用 STAR 讲 YokeDev', '成果数据化与 GitHub 作品集']],
    ['前端深度复盘', ['React 渲染机制与 Fiber', 'Hooks 原理与闭包陷阱', 'AI 应用前端：流式、长列表与状态', '性能优化与 Web Vitals', '前端工程化与 Monorepo']],
    ['Python 八股二轮', ['Python 基础与数据模型闭卷', 'asyncio 与并发闭卷', 'FastAPI 与 Web 闭卷', '数据库与缓存闭卷', '错题本清零']],
    ['AI 八股二轮', ['LLM 原理闭卷', 'RAG 闭卷', 'Agent 与 MCP 闭卷', 'Agent 工程化闭卷', '错题本清零']],
    ['模拟面试冲刺', ['自我介绍与转型故事', '项目深挖：YokeAgent 连环问', '项目深挖：YokeDev 连环问', '手写代码与算法', '行为面与职业规划']],
    // ---------- P6 投递与面试（第 45～52 周）----------
    ['投递与面试（一）', ['投递节奏与渠道', '面试复盘（一）', '面试复盘（二）', '薄弱点补强（一）', '薄弱点补强（二）']],
    ['场景题冲刺', ['场景题：Agent 输出不稳定', '场景题：线上 Token 成本暴涨', '场景题：RAG 答非所问', '场景题：任务执行到一半崩溃', '场景题：工具越权']],
    ['投递与面试（二）', ['面试复盘（三）', '面试复盘（四）', '薄弱点补强（三）', '薄弱点补强（四）', '高频题再过一遍']],
    ['前沿跟进', ['最新模型能力与选型更新', 'Agent 框架版本变化', '多模态 Agent 与 Computer Use', '推理模型与 Agent 规划', '给开源 Agent 项目提一个 PR']],
    ['投递与面试（三）', ['面试复盘（五）', '面试复盘（六）', '薄弱点补强（五）', '系统设计限时演练', '项目讲述再打磨']],
    ['面试与谈薪', ['终面与总监面', '薪资结构：base、年终、股票与总包', '谈薪话术', 'Offer 对比与选择', '入职前准备']],
    ['查漏补缺', ['技术短板补强（一）', '技术短板补强（二）', '项目短板补强', '算法短板补强', '表达短板补强']],
    ['下一年路线', ['技术选型与决策文档', '技术影响力与带人', '年度技术栈回顾', '下一年路线：资深 Agent 工程师 / 架构', 'YokeAgent 最终演示']],
  ];

  // 里程碑按"第几周的项目日"计算，day = (周 - 1) × 7 + 6
  const MS = [
    [8, 'YokeAgent 后端骨架上线 ECS：鉴权、数据库、异步任务、CI'],
    [16, 'AI 全栈基本盘成型：RAG 知识库 + 模型网关上线，简历 v1，保底可投 AI 应用全栈岗'],
    [21, 'Agent Runtime v2：LangGraph + Checkpoint，任务可暂停、可恢复'],
    [26, 'Agent 平台 v2 上线；投 2～3 家非首选公司拿面试反馈'],
    [36, 'Agent 工程化完成：沙箱、Trace、评测回归、成本看板、压测报告'],
    [40, 'YokeDev 端到端跑通，简历终版，正式投递小米、金山办公、金山云等'],
    [52, '拿到 AI Agent 开发岗 offer，制定下一年路线'],
  ];
  const MILESTONES = MS.map(([w, text]) => ({ day: (w - 1) * 7 + 6, week: w, text }));

  const days = [];
  WEEKS.forEach(([theme, topics], wi) => {
    const week = wi + 1;
    const phase = PHASES.find(p => week >= p.weeks[0] && week <= p.weeks[1]);
    topics.forEach((t, i) => days.push({ n: wi * 7 + i + 1, week, phase: phase.id, type: 'learn', title: t, theme }));
    days.push({ n: wi * 7 + 6, week, phase: phase.id, type: 'project', title: '项目日', theme });
    days.push({ n: wi * 7 + 7, week, phase: phase.id, type: 'review', title: '复盘日：' + theme + '（闭卷 + 模拟面试）', theme });
  });
  days.push({ n: 365, week: 53, phase: 'P6', type: 'review', title: '年度总结与下一年计划', theme: '年度总结' });

  return { START, PHASES, WEEKS, MILESTONES, days };
})();
