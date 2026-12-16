# Day 319 · AI 应用八股连环问

> 第 46 周 · 面试冲刺（一） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-11-04（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能把 RAG 和 Agent 两条 AI 应用八股链各追问 5 层，并用代码讲清混合检索的 RRF 融合

**为什么值得学**：AI 应用岗的面试已经从"会不会调 API"变成"效果怎么评估、幻觉怎么控、成本怎么降"，答不出评估方法会被认为只做过 Demo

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
- `node study-days/day.js 319`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 319 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 319 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 319 天：AI 应用八股连环问」，阶段目标：能把 RAG 和 Agent 两条 AI 应用八股链各追问 5 层，并用代码讲清混合检索的 RRF 融合。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. RRF 怎么算？为什么好用？
2. RAG 怎么减少幻觉？
3. Agent 怎么防止失控？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 向量化 | 用模型把一段文字变成一串数字，意思相近的数字也相近 |
| BM25 | 经典关键词打分算法：词越稀有、出现越多，分越高 |
| MRR | 正确答案排第几名取倒数再平均，越靠前越接近 1 |
| 重排模型 | 把问题和每个片段一起读、精细打分的模型，比向量更准但更慢 |
| Query 改写 | 检索前让模型把口语问题改写成更好搜的说法 |
| ReAct | Agent 循环：想一步 → 调工具 → 看结果 → 再想 |
| JSON Schema | 描述 JSON 结构的规范，像 TS 类型，用来约束模型输出格式 |

**先说结论**：AI 应用八股的核心是**工程化**：怎么让一个不确定的模型，在你的系统里变得**可评估、可控、可降本**。每层答案都往这三个词靠。

**链一：RAG**（起点："你的 RAG 是怎么做的"）

| 层 | 追问 | 答题要点 |
| --- | --- | --- |
| 1 | 整体流程？ | 入库：解析 → 切块 → 向量化 → 存向量库；查询：问题向量化 → 召回 Top K → 重排 → 拼进 Prompt → 模型生成并标注引用 |
| 2 | 检索不准怎么办？ | 先定位是哪一环：切块切断语义（按标题 / 段落结构切，块之间重叠 10%～20%）、纯向量对错误码和型号不敏感（加关键词检索）、问题太口语（Query 改写）、Top K 里顺序不对（加重排模型） |
| 3 | 两路召回怎么合并？ | 用 RRF：每个文档得分 = Σ 1 / (k + 名次)，k 常取 60。只看名次不看原始分，所以不用处理向量分和 BM25 分量纲不同的问题 |
| 4 | 怎么评估效果？ | 建 100～300 条标注集（问题 + 应命中的文档 + 参考答案）；检索看 Recall@K、MRR，生成看答案是否忠实于资料、是否答对；每次改切块、Prompt、模型都跑一遍回归 |
| 5 | 怎么减少幻觉？ | 检索分数低于阈值直接拒答；Prompt 要求只依据资料回答并标出处；输出后校验引用是否真实存在；高风险场景加人工确认 |

**链二：Agent 与工具调用**（起点："Function Calling 的原理是什么"）

| 层 | 追问 | 答题要点 |
| --- | --- | --- |
| 1 | 原理？ | 把工具的名字、描述、参数 JSON Schema 发给模型，模型返回"要调哪个工具、参数是什么"，**真正执行的是你的程序**，结果再发回模型 |
| 2 | Agent 怎么循环？ | ReAct：思考 → 调工具 → 观察结果 → 再思考，直到模型给出最终答案 |
| 3 | 怎么防止失控？ | 最大步数和超时；工具白名单；参数用 Schema 校验；写操作（下单、发消息、删数据）必须人工确认；工具按用户权限执行 |
| 4 | MCP 是什么？ | 模型和工具之间的统一协议，工具方实现一次 MCP Server，各种 AI 客户端都能接，类似"AI 世界的 USB 接口" |
| 5 | 成本和延迟怎么优化？ | 简单问题路由到小模型；相同问题走语义缓存；固定的系统提示词利用前缀缓存；流式输出降低首字延迟；按用户和租户做 Token 配额 |

**链三（快速版）：工程**：流式输出用 SSE，分包要用缓冲区拼行 → 多轮对话靠每次带历史，超长时截断或摘要 → 网关按 Token 而不是请求数限流 → 模型失败只在首个 Token 前切换备用模型。

前端类比：RRF 像把"按销量排序"和"按好评排序"两个榜单合成一个总榜，只看名次，不管销量和评分单位不同。

**面试这样答：**"我们的检索是向量 + 关键词两路召回，用 RRF 按名次融合，再用重排模型取前 5 条。效果用 200 条标注集评估，Recall@5 从【X%】到【Y%】。为了控制幻觉，检索分数低于阈值就直接回答'知识库里没有相关内容'，回答必须带引用，前端可以点开原文核对。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `HybridSearch.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 319        # 打开这一天
node study-days/day.js 319 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java HybridSearch.java
```

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～5 行

```java
// RAG 连环问的"现场演示"：向量召回 + 关键词召回，用 RRF 融合排序，再过阈值拒答
public class HybridSearch {
    record Doc(String id, String text, double[] vec) {}
```

#### 第 3 段 · 原文件第 7～12 行

```java
    // 余弦相似度：向量方向越接近，语义越相近
    static double cosine(double[] a, double[] b) {
        double dot = 0, na = 0, nb = 0;
        for (int i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
        return dot / (Math.sqrt(na) * Math.sqrt(nb));
    }
```

#### 第 4 段 · 原文件第 14～19 行

```java
    // 关键词得分：命中的查询词个数（真实系统用 BM25，这里简化）
    static int keyword(String text, List<String> terms) {
        int s = 0;
        for (String t : terms) if (text.contains(t)) s++;
        return s;
    }
```

#### 第 5 段 · 原文件第 21～23 行

```java
    static List<String> rank(List<Doc> docs, Comparator<Doc> cmp) {
        return docs.stream().sorted(cmp).map(Doc::id).toList();
    }
```

#### 第 6 段 · 原文件第 25～32 行

```java
    public static void main(String[] args) {
        List<Doc> docs = List.of(
            new Doc("D1", "年假规定：入职满一年享受 5 天年假", new double[]{0.9, 0.1, 0.0}),
            new Doc("D2", "请假流程：在 OA 提交请假单，主管审批", new double[]{0.6, 0.7, 0.3}),
            new Doc("D3", "错误码 E1024 表示年假余额不足", new double[]{0.3, 0.2, 0.9}),
            new Doc("D4", "公司团建安排在每年十月", new double[]{0.1, 0.9, 0.0}));
        double[] q = {0.6, 0.5, 0.6};   // 查询"请假报 E1024 年假不足怎么办"的向量（示意）
        List<String> terms = List.of("E1024", "年假");
```

#### 第 7 段 · 原文件第 34～40 行

```java
        // 向量召回擅长语义，对错误码、型号这种"精确词"不敏感
        List<String> byVec = rank(docs, Comparator.comparingDouble((Doc d) -> -cosine(q, d.vec())));
        // 关键词召回擅长精确词，但不懂同义词
        List<String> byKw = rank(docs, Comparator.comparingInt((Doc d) -> -keyword(d.text(), terms))
                .thenComparing(Doc::id));
        System.out.println("向量召回顺序：" + byVec);
        System.out.println("关键词召回顺序：" + byKw);
```

#### 第 8 段 · 原文件第 42～49 行

```java
        // RRF：score = Σ 1 / (k + 名次)，不用管两路分数量纲不同，k 一般取 60
        int k = 60;
        Map<String, Double> rrf = new TreeMap<>();
        for (List<String> list : List.of(byVec, byKw))
            for (int i = 0; i < list.size(); i++) rrf.merge(list.get(i), 1.0 / (k + i + 1), Double::sum);
        List<Map.Entry<String, Double>> fused = new ArrayList<>(rrf.entrySet());
        fused.sort(Map.Entry.<String, Double>comparingByValue().reversed());
        for (var e : fused) System.out.printf("RRF %s = %.5f%n", e.getKey(), e.getValue());
```

#### 第 9 段 · 原文件第 51～55 行

```java
        // 拒答阈值：最相关文档的向量分太低时，宁可回答"知识库里没有"，也不要让模型编
        double best = cosine(q, docs.stream().filter(d -> d.id().equals(fused.get(0).getKey())).findFirst().get().vec());
        System.out.printf("Top1=%s 余弦=%.3f -> %s%n", fused.get(0).getKey(), best, best >= 0.6 ? "送进 Prompt" : "拒答");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
向量召回顺序：[D2, D3, D1, D4]
关键词召回顺序：[D3, D1, D2, D4]
RRF D3 = 0.03252
RRF D2 = 0.03227
RRF D1 = 0.03200
RRF D4 = 0.03125
Top1=D3 余弦=0.859 -> 送进 Prompt
```

## 自测题（先作答，再点开答案）

### 1. 先作答

文档 A 在向量召回排第 1、关键词召回排第 3；k = 60。A 的 RRF 分数是？

- A. 1/61 + 1/63
- B. 1/1 + 1/3
- C. (1 + 3) / 60

<details><summary>答案与解析</summary>

**正确答案：A**。RRF = Σ 1 / (k + 名次)，名次从 1 开始。

</details>

### 2. 先作答

用户搜"错误码 E1024"，纯向量检索排在第一的是"请假流程"文档。最合适的改进是？

- A. 换一个更大的大模型
- B. 加关键词检索，和向量结果融合
- C. 把 Top K 从 5 改成 50

<details><summary>答案与解析</summary>

**正确答案：B**。向量擅长语义，对错误码、型号这类精确字符串不敏感，关键词检索正好补上。

</details>

### 3. 先作答

Function Calling 中，真正执行"查询订单"工具的是谁？

- A. 大模型自己
- B. 你的后端程序
- C. 浏览器

<details><summary>答案与解析</summary>

**正确答案：B**。模型只输出"调哪个工具、什么参数"，执行、鉴权、校验都在你的程序里。

</details>

### 4. 先作答

怎么证明你改了切块策略后 RAG 效果变好了？

- A. 自己试了几个问题，感觉更准
- B. 用固定标注集跑 Recall@K 和答案正确率，改前改后对比
- C. 看用户有没有投诉

<details><summary>答案与解析</summary>

**正确答案：B**。没有固定评估集，所有"变好了"都只是感觉，面试官会直接追问"怎么量化"。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. RRF 怎么算？为什么好用？</summary>

分数 = Σ 1 / (k + 名次)，k 常取 60；只看名次，不用处理两路分数量纲不同。

</details>

<details><summary>2. RAG 怎么减少幻觉？</summary>

检索低于阈值就拒答、要求只依据资料并带引用、输出后校验引用、高风险场景人工确认。

</details>

<details><summary>3. Agent 怎么防止失控？</summary>

最大步数和超时、工具白名单、参数 Schema 校验、写操作人工确认、按用户权限执行工具。

</details>

## 动手任务

① 运行 `HybridSearch.java`，把 k 从 60 改成 1，观察排序变化，写一句话说明 k 的作用。② 在 `interview/ai-chains.md` 里，用你主线项目的真实数据回答链一第 4 层"怎么评估"：标注集多少条、指标是什么、改前改后数字。没有数据的话，今天就先标注 20 条。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是百度 AI 应用岗的面试官。请从"你的 RAG 是怎么做的"开始连环追问 5 层，重点追问评估方法和幻觉控制；再从"Function Calling 原理"追问到成本优化。一次一个问题，我答得空泛时（比如"效果提升了"）请追问"具体数字是多少、怎么测的"，不要替我回答。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 319 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day318](../Day318/README.md) ｜ [总目录](../INDEX.md) ｜ [Day320 →](../Day320/README.md)
