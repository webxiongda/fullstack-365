# Day 015 · ArrayList 与 LinkedList 怎么选

> 第 3 周 · 集合框架与源码 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-01-04（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：分清 ArrayList 和 LinkedList 的底层结构、复杂度和使用场景，避开 Arrays.asList、subList 等常见坑

**为什么值得学**："ArrayList 和 LinkedList 的区别"是 Java 集合第一道必问题；列表是后端代码里用得最多的容器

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
- `node study-days/day.js 15`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 15 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 15 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 15 天：ArrayList 与 LinkedList 怎么选」，阶段目标：分清 ArrayList 和 LinkedList 的底层结构、复杂度和使用场景，避开 Arrays.asList、subList 等常见坑。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. ArrayList 和 LinkedList 的区别？
2. ArrayList 怎么扩容？
3. Arrays.asList 和 List.of 有什么坑？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| O(1) / O(n) | 时间复杂度：O(1) 耗时和元素个数无关，O(n) 随个数线性增长 |
| 均摊 O(1) | 偶尔一次很慢（扩容复制），平摊到每次操作仍是常数时间 |
| CME | ConcurrentModificationException，遍历时集合被改了；第 19 天细讲 |
| old >> 1 | 右移一位，等于除以 2 取整，所以 old + (old >> 1) 是 1.5 倍 |
| 对象头 | 每个 Java 对象自带的十几字节元信息（类型、锁状态等） |
| CPU 缓存友好 | 数据在内存里连续，CPU 一次读进一整块，遍历更快 |
| CopyOnWriteArrayList / Vector | 线程安全的 List：前者写时复制整个数组，后者每个方法加锁，已过时 |

先说结论：**业务代码 99% 用 ArrayList**；要队列 / 栈用 `ArrayDeque`；LinkedList 基本只在面试题里出现。

|  | ArrayList | LinkedList |
| --- | --- | --- |
| 底层 | `Object[] elementData` 动态数组 | 双向链表，每个节点存 prev / item / next |
| 按下标 get(i) | **O(1)**，直接算地址 | O(n)，从离得近的一端一个个走过去 |
| 尾部 add | 均摊 O(1)，偶尔扩容 | O(1) |
| 中间插入 / 删除 | O(n)，要用 `System.arraycopy` 挪后面的元素。`add(i, e)` 在下标 i 插入，原来 i 及之后的元素整体后移一位 | 找到位置 O(n)，改指针 O(1) |
| 内存 | 紧凑，CPU 缓存友好 | 每个节点多 2 个指针 + 对象头，零散分布 |

**扩容机制**（面试常追问）：

- JDK 8 起，`new ArrayList<>()` 时数组长度是 **0**，第一次 add 才分配 10。
- 放不下时扩到 **1.5 倍**：`newCap = old + (old >> 1)`，再用 `Arrays.copyOf` 整体复制。
- 知道大概数量时写 `new ArrayList<>(n)`，省掉多次复制。

**和 JS 对比**：JS 的 Array 就相当于 ArrayList，V8 底层也是连续数组 + 扩容。Java 没有 `arr[i]` 语法，列表用 `get(i)` / `set(i, v)`，长度是 `size()`。

**三个常见坑**：

- `Arrays.asList` 返回的是定长列表，能 set 不能 add / remove。
- `List.of` 完全不可变，连 set 都抛 `UnsupportedOperationException`，也不允许 null。
- `subList` 是原列表的视图，改子列表就是改原列表；原列表结构变了之后再用子列表会抛 CME。

两者都**不是线程安全**的。多线程读多写少用 `CopyOnWriteArrayList`，老的 `Vector` 已经不推荐。

**面试这样答：**ArrayList 底层是动态数组，按下标访问 O(1)，尾插均摊 O(1)，中间插删要挪元素是 O(n)，容量不够时扩到 1.5 倍并复制数组；LinkedList 是双向链表，头尾增删 O(1)，但按下标访问要遍历是 O(n)，而且节点分散、缓存不友好。实际开发几乎都用 ArrayList，并在已知数量时指定初始容量；需要队列时用 ArrayDeque。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `ListDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 15        # 打开这一天
node study-days/day.js 15 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java ListDemo.java
```

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～8 行

```java
public class ListDemo {
    public static void main(String[] args) {
        // 1. ArrayList：底层是数组，按下标取 O(1)，中间插入要把后面的元素整体后移
        List<String> arr = new ArrayList<>(List.of("A", "B", "C"));
        arr.add(1, "X");
        System.out.println(arr + " get(2)=" + arr.get(2));
```

#### 第 3 段 · 原文件第 10～15 行

```java
        // 2. LinkedList：双向链表，同时实现了 Deque，可以当队列 / 栈用
        Deque<String> queue = new LinkedList<>();
        queue.offerLast("任务1");
        queue.offerLast("任务2");
        queue.offerFirst("加急");
        System.out.println("出队 " + queue.pollFirst() + "，剩下 " + queue);
```

#### 第 4 段 · 原文件第 17～25 行

```java
        // 3. 扩容规则：新容量 = 旧容量 + 旧容量 / 2（1.5 倍），每次都要复制整个数组
        int cap = 10, times = 0;
        StringBuilder path = new StringBuilder("10");
        while (cap < 100) {
            cap = cap + (cap >> 1);
            times++;
            path.append(" -> ").append(cap);
        }
        System.out.println("放 100 个元素扩容 " + times + " 次: " + path);
```

#### 第 5 段 · 原文件第 27～35 行

```java
        // 4. 坑：Arrays.asList 是定长的，能 set 不能 add
        List<Integer> fixed = Arrays.asList(1, 2, 3);
        try {
            fixed.add(4);
        } catch (UnsupportedOperationException e) {
            System.out.println("Arrays.asList 不能 add");
        }
        fixed.set(0, 9);
        System.out.println(fixed);
```

#### 第 6 段 · 原文件第 37～43 行

```java
        // 5. 坑：List.of 完全不可变，连 set 都不行
        List<Integer> immutable = List.of(1, 2, 3);
        try {
            immutable.set(0, 9);
        } catch (UnsupportedOperationException e) {
            System.out.println("List.of 不可变");
        }
```

#### 第 7 段 · 原文件第 45～49 行

```java
        // 6. 坑：subList 是原列表的"视图"，改它就是改原列表
        List<Integer> nums = new ArrayList<>(List.of(1, 2, 3, 4, 5));
        List<Integer> sub = nums.subList(1, 3);
        sub.set(0, 20);
        System.out.println(nums + " " + sub);
```

#### 第 8 段 · 原文件第 51～54 行

```java
        // 7. 坑：remove(int) 按下标删，remove(Object) 按值删
        nums.remove(Integer.valueOf(20));
        nums.remove(0);
        System.out.println(nums);
```

#### 第 9 段 · 原文件第 56～59 行

```java
        // 8. contains / indexOf 要从头扫，是 O(n)，大量查找请换 HashSet
        System.out.println(nums.contains(5) + " " + nums.indexOf(5));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
[A, X, B, C] get(2)=B
出队 加急，剩下 [任务1, 任务2]
放 100 个元素扩容 6 次: 10 -> 15 -> 22 -> 33 -> 49 -> 73 -> 109
Arrays.asList 不能 add
[9, 2, 3]
List.of 不可变
[1, 20, 3, 4, 5] [20, 3]
[3, 4, 5]
true 2
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
List<Integer> list = new ArrayList<>(List.of(1, 2, 3));
list.remove(1);
System.out.println(list);
```

- A. [2, 3]
- B. [1, 3]
- C. [1, 2]

<details><summary>答案与解析</summary>

**正确答案：B**。参数是 int，调用的是 remove(int index)，删掉下标 1 的元素 2。按值删要写 remove(Integer.valueOf(1))。

</details>

### 2. 看代码，猜输出

```python
List<Integer> a = Arrays.asList(1, 2);
a.add(3);
```

- A. [1, 2, 3]
- B. UnsupportedOperationException
- C. 编译错误

<details><summary>答案与解析</summary>

**正确答案：B**。Arrays.asList 返回的是数组的定长包装，不支持 add / remove。要可变就 new ArrayList&lt;&gt;(Arrays.asList(...))。

</details>

### 3. 先作答

JDK 8+ 里 new ArrayList&lt;&gt;() 刚创建时，底层数组长度是多少？

- A. 10
- B. 0，第一次 add 时才分配 10
- C. 16

<details><summary>答案与解析</summary>

**正确答案：B**。懒加载：先指向一个共享的空数组，第一次 add 才扩到默认容量 10。16 是 HashMap 的默认容量。

</details>

### 4. 先作答

要按下标随机读取 100 万个元素中的任意一个，选哪个？

- A. ArrayList
- B. LinkedList

<details><summary>答案与解析</summary>

**正确答案：A**。ArrayList 按下标 O(1)；LinkedList 要从头或尾走过去，O(n)。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. ArrayList 和 LinkedList 的区别？</summary>

ArrayList 是动态数组，随机访问 O(1)，中间插删 O(n)；LinkedList 是双向链表，头尾增删 O(1)，随机访问 O(n)，内存开销大。实际几乎都用 ArrayList。

</details>

<details><summary>2. ArrayList 怎么扩容？</summary>

默认容量 10（第一次 add 时分配），不够时扩到 1.5 倍，用 Arrays.copyOf 复制到新数组。已知数量时指定初始容量。

</details>

<details><summary>3. Arrays.asList 和 List.of 有什么坑？</summary>

Arrays.asList 定长，能 set 不能 add/remove；List.of 完全不可变，也不允许 null。

</details>

## 动手任务

写 `Todo.java`：用 `ArrayList` 实现一个待办列表，提供 `add(String)`、`insertTop(String)`（插到最前面）、`done(int index)`（按下标删除并返回内容）、`print()`。下标越界时打印"没有这一项"而不是抛异常。最后在注释里写一句：如果 insertTop 调用特别频繁，你会换成什么集合，为什么。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我是前端，刚学完 Java 的 ArrayList 和 LinkedList。请你扮演大厂面试官，围绕"ArrayList 和 LinkedList 的区别"连续追问我 4 层（底层结构 → 复杂度 → 扩容 → 实际选型），一次只问一个问题，等我回答后点评并指出遗漏，不要提前给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 15 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day014](../Day014/README.md) ｜ [总目录](../INDEX.md) ｜ [Day016 →](../Day016/README.md)
