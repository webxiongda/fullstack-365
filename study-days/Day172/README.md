# Day 172 · A2A 协议概览

> 第 25 周 · Agent SDK 与生态 ｜ 阶段 P3 · Agent 核心
> 日期：2027-06-03（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能讲清 A2A 协议解决什么问题、和 MCP 的分工，并用标准库模拟出 Agent Card 发现、message/send 委托任务、Task 状态流转和 tasks/get 查询

**为什么值得学**："Agent 之间怎么跨团队、跨公司协作"是 Agent 平台岗的高频开放题，A2A 和 MCP 的区别几乎必问；YokeAgent 以后要对接别的团队的 Agent，A2A 是现成的接口约定

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. A2A 和 MCP 的区别？
2. A2A 一次委托的流程？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| A2A | Agent2Agent 协议：Google 2025 年 4 月发布、后来捐给 Linux 基金会，规定一个 Agent 怎么发现并委托另一个 Agent 干活 |
| Agent Card | Agent 的"名片"：一个 JSON，写着名字、地址、会哪些技能（skills）、支持流式吗、怎么鉴权，放在约定的路径上 |
| Task | 一次委托的工作单元，有 id 和状态（submitted / working / input-required / completed / failed / canceled 等） |
| Message / Part | 双方来回传的消息，内容由多个 Part 组成：text、file、data（结构化 JSON） |
| Artifact | 任务的产出物，比如一张发票的 JSON、一份报告文件 |

**结论**：MCP 解决"**Agent 怎么用工具**"，A2A 解决"**Agent 怎么找另一个 Agent 帮忙**"。工具是透明的、同步的、你知道它内部怎么做；远程 Agent 是**不透明的**，它有自己的模型、工具和记忆，可能要跑很久、中途还会反问你。所以 A2A 的核心不是"调用函数"，而是**委托一个有状态的 Task**，并支持轮询、流式和推送通知三种拿结果的方式。以下字段和方法名以 **A2A 0.3 版规范**为准，后续版本可能有调整，用之前对照官方仓库确认。

**1. 一次完整交互（今天代码的流程）**

1. **发现**：GET `/.well-known/agent-card.json` 拿到 Agent Card，看它有没有我要的技能（今天是 `issue_invoice`）。
2. **委托**：POST JSON-RPC 2.0 请求，方法 `message/send`，参数是一条 Message（role=user，parts 里放文字）。
3. **拿结果**：返回一个 Task。信息不够时状态是 `input-required`（今天第 1 次委托），调用方要补一条消息；完成时是 `completed`，产出在 `artifacts` 里（今天是发票 JSON）。
4. **查询**：长任务用 `tasks/get` 轮询状态，或用 `message/stream` 走 SSE 流式，或注册推送通知（webhook）。
5. **错误**：沿用 JSON-RPC 错误码，例如方法不存在是 `-32601`。

**2. Agent Card 长这样**

```
{
  "name": "invoice-agent",
  "description": "开发票的远程 Agent",
  "url": "https://finance.example.com/a2a",
  "version": "1.0.0",
  "capabilities": {"streaming": true, "pushNotifications": false},
  "defaultInputModes": ["text/plain"],
  "defaultOutputModes": ["application/json"],
  "securitySchemes": {"bearer": {"type": "http", "scheme": "bearer"}},
  "skills": [{"id": "issue_invoice", "name": "开发票", "description": "根据订单号开电子发票", "tags": ["finance"]}]
}
```

前端类比：Agent Card 像 **OpenAPI 文档 + package.json**，调用方先读它再决定怎么调；Task 像一个**带状态的异步任务**，类似你提交文件转码后拿到 jobId 去轮询。

**3. A2A 和 MCP 对比（面试必问）**

|  | MCP | A2A |
| --- | --- | --- |
| 连接的是 | Agent ↔ 工具 / 数据 | Agent ↔ Agent |
| 对方是否透明 | 透明，输入输出明确 | 不透明，内部用什么模型、工具你不知道 |
| 交互单元 | 一次工具调用 | 一个有生命周期的 Task，可多轮 |
| 耗时 | 通常秒级 | 可能几分钟到几小时，需要轮询 / 推送 |
| 能力发现 | tools/list | Agent Card |
| 底层 | JSON-RPC，stdio / Streamable HTTP | JSON-RPC over HTTP(S)，SSE 流式 |

两者是互补的：一个 A2A 远程 Agent 内部，完全可以用 MCP 去调它自己的工具。

**4. 生产上要考虑什么**

- **鉴权**：Agent Card 里声明方案（Bearer / OAuth2 / API Key），调用方按要求带凭据；凭据不能放进消息内容里。
- **信任**：远程 Agent 的回复也是不可信输入，可能被注入指令，要和工具结果一样做过滤（第 29 周）。
- **超时与取消**：委托出去的 Task 要有超时，用户取消时调 `tasks/cancel`。
- **幂等**：网络重试可能导致重复委托，用 messageId 或业务幂等键去重（第 8 周）。
- **可观测**：本地 Run 记录"委托给了谁、Task id 是多少"，出问题能跨系统追踪。

今天代码的小细节：本机设了代理环境变量，urllib 访问 127.0.0.1 也会走代理，所以用 `ProxyHandler({})` 绕开；HTTP 服务器监听随机端口，输出里不打印端口，保证结果确定。

**在 YokeAgent 里**：YokeAgent 对外暴露一个 A2A 端点（发布自己的 Agent Card），别的团队可以把任务委托进来；对内，Supervisor 遇到"开发票"这类别的系统负责的事，委托给财务团队的 A2A Agent，而不是自己去接财务系统的接口。

**面试这样答：**MCP 解决 Agent 怎么用工具，A2A 解决 Agent 怎么委托另一个 Agent。A2A 里调用方先读对方的 Agent Card 发现技能和鉴权方式，再用 JSON-RPC 的 message/send 发消息，对方返回一个有状态的 Task，状态可能是 working、input-required、completed，结果放在 artifacts 里；长任务用 tasks/get 轮询、SSE 流式或推送通知。关键区别是远程 Agent 不透明、可能多轮、耗时长，所以要处理超时、取消、幂等和不可信输出。两者互补，远程 Agent 内部也可以用 MCP。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day172_a2a.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 172        # 打开这一天
node study-days/day.js 172 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day172_a2a.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 14 | `def handle_rpc()` |
| 31 | `class Handler` |
| 32 | `def _send()` |
| 39 | `def do_GET()` |
| 42 | `def do_POST()` |
| 46 | `def log_message()` |
| 56 | `def rpc()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～5 行

```python
# 用标准库模拟 A2A：先 GET Agent Card 发现能力，再用 JSON-RPC 的 message/send 委托任务，tasks/get 查状态
import json
import threading
import urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer
```

#### 第 2 段 · 原文件第 7～11 行

```python
CARD = {"name": "invoice-agent", "description": "开发票的远程 Agent", "url": "", "version": "1.0.0",
        "capabilities": {"streaming": False, "pushNotifications": False},
        "defaultInputModes": ["text/plain"], "defaultOutputModes": ["application/json"],
        "skills": [{"id": "issue_invoice", "name": "开发票", "description": "根据订单号开电子发票", "tags": ["finance"]}]}
TASKS: dict[str, dict] = {}
```

#### 第 3 段 · 原文件第 14～28 行

```python
def handle_rpc(req: dict) -> dict:
    method, params = req["method"], req.get("params", {})
    if method == "message/send":
        text = params["message"]["parts"][0]["text"]
        tid = f"task-{len(TASKS) + 1}"
        if "订单" not in text:  # 缺信息：任务停在 input-required，等调用方补充
            task = {"id": tid, "kind": "task", "status": {"state": "input-required"}, "artifacts": []}
        else:
            art = {"artifactId": "a1", "parts": [{"kind": "data", "data": {"invoice_no": "FP-0001", "amount": 199}}]}
            task = {"id": tid, "kind": "task", "status": {"state": "completed"}, "artifacts": [art]}
        TASKS[tid] = task
        return {"jsonrpc": "2.0", "id": req["id"], "result": task}
    if method == "tasks/get":
        return {"jsonrpc": "2.0", "id": req["id"], "result": TASKS[params["id"]]}
    return {"jsonrpc": "2.0", "id": req["id"], "error": {"code": -32601, "message": "Method not found"}}
```

#### 第 4 段 · 原文件第 31～37 行

```python
class Handler(BaseHTTPRequestHandler):
    def _send(self, obj: dict) -> None:
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(body)
```

#### 第 5 段 · 原文件第 39～40 行

```python
    def do_GET(self) -> None:  # 约定路径：/.well-known/agent-card.json
        self._send(CARD)
```

#### 第 6 段 · 原文件第 42～44 行

```python
    def do_POST(self) -> None:
        req = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        self._send(handle_rpc(req))
```

#### 第 7 段 · 原文件第 46～47 行

```python
    def log_message(self, *args: object) -> None:  # 不打印访问日志（里面有端口和时间）
        pass
```

#### 第 8 段 · 原文件第 50～53 行

```python
server = HTTPServer(("127.0.0.1", 0), Handler)
base = f"http://127.0.0.1:{server.server_port}"
threading.Thread(target=server.serve_forever, daemon=True).start()
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))  # 本机有代理变量，访问本地服务要绕开
```

#### 第 9 段 · 原文件第 56～59 行

```python
def rpc(i: int, method: str, params: dict) -> dict:
    data = json.dumps({"jsonrpc": "2.0", "id": i, "method": method, "params": params}).encode()
    req = urllib.request.Request(base + "/", data=data, headers={"Content-Type": "application/json"})
    return json.loads(opener.open(req).read())
```

#### 第 10 段 · 原文件第 62～71 行

```python
card = json.loads(opener.open(base + "/.well-known/agent-card.json").read())
print("发现 Agent:", card["name"], "技能:", [s["id"] for s in card["skills"]])
msg = lambda t: {"message": {"role": "user", "messageId": t[:4], "parts": [{"kind": "text", "text": t}]}}
r1 = rpc(1, "message/send", msg("帮我开发票"))["result"]
print("第 1 次委托:", r1["id"], r1["status"]["state"])
r2 = rpc(2, "message/send", msg("订单 1024 开发票"))["result"]
print("第 2 次委托:", r2["id"], r2["status"]["state"], r2["artifacts"][0]["parts"][0]["data"])
print("查询任务:", rpc(3, "tasks/get", {"id": "task-1"})["result"]["status"])
print("未知方法:", rpc(4, "tasks/delete", {})["error"])
server.shutdown()
```

### 参考输出（你的程序最后应该打印出这些）

```text
发现 Agent: invoice-agent 技能: ['issue_invoice']
第 1 次委托: task-1 input-required
第 2 次委托: task-2 completed {'invoice_no': 'FP-0001', 'amount': 199}
查询任务: {'state': 'input-required'}
未知方法: {'code': -32601, 'message': 'Method not found'}
```

## 自测题（先作答，再点开答案）

### 1. 先作答

今天代码第 1 次委托"帮我开发票"，Task 状态是？

- A. completed
- B. failed
- C. input-required
- D. working

<details><summary>答案与解析</summary>

**正确答案：C**。缺订单号，远程 Agent 需要调用方补充信息，所以停在 input-required。

</details>

### 2. 先作答

A2A 里调用方通过什么发现远程 Agent 有哪些技能？

- A. tools/list
- B. Agent Card
- C. OpenAPI 的 /docs
- D. 发一条消息问它

<details><summary>答案与解析</summary>

**正确答案：B**。Agent Card 放在约定路径 /.well-known/agent-card.json。tools/list 是 MCP 的。

</details>

### 3. 先作答

"让 Agent 读公司 Wiki 页面"和"把开票这件事交给财务团队的 Agent"分别更适合？

- A. 都用 MCP
- B. 都用 A2A
- C. 前者 MCP，后者 A2A
- D. 前者 A2A，后者 MCP

<details><summary>答案与解析</summary>

**正确答案：C**。读数据是工具调用；委托一个有自己判断能力的远程 Agent 是 A2A。

</details>

### 4. 先作答

调用一个未定义的 JSON-RPC 方法，今天代码返回的错误码是？

- A. -32700
- B. -32601
- C. 404
- D. -32000

<details><summary>答案与解析</summary>

**正确答案：B**。-32601 Method not found，沿用 JSON-RPC 2.0 规范。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. A2A 和 MCP 的区别？</summary>

MCP 连 Agent 和工具，对方透明、单次调用；A2A 连 Agent 和 Agent，对方不透明，交互单元是有生命周期的 Task，可多轮、耗时长。两者互补。

</details>

<details><summary>2. A2A 一次委托的流程？</summary>

GET Agent Card 发现技能和鉴权 → message/send 发消息 → 拿到 Task（状态 + artifacts）→ 长任务 tasks/get 轮询或流式 / 推送。

</details>

## 动手任务

扩展今天的代码：① 第 1 次委托返回 input-required 后，调用方再发一条带 `taskId` 的消息补充"订单 1024"，让同一个 Task 变成 completed（而不是新建 task-2）；② 加 `tasks/cancel` 方法，已完成的任务取消时返回错误。交付：代码 + 输出，并在注释里写明"同一个 Task 多轮"和"新建 Task"的区别。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 A2A 协议：Agent Card、message/send、Task 状态（input-required / completed 等）、Artifact，以及它和 MCP 的区别。请你出 5 个场景（例如"让 Agent 查数据库""让法务 Agent 审合同"），让我判断用 MCP 还是 A2A 并说理由；我答完你再追问鉴权、超时、远程 Agent 输出被注入怎么办。不要直接告诉我答案，答错时给一个提示。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 172 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day171](../Day171/README.md) ｜ [总目录](../INDEX.md) ｜ [Day173 →](../Day173/README.md)
