// STAR 讲稿检查器：每段说多久、"我"和"我们"的比例、结果里有没有数字
// 中文口语约每秒 4 个字，2 分钟版本 ≈ 480 字，行动段占一半以上
const story = {
  S: '公司内部文档散在飞书和 Git 里，新人找答案平均要问 3 个人，客服重复问题占一半。',
  T: '我负责从 0 到 1 做 AI 知识库问答平台，目标是回答带引用来源，首字延迟控制在 Y 毫秒内。',
  A: '我们先做了切片和向量检索。我设计了混合检索：向量召回加关键词召回，再用重排模型排序；' +
     '我把流式输出改成 SSE 加缓冲区按行解析，解决分包导致的乱码；我们还加了评估集。',
  R: '上线后效果不错，大家都说好用。',
}
const SPEED = 4                                  // 字 / 秒
const BUDGET = { S: [5, 15], T: [5, 15], A: [40, 70], R: [10, 25] } // 每段建议秒数区间

const count = s => (s.match(/[\u4e00-\u9fff]|[a-zA-Z]+|\d+/g) || []).length
let total = 0
for (const [k, text] of Object.entries(story)) {
  const sec = Math.round(count(text) / SPEED)
  total += sec
  const [lo, hi] = BUDGET[k]
  const tip = sec < lo ? '偏短，补细节' : sec > hi ? '偏长，删背景' : '合适'
  console.log(`${k}：约 ${sec} 秒（建议 ${lo}～${hi}）→ ${tip}`)
}
console.log(`合计约 ${total} 秒`)

// 面试官要听"你"做了什么：行动段里"我们"多于"我"，说明个人贡献不清楚
const a = story.A
const we = (a.match(/我们/g) || []).length
const me = (a.match(/我/g) || []).length - we
console.log(`行动段：我 ${me} 次，我们 ${we} 次 → ${me > we ? '个人贡献清楚' : '把"我们"改成你具体做的事'}`)

// 结果段必须有可验证的数字（X%、Y 毫秒是占位，换成你的真实数据）
const hasNum = /\d|[XYZ]\s*(%|毫秒|秒|倍|个)/.test(story.R)
console.log(`结果段有数字：${hasNum ? '是' : '否 → 改成"命中率从 X% 到 Y%"这种可验证的说法'}`)
