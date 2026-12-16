# Day 143 · 元数据过滤与多租户知识库

> 第 21 周 · RAG 工程 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-12（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：用元数据过滤做多租户知识库隔离，说清先过滤再检索和先检索再过滤的区别，以及 pgvector 里怎么做

**为什么值得学**：企业知识库最怕串数据：A 公司员工问出 B 公司制度就是事故；YokeAgent 是多租户平台，检索层必须做隔离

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
- `node study-days/day.js 143`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 143 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 143 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 143 天：元数据过滤与多租户知识库」，阶段目标：用元数据过滤做多租户知识库隔离，说清先过滤再检索和先检索再过滤的区别，以及 pgvector 里怎么做。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 多租户知识库为什么要先过滤再检索？
2. pgvector HNSW 加过滤条件有什么坑，怎么解决？
3. 语义缓存和多租户有什么关系？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 元数据 metadata | 切片附带的标签：租户、知识库、部门、文档类型、更新时间、可见角色 |
| pre-filter 前置过滤 | 先按条件圈出候选，再在候选里算相似度 |
| post-filter 后置过滤 | 先在全库取 top k，再把不满足条件的扔掉 |
| ACL 访问控制列表 | 每份文档记录哪些角色、部门能看 |
| 分区 / 独立索引 | 大租户单独一张表或一个 collection，物理隔离 |

#### 1. 后置过滤的两个问题

今天代码里用户 alice 属于 acme、role=member：全库相似度 top3 是 a1、g3、a2，其中 g3 是 globex 的，a2 只有 admin 能看。后置过滤完只剩 a1，用户本来能看的 a3 根本没进 top3。另一个更严重的问题是：一旦某个接口忘了写过滤条件，就直接串数据。

#### 2. 先过滤再算相似度

pre-filter 先圈出 acme + member 可见的 a1、a3，再排序得到 a1、a3。没有租户上下文直接抛错——宁可报错，也不能默认查全库。

#### 3. 过滤条件分两类

| 类型 | 例子 | 谁来决定 |
| --- | --- | --- |
| 安全过滤（必加） | tenant_id、可见角色、部门 ACL | 服务端从 JWT 取，用户改不了 |
| 业务过滤（可选） | 知识库 id、文档类型、更新时间 | 前端筛选项，或让模型从问题里抽取 |

安全条件写死在检索函数内部，不能依赖调用方传参。pgvector 用 HNSW + `WHERE tenant_id` 时，索引先取候选再过滤，小租户可能结果不足：开 `iterative_scan`、调大 `ef_search`、按租户分区或建部分索引。语义缓存的 key 也必须带 tenant_id。

**面试这样答：**多租户检索必须前置过滤：租户和角色条件从服务端校验过的 JWT 取，不能信请求参数；安全条件写死在检索函数里，没有租户上下文直接抛错。后置过滤会让 top k 被别家数据占位导致结果不足，还容易漏写串数据。pgvector 用 iterative_scan、调大 ef_search、分区或部分索引解决过滤后结果不足。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day143TenantFilter.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 143        # 打开这一天
node study-days/day.js 143 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day143TenantFilter.java
```

### 分段参考（共 4 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～4 行

```java
public class Day143TenantFilter {
    record Chunk(String id, String tenant, String role, double score) {}
```

#### 第 3 段 · 原文件第 6～16 行

```java
    static List<String> search(String query, List<Chunk> all, String tenant, String role, boolean pre) {
        if (tenant == null || tenant.isBlank()) throw new IllegalArgumentException("tenant is required");
        List<Chunk> pool = all.stream()
            .filter(c -> c.tenant().equals(tenant) && (c.role().equals("member") || c.role().equals(role)))
            .toList();
        List<Chunk> ranked = new ArrayList<>(pre ? pool : all);
        ranked.sort((a, b) -> Double.compare(b.score(), a.score()));
        List<Chunk> top = ranked.subList(0, Math.min(3, ranked.size()));
        return top.stream().filter(c -> c.tenant().equals(tenant) && (c.role().equals("member") || c.role().equals(role)))
            .map(Chunk::id).toList();
    }
```

#### 第 4 段 · 原文件第 18～32 行

```java
    public static void main(String[] args) {
        List<Chunk> all = List.of(
            new Chunk("a1", "acme", "member", 0.91),
            new Chunk("g3", "globex", "member", 0.88),
            new Chunk("a2", "acme", "admin", 0.85),
            new Chunk("a3", "acme", "member", 0.80));
        System.out.println("post-filter: " + search("报销规则 住宿", all, "acme", "member", false));
        System.out.println("pre-filter:  " + search("报销规则 住宿", all, "acme", "member", true));
        try {
            search("报销规则", all, null, "member", true);
        } catch (IllegalArgumentException e) {
            System.out.println("no tenant -> " + e.getMessage());
        }
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
post-filter: [a1]
pre-filter:  [a1, a3]
no tenant -> tenant is required
```

## 自测题（先作答，再点开答案）

### 1. 先作答

今天代码 post-filter 的结果是？

- A. [a1, a3]
- B. [a1]
- C. [a1, g3, a2]

<details><summary>答案与解析</summary>

**正确答案：B**。全库 top3 是 a1、g3、a2，后置过滤掉 globex 和 admin 后只剩 a1，漏了 a3。

</details>

### 2. 先作答

检索接口的 tenant_id 应该从哪里来？

- A. 请求体里的 tenant_id 字段
- B. URL 查询参数
- C. 服务端校验过的 JWT

<details><summary>答案与解析</summary>

**正确答案：C**。安全过滤必须来自服务端可信上下文，请求参数可以被用户篡改。

</details>

### 3. 先作答

pgvector HNSW + WHERE tenant_id，小租户只有 30 条数据，常见现象是？

- A. 一定返回 LIMIT 条
- B. 可能返回很少甚至 0 条，因为先取候选再过滤
- C. 直接报错

<details><summary>答案与解析</summary>

**正确答案：B**。HNSW 先取 ef_search 个候选再过滤，小租户的向量可能不在候选里。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 多租户知识库为什么要先过滤再检索？</summary>

后置过滤会让 top k 被别家数据占位导致结果不足，而且一旦漏写过滤就直接串数据；前置过滤保证候选全是有权限的数据。

</details>

<details><summary>2. pgvector HNSW 加过滤条件有什么坑，怎么解决？</summary>

HNSW 先取 ef_search 个候选再过滤，条件严格时结果变少；开 iterative_scan、调大 ef_search、按租户分区或部分索引。

</details>

<details><summary>3. 语义缓存和多租户有什么关系？</summary>

缓存 key 必须带 tenant_id 和权限范围，否则 A 公司的答案可能被 B 公司命中，造成串数据。

</details>

## 动手任务

1. 运行代码，把 a3 的分数改成 0.95，再对比 post-filter 和 pre-filter。
2. 把 a2 的 role 改成 member，看 pre-filter 结果变化。
3. 写出 3 个必须从 JWT 取、不能从请求参数取的字段。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 RAG 平台面试官。一次问一个问题：多租户怎么隔离、pre-filter 和 post-filter 区别、pgvector 过滤坑、语义缓存怎么防串数据。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 143 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day142](../Day142/README.md) ｜ [总目录](../INDEX.md) ｜ [Day144 →](../Day144/README.md)
