// 难点亮点打分：一个能讲 5 分钟的难点，要有"问题量化、根因、方案对比、结果"四件套
// 每条候选用正则检查，缺什么就补什么；分数最高的 2～3 条写进简历
const candidates = [
  '用 React + TypeScript 开发了对话页面，支持 Markdown 渲染。',
  '流式输出时每个 token 都 setState，1000 条消息时输入卡顿；定位原因是每次更新整列表重渲染，' +
    '对比了节流和 requestAnimationFrame 合并两种方案，选了 rAF 合并 + 虚拟滚动，INP 从 X 毫秒降到 Y 毫秒。',
  '检索命中率不高，因为纯向量检索对专有名词不敏感，加了 BM25 关键词召回做混合检索，命中率从 X% 提升到 Y%。',
  '接入了 Redis 缓存，系统性能得到很大提升。',
]

// 四个要素：每个要素一个正则，命中就得分
const RULES = [
  ['问题量化', /\d+\s*(条|个|次|毫秒|秒|%)|卡顿|超时|不高|慢/],
  ['根因', /因为|原因|定位|根因/],
  ['方案对比', /对比|而不是|备选|两种方案|放弃/],
  ['结果数据', /从\s*\S+\s*(降|提升|升)到|[XYZ]\s*(%|毫秒)|\d+\s*%/],
]

const scored = candidates.map((text, i) => {
  const got = RULES.filter(([, re]) => re.test(text)).map(([name]) => name)
  const miss = RULES.map(([name]) => name).filter(n => !got.includes(n))
  return { id: i + 1, score: got.length, miss }
})

// 分数高的排前面，同分按原顺序
scored.sort((a, b) => b.score - a.score || a.id - b.id)
for (const s of scored) {
  const level = s.score === 4 ? '能当主亮点' : s.score >= 2 ? '补齐后可用' : '只是功能描述'
  console.log(`候选 ${s.id}：${s.score}/4 ${level}${s.miss.length ? '，缺 ' + s.miss.join('、') : ''}`)
}
