# Day 035 · 复盘日：Java 工程化与 Spring Boot 入门（闭卷 + 模拟面试）

> 第 5 周 · Java 工程化与 Spring Boot 入门 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-01-24（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 5 周「Java 工程化与 Spring Boot 入门」，能讲清 5 个主题并说出本周项目证据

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
- `node study-days/day.js 35`：打开今天的 README 和任务
- `node study-days/day.js 35 done`：做完后标记完成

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
我是 8 年前端，正在学「第 35 天：复盘日：Java 工程化与 Spring Boot 入门（闭卷 + 模拟面试）」，阶段目标：闭卷复盘第 5 周「Java 工程化与 Spring Boot 入门」，能讲清 5 个主题并说出本周项目证据。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 4 个问题：

1. Maven 依赖冲突的仲裁规则？
2. dependencyManagement 和 dependencies 的区别？
3. provided 和 compile 的区别？
4. JUnit 5 的常用注解？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**今天不学新知识**，把第 5 周「Java 工程化与 Spring Boot 入门」闭卷过一遍。判断标准只有一个：能不能不看资料，把下面 5 个主题讲给一个前端同事听。

#### 本周知识地图

1. Maven 依赖与多模块
2. JUnit 5 + Mockito 单测
3. IoC / DI 与第一个 Spring Boot 项目
4. 请求参数、@RequestBody 与 DTO
5. 参数校验 Validation

#### 闭卷三问（先作答，再看回忆卡）

1. Maven 依赖冲突的仲裁规则？
2. dependencyManagement 和 dependencies 的区别？
3. provided 和 compile 的区别？

#### 复盘流程（2 小时）

1. 30 分钟：闭卷做下面的 5 道题，不查资料。
2. 30 分钟：把错题和没讲清的概念写成 3 条「下周要补」。
3. 30 分钟：更新项目页 / 简历：这周新增了什么证据、什么数据。
4. 30 分钟：做一轮 AI 模拟面试，重点讲这周的项目和取舍。

#### 下周预习

下周主题是「Spring Boot 分层与接口规范」。先花 10 分钟看标题，写下 3 个你猜会讲的问题，带着问题上课。

**面试这样答：**我能把「Java 工程化与 Spring Boot 入门」讲成一条线：为什么需要、怎么做、失败了怎么办、在 140 万用户业务里怎么取舍。每个点都有一个项目或数据作为证据。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
项目 → A → C:1.0
项目 → B → D → C:2.0
最终用哪个 C？
```

- A. C:1.0
- B. C:2.0
- C. 两个都打进 jar

<details><summary>答案与解析</summary>

**正确答案：A**。最短路径优先：C:1.0 深度 2，C:2.0 深度 3。classpath 上同一个包只能有一个版本。

</details>

### 2. 看代码，猜输出

```python
assertEquals(calc.pay(100), 90);
这行有什么不规范？
```

- A. 没问题
- B. 期望值和实际值写反了，失败信息会误导人
- C. 必须用 assertTrue

<details><summary>答案与解析</summary>

**正确答案：B**。JUnit 的签名是 assertEquals(expected, actual)。写反后失败提示会显示"expected: 程序算出的值 but was: 你写的期望值"，看报错的人会把两者理解反，去改错地方。

</details>

### 3. 先作答

启动类在 com.bear.app，UserService 在 com.bear.service。UserService 会被扫描到吗？

- A. 会
- B. 不会

<details><summary>答案与解析</summary>

**正确答案：B**。@ComponentScan 默认只扫描启动类所在包 com.bear.app 及其子包。

</details>

### 4. 先作答

直接用 UserEntity 接收注册请求，最大的风险是？

- A. 性能差
- B. 前端多传 role、id 等字段就能改掉不该改的数据
- C. 无法编译

<details><summary>答案与解析</summary>

**正确答案：B**。批量赋值（mass assignment）漏洞。DTO 只放允许前端传的字段。

</details>

### 5. 先作答

字段 @NotEmpty String name，传入 "   "（3 个空格），校验结果？

- A. 通过
- B. 失败

<details><summary>答案与解析</summary>

**正确答案：A**。@NotEmpty 只要求长度大于 0；要拦住全空白字符串用 @NotBlank。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Maven 依赖冲突的仲裁规则？</summary>

最短路径优先；路径长度相同时先声明优先。可以用 dependencyManagement 锁版本或 exclusions 排除。

</details>

<details><summary>2. dependencyManagement 和 dependencies 的区别？</summary>

dependencyManagement 只声明版本不引入；dependencies 真正引入依赖，没写版本时用 dependencyManagement 里的版本。

</details>

<details><summary>3. provided 和 compile 的区别？</summary>

都参与编译；provided 运行时由容器或环境提供，不打进包，compile 会打进包。

</details>

<details><summary>4. JUnit 5 的常用注解？</summary>

@Test、@BeforeEach / @AfterEach、@BeforeAll / @AfterAll（static）、@DisplayName、@ParameterizedTest。

</details>

## 动手任务

1. 闭卷做 5 道题，错题写进 mistakes.md。
2. 写 300 字周复盘：学会了什么、哪里卡住、下周怎么改。
3. 更新项目页 M5 的证据；做一轮模拟面试。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是资深技术面试官。今天复盘第 5 周「Java 工程化与 Spring Boot 入门」，范围是：Maven 依赖与多模块；JUnit 5 + Mockito 单测；IoC / DI 与第一个 Spring Boot 项目；请求参数、@RequestBody 与 DTO；参数校验 Validation。请一次只问一个问题，先问概念，再追项目里的落地和失败场景。我答完你再指出漏洞，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 4 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day034](../Day034/README.md) ｜ [总目录](../INDEX.md) ｜ [Day036 →](../Day036/README.md)
