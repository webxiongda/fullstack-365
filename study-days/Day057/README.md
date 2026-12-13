# Day 057 · Transformer、Token 与上下文窗口

> 第 9 周 · LLM 基础原理 ｜ 阶段 P2 · LLM 应用 × AI 全栈成型
> 日期：2027-02-08（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能说清大模型"一个 token 一个 token 往外蹦"的原理，算得出一段对话占多少上下文窗口，并会按预算裁剪历史

**为什么值得学**：Token 是大模型的计费单位、长度单位和速度单位；YokeAgent 的成本统计、历史裁剪、RAG 切片大小全都以 token 为准，面试第一问常是"Token 和上下文窗口是什么"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 大模型生成文本的基本原理？
2. 上下文窗口包括什么？超了怎么办？
3. 中文大概多少 token？以什么为准？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Token | 模型读写文字的最小单位，可能是一个词、半个词、一个汉字，甚至几个字节 |
| 分词器 Tokenizer | 把文字切成 token 并映射成整数 id 的程序，每家模型各有一套 |
| BPE | Byte Pair Encoding，从单个字符开始，反复把"最常一起出现的两块"合并成新 token |
| Embedding | 把每个 token id 变成一串浮点数（向量），模型只认识向量 |
| Self-Attention | 自注意力：每个 token 回头看前面所有 token，决定该"关注"谁 |
| 上下文窗口 | 一次请求里**输入 + 输出**加起来的 token 上限，比如 128K |
| KV Cache | 把前面 token 算过的中间结果存起来，生成下一个 token 时不用重算 |

**结论**：今天的大模型几乎都是 **Decoder-only Transformer**，本质只做一件事：**根据前面所有 token，预测下一个 token 的概率分布**，挑一个出来接上，再预测下一个，直到遇到结束符或达到上限。你在页面上看到的"逐字输出"，就是这个循环的真实样子。

**1. 一句话从输入到输出经过什么**

```
"YokeAgent 是一个" → 分词 → [token id...] → Embedding 向量
  → N 层 Transformer（每层：自注意力 + 前馈网络）
  → 最后一层输出"下一个 token 的分数 logits" → softmax 变成概率 → 采样出 "平台"
  → 把 "平台" 接到输入末尾，再来一轮
```

- **自注意力**：每个 token 生成 Q（我想找什么）、K（我是什么）、V（我的内容）三个向量，用 Q 和所有 K 算相似度，再按相似度加权求和 V。生成时加"因果遮罩"，只能看前面，不能偷看后面。
- **为什么长上下文贵**：注意力要两两比较，计算量随长度近似平方增长；KV Cache 省掉了重复计算，但显存占用随长度线性增长。所以长输入又慢又贵，厂商按 token 计价。
- 前端类比：生成过程像一个 `while (!done) { next = predict(tokens); tokens.push(next) }` 循环，KV Cache 就是这个循环里的 memo 缓存。

**2. Token 是怎么切出来的（今天的代码）**

BPE 训练时先把词拆成单个字符，统计所有相邻字符对出现的次数，把最多的一对合并成新 token，重复几万次就得到词表。编码新文本时按同样顺序合并。代码里 `newest` 学成了 2 个 token，没见过的 `zoo` 只能拆成 3 个单字符。

- 真实模型用**字节级 BPE**：先把文本转成 UTF-8 字节再合并，所以任何字符都能编码，不会出现"未知字"。
- 中文一个汉字是 3 个 UTF-8 字节，常用字会被合并成 1 个 token，生僻字可能占 2～3 个。不同分词器差别很大，粗略估算可以按"1 个汉字约 1～1.5 个 token、1 个英文单词约 1.3 个 token"，**准确数字以 API 返回的 usage 为准**。
- 模型看到的是 token 不是字母，所以"strawberry 里有几个 r"这种题容易错，倒着写单词、精确计数也是弱项。

**3. 上下文窗口：输入和输出共用**

| 概念 | 含义 | 踩坑 |
| --- | --- | --- |
| 上下文窗口 | system + 历史 + 工具定义 + 本次输入 + 本次输出 的总和上限 | 输入塞满了，输出就没空间，会报错或被截断 |
| 最大输出 max_tokens | 单独限制本次最多生成多少 token | 设太小会 finish_reason=length，回答说一半 |
| 有效长度 | 模型真正"用得好"的长度往往小于标称值 | 关键信息放在长文中间容易被忽略（lost in the middle） |

今天代码里的 `fit()` 是最朴素的裁剪策略：先给输出预留空间，system 永远保留，再从最新的消息往回装，装不下就停。后面第 15 周会升级成"摘要 + 裁剪"。

**4. 在 YokeAgent 里**：每次调用模型前算一遍预算（窗口 − 预留输出 − system − 工具定义），超了就裁剪历史；每次调用后把 usage 里的 token 数落库，用于计费和限额。Agent 多轮执行时历史会越来越长，这是成本失控的第一大原因。

**面试这样答：**主流大模型是 Decoder-only Transformer，做的是自回归的下一个 token 预测：文本先经分词器切成 token，转成向量，经过多层自注意力，输出下一个 token 的概率分布，采样后接到末尾继续生成。分词一般用字节级 BPE，中文大约 1 个字 1 到 1.5 个 token，准确数以 usage 为准。上下文窗口是输入加输出的总上限，注意力计算随长度增长很快，所以长上下文又慢又贵；工程上我会预留输出空间，按 token 预算裁剪历史，关键信息放在开头或结尾。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day57_mini_bpe.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 57        # 打开这一天
node study-days/day.js 57 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day57_mini_bpe.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 5 | `def merge()` |
| 18 | `def train_bpe()` |
| 35 | `def encode()` |
| 57 | `def count()` |
| 61 | `def fit()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 手写迷你 BPE + 上下文窗口裁剪：看懂"Token 不是字也不是词"
from collections import Counter
```

#### 第 2 段 · 原文件第 5～15 行

```python
def merge(syms: list[str], pair: tuple[str, str]) -> list[str]:
    # 把相邻的 pair 合成一个新符号
    out, i = [], 0
    while i < len(syms):
        if i + 1 < len(syms) and (syms[i], syms[i + 1]) == pair:
            out.append(syms[i] + syms[i + 1])
            i += 2
        else:
            out.append(syms[i])
            i += 1
    return out
```

#### 第 3 段 · 原文件第 18～32 行

```python
def train_bpe(corpus: list[str], num_merges: int) -> list[tuple[str, str]]:
    freq = Counter(corpus)
    split = {w: list(w) for w in freq}  # 一开始每个字符是一个 token
    merges: list[tuple[str, str]] = []
    for _ in range(num_merges):
        pairs: Counter[tuple[str, str]] = Counter()
        for w, n in freq.items():
            for a, b in zip(split[w], split[w][1:]):
                pairs[(a, b)] += n
        if not pairs:
            break
        best = max(pairs, key=lambda p: (pairs[p], p))  # 出现最多的相邻对，平局按字典序
        merges.append(best)
        split = {w: merge(s, best) for w, s in split.items()}
    return merges
```

#### 第 4 段 · 原文件第 35～39 行

```python
def encode(word: str, merges: list[tuple[str, str]]) -> list[str]:
    syms = list(word)
    for p in merges:  # 按训练时的顺序依次合并
        syms = merge(syms, p)
    return syms
```

#### 第 5 段 · 原文件第 42～47 行

```python
corpus = ["low"] * 5 + ["lower"] * 2 + ["newest"] * 6 + ["widest"] * 3
merges = train_bpe(corpus, num_merges=6)
print("学到的合并规则:", ["".join(p) for p in merges])
for w in ["newest", "lowest", "slow", "zoo"]:
    toks = encode(w, merges)
    print(f"{w:<7} -> {toks}  共 {len(toks)} 个 token")
```

#### 第 6 段 · 原文件第 49～51 行

```python
# 真实模型是"字节级" BPE：没见过的字符先拆成 UTF-8 字节，所以中文常常更费 token
for s in ["agent", "智能体"]:
    print(f"{s}: {len(s)} 个字符, {len(s.encode())} 个 UTF-8 字节")
```

#### 第 7 段 · 原文件第 53～54 行

```python
# 上下文窗口 = 输入 + 输出共用一个上限；超了就从最旧的历史开始丢，system 永远保留
WINDOW, RESERVED_OUTPUT = 40, 10
```

#### 第 8 段 · 原文件第 57～58 行

```python
def count(text: str) -> int:
    return len(text.encode()) // 3 + 1  # 粗略估算：约 3 个字节 1 个 token
```

#### 第 9 段 · 原文件第 61～70 行

```python
def fit(messages: list[dict]) -> list[dict]:
    system, history = messages[0], messages[1:]
    budget = WINDOW - RESERVED_OUTPUT - count(system["content"])
    kept: list[dict] = []
    for m in reversed(history):  # 从最新的往回装
        if count(m["content"]) > budget:
            break
        budget -= count(m["content"])
        kept.insert(0, m)
    return [system, *kept]
```

#### 第 10 段 · 原文件第 73～79 行

```python
msgs = [{"role": "system", "content": "你是 YokeAgent 助手"},
        {"role": "user", "content": "帮我写一份周报，内容包括本周完成的三件事"},
        {"role": "assistant", "content": "好的，请告诉我是哪三件事"},
        {"role": "user", "content": "接入 Redis、JWT、限流"}]
print("裁剪前", len(msgs), "条，估算", sum(count(m["content"]) for m in msgs), "token")
kept = fit(msgs)
print("裁剪后", len(kept), "条:", [m["content"][:6] for m in kept])
```

### 参考输出（你的程序最后应该打印出这些）

```text
学到的合并规则: ['st', 'est', 'ow', 'low', 'west', 'ne']
newest  -> ['ne', 'west']  共 2 个 token
lowest  -> ['low', 'est']  共 2 个 token
slow    -> ['s', 'low']  共 2 个 token
zoo     -> ['z', 'o', 'o']  共 3 个 token
agent: 5 个字符, 5 个 UTF-8 字节
智能体: 3 个字符, 9 个 UTF-8 字节
裁剪前 4 条，估算 52 token
裁剪后 2 条: ['你是 Yok', '接入 Red']
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
merges = train_bpe(corpus, num_merges=6)   # 今天代码里的语料
print(encode("slow", merges))
```

- A. ['slow']
- B. ['s', 'low']
- C. ['s', 'l', 'o', 'w']

<details><summary>答案与解析</summary>

**正确答案：B**。语料里 low 出现得多，已经学成了一个 token，s 没和别人合并过，所以是 ['s', 'low']。

</details>

### 2. 先作答

print(len("智能体".encode()))

- A. 3
- B. 6
- C. 9

<details><summary>答案与解析</summary>

**正确答案：C**。常用汉字在 UTF-8 里各占 3 个字节，3 个字就是 9 个字节；字节级 BPE 会再把它们合并成更少的 token。

</details>

### 3. 先作答

上下文窗口 128K，这次输入已经 120K，max_tokens 设成 16K，会怎样？

- A. 正常输出 16K
- B. 超出窗口：有的厂商直接报错，有的最多只能再生成约 8K
- C. 模型会自动把输入压缩到 112K

<details><summary>答案与解析</summary>

**正确答案：B**。输入和输出共用一个窗口，120K + 16K 超过 128K。模型不会帮你压缩，裁剪要自己做。

</details>

### 4. 先作答

为什么大模型经常数不对 "strawberry" 里有几个 r？

- A. 模型不会数数
- B. 模型看到的是 token（比如 str / aw / berry），不是一个个字母
- C. temperature 太高

<details><summary>答案与解析</summary>

**正确答案：B**。分词把字母合并成了更大的块，模型没有直接"看到"每个字母。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 大模型生成文本的基本原理？</summary>

Decoder-only Transformer 做自回归预测：根据前面所有 token 算出下一个 token 的概率分布，采样一个接到末尾，循环直到结束。

</details>

<details><summary>2. 上下文窗口包括什么？超了怎么办？</summary>

system、历史、工具定义、本次输入和输出的 token 总和；调用前预留输出空间，按预算从旧到新裁剪历史或做摘要。

</details>

<details><summary>3. 中文大概多少 token？以什么为准？</summary>

粗估 1 个汉字约 1～1.5 个 token，不同分词器差别大；计费和统计以 API 返回的 usage 为准。

</details>

## 动手任务

在 `yoke-agent/playground/day57/` 运行今天的代码，然后：① 把 `num_merges` 改成 2 和 10，记录 `newest` 的切分结果怎么变；② 给 `fit()` 增加一条规则：最新一条 user 消息无论多长都必须保留，装不下就截断它的开头；③ 在 README 里用 3 句话写清"上下文窗口 = 输入 + 输出"。交付：代码 + 两次运行输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我是前端转 AI 应用开发，今天学了 Transformer 的生成原理、BPE 分词和上下文窗口，还手写了一个迷你 BPE（粘贴代码）。请你扮演面试官，先让我用自己的话解释"模型为什么是一个 token 一个 token 输出的"，再追问 KV Cache、长上下文为什么贵、中文 token 怎么估算。每次只问一个问题，等我回答后指出不准确的地方，不要直接给标准答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 57 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day056](../Day056/README.md) ｜ [总目录](../INDEX.md) ｜ [Day058 →](../Day058/README.md)
