# Day 227 · 模型升级的回归风险

> 第 33 周 · 版本与配置管理 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-07-28（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能说清换模型（或升级模型快照）会带来哪几类回归，并写出"逐条对比 + P0 用例零退化 + 成本涨幅"的上线门禁，而不是只看平均成功率

**为什么值得学**：厂商每隔几个月就发新快照、旧快照会下线，"换模型后 Agent 变差了怎么发现"是 Agent 岗必问题；今天的门禁就是 M33 里"评测结果绑定版本、不达标不能灰度"的规则

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 换模型会带来哪些回归？
2. 模型升级的上线门禁怎么定？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 模型快照 snapshot | 带日期的固定模型版本，例如 model-a-2026-06；不带日期的别名会被厂商悄悄指向新版本 |
| 回归 regression | 原来能做对的事，改动之后做不对了 |
| 翻转 flip | 同一条评测用例，新旧版本结果不同：通过变失败叫退化，失败变通过叫变好 |
| P0 用例 | 出错就是线上事故的关键用例，比如退款工具、给下游的 JSON 格式 |
| 上线门禁 gate | 几条必须同时满足的规则，不满足就不允许进入灰度 |
| 弃用 deprecation | 厂商宣布旧快照在某天下线，到期前必须迁移 |

**结论**：换模型是 Agent 平台风险最大的改动之一，因为模型的变化是**全方位的**：输出格式、工具调用习惯、啰嗦程度、拒答倾向、时延都会变。防守方法是**固定快照 + 同一评测集跑新旧两版 + 逐条对比**，门禁至少看三件事：总成功率不明显下降、P0 用例零退化、成本和时延涨幅在范围内。今天的代码里新模型平均成功率和旧模型一样（都是 75%），但还是被拦住了。

**1. 换模型会坏在哪**

| 回归类型 | 典型表现 | 怎么测 |
| --- | --- | --- |
| 输出格式 | JSON 外面多包一层 markdown 代码块，下游 `json.loads` 直接报错 | 结构化输出用 Schema 校验（第 10 周） |
| 工具调用 | 该调工具时直接回答；工具名或参数写法变了；一次调多个工具 | 轨迹评测：工具选择和参数（第 31 周） |
| 啰嗦程度 | 输出 token 变多，成本和时延一起涨 | 统计平均输出 token |
| 拒答 / 安全 | 更爱拒绝，或者更容易被提示注入带跑 | "应拒绝"和注入用例集（第 29、31 周） |
| 对 Prompt 的敏感度 | 旧 Prompt 里的技巧在新模型上没用，甚至起反作用 | 同一评测集对比 |

**2. 为什么不能只看平均分**：平均成功率是"变好的"和"变坏的"相互抵消后的结果。今天的例子里，`multi_step` 变好了，`json_format` 退化了，平均分不变；但 `json_format` 是 P0，下游服务一解析就崩，这是线上事故。所以对比报告必须**逐条列出翻转**，退化的用例要人看一眼。

**3. 门禁规则怎么定**（今天代码的三条，YokeAgent 实际用的也是这个结构）

```
成功率下降不超过 2 个点     # 评测集小的时候噪声大，阈值要结合样本量
P0 用例零退化               # 一条都不能坏
输出 token 涨幅不超过 20%   # 成本和时延的代理指标
```

评测集越小，结果的随机波动越大：30 条用例里 1 条翻转就是 3.3 个点。所以要么扩大评测集，要么**每条用例跑 3 次取多数**（模型有随机性），要么把阈值设得宽一点但配合人工复核翻转用例。

**4. 工程上的做法**

- **固定快照**：配置里写 `model-a-2026-06`，不写 `model-a`。别名会被厂商指向新版本，等于有人在你不知道的时候换了模型。
- **换模型 = 发布新配置版本**：模型名是配置快照的一部分（昨天），换模型走同样的"评测 → 灰度 → 全量"流程，回滚就是指回旧版本。
- **Prompt 跟着调**：新模型往往要配合改 Prompt，改完的 Prompt 和新模型一起作为一个新配置版本评测。
- **提前迁移**：看到弃用公告就开始跑对比，不要等到下线前一周。
- **线上影子流量**：可以把一部分真实请求复制一份发给新模型（不返回给用户），对比两边的结果，这叫 shadow 测试；注意影子请求不能执行有副作用的工具。

**前端类比**：换模型就像**升级 React 大版本**：API 看起来没变，但渲染时机、Strict Mode 行为都可能变。前端的做法是跑完整的 E2E 回归 + 截图对比（视觉回归），看的是"哪些用例变了"，而不是"通过率是多少"。今天的逐条翻转报告就是 Agent 版的视觉回归 diff。

**在 YokeAgent 里**：第 31 周的评测流水线在 CI 里跑，结果写进 `eval_result` 表并绑定 `config_version`；发布页点"开始灰度"时先查这张表，不满足门禁就按钮置灰并列出原因。

**面试这样答：**换模型的回归是全方位的，格式、工具调用、输出长度、拒答都会变。我的做法是配置里固定带日期的模型快照，换模型等于发布一个新的配置版本；用同一个评测集跑新旧两版，逐条列出翻转的用例，门禁要求成功率不明显下降、P0 用例零退化、输出 token 涨幅不超过 20%。只看平均分会被"有的变好有的变坏"抵消掉，我遇到过平均分不变但 JSON 格式变了的情况。评测集小的时候每条跑多次，翻转用例人工复核。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day227_model_regression.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 227        # 打开这一天
node study-days/day.js 227 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day227_model_regression.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 11 | `def old_model()` |
| 18 | `def new_model()` |
| 25 | `def judge()` |
| 36 | `def run()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 模型升级回归：同一个评测集跑新旧两个模型，逐条对比，平均分涨了也可能不能上线
import json
```

#### 第 2 段 · 原文件第 4～8 行

```python
# 评测集：每条有 id、是否关键（P0）、验收函数
CASES = [
    ("refund_tool", True), ("order_query", True), ("json_format", True), ("faq_return", False),
    ("faq_invoice", False), ("chitchat", False), ("multi_step", False), ("ambiguous", False),
]
```

#### 第 3 段 · 原文件第 11～15 行

```python
def old_model(case: str) -> dict:
    # 假模型：旧快照 model-a-2026-01，两个难题做不好
    bad = {"multi_step", "ambiguous"}
    return {"ok_text": case not in bad, "json": '{"intent": "x"}', "tool": "refund" if case == "refund_tool" else None,
            "out_tokens": 120}
```

#### 第 4 段 · 原文件第 18～22 行

````python
def new_model(case: str) -> dict:
    # 假模型：新快照 model-a-2026-06，难题变好了，但 JSON 外面多包了一层 markdown，回答也更啰嗦
    json_text = '```json\n{"intent": "x"}\n```' if case == "json_format" else '{"intent": "x"}'
    return {"ok_text": case != "ambiguous", "json": json_text, "tool": "refund" if case == "refund_tool" else None,
            "out_tokens": 165}
````

#### 第 5 段 · 原文件第 25～33 行

```python
def judge(case: str, out: dict) -> bool:
    if case == "json_format":
        try:
            json.loads(out["json"])                 # 下游直接 json.loads，格式变了就是线上事故
        except json.JSONDecodeError:
            return False
    if case == "refund_tool" and out["tool"] != "refund":
        return False
    return out["ok_text"]
```

#### 第 6 段 · 原文件第 36～37 行

```python
def run(model) -> dict[str, tuple[bool, int]]:
    return {c: (judge(c, o := model(c)), o["out_tokens"]) for c, _ in CASES}
```

#### 第 7 段 · 原文件第 40～44 行

```python
old, new = run(old_model), run(new_model)
rate = lambda r: sum(ok for ok, _ in r.values()) / len(r)
tokens = lambda r: sum(t for _, t in r.values()) / len(r)
print(f"旧模型 成功率 {rate(old):.1%}  平均输出 {tokens(old):.0f} token")
print(f"新模型 成功率 {rate(new):.1%}  平均输出 {tokens(new):.0f} token")
```

#### 第 8 段 · 原文件第 46～49 行

```python
for c, p0 in CASES:
    if old[c][0] != new[c][0]:
        flip = "变好" if new[c][0] else "退化"
        print(f"  {c:<12} {flip}{'（P0 关键用例）' if p0 else ''}")
```

#### 第 9 段 · 原文件第 51～59 行

```python
# 上线门禁：三条都满足才能放量
p0_regress = [c for c, p0 in CASES if p0 and old[c][0] and not new[c][0]]
cost_up = tokens(new) / tokens(old) - 1
checks = {"成功率不下降超过 2 个点": rate(new) >= rate(old) - 0.02,
          "P0 用例零退化": not p0_regress,
          "输出 token 涨幅不超过 20%": cost_up <= 0.20}
for name, ok in checks.items():
    print(("✅ " if ok else "❌ ") + name)
print("结论:", "允许灰度" if all(checks.values()) else f"阻止上线，P0 退化 {p0_regress}，token 涨幅 {cost_up:.1%}")
```

### 参考输出（你的程序最后应该打印出这些）

```text
旧模型 成功率 75.0%  平均输出 120 token
新模型 成功率 75.0%  平均输出 165 token
  json_format  退化（P0 关键用例）
  multi_step   变好
✅ 成功率不下降超过 2 个点
❌ P0 用例零退化
❌ 输出 token 涨幅不超过 20%
结论: 阻止上线，P0 退化 ['json_format']，token 涨幅 37.5%
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，新旧模型的成功率分别是？

- A. 旧 75.0%，新 87.5%
- B. 旧 75.0%，新 75.0%
- C. 旧 62.5%，新 75.0%

<details><summary>答案与解析</summary>

**正确答案：B**。旧模型错 multi_step 和 ambiguous；新模型修好了 multi_step，但 json_format 退化，ambiguous 仍错，也是 6/8。

</details>

### 2. 先作答

# 新模型 json_format 用例的输出是 ```json\n{"intent": "x"}\n```，judge 为什么判失败？

- A. intent 的值不对
- B. json.loads 解析外面包了 markdown 的文本会抛 JSONDecodeError
- C. 输出太长

<details><summary>答案与解析</summary>

**正确答案：B**。多包的那层代码块标记不是合法 JSON，下游直接解析就会出错，所以它是 P0 退化。

</details>

### 3. 先作答

配置里写 model: "model-a"（不带日期的别名）有什么风险？

- A. 没有风险，总能用到最新最好的
- B. 厂商把别名指向新快照时，等于没经过评测就换了模型
- C. 别名调用更贵

<details><summary>答案与解析</summary>

**正确答案：B**。要写带日期的快照，换模型必须作为新配置版本走评测和灰度。

</details>

### 4. 先作答

评测集只有 30 条，新版本成功率从 80% 变成 76.7%，最合理的处理？

- A. 直接判定新版本更差
- B. 看翻转的是哪条、每条多跑几次，结合 P0 和成本一起判断
- C. 忽略，差别太小

<details><summary>答案与解析</summary>

**正确答案：B**。30 条里 1 条翻转就是 3.3 个点，噪声很大；要看具体翻转用例并重复运行。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 换模型会带来哪些回归？</summary>

输出格式、工具调用习惯、输出长度（成本和时延）、拒答和安全、对原 Prompt 的敏感度。

</details>

<details><summary>2. 模型升级的上线门禁怎么定？</summary>

固定快照；同一评测集跑新旧两版逐条对比；成功率不明显下降、P0 用例零退化、token 涨幅在阈值内；翻转用例人工复核。

</details>

## 动手任务

在今天代码基础上：① 给 `new_model` 加随机性模拟（用 `random.Random(42)` 固定种子），让 `ambiguous` 用例 50% 概率通过；② 每条用例跑 5 次，按"3 次以上通过才算通过"计算结果；③ 生成一份 Markdown 对比报告（成功率、平均 token、翻转用例表、门禁结论），打印出来。交付：代码 + 报告输出 + 一句话说明为什么要多次运行。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天写了模型升级的回归对比：同一评测集跑新旧两个假模型，逐条列翻转，门禁是成功率不降超 2 点、P0 零退化、token 涨幅不超过 20%（代码粘贴在下面）。请你扮演负责模型迁移的 Agent 平台负责人，追问我：评测集多大才够、模型随机性怎么处理、影子流量怎么做才安全、新模型需要改 Prompt 时怎么评测、厂商下线旧快照前的迁移计划。一次一个问题，等我回答再追问，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 227 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day226](../Day226/README.md) ｜ [总目录](../INDEX.md) ｜ [Day228 →](../Day228/README.md)
