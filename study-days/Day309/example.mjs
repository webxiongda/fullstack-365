// 简历关键词覆盖率检查：JD 里的硬关键词，简历里出现了几个？缺哪些？
// 用法：把 JD 和简历文本贴进来，node jd-keywords.mjs
const jd = `岗位：高级全栈工程师（AI 应用方向）
要求：精通 React / TypeScript，熟悉 Node.js；掌握 Java、Spring Boot、MySQL、Redis；
有 RAG、向量数据库、Prompt 工程经验；了解 Kafka 或 RocketMQ；有性能优化和高并发经验优先。`

const resume = `7 年前端，主导 AI 知识库问答平台：React + TypeScript 前端，Spring Boot + MySQL + Redis 后端；
实现 RAG 检索与引用溯源，向量库用 pgvector；首屏 LCP 从 X 秒降到 Y 秒。`

// 关键词表：一个概念可能有多种写法（同义词），命中任意一个就算覆盖
const KEYWORDS = {
  React: ['react'], TypeScript: ['typescript', 'ts'], 'Node.js': ['node.js', 'node'],
  Java: ['java'], 'Spring Boot': ['spring boot', 'springboot'], MySQL: ['mysql'], Redis: ['redis'],
  RAG: ['rag', '检索增强'], 向量数据库: ['向量数据库', '向量库', 'pgvector', 'milvus'],
  Prompt: ['prompt', '提示词'], 消息队列: ['kafka', 'rocketmq', '消息队列', 'mq'],
  性能优化: ['性能优化', 'lcp', 'inp', '首屏'], 高并发: ['高并发', 'qps', '压测'],
}

// 英文词按单词边界匹配，避免 "ts" 命中 "requests"；中文直接包含即可
const hit = (text, word) => /^[a-z.\s]+$/.test(word)
  ? new RegExp(`(^|[^a-z])${word.replace('.', '\\.')}([^a-z]|$)`).test(text)
  : text.includes(word)

const lower = s => s.toLowerCase()
const inJd = Object.keys(KEYWORDS).filter(k => KEYWORDS[k].some(w => hit(lower(jd), w)))
const covered = inJd.filter(k => KEYWORDS[k].some(w => hit(lower(resume), w)))
const missing = inJd.filter(k => !covered.includes(k))

console.log(`JD 关键词 ${inJd.length} 个，简历覆盖 ${covered.length} 个，覆盖率 ${Math.round((covered.length / inJd.length) * 100)}%`)
console.log('已覆盖：' + covered.join('、'))
console.log('缺失：' + missing.join('、'))
// 缺失项只有两种处理：真做过就补进项目描述；没做过就别写，面试会被追问
for (const k of missing) console.log(`- ${k}：做过就写进项目经历，没做过不要硬塞`)
