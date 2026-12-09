// 365 天计划：52 周 × 7 天 + 第 365 天年度总结
// 双线并行：
//   每周第 1～5 天：课程日（1 小时课 + 1 道算法 20～30 分钟）——Java / 后端 / 面试知识
//   每周第 6 天：项目日（3 小时）——主线项目里程碑，前 12 周用 TypeScript 做 AI 项目
//   每周第 7 天：复盘日（2 小时）——闭卷周测 + AI 模拟面试
window.PLAN = (() => {
  const START = '2026-12-09';

  const PHASES = [
    { id: 'P1', name: 'Java 基础 × AI 项目起步', weeks: [1, 6], color: '#3ecf8e',
      goal: '工作日：能写 300 行以内的 Java 程序；项目日：TS 版 AI 对话 + 登录跑通' },
    { id: 'P2', name: '后端工程 × AI 项目上线', weeks: [7, 12], color: '#6c8cff',
      goal: '工作日：Spring Boot + MySQL + Redis；项目日：RAG + Agent 上线，第 12 周开始投 AI 应用 / 大前端岗' },
    { id: 'P3', name: 'AI 原理 × 后端迁到 Java', weeks: [13, 26], color: '#b18cff',
      goal: '工作日：LLM / RAG / Agent 原理和 Spring 原理、并发；项目日：项目后端迁到 Spring Boot，Node 做 BFF' },
    { id: 'P4', name: '大厂深水区 × 高并发改造', weeks: [27, 40], color: '#f5b94a',
      goal: '工作日：JVM、MySQL、MQ、分布式、系统设计；项目日：MQ、多级缓存、压测报告' },
    { id: 'P5', name: '资深全栈 × 求职冲刺', weeks: [41, 52], color: '#ff6b6b',
      goal: '前端深度 + 八股二轮 + 高频模拟面试，拿到大厂高级全栈 / AI 应用岗 offer' },
  ];

  // [周主题, [第 1～5 天课程]]
  const WEEKS = [
    ['Java 语法速通', ['JDK/JVM 与 Hello World', '基本类型与运算陷阱', 'String 与 equals', '包装类、自动装箱与 NPE', '控制流、数组、方法与值传递']],
    ['面向对象（上）', ['类与对象、封装、static', '继承、重写与多态', '接口、抽象类与 record', '包、访问修饰符与 import', 'Object 类：equals / hashCode / toString']],
    ['面向对象（下）+ 泛型', ['枚举 enum', '内部类、匿名类', '泛型类与泛型方法', '泛型通配符与类型擦除', 'final 与不可变对象']],
    ['集合框架', ['ArrayList 与 LinkedList', 'HashMap 用法', 'HashMap 原理：哈希、扩容、红黑树', 'HashSet / TreeMap / LinkedHashMap', 'Iterator、fail-fast 与 Collections']],
    ['异常、Lambda 与 Stream', ['异常体系与受检异常', 'try-with-resources 与自定义异常', 'Lambda 与函数式接口', 'Stream API（上）：map / filter / collect', 'Stream API（下）：groupingBy 与 Optional']],
    ['Java 工程化', ['Maven 坐标与依赖管理', 'Maven 生命周期与多模块', '日志 SLF4J + Logback', 'JUnit 5 单元测试', 'Java 8 → 21 新特性速览']],
    ['Spring Boot 入门', ['IoC / DI 概念与第一个项目', '@RestController 与路由', '请求参数、@RequestBody 与 DTO', '统一返回体与全局异常处理', '参数校验 Validation']],
    ['Spring Boot 进阶', ['配置文件与 Profile', '分层架构 Controller / Service / Mapper', '拦截器、过滤器与 CORS', '文件上传下载', '接口文档 Swagger / Knife4j']],
    ['MySQL 基础', ['建库建表与数据类型', 'CRUD 与条件查询', '聚合、分组、排序、分页', '多表 Join 与子查询', '索引入门与 EXPLAIN']],
    ['持久层', ['JDBC 与连接池 HikariCP', 'MyBatis 映射与动态 SQL', 'MyBatis-Plus CRUD 与条件构造器', '分页插件与逻辑删除', '@Transactional 与事务失效场景']],
    ['鉴权与安全', ['Session、Token 与 JWT', 'Spring Security 过滤器链', 'JWT 登录完整实现', 'RBAC 权限模型', 'Web 安全：XSS、CSRF、SQL 注入、越权']],
    ['Redis', ['五大数据结构与使用场景', 'Spring 集成 Redis 做缓存', '缓存穿透、击穿、雪崩', '缓存与数据库一致性', '分布式锁与 Redisson']],
    ['LLM 原理（面试向）', ['Transformer 与 Token、上下文窗口', '采样参数：温度、top_p 与幻觉', 'Prompt 工程与结构化输出', 'Function Calling 原理', '流式输出 SSE 协议细节']],
    ['Spring AI', ['用 Java HttpClient 调大模型', 'Spring AI ChatClient 与模型配置', '对话记忆 ChatMemory', '工具调用 @Tool', 'Advisor 与可观测性']],
    ['RAG 原理（面试向）', ['Embedding 与向量相似度', '切片策略与元数据', '混合检索与重排 Rerank', '查询改写与多路召回', 'RAG 评估：召回率与忠实度']],
    ['Agent 与 MCP（面试向）', ['Agent 与 ReAct 模式', '任务规划与多工具编排', 'MCP 协议原理', 'Agent 记忆与长上下文', 'Agent 安全：提示注入与权限']],
    ['Spring 原理（上）', ['IoC 容器与 BeanDefinition', 'Bean 生命周期', '循环依赖与三级缓存', 'AOP 与动态代理（JDK / CGLIB）', '事务传播行为与实现原理']],
    ['Spring 原理（下）', ['Spring Boot 自动装配', '手写一个 Starter', 'Spring MVC 请求处理流程', 'Spring 中的设计模式', 'Spring 面试题串讲']],
    ['并发（上）', ['线程创建与生命周期', 'synchronized 与锁升级', 'volatile 与 JMM', 'CAS 与原子类', 'ThreadLocal 与内存泄漏']],
    ['并发（中）', ['AQS 原理', 'ReentrantLock 与 Condition', 'CountDownLatch / Semaphore / CyclicBarrier', 'ConcurrentHashMap 原理', '阻塞队列']],
    ['并发（下）', ['线程池参数与拒绝策略', '线程池调优与监控', 'CompletableFuture 编排', '虚拟线程（Java 21）', '死锁排查与并发实战']],
    ['Linux 与网络', ['Linux 常用命令与线上排障', 'TCP 三次握手与四次挥手', 'HTTP/1.1、HTTP/2、HTTP/3 与 HTTPS', 'DNS、CDN 与负载均衡', '网络面试题串讲']],
    ['Node.js 与 BFF', ['Node 事件循环与 Stream', 'NestJS / Hono 对照 Spring', 'BFF 层设计与接口聚合', 'Next.js SSR / RSC 原理', 'Node 与 Java 的分工']],
    ['设计模式与代码质量', ['创建型模式', '结构型模式', '行为型模式', 'SOLID 原则与重构', 'Code Review 与整洁代码']],
    ['DevOps', ['Dockerfile 最佳实践', 'CI/CD：GitHub Actions', 'Nginx 配置与 HTTPS', '日志、监控、告警 Prometheus', 'K8s 核心概念']],
    ['AI 应用面试串讲', ['LLM 原理高频题', 'RAG 高频题', 'Agent 与 MCP 高频题', 'AI 工程化：成本、延迟、评估', 'AI 场景设计题']],
    ['JVM（上）', ['运行时内存区域', '对象创建与内存布局', '类加载与双亲委派', '垃圾判定与四种引用', 'GC 算法']],
    ['JVM（下）', ['垃圾收集器 CMS / G1 / ZGC', 'GC 日志与调优参数', 'OOM 排查实战', 'CPU 飙高排查：jstack / Arthas', 'JVM 面试题串讲']],
    ['MySQL 原理（上）', ['InnoDB 架构与 B+ 树', '聚簇索引、回表、覆盖索引', '最左前缀与索引失效', 'EXPLAIN 深入与慢 SQL 优化', '深分页优化']],
    ['MySQL 原理（下）', ['ACID 与隔离级别', 'MVCC 原理', '行锁、间隙锁、临键锁', 'redo / undo / binlog 与两阶段提交', '主从复制、读写分离、分库分表']],
    ['消息队列', ['MQ 作用与选型', 'RocketMQ / Kafka 架构', '消息不丢失：可靠投递', '幂等与重复消费', '顺序消息、延迟消息、消息积压']],
    ['分布式', ['CAP 与 BASE', '分布式 ID', '分布式事务：2PC / TCC / Saga / 本地消息表', '分布式锁方案对比', '一致性哈希']],
    ['微服务', ['服务拆分原则', '注册中心与配置中心 Nacos', '网关 Spring Cloud Gateway', 'OpenFeign 与负载均衡', '限流、熔断、降级 Sentinel']],
    ['高并发实战', ['秒杀系统设计', '多级缓存架构', '接口幂等设计', '高可用：超时、重试、隔离', '压测与性能定位']],
    ['操作系统与 IO', ['进程、线程与协程', '内存管理与虚拟内存', 'IO 模型：BIO / NIO / epoll', 'Netty 入门', '零拷贝与 Reactor 模型']],
    ['系统设计（上）', ['系统设计答题框架', '短链系统', 'Feed 流系统', 'IM 即时通讯', '计数系统：点赞、评论、浏览量']],
    ['系统设计（下）', ['搜索系统与 Elasticsearch', '文件存储与 CDN', '开放平台与 API 网关', 'AI 对话平台设计', 'RAG 知识库平台设计']],
    ['后端面试串讲', ['Java 基础 + 集合高频 30 题', '并发 + JVM 高频 30 题', 'MySQL + Redis 高频 30 题', 'Spring + 分布式高频 30 题', '场景题：线上故障排查']],
    ['AI 进阶', ['多 Agent 协作', '微调、RAG、Prompt 的取舍', '模型评估与 A/B 实验', '多模态应用', 'AI 安全与合规']],
    ['简历与项目包装', ['简历结构与关键词', '用 STAR 讲主线项目', '提炼难点与亮点', '成果数据化', '整理作品集与 GitHub']],
    ['前端深度复盘（上）', ['React Fiber 与调度', 'Hooks 原理与闭包陷阱', '状态管理方案对比', 'Vue 3 响应式与编译优化', '前端原理题串讲']],
    ['前端深度复盘（下）', ['性能优化体系与 Web Vitals', '工程化：Vite / Webpack / Monorepo', '前端监控与埋点', '微前端与跨端', '前端架构表达']],
    ['八股二轮（Java）', ['Java 基础与集合闭卷', '并发闭卷', 'JVM 闭卷', 'Spring 闭卷', '错题本清零']],
    ['八股二轮（数据与中间件）', ['MySQL 闭卷', 'Redis 闭卷', 'MQ 闭卷', '分布式与微服务闭卷', '错题本清零']],
    ['系统设计二轮', ['限时设计：秒杀', '限时设计：Feed 流', '限时设计：IM', '限时设计：AI 对话平台', '限时设计：开放平台']],
    ['面试冲刺（一）', ['自我介绍与项目深挖', 'Java 八股连环问', '前端八股连环问', 'AI 应用八股连环问', '行为面试与职业规划']],
    ['面试冲刺（二）', ['场景题：高并发设计', '场景题：线上故障', '场景题：技术选型', '手写代码题', '交叉面与总监面']],
    ['投递与面试（一）', ['JD 分析与岗位匹配', '面试复盘（一）', '面试复盘（二）', '薄弱点补强（一）', '薄弱点补强（二）']],
    ['投递与面试（二）', ['面试复盘（三）', '面试复盘（四）', '薄弱点补强（三）', '薄弱点补强（四）', '高频题再过一遍']],
    ['面试与谈薪', ['面试复盘（五）', '薪资结构：base、股票、年终', '谈薪话术', 'Offer 对比与选择', '入职前准备']],
    ['查漏补缺', ['技术短板补强（一）', '技术短板补强（二）', '项目短板补强', '算法短板补强', '表达短板补强']],
    ['资深之路', ['技术选型与决策文档', '技术影响力与带人', '年度技术栈回顾', '下一年路线：资深 / 架构', '主线项目最终演示']],
  ];

  // 里程碑按"第几周的项目日"计算，day = (周 - 1) × 7 + 6
  const MS = [
    [4, 'AI 对话 + 登录 + 多会话跑通（TS 版）'],
    [8, 'RAG 知识库问答可用，回答带引用来源'],
    [12, 'AI 项目 v1 上线 ECS，简历 v1，开始投 AI 应用 / 大前端岗'],
    [26, '后端迁到 Spring Boot，Java 版 v2 上线，开始冲高级全栈'],
    [40, '高并发改造完成，拿到压测前后对比数据'],
    [44, '简历终版，作品集完成，集中投大厂'],
    [52, '拿到目标 offer，制定资深路线'],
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
  days.push({ n: 365, week: 53, phase: 'P5', type: 'review', title: '年度总结与下一年计划', theme: '年度总结' });

  return { START, PHASES, WEEKS, MILESTONES, days };
})();
