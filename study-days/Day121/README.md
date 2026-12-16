# Day 121 · Tool Calling 完整调用链

> 第 18 周 · 结构化输出与工具调用 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-20（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能完整写出一次 Tool Calling：传 tools 定义 → 模型返回 tool_calls → 执行 → 用 tool 消息交回 → 拿到最终回答

**为什么值得学**：工具调用是 Agent 的"手"，没有它模型只能聊天；面试几乎一定会让你讲清这条调用链，YokeAgent 的 Agent Loop（第 17 周）就是把这条链放进循环

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Tool Calling 的完整流程？
2. 工具调用的安全要点？
3. tool_choice 有哪几种？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Tool / Function Calling | 模型不直接干活，而是说"我要调用哪个函数、参数是什么"，由你的代码去执行 |
| tools | 请求里的工具清单：名字、描述、参数的 JSON Schema |
| tool_calls | 模型返回的调用请求，每个有 id、函数名、arguments（**JSON 字符串**） |
| tool 消息 | role 为 tool 的消息，带 tool_call_id，装着工具执行结果 |
| tool_choice | 控制要不要调工具：auto / none / required / 指定某个函数 |
| 工具注册表 | 工具名 → Python 函数 的映射，只有注册过的工具才能执行 |

**结论**：工具调用是**两轮（或多轮）请求**：第一轮模型返回 `finish_reason="tool_calls"` 和要调用的函数及参数；你执行函数，把"模型那条 assistant 消息"和"每个工具的结果"都追加进 messages；第二轮再发给模型，它看到结果后组织成最终回答。**模型从头到尾没执行过任何代码**，执行权、权限和安全都在你手里。

**1. 一次完整调用（对照今天代码的输出）**

```
第 1 轮 messages: [user]                + tools=[get_run_status]
   ← assistant: content=None, tool_calls=[{id: call_1, name: get_run_status,
                                            arguments: '{"run_id": "run_42"}'}]
   执行 get_run_status(run_id="run_42") → {"status": "failed", "step": 3, ...}
第 2 轮 messages: [user, assistant(tool_calls), tool(tool_call_id=call_1)]
   ← assistant: "run_42 在第 3 步失败，原因：工具 search 超时。"  finish_reason=stop
```

**2. 工具定义怎么写**

```
{"type": "function", "function": {
   "name": "get_run_status",                       # 动词开头，见名知意
   "description": "查询 YokeAgent 某次运行的状态",     # 模型靠它决定用不用，写清用途和适用场景
   "parameters": {"type": "object",
                  "properties": {"run_id": {"type": "string", "description": "形如 run_42"}},
                  "required": ["run_id"], "additionalProperties": false}}}
```

- **description 就是 prompt**：写清"什么时候该用、什么时候不该用"，参数也写 description 和示例格式。
- 工具不要太多：几十个工具同时给模型，选错的概率和 token 成本都会上升，按场景动态挑选（第 18 周 Tool Registry）。
- 工具定义也算输入 token，每轮都要付钱。

**3. 必须做对的 4 个细节**

| 细节 | 正确做法 | 做错的后果 |
| --- | --- | --- |
| assistant 消息要放回去 | 先 append 带 tool_calls 的 assistant 消息，再 append tool 消息 | 接口报错：tool 消息找不到对应的调用 |
| tool_call_id 一一对应 | 每个 tool_call 都要有一条 tool 消息，id 相同 | 模型把结果对错位置，或接口报错 |
| arguments 是字符串 | json.loads 后再用，而且要校验（明天、第 123 天） | 模型偶尔给出非法 JSON 或缺字段，直接崩 |
| 设最大轮数 | for 循环带上限，超过就停止并返回提示 | 模型反复要调工具，死循环烧钱 |

**4. tool_choice**：`"auto"`（默认，模型自己决定）、`"none"`（禁止调用，只回答）、`"required"`（必须调至少一个）、`{"type": "function", "function": {"name": "xxx"}}`（强制调指定工具，常用来做结构化抽取）。

**5. 安全：模型给的参数一律不可信**

- 只执行注册表里的工具（今天的 `REGISTRY`），模型编出不存在的工具名要返回错误，不能 `getattr` 随便调。
- 参数要做校验和权限检查：`run_id` 是不是当前租户的？数据库工具只能查、不能写？这些都在工具内部用当前用户的身份判断，**不能让模型替你做权限判断**。
- 有副作用的工具（发邮件、删数据）要二次确认或人工审批（第 18 周）。

**在 YokeAgent 里**：每一次工具调用都是一个 Step，记录工具名、参数、结果、耗时；这条"请求 → 执行 → 回传"的链放进 while 循环，就是 Agent Loop。

**面试这样答：**工具调用至少两轮请求。第一轮带上 tools 定义，模型返回 finish_reason 为 tool_calls，里面有调用 id、函数名和 JSON 字符串形式的参数；我在注册表里找到对应函数，解析并校验参数、做权限检查后执行，再把那条 assistant 消息和每个调用对应的 tool 消息（带 tool_call_id）追加进 messages，第二轮发回模型，它根据结果给出最终回答。模型本身不执行任何代码，执行权限都在服务端；我会限制最大轮数防止死循环，工具描述当 prompt 写清适用场景。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day65_tool_calling.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 121        # 打开这一天
node study-days/day.js 121 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with openai==3.66.0 --with httpx==0.29.0 python day65_tool_calling.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 10 | `def get_run_status()` |
| 20 | `def fake_llm()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# Tool Calling 完整调用链：模型说"要调哪个工具" → 我们执行 → 结果作为 tool 消息交回 → 模型给最终回答
import json
```

#### 第 2 段 · 原文件第 4～5 行

```python
import httpx
from openai import OpenAI
```

#### 第 3 段 · 原文件第 7 行

```python
RUNS = {"run_42": {"status": "failed", "step": 3, "error": "工具 search 超时"}}
```

#### 第 4 段 · 原文件第 10～11 行

```python
def get_run_status(run_id: str) -> dict:  # 真正干活的是我们自己的代码，模型只负责"点菜"
    return RUNS.get(run_id, {"error": f"找不到 {run_id}"})
```

#### 第 5 段 · 原文件第 14～17 行

```python
TOOLS = [{"type": "function", "function": {
    "name": "get_run_status", "description": "查询 YokeAgent 某次运行的状态",
    "parameters": {"type": "object", "properties": {"run_id": {"type": "string"}},
                   "required": ["run_id"], "additionalProperties": False}}}]
```

#### 第 6 段 · 原文件第 20～32 行

```python
def fake_llm(req: httpx.Request) -> httpx.Response:
    body = json.loads(req.content)
    msgs = body["messages"]
    print(f"  -> 模型收到 {len(msgs)} 条消息: {[m['role'] for m in msgs]}，工具 {[t['function']['name'] for t in body.get('tools', [])]}")
    if msgs[-1]["role"] == "tool":  # 第二轮：看到工具结果，组织成自然语言
        r = json.loads(msgs[-1]["content"])
        msg, finish = {"role": "assistant", "content": f"run_42 在第 {r['step']} 步失败，原因：{r['error']}。"}, "stop"
    else:  # 第一轮：决定调用工具，arguments 是 JSON 字符串
        call = {"id": "call_1", "type": "function",
                "function": {"name": "get_run_status", "arguments": json.dumps({"run_id": "run_42"})}}
        msg, finish = {"role": "assistant", "content": None, "tool_calls": [call]}, "tool_calls"
    return httpx.Response(200, json={"id": "x", "object": "chat.completion", "created": 0, "model": body["model"],
                                     "choices": [{"index": 0, "finish_reason": finish, "message": msg}]})
```

#### 第 7 段 · 原文件第 35～38 行

```python
client = OpenAI(api_key="sk-fake", base_url="http://fake.local/v1", max_retries=0,
                http_client=httpx.Client(transport=httpx.MockTransport(fake_llm)))
REGISTRY = {"get_run_status": get_run_status}
messages: list[dict] = [{"role": "user", "content": "run_42 为什么失败了？"}]
```

#### 第 8 段 · 原文件第 40～55 行

```python
for round_no in range(1, 5):  # 设上限，防止模型一直要调工具
    print(f"第 {round_no} 轮请求")
    resp = client.chat.completions.create(model="fake", messages=messages, tools=TOOLS)
    choice = resp.choices[0]
    print(f"  <- finish_reason={choice.finish_reason}")
    if choice.finish_reason != "tool_calls":
        print("最终回答:", choice.message.content)
        break
    calls = choice.message.tool_calls
    # 先把"模型要调工具"这条 assistant 消息原样放回历史，否则下一轮 tool 消息对不上
    messages.append({"role": "assistant", "content": None, "tool_calls": [c.model_dump() for c in calls]})
    for c in calls:
        args = json.loads(c.function.arguments)  # 参数是字符串，要自己解析（下一课会校验）
        result = REGISTRY[c.function.name](**args)
        print(f"  执行 {c.function.name}({args}) -> {result}")
        messages.append({"role": "tool", "tool_call_id": c.id, "content": json.dumps(result, ensure_ascii=False)})
```

### 参考输出（你的程序最后应该打印出这些）

```text
第 1 轮请求
  -> 模型收到 1 条消息: ['user']，工具 ['get_run_status']
  <- finish_reason=tool_calls
  执行 get_run_status({'run_id': 'run_42'}) -> {'status': 'failed', 'step': 3, 'error': '工具 search 超时'}
第 2 轮请求
  -> 模型收到 3 条消息: ['user', 'assistant', 'tool']，工具 ['get_run_status']
  <- finish_reason=stop
最终回答: run_42 在第 3 步失败，原因：工具 search 超时。
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 今天代码第 2 轮请求，模型收到的消息角色是？

- A. ['user', 'tool']
- B. ['user', 'assistant', 'tool']
- C. ['user', 'assistant']

<details><summary>答案与解析</summary>

**正确答案：B**。必须先放回带 tool_calls 的 assistant 消息，再放 tool 结果，顺序和配对都不能错。

</details>

### 2. 先作答

c.function.arguments 的类型是？

- A. dict
- B. str（JSON 字符串）
- C. Pydantic 模型

<details><summary>答案与解析</summary>

**正确答案：B**。arguments 是 JSON 字符串，要自己 json.loads 并校验，模型可能给出非法 JSON。

</details>

### 3. 先作答

第一轮响应里 finish_reason 是 "tool_calls"，message.content 通常是？

- A. 最终回答
- B. None 或空
- C. 工具执行结果

<details><summary>答案与解析</summary>

**正确答案：B**。模型这一轮只是"点菜"，回答要等你把工具结果交回去之后的下一轮。

</details>

### 4. 先作答

想强制模型一定调用 extract_contract 工具来做抽取，tool_choice 怎么设？

- A. "auto"
- B. "none"
- C. {"type": "function", "function": {"name": "extract_contract"}}

<details><summary>答案与解析</summary>

**正确答案：C**。指定函数名可以强制调用，常用来做结构化抽取。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Tool Calling 的完整流程？</summary>

带 tools 请求 → 模型返回 tool_calls（id、name、arguments 字符串）→ 服务端校验并执行 → 追加 assistant 消息和带 tool_call_id 的 tool 消息 → 再请求拿最终回答。

</details>

<details><summary>2. 工具调用的安全要点？</summary>

只执行注册表里的工具；参数不可信要校验；权限用当前用户身份在工具内判断；有副作用的工具要确认；限制最大轮数。

</details>

<details><summary>3. tool_choice 有哪几种？</summary>

auto 模型自己决定；none 禁止；required 至少调一个；指定函数名强制调用。

</details>

## 动手任务

在今天代码基础上：① 再注册一个工具 `list_runs(status)`，让假模型在用户问"最近失败的运行有哪些"时调用它；② 假模型故意返回一个不存在的工具名 `delete_all`，你的循环要把"工具不存在"作为 tool 消息交回，而不是抛异常；③ 打印每轮的 messages 角色列表。交付：代码 + 运行输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我用 openai SDK + 假模型跑通了一次完整的工具调用（粘贴代码）。请你扮演面试官，先让我画出两轮请求里 messages 的变化，再追问：为什么要放回 assistant 消息、tool_call_id 的作用、模型编造工具名怎么办、工具权限谁来判断。一次一个问题，答完只点评，不给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 121 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day120](../Day120/README.md) ｜ [总目录](../INDEX.md) ｜ [Day122 →](../Day122/README.md)
