# Day 127 · OpenAI 兼容协议与多厂商适配

> 第 19 周 · 模型网关 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-26（周一） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：用一个统一接口适配多家模型，业务代码只依赖接口，不关心厂商差异

**为什么值得学**：大厂 AI 平台都会做模型网关；面试问“怎么接入多家模型、怎么切换”，答“用适配器 + 统一契约”

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 模型网关用什么模式隔离厂商差异？
2. 网关层通常收口哪些能力？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 模型网关 | 统一收口多模型接入、鉴权、重试、计费的一层 |
| 适配器 | 把各厂商不同的请求/响应转成统一格式 |
| 统一契约 | 所有模型都实现同一个 chat(messages) 接口 |
| 厂商差异 | 字段名、结束原因、流式格式不同 |
| 可替换 | 换模型不改业务代码，只改配置 |

#### 1. 业务不应该认识厂商

如果 Controller 里到处写 `if (provider == 通义)`，换模型要改一片代码。网关定义 `ModelClient.chat()`，每个厂商写一个实现类适配，业务只拿接口。

#### 2. 网关还要做什么

鉴权、限流、超时、重试、Fallback、用量统计、敏感词、缓存都在这一层收口。业务层只关心“给我答案”。

#### 3. 代码映射

今天用 Cheap/Flagship 两个实现模拟两家厂商，`call()` 只依赖 `Client` 接口。真实项目用 Spring AI 的 ChatClient + 多 Model 配置。

**面试这样答：**模型网关用适配器模式统一各家协议，业务只依赖统一的 chat 接口；重试、超时、Fallback、计费、限流都在网关收口，换模型只改配置不改业务代码。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day127Adapter.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 127        # 打开这一天
node study-days/day.js 127 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day127Adapter.java
```

### 分段参考（共 3 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```java
public class Day127Adapter {
    interface Client { String chat(String prompt); }
    static class Cheap implements Client { public String chat(String p) { return "cheap:" + p.length(); } }
    static class Flagship implements Client { public String chat(String p) { return "flagship:" + p.length(); } }
```

#### 第 2 段 · 原文件第 6～8 行

```java
    static String call(Client client, String prompt) {
        return "model=" + client.getClass().getSimpleName() + " reply=" + client.chat(prompt);
    }
```

#### 第 3 段 · 原文件第 10～15 行

```java
    public static void main(String[] args) {
        System.out.println(call(new Cheap(), "你好"));
        System.out.println(call(new Flagship(), "帮我分析 140 万用户的缓存命中率"));
        System.out.println("contract: {model, messages, stream, tools} -> {content, usage, finish_reason}");
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
model=Cheap reply=cheap:2
model=Flagship reply=flagship:18
contract: {model, messages, stream, tools} -> {content, usage, finish_reason}
```

## 自测题（先作答，再点开答案）

### 1. 先作答

模型网关最核心的价值是？

- A. 让模型更快
- B. 统一多厂商接入和治理，业务不感知差异
- C. 替代数据库

<details><summary>答案与解析</summary>

**正确答案：B**。网关收口接入、鉴权、重试、计费，业务只依赖统一接口。

</details>

### 2. 先作答

换模型时最理想的改动范围是？

- A. 改 Controller 业务流程
- B. 只改网关配置/适配器
- C. 重写前端

<details><summary>答案与解析</summary>

**正确答案：B**。业务依赖接口，适配器隔离厂商差异。

</details>

### 3. 先作答

下面哪项不适合放网关层？

- A. 限流
- B. 用量统计
- C. 业务订单状态机

<details><summary>答案与解析</summary>

**正确答案：C**。订单状态机是业务逻辑，不属于模型网关。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 模型网关用什么模式隔离厂商差异？</summary>

适配器模式 + 统一 chat 接口，业务不感知厂商字段和流式差异。

</details>

<details><summary>2. 网关层通常收口哪些能力？</summary>

鉴权、限流、超时重试、Fallback、用量计费、缓存、安全。

</details>

## 动手任务

1. 运行代码，给 Client 加一个 stream() 方法，打印模拟流式。
2. 写一张表：3 家厂商在 messages/stream/tool 字段上的差异。
3. 画出业务 → 网关 → 模型的调用图。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 AI 平台面试官。一次问一个问题：多模型怎么适配、统一契约怎么定、流式怎么做、换模型怎么灰度。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 127 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day126](../Day126/README.md) ｜ [总目录](../INDEX.md) ｜ [Day128 →](../Day128/README.md)
