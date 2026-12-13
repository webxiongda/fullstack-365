# Day 229 · Feature Flag 与回滚

> 第 33 周 · 版本与配置管理 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-07-30（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能区分 Feature Flag 的几种用途，写出"kill switch → 租户定向 → 百分比"的判断顺序，并实现指标护栏触发的自动回滚和审计日志

**为什么值得学**：Agent 的新能力（并行工具、新记忆策略、新工具）都应该先藏在开关后面上线；"出问题多久能止血"是面试官判断你有没有线上经验的关键，答案应该是秒级、不发版

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. Feature Flag 的判断顺序和原因？
2. 线上出问题怎么快速止血？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Feature Flag 功能开关 | 代码里的 `if flag_on(...)`，新功能已经部署了，但打不打开由配置决定 |
| kill switch 总闸 | 优先级最高的开关，一拉下来所有人都关，用来紧急止血 |
| 定向开启 targeting | 指定某些租户 / 用户先开，例如只给愿意尝鲜的客户 |
| 护栏指标 guardrail | 放量期间一直盯着的指标（错误率、成功率、成本），超过阈值就自动回滚 |
| 回滚 rollback | 回到上一个好的状态：开关关掉，或者配置指针指回旧版本 |
| 开关债 | 功能全量很久了还留着开关和两套代码，越积越难维护 |

**结论**：Feature Flag 把"部署"和"发布"分开：代码可以早早部署上线，功能什么时候给谁打开由配置决定。判断顺序固定为 **kill switch → 定向开启 → 百分比分桶**。放量时用护栏指标盯着，超过阈值**自动拉闸**；配置类问题就把版本指针指回上一版。两种回滚都是秒级、不需要重新部署，并且每次变更都写审计日志。

**1. 开关的四种用途**

| 类型 | 例子 | 寿命 |
| --- | --- | --- |
| 发布开关 | parallel_tools：新的并行工具调用 | 全量后几周内删掉 |
| 运维开关 | 关闭 Prompt 缓存、关闭某个外部工具 | 长期保留，紧急时用 |
| 实验开关 | 两种记忆策略做 A/B | 实验结束就删 |
| 权限开关 | 专业版才有 Code Interpreter | 长期，本质是套餐配置 |

**2. 判断顺序为什么这样排**：kill switch 放第一，是因为出事时你要的是"无论如何都关"，不能被某条定向规则绕过。今天代码里 acme 是定向开启的租户，拉闸之后 `is_on` 返回 `(False, 'kill switch')`。定向放第二，是为了让内部员工和尝鲜客户不受百分比影响。返回值里带上**命中原因**，排查"为什么这个用户看到了新功能"时很有用。

**3. 护栏自动回滚**：今天代码把 10% 放量的用户分成开启组和对照组，比较错误率：开启组 10.5%，对照组 1.7%，差值 8.9% 超过阈值 5%，自动拉下 kill switch 并写审计。真实项目里要注意：

- **和对照组比，不和绝对值比**：如果是上游模型整体故障，两边错误率都会涨，这时不该回滚新功能。
- **样本量够了再判断**：19 个人里 2 个失败，波动很大；生产上要设最小样本数（例如 200 次 Run）和观察窗口（例如 15 分钟）。
- **自动回滚只做"关"这个安全动作**，重新打开必须人工确认。

**4. 两种回滚**

```
功能问题  →  拉 kill switch          （代码不动，新逻辑不再执行）
配置问题  →  labels[agent] = 上一版本  （第 225、226 天的指针回滚）
代码 bug  →  回滚部署                  （最慢，几分钟到几十分钟）
```

前两种是秒级的，这就是为什么新能力要藏在开关后面、Prompt 和配置要版本化：**能用配置解决的就不要靠发版解决**。注意 Agent 有长任务：拉闸之后，**正在跑的 Run 怎么办**？一般规则是新 Run 立即生效；正在跑的 Run 在下一个 Step 开始时重新读开关（开关读取要便宜，用本地缓存 + 短 TTL 或推送）。如果这个功能会产生副作用（比如自动提交工单），拉闸后还要检查已经执行的副作用要不要补偿。

**5. 审计日志**：谁、什么时候、把什么从什么改成什么、为什么（工单号）。表只追加不修改，和 Prompt 版本表一样。事故复盘时第一件事就是拉这张表看"出事前 30 分钟有没有人改过开关或配置"。

**前端类比**：前端用过 LaunchDarkly、GrowthBook 或者自己写的 `useFeature("newCheckout")` 就很熟悉了：同一个 bundle 里两套 UI，靠配置切换；"白屏了先把开关关掉再查原因"也是前端的标准止血动作。

**在 YokeAgent 里**：`flags` 表存开关和规则，Runtime 在每个 Step 开始时读开关；第 34 周要做的并行工具调用、工具缓存、小模型路由都会先挂在开关后面上线。

**面试这样答：**新能力我都放在 Feature Flag 后面上线，判断顺序是 kill switch、租户定向、百分比分桶，返回值带命中原因方便排查。放量时用护栏指标和对照组比较错误率和成功率，样本量够了且超过阈值就自动拉闸，重新打开要人工确认。配置问题就把版本指针指回上一版。这两种回滚都是秒级、不发版的，每次变更写只追加的审计日志。长任务在每个 Step 开始时重新读开关。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day229_flags_rollback.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 229        # 打开这一天
node study-days/day.js 229 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day229_flags_rollback.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `class Flag` |
| 14 | `def bucket()` |
| 18 | `def is_on()` |
| 31 | `def change()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# Feature Flag 与回滚：开关的判断顺序 + 指标护栏触发自动回滚 + 审计日志
import hashlib
from dataclasses import dataclass, field
```

#### 第 2 段 · 原文件第 6～11 行

```python
@dataclass
class Flag:
    name: str
    kill: bool = False                                 # 总闸：一拉全关，优先级最高
    tenants_on: set[str] = field(default_factory=set)  # 定向开启的租户
    percent: int = 0                                   # 其余用户按哈希分桶放量
```

#### 第 3 段 · 原文件第 14～15 行

```python
def bucket(flag: str, user: str) -> int:
    return int(hashlib.sha256(f"{flag}:{user}".encode()).hexdigest()[:8], 16) % 100
```

#### 第 4 段 · 原文件第 18～23 行

```python
def is_on(f: Flag, tenant: str, user: str) -> tuple[bool, str]:
    if f.kill:
        return False, "kill switch"
    if tenant in f.tenants_on:
        return True, "租户定向"
    return bucket(f.name, user) < f.percent, f"百分比 {f.percent}%"
```

#### 第 5 段 · 原文件第 26～28 行

```python
audit: list[str] = []
labels = {"support-agent": 4}                          # 配置版本指针：当前生产是 v4
history = [3, 4]                                       # 上线过的版本，回滚就是把指针指回去
```

#### 第 6 段 · 原文件第 31～32 行

```python
def change(who: str, what: str) -> None:
    audit.append(f"[{len(audit) + 1}] {who}: {what}")  # 真实项目写进 append-only 表，带时间和工单号
```

#### 第 7 段 · 原文件第 35～37 行

```python
flag = Flag("parallel_tools", tenants_on={"acme"})
change("bear", "parallel_tools 开给 acme")
print("acme/u1:", is_on(flag, "acme", "u1"), " tiny/u1:", is_on(flag, "tiny", "u1"))
```

#### 第 8 段 · 原文件第 39～43 行

```python
flag.percent = 10
change("bear", "parallel_tools 放量到 10%")
users = [f"u{i}" for i in range(200)]
on_users = [u for u in users if is_on(flag, "tiny", u)[0]]
print("10% 放量命中:", len(on_users), "人")
```

#### 第 9 段 · 原文件第 45～51 行

```python
# 护栏：开启组的错误率和对照组比，超过阈值自动回滚（假数据：开启组 19 人里 2 人失败，对照组 181 人里 3 人失败）
err_on, err_off = 2 / len(on_users), 3 / (len(users) - len(on_users))
print(f"错误率 开启组 {err_on:.1%} 对照组 {err_off:.1%}")
if err_on - err_off > 0.05:
    flag.kill = True
    change("guardrail", f"错误率高出 {err_on - err_off:.1%}，自动拉下 kill switch")
print("拉闸后 acme/u1:", is_on(flag, "acme", "u1"))
```

#### 第 10 段 · 原文件第 53～58 行

```python
# 配置回滚：不重新部署代码，只把指针从 v4 指回上一个版本
prev = history[history.index(labels["support-agent"]) - 1]
change("bear", f"support-agent 配置 v{labels['support-agent']} -> v{prev}")
labels["support-agent"] = prev
print("当前生产配置版本:", labels)
print("\n".join(audit))
```

### 参考输出（你的程序最后应该打印出这些）

```text
acme/u1: (True, '租户定向')  tiny/u1: (False, '百分比 0%')
10% 放量命中: 19 人
错误率 开启组 10.5% 对照组 1.7%
拉闸后 acme/u1: (False, 'kill switch')
当前生产配置版本: {'support-agent': 3}
[1] bear: parallel_tools 开给 acme
[2] bear: parallel_tools 放量到 10%
[3] guardrail: 错误率高出 8.9%，自动拉下 kill switch
[4] bear: support-agent 配置 v4 -> v3
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 拉下 kill switch 之后，定向开启的 acme 租户
print(is_on(flag, "acme", "u1"))
```

- A. (True, '租户定向')
- B. (False, 'kill switch')
- C. (False, '百分比 10%')

<details><summary>答案与解析</summary>

**正确答案：B**。kill switch 优先级最高，放在判断的第一位，任何定向规则都不能绕过它。

</details>

### 2. 看代码，猜输出

```python
# 今天代码里护栏判断用的是？
if err_on - err_off > 0.05: ...
```

- A. 开启组错误率的绝对值
- B. 开启组和对照组错误率的差值
- C. 总错误率

<details><summary>答案与解析</summary>

**正确答案：B**。和对照组比才能排除"上游模型整体故障"这类两边都涨的情况。

</details>

### 3. 先作答

下面哪种回滚最慢？

- A. 拉 kill switch
- B. 配置指针指回上一版本
- C. 回滚代码部署

<details><summary>答案与解析</summary>

**正确答案：C**。前两种只改配置，秒级生效；回滚部署要重新构建和发布，最慢。

</details>

### 4. 先作答

拉闸后，一个已经跑到第 5 步的长任务 Run 应该怎么处理开关？

- A. 永远用开始时读到的开关值
- B. 下一个 Step 开始时重新读开关
- C. 立即杀掉 Run

<details><summary>答案与解析</summary>

**正确答案：B**。开关是止血用的，要尽快生效；Step 边界重新读，不会在一个 Step 中间切换逻辑。配置版本则是 Run 开始时确定不变。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Feature Flag 的判断顺序和原因？</summary>

kill switch → 定向开启 → 百分比分桶。总闸第一保证紧急时一定能关，定向第二让内部和尝鲜用户不受比例影响。

</details>

<details><summary>2. 线上出问题怎么快速止血？</summary>

功能问题拉 kill switch，配置问题把版本指针指回上一版，都是秒级不发版；护栏指标和对照组比较可自动拉闸；全程写审计日志。

</details>

## 动手任务

在今天代码基础上：① 给护栏加"最小样本数 200"和"开启组样本不足时不判断"，构造一个样本不足的场景打印"样本不足，继续观察"；② 加 `expires` 字段，写一个函数列出已经过期但还没删的开关（开关债）；③ 把审计日志改成 sqlite3 的 append-only 表（触发器禁止 UPDATE）。交付：代码 + 运行输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天实现了 Feature Flag：kill switch → 租户定向 → 百分比的判断顺序，护栏指标和对照组比较后自动拉闸，配置指针回滚和审计日志（代码粘贴在下面）。请你扮演 SRE 负责人做事故演练，给我一个"新上线的并行工具调用导致 Agent 重复提交工单"的场景，一步步追问我怎么发现、怎么止血、正在跑的任务怎么处理、已经产生的副作用怎么补偿、复盘时查什么。一次一个问题，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 229 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day228](../Day228/README.md) ｜ [总目录](../INDEX.md) ｜ [Day230 →](../Day230/README.md)
