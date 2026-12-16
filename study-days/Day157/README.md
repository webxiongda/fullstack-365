# Day 157 · Context Engineering 原则

> 第 23 周 · 多轮对话与上下文工程 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-26（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：说清 Context Engineering 的核心原则，并写一个按优先级和预算组装系统提示、工具、检索资料、记忆、历史的 Context Builder

**为什么值得学**：同一个模型，上下文给得好不好决定效果上限；"写 / 选 / 压 / 隔离"是 Agent 岗面试高频词，YokeAgent 每次模型调用都要经过 Context Builder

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
- `node study-days/day.js 157`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 157 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 157 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 157 天：Context Engineering 原则」，阶段目标：说清 Context Engineering 的核心原则，并写一个按优先级和预算组装系统提示、工具、检索资料、记忆、历史的 Context Builder。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Context Engineering 和 Prompt 工程的区别？
2. 上下文布局的原则？
3. 写、选、压、隔离分别指什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Context Engineering | 决定每次调用时把什么信息、以什么顺序和格式放进上下文，比"写好一句 Prompt"范围大得多 |
| 上下文预算 | 给系统提示、工具、检索资料、记忆、历史分别定 token 上限，超了按优先级砍 |
| Lost in the Middle | 模型对上下文开头和结尾的信息利用得最好，中间的容易被忽略 |
| 动态挂载工具 | 按意图只把相关的工具定义放进请求，工具 Schema 本身也占 token 还会干扰选择 |
| 稳定前缀 | 每次都一样的内容（系统提示、工具定义）放最前面，命中 Prompt 缓存 |

#### 1. 一次调用的上下文由什么组成

| 部分 | 来源 | 优先级 |
| --- | --- | --- |
| 系统提示 | 角色、规则、输出格式 | 必须保留 |
| 当前问题 | 用户输入 | 必须保留，放最后 |
| 工具定义 | 按意图动态挑 | 高 |
| 检索资料 | RAG 结果去重 + 阈值过滤 | 高 |
| 长期记忆 | 用户画像、偏好 | 中 |
| 对话历史 / 摘要 | 裁剪和压缩后的历史 | 低，先砍最旧的 |

#### 2. 六条原则

- **只放相关的**：挂 30 个工具既占几千 token，又更容易选错。
- **稳定前缀**：系统提示和工具定义放最前面、尽量每次一样，命中 Prompt 缓存，降成本也降 TTFT。
- **分预算按优先级砍**：每部分都有上限，超了先砍历史再砍记忆。
- **资料按相关度排序并加标签**：去重、低分丢弃、用标签和指令分开。
- **开头结尾放重要信息**：避免 Lost in the Middle。
- **可观测**：每次实际放了什么、砍了什么都要记日志。

今天代码预算 110：system 20 + 问题 10 + 工具 15 + 检索 45（去重和低分过滤后留 2 条）= 90；剩 20 只够放 1 条长期记忆（15），历史对话全砍。写 / 选 / 压 / 隔离：写到上下文外（记忆、文件），需要时选回来，压成摘要，拆给子 Agent 隔离。

**面试这样答：**Prompt 工程关心一句话怎么写；Context Engineering 关心每次调用模型能看到什么。做法是分预算：system 和当前问题必留，工具按意图动态挂，检索资料去重并按阈值过滤，记忆和历史按优先级砍；稳定内容放最前面命中 Prompt 缓存，重要信息放开头结尾，并且能观测每次实际放了什么。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day157Context.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 157        # 打开这一天
node study-days/day.js 157 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day157Context.java
```

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～4 行

```java
public class Day157Context {
    record Chunk(String id, double score, int tokens, String dupOf) {}
```

#### 第 3 段 · 原文件第 6～9 行

```java
    public static void main(String[] args) {
        int budget = 110;
        int used = 20 + 10 + 15; // system + 当前问题 + 按意图选的 1 个工具
        List<String> picked = new ArrayList<>(List.of("system", "question", "tool"));
```

#### 第 4 段 · 原文件第 11～24 行

```java
        List<Chunk> raw = List.of(
            new Chunk("c1", 0.82, 25, null),
            new Chunk("c2", 0.78, 25, "c1"),
            new Chunk("c3", 0.31, 20, null),
            new Chunk("c4", 0.65, 20, null));
        Set<String> seen = new HashSet<>();
        List<Chunk> chunks = new ArrayList<>();
        for (Chunk c : raw) {
            if (c.score() < 0.5 || c.dupOf() != null) continue;
            if (seen.add(c.dupOf() == null ? c.id() : c.dupOf())) chunks.add(c);
        }
        int chunkTokens = chunks.stream().mapToInt(Chunk::tokens).sum();
        used += chunkTokens;
        picked.add("chunks=" + chunks.size());
```

#### 第 5 段 · 原文件第 26～41 行

```java
        int memory = 0, history = 0;
        for (int i = 0; i < 3; i++) {
            if (used + 15 > budget) break;
            used += 15;
            memory++;
        }
        for (int i = 0; i < 2; i++) {
            if (used + 15 > budget) break;
            used += 15;
            history++;
        }
        System.out.println("kept: " + picked + " memory=" + memory + " history=" + history);
        System.out.println("used=" + used + "/" + budget);
        System.out.println("dropped: duplicate c2, low-score c3, old history");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
kept: [system, question, tool, chunks=2] memory=1 history=0
used=105/110
dropped: duplicate c2, low-score c3, old history
```

## 自测题（先作答，再点开答案）

### 1. 先作答

预算 110 时，长期记忆和历史对话各剩几条？

- A. 长期记忆 1 条，历史对话 0 条
- B. 都没砍
- C. 长期记忆 0 条，历史对话 1 条

<details><summary>答案与解析</summary>

**正确答案：A**。前面用了 90，剩 20 只够 1 条记忆（15），历史对话全砍。

</details>

### 2. 先作答

4 条检索结果为什么只保留了 2 条？

- A. c2 和 c1 重复、c3 分数 0.31 低于阈值 0.5
- B. 随机丢弃
- C. 预算不够被砍了

<details><summary>答案与解析</summary>

**正确答案：A**。c2 是 c1 的重复，c3 低于 0.5 阈值，c1 和 c4 保留。

</details>

### 3. 先作答

为什么系统提示和工具定义放最前面且尽量每次一样？

- A. 模型只读前面的内容
- B. 稳定前缀能命中 Prompt 缓存，降成本和首 token 时延
- C. 为了好看

<details><summary>答案与解析</summary>

**正确答案：B**。厂商的 Prompt 缓存按前缀命中，稳定前缀省 token 也省时间。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Context Engineering 和 Prompt 工程的区别？</summary>

Prompt 工程关心一句话怎么写；Context Engineering 关心每次调用模型能看到什么：选哪些信息、按什么顺序、多大预算、怎么观测。

</details>

<details><summary>2. 上下文布局的原则？</summary>

稳定内容放前面命中缓存；规则放开头、问题放结尾；资料按相关度排序并用标签和指令分开；各部分分预算按优先级砍。

</details>

<details><summary>3. 写、选、压、隔离分别指什么？</summary>

写：存到上下文外（记忆、文件）；选：需要时检索回来；压：摘要和裁剪；隔离：拆给子 Agent 或沙箱，只回传结论。

</details>

## 动手任务

1. 运行代码，把预算改成 150，观察 memory 和 history 数量。
2. 把 c3 的分数改成 0.6，看 picked 和 used 的变化。
3. 写出你会给每一部分设的 token 上限。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 Agent 架构面试官。一次问一个问题：Context Engineering 和 Prompt 工程区别、上下文怎么分预算、为什么稳定前缀能省钱、工具为什么动态挂。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 157 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day156](../Day156/README.md) ｜ [总目录](../INDEX.md) ｜ [Day158 →](../Day158/README.md)
