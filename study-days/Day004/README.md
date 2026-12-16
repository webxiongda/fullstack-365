# Day 004 · 控制流、数组与方法值传递

> 第 1 周 · Java 语法速通（对照 TS） ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2026-12-24（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：理解包装类、自动装箱 / 拆箱，避开 Integer 缓存和拆箱 NPE 两个坑

**为什么值得学**：集合里只能放包装类；Long 类型 ID 用 == 比较、Map.get 拆箱 NPE 都是真实线上 bug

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
- `node study-days/day.js 4`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 4 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 4 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 4 天：控制流、数组与方法值传递」，阶段目标：理解包装类、自动装箱 / 拆箱，避开 Integer 缓存和拆箱 NPE 两个坑。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. int 和 Integer 的区别？
2. Integer a=128, b=128; a==b？
3. 自动拆箱有什么坑？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| import java.util.* | 导入 java.util 包下所有类，类似 import * from，java.lang 包不用导 |
| List`<Integer>` | 尖括号是泛型，表示"装 Integer 的列表"，同 TS 的 Array`<number>` |
| ArrayList | 可变长数组，最接近 JS 的数组；第 15 天细讲 |
| Map / HashMap | 键值对容器，Map 是接口，HashMap 是实现，类似 JS 的 Map |
| try / catch | 捕获异常，和 JS 的 try/catch 一样；第 22 天细讲 |

#### 核心讲解

每个基本类型都有对应的包装类：`int→Integer`、`long→Long`、`double→Double`、`boolean→Boolean`、`char→Character`。

- **自动装箱**：`Integer x = 5;` 实际是 `Integer.valueOf(5)`。
- **自动拆箱**：`int y = x;` 实际是 `x.intValue()`，x 为 null 时抛 NPE。
- **缓存**：Integer / Long 对 -128～127 缓存，范围内 == 为 true，超出为 false。
- `Long.equals(Integer)` 为 false：类型不同，equals 直接返回 false。注意 `1000` 不带 L 是 int 字面量，传给 equals 时被装箱成 **Integer**，所以 `id.equals(1000)` 也是 false，要写 `id.equals(1000L)`。
- `list.remove(1)` 按下标删；`list.remove(Integer.valueOf(1))` 按值删。原因：List 有 `remove(int index)` 和 `remove(Object o)` 两个重载，传 int 能精确匹配 remove(int)，编译器不会去装箱。

结论：**包装类比较一律用 equals**；从 Map 取数用 `getOrDefault`。

**面试这样答：**int 是基本类型，默认 0；Integer 是包装类，默认 null，能放进集合。自动装箱调用 valueOf，Integer 缓存了 -128～127，所以包装类比较必须用 equals。自动拆箱时如果是 null 会抛 NullPointerException，常见于 Map.get 和数据库可空字段。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Boxing.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 4        # 打开这一天
node study-days/day.js 4 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Boxing.java
```

### 分段参考（共 4 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～10 行

```java
public class Boxing {
    public static void main(String[] args) {
        Long a = 127L, b = 127L;
        Long c = 1000L, d = 1000L;
        System.out.println(a == b);
        System.out.println(c == d);
        System.out.println(c.equals(d));
        System.out.println(c.equals(1000));
```

#### 第 3 段 · 原文件第 12～16 行

```java
        List<Integer> list = new ArrayList<>(List.of(10, 20, 30));
        list.remove(1);
        System.out.println(list);
        list.remove(Integer.valueOf(10));
        System.out.println(list);
```

#### 第 4 段 · 原文件第 18～27 行

```java
        Map<String, Integer> stock = new HashMap<>();
        try {
            int n = stock.get("apple");
        } catch (NullPointerException e) {
            System.out.println("NPE: 拆箱 null");
        }
        int safe = stock.getOrDefault("apple", 0);
        System.out.println(safe);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
true
false
true
false
[10, 30]
[30]
NPE: 拆箱 null
0
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
Integer x = 128, y = 128;
System.out.println(x == y);
```

- A. true
- B. false

<details><summary>答案与解析</summary>

**正确答案：B**。超出 -128～127 缓存范围，是两个不同对象。

</details>

### 2. 看代码，猜输出

```python
Integer v = null;
int w = v;
```

- A. w = 0
- B. w = null
- C. NullPointerException

<details><summary>答案与解析</summary>

**正确答案：C**。拆箱会调用 v.intValue()。

</details>

### 3. 看代码，猜输出

```python
Long id = 1000L;
System.out.println(id.equals(1000));
```

- A. true
- B. false

<details><summary>答案与解析</summary>

**正确答案：B**。1000 被装箱成 Integer，Long.equals 类型不同直接返回 false。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. int 和 Integer 的区别？</summary>

int 是基本类型，默认 0，不能为 null；Integer 是对象，默认 null，能放进集合。

</details>

<details><summary>2. Integer a=128, b=128; a==b？</summary>

false。缓存范围只有 -128～127。

</details>

<details><summary>3. 自动拆箱有什么坑？</summary>

包装类为 null 时拆箱抛 NPE，常见于 Map.get、数据库可空字段。

</details>

## 动手任务

写 `Stock.java`：用 `Map` 存库存，实现 `static int take(Map m, String sku, int n)`，库存不足或商品不存在时返回 -1，成功返回剩余库存。不允许出现 NPE。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我写了一段 Java 代码，请只指出可能的 bug 位置和原因，不要直接给修复后的代码：
（把你的 Stock.java 粘贴在这里）
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 4 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day003](../Day003/README.md) ｜ [总目录](../INDEX.md) ｜ [Day005 →](../Day005/README.md)
