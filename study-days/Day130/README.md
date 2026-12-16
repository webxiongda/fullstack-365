# Day 130 · Prompt 缓存与语义缓存

> 第 19 周 · 模型网关 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-29（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能区分厂商侧的 Prompt 前缀缓存、网关的精确缓存和语义缓存，知道各自省什么、各自的风险

**为什么值得学**：缓存是降低 LLM 成本和首 token 延迟最直接的手段；面试官常追问"语义缓存会不会答错""缓存怎么做租户隔离"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 怎么让厂商的 Prompt 前缀缓存命中更多？
2. 网关精确缓存的 key 怎么设计？
3. 语义缓存的主要风险和对策？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Prompt 缓存（前缀缓存） | 厂商把你上次请求开头相同的部分算好的中间结果存起来，下次相同前缀直接复用，便宜又快 |
| 精确缓存 | 网关把"完全相同的请求"的回答存下来，下次直接返回，一个 token 都不花 |
| 语义缓存 | 问题意思差不多（向量相似度超过阈值）就返回之前的答案 |
| 规范化 JSON | 把请求按固定顺序序列化（排序键、去空格），保证内容相同的请求得到相同的缓存 key |
| KV Cache | 模型推理时每个 token 的中间计算结果；前缀缓存缓存的就是这个 |
| 误命中 | 语义缓存把"意思不同"的问题当成同一个，返回了错误答案 |

**结论**：三种缓存层级不同。前缀缓存在厂商那边，**只要把稳定内容放前面**就自动生效；精确缓存在网关，只缓存 temperature=0 的确定性请求；语义缓存省得最多但会答错，只用在 FAQ 这类答案稳定的场景，并且阈值要靠评测定。

**1. 厂商侧的 Prompt 前缀缓存**

模型处理输入时，要为每个 token 计算 KV Cache。如果两次请求开头完全相同（系统提示 + 工具定义 + 知识库片段），这部分就可以复用。OpenAI 对 1024 token 以上的提示自动做前缀缓存，命中部分按折扣价计费；Anthropic 需要在消息里标 `cache_control` 断点，默认缓存约 5 分钟；DeepSeek 也有自动的上下文硬盘缓存。具体规则和价格以各厂商文档为准。

- **关键是"从头开始一字不差"**：今天的代码里，把"现在时间"放在最前面，前缀从第一个字就不同，命中 0；放到系统提示和工具定义之后，命中 4500 字符。
- 所以提示词的顺序是：**系统提示 → 工具定义 → 固定示例 → 检索到的文档 → 历史消息 → 本轮问题**，越稳定越靠前。时间、用户名、随机 ID 这类动态内容往后放。
- 工具列表的顺序也要固定（按名字排序），JSON 序列化要稳定，否则每次都打不中。
- usage 里会返回命中的 token 数（OpenAI 是 `prompt_tokens_details.cached_tokens`），网关要把它记下来算真实成本。

**2. 网关精确缓存**

- key = `sha256(规范化 JSON(model, messages, tools, temperature...))`，规范化后字段顺序不同也能命中。
- 只缓存 **temperature = 0** 的请求；有随机性的请求用户本来就期望每次不同。
- key 里带上 **租户**和**模型版本**；模型升级后旧缓存要作废。
- 适合：批量评测重跑、相同文档的重复摘要、Agent 回放调试。前端类比：React Query 用 queryKey 做缓存键。

**3. 语义缓存**

```
查询 → Embedding → 在同租户的缓存向量里找最相似的
  相似度 ≥ 阈值 → 返回缓存答案（不调大模型）
  相似度 < 阈值 → 调大模型，把 (向量, 问题, 答案) 写入缓存
```

- 今天代码的结果说明了风险："上海明天天气怎么样"和"北京明天天气怎么样"相似度 0.78，只差 0.02 就会误命中，用户问上海得到北京的天气。而"多久能退款到账"意思一样，却只有 0.72 没命中。**字面相似和意思相同是两回事**，阈值要用标注过的问题对做评测来定。
- 适用：FAQ 客服、固定知识问答。不适用：带个人数据的问题（"我的订单到哪了"）、时效性问题、多轮对话中依赖上下文的问题、Agent 的工具决策。
- 工程要点：按租户隔离（今天代码里 globex 查不到 acme 的缓存）；设置 TTL；知识库更新时清掉相关缓存；记录命中率和被用户点"不满意"的命中。

**4. 三种缓存对比**

|  | 前缀缓存 | 精确缓存 | 语义缓存 |
| --- | --- | --- | --- |
| 在哪 | 厂商 | 网关（Redis） | 网关（向量库） |
| 省什么 | 输入 token 打折 + 首 token 更快 | 整次调用 | 整次调用 |
| 风险 | 几乎没有 | 模型升级后返回旧答案 | 误命中答错 |
| 你要做的 | 稳定内容放前面 | 规范化 key + 只缓存 temperature=0 | 阈值评测 + 租户隔离 + 场景白名单 |

**在 YokeAgent 里**：Agent 的系统提示和工具定义固定在最前面，靠前缀缓存省钱；评测回归和执行回放走精确缓存；只有客服类 Agent 打开语义缓存，并且只对白名单问题生效。

**面试这样答：**我们分三层。厂商侧的前缀缓存要求请求开头一字不差，所以提示词按系统提示、工具定义、固定示例、检索内容、历史、本轮问题排列，动态内容放后面，并从 usage 里统计 cached_tokens。网关的精确缓存用规范化 JSON 的哈希做 key，只缓存 temperature 为 0 的请求，key 里带租户和模型版本。语义缓存只在 FAQ 场景开，按租户隔离，阈值用标注的问题对评测出来，因为字面相似的问题意思可能完全不同，比如城市不同的天气问题。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day74_cache.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 130        # 打开这一天
node study-days/day.js 130 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day74_cache.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 5 | `def cached_prefix()` |
| 23 | `def exact_key()` |
| 35 | `def embed()` |
| 44 | `def cos()` |
| 48 | `class SemanticCache` |
| 49 | `def __init__()` |
| 51 | `def put()` |
| 53 | `def get()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 三种缓存：厂商侧 Prompt 前缀缓存（看命中多少 token）、网关精确缓存、语义缓存
import hashlib, json, math
```

#### 第 2 段 · 原文件第 5～12 行

```python
def cached_prefix(prev: list[str], cur: list[str]) -> int:
    # 前缀缓存按"从头开始完全相同的部分"命中；这里一个字符串段代表一段 token
    n = 0
    for a, b in zip(prev, cur):
        if a != b:
            break
        n += len(a)
    return n
```

#### 第 3 段 · 原文件第 15～20 行

```python
SYSTEM, TOOLS = "S" * 3000, "T" * 1500           # 固定的系统提示和工具定义
bad = lambda now, q: [f"现在时间 {now}", SYSTEM, TOOLS, q]  # 动态内容放最前面
good = lambda now, q: [SYSTEM, TOOLS, f"现在时间 {now}", q]  # 稳定内容在前、动态在后
for name, build in [("动态在前", bad), ("稳定在前", good)]:
    hit = cached_prefix(build("10:00", "问题1"), build("10:01", "问题2"))
    print(f"{name}: 第二次请求命中前缀 {hit} 字符")
```

#### 第 4 段 · 原文件第 23～27 行

```python
def exact_key(req: dict) -> str | None:
    if req.get("temperature", 1) > 0:  # 有随机性的请求不缓存
        return None
    canon = json.dumps(req, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return "llm:exact:" + hashlib.sha256(canon.encode()).hexdigest()[:16]
```

#### 第 5 段 · 原文件第 30～32 行

```python
r1 = {"model": "small", "temperature": 0, "messages": [{"role": "user", "content": "你好"}]}
r2 = {"messages": [{"role": "user", "content": "你好"}], "temperature": 0, "model": "small"}
print("字段顺序不同 key 相同:", exact_key(r1) == exact_key(r2), "| temperature=0.7:", exact_key({**r1, "temperature": 0.7}))
```

#### 第 6 段 · 原文件第 35～41 行

```python
def embed(text: str, dim: int = 64) -> list[float]:
    # 假 Embedding：字符二元组哈希到 64 维再归一化（真实项目调 embedding 模型）
    v = [0.0] * dim
    for i in range(len(text) - 1):
        v[int(hashlib.md5(text[i:i + 2].encode()).hexdigest(), 16) % dim] += 1
    norm = math.sqrt(sum(x * x for x in v)) or 1
    return [x / norm for x in v]
```

#### 第 7 段 · 原文件第 44～45 行

```python
def cos(a: list[float], b: list[float]) -> float:
    return sum(x * y for x, y in zip(a, b))
```

#### 第 8 段 · 原文件第 48～57 行

```python
class SemanticCache:
    def __init__(self, threshold: float):
        self.threshold, self.items = threshold, []  # [(tenant, 向量, 原问题, 答案)]
    def put(self, tenant: str, q: str, answer: str) -> None:
        self.items.append((tenant, embed(q), q, answer))
    def get(self, tenant: str, q: str) -> str:
        qv = embed(q)
        best = max(((cos(qv, v), oq, a) for t, v, oq, a in self.items if t == tenant), default=(0.0, "", ""))
        tag = "命中" if best[0] >= self.threshold else "未命中"
        return f"{tag} sim={best[0]:.2f} 最像「{best[1]}」"
```

#### 第 9 段 · 原文件第 60～65 行

```python
cache = SemanticCache(threshold=0.8)
cache.put("acme", "退款多久能到账", "1～3 个工作日")
cache.put("acme", "北京明天天气怎么样", "晴")
for tenant, q in [("acme", "退款多久能到账呢"), ("acme", "上海明天天气怎么样"),
                  ("acme", "多久能退款到账"), ("globex", "退款多久能到账")]:
    print(f"{tenant} {q} -> {cache.get(tenant, q)}")
```

### 参考输出（你的程序最后应该打印出这些）

```text
动态在前: 第二次请求命中前缀 0 字符
稳定在前: 第二次请求命中前缀 4500 字符
字段顺序不同 key 相同: True | temperature=0.7: None
acme 退款多久能到账呢 -> 命中 sim=0.93 最像「退款多久能到账」
acme 上海明天天气怎么样 -> 未命中 sim=0.78 最像「北京明天天气怎么样」
acme 多久能退款到账 -> 未命中 sim=0.72 最像「退款多久能到账」
globex 退款多久能到账 -> 未命中 sim=0.00 最像「」
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
bad  = [f"现在时间 {now}", SYSTEM, TOOLS, q]
good = [SYSTEM, TOOLS, f"现在时间 {now}", q]
# SYSTEM 3000 字、TOOLS 1500 字，两次请求时间不同，good 的前缀命中多少？
```

- A. 0
- B. 4500
- C. 4500 + 时间那一段

<details><summary>答案与解析</summary>

**正确答案：B**。前缀从头比较，SYSTEM 和 TOOLS 完全一样共 4500 字，到时间那一段不同就停止。bad 一开头就不同，命中 0。

</details>

### 2. 先作答

print(exact_key({**r1, "temperature": 0.7}))

- A. 一个 llm:exact: 开头的 key
- B. None
- C. 抛出异常

<details><summary>答案与解析</summary>

**正确答案：B**。有随机性的请求（temperature &gt; 0）不缓存，exact_key 返回 None。

</details>

### 3. 看代码，猜输出

```python
# 阈值 0.8，缓存里有"北京明天天气怎么样"
cache.get("acme", "上海明天天气怎么样")
```

- A. 命中 sim=0.78
- B. 未命中 sim=0.78 最像「北京明天天气怎么样」
- C. 命中 sim=1.00

<details><summary>答案与解析</summary>

**正确答案：B**。0.78 低于阈值 0.8 所以未命中；如果阈值调到 0.75，就会把北京的天气答给问上海的用户。

</details>

### 4. 先作答

下面哪个问题最不适合走语义缓存？

- A. 退款多久能到账
- B. 怎么重置密码
- C. 我昨天下的那个订单发货了吗

<details><summary>答案与解析</summary>

**正确答案：C**。答案依赖个人数据和实时状态，不同用户问同一句话答案不同，缓存必然出错。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 怎么让厂商的 Prompt 前缀缓存命中更多？</summary>

稳定内容放前面：系统提示 → 工具定义 → 固定示例 → 检索内容 → 历史 → 本轮问题；时间、用户名等动态内容往后放，工具顺序和 JSON 序列化保持稳定。

</details>

<details><summary>2. 网关精确缓存的 key 怎么设计？</summary>

规范化 JSON（排序键、去空格）后取 sha256，包含模型、消息、工具和参数，带租户和模型版本；只缓存 temperature=0。

</details>

<details><summary>3. 语义缓存的主要风险和对策？</summary>

字面相似但意思不同会误命中；对策是阈值用标注数据评测、按租户隔离、只对 FAQ 白名单开启、设 TTL、知识库更新时清缓存。

</details>

## 动手任务

在今天的代码上：① 给 `SemanticCache` 加 TTL（`put` 时记录 `now`，`get` 时传入 `now`，超过 3600 秒视为过期）；② 写一个小评测：准备 6 对问题（3 对意思相同、3 对意思不同），对阈值 0.7 / 0.8 / 0.9 分别算出"该命中的命中了几对、不该命中的误命中了几对"，打印成表；③ 根据结果写一句话：你会选哪个阈值，为什么。交付：代码 + 输出 + 结论。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Prompt 前缀缓存、网关精确缓存和语义缓存，下面是我的代码和我写的阈值评测结果（粘贴）。请你扮演 AI 平台面试官：先让我解释前缀缓存为什么要求"从头一字不差"，再给我一个线上客服场景，让我判断哪些问题能走语义缓存。每次只问一个问题，指出我说法里不准确的地方，不要直接给标准答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 130 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day129](../Day129/README.md) ｜ [总目录](../INDEX.md) ｜ [Day131 →](../Day131/README.md)
