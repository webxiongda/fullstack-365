# Day 004 · 控制流、数组与方法值传递

> 第 1 周 · Java 语法速通（对照 TS） ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2026-12-24（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：理解包装类、自动装箱 / 拆箱，避开 Integer 缓存和拆箱 NPE 两个坑

**为什么值得学**：集合里只能放包装类；Long 类型 ID 用 == 比较、Map.get 拆箱 NPE 都是真实线上 bug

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
