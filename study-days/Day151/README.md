# Day 151 · 用户画像与个性化

> 第 22 周 · Agent Memory ｜ 阶段 P3 · Agent 核心
> 日期：2027-05-13（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能把零散的记忆汇总成带置信度和证据数的结构化用户画像，按阈值渲染进 system prompt，并让用户的明确纠正立刻生效

**为什么值得学**：个性化是 AI 产品留存的关键，但"猜错还自作主张"比不个性化更糟；画像的置信度、纠正和可编辑，是面试里体现产品判断的地方

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 用户画像的字段值怎么定？
2. 个性化怎么避免"自作多情"？
3. 个性化可以作用在哪几层？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 用户画像 profile | 从很多条记忆里汇总出来的结构化字段：常用语言、水平、回答风格 |
| 观察 observation | 一条证据：哪天、从哪看出来的、是用户亲口说的还是推断的 |
| 置信度 | 当前值的票数占这个字段总票数的比例，越高越有把握 |
| 显式 / 隐式信号 | 显式：用户直接说"用 TS 写"；隐式：最近总在问 Python 问题 |
| 冷启动 | 新用户没有任何记忆时的默认行为 |
| 过度个性化 | 根据一两次行为就下结论，结果答非所问或让用户觉得被"监视" |

**结论**：画像是长期语义记忆的"汇总视图"。每个字段由多条观察投票决定，票的权重看两点：**亲口说的比推断的重**（今天代码是 3 倍），**越近越重**（半衰期 30 天）。只有置信度过阈值（0.6）的字段才写进 prompt；用户明确纠正时，新的显式观察要能立刻扭转结果。

**1. 今天代码的投票过程（today=30）**

```
lang：TypeScript  显式 第 1 天   3 × 0.5^(29/30) ≈ 1.53
      Python      推断 第 20/25/28 天  0.79 + 0.89 + 0.95 ≈ 2.64
      → Python 胜出，置信度 2.64 / 4.17 ≈ 0.63
用户纠正"还是用 TS 写"（显式，第 30 天，权重 3）
      TypeScript  1.53 + 3 = 4.53  → 置信度 0.63，翻回 TypeScript
```

最近在学 Python 的行为让画像"猜"成了 Python，这正是隐式信号的风险：用户在学 Python，不代表他希望示例代码都用 Python。用户一纠正，显式信号的高权重马上把结果扳回来。

**2. 画像为什么要结构化**

|  | 零散记忆（第 149 天） | 结构化画像 |
| --- | --- | --- |
| 形式 | 一条条文本 + 向量 | 固定字段：lang、level、style、timezone |
| 用法 | 按 query 检索相关的几条 | 每次对话都整体放进 system prompt |
| 冲突 | 可能同时检索出矛盾的两条 | 每个字段只有一个当前值 |
| 用户可见 | 一个长列表 | 一个设置页，可以直接改 |

```
# 真实项目用 Pydantic 定义画像（第 3 周），模型更新画像时输出这个结构
class Profile(BaseModel):
    lang: str | None = None             # 示例代码语言
    level: Literal["junior", "mid", "senior"] | None = None
    style: str | None = None            # 回答风格
    timezone: str = "Asia/Shanghai"     # 冷启动默认值
    locked: set[str] = set()            # 用户手动设置过的字段，自动更新不能改
```

**3. 个性化用在哪三层**

- **Prompt 层**：今天的 `render_prompt`，把高置信字段写成指令。最简单，效果最直接。
- **检索层**：RAG 召回时按画像加权，比如 level=senior 的用户降低入门文档的排名。
- **工具层**：工具默认参数来自画像，比如生成代码工具默认 `language=profile.lang`，时间相关工具默认用户时区。

**4. 产品上的分寸**

- **阈值宁高勿低**：拿不准的字段不写进 prompt，用默认行为。猜错的代价比不个性化大。
- **用户手动设置的锁定**：用户在设置页改过的字段进 `locked`，自动推断永远不能覆盖。
- **可解释**：画像每个字段能展示"依据：你在 3 次对话中提到"，用户才敢信任，也方便纠正。
- **不推断敏感属性**：年龄、健康、政治倾向、收入这类不做推断，哪怕能推断出来（第 152 天的隐私规则）。
- **冷启动**：新用户用租户级默认画像（比如公司统一用 TypeScript），对话几次后再个性化。

**5. 画像什么时候更新**：和第 150 天的后台写入一起，会话结束后异步任务把新观察追加进去、重新计算画像，再写回 profile 表；不要每轮对话都重算，成本高且画像会抖动。

**前端类比**：像推荐系统给你推内容，但前端要留一个"不感兴趣"按钮（纠正）和一个"偏好设置"页（锁定字段）；置信度阈值像 A/B 实验里的显著性门槛，没到就不下结论。

**在 YokeAgent 里**：profiles 表一用户一行 JSONB，observations 表存证据；Agent 运行前读画像渲染进 system prompt；前端"我的偏好"页展示每个字段的值、依据和置信度，用户改过的字段锁定。

**面试这样答：**我把用户画像当作长期语义记忆的结构化汇总。每个字段由多条观察投票决定，用户亲口说的权重高于推断的，越近的权重越大，按半衰期衰减；当前值的票数占比就是置信度，只有超过阈值的字段才写进 system prompt，拿不准就用默认行为。用户明确纠正会作为高权重的显式观察立刻扭转结果，用户在设置页改过的字段锁定，自动推断不能覆盖。个性化可以作用在 prompt、检索排序和工具默认参数三层，敏感属性不做推断。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day151_user_profile.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 151        # 打开这一天
node study-days/day.js 151 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day151_user_profile.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `class Observation` |
| 25 | `def build_profile()` |
| 41 | `def render_prompt()` |

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 用户画像：从多条记忆里汇总出结构化画像（带置信度和证据），再按画像个性化 system prompt
from collections import Counter
from dataclasses import dataclass
```

#### 第 2 段 · 原文件第 6～11 行

```python
@dataclass(frozen=True)
class Observation:
    field: str
    value: str
    day: int  # 第几天观察到的
    explicit: bool  # 用户亲口说的（True）还是从行为推断的（False）
```

#### 第 3 段 · 原文件第 14～22 行

```python
OBS = [
    Observation("lang", "TypeScript", 1, True),
    Observation("lang", "Python", 20, False),  # 最近在学 Python，推断
    Observation("lang", "Python", 25, False),
    Observation("lang", "Python", 28, False),
    Observation("level", "senior", 1, True),
    Observation("style", "先结论后细节", 3, True),
    Observation("style", "要详细推导", 9, False),
]
```

#### 第 4 段 · 原文件第 25～38 行

```python
def build_profile(obs: list[Observation], today: int) -> dict[str, dict]:
    profile: dict[str, dict] = {}
    for f in sorted({o.field for o in obs}):
        votes: Counter[str] = Counter()
        for o in obs:
            if o.field != f:
                continue
            weight = 3.0 if o.explicit else 1.0  # 明说的权重是推断的 3 倍
            weight *= 0.5 ** ((today - o.day) / 30)  # 越近越可信，半衰期 30 天
            votes[o.value] += weight
        (best, w), total = votes.most_common(1)[0], sum(votes.values())
        evidence = sum(1 for o in obs if o.field == f and o.value == best)
        profile[f] = {"value": best, "confidence": round(w / total, 2), "evidence": evidence}
    return profile
```

#### 第 5 段 · 原文件第 41～47 行

```python
def render_prompt(profile: dict[str, dict], min_conf: float = 0.6) -> str:
    lines = ["你是 YokeAgent 助手。"]
    templates = {"lang": "示例代码默认用 {}。", "level": "用户水平：{}，跳过入门解释。", "style": "回答风格：{}。"}
    for f, p in profile.items():
        if p["confidence"] >= min_conf:  # 拿不准的画像不写进 prompt，避免"自作多情"
            lines.append(templates[f].format(p["value"]))
    return "\n".join(lines)
```

#### 第 6 段 · 原文件第 50～58 行

```python
profile = build_profile(OBS, today=30)
for f, p in profile.items():
    print(f, p)
print("--- 个性化 system prompt ---")
print(render_prompt(profile))
print("--- 用户纠正：'还是用 TS 写' ---")
OBS.append(Observation("lang", "TypeScript", 30, True))
print("lang ->", build_profile(OBS, today=30)["lang"])
print(render_prompt(build_profile(OBS, today=30)).splitlines()[1])
```

### 参考输出（你的程序最后应该打印出这些）

```text
lang {'value': 'Python', 'confidence': 0.63, 'evidence': 3}
level {'value': 'senior', 'confidence': 1.0, 'evidence': 1}
style {'value': '先结论后细节', 'confidence': 0.72, 'evidence': 1}
--- 个性化 system prompt ---
你是 YokeAgent 助手。
示例代码默认用 Python。
用户水平：senior，跳过入门解释。
回答风格：先结论后细节。
--- 用户纠正：'还是用 TS 写' ---
lang -> {'value': 'TypeScript', 'confidence': 0.63, 'evidence': 2}
示例代码默认用 TypeScript。
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码（today=30，用户纠正之前）
print(profile["lang"])
```

- A. {'value': 'TypeScript', 'confidence': 0.63, 'evidence': 1}
- B. {'value': 'Python', 'confidence': 0.63, 'evidence': 3}
- C. {'value': 'Python', 'confidence': 1.0, 'evidence': 3}

<details><summary>答案与解析</summary>

**正确答案：B**。三条近期的 Python 推断加起来约 2.64，超过第 1 天那条 TS 显式观察衰减后的 1.53，置信度约 0.63。

</details>

### 2. 先作答

如果把 render_prompt 的 min_conf 调到 0.7，纠正前的 system prompt 里还会有"示例代码默认用 Python。"吗？

- A. 会
- B. 不会，lang 的置信度 0.63 低于 0.7
- C. 会报错

<details><summary>答案与解析</summary>

**正确答案：B**。只有置信度不低于阈值的字段才会写进 prompt；style 0.72 和 level 1.0 仍会写入。

</details>

### 3. 先作答

用户在"我的偏好"页把语言手动设成 Go，之后 10 次对话都在问 Python。画像的 lang 应该是？

- A. Python，行为比设置更真实
- B. Go，用户手动设置的字段锁定，自动推断不能覆盖
- C. 在 Go 和 Python 之间轮换

<details><summary>答案与解析</summary>

**正确答案：B**。手动设置是最强的显式信号，进 locked 后自动更新不能改，用户可以自己再改。

</details>

### 4. 先作答

下面哪个字段不应该由系统自动推断进画像？

- A. 常用编程语言
- B. 回答风格偏好
- C. 健康状况

<details><summary>答案与解析</summary>

**正确答案：C**。健康、年龄、政治倾向等敏感属性不做推断，即使能推断出来。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 用户画像的字段值怎么定？</summary>

多条观察投票：显式比隐式权重高、越近权重越大（半衰期衰减），票数最高的为当前值，票数占比为置信度。

</details>

<details><summary>2. 个性化怎么避免"自作多情"？</summary>

置信度过阈值才写进 prompt；用户纠正立刻生效；手动设置的字段锁定；展示依据可解释；不推断敏感属性。

</details>

<details><summary>3. 个性化可以作用在哪几层？</summary>

Prompt 层（写进 system 指令）、检索层（按画像调整召回排序）、工具层（画像作为工具默认参数）。

</details>

## 动手任务

在今天代码基础上：① 给画像加 `locked` 集合，实现 `set_by_user(field, value)`：被锁定的字段直接取用户设置的值，置信度 1.0；② 增加 `timezone` 字段的冷启动默认值 `Asia/Shanghai`，没有任何观察时也能渲染；③ 让 `render_prompt` 在每个字段后面附上依据，例如"（依据：3 次观察）"。交付：代码 + 输出截图，输出里能看到锁定字段不受推断影响。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天做了一个 Agent 的用户画像：多条观察加权投票、置信度阈值、用户纠正（代码在下面）。请你扮演一个挑剔的用户和面试官，轮流做两件事：先以用户身份说一句会让画像出错的话（比如"帮我同事写段 Java"），让我判断画像该不该变；再以面试官身份追问我的规则会不会误伤。每次只来一轮，等我回答后再继续，不要直接给出正确规则。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 151 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day150](../Day150/README.md) ｜ [总目录](../INDEX.md) ｜ [Day152 →](../Day152/README.md)
