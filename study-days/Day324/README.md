# Day 324 · 面试复盘（四）

> 第 47 周 · 投递与面试（二） ｜ 阶段 P6 · 投递与面试
> 日期：2027-11-02（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：用一份"项目深挖面"示例面经做复盘：能顺着"断点续跑"这一个亮点接住 7 层追问，讲清 Checkpoint 存什么、崩溃窗口在哪、幂等键怎么生成、第三方不支持幂等怎么办

**为什么值得学**：项目深挖是转型候选人最容易挂的一轮：面试官会挑简历上最亮的一句往下挖，挖到第三、四层答不出"为什么"，就会被判断为"项目是照着教程做的"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 为什么 Checkpoint 不能保证工具不重复？
2. 幂等键怎么生成？
3. 项目深挖每个亮点要准备什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 项目深挖面 | 面试官盯住你简历上的一个项目或一句亮点，一层层追问实现细节、原因和边界 |
| 崩溃窗口 | "副作用已经发生、但进度还没记下来"的那一小段时间，崩在这里就会重复执行 |
| 幂等键 | 给每次副作用一个固定编号，同一个编号第二次来就直接返回第一次的结果 |
| 至少一次 | 保证任务不丢，但可能执行多次；要靠幂等把"多次"变成"效果上一次" |
| 对账 / 查询确认 | 对方不支持幂等时，重试前先查"上次到底成功没有"，再决定要不要重做 |

**结论**：项目深挖不怕你没做过所有东西，怕的是**说不清自己做过的东西为什么这样做**。准备方法是：对简历上每个亮点，自己先往下问 5～7 层，每层都准备"**做法 + 原因 + 边界 / 代价**"三句话。下面是一份**为教学整理的示例面经**。

#### 示例面经：Agent 开发岗一面项目深挖（40 分钟）

简历原句："基于 LangGraph Checkpoint 实现断点续跑，进程被杀后从最后一步恢复，已执行工具不重复（12 个崩溃场景测试全部通过）"。示例候选人前两层答得很好，第 3 层开始只会说"LangGraph 自带的"，第 5 层答不出，面试官评价"用过但没想透"。

#### 追问链 + 标准答案

| 层 | 追问 | 标准答案（做法 + 原因 + 边界） |
| --- | --- | --- |
| 1 | 断点续跑怎么做的？ | 每个节点执行完，把 State 和"下一步是谁"写进 Checkpoint（PostgreSQL）；Worker 重启后按 thread_id 读最新 Checkpoint 继续。原因是长任务几十步，从头跑既慢又贵 |
| 2 | Checkpoint 里存什么？ | 消息历史、业务状态、待执行节点、步数和 token 计数；不存大文件，只存引用。太大会拖慢每一步的写入 |
| 3 | 工具执行完、Checkpoint 还没写就崩了呢？ | 这就是崩溃窗口：恢复后会**重新执行这一步**，所以必须是"至少一次 + 幂等"。今天的代码演示了这个窗口：没有幂等键时邮件发了 2 封 |
| 4 | 幂等键怎么生成？ | 用 `run_id + 步骤序号 + 工具名`（必要时加参数哈希），**重放时能算出同一个值**；不能用随机 UUID 或时间戳，否则每次都是新键 |
| 5 | 第三方 API 不支持幂等键呢？ | 三种办法：① 调用前在本地写"意图记录"，恢复时先**查询对方确认**是否已成功；② 能拿到对方的业务单号就用单号去重；③ 实在不能确认的高危操作（转账、发通知给客户）转人工确认 |
| 6 | 重放时模型输出不一样怎么办？ | 已完成步骤的模型输出也存在 Checkpoint 里，恢复时**直接用记录**，不重新调用模型；只有崩溃那一步会重新调用，所以这一步之后的路径可能变，这是可接受的 |
| 7 | 怎么证明它真的可靠？ | 12 个崩溃场景的测试：在每个节点前后注入异常、杀进程，断言恢复后最终状态一致、外部副作用次数等于 1；放进 CI |

#### 这份面经暴露的三类问题

| 症状 | 面试官的判断 | 补强 |
| --- | --- | --- |
| "LangGraph 自带的" | 只会用框架，不懂原理 | 能脱离框架讲清机制，今天的代码就是不用框架的版本 |
| 第 5 层沉默 | 没考虑过真实外部系统 | 准备"查询确认 + 人工兜底"的说法和一个例子 |
| 说不出测试怎么做 | "12 个场景"可能是编的 | 把测试文件名和一个用例背下来，能现场打开仓库 |

#### 自己出追问链的方法

```
亮点原句：____________________
第 1 层  怎么做的？           -> 做法
第 2 层  数据 / 状态长什么样？ -> 数据结构
第 3 层  最坏情况会怎样？     -> 失败模式（崩溃、并发、超时）
第 4 层  为什么这样设计？     -> 原因 + 放弃的方案
第 5 层  外部条件变了呢？     -> 边界（第三方、规模、成本）
第 6 层  有什么代价？         -> 取舍
第 7 层  怎么证明？           -> 测试 / 数据 / 线上指标
```

面试时注意三点：每层先给一句结论再展开；不会的层直说"这一层我没做，我会这样设计……"，比硬编强得多；全程说"我"做了什么，不要说"我们"。

**今天的代码**：不依赖 LangGraph 的最小断点续跑：Checkpoint 只在副作用成功后推进，在"工具执行完、Checkpoint 未写"处注入崩溃。对比开关幂等键时邮件发出的数量。

**面试这样答：**（题目：你的断点续跑怎么保证工具不重复执行？）Checkpoint 只能保证"不丢"，保证不了"不重复"，因为工具执行完、Checkpoint 还没写的时候崩溃，恢复后这一步一定会再执行一次。所以我把语义定成至少一次加幂等：每次工具调用用 run_id、步骤序号和工具名生成幂等键，重放时能算出同一个键，工具层先查键再执行。对不支持幂等的第三方，调用前先记意图，恢复时先查询对方确认；转账这类无法确认的操作转人工。我用 12 个注入崩溃的测试验证，副作用次数都是 1。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day324_resume_idem.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 324        # 打开这一天
node study-days/day.js 324 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day324_resume_idem.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 5 | `class Crash` |
| 10 | `class World` |
| 15 | `def send_email()` |
| 28 | `def run()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 项目深挖面最爱问的窗口：工具执行完、Checkpoint 还没写，进程就崩了
from dataclasses import dataclass, field
```

#### 第 2 段 · 原文件第 5～6 行

```python
class Crash(Exception):
    pass
```

#### 第 3 段 · 原文件第 9～13 行

```python
@dataclass
class World:
    """外部世界：真的会产生副作用的系统，例如发邮件、扣配额"""
    emails: list[str] = field(default_factory=list)
    seen_keys: dict[str, str] = field(default_factory=dict)  # 幂等键 -> 第一次的结果
```

#### 第 4 段 · 原文件第 15～22 行

```python
    def send_email(self, to: str, key: str | None) -> str:
        if key is not None and key in self.seen_keys:
            return self.seen_keys[key] + "（幂等命中，未重发）"
        self.emails.append(to)
        result = f"sent#{len(self.emails)}"
        if key is not None:
            self.seen_keys[key] = result
        return result
```

#### 第 5 段 · 原文件第 25 行

```python
STEPS = [("plan", ""), ("send_email", "ops@yoke.dev"), ("summarize", "")]
```

#### 第 6 段 · 原文件第 28～39 行

```python
def run(run_id: str, ckpt: dict[str, int], world: World, use_key: bool, crash_at: int | None) -> None:
    start = ckpt.get(run_id, 0)  # 从最后一个已提交的 Checkpoint 继续
    for i in range(start, len(STEPS)):
        name, arg = STEPS[i]
        if name == "send_email":
            key = f"{run_id}:{i}:send_email" if use_key else None  # 键由 run + 步骤决定，不能随机
            print(f"  step {i} {name} -> {world.send_email(arg, key)}")
        else:
            print(f"  step {i} {name} -> ok")
        if crash_at == i:
            raise Crash(f"在 step {i} 之后、写 Checkpoint 之前崩溃")
        ckpt[run_id] = i + 1  # 副作用成功后才推进 Checkpoint
```

#### 第 7 段 · 原文件第 42～52 行

```python
for use_key in (False, True):
    print(f"== 幂等键：{'开' if use_key else '关'} ==")
    ckpt: dict[str, int] = {}
    world = World()
    try:
        run("run-7", ckpt, world, use_key, crash_at=1)
    except Crash as e:
        print(f"  💥 {e}，Checkpoint 记录下次从 step {ckpt['run-7']} 开始")
    print("  -- Worker 重启，从 Checkpoint 恢复 --")
    run("run-7", ckpt, world, use_key, crash_at=None)
    print(f"  邮件实际发出 {len(world.emails)} 封")
```

### 参考输出（你的程序最后应该打印出这些）

```text
== 幂等键：关 ==
  step 0 plan -> ok
  step 1 send_email -> sent#1
  💥 在 step 1 之后、写 Checkpoint 之前崩溃，Checkpoint 记录下次从 step 1 开始
  -- Worker 重启，从 Checkpoint 恢复 --
  step 1 send_email -> sent#2
  step 2 summarize -> ok
  邮件实际发出 2 封
== 幂等键：开 ==
  step 0 plan -> ok
  step 1 send_email -> sent#1
  💥 在 step 1 之后、写 Checkpoint 之前崩溃，Checkpoint 记录下次从 step 1 开始
  -- Worker 重启，从 Checkpoint 恢复 --
  step 1 send_email -> sent#1（幂等命中，未重发）
  step 2 summarize -> ok
  邮件实际发出 1 封
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
# 关闭幂等键时，恢复后邮件一共发了几封？
```

- A. 0 封
- B. 1 封
- C. 2 封
- D. 3 封

<details><summary>答案与解析</summary>

**正确答案：C**。崩溃发生在 send_email 之后、写 Checkpoint 之前，恢复时从 step 1 重跑，再发一封，共 2 封。

</details>

### 2. 先作答

下面哪个适合作为工具调用的幂等键？

- A. uuid4()
- B. 当前时间戳
- C. run_id + 步骤序号 + 工具名
- D. 模型返回的 tool_call id（每次调用都不同）

<details><summary>答案与解析</summary>

**正确答案：C**。幂等键必须在重放时能重新算出同一个值；随机值和时间戳每次都变，起不到去重作用。

</details>

### 3. 先作答

对方 API 不支持幂等键，恢复时这一步怎么处理最稳？

- A. 直接重试
- B. 直接跳过
- C. 先查询对方确认上次是否成功，高危且无法确认的转人工
- D. 把超时调大

<details><summary>答案与解析</summary>

**正确答案：C**。"查询确认 + 人工兜底"，直接重试可能重复，直接跳过可能漏做。

</details>

### 4. 先作答

恢复时，已完成步骤的模型输出应该怎么处理？

- A. 重新调用模型生成
- B. 用 Checkpoint 里记录的输出
- C. 随机选一个
- D. 丢弃

<details><summary>答案与解析</summary>

**正确答案：B**。重放已完成步骤要用记录，保证路径确定、不重复花钱；只有崩溃那一步会重新调用。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么 Checkpoint 不能保证工具不重复？</summary>

工具执行完、Checkpoint 未写时崩溃，恢复会重跑这一步；所以语义是至少一次，靠幂等键把重复变成无副作用。

</details>

<details><summary>2. 幂等键怎么生成？</summary>

run_id + 步骤序号 + 工具名（必要时加参数哈希），重放能算出同一个值，不能用随机数或时间戳。

</details>

<details><summary>3. 项目深挖每个亮点要准备什么？</summary>

自己往下问 5～7 层，每层准备做法、原因、边界 / 代价三句话，最后一层是测试或数据证据。

</details>

## 动手任务

① 从你的简历挑 2 个最亮的句子，按"自己出追问链"模板各写 7 层，每层 3 句话；② 标出你答得最虚的一层，去仓库里找到对应的代码或测试文件路径，写在旁边；③ 把今天代码的 `STEPS` 改成你项目里真实的一个流程（例如"建沙箱 → 部署 → 发通知"），把崩溃点移到不同步骤再跑，看幂等键在哪一步起作用。交付：`docs/interview/review-04-deep-dive.md`（私有笔记）+ 修改后代码的运行输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一位 Agent 平台方向的技术面试官，正在做 30 分钟的项目深挖。我的简历原句是："（粘贴一句亮点）"。规则：只围绕这一句往下追问，至少 6 层，从"怎么做的"一直问到"怎么证明"；每次只问一个问题，我答完后你只说"继续"或追问下一层，不要提示、不要给标准答案；如果我说"我们"而不是"我"，或者答案里没有原因和代价，请当场指出。结束后告诉我答到第几层开始变虚，以及你作为面试官会怎么判断我的真实水平。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 324 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day323](../Day323/README.md) ｜ [总目录](../INDEX.md) ｜ [Day325 →](../Day325/README.md)
