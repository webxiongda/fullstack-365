# Day 332 · 面试复盘（二）

> 第 48 周 · 投递与面试（一） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-11-17（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：复盘八股题的四类失分：漏前提条件、说法过时、原理链断、不联系项目；并用代码亲手验证四句“听起来对”的错误说法

**为什么值得学**：八股题答对一半等于没答，面试官最爱追问“什么情况下不成立”。很多人挂在把结论说得太满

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
- `node study-days/day.js 332`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 332 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 332 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 332 天：面试复盘（二）」，阶段目标：复盘八股题的四类失分：漏前提条件、说法过时、原理链断、不联系项目；并用代码亲手验证四句“听起来对”的错误说法。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 八股失分的四类？
2. @Transactional 常见失效原因？
3. 答八股的固定结构？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| RR / 幻读 | RR 即可重复读，MySQL 默认隔离级别；幻读是同条件再查多出别人新插的行 |
| 快照读 / 当前读 | 普通 SELECT 读历史快照；UPDATE、加锁读读最新值（见第 302 天） |
| 临键锁 | 锁住记录和它前面的间隙，别人插不进这个范围（见第 302 天） |
| 内存屏障 | CPU 层面的“栅栏”指令，禁止前后读写重排，并让写入对其他核可见 |
| happens-before | JMM 规则：A happens-before B，则 A 的写对 B 一定可见（见第 19 天） |
| REQUIRES_NEW | 事务传播方式：挂起外面的事务，新开一个独立事务，各自提交回滚 |
| 循环依赖 / exposeProxy | 循环依赖见第 37 天；开启 exposeProxy 才能用 AopContext 拿到代理 |
| 常量池 | 相同字符串字面量只存一份、大家共用，前提是 String 不可变（见第 295 天） |

先说结论：八股题失分很少是“完全不会”，大多是**结论对、前提漏了**。比如“@Transactional 能保证事务”，前提是调用走了代理。

**八股失分的四类**

| 类型 | 例子 | 怎么改 |
| --- | --- | --- |
| 漏前提条件 | “RR 解决了幻读” | 补一句“快照读不幻读，当前读靠临键锁” |
| 说法过时 | “ConcurrentHashMap 用分段锁” | 说明 JDK 8 起是 CAS + synchronized 锁桶头（数组每一格里链表 / 红黑树的第一个节点，只锁这一格） |
| 原理链断 | “volatile 保证可见性”，问为什么就答不上 | 说到内存屏障、happens-before |
| 不联系项目 | 答得像背书 | 结尾补一句“我项目里是这么用的 / 踩过这个坑” |

**复盘模板**：在项目深挖四栏的基础上，加一栏“漏了什么条件”。

```
| 问了什么 | 我怎么答的 | 漏了什么条件 | 更好的答法 | 补什么 |
| 事务什么时候失效 | 方法不是 public | 自调用、异常被吞、checked 异常 | 见下方 | 复习卡 +3 |
```

**常见失分案例和改进答法**

| 问题 | 失分答法 | 改进答法 |
| --- | --- | --- |
| @Transactional 什么时候失效 | 只说“非 public 方法” | 同类内部自调用（不走代理）、异常被 catch 吞掉、抛 checked 异常默认不回滚、多线程里另开连接 |
| HashMap 为什么线程不安全 | “会死循环” | JDK 7 扩容头插可能成环；JDK 8 改尾插，但并发 put 仍会覆盖丢数据、size 不准 |
| HashMap 的 key 有什么要求 | “重写 equals 就行” | equals 和 hashCode 一起重写，且 key 放进去后参与哈希的字段不能改 |
| finally 一定执行吗 | “一定执行” | JVM 退出、线程被杀时不执行；finally 里 return 会覆盖 try 的返回值，还会吞异常 |
| Arrays.asList | “就是一个 ArrayList” | 返回的是 Arrays 内部类，长度固定，add / remove 抛 UnsupportedOperationException |
| String 为什么不可变 | “因为 final” | 类 final 防继承，内部数组 private 且不暴露；好处是常量池复用、线程安全、hash 可缓存 |

**今天的代码**用 JDK 动态代理模拟 Spring AOP：外部调用 `proxy.place()` 会开事务，但 `place()` 里面直接调用 `this.save()`，这次调用没经过代理，所以 save 上的事务配置不会生效。真实 Spring 的修复方法：

```
// 1. 拆到另一个 Bean 里调用（推荐）
@Service class OrderTxService { @Transactional(propagation = REQUIRES_NEW) void save() {} }
// 2. 注入自己（需要处理循环依赖），或用 AopContext.currentProxy()（需开启 exposeProxy）
```

前端类比：像 Vue 3 的响应式，必须通过 Proxy 对象访问才会触发依赖收集，拿原始对象改值就不会更新视图。

**答八股的固定结构**：结论 → 原理 → 边界条件 / 版本差异 → 项目里的用法。四步走完一般 60～90 秒。

**面试这样答：**（“@Transactional 什么时候会失效”）“本质是事务靠 AOP 代理实现，没经过代理或者代理拿不到异常就会失效。常见的有四种：同一个类里方法自调用，走的是 this 不是代理；方法里 catch 住异常没抛出去；抛的是 checked 异常，默认只回滚 RuntimeException 和 Error，要配 rollbackFor；在新线程里操作数据库，用的不是同一个连接。我项目里碰到过自调用的情况，最后把需要独立事务的方法拆到了另一个 Service。”

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `BaguTraps.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 332        # 打开这一天
node study-days/day.js 332 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java BaguTraps.java
```

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.lang.reflect.*;
import java.util.*;
```

#### 第 2 段 · 原文件第 4～6 行

```java
// 八股失分点：四句"听起来对"的说法，用代码逐个验证
public class BaguTraps {
    interface OrderService { void place(); void save(); }
```

#### 第 3 段 · 原文件第 8～11 行

```java
    static class OrderServiceImpl implements OrderService {
        public void place() { System.out.println("  place 执行"); save(); } // 内部直接调用 this.save()
        public void save() { System.out.println("  save 执行"); }
    }
```

#### 第 4 段 · 原文件第 13～15 行

```java
    static class Key { int id; Key(int id) { this.id = id; }
        @Override public boolean equals(Object o) { return o instanceof Key k && k.id == id; }
        @Override public int hashCode() { return id; } }
```

#### 第 5 段 · 原文件第 17～18 行

```java
    @SuppressWarnings("finally")
    static int tryFinally() { try { return 1; } finally { return 2; } }
```

#### 第 6 段 · 原文件第 20～33 行

```java
    public static void main(String[] args) {
        // 说法 1："@Transactional 加在方法上就一定生效" → 用 JDK 动态代理模拟 Spring AOP
        OrderService target = new OrderServiceImpl();
        OrderService proxy = (OrderService) Proxy.newProxyInstance(
                OrderService.class.getClassLoader(), new Class<?>[]{OrderService.class},
                (p, m, a) -> {
                    System.out.println("  [代理] 开启事务 → " + m.getName());
                    Object r = m.invoke(target, a);
                    System.out.println("  [代理] 提交事务 → " + m.getName());
                    return r;
                });
        System.out.println("1. 外部调用 proxy.place()：");
        proxy.place();
        System.out.println("   save 没经过代理，它自己的事务注解不生效");
```

#### 第 7 段 · 原文件第 35～40 行

```java
        // 说法 2："HashMap 的 key 随便用对象" → key 放进去后改了字段，就再也取不出来
        Map<Key, String> map = new HashMap<>();
        Key k = new Key(1);
        map.put(k, "订单A");
        k.id = 2;
        System.out.println("2. 改 key 后 get：" + map.get(k) + "，size=" + map.size());
```

#### 第 8 段 · 原文件第 42～46 行

```java
        // 说法 3："Arrays.asList 返回的就是 ArrayList"
        List<String> list = Arrays.asList("a", "b");
        try { list.add("c"); } catch (UnsupportedOperationException e) {
            System.out.println("3. Arrays.asList 不能 add：" + e.getClass().getSimpleName());
        }
```

#### 第 9 段 · 原文件第 48～51 行

```java
        // 说法 4："finally 只是用来释放资源，不影响返回值"
        System.out.println("4. try 里 return 1，finally 里 return 2，结果：" + tryFinally());
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
1. 外部调用 proxy.place()：
  [代理] 开启事务 → place
  place 执行
  save 执行
  [代理] 提交事务 → place
   save 没经过代理，它自己的事务注解不生效
2. 改 key 后 get：null，size=1
3. Arrays.asList 不能 add：UnsupportedOperationException
4. try 里 return 1，finally 里 return 2，结果：2
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
@Service class A {
  public void f() { g(); }
  @Transactional public void g() { ... }
}
// 外部调用 a.f()，g 的事务生效吗？
```

- A. 生效
- B. 不生效，内部调用走的是 this，没经过代理
- C. 只有异常时生效

<details><summary>答案与解析</summary>

**正确答案：B**。事务由代理对象开启，this.g() 绕过了代理。

</details>

### 2. 看代码，猜输出

```python
Map<Key,String> m = new HashMap<>();
m.put(k, "v");
k.id = 2; // id 参与 hashCode
System.out.println(m.get(k));
```

- A. v
- B. null
- C. 抛异常

<details><summary>答案与解析</summary>

**正确答案：B**。按新的 hashCode 去找桶，找不到原来那个节点，数据还在但取不出来，相当于内存泄漏。

</details>

### 3. 先作答

面试官问“ConcurrentHashMap 怎么保证线程安全”，你答“分段锁 Segment”。主要问题是？

- A. 完全正确
- B. 说的是 JDK 7 的实现，JDK 8 起是 CAS + synchronized 锁桶头节点
- C. ConcurrentHashMap 不是线程安全的

<details><summary>答案与解析</summary>

**正确答案：B**。说法过时是八股失分的常见类型，回答时要带上版本。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 八股失分的四类？</summary>

漏前提条件、说法过时、原理链断、不联系项目。

</details>

<details><summary>2. @Transactional 常见失效原因？</summary>

自调用不走代理、异常被吞、checked 异常默认不回滚、跨线程用了不同连接、非 public 方法。

</details>

<details><summary>3. 答八股的固定结构？</summary>

结论 → 原理 → 边界条件或版本差异 → 项目里的用法。

</details>

## 动手任务

① 翻出最近面试或模拟面试里答得不满意的 5 道八股，按五栏模板复盘，重点写“漏了什么条件”。② 运行 `BaguTraps.java`，再加第 5 个陷阱：`Integer a = 128, b = 128; a == b`，先写下你的预测再运行。③ 把 5 道题的“更好的答法”加入复习卡；真实面试里被问倒的，到“求职”页那场面试下记录并加入复习卡。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是阿里的 Java 面试官，专门考“前提条件”。请依次问我 5 道 Java / Spring 八股题，每题我答完后，你只追问一句“什么情况下这个结论不成立？”。等我回答后，指出我漏掉的条件和说法过时的地方，不要直接给完整答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 332 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day331](../Day331/README.md) ｜ [总目录](../INDEX.md) ｜ [Day333 →](../Day333/README.md)
