# Day 120 · JSON Schema 与 Structured Output

> 第 18 周 · 结构化输出与工具调用 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-19（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：用 Java 在模型边界上校验结构化输出，校验失败把错误回传模型重试，避免“字段缺了/类型错了”直接落库

**为什么值得学**：模型输出不可信，Java 服务必须像校验表单一样校验模型返回；大厂面试会问“模型胡说八道时你怎么兜底”

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 结构化输出校验失败怎么处理？
2. 为什么模型输出必须在 Java 侧校验？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Structured Output | 把模型输出约束成固定字段和类型的 JSON |
| JSON Schema | 描述字段名、类型、枚举、必填的契约 |
| 校验重试 | 校验失败把具体错误回给模型，让它改，最多 N 次 |
| DTO | 接模型输出的 Java record，不直接透传 Map |
| 人工兜底 | 重试仍失败就转人工或返回确定性兜底 |

#### 1. 为什么要在 Java 侧再校验一次

模型可能把金额写成字符串、漏掉订单号、编造枚举值。前端和数据库不能信任它，必须用 DTO + 校验规则在**服务端边界**挡住。

#### 2. 校验失败怎么重试

第一次让模型输出订单 JSON；Java 校验失败时，把字段错误（如 `amountFen must be integer`）作为下一轮消息发回去，最多重试 2 次；仍失败返回 `VALIDATION_ERROR` 并转人工。

#### 3. 代码里的做法

今天用 record 定义 `Order`，解析 Map 后逐字段校验，打印合法/非法结果。真实 Spring AI 用 `BeanOutputConverter` 或 JSON Schema + Jackson 校验。

**面试这样答：**我在服务端用 DTO + JSON Schema 校验模型输出，字段或类型不对时把具体错误回传模型重试，最多 2 次；仍失败返回统一错误码并转人工兜底，绝不把未校验的 JSON 直接落库。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day120Schema.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 120        # 打开这一天
node study-days/day.js 120 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day120Schema.java
```

### 分段参考（共 4 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.*;
```

#### 第 2 段 · 原文件第 3～4 行

```java
public class Day120Schema {
    record Order(String id, String currency, int amountFen) {}
```

#### 第 3 段 · 原文件第 6～17 行

```java
    static List<String> validate(Map<String, String> raw) {
        List<String> errs = new ArrayList<>();
        if (!raw.getOrDefault("id", "").matches("[A-Z]\\d{4}")) errs.add("id must match [A-Z]\\d{4}");
        if (!Set.of("CNY", "USD").contains(raw.get("currency"))) errs.add("currency must be CNY or USD");
        try {
            int amount = Integer.parseInt(raw.getOrDefault("amountFen", "-1"));
            if (amount <= 0) errs.add("amountFen must be > 0");
        } catch (NumberFormatException e) {
            errs.add("amountFen must be integer");
        }
        return errs;
    }
```

#### 第 4 段 · 原文件第 19～26 行

```java
    public static void main(String[] args) {
        var good = Map.of("id", "A1024", "currency", "CNY", "amountFen", "12900");
        var bad = Map.of("id", "x1", "currency", "EUR", "amountFen", "12.5");
        System.out.println("good -> " + validate(good));
        System.out.println("bad -> " + validate(bad));
        System.out.println("retry: 把 schema 错误回传模型，最多重试 2 次");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
good -> []
bad -> [id must match [A-Z]\d{4}, currency must be CNY or USD, amountFen must be integer]
retry: 把 schema 错误回传模型，最多重试 2 次
```

## 自测题（先作答，再点开答案）

### 1. 先作答

模型输出的金额字段变成 "12.5" 字符串，Java 服务应该？

- A. 直接转 int
- B. 校验失败并把错误回传模型重试
- C. 忽略这个字段

<details><summary>答案与解析</summary>

**正确答案：B**。服务端边界必须校验；失败回传具体错误让模型修正，不能直接落库。

</details>

### 2. 先作答

校验重试最多几次比较合理？

- A. 无限重试
- B. 1～2 次后转人工/兜底
- C. 永远不重试

<details><summary>答案与解析</summary>

**正确答案：B**。重试有成本，1～2 次仍失败要转人工或确定性兜底。

</details>

### 3. 先作答

为什么用 record DTO 而不是直接传 Map？

- A. 字段和类型明确，便于校验和复用
- B. Map 性能差
- C. record 能自动调模型

<details><summary>答案与解析</summary>

**正确答案：A**。DTO 把契约写进类型，边界清楚，测试和序列化都更稳。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 结构化输出校验失败怎么处理？</summary>

把具体字段错误回传模型重试，最多 2 次；仍失败返回错误码并转人工。

</details>

<details><summary>2. 为什么模型输出必须在 Java 侧校验？</summary>

模型输出不可信，可能缺字段/类型错/编造枚举；服务端边界校验后才能落库或返回前端。

</details>

## 动手任务

1. 跑通今天代码，把 bad 里的 amountFen 改成 0，观察报错。
2. 给 Order 再加一个 status 枚举校验（PAID / REFUNDED）。
3. 写 3 行：校验失败时回传给模型的错误消息长什么样。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 Java + AI 面试官。我给你一段结构化输出校验代码（粘贴），一次问一个问题：为什么要在服务端校验、重试几次、失败怎么兜底、DTO 怎么设计。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 120 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day119](../Day119/README.md) ｜ [总目录](../INDEX.md) ｜ [Day121 →](../Day121/README.md)
