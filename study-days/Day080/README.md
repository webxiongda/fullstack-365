# Day 080 · HTTP/1.1、HTTP/2、HTTP/3 与 HTTPS

> 第 12 周 · Linux、网络与线上排障 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-03-10（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：说清 HTTP/1.1、HTTP/2、HTTP/3 各自解决了什么问题，能讲清 HTTPS（TLS 1.3）的握手过程和证书校验

**为什么值得学**："HTTP/2 比 1.1 好在哪""HTTPS 怎么保证安全"前后端都必问；你项目里的 SSE 流式、Nginx 反代、CDN 缓存都和这些细节相关

## 🧑‍🍼 保姆级带学（照着做就行）

> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：node，预计 1 小时。

### 开始前 1 分钟
- 终端输入 `node -v`，确认 ≥ 18
- 在仓库根目录运行命令
- `.mjs` 文件直接用 node 跑，不需要构建

### 手把手步骤
1. 5 分钟：读「先说结论」和今天的目标，合上资料用自己的话复述；说不清先看大图。
2. 10 分钟：读核心讲解，遇到名词查术语表，把不懂的 2 个问题写下来。
3. 25 分钟：打开 Day 文件夹，先猜代码输出并写下来，再按分段参考一行行敲；每 10 行运行一次。
4. 10 分钟：运行 check，和 expected.txt 逐行比对；不一致先看第一条差异。
5. 10 分钟：做 3 道自测题，错题写进 mistakes.md。
6. 10 分钟：完成动手任务，闭卷写 3 句总结：学了什么、哪里卡、明天先做什么。

### 复制即用命令
- `node study-days/day.js 80`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 80 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 80 answer`：卡住 20 分钟后再看参考代码

### 卡住了？常见报错
| 报错/现象 | 怎么排查 |
| --- | --- |
| `SyntaxError: Cannot use import statement outside a module` | 确认文件后缀是 .mjs，或 package.json 里 type=module |
| `ERR_MODULE_NOT_FOUND` | 检查相对路径是否带 ./ 和后缀，依赖是否安装 |
| `TypeError: Cannot read properties of undefined` | 打印上一行变量，确认对象是否为 undefined |

### 完成标准（今天算学会的证据）
- [ ] 能不看资料说出今天的目标
- [ ] 代码/任务完成并留下证据
- [ ] 3 道自测题至少对 2 道，错题已记录
- [ ] 能用自己的话向同事讲 1 分钟
- [ ] 闭卷 3 句总结写完

### 还是不会？复制这段话问 AI 教练
```text
我是 8 年前端，正在学「第 80 天：HTTP/1.1、HTTP/2、HTTP/3 与 HTTPS」，阶段目标：说清 HTTP/1.1、HTTP/2、HTTP/3 各自解决了什么问题，能讲清 HTTPS（TLS 1.3）的握手过程和证书校验。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. HTTP/1.1、2、3 的核心区别？
2. HTTPS 握手过程（TLS 1.3）？
3. 502 和 504 的区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| RTT | 一个包发出去再收到回应的往返时间，像 ping 值 |
| 0-RTT | 复连时第一个包就带上请求数据，不用等握手完成 |
| ECDHE | 每次连接临时生成密钥对来协商会话密钥，带来前向安全 |
| HPACK | HTTP/2 的头部压缩：重复出现的头用索引号代替 |
| AES-GCM | 握手后真正加密数据用的对称加密算法 |
| 103 Early Hints | 正式响应前先回一个 103，让浏览器提前预加载资源 |

**结论**：HTTP 报文就是一段有格式的文本：**起始行 + 头部 + 空行 + body**。三个版本的演进主线只有一条：**减少等待**，也就是解决队头阻塞和握手太慢。

```
POST /api/chat HTTP/1.1
Host: localhost
Content-Type: application/json
Content-Length: 10
（空行）
{"q":"hi"}
```

TCP 是字节流，没有消息边界。HTTP/1.1 靠 **Content-Length** 或 **Transfer-Encoding: chunked**（流式输出、SSE 用的就是它）来判断 body 在哪结束，今天的代码手动实现了这个解析。

| 版本 | 关键改进 | 遗留问题 |
| --- | --- | --- |
| HTTP/1.1 | keep-alive 复用连接、Host 头（一台机器多个站点）、chunked | **队头阻塞**：一个连接上请求只能排队，浏览器只好同域名开 6 个连接。雪碧图、合并打包、域名分片这些前端优化都是为了绕开它 |
| HTTP/2 | **二进制分帧 + 多路复用**：一个连接上多个 stream 并发；HPACK 压缩头部 | HTTP 层的队头阻塞解决了，但 **TCP 层**还在：丢一个包，所有 stream 都要等重传 |
| HTTP/3 | 基于 UDP 的 **QUIC**：每个 stream 独立重传；握手 1-RTT，复连 0-RTT；连接迁移（Wi-Fi 切 4G 不断线） | 部分网络会限制 UDP，要能回退到 HTTP/2 |

HTTP/2 时代"合并成一个大 bundle"已经不是必须的，代码分割反而更好；服务端推送（Server Push）已经被 Chrome 移除，用 `103 Early Hints` 和 preload 替代。

**状态码里面试爱问的几个**

- **301 / 302**：永久 / 临时重定向；**304**：协商缓存命中，没有 body。
- **401** 没登录、**403** 登录了但没权限、**429** 被限流。
- **502**：Nginx 连上游失败或上游返回了坏响应（Java 进程挂了）；**504**：上游超时没回（慢 SQL、大模型太慢），等多久由 Nginx 的 `proxy_read_timeout` 决定（默认 60 秒，第 69 天给 SSE 调大过它）；**499**：Nginx 特有，客户端等不及先断开了。

**缓存**：强缓存 `Cache-Control: max-age=31536000` 命中时浏览器根本不发请求；协商缓存带 `If-None-Match: ETag` 去问，没变就返回 304。前端打包文件名带 hash 配长缓存，`index.html` 用 `no-cache`。

**HTTPS = HTTP + TLS**。TLS 1.3 的握手只要 1 个 RTT：

1. **ClientHello**：支持的加密套件 + 客户端的 ECDHE 公钥参数 + 随机数。
2. **ServerHello**：选定套件 + 服务端的 ECDHE 参数 + **证书** + 用私钥对握手内容的签名 + Finished。
3. **客户端校验证书**：证书链能追溯到系统内置的根 CA、签名正确、域名匹配、没过期没吊销。
4. 双方用 ECDHE 各自算出**同一个会话密钥**，之后全部用对称加密（AES-GCM）。

- **为什么非对称 + 对称混合**：非对称加密慢，只用来协商密钥；对称加密快，用来传数据。
- **证书防的是中间人**：没有证书，攻击者可以把自己的公钥冒充成服务器的。
- **前向安全**：ECDHE 的密钥每次临时生成，就算服务器私钥以后泄露，也解不开以前录下的流量。TLS 1.2 用 RSA 交换密钥时没有这个性质，TLS 1.3 直接删掉了 RSA 密钥交换。

**面试这样答：**HTTP/1.1 支持长连接，但一个连接上请求要排队，有队头阻塞，浏览器只能开多个连接；HTTP/2 用二进制分帧和多路复用，一个连接并发多个请求，还压缩了头部，但底层 TCP 丢包时所有流都会阻塞；HTTP/3 换成基于 UDP 的 QUIC，每个流独立重传，握手更快还支持连接迁移。HTTPS 是在 TCP 之上加 TLS：用证书验证服务器身份防中间人，用 ECDHE 协商出会话密钥，之后用对称加密传数据，TLS 1.3 握手只要 1 个 RTT 且保证前向安全。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.mjs` | 完整参考代码，运行输出就是课程真实输出 |
| `http-raw.mjs` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 80        # 打开这一天
node study-days/day.js 80 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
node http-raw.mjs
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 5 | `function parse` |
| 18 | `const server` |

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```javascript
// 不用 node:http，直接在 TCP 上手动拼装和解析 HTTP/1.1 报文
import net from 'node:net'
```

#### 第 2 段 · 原文件第 4～16 行

```javascript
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
```

#### 第 3 段 · 原文件第 18～31 行

```javascript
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
```

#### 第 4 段 · 原文件第 33～48 行

```javascript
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
```

#### 第 5 段 · 原文件第 49～54 行

```javascript
      buf = msg.rest
      console.log(`[客户端] ${msg.start} | ${msg.headers['content-type']} | ${msg.body}`)
      if (++n === 2) { client.end(); server.close(() => console.log('同一条 TCP 连接处理了 2 个请求')) }
    }
  })
})
```

### 参考输出（你的程序最后应该打印出这些）

```text
[服务端] GET /api/kb HTTP/1.1 | host=localhost | body=(空)
[客户端] HTTP/1.1 200 OK | application/json | {"method":"GET","path":"/api/kb","got":""}
[服务端] POST /api/chat HTTP/1.1 | host=localhost | body={"q":"hi"}
[客户端] HTTP/1.1 200 OK | application/json | {"method":"POST","path":"/api/chat","got":"{\"q\":\"hi\"}"}
同一条 TCP 连接处理了 2 个请求
```

## 自测题（先作答，再点开答案）

### 1. 先作答

HTTP/2 彻底解决了队头阻塞吗？

- A. 彻底解决了
- B. 只解决了 HTTP 层的；TCP 丢包时所有 stream 还是要等重传
- C. 完全没有解决

<details><summary>答案与解析</summary>

**正确答案：B**。TCP 层的队头阻塞要到 HTTP/3（QUIC）才解决。

</details>

### 2. 先作答

Nginx 返回 504，最可能是什么问题？

- A. Java 服务没启动
- B. 上游处理太慢，超过了 proxy_read_timeout
- C. 客户端主动断开

<details><summary>答案与解析</summary>

**正确答案：B**。502 是连不上或响应无效，504 是超时，499 是客户端先断开。

</details>

### 3. 先作答

HTTPS 里证书的作用是什么？

- A. 加密传输的数据
- B. 证明这个公钥确实属于这个域名，防止中间人冒充
- C. 压缩数据

<details><summary>答案与解析</summary>

**正确答案：B**。数据是用协商出的会话密钥对称加密的，证书负责身份认证。

</details>

### 4. 先作答

同一个 TCP 连接上连着收到两个 HTTP/1.1 请求，服务端怎么知道第一个请求的 body 在哪结束？

- A. 读到空行就结束
- B. 按 Content-Length（或 chunked 的块长度）截取
- C. 等连接关闭

<details><summary>答案与解析</summary>

**正确答案：B**。空行只是头部和 body 的分隔。keep-alive 下必须靠长度信息分帧，否则无法区分下一个请求。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. HTTP/1.1、2、3 的核心区别？</summary>

1.1 长连接但排队；2 二进制分帧 + 多路复用 + 头部压缩，仍有 TCP 队头阻塞；3 基于 UDP 的 QUIC，流独立、握手快、连接迁移。

</details>

<details><summary>2. HTTPS 握手过程（TLS 1.3）？</summary>

ClientHello 带密钥参数 → ServerHello 回参数 + 证书 + 签名 → 客户端验证书 → 双方用 ECDHE 算出会话密钥 → 对称加密，1 个 RTT。

</details>

<details><summary>3. 502 和 504 的区别？</summary>

502 是网关连不上上游或上游返回无效响应；504 是上游在超时时间内没有响应。

</details>

## 动手任务

用 `curl -v https://你的域名或任意 HTTPS 站点` 观察 TLS 握手输出，找到协议版本、证书颁发者和 ALPN 协商出的 HTTP 版本；再用 `curl -o /dev/null -s -w "dns=%{time_namelookup} tcp=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer}"` 测各阶段耗时。把结果和每项含义写进 `java-365/day150/http.md`。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
请你扮演字节的前端 / 全栈面试官，围绕"HTTP/2 和 HTTPS"连续追问我，从"HTTP/2 为什么快"开始，一路问到 TCP 队头阻塞、QUIC、TLS 1.3 握手、前向安全。一次只问一个问题，我答完先给 1～10 分并指出漏点，再继续追问，不要直接告诉我标准答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 80 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day079](../Day079/README.md) ｜ [总目录](../INDEX.md) ｜ [Day081 →](../Day081/README.md)
