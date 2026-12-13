# Day 069 · 项目 M10：工具调用

> 第 10 周 · 结构化输出与工具调用 ｜ 阶段 P2 · LLM 应用 × AI 全栈成型
> 日期：2027-02-20（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M10：给 YokeAgent 接入计算器和查询数据库两个工具，模型决定是否调用，参数用 Pydantic 校验、非法时回传重试最多 2 次，支持一次多个调用并记录每次调用

**为什么值得学**：这是 YokeAgent 第一次"动手"：从只会聊天变成能查数据、能算账；做完就能完整讲出工具调用链、参数校验和错误恢复，是下一阶段 Agent Loop 的直接前身

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M10 里怎么保证工具安全？
2. M10 的参数非法重试怎么实现？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**。目标是 **M10：工具调用**。技术栈：Tool Calling + Pydantic。验收标准有四条：工具参数用 Pydantic 校验；参数非法时把错误回传给模型重试，最多 2 次；支持一次返回多个工具调用；每次调用记录工具名、参数、耗时。按下面 7 步做。

**第 1 步：工具的目录结构（15 分钟）**

```
yoke_agent/tools/
  base.py        # Tool 数据类：name、description、args_model、fn、is_write
  registry.py    # 注册表：register()、get()、schemas() 生成 tools 列表
  calculator.py  # 计算器
  run_query.py   # 查询运行记录（只读）
```

每个工具 = 一个 Pydantic 参数模型 + 一个函数 + 一段写给模型看的描述。**坑**：别用 `getattr(module, name)` 动态找函数，模型编一个名字就可能调到不该调的东西，只认注册表。

**第 2 步：计算器工具（25 分钟）**

- 用 `ast.parse(expr, mode="eval")` 遍历语法树，只允许数字和 + - * / 括号（今天代码的 `calc`），**绝对不要 eval 模型给的字符串**，那等于给了模型执行任意代码的权限。
- 参数模型限制表达式长度，防止超长输入；除零等异常转成错误回传。

**第 3 步：查询数据库工具（30 分钟）**

```
class QueryRunsArgs(BaseModel):
    status: Literal["failed", "succeeded", "running"]
    limit: int = Field(default=10, ge=1, le=20)

async def query_runs(args: QueryRunsArgs, ctx: ToolContext) -> list[dict]:
    stmt = (select(Run.id, Run.cost).where(Run.tenant_id == ctx.tenant_id,   # 租户来自登录态
            Run.status == args.status).order_by(Run.id.desc()).limit(args.limit))
    return [dict(r._mapping) for r in await ctx.session.execute(stmt)]
```

**关键点**：不让模型写 SQL，只暴露固定的、参数化的查询；`tenant_id` 从 `ctx`（当前登录用户）取，不出现在工具参数里，模型无法越权查别的租户（第 44 天）；返回字段只给需要的，limit 有上限。

**第 4 步：执行器 + 参数校验 + 重试计数（35 分钟）**

- `args_model.model_validate_json(call.function.arguments)` 一步解析加校验；失败就回传 `{"ok": false, "error": [字段: 原因], "hint": ...}`。
- 按工具名计数失败次数：第 1、2 次提示"请修正参数后重试"，超过 2 次提示"已超过重试次数，不要再调用"，并在 Agent 循环里强制结束、给用户友好提示。
- **坑**：`ValidationError` 是 `ValueError` 的子类，两种异常一起捕获时要先判断类型。

**第 5 步：多个工具调用 + 调用日志（25 分钟）**

- 一次返回多个 tool_calls 时用 `asyncio.gather` 并发执行（第 66 天），只读工具可以并行，`is_write=True` 的工具串行。
- 每次调用记录：run_id、tool_call_id、工具名、参数、是否成功、错误、耗时（`time.perf_counter()` 差值，毫秒）。先写进 Step 表，后面接 Trace。

**第 6 步：对话循环接入（25 分钟）**：在 M9 的对话接口上加 tools，循环最多 5 轮：模型返回 tool_calls → 执行 → 追加 assistant 和 tool 消息 → 再请求；finish_reason 为 stop 时把最终回答流式推给前端。前端可以在工具执行时显示"正在查询运行记录…"。

**第 7 步：测试（25 分钟）**

下面的代码是 M10 的最小闭环，用脚本化的假模型代替真实大模型：第 1 轮同时返回两个调用（其中 limit=50 非法），第 2 轮把 status 写成大写又错，第 3 轮改对。pytest 里把假模型做成 fixture，至少覆盖：单个调用成功、一次多个调用、参数非法回传并在第 2 次重试内改对、连续失败超过 2 次后停止、计算器拒绝 `__import__` 之类的表达式、跨租户查不到数据、每次调用都有日志。

**常见坑汇总**：eval 表达式；让模型拼 SQL；tenant_id 放进工具参数；tool 消息漏了失败的调用；忘了放回 assistant 消息；重试没有上限；日志里打印完整的大结果撑爆存储（只存摘要和长度）。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day69_m10_tools.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 69        # 打开这一天
node study-days/day.js 69 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with pydantic==2.14.4 python day69_m10_tools.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 10 | `class CalcArgs` |
| 13 | `class QueryRunsArgs` |
| 19 | `def calc()` |
| 20 | `def ev()` |
| 28 | `def query_runs()` |
| 37 | `def execute()` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# M10 最小闭环：计算器 + 查数据库两个工具，Pydantic 校验参数，非法参数回传模型重试（最多 2 次），记录调用日志
import ast, json, operator, sqlite3
from typing import Literal
from pydantic import BaseModel, Field, ValidationError
```

#### 第 2 段 · 原文件第 6～8 行

```python
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE runs (id TEXT, status TEXT, cost REAL)")
db.executemany("INSERT INTO runs VALUES (?, ?, ?)", [("r1", "failed", 0.12), ("r2", "succeeded", 0.30), ("r3", "failed", 0.05)])
```

#### 第 3 段 · 原文件第 10～11 行

```python
class CalcArgs(BaseModel):
    expression: str = Field(max_length=50)
```

#### 第 4 段 · 原文件第 13～15 行

```python
class QueryRunsArgs(BaseModel):
    status: Literal["failed", "succeeded"]
    limit: int = Field(default=10, ge=1, le=20)
```

#### 第 5 段 · 原文件第 17 行

```python
OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv}
```

#### 第 6 段 · 原文件第 19～26 行

```python
def calc(a: CalcArgs) -> float:  # 用 AST 只允许四则运算，绝不 eval 模型给的字符串
    def ev(n: ast.AST) -> float:
        if isinstance(n, ast.Constant) and isinstance(n.value, (int, float)):
            return n.value
        if isinstance(n, ast.BinOp) and type(n.op) in OPS:
            return OPS[type(n.op)](ev(n.left), ev(n.right))
        raise ValueError("只支持数字和 + - * /")
    return ev(ast.parse(a.expression, mode="eval").body)
```

#### 第 7 段 · 原文件第 28～30 行

```python
def query_runs(a: QueryRunsArgs) -> list[dict]:  # 参数化查询，模型拿不到拼 SQL 的机会
    rows = db.execute("SELECT id, cost FROM runs WHERE status = ? ORDER BY id LIMIT ?", (a.status, a.limit))
    return [{"id": i, "cost": c} for i, c in rows]
```

#### 第 8 段 · 原文件第 32～35 行

```python
TOOLS = {"calc": (CalcArgs, calc, 3), "query_runs": (QueryRunsArgs, query_runs, 12)}  # 第 3 项：假耗时 ms
LOGS: list[dict] = []
MAX_RETRY = 2
retries: dict[str, int] = {}
```

#### 第 9 段 · 原文件第 37～52 行

```python
def execute(call: dict) -> dict:
    name = call["name"]
    model, fn, fake_ms = TOOLS[name]
    try:
        args = model.model_validate_json(call["arguments"])
        content = {"ok": True, "result": fn(args)}
    except (ValidationError, ValueError) as e:
        retries[name] = retries.get(name, 0) + 1
        if isinstance(e, ValidationError):  # 注意 ValidationError 本身也是 ValueError 的子类
            errs = [f"{'.'.join(map(str, x['loc']))}: {x['msg']}" for x in e.errors()]
        else:
            errs = [str(e)]
        hint = "请修正参数后重试" if retries[name] <= MAX_RETRY else "已超过重试次数，不要再调用"
        content = {"ok": False, "error": errs, "hint": hint}
    LOGS.append({"tool": name, "args": call["arguments"], "ok": content["ok"], "ms": fake_ms})  # 真实项目用 perf_counter
    return {"role": "tool", "tool_call_id": call["id"], "content": json.dumps(content, ensure_ascii=False)}
```

#### 第 10 段 · 原文件第 54～59 行

```python
SCRIPT = iter([  # 假模型：一次返回两个工具调用，第二个参数非法；看到错误后改正
    [{"id": "c1", "name": "calc", "arguments": '{"expression": "(0.12 + 0.05) * 100"}'},
     {"id": "c2", "name": "query_runs", "arguments": '{"status": "failed", "limit": 50}'}],
    [{"id": "c3", "name": "query_runs", "arguments": '{"status": "FAILED", "limit": 5}'}],
    [{"id": "c4", "name": "query_runs", "arguments": '{"status": "failed", "limit": 5}'}],
    []])
```

#### 第 11 段 · 原文件第 61～74 行

```python
messages: list[dict] = [{"role": "user", "content": "失败的运行一共花了多少分钱？列出来"}]
for round_no in range(1, 6):
    calls = next(SCRIPT)
    if not calls:
        print(f"第 {round_no} 轮：模型给出最终回答")
        break
    messages.append({"role": "assistant", "tool_calls": calls})
    for c in calls:
        out = execute(c)
        messages.append(out)
        print(f"第 {round_no} 轮 {c['name']} -> {out['content']}")
print("重试计数:", retries)
for log in LOGS:
    print("日志:", log)
```

### 参考输出（你的程序最后应该打印出这些）

```text
第 1 轮 calc -> {"ok": true, "result": 17.0}
第 1 轮 query_runs -> {"ok": false, "error": ["limit: Input should be less than or equal to 20"], "hint": "请修正参数后重试"}
第 2 轮 query_runs -> {"ok": false, "error": ["status: Input should be 'failed' or 'succeeded'"], "hint": "请修正参数后重试"}
第 3 轮 query_runs -> {"ok": true, "result": [{"id": "r1", "cost": 0.12}, {"id": "r3", "cost": 0.05}]}
第 4 轮：模型给出最终回答
重试计数: {'query_runs': 2}
日志: {'tool': 'calc', 'args': '{"expression": "(0.12 + 0.05) * 100"}', 'ok': True, 'ms': 3}
日志: {'tool': 'query_runs', 'args': '{"status": "failed", "limit": 50}', 'ok': False, 'ms': 12}
日志: {'tool': 'query_runs', 'args': '{"status": "FAILED", "limit": 5}', 'ok': False, 'ms': 12}
日志: {'tool': 'query_runs', 'args': '{"status": "failed", "limit": 5}', 'ok': True, 'ms': 12}
```

## 本周项目里程碑 M10

**工具调用** ｜ 技术栈：Tool Calling + Pydantic

接入 2 个工具（计算器、查询数据库），模型决定是否调用，结果再交回模型

验收标准：

- [ ] 工具参数用 Pydantic 校验
- [ ] 参数非法时把错误回传给模型重试，最多 2 次
- [ ] 支持一次返回多个工具调用
- [ ] 每次调用记录工具名、参数、耗时

**面试讲法**：工具调用是两轮请求：模型先返回要调用的工具和参数，我执行后把结果作为 tool 消息再发回去。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天代码第 1 轮：query_runs 的参数是 {"status": "failed", "limit": 50}
print(out["content"])
```

- A. {"ok": true, "result": [...]}
- B. {"ok": false, "error": ["limit: Input should be less than or equal to 20"], "hint": "请修正参数后重试"}
- C. 抛出 ValidationError，程序退出

<details><summary>答案与解析</summary>

**正确答案：B**。Field(le=20) 拦下了 50，错误被转成 tool 消息回传，程序继续运行。

</details>

### 2. 先作答

print(retries)   # 跑完今天的代码后

- A. {'query_runs': 1}
- B. {'query_runs': 2}
- C. {'query_runs': 2, 'calc': 0}

<details><summary>答案与解析</summary>

**正确答案：B**。query_runs 失败了 2 次（limit 越界、status 大写），第 3 次成功；calc 从未失败，不会出现在计数里。

</details>

### 3. 先作答

计算器工具为什么不用 eval(expression)？

- A. eval 太慢
- B. 模型给的字符串不可信，eval 能执行任意代码（如 __import__('os')）
- C. eval 不支持小数

<details><summary>答案与解析</summary>

**正确答案：B**。用 AST 白名单只允许数字和四则运算。

</details>

### 4. 先作答

查询工具的 tenant_id 应该从哪里来？

- A. 工具参数，让模型填
- B. 当前登录用户的上下文 ctx
- C. 随便写一个默认租户

<details><summary>答案与解析</summary>

**正确答案：B**。放进参数就等于让模型决定能查哪个租户的数据，会越权。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M10 里怎么保证工具安全？</summary>

只认注册表；计算器用 AST 白名单不用 eval；查询只暴露参数化的固定查询，tenant_id 从登录上下文取；返回字段和 limit 有上限。

</details>

<details><summary>2. M10 的参数非法重试怎么实现？</summary>

Pydantic model_validate_json 校验，失败把字段和原因作为 tool 消息回传；按工具计数，超过 2 次提示不要再调用并结束循环。

</details>

## 动手任务

按上面 7 步完成 M10，提交到 YokeAgent 仓库，README 加一节"工具调用"说明注册表和安全设计。**验收标准**（和"项目"页一致）：① 工具参数用 Pydantic 校验；② 参数非法时把错误回传给模型重试，最多 2 次（有测试证明）；③ 支持一次返回多个工具调用；④ 每次调用记录工具名、参数、耗时。跑一遍 `uv run pytest -q` 截图，再用真实模型问一句"失败的运行一共花了多少钱"录屏。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M10：计算器和查询数据库两个工具、Pydantic 参数校验、非法参数回传重试最多 2 次、并行调用和调用日志（粘贴 registry、两个工具和执行器代码）。请按大厂安全 Code Review 的标准检查：注入风险、越权风险、重试和循环上限、日志内容是否泄露敏感数据、并行时的副作用。只列问题和风险等级，不要直接给改好的代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 69 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day068](../Day068/README.md) ｜ [总目录](../INDEX.md) ｜ [Day070 →](../Day070/README.md)
