// 系统设计失分点：不估算就画架构。这里把"AI 知识库问答"从 DAU 一路算到机器数和存储
const input = {
  dau: 2_000_000,        // 日活
  askPerUser: 5,         // 每人每天提问次数
  peakFactor: 3,         // 峰值 / 平均，按经验取 3
  cacheHit: 0.3,         // 语义缓存命中率，命中就不调模型
  llmLatencySec: 4,      // 一次流式回答平均占用连接 4 秒
  connPerPod: 500,       // 单个网关实例能扛的并发流式连接（压测得出）
  tokensPerAsk: 1500,    // 输入 + 输出 token
  docs: 5_000_000,       // 知识库文档数
  chunksPerDoc: 20,      // 每篇切成 20 块
  dim: 1024,             // 向量维度，float32 每维 4 字节
}
const fmt = n => n >= 1e8 ? +(n / 1e8).toFixed(1) + ' 亿' : n >= 1e4 ? +(n / 1e4).toFixed(1) + ' 万' : String(Math.round(n))
const GB = b => (b / 1024 ** 3).toFixed(0) + ' GB'

const daily = input.dau * input.askPerUser
const avgQps = daily / 86400
const peakQps = avgQps * input.peakFactor
const llmQps = peakQps * (1 - input.cacheHit)
// 并发连接 = QPS × 每个请求占用时长（利特尔法则），流式接口按这个算实例数，而不是按 QPS
const concurrent = llmQps * input.llmLatencySec
const pods = Math.max(2, Math.ceil(concurrent / input.connPerPod * 1.5)) // 留 50% 余量，至少 2 个保高可用
const tokensPerDay = daily * (1 - input.cacheHit) * input.tokensPerAsk
const vectors = input.docs * input.chunksPerDoc
const vecBytes = vectors * input.dim * 4

console.log(`日请求：${fmt(daily)}，平均 QPS ${avgQps.toFixed(0)}，峰值 QPS ${peakQps.toFixed(0)}`)
console.log(`打到模型的峰值 QPS：${llmQps.toFixed(0)}（缓存挡掉 ${input.cacheHit * 100}%）`)
console.log(`峰值并发流式连接：${concurrent.toFixed(0)} → 网关实例 ${pods} 个`)
console.log(`每天 token：${fmt(tokensPerDay)}`)
console.log(`向量条数：${fmt(vectors)}，原始向量 ${GB(vecBytes)}（不含索引，HNSW 再加约 1.5 倍）`)
// 结论：向量放单机内存不现实，要分片或做量化（int8 后变成 1/4）
console.log(`int8 量化后：${GB(vecBytes / 4)}，按 64 GB 一台需要 ${Math.ceil(vecBytes / 4 * 1.5 / (64 * 1024 ** 3))} 台`)
