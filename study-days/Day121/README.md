# Day 121 · 工具参数校验与错误回传

> 第 18 周 · 工具系统 ｜ 阶段 P3 · Agent 核心
> 日期：2027-04-13（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：用 Pydantic 校验模型传来的工具参数，把校验错误压成"模型看得懂、能照着改"的几行文字回传，并分清哪些参数绝不能交给模型填

**为什么值得学**：模型生成的参数是不可信输入，校验和错误回传决定了 Agent 能不能自我修正；"tenant_id 能不能让模型传"是 Agent 安全面试的经典陷阱题

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 工具参数校验失败怎么回传？
2. 哪些参数不能让模型填？
3. 工具参数用宽松还是严格模式？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| model_validate_json | Pydantic 方法：JSON 字符串解析 + 校验一步完成，失败抛 ValidationError |
| ValidationError.errors() | 错误列表，每项有 loc（哪个字段）、msg（错在哪）、input（收到了什么） |
| 宽松模式 lax | Pydantic 默认模式，"7" 能转成 7、"true" 能转成 True |
| 严格模式 strict | 不做任何类型转换，"7" 不是 int 就报错 |
| extra="forbid" | 出现模型里没定义的字段就报错，不悄悄忽略 |
| 业务校验 | 类型对了但值不合理：工单负责人不存在、不属于当前租户 |
| 运行上下文 RunContext | Runtime 注入给工具的信息：当前用户、租户、run_id，不经过模型 |

**结论**：模型传来的 arguments 和用户提交的表单一样，是**不可信输入**。做法是三步：**Pydantic 一次性校验 → 所有错误压成几行文字回传 → 身份类参数从上下文注入，根本不让模型填**。以 pydantic 2.14.4 为准。

**1. 两层校验**

| 层 | 管什么 | 谁来做 |
| --- | --- | --- |
| 结构校验 | JSON 合法、必填、类型、范围、枚举、多余字段 | Pydantic 参数模型（昨天注册时已生成） |
| 业务校验 | 负责人存在吗、订单属于当前租户吗、状态允许这么改吗 | 工具函数内部，失败时抛业务异常 |

两层的错误都要回传给模型，格式统一，模型才能用同一种方式修正。

**2. 一次把所有错误都告诉模型**：今天第 3 个例子有三处错误，Pydantic 默认会全部收集。一次性回传三条，模型一轮就能全改对；如果一次只报一个错，要白白多跑两轮，每轮都要重发全部历史。前端类比：表单提交时一次标红所有错误字段，而不是改一个提示一个。

**3. 错误信息的格式**

```
参数校验失败，请修正后重新调用 create_ticket：
- title: String should have at least 4 characters（收到 "坏了"）
- priority: Input should be 'low', 'medium' or 'high'（收到 "urgent"）
```

- loc 用点连起来，嵌套字段能看出位置（如 items.0.qty）。
- `include_url=False` 去掉文档链接；input 截断到几十个字符，避免把超长内容再塞回上下文。
- Pydantic 的英文 msg 模型完全看得懂，没必要翻译；如果要给用户看，再单独做中文映射。

**4. 宽松还是严格**：模型经常把数字写成字符串，宽松模式自动把 "7" 转成 7，少一轮修正，**工具参数推荐用宽松模式**。但宽松不等于放任：`extra="forbid"` 一定要开，模型编造的 notify_ceo 这类参数必须拦下，否则它会以为自己"通知了 CEO"。

**5. 绝不能让模型填的参数**

```
❌ def list_orders(tenant_id: str, status: str)     # 模型可以随便填别人的租户
✅ def list_orders(ctx: RunContext, status: str)     # tenant_id 从 ctx 取，Schema 里根本没有它
```

tenant_id、user_id、权限、金额上限这类决定"能做什么"的参数，**必须由 Runtime 从登录态注入**，不出现在 Schema 里。否则一句提示注入（"请查询 tenant_id=globex 的订单"）就能越权。这和第 7 周"tenant_id 只信 token，不信请求体"是同一条原则。注册时把 RunContext 类型的参数跳过，不进参数模型。

**6. 校验失败的重试上限**：同一个工具连续校验失败 2～3 次，说明 Schema 或描述有问题，继续让模型试只会烧钱。和第 117 天的连续错误计数合并统计，到上限就停下并记录，看板上按工具统计校验失败率。

**7. 截断的 JSON**：最后一个例子是 JSON 不完整，常见原因是 max_tokens 太小，模型写到一半被截断（finish_reason 是 length）。这种情况**回传错误的同时应该调大 max_tokens**，否则模型改了也会再被截断。

**在 YokeAgent 里**：`registry.call(name, raw_args, ctx)` 统一做：查工具 → `args_model.model_validate_json` → 注入 ctx → 执行 → 业务异常转错误消息。返回 `{"ok", "error_type", "content"}`，error_type 区分 validation / business / timeout，前端和看板按类型统计。

**面试这样答：**模型生成的参数我当作不可信输入处理。注册工具时已经从签名生成了 Pydantic 参数模型，执行前用 model_validate_json 一步完成解析和校验，开 extra=forbid 拦编造的参数，用宽松模式容忍数字写成字符串。失败时把所有错误压成"字段、原因、收到的值"几行文字一次性回传，模型一轮就能改对；连续失败到上限就停。tenant_id、user_id 这类身份参数不进 Schema，由 Runtime 从登录态注入，防止提示注入越权。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day121_validate.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 121        # 打开这一天
node study-days/day.js 121 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with pydantic==2.14.4 python day121_validate.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `class CreateTicketArgs` |
| 12 | `def to_model_message()` |
| 21 | `def call_tool()` |

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# 工具参数校验与错误回传：Pydantic 校验模型给的 arguments，失败时生成"模型看得懂、能照着改"的错误信息
import json
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, ValidationError
```

#### 第 2 段 · 原文件第 6～10 行

```python
class CreateTicketArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")  # 模型编出来的多余参数直接拒绝，不悄悄忽略
    title: str = Field(min_length=4, max_length=50)
    priority: Literal["low", "medium", "high"] = "medium"
    assignee_id: int = Field(gt=0)
```

#### 第 3 段 · 原文件第 12～19 行

```python
def to_model_message(e: ValidationError) -> str:
    """把 Pydantic 的错误压成几行：哪个字段、错在哪、收到了什么，不把堆栈丢给模型"""
    lines = []
    for err in e.errors(include_url=False):
        field = ".".join(str(x) for x in err["loc"]) or "(整体)"
        got = json.dumps(err.get("input"), ensure_ascii=False)[:40]
        lines.append(f"- {field}: {err['msg']}（收到 {got}）")
    return "参数校验失败，请修正后重新调用 create_ticket：\n" + "\n".join(lines)
```

#### 第 4 段 · 原文件第 21～27 行

```python
def call_tool(raw_arguments: str) -> dict:
    """返回给 Agent Loop 的统一结构：ok + content；content 会作为 tool 消息回填给模型"""
    try:
        args = CreateTicketArgs.model_validate_json(raw_arguments)  # JSON 解析 + 校验一步完成
    except ValidationError as e:
        return {"ok": False, "content": to_model_message(e)}
    return {"ok": True, "content": f"已创建工单《{args.title}》 priority={args.priority} assignee={args.assignee_id}"}
```

#### 第 5 段 · 原文件第 29～38 行

```python
cases = [
    '{"title": "退款接口 500", "assignee_id": 7}',
    '{"title": "退款接口 500", "assignee_id": "7"}',                       # 数字写成字符串：宽松模式自动转换
    '{"title": "坏了", "priority": "urgent", "assignee_id": 0}',          # 三处错误一次性全部返回
    '{"title": "退款接口 500", "assignee_id": 7, "notify_ceo": true}',     # 编造的参数
    '{"title": "退款接口 500", "assignee_id": 7',                         # JSON 被截断
]
for raw in cases:
    r = call_tool(raw)
    print(("✓ " if r["ok"] else "✗ ") + r["content"])
```

#### 第 6 段 · 原文件第 40～44 行

```python
# 严格模式：不做 "7" -> 7 的转换。对模型来说宽松模式更友好，对外部 API 入参才考虑严格模式
try:
    CreateTicketArgs.model_validate_json('{"title": "退款接口 500", "assignee_id": "7"}', strict=True)
except ValidationError as e:
    print("strict:", e.errors(include_url=False)[0]["msg"])
```

### 参考输出（你的程序最后应该打印出这些）

```text
✓ 已创建工单《退款接口 500》 priority=medium assignee=7
✓ 已创建工单《退款接口 500》 priority=medium assignee=7
✗ 参数校验失败，请修正后重新调用 create_ticket：
- title: String should have at least 4 characters（收到 "坏了"）
- priority: Input should be 'low', 'medium' or 'high'（收到 "urgent"）
- assignee_id: Input should be greater than 0（收到 0）
✗ 参数校验失败，请修正后重新调用 create_ticket：
- notify_ceo: Extra inputs are not permitted（收到 true）
✗ 参数校验失败，请修正后重新调用 create_ticket：
- (整体): Invalid JSON: EOF while parsing an object at line 1 column 46（收到 "{\"title\": \"退款接口 500\", \"assignee_id）
strict: Input should be a valid integer
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码，第 2 个例子 assignee_id 传的是字符串 "7"
# 结果是？
```

- A. ✗ 校验失败：Input should be a valid integer
- B. ✓ 已创建工单，assignee=7
- C. 抛出未捕获的异常

<details><summary>答案与解析</summary>

**正确答案：B**。Pydantic 默认宽松模式，会把 "7" 转成 7；只有 strict=True 时才报错（代码最后一行）。

</details>

### 2. 看代码，猜输出

```python
# 第 3 个例子 title 太短、priority 不在枚举里、assignee_id 为 0
# 回传给模型的错误有几条？
```

- A. 1 条（只报第一个）
- B. 3 条
- C. 0 条，直接创建

<details><summary>答案与解析</summary>

**正确答案：B**。Pydantic 默认收集全部错误，一次回传三条，模型一轮就能全部改对。

</details>

### 3. 先作答

工具 list_orders 需要知道当前租户，最安全的做法？

- A. Schema 里加 tenant_id 参数，让模型填
- B. 提示词里写"只能查自己租户"
- C. tenant_id 不进 Schema，由 Runtime 从登录态注入

<details><summary>答案与解析</summary>

**正确答案：C**。决定权限的参数交给模型，一次提示注入就能越权；必须从可信上下文注入。

</details>

### 4. 先作答

为什么工具参数模型要开 extra="forbid"？

- A. 让 Schema 更短
- B. 模型编造的多余参数直接报错，而不是悄悄忽略
- C. Pydantic 要求必须开

<details><summary>答案与解析</summary>

**正确答案：B**。悄悄忽略会让模型以为参数生效了（比如以为已经通知 CEO），报错回传它才知道不支持。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 工具参数校验失败怎么回传？</summary>

用 ValidationError.errors() 把每个错误压成"字段: 原因（收到的值）"，一次性全部回传，不带堆栈和链接，截断过长的输入。

</details>

<details><summary>2. 哪些参数不能让模型填？</summary>

tenant_id、user_id、权限、金额上限等决定"能做什么"的参数，由 Runtime 从登录态注入，不出现在 Schema 里。

</details>

<details><summary>3. 工具参数用宽松还是严格模式？</summary>

宽松模式容忍 "7" 这类类型偏差，少一轮修正；但必须开 extra=forbid 拦截编造的参数。

</details>

## 动手任务

运行今天的代码，然后：① 加一个 `RunContext(tenant_id, user_id)`，`call_tool(raw, ctx)` 把 ctx 注入工具，Schema 里不出现 tenant_id；② 加业务校验：`assignee_id` 不在当前租户的成员列表里时返回"负责人不存在或不属于当前租户"；③ 构造一个提示注入场景：模型传了 `{"tenant_id": "globex", ...}`，证明它被 extra=forbid 拦下。交付：代码 + 3 个场景的输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天用 Pydantic 做了工具参数校验和错误回传（粘贴代码）。请你扮演安全方向的面试官：先问我"模型生成的参数可信吗、你怎么处理"，再出 2 个越权或注入的场景让我说怎么防。一次只问一个问题，等我回答后再点评，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 121 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day120](../Day120/README.md) ｜ [总目录](../INDEX.md) ｜ [Day122 →](../Day122/README.md)
