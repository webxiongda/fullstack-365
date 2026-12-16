# Day 018 · HashSet / TreeMap / LinkedHashMap

> 第 3 周 · 集合框架与源码 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-01-07（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会选 HashSet / LinkedHashSet / TreeSet / LinkedHashMap / TreeMap，并能用 LinkedHashMap 写出 LRU 缓存

**为什么值得学**："要不要有序、按什么排序"决定了用哪个集合；LRU 缓存是大厂手写代码高频题（LeetCode 146）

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
- `node study-days/day.js 18`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 18 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 18 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 18 天：HashSet / TreeMap / LinkedHashMap」，阶段目标：会选 HashSet / LinkedHashSet / TreeSet / LinkedHashMap / TreeMap，并能用 LinkedHashMap 写出 LRU 缓存。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. HashSet 怎么去重？
2. HashMap、LinkedHashMap、TreeMap 怎么选？
3. 怎么用 LinkedHashMap 实现 LRU？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 红黑树 | 见第 17 天 |
| NavigableMap | 支持 floorKey、ceilingKey 等"找最近的 key"的有序 Map 接口 |
| Comparator.comparing / thenComparing | 按某字段排序，相同再按下一个字段，类似 sort((a, b) => a.x - b.x \|\| a.y - b.y) |
| super(16, 0.75f, true) | 调父类构造器：初始容量 16、负载因子 0.75、true 表示按访问顺序排 |
| 0.75f | f 后缀表示 float 字面量；不写后缀的小数默认是 double |
| SequencedMap | Java 21 的"有首尾顺序的 Map"接口，提供 firstEntry / lastEntry / reversed |

**Set 底层就是 Map**：HashSet 内部是一个 HashMap，元素存在 key 上，value 统一放一个占位对象 `PRESENT`。`add(e)` 实际是 `map.put(e, PRESENT) == null`，所以去重规则和 HashMap 的 key 完全一样：**equals + hashCode**。

| 集合 | 底层 | 顺序 | 复杂度 | 典型场景 |
| --- | --- | --- | --- | --- |
| HashMap / HashSet | 哈希表 | 不保证 | O(1) | 默认选择 |
| LinkedHashMap / LinkedHashSet | 哈希表 + 双向链表 | 插入顺序（或访问顺序） | O(1) | 保持顺序、LRU 缓存 |
| TreeMap / TreeSet | 红黑树 | 按 key 排序 | O(log n) | 排行榜、区间查找 |

**插入顺序的细节**：对已存在的 key 再 put，只更新 value，**位置不变**，还在第一次插入的地方（和 JS Map 的 set 一样）；只有 accessOrder = true 的访问顺序模式下，put / get 才会把它移到末尾。

**和 JS 对比**：JS 的 Map / Set 天生保持插入顺序，相当于 Java 的 LinkedHashMap / LinkedHashSet。Java 的 HashMap 不保证顺序，前端同学最容易在这里踩坑。

**TreeMap 的区间查找**（NavigableMap）：

- `floorKey(k)` ≤ k 的最大 key，`ceilingKey(k)` ≥ k 的最小 key，`higherKey / lowerKey` 是严格大于 / 小于。
- `headMap(k)` 小于 k 的部分，`tailMap(k)` 大于等于 k 的部分，`subMap(a, b)` 区间。
- 适合"积分 → 等级""时间 → 价格档位"这种按区间匹配的需求。

**TreeMap 的坑**：

- 判断 key 是否相同用的是 `compareTo / compare 返回 0`，**不看 equals**。只按长度比较的 TreeSet 里，"go" 和 "ts" 会被当成同一个元素。
- key 必须可比较（实现 Comparable 或传 Comparator），自然排序时不能放 null key。

**LRU 缓存**：LinkedHashMap 构造时传 `accessOrder = true`，每次 get / put 都把元素移到链表尾部；再重写 `removeEldestEntry`，超出容量时删掉头部（最久没用的）。

```
class Lru<K, V> extends LinkedHashMap<K, V> {
    private final int max;
    Lru(int max) { super(16, 0.75f, true); this.max = max; }
    protected boolean removeEldestEntry(Map.Entry<K, V> e) { return size() > max; }
}
```

Java 21 新增了 `SequencedMap` 接口，LinkedHashMap 和 TreeMap 都能直接用 `firstEntry()`、`lastEntry()`、`reversed()`。

**面试这样答：**HashSet 底层是 HashMap，元素存在 key 上，所以靠 equals 和 hashCode 去重，O(1) 但无序；LinkedHashMap 在哈希表之外加了一条双向链表，能保持插入顺序或访问顺序，开启访问顺序再重写 removeEldestEntry 就是 LRU 缓存；TreeMap 是红黑树，按 key 排序，O(log n)，支持 floorKey、ceilingKey 等区间查找，它用 compare 结果为 0 判断重复，不看 equals。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `SetMapDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 18        # 打开这一天
node study-days/day.js 18 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java SetMapDemo.java
```

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～4 行

```java
public class SetMapDemo {
    record Tag(String name) {}
```

#### 第 3 段 · 原文件第 6～8 行

```java
    // LRU 缓存：LinkedHashMap 开启"访问顺序"，超出容量时删掉最久没用的那个
    static class Lru<K, V> extends LinkedHashMap<K, V> {
        private final int max;
```

#### 第 4 段 · 原文件第 10～13 行

```java
        Lru(int max) {
            super(16, 0.75f, true);
            this.max = max;
        }
```

#### 第 5 段 · 原文件第 15～19 行

```java
        @Override
        protected boolean removeEldestEntry(Map.Entry<K, V> eldest) {
            return size() > max;
        }
    }
```

#### 第 6 段 · 原文件第 21～26 行

```java
    public static void main(String[] args) {
        // 1. HashSet 去重：底层就是一个 HashMap，元素存在 key 上
        Set<String> tags = new HashSet<>(List.of("java", "ts", "go"));
        System.out.println(tags.add("ts") + " " + tags.add("rust") + " size=" + tags.size());
        // 遍历顺序不确定，打印前排序
        System.out.println(new TreeSet<>(tags));
```

#### 第 7 段 · 原文件第 28～31 行

```java
        // 2. 自定义对象去重靠 equals + hashCode；record 自动生成了这两个方法
        Set<Tag> t2 = new HashSet<>(List.of(new Tag("a")));
        t2.add(new Tag("a"));
        System.out.println("record 去重后 " + t2.size() + " 个");
```

#### 第 8 段 · 原文件第 33～38 行

```java
        // 3. TreeMap 按 key 有序（红黑树），还能做"区间查找"：积分 -> 会员等级
        TreeMap<Integer, String> level = new TreeMap<>(Map.of(0, "普通", 1000, "银卡", 5000, "金卡", 20000, "钻石"));
        for (int score : new int[]{300, 1000, 8888, 99999}) {
            System.out.println(score + " 分 -> " + level.floorEntry(score).getValue());
        }
        System.out.println(level.firstKey() + " " + level.ceilingKey(1001) + " " + level.headMap(5000));
```

#### 第 9 段 · 原文件第 40～43 行

```java
        // 4. TreeSet 自定义排序：先按长度，再按字母
        TreeSet<String> words = new TreeSet<>(Comparator.comparing(String::length).thenComparing(Comparator.naturalOrder()));
        words.addAll(List.of("spring", "go", "java", "ts", "redis"));
        System.out.println(words + " 最短 " + words.first() + " 最长 " + words.last());
```

#### 第 10 段 · 原文件第 45～50 行

```java
        // 5. LinkedHashMap 默认保持插入顺序
        Map<String, Integer> linked = new LinkedHashMap<>();
        linked.put("z", 1);
        linked.put("a", 2);
        linked.put("m", 3);
        System.out.println("插入顺序 " + linked.keySet() + "，TreeMap 顺序 " + new TreeMap<>(linked).keySet());
```

#### 第 11 段 · 原文件第 52～60 行

```java
        // 6. LRU：容量 2，先访问 a，再放 c，被淘汰的是最久没用的 b
        Lru<String, Integer> lru = new Lru<>(2);
        lru.put("a", 1);
        lru.put("b", 2);
        lru.get("a");
        lru.put("c", 3);
        System.out.println("LRU 剩下 " + lru.keySet());
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
false true size=4
[go, java, rust, ts]
record 去重后 1 个
300 分 -> 普通
1000 分 -> 银卡
8888 分 -> 金卡
99999 分 -> 钻石
0 5000 {0=普通, 1000=银卡}
[go, ts, java, redis, spring] 最短 go 最长 spring
插入顺序 [z, a, m]，TreeMap 顺序 [a, m, z]
LRU 剩下 [a, c]
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
Set<String> s = new TreeSet<>(Comparator.comparing(String::length));
s.addAll(List.of("go", "ts", "java"));
System.out.println(s);
```

- A. [go, ts, java]
- B. [go, java]
- C. [java, go, ts]

<details><summary>答案与解析</summary>

**正确答案：B**。TreeSet 用 compare 返回 0 判断重复。"ts" 和 "go" 长度相同，被当成重复元素丢掉了。

</details>

### 2. 看代码，猜输出

```python
Map<String, Integer> m = new LinkedHashMap<>();
m.put("b", 1); m.put("a", 2); m.put("b", 3);
System.out.println(m);
```

- A. {a=2, b=3}
- B. {b=3, a=2}
- C. {b=1, a=2, b=3}

<details><summary>答案与解析</summary>

**正确答案：B**。插入顺序模式下，覆盖已有 key 不会改变它的位置。

</details>

### 3. 看代码，猜输出

```python
TreeMap<Integer, String> t = new TreeMap<>(Map.of(10, "a", 20, "b"));
System.out.println(t.floorKey(15) + " " + t.ceilingKey(15));
```

- A. 10 20
- B. 20 10
- C. null null

<details><summary>答案与解析</summary>

**正确答案：A**。floorKey 取 ≤ 15 的最大 key 是 10；ceilingKey 取 ≥ 15 的最小 key 是 20。

</details>

### 4. 先作答

HashSet 的 add(e) 底层做了什么？

- A. map.put(e, PRESENT)，根据返回值是否为 null 决定 true / false
- B. 遍历所有元素逐个 equals
- C. 先排序再二分查找

<details><summary>答案与解析</summary>

**正确答案：A**。HashSet 就是包了一层的 HashMap，元素是 key，value 是固定的占位对象。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. HashSet 怎么去重？</summary>

底层是 HashMap，元素作为 key，靠 hashCode 定位、equals 判断相等。自定义对象要同时重写 equals 和 hashCode。

</details>

<details><summary>2. HashMap、LinkedHashMap、TreeMap 怎么选？</summary>

不关心顺序用 HashMap；要插入顺序或做 LRU 用 LinkedHashMap；要按 key 排序或区间查找用 TreeMap，代价是 O(log n)。

</details>

<details><summary>3. 怎么用 LinkedHashMap 实现 LRU？</summary>

构造时 accessOrder 传 true，重写 removeEldestEntry，size 超过容量时返回 true，自动删掉最久未访问的元素。

</details>

## 动手任务

写 `Rank.java`：用 `TreeMap` 存"最低分 → 段位"（0 青铜、1200 白银、1600 黄金、2000 钻石），实现 `static String rankOf(int score)`，负分返回"无效"。再用今天示例里的 LRU 写一个容量为 3 的"最近浏览商品"，依次浏览 A B C A D，打印最终剩下哪些（先自己预测）。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
请你出一道 LRU 缓存的手写题，要求 get 和 put 都是 O(1)。我会先用 LinkedHashMap 写一版，再尝试用 HashMap + 双向链表手写一版。每版写完你只帮我找 bug 和边界问题（容量为 1、重复 put 同一个 key），不要直接给参考答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 18 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day017](../Day017/README.md) ｜ [总目录](../INDEX.md) ｜ [Day019 →](../Day019/README.md)
