// 纯 Node 模拟 MCP：客户端和服务端之间传的都是 JSON-RPC 2.0 消息
// 字段以 MCP 官方规范（modelcontextprotocol.io）为准，这里按 2025-06-18 版的生命周期演示
const tools = {
  get_weather: {
    description: '查询城市气温',
    inputSchema: { type: 'object', properties: { city: { type: 'string' } }, required: ['city'] },
    run: ({ city }) => ({ 深圳: '28°C', 北京: '12°C' })[city],
  },
}
let initialized = false

// 服务端：按 method 分发；没有 id 的是通知（notification），不回复
function handle(msg) {
  const ok = result => ({ jsonrpc: '2.0', id: msg.id, result })
  const err = (code, message) => ({ jsonrpc: '2.0', id: msg.id, error: { code, message } })
  switch (msg.method) {
    case 'initialize':
      return ok({
        protocolVersion: '2025-06-18', // 版本协商：服务端回一个自己支持的版本
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'weather-server', version: '1.0.0' },
      })
    case 'notifications/initialized':
      initialized = true
      return null
    case 'tools/list':
      return ok({ tools: Object.entries(tools).map(([name, t]) => ({ name, description: t.description, inputSchema: t.inputSchema })) })
    case 'tools/call': {
      if (!initialized) return err(-32002, '还没完成初始化') // 示意：-32000～-32099 是实现自定义的错误码段
      const t = tools[msg.params.name]
      if (!t) return err(-32602, `未知工具: ${msg.params.name}`) // 协议层错误
      const text = t.run(msg.params.arguments ?? {})
      // 工具执行失败不算协议错误：正常返回 result，用 isError 告诉模型
      if (!text) return ok({ content: [{ type: 'text', text: '没有这个城市的数据' }], isError: true })
      return ok({ content: [{ type: 'text', text }], isError: false })
    }
    default:
      return err(-32601, `Method not found: ${msg.method}`)
  }
}

// 客户端：按顺序发消息，打印往返的 JSON（真实传输是 stdio 每行一条，或 Streamable HTTP）
let id = 0
function send(method, params, notify = false) {
  const msg = notify ? { jsonrpc: '2.0', method, params } : { jsonrpc: '2.0', id: ++id, method, params }
  console.log('→', JSON.stringify(msg))
  const res = handle(msg)
  console.log('←', res ? JSON.stringify(res) : '(通知，无响应)')
}

send('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'demo-client', version: '0.1' } })
send('notifications/initialized', undefined, true)
send('tools/list', {})
send('tools/call', { name: 'get_weather', arguments: { city: '深圳' } })
send('tools/call', { name: 'get_weather', arguments: { city: '火星' } })
send('tools/call', { name: 'delete_db', arguments: {} })
send('resources/foo', {})
