# Day 010 · 接口、抽象类与组合优先

> 第 2 周 · 面向对象与泛型 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2026-12-30（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：掌握接口、默认方法、抽象类与接口的选择，学会用 record 写 DTO

**为什么值得学**：Spring 里大量"面向接口编程"；record 是现代 Java 写 DTO 的标准方式

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 抽象类和接口的区别？什么时候用哪个？
2. record 自动生成了什么？
3. 什么是面向接口编程？好处？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| u -> send(u, msg) | lambda 表达式，等于 JS 的箭头函数 u => send(u, msg)；第 24 天细讲 |
| DTO | Data Transfer Object，只装数据、在层与层之间传递的对象，类似接口返回的 TS 类型 |
| 依赖注入 | 对象需要的依赖由外部传进来而不是自己 new，类似 React 用 props / Context 传服务 |
| 紧凑构造器 | record 里不写参数列表的构造器 UserDTO { ... }，只放校验，字段赋值自动完成 |
| HashSet | 不重复元素的集合，类似 JS 的 Set，但靠 equals / hashCode 判断重复 |
| hashCode | 见第 3 天；第 12 天细讲 |

#### 核心讲解

- **接口**定义"能做什么"，类用 `implements` 实现，可以实现多个接口。
- 接口里的方法默认是 public abstract；Java 8 起可以有 `default` 方法（带默认实现）。实现类重写时**必须写 public**：重写不能降低访问权限，不写就是包级访问，比 public 窄，编译报错。
- **面向接口编程**：变量声明为接口类型 `Notifier n = new SmsNotifier();`，以后换成邮件实现，调用方代码不用改。Spring 的依赖注入就建立在这上面。
- **record**（Java 16+）：不可变数据类，每个组件编译成一个 **private final 字段**，并自动生成构造器、访问方法 `name()`、equals、hashCode、toString（格式是 `类名[字段=值, ...]`，如 `UserDTO[id=1, name=Bear]`）。相当于 TS 里 readonly 的 interface + 值相等。读值用 `p.x()`，不能给 `p.x` 赋值。
- record 可以写**紧凑构造器**做参数校验。

|  | 抽象类 | 接口 |
| --- | --- | --- |
| 继承数量 | 单继承 | 多实现 |
| 字段 | 可以有普通字段 | 只能有常量 |
| 表达 | "是什么"（is-a），共享代码 | "能做什么"（can-do），定义能力 |

**面试这样答：**抽象类表达"是什么"，可以有状态和公共代码，只能单继承；接口表达"能做什么"，可以多实现，Java 8 以后能有 default 方法。我一般优先面向接口编程，方便替换实现和写测试。record 是不可变数据类，自动生成构造器、访问方法、equals、hashCode 和 toString，适合写 DTO。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Notify.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 10        # 打开这一天
node study-days/day.js 10 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Notify.java
```

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～9 行

```java
public class Notify {
    interface Notifier {
        void send(String to, String msg);
        default void sendAll(List<String> users, String msg) {
            users.forEach(u -> send(u, msg));
        }
    }
```

#### 第 3 段 · 原文件第 11～13 行

```java
    static class SmsNotifier implements Notifier {
        public void send(String to, String msg) { System.out.println("[短信] " + to + ": " + msg); }
    }
```

#### 第 4 段 · 原文件第 15～17 行

```java
    static class EmailNotifier implements Notifier {
        public void send(String to, String msg) { System.out.println("[邮件] " + to + ": " + msg); }
    }
```

#### 第 5 段 · 原文件第 19～23 行

```java
    record UserDTO(Long id, String name) {
        UserDTO {
            if (name == null || name.isBlank()) throw new IllegalArgumentException("name 不能为空");
        }
    }
```

#### 第 6 段 · 原文件第 25～29 行

```java
    public static void main(String[] args) {
        Notifier n = new SmsNotifier();
        n.sendAll(List.of("bear", "panda"), "上线了");
        n = new EmailNotifier();
        n.send("boss", "日报");
```

#### 第 7 段 · 原文件第 31～44 行

```java
        UserDTO u1 = new UserDTO(1L, "Bear");
        UserDTO u2 = new UserDTO(1L, "Bear");
        System.out.println(u1);
        System.out.println(u1.equals(u2) + " " + (u1 == u2));
        System.out.println(u1.name());
        Set<UserDTO> set = new HashSet<>(List.of(u1, u2));
        System.out.println(set.size());
        try {
            new UserDTO(2L, " ");
        } catch (IllegalArgumentException e) {
            System.out.println(e.getMessage());
        }
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
[短信] bear: 上线了
[短信] panda: 上线了
[邮件] boss: 日报
UserDTO[id=1, name=Bear]
true false
Bear
1
name 不能为空
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
record P(int x) {}
System.out.println(new P(1).equals(new P(1)));
```

- A. true
- B. false

<details><summary>答案与解析</summary>

**正确答案：A**。record 自动按字段生成 equals。

</details>

### 2. 看代码，猜输出

```python
// record 的组件 x 编译后是 private final 字段
record P(int x) {}
new P(1).x = 2;
```

- A. 正常
- B. 编译错误

<details><summary>答案与解析</summary>

**正确答案：B**。x 是 final，创建后不能再赋值（在 record 外部的类里还会因为 private 访问不到），编译直接报错。要"改值"只能 new 一个新的 P。

</details>

### 3. 先作答

一个类能同时 implements 两个接口吗？

- A. 能
- B. 不能

<details><summary>答案与解析</summary>

**正确答案：A**。接口可以多实现，类只能单继承。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 抽象类和接口的区别？什么时候用哪个？</summary>

抽象类单继承、可有状态，表达 is-a、复用代码；接口多实现、只有常量，表达能力。优先用接口。

</details>

<details><summary>2. record 自动生成了什么？</summary>

全参构造器、访问方法 x()、equals、hashCode、toString；字段 private final。

</details>

<details><summary>3. 什么是面向接口编程？好处？</summary>

依赖接口而不是具体实现，换实现时调用方不用改，方便测试和扩展。

</details>

## 动手任务

写 `Order.java`：定义 `interface DiscountRule { long apply(long cents); }`，实现"满 100 减 10"和"打 9 折"两个规则；用 `record OrderItem(String sku, long priceCents, int qty)` 表示商品。计算一个订单依次应用两个规则后的金额。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我刚学完 Java 接口和 record。请给我一个真实后端业务场景（比如消息通知、支付渠道），让我设计接口和实现类，我写完后你帮我 review 设计是否合理，不要先给参考答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 10 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day009](../Day009/README.md) ｜ [总目录](../INDEX.md) ｜ [Day011 →](../Day011/README.md)
