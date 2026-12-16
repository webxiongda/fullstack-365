// TOP 30 速答自测：每题限时 30 秒，按结果把题放进莱特纳盒子，算出明天要再练哪些
const Q = [ // [编号, 分组, 题目]，题目和今天讲义里的表格一一对应
  [1, 'Java', 'HashMap 扩容与树化'], [2, 'Java', 'ConcurrentHashMap 怎么保证线程安全'], [3, 'Java', 'synchronized 和 ReentrantLock'],
  [4, 'Java', '线程池参数与提交顺序'], [5, 'Java', 'volatile 能保证什么'], [6, 'Java', 'JVM 内存区域与 GC'],
  [7, 'Spring', 'IoC 与 Bean 生命周期'], [8, 'Spring', 'AOP 与事务失效'], [9, 'Spring', '循环依赖与三级缓存'],
  [10, 'MySQL', '索引为什么用 B+ 树'], [11, 'MySQL', '联合索引最左前缀'], [12, 'MySQL', 'MVCC 与 ReadView'],
  [13, 'MySQL', 'redo / undo / binlog'], [14, 'MySQL', '慢 SQL 怎么排查'], [15, 'Redis', '为什么快'],
  [16, 'Redis', '穿透 / 击穿 / 雪崩'], [17, 'Redis', '缓存与数据库一致性'], [18, 'Redis', '分布式锁'],
  [19, 'MQ', '消息不丢'], [20, 'MQ', '重复消费与幂等'], [21, '分布式', '分布式事务选型'],
  [22, '分布式', '限流与熔断'], [23, '前端', '事件循环'], [24, '前端', 'React 渲染与性能优化'],
  [25, '前端', '首屏优化'], [26, 'AI', 'RAG 全链路'], [27, 'AI', 'RAG 怎么评估'],
  [28, 'AI', 'Agent 怎么做可靠'], [29, '系统设计', '设计短链 / 秒杀'], [30, '项目', '项目最难的一个点'],
]
const INTERVAL = { 1: 1, 2: 2, 3: 4, 4: 7 } // 盒子 → 隔几天再练
const box = Object.fromEntries(Q.map(([id]) => [id, 2])) // 前几轮已经练过，统一从 2 号盒开始
// 今天一轮的结果：wrong=答错或漏关键条件，slow=答对但超过 30 秒
const wrong = new Set([8, 12, 17, 27, 28])
const slow = new Set([9, 13, 21])

for (const [id] of Q) {
  if (wrong.has(id)) box[id] = 1               // 错了回到 1 号盒，明天必练
  else if (!slow.has(id)) box[id] = Math.min(4, box[id] + 1) // 又快又对才升级
}
const byGroup = {}
for (const [id, g] of Q) {
  const s = (byGroup[g] ??= { total: 0, ok: 0 })
  s.total++
  if (!wrong.has(id)) s.ok++
}
console.log('分组正确率：' + Object.entries(byGroup).map(([g, s]) => `${g} ${s.ok}/${s.total}`).join('｜'))
const weak = Object.entries(byGroup).filter(([, s]) => s.ok / s.total < 0.8).map(([g]) => g)
console.log(`低于 80% 的分组：${weak.join('、') || '无'}`)
for (const d of [1, 2, 4]) {
  const due = Q.filter(([id]) => INTERVAL[box[id]] === d).map(([id, , t]) => `${id}.${t}`)
  console.log(`${d} 天后练（${due.length} 题）：${due.length > 6 ? due.slice(0, 6).join('，') + '…' : due.join('，')}`)
}
console.log(`总正确率 ${Q.length - wrong.size}/${Q.length}，错题 ${wrong.size} 道 → 加入复习卡`)
