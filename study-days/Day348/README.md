# Day 348 · 入职前准备

> 第 50 周 · 面试与谈薪 ｜ 阶段 P4 · Q4 · 大厂冲刺与履历变现
> 日期：2027-12-03（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：从接书面 offer 到入职当天按倒排清单处理离职、背调、材料，并在入职前写好可检查的 30-60-90 天计划

**为什么值得学**：offer 被撤回、背调出问题、社保断缴都发生在这段时间；入职前 3 个月的表现直接决定试用期结果和第一次绩效

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 入职前最容易出事的三个点？
2. 30-60-90 天计划怎么写？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| HC | Headcount，招聘名额；名额被冻结，口头 offer 就可能作废 |
| 竞业协议 | 约定离职后一段时间不能去竞争对手，公司按月付补偿 |
| 背调 | 新公司找前同事、前 HR 核实你的履历、职级、薪资 |
| java.time | JDK 8 起的日期库，LocalDate 只表示日期，不可变，类似 date-fns |
| ChronoUnit | 时间单位枚举，ChronoUnit.DAYS.between(a, b) 算两个日期差几天 |
| YearMonth | 只含“年-月”的类型，代码用它算两个日期差几个自然月 |

拿到 offer 不等于结束。这段时间要做的事不多，但每一件出错都很麻烦。

| 阶段 | 要做的事 | 常见坑 |
| --- | --- | --- |
| 书面 offer 之前 | 不提离职；确认 offer 写明了职级、薪资结构、入职日期、试用期 | 拿着口头 offer 就提离职，结果 HC 被冻结 |
| 提离职 | 书面提交，按合同通知期（转正后一般 30 天）；列交接清单；确认有没有签竞业协议 | 竞业范围包含新公司，入职后被追责 |
| 背调 | 提前告诉前 leader、同事可能接到电话；简历上的时间、职级、薪资要和实际一致 | 简历时间线"美化"过，背调对不上，offer 可能被撤销 |
| 材料 | 离职证明（写清离职日期）、学历学位证、体检报告、银行卡 | 离职证明拖到入职当天还没拿到 |
| 空窗期 | 社保、公积金衔接；休息；技术预热 | 中间隔了整月，社保断缴影响买房、落户资格 |

**今天的代码**用 `java.time` 倒排时间线：书面 offer 第 0 天，次日提离职，30 天通知期后最后工作日是第 23 天，入职在第 35 天，空窗 11 天，社保月份能衔接。如果入职日早于最后工作日，程序会提醒你和其中一方协商。

**技术预热**（空窗期每天 1～2 小时就够）：

- 问未来 leader 要技术栈清单，或者看团队的开源仓库、技术博客。
- 写好自己的开发环境脚本（JDK、Node、Docker、IDE 配置），入职第一天就能开工。
- 把这一年的项目笔记整理成可检索的文档，入职后遇到类似问题能马上找到。

**30-60-90 天计划**：每一条都要能检查，"熟悉业务"这种说法检查不了。

| 时间 | 目标 | 可检查的产出 |
| --- | --- | --- |
| 30 天 | 熟悉环境和人 | 本地跑通核心服务；画出核心链路图；修掉 2～3 个小 bug；和 leader 做一次期望对齐 |
| 60 天 | 独立负责 | 独立交付一个完整需求；写一篇模块文档 |
| 90 天 | 有可量化的结果 | 主导一个小优化（延迟、成本、稳定性），有前后数据，作为转正答辩材料 |

前端类比：像上线前的检查清单和灰度发布，先确认监控和回滚方案，再一点点放量。

**面试这样答：**（问：入职后你会怎么开展工作？）"第一个月我先把本地环境和核心链路跑通，读代码和线上监控，主动接两三个小需求熟悉流程，并和你对齐对我的期望。第二个月独立负责一个完整需求。第三个月找一个能量化的点做优化，比如接口延迟或调用成本，用前后数据作为试用期答辩的材料。"

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `OnboardPlan.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 348        # 打开这一天
node study-days/day.js 348 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java OnboardPlan.java
```

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```java
import java.time.*;
import java.time.temporal.ChronoUnit;
```

#### 第 2 段 · 原文件第 4～9 行

```java
// 入职前倒排计划：从"接 offer"到"入职"，算清楚通知期、空窗、社保会不会断
public class OnboardPlan {
    static void line(String what, LocalDate d, LocalDate base) {
        System.out.println(d + " (" + d.getDayOfWeek().toString().substring(0, 3) + ") 第 "
            + ChronoUnit.DAYS.between(base, d) + " 天  " + what);
    }
```

#### 第 3 段 · 原文件第 11～15 行

```java
    public static void main(String[] args) {
        // 示例日期
        LocalDate writtenOffer = LocalDate.of(2027, 3, 1);   // 收到书面 offer（邮件 + 系统确认）
        LocalDate start = LocalDate.of(2027, 4, 12);         // 新公司约定入职日
        int noticeDays = 30;                                 // 劳动合同约定的通知期
```

#### 第 4 段 · 原文件第 17～19 行

```java
        LocalDate resign = writtenOffer.plusDays(1);         // 书面 offer 到手后再提离职
        while (resign.getDayOfWeek().getValue() > 5) resign = resign.plusDays(1);
        LocalDate lastDay = resign.plusDays(noticeDays - 1); // 最后工作日（含提离职当天）
```

#### 第 5 段 · 原文件第 21～26 行

```java
        line("收到书面 offer，确认入职日期、试用期、薪资结构", writtenOffer, writtenOffer);
        line("提交离职申请，约交接清单", resign, writtenOffer);
        // 背调通常在入职前进行，最晚在最后工作日前 7 天把材料备好（离职证明扫描件、前司 HR 联系人）
        line("背调材料最晚准备好", lastDay.minusDays(7), writtenOffer);
        line("最后工作日，拿离职证明", lastDay, writtenOffer);
        line("新公司入职", start, writtenOffer);
```

#### 第 6 段 · 原文件第 28～36 行

```java
        long gap = ChronoUnit.DAYS.between(lastDay, start) - 1;
        System.out.println("空窗期 " + gap + " 天");
        if (gap < 0) System.out.println("⚠ 通知期还没结束就要入职，和新公司改入职日或和老公司协商提前离职");
        // 社保按月缴：最后工作日和入职日跨了一个完整自然月，中间那个月就可能断缴
        long monthsBetween = ChronoUnit.MONTHS.between(YearMonth.from(lastDay), YearMonth.from(start));
        if (monthsBetween >= 2) System.out.println("⚠ 中间隔了整月，社保可能断缴，影响买房 / 落户资格");
        else System.out.println("✅ 社保月份可以衔接");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
2027-03-01 (MON) 第 0 天  收到书面 offer，确认入职日期、试用期、薪资结构
2027-03-02 (TUE) 第 1 天  提交离职申请，约交接清单
2027-03-24 (WED) 第 23 天  背调材料最晚准备好
2027-03-31 (WED) 第 30 天  最后工作日，拿离职证明
2027-04-12 (MON) 第 42 天  新公司入职
空窗期 11 天
✅ 社保月份可以衔接
```

## 自测题（先作答，再点开答案）

### 1. 先作答

什么时候提离职最稳？

- A. HR 电话口头说"基本没问题了"之后
- B. 收到书面 offer 并确认关键条款之后
- C. 终面结束当天

<details><summary>答案与解析</summary>

**正确答案：B**。口头 offer 随时可能因为 HC 冻结、背调等原因撤回，书面 offer 才有约束力。

</details>

### 2. 先作答

背调发现简历上的职级和实际不符，可能的后果是？

- A. 没有影响
- B. 可能被撤销 offer

<details><summary>答案与解析</summary>

**正确答案：B**。背调核对的就是时间线、职级、薪资。不一致会被视为诚信问题。

</details>

### 3. 先作答

离职证明上最关键的信息是？

- A. 离职日期，证明劳动关系已解除
- B. 你在上家的绩效评分
- C. 你的项目列表

<details><summary>答案与解析</summary>

**正确答案：A**。新公司要确认你已经和上家解除劳动关系，避免用工风险。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 入职前最容易出事的三个点？</summary>

没拿到书面 offer 就提离职；背调信息和简历不一致；竞业协议没确认。

</details>

<details><summary>2. 30-60-90 天计划怎么写？</summary>

30 天熟悉环境和人、60 天独立负责一个需求、90 天交付一个有前后数据的优化；每条都要能检查。

</details>

## 动手任务

把你的日期填进 `OnboardPlan.java`，打印倒排时间线，检查空窗期和社保衔接。再写一页 30-60-90 天计划（每段 3 条可检查的产出）和一份入职材料清单。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我下个月入职一个新团队做高级全栈（AI 应用方向）。请你扮演我的新 leader，问我 4 个关于"前 90 天怎么开展工作"的问题，一次问一个。我答完后指出哪些计划没法检查、哪些太激进或太保守，不要替我写计划。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 348 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day347](../Day347/README.md) ｜ [总目录](../INDEX.md) ｜ [Day349 →](../Day349/README.md)
