// SSE 解析器：处理分包、UTF-8 多字节被切开、注释心跳、event / id 字段、多行 data、[DONE]
const raw = ': ping\n\n' +                                       // 冒号开头是注释，常用作心跳
  'id: 1\nevent: message\ndata: {"delta":"你好"}\n\n' +
  'id: 2\ndata: {"delta":"，世界"}\n\n' +
  'event: usage\ndata: {"prompt_tokens":12,\ndata: "completion_tokens":5}\n\n' +   // 多行 data 用 \n 拼接
  'retry: 3000\n\n' +
  'data: [DONE]\n\n'

// 模拟网络：把字节流切成 7 字节一块，中文（3 字节）一定会被切断
const bytes = new TextEncoder().encode(raw)
const chunks = []
for (let i = 0; i < bytes.length; i += 7) chunks.push(bytes.slice(i, i + 7))

function createParser(onEvent) {
  const decoder = new TextDecoder()
  let buffer = '', ev = { event: 'message', data: [], id: null }, lastId = null, retry = null
  return function feed(chunk) {
    buffer += decoder.decode(chunk, { stream: true })      // stream: true 会暂存半个汉字的字节
    let nl
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl).replace(/\r$/, '')
      buffer = buffer.slice(nl + 1)                         // 不完整的最后一行留在 buffer 里
      if (line === '') {                                    // 空行 = 一个事件结束
        if (ev.data.length) onEvent({ ...ev, data: ev.data.join('\n'), lastId })
        ev = { event: 'message', data: [], id: null }
        continue
      }
      if (line.startsWith(':')) continue                    // 注释 / 心跳
      const i = line.indexOf(':')
      const field = i < 0 ? line : line.slice(0, i)
      const value = i < 0 ? '' : line.slice(i + 1).replace(/^ /, '')   // 冒号后只去掉一个空格
      if (field === 'data') ev.data.push(value)
      else if (field === 'event') ev.event = value
      else if (field === 'id') lastId = value               // 断线重连时放进 Last-Event-ID 请求头
      else if (field === 'retry') { retry = +value; console.log(`服务端建议重连间隔 ${retry}ms`) }
    }
  }
}

let text = '', events = 0
const feed = createParser(e => {
  events++
  if (e.data === '[DONE]') return console.log('收到 [DONE]，结束')
  const json = JSON.parse(e.data)
  if (e.event === 'usage') return console.log(`[usage] 输入 ${json.prompt_tokens} / 输出 ${json.completion_tokens} token`)
  text += json.delta
  console.log(`[${e.event}#${e.lastId}] +${json.delta}`)
})
for (const c of chunks) feed(c)
console.log(`共 ${chunks.length} 个数据块，${events} 个事件，拼出：${text}`)
