# Day 156 · 任务分解与依赖图

> 第 23 周 · 规划与反思 ｜ 阶段 P3 · Agent 核心
> 日期：2027-05-18（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能把复杂任务拆成带依赖的 DAG：校验依赖和环、分批并行、算关键路径，并在某个节点失败时只跳过它的下游

**为什么值得学**：多步任务里很多步骤互不依赖，串行跑白白浪费时间；YokeAgent 的任务调度和多 Agent 并行都建立在依赖图上，这也是 LLMCompiler 这类方案的核心

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 为什么要把计划做成 DAG 而不是列表？
2. 拿到模型生成的 DAG 要校验什么？
3. 节点失败后怎么处理？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| DAG 有向无环图 | 节点是子任务，箭头表示"谁依赖谁"，并且不能绕回来形成环 |
| 拓扑排序 | 把 DAG 排成一个顺序，保证每个任务都排在它依赖的任务后面 |
| 关键路径 | 耗时最长的那条依赖链，决定了整个任务最快多久能做完 |
| 扇出 / 扇入 | 一个任务完成后同时派出多个任务（fan-out），多个任务都完成后再汇总（fan-in） |
| graphlib | Python 3.9+ 标准库，`TopologicalSorter` 做拓扑排序和环检测 |

**结论**：昨天的计划是一个**列表**，只能一步接一步；今天把计划升级成**依赖图**，没有依赖关系的步骤可以同时跑。拆任务时要求模型给每个子任务写上 `deps`，拿到后先校验（依赖存在、没有环），再按"就绪就执行"的方式调度。

**1. 怎么拆才算拆得好**

- **可独立验证**：每个子任务都有明确的输出（一份资料、一个文件、一个数字），能判断它做没做完。
- **一个执行者能完成**：一个子任务交给一个工具或一个子 Agent，不要出现"调研并实现并测试"这种大包。
- **依赖写清楚**：只写直接依赖，不写间接依赖（A→B→C，C 只写依赖 B）。
- **粒度适中**：经验上 3～10 个节点。太多了规划本身容易出错，调度和展示也乱。

让模型输出的格式：

```
[{"id": "查竞品", "deps": ["需求拆解"], "agent": "researcher", "expect": "3 个竞品的功能对比表"},
 {"id": "写方案", "deps": ["查竞品", "估算成本"], "agent": "writer", "expect": "方案文档"}]
```

**2. 拿到计划先校验（今天代码的 check）**

- 依赖了不存在的任务：`graphlib` 不会报错，它会把不认识的名字当成新节点自动加进去，所以要自己检查。
- 有环：`static_order()` 抛 `CycleError`，`e.args[1]` 是环上的节点。把环原样告诉 Planner 让它重新规划。
- 其他：节点数超上限、agent 不在白名单、两个任务 id 重复。

**3. 怎么调度**

| 方式 | 做法 | 优缺点 |
| --- | --- | --- |
| 按层分批（今天的 batches） | 每次取出所有就绪任务，`gather` 一起跑完，再取下一批 | 好理解、好展示；一批里最慢的任务会拖住下一批 |
| 就绪即执行 | 任何一个任务完成就 `ts.done(t)`，马上把新就绪的任务派出去 | 总耗时更短，接近关键路径；实现稍复杂，需要一个任务完成事件队列 |

今天的例子：串行要 12 秒，并行最少 9 秒，正好是关键路径"需求拆解 → 查技术方案 → 估算成本 → 写方案"（2+4+1+2）。想让整体更快，只能优化关键路径上的任务，优化"查竞品"没用。

**4. 失败怎么传播**：一个节点失败，它的**下游**全部跳过（标 skipped），不相关的分支照常完成。代码里"查技术方案"失败后，"查竞品"仍然是 ok。之后可以：对失败节点重试、让 Planner 只针对失败的子图重规划、或者降级（没有成本估算也先出一版方案，标注缺失）。

**5. 前端类比**：这就是 **Turborepo / Nx 的任务管道**：`"build": {"dependsOn": ["^build"]}` 先构建依赖包，没有依赖关系的包并行构建；某个包构建失败，依赖它的包不会再构建。pnpm 安装依赖、webpack 的模块图也是同一个思路。

**6. 在 LangGraph 里怎么表达**：静态的依赖可以直接画成图：`add_edge("需求拆解", "查竞品")`，汇合用 `add_edge(["查竞品", "估算成本"], "写方案")`（两个都完成才执行，第 165 天的代码会用到）。动态的、由模型生成的 DAG，一般写一个调度节点，用 `Send` 把就绪任务扇出给执行节点（第 164 天）。

**在 YokeAgent 里**：每个子任务是一条 Step 记录，带 `deps` 和 `status`（pending / running / ok / failed / skipped），调度器就绪即执行；前端用依赖图展示进度，关键路径高亮。

**面试这样答：**复杂任务我让 Planner 输出带依赖的子任务列表，构成一个 DAG。执行前先校验：依赖是否存在、有没有环、节点数和执行者是否合法，有问题就把错误交回 Planner 重规划。调度用拓扑排序，没有依赖关系的任务并行执行，整体耗时取决于关键路径。某个节点失败时只跳过它的下游，其余分支照常完成，再针对失败的部分重试或重规划。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day156_task_dag.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 156        # 打开这一天
node study-days/day.js 156 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day156_task_dag.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 15 | `def check()` |
| 24 | `def batches()` |
| 35 | `def critical_path()` |
| 44 | `def run()` |
| 47 | `def one()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 任务分解成 DAG：校验依赖 → 分批并行 → 算关键路径 → 某个节点失败时只跳过它的下游
import asyncio
from graphlib import CycleError, TopologicalSorter
```

#### 第 2 段 · 原文件第 5～12 行

```python
# 规划模型输出的子任务：id -> (依赖, 预计耗时秒)
TASKS: dict[str, tuple[list[str], int]] = {
    "需求拆解": ([], 2),
    "查竞品": (["需求拆解"], 3),
    "查技术方案": (["需求拆解"], 4),
    "估算成本": (["查技术方案"], 1),
    "写方案": (["查竞品", "估算成本"], 2),
}
```

#### 第 3 段 · 原文件第 15～21 行

```python
def check(tasks: dict[str, tuple[list[str], int]]) -> list[str]:
    errors = [f"{t} 依赖了不存在的 {d}" for t, (deps, _) in tasks.items() for d in deps if d not in tasks]
    try:
        tuple(TopologicalSorter({t: deps for t, (deps, _) in tasks.items()}).static_order())
    except CycleError as e:
        errors.append(f"有环: {' -> '.join(e.args[1])}")
    return errors
```

#### 第 4 段 · 原文件第 24～32 行

```python
def batches(tasks: dict[str, tuple[list[str], int]]) -> list[list[str]]:
    ts = TopologicalSorter({t: deps for t, (deps, _) in tasks.items()})
    ts.prepare()
    out = []
    while ts.is_active():
        ready = sorted(ts.get_ready())   # 同一批没有互相依赖，可以并行
        out.append(ready)
        ts.done(*ready)
    return out
```

#### 第 5 段 · 原文件第 35～41 行

```python
def critical_path(tasks: dict[str, tuple[list[str], int]]) -> tuple[int, list[str]]:
    finish: dict[str, tuple[int, list[str]]] = {}
    for t in TopologicalSorter({t: deps for t, (deps, _) in tasks.items()}).static_order():
        deps, cost = tasks[t]
        best = max((finish[d] for d in deps), default=(0, []))
        finish[t] = (best[0] + cost, best[1] + [t])
    return max(finish.values())
```

#### 第 6 段 · 原文件第 44～54 行

```python
async def run(tasks: dict[str, tuple[list[str], int]], fail: str) -> dict[str, str]:
    status: dict[str, str] = {}
    for batch in batches(tasks):
        async def one(t: str) -> None:
            if any(status[d] != "ok" for d in tasks[t][0]):
                status[t] = "skipped"            # 上游失败，下游不执行
            else:
                await asyncio.sleep(0)           # 真实项目这里调子 Agent / 工具
                status[t] = "failed" if t == fail else "ok"
        await asyncio.gather(*(one(t) for t in batch))
    return status
```

#### 第 7 段 · 原文件第 57～67 行

```python
print("校验:", check(TASKS) or "通过")
bad = {**TASKS, "需求拆解": (["写方案"], 2)}
print("坏计划:", check(bad))
print("坏计划2:", check({"写方案": (["调研"], 1)}))
for i, b in enumerate(batches(TASKS), 1):
    print(f"第 {i} 批: {b}")
total, path = critical_path(TASKS)
print(f"串行总耗时: {sum(c for _, c in TASKS.values())}s，并行最少: {total}s")
print("关键路径:", " -> ".join(path))
result = asyncio.run(run(TASKS, fail="查技术方案"))
print("查技术方案失败后:", {k: result[k] for k in sorted(result)})
```

### 参考输出（你的程序最后应该打印出这些）

```text
校验: 通过
坏计划: ['有环: 需求拆解 -> 查竞品 -> 写方案 -> 需求拆解']
坏计划2: ['写方案 依赖了不存在的 调研']
第 1 批: ['需求拆解']
第 2 批: ['查技术方案', '查竞品']
第 3 批: ['估算成本']
第 4 批: ['写方案']
串行总耗时: 12s，并行最少: 9s
关键路径: 需求拆解 -> 查技术方案 -> 估算成本 -> 写方案
查技术方案失败后: {'估算成本': 'skipped', '写方案': 'skipped', '查技术方案': 'failed', '查竞品': 'ok', '需求拆解': 'ok'}
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
for i, b in enumerate(batches(TASKS), 1): ...
# 第 2 批打印什么？
```

- A. 第 2 批: ['查竞品', '查技术方案']
- B. 第 2 批: ['查技术方案', '查竞品']
- C. 第 2 批: ['查技术方案', '查竞品', '估算成本']

<details><summary>答案与解析</summary>

**正确答案：B**。第 2 批是只依赖"需求拆解"的两个任务；代码里对 get_ready() 的结果做了 sorted，中文按 Unicode 码点排序，"技"排在"竞"前面。估算成本依赖查技术方案，要等第 3 批。

</details>

### 2. 先作答

print(check({"写方案": (["调研"], 1)}))

- A. []，graphlib 自动处理
- B. ['写方案 依赖了不存在的 调研']
- C. 抛出 CycleError

<details><summary>答案与解析</summary>

**正确答案：B**。graphlib 遇到不认识的依赖会当成新节点加进去，不会报错，所以代码里自己检查依赖是否存在。

</details>

### 3. 看代码，猜输出

```python
# "查技术方案"失败后
result["查竞品"], result["写方案"]
```

- A. ('ok', 'skipped')
- B. ('skipped', 'skipped')
- C. ('ok', 'failed')

<details><summary>答案与解析</summary>

**正确答案：A**。查竞品不依赖查技术方案，照常完成；写方案间接依赖它（经过估算成本），被跳过。

</details>

### 4. 先作答

想让今天的任务整体更快完成，优化哪个任务没有用？

- A. 查技术方案
- B. 估算成本
- C. 查竞品

<details><summary>答案与解析</summary>

**正确答案：C**。查竞品不在关键路径上（它 3 秒，同一批的查技术方案 4 秒 + 估算成本 1 秒），缩短它不影响总耗时。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么要把计划做成 DAG 而不是列表？</summary>

列表只能串行；DAG 写明依赖，没有依赖的步骤可以并行，总耗时降到关键路径；失败时也能只跳过下游。

</details>

<details><summary>2. 拿到模型生成的 DAG 要校验什么？</summary>

依赖是否存在、有没有环（CycleError）、节点数上限、执行者白名单、id 是否重复；不通过就把错误交回 Planner 重规划。

</details>

<details><summary>3. 节点失败后怎么处理？</summary>

只把它的下游标记为 skipped，无关分支照常完成；再对失败节点重试、对失败子图重规划或降级输出。

</details>

## 动手任务

在今天代码基础上：① 把 `batches` 改成"就绪即执行"：用 `asyncio.sleep(耗时 / 10)` 模拟执行，每个任务完成就 `ts.done(t)` 并派出新就绪的任务，最后打印每个任务的完成顺序；② 验证总耗时接近关键路径（只打印"总耗时约 0.9 秒"这类取整后的结论即可）；③ 给 `check` 加一条"节点数超过 8 个就拒绝"。交付：代码 + 运行输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了把 Agent 的计划做成 DAG 并行调度，代码如下（粘贴）。请你当代码评审，问我：模型生成的依赖图不可信时要校验哪些东西、按层调度和就绪即执行的区别、节点失败后的处理策略。每次只问一个问题，听完我的回答再指出漏掉的点，不要直接给完整答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 156 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day155](../Day155/README.md) ｜ [总目录](../INDEX.md) ｜ [Day157 →](../Day157/README.md)
