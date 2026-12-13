# Day 163 · Handoff 与路由

> 第 24 周 · Multi-Agent 模式 ｜ 阶段 P3 · Agent 核心
> 日期：2027-05-25（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能区分路由、Handoff、子 Agent 当工具三种交接方式，会用 transfer_to_xxx 工具实现 Handoff，并处理上下文过滤、交接权限和来回踢皮球

**为什么值得学**：客服、助手类产品几乎都是"前台分诊 + 专业 Agent 接手"；OpenAI Agents SDK、Swarm 的核心就是 Handoff，面试常问"多个 Agent 之间怎么交接、上下文怎么传"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 路由、Handoff、子 Agent 当工具有什么区别？
2. Handoff 要管好哪三件事？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Router 路由 | 开头分类一次，决定走哪个分支，之后不再改（第 159 天的 Routing 模式） |
| Handoff 交接 | 当前 Agent 把**对话控制权**整个交给另一个 Agent，之后由对方直接回复用户 |
| transfer_to_xxx | Handoff 的常见实现：把"交给某某"包装成一个工具，模型调用它就表示要交接 |
| 输入过滤 input filter | 交接时决定把哪些历史带给下一个 Agent，比如去掉内部工具调用细节 |
| 踢皮球 ping-pong | A 交给 B、B 又交回 A，来回转却没人解决 |

**结论**：多个 Agent 之间交接有三种方式。**路由**是开头分一次；**Handoff** 是把控制权交出去，对方接着跟用户聊；**子 Agent 当工具**是"借用"一下，结果还回来，控制权不变。Handoff 用工具调用实现最自然，但要管好三件事：**带哪些上下文、谁能交给谁、最多交几次**。

**1. 三种方式对比**

|  | 路由 Router | Handoff 交接 | 子 Agent 当工具 |
| --- | --- | --- | --- |
| 谁做决定 | 代码规则或一次分类调用 | 当前 Agent 自己（调用 transfer 工具） | 主 Agent（调用工具） |
| 控制权 | 一开始就定了 | 转移给新 Agent，由它回复用户 | 始终在主 Agent 手里 |
| 能不能中途改 | 不能 | 能，可以继续往下交接 | 能，主 Agent 可以再调别的 |
| 典型场景 | 工单分类、意图分发 | 客服：前台 → 退款专员 → 技术支持 | Supervisor 调研究员查资料 |

**2. Handoff 就是一个工具调用**：第 10 周学过 Tool Calling，Handoff 只是把工具的含义换成"交给谁"。triage Agent 的工具列表里有 `transfer_to_billing`、`transfer_to_tech`，模型返回这个 tool_call，Runtime 就切换当前 Agent。OpenAI Agents SDK 里写法是 `Agent(name="triage", handoffs=[billing_agent])`，它自动生成名为 `transfer_to_billing` 的工具（以 openai-agents 0.27.0 为准，第 25 周细讲）。

**3. 上下文带多少**

- **全部带上**：最简单，但上一个 Agent 的内部推理、工具结果会干扰新 Agent，还浪费 token。
- **过滤**：只带用户消息和交接说明（今天代码的 `handoff_filter`），OpenAI Agents SDK 提供了 `handoff_filters.remove_all_tools`。
- **摘要**：交接时让当前 Agent 写一段"交接单"：用户是谁、要什么、已经做了什么。最省 token，也最像真人交班。

**4. 交接权限**：不是谁都能交给谁。把允许的交接画成一张有向图（triage 可以交给 billing 和 tech，billing 只能交回 triage），不在图里的交接直接拒绝。今天代码用每个 Agent 的 `tools` 列表表达这张图。这和第 18 周的工具权限是一回事：交接也是一种权限。

**5. 防止踢皮球**：今天代码故意让 tech 把"报错"推给 billing，billing 又推回 triage，第 3 次交接后达到 `MAX_HANDOFFS` 转人工，并打印完整的交接链 `triage -> tech -> billing -> triage`。除了次数上限，还可以检测"同一个 Agent 出现两次"就停。交接链要写进 Trace，事后能看出是哪个 Agent 的提示词写得不清楚。

**6. 在 LangGraph 里**：每个 Agent 是一个节点（或子图），交接工具执行时返回 `Command(goto="billing", update=...)`；如果 Agent 是子图，要跳到父图的另一个节点，用 `Command(goto=..., graph=Command.PARENT)`。

**前端类比**：路由像 **react-router 的路由表**，进来就决定渲染哪个页面；Handoff 像页面里点"转人工客服"，整个会话切到另一个组件接管；子 Agent 当工具像调用一个 hook 拿结果，页面还是原来的页面。

**在 YokeAgent 里**：Agent 配置里有 `handoffs` 字段声明能交给谁；Runtime 在交接时执行输入过滤、记录交接链、检查次数上限；前端对话里显示"已为你转接到退款专员"。

**面试这样答：**多 Agent 之间我分三种交接：路由是开头分类一次；Handoff 是把对话控制权交给另一个 Agent，由它继续回复用户；子 Agent 当工具是借用一下，结果返回给主 Agent。Handoff 我用 transfer_to_xxx 工具实现，交接时做三件事：过滤或摘要上下文，只带用户消息和交接单；按交接权限图检查能不能交；限制交接次数并检测循环，超过就转人工，交接链记进 Trace。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day163_handoff.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 163        # 打开这一天
node study-days/day.js 163 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day163_handoff.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 8 | `class Agent` |
| 13 | `def respond()` |
| 20 | `def transfer()` |
| 34 | `def handoff_filter()` |
| 39 | `def run()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# Handoff：当前 Agent 调用 transfer_to_xxx 工具，把"对话控制权 + 过滤后的历史"交给另一个 Agent
from dataclasses import dataclass, field
```

#### 第 2 段 · 原文件第 4 行

```python
MAX_HANDOFFS = 3
```

#### 第 3 段 · 原文件第 7～11 行

```python
@dataclass
class Agent:
    name: str
    tools: list[str]
    script: dict[str, dict] = field(default_factory=dict)   # 假模型：关键词 -> 固定的 tool_call / 回复
```

#### 第 4 段 · 原文件第 13～17 行

```python
    def respond(self, user_msg: str) -> dict:
        for kw, out in self.script.items():
            if kw in user_msg:
                return out
        return {"content": f"[{self.name}] 这个问题我处理不了"}
```

#### 第 5 段 · 原文件第 20～21 行

```python
def transfer(to: str) -> dict:
    return {"tool_call": {"name": f"transfer_to_{to}", "arguments": {"reason": f"需要 {to} 处理"}}}
```

#### 第 6 段 · 原文件第 24～31 行

```python
AGENTS = {
    "triage": Agent("triage", ["transfer_to_billing", "transfer_to_tech"],
                    {"退款": transfer("billing"), "报错": transfer("tech")}),
    "billing": Agent("billing", ["refund", "transfer_to_triage"],
                     {"退款": {"content": "[billing] 订单 1024 已退款 99 元"}, "报错": transfer("triage")}),
    "tech": Agent("tech", ["search_logs", "transfer_to_billing"],
                  {"报错": transfer("billing")}),   # 故意写错：tech 把报错又推给 billing
}
```

#### 第 7 段 · 原文件第 34～36 行

```python
def handoff_filter(history: list[dict]) -> list[dict]:
    # 交接时只带用户消息和交接说明，丢掉上一个 Agent 的内部工具细节，省 token 也防串味
    return [m for m in history if m["role"] in ("user", "handoff")]
```

#### 第 8 段 · 原文件第 39～54 行

```python
def run(user_msg: str) -> None:
    current, history, hops = "triage", [{"role": "user", "content": user_msg}], []
    while True:
        out = AGENTS[current].respond(user_msg)
        call = out.get("tool_call")
        if not call:
            print(f"  {' -> '.join(['triage', *hops])} | {out['content']}")
            return
        target = call["name"].removeprefix("transfer_to_")
        if f"transfer_to_{target}" not in AGENTS[current].tools:
            print(f"  拒绝：{current} 没有交接给 {target} 的权限")
            return
        if len(hops) >= MAX_HANDOFFS:
            print(f"  交接 {len(hops)} 次仍未解决，转人工：{' -> '.join(['triage', *hops])}")
            return
        history.append({"role": "tool", "content": f"{current} 内部推理和工具结果"})
```

#### 第 9 段 · 原文件第 55～58 行

```python
        history.append({"role": "handoff", "content": f"{current} -> {target}：{call['arguments']['reason']}"})
        hops.append(target)
        current = target
        print(f"  {target} 收到 {len(handoff_filter(history))} 条上下文（原始 {len(history)} 条）")
```

#### 第 10 段 · 原文件第 61～63 行

```python
for q in ["我要退款，订单 1024", "页面报错 500", "你们公司在哪"]:
    print(f"用户：{q}")
    run(q)
```

### 参考输出（你的程序最后应该打印出这些）

```text
用户：我要退款，订单 1024
  billing 收到 2 条上下文（原始 3 条）
  triage -> billing | [billing] 订单 1024 已退款 99 元
用户：页面报错 500
  tech 收到 2 条上下文（原始 3 条）
  billing 收到 3 条上下文（原始 5 条）
  triage 收到 4 条上下文（原始 7 条）
  交接 3 次仍未解决，转人工：triage -> tech -> billing -> triage
用户：你们公司在哪
  triage | [triage] 这个问题我处理不了
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码，用户问"页面报错 500"
# 最后一行输出是？
```

- A. tech 给出排查结果
- B. 交接 3 次仍未解决，转人工：triage -&gt; tech -&gt; billing -&gt; triage
- C. 拒绝：tech 没有交接给 billing 的权限

<details><summary>答案与解析</summary>

**正确答案：B**。tech 的工具里有 transfer_to_billing，交接被允许；billing 又交回 triage，triage 再想交给 tech 时已经交接 3 次，转人工。

</details>

### 2. 看代码，猜输出

```python
# "我要退款"这次，billing 收到几条上下文？
#   billing 收到 ? 条上下文（原始 3 条）
```

- A. 1
- B. 2
- C. 3

<details><summary>答案与解析</summary>

**正确答案：B**。历史里有用户消息、triage 的内部工具结果、交接说明 3 条，过滤掉 tool 后剩 2 条。

</details>

### 3. 先作答

Handoff 和"子 Agent 当工具"最大的区别？

- A. Handoff 不用工具调用
- B. Handoff 转移对话控制权，由新 Agent 直接回复用户；当工具时结果返回给主 Agent，控制权不变
- C. 没有区别

<details><summary>答案与解析</summary>

**正确答案：B**。这是两者的本质区别，决定了谁来跟用户说最后一句话。

</details>

### 4. 先作答

OpenAI Agents SDK 0.27.0 里 Agent(name="triage", handoffs=[billing]) 会给 triage 生成什么工具名？

- A. handoff_billing
- B. transfer_to_billing
- C. billing

<details><summary>答案与解析</summary>

**正确答案：B**。实际运行 handoff(billing).tool_name 得到 transfer_to_billing。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 路由、Handoff、子 Agent 当工具有什么区别？</summary>

路由开头分一次不再改；Handoff 把对话控制权交给新 Agent；当工具是借用，结果返回主 Agent，控制权不变。

</details>

<details><summary>2. Handoff 要管好哪三件事？</summary>

上下文带多少（过滤或交接单摘要）、交接权限（谁能交给谁）、交接次数和循环检测（超限转人工，交接链进 Trace）。

</details>

## 动手任务

在今天代码基础上：① 加一个"同一个 Agent 在交接链里出现第二次就停"的检测，对比它和 `MAX_HANDOFFS` 哪个先触发；② 把 `handoff_filter` 换成"交接单"：交接时生成一条 `{"role": "handoff", "content": "用户要 X，已做 Y"}`，新 Agent 只收到用户消息 + 交接单；③ 修好 tech 的脚本，让"页面报错 500"由 tech 直接回复。交付：代码 + 运行输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天用纯 Python 模拟了多 Agent 的 Handoff（transfer_to_xxx 工具、上下文过滤、交接次数上限），代码如下（粘贴）。请你扮演做智能客服平台的面试官，给我一个"用户先问退款、中途又问发票、最后投诉"的场景，让我设计 Agent 划分和交接规则，并追问上下文怎么传、怎么防止踢皮球。一次一个问题，不要直接给出设计方案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 163 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day162](../Day162/README.md) ｜ [总目录](../INDEX.md) ｜ [Day164 →](../Day164/README.md)
