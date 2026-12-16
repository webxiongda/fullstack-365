# Day 166 · 和手写状态机怎么选

> 第 24 周 · LangGraph 可控工作流 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-06-04（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能把检索、审查等流程做成子图挂进父图，分清"共享 key 直接挂"和"状态不同在函数里转换"两种方式，并避开 reducer 重复合并的坑

**为什么值得学**：图一大就需要拆模块和分工，子图是 LangGraph 的"组件化"；后面多 Agent（第 24 周）每个 Agent 就是一个子图

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. LangGraph 子图有哪两种接法？
2. 子图和 reducer 有什么坑？
3. 子图里的持久化和中断怎么处理？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 子图 subgraph | 一张编译好的图，被当成另一张图的一个节点来用 |
| 共享 key | 父图和子图的 State 有同名字段，子图可以直接读写，不用转换 |
| 状态转换 | 子图 State 和父图完全不同时，在父图节点函数里手动"父 → 子"传参、"子 → 父"取结果 |
| 命名空间 ns | 流式事件里标明这个事件来自哪一层子图，形如 `("retrieve:任务id",)` |
| Command.PARENT | 子图节点里返回 `Command(graph=Command.PARENT, goto=...)`，直接跳到父图的某个节点 |
| input / output schema | `StateGraph(State, input_schema=..., output_schema=...)`，限定一张图对外收什么、吐什么 |

**结论**：子图就是"图里套图"。和父图**共享字段**时，把编译好的子图直接 `add_node("retrieve", retrieve_graph)`；**字段不同**时，写一个普通节点函数，在里面 `sub.invoke(转换后的输入)` 再把结果映射回父状态。前者省事，后者边界清楚。以 langgraph==1.3.2 为准。

**1. 两种挂法对比**

|  | 直接挂编译好的子图 | 节点函数里调用子图 |
| --- | --- | --- |
| 写法 | `pg.add_node("retrieve", retrieve_graph)` | `def review(s): out = review_graph.invoke({...}); return {...}` |
| 状态要求 | 子图 State 和父图至少有公共 key | 完全不要求，自己转换 |
| 流式里能看到子图节点吗 | 能（`subgraphs=True`） | 能，同样会冒泡上来 |
| 适合 | 团队内部拆分、同一份状态的流程 | 复用别人写的图、隔离内部细节 |

今天代码的输出里，检索子图的 rewrite、search 和审查子图的 lint 都出现在流里，前缀是 `子图 retrieve` / `子图 review`，说明两种挂法的内部事件都能被父图看到。

**2. 坑：共享的 reducer 字段会被重复合并**

`docs` 在父子图里都是 `Annotated[list, operator.add]`。子图跑完会把**它的完整 docs** 作为更新交回父图，父图再用 add 合并一次。输入里 docs 是空列表时看不出问题；如果父图里已经有 `["old"]`，实际跑出来是：

```
['old', 'old', 'doc:q#1', 'doc:q#2']    ← old 被加了两次（1.3.2 实测）
```

解决办法：① 子图用自己的字段名（比如 `new_docs`），父图节点再合并；② 给子图设 `output_schema`，只往外吐需要的字段；③ 改成第二种挂法，在函数里只返回增量。

**3. 持久化和中断**

- checkpointer 只需要传给**父图**的 compile，子图自动沿用，子图内部的每一步也会被记下来。
- 子图里也能调 `interrupt()`，暂停会冒泡到最外层，恢复时同样用父图的 thread_id 和 `Command(resume=...)`。
- 查看子图内部状态：`app.get_state(cfg, subgraphs=True)`，在 `tasks` 里能拿到子图的快照。

**4. 子图跳回父图**

```
def router(state) -> Command:
    # 子图里的节点：决定把任务交给父图的 coder 节点（多 Agent handoff 的基础）
    return Command(graph=Command.PARENT, goto="coder", update={"handoff": "需要写代码"})
```

这就是第 24 周 Handoff 的底层机制，先有个印象。

**5. 什么时候该拆子图**

- 一张图超过 10 个节点，或者有一段流程会在多个地方复用（检索、审查、总结）。
- 不同的人负责不同的部分，各自写单测：子图可以单独 `invoke`，不用拉起整张图。
- 不要为了拆而拆：只有 3 个节点的流程拆成子图，只会多一层状态映射和调试成本。

**前端类比**：共享 key 直接挂像子组件直接用父组件的 Context；节点函数里调用像通过 props 传进去、通过回调拿结果，边界更清楚。ns 命名空间像 React DevTools 里的组件路径。

**在 YokeAgent 里**：检索（改写 + 多路召回 + rerank）做成 retrieve 子图，被问答 Agent 和研发 Agent 共用；审查子图负责检查引用来源和敏感词；第 24 周的多 Agent 里，每个 Agent 都是一个子图。

**面试这样答：**LangGraph 的子图就是把编译好的图当成节点。父子图有共享字段时直接 add_node 挂上去，子图能直接读写这些字段；状态不同时在节点函数里调用子图，自己做输入输出转换，边界更清楚。checkpointer 只给父图配，子图自动沿用，子图里的 interrupt 也会冒泡到外层。我踩过一个坑：共享的列表字段带了 add reducer，子图会把完整列表交回父图再合并一次，导致重复，所以子图要么用独立字段、要么限定 output_schema。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day143_subgraph.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 166        # 打开这一天
node study-days/day.js 166 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with langgraph==1.3.2 --with langgraph-checkpoint-sqlite==3.2.0 python day143_subgraph.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 8 | `class Parent` |
| 15 | `def rewrite()` |
| 19 | `def search()` |
| 32 | `class Review` |
| 37 | `def lint()` |
| 48 | `def answer()` |
| 52 | `def review()` |

### 分段参考（共 14 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 子图：检索子图共享父图的 key，直接当节点挂上去；审查子图状态不同，在节点函数里做输入输出转换
import operator
from typing import Annotated, TypedDict
```

#### 第 2 段 · 原文件第 5 行

```python
from langgraph.graph import END, START, StateGraph
```

#### 第 3 段 · 原文件第 8～11 行

```python
class Parent(TypedDict):
    question: str
    docs: Annotated[list[str], operator.add]
    answer: str
```

#### 第 4 段 · 原文件第 14～16 行

```python
# ---- 子图 1：检索（和父图共享 question / docs）----
def rewrite(s: Parent) -> dict:
    return {"question": s["question"].replace("咋", "如何")}  # 假模型：查询改写
```

#### 第 5 段 · 原文件第 19～20 行

```python
def search(s: Parent) -> dict:
    return {"docs": [f"doc:{s['question']}#1", f"doc:{s['question']}#2"]}
```

#### 第 6 段 · 原文件第 23～28 行

```python
rg = StateGraph(Parent)
rg.add_node("rewrite", rewrite)
rg.add_node("search", search)
rg.add_edge(START, "rewrite")
rg.add_edge("rewrite", "search")
retrieve_graph = rg.compile()
```

#### 第 7 段 · 原文件第 31～34 行

```python
# ---- 子图 2：审查（自己的状态，和父图没有公共 key）----
class Review(TypedDict):
    draft: str
    issues: list[str]
```

#### 第 8 段 · 原文件第 37～38 行

```python
def lint(s: Review) -> dict:
    return {"issues": [] if "来源" in s["draft"] else ["缺少引用来源"]}
```

#### 第 9 段 · 原文件第 41～44 行

```python
vg = StateGraph(Review)
vg.add_node("lint", lint)
vg.add_edge(START, "lint")
review_graph = vg.compile()
```

#### 第 10 段 · 原文件第 47～49 行

```python
# ---- 父图 ----
def answer(s: Parent) -> dict:
    return {"answer": f"{s['question']}：见 {len(s['docs'])} 篇文档"}
```

#### 第 11 段 · 原文件第 52～55 行

```python
def review(s: Parent) -> dict:
    out = review_graph.invoke({"draft": s["answer"], "issues": []})  # 父状态 → 子状态
    fixed = s["answer"] + "（来源：" + "、".join(s["docs"]) + "）" if out["issues"] else s["answer"]
    return {"answer": fixed}  # 子状态 → 父状态
```

#### 第 12 段 · 原文件第 58～66 行

```python
pg = StateGraph(Parent)
pg.add_node("retrieve", retrieve_graph)  # 编译好的子图直接当节点
pg.add_node("answer", answer)
pg.add_node("review", review)
pg.add_edge(START, "retrieve")
pg.add_edge("retrieve", "answer")
pg.add_edge("answer", "review")
pg.add_edge("review", END)
app = pg.compile()
```

#### 第 13 段 · 原文件第 68～70 行

```python
for ns, update in app.stream({"question": "咋做断点续跑", "docs": [], "answer": ""}, stream_mode="updates", subgraphs=True):
    where = "父图" if not ns else "子图 " + ns[0].split(":")[0]  # ns 里带随机 task id，只取节点名
    print(where, "|", list(update)[0], "->", list(update.values())[0])
```

#### 第 14 段 · 原文件第 72～74 行

```python
final = app.invoke({"question": "咋做断点续跑", "docs": [], "answer": ""})
print("最终答案:", final["answer"])
print("父图节点:", sorted(n for n in app.get_graph().nodes if not n.startswith("__")))
```

### 参考输出（你的程序最后应该打印出这些）

```text
子图 retrieve | rewrite -> {'question': '如何做断点续跑'}
子图 retrieve | search -> {'docs': ['doc:如何做断点续跑#1', 'doc:如何做断点续跑#2']}
父图 | retrieve -> {'question': '如何做断点续跑', 'docs': ['doc:如何做断点续跑#1', 'doc:如何做断点续跑#2'], 'answer': ''}
父图 | answer -> {'answer': '如何做断点续跑：见 2 篇文档'}
子图 review | lint -> {'issues': ['缺少引用来源']}
父图 | review -> {'answer': '如何做断点续跑：见 2 篇文档（来源：doc:如何做断点续跑#1、doc:如何做断点续跑#2）'}
最终答案: 如何做断点续跑：见 2 篇文档（来源：doc:如何做断点续跑#1、doc:如何做断点续跑#2）
父图节点: ['answer', 'retrieve', 'review']
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 今天代码，父图 docs 初始为 ["old"]，检索子图追加 2 篇
app.invoke({"question": "q", "docs": ["old"], "answer": ""})["docs"]
```

- A. ['old', 'doc:q#1', 'doc:q#2']
- B. ['old', 'old', 'doc:q#1', 'doc:q#2']
- C. ['doc:q#1', 'doc:q#2']

<details><summary>答案与解析</summary>

**正确答案：B**。子图把自己的完整 docs（含 old）交回父图，父图的 operator.add 再合并一次，old 出现两次。

</details>

### 2. 先作答

父图和子图的 State 没有任何公共字段，应该怎么接入？

- A. 直接 add_node 挂编译好的子图
- B. 在父图节点函数里调用 sub.invoke，自己做输入输出转换
- C. 子图不能接入，只能合并成一张图

<details><summary>答案与解析</summary>

**正确答案：B**。没有公共 key 时，直接挂上去子图读不到任何输入，要在函数里转换。

</details>

### 3. 先作答

给有子图的应用加持久化，checkpointer 要传给谁？

- A. 只传给父图的 compile，子图自动沿用
- B. 父图和每个子图都要各传一个
- C. 只传给子图

<details><summary>答案与解析</summary>

**正确答案：A**。父图编译时传 checkpointer，子图执行时会沿用父图的，子图内部状态也会被记录。

</details>

### 4. 先作答

流式输出里子图事件的 ns 形如 ("retrieve:一串id",)，为什么今天代码只取冒号前面？

- A. 冒号后面是随机的 task id，打印出来每次都不一样
- B. 冒号后面是密钥
- C. 冒号后面是父图名字

<details><summary>答案与解析</summary>

**正确答案：A**。task id 每次运行都不同，打印它会让输出不确定，只取节点名即可。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. LangGraph 子图有哪两种接法？</summary>

有共享字段时把编译好的子图直接 add_node；状态不同时在节点函数里调用 sub.invoke，自己做父 → 子、子 → 父的转换。

</details>

<details><summary>2. 子图和 reducer 有什么坑？</summary>

共享的 add 列表字段，子图会把完整列表交回父图再合并一次，造成重复；用独立字段、output_schema 或只返回增量解决。

</details>

<details><summary>3. 子图里的持久化和中断怎么处理？</summary>

checkpointer 只给父图配，子图自动沿用；子图里的 interrupt 冒泡到外层，用父图的 thread_id 恢复；get_state(subgraphs=True) 看子图内部状态。

</details>

## 动手任务

在今天代码基础上：① 复现 docs 重复的问题（初始 docs 传 `["old"]`），再用"子图写 `new_docs`、父图节点合并"的方式修掉，打印修复后的 docs；② 给 review 子图加一个 `fix` 节点和条件边：有 issues 时进 fix 补来源，没有就结束，把补来源的逻辑从父图挪进子图；③ 单独 `invoke` 一次 review 子图，证明它能脱离父图单测。交付：代码 + 输出截图。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 LangGraph 子图：共享 key 直接挂、状态不同在函数里转换，还发现了 reducer 字段重复合并的坑（代码在下面）。请你像架构评审一样问我：YokeAgent 里哪些流程适合拆成子图、哪些不该拆、子图之间怎么约定接口。每次只问一个问题，让我先回答，你再指出考虑不周的地方，不要直接给出设计方案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 166 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day165](../Day165/README.md) ｜ [总目录](../INDEX.md) ｜ [Day167 →](../Day167/README.md)
