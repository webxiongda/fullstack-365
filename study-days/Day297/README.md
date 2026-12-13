# Day 297 · Agent 与 MCP 闭卷

> 第 43 周 · AI 八股二轮 ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-10-06（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：闭卷答出 Agent 与 MCP 的 10 道高频题（Agent vs Workflow、Agent Loop、停止条件、工具错误回传、Tool Registry、危险工具审批、MCP 架构、MCP 能力与传输、LangGraph 恢复、多 Agent），并用假模型代码自测 tool_call_id 回填、参数错误自修正和死循环检测

**为什么值得学**：这一组是 Agent 岗区分度最高的八股，几乎每场都会从"Agent 和普通调用有什么区别"问到"MCP 是什么"；对应第 17～25 周和 M17～M25，答的时候要说出 YokeAgent 里的具体做法

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Agent Loop 回填的硬规则？
2. MCP 和 Function Calling 的关系？
3. interrupt 恢复时什么会重跑？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 回填 | 把工具执行结果写成 tool 消息追加回 messages，每条都带对应的 tool_call_id |
| 调用签名 | 工具名 + 键排序后的参数 JSON，用来判断"是不是同一次调用" |
| 命名空间前缀 | 多个 MCP Server 的工具名前面加 Server 名（kb__search），防止重名、方便路由 |
| Host / Client / Server | MCP 的三个角色：Host 是 AI 应用，Client 在 Host 里一对一连一个 Server，Server 暴露能力 |
| super-step | LangGraph 的一个执行步：同一步里被触发的节点一起跑，结束时合并状态、存 Checkpoint |

**结论**：Agent 题的主线是**控制权**：Agent 是模型在循环里决定下一步，所以 Runtime 必须负责三件事：**回填规则**（每个调用都要有结果）、**失败可恢复**（错误回传让模型改，而不是抛异常）、**停得下来**（步数、预算、超时、死循环检测）。MCP 题的主线是**工具从哪来**：Function Calling 管"决定调什么"，MCP 管"工具怎么发现和调用"，安全边界始终在 Host。

**今天的代码**：假模型按剧本出 tool_calls。场景 1 一次返回两个调用，kb__search 成功，crm__get_order 传了 `id` 而不是 `order_id`，Runtime 回传"缺少参数 ['order_id']"，第 2 步模型改对，第 3 步给出最终回答；场景 2 模型编了一个不存在的 crm__refund，回传可用工具列表；场景 3 三次调用参数键顺序不同，但签名按键排序后相同，第 3 次判定 `loop_detected`。

#### 高频题

**Q1. Agent 和普通 LLM 调用、Workflow 有什么区别？什么时候不用 Agent？**

**30 秒答：**区别在控制流在谁手里：普通调用一问一答；Workflow 由代码写死步骤，模型只在某些节点干活；Agent 由模型在循环里决定下一步调什么工具、什么时候结束。步骤能提前写死、分支可以枚举、出错代价高、对时延和成本敏感、要求每条路径可测可审计时，用 Workflow；只有开放探索型任务才用 Agent。实际项目常常是 Workflow 里嵌一个小 Agent。

- 追问：Agent 由哪几部分组成？→ 模型（决策）、工具（执行）、上下文和记忆（状态）、循环和停止条件（Runtime）（第 113 天）。
- 追问：为什么 Agent 更贵？→ 每轮带着全部历史再调模型，token 随轮数近似平方增长（第 159 天）。

**Q2. 讲一下 Agent Loop，回填有哪些硬规则？**

**30 秒答：**调模型 → 把 assistant 消息原样追加 → 如果有 tool_calls，逐个解析参数、执行，每个结果写一条 tool 消息带上 tool_call_id → 再调模型；没有 tool_calls 就返回最终回答。硬规则：assistant 消息必须在 tool 消息前面；每个 tool_call 都要有一条 tool 消息，失败也要回；content 是字符串；arguments 是字符串，可能不是合法 JSON。

- 追问：ReAct 和 Function Calling 的关系？→ ReAct 是"思考 → 行动 → 观察"的循环思想，Function Calling 是让模型用结构化方式输出行动，现在一般用后者实现 ReAct（第 114 天）。

**Q3. Agent 怎么停下来？怎么检测死循环？**

**30 秒答：**停止条件：模型给出最终回答或调用 finish、最大步数、token 预算、总超时、用户取消、重复调用检测。死循环用调用签名判断：工具名加键排序后的参数 JSON，相同签名连续 N 次（YokeAgent 用 3 次）就停；再加窗口规则抓来回打转。停下时返回已有结果和 stop_reason，不能只抛一个异常。今天代码里参数键顺序不同也被识别成同一调用。

- 追问：为什么要键排序？→ 模型每次输出的 JSON 键顺序可能不同，不排序就会漏判。
- 追问：软预算和硬预算？→ 软预算调用前检查已花费，可能超一步；硬预算按剩余预算设置 max_tokens，保证不超（第 116 天）。

**Q4. 模型调了不存在的工具，或者参数传错了，怎么办？**

**30 秒答：**不抛异常终止，把错误写成 tool 消息回传：工具不存在就列出可用工具，参数校验失败就一次性列出"字段: 原因"，JSON 不合法就说明，让模型下一轮自己改。回传内容不带堆栈和内部路径，过长的输入截断。同时对连续错误计数，超过上限再停。今天代码就是这样：传错参数名，下一步改对了。

- 追问：哪些错误该 Runtime 自己重试？→ 超时、429、5xx 这类临时错误退避重试；参数、权限、业务错误不重试，交给模型（第 122 天）。

**Q5. Tool Registry 怎么设计？哪些参数不能让模型填？**

**30 秒答：**用装饰器注册工具，从函数签名和类型注解生成 Pydantic 模型，再导出 JSON Schema 给模型，docstring 当描述，同一个模型还用来校验参数，签名是唯一真相，不会和手写 Schema 漂移。每个工具登记权限等级、超时和结果长度上限。tenant_id、user_id、权限、金额上限这些决定"能做什么"的参数由 Runtime 从登录态注入，不出现在 Schema 里。

- 追问：工具多了模型选错怎么办？→ 描述写清"什么时候用、什么时候别用"，按任务只暴露相关工具，必要时先路由再选工具。

**Q6. 危险工具怎么处理？**

**30 秒答：**注册时分级：read 直接执行，write 执行并写审计，danger 暂停生成审批单，人批准后才执行，执行前还要检查当前用户的角色。审批要持久化（可能等几小时），审批单绑定参数哈希，防止批完被换了参数；拒绝也要作为结果回传给模型。YokeAgent 用 LangGraph 的 interrupt 实现暂停，前端有待审批列表。

- 追问：审批太多用户烦怎么办？→ 收窄 danger 范围、按金额或影响面分级、同一会话同类操作可批量审批，但"不可逆 + 对外"的永远单独审。

**Q7. MCP 是什么？和 Function Calling 什么关系？**

**30 秒答：**MCP 是连接 AI 应用和外部工具、数据的开放协议，基于 JSON-RPC。角色有三个：Host 是用户用的 AI 应用，管理连接和权限；Client 在 Host 里，和一个 Server 一对一连接；Server 暴露工具、资源和提示词。和 Function Calling 是上下游关系：Host 用 list_tools 拿到工具，加命名空间前缀转成 tools 给模型，模型返回 tool_calls 后由对应的 Client 去调 Server。好处是工具写一次，任何支持 MCP 的 Host 都能接。

- 追问：多个 Server 工具重名怎么办？→ 用 Server 名做前缀，比如 kb__search，调用时按前缀路由（第 130 天）。今天代码里的工具名就是这样。
- 追问：第三方 MCP Server 可信吗？→ 不可信。工具描述可能投毒，接入要审核并记录描述的 hash，变了重审；annotations 只是提示，不能当安全保证（第 128、177 天）。

**Q8. MCP 的 Tools、Resources、Prompts 有什么区别？传输怎么选？**

**30 秒答：**按控制方分：Tool 由模型决定调用；Resource 由 Host 应用决定读取、放进上下文；Prompt 由用户主动选择，常做成斜杠命令。传输：本地工具、Host 负责启停用 stdio，凭据走环境变量；远程共享、多租户用 Streamable HTTP，鉴权走 OAuth，Server 校验 token 的签名、过期、audience 和 scope，部署优先无状态模式。

- 追问：远程 Server 没带 token 时发生什么？→ 返回 401，WWW-Authenticate 里给出受保护资源元数据，客户端据此找到授权服务器走 OAuth + PKCE（第 131 天）。

**Q9. LangGraph 的 Checkpoint 和 interrupt 是怎么工作的？恢复时什么会重跑？**

**30 秒答：**每个 super-step 结束存一次 Checkpoint：完整 State、下一步要跑的节点、metadata 和父快照，按 thread_id 隔离。崩溃后用同一个 thread_id 调 invoke(None)，已完成的节点不重跑，崩溃时正在跑的节点会重跑。interrupt 让节点暂停并把值交给调用方，用 Command(resume=x) 恢复时**节点从头重跑**，interrupt 这次直接返回 x，所以 interrupt 之前的副作用会执行两次，要挪到后面或做幂等。

- 追问：thread_id 多租户要注意什么？→ 由服务端生成并绑定租户，接口校验归属，不能让前端随便传（第 178 天）。
- 追问：生产用什么 checkpointer？→ Postgres checkpointer，测试用内存或 SQLite。

**Q10. 单 Agent 还是多 Agent？**

**30 秒答：**默认单 Agent。多 Agent 适合任务能拆成职责清楚、上下文可以隔离的子任务，比如研究、编码、审查。代价是串行环节成功率连乘、每个子 Agent 都有额外的系统提示和交接 token、交接会丢信息。常见模式：Supervisor 集中调度、Handoff 转交控制权、子 Agent 当工具借用。值不值得用同一个评测集比较单 / 多 Agent 的成功率和成本来证明，YokeAgent 的 M24 就做了这个对比。

- 追问：Supervisor 要加什么保护？→ 调度次数上限、重复派单检测、子 Agent 步数和预算上限、主管只看结果摘要（第 162 天）。
- 追问：A2A 和 MCP 的区别？→ MCP 连 Agent 和工具，A2A 连 Agent 和 Agent，交互单元是有生命周期的 Task（第 172 天）。

#### 加练 3 题（一句话版）

| 题目 | 一句话答案 |
| --- | --- |
| Agent 记忆分几类？ | 短期记忆是会话状态，按 token 预算裁剪和摘要；长期记忆分语义（事实偏好）、情景（经历）、程序（规则），写入前判断值不值得记，按用户隔离、可查可删 |
| Skills 是怎么省上下文的？ | 渐进式加载：启动只放 name 和 description，命中后才读 SKILL.md 正文，参考文件按需读（第 170 天） |
| Workflow 还是 Agent 怎么跟面试官说？ | "能写死的步骤我用 Workflow，只在需要开放决策的地方放 Agent，并给它步数和预算上限" |

**前端类比**：Agent Loop 像 Redux 的 dispatch 循环，模型是"决定下一个 action 的人"，Runtime 是 middleware，负责校验、执行、记日志和拦截；MCP 像 npm 包的统一接口规范，工具按规范发布一次，任何 Host 都能装上用。

**面试这样答：**（以"你的 Agent Runtime 怎么保证可靠"为例）我把可靠性拆成三件事。第一是回填规则：每个 tool_call 都按 tool_call_id 回填结果，失败也回，参数用从类型注解生成的 Schema 校验，错误一次性列清楚回传给模型，让它下一轮自己改。第二是停得下来：步数、token 预算、总超时三道闸，再加调用签名检测，同一工具相同参数连续 3 次判定死循环，停下时返回部分结果和原因。第三是危险操作：工具分级，danger 级用 LangGraph 的 interrupt 暂停等审批，审批单绑定参数哈希，interrupt 之前不放副作用。外部工具通过 MCP 接入，加 Server 前缀做命名空间，权限判断始终在我们自己的 Host 里。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day297_agent_closed_book.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 297        # 打开这一天
node study-days/day.js 297 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day297_agent_closed_book.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 11 | `def call_tool()` |
| 24 | `def signature()` |
| 31 | `def fake_llm()` |
| 36 | `def run()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# Agent 与 MCP 闭卷自测：按 tool_call_id 回填、参数错误回传让模型自修正、相同调用签名判死循环（假模型）
import json
```

#### 第 2 段 · 原文件第 4～8 行

```python
TOOLS = {  # 命名空间前缀：kb__ 来自知识库 MCP Server，crm__ 来自 CRM MCP Server
    "kb__search": lambda query, k=5: f"命中 2 篇（k={k}）：{query}规则",
    "crm__get_order": lambda order_id: f"订单 {order_id}：已发货",
}
REQUIRED = {"kb__search": ["query"], "crm__get_order": ["order_id"]}
```

#### 第 3 段 · 原文件第 11～21 行

```python
def call_tool(name: str, args_json: str) -> str:
    if name not in TOOLS:
        return json.dumps({"ok": False, "error": f"工具 {name} 不存在，可用：{sorted(TOOLS)}"}, ensure_ascii=False)
    try:
        args = json.loads(args_json)
    except json.JSONDecodeError:
        return json.dumps({"ok": False, "error": "arguments 不是合法 JSON"}, ensure_ascii=False)
    missing = [k for k in REQUIRED[name] if k not in args]
    if missing:                                    # 不抛异常，告诉模型错在哪、该怎么改
        return json.dumps({"ok": False, "error": f"缺少参数 {missing}"}, ensure_ascii=False)
    return json.dumps({"ok": True, "result": TOOLS[name](**args)}, ensure_ascii=False)
```

#### 第 4 段 · 原文件第 24～28 行

```python
def signature(name: str, args_json: str) -> str:
    try:                                           # 键排序后再比较，{"a":1,"b":2} 和 {"b":2,"a":1} 算同一次调用
        return name + json.dumps(json.loads(args_json), sort_keys=True)
    except json.JSONDecodeError:
        return name + args_json
```

#### 第 5 段 · 原文件第 31～33 行

```python
def fake_llm(script: list[list[tuple[str, str]]]):
    turn = iter(script)                            # 每轮返回一组 tool_calls；空列表表示给出最终回答
    return lambda messages: next(turn)
```

#### 第 6 段 · 原文件第 36～51 行

```python
def run(llm, max_steps: int = 6, repeat_limit: int = 3) -> None:
    messages: list[dict] = [{"role": "user", "content": "订单 42 能退款吗"}]
    last_sig, same = None, 0
    for step in range(1, max_steps + 1):
        calls = llm(messages)
        if not calls:
            print(f"  step {step}: 最终回答，stop_reason=final")
            return
        messages.append({"role": "assistant", "tool_calls": calls})
        for i, (name, args) in enumerate(calls):
            sig = signature(name, args)
            same = same + 1 if sig == last_sig else 1
            last_sig = sig
            if same >= repeat_limit:
                print(f"  step {step}: {name} 相同参数连续 {same} 次，stop_reason=loop_detected")
                return
```

#### 第 7 段 · 原文件第 52～55 行

```python
            out = call_tool(name, args)
            messages.append({"role": "tool", "tool_call_id": f"call_{step}_{i}", "content": out})
            print(f"  step {step}: {name}({args}) -> {out}")
    print("  stop_reason=max_steps")
```

#### 第 8 段 · 原文件第 58～71 行

```python
print("Q1 并行调用 + 参数错误回传 + 自修正:")
run(fake_llm([
    [("kb__search", '{"query": "退款"}'), ("crm__get_order", '{"id": 42}')],
    [("crm__get_order", '{"order_id": 42}')],
    [],
]))
print("Q2 幻觉工具:")
run(fake_llm([[("crm__refund", '{"order_id": 42}')], []]))
print("Q3 死循环检测（参数键顺序不同也算同一调用）:")
run(fake_llm([
    [("kb__search", '{"query": "退款", "k": 3}')],
    [("kb__search", '{"k": 3, "query": "退款"}')],
    [("kb__search", '{"query": "退款", "k": 3}')],
]))
```

### 参考输出（你的程序最后应该打印出这些）

```text
Q1 并行调用 + 参数错误回传 + 自修正:
  step 1: kb__search({"query": "退款"}) -> {"ok": true, "result": "命中 2 篇（k=5）：退款规则"}
  step 1: crm__get_order({"id": 42}) -> {"ok": false, "error": "缺少参数 ['order_id']"}
  step 2: crm__get_order({"order_id": 42}) -> {"ok": true, "result": "订单 42：已发货"}
  step 3: 最终回答，stop_reason=final
Q2 幻觉工具:
  step 1: crm__refund({"order_id": 42}) -> {"ok": false, "error": "工具 crm__refund 不存在，可用：['crm__get_order', 'kb__search']"}
  step 2: 最终回答，stop_reason=final
Q3 死循环检测（参数键顺序不同也算同一调用）:
  step 1: kb__search({"query": "退款", "k": 3}) -> {"ok": true, "result": "命中 2 篇（k=3）：退款规则"}
  step 2: kb__search({"k": 3, "query": "退款"}) -> {"ok": true, "result": "命中 2 篇（k=3）：退款规则"}
  step 3: kb__search 相同参数连续 3 次，stop_reason=loop_detected
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 场景 1 里，模型在第几步给出最终回答？

- A. 第 1 步
- B. 第 2 步
- C. 第 3 步

<details><summary>答案与解析</summary>

**正确答案：C**。第 1 步两个并行调用（一个参数错），第 2 步改对参数重新调用，第 3 步没有 tool_calls，给出最终回答。

</details>

### 2. 先作答

# 场景 3 三次调用的参数分别是 {"query","k"}、{"k","query"}、{"query","k"}，为什么第 3 次被判定死循环？

- A. 因为工具名相同就算重复
- B. 签名 = 工具名 + 键排序后的参数 JSON，三次签名相同，连续 3 次触发
- C. 因为超过了 max_steps

<details><summary>答案与解析</summary>

**正确答案：B**。按键排序后三次参数完全一样；只看工具名会误杀正常的多次搜索，不排序又会漏判。

</details>

### 3. 先作答

模型一次返回 3 个 tool_calls，其中 1 个执行失败，回填时怎么做？

- A. 只回填成功的 2 个
- B. 3 个都回填，失败的写成错误结果，每条带对应的 tool_call_id
- C. 整轮重试

<details><summary>答案与解析</summary>

**正确答案：B**。每个 tool_call 都必须有一条 tool 消息，否则接口报错，模型也不知道那个调用发生了什么。

</details>

### 4. 先作答

MCP 的 Resource 由谁决定读取？

- A. 模型
- B. Host 应用
- C. 用户

<details><summary>答案与解析</summary>

**正确答案：B**。Tool 由模型决定调用，Resource 由 Host 应用决定读取放进上下文，Prompt 由用户主动选择。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Agent Loop 回填的硬规则？</summary>

assistant 消息在前；每个 tool_call 都有一条带 tool_call_id 的 tool 消息，失败也要回；content 是字符串；arguments 可能不是合法 JSON，要解析和校验。

</details>

<details><summary>2. MCP 和 Function Calling 的关系？</summary>

Function Calling 让模型决定调什么；MCP 管工具从哪来、怎么调。Host 把 MCP 工具加前缀转成 tools 给模型，模型返回 tool_calls 后由 Client 调 Server。

</details>

<details><summary>3. interrupt 恢复时什么会重跑？</summary>

用 Command(resume) 恢复时整个节点从头重跑，interrupt 之前的副作用会再执行一次，要挪到之后或做幂等。

</details>

## 动手任务

闭卷说完 10 道题（录音，每题 40 秒内），挑出最差的 3 道重写。然后改代码：① 给 `run()` 加一个"连续 2 次工具错误就停"的规则，stop_reason 叫 `too_many_errors`，用一个新剧本验证；② 给 TOOLS 加一个 danger 级工具 `crm__refund`，调用时不执行，而是返回"已生成审批单，等待人工确认"。交付：3 道新答案 + 代码和输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是小米 Agent 平台方向的面试官，请就"Agent 与 MCP"对我做 20 分钟闭卷连环问：从"Agent 和 Workflow 有什么区别"开始，依次深入到 Agent Loop 回填规则、停止条件和死循环检测、工具错误回传、Tool Registry、危险工具审批、MCP 架构与传输鉴权、LangGraph 的 Checkpoint 和 interrupt、多 Agent 取舍。一次只问一个问题，我答完先指出漏掉的关键点（不要直接给答案），再追问一层；如果我只讲概念不讲 YokeAgent 里的做法，要追问"你项目里具体怎么做的"。最后打分（满分 10 分）并列出 3 个最该补的点。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 297 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day296](../Day296/README.md) ｜ [总目录](../INDEX.md) ｜ [Day298 →](../Day298/README.md)
