# Day 062 · 项目 M9：流式对话接口

> 第 9 周 · LLM 基础原理 ｜ 阶段 P2 · LLM 应用 × AI 全栈成型
> 日期：2027-02-13（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M9：给 YokeAgent 加上流式对话接口，后端流式调用大模型并自己解析 SSE，React 页面逐字显示、可以停止生成

**为什么值得学**：流式对话是 AI 全栈 v1 的第一块招牌功能，前后端一起做完能完整讲出"一个 token 从上游到屏幕"的链路，这是前端出身做 AI 全栈最有说服力的项目点

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M9 怎么保证用户停止后上游也停？
2. M9 的 SSE 链路有哪几段？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**。目标是 **M9：流式对话接口**。技术栈：httpx + SSE + FastAPI + React。验收标准有四条：后端自己解析上游 SSE（处理分包和 [DONE]）、前端用 fetch + ReadableStream 渲染且能停止、用户停止后后端也取消上游请求、API Key 只在服务端环境变量里。按下面 7 步做。

**第 1 步：配置和密钥（15 分钟）**

```
# .env（已在 .gitignore 里）
LLM_BASE_URL=https://厂商的 OpenAI 兼容地址/v1
LLM_API_KEY=从厂商控制台复制
LLM_MODEL=模型名
```

用 pydantic-settings 读配置，启动时缺 Key 直接报错退出。**坑**：Key 绝不能出现在前端代码、接口响应、日志里；日志打印请求头时要脱敏。

**第 2 步：上游流式客户端（30 分钟）**

- 在 lifespan 里创建一个全局 `httpx.AsyncClient`（连接池复用），超时分开设：连接 10 秒、读 60 秒（读超时是"两个包之间最长多久"）。
- 用 `client.stream("POST", url, json=..., headers=...)` 发 `"stream": true` 的请求，`async for` 逐块读。
- 解析用第 61 天的 `SSEParser`（增量解码 + 按空行切事件），或者 httpx 的 `aiter_lines()` 按行处理：只取 `data:` 行、跳过心跳、遇到 `[DONE]` 结束。**坑**：上游非 200 时先读出错误体再抛业务异常，别把错误页当 SSE 解析。

**第 3 步：下游 SSE 接口（30 分钟）**

```
@router.post("/chat/stream")
async def chat_stream(body: ChatIn, user=Depends(current_user)):
    return StreamingResponse(relay(body, user), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})
```

下游事件自己定义格式，不要原样透传上游：`data: {"delta": "..."}` 表示增量、`event: done` 表示结束、`event: error` 表示出错。这样以后换模型厂商，前端不用改。

**第 4 步：停止生成要一路传到上游（25 分钟）**

- 前端 `abort()` 后连接断开，Starlette 会取消正在运行的生成器，`async with client.stream(...)` 退出时关闭上游连接，上游就不再生成、不再计费。
- 在生成器的 `finally` 里记录"上游请求已关闭"和已生成的内容，测试里断言它确实被执行（今天的代码用 `aclose()` 模拟了这一步）。
- **坑**：不要在生成器里 `except BaseException` 吞掉取消；不要把上游请求放进 `create_task` 后台跑，否则前端断开了它还在跑。

**第 5 步：React 页面（40 分钟）**

- 输入框 + 消息列表 + "发送 / 停止"按钮；用第 61 天的 fetch + ReadableStream 写法，封装成 `useChatStream()` hook，返回 `{ text, status, send, stop }`。
- 状态覆盖：发送中禁用按钮防重复提交、空输入不发、出错显示重试、停止后保留已生成的内容。
- 开发时用 Vite 的 proxy 把 `/chat` 转到 FastAPI，避免跨域。

**第 6 步：测试（30 分钟）**

下面的代码就是测试思路的最小版本：用 `http.server` 在 127.0.0.1 随机端口起一个假的上游，故意把每行切成两个包发送，再用 TestClient 消费我们的流式接口。pytest 里把假上游做成 fixture，至少覆盖：正常流完整收到、分包能正确拼接、上游 500 时下游收到 error 事件、停止后 finally 执行、上游收到的 Authorization 来自环境变量。

**第 7 步：部署检查（10 分钟）**：Nginx 关缓冲、`proxy_read_timeout` 调到 300 秒；线上用浏览器 Network 面板确认响应是一段一段到达的，而不是最后一次性出现。

**常见坑汇总**：每个包单独 decode 导致中文乱码；没处理心跳行导致 JSON 解析报错；Nginx 缓冲导致"假流式"；前端停止了后端还在跑；httpx 读了系统代理环境变量连不上本地服务（代码里用 `trust_env=False`）；Key 写进了前端。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day62_m9_stream_chat.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 62        # 打开这一天
node study-days/day.js 62 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with fastapi==0.167.0 --with httpx==0.29.0 --with pydantic==2.14.4 python day62_m9_stream_chat.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 13 | `class FakeUpstream` |
| 14 | `def do_POST()` |
| 30 | `def log_message()` |
| 38 | `def relay()` |
| 58 | `class ChatIn` |
| 62 | `def chat_stream()` |
| 72 | `def stop_after_two()` |

### 分段参考（共 13 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～9 行

```python
# M9 最小闭环：FastAPI 流式调用上游大模型（本地假服务），解析上游 SSE 再推给前端，支持停止生成
import asyncio, json, os, threading, warnings
warnings.filterwarnings("ignore", message=".*httpx2")  # 屏蔽 TestClient 的弃用提示
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import httpx
from fastapi import FastAPI
from fastapi.responses import StreamingResponse
from fastapi.testclient import TestClient
from pydantic import BaseModel
```

#### 第 2 段 · 原文件第 11 行

```python
SEEN: dict = {}  # 记录上游收到了什么，用来验证 Key 只在服务端
```

#### 第 3 段 · 原文件第 13～28 行

```python
class FakeUpstream(BaseHTTPRequestHandler):  # 假的 OpenAI 兼容服务，按 SSE 分块返回
    def do_POST(self) -> None:
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        SEEN.update(auth=self.headers["Authorization"], stream=body["stream"])
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.end_headers()
        try:
            for piece in ["流式", "输出", "已经", "跑通"]:
                b = ("data: " + json.dumps({"choices": [{"delta": {"content": piece}}]}) + "\n\n").encode()
                for part in (b[:9], b[9:]):  # 故意把一行切成两个包发出去
                    self.wfile.write(part)
                    self.wfile.flush()
            self.wfile.write(b"data: [DONE]\n\n")
        except BrokenPipeError:  # 下游停止生成后连接被断开
            pass
```

#### 第 4 段 · 原文件第 30 行

```python
    def log_message(self, *args) -> None: ...
```

#### 第 5 段 · 原文件第 32～36 行

```python
upstream = ThreadingHTTPServer(("127.0.0.1", 0), FakeUpstream)  # 端口 0 = 随机空闲端口
threading.Thread(target=upstream.serve_forever, daemon=True).start()
os.environ["LLM_API_KEY"] = "sk-only-on-server"  # 演示用；真实项目由部署环境注入，绝不下发给前端
UPSTREAM = f"http://127.0.0.1:{upstream.server_port}/v1/chat/completions"
LOG: list[str] = []
```

#### 第 6 段 · 原文件第 38～53 行

```python
async def relay(prompt: str):  # 上游 SSE → 解析出增量文本 → 重新编码成我们自己的 SSE 事件
    payload = {"model": "fake", "stream": True, "messages": [{"role": "user", "content": prompt}]}
    async with httpx.AsyncClient(timeout=httpx.Timeout(10, read=30), trust_env=False) as client:  # 不读系统代理
        async with client.stream("POST", UPSTREAM, json=payload,
                                 headers={"Authorization": f"Bearer {os.environ['LLM_API_KEY']}"}) as resp:
            try:
                async for line in resp.aiter_lines():  # 按行切，跨包的半行会被缓冲
                    if not line.startswith("data:"):
                        continue
                    data = line[5:].strip()
                    if data == "[DONE]":
                        yield "event: done\ndata: {}\n\n"
                        return
                    delta = json.loads(data)["choices"][0]["delta"].get("content", "")
                    yield f"data: {json.dumps({'delta': delta}, ensure_ascii=False)}\n\n"
            finally:
```

#### 第 7 段 · 原文件第 54 行

```python
                LOG.append("上游请求已关闭")  # 正常结束、异常、停止生成都会走到这里
```

#### 第 8 段 · 原文件第 56 行

```python
app = FastAPI()
```

#### 第 9 段 · 原文件第 58～59 行

```python
class ChatIn(BaseModel):
    prompt: str  # 真实项目里是 messages 列表
```

#### 第 10 段 · 原文件第 61～64 行

```python
@app.post("/chat/stream")
async def chat_stream(body: ChatIn) -> StreamingResponse:
    return StreamingResponse(relay(body.prompt), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})
```

#### 第 11 段 · 原文件第 66～70 行

```python
with TestClient(app) as c, c.stream("POST", "/chat/stream", json={"prompt": "hi"}) as r:
    print("状态码", r.status_code, r.headers["content-type"])
    events = [ln for ln in r.iter_lines() if ln]
print("前端收到:", events)
print("上游看到的鉴权头:", SEEN["auth"], "stream =", SEEN["stream"])
```

#### 第 12 段 · 原文件第 72～76 行

```python
async def stop_after_two() -> None:
    gen = relay("hi")
    got = [await gen.__anext__() for _ in range(2)]  # 前端收到两段后点了"停止"
    await gen.aclose()  # 断开连接时 Starlette 会取消生成器，效果等同 aclose
    print("停止前收到", len(got), "段:", [json.loads(g[6:])["delta"] for g in got])
```

#### 第 13 段 · 原文件第 78～80 行

```python
asyncio.run(stop_after_two())
print("两次请求的日志:", LOG)
upstream.shutdown()
```

### 参考输出（你的程序最后应该打印出这些）

```text
状态码 200 text/event-stream; charset=utf-8
前端收到: ['data: {"delta": "流式"}', 'data: {"delta": "输出"}', 'data: {"delta": "已经"}', 'data: {"delta": "跑通"}', 'event: done', 'data: {}']
上游看到的鉴权头: Bearer sk-only-on-server stream = True
停止前收到 2 段: ['流式', '输出']
两次请求的日志: ['上游请求已关闭', '上游请求已关闭']
```

## 本周项目里程碑 M9

**流式对话接口** ｜ 技术栈：httpx + SSE + React

后端流式调用大模型，用 SSE 推给 React 页面，逐字显示

验收标准：

- [ ] 后端自己解析上游 SSE，处理分包和 [DONE]
- [ ] 前端用 fetch + ReadableStream 渲染，可以停止生成
- [ ] 用户停止后后端也取消上游请求
- [ ] API Key 只在服务端环境变量里

**面试讲法**：流式的难点是网络分包会把一行 data 切开，要用缓冲区按行切；停止生成时要把取消信号一路传到上游请求。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天代码：前端收到的最后两行是？
events = [ln for ln in r.iter_lines() if ln]
print(events[-2:])
```

- A. ['data: {"delta": "跑通"}', 'data: [DONE]']
- B. ['event: done', 'data: {}']
- C. ['data: [DONE]', '']

<details><summary>答案与解析</summary>

**正确答案：B**。后端没有透传上游的 [DONE]，而是转成自己定义的 done 事件；iter_lines 按行返回，空行被过滤掉了。

</details>

### 2. 先作答

await gen.aclose()   # 前端只收到两段就停止了，relay 里的 finally 会执行吗？

- A. 不会，生成器被丢弃了
- B. 会，aclose 在 yield 处抛 GeneratorExit，async with 和 finally 都会执行
- C. 只有上游返回 [DONE] 才会执行

<details><summary>答案与解析</summary>

**正确答案：B**。输出里两次请求都记录了"上游请求已关闭"，第二次就是 aclose 触发的。

</details>

### 3. 先作答

线上流式接口"等十几秒后一次性全部出现"，最可能的原因？

- A. 模型太慢
- B. Nginx 开着 proxy_buffering，把响应攒满才发
- C. 前端没用 TextDecoder

<details><summary>答案与解析</summary>

**正确答案：B**。关闭代理缓冲或加 X-Accel-Buffering: no 响应头。

</details>

### 4. 先作答

为什么下游 SSE 不直接透传上游的原始事件？

- A. 透传更慢
- B. 自定义事件格式能屏蔽厂商差异，也避免把上游的 id、用量等内部信息暴露给前端
- C. 浏览器不认识上游格式

<details><summary>答案与解析</summary>

**正确答案：B**。前端只依赖我们自己的协议，换模型厂商时前端不用改。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M9 怎么保证用户停止后上游也停？</summary>

前端 abort 断开连接 → Starlette 取消生成器 → async with client.stream 退出关闭上游连接；finally 里记日志，测试断言它执行了。

</details>

<details><summary>2. M9 的 SSE 链路有哪几段？</summary>

上游 SSE（增量解码、按空行切、跳心跳、[DONE]）→ 后端转成自定义事件 → StreamingResponse → Nginx 关缓冲 → 前端 fetch + ReadableStream 渲染。

</details>

## 动手任务

按上面 7 步完成 M9，提交到 YokeAgent 仓库，README 加一节"流式对话"并画出数据流。**验收标准**（和"项目"页一致）：① 后端自己解析上游 SSE，处理分包和 [DONE]；② 前端用 fetch + ReadableStream 渲染，可以停止生成；③ 用户停止后后端也取消上游请求（有测试或日志证明）；④ API Key 只在服务端环境变量里（全仓库搜索不到 Key）。录一段 10 秒的逐字输出 + 点停止的屏幕录像。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M9 流式对话：FastAPI 用 httpx 流式调上游、解析 SSE 转成自定义事件，React 用 fetch + ReadableStream 渲染并支持停止（粘贴 relay、接口和 useChatStream 的代码）。请按大厂 Code Review 的标准检查：取消是否真的传到上游、超时设置、错误事件、密钥泄露风险、前端状态边界。只列问题和原因，不要直接给改好的代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 62 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day061](../Day061/README.md) ｜ [总目录](../INDEX.md) ｜ [Day063 →](../Day063/README.md)
