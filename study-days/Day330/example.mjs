// JD 关键词匹配打分：必须项权重 3、加分项权重 1，同义词归一后看简历覆盖了多少
const SYNONYMS = { // 同义词 → 标准词，JD 和简历写法不一样也能对上
  'springboot': 'spring boot', 'k8s': 'kubernetes', 'llm': '大模型',
  'retrieval-augmented': 'rag', '检索增强': 'rag', '向量库': '向量数据库', 'ts': 'typescript',
}
// 英文词两边不能紧挨字母：防止 ts 误伤 results、java 误命中 javascript
const word = k => new RegExp(`(?<![a-z])${k.replace(/[.+]/g, '\\$&')}(?![a-z])`, 'g')
const norm = s => {
  let t = s.toLowerCase()
  for (const [k, v] of Object.entries(SYNONYMS)) t = t.replace(word(k), v)
  return t
}

const jd = {
  title: '字节 · AI 应用高级全栈',
  must: ['java', 'spring boot', 'mysql', 'redis', 'rag', '大模型', 'typescript'], // 任职要求
  plus: ['agent', '向量数据库', 'kafka', 'kubernetes', '性能优化', '高并发'], // 加分项
}
const resume = `7 年前端，2 年全栈，熟悉 JavaScript。TS + React，Java / SpringBoot 后端，MySQL、Redis 缓存。
主导 AI 知识库：检索增强问答、向量库选型、LLM 网关，问答 P99 从 2300ms 降到 420ms（性能优化）。`

function score(jd, resume) {
  const text = norm(resume)
  const hit = k => word(norm(k)).test(text)
  const rows = [...jd.must.map(k => ({ k, w: 3, type: '必须' })), ...jd.plus.map(k => ({ k, w: 1, type: '加分' }))]
  const total = rows.reduce((s, r) => s + r.w, 0)
  const got = rows.filter(r => hit(r.k)).reduce((s, r) => s + r.w, 0)
  const missMust = rows.filter(r => r.type === '必须' && !hit(r.k)).map(r => r.k)
  const missPlus = rows.filter(r => r.type === '加分' && !hit(r.k)).map(r => r.k)
  const pct = Math.round((got / total) * 100)
  // 必须项缺 2 个以上：先补再投；否则按分数分档
  const level = missMust.length >= 2 ? 'C 先补再投' : pct >= 75 ? 'A 马上投' : pct >= 60 ? 'B 改简历后投' : 'C 先补再投'
  return { pct, got, total, missMust, missPlus, level }
}

const r = score(jd, resume)
console.log(`岗位：${jd.title}`)
console.log(`得分：${r.got}/${r.total}（${r.pct}%）`)
console.log(`缺必须项：${r.missMust.join('、') || '无'}`)
console.log(`缺加分项：${r.missPlus.join('、') || '无'}`)
console.log(`结论：${r.level}`)

// 第二份 JD：同一份简历，岗位换成偏基础架构的
const jd2 = { title: '阿里 · 后端基础架构', must: ['java', 'jvm', 'kafka', 'kubernetes', '高并发'], plus: ['go', 'mysql'] }
const r2 = score(jd2, resume)
console.log(`岗位：${jd2.title} → ${r2.pct}%，缺必须项 ${r2.missMust.length} 个，${r2.level}`)
