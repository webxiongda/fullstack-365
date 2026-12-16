# Day 019 · Iterator、fail-fast 与不可变集合

> 第 3 周 · 集合框架与源码 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-01-08（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：理解 Iterator 和 fail-fast 机制，会在遍历中安全删除元素，会用 Collections 工具类

**为什么值得学**："for 循环里删除元素报 ConcurrentModificationException"是新人最常见的线上 bug 之一，也是面试高频追问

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
- `node study-days/day.js 19`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 19 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 19 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 19 天：Iterator、fail-fast 与不可变集合」，阶段目标：理解 Iterator 和 fail-fast 机制，会在遍历中安全删除元素，会用 Collections 工具类。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 什么是 fail-fast？
2. 遍历 ArrayList 时怎么安全删除？
3. unmodifiableList 和 List.copyOf 的区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 结构性修改 | 改变元素个数的操作，add / remove 算，set 只改值不算 |
| 游标 cursor | 迭代器内部记录的"下一个要返回的下标" |
| size | 集合当前的元素个数，即 list.size() |
| TimSort | 归并 + 插入混合的稳定排序算法，V8 的 Array.sort 也用它 |
| 快照 | 某一时刻数据的副本，之后的修改和它无关 |
| synchronized | Java 关键字，同一时间只让一个线程进入；第 10 周细讲 |
| 并发集合 | java.util.concurrent 包里多线程可安全使用的集合 |

#### 核心讲解

**增强 for 只是语法糖**：`for (String s : list)` 编译后就是 `Iterator` 的 `hasNext()` + `next()`。

**fail-fast 机制**：

- 集合内部有个计数器 `modCount`，每次结构性修改（add / remove，不包括 set）都会 +1。
- 创建迭代器时，它把当时的值记成 `expectedModCount`。
- 每次 `next()` 都检查两者是否相等，不等就抛 `ConcurrentModificationException`（CME）。
- 所以在 for 循环里直接 `list.remove()`，下一次 next 就会报错。
- 注意 remove 的重载（回忆第 4 天）：`for (Integer x : l)` 里的 x 是 Integer 对象，`l.remove(x)` 精确匹配 `remove(Object)`，**按值删**；写 `l.remove(1)` 这种 int 才是按下标删。
- 例外：删的是**倒数第二个**元素时，删完后 `hasNext()` 发现游标等于 size，循环直接结束，不报错，但最后一个元素被跳过了。这种"不报错的 bug"更危险。

**正确的删除方式**：

```
// 1. 迭代器自己的 remove，会同步 expectedModCount
Iterator<Integer> it = list.iterator();
while (it.hasNext()) if (it.next() % 2 == 0) it.remove();

// 2. Java 8+ 推荐：removeIf
list.removeIf(n -> n % 2 == 0);

// 3. 用 Stream 过滤出一个新列表
List<Integer> odd = list.stream().filter(n -> n % 2 != 0).toList();
```

**fail-fast 和 fail-safe**：

|  | fail-fast | fail-safe（弱一致） |
| --- | --- | --- |
| 代表 | ArrayList、HashMap | CopyOnWriteArrayList、ConcurrentHashMap |
| 遍历时修改 | 抛 CME | 不抛，遍历快照或当前状态 |
| 能看到新元素吗 | - | COW 看不到（遍历的是旧数组） |

COW 为什么看不到新元素：CopyOnWriteArrayList 每次写都复制出一个新数组，改完再把内部引用换成新数组；迭代器创建时拿的是旧数组的引用，所以遍历期间别人加的元素它看不到，也就不会冲突。

注意：fail-fast 只是**尽力检测**，不能当并发安全手段。多线程要用并发集合。

**Collections 工具类常用方法**：`sort`（稳定排序 TimSort）、`reverse`、`shuffle`、`max / min`、`frequency`、`emptyList`、`nCopies`。

- `Collections.unmodifiableList(src)` 是**只读视图**：不能通过它改，但原列表改了它会跟着变。
- `List.copyOf(src)` 是真正的不可变拷贝。对外暴露内部列表时用它。
- `Collections.synchronizedList` 给每个方法加锁，但遍历时仍需手动 `synchronized (list)`。

**和 JS 对比**：JS 在 `forEach` 里 splice 不会报错，只会悄悄跳过元素。Java 至少会用 CME 提醒你。

**面试这样答：**增强 for 底层是迭代器，集合用 modCount 记录结构修改次数，迭代器创建时记下 expectedModCount，每次 next 都比较，不一致就抛 ConcurrentModificationException，这就是 fail-fast。遍历中删除要用 Iterator.remove 或 removeIf。fail-fast 只是尽力检测，不保证并发安全，并发场景用 CopyOnWriteArrayList 或 ConcurrentHashMap，它们遍历时修改不会抛异常。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `IterDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 19        # 打开这一天
node study-days/day.js 19 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java IterDemo.java
```

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.*;
import java.util.concurrent.CopyOnWriteArrayList;
```

#### 第 2 段 · 原文件第 4～14 行

```java
public class IterDemo {
    public static void main(String[] args) {
        // 1. 坑：增强 for 里直接 list.remove → 迭代器发现 modCount 变了，抛 CME（fail-fast）
        List<String> list = new ArrayList<>(List.of("a", "b", "c", "d"));
        try {
            for (String s : list) {
                if (s.equals("a")) list.remove(s);
            }
        } catch (ConcurrentModificationException e) {
            System.out.println("CME：遍历时集合被修改");
        }
```

#### 第 3 段 · 原文件第 16～23 行

```java
        // 2. 更隐蔽：删的是倒数第二个元素时不报错，但最后一个元素根本没被遍历到
        List<String> l2 = new ArrayList<>(List.of("a", "b", "c"));
        List<String> seen = new ArrayList<>();
        for (String s : l2) {
            seen.add(s);
            if (s.equals("b")) l2.remove(s);
        }
        System.out.println("没报错，但只看到 " + seen + "，剩下 " + l2);
```

#### 第 4 段 · 原文件第 25～34 行

```java
        // 3. 正确做法一：用迭代器自己的 remove，它会同步 expectedModCount
        List<Integer> nums = new ArrayList<>(List.of(1, 2, 3, 4, 5, 6));
        Iterator<Integer> it = nums.iterator();
        while (it.hasNext()) {
            if (it.next() % 2 == 0) it.remove();
        }
        System.out.println("删偶数 " + nums);
        // 正确做法二：removeIf，一行搞定
        nums.removeIf(n -> n > 3);
        System.out.println("删大于 3 " + nums);
```

#### 第 5 段 · 原文件第 36～43 行

```java
        // 4. CopyOnWriteArrayList（fail-safe）：遍历的是快照，边遍历边加不报错，也看不到新元素
        List<String> cow = new CopyOnWriteArrayList<>(List.of("x", "y"));
        int loops = 0;
        for (String s : cow) {
            cow.add(s + "!");
            loops++;
        }
        System.out.println("循环 " + loops + " 次，结果 " + cow);
```

#### 第 6 段 · 原文件第 45～50 行

```java
        // 5. Collections 工具类：排序、最值、计数、反转
        List<Integer> scores = new ArrayList<>(List.of(70, 95, 82, 95, 60));
        Collections.sort(scores);
        System.out.println(scores + " max=" + Collections.max(scores) + " 95 出现 " + Collections.frequency(scores, 95) + " 次");
        Collections.reverse(scores);
        System.out.println("反转 " + scores);
```

#### 第 7 段 · 原文件第 52～64 行

```java
        // 6. unmodifiableList 是"只读视图"，原列表改了它也会变；List.copyOf 才是真拷贝
        List<Integer> src = new ArrayList<>(List.of(1, 2));
        List<Integer> view = Collections.unmodifiableList(src);
        List<Integer> copy = List.copyOf(src);
        src.add(3);
        System.out.println("视图 " + view + " 拷贝 " + copy);
        try {
            view.add(4);
        } catch (UnsupportedOperationException e) {
            System.out.println("只读视图不能 add");
        }
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
CME：遍历时集合被修改
没报错，但只看到 [a, b]，剩下 [a, c]
删偶数 [1, 3, 5]
删大于 3 [1, 3]
循环 2 次，结果 [x, y, x!, y!]
[60, 70, 82, 95, 95] max=95 95 出现 2 次
反转 [95, 95, 82, 70, 60]
视图 [1, 2, 3] 拷贝 [1, 2]
只读视图不能 add
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
List<Integer> l = new ArrayList<>(List.of(1, 2, 3));
for (Integer x : l) if (x == 1) l.remove(x);
```

- A. 正常结束，l = [2, 3]
- B. ConcurrentModificationException

<details><summary>答案与解析</summary>

**正确答案：B**。删除后 modCount 变了，下一次 next() 检查不一致，抛 CME。

</details>

### 2. 看代码，猜输出

```python
List<Integer> l = new ArrayList<>(List.of(1, 2, 3));
for (Integer x : l) if (x == 2) l.remove(x);
System.out.println(l);
```

- A. [1, 3]
- B. ConcurrentModificationException
- C. [1, 2, 3]

<details><summary>答案与解析</summary>

**正确答案：A**。删的是倒数第二个，删完 size=2、游标=2，hasNext() 返回 false，循环直接结束，元素 3 根本没被遍历。

</details>

### 3. 看代码，猜输出

```python
List<Integer> src = new ArrayList<>(List.of(1));
List<Integer> v = Collections.unmodifiableList(src);
src.add(2);
System.out.println(v);
```

- A. [1]
- B. [1, 2]
- C. UnsupportedOperationException

<details><summary>答案与解析</summary>

**正确答案：B**。unmodifiableList 是视图，只禁止通过它修改，原列表的变化会反映出来。

</details>

### 4. 先作答

fail-fast 能保证多线程并发修改时一定抛 CME 吗？

- A. 能
- B. 不能，只是尽力检测

<details><summary>答案与解析</summary>

**正确答案：B**。modCount 不是 volatile，检查也不是原子的，并发下可能检测不到。不能把它当并发安全机制。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 什么是 fail-fast？</summary>

迭代器创建时记下 modCount，每次 next 检查是否被修改，不一致就抛 ConcurrentModificationException。

</details>

<details><summary>2. 遍历 ArrayList 时怎么安全删除？</summary>

用 Iterator.remove() 或 list.removeIf(条件)，不要在增强 for 里调 list.remove。

</details>

<details><summary>3. unmodifiableList 和 List.copyOf 的区别？</summary>

unmodifiableList 是只读视图，原列表变它也变；List.copyOf 是不可变拷贝，和原列表无关。

</details>

## 动手任务

写 `Clean.java`：给一个 `List` 用户名列表（含空字符串、null、重复项），用三种方式各写一遍"删除空白和 null"：① Iterator.remove ② removeIf ③ Stream filter。最后再去重并保持原顺序（提示：LinkedHashSet）。每种方式打印结果，确认一致。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
请给我出 3 道关于 ConcurrentModificationException 的"猜输出"题，包括一道"删除倒数第二个元素"的特殊情况和一道 HashMap 遍历时 remove 的情况。一次一道，我先答，你再讲 modCount 的变化过程。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 19 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day018](../Day018/README.md) ｜ [总目录](../INDEX.md) ｜ [Day020 →](../Day020/README.md)
