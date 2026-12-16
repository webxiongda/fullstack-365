# Day 176 · React + Java 流式全链路

> 第 26 周 · AI 全栈整合上线 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-06-14（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能设计一套流式事件协议，用 FastAPI StreamingResponse 实现带鉴权、落库、引用和错误事件的流式接口，并和 React 前端、Nginx 串成完整链路

**为什么值得学**："React + FastAPI 流式全链路"是 AI 应用研发岗最典型的一道实操题；把前端、后端、代理、模型网关每一层的坑都讲清楚，就是你和只会调接口的候选人的区别

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 流式接口的事件协议怎么设计？
2. 流式接口的错误为什么要分两段处理？
3. 流式回答什么时候落库？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| StreamingResponse | FastAPI（Starlette）的流式响应，传入一个生成器，每 yield 一段就发给客户端一段 |
| 事件协议 | 流里每条消息带 event 类型：meta、delta、citations、done、error，前端按类型分别处理 |
| 流前错误 / 流中错误 | 流开始前出错可以返回 401、422 这类状态码；流开始后状态码已经是 200，只能发 error 事件 |
| 占位消息 | 流开始前先插入一条 status=streaming 的消息，拿到 message_id，结束后再更新 |
| X-Accel-Buffering | 告诉 Nginx 这个响应不要缓冲，收到一段就转发一段 |
| 心跳 | 每隔十几秒发一行以冒号开头的 SSE 注释，防止代理或负载均衡把空闲连接掐掉 |

**结论**：全链路 = **React（fetch 读流）→ Nginx（关缓冲、调超时）→ FastAPI（鉴权校验 → 占位落库 → 生成器按事件协议输出 → finally 更新状态）→ 模型网关（上游 SSE）**。设计要点只有两个：**事件有类型**，**错误分两段**。

**1. 整条链路**

```
浏览器  useChatStream()                         第 159 天
  │ POST /api/chat/stream  Authorization: Bearer ...   {"conversation_id","message"}
Nginx  proxy_buffering off; proxy_read_timeout 300s; gzip off（该 location）
  │
FastAPI  ① Depends 鉴权 + Pydantic 校验（失败 → 401 / 422 普通 JSON）
         ② 插入占位消息 status=streaming
         ③ StreamingResponse(gen())
              meta → [status: 检索中] → delta × N → citations → usage → done
              出错 → error 事件；finally 里写 done / stopped / failed
  │
模型网关  第 19 周：重试、Fallback、限流、用量
  │
上游模型  SSE
```

**2. 事件协议设计**

| 事件 | 数据 | 前端怎么用 |
| --- | --- | --- |
| meta | message_id、conversation_id | 用真实 id 替换乐观插入的临时 id，停止和重新生成要用 |
| status | "正在检索""正在思考" | 首 token 之前给用户反馈（第 179 天的"感知时延"） |
| delta | text | 追加到回答里 |
| citations | 文档名、页码、片段 id | 在回答下方渲染引用卡片（第 21 周的溯源） |
| done | usage | 结束 loading，显示 token 用量 |
| error | code、message | 保留已生成内容，显示错误和"重试"按钮（第 178 天） |

只发纯文本流看起来简单，但前端没法区分"正文"和"引用"和"出错了"。带类型的事件协议以后扩展到 Agent 也很自然：加 `tool_call`、`tool_result`、`step` 事件即可（第 24 周 LangGraph 的流式事件就是这个思路）。

**3. 错误分两段（今天代码的前两行输出）**：鉴权失败、请求体校验失败发生在流开始之前，正常返回 401 / 422，前端走 `!res.ok` 分支。一旦开始流式输出，HTTP 状态码已经是 200 发出去了，上游中途断开只能发 `error` 事件，并且把已经生成的部分以 failed 状态落库（今天的 msg_2）。

**4. 落库和断开**

- 流开始前插入占位消息：前端一拿到 meta 就能"停止"或"重新生成"这条消息。
- 客户端断开时 Starlette 会中断生成器，所以状态更新和用量记录写在 `finally` 里（第 159 天）。
- 进程崩溃时 finally 也执行不到：加一个定时任务，把超过 10 分钟还是 streaming 的消息改成 failed。
- 真实项目里，流式过程中不要每个 token 写一次数据库，攒在内存里，结束时写一次。

**5. 真实写法要补的几件事**

```
@router.post("/chat/stream")
async def chat_stream(body: ChatIn, user: User = Depends(current_user),
                      repo: ChatRepo = Depends(get_repo), gateway: Gateway = Depends(get_gateway)):
    conv = await repo.get_conversation(user.tenant_id, body.conversation_id)   # 跨租户 → 404
    msg = await repo.create_placeholder(conv.id, parent_id=...)                # status=streaming
    context = await build_context(conv, body.message)                          # 第 157 天

    async def gen():
        parts, status = [], "failed"
        try:
            yield sse("meta", {"message_id": msg.id})
            async for delta in gateway.stream(context):                        # 上游 SSE
                parts.append(delta)
                yield sse("delta", {"text": delta})
            yield sse("citations", context.citations)
            status = "done"
            yield sse("done", {"usage": gateway.last_usage})
        except UpstreamError as e:
            yield sse("error", {"code": e.code, "message": e.user_message})
        except asyncio.CancelledError:
            status = "stopped"                                                 # 客户端断开
            raise
        finally:
            await repo.finish(msg.id, "".join(parts), status)                  # 必须执行

    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})
```

注意：数据库会话（第 221 天的 AsyncSession）如果是用 Depends 的 yield 依赖注入的，流式响应开始后依赖可能已经清理，生成器里要自己开一个新的会话再写库。这是 FastAPI 流式接口最隐蔽的坑之一。

**6. 测试**：今天用 `TestClient.stream()` 在脚本里直接读流（以 fastapi 0.167.0 / starlette 1.10.0 为准；运行时 stderr 会打印一条 StarletteDeprecationWarning，提示以后改用 httpx2，不影响结果）。端到端再用真实浏览器测一次，因为 Nginx 缓冲问题只有过了代理才会出现。

**在 YokeAgent 里**：对话接口和 Agent 运行接口共用同一套事件协议和前端 hook；Agent 场景多了 step、tool_call、approval_required（等待人工确认）事件。

**面试这样答：**我设计了一套带类型的 SSE 事件协议：meta 返回消息 id，status 在首 token 前给反馈，delta 是正文，citations 是引用，done 带用量，error 带错误码。鉴权和参数校验在流开始前完成，失败返回正常状态码；流开始后出错只能发 error 事件，并保留已生成内容。消息在流开始前占位落库，结束、断开、出错都在生成器的 finally 里更新状态，进程崩溃靠定时任务兜底。部署时 Nginx 关缓冲、调大读超时，并定期发心跳注释。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day106_fastapi_stream.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 176        # 打开这一天
node study-days/day.js 176 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with fastapi==0.167.0 --with httpx==0.29.0 python day106_fastapi_stream.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 14 | `class ChatIn` |
| 19 | `def fake_llm()` |
| 28 | `def sse()` |
| 33 | `def chat_stream()` |
| 39 | `def gen()` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# FastAPI 流式接口：鉴权和校验在流开始前做，流里按 meta → delta → citations → done 发事件
import asyncio
import json
```

#### 第 2 段 · 原文件第 5～8 行

```python
from fastapi import FastAPI, Header, HTTPException
from fastapi.responses import StreamingResponse
from fastapi.testclient import TestClient
from pydantic import BaseModel, Field
```

#### 第 3 段 · 原文件第 10～11 行

```python
app = FastAPI()
MESSAGES: dict[str, dict] = {}  # 代替 messages 表
```

#### 第 4 段 · 原文件第 14～16 行

```python
class ChatIn(BaseModel):
    conversation_id: str
    message: str = Field(min_length=1, max_length=2000)
```

#### 第 5 段 · 原文件第 19～25 行

```python
async def fake_llm(prompt: str):
    """假模型：按脚本逐个吐 token；问题里带"故障"就在第 3 个 token 后模拟上游断开"""
    for i, tok in enumerate(["根据", "《报销制度》", "，发票需", "在 30 天内", "提交。"]):
        if "故障" in prompt and i == 3:
            raise ConnectionError("upstream reset")
        await asyncio.sleep(0)  # 让出事件循环，模拟网络等待
        yield tok
```

#### 第 6 段 · 原文件第 28～29 行

```python
def sse(event: str, data) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"
```

#### 第 7 段 · 原文件第 32～37 行

```python
@app.post("/api/chat/stream")
async def chat_stream(body: ChatIn, authorization: str = Header()):
    if authorization != "Bearer demo-token":  # 流开始前的错误走普通 HTTP 状态码
        raise HTTPException(401, "未登录")
    msg_id = f"msg_{len(MESSAGES) + 1}"
    MESSAGES[msg_id] = {"status": "streaming", "content": ""}  # 先占位，前端可以拿 id 做停止 / 重新生成
```

#### 第 8 段 · 原文件第 39～51 行

```python
    async def gen():
        yield sse("meta", {"message_id": msg_id})
        parts: list[str] = []
        try:
            async for tok in fake_llm(body.message):
                parts.append(tok)
                yield sse("delta", {"text": tok})
            yield sse("citations", [{"doc": "报销制度.pdf", "page": 3}])
            MESSAGES[msg_id] = {"status": "done", "content": "".join(parts)}
            yield sse("done", {"usage": {"completion_tokens": len(parts)}})
        except ConnectionError as e:  # 流已经开始，状态码改不了，只能发 error 事件
            MESSAGES[msg_id] = {"status": "failed", "content": "".join(parts)}
            yield sse("error", {"code": "UPSTREAM_ERROR", "message": "模型服务中断，已保留部分回答", "detail": str(e)})
```

#### 第 9 段 · 原文件第 53～54 行

```python
    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})
```

#### 第 10 段 · 原文件第 57～62 行

```python
client = TestClient(app)
ok_headers = {"Authorization": "Bearer demo-token"}
r = client.post("/api/chat/stream", json={"conversation_id": "c1", "message": "报销"}, headers={"Authorization": "x"})
print("错误 token:", r.status_code, r.json())
r = client.post("/api/chat/stream", json={"conversation_id": "c1", "message": ""}, headers=ok_headers)
print("空消息:", r.status_code, r.json()["detail"][0]["type"])
```

#### 第 11 段 · 原文件第 64～75 行

```python
for question in ("发票多久内报销？", "制造一次故障"):
    print(f"== {question}")
    with client.stream("POST", "/api/chat/stream", json={"conversation_id": "c1", "message": question},
                       headers=ok_headers) as resp:
        print("  content-type:", resp.headers["content-type"])
        event = ""
        for line in resp.iter_lines():
            if line.startswith("event: "):
                event = line[7:]
            elif line.startswith("data: "):
                print(f"  {event}: {line[6:]}")
print("落库结果:", MESSAGES)
```

### 参考输出（你的程序最后应该打印出这些）

```text
错误 token: 401 {'detail': '未登录'}
空消息: 422 string_too_short
== 发票多久内报销？
  content-type: text/event-stream; charset=utf-8
  meta: {"message_id": "msg_1"}
  delta: {"text": "根据"}
  delta: {"text": "《报销制度》"}
  delta: {"text": "，发票需"}
  delta: {"text": "在 30 天内"}
  delta: {"text": "提交。"}
  citations: [{"doc": "报销制度.pdf", "page": 3}]
  done: {"usage": {"completion_tokens": 5}}
== 制造一次故障
  content-type: text/event-stream; charset=utf-8
  meta: {"message_id": "msg_2"}
  delta: {"text": "根据"}
  delta: {"text": "《报销制度》"}
  delta: {"text": "，发票需"}
  error: {"code": "UPSTREAM_ERROR", "message": "模型服务中断，已保留部分回答", "detail": "upstream reset"}
落库结果: {'msg_1': {'status': 'done', 'content': '根据《报销制度》，发票需在 30 天内提交。'}, 'msg_2': {'status': 'failed', 'content': '根据《报销制度》，发票需'}}
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
r = client.post("/api/chat/stream", json={"conversation_id": "c1", "message": ""}, headers=ok_headers)
print("空消息:", r.status_code, r.json()["detail"][0]["type"])
```

- A. 空消息: 200 delta
- B. 空消息: 422 string_too_short
- C. 空消息: 400 bad_request

<details><summary>答案与解析</summary>

**正确答案：B**。Pydantic 校验在流开始前完成，min_length=1 不满足返回 422，type 是 string_too_short。

</details>

### 2. 看代码，猜输出

```python
# "制造一次故障"之后
print(MESSAGES["msg_2"])
```

- A. {'status': 'done', 'content': '根据《报销制度》，发票需在 30 天内提交。'}
- B. {'status': 'streaming', 'content': ''}
- C. {'status': 'failed', 'content': '根据《报销制度》，发票需'}

<details><summary>答案与解析</summary>

**正确答案：C**。上游在第 3 个 token 后断开，已生成的 3 段保留下来，状态记为 failed，前端可以显示部分内容和"重试"。

</details>

### 3. 先作答

流式输出到一半上游模型断开了，接口应该怎么告诉前端？

- A. 发一个 error 事件（带 code 和 message），然后结束流
- B. 什么都不发，直接断开
- C. 把 HTTP 状态码改成 502

<details><summary>答案与解析</summary>

**正确答案：A**。响应头和 200 状态码在流开始时就发出去了，改不了，只能在流里发 error 事件。

</details>

### 4. 先作答

部署后本地正常，线上流式回答总是最后一下子全部出来，最可能的原因？

- A. 模型变慢了
- B. Nginx 缓冲了响应，没有关 proxy_buffering 或缺少 X-Accel-Buffering: no
- C. 前端 React 版本太低

<details><summary>答案与解析</summary>

**正确答案：B**。Nginx 默认缓冲上游响应，SSE 接口要关缓冲，同时调大 proxy_read_timeout。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 流式接口的事件协议怎么设计？</summary>

meta（消息 id）→ status（首 token 前反馈）→ delta（正文）→ citations（引用）→ done（用量）；出错发 error（code + message）。

</details>

<details><summary>2. 流式接口的错误为什么要分两段处理？</summary>

流开始前可以返回 401 / 422 等状态码；流开始后状态码已发出，只能发 error 事件并保留部分内容。

</details>

<details><summary>3. 流式回答什么时候落库？</summary>

流开始前插入 streaming 占位；结束、断开、出错都在生成器 finally 里更新为 done / stopped / failed；崩溃靠定时任务把超时的 streaming 改成 failed。

</details>

## 动手任务

在今天的代码上：① 在 meta 之后、第一个 delta 之前加一个 `status` 事件 `{"stage": "retrieving"}`；② 加一个 `usage` 字段的 `prompt_tokens`（用第 155 天的 count_tokens 估算问题长度）；③ 把今天的接口接到你第 159 天写的 `useChatStream`，前端在首 token 前显示"正在检索…"，出现 error 事件时显示错误和"重试"按钮。交付：代码 + 脚本输出 + 前端截图。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天把 React 前端和 FastAPI 流式接口串成了完整链路：事件协议（meta / status / delta / citations / done / error）、流前流中两段错误处理、占位落库和 finally 更新状态、Nginx 关缓冲。请你扮演 AI 应用全栈面试官，让我先在白板上画出整条链路，然后从任意一层开始追问"这里出问题会怎样、怎么排查"。一次只问一个问题，等我回答后再点评，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 176 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day175](../Day175/README.md) ｜ [总目录](../INDEX.md) ｜ [Day177 →](../Day177/README.md)
