# Day 200 · pytest：fixture、参数化与 mock

> 第 29 周 · 类型系统与工程化 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-07-08（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会用 pytest 写测试：用 fixture 准备依赖，用 parametrize 一次覆盖多组输入，用 Mock 替换掉大模型这类外部调用

**为什么值得学**：Agent 代码依赖大模型、工具、数据库，不会 mock 就没法写稳定的测试；YokeAgent 每个里程碑的验收都要求 pytest 覆盖，面试也常问"怎么测依赖 LLM 的代码"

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
- `node study-days/day.js 200`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 200 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 200 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 200 天：pytest：fixture、参数化与 mock」，阶段目标：会用 pytest 写测试：用 fixture 准备依赖，用 parametrize 一次覆盖多组输入，用 Mock 替换掉大模型这类外部调用。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. fixture 是什么？怎么做清理？
2. mock 了但没生效，最常见的原因？
3. 怎么测依赖大模型的代码？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| pytest | Python 事实标准的测试框架，对照 Vitest / Jest |
| assert | pytest 直接用 Python 的 assert，失败时自动展示左右两边的值，不用 expect().toBe() |
| fixture | 测试需要的"准备好的东西"（假客户端、临时目录、数据库连接），按参数名自动注入 |
| parametrize | 同一个测试跑多组数据，对照 `test.each` |
| Mock | 假对象，记录被怎么调用、返回你指定的值，对照 `vi.fn()` |
| monkeypatch | pytest 自带的 fixture，临时改环境变量、属性，测试结束自动还原，对照 `vi.stubEnv` |
| conftest.py | 放公共 fixture 的文件，同目录及子目录的测试都能直接用，不需要 import |

**结论**：pytest 的核心就三件事——**普通函数 + assert** 写断言，**fixture** 管依赖注入，**parametrize** 做数据驱动。外部依赖（LLM、HTTP）用 Mock 替掉，测试才能又快又稳定。

**1. 和 Vitest 对照**

| 做什么 | Vitest / Jest | pytest |
| --- | --- | --- |
| 测试文件 | `*.test.ts` | `test_*.py` 或 `*_test.py` |
| 断言 | `expect(a).toBe(1)` | `assert a == 1` |
| 断言抛异常 | `expect(fn).toThrow(/超时/)` | `with pytest.raises(TimeoutError, match="超时"):` |
| 准备 / 清理 | `beforeEach` / `afterEach` | fixture 里 `yield` 前准备、后清理 |
| 多组数据 | `test.each([...])` | `@pytest.mark.parametrize` |
| 假函数 | `vi.fn().mockReturnValue(x)` | `Mock(return_value=x)` |
| 模拟抛错 | `mockRejectedValue(err)` | `m.side_effect = err` |
| 断言调用 | `toHaveBeenCalledWith(x)` | `m.assert_called_once_with(x)` |

**2. fixture：按名字注入的依赖**

- 测试函数的参数名就是 fixture 名，pytest 自动创建并传进来。示例里 `agent` fixture 又依赖 `fake_llm`，形成依赖链，同一个测试里拿到的是**同一个** fake_llm 实例，所以能在测试里改它的 `side_effect`。
- 作用域 `scope`：默认 `"function"`，每个测试都重新创建，互不污染；`"module"` / `"session"` 适合启动慢的东西（测试数据库）。
- 需要清理时用 yield：

```
@pytest.fixture
def db():
    conn = connect(":memory:")   # 准备
    yield conn                   # 交给测试用
    conn.close()                 # 测试结束后清理，失败也会执行
```

内置 fixture 常用的有：`tmp_path`（临时目录）、`monkeypatch`（改环境变量 / 属性）、`capsys`（抓 print 输出）。

**3. parametrize**：一组数据生成一个独立用例，id 会显示在结果里，例如 `test_parse_budget_ok[$2-2.0]`。两个 parametrize 叠加是笛卡尔积（2 × 3 = 6 个用例）。边界值、非法值都放进去，比写 6 个函数清楚。

**4. Mock 的两个关键点**

- **return_value / side_effect**：side_effect 可以是异常（模拟超时）、列表（每次调用返回下一个，适合模拟"第一次失败第二次成功"的重试）、函数。
- **patch 要打在"使用的地方"**：`service.py` 里写了 `from llm import chat`，要 patch `"service.chat"` 而不是 `"llm.chat"`，因为 import 时名字已经复制到 service 模块里了。这是最常见的"mock 了但没生效"的原因。
- 能用依赖注入就别 patch：像示例一样把 llm 作为参数传进 Agent，测试直接传 Mock，最干净。

```
from unittest.mock import patch

def test_summary():
    with patch("yoke.service.chat", return_value="摘要") as m:   # 打在使用的模块上
        assert summarize("长文本") == "摘要"
        m.assert_called_once()
```

**5. 常用命令**：`pytest -q`（简洁）、`pytest -k budget`（按名字筛选）、`pytest -x`（第一个失败就停）、`pytest --lf`（只跑上次失败的）、`pytest -s`（显示 print）。示例脚本为了在网页里输出稳定，用插件收集结果自己打印，平时直接跑 `uv run pytest` 即可。

**测异步代码**：第 30 周写的 async 函数，可以装 `pytest-asyncio` 用 `@pytest.mark.asyncio`，也可以在普通测试里 `asyncio.run(...)`，第 209 天项目日会用到。

**在 YokeAgent 里**：conftest.py 放 `fake_llm`、`tmp_workspace` 等公共 fixture；Agent Loop 的停止条件、工具参数校验都用 parametrize 覆盖；真实大模型调用只在少量标记为 `@pytest.mark.integration` 的测试里跑。

**面试这样答：**我用 pytest 写测试，断言直接用 assert，失败时会展示具体值。依赖通过 fixture 注入，fixture 可以互相依赖，用 yield 做清理，按需设置作用域；多组输入用 parametrize，每组是独立用例。依赖大模型的代码，我优先通过依赖注入传入 Mock，用 return_value 和 side_effect 模拟正常返回、超时和重试，必须 patch 时打在使用方的模块路径上。这样单元测试不依赖网络、结果稳定，真实模型调用单独放到集成测试里。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day18_pytest.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 200        # 打开这一天
node study-days/day.js 200 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with pytest==9.2.0 python day18_pytest.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 12 | `class Agent` |
| 13 | `def __init__()` |
| 16 | `def ask()` |
| 20 | `def parse_budget()` |
| 29 | `def fake_llm()` |
| 36 | `def agent()` |
| 40 | `def test_ask_strips_answer()` |
| 45 | `def test_llm_error_bubbles()` |
| 52 | `def test_parse_budget_ok()` |
| 57 | `def test_parse_budget_bad()` |
| 62 | `def test_monkeypatch_env()` |
| 70 | `class Collector` |
| 71 | `def pytest_runtest_logreport()` |

### 分段参考（共 15 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～6 行

```python
"""pytest：fixture、参数化与 mock。直接 python 运行，脚本内部调用 pytest.main。"""
import contextlib
import io
import os
import sys
from unittest.mock import Mock
```

#### 第 2 段 · 原文件第 8 行

```python
import pytest
```

#### 第 3 段 · 原文件第 11～14 行

```python
# ---------- 被测代码 ----------
class Agent:
    def __init__(self, llm: Mock) -> None:
        self.llm = llm
```

#### 第 4 段 · 原文件第 16～17 行

```python
    def ask(self, question: str) -> str:
        return self.llm.chat(question).strip()
```

#### 第 5 段 · 原文件第 20～24 行

```python
def parse_budget(text: str) -> float:  # "$2" -> 2.0
    value = float(text.removeprefix("$"))
    if value <= 0:
        raise ValueError("预算必须大于 0")
    return value
```

#### 第 6 段 · 原文件第 27～32 行

```python
# ---------- 测试 ----------
@pytest.fixture
def fake_llm() -> Mock:
    llm = Mock()  # 假的 LLM 客户端，对照 vi.fn() / jest.fn()
    llm.chat.return_value = "  42  "
    return llm
```

#### 第 7 段 · 原文件第 35～37 行

```python
@pytest.fixture
def agent(fake_llm: Mock) -> Agent:  # fixture 可以依赖另一个 fixture
    return Agent(fake_llm)
```

#### 第 8 段 · 原文件第 40～42 行

```python
def test_ask_strips_answer(agent: Agent, fake_llm: Mock) -> None:
    assert agent.ask("1+1?") == "42"
    fake_llm.chat.assert_called_once_with("1+1?")
```

#### 第 9 段 · 原文件第 45～48 行

```python
def test_llm_error_bubbles(agent: Agent, fake_llm: Mock) -> None:
    fake_llm.chat.side_effect = TimeoutError("上游超时")
    with pytest.raises(TimeoutError, match="超时"):
        agent.ask("hi")
```

#### 第 10 段 · 原文件第 51～53 行

```python
@pytest.mark.parametrize(("text", "expected"), [("1.5", 1.5), ("$2", 2.0), ("10", 10.0)])
def test_parse_budget_ok(text: str, expected: float) -> None:
    assert parse_budget(text) == expected
```

#### 第 11 段 · 原文件第 56～59 行

```python
@pytest.mark.parametrize("text", ["0", "-1", "abc"])
def test_parse_budget_bad(text: str) -> None:
    with pytest.raises(ValueError):
        parse_budget(text)
```

#### 第 12 段 · 原文件第 62～64 行

```python
def test_monkeypatch_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LLM_MODEL", "fake-model")  # 测试结束后自动还原
    assert os.environ["LLM_MODEL"] == "fake-model"
```

#### 第 13 段 · 原文件第 67～68 行

```python
if __name__ == "__main__":
    lines: list[str] = []
```

#### 第 14 段 · 原文件第 70～73 行

```python
    class Collector:  # 收集用例结果自己打印，避开 pytest 输出里的耗时
        def pytest_runtest_logreport(self, report: pytest.TestReport) -> None:
            if report.when == "call":
                lines.append(f"{report.outcome.upper()} {report.nodeid.split('::')[1]}")
```

#### 第 15 段 · 原文件第 75～79 行

```python
    with contextlib.redirect_stdout(io.StringIO()):
        code = pytest.main([__file__, "-q", "-p", "no:cacheprovider"], plugins=[Collector()])
    print("\n".join(lines))
    print(f"共 {len(lines)} 个用例，退出码 {int(code)}")
    sys.exit(int(code))
```

### 参考输出（你的程序最后应该打印出这些）

```text
PASSED test_ask_strips_answer
PASSED test_llm_error_bubbles
PASSED test_parse_budget_ok[1.5-1.5]
PASSED test_parse_budget_ok[$2-2.0]
PASSED test_parse_budget_ok[10-10.0]
PASSED test_parse_budget_bad[0]
PASSED test_parse_budget_bad[-1]
PASSED test_parse_budget_bad[abc]
PASSED test_monkeypatch_env
共 9 个用例，退出码 0
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
@pytest.mark.parametrize("a", [1, 2])
@pytest.mark.parametrize("b", ["x", "y", "z"])
def test_x(a, b): pass

# 一共生成几个用例？
```

- A. 2
- B. 5
- C. 6

<details><summary>答案与解析</summary>

**正确答案：C**。叠加的 parametrize 是笛卡尔积，2 × 3 = 6，实际运行结果 6 passed。

</details>

### 2. 看代码，猜输出

```python
from unittest.mock import Mock
llm = Mock()
llm.chat.return_value = "ok"
print(llm.chat("a", "b"), llm.chat.call_count)
```

- A. ok 1
- B. ok 2
- C. TypeError：参数个数不对

<details><summary>答案与解析</summary>

**正确答案：A**。Mock 接受任意参数，调用一次 call_count 为 1。想限制参数签名要用 create_autospec。

</details>

### 3. 看代码，猜输出

```python
# service.py
from llm import chat
def summarize(t): return chat(t)

# 测试里想 mock chat，patch 哪个路径？
```

- A. patch("llm.chat")
- B. patch("service.chat")
- C. 两个都行

<details><summary>答案与解析</summary>

**正确答案：B**。from import 把 chat 复制到了 service 模块的命名空间，要 patch 使用它的地方。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. fixture 是什么？怎么做清理？</summary>

按参数名自动注入的测试依赖，可以互相依赖；用 yield 分隔准备和清理，清理在测试失败时也会执行。

</details>

<details><summary>2. mock 了但没生效，最常见的原因？</summary>

patch 的路径打在了定义处而不是使用处；from x import f 之后要 patch "使用方模块.f"。

</details>

<details><summary>3. 怎么测依赖大模型的代码？</summary>

依赖注入传 Mock，用 return_value / side_effect 模拟正常、超时、重试；真实调用放到单独标记的集成测试。

</details>

## 动手任务

写 `test_day18.py` 测试第 199 天的 `ChatRequest`（或任意一个你写过的函数）：① 一个 fixture 返回合法的基础 dict；② 用 parametrize 覆盖 3 个合法、3 个非法输入，非法的断言 `errors()[0]["loc"]`；③ 写一个 `ask(llm, q)` 函数，用 Mock 的 `side_effect = [TimeoutError(), "ok"]` 测"失败一次后重试成功"。运行 `uv run --with pytest==9.2.0 --with pydantic==2.14.4 pytest -q`，交付全部通过的输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 pytest 的 fixture、parametrize 和 mock。我会贴一个依赖大模型客户端的函数和我写的测试，请你按大厂标准评审：有没有漏掉的边界用例、mock 打的位置对不对、测试之间会不会互相污染、断言是否太脆弱。只指出问题并提问引导我，不要直接写出测试代码。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 200 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day199](../Day199/README.md) ｜ [总目录](../INDEX.md) ｜ [Day201 →](../Day201/README.md)
