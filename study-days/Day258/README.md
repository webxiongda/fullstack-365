# Day 258 · 项目 M37：YokeDev：需求分析与方案设计

> 第 37 周 · 系统设计（上） ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-08-28（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M37：用 LangGraph 搭出 YokeDev 的前两个阶段：输入一段需求 → 需求拆解（功能 + 验收标准）→ 技术方案（数据模型 + 接口）→ 人工确认（可打回重做、可直接修改）→ 方案存成 Markdown 入库

**为什么值得学**：YokeDev 是简历上第二个主项目，面试官会问"你的研发 Agent 和让模型一次写完有什么区别"；分阶段 + 每阶段人可介入 + 产出可追溯，就是答案，今天把它的骨架落地

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M37 的 YokeDev 有哪几个阶段？
2. 人工确认支持哪两种介入？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**。目标是 **M37：YokeDev 需求分析与方案设计**，技术栈 **LangGraph**（以 1.3.2 为准）。交付物：输入一段需求 → 需求拆解 → 技术方案文档，人工确认后进入下一步。验收标准（和"项目"页一致）：① 需求拆解输出结构化的功能列表和验收标准；② 技术方案包含数据模型和接口；③ 人工可以修改方案后再继续；④ 方案存为 Markdown 并入库。这周学的系统设计框架，今天就让 Agent 来用：需求澄清 → 方案。

**第 1 步：定义阶段和状态（25 分钟）**

```
class State(TypedDict, total=False):
    requirement: str          # 用户输入的原始需求
    features: list[dict]      # 需求拆解：[{id, name, acceptance: [...]}]
    design: dict              # 技术方案：{tables: {...}, apis: [...]}
    feedback: str             # 人工打回时的意见
    log: list[str]            # 阶段流转记录，前端时间线用
```

**关键点**：每个阶段的产出都是**结构化数据**，Markdown 只是最后渲染出来给人看的。这样下一个阶段（M38 编码）能直接读 `features[].acceptance` 生成测试。**坑**：直接让模型输出一大段 Markdown，后面的阶段就只能再用模型去"读"它，误差会一层层放大。

**第 2 步：需求拆解节点 analyze（30 分钟）**

用 Structured Output（第 10 周）让模型返回功能列表，用 Pydantic 校验：每个功能必须有 id、名称和**至少一条可验证的验收标准**（"邮箱唯一""返回 201"，而不是"好用"）。校验失败就带着错误信息重试，最多 2 次（第 10 周的校验失败重试）。提示词里要求模型把不确定的地方列成"待确认问题"，而不是自己脑补。

**第 3 步：方案设计节点 design（30 分钟）**

输入是功能列表 + 人工意见（如果有），输出数据模型（表、字段）和接口列表。提示词里放上项目的技术栈约束（FastAPI + PostgreSQL + SQLAlchemy 2.0），可以把仓库的 Repo Map（第 35 周）摘要一起给模型，让方案贴合现有代码。**坑**：feedback 没有传给 design，打回后模型给出一模一样的方案。

**第 4 步：人工确认节点 review（30 分钟）**

```
def review(s: State) -> Command[Literal["design", "save"]]:
    decision = interrupt({"stage": "design", "tables": s["design"]["tables"]})
    if decision["action"] == "redo":       # 打回：带意见回到 design
        return Command(goto="design", update={"feedback": decision["feedback"]})
    edited = {**s["design"], **decision.get("edit", {})}   # 人直接改方案
    return Command(goto="save", update={"design": edited})
```

两种人工介入都要支持：**打回**（写意见，让模型重做）和**直接改**（人改完就算数，不再经过模型）。`interrupt` 需要 Checkpointer，练习用 `InMemorySaver`，YokeAgent 里换成 M21 的 PostgreSQL Checkpointer，审批三天也不丢。**坑**：恢复时 review 节点会从头重新执行，所以 interrupt 前面不要放有副作用的代码（第 256 天）。

**第 5 步：渲染 Markdown 并入库（25 分钟）**

save 节点把结构化数据渲染成 Markdown，写入 `design_docs(run_id, version, markdown)`，同一个 run 再次保存就是 version + 1。正式项目里用 PostgreSQL，表里再加 `approved_by` 和结构化的 JSON 列，方便 M38 读取。今天的代码用 SQLite 演示。

**第 6 步：接到 YokeAgent（30 分钟）**

- YokeDev 的一次运行就是 YokeAgent 的一个 Run，thread_id 用 run_id；暂停时 Run 状态是 waiting（第 254 天的状态机）。
- 前端用 M32 的审批组件展示 interrupt 的 payload：功能列表、表结构、接口列表，提供"打回 + 意见"和"编辑后通过"两个按钮。
- 恢复接口：`POST /runs/{id}/resume`，body 就是 decision，后端调用 `graph.invoke(Command(resume=decision), config)`。

**第 7 步：测试（20 分钟）**：pytest 至少覆盖三条路径：直接通过；打回一次再通过；人工编辑后通过，检查入库的 Markdown 里有编辑后的内容。假模型按阶段返回固定 JSON，测试才稳定。

下面的代码是这条链路的**最小可运行版本**：第一次暂停时人打回（"users 表加 phone"），design 重新生成；第二次暂停时人直接加了一个删除接口后通过；最后打印阶段流转和入库的 Markdown。

**常见坑汇总**：产出只有 Markdown 没有结构化数据；验收标准写成不可验证的形容词；打回意见没传给模型；没有 Checkpointer 就调 interrupt 报错；恢复时用了不同的 thread_id，从头跑了一遍。

**面试这样答：**YokeDev 不是让模型一次写完，而是像真实研发一样分阶段：先把需求拆成带验收标准的功能列表，再出数据模型和接口方案，每个阶段的产出都是结构化数据。方案阶段用 LangGraph 的 interrupt 停下来等人确认，人可以写意见打回让模型重做，也可以直接改方案后通过；确认后的方案渲染成 Markdown 带版本入库。下一阶段直接读结构化的验收标准生成测试，阶段之间不靠模型去"读"文档。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day258_m37_yokedev_design.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 258        # 打开这一天
node study-days/day.js 258 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with langgraph==1.3.2 python day258_m37_yokedev_design.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 11 | `def fake_llm()` |
| 21 | `class State` |
| 29 | `def analyze()` |
| 35 | `def design()` |
| 40 | `def review()` |
| 52 | `def save()` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# M37 YokeDev：需求 → 需求拆解 → 技术方案 → 人工确认（可打回 / 可改）→ Markdown 入库（假模型，langgraph 1.3.2）
import json
import sqlite3
from typing import Literal, TypedDict
```

#### 第 2 段 · 原文件第 6～8 行

```python
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, interrupt
```

#### 第 3 段 · 原文件第 11～18 行

```python
def fake_llm(stage: str, payload: dict) -> str:
    # 假模型：按阶段返回固定 JSON；收到人工意见时给出修订版（真实项目这里是结构化输出调用）
    if stage == "analyze":
        return json.dumps([{"id": "F1", "name": "创建用户", "acceptance": ["邮箱唯一", "返回 201"]},
                           {"id": "F2", "name": "用户列表", "acceptance": ["分页 20 条"]}], ensure_ascii=False)
    fields = ["id", "email", "created_at"] + (["phone"] if "phone" in payload.get("feedback", "") else [])
    return json.dumps({"tables": {"users": fields},
                       "apis": ["POST /users", "GET /users?page="]}, ensure_ascii=False)
```

#### 第 4 段 · 原文件第 21～26 行

```python
class State(TypedDict, total=False):
    requirement: str
    features: list[dict]
    design: dict
    feedback: str
    log: list[str]
```

#### 第 5 段 · 原文件第 29～32 行

```python
def analyze(s: State) -> dict:
    features = json.loads(fake_llm("analyze", {"req": s["requirement"]}))
    assert all(f["acceptance"] for f in features), "每个功能都要有验收标准"   # 结构校验，失败就重试
    return {"features": features, "log": s.get("log", []) + ["analyze"]}
```

#### 第 6 段 · 原文件第 35～37 行

```python
def design(s: State) -> dict:
    d = json.loads(fake_llm("design", {"features": s["features"], "feedback": s.get("feedback", "")}))
    return {"design": d, "log": s["log"] + ["design"]}
```

#### 第 7 段 · 原文件第 40～45 行

```python
def review(s: State) -> Command[Literal["design", "save"]]:
    decision = interrupt({"stage": "design", "tables": s["design"]["tables"]})   # 暂停，等人
    if decision["action"] == "redo":
        return Command(goto="design", update={"feedback": decision["feedback"], "log": s["log"] + ["review:redo"]})
    edited = {**s["design"], **decision.get("edit", {})}                        # 人直接改方案
    return Command(goto="save", update={"design": edited, "log": s["log"] + ["review:approve"]})
```

#### 第 8 段 · 原文件第 48～49 行

```python
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE design_docs(run_id TEXT, version INT, markdown TEXT)")
```

#### 第 9 段 · 原文件第 52～60 行

```python
def save(s: State, config) -> dict:
    lines = ["# 技术方案：" + s["requirement"], "## 功能与验收标准"]
    lines += [f"- {f['id']} {f['name']}：{'；'.join(f['acceptance'])}" for f in s["features"]]
    lines += ["## 数据模型"] + [f"- {t}({', '.join(c)})" for t, c in s["design"]["tables"].items()]
    lines += ["## 接口"] + [f"- {a}" for a in s["design"]["apis"]]
    run_id = config["configurable"]["thread_id"]
    version = db.execute("SELECT COUNT(*) FROM design_docs WHERE run_id = ?", (run_id,)).fetchone()[0] + 1
    db.execute("INSERT INTO design_docs VALUES (?, ?, ?)", (run_id, version, "\n".join(lines)))
    return {"log": s["log"] + ["save"]}
```

#### 第 10 段 · 原文件第 63～71 行

```python
g = StateGraph(State)
for name, fn in [("analyze", analyze), ("design", design), ("review", review), ("save", save)]:
    g.add_node(name, fn)
g.add_edge(START, "analyze")
g.add_edge("analyze", "design")
g.add_edge("design", "review")
g.add_edge("save", END)
app = g.compile(checkpointer=InMemorySaver())
cfg = {"configurable": {"thread_id": "dev-run-1"}}
```

#### 第 11 段 · 原文件第 73～80 行

```python
out = app.invoke({"requirement": "用户管理 CRUD"}, cfg)
print("暂停 1:", out["__interrupt__"][0].value)
out = app.invoke(Command(resume={"action": "redo", "feedback": "users 表加 phone"}), cfg)
print("暂停 2:", out["__interrupt__"][0].value)
edit = {"apis": ["POST /users", "GET /users?page=", "DELETE /users/{id}"]}
out = app.invoke(Command(resume={"action": "approve", "edit": edit}), cfg)
print("阶段流转:", " -> ".join(out["log"]))
print(db.execute("SELECT markdown FROM design_docs WHERE run_id = 'dev-run-1'").fetchone()[0])
```

### 参考输出（你的程序最后应该打印出这些）

```text
暂停 1: {'stage': 'design', 'tables': {'users': ['id', 'email', 'created_at']}}
暂停 2: {'stage': 'design', 'tables': {'users': ['id', 'email', 'created_at', 'phone']}}
阶段流转: analyze -> design -> review:redo -> design -> review:approve -> save
# 技术方案：用户管理 CRUD
## 功能与验收标准
- F1 创建用户：邮箱唯一；返回 201
- F2 用户列表：分页 20 条
## 数据模型
- users(id, email, created_at, phone)
## 接口
- POST /users
- GET /users?page=
- DELETE /users/{id}
```

## 本周项目里程碑 M37

**YokeDev：需求分析与方案设计** ｜ 技术栈：LangGraph

输入一段需求 → 需求拆解 → 技术方案文档，人工确认后进入下一步

验收标准：

- [ ] 需求拆解输出结构化的功能列表和验收标准
- [ ] 技术方案包含数据模型和接口
- [ ] 人工可以修改方案后再继续
- [ ] 方案存为 Markdown 并入库

**面试讲法**：YokeDev 不是让模型一次写完，而是像真实研发一样分阶段，每个阶段都有人可以介入。

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，"阶段流转"这一行是？

- A. analyze -&gt; design -&gt; review:approve -&gt; save
- B. analyze -&gt; design -&gt; review:redo -&gt; design -&gt; review:approve -&gt; save
- C. analyze -&gt; review:redo -&gt; design -&gt; save

<details><summary>答案与解析</summary>

**正确答案：B**。第一次暂停被打回，回到 design 重新生成；第二次暂停人工编辑后通过，进入 save。

</details>

### 2. 先作答

# 最终入库的 Markdown 里，"## 接口"下面有几条？

- A. 2 条
- B. 3 条
- C. 4 条

<details><summary>答案与解析</summary>

**正确答案：B**。假模型给了 POST /users 和 GET /users?page= 两条，人工编辑时加了 DELETE /users/{id}，共 3 条。

</details>

### 3. 先作答

为什么每个阶段的产出要用结构化数据（JSON），而不是直接让模型写 Markdown？

- A. JSON 更省 token
- B. 下一个阶段可以直接读取（例如用验收标准生成测试），不用再让模型去"读"文档，误差不会累积
- C. Markdown 不能入库

<details><summary>答案与解析</summary>

**正确答案：B**。结构化产出是阶段之间的契约，Markdown 只是渲染给人看的视图。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M37 的 YokeDev 有哪几个阶段？</summary>

analyze（需求拆解：功能 + 验收标准）→ design（数据模型 + 接口）→ review（interrupt 等人：打回重做或直接编辑）→ save（渲染 Markdown 入库，带版本）。

</details>

<details><summary>2. 人工确认支持哪两种介入？</summary>

打回：带意见用 Command(goto="design") 让模型重做；直接改：人改完的方案直接合并进 state 进入 save，不再经过模型。

</details>

## 动手任务

按上面 7 步完成 M37，提交到 YokeAgent 仓库的 `yokedev/` 目录。要求：

1. 用一个真实需求跑通（推荐"用户管理 CRUD"，第 40 周端到端演示也用它），把入库的 Markdown 放进 `docs/yokedev/m37-sample.md`。
2. pytest 覆盖"直接通过""打回一次""人工编辑"三条路径，跑一遍 `uv run pytest -q` 截图。
3. README 加一节"YokeDev 阶段设计"，画出 analyze → design → review → save 的图，说明每个阶段的输入输出。

**验收标准**（和"项目"页一致）：① 需求拆解输出结构化的功能列表和验收标准；② 技术方案包含数据模型和接口；③ 人工可以修改方案后再继续；④ 方案存为 Markdown 并入库。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeDev 的 M37：LangGraph 的 analyze → design → review（interrupt）→ save 四个节点，人可以打回或直接编辑方案，方案渲染成 Markdown 入库。下面是我的 State 定义、review 节点和一份生成的方案（粘贴）。请你像资深面试官做项目深挖：追问"为什么不让模型一次写完""验收标准怎么保证可验证""人改过的方案和模型重做的方案怎么区分""恢复时节点重放会不会出问题"。一次一个问题，只指出我回答里的漏洞，不要替我回答。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 258 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day257](../Day257/README.md) ｜ [总目录](../INDEX.md) ｜ [Day259 →](../Day259/README.md)
