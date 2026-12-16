# Day 152 · GraphRAG 与 Agentic RAG 概览

> 第 22 周 · RAG 评测与优化 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-21（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：说清 GraphRAG 和 Agentic RAG 各自解决什么问题、怎么工作、代价是什么，并用 Java 跑通图上多跳和多轮检索

**为什么值得学**：普通 RAG 对多跳问题和总结类问题很吃力；GraphRAG 和 Agentic RAG 是面试里的"进阶题"，Agentic RAG 也是下一阶段 Agent 的入口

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
- `node study-days/day.js 152`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 152 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 152 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 152 天：GraphRAG 与 Agentic RAG 概览」，阶段目标：说清 GraphRAG 和 Agentic RAG 各自解决什么问题、怎么工作、代价是什么，并用 Java 跑通图上多跳和多轮检索。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. GraphRAG 怎么工作？
2. Agentic RAG 和普通 RAG 的区别？
3. GraphRAG 最大的代价在哪？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 知识图谱 | 用"实体 - 关系 - 实体"三元组表示知识，比如（张三，所属部门，研发部） |
| GraphRAG | 入库时用 LLM 抽取实体关系建图，检索时沿图找相关内容 |
| 社区摘要 | 把图里联系紧密的一群实体聚成社区，提前为每个社区写摘要，回答全局问题 |
| Agentic RAG | 把检索做成工具，让模型自己决定搜什么、搜几次、什么时候停 |
| 多跳 multi-hop | 答案要经过好几步推理才能拿到，每一步依赖上一步的结果 |

#### 1. 普通 RAG 为什么答不好多跳题

问"YokePro 负责人所在部门的报销上限"，答案要走三步：YokePro → 张三 → 研发部 → 800 元。一次检索时，第二跳"张三属于研发部"里没有问题中的任何关键词，很难被召回，所以会缺资料。

#### 2. GraphRAG 怎么做

- **入库**：每个切片让 LLM 抽取实体和关系，合并同名实体，建成图；每条边记住出自哪个切片，回答时才能引用。
- **聚社区**：用社区发现算法把图分成若干群，为每个社区生成摘要。
- **Local Search**：问题里有具体实体，从实体出发沿边走多跳，收集相关文本。
- **Global Search**：问"把所有部门报销制度对比总结一下"，对社区摘要做 map-reduce。

#### 3. Agentic RAG 和代价

Agentic RAG 把检索做成工具，模型自己决定下一步搜什么：先搜"YokePro 负责人"拿到张三，再搜"张三 部门"拿到研发部，再搜"研发部 报销上限"拿到 800 元，够了就停。必须配**最大步数、超时、token 预算**，否则模型可能反复搜不停。

两者都更贵更慢：GraphRAG 入库时每个切片都要调 LLM 抽实体，图还要维护；Agentic RAG 多轮检索多轮生成。先用评测集证明普通 RAG 不够再上。

**面试这样答：**普通 RAG 是一次检索一次生成，适合单跳事实题。GraphRAG 入库时用 LLM 抽实体关系建图并聚社区写摘要，局部问题沿图多跳、全局问题对社区摘要做 map-reduce；Agentic RAG 把检索做成工具，模型多轮决定搜什么、何时停，必须配最大步数、超时、预算和引用校验。两者都更贵更慢，先用评测集证明普通 RAG 不够。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day152GraphRag.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 152        # 打开这一天
node study-days/day.js 152 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day152GraphRag.java
```

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～4 行

```java
public class Day152GraphRag {
    record Edge(String from, String rel, String to) {}
```

#### 第 3 段 · 原文件第 6～21 行

```java
    public static void main(String[] args) {
        List<Edge> graph = List.of(
            new Edge("YokePro", "负责人", "张三"),
            new Edge("张三", "所属部门", "研发部"),
            new Edge("研发部", "报销上限", "800 元"),
            new Edge("YokePro", "所属部门", "市场部"),
            new Edge("市场部", "报销上限", "500 元"));
        String cur = "YokePro";
        List<String> path = new ArrayList<>();
        path.add(cur);
        for (String rel : List.of("负责人", "所属部门", "报销上限")) {
            for (Edge e : graph) {
                if (e.from().equals(cur) && e.rel().equals(rel)) {
                    cur = e.to();
                    path.add("-" + rel + "-> " + cur);
                    break;
```

#### 第 4 段 · 原文件第 22～25 行

```java
                }
            }
        }
        System.out.println("GraphRAG 多跳: " + String.join(" ", path));
```

#### 第 5 段 · 原文件第 27～41 行

```java
        // Agentic RAG：模型根据当前已知决定下一步检索，最多 3 步
        Map<String, String> fakeSearch = Map.of(
            "YokePro 负责人", "张三",
            "张三 所属部门", "研发部",
            "研发部 报销上限", "800 元");
        List<String> queries = List.of("YokePro 负责人", "张三 所属部门", "研发部 报销上限");
        String fact = "";
        for (int step = 0; step < queries.size(); step++) {
            String q = queries.get(step);
            fact = fakeSearch.get(q);
            System.out.println("agent step " + (step + 1) + ": search(" + q + ") -> " + fact);
        }
        System.out.println("agent final: " + fact + " (steps=" + queries.size() + "/max 5)");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
GraphRAG 多跳: YokePro -负责人-> 张三 -所属部门-> 研发部 -报销上限-> 800 元
agent step 1: search(YokePro 负责人) -> 张三
agent step 2: search(张三 所属部门) -> 研发部
agent step 3: search(研发部 报销上限) -> 800 元
agent final: 800 元 (steps=3/max 5)
```

## 自测题（先作答，再点开答案）

### 1. 先作答

普通 RAG 一次关键词检索"YokePro 负责人 所在部门 报销上限"，为什么容易漏？

- A. 模型太笨
- B. 第二跳"张三属于研发部"里没有问题中的关键词，很难被召回
- C. top k 太大

<details><summary>答案与解析</summary>

**正确答案：B**。多跳题中间步骤缺少问题关键词，单次检索召不回。

</details>

### 2. 先作答

"把所有部门的报销制度对比总结一下"，最适合哪种方案？

- A. 普通 RAG top 5
- B. GraphRAG 的 Global Search（社区摘要 map-reduce）
- C. 只用 BM25

<details><summary>答案与解析</summary>

**正确答案：B**。全局总结类问题要覆盖很多实体，用社区摘要做 map-reduce 更合适。

</details>

### 3. 先作答

Agentic RAG 里最不能少的护栏是？

- A. 更长的系统提示词
- B. 最大步数、超时和 token 预算
- C. 更高的 temperature

<details><summary>答案与解析</summary>

**正确答案：B**。多轮检索必须限制步数、时间和预算，防止模型无限搜下去。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. GraphRAG 怎么工作？</summary>

入库时 LLM 抽取实体关系建图并聚社区写摘要；局部问题从实体出发沿边多跳，全局问题对社区摘要做 map-reduce。

</details>

<details><summary>2. Agentic RAG 和普通 RAG 的区别？</summary>

普通 RAG 一次检索一次生成；Agentic RAG 把检索做成工具，模型多轮决定搜什么、何时停，要配步数、超时、预算和引用校验。

</details>

<details><summary>3. GraphRAG 最大的代价在哪？</summary>

入库时每个切片都要调 LLM 抽取实体关系，成本高，图还要维护。

</details>

## 动手任务

1. 运行代码，给市场部也加一条"负责人"边，再跑一次看走哪条路。
2. 把 Agentic 的 queries 去掉最后一步，看 final 变成什么。
3. 写出 GraphRAG 和 Agentic RAG 各适合的一个问题。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 RAG 进阶面试官。一次问一个问题：普通 RAG 为什么答不好多跳、GraphRAG 的 Local/Global 怎么工作、Agentic RAG 怎么防跑飞、两者代价。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 152 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day151](../Day151/README.md) ｜ [总目录](../INDEX.md) ｜ [Day153 →](../Day153/README.md)
