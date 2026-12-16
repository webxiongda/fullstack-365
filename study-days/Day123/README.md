# Day 123 · Pydantic 生成 Schema 与校验重试

> 第 18 周 · 结构化输出与工具调用 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-22（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 Pydantic 模型一份定义同时生成工具 Schema 和做校验，并写出"校验失败 → 把错误交回模型 → 重试，有次数上限"的循环

**为什么值得学**：手写 JSON Schema 容易和代码对不上；用 Pydantic 一处定义、两处使用是 Python AI 应用的标准做法。校验失败重试是 M18 的验收标准，也是面试问"怎么保证输出可用"时的完整答案

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Pydantic 在 LLM 应用里怎么用？
2. 校验失败重试怎么设计？
3. 哪些"修复"可以替模型做？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| model_json_schema() | Pydantic 把模型类转成 JSON Schema 的方法 |
| Field(description=...) | 字段说明，会进 Schema，也就是**写给模型看的提示** |
| Literal | 只能取这几个值，生成 Schema 时变成 enum |
| extra="forbid" | 不允许多余字段，生成 `additionalProperties: false` |
| model_validate_json | 一步完成"解析 JSON 字符串 + 校验"，比 json.loads 再校验更快 |
| 校验失败重试 | 把 ValidationError 的字段和原因交回模型，让它改正后再输出 |

**结论**：**Pydantic 模型是唯一的真相来源**：用它生成 Schema 发给模型（工具参数或 Structured Output），再用它校验模型的回复。校验失败时，把错误位置和类型作为一条 user 消息交回模型，**最多重试 2～3 次**，超过就走兜底逻辑。前端类比：zod 定义一次，`zod-to-json-schema` 生成 Schema，`safeParse` 做校验。

**1. 一个模型，生成 Schema**

```
class Triage(BaseModel):
    """工单分诊结果"""                        # docstring → Schema 的 description
    model_config = ConfigDict(extra="forbid")  # → additionalProperties: false
    label: Literal["bug", "feature", "question"]          # → enum
    priority: int = Field(ge=1, le=5, description="1 最低，5 最高")  # → minimum / maximum
    summary: str = Field(max_length=30)                    # → maxLength
```

- 今天代码的输出里能看到 Pydantic 生成的完整 Schema：**没有默认值的字段自动进 required**，所以 strict 模式要求"所有字段必填"时，不要随手给字段默认值；可选字段写成 `str | None` 且不给默认值。
- 嵌套模型会生成 `$defs` 和 `$ref`，主流厂商都支持，个别厂商需要展开。
- openai SDK 自带辅助：`openai.pydantic_function_tool(Triage)` 直接生成带 `strict: True` 的工具定义；`client.chat.completions.parse(response_format=Triage)` 直接返回解析好的对象（以 openai 3.66.0 为准）。理解了手写版，用这些辅助才不会踩坑。

**2. 校验失败重试循环（今天的代码）**

| 次数 | 模型输出 | 错误回传 |
| --- | --- | --- |
| 1 | 用 Markdown 代码块包着的 JSON | `(root): json_invalid` |
| 2 | label 写成 Bug、priority 为 9、多了 confidence | `label: literal_error; priority: less_than_equal; confidence: extra_forbidden` |
| 3 | 完全正确 | 通过，返回 Triage 对象 |

- **把模型的错误输出也放回历史**（assistant 消息），再加一条 user 消息说明错在哪，模型才知道"改哪一份"。
- **错误要精简**：只给字段路径和错误类型，必要时加一句合法值说明；不要把整段 Pydantic 报错原文塞回去，浪费 token 还容易带偏。
- **次数上限**：一般 2～3 次。超过后记录日志（原始输出 + 错误），返回兜底结果或明确的失败，不要无限重试烧钱。
- 重试也会消耗 token，统计"重试率"能发现 prompt 或 Schema 设计问题：某个字段总是错，说明它的 description 没写清。

**3. 能不能"宽容解析"**

第 1 次的代码块包裹，可以在解析前先剥掉 ```` ```json ```` 外壳，省一次重试。这类**确定无害的清洗**可以做；但不要做"猜测式修复"（比如把 9 改成 5），那等于替模型做决定，数据会悄悄出错。前端类比：表单 trim 空格可以，自动把非法手机号改成合法的不行。

**4. 工具参数也是同一套**

工具的 parameters 用 `XxxArgs.model_json_schema()` 生成，执行前用 `XxxArgs.model_validate_json(call.function.arguments)` 校验，失败就把错误作为 tool 消息回传（第 122 天），这正是 M18 要做的。社区的 Instructor 库把这套循环封装好了，原理就是今天这几十行。

**在 YokeAgent 里**：每个工具一个 Args 模型，Tool Registry 注册时自动生成 Schema；Agent 的最终输出也有 Pydantic 模型，校验失败的重试次数记进 Step 的元数据。

**面试这样答：**我用 Pydantic 模型作为唯一的定义：model_json_schema 生成工具参数或 Structured Output 的 Schema，Literal 变 enum，extra forbid 变 additionalProperties false，Field 的 description 就是写给模型的提示；收到回复后用 model_validate_json 一步解析加校验。失败时把模型的原输出作为 assistant 消息放回历史，再追加一条 user 消息，只列字段路径和错误类型让它修正，最多重试两到三次，超过就记日志走兜底。可以做剥代码块这类无害清洗，但不替模型猜值。重试率作为指标监控，哪个字段老错就改它的描述。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day67_pydantic_retry.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 123        # 打开这一天
node study-days/day.js 123 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with pydantic==2.14.4 python day67_pydantic_retry.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 8 | `class Triage` |
| 30 | `def fake_llm()` |
| 34 | `def feedback()` |
| 39 | `def triage()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# Pydantic 生成 JSON Schema 给模型 + 校验失败把错误回传给模型重试
import json
from typing import Literal
```

#### 第 2 段 · 原文件第 5 行

```python
from pydantic import BaseModel, ConfigDict, Field, ValidationError
```

#### 第 3 段 · 原文件第 8～13 行

```python
class Triage(BaseModel):
    """工单分诊结果"""
    model_config = ConfigDict(extra="forbid")  # 生成 additionalProperties: false，strict 模式要求
    label: Literal["bug", "feature", "question"]
    priority: int = Field(ge=1, le=5, description="1 最低，5 最高")
    summary: str = Field(max_length=30)
```

#### 第 4 段 · 原文件第 16～20 行

```python
schema = Triage.model_json_schema()
print("生成的 Schema:", json.dumps(schema, ensure_ascii=False))
tool = {"type": "function", "function": {"name": "submit_triage", "description": schema["description"],
                                         "parameters": schema, "strict": True}}
print("tool 参数里的必填字段:", tool["function"]["parameters"]["required"])
```

#### 第 5 段 · 原文件第 22～27 行

````python
# 假模型：前两次输出有问题，看到错误反馈后第三次改对
SCRIPT = iter([
    '```json\n{"label": "bug", "priority": 3, "summary": "登录 500"}\n```',
    '{"label": "Bug", "priority": 9, "summary": "登录报 500", "confidence": 0.9}',
    '{"label": "bug", "priority": 4, "summary": "登录接口报 500"}',
])
````

#### 第 6 段 · 原文件第 30～31 行

```python
def fake_llm(messages: list[dict]) -> str:
    return next(SCRIPT)
```

#### 第 7 段 · 原文件第 34～36 行

```python
def feedback(e: ValidationError) -> str:
    # 只把字段路径、错误类型和简短说明交回去，模型据此修正
    return "; ".join(f"{'.'.join(map(str, x['loc'])) or '(root)'}: {x['type']}" for x in e.errors())
```

#### 第 8 段 · 原文件第 39～52 行

```python
def triage(ticket: str, max_attempts: int = 3) -> Triage | None:
    messages = [{"role": "system", "content": "只输出符合 Schema 的 JSON"}, {"role": "user", "content": ticket}]
    for attempt in range(1, max_attempts + 1):
        reply = fake_llm(messages)
        try:
            result = Triage.model_validate_json(reply)  # 解析 + 校验一步完成
            print(f"第 {attempt} 次: 通过 -> {result.model_dump()}")
            return result
        except ValidationError as e:
            fb = feedback(e)
            print(f"第 {attempt} 次: 失败 {e.error_count()} 处 -> {fb}")
            messages += [{"role": "assistant", "content": reply},
                         {"role": "user", "content": f"上次输出不合法：{fb}。请只输出修正后的 JSON。"}]
    return None  # 超过次数：记录日志并走兜底，不要无限重试
```

#### 第 9 段 · 原文件第 55～56 行

```python
result = triage("登录接口一直报 500")
print("最终 priority:", result.priority if result else "失败")
```

### 参考输出（你的程序最后应该打印出这些）

```text
生成的 Schema: {"additionalProperties": false, "description": "工单分诊结果", "properties": {"label": {"enum": ["bug", "feature", "question"], "title": "Label", "type": "string"}, "priority": {"description": "1 最低，5 最高", "maximum": 5, "minimum": 1, "title": "Priority", "type": "integer"}, "summary": {"maxLength": 30, "title": "Summary", "type": "string"}}, "required": ["label", "priority", "summary"], "title": "Triage", "type": "object"}
tool 参数里的必填字段: ['label', 'priority', 'summary']
第 1 次: 失败 1 处 -> (root): json_invalid
第 2 次: 失败 3 处 -> label: literal_error; priority: less_than_equal; confidence: extra_forbidden
第 3 次: 通过 -> {'label': 'bug', 'priority': 4, 'summary': '登录接口报 500'}
最终 priority: 4
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 第 2 次回复：{"label": "Bug", "priority": 9, "summary": "登录报 500", "confidence": 0.9}
print(e.error_count())
```

- A. 1
- B. 2
- C. 3

<details><summary>答案与解析</summary>

**正确答案：C**。label 不在 Literal 里、priority 超过 5、confidence 是禁止的多余字段，一共 3 处。

</details>

### 2. 先作答

Triage.model_validate_json('```json\n{...}\n```')   # 错误类型是？

- A. literal_error
- B. json_invalid
- C. missing

<details><summary>答案与解析</summary>

**正确答案：B**。代码块外壳让整个字符串不是合法 JSON，错误在根位置，类型是 json_invalid。

</details>

### 3. 看代码，猜输出

```python
class A(BaseModel):
    x: int
    y: int = 0
print(A.model_json_schema()["required"])
```

- A. ['x', 'y']
- B. ['x']
- C. []

<details><summary>答案与解析</summary>

**正确答案：B**。有默认值的字段不进 required；strict 模式要求全部必填时要注意这一点。

</details>

### 4. 先作答

校验失败重试时，下一轮 messages 应该追加什么？

- A. 只追加一条"请重试"
- B. 模型的错误输出（assistant）+ 一条说明字段和错误类型的 user 消息
- C. 完整的 Python 堆栈

<details><summary>答案与解析</summary>

**正确答案：B**。模型要知道改哪一份、错在哪；堆栈浪费 token 且可能泄露内部信息。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Pydantic 在 LLM 应用里怎么用？</summary>

一处定义：model_json_schema 生成工具 / 输出 Schema，model_validate_json 校验回复；description 就是给模型的提示。

</details>

<details><summary>2. 校验失败重试怎么设计？</summary>

原输出放回 assistant，追加 user 消息列字段路径和错误类型；上限 2～3 次，超过记日志走兜底；监控重试率。

</details>

<details><summary>3. 哪些"修复"可以替模型做？</summary>

只做确定无害的清洗（剥代码块、去首尾空白）；不猜测修改字段值。

</details>

## 动手任务

在今天代码基础上：① 给 `Triage` 加一个嵌套字段 `assignee: Assignee | None`（Assignee 有 team 和 user_id），打印新 Schema 里的 `$defs`；② 加一个 `clean()` 函数，在校验前剥掉 Markdown 代码块，确认第 1 次就能通过；③ 把 SCRIPT 改成 3 次都失败，确认函数返回 None 并打印"已达上限"。交付：代码 + 运行输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我用 Pydantic 生成 Schema 并实现了校验失败重试（粘贴代码）。请你扮演面试官：先问我 Pydantic 生成的 Schema 和 strict 模式有哪些冲突点，再问重试时错误信息该怎么组织、上限怎么定、失败后怎么兜底、怎么用数据发现 Schema 设计问题。一次一个问题，答完只点评不给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 123 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day122](../Day122/README.md) ｜ [总目录](../INDEX.md) ｜ [Day124 →](../Day124/README.md)
