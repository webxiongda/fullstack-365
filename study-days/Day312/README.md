# Day 312 · 薄弱点补强（一）

> 第 45 周 · 投递与面试（一） ｜ 阶段 P6 · 投递与面试
> 日期：2027-10-21（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：把两次复盘整理出的薄弱点按"被问频率 × 岗位权重 × 未掌握程度 ÷ 补强成本"排序，在本周 8 小时内挑出最划算的 3 项，并按"补强方法 → 检验题"补完前两项（工具失败重试与幂等、asyncio 超时与取消）

**为什么值得学**：面试周的时间很紧，不可能什么都补；按优先级补能用最少的时间把最常被问到、最影响结果的点补上。检验题是补没补好的唯一标准，"看过了"不算补好

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 薄弱点怎么排优先级？
2. 补强四步和验收标准？
3. 捕获 CancelledError 后为什么要重新抛出？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 薄弱点清单 | 复盘里丢分的知识点汇总，每条记录被问到几次、在哪场面试 |
| 优先级 | 被问频率 × 岗位权重 × (1 - 掌握度) ÷ 补强小时数，越高越先补 |
| 掌握度 | 用检验题的正确率来估，不用"感觉还行" |
| 检验题 | 补完之后闭卷做的题，包括猜输出、30 秒口述和 2 层追问 |
| 补强四步 | 读原理 → 写 20 行 demo → 写 30 秒答案 → 被追问 3 层 |

**结论**：薄弱点补强是一个**排期问题**：先量化每个点的收益和成本，再在时间预算里挑。收益看"被问频率 × 岗位权重 × 还没掌握的比例"，成本看补到"讲清原理 + 有小 demo"要几小时。每个点按**补强四步**补，最后用**检验题**验收：闭卷正确率 80% 以上、30 秒答案能讲完、被追问两层不卡，才算补好。前端类比：像需求排期，按"价值 ÷ 工作量"排优先级，做完要过测试才算上线。

**1. 薄弱点从哪来**：第 310 天按领域汇总的丢分（工具调用、Python 并发、RAG），第 311 天的追问链断点（多实例限流、LangGraph Checkpoint 限制），再加上 HR 和面试官给的反馈。每条都写成具体的问题，不写"RAG 不熟"这种大类。

**2. 补强四步**

| 步骤 | 做什么 | 完成标准 |
| --- | --- | --- |
| ① 读原理 | 回到对应周的课程和官方文档 | 能画出一张原理图 |
| ② 写 demo | 20～40 行能运行的代码，复现关键行为 | 输出和预期一致 |
| ③ 写 30 秒答案 | 结论 → 机制 → 项目里怎么用 | 录音 40 秒以内 |
| ④ 被追问 | 让 AI 当面试官追问 3 层 | 前两层不卡 |

**3. 示例薄弱点一：工具失败重试与幂等（优先级第 1）**

- **为什么弱**：一面 Q3 追问 0 分，二面链 1 断在第 3 层，问到 3 次，岗位权重最高。
- **补强方法**：回看第 18 周（工具超时与重试）和第 27 周（断点续跑与幂等键）。demo：写一个"支付"假工具，第一次调用超时但其实执行成功，分别用"无幂等键重试"和"带幂等键重试"各跑一次，打印扣款次数。
- **30 秒答案**：重试只对临时错误做，用指数退避加随机抖动；有副作用的工具必须幂等，幂等键用 run_id + 步骤序号这种业务上稳定的值，不用每次请求随机生成的 ID；外部系统不支持幂等时，先查询状态再决定是否重做。
- **检验题**：① 为什么幂等键不能用 uuid4() 每次重新生成？（每次重试的键都不一样，等于没有幂等）② 429 和 400 哪个该重试？（429 重试，400 是参数错误，重试也一样错）③ 指数退避为什么要加随机抖动？（避免大量客户端同时重试，形成新的流量尖峰）

**4. 示例薄弱点二：asyncio 超时与取消（优先级第 2）**

- **为什么弱**：一面 Q6 原理 0 分，只会说"用 wait_for"。
- **补强方法**：回看第 4 周第 4 天（超时、取消与 TaskGroup）。重点记三件事：取消是**协作式**的，只在 await 处生效；超时会在任务内部抛 `CancelledError`，最外层变成 `TimeoutError`；捕获 `CancelledError` 做完清理后**必须重新抛出**。
- **检验题**（下面周测第 3、4 题就是这段代码，已实际运行）：

```
async def job(swallow: bool) -> str:
    try:
        await asyncio.sleep(10)
    except asyncio.CancelledError:
        print("cancelled")
        if not swallow:
            raise
    finally:
        print("cleanup")
    return "done"

async def main(swallow: bool) -> None:
    try:
        async with asyncio.timeout(0.1):
            print(await job(swallow))
    except TimeoutError:
        print("timeout")
```

swallow=False 时输出 cancelled、cleanup、timeout；swallow=True 时输出 cancelled、cleanup、done：**吞掉取消之后超时就失效了**，调用方以为任务正常完成。YokeAgent 里工具执行超时如果被某个工具吞掉，Run 会一直卡住，这就是为什么 M18 的工具执行器要在最外层再套一个硬超时。前端类比：像 AbortController 发出了 abort，但 fetch 的 catch 里把 AbortError 吞了，上层就不知道请求已经被取消。

**5. 补不完的怎么办**：顺延到下周，但每场面试前花 5 分钟看一遍这些点的 30 秒答案，至少能答出第一层。

**今天的代码**：7 个薄弱点按公式排序，"工具失败重试与幂等"优先级 1.80 排第一（问到 3 次、权重 3、掌握 50%、需要 2.5 小时）。8 小时预算按优先级依次放：前三项共 7.5 小时，第四项"MCP 与 Function Calling 的关系"要 1 小时，放不下，顺延到下周。贪心不是最优解，但简单、能解释，排期够用。

**面试这样答：**（面试官问：asyncio 里的任务是怎么被取消的）asyncio 的取消是协作式的：调用 cancel 或者超时触发后，事件循环会在任务下一次 await 的地方往里面抛 CancelledError，任务在 finally 里释放资源；如果代码里捕获了 CancelledError，清理完一定要重新抛出，不然取消和超时都会失效。CPU 密集的代码中间没有 await，取消不了，要放到线程池或进程池里，再在外面设超时。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day312_weak_rank.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 312        # 打开这一天
node study-days/day.js 312 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day312_weak_rank.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `class Weak` |
| 27 | `def priority()` |

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 薄弱点排序：优先级 = 被问频率 × 岗位权重 × (1 - 掌握度) ÷ 补强小时数，在本周时间预算内挑最划算的
from dataclasses import dataclass
```

#### 第 2 段 · 原文件第 5～11 行

```python
@dataclass(frozen=True)
class Weak:
    name: str
    freq: int       # 最近几场面试里被问到的次数（来自复盘记录）
    weight: float   # 目标岗位 JD 里的重要程度 1～3
    mastery: float  # 自评掌握度 0～1（用检验题的正确率，不要凭感觉）
    hours: float    # 补到"讲清原理 + 有小 demo"需要的小时数
```

#### 第 3 段 · 原文件第 14～24 行

```python
# 示例：第 310、311 天两次复盘整理出来的薄弱点
WEAKS = [
    Weak("asyncio 超时与取消", 2, 2.0, 0.3, 2.0),
    Weak("工具失败重试与幂等", 3, 3.0, 0.5, 2.5),
    Weak("RAG 召回排查与指标", 2, 2.5, 0.4, 3.0),
    Weak("多实例限流（Redis 令牌桶）", 1, 2.0, 0.2, 2.0),
    Weak("LangGraph Checkpoint 限制", 1, 1.5, 0.3, 1.5),
    Weak("MCP 与 Function Calling 的关系", 1, 2.0, 0.6, 1.0),
    Weak("PostgreSQL 隔离级别", 1, 1.0, 0.5, 2.0),
]
BUDGET = 8.0  # 本周能拿出来补强的小时数
```

#### 第 4 段 · 原文件第 27～28 行

```python
def priority(w: Weak) -> float:
    return w.freq * w.weight * (1 - w.mastery) / w.hours
```

#### 第 5 段 · 原文件第 31～34 行

```python
ranked = sorted(WEAKS, key=lambda w: (-priority(w), w.name))
print("== 优先级排序 ==")
for i, w in enumerate(ranked, 1):
    print(f"{i}. {w.name}：{priority(w):.2f}（问到 {w.freq} 次，掌握 {w.mastery:.0%}，需 {w.hours}h）")
```

#### 第 6 段 · 原文件第 36～47 行

```python
# 贪心：按优先级依次放进本周，放不下的顺延到下周（不是最优解，但简单、可解释）
week, nxt, used = [], [], 0.0
for w in ranked:
    if used + w.hours <= BUDGET:
        week.append(w.name)
        used += w.hours
    else:
        nxt.append(w.name)
print(f"== 本周补强（{used}/{BUDGET}h）==")
print("、".join(week))
print("== 顺延到下周 ==")
print("、".join(nxt))
```

### 参考输出（你的程序最后应该打印出这些）

```text
== 优先级排序 ==
1. 工具失败重试与幂等：1.80（问到 3 次，掌握 50%，需 2.5h）
2. asyncio 超时与取消：1.40（问到 2 次，掌握 30%，需 2.0h）
3. RAG 召回排查与指标：1.00（问到 2 次，掌握 40%，需 3.0h）
4. MCP 与 Function Calling 的关系：0.80（问到 1 次，掌握 60%，需 1.0h）
5. 多实例限流（Redis 令牌桶）：0.80（问到 1 次，掌握 20%，需 2.0h）
6. LangGraph Checkpoint 限制：0.70（问到 1 次，掌握 30%，需 1.5h）
7. PostgreSQL 隔离级别：0.25（问到 1 次，掌握 50%，需 2.0h）
== 本周补强（7.5/8.0h）==
工具失败重试与幂等、asyncio 超时与取消、RAG 召回排查与指标
== 顺延到下周 ==
MCP 与 Function Calling 的关系、多实例限流（Redis 令牌桶）、LangGraph Checkpoint 限制、PostgreSQL 隔离级别
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
# 本周补强的 3 项一共用了多少小时？
```

- A. 7.5h
- B. 8.0h
- C. 8.5h

<details><summary>答案与解析</summary>

**正确答案：A**。幂等 2.5h + asyncio 2.0h + RAG 3.0h = 7.5h，再加 MCP 的 1h 就超出 8h 预算了。

</details>

### 2. 先作答

# 为什么"MCP 与 Function Calling 的关系"优先级 0.80 却被顺延？

- A. 它的优先级太低
- B. 前三项用掉 7.5h，剩 0.5h，放不下需要 1h 的它
- C. 代码有 bug

<details><summary>答案与解析</summary>

**正确答案：B**。贪心按优先级依次放，放不下的顺延，后面需要时间更多的项也放不下。

</details>

### 3. 看代码，猜输出

```python
import asyncio
# 上面 theory 里的 job / main
asyncio.run(main(False))
# 输出的三行依次是？
```

- A. cancelled / cleanup / timeout
- B. timeout / cancelled / cleanup
- C. cancelled / timeout / cleanup

<details><summary>答案与解析</summary>

**正确答案：A**。超时先在任务内部抛 CancelledError（打印 cancelled），finally 打印 cleanup，异常重新抛出后在最外层变成 TimeoutError（打印 timeout）。已用 Python 3.12 实际运行。

</details>

### 4. 先作答

# 同一段代码，asyncio.run(main(True))，最后一行输出是？

- A. timeout
- B. done
- C. 程序卡住 10 秒

<details><summary>答案与解析</summary>

**正确答案：B**。任务吞掉了 CancelledError 并正常返回 "done"，timeout 上下文没有收到取消异常，不会抛 TimeoutError。这就是"吞掉取消会让超时失效"。已用 Python 3.12 实际运行。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 薄弱点怎么排优先级？</summary>

被问频率 × 岗位权重 × (1 - 掌握度) ÷ 补强小时数，在本周时间预算内按优先级依次挑，放不下的顺延。

</details>

<details><summary>2. 补强四步和验收标准？</summary>

读原理 → 写 20 行 demo → 写 30 秒答案 → 被追问 3 层；闭卷检验题 80% 以上、录音 40 秒内、前两层追问不卡才算补好。

</details>

<details><summary>3. 捕获 CancelledError 后为什么要重新抛出？</summary>

取消是靠这个异常传播的，吞掉它任务就会正常返回，超时和取消都会失效，上层以为任务完成了。

</details>

## 动手任务

① 把你自己两次复盘的薄弱点（没有就用示例）填进今天代码的 `WEAKS`，掌握度用检验题正确率来填，跑出本周补强清单；② 对排第一的薄弱点完整走一遍补强四步：写 demo（提交到 `yoke-agent/playground/`）、写 30 秒答案并录音；③ 给它出 3 道检验题，明天闭卷做。交付：排序输出 + demo 代码和输出 + 录音 + 3 道检验题。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
这是我的薄弱点清单和排序结果（粘贴代码输出），以及我为排第一的薄弱点写的 30 秒答案（粘贴）。请你：① 先判断我的排序是否合理，问我 2 个问题（比如某个点在目标岗位里是不是真的高频）；② 扮演面试官就排第一的薄弱点追问我 3 层，一次只问一个问题，不要提示；③ 最后按"讲清原理 / 有项目证据 / 扛住追问"给我打分，并指出还需要补的具体子问题。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 312 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day311](../Day311/README.md) ｜ [总目录](../INDEX.md) ｜ [Day313 →](../Day313/README.md)
