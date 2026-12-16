// 项目深挖复盘打分：把面试里"问了什么 / 我怎么答的"贴进来，按 5 个维度检查失分点
const RUBRIC = [ // 维度、检测规则、没做到时要补什么
  { name: '数字', re: /\d+(\.\d+)?\s*(ms|%|倍|万|qps|条|次)/i, fix: '补一个量化结果：前后对比 + 怎么测的' },
  { name: '我做的', re: /我(负责|设计|主导|定位|发现|决定|写了|改成)/, fix: '把"我们"改成"我"：说清你本人做了哪一步' },
  { name: '取舍', re: /(对比|而不是|放弃|没选|权衡|代价)/, fix: '补方案对比：至少说一个备选方案和为什么没选' },
  { name: '难点', re: /(坑|难点|问题是|踩到|没想到|边界)/, fix: '补一个真实踩过的坑和你怎么发现的' },
  { name: '验证', re: /(压测|监控|灰度|回滚|对账|告警|ab)/i, fix: '补验证手段：上线后靠什么确认有效、出问题怎么退' },
]

function review(item) {
  const miss = RUBRIC.filter(r => !r.re.test(item.answer))
  return { score: RUBRIC.length - miss.length, miss }
}

// 一场真实面试的记录（脱敏后）
const records = [
  { q: '你们知识库的缓存是怎么做的？', answer: '我们用了 Redis，加了缓存之后快了很多。' },
  { q: '语义缓存误命中怎么办？', answer: '我设计了相似度阈值 0.92，问题是阈值太低会答非所问，我对比过 0.85 和 0.95，0.95 命中率只有 6%，最后选 0.92，上线后监控误命中率。' },
  { q: '为什么文档入库用 MQ？', answer: '我决定改成 MQ 异步入库，没选同步重试是因为大文件解析要 40 秒，网关会超时，失败率从 3% 降到 0.1%。' },
]

let sum = 0
records.forEach((it, i) => {
  const { score, miss } = review(it)
  sum += score
  console.log(`Q${i + 1} ${it.q} → ${score}/5`)
  miss.forEach(m => console.log(`  缺「${m.name}」：${m.fix}`))
})
const avg = sum / records.length
console.log(`平均 ${avg.toFixed(1)}/5，${avg >= 4 ? '项目讲法基本过关' : '先按"缺什么"改讲稿，再找人模拟一轮'}`)
// 统计哪个维度丢得最多：下次面试前优先补它
const lost = RUBRIC.map(r => [r.name, records.filter(it => !r.re.test(it.answer)).length])
const max = Math.max(...lost.map(l => l[1]))
console.log(`最常丢分：${lost.filter(l => l[1] === max).map(l => l[0]).join('、')}（各 ${max} 题）`)
