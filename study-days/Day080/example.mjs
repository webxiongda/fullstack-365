// 不用 node:http，直接在 TCP 上手动拼装和解析 HTTP/1.1 报文
import net from 'node:net'

// 解析一个报文：起始行 + 头部 + 空行 + 按 Content-Length 截取的 body
function parse(buf) {
  const end = buf.indexOf('\r\n\r\n')
  if (end < 0) return null // 头还没收完整（TCP 是字节流，会分包）
  const [start, ...lines] = buf.slice(0, end).split('\r\n')
  const headers = Object.fromEntries(lines.map(l => {
    const i = l.indexOf(':')
    return [l.slice(0, i).toLowerCase(), l.slice(i + 1).trim()] // 头名不区分大小写
  }))
  const len = Number(headers['content-length'] ?? 0)
  if (buf.length < end + 4 + len) return null // body 还没收完整
  return { start, headers, body: buf.slice(end + 4, end + 4 + len), rest: buf.slice(end + 4 + len) }
}

const server = net.createServer(sock => {
  let buf = ''
  sock.on('data', chunk => {
    buf += chunk
    let msg
    while ((msg = parse(buf))) { // 同一个连接上可能连着好几个请求（keep-alive）
      buf = msg.rest
      const [method, path] = msg.start.split(' ')
      const body = JSON.stringify({ method, path, got: msg.body })
      console.log(`[服务端] ${msg.start} | host=${msg.headers.host} | body=${msg.body || '(空)'}`)
      sock.write(`HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`)
    }
  })
})

server.listen(0, '127.0.0.1', () => {
  const { port } = server.address()
  const client = net.connect(port, '127.0.0.1', () => {
    const json = '{"q":"hi"}'
    // 两个请求故意拆成三段发送，模拟 TCP 分包
    const raw = 'GET /api/kb HTTP/1.1\r\nHost: localhost\r\n\r\n' +
      `POST /api/chat HTTP/1.1\r\nHost: localhost\r\nContent-Type: application/json\r\nContent-Length: ${json.length}\r\n\r\n${json}`
    client.write(raw.slice(0, 10))
    setTimeout(() => client.write(raw.slice(10, 60)), 20)
    setTimeout(() => client.write(raw.slice(60)), 40)
  })
  let buf = '', n = 0
  client.on('data', chunk => {
    buf += chunk
    let msg
    while ((msg = parse(buf))) {
      buf = msg.rest
      console.log(`[客户端] ${msg.start} | ${msg.headers['content-type']} | ${msg.body}`)
      if (++n === 2) { client.end(); server.close(() => console.log('同一条 TCP 连接处理了 2 个请求')) }
    }
  })
})
