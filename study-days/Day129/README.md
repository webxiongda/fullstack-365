# Day 129 · Fallback 与模型路由

> 第 19 周 · 模型网关 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-04-28（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：按问题复杂度路由模型，并配置 Fallback：简单问题走便宜模型，复杂问题走旗舰，主模型挂了自动切换

**为什么值得学**：140 万用户不可能全走旗舰模型；面试会问“模型路由怎么选、Fallback 怎么做、哪些错误能切换”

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
- `node study-days/day.js 129`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 129 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 129 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 129 天：Fallback 与模型路由」，阶段目标：按问题复杂度路由模型，并配置 Fallback：简单问题走便宜模型，复杂问题走旗舰，主模型挂了自动切换。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 模型路由最开始的规则可以怎么定？
2. Fallback 对哪些错误生效？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 模型路由 | 按任务类型/长度/难度选择不同模型 |
| Fallback | 主模型失败时切到备用模型 |
| 复杂度判断 | 先用规则或小模型分类，再路由 |
| 成本/效果权衡 | 简单任务小模型够用，复杂推理才用旗舰 |
| 降级提示 | 所有模型都失败时返回人工入口或缓存答案 |

#### 1. 路由规则先简单后智能

一开始用规则：长度超过阈值、包含“推理/方案/对比”走旗舰，其余走小模型；再按评测数据调整。路由错误比模型错误更常见，要打点记录。

#### 2. Fallback 只对可重试错误

主模型超时/5xx 才切备用；400 参数错切了也没用。切换要记录原因和次数，避免主模型长期挂着却无人发现。

#### 3. 代码在做什么

短问题路由 cheap，长问题路由 flagship；模拟 flagship 不可用时自动 fallback 到 cheap。

**面试这样答：**我按问题长度/意图规则先做模型路由，简单问题走小模型、复杂推理走旗舰；主模型超时或 5xx 时自动 Fallback 到备用模型，400/403 不切换。路由与 Fallback 都打点记录，并用评测集验证效果没变差。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.java` | 完整参考代码，运行输出就是课程真实输出 |
| `Day129Route.java` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 129        # 打开这一天
node study-days/day.js 129 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
java Day129Route.java
```

### 分段参考（共 3 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```java
public class Day129Route {
    static String route(String q) {
        return q.length() > 10 || q.contains("推理") ? "flagship" : "cheap";
    }
```

#### 第 2 段 · 原文件第 6～9 行

```java
    static String call(String model, boolean fail) {
        if (fail) throw new RuntimeException(model + " unavailable");
        return model + " answer";
    }
```

#### 第 3 段 · 原文件第 11～21 行

```java
    public static void main(String[] args) {
        for (String q : new String[]{"你好", "帮我推理一下 140 万用户缓存方案"}) {
            String model = route(q);
            try {
                System.out.println(q + " -> " + model + " -> " + call(model, model.equals("flagship")));
            } catch (RuntimeException e) {
                System.out.println(q + " -> fallback -> " + call("cheap", false));
            }
        }
    }
}
```

### 参考输出（你的程序最后应该打印出这些）

```text
你好 -> cheap -> cheap answer
帮我推理一下 140 万用户缓存方案 -> fallback -> cheap answer
```

## 自测题（先作答，再点开答案）

### 1. 先作答

简单问候类问题最适合路由到？

- A. 旗舰模型
- B. 便宜的小模型
- C. 人工

<details><summary>答案与解析</summary>

**正确答案：B**。简单任务小模型足够，成本和延迟都更低。

</details>

### 2. 先作答

主模型返回 400 参数错误，应该 Fallback 吗？

- A. 应该，所有错误都切
- B. 不应该，切了也会 400
- C. 应该无限重试

<details><summary>答案与解析</summary>

**正确答案：B**。Fallback 只对超时/5xx；参数错要修请求。

</details>

### 3. 先作答

为什么要记录路由和 Fallback 次数？

- A. 为了日志好看
- B. 发现主模型长期故障、评估路由准确率
- C. 减少 token

<details><summary>答案与解析</summary>

**正确答案：B**。没有埋点就不知道主模型挂了多久、路由有没有选错。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 模型路由最开始的规则可以怎么定？</summary>

按问题长度、关键词（推理/方案/对比）路由，简单走小模型，复杂走旗舰，再用评测调整。

</details>

<details><summary>2. Fallback 对哪些错误生效？</summary>

超时、429、5xx 等可重试错误；400/401/403 不切换。

</details>

## 动手任务

1. 运行代码，观察短问题和长问题走了哪个模型。
2. 加一个“普通问题但 cheap 失败就降级人工”的分支。
3. 写出你会打点的 3 个路由指标。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是模型网关面试官。一次问一个问题：路由规则怎么定、Fallback 怎么防抖动、怎么验证路由没降低效果、成本降了多少。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 129 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day128](../Day128/README.md) ｜ [总目录](../INDEX.md) ｜ [Day130 →](../Day130/README.md)
