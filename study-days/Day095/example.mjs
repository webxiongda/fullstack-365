// Function Calling 的本质：模型只负责"决定调哪个工具、传什么参数"，真正执行的是你的代码
// 这里用 mockModel 模拟模型的决策，重点看调度循环（不调用真实模型）
const tools = {
  get_order: {
    description: '按订单号查询订单状态',
    parameters: { type: 'object', properties: { orderId: { type: 'string' } }, required: ['orderId'] },
    run: ({ orderId }) => ({ orderId, status: '已发货', company: '顺丰' }),
  },
  get_logistics: {
    description: '按快递公司查询物流',
    parameters: { type: 'object', properties: { company: { type: 'string' } }, required: ['company'] },
    run: ({ company }) => ({ company, at: '深圳转运中心', eta: '明天' }),
  },
}

// 模拟模型：看最后一条消息决定下一步（真实模型会根据 tools 的 description 和 parameters 自己判断）
// 返回结构和真实接口一致：tool_calls[i].function.name / .function.arguments
function mockModel(messages) {
  const last = messages.at(-1)
  if (last.role === 'user') return { tool_calls: [{ id: 'call_1', type: 'function', function: { name: 'get_order', arguments: '{"orderId":"1001"}' } }] }
  const data = JSON.parse(last.content)
  if (data.status) return { tool_calls: [{ id: 'call_2', type: 'function', function: { name: 'get_logistics', arguments: `{"company":"${data.company}"}` } }] }
  return { content: `您的订单已发货（${data.company}），目前在${data.at}，预计${data.eta}送达。` }
}

async function agent(question, maxSteps = 5) {
  const messages = [{ role: 'user', content: question }]
  for (let step = 1; step <= maxSteps; step++) {             // 必须有步数上限，防止死循环烧 token
    const res = mockModel(messages)
    if (!res.tool_calls) { messages.push({ role: 'assistant', content: res.content }); return { answer: res.content, steps: step, messages } }
    messages.push({ role: 'assistant', tool_calls: res.tool_calls })
    for (const call of res.tool_calls) {
      const { name, arguments: argStr } = call.function      // 和真实接口一样，从 function 字段里取
      const tool = tools[name]
      let result
      try {
        if (!tool) throw new Error('未知工具 ' + name)
        const args = JSON.parse(argStr)               // 参数是模型生成的字符串，必须解析 + 校验
        for (const k of tool.parameters.required) if (!(k in args)) throw new Error('缺少参数 ' + k)
        result = await tool.run(args)
      } catch (e) { result = { error: e.message } }           // 错误也回给模型，让它自己调整
      console.log(`第 ${step} 步 调用 ${name}(${argStr}) → ${JSON.stringify(result)}`)
      messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) })
    }
  }
  return { answer: '步骤过多，已停止', steps: maxSteps, messages }
}

const r = await agent('我的订单 1001 到哪了？')
console.log(`第 ${r.steps} 步 模型给出最终回答：${r.answer}`)
console.log('消息序列：' + r.messages.map(m => m.role).join(' → '))
console.log('发给模型的工具清单：' + Object.entries(tools).map(([n, t]) => `${n}(${t.parameters.required})`).join(', '))
