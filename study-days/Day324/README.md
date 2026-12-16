# Day 324 · 场景题：线上故障

> 第 47 周 · 面试冲刺（二） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-11-09（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：用"止血 → 定位 → 根因 → 复盘"四步答线上故障题，能说出 CPU 100%、OOM、接口变慢的排查命令

**为什么值得学**：线上故障题能直接看出你有没有真正维护过系统；先止血再定位是面试官最在意的意识，一上来就说"看日志"会扣分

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
- `node study-days/day.js 324`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 324 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 324 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 324 天：场景题：线上故障」，阶段目标：用"止血 → 定位 → 根因 → 复盘"四步答线上故障题，能说出 CPU 100%、OOM、接口变慢的排查命令。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 线上故障处理四步？
2. CPU 100% 怎么定位到代码？
3. 频繁 Full GC 怎么查？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 老年代 / Full GC | 存活久的对象放老年代；Full GC 回收整个堆，停顿最长 |
| MAT | 分析堆快照的工具，找出谁占内存最多 |
| Arthas | 阿里开源的线上诊断工具，不重启就能看线程、方法耗时 |
| RT | Response Time，接口响应时间 |
| lag | 消费组落后的消息条数 = 最新位点 - 已消费位点 |
| top -H 的 PID 列 | 加 -H 后这一列显示的是线程 ID，就是代码里的 tid |

**先说结论**：线上出故障，**第一件事是恢复服务，不是找原因**。回滚、摘流量、扩容、降级都比定位快，留好现场再慢慢查。

**四步框架**：① 止血（回滚最近发布、摘掉异常节点、开降级开关）→ ② 定位（看监控确定时间点和范围，再用命令看现场）→ ③ 根因（找到代码或配置的具体原因，能复现）→ ④ 复盘（补监控告警、加测试、改规范，写故障报告）。

**常见故障速查**

| 现象 | 先看什么 | 常用命令 / 工具 | 常见根因 |
| --- | --- | --- | --- |
| CPU 100% | 哪个线程最忙 | `top -Hp pid` → `printf '%x'` → `jstack`；Arthas `thread -n 3` | 死循环、正则回溯、频繁 GC |
| 内存涨、频繁 Full GC | GC 频率和老年代占用 | `jstat -gcutil pid 1000`、`jmap -dump` + MAT | 本地缓存无上限、一次查全表、ThreadLocal 没清 |
| 接口 RT 飙升 | 慢在哪一段 | 链路追踪、慢 SQL 日志、连接池监控 | 缺索引、连接池打满、下游超时没设、锁等待 |
| Redis 变慢 | 大 key / 热 key | `redis-cli --bigkeys`、`SLOWLOG GET` | 一个 key 存了几 MB、KEYS 命令 |
| MQ 堆积 | 消费速度和报错 | 消费组 lag 监控 | 消费者报错重试、单条处理太慢 |

**连环追问链**（起点："线上某接口突然超时，CPU 100%，你怎么处理"）

| 层 | 追问 | 答题要点 |
| --- | --- | --- |
| 1 | 第一步做什么？ | 看是否刚发布过，是就先回滚；否则把异常节点摘出负载均衡，保留现场给排查 |
| 2 | 怎么找到问题代码？ | top -Hp 找最忙线程 ID，转十六进制，在 jstack 里按 nid 找到线程栈，从上往下找第一行业务代码 |
| 3 | 栈顶是 GC 线程怎么办？ | 说明是内存问题导致频繁 GC，转去看 jstat 和堆 dump，找占内存最多的对象 |
| 4 | 找到是正则回溯，怎么修？ | 改写正则去掉嵌套量词，输入先做长度校验；Java 9+ 正则仍可能回溯，关键入口要加超时或用简单字符串判断 |
| 5 | 怎么防止再发生？ | CPU 和 RT 告警阈值、发布灰度、正则和 SQL 的代码规范检查、写故障复盘并全组分享 |

前端类比：页面白屏时先回滚 CDN 上的版本，再用 Sentry 堆栈定位，和后端是一个思路。

**面试这样答：**"我会先止血：确认是否刚发布，是就回滚；不是就摘掉问题节点、保留现场。然后定位：top -Hp 找到最耗 CPU 的线程，把线程 ID 转十六进制，在 jstack 里找到对应的栈，往下找第一行业务代码。上次我们遇到的是邮箱校验正则回溯，改了正则并加了长度校验。最后补了 CPU 告警和正则规范检查，并写了复盘文档。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `CpuTriage.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 324        # 打开这一天
node study-days/day.js 324 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java CpuTriage.java
```

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～12 行

```java
// 线上故障模拟："接口超时 + CPU 100%"的定位过程
// 真实命令：top -Hp <pid> → printf '%x' <tid> → jstack <pid> | grep -A 10 nid=0x...
public class CpuTriage {
    // 第 1 步拿到的 top -H 输出：线程 ID 和 CPU 占用
    static final String TOP_H = """
            PID   %CPU  COMMAND
            23452 97.3  java
            23410  1.2  java
            23398  0.4  java
            """;
```

#### 第 3 段 · 原文件第 14～20 行

```java
    // 第 3 步拿到的 jstack 片段（nid 是十六进制的线程 ID）
    static final String JSTACK = """
            "http-nio-8080-exec-7" #41 daemon prio=5 nid=0x5b9c runnable
               at java.util.regex.Pattern$Loop.match(Pattern.java:4785)
               at java.util.regex.Matcher.matches(Matcher.java:712)
               at com.demo.UserService.checkEmail(UserService.java:58)
               at com.demo.UserController.register(UserController.java:31)
```

#### 第 4 段 · 原文件第 22～25 行

```java
            "http-nio-8080-exec-2" #36 daemon prio=5 nid=0x5b72 waiting on condition
               at sun.misc.Unsafe.park(Native Method)
               at java.util.concurrent.locks.LockSupport.park(LockSupport.java:175)
            """;
```

#### 第 5 段 · 原文件第 27～32 行

```java
    public static void main(String[] args) {
        // 第 1 步：找最耗 CPU 的线程
        String[] best = TOP_H.lines().skip(1).map(String::trim).map(l -> l.split("\\s+"))
                .max(Comparator.comparingDouble(p -> Double.parseDouble(p[1]))).orElseThrow();
        int tid = Integer.parseInt(best[0]);
        System.out.println("① 最耗 CPU 的线程：tid=" + tid + "，CPU " + best[1] + "%");
```

#### 第 6 段 · 原文件第 34～36 行

```java
        // 第 2 步：十进制转十六进制，才能在 jstack 里搜到
        String nid = "nid=0x" + Integer.toHexString(tid);
        System.out.println("② 转十六进制：" + nid);
```

#### 第 7 段 · 原文件第 38～46 行

```java
        // 第 3 步：在线程栈里找到这个线程，打印它在干什么
        List<String> block = new ArrayList<>();
        boolean in = false;
        for (String line : JSTACK.lines().toList()) {
            if (line.startsWith("\"")) in = line.contains(nid);
            if (in && !line.isBlank()) block.add(line);
        }
        System.out.println("③ 线程栈：");
        block.forEach(l -> System.out.println("   " + l.trim()));
```

#### 第 8 段 · 原文件第 48～54 行

```java
        // 第 4 步：从栈顶往下找第一行业务代码
        String bizFrame = block.stream().filter(l -> l.contains("com.demo")).findFirst().orElse("未找到");
        System.out.println("④ 第一行业务代码：" + bizFrame.trim());
        boolean regex = block.stream().anyMatch(l -> l.contains("regex"));
        System.out.println("⑤ 结论：" + (regex ? "正则回溯爆炸（ReDoS），先限流 / 回滚，再改正则或加长度校验" : "继续看 GC 和锁"));
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
① 最耗 CPU 的线程：tid=23452，CPU 97.3%
② 转十六进制：nid=0x5b9c
③ 线程栈：
   "http-nio-8080-exec-7" #41 daemon prio=5 nid=0x5b9c runnable
   at java.util.regex.Pattern$Loop.match(Pattern.java:4785)
   at java.util.regex.Matcher.matches(Matcher.java:712)
   at com.demo.UserService.checkEmail(UserService.java:58)
   at com.demo.UserController.register(UserController.java:31)
④ 第一行业务代码：at com.demo.UserService.checkEmail(UserService.java:58)
⑤ 结论：正则回溯爆炸（ReDoS），先限流 / 回滚，再改正则或加长度校验
```

## 自测题（先作答，再点开答案）

### 1. 先作答

线上接口大面积超时，10 分钟前刚发布过新版本。第一步应该？

- A. 登录机器看日志找原因
- B. 先回滚，恢复后再排查
- C. 加机器扩容

<details><summary>答案与解析</summary>

**正确答案：B**。刚发布过就优先回滚，这是最快的止血手段；排查可以在恢复后进行。

</details>

### 2. 先作答

top -H 显示线程 ID 为 23452，在 jstack 里要搜什么？

- A. tid=23452
- B. nid=0x5b9c
- C. pid=23452

<details><summary>答案与解析</summary>

**正确答案：B**。jstack 里 nid 是十六进制的系统线程 ID，23452 转成十六进制是 5b9c。

</details>

### 3. 先作答

jstat 显示老年代占用 99%，每几秒一次 Full GC。下一步最该做什么？

- A. 调大 CPU
- B. dump 堆内存，用 MAT 找占用最多的对象
- C. 重启就行，不用查

<details><summary>答案与解析</summary>

**正确答案：B**。老年代满说明有对象一直回收不掉，要找到是谁持有了它们；只重启会再次发生。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 线上故障处理四步？</summary>

止血（回滚 / 摘流量 / 降级）→ 定位（监控 + 现场命令）→ 根因（可复现）→ 复盘（告警、测试、规范）。

</details>

<details><summary>2. CPU 100% 怎么定位到代码？</summary>

top -Hp 找最忙线程 → printf 转十六进制 → jstack 按 nid 找线程栈 → 找第一行业务代码；也可以用 Arthas thread -n 3。

</details>

<details><summary>3. 频繁 Full GC 怎么查？</summary>

jstat 看老年代和 GC 频率，jmap dump 堆用 MAT 找大对象；常见是缓存无上限、一次查全表。

</details>

## 动手任务

① 运行 `CpuTriage.java`，把 TOP_H 里最忙的线程改成 23410，先预测会定位到哪个线程、结论是什么，再运行。② 在 `interview/incidents.md` 里用"止血 → 定位 → 根因 → 复盘"写一次你真实经历过的线上故障（前端白屏也算），结果要有影响时长和影响人数。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是字节的后端面试官，请给我出一道线上故障题（从 CPU 100%、频繁 Full GC、接口 RT 飙升、MQ 堆积里随机选），描述现象但不说原因。我每说一步操作，你告诉我"执行这条命令后看到了什么"，直到我找到根因。如果我没有先止血，请直接指出。最后评价我的排查顺序。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 324 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day323](../Day323/README.md) ｜ [总目录](../INDEX.md) ｜ [Day325 →](../Day325/README.md)
