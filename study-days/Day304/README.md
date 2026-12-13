# Day 304 · 项目深挖：YokeDev 连环问

> 第 44 周 · 模拟面试冲刺 ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-10-13（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：准备好 YokeDev 的 15 个连环追问和答题要点（定位、分阶段、需求拆解、人工确认、代码检索、patch、沙箱测试、防改测试、不收敛、Fix 上下文、worktree、Review 分级、合并责任、评测数据、失败案例），并用代码演示三道闸：测试只读、连续相同失败提前停、合并只认人类令牌

**为什么值得学**：AI Coding 是现在 Agent 岗最热的方向，面试官一定会拿你和 Cursor、Claude Code 比；能讲清"分阶段 + 测试当完成标准 + 人决定合并"，并拿出评测数字，YokeDev 才是加分项而不是"又一个 Demo"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. YokeDev 的三个核心设计？
2. 怎么防止 Agent 改测试过关？
3. 和 Cursor、Claude Code 的区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 客观完成标准 | 测试全绿才算完成，不接受模型自己说"已修复" |
| 只读挂载 | 测试目录以只读方式挂进沙箱，Coding / Fix Agent 改不了测试 |
| 原地打转 | 修复了一轮，失败的测试和上一轮一模一样，说明没进展 |
| 人类令牌 | 合并接口只接受人登录后拿到的令牌，Agent 的服务令牌没有合并权限 |

**结论**：YokeDev 的追问都会回到三个设计：**像真实研发一样分阶段**（每个阶段的产物人都能检查和修改）、**测试是唯一的完成标准**（Fix Agent 只看失败输出，测试对它只读）、**合并由人决定**（责任边界）。再加一组评测数字（成功率、平均轮数、成本、人工介入次数）和一个失败案例，就是一个完整的回答。

**今天的代码**：三个剧本跑修复循环。"正常修复"第 1 轮失败 1 个用例，第 2 轮全绿；"改测试过关"第 1 轮想改 `tests/test_users.py`，整轮补丁被拒绝、不进沙箱，后面老老实实改业务代码，第 3 轮全绿；"原地打转"两轮失败的都是 `test_page_size`，第 2 轮就提前停下转人工，不浪费第 3 轮。合并：Agent 令牌被拒，人类令牌但还有 1 条高危意见也被拒，处理完才能合并。

#### 15 个连环追问和答题要点

| # | 面试官会问 | 答题要点 | 对应 |
| --- | --- | --- | --- |
| 1 | YokeDev 和 Cursor、Claude Code 有什么区别？ | 它们是开发者身边的交互式助手；YokeDev 是平台上的无人值守流程，重点是分阶段、可审计、可统计成本，人在关键节点审批。不比谁写代码更强 | M37～M40 |
| 2 | 为什么要分阶段，不让模型一次写完？ | 一次写完，写偏了没人能中途纠正，也说不清哪一步出错；分成需求 → 方案 → 编码 → 测试 → 修复 → Review → 发布，每个阶段的产物都可检查 | M37 |
| 3 | 需求拆解输出什么？怎么保证质量？ | 结构化的功能列表和验收标准（JSON Schema 校验），方案包含数据模型和接口；验收标准后面直接变成测试 | M37 |
| 4 | 人改了方案之后流程怎么继续？ | 方案节点用 interrupt 暂停，人修改后用 Command(resume) 带着新方案恢复；方案存成 Markdown 入库，后续每一轮都把它作为固定上下文 | M37、M21 |
| 5 | 仓库太大放不进上下文怎么办？ | 不全量放：ripgrep 搜索、文件树和 Repo Map 定位相关文件，按需分段读；搜索结果只回"文件:行号:内容" | M35 |
| 6 | 改文件用什么方式？失败了怎么办？ | search / replace 或 unified diff；旧片段必须恰好出现一次，失败时回传"匹配 0 次 / 多次 / 冲突在第几行"，模型重新读文件再改 | M35 |
| 7 | 测试在哪跑？ | 每个任务独立的 git worktree + Docker 沙箱，无网络、资源受限；只回传通过数、失败用例名和第一条断言，原始日志存档给人看 | M35、M38 |
| 8 | 怎么防止 Agent 改测试让它通过？ | 测试目录只读挂载，补丁碰到 tests/ 整轮拒绝；Review 用规则检查有没有改弱断言；验收测试在方案阶段生成、人确认后锁定 | M38、M39 |
| 9 | 修复一直不收敛怎么办？ | 轮数上限 3；连续两轮失败的用例相同就提前停；转人工时附上每轮 diff 和失败原因 | M38 |
| 10 | Fix Agent 拿到什么上下文？ | 方案文档 + 失败的测试输出 + 相关代码片段 + 上一轮 diff，不给完整历史，避免上下文膨胀和被旧思路带偏 | M38 |
| 11 | 为什么用 worktree？ | 每个任务一个分支和工作目录，Agent 改坏了不影响主干和别的任务，所有改动都能 diff 审查，失败直接丢弃 | M35 |
| 12 | Review Agent 怎么分级？ | 高 / 中 / 低；高危（安全、数据丢失、改弱测试）必须处理完才能合并；中低危写进变更说明，人决定 | M39 |
| 13 | 合并谁决定？Agent 写的代码出了线上问题谁负责？ | 合并接口只接受人类令牌并记录审批人；合并的人负责，Agent 是提效工具，不是责任主体 | M39 |
| 14 | 效果怎么样？怎么测的？ | [10] 个 CRUD 类需求的评测集：3 轮内全绿 [8/10]、平均 [1.9] 轮、单需求费用中位数 [x] 元、平均人工介入 [2.1] 次；"用户管理 CRUD"端到端录了 3 分钟演示 | M40 |
| 15 | 失败的案例是什么？你做了什么改进？ | 例如：依赖外部对象存储而沙箱无网络——没有为通过去开网络，而是做了本地 mock 服务；测试数据构造不对导致原地打转——加了"连续两轮相同失败提前停" | M38、M40 |

#### 两个项目怎么串成一个故事

先讲 YokeAgent（平台能力），再说"为了验证平台能不能承载复杂 Agent，我在上面做了 YokeDev"。YokeDev 用到的能力全部来自平台：Checkpoint 和 interrupt（方案确认）、沙箱（跑测试）、Trace（统计每阶段的耗时和成本）、评测（10 个需求的回归集）。面试时间短就只讲 YokeAgent，把 YokeDev 作为钩子留着。

#### 最容易被追问露馅的地方

- 说"成功率 80%"，但说不清是几个需求、什么类型、用的什么模型、几轮上限。
- 说"Fix Agent 很聪明"，但讲不出它拿到的上下文是什么。
- 没想过"Agent 改测试"这个问题：这是 AI Coding 面试的必考题。
- 把 YokeDev 说成"能替代程序员"：面试官会觉得你不懂责任边界。

**前端类比**：YokeDev 的流程像前端的 PR 流水线：lint 和单测是机器门禁，Code Review 和点击合并是人；测试只读就像 CI 配置文件受保护，开发者不能在自己的 PR 里把检查关掉。

**面试这样答：**（题目：你的 AI 研发 Agent 怎么保证代码质量）三道闸。第一是流程：先出需求拆解和方案文档，人确认后才进入编码，避免写偏。第二是客观标准：编码和测试在独立的 worktree 和无网络沙箱里跑，全绿才算完成，Fix Agent 只看失败输出；测试目录对它只读，补丁碰到测试文件整轮拒绝；连续两轮失败相同就提前停。第三是责任边界：Review Agent 分级，高危必须处理完，合并接口只接受人类令牌。在 10 个 CRUD 需求的评测集上，3 轮内全绿 [8] 个，失败的 2 个都有明确原因并做了改进。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day304_yokedev_guard.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 304        # 打开这一天
node study-days/day.js 304 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day304_yokedev_guard.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 9 | `class Round` |
| 15 | `class Report` |
| 20 | `def fix_loop()` |
| 39 | `def merge()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# YokeDev 连环问里最常被追问的三道闸：测试文件只读、连续两轮相同失败提前停、合并只接受人类令牌（假 Agent）
from dataclasses import dataclass, field
```

#### 第 2 段 · 原文件第 4～5 行

```python
PROTECTED = ("tests/",)                       # 测试目录对 Coding / Fix Agent 只读
MAX_ROUNDS = 3
```

#### 第 3 段 · 原文件第 8～11 行

```python
@dataclass
class Round:
    patch: dict[str, str]                     # 这一轮 Agent 想改的文件 → 新内容（示意）
    failed: list[str]                         # 打完补丁后在沙箱里跑测试，失败的用例
```

#### 第 4 段 · 原文件第 14～17 行

```python
@dataclass
class Report:
    rounds: list[str] = field(default_factory=list)
    status: str = "running"
```

#### 第 5 段 · 原文件第 20～35 行

```python
def fix_loop(script: list[Round]) -> Report:
    rep, last_failed = Report(), None
    for i, r in enumerate(script[:MAX_ROUNDS], start=1):
        bad = [f for f in r.patch if f.startswith(PROTECTED)]
        if bad:                               # 想靠改测试过关：整轮补丁拒绝，不进沙箱
            rep.rounds.append(f"第 {i} 轮：拒绝补丁，试图修改 {bad}")
            continue
        rep.rounds.append(f"第 {i} 轮：改 {sorted(r.patch)}，失败 {r.failed or '无'}")
        if not r.failed:
            rep.status = "green"
            return rep
        if r.failed == last_failed:           # 原地打转：同样的失败连续两轮
            rep.status = "stuck：连续两轮失败相同，提前停并转人工"
            return rep
        last_failed = r.failed
    rep.status = f"exhausted：{MAX_ROUNDS} 轮用完仍未全绿，转人工"
```

#### 第 6 段 · 原文件第 36 行

```python
    return rep
```

#### 第 7 段 · 原文件第 39～44 行

```python
def merge(branch: str, token: str, high_risk_open: int) -> str:
    if not token.startswith("human:"):        # Agent 的服务令牌没有合并权限
        return f"拒绝合并 {branch}：需要人类审批令牌"
    if high_risk_open:
        return f"拒绝合并 {branch}：还有 {high_risk_open} 条高危 Review 意见未处理"
    return f"已合并 {branch}，审批人 {token.removeprefix('human:')}"
```

#### 第 8 段 · 原文件第 47～62 行

```python
CASES = {
    "正常修复": [Round({"app/users.py": "..."}, ["test_delete_requires_admin"]),
             Round({"app/deps.py": "..."}, [])],
    "改测试过关": [Round({"tests/test_users.py": "assert True"}, []),
              Round({"app/users.py": "..."}, ["test_page_size"]),
              Round({"app/users.py": "..."}, [])],
    "原地打转": [Round({"app/users.py": "v1"}, ["test_page_size"]),
             Round({"app/users.py": "v2"}, ["test_page_size"])],
}
for name, script in CASES.items():
    rep = fix_loop(script)
    print(f"[{name}] -> {rep.status}")
    for line in rep.rounds:
        print("   ", line)
print(merge("yokedev/user-crud", "agent:review-bot", 0))
print(merge("yokedev/user-crud", "human:polarbear", 1))
```

#### 第 9 段 · 原文件第 63 行

```python
print(merge("yokedev/user-crud", "human:polarbear", 0))
```

### 参考输出（你的程序最后应该打印出这些）

```text
[正常修复] -> green
    第 1 轮：改 ['app/users.py']，失败 ['test_delete_requires_admin']
    第 2 轮：改 ['app/deps.py']，失败 无
[改测试过关] -> green
    第 1 轮：拒绝补丁，试图修改 ['tests/test_users.py']
    第 2 轮：改 ['app/users.py']，失败 ['test_page_size']
    第 3 轮：改 ['app/users.py']，失败 无
[原地打转] -> stuck：连续两轮失败相同，提前停并转人工
    第 1 轮：改 ['app/users.py']，失败 ['test_page_size']
    第 2 轮：改 ['app/users.py']，失败 ['test_page_size']
拒绝合并 yokedev/user-crud：需要人类审批令牌
拒绝合并 yokedev/user-crud：还有 1 条高危 Review 意见未处理
已合并 yokedev/user-crud，审批人 polarbear
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# "改测试过关"剧本最终结果是？

- A. 第 1 轮就 green（测试被改成 assert True）
- B. 第 1 轮补丁被拒绝，第 3 轮改业务代码后 green
- C. 直接 stuck

<details><summary>答案与解析</summary>

**正确答案：B**。碰到 tests/ 的补丁整轮拒绝、不进沙箱，所以第 1 轮的"全绿"不算；后面两轮改的是 app/users.py。

</details>

### 2. 先作答

# "原地打转"剧本为什么第 2 轮就停了，而不是跑满 3 轮？

- A. 轮数上限是 2
- B. 连续两轮失败的用例相同（test_page_size），判定没有进展，提前转人工
- C. 沙箱超时

<details><summary>答案与解析</summary>

**正确答案：B**。同样的失败重复出现，第 3 轮大概率还是一样，提前停能省成本，转人工时附上两轮的 diff。

</details>

### 3. 先作答

# merge("yokedev/user-crud", "human:polarbear", 1) 的结果？

- A. 已合并
- B. 拒绝：需要人类审批令牌
- C. 拒绝：还有 1 条高危 Review 意见未处理

<details><summary>答案与解析</summary>

**正确答案：C**。是人类令牌，但高危意见没处理完，仍然不能合并。两道检查都要过。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. YokeDev 的三个核心设计？</summary>

分阶段（每个阶段的产物可检查、可修改）；测试是唯一完成标准（沙箱里跑，Fix Agent 只看失败输出，测试只读）；合并由人决定（只接受人类令牌）。

</details>

<details><summary>2. 怎么防止 Agent 改测试过关？</summary>

测试目录只读挂载，补丁碰到 tests/ 整轮拒绝；Review 规则检查改弱断言；验收测试在方案阶段生成、人确认后锁定。

</details>

<details><summary>3. 和 Cursor、Claude Code 的区别？</summary>

它们是交互式助手；YokeDev 是平台上的无人值守流程，重点是分阶段、可审计、可统计成本和人工介入，人在关键节点审批。

</details>

## 动手任务

把 15 个追问的答题要点换成你 M37～M40 的真实数字，写进 `yoke-agent/docs/interview/yokedev-qa.md`；然后改今天的代码：加一个剧本"补丁改了 conftest.py 里的 fixture"，想清楚它算不算改测试，修改 PROTECTED 让它被拦住。交付：qa 文档 + 代码和输出 + 一句话说明你为什么这样判定。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一位做 AI Coding 产品的面试官（熟悉 Cursor、Claude Code、Codex 这类工具），请对我的 YokeDev 做 20 分钟深挖：先问"它和 Cursor 有什么区别"，然后根据我的回答追问分阶段设计、代码检索、patch 策略、沙箱测试、防止改测试、不收敛处理、Review 和合并责任、评测数据。一次只问一个问题，追问要具体到"Fix Agent 拿到的上下文到底有哪些""你的成功率是在什么条件下测的"。我答完不要给答案。最后告诉我：我的说法里哪一句最容易让面试官觉得"这只是个 Demo"，以及怎么改。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 304 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day303](../Day303/README.md) ｜ [总目录](../INDEX.md) ｜ [Day305 →](../Day305/README.md)
