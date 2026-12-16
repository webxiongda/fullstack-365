# Day 317 · Java 八股连环问

> 第 46 周 · 面试冲刺（一） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-11-02（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能把 HashMap 和线程池两条 Java 八股链各追问 5 层，每层都答出要点

**为什么值得学**：Java 一面几乎都从 HashMap、线程池开问，然后一路往下追；能接住第 4、5 层的人才会被判定为"真懂"，只会第 1 层等于没答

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
- `node study-days/day.js 317`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 317 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 317 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 317 天：Java 八股连环问」，阶段目标：能把 HashMap 和线程池两条 Java 八股链各追问 5 层，每层都答出要点。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. HashMap 扩容时怎么决定元素去哪？
2. ConcurrentHashMap（JDK 8）怎么保证线程安全？
3. 线程池任务提交流程？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 红黑树 | 自平衡二叉查找树，查找 O(log n)，链表太长时替代链表 |
| 头插法 / 环形链表 | 新节点插在链表头；并发扩容可能让节点互指成环，遍历死循环 |
| LongAdder / CounterCell | 把一个计数拆成多格各自累加，求和时再合并，减少争抢 |
| GC Roots | 垃圾回收的起点（栈上变量、静态变量等），连不上的对象就是垃圾 |
| Region | G1 把堆切成很多等大的小块，按块挑垃圾最多的回收 |
| jstat / jmap / MAT | jstat 看 GC 统计；jmap 导出堆快照；MAT 分析快照找大对象 |
| 拒绝策略 | 线程和队列都满时：抛异常 / 调用方自己跑 / 丢新的 / 丢最老的 |

**八股连环问的规律**：第 1 层问"是什么"，第 2 层问"怎么做的"，第 3 层问"为什么这样设计"，第 4 层问"出问题怎么办"，第 5 层问"线上你怎么用"。背答案只能扛 2 层，后面要靠理解。

**链一：HashMap**（起点："说说 HashMap 的底层结构"）

| 层 | 追问 | 答题要点 |
| --- | --- | --- |
| 1 | 底层结构？ | 数组 + 链表 + 红黑树。链表长度 ≥ 8 且数组长度 ≥ 64 才转树，否则先扩容；树节点 ≤ 6 退回链表 |
| 2 | put 流程和 hash 怎么算？ | hash = h ^ (h >>> 16)，让高位参与运算减少冲突；下标 = (n-1) & hash；空桶直接放，否则比 key，相同覆盖，不同挂尾部；size 超过 容量 × 0.75 扩容 |
| 3 | 为什么容量是 2 的幂？扩容怎么搬？ | 2 的幂时 (n-1) & hash 等于取模但更快；扩容翻倍后只看 hash & oldCap 这一位：`(hash & oldCap) == 0` 留原位，`!= 0`（结果等于 oldCap，不是 1）去"原位 + 旧容量"，不用重新算 hash。例：oldCap=16，hash=37=32+4+1，第 16 这一位是 0，37 & 16 = 0，留在 37 & 15 = 5 |
| 4 | 为什么线程不安全？ | JDK 7 头插法并发扩容可能形成环形链表死循环；JDK 8 改尾插，但两个线程同时 put 同一个空桶仍会互相覆盖，size++ 也不是原子的 |
| 5 | ConcurrentHashMap 怎么做的？ | JDK 8：空桶用 CAS 写，非空桶 synchronized 锁头节点，锁粒度是一个桶；扩容时多线程协助搬迁；size 用 baseCount + CounterCell 分散计数，思路同 LongAdder |

**链二：线程池**（起点："线程池有哪些参数"）

| 层 | 追问 | 答题要点 |
| --- | --- | --- |
| 1 | 7 个参数？ | 核心线程数、最大线程数、空闲存活时间、时间单位、任务队列、线程工厂、拒绝策略 |
| 2 | 任务提交后怎么走？ | 先用核心线程 → 核心满了进队列 → 队列满了开到最大线程 → 还满就拒绝。注意：**队列满之前不会开非核心线程** |
| 3 | 为什么不用 Executors 创建？ | newFixedThreadPool 用无界队列，任务堆积会 OOM；newCachedThreadPool 最大线程数无上限，会把线程开爆 |
| 4 | 参数怎么定？ | CPU 密集约 核数 + 1；IO 密集按 核数 × (1 + 等待时间 / 计算时间) 估，再压测调整；队列一定要有界，拒绝时降级而不是丢弃 |
| 5 | 线上怎么监控和调？ | 定时采集 activeCount、队列长度、拒绝次数并告警；setCorePoolSize / setMaximumPoolSize 支持运行时修改，配合配置中心做动态线程池 |

**链三（快速版）：JVM**：对象分配在哪（Eden，大对象直接进老年代，TLAB 避免分配加锁）→ 怎么判断垃圾（可达性分析，GC Roots）→ 分代和收集器（G1 按 Region 回收，可设停顿目标）→ 频繁 Full GC 怎么查（jstat 看 GC 频率，jmap / MAT 看大对象，常见是缓存无上限或大查询一次查全表）。

拿 JS 对比：HashMap 像 JS 的 Map，但 JS 是单线程，不存在"两个线程同时 put"，所以 JS 开发者最容易漏掉第 4、5 层。

**面试这样答：**"HashMap 是数组 + 链表 + 红黑树，下标用 (n-1) & hash 算，hash 做了高 16 位异或来减少冲突。容量保持 2 的幂，扩容时只看 hash 的一位决定留在原位还是移到原位加旧容量。它线程不安全，JDK 8 下并发 put 会丢数据，所以并发场景用 ConcurrentHashMap，它空桶用 CAS、非空桶锁头节点，锁的粒度只有一个桶。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `HashMapChain.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 317        # 打开这一天
node study-days/day.js 317 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java HashMapChain.java
```

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～9 行

```java
// HashMap 连环问的"现场演示"：扰动函数、下标计算、哈希冲突、扩容拆分
public class HashMapChain {
    // 和 JDK 8+ HashMap.hash() 一样：高 16 位异或到低 16 位，让高位也参与下标计算
    static int hash(Object key) {
        int h;
        return key == null ? 0 : (h = key.hashCode()) ^ (h >>> 16);
    }
```

#### 第 3 段 · 原文件第 11～16 行

```java
    public static void main(String[] args) {
        // 第 1 问：下标怎么算？ (n - 1) & hash，n 是 2 的幂时等价于取模，但更快
        int n = 16;
        for (String k : List.of("Java", "React", "Redis")) {
            System.out.println(k + " -> 桶 " + ((n - 1) & hash(k)));
        }
```

#### 第 4 段 · 原文件第 18～23 行

```java
        // 第 2 问：冲突了怎么办？"Aa" 和 "BB" 的 hashCode 完全相同，会落到同一个桶挂链表
        System.out.println("Aa.hashCode=" + "Aa".hashCode() + "，BB.hashCode=" + "BB".hashCode());
        Map<String, Integer> map = new HashMap<>();
        map.put("Aa", 1);
        map.put("BB", 2);
        System.out.println("冲突后都能取到：" + map.get("Aa") + "," + map.get("BB"));
```

#### 第 5 段 · 原文件第 25～33 行

```java
        // 第 3 问：扩容时每个元素要重新算 hash 吗？不用，只看 hash & oldCap 这一位
        int oldCap = 16;
        int[] hashes = {5, 21, 37, 53};
        for (int h : hashes) {
            int oldIdx = h & (oldCap - 1);
            int newIdx = (h & oldCap) == 0 ? oldIdx : oldIdx + oldCap;
            System.out.println("hash=" + h + " 旧桶 " + oldIdx + " -> 新桶 " + newIdx
                    + ((h & oldCap) == 0 ? "（低位链，原地不动）" : "（高位链，+旧容量）"));
        }
```

#### 第 6 段 · 原文件第 35～36 行

```java
        // 第 4 问：什么时候转红黑树？链表长度 >= 8 且数组长度 >= 64，否则先扩容
        System.out.println("TREEIFY_THRESHOLD=8，MIN_TREEIFY_CAPACITY=64，UNTREEIFY_THRESHOLD=6");
```

#### 第 7 段 · 原文件第 38～45 行

```java
        // 第 5 问：为什么线程不安全？两个线程同时 put 到同一个空桶，后写的会覆盖先写的
        // 并发场景用 ConcurrentHashMap：空桶 CAS 写入，非空桶锁住链表头节点
        Map<String, Integer> chm = new java.util.concurrent.ConcurrentHashMap<>();
        chm.merge("pv", 1, Integer::sum);
        chm.merge("pv", 1, Integer::sum);
        System.out.println("ConcurrentHashMap merge 累加：pv=" + chm.get("pv"));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
Java -> 桶 1
React -> 桶 13
Redis -> 桶 9
Aa.hashCode=2112，BB.hashCode=2112
冲突后都能取到：1,2
hash=5 旧桶 5 -> 新桶 5（低位链，原地不动）
hash=21 旧桶 5 -> 新桶 21（高位链，+旧容量）
hash=37 旧桶 5 -> 新桶 5（低位链，原地不动）
hash=53 旧桶 5 -> 新桶 21（高位链，+旧容量）
TREEIFY_THRESHOLD=8，MIN_TREEIFY_CAPACITY=64，UNTREEIFY_THRESHOLD=6
ConcurrentHashMap merge 累加：pv=2
```

## 自测题（先作答，再点开答案）

### 1. 先作答

System.out.println("Aa".hashCode() == "BB".hashCode());

- A. true
- B. false

<details><summary>答案与解析</summary>

**正确答案：A**。两者 hashCode 都是 2112，这是经典的哈希冲突例子，会落在同一个桶。

</details>

### 2. 先作答

oldCap = 16，某元素 hash = 37，扩容到 32 后它在哪个桶？

- A. 5
- B. 21
- C. 37

<details><summary>答案与解析</summary>

**正确答案：A**。37 & 16 = 0，留在原位 37 & 15 = 5。如果这一位是 1，才去 5 + 16 = 21。

</details>

### 3. 先作答

线程池 core=2，max=4，有界队列容量 2。同时提交 7 个很慢的任务，第几个会被拒绝？

- A. 第 3 个
- B. 第 5 个
- C. 第 7 个

<details><summary>答案与解析</summary>

**正确答案：C**。2 个核心线程 + 队列 2 个 + 非核心线程 2 个 = 6 个，第 7 个触发拒绝策略。

</details>

### 4. 先作答

HashMap 某个桶的链表长度到了 9，但数组长度只有 16，会怎样？

- A. 转红黑树
- B. 先扩容
- C. 抛异常

<details><summary>答案与解析</summary>

**正确答案：B**。数组长度小于 MIN_TREEIFY_CAPACITY（64）时优先扩容，扩容通常能把长链表拆散。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. HashMap 扩容时怎么决定元素去哪？</summary>

看 hash & oldCap：为 0 留原位，为 1 去"原位 + 旧容量"，不用重新算 hash。

</details>

<details><summary>2. ConcurrentHashMap（JDK 8）怎么保证线程安全？</summary>

空桶 CAS 写入，非空桶 synchronized 锁头节点；扩容多线程协助；计数用 CounterCell 分散。

</details>

<details><summary>3. 线程池任务提交流程？</summary>

核心线程 → 队列 → 非核心线程（直到最大线程数）→ 拒绝策略；队列满之前不开非核心线程。

</details>

## 动手任务

闭卷在 `interview/java-chains.md` 写出 HashMap、线程池两条链每层的 1 句答案，再对照今天的表格用红字标出漏掉的点。然后运行 `HashMapChain.java`，把 hash 数组改成 {7, 23, 39}，先手算新旧桶，再运行核对。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是阿里的 Java 面试官。请从"HashMap 底层结构"开始连环追问我 5 层，再从"线程池参数"开始追问 5 层。一次一个问题；我答得不完整时不要直接给答案，只提示我漏了哪个方向（比如"想想扩容时的并发问题"）。最后按 1～5 层给我打分，指出我在哪一层开始答不上来。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 317 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day316](../Day316/README.md) ｜ [总目录](../INDEX.md) ｜ [Day318 →](../Day318/README.md)
