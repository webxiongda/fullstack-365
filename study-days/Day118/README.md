# Day 118 · 项目 M17：手写 Agent Loop

> 第 17 周 · Agent 入门 ｜ 阶段 P3 · Agent 核心
> 日期：2027-04-10（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M17：在 YokeAgent 里不用框架实现 Agent Runtime：ReAct 循环 + 步数 / token / 超时三道闸 + 死循环检测 + 每步写 Step 表 + 5 个停止条件测试

**为什么值得学**：这是 YokeAgent 从"AI 应用"变成"Agent 平台"的第一块基石；面试讲项目时，"我自己写过 Runtime，知道框架在做什么"是区别于只会调 LangChain 的关键

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M17 的 Runtime 有哪些停止条件？
2. M17 怎么证明停止条件都生效？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**，目标是 **M17：手写 Agent Loop**。技术栈：纯 Python（不引入任何 Agent 框架），复用已有的 FastAPI、SQLAlchemy、模型网关。交付物：不用框架实现 ReAct 循环，限制最大步数、token 预算和总超时，能检测死循环。下面 7 步按顺序做，每步单独提交一次。

**第 1 步：建表和迁移（20 分钟）**

```
runs(id, tenant_id, agent_id, status, stop_reason, input, answer,
     steps_used, tokens_used, created_at, finished_at)
steps(id, run_id FK, seq, kind CHECK (kind IN ('llm','tool','answer','stop')),
      tool_name, args JSONB, output TEXT, ok BOOL, tokens INT, created_at)
-- 索引：steps(run_id, seq) 唯一，前端按顺序拉取
```

**坑**：args 用 JSONB 方便按工具名、参数查询；output 可能很长，先存全文，第 124 天再做裁剪和外置存储。

**第 2 步：定义模型接口，真实实现和假实现可互换（20 分钟）**

```
class LLM(Protocol):
    async def chat(self, messages: list[dict], tools: list[dict]) -> LLMReply: ...

class GatewayLLM:   # 调第 11 周的模型网关，返回 content / tool_calls / usage
class FakeLLM:      # 按脚本返回固定回复，测试和本地演示用
```

Runtime 只依赖 `LLM` 这个 Protocol（第 3 周学过），不依赖具体厂商。**坑**：usage 里的 token 数一定要从模型返回值里取，不要自己估，估算只用于"调用前预判"。

**第 3 步：AgentRunner 主循环（30 分钟）**：把第 115 天的循环搬进 `yoke/runtime/runner.py`。每轮：检查三道闸 → 调模型 → 记 llm step → 没有 tool_calls 就记 answer 并结束 → 否则逐个执行工具并回填。

**第 4 步：三道闸和停止原因（25 分钟）**

- 阈值从 Agent 配置读：`max_steps / token_budget / timeout_s`，并给全局默认值。
- 时钟注入：`AgentRunner(clock=time.monotonic)`，测试里传假时钟。用 monotonic 而不是 time.time，系统改时间不会影响超时判断。
- 所有出口走同一个 `stop(reason)`：写 stop step、更新 runs 表、返回 `RunResult`，**停止时带回已有结果**。

**第 5 步：错误回传和死循环检测（25 分钟）**：把第 117 天的 `execute()` 和签名检测搬进来。验收标准写的是"同一工具相同参数**连续调用 3 次**判定为死循环并停止"，第 3 次不执行。连续错误熔断作为加分项。

**第 6 步：每一步写入 Step 表（20 分钟）**

- **每一步立刻写库并提交**，不要攒到最后一起写：进程中途崩了，已经做过的步骤还在，前端也能边跑边看（第 32 周用 SSE 推送）。
- seq 在同一个 run 内递增；同一轮的并行工具调用各占一行。
- 写库失败不能让 Agent 继续"裸跑"：记录日志后以 `stop_reason=internal_error` 停下。

**第 7 步：5 个停止条件测试 + 接口（40 分钟）**

```
@pytest.mark.parametrize("script, cfg, reason", [
    (answer_on_3rd, {}, "completed"),
    (same_call_forever, {}, "loop_detected"),
    (paging_forever, {"max_steps": 6}, "max_steps"),
    (expensive_calls, {"token_budget": 1000}, "token_budget"),
    (slow_calls, {"timeout_s": 20}, "timeout"),
])
async def test_stop_reasons(script, cfg, reason, runner_factory): ...
```

每个测试除了断言 stop_reason，还要断言 **partial 的条数**和 **steps 表的行数**，证明"带回已有结果"和"每步落库"。接口：`POST /agents/{id}/runs` 创建 run 并丢进第 8 周的任务队列执行，`GET /runs/{id}/steps` 按 seq 返回步骤。

下面的代码是整个闭环的**最小可运行版本**（sqlite3 内存库代替 PostgreSQL，假时钟按脚本里的 latency 前进），先跑通再拆进你的分层结构里。

**常见坑汇总**：tool 消息漏回填导致真实 API 报 400；超时用 time.time()；测试里用真实 sleep，CI 一忙就不稳定；死循环检测没排序参数；超限时直接抛异常，前端只看到 500；steps 最后才批量写入，崩溃后什么都查不到。

**面试这样答：**YokeAgent 的 Runtime 是我不用框架手写的。自己写过循环才知道框架在做什么：Agent 就是"模型决定 → 执行工具 → 结果回填"的循环，工程重点在什么时候停。我设了步数、token 预算、总超时三道闸，同一工具相同参数连续 3 次判定死循环；所有停止都走同一个出口，返回停止原因和已有结果。每一步立即写入 steps 表，前端能实时回放；模型接口用 Protocol 抽象，测试里换成脚本化的假模型加假时钟，5 个停止条件都有可复现的测试。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day118_m17_runtime.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 118        # 打开这一天
node study-days/day.js 118 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day118_m17_runtime.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `class Reply` |
| 14 | `class FakeLLM` |
| 15 | `def __init__()` |
| 17 | `def chat()` |
| 24 | `class AgentRunner` |
| 25 | `def __init__()` |
| 27 | `def log()` |
| 29 | `def run()` |
| 31 | `def stop()` |
| 58 | `def test_completed()` |
| 61 | `def test_loop_detected()` |
| 64 | `def test_max_steps()` |
| 68 | `def test_token_budget()` |
| 71 | `def test_timeout()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# M17 最小闭环：AgentRunner + Step 表 + 5 种停止条件 + 5 个测试（sqlite3 内存库代替 PostgreSQL）
import json
import sqlite3
from dataclasses import dataclass
```

#### 第 2 段 · 原文件第 6～12 行

```python
@dataclass
class Reply:  # 假模型的一轮输出
    tool: str | None = None
    args: dict | None = None
    answer: str | None = None
    tokens: int = 100
    latency: float = 1.0
```

#### 第 3 段 · 原文件第 14～20 行

```python
class FakeLLM:
    def __init__(self, script: list[Reply], repeat_last: bool = False):
        self.script, self.repeat_last, self.n = script, repeat_last, 0
    def chat(self, messages: list[dict]) -> Reply:
        i = min(self.n, len(self.script) - 1) if self.repeat_last else self.n
        self.n += 1
        return self.script[i]
```

#### 第 4 段 · 原文件第 22 行

```python
TOOLS = {"search": lambda q: f"关于 {q} 的 3 条结果", "read": lambda doc: f"{doc} 的正文"}
```

#### 第 5 段 · 原文件第 24～39 行

```python
class AgentRunner:
    def __init__(self, db: sqlite3.Connection, max_steps=6, token_budget=1000, timeout=20.0, loop_limit=3):
        self.db, self.max_steps, self.budget, self.timeout, self.loop_limit = db, max_steps, token_budget, timeout, loop_limit
    def log(self, run_id: str, step: int, kind: str, detail: str) -> None:  # 每一步写入 Step 表
        self.db.execute("INSERT INTO steps VALUES (?, ?, ?, ?)", (run_id, step, kind, detail))
    def run(self, run_id: str, llm: FakeLLM, question: str) -> dict:
        msgs, tokens, clock, calls, results = [{"role": "user", "content": question}], 0, 0.0, [], []
        def stop(reason: str, step: int, answer=None) -> dict:
            self.log(run_id, step, "stop", reason)
            return {"reason": reason, "answer": answer, "partial": results, "tokens": tokens}
        for step in range(1, self.max_steps + 1):
            if tokens >= self.budget:
                return stop("token_budget", step)
            r = llm.chat(msgs)
            tokens, clock = tokens + r.tokens, clock + r.latency  # 假时钟：只按脚本里的 latency 前进
            if clock > self.timeout:
```

#### 第 6 段 · 原文件第 40～51 行

```python
                return stop("timeout", step)
            if r.answer is not None:
                self.log(run_id, step, "answer", r.answer)
                return stop("completed", step, r.answer)
            calls.append(r.tool + json.dumps(r.args, sort_keys=True))
            if calls[-self.loop_limit:] == [calls[-1]] * self.loop_limit:
                return stop("loop_detected", step)
            out = TOOLS[r.tool](**r.args)
            results.append(out)
            self.log(run_id, step, "tool", f"{r.tool}{r.args} -> {out}")
            msgs.append({"role": "tool", "content": out})
        return stop("max_steps", self.max_steps)
```

#### 第 7 段 · 原文件第 53～56 行

```python
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE steps (run_id TEXT, step INT, kind TEXT, detail TEXT)")
runner = AgentRunner(db)
S, R = Reply(tool="search", args={"q": "退款政策"}), Reply(tool="read", args={"doc": "doc1"})
```

#### 第 8 段 · 原文件第 58～73 行

```python
def test_completed():
    out = runner.run("r1", FakeLLM([S, R, Reply(answer="7 天无理由退款")]), "退款政策？")
    assert out["reason"] == "completed" and out["answer"] == "7 天无理由退款"
def test_loop_detected():
    out = runner.run("r2", FakeLLM([S], repeat_last=True), "q")
    assert out["reason"] == "loop_detected" and len(out["partial"]) == 2  # 第 3 次相同调用不执行
def test_max_steps():
    pages = [Reply(tool="search", args={"q": f"第{i}页"}) for i in range(10)]
    out = runner.run("r3", FakeLLM(pages), "q")
    assert out["reason"] == "max_steps" and len(out["partial"]) == 6  # 停下时带回已有结果
def test_token_budget():
    out = runner.run("r4", FakeLLM([Reply("search", {"q": str(i)}, tokens=400) for i in range(5)]), "q")
    assert out["reason"] == "token_budget" and out["tokens"] == 1200
def test_timeout():
    out = runner.run("r5", FakeLLM([Reply("search", {"q": str(i)}, latency=9.0) for i in range(5)]), "q")
    assert out["reason"] == "timeout" and len(out["partial"]) == 2
```

#### 第 9 段 · 原文件第 75～80 行

```python
for t in [test_completed, test_loop_detected, test_max_steps, test_token_budget, test_timeout]:
    t()
    print("PASS", t.__name__)
for row in db.execute("SELECT run_id, step, kind, detail FROM steps WHERE run_id IN ('r1', 'r2') ORDER BY rowid"):
    print(row)
print("Step 表总行数:", db.execute("SELECT COUNT(*) FROM steps").fetchone()[0])
```

### 参考输出（你的程序最后应该打印出这些）

```text
PASS test_completed
PASS test_loop_detected
PASS test_max_steps
PASS test_token_budget
PASS test_timeout
('r1', 1, 'tool', "search{'q': '退款政策'} -> 关于 退款政策 的 3 条结果")
('r1', 2, 'tool', "read{'doc': 'doc1'} -> doc1 的正文")
('r1', 3, 'answer', '7 天无理由退款')
('r1', 3, 'stop', 'completed')
('r2', 1, 'tool', "search{'q': '退款政策'} -> 关于 退款政策 的 3 条结果")
('r2', 2, 'tool', "search{'q': '退款政策'} -> 关于 退款政策 的 3 条结果")
('r2', 3, 'stop', 'loop_detected')
Step 表总行数: 21
```

## 本周项目里程碑 M17

**手写 Agent Loop** ｜ 技术栈：纯 Python

不用框架实现 ReAct 循环，限制最大步数、token 预算和总超时，能检测死循环

验收标准：

- [ ] 同一工具相同参数连续调用 3 次判定为死循环并停止
- [ ] 超过步数或预算时返回已有结果和停止原因
- [ ] 每一步写入 Step 表
- [ ] 有 5 个测试覆盖各种停止条件

**面试讲法**：自己写过循环才知道框架在做什么：Agent 就是"模型决定 → 执行工具 → 结果回填"的循环，工程重点在什么时候停。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码，r2（同一个 search 调用无限重复）
# steps 表里 r2 一共几行？
```

- A. 2 行
- B. 3 行
- C. 4 行

<details><summary>答案与解析</summary>

**正确答案：B**。前 2 次 search 各写 1 行 tool；第 3 次相同调用被判定死循环，不执行，只写 1 行 stop，共 3 行。

</details>

### 2. 看代码，猜输出

```python
# test_timeout：每步 latency=9 秒，总超时 20 秒
# 拿到几条工具结果？
```

- A. 1
- B. 2
- C. 3

<details><summary>答案与解析</summary>

**正确答案：B**。第 1、2 步累计 18 秒，各执行一次工具；第 3 步累计 27 秒超过 20，停在 timeout。

</details>

### 3. 先作答

为什么每一步都要立刻写入 steps 表，而不是 run 结束后一次性写？

- A. 一次性写会更慢
- B. 进程中途崩溃时已做的步骤不丢，前端也能边跑边看
- C. 数据库不支持批量写入

<details><summary>答案与解析</summary>

**正确答案：B**。逐步落库是可观测和可恢复的基础，第 27 周的持久化执行和第 32 周的实时推送都依赖它。

</details>

### 4. 先作答

实现总超时时，生产代码应该用哪个时钟？

- A. time.time()
- B. time.monotonic()
- C. datetime.now()

<details><summary>答案与解析</summary>

**正确答案：B**。monotonic 只增不减，不受系统改时间影响，适合算耗时；测试里再注入假时钟。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M17 的 Runtime 有哪些停止条件？</summary>

completed（没有 tool_calls）、max_steps、token_budget、timeout、loop_detected（相同调用连续 3 次），都走同一个 stop 出口并带回部分结果。

</details>

<details><summary>2. M17 怎么证明停止条件都生效？</summary>

FakeLLM 按脚本返回 + 注入假时钟，5 个测试分别断言 stop_reason、partial 条数和 steps 表行数，结果可复现。

</details>

## 动手任务

按上面 7 步完成 M17，提交到 YokeAgent 仓库，README 加一节"Agent Runtime"，画出主循环和停止条件。**验收标准**（和"项目"页一致）：① 同一工具相同参数连续调用 3 次判定为死循环并停止；② 超过步数或预算时返回已有结果和停止原因；③ 每一步写入 Step 表；④ 有 5 个测试覆盖各种停止条件。跑一遍 `uv run pytest -q tests/runtime` 截图。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M17：不用框架手写的 Agent Runtime，带三道闸、死循环检测和 Step 表（粘贴 runner.py 和测试）。请按大厂 Code Review 的标准审查：重点看停止条件有没有漏洞、消息格式会不会让真实 API 报错、崩溃时数据会不会丢、测试是否稳定。只列问题、风险等级和原因，让我自己改，不要直接给改好的代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 118 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day117](../Day117/README.md) ｜ [总目录](../INDEX.md) ｜ [Day119 →](../Day119/README.md)
