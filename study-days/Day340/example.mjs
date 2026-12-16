// AI 应用补强：① 用黄金集算检索的 Recall@3 和 MRR ② 给 Agent 循环加三道护栏
// ---------- ① RAG 检索评估：每道题标注"正确答案在哪些块" ----------
const golden = [
  { q: '退款多久到账', relevant: ['c12'], retrieved: ['c12', 'c40', 'c07'] },
  { q: '发票抬头怎么改', relevant: ['c31', 'c32'], retrieved: ['c05', 'c31', 'c88'] },
  { q: '会员能否转让', relevant: ['c77'], retrieved: ['c02', 'c03', 'c04'] },
  { q: '海外能否发货', relevant: ['c55'], retrieved: ['c09', 'c10', 'c55'] },
]
function evalRetrieval(rows, k = 3) {
  let recall = 0, mrr = 0
  for (const r of rows) {
    const top = r.retrieved.slice(0, k)
    recall += r.relevant.filter(id => top.includes(id)).length / r.relevant.length
    const rank = top.findIndex(id => r.relevant.includes(id)) // 第一个命中的位置
    mrr += rank >= 0 ? 1 / (rank + 1) : 0
  }
  return { recall: recall / rows.length, mrr: mrr / rows.length, miss: rows.filter(r => !r.retrieved.slice(0, k).some(id => r.relevant.includes(id))).map(r => r.q) }
}
const e = evalRetrieval(golden)
console.log(`Recall@3 = ${e.recall.toFixed(3)}，MRR = ${e.mrr.toFixed(3)}`)
console.log(`完全没召回：${e.miss.join('、')} → 先查切块和召回，别急着换模型`)

// ---------- ② Agent 护栏：最大步数、重复调用检测、工具参数校验 ----------
const tools = {
  search_order: { required: ['orderId'], run: a => (a.orderId === 'A1' ? { status: '已发货' } : { error: '订单不存在' }) },
}
// 模拟模型每一步的决策（真实场景来自大模型的 tool_calls）
const plan = [
  { tool: 'search_order', args: {} },                    // 漏参数
  { tool: 'search_order', args: { orderId: 'B9' } },
  { tool: 'search_order', args: { orderId: 'B9' } },     // 原样重试同一个失败调用
  { tool: 'search_order', args: { orderId: 'B9' } },
  { tool: 'search_order', args: { orderId: 'A1' } },
]
function runAgent(steps, maxSteps = 4) {
  const seen = new Map()
  for (let i = 0; i < steps.length; i++) {
    if (i >= maxSteps) return `第 ${i + 1} 步：超过最大步数 ${maxSteps}，停止并转人工`
    const { tool, args } = steps[i]
    const missing = tools[tool].required.filter(f => !(f in args))
    if (missing.length) { console.log(`第 ${i + 1} 步：参数缺 ${missing.join(',')}，把错误回给模型，不调用工具`); continue }
    const sig = tool + JSON.stringify(args)
    seen.set(sig, (seen.get(sig) ?? 0) + 1)
    if (seen.get(sig) > 2) return `第 ${i + 1} 步：同一调用已重复 ${seen.get(sig)} 次，判定死循环，停止`
    const out = tools[tool].run(args)
    console.log(`第 ${i + 1} 步：${tool}(${JSON.stringify(args)}) → ${JSON.stringify(out)}`)
    if (!out.error) return '完成：' + out.status
  }
  return '计划用完仍未完成'
}
console.log(runAgent(plan))
// 换一种失败：每次换个订单号乱试，重复检测拦不住，靠最大步数兜底
console.log(runAgent(['C1', 'C2', 'C3', 'C4', 'A1'].map(id => ({ tool: 'search_order', args: { orderId: id } })), 3))
