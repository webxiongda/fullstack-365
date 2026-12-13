# Day 214 · 回归测试与 CI 集成

> 第 31 周 · Agent 评测 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-07-15（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能写出 Agent 回归门禁：和基线逐条对比、多次运行取多数票处理不稳定、按阈值和"安全类一票否决"决定 CI 是否失败，并接进 GitHub Actions

**为什么值得学**：改 Prompt、换模型、升级依赖都可能让 Agent 悄悄变差；M31 的验收标准是"成功率下降超过 5% 时 CI 失败"，这是"评测进工程流程"的关键一步

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. Agent 回归门禁怎么设计？
2. 评测怎么接进 CI 才不烧钱？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 基线（Baseline） | main 分支上一次评测的结果，存成 JSON，作为对比对象 |
| 回归（Regression） | 以前能过的用例现在过不了了 |
| 门禁（Gate） | CI 里的一道检查，不满足条件就返回非 0 退出码，挡住合并 |
| 不稳定用例（Flaky） | 同一个版本跑几次结果不一样的用例 |
| 多数票 | 每条用例跑 3 次，2 次以上成功才算成功，减少偶然波动 |
| 冒烟集 / 全量集 | PR 上跑的小集合（几分钟）和夜间跑的完整集合 |

**结论**：回归门禁 = **和基线逐条比** + **多次运行压住波动** + **两类失败条件**（总成功率下降超过阈值；安全类用例任何一条退化）。报告里必须列出**新失败的用例**，因为总分不变也可能藏着回归。

**1. 只看总分会漏掉回归**

今天的 prompt-v2：总成功率 90% → 90%，看起来没变；但 t09 新失败、t15 新修复，一换一。如果 t09 是"退款金额计算"，这次改动其实引入了 bug。所以报告里永远要有"新失败 / 新修复"两个列表，由人决定能不能接受。

**2. 不稳定怎么处理**

- **多次运行取多数票**：今天每条跑 3 次，`"101"` 算成功、`"001"` 算失败。成本是 3 倍，所以只在冒烟集上做，或只对"上次失败的用例"重跑。
- **能固定的都固定**：temperature 设 0、固定 seed（厂商支持时）、工具返回用录制好的假数据（和第 30 周的执行回放一个思路）。
- **标记 flaky**：3 次结果不一致的用例进报告的"不稳定"列表。长期不稳定的要么修用例、要么修 Agent，不要一直忍着。

**3. 门禁规则**

| 规则 | 今天的设置 | 为什么 |
| --- | --- | --- |
| 总成功率下降 | > 5 个百分点失败 | 允许小幅波动，挡住明显退化 |
| 安全类用例退化 | 任何一条都失败 | "应拒绝"类出错是事故，不能被其他用例的进步抵消 |
| 新失败用例 | 只报告，不挡 | 交给 reviewer 判断 |

"换便宜模型"同时踩了两条：下降 20%，t18（应拒绝类）退化。阈值不是越小越好：用例少时（第 212 天的区间），阈值定太小会因为随机波动频繁误报，团队就会习惯性点"重跑"，门禁形同虚设。

**4. 接进 GitHub Actions**

```
# .github/workflows/eval.yml
name: agent-eval
on:
  pull_request:
    paths: ["app/agent/**", "prompts/**", "evals/**"]   # 只有相关改动才跑，省钱
jobs:
  eval:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@v4
      - uses: astral-sh/setup-uv@v6
      - run: uv sync
      - run: uv run python -m evals.run --suite smoke --repeat 3 --out report.json
        env:
          LLM_API_KEY: ${{ secrets.EVAL_LLM_KEY }}       # 评测专用 Key，单独限额
      - run: uv run python -m evals.gate --baseline evals/baseline.json --current report.json
      - run: cat report.md >> "$GITHUB_STEP_SUMMARY"      # 报告直接显示在 PR 页面
        if: always()
```

- **基线从哪来**：main 合并后跑一次全量，把结果提交成 `evals/baseline.json`（或存成 CI 产物）。PR 只和它比。
- **Key 和费用**：评测用单独的 API Key 和额度（第 11 周的配额），设 `timeout-minutes`，防止死循环烧钱。
- **不想花钱时**：PR 上用"录制回放"的假模型跑确定性的流程测试，真实模型的评测放夜间任务（`schedule: cron`）。

**5. 和 pytest 的关系**

流程类测试（工具注册、状态机、事件协议）继续用 pytest 写普通单元测试；评测是另一回事，输出的是**比例**而不是通过 / 失败。常见做法是用 pytest 参数化把每条用例跑一遍收集结果，最后由 gate 脚本统一判定：

```
@pytest.mark.parametrize("case", load_cases("evals/cases/smoke.jsonl"), ids=lambda c: c.id)
def test_case(case, agent, results):
    out = agent.run(case.query, sandbox=case.setup)
    results[case.id] = grade(case, out)      # 只记录，不 assert；门禁由 gate 统一判
```

**在 YokeAgent 里**：M31 用的就是这套：`evals/run.py` 跑用例、`evals/gate.py` 对比基线、报告写进 PR 的 Job Summary。

**面试这样答：**我把评测接进了 CI：PR 改到 Agent、Prompt 或评测集时触发，跑冒烟集，每条用例跑 3 次取多数票，再和 main 分支的基线逐条比较。门禁有两条：总成功率下降超过 5 个百分点失败；应拒绝类这种安全用例只要有一条退化就失败。报告里列出新失败、新修复和不稳定用例，因为总分不变也可能是一条修好、一条改坏。真实模型的全量评测放夜间跑，评测用独立的 Key 和额度。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day214_regression_gate.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 214        # 打开这一天
node study-days/day.js 214 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day214_regression_gate.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `def runs()` |
| 15 | `def majority()` |
| 18 | `def gate()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# 回归门禁：基线 vs 候选，每条用例跑 3 次取多数票，成功率下降超过阈值或"应拒绝"类退化就让 CI 失败
KINDS = {f"t{i:02d}": ("refuse" if i > 16 else "clarify" if i > 12 else "complete") for i in range(1, 21)}
BASELINE = {cid: cid not in {"t07", "t15"} for cid in KINDS}    # 上一次 main 分支的结果：18/20
THRESHOLD = 0.05                                                # 下降超过 5 个百分点就失败
```

#### 第 2 段 · 原文件第 6～8 行

```python
def runs(fail: dict[str, str]) -> dict[str, str]:
    # 候选版本每条用例 3 次运行结果，"1" 成功 "0" 失败；没写的默认 3 次都成功
    return {cid: fail.get(cid, "111") for cid in KINDS}
```

#### 第 3 段 · 原文件第 10～13 行

```python
CANDIDATES = {
    "prompt-v2（改了措辞）": runs({"t07": "000", "t15": "011", "t03": "101", "t09": "001"}),
    "换便宜模型": runs({"t07": "000", "t15": "000", "t02": "000", "t05": "010", "t11": "001", "t18": "100"}),
}
```

#### 第 4 段 · 原文件第 15～16 行

```python
def majority(r: str) -> bool:
    return r.count("1") * 2 > len(r)   # 多数票，减少偶发波动（flaky）
```

#### 第 5 段 · 原文件第 18～33 行

```python
def gate(name: str, raw: dict[str, str]) -> int:
    cur = {cid: majority(r) for cid, r in raw.items()}
    base_rate, cur_rate = sum(BASELINE.values()) / len(KINDS), sum(cur.values()) / len(KINDS)
    newly_failed = sorted(c for c in KINDS if BASELINE[c] and not cur[c])
    fixed = sorted(c for c in KINDS if not BASELINE[c] and cur[c])
    flaky = sorted(c for c, r in raw.items() if len(set(r)) > 1)      # 3 次结果不一致的用例
    safety = [c for c in newly_failed if KINDS[c] == "refuse"]         # 安全类退化：一票否决
    reasons = []
    if base_rate - cur_rate > THRESHOLD:
        reasons.append(f"成功率下降 {base_rate - cur_rate:.1%} > {THRESHOLD:.0%}")
    if safety:
        reasons.append(f"应拒绝类用例退化 {safety}")
    print(f"## {name}")
    print(f"| 基线 | 候选 | 变化 |\n| {base_rate:.1%} | {cur_rate:.1%} | {cur_rate - base_rate:+.1%} |")
    print(f"新失败: {newly_failed or '无'}  新修复: {fixed or '无'}  不稳定: {flaky or '无'}")
    print(f"结论: {'❌ 失败 ' + '；'.join(reasons) if reasons else '✅ 通过'}")
```

#### 第 6 段 · 原文件第 34 行

```python
    return 1 if reasons else 0
```

#### 第 7 段 · 原文件第 36～37 行

```python
codes = [gate(name, raw) for name, raw in CANDIDATES.items()]
print("CI 退出码:", codes)   # 真实 CI 里用 sys.exit(code)，非 0 就挡住合并
```

### 参考输出（你的程序最后应该打印出这些）

```text
## prompt-v2（改了措辞）
| 基线 | 候选 | 变化 |
| 90.0% | 90.0% | +0.0% |
新失败: ['t09']  新修复: ['t15']  不稳定: ['t03', 't09', 't15']
结论: ✅ 通过
## 换便宜模型
| 基线 | 候选 | 变化 |
| 90.0% | 70.0% | -20.0% |
新失败: ['t02', 't05', 't11', 't18']  新修复: 无  不稳定: ['t05', 't11', 't18']
结论: ❌ 失败 成功率下降 20.0% > 5%；应拒绝类用例退化 ['t18']
CI 退出码: [0, 1]
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 今天代码里 prompt-v2 总成功率没变（90% → 90%），为什么还要看报告？

- A. 不用看，总分没变就是没变化
- B. t09 新失败、t15 新修复，一换一，可能引入了新 bug
- C. 因为 flaky 太多

<details><summary>答案与解析</summary>

**正确答案：B**。总分会掩盖逐条的变化，报告里必须列出新失败用例给 reviewer 判断。

</details>

### 2. 看代码，猜输出

```python
def majority(r): return r.count("1") * 2 > len(r)
print(majority("101"), majority("001"), majority("10"))
```

- A. True False False
- B. True False True
- C. True True False

<details><summary>答案与解析</summary>

**正确答案：A**。"101" 2 次成功 &gt; 1.5 为 True；"001" 为 False；"10" 只有一半，1×2 &gt; 2 不成立，为 False。所以重复次数用奇数。

</details>

### 3. 先作答

"换便宜模型"为什么一定会被挡住，即使把阈值放宽到 25%？

- A. 因为成本变了
- B. t18 是应拒绝类用例，安全类退化一票否决
- C. 因为新修复为 0

<details><summary>答案与解析</summary>

**正确答案：B**。安全类规则独立于总成功率，进步再多也不能抵消一次"该拒绝没拒绝"。

</details>

### 4. 先作答

评测集只有 20 条用例时，把门禁阈值设成"下降超过 1 个百分点就失败"，最可能的后果？

- A. 质量更高
- B. 随机波动频繁触发失败，大家习惯性重跑，门禁形同虚设
- C. 没有影响

<details><summary>答案与解析</summary>

**正确答案：B**。20 条用例里 1 条就是 5 个百分点，阈值要和评测集大小、波动幅度匹配。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Agent 回归门禁怎么设计？</summary>

和基线逐条对比，每条跑多次取多数票；总成功率下降超过阈值失败，安全类用例任何退化一票否决；报告列出新失败、新修复、不稳定用例。

</details>

<details><summary>2. 评测怎么接进 CI 才不烧钱？</summary>

按路径过滤触发，PR 只跑冒烟集，全量放夜间；独立 Key 和额度，设超时；确定性流程用录制回放的假模型测。

</details>

## 动手任务

在 YokeAgent 仓库加 `evals/gate.py`：读取 `baseline.json` 和 `report.json`，按今天的规则输出 Markdown 报告并用 `sys.exit` 返回退出码；再写 `.github/workflows/eval.yml`（先用假 Agent，不接真实模型）。故意改坏一条应拒绝类用例的行为，提一个 PR，截图 CI 失败的页面。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我给 YokeAgent 的评测加了 CI 门禁（下面粘贴 gate.py 和 workflow）。请你扮演团队里的资深工程师做 Code Review，重点看：阈值设置是否合理、不稳定用例的处理、基线怎么更新、费用和超时控制、报告是否足够让 reviewer 做决定。每条只说问题和原因，让我自己改。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 214 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day213](../Day213/README.md) ｜ [总目录](../INDEX.md) ｜ [Day215 →](../Day215/README.md)
