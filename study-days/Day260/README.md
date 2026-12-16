# Day 260 · SSE 还是 WebSocket

> 第 38 周 · 实时通信与 Generative UI ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-09-06（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能说清 Agent 执行过程推送为什么首选 SSE、什么时候必须上 WebSocket，并能手写 SSE 的线上格式（data / event / id / retry / 注释行）和解析规则

**为什么值得学**：面试常问"流式输出你用的什么、为什么不用 WebSocket"；YokeAgent 的 Run 页面（M38）要实时显示每一步，选错协议后面断线补发、网关配置、鉴权都会很难做

## 🧑‍🍼 保姆级带学（照着做就行）

> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：python，预计 1 小时。

### 开始前 1 分钟
- 终端输入 `uv --version`，没有就 `brew install uv`
- 第三方库由 `check` 按固定版本自动安装，不用手动 pip
- 在仓库根目录运行命令

### 手把手步骤
1. 5 分钟：读「先说结论」和今天的目标，合上资料用自己的话复述；说不清先看大图。
2. 10 分钟：读核心讲解，遇到名词查术语表，把不懂的 2 个问题写下来。
3. 25 分钟：打开 Day 文件夹，先猜代码输出并写下来，再按分段参考一行行敲；每 10 行运行一次。
4. 10 分钟：运行 check，和 expected.txt 逐行比对；不一致先看第一条差异。
5. 10 分钟：做 3 道自测题，错题写进 mistakes.md。
6. 10 分钟：完成动手任务，闭卷写 3 句总结：学了什么、哪里卡、明天先做什么。

### 复制即用命令
- `node study-days/day.js 260`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 260 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 260 answer`：卡住 20 分钟后再看参考代码

### 卡住了？常见报错
| 报错/现象 | 怎么排查 |
| --- | --- |
| `ModuleNotFoundError` | 用 `uv run` 或课程的 `check` 运行；不要用系统 python3 |
| `IndentationError` | 统一 4 个空格，不要 Tab 和空格混用 |
| `SyntaxError: invalid character` | 检查中文引号、全角空格、全角冒号 |
| `AttributeError` | 先 `print(type(x))` 看对象类型，再核对库版本和 API |

### 完成标准（今天算学会的证据）
- [ ] 能不看资料说出今天的目标
- [ ] 代码/任务完成并留下证据
- [ ] 3 道自测题至少对 2 道，错题已记录
- [ ] 能用自己的话向同事讲 1 分钟
- [ ] 闭卷 3 句总结写完

### 还是不会？复制这段话问 AI 教练
```text
我是 8 年前端，正在学「第 260 天：SSE 还是 WebSocket」，阶段目标：能说清 Agent 执行过程推送为什么首选 SSE、什么时候必须上 WebSocket，并能手写 SSE 的线上格式（data / event / id / retry / 注释行）和解析规则。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Agent 执行过程推送为什么选 SSE？
2. SSE 上线最常见的三个坑？
3. SSE 解析的三条规则？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| SSE（Server-Sent Events） | 服务端通过一个一直不关的 HTTP 响应，持续往浏览器推文本事件，单向：服务端 → 客户端 |
| EventSource | 浏览器内置的 SSE 客户端，自带断线重连，会自动带上 Last-Event-ID 请求头 |
| WebSocket | 先用 HTTP 握手升级，再变成一条双向的长连接，两边都能随时发消息，支持二进制 |
| text/event-stream | SSE 响应的 Content-Type，浏览器看到它才按事件流解析 |
| 心跳 | 定时发一行注释（冒号开头），防止代理和负载均衡把"很久没数据"的连接掐掉 |
| 代理缓冲 | Nginx 等反向代理默认攒够一批再转发，会让"逐字输出"变成"最后一次性出来" |

**结论**：Agent 的执行过程是**服务端单向往外推**（思考、工具调用、结果、最终回答），用户的操作（批准、拒绝、取消）频率很低，用普通 `POST` 就够了。所以 **SSE + REST** 是默认方案：它就是普通 HTTP，网关、鉴权、日志、限流都不用改，还自带断线重连和续传。只有**双向高频**或**二进制**的场景（实时语音、协同编辑、多人游戏）才上 WebSocket。OpenAI、Anthropic 的流式接口都是 SSE。

**1. 两者对比**

|  | SSE | WebSocket |
| --- | --- | --- |
| 方向 | 服务端 → 客户端 | 双向 |
| 协议 | 普通 HTTP 响应，一直不结束 | HTTP 握手后升级成独立协议（ws / wss） |
| 数据 | UTF-8 文本 | 文本或二进制 |
| 断线重连 | EventSource 自动重连 + Last-Event-ID 续传 | 自己写重连、自己设计续传 |
| 鉴权 | Cookie 直接带；EventSource 不能加自定义请求头 | 握手时带 Cookie / URL 参数，或连上后发鉴权消息 |
| 网关 / 代理 | 当普通 HTTP 处理，注意关缓冲、调超时 | 要配置 Upgrade 头，部分企业代理会拦 |
| 连接数 | HTTP/1.1 下同域名最多约 6 条，HTTP/2 多路复用无此问题 | 每条一个 TCP 连接 |
| 适合 | LLM 流式输出、任务进度、通知 | 实时语音、协同编辑、游戏 |

前端类比：SSE 像 `fetch` 拿到一个永远读不完的 `ReadableStream`；WebSocket 像在页面里开了一条 `postMessage` 通道。

**2. SSE 的线上格式（今天代码演示的就是这个）**

```
: connected                  ← 冒号开头是注释，浏览器忽略，常用来做心跳
retry: 3000                  ← 断线后 3 秒重连
id: 2                        ← 事件编号，浏览器记住它，重连时放进 Last-Event-ID
event: llm.delta             ← 事件类型，不写就是 message
data: 第一行
data: 第二行                 ← 多个 data 行用换行拼接
                             ← 空行 = 这条事件结束，派发出去
```

运行结果里，`id=2` 的 data 是 `'第一行\n第二行'`，`id=3` 没写 event 所以类型是 `message`。解析规则就三条：**空行派发、data 多行拼接、id 会被记住**。数据本身一般放一行 JSON，不要在 JSON 里换行。

**3. 服务端写法（FastAPI，参考）**

```
from fastapi.responses import StreamingResponse

@app.get("/runs/{run_id}/events")
async def run_events(run_id: str):
    async def gen():
        async for ev in subscribe(run_id):          # 事件来源：Redis / 队列
            yield f"id: {ev.seq}\nevent: {ev.type}\ndata: {ev.json()}\n\n"
    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})
```

**4. 浏览器端（参考）**

```
const es = new EventSource('/api/runs/r1/events', { withCredentials: true })
es.addEventListener('llm.delta', (e) => append(JSON.parse(e.data).text))
es.addEventListener('run.finished', () => es.close())   // 不 close 会一直自动重连
```

注意：服务端写了 `event: llm.delta`，前端用 `es.onmessage` 是**收不到**的，只能 `addEventListener('llm.delta')`。要带 `Authorization` 头或用 POST 发请求体（像 OpenAI 那样），就不能用 EventSource，改用 `fetch` + `ReadableStream` 自己解析（或 `@microsoft/fetch-event-source`），重连也要自己写。

**5. 上线常见坑**

- **代理缓冲**：Nginx 配 `proxy_buffering off` 或响应头 `X-Accel-Buffering: no`；gzip 压缩也会攒数据，SSE 路径要关掉。
- **空闲超时**：Nginx `proxy_read_timeout` 默认 60 秒，Agent 想 2 分钟没输出就会被断开。每 15 秒发一行 `: ping`。
- **连接数**：HTTP/1.1 下开 7 个标签页，第 7 个会一直挂起。线上用 HTTP/2，或多标签页共用一条连接。
- **服务端资源**：每条 SSE 连接都占一个协程，客户端断开要能感知并退出循环（第 262 天）。

**在 YokeAgent 里**：`GET /runs/{id}/events` 用 SSE 推执行事件，`POST /approvals/{id}/decision`、`POST /runs/{id}/cancel` 走 REST。以后做语音助手再单独加 WebSocket。

**面试这样答：**Agent 执行过程是服务端单向推送，用户操作很少，所以我用 SSE 推事件、REST 接用户操作。SSE 是普通 HTTP，网关、鉴权、监控都不用改，浏览器自带重连，还能用 Last-Event-ID 续传。上线要注意三点：关掉代理缓冲，否则前端看不到逐字输出；定时发注释行当心跳，防止空闲超时；用 HTTP/2 避免同域名 6 条连接的限制。只有实时语音、协同编辑这种双向高频或二进制的场景，我才会选 WebSocket。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day218_sse_wire.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 260        # 打开这一天
node study-days/day.js 260 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day218_sse_wire.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 15 | `class Handler` |
| 16 | `def do_GET()` |
| 26 | `def log_message()` |
| 29 | `def parse_sse()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# SSE 线上格式：标准库起一个本地 SSE 服务，客户端按规范逐行解析（不联网，只连 127.0.0.1）
import http.client
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
```

#### 第 2 段 · 原文件第 6～13 行

```python
FRAMES = [
    ": connected\n\n",                                    # 冒号开头是注释，常用来做心跳
    "retry: 3000\n\n",                                    # 告诉浏览器断线后 3 秒重连
    "id: 1\nevent: step.started\ndata: {\"step\": \"search\"}\n\n",
    "id: 2\nevent: llm.delta\ndata: 第一行\ndata: 第二行\n\n",  # 多个 data 行用 \n 拼起来
    "id: 3\ndata: 没写 event 就是 message\n\n",
    "id: 4\nevent: run.finished\ndata: {\"status\": \"ok\"}\n\n",
]
```

#### 第 3 段 · 原文件第 15～24 行

```python
class Handler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream; charset=utf-8")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Accel-Buffering", "no")       # 让 Nginx 别缓冲，否则前端一次性收到
        self.end_headers()
        for frame in FRAMES:
            self.wfile.write(frame.encode())
            self.wfile.flush()
```

#### 第 4 段 · 原文件第 26～27 行

```python
    def log_message(self, *args) -> None:                 # 关掉访问日志，保持输出干净
        pass
```

#### 第 5 段 · 原文件第 29～44 行

```python
def parse_sse(lines):
    # 规范要点：空行触发派发；data 多行拼接；id 会被记住（断线重连时作为 Last-Event-ID）
    event, data, last_id = "message", [], None
    for raw in lines:
        line = raw.decode().rstrip("\n")
        if line == "":
            if data:
                yield last_id, event, "\n".join(data)
            event, data = "message", []
            continue
        if line.startswith(":"):
            continue
        field, _, value = line.partition(":")
        value = value[1:] if value.startswith(" ") else value
        if field == "data":
            data.append(value)
```

#### 第 6 段 · 原文件第 45～50 行

```python
        elif field == "event":
            event = value
        elif field == "id":
            last_id = value
        elif field == "retry":
            print("收到 retry =", value, "毫秒")
```

#### 第 7 段 · 原文件第 52～60 行

```python
server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
conn = http.client.HTTPConnection("127.0.0.1", server.server_address[1])
conn.request("GET", "/runs/r1/events", headers={"Accept": "text/event-stream"})
resp = conn.getresponse()
print("Content-Type:", resp.getheader("Content-Type"))
for last_id, event, data in parse_sse(iter(resp.readline, b"")):
    print(f"id={last_id} event={event} data={data!r}")
server.shutdown()
```

### 参考输出（你的程序最后应该打印出这些）

```text
Content-Type: text/event-stream; charset=utf-8
收到 retry = 3000 毫秒
id=1 event=step.started data='{"step": "search"}'
id=2 event=llm.delta data='第一行\n第二行'
id=3 event=message data='没写 event 就是 message'
id=4 event=run.finished data='{"status": "ok"}'
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 服务端发出下面这段（最后有一个空行），EventSource 收到的 e.data 是？
id: 7
data: a
data: b
```

- A. 'a'
- B. 'b'
- C. 'a\nb'
- D. 'ab'

<details><summary>答案与解析</summary>

**正确答案：C**。同一条事件里的多个 data 行用换行符拼接，今天代码 id=2 的输出就是这样。

</details>

### 2. 先作答

本地开发逐字输出正常，部署到 Nginx 后前端等很久才一次性出现全部内容。最可能的原因？

- A. 模型变慢了
- B. Nginx 代理缓冲把数据攒起来了
- C. EventSource 不支持中文
- D. HTTP/2 的问题

<details><summary>答案与解析</summary>

**正确答案：B**。关掉 proxy_buffering 或返回 X-Accel-Buffering: no，同时 SSE 路径关 gzip。

</details>

### 3. 先作答

服务端每条都写了 event: llm.delta，前端写了 es.onmessage = (e) =&gt; ...，结果？

- A. 正常收到所有事件
- B. 一条都收不到，onmessage 只接收类型为 message 的事件
- C. 只收到第一条
- D. 浏览器报错

<details><summary>答案与解析</summary>

**正确答案：B**。指定了 event 字段的事件要用 addEventListener("llm.delta") 监听。

</details>

### 4. 先作答

下面哪个场景更应该用 WebSocket 而不是 SSE？

- A. 展示 Agent 每一步的执行过程
- B. LLM 逐字输出
- C. 实时语音对话，双向传音频帧
- D. 任务完成通知

<details><summary>答案与解析</summary>

**正确答案：C**。双向、高频、二进制才是 WebSocket 的主场。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Agent 执行过程推送为什么选 SSE？</summary>

单向推送为主、用户操作走 REST；SSE 是普通 HTTP，网关和鉴权不用改，浏览器自带重连和 Last-Event-ID 续传。

</details>

<details><summary>2. SSE 上线最常见的三个坑？</summary>

代理缓冲（关 proxy_buffering / gzip）、空闲超时（15 秒注释心跳）、HTTP/1.1 同域名 6 条连接上限（用 HTTP/2）。

</details>

<details><summary>3. SSE 解析的三条规则？</summary>

空行派发一条事件；多个 data 行用换行拼接；id 被记住，重连时作为 Last-Event-ID 发回服务端。

</details>

## 动手任务

运行今天的代码，然后改两处：① 在 FRAMES 里加一条 `: ping` 心跳和一条没有 data 的事件（只有 `event: x` 和空行），观察解析器是不是正确地忽略了它们；② 给 `parse_sse` 加一个 `last_id` 返回值，模拟"断线后要带回服务端的 Last-Event-ID"。再写一段 3 行的笔记：YokeAgent 为什么用 SSE + REST，什么情况下你会改用 WebSocket。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在为 Agent 执行过程的实时推送做技术选型（SSE 还是 WebSocket）。请你扮演架构评审的同事，连续问我 5 个问题，覆盖：两者的协议区别、断线重连、鉴权、经过 Nginx / 网关时的坑、连接数限制。每次只问一个，我回答后你点评哪里说得不准确、给一个提示让我自己补全，不要直接给出完整答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 260 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day259](../Day259/README.md) ｜ [总目录](../INDEX.md) ｜ [Day261 →](../Day261/README.md)
