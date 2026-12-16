# Day 096 · SSE 流式协议与多端渲染

> 第 14 周 · LLM 原理（面试向） ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-03-26（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能手写一个符合规范的 SSE 解析器，说清 SSE 的报文格式、重连机制、和 WebSocket 的区别，以及部署时的缓冲坑

**为什么值得学**：大模型流式输出几乎都用 SSE；面试官常让你现场讲"分包怎么处理""EventSource 为什么不能用""为什么上线后不流式了"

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
- `node study-days/day.js 96`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 96 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 96 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 96 天：SSE 流式协议与多端渲染」，阶段目标：能手写一个符合规范的 SSE 解析器，说清 SSE 的报文格式、重连机制、和 WebSocket 的区别，以及部署时的缓冲坑。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. SSE 报文格式？
2. 流式解析的三个要点？
3. 线上流式不生效怎么排查？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| SseEmitter | Spring MVC 里推送 SSE 的对象，send 一次推一条 |
| executor.submit | 把任务交给线程池在后台跑，不占住当前请求线程 |
| WebFlux / Flux | Spring 响应式框架；Flux 是异步元素流，像 Observable |
| ReadableStream | 浏览器的流对象，fetch 的 res.body 就是它，可一块块读 |
| X-Accel-Buffering | 响应头，设为 no 让 Nginx 不缓冲、收到就转发 |
| HTTP/2 | 同一连接上并发多个请求（多路复用），没有每域名 6 个连接的限制 |
| \uFFFD | Unicode 替换字符 �，解码遇到非法字节时显示它 |

**结论**：SSE 就是一个**不关闭的 HTTP 响应**，服务端按固定文本格式一段段往里写。解析的关键只有三条：**按行切**、**空行表示一个事件结束**、**不完整的行和半个汉字要留到下一块**。

**1. 报文格式**

```
HTTP/1.1 200 OK
Content-Type: text/event-stream
Cache-Control: no-cache
Connection: keep-alive

: ping                      ← 冒号开头是注释，常用作心跳防止代理断开
id: 2                       ← 事件 id，断线重连时浏览器放进 Last-Event-ID 请求头
event: usage                ← 事件类型，不写默认是 message
data: {"prompt_tokens":12,  ← 可以有多行 data，用换行拼起来
data: "completion_tokens":5}
retry: 3000                 ← 建议的重连间隔（毫秒）
                            ← 空行：这个事件结束，派发出去
```

- 字段格式是 `名字: 值`，冒号后面**只去掉一个空格**。
- 行尾可能是 `\n`、`\r\n` 或 `\r`，都要兼容。
- OpenAI 风格的接口最后会发 `data: [DONE]`，这是厂商约定，不是 SSE 标准。

**2. 为什么大模型场景不用 EventSource**

- 浏览器自带的 `EventSource` 只能发 **GET**，不能带请求体，也不能自定义请求头（没法放 Authorization）。
- 所以实际都是 `fetch` POST + `response.body.getReader()` 自己解析，也就是今天代码做的事；停止生成用 `AbortController`。
- 解码要用 `new TextDecoder().decode(chunk, { stream: true })`，否则被切开的中文会变成乱码（代码里 7 字节一块，汉字一定被切断，结果依然正确）。

**3. SSE 和 WebSocket 怎么选**

|  | SSE | WebSocket |
| --- | --- | --- |
| 方向 | 服务端 → 客户端单向 | 双向 |
| 协议 | 普通 HTTP，网关、鉴权、日志都能复用 | 升级成独立协议 |
| 重连 | EventSource 自带，配合 Last-Event-ID 续传 | 自己实现 |
| 适合 | 大模型输出、通知、进度 | 聊天室、协同编辑、游戏 |

大模型对话是"一问一答、答案很长"，用 SSE 正合适。注意 HTTP/1.1 下浏览器对同一域名最多 6 个连接，多开几个流式标签页会卡住，HTTP/2 没有这个问题。

**4. 服务端与部署**

```
// Spring MVC：SseEmitter
@GetMapping(value = "/chat", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
public SseEmitter chat(String q) {
    SseEmitter emitter = new SseEmitter(300_000L);           // 超时 5 分钟
    executor.submit(() -> {
        for (String delta : llm.stream(q)) emitter.send(SseEmitter.event().data(delta));
        emitter.complete();
    });
    return emitter;
}
// Spring WebFlux / Spring AI：直接返回 Flux<String>
```

- Nginx：`proxy_buffering off`，或者响应头加 `X-Accel-Buffering: no`；调大 `proxy_read_timeout`。
- 关掉对这个接口的 gzip 压缩和 CDN 缓存，它们也会把数据攒起来。
- 客户端断开（用户点停止）时，服务端要能感知并取消对大模型的请求，否则还在白白消耗 Token。

**面试这样答：**SSE 是基于 HTTP 的单向推送，响应类型是 text/event-stream，每个事件由 data、event、id、retry 字段组成，以空行结束，冒号开头是注释可做心跳。大模型接口要 POST 并带鉴权头，所以不用 EventSource，而是 fetch 读 ReadableStream 自己解析：用缓冲区按行切分，不完整的行留到下一块，TextDecoder 开 stream 模式处理被切开的多字节字符，用 AbortController 停止。部署时要关掉 Nginx 缓冲和压缩、调大超时，客户端断开时服务端要取消上游请求。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.mjs` | 完整参考代码，运行输出就是课程真实输出 |
| `sse.mjs` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 96        # 打开这一天
node study-days/day.js 96 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
node sse.mjs
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 2 | `const raw` |
| 10 | `const bytes` |
| 11 | `const chunks` |
| 14 | `function createParser` |
| 41 | `const feed` |

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～7 行

```javascript
// SSE 解析器：处理分包、UTF-8 多字节被切开、注释心跳、event / id 字段、多行 data、[DONE]
const raw = ': ping\n\n' +                                       // 冒号开头是注释，常用作心跳
  'id: 1\nevent: message\ndata: {"delta":"你好"}\n\n' +
  'id: 2\ndata: {"delta":"，世界"}\n\n' +
  'event: usage\ndata: {"prompt_tokens":12,\ndata: "completion_tokens":5}\n\n' +   // 多行 data 用 \n 拼接
  'retry: 3000\n\n' +
  'data: [DONE]\n\n'
```

#### 第 2 段 · 原文件第 9～12 行

```javascript
// 模拟网络：把字节流切成 7 字节一块，中文（3 字节）一定会被切断
const bytes = new TextEncoder().encode(raw)
const chunks = []
for (let i = 0; i < bytes.length; i += 7) chunks.push(bytes.slice(i, i + 7))
```

#### 第 3 段 · 原文件第 14～29 行

```javascript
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
```

#### 第 4 段 · 原文件第 30～38 行

```javascript
      const field = i < 0 ? line : line.slice(0, i)
      const value = i < 0 ? '' : line.slice(i + 1).replace(/^ /, '')   // 冒号后只去掉一个空格
      if (field === 'data') ev.data.push(value)
      else if (field === 'event') ev.event = value
      else if (field === 'id') lastId = value               // 断线重连时放进 Last-Event-ID 请求头
      else if (field === 'retry') { retry = +value; console.log(`服务端建议重连间隔 ${retry}ms`) }
    }
  }
}
```

#### 第 5 段 · 原文件第 40～50 行

```javascript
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
```

### 参考输出（你的程序最后应该打印出这些）

```text
[message#1] +你好
[message#2] +，世界
[usage] 输入 12 / 输出 5 token
服务端建议重连间隔 3000ms
收到 [DONE]，结束
共 27 个数据块，4 个事件，拼出：你好，世界
```

## 自测题（先作答，再点开答案）

### 1. 先作答

SSE 中，一个事件在什么时候结束？

- A. 遇到 data: 行
- B. 遇到空行
- C. 遇到 [DONE]

<details><summary>答案与解析</summary>

**正确答案：B**。空行触发派发；[DONE] 只是 OpenAI 风格接口的约定。

</details>

### 2. 先作答

调大模型流式接口为什么一般不用 EventSource？

- A. EventSource 不支持中文
- B. 只能 GET，不能带请求体和自定义 Authorization 头
- C. 浏览器不支持

<details><summary>答案与解析</summary>

**正确答案：B**。所以用 fetch + ReadableStream 手动解析。

</details>

### 3. 先作答

decoder.decode(chunk) 不加 { stream: true }，可能出现？

- A. 没有区别
- B. 被切开的中文变成乱码 \uFFFD
- C. 解析速度变慢

<details><summary>答案与解析</summary>

**正确答案：B**。一个汉字 3 字节，跨块时不开 stream 模式会被当成非法字节。

</details>

### 4. 先作答

"data:  hello"（冒号后两个空格），解析出的值是？

- A. "hello"
- B. " hello"（保留一个空格）
- C. "  hello"

<details><summary>答案与解析</summary>

**正确答案：B**。规范只去掉冒号后的第一个空格。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. SSE 报文格式？</summary>

text/event-stream，字段 data / event / id / retry，空行结束一个事件，冒号开头是注释。

</details>

<details><summary>2. 流式解析的三个要点？</summary>

缓冲区按行切分、不完整行留到下一块；TextDecoder stream 模式；空行派发事件。

</details>

<details><summary>3. 线上流式不生效怎么排查？</summary>

Nginx proxy_buffering / X-Accel-Buffering、gzip 压缩、CDN 缓存、超时，服务端是否及时 flush。

</details>

## 动手任务

在 `sse.mjs` 里把切块大小改成 1 字节和 1000 字节各跑一次，确认结果一样；再支持 `\r\n` 和单独的 `\r` 换行（把 raw 里的换行全部替换成 \r\n 测试）；最后加一个 `AbortController` 模拟：收到第 2 个事件后调用 abort，停止喂数据并打印"用户已停止"。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 SSE 协议细节，写了一个解析器（粘贴在下面）。请你像大厂前端面试官那样出 3 个刁钻的输入用例（例如跨块的 \r\n、没有 data 的事件、超长单行），让我判断我的解析器会输出什么。我答完后你再告诉我是否正确、规范怎么规定，不要直接改我的代码。
我的代码：（粘贴）
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 96 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day095](../Day095/README.md) ｜ [总目录](../INDEX.md) ｜ [Day097 →](../Day097/README.md)
