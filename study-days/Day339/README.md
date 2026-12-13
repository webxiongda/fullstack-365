# Day 339 · 薄弱点补强（五）

> 第 49 周 · 投递与面试（三） ｜ 阶段 P6 · 投递与面试
> 日期：2027-11-17（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：补强"流式输出断线怎么办"和"用户点停止后 Agent 怎么取消"两个前后端交叉的薄弱点：能讲清 SSE 的 Last-Event-ID 续传、事件日志、取消信号一路传到工具子进程

**为什么值得学**：面试官知道你是前端出身，最爱问"流式输出断了怎么办""用户点停止后台在干什么"，这是你最该拿满分的题；在 YokeAgent 里，Run 事件流和取消就是这么实现的

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. SSE 断线怎么续传？
2. 用户点停止后端做什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| SSE | 服务端通过一个一直不关的 HTTP 响应，按 `id: / data:` 格式一条条推事件 |
| Last-Event-ID | 浏览器重连时自动带上的请求头，值是断线前收到的最后一个事件 id |
| 事件日志 | Run 产生的每个事件先落库并编号，推送只是"读日志发出去" |
| 取消传播 | "停止"信号从前端一路传到后端任务、模型请求、工具子进程 |
| 协作式取消 | 不是强杀，而是在安全点检查取消标记，自己收尾后退出 |

**结论**：流式输出要把**"生成"和"推送"拆开**。Agent 在后台跑，把事件按递增 id 写进事件日志；SSE 连接只负责从日志里读、推给前端。断线重连时浏览器带上 Last-Event-ID，服务端从下一条开始补发，不重不漏，Run 本身完全不受影响。

**薄弱点 1：流式输出断线**（今天的代码）

**面试题**："用户网络抖了一下，SSE 断了，回答是不是就没了？"

**标准答案**：不会。① Run 由 Worker 执行，和 HTTP 连接无关，连接断开只是停止推送；② 每个事件带递增 id 先写进事件日志（Redis Stream 或 PostgreSQL 表）；③ 浏览器的 EventSource 断线后自动重连，并在请求头带 `Last-Event-ID`；④ 服务端只补发 id 更大的事件。今天的代码用 `http.server` 起了一个真实的本地 SSE 服务，第一次连接收 3 条后主动断开，带 `Last-Event-ID: 3` 重连收到 4～6，拼起来 1～6 不重不漏。

**追问链**：

- **① 前端用 fetch 读流（为了发 POST 和带鉴权头），没有自动重连怎么办？** → 自己记住最后一个 id，断线后按退避重试，手动带 `Last-Event-ID` 头或 `?after=` 参数。EventSource 不能自定义请求头，所以鉴权常用 Cookie，或者先换一个短期 token 放在 URL 上。
- **② token 一个字一个事件，日志会不会太大？** → 按 50～100 毫秒合并成一批再写；Run 结束后把 token 事件压成最终消息，只保留步骤级事件；事件日志设过期时间。
- **③ 多实例部署，重连到了另一台机器？** → 事件日志在共享存储里，任何实例都能补发；新事件用 Redis Pub/Sub 或 Stream 通知所有实例。Nginx 要关掉代理缓冲（`proxy_buffering off`），否则事件会被攒着一起发。

```
// 前端：fetch 读流 + 断线续传（示意）
let lastId = 0
async function follow(runId) {
  const res = await fetch('/runs/' + runId + '/events', { headers: { 'Last-Event-ID': String(lastId) } })
  // 逐块解析 "id: N" 和 "data: ..."，每收到一条就更新 lastId
  // 读到流结束但 Run 没有 done 事件：等 1s、2s、4s 后重新 follow(runId)
}
```

**薄弱点 2：用户点了"停止"**

**面试题**："用户点停止，前端 abort 了请求，后端 Agent 还在跑吗？"

**标准答案**：只 abort 前端请求是不够的，因为 Run 和连接已经解耦了（见薄弱点 1）。要单独调 `POST /runs/{id}/cancel`：① 把 Run 标记为 `cancelling`；② 执行这个 Run 的 Worker 收到信号后对 asyncio Task 调 `cancel()`，正在等待的模型请求会抛 `CancelledError`；③ 工具在子进程或沙箱里跑的，发 SIGTERM，超时再 SIGKILL；④ 收尾时把已完成的步骤写入 Checkpoint，状态改为 `cancelled`，推一条 cancelled 事件。

**追问链**：

- **① 已经发出去的邮件能撤回吗？** → 不能回滚，只能记录和补偿。所以高危副作用前要审批，取消只保证"不再做新的副作用"。
- **② 工具正写到一半被取消，数据会坏吗？** → 关键操作包在 `asyncio.shield` 或短事务里，取消只在步骤之间的安全点生效。
- **③ 取消请求打到了另一台机器？** → 取消标记写共享存储（Redis 或数据库），Worker 每个安全点检查一次，或者订阅取消频道。

**薄弱点 3（顺带）：SSE、WebSocket、轮询怎么选**

| 方案 | 适合 | 注意 |
| --- | --- | --- |
| SSE | 服务端单向推（Agent 输出、进度） | 基于 HTTP，自带重连和 Last-Event-ID；HTTP/1.1 下每个域名连接数有限，HTTP/2 下没这个问题 |
| WebSocket | 双向、高频交互（语音、协同编辑） | 要自己做心跳、重连、续传；网关和负载均衡要支持 |
| 轮询 | 低频状态查询（任务列表的状态） | 简单可靠，延迟高 |

**面试这样答：**我把生成和推送拆开：Agent 在 Worker 里跑，每个事件带递增 id 先写事件日志，SSE 只负责从日志里读出来推。断线后浏览器带 Last-Event-ID 重连，服务端只补发更大的 id，不重不漏，Run 本身不受影响。也正因为解耦，用户点停止时不能只 abort 请求，要调 cancel 接口：Worker 取消 asyncio Task、终止工具子进程、在安全点写 Checkpoint 并把状态改成 cancelled。已经发生的副作用不回滚，所以高危操作前要审批。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day339_sse_resume.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 339        # 打开这一天
node study-days/day.js 339 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day339_sse_resume.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 9 | `class Handler` |
| 10 | `def do_GET()` |
| 25 | `def log_message()` |
| 28 | `def read_events()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# 薄弱点补强（五）：SSE 断线续传——服务端按 Last-Event-ID 从事件日志里补发
import http.client
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
```

#### 第 2 段 · 原文件第 6～7 行

```python
# 一个 Run 产生的事件先落库（这里用列表代替），id 单调递增
EVENTS = [(i, t) for i, t in enumerate(["plan", "tool:search", "tool:read", "token:退款", "token:规则", "done"], 1)]
```

#### 第 3 段 · 原文件第 9～23 行

```python
class Handler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        last = int(self.headers.get("Last-Event-ID", "0"))  # 断线前收到的最后一个 id
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        for eid, data in EVENTS:
            if eid <= last:
                continue  # 已经收过的不重发
            try:
                self.wfile.write(f"id: {eid}\ndata: {data}\n\n".encode())
                self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError):
                return  # 客户端断开：Run 本身继续跑，只是不推了
```

#### 第 4 段 · 原文件第 25～26 行

```python
    def log_message(self, *args: object) -> None:
        pass  # 不打印访问日志，保证输出确定
```

#### 第 5 段 · 原文件第 28～43 行

```python
def read_events(port: int, last_id: int | None, limit: int) -> list[tuple[int, str]]:
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
    headers = {"Last-Event-ID": str(last_id)} if last_id is not None else {}
    conn.request("GET", "/runs/42/events", headers=headers)
    resp = conn.getresponse()
    got: list[tuple[int, str]] = []
    eid = 0
    while len(got) < limit:
        line = resp.readline().decode().rstrip("\n")
        if not line and resp.isclosed():
            break
        if line.startswith("id: "):
            eid = int(line[4:])
        elif line.startswith("data: "):
            got.append((eid, line[6:]))
    conn.close()  # 读够 limit 条就主动断开，模拟网络中断
```

#### 第 6 段 · 原文件第 44 行

```python
    return got
```

#### 第 7 段 · 原文件第 46～48 行

```python
server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
port = server.server_address[1]
```

#### 第 8 段 · 原文件第 50～57 行

```python
first = read_events(port, None, limit=3)
print("第一次连接收到:", first)
last_id = first[-1][0]
second = read_events(port, last_id, limit=99)
print(f"带 Last-Event-ID: {last_id} 重连收到:", second)
ids = [e for e, _ in first + second]
print("拼起来的 id:", ids, "| 不重不漏:", ids == list(range(1, len(EVENTS) + 1)))
server.shutdown()
```

### 参考输出（你的程序最后应该打印出这些）

```text
第一次连接收到: [(1, 'plan'), (2, 'tool:search'), (3, 'tool:read')]
带 Last-Event-ID: 3 重连收到: [(4, 'token:退款'), (5, 'token:规则'), (6, 'done')]
拼起来的 id: [1, 2, 3, 4, 5, 6] | 不重不漏: True
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
# 带 Last-Event-ID: 3 重连后，第一条收到的事件是？
```

- A. (1, 'plan')
- B. (3, 'tool:read')
- C. (4, 'token:退款')
- D. (6, 'done')

<details><summary>答案与解析</summary>

**正确答案：C**。服务端跳过 id ≤ 3 的事件，从 4 开始补发。

</details>

### 2. 先作答

# 客户端第一次连接收 3 条就断开，服务端的 Handler 会怎样？

- A. 抛异常导致服务崩溃
- B. 写入时遇到 BrokenPipeError / ConnectionResetError，直接 return；Run 本身不受影响
- C. 把剩下的事件缓存到客户端下次来

<details><summary>答案与解析</summary>

**正确答案：B**。代码里捕获了断连异常；事件本来就在日志里，下次按 Last-Event-ID 补发。

</details>

### 3. 先作答

前端用 fetch 读 SSE 流（为了带 Authorization 头），断线后会自动重连吗？

- A. 会，和 EventSource 一样
- B. 不会，要自己记最后的 id、退避重试并带上 Last-Event-ID
- C. fetch 不能读流

<details><summary>答案与解析</summary>

**正确答案：B**。自动重连和自动带 Last-Event-ID 是 EventSource 的能力，fetch 要自己实现。

</details>

### 4. 先作答

用户点"停止"，前端只调了 AbortController.abort()，结果是？

- A. 后端 Agent 立即停止
- B. 只是断开了推送连接，Run 还在 Worker 里跑，要另外调 cancel 接口
- C. 模型请求自动退款

<details><summary>答案与解析</summary>

**正确答案：B**。Run 和连接已经解耦，断开连接只停止推送。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. SSE 断线怎么续传？</summary>

生成和推送分离：事件带递增 id 先写日志；重连带 Last-Event-ID，服务端只补发更大的 id；多实例共享事件日志，Nginx 关代理缓冲。

</details>

<details><summary>2. 用户点停止后端做什么？</summary>

调 cancel 接口标记 cancelling；Worker 取消 asyncio Task、SIGTERM 工具子进程；安全点写 Checkpoint，状态改 cancelled；已发生的副作用不回滚只记录。

</details>

## 动手任务

运行今天的代码，然后：① 给事件加一个 `cancelled` 类型：在 EVENTS 里第 4 条后插入取消，验证重连后客户端能收到 cancelled 并停止读取；② 用 TypeScript 写一个 20 行以内的 `follow(runId)` 函数草稿（fetch + 逐行解析 + 记录 lastId + 指数退避重连），不用真的跑；③ 把薄弱点 1、2 的标准答案用自己的话各写 100 字，录音各讲一遍。交付：改好的 Python 代码和输出、TS 草稿、两段回答稿。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一位前端出身、现在做 Agent 平台的面试官，知道我有 7 年前端经验，所以会在流式交互上按高标准追问。请围绕"SSE 断线续传、用户点停止后的取消传播、SSE / WebSocket / 轮询选型"连环提问，每个话题追问 3 层（多实例部署、Nginx 缓冲、副作用无法回滚、取消落在工具执行中途等）。一次只问一个问题，不给答案；我答错时只告诉我"哪里不对"，让我再想一次；最后列出我答得不够深的点。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 339 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day338](../Day338/README.md) ｜ [总目录](../INDEX.md) ｜ [Day340 →](../Day340/README.md)
