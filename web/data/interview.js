// 模拟面试：面试类型、轮次、提示词模板
window.INTERVIEW = (() => {
  const TYPES = [
    { id: 'project', name: '项目深挖', icon: '🔍', desc: '围绕你的主线项目连环追问：架构、难点、数据、取舍',
      focus: '候选人的项目经历。从整体架构问起，抓住一个点连续追问 3 层以上（为什么这样做、还有什么方案、量大 10 倍怎么办、出过什么问题）。' },
    { id: 'java', name: 'Java 后端八股', icon: '☕', desc: 'Java 基础、集合、并发、JVM、Spring',
      focus: 'Java 基础、集合、并发、JVM、Spring 原理。每个问题都要追问底层原理和实际场景。' },
    { id: 'data', name: '数据库与中间件', icon: '🗄️', desc: 'MySQL、Redis、消息队列、分布式',
      focus: 'MySQL 索引与事务、Redis、消息队列、分布式锁与分布式事务。结合业务场景提问。' },
    { id: 'frontend', name: '前端深度', icon: '⚛️', desc: 'React / Vue 原理、性能优化、工程化',
      focus: '前端深度：框架原理、浏览器原理、性能优化、工程化、前端架构。候选人是 7 年以上前端，按资深标准问。' },
    { id: 'ai', name: 'AI 应用', icon: '🤖', desc: 'LLM、RAG、Agent、MCP、AI 工程化',
      focus: 'AI 应用开发：大模型原理、Prompt、RAG 检索与评估、Agent 与工具调用、MCP、成本与延迟优化、幻觉控制。' },
    { id: 'design', name: '系统设计', icon: '🏗️', desc: '给一个场景，现场设计系统',
      focus: '系统设计。先给出一个具体场景（如秒杀、Feed 流、IM、AI 对话平台），让候选人按需求澄清、容量估算、架构、数据模型、扩展性的顺序回答，并不断加约束追问。' },
    { id: 'behavior', name: '行为面 / HR', icon: '🤝', desc: '职业规划、冲突、失败经历、为什么转全栈',
      focus: '行为面试：职业规划、为什么从前端转全栈、团队协作与冲突、失败经历、最有成就感的事。用 STAR 标准评估。' },
  ];

  const ROUNDS = [
    { id: 'r1', name: '一面（基础）', desc: '偏基础知识和编码，问题覆盖面广' },
    { id: 'r2', name: '二面（深度）', desc: '偏原理和项目，追问更深' },
    { id: 'r3', name: '三面（综合）', desc: '偏架构、技术决策和潜力' },
  ];

  const COMPANIES = ['字节跳动', '阿里巴巴', '腾讯', '百度', '美团', '不限'];

  function system({ type, round, company, project, level }) {
    const t = TYPES.find(x => x.id === type) || TYPES[0];
    const r = ROUNDS.find(x => x.id === round) || ROUNDS[0];
    return `你是${company === '不限' ? '一线互联网大厂' : company}的资深技术面试官，正在进行「${t.name}」方向的${r.name}。
岗位：高级全栈工程师 / AI 应用开发工程师。
候选人背景：7 年以上高级前端（React / TypeScript / Vue3），正在系统学习 Java 后端和 AI 应用开发，当前学习进度约为：${level}。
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
