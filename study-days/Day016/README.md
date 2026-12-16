# Day 016 · HashMap 用法与哈希冲突

> 第 3 周 · 集合框架与源码 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-01-05（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：熟练使用 HashMap 的常用 API：merge、computeIfAbsent、getOrDefault、entrySet 遍历

**为什么值得学**：计数、分组、缓存、去重都离不开 Map；写得好的 Map 代码能把十几行 if-else 压成一行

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
- `node study-days/day.js 16`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 16 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 16 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 16 天：HashMap 用法与哈希冲突」，阶段目标：熟练使用 HashMap 的常用 API：merge、computeIfAbsent、getOrDefault、entrySet 遍历。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. HashMap 计数和分组的标准写法？
2. HashMap 的 get 返回 null 说明什么？
3. 为什么不能用可变对象做 HashMap 的 key？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Map.Entry | 一个键值对对象，getKey() / getValue()，类似 JS Map 遍历出的 [k, v] |
| var | 见第 2 天：类型推断，for 里的 var e 推断为 Map.Entry`<K, V>` |
| TreeMap | 按 key 排序的 Map；第 18 天细讲 |
| ConcurrentHashMap | 线程安全的 HashMap；第 20 周细讲 |

#### 核心讲解

HashMap 就是 Java 版的 JS `Map`：按 key 存取 value，平均 O(1)。区别在于 Java 靠 **equals + hashCode** 判断 key 是否相同，JS 的 Map 对对象 key 比的是引用。

| 场景 | Java 写法 | JS 对照 |
| --- | --- | --- |
| 取不到给默认值 | `m.getOrDefault(k, 0)` | `m.get(k) ?? 0` |
| 计数 +1 | `m.merge(k, 1, Integer::sum)` | `m.set(k, (m.get(k) ?? 0) + 1)` |
| 分组：没有就建 list | `m.computeIfAbsent(k, x -> new ArrayList<>()).add(v)` | `(m.get(k) ?? m.set(k, []).get(k)).push(v)` |
| 没有才放 | `m.putIfAbsent(k, v)` | `if (!m.has(k)) m.set(k, v)` |
| 遍历 | `for (var e : m.entrySet())` | `for (const [k, v] of m)` |

**要记住的细节**：

- `put` 返回**旧值**，第一次放返回 null。
- HashMap 允许**一个 null key 和多个 null value**，所以 `get` 返回 null 可能是"没有这个 key"，也可能是"value 就是 null"，要用 `containsKey` 区分。
- **遍历顺序不确定**，也不是插入顺序。要插入顺序用 `LinkedHashMap`，要按 key 排序用 `TreeMap`（第 18 天）。
- 遍历时要同时用 key 和 value，用 `entrySet()`，别先 `keySet()` 再逐个 `get`，多一次查找。
- **别用可变对象做 key**：放进去后改了它，hashCode 变了，就再也找不到了。key 用 String、Long、record 这类不可变对象。
- `Map.of(...)` 不可变、不允许 null、不允许重复 key：创建时传了重复 key 直接抛 `IllegalArgumentException: duplicate key`，不会像 put 那样覆盖。
- HashMap 不是线程安全的，多线程用 `ConcurrentHashMap`（它不允许 null key / value：多线程下 get 返回 null 时，再调 containsKey 区分"没有"和"值为 null"，两步之间可能已被别的线程改掉，结果不可靠，所以干脆禁止 null）。

**面试这样答：**HashMap 按 key 的 hashCode 定位桶、用 equals 判断相等，平均 O(1) 存取，允许一个 null key，不保证顺序，也不是线程安全的。日常我会用 merge 做计数、computeIfAbsent 做分组、getOrDefault 避免拆箱 NPE，遍历用 entrySet；key 用不可变对象，需要顺序时换 LinkedHashMap 或 TreeMap，并发场景用 ConcurrentHashMap。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `MapDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 16        # 打开这一天
node study-days/day.js 16 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java MapDemo.java
```

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～12 行

```java
public class MapDemo {
    public static void main(String[] args) {
        // 1. 词频统计：merge 一行搞定"没有就放 1，有就加 1"
        String text = "java go java ts java go";
        Map<String, Integer> freq = new HashMap<>();
        for (String w : text.split(" ")) {
            freq.merge(w, 1, Integer::sum);
        }
        // HashMap 遍历顺序不确定，打印前转成 TreeMap 按 key 排序
        System.out.println(new TreeMap<>(freq));
```

#### 第 3 段 · 原文件第 14～15 行

```java
        // 2. getOrDefault：取不到给默认值，避免拆箱 NPE
        System.out.println("rust 出现 " + freq.getOrDefault("rust", 0) + " 次");
```

#### 第 4 段 · 原文件第 17～23 行

```java
        // 3. computeIfAbsent：按用户分组订单，没有 list 就先建一个
        String[][] orders = {{"bear", "A001"}, {"panda", "A002"}, {"bear", "A003"}};
        Map<String, List<String>> byUser = new TreeMap<>();
        for (String[] o : orders) {
            byUser.computeIfAbsent(o[0], k -> new ArrayList<>()).add(o[1]);
        }
        System.out.println(byUser);
```

#### 第 5 段 · 原文件第 25～30 行

```java
        // 4. put 会覆盖并返回旧值；putIfAbsent 只在没有时才放
        Map<String, String> cfg = new HashMap<>();
        System.out.println(cfg.put("env", "dev"));
        System.out.println(cfg.put("env", "prod"));
        cfg.putIfAbsent("env", "test");
        System.out.println(cfg.get("env"));
```

#### 第 6 段 · 原文件第 32～35 行

```java
        // 5. HashMap 允许 null 值：get 返回 null 有两种可能，要用 containsKey 区分
        cfg.put("token", null);
        System.out.println(cfg.get("token") + " " + cfg.containsKey("token"));
        System.out.println(cfg.get("none") + " " + cfg.containsKey("none"));
```

#### 第 7 段 · 原文件第 37～43 行

```java
        // 6. 遍历用 entrySet，一次拿到 key 和 value（结果排序后再打印）
        List<String> hot = new ArrayList<>();
        for (Map.Entry<String, Integer> e : freq.entrySet()) {
            if (e.getValue() >= 2) hot.add(e.getKey() + "=" + e.getValue());
        }
        Collections.sort(hot);
        System.out.println("出现 2 次以上: " + hot);
```

#### 第 8 段 · 原文件第 45～52 行

```java
        // 7. 坑：可变对象做 key，放进去后再改，就找不到了
        Map<List<Integer>, String> bad = new HashMap<>();
        List<Integer> key = new ArrayList<>(List.of(1));
        bad.put(key, "v");
        key.add(2);
        System.out.println("改了 key 之后: get=" + bad.get(key) + " size=" + bad.size());
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
{go=2, java=3, ts=1}
rust 出现 0 次
{bear=[A001, A003], panda=[A002]}
null
dev
prod
null true
null false
出现 2 次以上: [go=2, java=3]
改了 key 之后: get=null size=1
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
Map<String, Integer> m = new HashMap<>();
m.merge("a", 1, Integer::sum);
m.merge("a", 1, Integer::sum);
System.out.println(m.get("a"));
```

- A. 1
- B. 2
- C. null

<details><summary>答案与解析</summary>

**正确答案：B**。第一次没有 key，直接放 1；第二次已有，用 Integer::sum 合并成 2。

</details>

### 2. 看代码，猜输出

```python
Map<String, Integer> m = new HashMap<>();
int n = m.get("x");
```

- A. n = 0
- B. NullPointerException
- C. 编译错误

<details><summary>答案与解析</summary>

**正确答案：B**。get 返回 null，赋给 int 时自动拆箱抛 NPE。用 getOrDefault("x", 0)。

</details>

### 3. 看代码，猜输出

```python
Map<String, String> m = new HashMap<>();
System.out.println(m.put("k", "v1"));
System.out.println(m.put("k", "v2"));
```

- A. null 和 v1
- B. v1 和 v2
- C. null 和 null

<details><summary>答案与解析</summary>

**正确答案：A**。put 返回被覆盖的旧值，第一次没有旧值返回 null。

</details>

### 4. 先作答

Map.of("a", 1, "a", 2);

- A. {a=2}
- B. IllegalArgumentException：重复 key
- C. {a=1}

<details><summary>答案与解析</summary>

**正确答案：B**。Map.of 创建时就检查重复 key，直接抛异常，不会覆盖。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. HashMap 计数和分组的标准写法？</summary>

计数用 merge(k, 1, Integer::sum)；分组用 computeIfAbsent(k, x -&gt; new ArrayList&lt;&gt;()).add(v)。

</details>

<details><summary>2. HashMap 的 get 返回 null 说明什么？</summary>

可能没有这个 key，也可能 value 就是 null，要用 containsKey 区分。

</details>

<details><summary>3. 为什么不能用可变对象做 HashMap 的 key？</summary>

放入后修改会改变 hashCode，再 get 时定位到别的桶，找不到原来的值，还会造成内存泄漏。

</details>

## 动手任务

写 `WordTop.java`：给一段英文（自己写 30 个词左右，有重复），统计每个单词出现次数（忽略大小写），按次数从高到低打印前 3 个，次数相同按字母排序。要求用 `merge` 计数，排序可以把 `entrySet()` 放进 ArrayList 再 `sort`。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我刚学了 Java HashMap 的 merge、computeIfAbsent、getOrDefault。请给我 3 个真实后端小需求（比如按用户分组订单、统计接口调用次数），一次给一个，让我写代码，你只指出问题和更简洁的写法提示，不要直接给完整答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 16 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day015](../Day015/README.md) ｜ [总目录](../INDEX.md) ｜ [Day017 →](../Day017/README.md)
