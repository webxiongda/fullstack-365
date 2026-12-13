# Day 169 · OpenAI Agents SDK

> 第 25 周 · Agent SDK 与生态 ｜ 阶段 P3 · Agent 核心
> 日期：2027-05-31（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 OpenAI Agents SDK 写出带工具、Handoff、输入护栏的 Agent，并用自己实现的假 Model 跑通，说清它的 Runner 循环和你第 17 周手写的 Agent Loop 是同一个东西

**为什么值得学**：Agents SDK 是 OpenAI 官方的 Agent 框架，面试常问"用过哪些 Agent 框架、和自研比怎么样"；M25 要拿它和自研 Runtime、LangGraph 做对比实验，今天先把它的模型抽象和主循环摸清楚

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. OpenAI Agents SDK 的 Runner 循环是什么？
2. 怎么让 Agents SDK 不联网、可测试？
3. Handoff 在 SDK 里是怎么实现的？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Agent | 一份配置：名字、系统提示词 instructions、工具、可以转交给谁（handoffs）、用哪个模型 |
| Runner | 真正跑循环的东西：调模型 → 执行工具 / 转交 → 再调模型，直到拿到最终输出 |
| function_tool | 装饰器，把普通 Python 函数变成工具，参数 Schema 从类型注解和 docstring 自动生成 |
| Handoff | 转交：SDK 自动给模型加一个 transfer_to_xxx 工具，模型调用它就把对话交给另一个 Agent |
| Guardrail 护栏 | 在输入进来或输出出去时做检查，触发 tripwire 就直接抛异常中断 |
| Model 接口 | SDK 和模型厂商之间的那层抽象，实现 get_response / stream_response 两个方法就能接任何模型 |

**结论**：Agents SDK 就是把你第 17 周手写的 Agent Loop、第 18 周的工具注册表、第 24 周的 Handoff 做成了一个很薄的官方库。核心只有几个概念：**Agent（配置）+ Runner（循环）+ 工具 / Handoff / 护栏**。它上手快、代码少，但**持久化执行、复杂分支、断点恢复**不是它的强项，这正是 LangGraph 和自研 Runtime 的位置。以下 API 以 **openai-agents 0.27.0** 为准（底层依赖 openai 3.66.0）。

**1. Runner 的循环（源码 run.py 的 docstring 原话翻译）**

1. 用给定输入调用当前 Agent 的模型；
2. 如果拿到了最终输出（类型符合 `agent.output_type`，默认是纯文本），结束；
3. 如果模型发起了 Handoff，切换当前 Agent，再跑一轮；
4. 否则执行工具调用，把结果追加进输入，再跑一轮。

超过 `max_turns`（默认 10）抛 `MaxTurnsExceeded`。这和你手写的 `for step in range(max_steps)` 完全对得上。前端类比：Runner 像 Redux 的 dispatch 循环，Agent 像一份 reducer 配置。

**2. 今天代码在演示什么**

- **自己实现 Model 接口**：继承 `agents.Model`，实现 `get_response(system_instructions, input, model_settings, tools, output_schema, handoffs, tracing, *, previous_response_id, conversation_id, prompt)`，返回 `ModelResponse(output=[...], usage=Usage(...), response_id=None)`。output 里放 Responses API 格式的对象：文字是 `ResponseOutputMessage`，工具调用是 `ResponseFunctionToolCall`。这就是"假模型"：不联网，按剧本返回。
- **Handoff 就是一个工具**：打印出来 triage 能看到的工具是 `transfer_to_billing`，名字由 SDK 按 `transfer_to_{agent.name}` 生成。
- **上下文怎么传**：billing 第一次被调用时收到 3 条输入（用户原话 + 转交调用 + 转交结果），调完 query_order 后变成 5 条。默认 Handoff 会把前面的历史带过去，想过滤用 `handoff(agent, input_filter=...)`（第 163 天讲过为什么要过滤）。
- **护栏**：`@input_guardrail(run_in_parallel=False)` 先检查再调模型，命中就抛 `InputGuardrailTripwireTriggered`，模型一次都不调。默认 `run_in_parallel=True` 是和模型并行跑，延迟低，但被拦下时第一次模型调用的钱已经花了。
- **本机坑**：SDK 第一次调用 tracing 相关函数时会创建 Trace 导出器，里面建了一个 httpx 客户端（openai 3.66 用的是 httpx2），本机设了 SOCKS 代理变量又没装 socksio，就会报 ImportError。今天不联网，所以脚本开头把代理变量清掉，再 `set_tracing_disabled(True)`。

**3. 接真实模型的写法（参考，不在今天运行）**

```
import os
from openai import AsyncOpenAI
from agents import Agent, Runner, OpenAIChatCompletionsModel, SQLiteSession

client = AsyncOpenAI(base_url="https://api.deepseek.com/v1", api_key=os.environ["DEEPSEEK_API_KEY"])
model = OpenAIChatCompletionsModel(model="deepseek-chat", openai_client=client)  # 非 OpenAI 厂商走 Chat Completions
agent = Agent(name="assistant", instructions="用中文回答", tools=[query_order], model=model)
session = SQLiteSession("user-42", "conv.db")        # 多轮对话历史自动存取
result = Runner.run_sync(agent, "订单 1024 到哪了", session=session)
print(result.final_output)
```

**4. 其他常用能力，一句话记住**

| 能力 | 写法 | 对应你学过的 |
| --- | --- | --- |
| 结构化输出 | `Agent(output_type=MyPydanticModel)` | 第 10 周 Structured Output |
| 子 Agent 当工具 | `agent.as_tool(tool_name, tool_description)` | 第 163 天"借用一下" |
| 流式 | `Runner.run_streamed(...)` + `stream_events()` | 第 11 周 SSE |
| 多轮记忆 | `SQLiteSession` 等 Session | 第 148 天会话记忆 |
| 测试替身 | `agents.testing.ScriptedModel` | 今天手写的 FakeModel |
| 工具调完就结束 | `tool_use_behavior="stop_on_first_tool"` | - |

**5. 常见坑**

- docstring 写的参数说明会进 Schema（Google 风格的 `Args:`），写错了模型就会传错参数。
- Trace 默认上报到 OpenAI 平台，国内环境、内网部署要关掉或换成自己的 TraceProcessor（第 30 周讲可观测）。
- Handoff 之后 `result.last_agent` 才是最后回答的那个 Agent，多轮对话下一次要从它开始，不然用户又被 triage 问一遍。
- 它没有 LangGraph 那种 Checkpoint：进程挂了，这次 Run 就没了，要自己落库（第 27 周持久化执行）。

**在 YokeAgent 里**：M25 用它实现同一组任务，和自研 Runtime、LangGraph 对比代码量和可控性；它的 `Model` 接口设计值得借鉴，YokeAgent 的模型网关（第 13 周）也应该是"一个接口、多家实现"。

**面试这样答：**OpenAI Agents SDK 很薄，核心是 Agent 配置加 Runner 循环：调模型，有工具调用就执行工具再调，有 Handoff 就切换 Agent，直到拿到最终输出或超过 max_turns。Handoff 本质是 SDK 自动生成的 transfer_to_xxx 工具，护栏可以和模型并行或阻塞执行。它通过 Model 接口解耦厂商，我写测试时就实现了一个按剧本返回的假 Model。它适合快速搭建对话类、转交类 Agent，但缺少 Checkpoint 和断点恢复，长任务、要审批的流程我会用 LangGraph 或自研 Runtime。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day169_agents_sdk.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 169        # 打开这一天
node study-days/day.js 169 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with openai-agents==0.27.0 python day169_agents_sdk.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 15 | `def text()` |
| 20 | `def call()` |
| 24 | `class FakeModel` |
| 27 | `def __init__()` |
| 30 | `def get_response()` |
| 37 | `def stream_response()` |
| 42 | `def query_order()` |
| 52 | `def block_danger()` |
| 66 | `def main()` |

### 分段参考（共 16 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
import asyncio
import os
```

#### 第 2 段 · 原文件第 4～6 行

```python
# 本机有 SOCKS 代理变量，SDK 初始化 Trace 导出器时会建 httpx 客户端而报错；今天不联网，先清掉
for k in [k for k in os.environ if k.lower().endswith("_proxy")]:
    del os.environ[k]
```

#### 第 3 段 · 原文件第 8～10 行

```python
from openai.types.responses import ResponseFunctionToolCall, ResponseOutputMessage, ResponseOutputText
from agents import (Agent, GuardrailFunctionOutput, InputGuardrailTripwireTriggered, Model,
                    ModelResponse, Runner, Usage, function_tool, input_guardrail, set_tracing_disabled)
```

#### 第 4 段 · 原文件第 12 行

```python
set_tracing_disabled(True)  # 不联网：关闭上报到 OpenAI 的 Trace
```

#### 第 5 段 · 原文件第 15～17 行

```python
def text(t: str) -> ResponseOutputMessage:
    return ResponseOutputMessage(id="msg", type="message", role="assistant", status="completed",
                                 content=[ResponseOutputText(type="output_text", text=t, annotations=[])])
```

#### 第 6 段 · 原文件第 20～21 行

```python
def call(name: str, args: str, cid: str) -> ResponseFunctionToolCall:
    return ResponseFunctionToolCall(id=cid, call_id=cid, type="function_call", name=name, arguments=args)
```

#### 第 7 段 · 原文件第 24～25 行

```python
class FakeModel(Model):
    """实现 Model 接口：按剧本依次返回固定输出，同时打印 SDK 交给模型的工具清单"""
```

#### 第 8 段 · 原文件第 27～28 行

```python
    def __init__(self, name: str, script: list) -> None:
        self.name, self.script = name, list(script)
```

#### 第 9 段 · 原文件第 30～35 行

```python
    async def get_response(self, system_instructions, input, model_settings, tools, output_schema,
                           handoffs, tracing, *, previous_response_id, conversation_id, prompt):
        names = sorted([t.name for t in tools] + [h.tool_name for h in handoffs])
        print(f"[{self.name}] 第 {len(input)} 条输入，可用工具 {names}")
        return ModelResponse(output=[self.script.pop(0)], usage=Usage(requests=1, input_tokens=50,
                             output_tokens=10, total_tokens=60), response_id=None)
```

#### 第 10 段 · 原文件第 37～38 行

```python
    def stream_response(self, *args, **kwargs):
        raise NotImplementedError("今天只演示非流式")
```

#### 第 11 段 · 原文件第 41～43 行

```python
@function_tool
def query_order(order_id: int) -> str:
    """查询订单状态。
```

#### 第 12 段 · 原文件第 45～48 行

```python
    Args:
        order_id: 订单号
    """
    return f"订单 {order_id}：已支付 199 元，未发货"
```

#### 第 13 段 · 原文件第 51～54 行

```python
@input_guardrail(run_in_parallel=False)  # 先检查再调模型，被拦截就不花 token
async def block_danger(ctx, agent, user_input) -> GuardrailFunctionOutput:
    hit = "删库" in str(user_input)  # 真实项目里这里常是一个便宜的小模型分类器
    return GuardrailFunctionOutput(output_info={"hit": hit}, tripwire_triggered=hit)
```

#### 第 14 段 · 原文件第 57～63 行

```python
billing = Agent(name="billing", instructions="处理退款", tools=[query_order], model=FakeModel("billing", [
    call("query_order", '{"order_id": 1024}', "c2"),
    text("订单 1024 未发货，已为你提交退款 199 元"),
]))
triage = Agent(name="triage", instructions="判断该交给谁", handoffs=[billing],
               input_guardrails=[block_danger],
               model=FakeModel("triage", [call("transfer_to_billing", "{}", "c1")]))
```

#### 第 15 段 · 原文件第 66～75 行

```python
async def main() -> None:
    result = await Runner.run(triage, "我要退款，订单 1024", max_turns=5)
    print("最终回答:", result.final_output)
    print("最后的 Agent:", result.last_agent.name)
    print("过程:", [item.type for item in result.new_items])
    print("模型调用次数:", sum(r.usage.requests for r in result.raw_responses))
    try:
        await Runner.run(triage, "帮我删库跑路")
    except InputGuardrailTripwireTriggered as e:
        print("护栏拦截:", e.guardrail_result.output.output_info)
```

#### 第 16 段 · 原文件第 78 行

```python
asyncio.run(main())
```

### 参考输出（你的程序最后应该打印出这些）

```text
[triage] 第 1 条输入，可用工具 ['transfer_to_billing']
[billing] 第 3 条输入，可用工具 ['query_order']
[billing] 第 5 条输入，可用工具 ['query_order']
最终回答: 订单 1024 未发货，已为你提交退款 199 元
最后的 Agent: billing
过程: ['handoff_call_item', 'handoff_output_item', 'tool_call_item', 'tool_call_output_item', 'message_output_item']
模型调用次数: 3
护栏拦截: {'hit': True}
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
triage = Agent(name='triage', handoffs=[billing])  # billing.name == 'billing'
# 模型能看到的转交工具叫什么？
```

- A. handoff_billing
- B. transfer_to_billing
- C. billing
- D. goto_billing

<details><summary>答案与解析</summary>

**正确答案：B**。SDK 按 transfer_to_{agent.name} 生成工具名，今天代码打印的就是 transfer_to_billing。

</details>

### 2. 先作答

今天代码里 billing 第一次被调用时，input 有几条？

- A. 1 条
- B. 2 条
- C. 3 条
- D. 5 条

<details><summary>答案与解析</summary>

**正确答案：C**。用户原话 + 转交调用 + 转交结果，共 3 条；调完 query_order 后是 5 条。

</details>

### 3. 先作答

@input_guardrail 默认 run_in_parallel=True。输入被拦截时会发生什么？

- A. 模型一次都不会被调用
- B. 护栏和第一次模型调用并行，模型那次调用可能已经花了钱
- C. 护栏会被跳过
- D. Runner 会自动重试

<details><summary>答案与解析</summary>

**正确答案：B**。并行模式延迟低但可能白花一次调用；想省钱、或模型调用有副作用时用 run_in_parallel=False。

</details>

### 4. 先作答

Runner.run 不传 max_turns，Agent 一直在调工具不收尾，会怎样？

- A. 无限循环
- B. 第 10 轮后抛 MaxTurnsExceeded
- C. 第 3 轮后自动总结
- D. 返回空字符串

<details><summary>答案与解析</summary>

**正确答案：B**。DEFAULT_MAX_TURNS = 10，超过抛 MaxTurnsExceeded。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. OpenAI Agents SDK 的 Runner 循环是什么？</summary>

调模型 → 有最终输出就结束 → 有 Handoff 就切换 Agent 再跑 → 否则执行工具把结果追加再跑，超过 max_turns（默认 10）抛 MaxTurnsExceeded。

</details>

<details><summary>2. 怎么让 Agents SDK 不联网、可测试？</summary>

继承 agents.Model 实现 get_response，按剧本返回 ResponseOutputMessage / ResponseFunctionToolCall；或用 agents.testing.ScriptedModel；同时关掉 tracing。

</details>

<details><summary>3. Handoff 在 SDK 里是怎么实现的？</summary>

SDK 给模型加一个 transfer_to_{name} 工具，模型调用它，Runner 就把当前 Agent 换成目标 Agent，默认带上之前的历史，可用 input_filter 过滤。

</details>

## 动手任务

在 `yoke-agent/experiments/agents_sdk/` 里：① 跑通今天的代码；② 给 billing 加一个 `refund(order_id)` 工具，并给 triage 加一个 **output_guardrail**，最终回答里出现"内部"二字就拦截（查 0.27.0 源码里 `output_guardrail` 的签名，不要凭记忆写）；③ 把 FakeModel 剧本改成"连续调用 query_order 11 次"，确认抛出 `MaxTurnsExceeded`。交付：代码 + 一段 3 行的笔记"Agents SDK 的 Runner 和我手写的 Agent Loop 有哪些一一对应"。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 OpenAI Agents SDK（0.27.0）：Agent、Runner 循环、function_tool、Handoff、输入护栏，以及自己实现 Model 接口做假模型。请你扮演面试官考我：先让我用自己的话讲 Runner 循环，再追问 Handoff 和"子 Agent 当工具"的区别、护栏并行和阻塞的取舍、它和 LangGraph 比缺什么。每次只问一个问题，我答错时给提示让我再想，不要直接给答案，最后指出我讲得最含糊的地方。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 169 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day168](../Day168/README.md) ｜ [总目录](../INDEX.md) ｜ [Day170 →](../Day170/README.md)
