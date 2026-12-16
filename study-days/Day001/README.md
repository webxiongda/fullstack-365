# Day 001 · JDK / JVM 与第一个 Java 程序

> 第 1 周 · Java 语法速通（对照 TS） ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2026-12-21（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：装好环境，理解 .java → .class → JVM 的流程，跑通第一个程序

**为什么值得学**：面试必问 JDK / JRE / JVM 区别；后面所有 Spring 项目都从 main 方法启动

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
- `node study-days/day.js 1`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 1 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 1 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 1 天：JDK / JVM 与第一个 Java 程序」，阶段目标：装好环境，理解 .java → .class → JVM 的流程，跑通第一个程序。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. JDK、JRE、JVM 的区别？
2. Java 为什么"一次编写，到处运行"？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| class 类 | 代码的组织单位，Java 所有代码都写在类里，类似 TS 的 class |
| public | 公开，谁都能访问；第 8 天细讲访问修饰符 |
| new | 按类创建一个对象，和 JS 的 new 一样；第 8 天细讲 |
| String[] args | 命令行参数组成的字符串数组，类似 process.argv.slice(2) |
| System.out.println | 打印一行并换行，相当于 console.log |

#### 核心讲解

Java 程序要先**编译**再运行，这一点和 JS 不同：

```
Hello.java  --javac-->  Hello.class（字节码）  --JVM-->  运行
```

**两条命令**：`javac Hello.java` 编译出 `Hello.class`；`java Hello` 运行。**java 命令只写类名，不带 .class 后缀**，写成 `java Hello.class` 会被当成类名 "Hello.class" 去找，报"找不到或无法加载主类"。Java 11 起也能 `java Hello.java` 一步编译并运行单个源文件。

| 名词 | 是什么 | 前端类比 |
| --- | --- | --- |
| JVM | 执行字节码的虚拟机 | V8 |
| JRE | JVM + 标准库 | Node 运行时 |
| JDK | JRE + javac 编译器 + 工具 | Node + tsc + CLI |

- 所有代码都写在**类**里，没有顶层函数。函数叫**方法**。
- `public class` 的类名必须和文件名一样。
- `main` 是入口，`static` 表示不需要 new 就能调用。
- 类型错误在编译期暴露，相当于强制开启 strict 的 TypeScript，而且没有 any。

**面试这样答：**JVM 是执行字节码的虚拟机；JRE 是 JVM 加标准库，能运行程序；JDK 是 JRE 加 javac 等开发工具，能开发程序。Java 先编译成平台无关的字节码，再由各平台的 JVM 执行，所以能"一次编译，到处运行"。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Hello.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 1        # 打开这一天
node study-days/day.js 1 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Hello.java
```

### 分段参考（共 1 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～5 行

```java
public class Hello {
    public static void main(String[] args) {
        System.out.println("Hello Java, 参数个数 " + args.length);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
Hello Java, 参数个数 3
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
// 文件名是 Main.java
public class Hello { ... }
```

- A. 正常运行
- B. 编译错误
- C. 运行时报错

<details><summary>答案与解析</summary>

**正确答案：B**。public 类名必须和文件名一致，否则编译失败。

</details>

### 2. 先作答

java Hello.class

- A. 正常运行
- B. 找不到或无法加载主类

<details><summary>答案与解析</summary>

**正确答案：B**。运行字节码时只写类名，不带 .class 后缀。

</details>

### 3. 先作答

javac Hello.java 之后，目录里会多出什么文件？

- A. Hello.js
- B. Hello.class
- C. Hello.exe

<details><summary>答案与解析</summary>

**正确答案：B**。javac 把源码编译成字节码文件 .class，交给 JVM 执行。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. JDK、JRE、JVM 的区别？</summary>

JVM 执行字节码；JRE = JVM + 标准库；JDK = JRE + javac 等开发工具。

</details>

<details><summary>2. Java 为什么"一次编写，到处运行"？</summary>

源码编译成平台无关的字节码，各平台有自己的 JVM 去执行。

</details>

## 动手任务

在 `~/java-365/day01/` 写一个 `Me.java`，打印你的名字、工作年限、目标公司。分别用 `javac + java` 和 `java Me.java` 两种方式运行，执行 `ls` 看看多出来的 .class 文件。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我是高级前端，今天学了 JDK/JRE/JVM。请你扮演面试官，问我 3 个相关问题，一次只问一个，等我回答后再点评，不要提前给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 1 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← 总目录](../INDEX.md) ｜ [总目录](../INDEX.md) ｜ [Day002 →](../Day002/README.md)
