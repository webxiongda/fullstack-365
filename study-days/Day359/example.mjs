// 巴士系数（bus factor）：一个模块有几个人能独立维护。等于 1 就是单点，这个人请假项目就停
// 资深工程师的影响力之一：把"只有我会"变成"团队都会"
const team = ['熊', '小王', '老李', '小陈']
const owners = {
  登录鉴权: ['熊'],
  'RAG 检索': ['熊', '小王'],
  'SSE 流式网关': ['熊'],
  'MQ 订单消费': ['老李', '小王', '熊'],
  压测脚本: ['老李'],
}

// 团队整体的巴士系数 = 所有模块里懂的人最少的那个
const teamBus = o => Math.min(...Object.values(o).map(list => list.length))
// 每个人当前要负责的模块数，用来平衡负载，别把新人压垮
const loadOf = (o, p) => Object.values(o).filter(list => list.includes(p)).length

console.log('现状：')
for (const [m, list] of Object.entries(owners)) {
  console.log(`  ${m}：巴士系数 ${list.length}${list.length === 1 ? '  ⚠ 单点：' + list[0] : ''}`)
}
console.log(`团队巴士系数 = ${teamBus(owners)}`)

// 结对计划：每个单点模块配一个学习者，选当前负载最低的人（同负载按名单顺序）
const plan = structuredClone(owners)
const pairs = []
for (const [m, list] of Object.entries(owners)) {
  if (list.length > 1) continue
  const learner = team.filter(p => !plan[m].includes(p)).sort((a, b) => loadOf(plan, a) - loadOf(plan, b))[0]
  plan[m].push(learner)
  pairs.push([m, list[0], learner])
}

console.log('\n结对计划（每个模块 3 周）：')
for (const [m, mentor, learner] of pairs) {
  console.log(`  ${m}：${mentor} → ${learner}  第1周结对写，第2周${learner}主写${mentor}Review，第3周${learner}独立值班`)
}
console.log(`\n计划完成后团队巴士系数 = ${teamBus(plan)}`)
console.log('负载：' + team.map(p => `${p} ${loadOf(plan, p)}`).join('，'))
