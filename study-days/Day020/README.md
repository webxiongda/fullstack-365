# Day 020 · 项目 M3：配置校验：Agent 配置 Schema

> 第 3 周 · 类型系统与工程化 ｜ 阶段 P1 · Python 后端基本盘
> 日期：2027-01-02（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M3：用 Pydantic 定义 YokeAgent 的 Agent 配置 Schema，非法配置给出能定位到字段的报错，并用 pytest 参数化覆盖

**为什么值得学**：配置是 Agent 平台的入口，错误配置必须在加载时就被拦下；同一个模型后面还要导出 JSON Schema 给前端表单和工具调用用，面试时能讲"边界校验"这条设计

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M3 的配置校验做了哪几层？
2. 为什么配置要在加载时就校验？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**，在 YokeAgent 仓库里完成里程碑 **M3：配置校验**。技术栈：Pydantic v2 + pytest。验收标准有 4 条：**最大步数、预算有范围校验**；**非法配置的报错能指出具体字段**；**pytest 参数化覆盖至少 6 种合法 / 非法配置**；**mypy 或 pyright 检查无错误**。

**第 1 步：加依赖和目录（15 分钟）**

```
uv add pydantic==2.14.4
uv add --dev pytest==9.2.0 mypy ruff
# 目录
src/yoke/config.py        # AgentConfig、ToolRef、load_agent_config
tests/test_config.py      # 参数化测试
examples/coder.json       # 一份合法配置样例
```

坑：忘了 `--dev` 会把测试工具装进生产依赖；改完记得提交 `uv.lock`。

**第 2 步：定义模型（40 分钟）**。字段：`name`（1～40 字）、`model`（`Literal` 列出支持的模型）、`max_steps`（1～50）、`budget_usd`（大于 0，最多 20）、`tools`（ToolRef 列表，名字用正则限制，`level` 分 read / write / danger）。

- `extra="forbid"`：用户写错字段名（`max_step`）时直接报错，不会被静默忽略。
- `frozen=True`：配置加载后不能被代码随手改，运行中想改配置要重新加载。
- 列表用 `tuple[ToolRef, ...]`，配合 frozen 做到真正只读。

**第 3 步：跨字段规则（20 分钟）**。用 `@model_validator(mode="after")` 写业务规则，例如"带 danger 工具时 max_steps 不能超过 20""工具名不能重复"。规则里只抛 `ValueError`，Pydantic 会包装成 ValidationError，`loc` 是空元组（示例里显示成 ``）。

**第 4 步：加载入口和人话报错（30 分钟）**

```
def load_agent_config(path: Path) -> AgentConfig:
    try:
        return AgentConfig.model_validate_json(path.read_text(encoding="utf-8"))
    except ValidationError as e:
        lines = [f"{'.'.join(map(str, x['loc'])) or '<root>'}: {x['msg']}" for x in e.errors()]
        raise ConfigError(f"{path} 配置有 {e.error_count()} 处错误：\n" + "\n".join(lines)) from e
```

关键点：给人看的报错用 `msg`，给程序和测试判断用 `loc + type`。用 `raise ... from e` 保留原始异常链。

**第 5 步：参数化测试（40 分钟）**。参考下面的示例代码：一个 `CASES` 列表包含 2 个合法 + 6 个非法配置，每个非法配置只改一个字段，期望值写成 `"字段路径: 错误类型"`。再加一个测试证明 frozen 生效。用 `{**BASE, "max_steps": 0}` 从基础配置派生，每个用例只表达一个意图。

**第 6 步：类型检查（20 分钟）**。pyproject.toml 里开 strict 并启用 Pydantic 的 mypy 插件，它能让 mypy 理解模型的构造参数：

```
[tool.mypy]
python_version = "3.12"
strict = true
plugins = ["pydantic.mypy"]
```

运行 `uv run mypy src tests` 到 Success。常见报错：测试函数没写 `-> None`、`dict` 没写成 `dict[str, Any]`。

**第 7 步：导出 JSON Schema（15 分钟）**。加一个命令 `yoke schema` 输出 `AgentConfig.model_json_schema()` 到 `schemas/agent_config.json`。后面前端可以用它生成配置表单，第 10 周工具调用也用同样的方式生成参数描述。

**第 8 步：收尾（20 分钟）**。跑 `ruff check`、`ruff format`、`pytest -q`、`mypy` 全绿；README 加"Agent 配置说明"一节（每个字段的含义和范围）；提交并 push。

**面试这样讲**：配置是 Agent 平台的入口，我用 Pydantic 在边界上一次性校验，范围、枚举、跨字段规则都写在模型里，报错能定位到具体字段；配置对象设成不可变，运行中不会被意外修改；同一个模型直接导出 JSON Schema，前端表单和后面的工具调用都复用它。测试用参数化覆盖了合法和各类非法配置，断言基于错误类型而不是文案。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day20_agent_config.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 20        # 打开这一天
node study-days/day.js 20 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with pydantic==2.14.4 --with pytest==9.2.0 python day20_agent_config.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 13 | `class ToolRef` |
| 18 | `class AgentConfig` |
| 28 | `def danger_limits_steps()` |
| 35 | `def explain()` |
| 58 | `def test_agent_config()` |
| 62 | `def test_frozen()` |

### 分段参考（共 12 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～5 行

```python
"""M3：Agent 配置 Schema（Pydantic）+ 参数化测试（pytest），直接 python 运行。"""
import contextlib
import io
import sys
from typing import Any, Literal
```

#### 第 2 段 · 原文件第 7～8 行

```python
import pytest
from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator
```

#### 第 3 段 · 原文件第 10 行

```python
ModelName = Literal["deepseek-chat", "qwen-max", "glm-4"]
```

#### 第 4 段 · 原文件第 13～15 行

```python
class ToolRef(BaseModel):
    name: str = Field(pattern=r"^[a-z][a-z0-9_]{0,31}$")
    level: Literal["read", "write", "danger"] = "read"
```

#### 第 5 段 · 原文件第 18～19 行

```python
class AgentConfig(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)  # 配置加载后不可改
```

#### 第 6 段 · 原文件第 21～25 行

```python
    name: str = Field(min_length=1, max_length=40)
    model: ModelName
    max_steps: int = Field(default=10, ge=1, le=50)
    budget_usd: float = Field(default=1.0, gt=0, le=20)
    tools: tuple[ToolRef, ...] = ()
```

#### 第 7 段 · 原文件第 27～32 行

```python
    @model_validator(mode="after")
    def danger_limits_steps(self) -> "AgentConfig":
        # 业务规则：带危险工具的 Agent，最大步数不能超过 20
        if any(t.level == "danger" for t in self.tools) and self.max_steps > 20:
            raise ValueError("带 danger 工具时 max_steps 不能超过 20")
        return self
```

#### 第 8 段 · 原文件第 35～41 行

```python
def explain(data: dict[str, Any]) -> str:
    """把校验结果变成一行人能看懂的话：ok 或 字段路径 + 原因。"""
    try:
        cfg = AgentConfig.model_validate(data)
        return f"ok {cfg.name} steps={cfg.max_steps}"
    except ValidationError as e:
        return "; ".join(f"{'.'.join(map(str, x['loc'])) or '<root>'}: {x['type']}" for x in e.errors())
```

#### 第 9 段 · 原文件第 44～54 行

```python
BASE = {"name": "coder", "model": "deepseek-chat"}
CASES = [
    ({**BASE}, "ok coder steps=10"),
    ({**BASE, "max_steps": "30", "tools": [{"name": "search"}]}, "ok coder steps=30"),
    ({**BASE, "max_steps": 0}, "max_steps: greater_than_equal"),
    ({**BASE, "budget_usd": -1}, "budget_usd: greater_than"),
    ({**BASE, "model": "gpt-x"}, "model: literal_error"),
    ({**BASE, "tools": [{"name": "Rm-Rf"}]}, "tools.0.name: string_pattern_mismatch"),
    ({**BASE, "temperature": 0.7}, "temperature: extra_forbidden"),
    ({**BASE, "max_steps": 30, "tools": [{"name": "shell", "level": "danger"}]}, "<root>: value_error"),
]
```

#### 第 10 段 · 原文件第 57～59 行

```python
@pytest.mark.parametrize(("data", "expected"), CASES)
def test_agent_config(data: dict[str, Any], expected: str) -> None:
    assert explain(data) == expected
```

#### 第 11 段 · 原文件第 62～65 行

```python
def test_frozen() -> None:
    cfg = AgentConfig.model_validate(BASE)
    with pytest.raises(ValidationError):
        cfg.max_steps = 99  # type: ignore[misc]
```

#### 第 12 段 · 原文件第 68～74 行

```python
if __name__ == "__main__":
    for data, _ in CASES:
        print(explain(data))
    with contextlib.redirect_stdout(io.StringIO()) as buf:
        code = pytest.main([__file__, "-q", "-p", "no:cacheprovider"])
    print("pytest:", buf.getvalue().strip().splitlines()[-1].split(" in ")[0])
    sys.exit(int(code))
```

### 参考输出（你的程序最后应该打印出这些）

```text
ok coder steps=10
ok coder steps=30
max_steps: greater_than_equal
budget_usd: greater_than
model: literal_error
tools.0.name: string_pattern_mismatch
temperature: extra_forbidden
<root>: value_error
pytest: 9 passed
```

## 本周项目里程碑 M3

**配置校验：Agent 配置 Schema** ｜ 技术栈：Pydantic v2 + pytest

用 Pydantic 定义 Agent 配置（模型、工具、最大步数、预算），非法配置给出清晰报错

验收标准：

- [ ] 最大步数、预算有范围校验
- [ ] 非法配置的报错能指出具体字段
- [ ] pytest 参数化覆盖至少 6 种合法 / 非法配置
- [ ] mypy 或 pyright 检查无错误

**面试讲法**：配置是 Agent 平台的入口，Pydantic 在边界上校验，后面直接用它生成工具调用的 JSON Schema。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
model_config = ConfigDict(frozen=True)
cfg = AgentConfig.model_validate(BASE)
cfg.max_steps = 99  # 结果？
```

- A. 正常修改
- B. 抛 ValidationError
- C. 静默忽略

<details><summary>答案与解析</summary>

**正确答案：B**。frozen 模型赋值会抛 ValidationError（type 为 frozen_instance），示例里 test_frozen 就是测这个。

</details>

### 2. 看代码，猜输出

```python
@model_validator(mode="after") 里 raise ValueError("...")，
errors()[0]["loc"] 是什么？
```

- A. ("max_steps",)
- B. ()，空元组，表示整个模型
- C. ("__root__",)

<details><summary>答案与解析</summary>

**正确答案：B**。模型级错误没有具体字段，loc 是空元组，所以示例里用 "&lt;root&gt;" 兜底显示。

</details>

### 3. 先作答

为什么参数化测试的期望值用 "max_steps: greater_than_equal"，而不是完整的 msg？

- A. msg 太长
- B. type 是稳定的错误类型，msg 文案可能随版本变化
- C. msg 是英文

<details><summary>答案与解析</summary>

**正确答案：B**。loc + type 是给程序用的稳定标识，msg 是给人看的文案。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M3 的配置校验做了哪几层？</summary>

字段类型和范围（Field、Literal）→ extra="forbid" 防拼错 → model_validator 跨字段规则 → frozen 防止运行中被改。

</details>

<details><summary>2. 为什么配置要在加载时就校验？</summary>

错误越早暴露越便宜；Agent 跑到一半才发现预算字段是字符串，浪费了 token 还难排查。

</details>

## 动手任务

在 YokeAgent 仓库完成 M3：① `src/yoke/config.py` 定义 `AgentConfig` / `ToolRef` 和 `load_agent_config`；② `tests/test_config.py` 用 parametrize 覆盖至少 6 种合法 / 非法配置，再测 frozen；③ `uv run mypy src tests` 无错误；④ 导出 `schemas/agent_config.json`；⑤ README 写配置说明，push。最后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M3：用 Pydantic 写了 Agent 配置 Schema 和参数化测试（下面贴代码）。请你按大厂 Code Review 标准审查：字段约束是否完整、跨字段规则放的位置对不对、报错对用户是否友好、测试是否覆盖了边界值（0、上限、上限+1）、mypy 配置有没有问题。只指出问题、说明原因并追问我会怎么改，不要直接给改好的代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 20 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day019](../Day019/README.md) ｜ [总目录](../INDEX.md) ｜ [Day021 →](../Day021/README.md)
