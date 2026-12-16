// 365 天计划 v3：Java 业务站稳 → Java + AI 生产落地 → Python 双栈 → 大厂冲刺。
// 自动生成，不要手改：node scripts/build-route-v3.js
// 每周：第 1～5 天课程，第 6 天项目日，第 7 天复盘日；第 365 天年度总结。
window.PLAN = (() => {
  const START = "2026-12-21";
  const PHASES = [
  {
    "id": "P1",
    "name": "Q1 · Java 业务极速站稳",
    "weeks": [
      1,
      13
    ],
    "color": "#3ecf8e",
    "goal": "能独立承接组内 Java 全栈需求：Spring Boot、MySQL、Redis、事务、并发、MQ、线上排障都有底气，绝不因后端基础引发线上故障"
  },
  {
    "id": "P2",
    "name": "Q2 · Java + AI 生产落地",
    "weeks": [
      14,
      26
    ],
    "color": "#6c8cff",
    "goal": "Spring AI + 企业 RAG + 可控 Agent + 多端流式，做出 1 个真实上线的 AI 项目，拿到准确率、TTFT、成本、业务量四类数据"
  },
  {
    "id": "P3",
    "name": "Q3 · Python 双栈与 AI 工程壁垒",
    "weeks": [
      27,
      39
    ],
    "color": "#b18cff",
    "goal": "FastAPI + LangGraph Sidecar、Evals、Trace、成本与延迟优化、Generative UI + JSBridge，形成跨语言 AI 架构能力"
  },
  {
    "id": "P4",
    "name": "Q4 · 大厂冲刺与履历变现",
    "weeks": [
      40,
      52
    ],
    "color": "#ff6b6b",
    "goal": "高并发与系统设计、Hot 100、简历三场战役、模拟面试与投递，拿到腾讯等大厂资深全栈 / AI 应用研发 offer"
  }
];
  const WEEKS = [
  [
    "Java 语法速通（对照 TS）",
    [
      "JDK / JVM 与第一个 Java 程序",
      "基本类型、String 与 equals",
      "包装类、自动装箱与 NPE",
      "控制流、数组与方法值传递",
      "Java 17/21 新特性：record、switch、文本块"
    ]
  ],
  [
    "面向对象与泛型",
    [
      "类、封装、static 与构造器",
      "继承、重写与多态",
      "接口、抽象类与组合优先",
      "泛型类、泛型方法与类型擦除",
      "Object 契约：equals / hashCode / toString"
    ]
  ],
  [
    "集合框架与源码",
    [
      "ArrayList 与 LinkedList 怎么选",
      "HashMap 用法与哈希冲突",
      "HashMap 扩容与红黑树",
      "HashSet / TreeMap / LinkedHashMap",
      "Iterator、fail-fast 与不可变集合"
    ]
  ],
  [
    "异常、Lambda 与 Stream",
    [
      "异常体系与受检异常",
      "try-with-resources 与自定义异常",
      "Lambda 与函数式接口",
      "Stream：map / filter / collect",
      "Stream：groupingBy / Optional / 并行流"
    ]
  ],
  [
    "Java 工程化与 Spring Boot 入门",
    [
      "Maven 依赖与多模块",
      "JUnit 5 + Mockito 单测",
      "IoC / DI 与第一个 Spring Boot 项目",
      "请求参数、@RequestBody 与 DTO",
      "参数校验 Validation"
    ]
  ],
  [
    "Spring Boot 分层与接口规范",
    [
      "配置文件、Profile 与环境隔离",
      "Controller / Service / Manager / Mapper 分层",
      "拦截器、过滤器与 CORS",
      "统一返回体与全局异常处理",
      "Swagger / Knife4j 与接口契约"
    ]
  ],
  [
    "MySQL 基础与索引",
    [
      "建表、数据类型与约束",
      "CRUD、聚合与分页",
      "多表 Join 与子查询",
      "B+ 树索引与最左前缀",
      "EXPLAIN 与慢 SQL 定位"
    ]
  ],
  [
    "MyBatis 与事务",
    [
      "JDBC、连接池与 MyBatis 映射",
      "动态 SQL 与 # / $ 注入风险",
      "MyBatis-Plus CRUD 与分页插件",
      "分页插件、逻辑删除与深分页",
      "@Transactional 与事务失效场景"
    ]
  ],
  [
    "鉴权、安全与 Redis",
    [
      "Session、Token 与 JWT",
      "Spring Security 过滤器链",
      "Redis 五大数据结构与 C 端场景",
      "缓存穿透、击穿、雪崩",
      "缓存与数据库一致性"
    ]
  ],
  [
    "并发基础与线程池",
    [
      "线程生命周期与 synchronized",
      "volatile、JMM 与 CAS",
      "ThreadLocal 与内存泄漏",
      "线程池参数、拒绝策略与监控",
      "CompletableFuture 聚合查询"
    ]
  ],
  [
    "微服务协作、MQ 与幂等",
    [
      "服务拆分原则与 RPC 调用",
      "OpenFeign 超时、重试与负载均衡",
      "Sentinel 限流、熔断与降级",
      "MQ 消费幂等：防重复发券 / 扣款",
      "分布式事务：本地消息表与最终一致性"
    ]
  ],
  [
    "Linux、网络与线上排障",
    [
      "Linux 常用命令与 CPU / 内存排查",
      "TCP 三次握手、四次挥手与 TIME_WAIT",
      "HTTP/1.1、HTTP/2、HTTP/3 与 HTTPS",
      "DNS、CDN 与负载均衡",
      "Arthas、线程栈与火焰图"
    ]
  ],
  [
    "Java 业务全栈闭环",
    [
      "需求拆解与接口契约",
      "数据模型与索引设计",
      "缓存与事务边界",
      "灰度发布与回滚预案",
      "Q1 复盘：从纯前端到靠谱全栈"
    ]
  ],
  [
    "LLM 原理（面试向）",
    [
      "Transformer、Token 与上下文窗口",
      "采样参数、幻觉与评估",
      "Prompt 工程与结构化输出",
      "Function Calling 原理",
      "SSE 流式协议与多端渲染"
    ]
  ],
  [
    "Spring AI 企业接入",
    [
      "用 Java HttpClient 调大模型",
      "Spring AI ChatClient 与多模型配置",
      "ChatMemory 与多轮上下文",
      "@Tool 工具调用与权限",
      "Advisor、可观测性与成本"
    ]
  ],
  [
    "企业级 RAG 原理",
    [
      "Embedding 与向量相似度",
      "切片策略与元数据",
      "混合检索 BM25 + 向量",
      "Rerank 重排与引用溯源",
      "RAG 评估：召回率与忠实度"
    ]
  ],
  [
    "Agent 与 MCP（Java 视角）",
    [
      "Agent 与 ReAct 模式",
      "任务规划与多工具编排",
      "MCP 协议：Host / Client / Server",
      "把内部业务接口封装成 MCP Server",
      "Agent 安全：提示注入与越权"
    ]
  ],
  [
    "结构化输出与工具调用",
    [
      "JSON Schema 与 Structured Output",
      "Tool Calling 完整调用链",
      "并行工具调用与错误回传",
      "Jackson / Bean Validation 校验与重试",
      "Token 计数与成本计算"
    ]
  ],
  [
    "模型网关",
    [
      "OpenAI 兼容协议与多厂商适配",
      "超时、重试与指数退避",
      "Fallback 与模型路由",
      "Prompt 缓存与语义缓存",
      "用量统计、配额与限流"
    ]
  ],
  [
    "Embedding 与向量检索",
    [
      "Embedding 原理与相似度",
      "pgvector 存储与 HNSW 索引",
      "关键词检索：BM25 与全文检索",
      "混合检索与 RRF 融合",
      "Rerank 重排"
    ]
  ],
  [
    "RAG 工程",
    [
      "文档解析：PDF、Word、Markdown",
      "切片策略：固定长度、语义与父子块",
      "元数据过滤与多租户知识库",
      "查询改写与多路召回",
      "引用来源与答案溯源"
    ]
  ],
  [
    "RAG 评测与优化",
    [
      "评测集怎么建",
      "召回率、MRR 与命中率",
      "忠实度与答案相关性：LLM-as-Judge",
      "RAG 常见失败模式与排查",
      "GraphRAG 与 Agentic RAG 概览"
    ]
  ],
  [
    "多轮对话与上下文工程",
    [
      "会话存储与消息裁剪",
      "上下文压缩与摘要",
      "Context Engineering 原则",
      "提示注入与内容安全",
      "前端：流式渲染、Markdown 与停止生成"
    ]
  ],
  [
    "LangGraph 可控工作流",
    [
      "为什么需要状态图",
      "StateGraph：State、Node 与 Edge",
      "条件边、循环与 Reducer",
      "工具调用节点与子图",
      "和手写状态机怎么选"
    ]
  ],
  [
    "Java Agent 工程化",
    [
      "任务状态机与幂等键",
      "工具权限分级与人工确认",
      "超时、重试、预算与熔断",
      "全链路 Trace 与执行回放",
      "Agent 评测与回归"
    ]
  ],
  [
    "AI 全栈整合上线",
    [
      "React + Java 流式全链路",
      "文件上传与异步解析任务",
      "AI 应用的错误处理与降级体验",
      "首 Token 时延与吞吐",
      "真实业务 AI 微创新验收"
    ]
  ],
  [
    "Python 速通（对照 TS）",
    [
      "uv、虚拟环境与第一个 Python 项目",
      "变量、类型与真假值：和 JS 不一样的坑",
      "list / dict / set / tuple 与推导式",
      "函数：默认参数陷阱、*args / **kwargs、作用域",
      "模块、包与 import 机制"
    ]
  ],
  [
    "Python 进阶语法",
    [
      "类、继承与 dataclass",
      "魔术方法与鸭子类型",
      "迭代器与生成器 yield",
      "闭包与装饰器",
      "上下文管理器 with 与异常体系"
    ]
  ],
  [
    "类型系统与工程化",
    [
      "Type Hints 与 mypy / pyright",
      "泛型、Protocol 与 TypedDict",
      "Pydantic v2：校验与序列化",
      "pytest：fixture、参数化与 mock",
      "ruff、pre-commit 与项目规范"
    ]
  ],
  [
    "并发与 asyncio",
    [
      "GIL、多线程与多进程",
      "asyncio 事件循环：对照 JS Event Loop",
      "async / await、Task 与 gather",
      "超时、取消与 TaskGroup",
      "Semaphore 并发上限与 httpx 异步请求"
    ]
  ],
  [
    "FastAPI 入门",
    [
      "FastAPI 第一个接口与路由",
      "路径参数、查询参数、请求体与响应模型",
      "依赖注入 Depends",
      "统一异常处理与中间件",
      "lifespan、CORS 与 OpenAPI 文档"
    ]
  ],
  [
    "PostgreSQL 与 ORM",
    [
      "PostgreSQL：建表、约束与 JSONB",
      "SQL：Join、聚合与窗口函数",
      "索引、EXPLAIN 与慢查询",
      "SQLAlchemy 2.0 异步 ORM",
      "Alembic 迁移与事务"
    ]
  ],
  [
    "鉴权与 Redis",
    [
      "JWT 签发与校验",
      "RBAC 权限与多租户数据隔离",
      "Redis 数据结构与缓存",
      "缓存穿透、击穿、雪崩与一致性",
      "Redis 分布式锁与限流"
    ]
  ],
  [
    "异步任务与部署",
    [
      "任务队列：Celery 与 arq 选型",
      "任务重试、幂等与死信",
      "Dockerfile 与 docker compose",
      "Linux 常用命令与 Nginx 反向代理",
      "GitHub Actions CI 与部署到 ECS"
    ]
  ],
  [
    "LangGraph 生产化",
    [
      "Checkpoint 与持久化",
      "Human-in-the-loop：interrupt 与恢复",
      "子图与模块化",
      "流式事件输出",
      "时间旅行与状态回放"
    ]
  ],
  [
    "安全与沙箱",
    [
      "Agent 威胁模型",
      "间接提示注入与防御",
      "Docker 沙箱与资源限制",
      "文件系统与网络隔离",
      "密钥管理与审计日志"
    ]
  ],
  [
    "可观测性与评测",
    [
      "Trace、Span 与 OpenTelemetry",
      "Langfuse 接入",
      "Token 与成本看板",
      "为什么 Agent 难评测",
      "离线评测集与任务成功率"
    ]
  ],
  [
    "实时通信与 Generative UI",
    [
      "SSE 还是 WebSocket",
      "Agent 事件协议设计",
      "断线重连与事件补发",
      "执行过程可视化（React）",
      "JSBridge × AI：把原生能力变成端侧工具"
    ]
  ],
  [
    "性能与成本优化",
    [
      "Agent 时延拆解",
      "并行工具调用与推测执行",
      "上下文压缩与缓存命中",
      "小模型路由",
      "成本预算与熔断"
    ]
  ],
  [
    "高并发实战（140 万用户）",
    [
      "秒杀系统设计",
      "多级缓存架构",
      "接口幂等设计",
      "高可用：超时、重试、隔离",
      "压测与性能定位"
    ]
  ],
  [
    "系统设计（上）",
    [
      "系统设计答题框架",
      "短链系统",
      "Feed 流系统",
      "IM 即时通讯",
      "计数系统：点赞、评论、浏览量"
    ]
  ],
  [
    "系统设计（下）",
    [
      "搜索系统与 Elasticsearch",
      "文件存储与 CDN",
      "开放平台与 API 网关",
      "AI 对话平台设计",
      "RAG 知识库平台设计"
    ]
  ],
  [
    "算法专题（一）",
    [
      "数组与哈希：两数之和 / 移动零",
      "滑动窗口：无重复字符最长子串",
      "链表：反转链表 / 环形链表",
      "二叉树：层序遍历 / 最大深度",
      "回溯：全排列 / 子集"
    ]
  ],
  [
    "算法专题（二）",
    [
      "二分查找：搜索旋转排序数组",
      "堆与 TopK：数组第 K 大",
      "动态规划：爬楼梯 / 零钱兑换",
      "图论：岛屿数量（DFS / BFS）",
      "Hot 100 冲刺：20 分钟解题模板与错题二刷"
    ]
  ],
  [
    "简历与项目包装",
    [
      "简历结构与关键词",
      "用 STAR 讲三场战役",
      "提炼难点与亮点",
      "成果数据化",
      "整理作品集与 GitHub"
    ]
  ],
  [
    "面试冲刺（一）",
    [
      "自我介绍与项目深挖",
      "Java 八股连环问",
      "前端八股连环问",
      "AI 应用八股连环问",
      "行为面试与职业规划"
    ]
  ],
  [
    "面试冲刺（二）",
    [
      "场景题：高并发设计",
      "场景题：线上故障",
      "场景题：技术选型",
      "手写代码题",
      "交叉面与总监面"
    ]
  ],
  [
    "投递与面试（一）",
    [
      "JD 分析与岗位匹配",
      "面试复盘（一）",
      "面试复盘（二）",
      "薄弱点补强（一）",
      "薄弱点补强（二）"
    ]
  ],
  [
    "投递与面试（二）",
    [
      "面试复盘（三）",
      "面试复盘（四）",
      "薄弱点补强（三）",
      "薄弱点补强（四）",
      "高频题再过一遍"
    ]
  ],
  [
    "面试与谈薪",
    [
      "面试复盘（五）",
      "薪资结构：base、股票、年终",
      "谈薪话术",
      "Offer 对比与选择",
      "入职前准备"
    ]
  ],
  [
    "查漏补缺",
    [
      "技术短板补强（一）",
      "技术短板补强（二）",
      "项目短板补强",
      "算法短板补强",
      "表达短板补强"
    ]
  ],
  [
    "年度复盘与下一年",
    [
      "技术选型与决策文档",
      "技术影响力与带人",
      "年度技术栈回顾",
      "下一年路线：资深 / 架构",
      "主线项目最终演示"
    ]
  ]
];
  const MILESTONES = [
  {
    "day": 90,
    "week": 13,
    "text": "Q1 验收：能独立交付 Java 后端需求，拿到组内正向反馈"
  },
  {
    "day": 181,
    "week": 26,
    "text": "Q2 上线：真实业务 AI 微创新 + 准确率 / TTFT / 成本数据"
  },
  {
    "day": 272,
    "week": 39,
    "text": "Q3 双栈上线：FastAPI Sidecar + Evals + 成本优化"
  },
  {
    "day": 335,
    "week": 48,
    "text": "简历终版 + 模拟面试 80 分，开始正式投递大厂"
  },
  {
    "day": 363,
    "week": 52,
    "text": "拿到资深全栈 / AI 应用研发 offer，完成年度复盘"
  }
];
  const PROJECT_TITLES = ["工作台与代码库地图","第一个低风险后端需求","查询聚合接口与单测","异常处理与 Stream 改造","Spring Boot 第一个接口","Spring Boot 分层改造","给 C 端查询接口加索引","MyBatis 复杂查询 + 事务幂等","Redis 缓存 + 鉴权隔离","并发聚合接口","MQ 异步解耦","线上排障与业务全链路复盘","Q1 验收：靠谱全栈","YokeAgent Java 后端骨架 + LLM 接入实验","Spring AI 接入与多模型配置","企业 RAG 知识库原型","Agent 与 MCP 原型","结构化输出与工具调用","模型网关","Embedding 与向量检索服务","RAG 工程与多租户隔离","RAG 评测报告","多轮对话与上下文工程","LangGraph 工作流原型","Java Agent 工程化组件","AI 全栈上线：流式多端 + 真实业务微创新","Python + FastAPI Sidecar 骨架","Sidecar 领域模型：dataclass / 生成器 / 装饰器","Pydantic + pytest 工程化","asyncio 并发与超时","Java 网关 ↔ Python Sidecar 协议","pgvector 知识库","Redis 会话与限流","异步任务与部署","LangGraph 生产化","安全与沙箱","全链路 Trace + Evals 回归","Generative UI + JSBridge","性能与成本优化","高并发治理与压测","系统设计：高并发网关 + 多级缓存","系统设计：AI 网关 / 智能客服","算法专题一验收","算法专题二验收","简历 v2：三场战役","项目深挖：连环追问","模拟面试：Java + AI","投递摸底","面试复盘与补强","谈薪与 Offer","查漏补缺","年度复盘与下一年"];
  const days = [];
  WEEKS.forEach(([theme, topics], wi) => {
    const week = wi + 1;
    const phase = PHASES.find(p => week >= p.weeks[0] && week <= p.weeks[1]);
    topics.forEach((t, i) => days.push({ n: wi * 7 + i + 1, week, phase: phase.id, type: 'learn', title: t, theme }));
    days.push({ n: wi * 7 + 6, week, phase: phase.id, type: 'project', title: '项目 M' + week + '：' + PROJECT_TITLES[wi], theme });
    days.push({ n: wi * 7 + 7, week, phase: phase.id, type: 'review', title: '复盘日：' + theme + '（闭卷 + 模拟面试）', theme });
  });
  days.push({ n: 365, week: 53, phase: 'P4', type: 'review', title: '年度总结与下一年计划', theme: '年度总结' });
  return { START, PHASES, WEEKS, MILESTONES, days };
})();
