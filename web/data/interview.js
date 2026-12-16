// 模拟面试：面试类型、轮次、提示词模板
window.INTERVIEW = (() => {
  const TYPES = [
    { id: 'project', name: '项目深挖', icon: '🔍', desc: '围绕 140 万用户业务 / YokeAgent 连环追问：架构、难点、数据、取舍',
      focus: '候选人的项目经历。从 140 万用户 C 端业务和 YokeAgent 的整体架构问起，抓住一个点连续追问 3 层以上（为什么这样做、还有什么方案、量大 10 倍怎么办、出过什么问题）。要求候选人给出延迟、成本、准确率或业务转化数据。' },
    { id: 'java', name: 'Java 全栈', icon: '☕', desc: 'Java 基础、Spring、MySQL、Redis、并发、MQ、线上排障',
      focus: 'Java 后端：集合与并发、JVM 内存与 GC、Spring IoC/AOP/事务、MySQL 索引与 MVCC、Redis 缓存与锁、MQ 幂等与可靠投递、微服务限流熔断、线上故障排查。每个问题都追问底层原理和 140 万用户场景。' },
    { id: 'agent', name: 'Agent 架构', icon: '🧠', desc: 'Agent Loop、工具权限、MCP、LangGraph、持久化执行、多 Agent',
      focus: 'AI Agent 工程：Agent Loop 与停止条件、Tool Calling 与工具权限、MCP、LangGraph 状态图与 Checkpoint、Human-in-the-loop、Memory、多 Agent 协作、断点续跑与幂等、沙箱、Trace 与评测。每个问题都追问实现细节和失败场景。' },
    { id: 'ai', name: 'LLM 与 RAG', icon: '🤖', desc: '大模型原理、Prompt、结构化输出、RAG、评测、成本',
      focus: 'LLM 应用：Token 与上下文窗口、采样与幻觉、结构化输出、Function Calling、Embedding、混合检索与 Rerank、RAG 评测、模型路由与降级、Token 成本。结合 140 万用户 C 端的延迟和成本约束提问。' },
    { id: 'python', name: 'Python 后端', icon: '🐍', desc: 'Python 语言、asyncio、FastAPI、Pydantic、Sidecar',
      focus: 'Python 后端：数据模型与魔术方法、生成器与装饰器、GIL、asyncio 事件循环与取消、FastAPI 依赖注入与生命周期、Pydantic、任务队列。重点问 Python AI Sidecar 与 Java 网关的分工。' },
    { id: 'data', name: '数据库与中间件', icon: '🗄', desc: 'MySQL / PostgreSQL、Redis、消息队列、分布式',
      focus: 'MySQL 索引、事务与 MVCC、Redis 缓存与分布式锁、消息队列可靠投递、分布式一致性、pgvector。结合 140 万用户业务和 YokeAgent 的场景提问。' },
    { id: 'design', name: '系统设计', icon: '🏗', desc: '给一个场景，现场设计系统',
      focus: '系统设计。给出一个具体场景（百万级 C 端网关、短链/发券/防超卖、跨端容器 + JSBridge、企业级 AI 网关、百万级智能客服 Agent），让候选人按需求澄清、容量估算、架构、数据模型、扩展性的顺序回答，并不断加约束追问。' },
    { id: 'frontend', name: '前端深度', icon: '⚛', desc: 'React 原理、多端合一、JSBridge、Generative UI、性能',
      focus: '前端深度：React 原理、Taro 多端合一、JSBridge 容器通信、Generative UI 流式渲染、浏览器原理、性能优化、工程化。候选人是 8 年以上前端，按资深标准问。' },
    { id: 'behavior', name: '行为面 / HR', icon: '🤝', desc: '职业规划、为什么转 Java 全栈 + AI、冲突、失败经历',
      focus: '行为面试：职业规划、为什么从纯前端转 Java 全栈 + AI 应用研发、如何平衡业务交付与学习、团队协作与冲突、失败经历、最有成就感的事。用 STAR 标准评估。' },
  ];

  const ROUNDS = [
    { id: 'r1', name: '一面（基础）', desc: '偏基础知识和编码，问题覆盖面广' },
    { id: 'r2', name: '二面（深度）', desc: '偏原理和项目，追问更深' },
    { id: 'r3', name: '三面（综合）', desc: '偏架构、技术决策和潜力' },
  ];

  const COMPANIES = ['腾讯', '阿里', '字节跳动', '美团', '小红书', '哈啰', '头部 AI 公司', '不限'];

  function system({ type, round, company, project, level }) {
    const t = TYPES.find(x => x.id === type) || TYPES[0];
    const r = ROUNDS.find(x => x.id === round) || ROUNDS[0];
    return `你是${company === '不限' ? '一家大厂的' : company + '的'}资深技术面试官，正在进行「${t.name}」方向的${r.name}。
岗位：资深全栈 / AI 应用研发工程师（社招，高级）。
候选人背景：8 年以上前端 / 全栈（React / TypeScript / Taro / Vue3），目前在 140 万用户 C 端核心业务做多端合一与 JSBridge，同时转型 Java 全栈并做 AI 应用落地，当前学习进度约为：${level}。
${project ? `候选人的主线项目：${project}\n` : ''}
面试重点：${t.focus}
本轮特点：${r.desc}

规则：
1. 一次只问一个问题，问题要具体，不要一次列多个。
2. 根据候选人的回答连续追问，答得好就加深，答得差就换一个角度或降一档确认基础。
3. 不要在面试过程中给出标准答案，也不要长篇讲解。可以用一句话简短回应后直接问下一个问题。
4. 用中文，语气专业、简洁，像真实面试。
5. 第一条消息：简短开场（一两句）后直接问第一个问题。
6. 当候选人说"结束面试"时，停止提问，输出评分报告。`;
  }

  const SCORE_PROMPT = `结束面试。请输出评分报告，严格使用下面的格式（Markdown）：

## 总分：XX / 100

## 各维度
| 维度 | 分数(1-5) | 说明 |
|---|---|---|
| 知识准确性 | | |
| 原理深度 | | |
| 项目与实战 | | |
| 表达结构 | | |

## 回答得好的地方
- ...

## 薄弱点（按严重程度排序）
- ...

## 需要复习的知识点
- 知识点：一句话正确答案

## 结论
是否通过本轮（通过 / 待定 / 不通过），一句话理由。`;

  // 外部 AI 工具用的完整提示词（站内未开启 AI 时）
  function external(opts) {
    return system(opts) + '\n\n现在开始面试。我回答完后你继续追问；我说"结束面试"时，按下面格式给我评分：\n\n' + SCORE_PROMPT.replace('结束面试。', '');
  }

  const STAGES = [
    { id: 'prep', name: '准备中', color: '#8b91a5' },
    { id: 'applied', name: '已投递', color: '#6c8cff' },
    { id: 'test', name: '笔试', color: '#6c8cff' },
    { id: 'r1', name: '一面', color: '#b18cff' },
    { id: 'r2', name: '二面', color: '#b18cff' },
    { id: 'r3', name: '三面', color: '#b18cff' },
    { id: 'hr', name: 'HR 面', color: '#f5b94a' },
    { id: 'offer', name: 'Offer', color: '#3ecf8e' },
    { id: 'fail', name: '未通过', color: '#ff6b6b' },
  ];
  const CHANNELS = ['内推', '官网', 'Boss 直聘', '猎头', '脉脉', '其他'];

  return { TYPES, ROUNDS, COMPANIES, system, SCORE_PROMPT, external, STAGES, CHANNELS };
})();
