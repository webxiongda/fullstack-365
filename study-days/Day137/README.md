# Day 137 · 混合检索与 RRF 融合

> 第 20 周 · Embedding 与向量检索 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-06（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：用 RRF 把向量检索和关键词检索的结果融合起来，说清为什么不能直接把两种分数相加

**为什么值得学**：混合检索是生产级 RAG 的标配，也是 M20 的验收项；面试官常问"两路分数量纲不同怎么融合"，RRF 是最稳的标准答案

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 为什么混合检索不直接把两种分数相加？
2. RRF 怎么算？k 有什么作用？
3. 混合检索的工程注意点？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 混合检索 | 同一个问题同时走向量和关键词两路召回，再合并成一个排序 |
| 多路召回 | 向量、BM25、标题匹配、FAQ 库各取 top N 再融合 |
| RRF | 倒数排名融合：每一路排第 r 名贡献 1/(k+r) 分，只看名次 |
| k 常数 | RRF 里的平滑参数，论文里用 60；越大名次之间差距越小 |
| 量纲 | 分数的单位和范围；余弦在 -1～1，BM25 没有上限，不能直接比 |

#### 1. 为什么不能直接把分数相加

向量余弦挤在 0～1，BM25 分数可以是十几甚至几十，直接加权会被 BM25 完全主导；用 min-max 归一化又依赖每次查询的最大最小值，某个文档在向量路排最后会被压成 0，信息全丢。RRF 只看名次，不用调权重也不用归一化。

#### 2. RRF 公式

```
RRF(d) = Σ 1 / (k + rank_i(d))
```

rank 从 1 开始；没出现在某一路的文档这一路贡献 0。k 常用 60，越大名次之间差距越小，更看重"两路都出现"而不是"某一路第一"。

#### 3. 工程注意点

- 两路各取 20～50 条并发查，注意过滤条件必须一致（同一租户、同一知识库）。
- 记录每条结果来自哪一路、原名次，方便排查和评测。
- RRF 分数只用来排序，**不能拿来判断"没找到"**：它只反映名次不反映相关度，阈值要用 Rerank 分数或原始相似度。

**面试这样答：**两路检索分数量纲不同：余弦在 0～1，BM25 没有上限，直接加权会被 BM25 主导，min-max 归一化又受每次查询极值影响。RRF 只看名次：每一路排第 r 名贡献 1/(k+r)，k 常用 60，两路都靠前的文档自然得分最高，不用调权重，也不用归一化。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day137Rrf.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 137        # 打开这一天
node study-days/day.js 137 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day137Rrf.java
```

### 分段参考（共 3 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～13 行

```java
public class Day137Rrf {
    static Map<String, Double> rrf(List<String>... lists) {
        Map<String, Double> score = new HashMap<>();
        double k = 60;
        for (List<String> list : lists) {
            for (int i = 0; i < list.size(); i++) {
                score.merge(list.get(i), 1.0 / (k + i + 1), Double::sum);
            }
        }
        return score;
    }
```

#### 第 3 段 · 原文件第 15～29 行

```java
    public static void main(String[] args) {
        List<String> vec = List.of("d7", "d2", "d3", "d4", "d1");
        List<String> bm25 = List.of("d1", "d4", "d7", "d8", "d3");
        Map<String, Double> fused = rrf(vec, bm25);
        List<Map.Entry<String, Double>> top = new ArrayList<>(fused.entrySet());
        top.sort((a, b) -> Double.compare(b.getValue(), a.getValue()));
        System.out.println("原始分数相加: d1 0.95+12.0=12.95, d7 0.99+6.0=6.99 -> d1 第一");
        for (int i = 0; i < 3; i++) {
            Map.Entry<String, Double> e = top.get(i);
            System.out.printf("rrf #%d %s %.5f%n", i + 1, e.getKey(), e.getValue());
        }
        System.out.println("d7 向量第 1 + BM25 第 3 = " + String.format("%.5f", fused.get("d7")));
        System.out.println("d1 向量第 5 + BM25 第 1 = " + String.format("%.5f", fused.get("d1")));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
原始分数相加: d1 0.95+12.0=12.95, d7 0.99+6.0=6.99 -> d1 第一
rrf #1 d7 0.03227
rrf #2 d1 0.03178
rrf #3 d4 0.03175
d7 向量第 1 + BM25 第 3 = 0.03227
d1 向量第 5 + BM25 第 1 = 0.03178
```

## 自测题（先作答，再点开答案）

### 1. 先作答

d7 向量第 1、BM25 第 3；d1 向量第 5、BM25 第 1，k=60，谁排第一？

- A. d1
- B. d7
- C. 并列

<details><summary>答案与解析</summary>

**正确答案：B**。d7 = 1/61 + 1/63 = 0.0323；d1 = 1/65 + 1/61 = 0.0318；d7 略高。

</details>

### 2. 先作答

直接按原始分数 0.5 / 0.5 加权，为什么 BM25 会主导？

- A. BM25 更准
- B. BM25 分数量级远大于余弦，权重不起作用
- C. 向量检索没开启

<details><summary>答案与解析</summary>

**正确答案：B**。量纲不同，BM25 十几分乘 0.5 仍远大于余弦的 0.5，相当于只听了 BM25。

</details>

### 3. 先作答

混合检索能不能用 RRF 分数 &lt; 0.02 判断"没找到相关内容"？

- A. 能
- B. 不能，RRF 只反映名次，阈值要用 Rerank 或原始相似度
- C. 只有 k=60 时能

<details><summary>答案与解析</summary>

**正确答案：B**。RRF 分数只和名次有关，和实际相关度无关，不能当阈值。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么混合检索不直接把两种分数相加？</summary>

量纲不同：余弦挤在 0～1，BM25 没有上限，直接加权被 BM25 主导；min-max 依赖每次查询极值，不稳定。

</details>

<details><summary>2. RRF 怎么算？k 有什么作用？</summary>

每一路排第 r 名贡献 1/(k+r)，对所有路求和；k 常用 60，越大名次差距越小，更看重多路都出现。

</details>

<details><summary>3. 混合检索的工程注意点？</summary>

两路各取 20～50 条并发查询；过滤条件一致；记录来源和名次；RRF 分数只排序不做阈值。

</details>

## 动手任务

1. 运行代码，把 k 改成 1 观察 d7 和 d1 的差距。
2. 把 d1 从向量列表里删掉，再跑一次看排名。
3. 写出 RRF 为什么不需要归一化。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 RAG 面试官。一次问一个问题：两路分数为什么不能直接相加、RRF 公式和 k 的作用、怎么评测混合检索、RRF 和加权融合怎么选。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 137 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day136](../Day136/README.md) ｜ [总目录](../INDEX.md) ｜ [Day138 →](../Day138/README.md)
