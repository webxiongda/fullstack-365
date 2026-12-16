# Day 130 · Prompt 缓存与语义缓存

> 第 19 周 · 模型网关 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-29（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：用规范化 key 做语义缓存的前置版本：把高频重复问题命中缓存，既降成本又降延迟

**为什么值得学**：C 端大量问题高度重复；面试会问“缓存命中率怎么算、怎么防脏数据、语义缓存和精确缓存区别”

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
- `node study-days/day.js 130`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 130 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 130 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 130 天：Prompt 缓存与语义缓存」，阶段目标：用规范化 key 做语义缓存的前置版本：把高频重复问题命中缓存，既降成本又降延迟。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 精确缓存和语义缓存分别适合什么？
2. 哪些数据不能按公共 key 缓存？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 精确缓存 | 问题文本完全一致才命中 |
| 语义缓存 | 问法不同但意思相近也能命中 |
| 规范化 | 去空格、标点、大小写后再做 key |
| 命中率 | 命中次数 / 总请求数 |
| TTL | 缓存过期时间，兜底防止脏答案 |

#### 1. 先做精确缓存，再做语义缓存

高频 FAQ（怎么退款、营业时间）用规范化后的文本做 key 就能命中大部分；语义缓存要用 embedding + 阈值，成本和误命中风险更高，先别急。

#### 2. 缓存不能存什么

用户私有订单、余额、实时库存不能按公共 key 缓存；带用户 ID/权限的数据要么不缓存，要么 key 加租户与权限版本。

#### 3. 代码结果

“怎么退款？”和“ 怎么退款 ”规范化后是同一个 key，第二次命中；英文问法不同则 miss。

**面试这样答：**我先用规范化后的精确缓存覆盖高频 FAQ，key 去掉空格标点并设 TTL；语义缓存用 embedding 加相似度阈值，但要评估误命中。用户私有数据和实时数据不缓存或按租户隔离。指标看命中率、节省 token 和答案准确率。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day130Cache.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 130        # 打开这一天
node study-days/day.js 130 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day130Cache.java
```

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～5 行

```java
public class Day130Cache {
    static Map<String, String> cache = new HashMap<>();
    static int hits = 0, misses = 0;
```

#### 第 3 段 · 原文件第 7～9 行

```java
    static String normalize(String q) {
        return q.toLowerCase().replaceAll("[\\s\\p{Punct}，。？！]", "");
    }
```

#### 第 4 段 · 原文件第 11～20 行

```java
    static String answer(String q) {
        String key = normalize(q);
        if (cache.containsKey(key)) {
            hits++;
            return "hit:" + cache.get(key);
        }
        misses++;
        cache.put(key, "answer-" + key.length());
        return "miss:" + cache.get(key);
    }
```

#### 第 5 段 · 原文件第 22～27 行

```java
    public static void main(String[] args) {
        for (String q : new String[]{"怎么退款？", " 怎么退款 ", "HOW TO REFUND"})
            System.out.println(q + " -> " + answer(q));
        System.out.println("hits=" + hits + ", misses=" + misses);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
怎么退款？ -> miss:answer-4
 怎么退款  -> hit:answer-4
HOW TO REFUND -> miss:answer-11
hits=1, misses=2
```

## 自测题（先作答，再点开答案）

### 1. 先作答

精确缓存和语义缓存最大的区别是？

- A. 语义缓存不需要模型
- B. 语义缓存能命中意思相近但文字不同的问法
- C. 精确缓存永久有效

<details><summary>答案与解析</summary>

**正确答案：B**。精确缓存 key 完全相同；语义缓存靠向量相似度。

</details>

### 2. 先作答

哪些数据不建议按公共 key 缓存？

- A. 营业时间
- B. 用户订单和余额
- C. 退款政策

<details><summary>答案与解析</summary>

**正确答案：B**。私有/实时数据会越权或过期，必须按用户隔离或不缓存。

</details>

### 3. 先作答

缓存命中率怎么算？

- A. 命中次数 / 总请求数
- B. 总请求数 / 模型数
- C. 缓存大小 / 内存

<details><summary>答案与解析</summary>

**正确答案：A**。命中率 = hits / (hits + misses)。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 精确缓存和语义缓存分别适合什么？</summary>

精确缓存适合高频 FAQ，规范化 key 即可；语义缓存适合问法多样但意图相同的问题，需要向量与阈值评估误命中。

</details>

<details><summary>2. 哪些数据不能按公共 key 缓存？</summary>

用户私有、实时库存/余额、权限相关数据；必须按租户/用户隔离或不缓存。

</details>

## 动手任务

1. 运行代码，观察哪些问题命中缓存。
2. 给 cache 加 TTL 字段（模拟过期时间），写出伪代码。
3. 列出你业务里 5 个适合和 3 个不适合缓存的问题。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 AI 成本面试官。一次问一个问题：精确和语义缓存怎么选、命中率怎么提升、脏数据怎么防、语义缓存误命中怎么评估。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 130 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day129](../Day129/README.md) ｜ [总目录](../INDEX.md) ｜ [Day131 →](../Day131/README.md)
