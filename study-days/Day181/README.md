# Day 181 · 项目 M26：Agent 平台 v2 上线 + 半年复盘

> 第 26 周 · Agent 核心面试串讲 ｜ 阶段 P3 · Agent 核心
> 日期：2027-06-12（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M26：Agent 平台 v2 上线（线上能创建 Agent、选工具、运行任务、审批），README 更新架构图，投出至少 2 家非首选公司并在求职页记录，写完半年复盘

**为什么值得学**：半年时有一个能在线演示的 Agent 平台，是简历上最硬的证据；提前投 2～3 家非首选公司，是为了尽早知道市场真正问什么，下半年按反馈调整，而不是第 40 周才第一次面试

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M26 的四条验收标准？
2. 为什么第 26 周就去面试？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（约 3 小时）**。对应 project.js 的 M26 验收标准：① 线上能创建 Agent、选工具、运行任务、审批；② README 更新架构图；③ 至少投递 2 家，在求职页记录；④ 半年复盘：做成了什么、落后了什么、下半年调整。

**第 1 步：Agent 创建 / 配置页（40 分钟）**

前端用你最熟的 Vue3 或 React：列表页 + 创建表单（名称、系统提示词、模型、工具多选、max_steps、token 预算）。工具下拉框数据来自后端 `GET /tools`，不在前端写死。

- 关键点：**后端也要校验工具名**，前端下拉框挡不住直接调接口的人。今天代码里乱填 rm_rf 返回 422。
- 常见坑：预算字段不设上限，用户填 100 万 token 一次跑爆账单。

**第 2 步：运行页（30 分钟）**

输入任务 → `POST /agents/{id}/runs` 立即返回 202 和 run_id → 前端用 SSE（EventSource）订阅步骤，渲染成步骤条：模型思考、调用工具、工具结果、最终回答。

- 关键点：刷新页面后能用 run_id 通过 `GET /runs/{id}` 恢复显示，不依赖 SSE 连接还在。
- 常见坑：Nginx 默认缓冲 SSE，要关 `proxy_buffering`，否则前端一次性收到所有事件。

**第 3 步：审批页（30 分钟）**

待审批列表 + 详情（工具名、参数快照、发起人、Run 链接）+ 通过 / 拒绝按钮。审批接口校验状态，**重复点击返回 409**，不能执行两次。

**第 4 步：上线前冒烟测试（20 分钟）**

今天的代码就是冒烟测试的骨架：用 FastAPI 的 TestClient 在进程内把"创建 → 乱填工具 → 运行 → 待审批 → 审批 → 重复审批 → 查最终状态 → 不存在的 Agent"8 步串起来，每次部署前跑一遍。把示例里的内存字典换成你真实的路由和测试数据库，用 pytest 写成断言。

**第 5 步：部署上线（30 分钟）**

按 deploy-ecs 的流程：前端构建产物交给 Nginx，后端用 PM2 或 systemd 守护，HTTPS 证书，环境变量里放模型 API Key 和数据库密码（不进仓库）。上线后在线上真实跑一遍第 4 步的 8 个动作，截图留证。

- 常见坑：线上用了真实模型，演示账号没有设 token 配额。给演示租户单独设每日上限。

**第 6 步：README 架构图（15 分钟）**

```
flowchart LR
  UI[Web 控制台] -->|REST + SSE| API[FastAPI 接口层]
  API --> Q[调度 / 配额]
  Q --> R[Runtime 主循环 + LangGraph]
  R --> T[工具执行器]
  T --> G[MCP 网关]
  R --> DB[(Postgres: runs / steps / approvals / checkpoints)]
  R --> M[记忆服务 + 知识库]
```

用 Mermaid 写进 README，GitHub 会直接渲染。下面附上在线演示地址、演示账号说明和 3 张截图（创建、运行、审批）。

**第 7 步：投 2～3 家非首选公司（20 分钟）**

- 选什么公司：武汉本地的 AI 应用 / Agent 创业公司、中型公司的 AI 平台组，**不要先投小米、金山这类首选**，留到第 40 周以后简历终版再投。
- 投什么：用当前简历（YokeAgent 放第一个项目，附在线地址和 GitHub），岗位选"AI Agent 开发 / AI 应用开发"。
- 记什么：到"求职"页每家记一行：公司、岗位、渠道（Boss 直聘 / 拉勾 / 内推）、投递日期、状态、下一步。

**第 8 步：写半年复盘（25 分钟）**

按第 182 天给的模板写 `docs/review/half-year.md`，今天先填"做成了什么"和"线上地址"，明天复盘日补完。

**面试这样答：**半年时我已经有一个能用的 Agent 平台：线上能创建 Agent、选工具、运行任务、审批，每次部署前跑一组冒烟测试覆盖重复审批、非法工具这些边界。提前去面试是为了尽早知道市场看重什么，我把每次被问到的题都记下来，按频率补到下半年的计划里。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day181_smoke.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 181        # 打开这一天
node study-days/day.js 181 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with fastapi==0.167.0 --with httpx==0.29.0 --with pydantic==2.14.4 python day181_smoke.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 12 | `class AgentIn` |
| 18 | `def create_agent()` |
| 28 | `def start_run()` |
| 42 | `def get_run()` |
| 48 | `def approve()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# M26 上线前的冒烟测试：创建 Agent → 选工具 → 运行 → 待审批 → 审批 → 完成，一条链路跑通（用 TestClient，不起真服务）
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from pydantic import BaseModel
```

#### 第 2 段 · 原文件第 6～9 行

```python
app = FastAPI()
TOOLS = {"search_kb": False, "query_order": False, "refund": True}  # 工具名 -> 是否危险
AGENTS: dict[int, dict] = {}
RUNS: dict[int, dict] = {}
```

#### 第 3 段 · 原文件第 12～14 行

```python
class AgentIn(BaseModel):
    name: str
    tools: list[str]
```

#### 第 4 段 · 原文件第 17～24 行

```python
@app.post("/agents", status_code=201)
def create_agent(body: AgentIn) -> dict:
    unknown = sorted(set(body.tools) - set(TOOLS))
    if unknown:  # 页面上只能选已注册的工具，接口也要再校验一遍
        raise HTTPException(422, f"未注册的工具 {unknown}")
    aid = len(AGENTS) + 1
    AGENTS[aid] = {"id": aid, **body.model_dump()}
    return AGENTS[aid]
```

#### 第 5 段 · 原文件第 27～38 行

```python
@app.post("/agents/{aid}/runs", status_code=202)
def start_run(aid: int, task: dict) -> dict:
    if aid not in AGENTS:
        raise HTTPException(404, "Agent 不存在")
    rid = len(RUNS) + 1
    # 假模型的计划：查订单 → 退款；遇到危险工具就停在 waiting_approval
    plan = [t for t in ["query_order", "refund"] if t in AGENTS[aid]["tools"]]
    first_danger = next((i for i, t in enumerate(plan) if TOOLS[t]), len(plan))
    done = plan[:first_danger]
    status = "waiting_approval" if len(done) < len(plan) else "succeeded"
    RUNS[rid] = {"id": rid, "task": task["input"], "status": status, "steps": done, "plan": plan}
    return {"id": rid, "status": status}
```

#### 第 6 段 · 原文件第 41～44 行

```python
@app.get("/runs/{rid}")
def get_run(rid: int) -> dict:
    run = RUNS.get(rid) or {}
    return {k: run.get(k) for k in ("id", "status", "steps")}
```

#### 第 7 段 · 原文件第 47～55 行

```python
@app.post("/runs/{rid}/approval")
def approve(rid: int, body: dict) -> dict:
    run = RUNS[rid]
    if run["status"] != "waiting_approval":  # 重复点"通过"不能退两次款
        raise HTTPException(409, f"当前状态 {run['status']}，不能审批")
    run["status"] = "succeeded" if body["approved"] else "cancelled"
    if body["approved"]:
        run["steps"] = run["plan"]
    return {"id": rid, "status": run["status"]}
```

#### 第 8 段 · 原文件第 58～67 行

```python
c = TestClient(app)
print("1 创建:", c.post("/agents", json={"name": "售后助手", "tools": ["query_order", "refund"]}).json())
print("2 乱填工具:", c.post("/agents", json={"name": "x", "tools": ["rm_rf"]}).status_code)
r = c.post("/agents/1/runs", json={"input": "订单 1024 退款"}).json()
print("3 运行:", r)
print("4 查询:", c.get(f"/runs/{r['id']}").json())
print("5 审批:", c.post(f"/runs/{r['id']}/approval", json={"approved": True}).json())
print("6 重复审批:", c.post(f"/runs/{r['id']}/approval", json={"approved": True}).status_code)
print("7 最终:", c.get(f"/runs/{r['id']}").json())
print("8 不存在的 Agent:", c.post("/agents/9/runs", json={"input": "x"}).status_code)
```

### 参考输出（你的程序最后应该打印出这些）

```text
1 创建: {'id': 1, 'name': '售后助手', 'tools': ['query_order', 'refund']}
2 乱填工具: 422
3 运行: {'id': 1, 'status': 'waiting_approval'}
4 查询: {'id': 1, 'status': 'waiting_approval', 'steps': ['query_order']}
5 审批: {'id': 1, 'status': 'succeeded'}
6 重复审批: 409
7 最终: {'id': 1, 'status': 'succeeded', 'steps': ['query_order', 'refund']}
8 不存在的 Agent: 404
```

## 本周项目里程碑 M26

**Agent 平台 v2 上线 + 半年复盘** ｜ 技术栈：全栈

Agent 创建 / 配置 / 运行 / 审批页面上线；投 2～3 家非首选公司拿面试反馈；写半年复盘

验收标准：

- [ ] 线上能创建 Agent、选工具、运行任务、审批
- [ ] README 更新架构图
- [ ] 至少投递 2 家，在求职页记录
- [ ] 半年复盘：做成了什么、落后了什么、下半年调整

**面试讲法**：半年时我已经有一个能用的 Agent 平台，提前去面试是为了尽早知道市场看重什么。

## 自测题（先作答，再点开答案）

### 1. 先作答

今天冒烟测试里，运行"订单 1024 退款"后状态是 waiting_approval，steps 里只有 query_order，原因是？

- A. refund 工具没注册
- B. refund 是危险工具，执行到它之前就停下等审批
- C. 模型没调 refund
- D. 预算不够

<details><summary>答案与解析</summary>

**正确答案：B**。TOOLS 里 refund 标为危险，计划执行到第一个危险工具前停下，审批通过后才补上 refund。

</details>

### 2. 先作答

同一个 Run 连续两次点"审批通过"，第二次应该返回什么？

- A. 200，再执行一次
- B. 409，当前状态已经不是 waiting_approval
- C. 500
- D. 404

<details><summary>答案与解析</summary>

**正确答案：B**。审批接口先校验状态，重复审批被拒，今天代码第 6 步输出 409。

</details>

### 3. 先作答

SSE 运行页上线后，前端总是在任务结束时一次性收到全部步骤，最可能的原因是？

- A. EventSource 不支持中文
- B. Nginx 开着 proxy_buffering 把事件缓冲了
- C. 后端没用 async
- D. 浏览器缓存

<details><summary>答案与解析</summary>

**正确答案：B**。Nginx 默认缓冲上游响应，SSE 要关 proxy_buffering（或返回 X-Accel-Buffering: no）。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M26 的四条验收标准？</summary>

线上能创建 Agent、选工具、运行任务、审批；README 更新架构图；至少投递 2 家并在求职页记录；写半年复盘。

</details>

<details><summary>2. 为什么第 26 周就去面试？</summary>

用非首选公司尽早拿到市场反馈，知道真实面试问什么，按反馈调整下半年计划，首选公司留到简历终版后再投。

</details>

## 动手任务

按 8 步完成 M26（约 3 小时）：线上地址能完成"创建 Agent → 选工具 → 运行 → 审批"全流程并截图；`tests/test_smoke.py` 覆盖今天的 8 个动作并通过；README 有 Mermaid 架构图、在线地址和 3 张截图；"求职"页至少 2 条投递记录；`docs/review/half-year.md` 填好第一部分。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是我的项目验收人兼面试官。我刚上线了 YokeAgent v2（创建 Agent、选工具、运行、审批）。请先让我用 1 分钟介绍线上演示的完整流程，然后像真实用户一样提出 5 个"破坏性测试"场景让我回答系统会怎样（比如重复点审批、刷新运行页、填一个不存在的工具、预算填很大、审批时 Run 已被取消），我答完后指出哪些场景我没有处理、应该补什么测试。不要直接给实现代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 181 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day180](../Day180/README.md) ｜ [总目录](../INDEX.md) ｜ [Day182 →](../Day182/README.md)
