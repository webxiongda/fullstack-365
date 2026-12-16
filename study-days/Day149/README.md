# Day 149 · 召回率、MRR 与命中率

> 第 22 周 · RAG 评测与优化 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-18（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：手算 Hit@k、Recall@k、MRR、nDCG，说清它们各自衡量什么，并用固定数据对比两种检索器

**为什么值得学**：检索指标是 RAG 优化的"体温计"：先看检索有没有问题，再看生成；面试官会让你解释 MRR 和"为什么 recall 高但答案还是不对"

## 🧑‍🍼 保姆级带学（照着做就行）

> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：java，预计 1 小时。

### 开始前 1 分钟
- 终端输入 `java -version`，确认是 21.x（不是 8/11/17）
- 在仓库根目录运行命令，路径才对
- 这段代码只用 JDK 标准库，不用装依赖

### 手把手步骤
1. 5 分钟：读「先说结论」和今天的目标，合上资料用自己的话复述；说不清先看大图。
2. 10 分钟：读核心讲解，遇到名词查术语表，把不懂的 2 个问题写下来。
3. 25 分钟：打开 Day 文件夹，先猜代码输出并写下来，再按分段参考一行行敲；每 10 行运行一次。
4. 10 分钟：运行 check，和 expected.txt 逐行比对；不一致先看第一条差异。
5. 10 分钟：做 3 道自测题，错题写进 mistakes.md。
6. 10 分钟：完成动手任务，闭卷写 3 句总结：学了什么、哪里卡、明天先做什么。

### 复制即用命令
- `node study-days/day.js 149`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 149 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 149 answer`：卡住 20 分钟后再看参考代码

### 卡住了？常见报错
| 报错/现象 | 怎么排查 |
| --- | --- |
| `错误: 找不到或无法加载主类` | 运行时写类名，不写 .class；public class 名必须和文件名一致 |
| `错误: 需要 class, interface 或 enum` | 检查大括号是否配对、行尾是否少了分号、引号是不是中文引号 |
| `NullPointerException` | 看堆栈第一行自己的文件，检查对象有没有 new / 是否为 null |
| `UnsupportedClassVersionError` | 编译和运行用的 JDK 版本不一致，统一用 JDK 21 |

### 完成标准（今天算学会的证据）
- [ ] 能不看资料说出今天的目标
- [ ] 代码/任务完成并留下证据
- [ ] 3 道自测题至少对 2 道，错题已记录
- [ ] 能用自己的话向同事讲 1 分钟
- [ ] 闭卷 3 句总结写完

### 还是不会？复制这段话问 AI 教练
```text
我是 8 年前端，正在学「第 149 天：召回率、MRR 与命中率」，阶段目标：手算 Hit@k、Recall@k、MRR、nDCG，说清它们各自衡量什么，并用固定数据对比两种检索器。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Recall@k 和 MRR 分别衡量什么？
2. 为什么要分召回和 Rerank 两段测指标？
3. 为什么多跳题一定要看 Recall？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Hit@k 命中率 | 前 k 个结果里至少有一个是对的，这题就算命中 |
| Recall@k 召回率 | 应命中的片段里，有几成出现在前 k 个结果里 |
| MRR | 第一个正确结果排第几，取倒数，再对所有题求平均 |
| nDCG@k | 考虑所有正确结果的位置，越靠前得分越高，归一化到 0～1 |
| Precision@k | 前 k 个结果里有几成是对的 |

#### 1. 四个指标怎么算

| 指标 | 公式 | 看什么 |
| --- | --- | --- |
| Hit@k | 前 k 里有没有 gold | 找没找到 |
| Recall@k | 前 k ∩ gold 数 / gold 总数 | 多跳题找全了没 |
| RR / MRR | 1 / 第一个 gold 的名次，再求平均 | 排得靠不靠前 |
| nDCG@k | Σ 1/log2(名次+1) ÷ 理想值 | 所有 gold 的位置质量 |

今天代码里 q3 是多跳题（gold 有 c1、c3），纯向量排 c1、c2、c4：Hit@3 = 1，但 Recall@3 只有 0.5——**只看 Hit 会被骗**，多跳题一定要看 Recall。

#### 2. 为什么还要分两段测

Recall@50 低说明候选池里就没有，要改召回（改写、BM25、换 Embedding）；Recall@50 高但 Recall@5 低说明排序没提上来，要改 Rerank。评测集只有 50 题时，Recall@5 从 0.92 到 0.94 只差 1 道题，先看逐题变化再下结论。

**面试这样答：**Recall@k 看应命中的片段有几成进了前 k，看找没找到；MRR 看第一个正确结果的名次倒数平均，看排得靠不靠前；nDCG 看所有正确结果的位置质量。评测时的 k 要和线上真正喂给模型的 top k 一致；先看召回再看排序，指标不好时逐题对比变化。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day149Metrics.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 149        # 打开这一天
node study-days/day.js 149 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day149Metrics.java
```

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～4 行

```java
public class Day149Metrics {
    record Case(Set<String> gold, List<String> vec, List<String> hyb) {}
```

#### 第 3 段 · 原文件第 6～9 行

```java
    static double hit(List<String> r, Set<String> g, int k) {
        for (int i = 0; i < Math.min(k, r.size()); i++) if (g.contains(r.get(i))) return 1;
        return 0;
    }
```

#### 第 4 段 · 原文件第 11～16 行

```java
    static double recall(List<String> r, Set<String> g, int k) {
        if (g.isEmpty()) return 1;
        int hit = 0;
        for (int i = 0; i < Math.min(k, r.size()); i++) if (g.contains(r.get(i))) hit++;
        return (double) hit / g.size();
    }
```

#### 第 5 段 · 原文件第 18～21 行

```java
    static double rr(List<String> r, Set<String> g) {
        for (int i = 0; i < r.size(); i++) if (g.contains(r.get(i))) return 1.0 / (i + 1);
        return 0;
    }
```

#### 第 6 段 · 原文件第 23～29 行

```java
    static double ndcg(List<String> r, Set<String> g, int k) {
        double dcg = 0;
        for (int i = 0; i < Math.min(k, r.size()); i++) if (g.contains(r.get(i))) dcg += 1.0 / (Math.log(i + 2) / Math.log(2));
        double idcg = 0;
        for (int j = 1; j <= Math.min(k, g.size()); j++) idcg += 1.0 / (Math.log(j + 1) / Math.log(2));
        return idcg == 0 ? 1 : dcg / idcg;
    }
```

#### 第 7 段 · 原文件第 31～46 行

```java
    public static void main(String[] args) {
        List<Case> cases = List.of(
            new Case(Set.of("c1"), List.of("c1", "c2", "c3"), List.of("c1", "c2", "c3")),
            new Case(Set.of("c2"), List.of("c1", "c3", "c2"), List.of("c2", "c1", "c3")),
            new Case(Set.of("c1", "c3"), List.of("c1", "c2", "c4"), List.of("c1", "c3", "c2")),
            new Case(Set.of("c4"), List.of("c1", "c2", "c3"), List.of("c4", "c1", "c2")),
            new Case(Set.of("c2"), List.of("c1", "c2", "c3"), List.of("c2", "c3", "c1")));
        for (String name : List.of("vec", "hyb")) {
            double h = 0, rec = 0, mrr = 0, nd = 0;
            for (Case c : cases) {
                List<String> r = name.equals("vec") ? c.vec() : c.hyb();
                h += hit(r, c.gold(), 3);
                rec += recall(r, c.gold(), 3);
                mrr += rr(r, c.gold());
                nd += ndcg(r, c.gold(), 3);
            }
```

#### 第 8 段 · 原文件第 47～51 行

```java
            int n = cases.size();
            System.out.printf("%s Hit@3=%.2f Recall@3=%.2f MRR=%.4f nDCG@3=%.4f%n", name, h / n, rec / n, mrr / n, nd / n);
        }
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
vec Hit@3=0.80 Recall@3=0.70 MRR=0.5667 nDCG@3=0.5488
hyb Hit@3=1.00 Recall@3=1.00 MRR=1.0000 nDCG@3=1.0000
```

## 自测题（先作答，再点开答案）

### 1. 先作答

ranked=[c2, c4, c1]，gold={c4}，reciprocal rank 是？

- A. 1.0
- B. 0.5
- C. 0.3333

<details><summary>答案与解析</summary>

**正确答案：B**。c4 排第 2，倒数 1/2 = 0.5。

</details>

### 2. 先作答

ranked=[c1, c2, c4]，gold={c1, c3}，Recall@3 和 Hit@3 分别是？

- A. 1.0 和 1.0
- B. 0.5 和 1.0
- C. 0.5 和 0.5

<details><summary>答案与解析</summary>

**正确答案：B**。只找到 c1，Recall = 1/2 = 0.5；前 3 里至少有一个正确，Hit = 1。

</details>

### 3. 先作答

Recall@5 从 0.92 提升到 0.94，评测集只有 50 题，应该怎么看？

- A. 明显提升，马上上线
- B. 只差 1 道题，先看逐题变化再下结论
- C. 说明评测集有 bug

<details><summary>答案与解析</summary>

**正确答案：B**。50 题里 0.92→0.94 只多命中 1 题，要逐题看是否稳定再判断。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Recall@k 和 MRR 分别衡量什么？</summary>

Recall@k：应命中的片段有几成进了前 k 个，看找没找到；MRR：第一个正确结果名次倒数的平均，看排得靠不靠前。

</details>

<details><summary>2. 为什么要分召回和 Rerank 两段测指标？</summary>

Recall@50 低说明候选池里就没有，要改召回；Recall@50 高但 Recall@5 低说明排序没提上来，要改 Rerank。

</details>

<details><summary>3. 为什么多跳题一定要看 Recall？</summary>

多跳题需要多个片段都找到，只看 Hit 可能只命中一半资料却显示满分，答案还是答不全。

</details>

## 动手任务

1. 运行代码，把 q3 的 vec 改成 [c1, c3, c2]，观察 vec 的 Recall 和 MRR。
2. 手算 q2 的 RR 和 nDCG@3。
3. 写出你上线前要盯的 3 个检索指标。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 RAG 评测面试官。一次问一个问题：Hit/Recall/MRR/nDCG 怎么算、分别衡量什么、召回和排序怎么分开测、小样本评测怎么下结论。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 149 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day148](../Day148/README.md) ｜ [总目录](../INDEX.md) ｜ [Day150 →](../Day150/README.md)
