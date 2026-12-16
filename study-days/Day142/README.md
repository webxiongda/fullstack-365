# Day 142 · 切片策略：固定长度、语义与父子块

> 第 21 周 · RAG 工程 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-11（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能实现固定长度、递归分隔符、父子块三种切片，并说清 chunk_size、overlap 怎么定

**为什么值得学**：切片决定检索的颗粒度，切太碎丢上下文，切太大向量不专一；面试问 RAG 必问"你怎么切的、为什么这么切"，M22 还要用评测数字对比两种切法

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. chunk_size 太大和太小分别有什么问题？
2. 父子块是怎么工作的？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 切片 chunk | 把长文档切成一段段，每段单独向量化、单独被检索 |
| chunk_size | 每段的长度上限，按字符或 token 算 |
| overlap 重叠 | 相邻两段共享的部分，减少一句话被切断后两边都看不懂 |
| 递归切分 | 先按大分隔符（段落）切，太长再按小分隔符（句号）切，最后才硬切 |
| 语义切分 | 算相邻句子的向量相似度，相似度突然下降的地方切开 |
| 父子块 | 小的子块用来检索，命中后把它所在的大父块交给模型 |

**结论**：切片要在"**检索准**"和"**上下文全**"之间取舍。小块向量专一、容易召回，但信息不全；大块信息全，但一块里混了多个主题，向量被"平均"掉。工程上的默认答案是：**按结构递归切 + 适量重叠**，长文档再加**父子块**。

**1. 固定长度切**：每 N 个字切一刀，步长 N - overlap。实现最简单，速度最快，缺点是不管语义。看今天代码的输出，第 3 块是 `' 天内可退款。\n\n发票说明。电子发票在付'`，开头半句、结尾半句，两个主题混在一起。适合格式很乱、没有结构的文本兜底使用。

**2. 递归分隔符切**：分隔符从大到小试：`\n\n`（段落）→ `。`（句子）→ 硬切。相邻的小片段会尽量合并到不超过 size。今天输出的 4 块每块都是完整的句子，而且同一主题的句子在一起。LangChain 的 `RecursiveCharacterTextSplitter` 就是这个思路，中文要把 `。！？；` 加进分隔符列表。

**3. 按结构切**：Markdown 按标题、HTML 按 `h1~h3`、代码按函数 / 类（用 AST）。第 141 天保留的**标题路径**在这里用上：给每个切片前面拼上"产品手册 > 退款："，短句也有了上下文。这招叫 **contextual chunk header**，成本几乎为零，效果很明显。

**4. 语义切分**：逐句算 Embedding，相邻句子相似度低于阈值就切。好处是主题边界准；坏处是入库时要对每句话调一次 Embedding，慢且贵，阈值也要调。适合没有标题结构的长文（会议纪要、访谈稿）。

**5. 父子块（small-to-big）**：子块是一句话，向量很"专一"，问"纸质发票多久"能精准命中；命中后返回它的父块（整个"发票说明"段落），模型拿到完整上下文。实现上子块表存 `parent_id`，检索后按 parent_id 去重再取父块。今天代码里命中 `P2-3`，喂给模型的是整段 P2。

**6. 参数怎么定**

| 参数 | 经验起点 | 怎么调 |
| --- | --- | --- |
| chunk_size | 中文 300～500 字（约 200～400 token） | FAQ 类短一点，合同 / 手册长一点；最终看第 149 天的 recall 数字 |
| overlap | size 的 10%～20% | 按句切时可以用"重叠 1 句"代替按字符重叠 |
| Embedding 模型上限 | 不能超过模型最大输入长度 | 超了会被静默截断，后半段等于没入库 |

**7. 一定要存的元数据**：`doc_id、chunk_index、标题路径、页码、parent_id、chunker_version`。chunker_version 的意义和 parser_version 一样：换了切法可以只重建受影响的文档，M22 对比两种切法时也靠它区分。

```
-- PostgreSQL 里的切片表（第 20 周的 pgvector 表加几列）
CREATE TABLE chunks (
  id BIGSERIAL PRIMARY KEY,
  doc_id BIGINT NOT NULL REFERENCES documents(id),
  parent_id BIGINT,                  -- 父子块时指向父块
  chunk_index INT NOT NULL,
  heading_path TEXT,                 -- 产品手册 > 退款
  page INT,
  content TEXT NOT NULL,
  embedding vector(1024),
  chunker_version TEXT NOT NULL
);
```

**在 YokeAgent 里**：知识库默认用"按标题 + 递归分隔符"切，文档超过 20 页时开父子块；chunker 做成可配置项，M22 用评测集对比效果。

**面试这样答：**切片是在检索精度和上下文完整度之间取舍。我默认按文档结构递归切：先按标题和段落，太长再按句子，相邻小段合并到 300～500 字，加 10%～20% 重叠，并把标题路径拼到切片前面。长文档用父子块，小块检索、命中后返回父块。参数不靠感觉定，我用评测集对比不同切法的 recall@5 和 MRR 再决定。另外切片长度不能超过 Embedding 模型的输入上限，否则会被静默截断。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day86_chunking.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 142        # 打开这一天
node study-days/day.js 142 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day86_chunking.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 8 | `def fixed_chunks()` |
| 13 | `def recursive_chunks()` |
| 31 | `class Child` |
| 36 | `def parent_child()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 三种切片策略对比：固定长度 + 重叠、递归按分隔符、父子块（小块检索，大块喂给模型）
from dataclasses import dataclass
```

#### 第 2 段 · 原文件第 4～6 行

```python
DOC = ("退款政策。普通用户 7 天内可无理由退款。VIP 用户 30 天内可退款。\n\n"
       "发票说明。电子发票在付款后 24 小时内开出。纸质发票需要联系财务，邮寄 5 个工作日。\n\n"
       "账号安全。密码连续输错 5 次锁定 15 分钟。")
```

#### 第 3 段 · 原文件第 8～11 行

```python
def fixed_chunks(text: str, size: int, overlap: int) -> list[str]:
    # 按字符数硬切，step = size - overlap；简单，但会把一句话拦腰切断
    step = size - overlap
    return [text[i:i + size] for i in range(0, len(text), step) if text[i:i + size].strip()]
```

#### 第 4 段 · 原文件第 13～28 行

```python
def recursive_chunks(text: str, size: int, seps: tuple[str, ...] = ("\n\n", "。")) -> list[str]:
    # 先按大的分隔符（段落）切，太长再用小的（句号）切，最后才硬切；和 LangChain 的 RecursiveCharacterTextSplitter 同一思路
    if len(text) <= size:
        return [text.strip()] if text.strip() else []
    if not seps:
        return fixed_chunks(text, size, 0)
    sep, rest = seps[0], seps[1:]
    parts = [p + (sep if sep == "。" else "") for p in text.split(sep) if p.strip()]
    chunks, buf = [], ""
    for p in parts:
        if len(buf) + len(p) <= size:
            buf += p        # 相邻的小片段尽量合并，避免碎成一句一个块
        else:
            chunks += recursive_chunks(buf, size, rest) if buf else []
            buf = p
    return chunks + recursive_chunks(buf, size, rest)
```

#### 第 5 段 · 原文件第 30～34 行

```python
@dataclass
class Child:
    id: str
    parent_id: str
    text: str
```

#### 第 6 段 · 原文件第 36～42 行

```python
def parent_child(text: str) -> tuple[dict[str, str], list[Child]]:
    # 父块 = 一个段落（上下文完整），子块 = 一句话（向量更"专一"，好召回）
    parents = {f"P{i}": p.strip() for i, p in enumerate(text.split("\n\n"), 1)}
    children = [Child(f"{pid}-{j}", pid, s + "。")
                for pid, p in parents.items()
                for j, s in enumerate([s for s in p.split("。") if s], 1)]
    return parents, children
```

#### 第 7 段 · 原文件第 44～55 行

```python
print("== 固定长度 size=20 overlap=5")
for c in fixed_chunks(DOC, 20, 5)[:4]:
    print(repr(c))
print("== 递归分隔符 size=40")
for c in recursive_chunks(DOC, 40):
    print(len(c), repr(c))
print("== 父子块")
parents, children = parent_child(DOC)
print("父块", len(parents), "个，子块", len(children), "个")
hit = next(c for c in children if "纸质发票" in c.text)   # 假设检索命中这个子块
print("命中子块:", hit.id, hit.text)
print("喂给模型:", parents[hit.parent_id])
```

### 参考输出（你的程序最后应该打印出这些）

```text
== 固定长度 size=20 overlap=5
'退款政策。普通用户 7 天内可无理由退款'
'无理由退款。VIP 用户 30 天内可退'
' 天内可退款。\n\n发票说明。电子发票在付'
'子发票在付款后 24 小时内开出。纸质发'
== 递归分隔符 size=40
37 '退款政策。普通用户 7 天内可无理由退款。VIP 用户 30 天内可退款。'
23 '发票说明。电子发票在付款后 24 小时内开出。'
21 '纸质发票需要联系财务，邮寄 5 个工作日。'
24 '账号安全。密码连续输错 5 次锁定 15 分钟。'
== 父子块
父块 3 个，子块 8 个
命中子块: P2-3 纸质发票需要联系财务，邮寄 5 个工作日。
喂给模型: 发票说明。电子发票在付款后 24 小时内开出。纸质发票需要联系财务，邮寄 5 个工作日。
```

## 自测题（先作答，再点开答案）

### 1. 先作答

print(fixed_chunks("abcdefghij", size=4, overlap=1))

- A. ['abcd', 'efgh', 'ij']
- B. ['abcd', 'defg', 'ghij', 'j']
- C. ['abcd', 'defg', 'ghij']

<details><summary>答案与解析</summary>

**正确答案：B**。步长 = 4 - 1 = 3，起点是 0、3、6、9，最后一块只剩 'j'。所以真实项目里常把太短的尾块合并到前一块。

</details>

### 2. 看代码，猜输出

```python
# 今天代码：父子块
parents, children = parent_child(DOC)
print(len(parents), len(children))
```

- A. 3 3
- B. 3 8
- C. 8 3

<details><summary>答案与解析</summary>

**正确答案：B**。按空行切出 3 个段落做父块，按句号切出 8 句做子块，输出"父块 3 个，子块 8 个"。

</details>

### 3. 先作答

Embedding 模型最大输入 512 token，你的切片有 900 token，会怎样？

- A. 模型报错，入库失败
- B. 通常被静默截断，后半段相当于没入库
- C. 模型自动切成两段分别向量化

<details><summary>答案与解析</summary>

**正确答案：B**。多数 Embedding 接口会截断而不是报错，所以切片长度要按 token 控制在模型上限以内。

</details>

### 4. 先作答

"问得很细、需要完整段落才能回答好"的场景，最合适的切法？

- A. 一律切成一句话
- B. 父子块：子块检索，返回父块
- C. 整篇文档一个块

<details><summary>答案与解析</summary>

**正确答案：B**。子块向量专一好召回，父块给模型完整上下文，两头兼顾。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. chunk_size 太大和太小分别有什么问题？</summary>

太小信息不全、一句话被切断；太大一块混多个主题，向量被平均，检索不准，还浪费上下文 token。

</details>

<details><summary>2. 父子块是怎么工作的？</summary>

子块（句子级）用来做向量检索，命中后按 parent_id 取它所在的父块（段落级）交给模型。

</details>

## 动手任务

在今天的代码上做 2 件事：① 给 `recursive_chunks` 加一个参数 `header`，每个切片前面拼上"所属标题："（标题取段落第一句，例如"退款政策"）；② 写一个 `fixed_chunks` 的尾块合并：最后一块短于 size 的一半时并入前一块。交付：两种切法的新输出，各自说一句"这种切法适合什么文档"。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 RAG 切片：固定长度、递归分隔符、语义切分和父子块，代码如下（粘贴）。请你出 3 种不同的文档（比如 FAQ、合同、会议纪要），每次只给一种，让我说出切法和 chunk_size、overlap 的取值和理由；我答完后你追问一个反例场景，不要直接告诉我标准答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 142 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day141](../Day141/README.md) ｜ [总目录](../INDEX.md) ｜ [Day143 →](../Day143/README.md)
