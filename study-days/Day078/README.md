# Day 078 · Linux 常用命令与 CPU / 内存排查

> 第 12 周 · Linux、网络与线上排障 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-03-08（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：记住一套线上排障命令组合，能用 top / free / df / ss / grep / awk 在 10 分钟内判断"接口变慢"是 CPU、内存、磁盘还是网络的问题

**为什么值得学**："线上 CPU 飙高 / 接口变慢怎么排查"是后端面试必考场景题；你部署在 ECS 上的项目出问题时，手里也只有这些命令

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
- `node study-days/day.js 78`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 78 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 78 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 78 天：Linux 常用命令与 CPU / 内存排查」，阶段目标：记住一套线上排障命令组合，能用 top / free / df / ss / grep / awk 在 10 分钟内判断"接口变慢"是 CPU、内存、磁盘还是网络的问题。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Java 进程 CPU 飙高怎么定位到代码？
2. load average 是什么？多少算高？
3. 大量 CLOSE_WAIT 说明什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| us / sy / wa | CPU 时间：业务代码 / 内核（系统调用、线程切换）/ 等磁盘 IO |
| page cache | 内核把读过的文件缓存在空闲内存里，free 里的 buff/cache |
| OOM Killer | 内存耗尽时内核挑一个进程强制杀掉，常是最占内存的 Java |
| jstat | JDK 命令：按秒打印 GC 次数和各区内存占用 |
| TIME_WAIT / CLOSE_WAIT | TCP 关闭过程中的两种状态，第 79 天细讲 |

**结论**：排障按**"机器 → 进程 → 线程 → 日志"**一层层往下钻。先用 10 秒确认是哪类资源出了问题，再去找具体的进程和代码，不要一上来就翻日志。

| 命令 | 看什么 | 关键点 |
| --- | --- | --- |
| `uptime` / `nproc` | load average（1 / 5 / 15 分钟） | 持续高于 CPU 核数就是忙不过来；load 高但 CPU 不高，多半是 IO 等待 |
| `top -c` | %CPU、%MEM、us / sy / wa | 按 P 排 CPU、按 M 排内存；**wa 高 = 磁盘慢**，us 高 = 业务代码在算 |
| `free -h` | 内存 | 看 **available** 不看 free，Linux 会把空闲内存拿去做 page cache |
| `df -h` / `du -sh *` | 磁盘用量 | 磁盘满了日志写不进去、MySQL 直接挂 |
| `ss -lntp` / `ss -s` | 监听端口、连接状态统计 | 大量 TIME_WAIT / CLOSE_WAIT 都是信号（明天细讲） |
| `lsof -i :8080` | 谁占了端口 | "端口被占用"启动失败时用 |
| `dmesg -T \| grep -i oom` | 进程是不是被系统杀了 | Java 进程"无声消失"，常是 OOM Killer |
| `curl -w` | 接口各阶段耗时 | 区分 DNS、建连、首字节分别花了多久 |

**Java 进程 CPU 飙高的标准四步**（面试原样能讲）：

```
# 1. 找到最吃 CPU 的进程
top -c
# 2. 看这个进程里哪个线程最忙
top -Hp <pid>
# 3. 线程 id 转 16 进制（jstack 里的 nid 是 16 进制）
printf '%x' <tid>
# 4. 在线程栈里找到这个线程在执行哪行代码
jstack <pid> | grep -A 20 'nid=0x<16进制>'
```

常见根因：死循环、正则回溯、频繁 Full GC（这时最忙的是 GC 线程，用 `jstat -gcutil  1000` 确认）。线上更推荐 Arthas 的 `thread -n 3`，一步看到最忙的 3 个线程栈。

**日志分析：管道组合**。Linux 命令的核心思想和 JS 的链式调用一样，每个命令只做一件事，用 `|` 串起来：

```
# 访问最多的 IP（uniq 只合并相邻行，所以前面必须 sort）
awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -3
# 5xx 集中在哪个接口
grep ' 5[0-9][0-9] ' access.log | awk '{print $3}' | sort | uniq -c
# 耗时超过 1 秒的请求（最后一列是耗时）
awk '$NF > 1000' access.log
# 实时盯错误，带上下文 3 行
tail -f app.log | grep --line-buffered -C 3 ERROR
```

今天的 Java 代码把这几条命令用 Stream 复刻了一遍：`awk` ≈ `split`，`sort | uniq -c` ≈ `groupingBy + counting`，`head` ≈ `limit`。

**三个高频坑**

- **删了大文件磁盘不释放**：文件还被进程打开着。`lsof | grep deleted` 找到进程，重启它或者用 `> app.log` 清空而不是 rm。
- **CLOSE_WAIT 堆积**：对方关了连接，自己代码没 close（HTTP 客户端没关 response、连接池泄漏），这是自己的 bug。
- **权限**：`.env`、私钥要 `chmod 600`；服务别用 root 跑。

**面试这样答：**线上接口变慢，我先用 uptime 和 top 看整机负载和 CPU 的 us / wa，用 free 看 available 内存、df 看磁盘、ss -s 看连接状态，确定是哪类资源。如果是 Java 进程 CPU 高，就 top -Hp 找最忙线程，转 16 进制后到 jstack 里定位代码，同时用 jstat 排除频繁 GC；如果资源都正常，就用 grep / awk 统计日志里的慢请求和错误分布，再看下游依赖和慢 SQL。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `LogTop.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 78        # 打开这一天
node study-days/day.js 78 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java LogTop.java
```

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.util.*;
import java.util.stream.*;
```

#### 第 2 段 · 原文件第 4～19 行

```java
// 用 Java 复刻线上排障最常用的一条命令：
// awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -3
public class LogTop {
    // 一段 Nginx 访问日志：IP 方法 路径 状态码 耗时(ms)
    static final String LOG = """
            10.0.0.1 GET /api/chat 200 120
            10.0.0.2 GET /api/chat 200 95
            10.0.0.1 POST /api/upload 500 3020
            10.0.0.3 GET /api/kb 200 40
            10.0.0.1 GET /api/chat 200 110
            10.0.0.2 POST /api/upload 500 2980
            10.0.0.4 GET /health 200 2
            10.0.0.1 GET /api/kb 404 8
            10.0.0.2 GET /api/chat 200 101
            10.0.0.3 POST /api/upload 200 870
            """;
```

#### 第 3 段 · 原文件第 21 行

```java
    record Line(String ip, String method, String path, int status, int ms) {}
```

#### 第 4 段 · 原文件第 23～26 行

```java
    static Line parse(String s) {
        String[] f = s.trim().split("\\s+"); // 相当于 awk 按空白切列
        return new Line(f[0], f[1], f[2], Integer.parseInt(f[3]), Integer.parseInt(f[4]));
    }
```

#### 第 5 段 · 原文件第 28～30 行

```java
    public static void main(String[] args) {
        List<Line> lines = LOG.lines().map(LogTop::parse).toList();
        System.out.println("总请求 " + lines.size()); // wc -l
```

#### 第 6 段 · 原文件第 32～38 行

```java
        // 1. 访问最多的 IP：sort | uniq -c | sort -rn | head -3
        System.out.println("== Top3 IP ==");
        lines.stream().collect(Collectors.groupingBy(Line::ip, TreeMap::new, Collectors.counting()))
                .entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .limit(3)
                .forEach(e -> System.out.println(e.getValue() + " " + e.getKey()));
```

#### 第 7 段 · 原文件第 40～44 行

```java
        // 2. 5xx 集中在哪个接口：grep ' 5[0-9][0-9] ' | awk '{print $3}' | sort | uniq -c
        System.out.println("== 5xx 接口 ==");
        new TreeMap<>(lines.stream().filter(l -> l.status() >= 500)
                .collect(Collectors.groupingBy(Line::path, Collectors.counting())))
                .forEach((p, c) -> System.out.println(c + " " + p));
```

#### 第 8 段 · 原文件第 46～49 行

```java
        // 3. 慢请求（>1000ms）：awk '$5 > 1000'
        System.out.println("== 慢请求 ==");
        lines.stream().filter(l -> l.ms() > 1000)
                .forEach(l -> System.out.println(l.ms() + "ms " + l.method() + " " + l.path()));
```

#### 第 9 段 · 原文件第 51～56 行

```java
        // 4. 耗时 P90：sort -n 后取第 90% 位
        int[] ms = lines.stream().mapToInt(Line::ms).sorted().toArray();
        int p90 = ms[(int) Math.ceil(ms.length * 0.9) - 1];
        System.out.println("P90 = " + p90 + "ms");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
总请求 10
== Top3 IP ==
4 10.0.0.1
3 10.0.0.2
2 10.0.0.3
== 5xx 接口 ==
2 /api/upload
== 慢请求 ==
3020ms POST /api/upload
2980ms POST /api/upload
P90 = 2980ms
```

## 自测题（先作答，再点开答案）

### 1. 先作答

free -h 显示 free 只有 200M，available 有 6G。内存紧张吗？

- A. 很紧张，马上要 OOM
- B. 不紧张，Linux 把空闲内存拿去做 page cache，available 才是真正能用的
- C. 说明内存泄漏了

<details><summary>答案与解析</summary>

**正确答案：B**。page cache 在需要时会被回收，所以看 available。

</details>

### 2. 看代码，猜输出

```python
awk '{print $1}' access.log | uniq -c
// 少了 sort，结果会怎样？
```

- A. 结果完全正确
- B. 同一个 IP 不相邻时会被统计成多行
- C. 报错

<details><summary>答案与解析</summary>

**正确答案：B**。uniq 只合并相邻的重复行，必须先 sort 让相同的行挨在一起。

</details>

### 3. 先作答

rm 掉了一个 20G 的日志，df -h 显示磁盘还是 100%，为什么？

- A. 要重启机器才能生效
- B. 文件还被进程打开着，空间没释放，用 lsof | grep deleted 找到进程
- C. rm 需要加 sudo

<details><summary>答案与解析</summary>

**正确答案：B**。文件被打开时 rm 只删了目录项，进程关闭文件后空间才释放。线上清日志用 &gt; file 截断。

</details>

### 4. 先作答

top 里 CPU 的 wa 很高、us 很低，最可能是什么问题？

- A. 业务代码死循环
- B. 磁盘 IO 慢，CPU 在等 IO
- C. 网络带宽打满

<details><summary>答案与解析</summary>

**正确答案：B**。wa 是 CPU 等待 IO 的时间占比，常见于磁盘写满、慢 SQL 扫盘、日志刷盘过多。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Java 进程 CPU 飙高怎么定位到代码？</summary>

top 找进程 → top -Hp 找最忙线程 → printf %x 转 16 进制 → jstack 里按 nid 找线程栈；或者 Arthas thread -n 3。

</details>

<details><summary>2. load average 是什么？多少算高？</summary>

1 / 5 / 15 分钟内在运行和等待运行（含不可中断 IO）的平均任务数，持续超过 CPU 核数就是过载。

</details>

<details><summary>3. 大量 CLOSE_WAIT 说明什么？</summary>

对方已经关闭连接，但自己的程序没有调用 close，通常是连接或 response 没关导致的泄漏。

</details>

## 动手任务

把今天代码里的 10 行日志存成 `access.log`，**只用 shell 命令**（awk / sort / uniq / grep / head）分别算出：① Top3 IP ② 5xx 接口 ③ 耗时超过 1000ms 的请求，结果要和 Java 版一致。命令和输出整理进 `java-365/day148/commands.md`。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
请扮演资深运维面试官，给我一个"线上接口突然变慢"的场景。我每说一条排查命令，你就编一份合理的输出给我看，引导我一步步缩小范围。不要直接告诉我根因，我定位到根因后再点评我的排查顺序哪里可以更快。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 78 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day077](../Day077/README.md) ｜ [总目录](../INDEX.md) ｜ [Day079 →](../Day079/README.md)
