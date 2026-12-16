# Day 292 · RAG 知识库平台设计

> 第 42 周 · 系统设计（下） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-10-08（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能设计一个多租户 RAG 知识库平台，讲清入库与问答两条链路、检索时的权限过滤、文档更新和向量存储估算

**为什么值得学**：RAG 平台是 AI 应用岗最贴近业务的设计题，而"员工会不会通过问答看到无权限的文档"是面试官最爱挖的坑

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
- `node study-days/day.js 292`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 292 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 292 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 292 天：RAG 知识库平台设计」，阶段目标：能设计一个多租户 RAG 知识库平台，讲清入库与问答两条链路、检索时的权限过滤、文档更新和向量存储估算。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. RAG 平台的两条链路？
2. RAG 的权限怎么做？
3. 文档更新怎么同步到向量库？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Embedding | 把一段文字变成一串数字（向量），意思相近的文字向量也相近 |
| 余弦相似度 | 看两个向量的夹角，越接近 1 越相似，和向量长度无关 |
| HNSW | 多层"邻居图"索引，从粗到细跳着找最近的向量，近似但很快 |
| int8 量化 | 把每维 4 字节浮点压成 1 字节整数，内存约省 3/4，精度略降 |
| RRF 融合 | 按名次合并多路结果：每路得分 1/(k + 名次) 相加，再排序 |
| Rerank | 用更精细的模型给候选的几十条重新打分排序 |
| Recall@5 | 正确答案出现在前 5 条检索结果里的比例 |

**结论**：RAG 平台是**两条链路**：异步的**入库链路**（解析 → 切片 → 向量化 → 写索引）和实时的**问答链路**（改写 → 混合检索 → 重排 → 生成 → 引用校验）。权限必须**在检索条件里过滤**（前过滤），不能指望模型"不说出去"。

**① 需求澄清**：功能：租户创建知识库、上传文档（PDF / Word / 网页）、问答并给出引用来源；按部门和密级控制谁能看到哪些文档；文档更新和删除后问答结果同步变化。非功能：入库可以异步（几分钟内完成）；问答首字 P95 在 3 秒内；可以用 Recall@5 等指标衡量效果。

**② 容量估算**：1000 个租户 × 每个 1 万篇文档 × 每篇 20 个切片 = **2 亿个切片**。向量 1024 维 × 4 字节 = 4 KB，2 亿个就是 **800 GB**，再加 HNSW 图索引的额外开销，单机内存放不下，要分片，或做 int8 量化把向量压到约 1/4。问答峰值 200 QPS；入库每天 10 万篇文档 = 200 万个切片要算 Embedding，要走批量接口并控制并发，避免触发厂商限流。

**③ 核心架构**：

- **入库链路**：上传（第 289 天的直传方案）→ MQ → 解析服务（PDF 提文本、表格、标题层级）→ 切片（按标题和段落，300～800 字，带重叠）→ 批量 Embedding → 同时写**向量库**和 **ES**（关键词检索），元数据写 MySQL。每一步状态可查，失败可重试。
- **问答链路**：查询改写（补全指代、拆分多问题）→ **带权限过滤**的混合检索（向量 + BM25）→ RRF 融合 → Rerank 取前 5 → 组装 Prompt（要求只依据资料、标注引用）→ 大模型流式生成 → 引用校验。

**④ 数据模型**：

```
kb_document(id, tenant_id, kb_id, title, version, status, dept_ids, level, sha256)
kb_chunk(id, doc_id, tenant_id, version, seq, text, page, heading, dept_ids, level)
向量库 metadata：tenant_id, kb_id, doc_id, version, dept_ids, level
```

权限字段要**冗余到每个切片**和向量的 metadata 里，检索时才能直接过滤，不用回表。

**⑤ 关键流程：权限过滤**（示例代码重点）：

| 方式 | 做法 | 结果 |
| --- | --- | --- |
| 后过滤 | 先取相似度前 K 条，再删掉没权限的 | 示例中研发小王问薪资，前 3 条全是 HR 文档和别的租户的数据，删完结果为空；而且一旦漏删就是泄露 |
| **前过滤** | tenant_id、部门、密级作为检索条件，只在有权限的切片里排相似度 | 小王拿到的是报销、请假这些他能看的文档，TopK 不会被占满 |

再加一道兜底：**回答里的引用只允许出现本次检索返回的切片 id**，模型编出来的引用直接丢弃。

**文档更新**：新版本走完整个入库链路，切片带新 version；就绪后把文档的"当前版本"切到新版本，检索时按当前版本过滤；再异步删除旧版本的向量和索引。这样更新过程中问答不会出现空窗或新旧混杂。删除文档时向量库、ES、MySQL 三处都要删，用 MQ 保证最终都执行到。

**⑥ 扩展与瓶颈**：

- **租户隔离方式**：小租户共享一个集合，用 tenant_id 过滤；大租户单独一个集合甚至单独集群，避免互相影响。
- **Embedding 模型升级**：新旧向量不能混用，要全量重算：新建索引、双写、回填历史数据、用评估集对比效果，再切换读流量。
- **效果**：维护评估集（问题 + 标准答案所在切片），每次改切片策略或模型都跑一遍 Recall@5 和忠实度，防止效果悄悄变差。
- **成本**：重复文档按 sha256 去重；Rerank 只对前几十条做。

**⑦ 面试追问**：权限变更了怎么办？（用户换部门是改用户侧的属性，检索时实时读取，立即生效；文档权限变更要批量更新切片 metadata，过程中以 MySQL 为准再过滤一次。）为什么不把权限写进 Prompt 让模型判断？（模型会被提示注入绕过，也会出错，权限必须由代码保证。）

**面试这样答：**"RAG 平台我拆成两条链路。入库是异步的：上传后经 MQ 解析、按标题和段落切片、批量 Embedding，同时写向量库和 ES，权限字段冗余到每个切片的 metadata。问答是实时的：查询改写，然后带 tenant_id、部门、密级条件做向量加 BM25 的混合检索，RRF 融合后 Rerank 取前 5，生成时要求只依据资料并标注引用，最后校验引用必须来自本次检索结果。权限一定用前过滤，后过滤会让 TopK 被无权限的结果占满，还有泄露风险。2 亿切片的向量约 800 GB，需要分片或量化；文档更新用版本号切换，避免新旧混杂。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `RagAcl.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 292        # 打开这一天
node study-days/day.js 292 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java RagAcl.java
```

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～6 行

```java
// RAG 知识库的权限过滤检索：先按租户 + 部门 + 密级过滤，再在有权限的切片里算相似度取 TopK
public class RagAcl {
    record Chunk(String id, String tenant, Set<String> depts, int level, String text, double[] vec) {}
    record User(String name, String tenant, Set<String> depts, int level) {}
```

#### 第 3 段 · 原文件第 8～12 行

```java
    static double cosine(double[] a, double[] b) {
        double dot = 0, na = 0, nb = 0;
        for (int i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
        return dot / (Math.sqrt(na) * Math.sqrt(nb));
    }
```

#### 第 4 段 · 原文件第 14～18 行

```java
    // 权限判断放在检索条件里（向量库的 metadata filter），而不是交给模型"别说出去"
    static boolean canRead(User u, Chunk c) {
        boolean deptOk = c.depts().contains("ALL") || c.depts().stream().anyMatch(u.depts()::contains);
        return c.tenant().equals(u.tenant()) && deptOk && u.level() >= c.level();
    }
```

#### 第 5 段 · 原文件第 20～27 行

```java
    static List<String> search(List<Chunk> kb, User u, double[] q, int k, boolean preFilter) {
        List<Chunk> cand = new ArrayList<>(kb);
        if (preFilter) cand.removeIf(c -> !canRead(u, c));          // 前过滤：先筛权限再排相似度
        cand.sort((a, b) -> Double.compare(cosine(q, b.vec()), cosine(q, a.vec())));
        List<Chunk> top = cand.subList(0, Math.min(k, cand.size()));
        if (!preFilter) top = top.stream().filter(c -> canRead(u, c)).toList(); // 后过滤：TopK 之后再删
        return top.stream().map(c -> String.format("%s(%.3f)", c.id(), cosine(q, c.vec()))).toList();
    }
```

#### 第 6 段 · 原文件第 29～36 行

```java
    public static void main(String[] args) {
        List<Chunk> kb = List.of(
            new Chunk("薪酬制度", "acme", Set.of("HR"), 3, "各职级薪资带宽", new double[]{0.9, 0.1, 0.0}),
            new Chunk("年终奖方案", "acme", Set.of("HR"), 3, "年终奖系数", new double[]{0.85, 0.2, 0.05}),
            new Chunk("报销流程", "acme", Set.of("ALL"), 1, "差旅报销标准", new double[]{0.6, 0.5, 0.1}),
            new Chunk("请假制度", "acme", Set.of("ALL"), 1, "年假与调休", new double[]{0.5, 0.6, 0.2}),
            new Chunk("别家薪酬", "other", Set.of("ALL"), 1, "其他租户的数据", new double[]{0.95, 0.05, 0.0}),
            new Chunk("研发规范", "acme", Set.of("R&D"), 2, "代码评审规范", new double[]{0.1, 0.2, 0.9}));
```

#### 第 7 段 · 原文件第 38～40 行

```java
        double[] q = {0.9, 0.15, 0.0};                                 // "公司的薪资和奖金怎么定？"的向量
        User hr = new User("HR 经理", "acme", Set.of("HR"), 3);
        User dev = new User("研发小王", "acme", Set.of("R&D"), 2);
```

#### 第 8 段 · 原文件第 42～50 行

```java
        System.out.println("HR 经理  前过滤：" + search(kb, hr, q, 3, true));
        System.out.println("研发小王 前过滤：" + search(kb, dev, q, 3, true));
        System.out.println("研发小王 后过滤：" + search(kb, dev, q, 3, false) + " ← TopK 被无权限的切片占满");
        // 引用溯源：回答里只允许出现本次检索到的切片 ID，模型编出来的引用直接丢弃
        Set<String> allowed = Set.of("报销流程", "请假制度");
        List<String> cited = List.of("报销流程", "薪酬制度");
        System.out.println("模型引用 " + cited + " → 合法引用 " + cited.stream().filter(allowed::contains).toList());
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
HR 经理  前过滤：[薪酬制度(0.999), 年终奖方案(0.996), 报销流程(0.856)]
研发小王 前过滤：[报销流程(0.856), 请假制度(0.734), 研发规范(0.142)]
研发小王 后过滤：[] ← TopK 被无权限的切片占满
模型引用 [报销流程, 薪酬制度] → 合法引用 [报销流程]
```

## 自测题（先作答，再点开答案）

### 1. 先作答

2 亿个 1024 维 float32 向量，原始数据大约多大？

- A. 约 80 GB
- B. 约 800 GB
- C. 约 8 TB
- D. 约 8 GB

<details><summary>答案与解析</summary>

**正确答案：B**。1024 × 4 字节 = 4 KB，× 2 亿 = 800 GB，还没算索引开销。

</details>

### 2. 先作答

示例代码中，研发小王用"后过滤"检索薪资问题，结果为什么是空的？

- A. 向量算错了
- B. 相似度前 3 条都是他无权访问的切片，过滤后一条不剩
- C. 他没有登录
- D. 知识库为空

<details><summary>答案与解析</summary>

**正确答案：B**。后过滤让 TopK 被无权限的结果占满，前过滤才能拿到他能看的内容。

</details>

### 3. 先作答

文档更新时，为什么不直接覆盖旧切片的向量？

- A. 旧版本还要给模型看
- B. 向量库不支持更新
- C. 新版本入库要几分钟，直接覆盖会出现空窗或新旧切片混杂，应按版本号就绪后切换
- D. 覆盖会让 Embedding 变贵

<details><summary>答案与解析</summary>

**正确答案：C**。版本号切换让问答始终看到一个完整版本。

</details>

### 4. 先作答

"把用户权限写进 system prompt，让模型不要泄露无权限的内容"，这个方案的问题是？

- A. 模型看不懂权限
- B. 没有问题
- C. Prompt 太长
- D. 模型可能被提示注入绕过或出错，权限必须在检索层由代码保证

<details><summary>答案与解析</summary>

**正确答案：D**。安全边界不能交给模型，资料一旦进了上下文就可能被说出来。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. RAG 平台的两条链路？</summary>

入库（异步）：解析 → 切片 → Embedding → 写向量库和 ES；问答（实时）：改写 → 带权限过滤的混合检索 → RRF → Rerank → 生成 → 引用校验。

</details>

<details><summary>2. RAG 的权限怎么做？</summary>

权限字段冗余到切片 metadata，检索时前过滤（租户、部门、密级）；引用只允许出现本次检索的切片；不交给模型判断。

</details>

<details><summary>3. 文档更新怎么同步到向量库？</summary>

新版本完整入库后切换当前版本号，检索按当前版本过滤，再异步删除旧版本向量和索引。

</details>

## 动手任务

扩展 `RagAcl.java`：① 给 Chunk 加 `version`，文档"报销流程"出 v2（向量稍有变化），实现"当前版本表"，切换前后各检索一次，证明不会新旧同时出现 ② 实现简单的混合检索：再给每个切片一个关键词分数，用 RRF（k = 60）融合向量排名和关键词排名，打印融合后的前 3 名。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在准备"设计一个企业级 RAG 知识库平台"的面试题。请你扮演面试官，先让我讲两条链路，然后依次追问：向量存储怎么估算和扩展、权限过滤放在哪、文档更新和删除怎么同步、Embedding 模型升级怎么迁移、怎么评估效果。每次一个问题，答完先点评再追问，不要给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 292 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day291](../Day291/README.md) ｜ [总目录](../INDEX.md) ｜ [Day293 →](../Day293/README.md)
