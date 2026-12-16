# Day 352 · 技术短板补强（二）

> 第 51 周 · 查漏补缺 ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-12-07（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能按"止血保现场 → 按症状选工具 → 定位根因 → 修复加预防"排查 CPU 高、内存泄漏、GC 停顿三类线上问题

**为什么值得学**："线上 CPU 100% / OOM 你怎么排查"几乎每场后端面试都会问，答不出具体命令和判断依据，面试官就会认为没有线上经验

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
- `node study-days/day.js 352`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 352 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 352 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 352 天：技术短板补强（二）」，阶段目标：能按"止血保现场 → 按症状选工具 → 定位根因 → 修复加预防"排查 CPU 高、内存泄漏、GC 停顿三类线上问题。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 线上 CPU 100% 怎么排查？
2. 怎么判断是内存泄漏？
3. JVM 调优的思路？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

先说结论：**排障先止血，再定位**。重启、扩容、摘流量、回滚先把业务救回来，但在重启前**保留现场**（线程栈、堆 dump、GC 日志），否则根因就找不到了。

| 症状 | 先用什么看 | 判断依据 |
| --- | --- | --- |
| CPU 100% | `top -Hp <pid>` 找最忙的线程 → `printf '%x' <tid>` 转十六进制 → `jstack <pid>` 里搜 `nid=0x...` | 栈顶是业务代码死循环、正则回溯，还是 GC 线程（那就是内存问题） |
| 内存高 / OOM | `jstat -gcutil <pid> 1000` 看各区占用；`jmap -dump:live,format=b,file=heap.hprof <pid>`；MAT 打开 | Full GC 后老年代占用还在涨 = 泄漏；Dominator Tree 看谁持有最多内存 |
| 接口偶发卡顿 | GC 日志看停顿；`jstack` 看 BLOCKED 线程；Arthas `trace` 看方法耗时 | 停顿和卡顿时间点对得上就是 GC；对不上看锁和下游 |
| 线程数暴涨 | `jstack` 统计各状态线程数、按线程名分组 | 线程池无界、下游超时没设置导致线程堆积 |

**今天的代码**是一个 GC 日志分析器：Young GC 平均 18 ms 正常，但出现了 2 次 Full GC，每次停顿约 1.5 秒以上，而且**每次 Full GC 后堆占用从 59% 涨到 74%**，回收不掉的对象越来越多，判断为疑似泄漏。G1 的这行日志只给整个堆的数字；Full GC 会把新生代清空，存活对象都在老年代，所以**Full GC 刚结束时“整个堆占用”约等于“老年代占用”**，两个口径在这里等价。Young GC 之后的堆占用不能这么看。

**最常见的泄漏原因**

- static Map 当缓存，只放不删，没有容量上限。改用 Caffeine：`maximumSize` + `expireAfterWrite`。
- 线程池里用 ThreadLocal 不 remove：线程不销毁，值一直在，还会串到下一个请求。用 try-finally 里 remove。
- 监听器、回调注册了不注销；连接、流不关闭。

**调优思路**：先定目标是**低延迟**还是**高吞吐**，再动参数。

- `-Xms` 和 `-Xmx` 设成一样，避免堆来回伸缩；容器里用 `-XX:MaxRAMPercentage=75`。
- G1 用 `-XX:MaxGCPauseMillis=200` 设停顿目标；对延迟特别敏感可以试 JDK 21 的分代 ZGC：`-XX:+UseZGC -XX:+ZGenerational`。
- 一定要开 `-XX:+HeapDumpOnOutOfMemoryError` 和 GC 日志 `-Xlog:gc*:file=gc.log`，出事时才有现场。
- **减少对象分配比调参数更有效**：大查询分页、复用缓冲区、避免在循环里拼大字符串。

前端类比：Chrome Memory 面板拍两次堆快照对比，找 detached DOM 和闭包泄漏；Performance 面板看 long task。思路完全一样。

**面试这样答：**"线上排障我分两步：先止血保现场，再定位。CPU 高就 top -Hp 找到最忙的线程，转十六进制去 jstack 里找对应的栈。内存问题先看 GC 日志，如果 Full GC 之后老年代占用还一路上涨，就是泄漏，用 jmap dump 堆，MAT 看 Dominator Tree 找谁持有大对象。我遇到过本地缓存用了无界 HashMap，改成 Caffeine 加容量上限和过期时间解决。调优先定目标是延迟还是吞吐，再选收集器和堆大小，减少对象分配通常比调参数更有效。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `GcLogAnalyzer.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 352        # 打开这一天
node study-days/day.js 352 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java GcLogAnalyzer.java
```

### 分段参考（共 5 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.*;
import java.util.regex.*;
```

#### 第 2 段 · 原文件第 4～15 行

```java
// 线上排障第一步看 GC 日志：算停顿、频率，再看 Full GC 后堆占用能不能降下来（判断是不是内存泄漏）
// Full GC 结束时新生代已清空，这时的堆占用约等于老年代占用
public class GcLogAnalyzer {
    // 示例日志，格式和 JDK 17+ 的 -Xlog:gc 一致
    static final String LOG = """
        [10.010s][info][gc] GC(1) Pause Young (Normal) (G1 Evacuation Pause) 900M->320M(2048M) 12.4ms
        [20.020s][info][gc] GC(2) Pause Young (Normal) (G1 Evacuation Pause) 1100M->520M(2048M) 15.1ms
        [30.030s][info][gc] GC(3) Pause Young (Normal) (G1 Evacuation Pause) 1300M->760M(2048M) 18.9ms
        [41.500s][info][gc] GC(4) Pause Full (G1 Compaction Pause) 1900M->1210M(2048M) 1480.2ms
        [50.100s][info][gc] GC(5) Pause Young (Normal) (G1 Evacuation Pause) 1800M->1350M(2048M) 25.7ms
        [58.800s][info][gc] GC(6) Pause Full (G1 Compaction Pause) 2000M->1530M(2048M) 1720.6ms
        """;
```

#### 第 3 段 · 原文件第 17 行

```java
    static final Pattern P = Pattern.compile("\\[([\\d.]+)s].*Pause (Young|Full).* (\\d+)M->(\\d+)M\\((\\d+)M\\) ([\\d.]+)ms");
```

#### 第 4 段 · 原文件第 19～34 行

```java
    public static void main(String[] args) {
        int young = 0, full = 0;
        double youngSum = 0, maxPause = 0, firstTs = -1, lastTs = 0;
        List<Integer> afterFull = new ArrayList<>();
        for (String line : LOG.strip().split("\n")) {
            Matcher m = P.matcher(line.strip());
            if (!m.find()) continue;
            double ts = Double.parseDouble(m.group(1)), ms = Double.parseDouble(m.group(6));
            int after = Integer.parseInt(m.group(4)), cap = Integer.parseInt(m.group(5));
            if (firstTs < 0) firstTs = ts;
            lastTs = ts;
            maxPause = Math.max(maxPause, ms);
            if (m.group(2).equals("Young")) { young++; youngSum += ms; }
            else { full++; afterFull.add(after * 100 / cap); }
        }
        System.out.printf("Young GC %d 次，平均停顿 %.1f ms%n", young, youngSum / young);
```

#### 第 5 段 · 原文件第 35～45 行

```java
        System.out.printf("Full GC %d 次，最长停顿 %.1f ms%n", full, maxPause);
        System.out.printf("统计窗口 %.1f 秒，平均每 %.1f 秒一次 GC%n", lastTs - firstTs, (lastTs - firstTs) / (young + full - 1));
        System.out.println("每次 Full GC 后堆占用：" + afterFull + " %");
        // 判断规则：Full GC 后占用还在涨，说明对象一直被引用，回收不掉
        boolean rising = afterFull.size() >= 2 && afterFull.get(afterFull.size() - 1) > afterFull.get(0);
        if (rising && afterFull.get(afterFull.size() - 1) > 70)
            System.out.println("结论：疑似内存泄漏 → jmap dump 堆，用 MAT 看 Dominator Tree");
        else
            System.out.println("结论：更像堆偏小或突发流量 → 先调堆大小 / 看分配速率");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
Young GC 4 次，平均停顿 18.0 ms
Full GC 2 次，最长停顿 1720.6 ms
统计窗口 48.8 秒，平均每 9.8 秒一次 GC
每次 Full GC 后堆占用：[59, 74] %
结论：疑似内存泄漏 → jmap dump 堆，用 MAT 看 Dominator Tree
```

## 自测题（先作答，再点开答案）

### 1. 先作答

每次 Full GC 后堆占用：[59, 74] %，说明什么？

- A. 疑似内存泄漏，回收不掉的对象越来越多
- B. 一切正常
- C. 堆设置得太大

<details><summary>答案与解析</summary>

**正确答案：A**。Full GC 会尽量回收所有可回收对象，结束时新生代基本是空的，堆占用约等于老年代占用。之后占用还在涨，说明有对象一直被引用。

</details>

### 2. 先作答

top -Hp 找到最忙的线程 id 是 12345，下一步？

- A. 转成十六进制 3039，在 jstack 输出里找 nid=0x3039
- B. 用 jmap 看堆
- C. 直接 kill -9

<details><summary>答案与解析</summary>

**正确答案：A**。jstack 里的 nid 是十六进制的系统线程 id，12345 = 0x3039。

</details>

### 3. 先作答

线程池里用 ThreadLocal 存用户信息，用完不 remove，会怎样？

- A. 没有影响，请求结束自动清理
- B. 内存泄漏，而且下一个请求可能读到上一个用户的信息

<details><summary>答案与解析</summary>

**正确答案：B**。线程池的线程会被复用，ThreadLocal 的值跟着线程活下去。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 线上 CPU 100% 怎么排查？</summary>

top 找进程，top -Hp 找线程，线程 id 转十六进制，在 jstack 里找 nid 对应的栈；或者用 Arthas thread -n 3 直接看最忙的 3 个线程。

</details>

<details><summary>2. 怎么判断是内存泄漏？</summary>

Full GC 后老年代占用持续上涨、回收不下去。dump 堆用 MAT 看 Dominator Tree 和 Leak Suspects 找持有者。

</details>

<details><summary>3. JVM 调优的思路？</summary>

先定目标（延迟还是吞吐），开好 GC 日志和 OOM 自动 dump；Xms 等于 Xmx；选合适的收集器；优先减少对象分配，最后才调细参数。

</details>

## 动手任务

写一个会泄漏的 `Leak.java`：static List 每 10 ms 加一个 1 MB 的 byte 数组。用 `java -Xmx64m -XX:+HeapDumpOnOutOfMemoryError Leak.java` 跑到 OOM，同时开另一个终端用 `jstat -gcutil  1000` 观察老年代变化。再改成只保留最近 20 个的版本，确认不再 OOM。交付：命令记录 + 一句话根因。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你扮演大厂面试官，给我描述一个线上故障现象（比如"接口 P99 每隔几分钟飙到 2 秒"），我来一步步说要执行什么命令、看什么。你根据我的命令"返回"模拟的输出，让我继续排查，直到我说出根因。不要提前告诉我答案，最后点评我的排查顺序。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 352 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day351](../Day351/README.md) ｜ [总目录](../INDEX.md) ｜ [Day353 →](../Day353/README.md)
