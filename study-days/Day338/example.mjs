// 行为面与 offer：① 用面试里的信号估计进度 ② 把几个 offer 换算成"第一年到手总包"再比较
const SIGNALS = { // 面试中出现的信号 → 加减分（经验值，只用来排优先级，不是结论）
  '主动介绍团队和业务细节': 2, '问到岗时间和期望薪资': 3, '约下一轮或加总监面': 3,
  '追问被打断、只问八股': -1, '面试明显提前结束': -2, '说"回去等通知"且不给时间': -1,
}
function progress(company, seen) {
  const s = seen.reduce((sum, k) => sum + (SIGNALS[k] ?? 0), 0)
  const tag = s >= 5 ? '大概率推进，准备谈薪' : s >= 2 ? '有希望，3 个工作日后礼貌跟进 HR' : '偏弱，继续投其他家'
  console.log(`${company}：信号分 ${s} → ${tag}`)
}
progress('字节', ['主动介绍团队和业务细节', '问到岗时间和期望薪资', '约下一轮或加总监面'])
progress('阿里', ['问到岗时间和期望薪资', '说"回去等通知"且不给时间'])
progress('百度', ['追问被打断、只问八股', '面试明显提前结束'])

// 假设最后拿到 3 个 offer。第一年总包 = 月薪 × 月数 + 签字费 + 股票首年归属；股票（RSU / 期权）按 4 年归属，首年比例看合同
const offers = [
  { name: '字节', base: 50000, months: 15, signOn: 0, stock: 400000, vest1: 0.25, hours: 60 },
  { name: '阿里', base: 55000, months: 16, signOn: 50000, stock: 200000, vest1: 0.25, hours: 58 },
  { name: '腾讯', base: 52000, months: 16, signOn: 0, stock: 0, vest1: 0, hours: 52 },
]
const year1 = o => o.base * o.months + o.signOn + o.stock * o.vest1
const steady = o => o.base * o.months + o.stock / 4 // 第 2 年起没有签字费
const hourly = o => steady(o) / (o.hours * 50) // 每周工时 × 50 周，换算时薪
const w = n => (n / 10000).toFixed(1) + ' 万'
offers
  .map(o => ({ ...o, y1: year1(o), y2: steady(o) }))
  .sort((a, b) => b.y2 - a.y2)
  .forEach(o => console.log(`${o.name}：首年 ${w(o.y1)}，之后每年 ${w(o.y2)}，周工时 ${o.hours}，时薪 ${hourly(o).toFixed(0)} 元`))
console.log('别只看首年：签字费只拿一次；股票（RSU / 期权）要看归属节奏和回购条款')
