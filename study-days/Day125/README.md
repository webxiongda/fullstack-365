# Day 125 · 项目 M18：Tool Registry

> 第 18 周 · 工具系统 ｜ 阶段 P3 · Agent 核心
> 日期：2027-04-17（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M18：给 YokeAgent 做 Tool Registry：@tool 装饰器自动生成 Schema，统一执行器负责校验、权限分级、超时和结果截断，危险工具暂停等人工确认

**为什么值得学**：工具系统是 Agent 平台的地基，下周的 MCP 工具、后面的沙箱和审计都挂在它上面；"工具权限分级"是 YokeAgent 面向企业的核心卖点

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M18 的统一执行器做了哪几步？
2. M18 里危险工具怎么"暂停并等待确认"？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**，目标是 **M18：Tool Registry**。技术栈：Pydantic + 装饰器。交付物：用装饰器注册工具，自动生成 Schema；工具分只读、写入、危险三级，危险工具需要人工确认。下面 7 步按顺序做，每步单独提交一次。以 pydantic 2.14.4 为准。

**第 1 步：目录和数据结构（15 分钟）**

```
yoke/tools/
  registry.py     # Tool 数据结构、@tool 装饰器、Registry
  executor.py     # 统一执行：校验 → 权限 → 超时 → 截断
  context.py      # RunContext(tenant_id, user_id, role, run_id, step)
  builtin/kb.py   # 知识库检索等内置工具，各模块自己注册
```

Tool 元数据至少包括：`level`、`timeout`、`idempotent`、`max_chars`。

**第 2 步：@tool 装饰器和 Schema（30 分钟）**：照第 120 天实现。补两点：参数类型是 `RunContext` 的跳过，不进参数模型（第 121 天）；`create_model` 时传 `__config__=ConfigDict(extra="forbid")`。**验收点**：打印 `registry.schemas()`，required、enum、minimum / maximum 都正确，没有 tenant_id。

**第 3 步：统一执行器（30 分钟）**

```
async def call(name, raw_args, ctx, approved=False) -> tuple[Status, str]:
    ① 查工具        不存在 → ("error", "可用工具：...")
    ② 校验参数      model_validate_json，失败 → ("error", 字段错误列表)
    ③ 检查权限      角色不够 → ("error", "无权限")；danger 且未批准 → ("need_approval", ...)
    ④ 写审计        level != read 时记录
    ⑤ 带超时执行    wait_for(timeout)，超时 → ("timeout", 带建议的说明)
    ⑥ 截断结果      超过 max_chars → 截断并标注原长，全文存 artifact
```

**顺序有讲究**：先校验再走审批，审批人看到的是已经校验过、规范化的参数；权限检查在执行之前，任何异常都不能跳过它。

**第 4 步：超时与重试（20 分钟）**：照第 122 天，超时取 `min(tool.timeout, run 剩余时间)`；只读工具的临时错误自动退避重试 1～2 次；写工具从 ctx 生成幂等键 `f"{run_id}:{step}"` 传给下游。

**第 5 步：危险工具暂停（35 分钟）**

- 建 `approvals` 表：id、run_id、tool、args、args_hash、requested_by、status、decided_by、expires_at。
- 执行器返回 need_approval 时，Runner 写审批单，把 run 状态改为 `waiting_approval` 并结束本次执行（stop_reason 同名）。
- 接口：`GET /approvals?status=pending`、`POST /approvals/{id}/approve`、`POST /approvals/{id}/reject`，只有 admin 能批。
- 批准后把 run 重新丢进任务队列，带 `approved=True` 执行这一个调用并校验 args_hash；完整的断点恢复在 M21 用 LangGraph Checkpoint 重做，今天能"暂停并等待确认"即可。

**第 6 步：结果截断（20 分钟）**：照第 124 天，按 max_chars 截断并标注原长，全文写 artifacts 表；注册一个只读工具 `read_artifact(ref, offset)`。

**第 7 步：接入 M17 Runner + 测试（30 分钟）**：把 Runner 里的 `TOOLS` dict 换成 `registry`，tool 消息内容用执行器返回的 content。测试对应 4 条验收标准，各至少 1 个：Schema 生成正确、超时回传、危险工具暂停（且未写审计）、超长截断；再加参数错误回传和权限不足两个。

下面的代码是执行器的**最小可运行版本**（审批用 approved 参数模拟，审计用列表代替数据库），先跑通再拆进上面的目录结构。

**常见坑汇总**：get_type_hints 没加 include_extras，描述全丢；tenant_id 出现在 Schema 里；审批放在校验之前，审批人看到的是乱七八糟的原始参数；同步阻塞的工具用 to_thread 包了以为能超时取消；截断时没告诉模型；need_approval 被当成错误回传给模型，模型以为失败了反复重试。

**面试这样答：**YokeAgent 的工具用装饰器注册，从类型注解自动生成 JSON Schema，同一个 Pydantic 模型也负责参数校验，tenant_id 这类身份参数由 Runtime 注入、不进 Schema。所有调用走统一执行器：校验、权限、审计、超时、截断按固定顺序执行。工具权限分级是平台安全的第一道门：只读工具直接执行，写入工具记审计，危险工具必须人点确认，审批绑定参数哈希防止批完换参数。超时结果带建议回传给模型，超长结果截断并标注原长，全文存成 artifact 按需读取。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day125_m18_registry.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 125        # 打开这一天
node study-days/day.js 125 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with pydantic==2.14.4 python day125_m18_registry.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 9 | `class Tool` |
| 17 | `class Registry` |
| 18 | `def __init__()` |
| 21 | `def tool()` |
| 22 | `def deco()` |
| 30 | `def schemas()` |
| 33 | `def call()` |
| 56 | `def search_kb()` |
| 60 | `def export_report()` |
| 65 | `def delete_kb()` |
| 68 | `def main()` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～6 行

```python
# M18 最小闭环：@tool 生成 Schema → 参数校验 → 权限分级（danger 暂停等确认）→ 超时 → 结果截断，每条验收标准都有测试
import asyncio
import inspect
from dataclasses import dataclass
from typing import Annotated, Any, Callable, Literal, get_type_hints
from pydantic import BaseModel, ConfigDict, Field, ValidationError, create_model
```

#### 第 2 段 · 原文件第 8～13 行

```python
@dataclass
class Tool:
    level: Literal["read", "write", "danger"]
    timeout: float
    args: type[BaseModel]
    fn: Callable
```

#### 第 3 段 · 原文件第 15 行

```python
Status = Literal["ok", "error", "timeout", "need_approval"]  # Runner 按状态决定继续 / 暂停，content 回填给模型
```

#### 第 4 段 · 原文件第 17～32 行

```python
class Registry:
    def __init__(self, max_chars: int = 200):
        self.tools: dict[str, Tool] = {}
        self.max_chars, self.audit = max_chars, []
    def tool(self, level: Literal["read", "write", "danger"] = "read", timeout: float = 5.0):
        def deco(fn: Callable) -> Callable:
            hints = get_type_hints(fn, include_extras=True)
            fields: dict[str, Any] = {p.name: (hints[p.name], ... if p.default is p.empty else p.default)
                                      for p in inspect.signature(fn).parameters.values()}
            model = create_model(fn.__name__, __config__=ConfigDict(extra="forbid"), **fields)
            self.tools[fn.__name__] = Tool(level, timeout, model, fn)
            return fn
        return deco
    def schemas(self) -> list[dict]:
        return [{"type": "function", "function": {"name": t.fn.__name__, "description": inspect.getdoc(t.fn),
                 "parameters": t.args.model_json_schema()}} for t in self.tools.values()]
```

#### 第 5 段 · 原文件第 33～48 行

```python
    async def call(self, name: str, raw_args: str, approved: bool = False) -> tuple[Status, str]:
        t = self.tools.get(name)
        if t is None:
            return ("error", f"不存在工具 {name}，可用：{sorted(self.tools)}")
        try:
            args = t.args.model_validate_json(raw_args)
        except ValidationError as e:
            return ("error", "; ".join(f"{'.'.join(map(str, x['loc']))}: {x['msg']}" for x in e.errors()))
        if t.level == "danger" and not approved:  # Runner 收到这个状态就把 run 置为 waiting_approval
            return ("need_approval", f"{name} 是危险操作，已暂停等待人工确认")
        if t.level != "read":
            self.audit.append(f"{name} {raw_args}")
        try:
            out = str(await asyncio.wait_for(t.fn(**args.model_dump()), timeout=t.timeout))
        except TimeoutError:
            return ("timeout", f"{name} 超过 {t.timeout}s 未返回，已取消，请缩小范围或换个工具")
```

#### 第 6 段 · 原文件第 49～51 行

```python
        if len(out) > self.max_chars:
            out = out[: self.max_chars] + f"...[截断，原长 {len(out)} 字符]"
        return ("ok", out)
```

#### 第 7 段 · 原文件第 53 行

```python
reg = Registry()
```

#### 第 8 段 · 原文件第 55～58 行

```python
@reg.tool()
async def search_kb(query: Annotated[str, Field(description="关键词")], top_k: Annotated[int, Field(ge=1, le=10)] = 3) -> str:
    """检索知识库"""
    return " | ".join(f"{query}-{i}" for i in range(top_k)) if query != "全部" else "x" * 1000
```

#### 第 9 段 · 原文件第 59～63 行

```python
@reg.tool(timeout=0.05)
async def export_report(month: str) -> str:
    """导出月报"""
    await asyncio.sleep(10)
    return "不会返回"
```

#### 第 10 段 · 原文件第 64～67 行

```python
@reg.tool(level="danger")
async def delete_kb(kb_id: str) -> str:
    """删除知识库，不可恢复"""
    return f"已删除 {kb_id}"
```

#### 第 11 段 · 原文件第 68～80 行

```python
async def main() -> None:
    p = reg.schemas()[0]["function"]["parameters"]
    assert p["required"] == ["query"] and p["properties"]["top_k"]["maximum"] == 10; print("PASS 自动生成 Schema")
    status, msg = await reg.call("export_report", '{"month": "11"}')
    assert status == "timeout"; print("PASS 超时回传:", msg)
    status, msg = await reg.call("delete_kb", '{"kb_id": "kb1"}')
    assert status == "need_approval" and reg.audit == []; print("PASS 危险工具暂停:", msg)
    status, msg = await reg.call("delete_kb", '{"kb_id": "kb1"}', approved=True)
    assert msg == "已删除 kb1" and reg.audit == ['delete_kb {"kb_id": "kb1"}']; print("PASS 确认后执行并审计")
    status, msg = await reg.call("search_kb", '{"query": "全部"}')
    assert msg.endswith("[截断，原长 1000 字符]"); print("PASS 超长截断:", msg[-20:])
    print("参数错误:", await reg.call("search_kb", '{"query": "退款", "top_k": 50}'))
asyncio.run(main())
```

### 参考输出（你的程序最后应该打印出这些）

```text
PASS 自动生成 Schema
PASS 超时回传: export_report 超过 0.05s 未返回，已取消，请缩小范围或换个工具
PASS 危险工具暂停: delete_kb 是危险操作，已暂停等待人工确认
PASS 确认后执行并审计
PASS 超长截断: xx...[截断，原长 1000 字符]
参数错误: ('error', 'top_k: Input should be less than or equal to 10')
```

## 本周项目里程碑 M18

**Tool Registry** ｜ 技术栈：Pydantic + 装饰器

用装饰器注册工具，自动生成 Schema；工具分只读、写入、危险三级，危险工具需要人工确认

验收标准：

- [ ] @tool 装饰器从类型注解生成 JSON Schema
- [ ] 工具执行有超时，超时结果回传给模型
- [ ] 危险工具调用会暂停并等待确认
- [ ] 工具返回内容超长时自动截断

**面试讲法**：工具权限分级是平台安全的第一道门：只读工具直接执行，写入工具记审计，危险工具必须人点确认。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码，最后一行
print("参数错误:", await reg.call("search_kb", '{"query": "退款", "top_k": 50}'))
```

- A. 参数错误: ('ok', '退款-0 | 退款-1 | ...')
- B. 参数错误: ('error', 'top_k: Input should be less than or equal to 10')
- C. 参数错误: ('timeout', ...)

<details><summary>答案与解析</summary>

**正确答案：B**。top_k 用 Field(le=10) 限制了最大值，50 校验失败，返回 error 和字段级错误信息。

</details>

### 2. 先作答

第一次调用 delete_kb（未批准）之后，reg.audit 是？

- A. []
- B. ['delete_kb {"kb_id": "kb1"}']
- C. 抛出异常

<details><summary>答案与解析</summary>

**正确答案：A**。未批准时在写审计之前就返回 need_approval，什么都没执行，所以审计为空；批准后执行才记录。

</details>

### 3. 先作答

执行器里为什么"参数校验"要放在"危险工具审批"之前？

- A. 校验比审批快
- B. 审批人看到的是校验过、规范化的参数，不会批一个本来就会失败的调用
- C. 顺序无所谓

<details><summary>答案与解析</summary>

**正确答案：B**。先校验，非法参数直接回传给模型修正，审批单里只有合法参数。

</details>

### 4. 先作答

Runner 收到执行器返回的 need_approval，应该怎么做？

- A. 当作错误回传给模型，让它重试
- B. 写审批单，run 置为 waiting_approval 并结束本次执行
- C. 自动批准后继续

<details><summary>答案与解析</summary>

**正确答案：B**。need_approval 不是错误，是暂停信号；当错误回传会让模型反复重试。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M18 的统一执行器做了哪几步？</summary>

查工具 → Pydantic 校验 → 权限分级（danger 未批准就暂停）→ 非只读写审计 → 带超时执行 → 超长截断，返回 (status, content)。

</details>

<details><summary>2. M18 里危险工具怎么"暂停并等待确认"？</summary>

执行器返回 need_approval，Runner 写审批单、run 置为 waiting_approval；admin 批准后重新入队，校验参数哈希后执行。

</details>

## 动手任务

按上面 7 步完成 M18，提交到 YokeAgent 仓库，README 的"Agent Runtime"一节补上"工具系统"：执行器流程图和三级权限表。**验收标准**（和"项目"页一致）：① @tool 装饰器从类型注解生成 JSON Schema；② 工具执行有超时，超时结果回传给模型；③ 危险工具调用会暂停并等待确认；④ 工具返回内容超长时自动截断。跑一遍 `uv run pytest -q tests/tools` 截图。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M18：Tool Registry、统一执行器、三级权限和危险工具人工确认（粘贴 registry.py、executor.py 和测试）。请按大厂安全和可靠性 Code Review 的标准审查：重点看权限能不能被绕过、超时是否真的生效、审批参数能不能被替换、截断后模型是否知情。只列问题、风险等级和原因，让我自己改，不要直接给改好的代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 125 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day124](../Day124/README.md) ｜ [总目录](../INDEX.md) ｜ [Day126 →](../Day126/README.md)
