// 演示前检查清单：环境检查全绿 + 时间不超 + 依赖外部服务的环节都有兜底，三条都满足才能上台
const LIMIT = 600 // 演示限时 10 分钟

// 演示前的环境检查（真实项目里每项是一个 curl / 脚本，这里用固定结果模拟）
const checks = [
  { name: '线上地址可访问（/actuator/health = UP）', ok: true },
  { name: '演示账号可登录，历史数据已重置', ok: true },
  { name: '大模型 Key 余额充足、限流阈值已调高', ok: true },
  { name: '压测报告和监控截图已备好', ok: true },
  { name: '浏览器缓存已清、通知已关、字体放大到 150%', ok: false },
]

// 演示脚本：每段的时长（秒），以及是否依赖外部服务、有没有兜底
const script = [
  { part: '一句话介绍：解决什么问题、给谁用', sec: 40 },
  { part: '架构图：Next.js BFF → Spring Boot → MySQL / Redis / MQ', sec: 70 },
  { part: '主流程：登录 → 上传文档 → 提问，回答流式输出带引用', sec: 150, external: true, fallback: '提前录好的 90 秒视频' },
  { part: '亮点 1：缓存 + MQ 削峰，压测 QPS 从 300 到 2400', sec: 90 },
  { part: '亮点 2：Agent 调用工具，失败自动重试和降级', sec: 90, external: true, fallback: '' },
  { part: '踩坑与取舍：为什么选 pgvector 不选 Milvus', sec: 60 },
  { part: '下一步计划 + 留时间提问', sec: 60 },
]

const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

console.log('环境检查：')
for (const c of checks) console.log(`  ${c.ok ? '✅' : '❌'} ${c.name}`)

console.log('时间线：')
let t = 0
const noFallback = []
for (const s of script) {
  console.log(`  ${mmss(t)} ${s.part}（${s.sec}s）${s.external ? (s.fallback ? ' 兜底：' + s.fallback : ' ⚠ 无兜底') : ''}`)
  if (s.external && !s.fallback) noFallback.push(s.part)
  t += s.sec
}
console.log(`总时长 ${mmss(t)} / 限时 ${mmss(LIMIT)}`)

const problems = [
  ...checks.filter(c => !c.ok).map(c => '环境：' + c.name),
  ...(t > LIMIT ? [`超时 ${t - LIMIT} 秒，砍掉一个亮点`] : []),
  ...noFallback.map(p => '没有兜底：' + p),
]
console.log(problems.length ? `❌ 还有 ${problems.length} 个问题：\n  ` + problems.join('\n  ') : '✅ 可以上台')
