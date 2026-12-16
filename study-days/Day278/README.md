# Day 278 · 压测与性能定位

> 第 40 周 · 高并发实战（140 万用户） ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-09-24（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能从压测数据算出 QPS、P50 / P90 / P99 和错误率，用利特尔法则估算并发数，并按步骤定位性能瓶颈

**为什么值得学**：简历上写"QPS 提升 X 倍"一定会被追问"怎么压的、P99 多少、瓶颈在哪"；没有数据支撑的性能优化在面试里不可信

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
- `node study-days/day.js 278`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 278 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 278 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 278 天：压测与性能定位」，阶段目标：能从压测数据算出 QPS、P50 / P90 / P99 和错误率，用利特尔法则估算并发数，并按步骤定位性能瓶颈。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 为什么看 P99 不看平均值？
2. 利特尔法则是什么？
3. CPU 低但 RT 高怎么查？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| RT / TPS | RT 是单个请求的响应耗时；TPS 是每秒完成的事务数 |
| jstack | JDK 命令，打印 Java 进程里所有线程在干什么 |
| top -Hp | Linux 命令，按线程看某个进程里谁最耗 CPU |
| jstat | JDK 命令，实时看 GC 次数和各内存区占用 |
| HikariCP | Spring Boot 默认的数据库连接池 |
| 火焰图 | 把 CPU 时间花在哪些函数画成一层层色块，越宽越耗时 |
| EXPLAIN | MySQL 命令，查看一条 SQL 打算怎么走索引 |
| 回表 | 二级索引查到主键后，再回主键索引取整行，多一次查找 |

**结论**：压测要回答两个问题：**系统最多扛多少（容量）**和**扛不住时卡在哪（瓶颈）**。看指标时**看 P99 不看平均值**，因为平均值会被大量快请求"稀释"，掩盖少数很慢的请求。

| 指标 | 含义 | 注意 |
| --- | --- | --- |
| QPS / TPS | 每秒处理的请求 / 事务数 | 去掉开始的爬坡阶段，看稳态 |
| RT 平均值 | 总耗时 ÷ 请求数 | 容易被少数慢请求拉高，也容易掩盖长尾 |
| **P50 / P90 / P99** | 把耗时从小到大排序，第 50% / 90% / 99% 位置的值。取位用最近排名法：取第 ceil(p% × N) 个，例如 10 个样本的 P50 取第 5 个，100 个样本的 P99 取第 99 个 | P99 = 100 个用户里最慢的那 1 个的体验 |
| 错误率 | 失败请求占比 | QPS 再高，错误率超过 0.1% 也不算通过 |
| 资源 | CPU、内存、GC、线程数、连接池、磁盘 / 网络 IO | 找到最先打满的那一个 |

**利特尔法则**：`并发数 = QPS × 平均耗时（秒）`。250 QPS、平均 69ms，系统里同时约有 17 个请求在处理。反过来用：200 个线程、每个请求 50ms，理论上限是 200 ÷ 0.05 = 4000 QPS。线程池、连接池该开多大，就用它估。

**压测怎么做**：

- **阶梯加压**：并发 50 → 100 → 200 → 400，每级稳定 1～3 分钟。找**拐点**：QPS 不再上升、RT 开始陡增的那一级，就是容量上限。
- **四类压测**：基准（单接口单用户）、负载（逐步加到预期）、压力（超过预期找极限）、稳定性（预期压力跑几小时，看内存泄漏）。
- **环境**：压测机和被测机分开；数据量接近生产；线上全链路压测要用**流量染色 + 影子表**，避免写脏真实数据。
- 工具：JMeter、wrk、Gatling，你熟 JS 可以直接用 **k6**：

```
// k6 run load.js
import http from 'k6/http';
export const options = {
  stages: [{ duration: '30s', target: 50 }, { duration: '1m', target: 200 }],
  thresholds: { http_req_duration: ['p(99)<500'], http_req_failed: ['rate<0.001'] },
};
export default function () { http.get('http://localhost:8080/api/goods/1'); }
```

**定位瓶颈的顺序**（看哪个资源先打满）：

- **CPU 高**：`top -Hp ` 找最忙的线程 → 转十六进制 → `jstack` 看在执行什么；更直观的是 async-profiler 生成火焰图。
- **CPU 低但 RT 高**：线程在等。jstack 看大量 BLOCKED（锁竞争）还是 WAITING（等连接池、等下游）；检查 HikariCP 的 active / pending 连接数。
- **GC 频繁**：`jstat -gcutil  1000` 看 Young GC 频率和 Full GC；dump 堆看大对象。
- **数据库**：慢查询日志 + `EXPLAIN`，看是否全表扫描、回表、锁等待。

**示例代码**：100 个固定样本里混入 3 个慢请求，平均 69.3ms 看起来还行，但 P50 只有 45ms，P99 是 950ms，说明有长尾，要查慢的那几个请求，而不是优化所有请求。

**和前端的对比**：这和 Web Vitals 一样，Chrome 的 LCP、INP 也是看 P75，而不是平均值。前端用 Lighthouse 做"基准测试"，后端用 k6 / JMeter 做负载测试。

**面试这样答：**"压测我用阶梯加压，每一级稳定几分钟，找到 QPS 不再上升、RT 陡增的拐点作为容量。指标看稳态 QPS、P99 和错误率，不看平均值，因为平均值会掩盖长尾。用利特尔法则估算线程池和连接池大小。定位瓶颈看哪个资源先打满：CPU 高用 top -Hp 加 jstack 或火焰图找热点代码；CPU 低 RT 高说明在等锁或等连接池，看 jstack 线程状态和连接池指标；GC 频繁用 jstat 和堆 dump；数据库看慢查询和 EXPLAIN。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `LoadReport.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 278        # 打开这一天
node study-days/day.js 278 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java LoadReport.java
```

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～12 行

```java
// 压测报告计算：QPS、平均值、P50 / P90 / P99、错误率、利特尔法则
// 样本是固定数据，代替 JMeter / wrk 导出的结果
public class LoadReport {
    public static void main(String[] args) {
        // 100 个请求的耗时（ms）：大部分 20～69ms，混入 3 个慢请求
        long[] rt = new long[100];
        for (int i = 0; i < 100; i++) rt[i] = 20 + (i * 37) % 50;
        rt[17] = 480; rt[58] = 950; rt[91] = 1200;   // 慢 SQL、Full GC、下游抖动
        boolean[] error = new boolean[100];
        error[58] = true; error[91] = true;          // 其中 2 个超时报错
```

#### 第 3 段 · 原文件第 14～19 行

```java
        // 每秒完成的请求数（压测 10 秒，总共 2400 个请求）
        int[] perSecond = {180, 230, 250, 255, 248, 252, 246, 250, 249, 240};
        int total = Arrays.stream(perSecond).sum();
        System.out.println("总请求：" + total + "，压测 " + perSecond.length + " 秒");
        System.out.println("平均 QPS：" + total / perSecond.length);
        System.out.println("稳态 QPS（去掉第 1 秒爬坡）：" + Arrays.stream(perSecond).skip(1).sum() / (perSecond.length - 1));
```

#### 第 4 段 · 原文件第 21～30 行

```java
        long sum = Arrays.stream(rt).sum();
        System.out.printf("平均耗时：%.1f ms%n", sum / 100.0);
        long[] sorted = rt.clone();
        Arrays.sort(sorted);
        for (int p : new int[]{50, 90, 99}) {
            // 最近排名法：第 ceil(p% × N) 个
            int rank = (int) Math.ceil(p / 100.0 * sorted.length);
            System.out.println("P" + p + "：" + sorted[rank - 1] + " ms");
        }
        System.out.println("最大值：" + sorted[sorted.length - 1] + " ms");
```

#### 第 5 段 · 原文件第 32～34 行

```java
        long errors = 0;
        for (boolean e : error) if (e) errors++;
        System.out.printf("错误率：%.1f%%%n", errors * 100.0 / error.length);
```

#### 第 6 段 · 原文件第 36～42 行

```java
        // 利特尔法则：系统里同时在处理的请求数 = QPS × 平均耗时（秒）
        double avgSec = sum / 100.0 / 1000;
        System.out.printf("需要的并发数 ≈ 250 × %.4f = %.1f%n", avgSec, 250 * avgSec);
        // 反推：200 个线程、平均 50ms，理论 QPS 上限
        System.out.println("200 线程 × 平均 50ms 的理论 QPS 上限：" + 200 * 1000 / 50);
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
总请求：2400，压测 10 秒
平均 QPS：240
稳态 QPS（去掉第 1 秒爬坡）：246
平均耗时：69.3 ms
P50：45 ms
P90：65 ms
P99：950 ms
最大值：1200 ms
错误率：2.0%
需要的并发数 ≈ 250 × 0.0693 = 17.3
200 线程 × 平均 50ms 的理论 QPS 上限：4000
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
10 个请求耗时（已排序）：
10 10 10 10 10 10 10 10 10 910 ms
平均值和 P50 分别是？
```

- A. 平均 100ms，P50 10ms
- B. 平均 10ms，P50 10ms
- C. 平均 100ms，P50 100ms

<details><summary>答案与解析</summary>

**正确答案：A**。总和 1000ms ÷ 10 = 100ms，但 9 个人都是 10ms。平均值被一个慢请求拉高 10 倍，分位数才反映真实分布。

</details>

### 2. 先作答

接口 QPS 500，平均耗时 40ms。按利特尔法则，系统里同时在处理的请求约有多少个？

- A. 20
- B. 12.5
- C. 500

<details><summary>答案与解析</summary>

**正确答案：A**。并发数 = QPS × 平均耗时 = 500 × 0.04 = 20。

</details>

### 3. 先作答

压测时 CPU 只有 20%，但 RT 很高、QPS 上不去。最先该查什么？

- A. 优化算法降低 CPU
- B. jstack 看线程是不是 BLOCKED / WAITING，以及数据库连接池是否耗尽
- C. 加机器

<details><summary>答案与解析</summary>

**正确答案：B**。CPU 空闲说明线程在"等"：等锁、等连接池、等下游。先找等待点，盲目加机器可能把问题推给数据库。

</details>

### 4. 先作答

阶梯加压时，什么现象说明到了"拐点"？

- A. CPU 达到 50%
- B. 并发继续增加，QPS 不再上升而 RT 明显变长
- C. 出现第一个错误请求

<details><summary>答案与解析</summary>

**正确答案：B**。拐点之后再加压只会让请求排队，RT 上升而吞吐不变，这一级的 QPS 就是系统容量。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么看 P99 不看平均值？</summary>

平均值会被大量快请求稀释或被个别极端值拉偏，掩盖长尾；P99 反映最慢 1% 用户的真实体验。

</details>

<details><summary>2. 利特尔法则是什么？</summary>

并发数 = QPS × 平均耗时（秒）。可用来估算线程池 / 连接池大小，或反推理论 QPS 上限。

</details>

<details><summary>3. CPU 低但 RT 高怎么查？</summary>

线程在等：jstack 看 BLOCKED / WAITING，检查连接池 active / pending、锁竞争和下游慢调用。

</details>

## 动手任务

扩展示例代码：① 写一个 `percentile(long[] sorted, double p)` 方法，分别算 P75 和 P95 ② 把 3 个慢请求改成 70ms 再算一遍，对比平均值和 P99 的变化 ③ 如果目标是 1000 QPS、平均耗时 80ms，用利特尔法则算出至少需要多大的线程池，写在注释里。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在准备简历上的性能优化项目。请扮演面试官，让我讲一次压测和优化的经历，然后追问：怎么压的、压测环境、P99 多少、瓶颈怎么定位、优化后数据怎么验证。每次只问一个问题，指出我回答里不可信或缺数据的地方，不要替我编数据。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 278 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day277](../Day277/README.md) ｜ [总目录](../INDEX.md) ｜ [Day279 →](../Day279/README.md)
