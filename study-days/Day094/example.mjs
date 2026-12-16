// 结构化输出：让模型按 JSON Schema 返回，程序做"提取 → 解析 → 校验 → 带错误重试"
// mockModel 按顺序返回 3 种常见的"不听话"输出，用来演示兜底流程（不调用真实模型）
const replies = [
  '好的，结果如下：\n```json\n{"intent": "refund", "orderId": 1001, "urgent": "yes"}\n```',
  '{"intent": "退款", "orderId": "1001", "urgent": true',
  '{"intent": "refund", "orderId": "1001", "urgent": true, "reason": "尺码不合适"}',
]
let call = 0
const mockModel = messages => replies[call++]

const schema = {
  intent: { type: 'string', enum: ['refund', 'query', 'complain'] },
  orderId: { type: 'string', pattern: /^\d{4,}$/ },
  urgent: { type: 'boolean' },
  reason: { type: 'string', optional: true },
}

// 第 1 层：从回复里抠出 JSON（模型常常加前后缀或 markdown 代码块）
function extractJson(text) {
  const start = text.indexOf('{'), end = text.lastIndexOf('}')
  if (start < 0 || end < start) throw new Error('没有找到完整的 JSON 对象')
  return JSON.parse(text.slice(start, end + 1))
}

// 第 2 层：按 schema 校验类型、枚举、格式，收集所有错误一次性反馈
function validate(obj) {
  const errors = []
  for (const [k, rule] of Object.entries(schema)) {
    const v = obj[k]
    if (v === undefined) { if (!rule.optional) errors.push(`缺少字段 ${k}`); continue }
    if (typeof v !== rule.type) { errors.push(`${k} 应为 ${rule.type}，实际是 ${typeof v}`); continue }
    if (rule.enum && !rule.enum.includes(v)) errors.push(`${k} 只能是 ${rule.enum.join('/')}`)
    if (rule.pattern && !rule.pattern.test(v)) errors.push(`${k} 格式不对`)
  }
  for (const k of Object.keys(obj)) if (!(k in schema)) errors.push(`多余字段 ${k}`)
  return errors
}

// 第 3 层：失败就把错误原因追加进对话，让模型自己改，最多重试 3 次
function getStructured(userText, maxTry = 3) {
  const messages = [
    { role: 'system', content: '只输出 JSON，字段：intent(refund|query|complain), orderId(string), urgent(boolean), reason?(string)' },
    { role: 'user', content: userText },
  ]
  for (let i = 1; i <= maxTry; i++) {
    const reply = mockModel(messages)
    let errors
    try { const obj = extractJson(reply); errors = validate(obj); if (!errors.length) return { ok: true, tries: i, obj } }
    catch (e) { errors = ['JSON 解析失败：' + e.message.split(' in JSON')[0]] }
    console.log(`第 ${i} 次失败：${errors.join('；')}`)
    messages.push({ role: 'assistant', content: reply }, { role: 'user', content: '输出不合规，请修正：' + errors.join('；') })
  }
  return { ok: false, tries: maxTry }
}

const r = getStructured('订单 1001 的鞋子尺码不对，急着退！')
console.log(`第 ${r.tries} 次成功：${JSON.stringify(r.obj)}`)
