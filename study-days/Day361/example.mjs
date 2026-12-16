// 下一年路线：先算清楚一年到底有多少学习时间，再按优先级装目标，装不下的写进"不做清单"
const HOURS_PER_WEEK = 8 // 上班后每周能稳定投入的时间
const WEEKS = 48 // 一年留 4 周给假期和突发情况
const BUFFER = 0.2 // 再留 20% 缓冲，计划永远会延期
const capacity = Math.floor(HOURS_PER_WEEK * WEEKS * (1 - BUFFER))

// P0 必须做（和资深晋升直接相关），P1 应该做，P2 有空再做
const goals = [
  { name: '主导一个跨团队技术方案并落地', hours: 80, p: 0 },
  { name: 'AI Agent 工程化：评测集、可观测、成本控制', hours: 90, p: 0 },
  { name: '技术博客 12 篇 + 内部分享 2 次', hours: 48, p: 0 },
  { name: '分布式深入：Raft、分布式事务手写实现', hours: 100, p: 1 },
  { name: 'K8s 与云原生：自己搭一套集群跑项目', hours: 80, p: 1 },
  { name: '读源码：Spring 和 Netty', hours: 60, p: 2 },
  { name: '第二门后端语言 Go', hours: 120, p: 2 },
]

// 先按优先级，同优先级先放小的（小目标先完成，更容易保持节奏）
const sorted = [...goals].sort((a, b) => a.p - b.p || a.hours - b.hours)
const quarter = Math.floor(capacity / 4) // 每个季度可用小时数
let used = 0
const doList = []
const notDo = []
for (const g of sorted) {
  if (used + g.hours > capacity) { notDo.push(g); continue }
  // 目标从第几个季度开始：看它之前已经排了多少小时
  doList.push({ ...g, q: Math.min(4, Math.floor(used / quarter) + 1) })
  used += g.hours
}

console.log(`可用时间：${HOURS_PER_WEEK} 小时/周 × ${WEEKS} 周 × ${1 - BUFFER} = ${capacity} 小时，每季度 ${quarter} 小时`)
console.log('要做：')
for (const g of doList) console.log(`  Q${g.q} 开始 · P${g.p} · ${g.hours}h · ${g.name}`)
console.log(`已排 ${used} 小时，剩余 ${capacity - used} 小时`)
console.log('不做清单（明年明确不碰）：')
for (const g of notDo) console.log(`  P${g.p} · ${g.hours}h · ${g.name}`)
const p0Missing = notDo.filter(g => g.p === 0)
console.log(p0Missing.length ? '❌ 有 P0 没排进去，必须砍目标或加时间' : '✅ P0 全部排进计划')
