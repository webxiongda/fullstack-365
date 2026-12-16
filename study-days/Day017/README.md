# Day 017 · HashMap 扩容与红黑树

> 第 3 周 · 集合框架与源码 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-01-06（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：讲清 HashMap 的底层：数组 + 链表 + 红黑树、扰动函数、下标计算、扩容和树化条件

**为什么值得学**：HashMap 原理是 Java 面试出现频率最高的题之一，几乎每家大厂一面都会问到 put 流程和扩容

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
- `node study-days/day.js 17`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 17 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 17 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 17 天：HashMap 扩容与红黑树」，阶段目标：讲清 HashMap 的底层：数组 + 链表 + 红黑树、扰动函数、下标计算、扩容和树化条件。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. HashMap 的 put 流程？
2. HashMap 容量为什么是 2 的幂？
3. 为什么链表长度 8 才转红黑树？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 红黑树 | 一种自动保持平衡的二叉查找树，查找和插入都是 O(log n) |
| O(log n) | 每一步排除一半，100 万个元素大约 20 步就找到 |
| ^ 异或 | 两位相同得 0、不同得 1，这里用来把高位信息混进低位 |
| >>> 无符号右移 | 右移并在高位补 0；h >>> 16 把高 16 位挪到低 16 位 |
| & 与 / 取模 | n 是 2 的幂时 (n-1) & hash 等于 hash % n，只取低几位，比除法快 |
| 泊松分布 | 估算"某个桶里有几个元素"概率的公式，结论是链表到 8 几乎不可能 |
| tableSizeFor | JDK 源码里的方法，把你传的容量向上取成最近的 2 的幂，如 10 → 16 |

#### 核心讲解

JDK 8 的 HashMap = **Node 数组（桶）+ 链表 + 红黑树**。每个桶放一条链表，链表太长就转成红黑树。

**put 一个元素的完整流程**：

1. 算 hash：`h ^ (h >>> 16)`，把 hashCode 的高 16 位混到低 16 位（扰动函数）。因为下标只用低几位，不混的话高位完全没用，冲突会变多。
2. 算下标：`(n - 1) & hash`，n 是数组长度。
3. 数组还没建（懒加载）就先 resize 初始化成 16。
4. 桶为空：直接放新节点。
5. 桶不为空：第一个节点 key 相同（hash 相等且 equals）就覆盖 value；是树节点就按红黑树插入；否则遍历链表，找到相同 key 就覆盖，没找到就**尾插**。
6. 链表长度达到 **8** 时尝试树化：如果数组长度 ** threshold`（容量 × 0.75）就扩容。

**扩容**：容量翻倍，元素重新分配。巧的地方是不用重新算 hash，只看 `hash & oldCap` 那一位：0 留在原位 i，1 搬到 **i + oldCap**。原链表拆成高低两条，保持原顺序。

| 为什么 | 答案 |
| --- | --- |
| 容量为什么是 2 的幂 | 让 `(n-1) & hash` 等价于取模且更快；扩容时只需看一位就能决定去向。`new HashMap<>(10)` 实际容量是 16 |
| 负载因子为什么是 0.75 | 空间和冲突的折中：太大冲突多，太小浪费内存、扩容频繁 |
| 树化阈值为什么是 8 | hash 均匀时，链表长度到 8 的概率不到千万分之一（泊松分布），到了说明 hashCode 很差，用红黑树兜底成 O(log n)；节点降到 6 退回链表，留出缓冲防止来回转换 |
| 为什么改成尾插 | JDK 7 头插法在多线程扩容时会把链表顺序反转，可能形成环，get 时死循环；JDK 8 尾插保持顺序 |

**线程不安全**：两个线程同时 put 可能互相覆盖、size 不准。并发用 `ConcurrentHashMap`（第 20 周细讲）。

**预估容量**：阈值 = 容量 × 0.75，元素个数超过阈值就扩容；构造参数会被 tableSizeFor 向上取成 2 的幂。要放 1000 个元素，传 `1000 / 0.75 + 1`（实际容量 2048，阈值 1536，放满 1000 个也不扩容）；Java 19 起可以直接用 `HashMap.newHashMap(1000)`。

**面试这样答：**JDK 8 的 HashMap 是数组加链表加红黑树。put 时先用扰动函数把 hashCode 高 16 位异或到低位，再用 (n-1)&hash 算下标；桶空就直接放，不空就比较 key，相同覆盖，不同就尾插到链表，链表长度到 8 且数组长度至少 64 时转红黑树，否则先扩容。元素个数超过容量乘 0.75 时扩容为 2 倍，元素根据 hash&oldCap 那一位决定留在原位还是去原位加旧容量。它线程不安全，并发用 ConcurrentHashMap。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `HashSim.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 17        # 打开这一天
node study-days/day.js 17 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java HashSim.java
```

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～8 行

```java
public class HashSim {
    // 和 JDK HashMap 一样的扰动函数：把高 16 位异或到低 16 位，让高位也参与定位
    static int hash(Object key) {
        int h;
        return key == null ? 0 : (h = key.hashCode()) ^ (h >>> 16);
    }
```

#### 第 3 段 · 原文件第 10～13 行

```java
    // 下标 = hash & (容量 - 1)，容量是 2 的幂时等价于 hash % 容量，但更快
    static int index(Object key, int cap) {
        return hash(key) & (cap - 1);
    }
```

#### 第 4 段 · 原文件第 15～19 行

```java
    // 和 JDK 一样：把任意初始容量向上取到 2 的幂
    static int tableSizeFor(int c) {
        int n = -1 >>> Integer.numberOfLeadingZeros(c - 1);
        return n < 0 ? 1 : n + 1;
    }
```

#### 第 5 段 · 原文件第 21～25 行

```java
    public static void main(String[] args) {
        // 1. 算出每个 key 落在哪个桶
        for (String k : List.of("java", "go", "ts")) {
            System.out.println(k + " -> 桶 " + index(k, 16));
        }
```

#### 第 6 段 · 原文件第 27～32 行

```java
        // 2. 哈希冲突："Aa" 和 "BB" 的 hashCode 相同，必然落进同一个桶，只能靠 equals 区分
        System.out.println("Aa 和 BB 同桶: " + (index("Aa", 16) == index("BB", 16)));
        Map<String, Integer> m = new HashMap<>();
        m.put("Aa", 1);
        m.put("BB", 2);
        System.out.println("冲突也不会覆盖: " + m.get("Aa") + " " + m.get("BB"));
```

#### 第 7 段 · 原文件第 34～35 行

```java
        // 3. 容量一定是 2 的幂
        System.out.println("tableSizeFor: 10->" + tableSizeFor(10) + " 16->" + tableSizeFor(16) + " 17->" + tableSizeFor(17));
```

#### 第 8 段 · 原文件第 37～41 行

```java
        // 4. 扩容 16 -> 32：不用重新算 hash，看 (hash & 16) 这一位，0 留原位，1 去"原位 + 16"
        for (int k : new int[]{5, 21, 37, 53}) {
            String where = (hash(k) & 16) == 0 ? "原位" : "原位+16";
            System.out.println(k + ": 桶 " + index(k, 16) + " -> " + index(k, 32) + "（" + where + "）");
        }
```

#### 第 9 段 · 原文件第 43～53 行

```java
        // 5. 什么时候扩容：元素个数 > 容量 × 0.75（负载因子）
        int cap = 16, resizes = 0;
        StringBuilder path = new StringBuilder("16");
        for (int size = 1; size <= 100; size++) {
            if (size > cap * 0.75) {
                cap <<= 1;
                resizes++;
                path.append(" -> ").append(cap);
            }
        }
        System.out.println("默认构造放 100 个: 扩容 " + resizes + " 次 " + path);
```

#### 第 10 段 · 原文件第 55～57 行

```java
        // 6. 预估容量：要放 1000 个，传 1000 / 0.75 + 1，才能一次都不扩容
        int init = (int) (1000 / 0.75f + 1);
        System.out.println("new HashMap<>(" + init + ") 实际容量 " + tableSizeFor(init) + "，阈值 " + (int) (tableSizeFor(init) * 0.75));
```

#### 第 11 段 · 原文件第 59～62 行

```java
        // 7. 树化的两个条件
        System.out.println("链表长度 >= 8 且 数组容量 >= 64 才转红黑树，否则优先扩容；树节点 <= 6 退回链表");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
java -> 桶 3
go -> 桶 8
ts -> 桶 15
Aa 和 BB 同桶: true
冲突也不会覆盖: 1 2
tableSizeFor: 10->16 16->16 17->32
5: 桶 5 -> 5（原位）
21: 桶 5 -> 21（原位+16）
37: 桶 5 -> 5（原位）
53: 桶 5 -> 21（原位+16）
默认构造放 100 个: 扩容 4 次 16 -> 32 -> 64 -> 128 -> 256
new HashMap<>(1334) 实际容量 2048，阈值 1536
链表长度 >= 8 且 数组容量 >= 64 才转红黑树，否则优先扩容；树节点 <= 6 退回链表
```

## 自测题（先作答，再点开答案）

### 1. 先作答

new HashMap&lt;&gt;(10) 的实际数组容量是多少？

- A. 10
- B. 16
- C. 8

<details><summary>答案与解析</summary>

**正确答案：B**。tableSizeFor 把容量向上取到 2 的幂，10 → 16。

</details>

### 2. 先作答

容量 16、负载因子 0.75 的 HashMap，放第几个元素时会扩容？

- A. 第 12 个
- B. 第 13 个
- C. 第 16 个

<details><summary>答案与解析</summary>

**正确答案：B**。阈值是 16 × 0.75 = 12，条件是 ++size &gt; 12，所以放第 13 个时扩容。

</details>

### 3. 先作答

某个桶的链表长度达到 8，但数组长度只有 16，会怎样？

- A. 立刻转红黑树
- B. 先扩容，暂不树化
- C. 抛出异常

<details><summary>答案与解析</summary>

**正确答案：B**。树化要同时满足链表长度 ≥ 8 和数组长度 ≥ 64，数组小的时候扩容更划算。

</details>

### 4. 先作答

JDK 8 的 HashMap 往链表里插入新节点用的是？

- A. 头插法
- B. 尾插法

<details><summary>答案与解析</summary>

**正确答案：B**。JDK 7 用头插法，并发扩容可能成环；JDK 8 改成尾插法。但 HashMap 依然不是线程安全的。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. HashMap 的 put 流程？</summary>

扰动 hash → (n-1)&hash 定位桶 → 空桶直接放 → 否则比较 key 覆盖或尾插链表 → 链表到 8 且容量 ≥ 64 转红黑树 → size 超过阈值扩容 2 倍。

</details>

<details><summary>2. HashMap 容量为什么是 2 的幂？</summary>

(n-1)&hash 等价于取模且更快；扩容时只看 hash&oldCap 一位就能决定留在原位还是去原位加旧容量。

</details>

<details><summary>3. 为什么链表长度 8 才转红黑树？</summary>

hash 均匀时链表长到 8 的概率极低，红黑树节点占内存大，只作为 hashCode 很差时的兜底；降到 6 退回链表。

</details>

## 动手任务

不看资料，在纸上（或 `hashmap.md`）画出 HashMap 的 put 流程图，至少包含：扰动函数、下标计算、空桶、覆盖、尾插、树化判断、扩容判断 7 个节点。然后修改示例代码，把 key 换成 `1, 17, 33, 49`，先预测它们在容量 16 和 32 时的桶下标，再运行验证。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在准备 HashMap 原理面试题。请你扮演字节跳动的面试官，从"HashMap 底层结构"开始，根据我的回答逐层追问（put 流程、扰动函数、扩容、树化、线程安全、JDK 7 和 8 的区别），一次只问一个，最后给我打分并指出哪里讲得不清楚。不要提前给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 17 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day016](../Day016/README.md) ｜ [总目录](../INDEX.md) ｜ [Day018 →](../Day018/README.md)
