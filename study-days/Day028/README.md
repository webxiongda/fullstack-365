# Day 028 · 复盘日：异常、Lambda 与 Stream（闭卷 + 模拟面试）

> 第 4 周 · 异常、Lambda 与 Stream ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-01-17（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 4 周「异常、Lambda 与 Stream」，能讲清 5 个主题并说出本周项目证据

**为什么值得学**：不复盘就会“学过但讲不出”；面试考的是提取和表达，不是重读

## 🧑‍🍼 保姆级带学（照着做就行）

> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：none，预计 2 小时。

### 开始前 1 分钟
- 准备一张纸/笔记，今天以闭卷、写作或项目任务为主
- 在仓库根目录运行命令
- 遇到不会的先写 3 行自己的理解，再问 AI

### 手把手步骤
1. 15 分钟：合上资料，在白纸写出本周 5 个主题和它们的关系。
2. 20 分钟：做 5 道闭卷题，不查资料；不确定的标记出来。
3. 20 分钟：翻本周课程对照，找出白纸漏掉的知识点。
4. 45 分钟：去“面试”页做一轮模拟面试，一次只答一题。
5. 20 分钟：错题写进 mistakes.md，300 字周复盘。

### 复制即用命令
- `node study-days/day.js 28`：打开今天的 README 和任务
- `node study-days/day.js 28 done`：做完后标记完成

### 卡住了？常见报错
| 报错/现象 | 怎么排查 |
| --- | --- |
| `不知道从哪开始` | 先做完成标准里的第一条，再回来做第二条 |
| `写不出来` | 先写 3 行伪代码或画一张图，再补细节 |
| `学完记不住` | 合上资料，用自己的话讲 1 分钟；讲不出的地方就是没学会 |

### 完成标准（今天算学会的证据）
- [ ] 白纸能画出本周知识地图
- [ ] 5 道闭卷题完成，错题已记录
- [ ] 模拟面试完成 1 轮
- [ ] 300 字复盘写完
- [ ] 下周先补的 2 件事已写

### 还是不会？复制这段话问 AI 教练
```text
我是 8 年前端，正在学「第 28 天：复盘日：异常、Lambda 与 Stream（闭卷 + 模拟面试）」，阶段目标：闭卷复盘第 4 周「异常、Lambda 与 Stream」，能讲清 5 个主题并说出本周项目证据。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 4 个问题：

1. 受检异常和非受检异常的区别？
2. finally 里 return 有什么问题？
3. 包装异常时要注意什么？
4. try-with-resources 的关闭顺序和异常处理？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**今天不学新知识**，把第 4 周「异常、Lambda 与 Stream」闭卷过一遍。判断标准只有一个：能不能不看资料，把下面 5 个主题讲给一个前端同事听。

#### 本周知识地图

1. 异常体系与受检异常
2. try-with-resources 与自定义异常
3. Lambda 与函数式接口
4. Stream：map / filter / collect
5. Stream：groupingBy / Optional / 并行流

#### 闭卷三问（先作答，再看回忆卡）

1. 受检异常和非受检异常的区别？
2. finally 里 return 有什么问题？
3. 包装异常时要注意什么？

#### 复盘流程（2 小时）

1. 30 分钟：闭卷做下面的 5 道题，不查资料。
2. 30 分钟：把错题和没讲清的概念写成 3 条「下周要补」。
3. 30 分钟：更新项目页 / 简历：这周新增了什么证据、什么数据。
4. 30 分钟：做一轮 AI 模拟面试，重点讲这周的项目和取舍。

#### 下周预习

下周主题是「Java 工程化与 Spring Boot 入门」。先花 10 分钟看标题，写下 3 个你猜会讲的问题，带着问题上课。

**面试这样答：**我能把「异常、Lambda 与 Stream」讲成一条线：为什么需要、怎么做、失败了怎么办、在 140 万用户业务里怎么取舍。每个点都有一个项目或数据作为证据。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
static int f() {
  try { return 1; }
  finally { System.out.print("F "); }
}
System.out.println(f());
```

- A. 1
- B. F 1
- C. 1 F

<details><summary>答案与解析</summary>

**正确答案：B**。f() 先执行完（包括 finally 打印 F），println 才拿到返回值 1 打印。

</details>

### 2. 先作答

try 块里抛了异常 E1，close() 又抛了异常 E2，最终 catch 到的是？

- A. E2，E1 丢失
- B. E1，E2 在 getSuppressed() 里
- C. 两个都会被抛出

<details><summary>答案与解析</summary>

**正确答案：B**。try-with-resources 保留主异常，把 close 的异常作为 suppressed 附加上去。

</details>

### 3. 先作答

下面哪个不是函数式接口？

- A. Runnable
- B. Comparator
- C. List

<details><summary>答案与解析</summary>

**正确答案：C**。Runnable 只有 run，Comparator 只有 compare（equals 来自 Object，不算）。List 有很多抽象方法。

</details>

### 4. 看代码，猜输出

```python
Stream.of(1, 2, 3, 4)
  .peek(x -> System.out.print(x))
  .anyMatch(x -> x == 2);
```

- A. 1234
- B. 12
- C. 2

<details><summary>答案与解析</summary>

**正确答案：B**。纵向执行 + 短路：1 不匹配，2 匹配后立刻停止，3 和 4 不会进入流水线。

</details>

### 5. 看代码，猜输出

```python
Map<Boolean, List<Integer>> m = Stream.of(1, 2, 3, 4)
  .collect(Collectors.partitioningBy(x -> x > 2));
System.out.println(m);
```

- A. {false=[1, 2], true=[3, 4]}
- B. {true=[3, 4], false=[1, 2]}
- C. [[1, 2], [3, 4]]

<details><summary>答案与解析</summary>

**正确答案：A**。partitioningBy 返回的 Map 固定先 false 后 true，两个 key 一定都在。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 受检异常和非受检异常的区别？</summary>

受检异常（Exception 中除 RuntimeException 外）编译器强制 catch 或 throws，表示可恢复的外部问题；非受检异常（RuntimeException 及子类）不强制，多是程序 bug。

</details>

<details><summary>2. finally 里 return 有什么问题？</summary>

会覆盖 try 里的返回值，还会吞掉 try 里抛出的异常，导致问题被掩盖。

</details>

<details><summary>3. 包装异常时要注意什么？</summary>

把原异常作为 cause 传进新异常，保留异常链，否则根因丢失，日志里查不到真正原因。

</details>

<details><summary>4. try-with-resources 的关闭顺序和异常处理？</summary>

按声明的相反顺序关闭；try 块和 close 都抛异常时保留主异常，close 的异常放进 suppressed。

</details>

## 动手任务

1. 闭卷做 5 道题，错题写进 mistakes.md。
2. 写 300 字周复盘：学会了什么、哪里卡住、下周怎么改。
3. 更新项目页 M4 的证据；做一轮模拟面试。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是资深技术面试官。今天复盘第 4 周「异常、Lambda 与 Stream」，范围是：异常体系与受检异常；try-with-resources 与自定义异常；Lambda 与函数式接口；Stream：map / filter / collect；Stream：groupingBy / Optional / 并行流。请一次只问一个问题，先问概念，再追项目里的落地和失败场景。我答完你再指出漏洞，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 4 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day027](../Day027/README.md) ｜ [总目录](../INDEX.md) ｜ [Day029 →](../Day029/README.md)
