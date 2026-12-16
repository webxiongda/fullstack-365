# Day 170 · 工具权限分级与人工确认

> 第 25 周 · Java Agent 工程化 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-06-08（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：把工具按只读、写入、危险分级，危险工具必须人工确认，并留下审计日志

**为什么值得学**：Agent 越权是生产事故的高发区；面试会问“模型要退款/改地址，你怎么保证它不能乱来”

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 工具三档分级分别怎么处理？
2. 为什么工具权限不能写在 Prompt 里？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 工具分级 | 按副作用和风险把工具分成只读、写入、危险三档 |
| 人工确认 | 危险操作暂停，等用户/管理员点确认后再执行 |
| 审计日志 | 记录谁、什么时候、用什么参数调用了哪个工具 |
| 最小权限 | Agent 只拿到完成当前任务所需的最小工具集 |
| 参数校验 | 工具入参用 Schema 校验，挡住模型编造的错误参数 |

**结论**：工具不是越多越好，而是**按任务授权**。只读直接跑，写入记审计，危险必须人确认；模型不能自己给自己扩权。

#### 1. 三档怎么分

- 只读：查订单、查权益、查门店；可自动执行，但要限流和脱敏。
- 写入：改地址、加备注、创建工单；执行前校验参数，执行后记审计。
- 危险：退款、扣款、发券、删除数据；必须人工确认，且要有二次校验（金额、用户、频次）。

#### 2. 确认流程

Agent 返回 `WAITING_HUMAN` 和待确认参数，前端展示“将退款 129 元给用户 A”，用户点确认后写入审批记录，再恢复执行。确认记录要包含操作人、时间、参数哈希，防篡改。

#### 3. 审计与限流

每次工具调用记录 tool、args、runId、userId、结果、耗时；敏感参数脱敏。按用户/租户限流，危险工具单独配额。

#### 4. 工具权限不要靠 Prompt

Prompt 里写“不要退款”没有约束力；权限必须在代码层判断。模型只能选择工具，不能决定自己有没有权限。

**面试这样答：**我把工具分只读、写入、危险三级：只读自动执行，写入记审计，危险暂停等人工确认。权限判断在代码层，不靠 Prompt；参数用 Schema 校验，调用记审计和限流。这样模型再聪明也不能越权退款。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day170Tools.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 170        # 打开这一天
node study-days/day.js 170 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day170Tools.java
```

### 分段参考（共 4 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1 行

```java
import java.util.List;
```

#### 第 2 段 · 原文件第 3～5 行

```java
public class Day170Tools {
    enum Level { READ_ONLY, WRITE, DANGEROUS }
    record Tool(String name, Level level) {}
```

#### 第 3 段 · 原文件第 7～10 行

```java
    static String call(Tool tool, boolean approved) {
        if (tool.level() == Level.DANGEROUS && !approved) return "PAUSED: " + tool.name() + " 需要人工确认";
        return "OK: " + tool.name();
    }
```

#### 第 4 段 · 原文件第 12～21 行

```java
    public static void main(String[] args) {
        var tools = List.of(
            new Tool("queryOrder", Level.READ_ONLY),
            new Tool("updateAddress", Level.WRITE),
            new Tool("refund", Level.DANGEROUS));
        for (Tool tool : tools) System.out.println(call(tool, false));
        System.out.println(call(tools.get(2), true));
        System.out.println("audit: queryOrder,updateAddress,refund");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
OK: queryOrder
OK: updateAddress
PAUSED: refund 需要人工确认
OK: refund
audit: queryOrder,updateAddress,refund
```

## 自测题（先作答，再点开答案）

### 1. 先作答

退款工具应该分到哪一级？

- A. 只读
- B. 写入
- C. 危险，必须人工确认

<details><summary>答案与解析</summary>

**正确答案：C**。退款有资金副作用，必须人工确认并二次校验。

</details>

### 2. 先作答

工具权限最可靠的实现位置是？

- A. Prompt 里写“不要退款”
- B. 代码层的权限判断
- C. 前端隐藏按钮

<details><summary>答案与解析</summary>

**正确答案：B**。Prompt 和前端都能被绕过，权限必须在服务端代码层。

</details>

### 3. 先作答

审计日志最应该记录什么？

- A. 只记成功
- B. 工具、参数、调用人、结果、耗时
- C. 只记 token 数

<details><summary>答案与解析</summary>

**正确答案：B**。审计要能还原谁在什么时候用什么参数做了什么，成功失败都要记。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 工具三档分级分别怎么处理？</summary>

只读自动执行；写入校验参数并记审计；危险暂停等人工确认。

</details>

<details><summary>2. 为什么工具权限不能写在 Prompt 里？</summary>

Prompt 没有强制约束力，模型可以被诱导绕过；权限必须在代码层判断。

</details>

## 动手任务

1. 列出你业务里 5 个可被 AI 调用的工具，按三档分级。
2. 给危险工具写确认页文案和二次校验规则。
3. 设计审计日志表字段。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 Agent 安全面试官。我给你一组工具清单（粘贴），一次问一个问题：哪些必须人工确认、参数怎么校验、审计怎么记、如何防提示注入越权。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 170 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day169](../Day169/README.md) ｜ [总目录](../INDEX.md) ｜ [Day171 →](../Day171/README.md)
