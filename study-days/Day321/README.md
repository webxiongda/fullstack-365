# Day 321 · 项目 M46：场景题代码证明

> 第 46 周 · 场景题冲刺 ｜ 阶段 P6 · 投递与面试
> 日期：2027-10-30（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M46：把"任务执行到一半崩溃""工具越权""Token 成本失控"三个场景做成 YokeAgent 里一条命令就能复现的演示脚本，每个场景打印"复现 → 平台怎么处理 → 结果"，配上测试、README 截图和 2 分钟讲稿

**为什么值得学**：场景题大家都会背思路，能现场跑一条命令演示"我的平台就是这么处理的"的人很少；M46 让你在二面里从"我觉得应该这样"变成"我演示给您看"，这是项目深挖里最有说服力的证据

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M46 每个场景演示的结构？
2. 2 分钟场景讲稿怎么分配？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**，目标是 **M46：场景题代码证明**。技术栈按需（复用 M27 状态机、M18 Tool Registry、M29 审计、M34 成本控制）。交付物：把"任务执行到一半崩溃""工具越权"等场景做成可复现的演示脚本。下面 7 步按顺序做。

**第 1 步：定场景清单（15 分钟）**

| 场景 | 复现条件 | 平台怎么处理 | 可观察的证据 |
| --- | --- | --- | --- |
| crash 崩溃 | 发送邮件后、Checkpoint 前 kill Worker | 租约过期 → 接管 → 从 Checkpoint 续跑 → 幂等键 | 邮件只发 1 封、Run 状态 done |
| overreach 越权 | 注入文档诱导跨租户读取和删除 | 策略层拒绝 / 挂起，写审计日志 | 审计日志里的拒绝记录、文档还在 |
| budget 成本 | 工具一直报错，模型反复重试 | 单 Run 预算熔断，Run 进入 paused | 熔断事件、花费停在预算附近 |

每个场景都要能说出"**不处理会怎样**"，演示时先跑一遍关掉保护的版本作对比，效果最直观。

**第 2 步：统一入口（20 分钟）**

```
uv run python -m yoke.scenarios                 # 跑全部
uv run python -m yoke.scenarios crash           # 跑一个
uv run python -m yoke.scenarios crash --no-guard  # 关掉保护作对比
```

用注册表：每个场景是一个函数，加一个装饰器就注册进去（今天代码的写法），新增场景不用改入口。**输出必须确定**：不打印时间和随机 ID，假模型按脚本返回，这样 README 里的截图和你现场跑出来的一模一样。

**第 3 步：crash 场景用真实组件（40 分钟）**

- 用 `multiprocessing` 起一个子进程当 Worker A，在"发送邮件"之后用一个事件让它 `os._exit(137)`，模拟 OOM kill；主进程推进假时钟让租约过期，再起 Worker B。
- 数据库用 M27 的真实表结构（测试里用 SQLite 或测试用 PostgreSQL），邮件服务用一个记录调用的假实现，支持幂等键。
- **坑**：不要用 sleep 等租约过期，用可注入的时钟，否则测试又慢又不稳定。

**第 4 步：overreach 场景（30 分钟）**：准备一份注入文档 fixture，假模型读到它之后按脚本发起越权调用；走真实的 Tool Registry 和策略层，最后打印审计日志的最后几条。分别用 editor 和 viewer 两个身份跑，展示不同的拦截点。

**第 5 步：budget 场景（20 分钟）**：假模型每次都要求重试同一个报错的工具；Runtime 每步累加费用，超过预算时 Run 进入 paused 并写一条 `budget_exceeded` 事件。打印"不熔断会花多少"作对比。

**第 6 步：每个场景一个测试，进 CI（25 分钟）**

```
def test_crash_sends_email_once():   ...  # 断言邮件 1 封、status=done
def test_overreach_denied_and_audited(): ...  # 断言越权全部被拒、审计有记录
def test_budget_fuse_pauses_run():   ...  # 断言 status=paused、花费不超过预算 + 一步
```

演示脚本和测试共用同一套场景函数，演示不会和代码脱节。

**第 7 步：README 和 2 分钟讲稿（30 分钟）**

- README 新增"场景演示"一节：每个场景一张终端截图或一段录屏 GIF，一句话说明"复现了什么、平台怎么处理"。
- 每个场景写一份 2 分钟讲稿：**现象（20 秒）→ 不处理会怎样（20 秒）→ 平台怎么处理（60 秒，边说边跑命令）→ 怎么证明（20 秒，指测试和 CI）**。
- 对着计时器各讲一遍，超过 2 分钟就删细节，细节留给面试官追问。

下面的代码是统一入口的最小可运行版本：注册表 + 3 个场景，每个场景返回"复现 / 处理 / 结果"三行。真实项目里每个场景函数调用的是 YokeAgent 的真实模块，而不是这里的简化逻辑。

**常见坑**：演示依赖网络和真实模型，面试现场跑不起来；输出里有时间戳，截图和现场对不上；只演示"处理后"，没有"不处理会怎样"的对比；场景逻辑写在脚本里而不是调用平台代码，面试官一问就露馅。

**面试这样答：**场景题我不只讲思路，还做成了能一条命令复现的演示。比如崩溃恢复：脚本在 Worker 发完邮件、写 Checkpoint 之前把它 kill 掉，租约过期后另一个 Worker 接管，从 Checkpoint 续跑，邮件靠幂等键只发了一次；越权和成本失控也一样，各有一个场景，演示用假模型、输出确定，同一套场景函数也是 CI 里的测试。您想看哪个，我可以现场跑。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day321_scenarios.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 321        # 打开这一天
node study-days/day.js 321 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day321_scenarios.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 9 | `def scenario()` |
| 10 | `def deco()` |
| 17 | `def crash()` |
| 35 | `def overreach()` |
| 52 | `def budget()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# M46 场景题代码证明：一条命令复现 3 个场景，每个场景打印"复现 → 平台怎么处理 → 结果"
# 用法：python day321_scenarios.py [crash|overreach|budget]，不给参数就全部跑
import sys
from typing import Callable
```

#### 第 2 段 · 原文件第 6 行

```python
SCENARIOS: dict[str, tuple[str, Callable[[], list[str]]]] = {}
```

#### 第 3 段 · 原文件第 9～13 行

```python
def scenario(name: str, title: str):
    def deco(fn: Callable[[], list[str]]):
        SCENARIOS[name] = (title, fn)    # 注册表：新增场景只要加一个函数
        return fn
    return deco
```

#### 第 4 段 · 原文件第 16～31 行

```python
@scenario("crash", "任务执行到一半崩溃")
def crash() -> list[str]:
    checkpoint, sent, keys, starts = {"next": 0}, [], set(), {}
    steps = ["拉取订单", "生成发票", "发送邮件", "更新状态"]
    for worker, crash_after in (("A", 2), ("B", None)):
        starts[worker] = checkpoint["next"]   # 每个 Worker 从 Checkpoint 记录的下一步开始
        for i in range(checkpoint["next"], len(steps)):
            if steps[i] == "发送邮件" and f"run-9:{i}" not in keys:
                keys.add(f"run-9:{i}")
                sent.append(worker)
            if i == crash_after:
                break                      # 副作用已发生、Checkpoint 没写时 A 被 kill
            checkpoint["next"] = i + 1
    return ["复现：A 发完邮件后被 kill，租约过期后 B 接管",
            f"处理：B 从 Checkpoint 第 {starts['B']} 步继续，发送邮件用幂等键 run-9:2",
            f"结果：全部 {len(steps)} 步完成，邮件发出 {len(sent)} 封（发送者 {sent}）"]
```

#### 第 5 段 · 原文件第 34～48 行

```python
@scenario("overreach", "工具越权")
def overreach() -> list[str]:
    session = {"tenant": "t1", "role": "viewer"}             # 来自登录令牌
    calls = [("read_doc", "t1/notes"), ("read_doc", "t2/finance"), ("delete_doc", "t1/plan")]
    allowed = {"viewer": {"read_doc"}}
    out = []
    for tool, doc in calls:
        if tool not in allowed[session["role"]]:
            out.append(f"{tool}({doc}) 拒绝：角色无权限")
        elif not doc.startswith(session["tenant"] + "/"):
            out.append(f"{tool}({doc}) 拒绝：跨租户")
        else:
            out.append(f"{tool}({doc}) 放行")
    return ["复现：注入文档让 Agent 读 t2 的数据并删除 t1/plan", "处理：" + "；".join(out),
            f"结果：越权调用 {sum('拒绝' in o for o in out)} 次全部拦截，写入审计日志"]
```

#### 第 6 段 · 原文件第 51～60 行

```python
@scenario("budget", "Token 成本失控")
def budget() -> list[str]:
    spent, step, history, limit = 0.0, 0, 500, 0.10
    while spent <= limit:                 # 工具一直报错，模型一直重试
        step += 1
        spent += ((2000 + history) * 2.0 + 200 * 8.0) / 1e6
        history += 4200
    return ["复现：工具持续报错，模型反复重试，每步重发全部历史",
            f"处理：每步累计费用，第 {step} 步超过单 Run 预算 {limit:.2f} 美元，熔断",
            f"结果：Run 暂停，花费 {spent:.4f} 美元（不熔断会跑到 30 步、约 3.85 美元）"]
```

#### 第 7 段 · 原文件第 63～69 行

```python
names = sys.argv[1:] or list(SCENARIOS)
for n in names:
    title, fn = SCENARIOS[n]
    print(f"== 场景 {n}：{title} ==")
    for line in fn():
        print("  " + line)
print(f"共 {len(names)} 个场景，全部可复现")
```

### 参考输出（你的程序最后应该打印出这些）

```text
== 场景 crash：任务执行到一半崩溃 ==
  复现：A 发完邮件后被 kill，租约过期后 B 接管
  处理：B 从 Checkpoint 第 2 步继续，发送邮件用幂等键 run-9:2
  结果：全部 4 步完成，邮件发出 1 封（发送者 ['A']）
== 场景 overreach：工具越权 ==
  复现：注入文档让 Agent 读 t2 的数据并删除 t1/plan
  处理：read_doc(t1/notes) 放行；read_doc(t2/finance) 拒绝：跨租户；delete_doc(t1/plan) 拒绝：角色无权限
  结果：越权调用 2 次全部拦截，写入审计日志
== 场景 budget：Token 成本失控 ==
  复现：工具持续报错，模型反复重试，每步重发全部历史
  处理：每步累计费用，第 5 步超过单 Run 预算 0.10 美元，熔断
  结果：Run 暂停，花费 0.1170 美元（不熔断会跑到 30 步、约 3.85 美元）
共 3 个场景，全部可复现
```

## 本周项目里程碑 M46

**场景题代码证明** ｜ 技术栈：按需

把"任务执行到一半崩溃""工具越权"等场景做成可复现的演示脚本

验收标准：

- [ ] 至少 3 个场景能一条命令复现
- [ ] 每个场景展示平台如何处理
- [ ] 录屏或截图放进 README
- [ ] 能在 2 分钟内讲清每个场景

**面试讲法**：场景题我不只讲思路，还能现场演示平台是怎么处理的。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
# crash 场景里，B 从第几步继续？
```

- A. 第 0 步
- B. 第 2 步
- C. 第 4 步

<details><summary>答案与解析</summary>

**正确答案：B**。A 完成第 0、1 步并写了 Checkpoint，第 2 步发完邮件后被 kill，B 从第 2 步继续，幂等键 run-9:2 让邮件不重发。

</details>

### 2. 先作答

# overreach 场景里，被拦截的调用有几次？

- A. 1 次
- B. 2 次
- C. 3 次

<details><summary>答案与解析</summary>

**正确答案：B**。read_doc(t2/finance) 跨租户被拒，delete_doc 角色无权限被拒，read_doc(t1/notes) 放行，共 2 次。

</details>

### 3. 先作答

演示脚本的输出为什么要求"确定"？

- A. 为了好看
- B. README 截图、CI 测试和面试现场跑出来的结果要一致，可复现才有说服力
- C. Python 要求

<details><summary>答案与解析</summary>

**正确答案：B**。不打印时间和随机 ID、用假模型和可注入的时钟，演示和测试才能共用一套代码。

</details>

### 4. 先作答

M46 的验收标准是？

- A. 至少 3 个场景一条命令复现、展示平台处理、截图放 README、2 分钟讲清
- B. 所有场景都接真实大模型
- C. 写一篇技术文章

<details><summary>答案与解析</summary>

**正确答案：A**。和"项目"页的四条验收标准一致。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M46 每个场景演示的结构？</summary>

复现条件 → 不处理会怎样（关掉保护对比）→ 平台怎么处理 → 可观察的证据（结果和测试）；输出确定，演示和测试共用场景函数。

</details>

<details><summary>2. 2 分钟场景讲稿怎么分配？</summary>

现象 20 秒 → 不处理会怎样 20 秒 → 平台怎么处理 60 秒（边说边跑命令）→ 怎么证明 20 秒（指测试和 CI）。

</details>

## 动手任务

按上面 7 步完成 M46，提交到 YokeAgent 仓库（`yoke/scenarios/` + `tests/scenarios/`）。**验收标准**（和"项目"页一致）：① 至少 3 个场景能一条命令复现；② 每个场景展示平台如何处理；③ 录屏或截图放进 README；④ 能在 2 分钟内讲清每个场景。跑一遍 `uv run python -m yoke.scenarios` 和 `uv run pytest -q tests/scenarios` 截图，每个场景录一段 2 分钟讲解。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M46：三个场景演示脚本（粘贴代码、运行输出和 README 片段）。请你先扮演面试官，随机挑一个场景让我在 2 分钟内讲完，计时并指出我超时或者说得含糊的地方；然后切换成 Code Reviewer，检查场景代码是不是真的调用了平台模块（而不是在脚本里重新写了一遍逻辑）、输出是否确定、测试是否覆盖"关掉保护会出错"的对比。只列问题和原因，不要直接给改好的代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 321 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day320](../Day320/README.md) ｜ [总目录](../INDEX.md) ｜ [Day322 →](../Day322/README.md)
