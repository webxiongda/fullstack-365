# Day 199 · Pydantic v2：校验与序列化

> 第 29 周 · 类型系统与工程化 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-07（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会用 Pydantic v2 定义模型、加字段约束和自定义校验，读懂 ValidationError，并完成 dict / JSON 之间的转换

**为什么值得学**：外部数据（请求体、配置文件、LLM 输出）进入系统的第一道门就是 Pydantic；FastAPI、OpenAI SDK、LangChain 全建在它上面，YokeAgent 的 Agent 配置和工具参数都用它

## 🧑‍🍼 保姆级带学（照着做就行）

> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：python，预计 1 小时。

### 开始前 1 分钟
- 终端输入 `uv --version`，没有就 `brew install uv`
- 第三方库由 `check` 按固定版本自动安装，不用手动 pip
- 在仓库根目录运行命令

### 手把手步骤
1. 5 分钟：读「先说结论」和今天的目标，合上资料用自己的话复述；说不清先看大图。
2. 10 分钟：读核心讲解，遇到名词查术语表，把不懂的 2 个问题写下来。
3. 25 分钟：打开 Day 文件夹，先猜代码输出并写下来，再按分段参考一行行敲；每 10 行运行一次。
4. 10 分钟：运行 check，和 expected.txt 逐行比对；不一致先看第一条差异。
5. 10 分钟：做 3 道自测题，错题写进 mistakes.md。
6. 10 分钟：完成动手任务，闭卷写 3 句总结：学了什么、哪里卡、明天先做什么。

### 复制即用命令
- `node study-days/day.js 199`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 199 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 199 answer`：卡住 20 分钟后再看参考代码

### 卡住了？常见报错
| 报错/现象 | 怎么排查 |
| --- | --- |
| `ModuleNotFoundError` | 用 `uv run` 或课程的 `check` 运行；不要用系统 python3 |
| `IndentationError` | 统一 4 个空格，不要 Tab 和空格混用 |
| `SyntaxError: invalid character` | 检查中文引号、全角空格、全角冒号 |
| `AttributeError` | 先 `print(type(x))` 看对象类型，再核对库版本和 API |

### 完成标准（今天算学会的证据）
- [ ] 能不看资料说出今天的目标
- [ ] 代码/任务完成并留下证据
- [ ] 3 道自测题至少对 2 道，错题已记录
- [ ] 能用自己的话向同事讲 1 分钟
- [ ] 闭卷 3 句总结写完

### 还是不会？复制这段话问 AI 教练
```text
我是 8 年前端，正在学「第 199 天：Pydantic v2：校验与序列化」，阶段目标：会用 Pydantic v2 定义模型、加字段约束和自定义校验，读懂 ValidationError，并完成 dict / JSON 之间的转换。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Pydantic 和 zod 最大的行为差异？
2. field_validator 和 model_validator 的区别？
3. ValidationError 怎么用在接口和测试里？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| BaseModel | Pydantic 的模型基类，继承它写字段和类型，实例化时自动校验 |
| Field | 给字段加约束和元数据：`Field(ge=1, le=50, alias="budgetUsd")` |
| ValidationError | 校验失败抛出的异常，`.errors()` 返回每个错误的字段路径 loc、类型 type、提示 msg |
| lax / strict 模式 | lax（默认）会把 "8" 转成 8；strict 不做转换，类型不对直接报错 |
| 序列化 | 模型转 dict / JSON：`model_dump()`、`model_dump_json()` |
| alias 别名 | 外部字段名和内部不同，比如前端传 budgetUsd，Python 里叫 budget_usd |
| JSON Schema | 描述 JSON 结构的标准格式，大模型的工具调用参数就用它描述 |

**结论**：Pydantic 用类型注解定义数据形状，**在运行时校验并转换**外部输入，失败时一次性告诉你所有字段哪里错了。前端类比：它就是 Python 版的 **zod**，`Model.model_validate(data)` ≈ `schema.parse(data)`，但默认会做宽松的类型转换。

**1. 和 zod 对照**

| 做什么 | zod | Pydantic v2 |
| --- | --- | --- |
| 定义 | `z.object({ n: z.number().int().min(1) })` | `class M(BaseModel): n: int = Field(ge=1)` |
| 校验 | `schema.parse(data)` / `safeParse` | `M.model_validate(data)`，失败抛 ValidationError |
| 校验 JSON 字符串 | `schema.parse(JSON.parse(s))` | `M.model_validate_json(s)`（更快） |
| 禁止多余字段 | `.strict()` | `model_config = ConfigDict(extra="forbid")` |
| 自定义规则 | `.refine()` / `.superRefine()` | `@field_validator` / `@model_validator` |
| 推导类型 | `z.infer<typeof schema>` | 类本身就是类型 |
| 导出 JSON Schema | 需要 zod-to-json-schema | `M.model_json_schema()` 内置 |

**2. 默认是 lax 模式：会帮你转换类型**

- `"8"` → `8`，`3.0` → `3`，但 `"3.5"` 转 int 会失败（`int_parsing`）。zod 默认不转换，`z.coerce` 才转。
- 需要严格时：`ConfigDict(strict=True)` 或字段级 `Field(strict=True)`，示例里 `StrictStep(index="1")` 报 `int_type`。
- 多余字段默认**静默忽略**（`extra="ignore"`）。配置文件建议 `forbid`，用户把 `max_step` 拼错时能立刻发现。

**3. 三层校验**

- **类型 + Field 约束**：`ge / gt / le / lt`（数字范围）、`min_length / max_length`、`pattern`（正则）、`Literal[...]`（枚举）。
- **@field_validator("name")**：单字段的自定义规则，可以顺便清洗数据（示例里 strip 空格），返回值就是最终值。`mode="before"` 在类型转换前执行。
- **@model_validator(mode="after")**：跨字段规则，比如"工具名不能重复""带危险工具时步数不能超过 20"。抛 `ValueError` 会被包装成 ValidationError，msg 前面带 `Value error,`。

**4. 读懂 ValidationError**：示例一次性收集了 5 个错误，每个错误都有 `loc`（字段路径，嵌套用元组，例如 `('tools', 0, 'name')`）和 `type`（稳定的错误类型，如 `less_than_equal`）。**写测试和给前端返回错误时用 loc + type，不要比对 msg 文案**，文案会随版本变。

**5. 序列化**

- `model_dump()` → dict；`model_dump(mode="json")` → 只含 JSON 能表示的类型（datetime 变字符串）。
- `model_dump_json(by_alias=True, exclude_defaults=True)`：按别名输出、去掉默认值，适合存库或回传前端。
- 可变默认值不用担心：`tags: list[str] = []` 每个实例会拿到自己的一份（和函数默认参数陷阱不同），但写 `Field(default_factory=list)` 意图更清楚。

**6. v1 → v2 改名表**（网上旧代码很多是 v1）

| v1 | v2 |
| --- | --- |
| `.dict()` / `.json()` | `.model_dump()` / `.model_dump_json()` |
| `parse_obj` / `parse_raw` | `model_validate` / `model_validate_json` |
| `@validator` / `@root_validator` | `@field_validator` / `@model_validator` |
| `class Config:` | `model_config = ConfigDict(...)` |

v2 的校验核心 pydantic-core 用 Rust 写，比 v1 快很多，这也是 FastAPI 性能好的原因之一。

**在 YokeAgent 里**：Agent 配置（第 202 天项目日）、接口请求体（第 31 周）、工具参数（第 18 周用 `model_json_schema()` 生成给大模型的工具描述）、LLM 结构化输出的校验和失败重试，全是 Pydantic。

**面试这样答：**Pydantic 用类型注解声明数据结构，在运行时做校验和类型转换，相当于 Python 的 zod。v2 核心用 Rust 实现，默认 lax 模式会把 "8" 转成 8，需要严格时开 strict；多余字段默认忽略，配置类我会设 extra="forbid"。单字段规则用 field_validator，跨字段规则用 model_validator；失败时 ValidationError 一次性给出所有错误，每个错误有 loc 和 type，接口返回和测试断言都基于这两个字段。它还能直接导出 JSON Schema，我在工具调用里用它生成参数描述。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day17_pydantic.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 199        # 打开这一天
node study-days/day.js 199 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with pydantic==2.14.4 python day17_pydantic.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `class ToolSpec` |
| 12 | `class AgentConfig` |
| 23 | `def strip_name()` |
| 30 | `def check_tools()` |
| 37 | `# 1.` |
| 45 | `# 2.` |
| 55 | `# 3.` |
| 62 | `# 4.` |
| 63 | `class StrictStep` |
| 73 | `# 5.` |

### 分段参考（共 13 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
"""Pydantic v2：在边界上校验 + 序列化（对照 zod 的 parse / safeParse）。"""
from typing import Literal
```

#### 第 2 段 · 原文件第 4 行

```python
from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator, model_validator
```

#### 第 3 段 · 原文件第 7～9 行

```python
class ToolSpec(BaseModel):
    name: str = Field(min_length=1, pattern=r"^[a-z_]+$")
    timeout_s: float = Field(default=10.0, gt=0, le=60)
```

#### 第 4 段 · 原文件第 12～13 行

```python
class AgentConfig(BaseModel):
    model_config = ConfigDict(extra="forbid")  # 多传字段直接报错，对照 zod 的 .strict()
```

#### 第 5 段 · 原文件第 15～19 行

```python
    name: str
    model: Literal["deepseek-chat", "qwen-max"] = "deepseek-chat"
    max_steps: int = Field(default=10, ge=1, le=50)
    budget_usd: float = Field(default=1.0, gt=0, alias="budgetUsd")  # 前端传驼峰
    tools: list[ToolSpec] = []
```

#### 第 6 段 · 原文件第 21～27 行

```python
    @field_validator("name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("名字不能为空")
        return v
```

#### 第 7 段 · 原文件第 29～34 行

```python
    @model_validator(mode="after")
    def check_tools(self) -> "AgentConfig":
        names = [t.name for t in self.tools]
        if len(names) != len(set(names)):
            raise ValueError("工具名重复")
        return self
```

#### 第 8 段 · 原文件第 37～43 行

```python
# 1. 合法输入：字符串 "8" 会被宽松转换成 int（lax 模式）
cfg = AgentConfig.model_validate(
    {"name": "  coder ", "max_steps": "8", "budgetUsd": 0.5, "tools": [{"name": "search"}]}
)
print(repr(cfg.name), cfg.max_steps, type(cfg.max_steps).__name__)
print(cfg.model_dump())
print(cfg.model_dump_json(by_alias=True, exclude_defaults=True))
```

#### 第 9 段 · 原文件第 45～53 行

```python
# 2. 非法输入：一次性收集所有错误，每个错误带字段路径
try:
    AgentConfig.model_validate(
        {"name": "x", "model": "gpt-9", "max_steps": 100, "tools": [{"name": "Bad Name", "timeout_s": 0}], "foo": 1}
    )
except ValidationError as e:
    print(e.error_count(), "个错误")
    for err in e.errors():
        print(" ", ".".join(str(p) for p in err["loc"]), "|", err["type"])
```

#### 第 10 段 · 原文件第 55～59 行

```python
# 3. model_validator：跨字段规则
try:
    AgentConfig(name="a", budgetUsd=1, tools=[ToolSpec(name="s"), ToolSpec(name="s")])
except ValidationError as e:
    print(e.errors()[0]["msg"])
```

#### 第 11 段 · 原文件第 62～65 行

```python
# 4. strict 模式：不做类型转换（对照 zod 默认就是 strict）
class StrictStep(BaseModel):
    model_config = ConfigDict(strict=True)
    index: int
```

#### 第 12 段 · 原文件第 68～71 行

```python
try:
    StrictStep(index="1")  # type: ignore[arg-type]
except ValidationError as e:
    print(e.errors()[0]["type"])
```

#### 第 13 段 · 原文件第 73～75 行

```python
# 5. 自动生成 JSON Schema：后面做工具调用直接用
schema = ToolSpec.model_json_schema()
print(schema["required"], schema["properties"]["timeout_s"])
```

### 参考输出（你的程序最后应该打印出这些）

```text
'coder' 8 int
{'name': 'coder', 'model': 'deepseek-chat', 'max_steps': 8, 'budget_usd': 0.5, 'tools': [{'name': 'search', 'timeout_s': 10.0}]}
{"name":"coder","max_steps":8,"budgetUsd":0.5,"tools":[{"name":"search"}]}
5 个错误
  model | literal_error
  max_steps | less_than_equal
  tools.0.name | string_pattern_mismatch
  tools.0.timeout_s | greater_than
  foo | extra_forbidden
Value error, 工具名重复
int_type
['name'] {'default': 10.0, 'exclusiveMinimum': 0, 'maximum': 60, 'title': 'Timeout S', 'type': 'number'}
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
class M(BaseModel):
    n: int

print(M(n="3").n + 1)
```

- A. "31"
- B. 4
- C. ValidationError

<details><summary>答案与解析</summary>

**正确答案：B**。默认 lax 模式，"3" 被转成 int 3。

</details>

### 2. 看代码，猜输出

```python
class M(BaseModel):
    n: int

M(n="3.5")  # 结果？
```

- A. n = 3
- B. n = 3.5
- C. ValidationError，type 是 int_parsing

<details><summary>答案与解析</summary>

**正确答案：C**。"3.5" 不能无损转成 int，实际 errors()[0]["type"] 是 int_parsing。

</details>

### 3. 看代码，猜输出

```python
class M(BaseModel):
    n: int
    tags: list[str] = []

a = M(n=1); b = M(n=2)
a.tags.append("x")
print(b.tags)
```

- A. ['x']
- B. []
- C. AttributeError

<details><summary>答案与解析</summary>

**正确答案：B**。Pydantic 会为每个实例复制默认值，不会共享，和函数默认参数陷阱不同。

</details>

### 4. 看代码，猜输出

```python
class M(BaseModel):
    n: int
    tags: list[str] = []

print(M(n=1, extra=2).model_dump())
```

- A. {'n': 1, 'tags': [], 'extra': 2}
- B. {'n': 1, 'tags': []}
- C. ValidationError

<details><summary>答案与解析</summary>

**正确答案：B**。默认 extra="ignore"，多余字段被静默丢弃。想报错要设 ConfigDict(extra="forbid")。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Pydantic 和 zod 最大的行为差异？</summary>

Pydantic 默认 lax 模式会做类型转换（"8"→8），多余字段默认忽略；zod 默认不转换。要严格就开 strict / extra="forbid"。

</details>

<details><summary>2. field_validator 和 model_validator 的区别？</summary>

field_validator 管单个字段，可以清洗返回新值；model_validator(mode="after") 拿到整个模型，做跨字段规则。

</details>

<details><summary>3. ValidationError 怎么用在接口和测试里？</summary>

用 errors() 里的 loc（字段路径）和 type（错误类型），不要比对 msg 文案。

</details>

## 动手任务

写 `day17.py`：定义 `ChatRequest` 模型——`messages`（至少 1 条，每条 role 只能是 system / user / assistant）、`temperature`（0～2，默认 0.7）、`max_tokens`（可选，1～8192）、前端传 `maxTokens` 驼峰。准备 1 个合法、4 个非法的 dict，循环校验并打印每个错误的 loc 和 type。运行：`uv run --with pydantic==2.14.4 python day17.py`。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Pydantic v2。请你给我 3 段"外部输入数据"（一段前端请求、一段 YAML 配置、一段 LLM 返回的 JSON），让我分别设计 Pydantic 模型。我写完后你检查：约束是否完整、该不该用 strict / extra="forbid"、跨字段规则放对位置没有。只指出问题和原因，不要直接给完整答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 199 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day198](../Day198/README.md) ｜ [总目录](../INDEX.md) ｜ [Day200 →](../Day200/README.md)
