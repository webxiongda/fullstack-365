# Day 271 · 成本预算与熔断

> 第 39 周 · 性能与成本优化 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-09-17（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能给单个 Agent 任务加成本预算（调用前按 max_tokens 预估、调用后按 usage 记账、80% 降级、100% 停止并通知），并实现模型接口的熔断器（closed → open → half_open）

**为什么值得学**：Agent 会自己循环调用模型，一个停不下来的任务能在几分钟里烧掉几百块；"怎么防止 Agent 把钱烧光、上游模型挂了怎么办"是平台岗必问，也是 M39 的验收项"单任务费用超过预算时停止并通知"

## 🧑‍🍼 保姆级带学（照着做就行）

> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：python，预计 1 小时。

### 开始前 1 分钟
- 终端输入 `uv --version`，没有就 `brew install uv`
- 第三方库由 `check` 按固定版本自动安装，不用手动 pip
- 在仓库根目录运行命令

### 手把手步骤
1. 5 分钟：读「先说结论」和今天的目标，合上资料用自己的话复述；说不清先看大图。
2. 10 分钟：读核心讲解，遇到名词查术语表，把不懂的 2 个问题写下来。
3. 25 分钟：打开 Day 文件夹，先猜代码输出并写下来，再按分段参考一行行敲；每 10 行运行一次。
4. 10 分钟：运行 check，和 expected.txt 逐行比对；不一致先看第一条差异。
5. 10 分钟：做 3 道自测题，错题写进 mistakes.md。
6. 10 分钟：完成动手任务，闭卷写 3 句总结：学了什么、哪里卡、明天先做什么。

### 复制即用命令
- `node study-days/day.js 271`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 271 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 271 answer`：卡住 20 分钟后再看参考代码

### 卡住了？常见报错
| 报错/现象 | 怎么排查 |
| --- | --- |
| `ModuleNotFoundError` | 用 `uv run` 或课程的 `check` 运行；不要用系统 python3 |
| `IndentationError` | 统一 4 个空格，不要 Tab 和空格混用 |
| `SyntaxError: invalid character` | 检查中文引号、全角空格、全角冒号 |
| `AttributeError` | 先 `print(type(x))` 看对象类型，再核对库版本和 API |

### 完成标准（今天算学会的证据）
- [ ] 能不看资料说出今天的目标
- [ ] 代码/任务完成并留下证据
- [ ] 3 道自测题至少对 2 道，错题已记录
- [ ] 能用自己的话向同事讲 1 分钟
- [ ] 闭卷 3 句总结写完

### 还是不会？复制这段话问 AI 教练
```text
我是 8 年前端，正在学「第 271 天：成本预算与熔断」，阶段目标：能给单个 Agent 任务加成本预算（调用前按 max_tokens 预估、调用后按 usage 记账、80% 降级、100% 停止并通知），并实现模型接口的熔断器（closed → open → half_open）。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 单任务成本预算怎么做？
2. 熔断器三个状态怎么切换？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 成本预算 | 给一个任务（或一个租户一天）设花费上限，超了就不再调用模型 |
| 预估 / 记账 | 调用前按输入 token 和 max_tokens 估最多花多少；调用后按返回的 usage 记真实花费 |
| 降级 | 快到上限时换便宜的做法：换小模型、调小 max_tokens、关掉昂贵工具 |
| 熔断器 | 上游连续失败时先"跳闸"，一段时间内不再请求它，直接走备用方案，过一会儿再放一个请求试探 |
| half_open | 熔断器的"试探"状态：放一个请求过去，成功就恢复，失败就继续断开 |

**结论**：成本控制分两道闸。**预算闸**管钱：每次调用前先预估，预估会超就不调；花到 80% 降级到小模型，到 100% 停止任务、保存进度、通知负责人。**熔断闸**管故障：模型接口连续失败 N 次就断开，冷却期内直接走 fallback 模型，冷却结束放一个探测请求，成功才恢复。两者都是"自动停下来"，但触发原因不同，代码和告警要分开。

**1. 预算要"先估后记"**：只在调用后记账是不够的，最后一次调用可能直接把预算打穿。所以每次调用前用 `输入 token × 输入价 + max_tokens × 输出价` 估一个**上限**（宁可估高），加上已花的超过预算就不调；调用后再按 usage 里的真实 token 记账。今天的例子：预算 60 分，第 3 步后累计 56.40 分，超过 80%（48 分），第 4 步只能用小模型；第 5 步小模型的预估是 3.00 分，58.71 + 3.00 > 60，于是停止并通知。

**2. 停下来之后做什么**：直接报错退出会丢掉已经花钱做完的部分。正确做法是把 Run 状态置为 `budget_exceeded`，Checkpoint 保存当前进度（第 27 周的持久化执行），通过飞书 / 邮件 / 站内信通知负责人，页面上给出"追加预算并继续"的按钮，走第 38 周的人工审批交互。这样钱没白花，任务也能接着跑。

**3. 预算分几层**：

| 层级 | 例子 | 实现要点 |
| --- | --- | --- |
| 单步 | max_tokens = 500 | 直接作为请求参数 |
| 单任务 | 一个 Run 最多 3 元 | Run 记录里累计花费，今天的代码 |
| 租户每日 / 每月 | 免费租户每天 10 元 | Redis 原子累加，多个 Worker 共享 |

租户级预算有并发问题：10 个 Worker 同时检查"还剩 1 元"，都觉得够，结果一起超。做法是**预扣**：调用前用 Redis Lua 脚本原子地"检查余额并扣掉预估值"，调用后按真实花费退回差额（和第 28 周的令牌桶是一个思路）。另外，钱不要用浮点数存，生产里用整数（例如"微分"）或 `Decimal`，今天的代码用 float 只是为了演示简洁。

**4. 防止停不下来的 Agent**：预算是最后一道防线，前面还要有 max_steps（第 17 周）、重复动作检测（连续 3 次调用同一工具同样参数就中止）、单次工具结果长度限制。今天的"停不下来的 Agent"每步上下文涨 1500 token，成本是加速上涨的，这正是长任务最常见的烧钱方式。

**5. 熔断器**：今天的配置是"连续失败 3 次断开，冷却 10 秒"。时间线：0、4、8 秒三次 503，第三次后状态变成 open；12、16 秒的请求不发给上游，直接走 fallback 模型；20 秒时距离断开已经 12 秒，超过冷却期，进入 half_open 放一个请求，成功后回到 closed。为什么不一直重试：上游已经挂了，继续打只会让它更难恢复，自己的请求也都卡在超时上，拖垮整个 Worker 池。熔断器要**按"厂商 + 模型"分别维护**，一个模型挂了不影响其他模型。

**6. 前端类比**：预算闸像前端的性能预算（`size-limit`、Lighthouse budget），包体积超标 CI 直接失败；80% 降级像图片在弱网下自动换低清版本。熔断器像前端请求层的降级：接口连续报错时先展示缓存数据或兜底文案，过一会儿再重新请求，而不是让每个组件都去狂刷那个接口。

**在 YokeAgent 里**：Agent 配置里写 `budget_cny` 和降级策略（第 228 天的多租户配置会按套餐封顶）；模型网关在每次调用前后调用 `Budget.choose / charge`，把预估和实际花费写进 Span；超预算时 Run 进入 `budget_exceeded` 状态并通知；熔断器在网关层按模型维护，状态变化发告警。

**面试这样答：**我做了两道闸。预算闸：每次调用前按输入 token 和 max_tokens 估上限，会超就不调，调用后按 usage 记真实花费；花到 80% 自动降级到小模型，到上限就把 Run 置为 budget_exceeded、保存 Checkpoint、通知负责人，可以追加预算后继续。租户级预算用 Redis 原子预扣，防止并发超支。熔断闸：模型接口连续失败 3 次就断开，冷却期内走 fallback 模型，冷却后半开放一个探测请求，成功才恢复，按厂商和模型分别维护。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day236_budget_breaker.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 271        # 打开这一天
node study-days/day.js 271 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day236_budget_breaker.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `class FakeClock` |
| 12 | `class Budget` |
| 17 | `def estimate()` |
| 21 | `def choose()` |
| 30 | `def charge()` |
| 35 | `class Breaker` |
| 36 | `def __init__()` |
| 39 | `def allow()` |
| 44 | `def record()` |

### 分段参考（共 12 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 成本预算与熔断：调用前预估、调用后记账；80% 降级到小模型，100% 停止并通知；模型接口连续失败就熔断
from dataclasses import dataclass, field
```

#### 第 2 段 · 原文件第 4 行

```python
PRICE = {"large": (4.0, 16.0), "small": (0.3, 1.2)}     # (输入, 输出) 分 / 千 token，假价格
```

#### 第 3 段 · 原文件第 7～8 行

```python
class FakeClock:
    now = 0
```

#### 第 4 段 · 原文件第 11～15 行

```python
@dataclass
class Budget:
    limit: float                                       # 单任务预算（分）
    spent: float = 0.0
    events: list[str] = field(default_factory=list)
```

#### 第 5 段 · 原文件第 17～19 行

```python
    def estimate(self, model: str, in_tok: int, max_out: int) -> float:
        p_in, p_out = PRICE[model]
        return (in_tok * p_in + max_out * p_out) / 1000   # 按 max_tokens 估上限，宁可估高
```

#### 第 6 段 · 原文件第 21～28 行

```python
    def choose(self, in_tok: int, max_out: int) -> str | None:
        for model in ["large", "small"]:
            if self.spent >= 0.8 * self.limit and model == "large":
                continue                               # 花到 80%：不再用大模型，降级
            if self.spent + self.estimate(model, in_tok, max_out) <= self.limit:
                return model
        self.events.append(f"预算不足：已花 {self.spent:.2f} 分 / 上限 {self.limit} 分，停止并通知负责人")
        return None
```

#### 第 7 段 · 原文件第 30～32 行

```python
    def charge(self, model: str, in_tok: int, out_tok: int) -> None:
        p_in, p_out = PRICE[model]
        self.spent += (in_tok * p_in + out_tok * p_out) / 1000   # 按 usage 里的真实 token 记账
```

#### 第 8 段 · 原文件第 35～37 行

```python
class Breaker:                                         # 熔断器：closed → open → half_open → closed
    def __init__(self, fails: int, cooldown_ms: int) -> None:
        self.state, self.fail, self.max_fail, self.cooldown, self.opened_at = "closed", 0, fails, cooldown_ms, 0
```

#### 第 9 段 · 原文件第 39～42 行

```python
    def allow(self) -> bool:
        if self.state == "open" and FakeClock.now - self.opened_at >= self.cooldown:
            self.state = "half_open"                   # 冷却结束：放一个探测请求过去
        return self.state != "open"
```

#### 第 10 段 · 原文件第 44～50 行

```python
    def record(self, ok: bool) -> None:
        if ok:
            self.state, self.fail = "closed", 0
            return
        self.fail += 1
        if self.state == "half_open" or self.fail >= self.max_fail:
            self.state, self.opened_at = "open", FakeClock.now
```

#### 第 11 段 · 原文件第 53～62 行

```python
b = Budget(limit=60.0)
in_tok = 2000
for step in range(1, 9):                               # 一个"停不下来"的 Agent，每步上下文变长
    model = b.choose(in_tok, max_out=500)
    if model is None:
        break
    b.charge(model, in_tok, out_tok=300)
    print(f"第 {step} 步 用 {model:<5} 输入 {in_tok} token  累计 {b.spent:5.2f} 分")
    in_tok += 1500
print(b.events[-1])
```

#### 第 12 段 · 原文件第 64～73 行

```python
br = Breaker(fails=3, cooldown_ms=10_000)
script = [False, False, False, None, None, True, True]  # 假模型接口：连续 3 次 503；None 表示那时请求被熔断挡住，不会发出
for i, ok in enumerate(script):
    FakeClock.now = i * 4000
    if not br.allow():
        print(f"t={FakeClock.now:>5}ms 熔断中，直接走 fallback 模型，不打上游")
        continue
    before = br.state
    br.record(ok is not False)
    print(f"t={FakeClock.now:>5}ms 调用{'成功' if ok is not False else '失败'}  状态 {before} -> {br.state}")
```

### 参考输出（你的程序最后应该打印出这些）

```text
第 1 步 用 large 输入 2000 token  累计 12.80 分
第 2 步 用 large 输入 3500 token  累计 31.60 分
第 3 步 用 large 输入 5000 token  累计 56.40 分
第 4 步 用 small 输入 6500 token  累计 58.71 分
预算不足：已花 58.71 分 / 上限 60.0 分，停止并通知负责人
t=    0ms 调用失败  状态 closed -> closed
t= 4000ms 调用失败  状态 closed -> closed
t= 8000ms 调用失败  状态 closed -> open
t=12000ms 熔断中，直接走 fallback 模型，不打上游
t=16000ms 熔断中，直接走 fallback 模型，不打上游
t=20000ms 调用成功  状态 half_open -> closed
t=24000ms 调用成功  状态 closed -> closed
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 预算 60 分，第 3 步后累计 56.40 分。第 4 步为什么用了 small？

- A. large 的预估会超过 60 分
- B. 已花超过 80%（48 分），不再允许用大模型
- C. 小模型更快

<details><summary>答案与解析</summary>

**正确答案：B**。choose 里先判断 spent &gt;= 0.8 * limit，满足就跳过 large，这是降级规则。

</details>

### 2. 先作答

# 第 4 步后累计 58.71 分，第 5 步小模型预估 3.00 分，结果是？

- A. 继续用小模型，超一点没关系
- B. 58.71 + 3.00 &gt; 60，停止并通知负责人
- C. 换回大模型

<details><summary>答案与解析</summary>

**正确答案：B**。调用前预估会超就不调，这就是"先估后记"，避免最后一次调用把预算打穿。

</details>

### 3. 先作答

为什么调用前的预估要按 max_tokens 而不是平均输出长度来算？

- A. max_tokens 更容易拿到
- B. 预估要给出上限，宁可估高，保证调用后一定不超预算
- C. 厂商按 max_tokens 收费

<details><summary>答案与解析</summary>

**正确答案：B**。厂商按真实输出收费，但调用前不知道真实长度，只能用上限保证不超。

</details>

### 4. 先作答

# 熔断器在 t=8000ms 断开，冷却 10000ms。t=20000ms 时状态如何变化？

- A. open -&gt; open
- B. half_open -&gt; closed
- C. closed -&gt; open

<details><summary>答案与解析</summary>

**正确答案：B**。20000 - 8000 = 12000 超过冷却期，先进入 half_open 放一个请求，成功后回到 closed。

</details>

### 5. 先作答

10 个 Worker 共享一个租户的每日预算，怎么防止并发超支？

- A. 每个 Worker 自己记账
- B. 用 Redis Lua 原子地检查余额并预扣预估值，调用后按真实花费退差额
- C. 调用后再统一检查

<details><summary>答案与解析</summary>

**正确答案：B**。检查和扣减必须是一个原子操作，否则多个 Worker 会同时认为余额够用。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 单任务成本预算怎么做？</summary>

调用前按输入 token 和 max_tokens 估上限，会超就不调；调用后按 usage 记账；80% 降级小模型，100% 停止、保存 Checkpoint、通知负责人。

</details>

<details><summary>2. 熔断器三个状态怎么切换？</summary>

closed 连续失败 N 次 → open；open 期间直接走 fallback；冷却期过后 → half_open 放一个探测请求，成功回 closed，失败回 open。

</details>

## 动手任务

在今天代码上加两个功能：① 加一个"重复动作检测"：如果连续 3 步调用同一个工具且参数相同，就停止并在 `events` 里记一条"疑似死循环"；构造一个会触发它的脚本并打印结果；② 把 `spent` 改成用整数"微分"（1 分 = 10000 微分）存储，确认打印出来的金额和原来一致。交付：代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天实现了单任务成本预算（先估后记、80% 降级、100% 停止并通知）和模型接口熔断器（closed / open / half_open），代码和输出粘贴在下面。请你扮演 Agent 平台的面试官追问我：为什么要先估后记、停止后怎么不浪费已经做的工作、租户级预算的并发问题、熔断器的阈值怎么定、熔断和重试的关系。一次一个问题，我答完后指出漏洞，给提示，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 271 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day270](../Day270/README.md) ｜ [总目录](../INDEX.md) ｜ [Day272 →](../Day272/README.md)
