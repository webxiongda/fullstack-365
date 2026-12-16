# Day 009 · 继承、重写与多态

> 第 2 周 · 面向对象与泛型 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2026-12-29（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：掌握继承、方法重写、super 和多态，理解"方法多态、字段不多态"

**为什么值得学**：多态是 Spring 依赖注入的基础；面试常问重载和重写的区别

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
- `node study-days/day.js 9`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 9 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 9 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 9 天：继承、重写与多态」，阶段目标：掌握继承、方法重写、super 和多态，理解"方法多态、字段不多态"。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 重载和重写的区别？
2. 什么是多态？
3. Java 支持多继承吗？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 方法签名 | 方法名 + 参数类型列表，不含返回值，编译器靠它区分方法 |
| (Circle) s 强制转换 | 告诉编译器"它其实是 Circle"，类似 TS 的 as，但运行时会检查，不对就抛异常 |
| List.of(...) | 快速创建一个不可修改的列表，类似 Object.freeze([...]) |
| String.format("%.2f", x) | 按格式生成字符串，%.2f 保留两位小数，类似 x.toFixed(2) |

#### 核心讲解

- `extends` 继承，Java 只能**单继承**。
- **重写（Override）**：子类提供父类方法的新实现，签名相同，加 `@Override` 让编译器帮你检查。
- `super.xxx()` 调用父类版本。
- **多态**：父类引用指向子类对象，`Shape s = new Circle(1);`，调用方法时执行的是**实际对象**的版本（运行时决定）。
- **字段没有多态**：字段按引用的声明类型访问。示例里 Circle 自己声明了 name，但 describe() 在 Shape 里，读到的是 Shape 的 name。实际开发中不要在子类里定义同名字段。
- `abstract` 类不能 new，abstract 方法必须由子类实现。

|  | 重载 Overload | 重写 Override |
| --- | --- | --- |
| 位置 | 同一个类 | 父子类之间 |
| 参数 | 必须不同 | 必须相同 |
| 决定时机 | 编译期 | 运行期 |

**面试这样答：**重写是子类提供和父类签名相同的方法，运行时根据实际对象类型决定调用哪个，这就是多态；重载是同类中参数不同，编译期决定。字段没有多态，按声明类型访问。Java 类只能单继承，接口可以多实现。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Shapes.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 9        # 打开这一天
node study-days/day.js 9 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Shapes.java
```

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.List;
```

#### 第 2 段 · 原文件第 3～8 行

```java
public class Shapes {
    static abstract class Shape {
        String name = "shape";
        abstract double area();
        String describe() { return name + " 面积 " + String.format("%.2f", area()); }
    }
```

#### 第 3 段 · 原文件第 10～15 行

```java
    static class Circle extends Shape {
        String name = "circle";
        private final double r;
        Circle(double r) { this.r = r; }
        @Override double area() { return Math.PI * r * r; }
    }
```

#### 第 4 段 · 原文件第 17～22 行

```java
    static class Rect extends Shape {
        private final double w, h;
        Rect(double w, double h) { this.w = w; this.h = h; }
        @Override double area() { return w * h; }
        @Override String describe() { return "矩形 → " + super.describe(); }
    }
```

#### 第 5 段 · 原文件第 24～35 行

```java
    public static void main(String[] args) {
        List<Shape> shapes = List.of(new Circle(1), new Rect(2, 3));
        for (Shape s : shapes) {
            System.out.println(s.describe());
        }
        Shape s = new Circle(2);
        Circle c = (Circle) s;
        System.out.println(s.name + " " + c.name);
        System.out.println(s instanceof Circle);
        System.out.println(s instanceof Rect);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
shape 面积 3.14
矩形 → shape 面积 6.00
shape circle
true
false
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
Shape s = new Circle(2);
s.area();
// 执行哪个 area？
```

- A. Shape 的
- B. Circle 的

<details><summary>答案与解析</summary>

**正确答案：B**。方法调用看实际对象类型，这就是多态。

</details>

### 2. 看代码，猜输出

```python
Shape s = new Circle(2);
System.out.println(s.name);
```

- A. shape
- B. circle

<details><summary>答案与解析</summary>

**正确答案：A**。字段不多态，按声明类型 Shape 访问。

</details>

### 3. 看代码，猜输出

```python
new Shape();
// Shape 是 abstract 类
```

- A. 正常
- B. 编译错误

<details><summary>答案与解析</summary>

**正确答案：B**。抽象类不能实例化。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 重载和重写的区别？</summary>

重载：同类、参数不同、编译期决定。重写：父子类、签名相同、运行期决定。

</details>

<details><summary>2. 什么是多态？</summary>

父类引用指向子类对象，调用方法时执行实际对象的实现。

</details>

<details><summary>3. Java 支持多继承吗？</summary>

类只能单继承，接口可以多实现。

</details>

## 动手任务

写 `Pay.java`：抽象类 `Payment` 有 `abstract long fee(long amountCents)`。子类 `WechatPay` 手续费 0.6%，`AliPay` 手续费 0.55% 且最低 1 分。在 main 里用 `List` 遍历，打印同一金额在两种支付方式下的手续费。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
请给我出一道 Java 多态的"猜输出"综合题（包含重写、super、字段隐藏、类型转换），难度为大厂一面水平。我先答，答完你再讲解。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 9 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day008](../Day008/README.md) ｜ [总目录](../INDEX.md) ｜ [Day010 →](../Day010/README.md)
