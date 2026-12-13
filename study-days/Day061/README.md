# Day 061 · 流式输出：SSE 协议与前端渲染

> 第 9 周 · LLM 基础原理 ｜ 阶段 P2 · LLM 应用 × AI 全栈成型
> 日期：2027-02-12（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能看懂 SSE 协议的每一行，写出能处理分包、半个汉字、心跳和 [DONE] 的增量解析器，知道前端怎么用 fetch 流式渲染

**为什么值得学**：逐字输出是 AI 产品的标配体验，首字时间直接影响用户感受；SSE 分包解析和停止生成是 M9 的验收标准，也是前端转 AI 全栈最能体现优势的地方

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. SSE 的格式要点？
2. SSE 解析最容易踩的坑？
3. 前端流式渲染怎么写？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| SSE | Server-Sent Events，服务端用一个不关闭的 HTTP 响应持续往下推文本事件 |
| text/event-stream | SSE 响应的 Content-Type |
| 事件 event | 由若干行 `字段: 值` 组成，以一个**空行**结束 |
| 分包 | TCP 不保证一次 read 拿到完整的一行，可能半行、甚至半个汉字 |
| 增量解码 | 不完整的 UTF-8 字节先留着，等下个包拼完整再转成字符 |
| [DONE] | OpenAI 格式约定的结束标记，收到就停 |
| AbortController | 前端取消 fetch 的标准方式，用来做"停止生成" |

**结论**：SSE 就是"一个永远不结束的 HTTP 响应 + 按空行分隔的文本事件"。难点不在协议，而在**网络分包**：一次读到的数据可能只有半行、半个汉字，所以必须**先放缓冲区、用增量解码、按空行切事件**，这一点前端和后端完全一样。

**1. 协议格式**

```
: ping                         ← 冒号开头是注释，常用作心跳，防止代理断开空闲连接

data: {"choices":[{"delta":{"content":"你好"}}]}

event: done                    ← 可选的事件类型
id: 42                         ← 可选的事件 id，断线重连时浏览器带 Last-Event-ID
data: 第一行
data: 第二行                    ← 多行 data 用换行拼接成一条

data: [DONE]
```

- 字段只有 `data`、`event`、`id`、`retry` 四种，每个事件以空行（`\n\n`）结束；行尾可能是 `\r\n`，要统一处理。
- OpenAI 流式格式：每个事件的 data 是一个 `chat.completion.chunk`，增量文本在 `choices[0].delta.content`；最后发 `data: [DONE]`。传 `stream_options={"include_usage": True}` 时，结束前会多一个 choices 为空、带 usage 的 chunk。

**2. 今天代码在做什么**

1. 把一段 246 字节的 SSE 原文按每 7 字节切包，模拟真实网络。
2. 错误写法：每个包单独 `decode()`，汉字的 3 个字节被切开，直接报 `unexpected end of data`。
3. 正确写法：`codecs.getincrementaldecoder("utf-8")` 把不完整的字节留到下一次；文本进缓冲区，只要出现 `\n\n` 就切出一个完整事件，剩下的半截留着等下一个包。
4. 跳过只有注释的心跳块，收到 `[DONE]` 就结束。

**3. 前端怎么接（React / TS）**

浏览器自带的 `EventSource` 只能发 GET、不能带自定义 Header（没法放 Authorization），也没法发请求体，所以 AI 对话一般用 **fetch + ReadableStream**：

```
const ctrl = new AbortController()            // 点"停止"时 ctrl.abort()
const res = await fetch('/chat/stream', { method: 'POST', signal: ctrl.signal,
  headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt }) })
const reader = res.body!.getReader()
const decoder = new TextDecoder()             // stream: true 就是增量解码
let buf = ''
for (;;) {
  const { done, value } = await reader.read()
  if (done) break
  buf += decoder.decode(value, { stream: true })
  let i: number
  while ((i = buf.indexOf('\n\n')) >= 0) {   // 和 Python 版一模一样的切法
    const block = buf.slice(0, i); buf = buf.slice(i + 2)
    const data = block.split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5).trim()).join('\n')
    if (data) onEvent(data)                   // setText(t => t + delta)
  }
}
```

- **渲染性能**：每个 token 都 setState 会频繁重渲染，可以把增量先攒在 ref 里，用 `requestAnimationFrame` 每帧合并一次；Markdown 渲染对未闭合的代码块要容错。
- **自动滚动**：用户手动往上翻时暂停自动滚到底，否则没法看前面的内容。
- **停止生成**：`ctrl.abort()` 会断开连接，后端要感知到断开并取消上游请求（明天的 M9）。

**4. 后端和部署要注意**

- FastAPI 用 `StreamingResponse(异步生成器, media_type="text/event-stream")`，加 `Cache-Control: no-cache`。
- Nginx 默认会缓冲响应，导致"等很久一次性吐出来"：关 `proxy_buffering`，或响应头加 `X-Accel-Buffering: no`，`proxy_read_timeout` 调大（第 53 天讲过）。
- 长时间没有输出时（模型在思考、在调工具）定期发 `: ping` 心跳，防止中间代理断开连接。

**SSE 还是 WebSocket**：AI 对话是"一问、服务端持续回"的单向流，SSE 基于普通 HTTP，鉴权、网关、日志都能复用，首选 SSE；需要双向实时（语音、协同编辑）才用 WebSocket（第 31 周细讲）。

**面试这样答：**SSE 是服务端在一个长连接的 HTTP 响应里持续推送文本事件，每个事件由 data、event、id 等字段行组成，以空行结束，冒号开头的是注释，常用来做心跳。解析的关键是网络分包：一次读到的可能是半行甚至半个汉字，所以要用增量解码，把文本放进缓冲区，按空行切出完整事件，剩下的留到下次；OpenAI 格式里增量在 delta.content，收到 [DONE] 结束。前端因为要 POST 和带鉴权头，用 fetch 加 ReadableStream 和 TextDecoder 的 stream 模式，AbortController 做停止生成；部署时关掉 Nginx 缓冲并加心跳。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day61_sse_parser.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 61        # 打开这一天
node study-days/day.js 61 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day61_sse_parser.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 23 | `class SSEParser` |
| 24 | `def __init__()` |
| 28 | `def feed()` |

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# SSE 增量解析：网络分包会切断一行、甚至切断一个汉字，必须用缓冲区按"空行"切事件
import codecs
import json
```

#### 第 2 段 · 原文件第 5～13 行

```python
# 上游按 OpenAI 格式推送的 SSE 原文（每个事件以空行结束，: 开头是注释 / 心跳）
deltas = ["你好", "，我是", " YokeAgent", "。"]
raw = ": ping\n\n"
for d in deltas:
    raw += "data: " + json.dumps({"choices": [{"delta": {"content": d}}]}, ensure_ascii=False) + "\n\n"
raw += "data: [DONE]\n\n"
data = raw.encode()
chunks = [data[i:i + 7] for i in range(0, len(data), 7)]  # 模拟网络每次只到 7 个字节
print("总字节", len(data), "分成", len(chunks), "个包")
```

#### 第 3 段 · 原文件第 15～20 行

```python
# 错误写法：每个包单独 decode，汉字的 3 个字节被切开就会报错
try:
    for c in chunks:
        c.decode()
except UnicodeDecodeError as e:
    print("逐包 decode 失败:", e.reason)
```

#### 第 4 段 · 原文件第 23～26 行

```python
class SSEParser:
    def __init__(self) -> None:
        self.decoder = codecs.getincrementaldecoder("utf-8")()  # 不完整的字节先留着，等下个包
        self.buf = ""
```

#### 第 5 段 · 原文件第 28～37 行

```python
    def feed(self, chunk: bytes) -> list[str]:
        self.buf += self.decoder.decode(chunk)
        self.buf = self.buf.replace("\r\n", "\n")
        events = []
        while "\n\n" in self.buf:  # 空行 = 一个事件结束
            block, self.buf = self.buf.split("\n\n", 1)
            lines = [ln[5:].lstrip(" ") for ln in block.split("\n") if ln.startswith("data:")]
            if lines:  # 只有注释的块（心跳）没有 data，跳过
                events.append("\n".join(lines))  # 多行 data 用换行拼起来
        return events
```

#### 第 6 段 · 原文件第 40～51 行

```python
parser, text, n_events = SSEParser(), "", 0
for c in chunks:
    for ev in parser.feed(c):
        n_events += 1
        if ev == "[DONE]":
            print("收到 [DONE]，结束")
            break
        piece = json.loads(ev)["choices"][0]["delta"].get("content", "")
        text += piece
        print(f"事件 {n_events}: {piece!r} -> 当前屏幕: {text}")
print("最终文本:", text)
print("缓冲区剩余:", repr(parser.buf))
```

### 参考输出（你的程序最后应该打印出这些）

```text
总字节 246 分成 36 个包
逐包 decode 失败: unexpected end of data
事件 1: '你好' -> 当前屏幕: 你好
事件 2: '，我是' -> 当前屏幕: 你好，我是
事件 3: ' YokeAgent' -> 当前屏幕: 你好，我是 YokeAgent
事件 4: '。' -> 当前屏幕: 你好，我是 YokeAgent。
收到 [DONE]，结束
最终文本: 你好，我是 YokeAgent。
缓冲区剩余: ''
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天代码：7 字节一个包，每个包单独 decode
for c in chunks:
    c.decode()
```

- A. 正常解码，打印乱码
- B. 抛出 UnicodeDecodeError: unexpected end of data
- C. 自动把半个汉字拼好

<details><summary>答案与解析</summary>

**正确答案：B**。汉字占 3 字节，被切到两个包里，单独 decode 遇到不完整序列就报错；要用增量解码器。

</details>

### 2. 先作答

SSE 里一个事件以什么作为结束标志？

- A. 一个换行 \n
- B. 一个空行（连续两个换行）
- C. data: [DONE]

<details><summary>答案与解析</summary>

**正确答案：B**。事件之间用空行分隔；[DONE] 只是 OpenAI 约定的整个流结束标记。

</details>

### 3. 先作答

AI 对话前端为什么通常不用 EventSource？

- A. EventSource 已经废弃
- B. EventSource 只能 GET、不能带自定义 Header 和请求体
- C. EventSource 不支持中文

<details><summary>答案与解析</summary>

**正确答案：B**。对话要 POST 发 prompt、带 Authorization，所以用 fetch + ReadableStream 自己解析。

</details>

### 4. 先作答

parser.feed(b": ping\n\n")   # 返回什么？

- A. ['ping']
- B. []
- C. [': ping']

<details><summary>答案与解析</summary>

**正确答案：B**。冒号开头是注释行，块里没有 data 字段，解析器跳过它，返回空列表。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. SSE 的格式要点？</summary>

text/event-stream；字段 data / event / id / retry；事件以空行结束；冒号开头是注释可做心跳；多行 data 用换行拼接。

</details>

<details><summary>2. SSE 解析最容易踩的坑？</summary>

网络分包会切断一行甚至一个汉字：要增量解码 + 缓冲区 + 按空行切事件，剩余部分留到下次。

</details>

<details><summary>3. 前端流式渲染怎么写？</summary>

fetch + res.body.getReader() + TextDecoder({stream}) 解析；AbortController 停止；rAF 合并渲染，用户上翻时暂停自动滚动。

</details>

## 动手任务

① 把今天的切包大小从 7 改成 1、3、50 各跑一次，确认最终文本都一样；② 给 `SSEParser` 加上对 `event:` 和 `id:` 字段的解析，返回 `{"event", "id", "data"}` 字典；③ 用 TS 写一个同样逻辑的 `parseSSE(chunks: Uint8Array[])`，在 Node 24 里用同一份数据跑通。交付：Python 和 TS 两份代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天手写了 SSE 增量解析器（粘贴 Python 代码），也打算用 fetch + ReadableStream 做前端流式渲染。请你扮演面试官，问我 4 个问题：分包和增量解码、EventSource 和 fetch 的取舍、Nginx 代理 SSE 的坑、流式渲染的性能优化。一次一个问题，答完只点评不给答案，最后让我口述一遍完整的数据流。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 61 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day060](../Day060/README.md) ｜ [总目录](../INDEX.md) ｜ [Day062 →](../Day062/README.md)
