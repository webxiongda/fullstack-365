# Day 012 · Object 契约：equals / hashCode / toString

> 第 2 周 · 面向对象与泛型 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-01-01（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会正确重写 equals / hashCode / toString，说清"为什么必须一起重写"

**为什么值得学**：对象放进 HashMap / HashSet 的行为全靠这两个方法；"重写 equals 为什么要重写 hashCode"是 Java 面试前 10 的高频题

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
- `node study-days/day.js 12`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 12 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 12 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 12 天：Object 契约：equals / hashCode / toString」，阶段目标：会正确重写 equals / hashCode / toString，说清"为什么必须一起重写"。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 为什么重写 equals 必须重写 hashCode？
2. equals 和 hashCode 的约定？
3. Object 默认的 toString 输出什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 桶 bucket | HashMap 内部数组的一个格子；用 hashCode 算出下标决定放哪格，同格元素串成链表 |
| 哈希冲突 | 不同对象算出同一个桶，正常现象，桶里再用 equals 逐个比 |
| getClass() | 返回对象运行时的真实类，类似 obj.constructor |
| Lombok | 编译期自动生成 getter、equals 等样板代码的注解库 |

**结论**：equals 判断"内容是否相等"，hashCode 决定"放进哪个桶"。两个相等的对象必须有相同的 hashCode，否则 HashMap / HashSet 会找错桶。

**1. Object 是所有类的祖先**，每个对象都有这些方法：

| 方法 | 默认行为 | 是否常重写 |
| --- | --- | --- |
| `equals(Object)` | 就是 `==`，比地址 | 值对象要重写 |
| `hashCode()` | 根据对象身份生成，每个对象一般不同 | 和 equals 一起重写 |
| `toString()` | `类名@十六进制哈希` | 为了日志好看，常重写 |
| `getClass()` | 返回运行时类型 | final，不能重写 |
| `wait / notify` | 线程协作（第 10 周讲） | final |
| `clone / finalize` | 浅拷贝 / 回收前回调 | 基本不用，finalize 已废弃 |

**2. equals 的约定**（违反了集合类就会出怪 bug）

- 自反：`x.equals(x)` 为 true；对称：x 等于 y，则 y 等于 x；传递：x=y、y=z，则 x=z。
- 一致：对象没变，多次调用结果不变；非空：`x.equals(null)` 必须返回 false，不能抛异常。

**3. hashCode 的约定**

- equals 为 true 的两个对象，hashCode **必须相同**。
- hashCode 相同，equals 不一定为 true（这叫哈希冲突，正常现象）。

**4. 为什么必须一起重写**：HashMap 查找分两步，**先用 hashCode 定位桶，再在桶里用 equals 逐个比**。只重写 equals 时，两个"相等"的对象 hashCode 不同，落到不同的桶，第二步根本走不到。示例里 `half.contains(new HalfUser(1))` 返回 false 就是这个原因。

**5. 标准写法**

```
@Override public boolean equals(Object o) {
    if (this == o) return true;
    if (o == null || getClass() != o.getClass()) return false;
    User u = (User) o;
    return id == u.id && Objects.equals(name, u.name);
}
@Override public int hashCode() { return Objects.hash(id, name); }
```

- equals 和 hashCode **用同一组字段**。
- `getClass() !=` 比 `instanceof` 更严格，能避免父子类之间的对称性问题：instanceof 对子类也返回 true，于是 `父.equals(子)` 可能为 true，而子类重写的 equals 要求对方也是子类，`子.equals(父)` 为 false，违反"对称"。类是 final 或 record 时没有子类，用 instanceof 也没问题。
- 实际项目里交给 IDE 生成、用 record，或 Lombok 的 `@EqualsAndHashCode` / `@Data`。

**6. 两个线上坑**

- **可变字段当 key**：对象放进 HashSet 后又改了参与 hashCode 的字段，再也 `contains` 不到，也 remove 不掉，相当于内存泄漏。做 key 的对象最好不可变（第 19 天）。
- **toString 打印敏感信息**：密码、手机号、Token 进了日志。toString 里要脱敏或排除。

**前端类比**：JS 的 Map / Set 只按引用判断 key，没有 equals 协议，所以 `new Set([{id:1},{id:1}]).size` 是 2；想按内容比要自己转成字符串 key 或用 lodash 的 isEqual。Java 把"按内容比较"做成了语言约定。

**面试这样答：**Object 默认的 equals 就是 == 比地址。重写 equals 必须同时重写 hashCode，因为约定要求 equals 相等的对象 hashCode 必须相同。HashMap 先按 hashCode 找桶、再用 equals 比较，只重写 equals 会让相等的对象落进不同的桶，导致 get / contains 找不到、Set 去重失效。写法上两者用同一组字段，用 Objects.equals 和 Objects.hash，做 key 的对象最好不可变。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `ObjectDemo.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 12        # 打开这一天
node study-days/day.js 12 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java ObjectDemo.java
```

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～8 行

```java
public class ObjectDemo {
    // ① 什么都不重写：equals 比地址，toString 是"类名@哈希"
    static class RawUser {
        final long id; final String name;
        RawUser(long id, String name) { this.id = id; this.name = name; }
    }
```

#### 第 3 段 · 原文件第 10～17 行

```java
    // ② 只重写 equals，忘了 hashCode：HashSet / HashMap 会出错
    static class HalfUser {
        final long id;
        HalfUser(long id) { this.id = id; }
        @Override public boolean equals(Object o) {
            return o instanceof HalfUser h && h.id == id;
        }
    }
```

#### 第 4 段 · 原文件第 19～31 行

```java
    // ③ 正确写法：equals + hashCode + toString 一起重写，用同一组字段
    static class User {
        final long id; final String name;
        User(long id, String name) { this.id = id; this.name = name; }
        @Override public boolean equals(Object o) {
            if (this == o) return true;                       // 同一个对象，直接相等
            if (o == null || getClass() != o.getClass()) return false;
            User u = (User) o;
            return id == u.id && Objects.equals(name, u.name); // name 可能为 null，用 Objects.equals
        }
        @Override public int hashCode() { return Objects.hash(id, name); }
        @Override public String toString() { return "User{id=" + id + ", name=" + name + "}"; }
    }
```

#### 第 5 段 · 原文件第 33～37 行

```java
    public static void main(String[] args) {
        RawUser r1 = new RawUser(1, "Bear"), r2 = new RawUser(1, "Bear");
        String s = r1.toString();
        System.out.println(s.substring(0, s.indexOf('@')) + "@...");  // 哈希值每次不同，只打印前缀
        System.out.println(r1.equals(r2));
```

#### 第 6 段 · 原文件第 39～41 行

```java
        Set<HalfUser> half = new HashSet<>(List.of(new HalfUser(1)));
        System.out.println(new HalfUser(1).equals(new HalfUser(1)));
        System.out.println(half.contains(new HalfUser(1)));          // hashCode 不同，找错了桶
```

#### 第 7 段 · 原文件第 43～47 行

```java
        User u1 = new User(1, "Bear"), u2 = new User(1, "Bear");
        System.out.println(u1.equals(u2) + " " + (u1.hashCode() == u2.hashCode()));
        Set<User> set = new HashSet<>(List.of(u1));
        set.add(u2);
        System.out.println(set.size() + " " + set);
```

#### 第 8 段 · 原文件第 49～54 行

```java
        Map<User, String> roles = new HashMap<>();
        roles.put(u1, "admin");
        System.out.println(roles.get(new User(1, "Bear")));
        System.out.println(u1.equals(null) + " " + Objects.equals(null, null));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
ObjectDemo$RawUser@...
false
true
false
true true
1 [User{id=1, name=Bear}]
admin
false true
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
class P { int x; P(int x){this.x=x;} }   // 没重写任何方法
System.out.println(new P(1).equals(new P(1)));
```

- A. true
- B. false

<details><summary>答案与解析</summary>

**正确答案：B**。没重写时 equals 就是 ==，两个 new 出来的对象地址不同。

</details>

### 2. 先作答

两个对象 hashCode 相同，equals 一定为 true 吗？

- A. 一定
- B. 不一定，可能是哈希冲突

<details><summary>答案与解析</summary>

**正确答案：B**。约定只要求"equals 相等 → hashCode 相等"，反过来不成立。

</details>

### 3. 看代码，猜输出

```python
// 这里的 User 是可变版本：name 没有 final，可以修改
// User 正确重写了 equals/hashCode，字段 name 参与计算
// 下面通常输出什么？
Set<User> set = new HashSet<>();
User u = new User(1, "Bear");
set.add(u);
u.name = "Panda";
System.out.println(set.contains(u));
```

- A. true
- B. false

<details><summary>答案与解析</summary>

**正确答案：B**。改了参与 hashCode 的字段，hashCode 变了，去新桶里找不到原来那个元素。只有新旧 hashCode 碰巧完全相同时才可能找到，概率极低，所以说"通常"是 false。

</details>

### 4. 先作答

x.equals(null) 按约定应该怎样？

- A. 返回 false
- B. 抛出 NullPointerException
- C. 返回 true

<details><summary>答案与解析</summary>

**正确答案：A**。非空性约定：任何非 null 的 x，x.equals(null) 都返回 false。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么重写 equals 必须重写 hashCode？</summary>

HashMap 先用 hashCode 找桶再用 equals 比；只重写 equals，相等对象落进不同桶，查找和去重都失效。

</details>

<details><summary>2. equals 和 hashCode 的约定？</summary>

equals 相等则 hashCode 必须相等；hashCode 相等 equals 不一定相等。

</details>

<details><summary>3. Object 默认的 toString 输出什么？</summary>

类名@十六进制哈希码，没有业务含义，所以一般重写。

</details>

## 动手任务

写 `Sku.java`：类 `Sku` 有 `String code` 和 `String color`，规定 code 和 color 都相同才算同一个商品。① 先只重写 equals，放进 `HashSet` 两个内容相同的对象，打印 size；② 再补上 hashCode，重新打印；③ 重写 toString，输出 `Sku{code=..., color=...}`。交付：代码 + 两次 size 的输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 equals 和 hashCode。请用追问的方式考我：先问我"HashMap 的 get 是怎么找到元素的"，再根据我的回答一步步追问到"为什么必须一起重写"和"可变对象做 key 的问题"。每次只问一个问题，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 12 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day011](../Day011/README.md) ｜ [总目录](../INDEX.md) ｜ [Day013 →](../Day013/README.md)
