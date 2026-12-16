# Day 042 · 复盘日：Spring Boot 分层与接口规范（闭卷 + 模拟面试）

> 第 6 周 · Spring Boot 分层与接口规范 ｜ 阶段 P1 · Q1 · Java 业务极速站稳
> 日期：2027-01-31（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 6 周「Spring Boot 分层与接口规范」，能讲清 5 个主题并说出本周项目证据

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
- `node study-days/day.js 42`：打开今天的 README 和任务
- `node study-days/day.js 42 done`：做完后标记完成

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
我是 8 年前端，正在学「第 42 天：复盘日：Spring Boot 分层与接口规范（闭卷 + 模拟面试）」，阶段目标：闭卷复盘第 6 周「Spring Boot 分层与接口规范」，能讲清 5 个主题并说出本周项目证据。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 4 个问题：

1. Spring Boot 配置加载优先级？
2. @Value 和 @ConfigurationProperties 怎么选？
3. 数据库密码应该放在哪？
4. 为什么要分层？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**今天不学新知识**，把第 6 周「Spring Boot 分层与接口规范」闭卷过一遍。判断标准只有一个：能不能不看资料，把下面 5 个主题讲给一个前端同事听。

#### 本周知识地图

1. 配置文件、Profile 与环境隔离
2. Controller / Service / Manager / Mapper 分层
3. 拦截器、过滤器与 CORS
4. 统一返回体与全局异常处理
5. Swagger / Knife4j 与接口契约

#### 闭卷三问（先作答，再看回忆卡）

1. Spring Boot 配置加载优先级？
2. @Value 和 @ConfigurationProperties 怎么选？
3. 数据库密码应该放在哪？

#### 复盘流程（2 小时）

1. 30 分钟：闭卷做下面的 5 道题，不查资料。
2. 30 分钟：把错题和没讲清的概念写成 3 条「下周要补」。
3. 30 分钟：更新项目页 / 简历：这周新增了什么证据、什么数据。
4. 30 分钟：做一轮 AI 模拟面试，重点讲这周的项目和取舍。

#### 下周预习

下周主题是「MySQL 基础与索引」。先花 10 分钟看标题，写下 3 个你猜会讲的问题，带着问题上课。

**面试这样答：**我能把「Spring Boot 分层与接口规范」讲成一条线：为什么需要、怎么做、失败了怎么办、在 140 万用户业务里怎么取舍。每个点都有一个项目或数据作为证据。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
application.yml:      server.port: 8080
application-prod.yml: server.port: 80
启动：java -jar app.jar --spring.profiles.active=prod --server.port=9000
最终端口是？
```

- A. 8080
- B. 80
- C. 9000

<details><summary>答案与解析</summary>

**正确答案：C**。命令行参数优先级最高，覆盖 profile 文件和默认文件。

</details>

### 2. 看代码，猜输出

```python
@GetMapping("/{id}")
public UserEntity get(...) { return mapper.selectById(id); }
// 这样写最大的问题是？
```

- A. 性能差
- B. 把密码哈希等内部字段直接返回给前端
- C. 编译不通过

<details><summary>答案与解析</summary>

**正确答案：B**。Entity 和表字段一一对应，含敏感字段。应该转成 VO 再返回。

</details>

### 3. 先作答

allowCredentials(true) 同时 allowedOrigins("*")，会怎样？

- A. 所有域名都能带 Cookie 访问
- B. Spring 处理跨域请求时抛 IllegalArgumentException，必须写具体域名或改用 allowedOriginPatterns

<details><summary>答案与解析</summary>

**正确答案：B**。规范禁止带凭证时用通配符。Spring 在处理跨域请求、校验 CORS 配置时直接抛 IllegalArgumentException，请求返回 500，轮不到浏览器拒绝。需要多个域名时用 allowedOriginPatterns。

</details>

### 4. 先作答

同时有 @ExceptionHandler(BizException.class) 和 @ExceptionHandler(Exception.class)，抛出 NotFoundException extends BizException，由哪个处理？

- A. Exception 那个
- B. BizException 那个
- C. 两个都执行

<details><summary>答案与解析</summary>

**正确答案：B**。选继承关系最近的处理器。

</details>

### 5. 先作答

自定义注解没加 @Retention(RetentionPolicy.RUNTIME)，运行时 m.getAnnotation(Op.class) 返回？

- A. 正常拿到注解
- B. null

<details><summary>答案与解析</summary>

**正确答案：B**。默认保留策略是 CLASS，注解在字节码里但运行时反射读不到。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Spring Boot 配置加载优先级？</summary>

命令行参数 &gt; 系统属性 &gt; 环境变量 &gt; application-{profile}.yml &gt; application.yml，高的覆盖低的同名配置。

</details>

<details><summary>2. @Value 和 @ConfigurationProperties 怎么选？</summary>

零散值用 @Value；一组配置用 @ConfigurationProperties，类型安全、能加校验、有 IDE 提示。

</details>

<details><summary>3. 数据库密码应该放在哪？</summary>

不进 Git。yml 只写占位符，用环境变量、配置中心或 K8s Secret 注入。

</details>

<details><summary>4. 为什么要分层？</summary>

职责单一、方便测试和复用，换数据库或换接口形式时只改一层，上层依赖下层接口。

</details>

## 动手任务

1. 闭卷做 5 道题，错题写进 mistakes.md。
2. 写 300 字周复盘：学会了什么、哪里卡住、下周怎么改。
3. 更新项目页 M6 的证据；做一轮模拟面试。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是资深技术面试官。今天复盘第 6 周「Spring Boot 分层与接口规范」，范围是：配置文件、Profile 与环境隔离；Controller / Service / Manager / Mapper 分层；拦截器、过滤器与 CORS；统一返回体与全局异常处理；Swagger / Knife4j 与接口契约。请一次只问一个问题，先问概念，再追项目里的落地和失败场景。我答完你再指出漏洞，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 4 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day041](../Day041/README.md) ｜ [总目录](../INDEX.md) ｜ [Day043 →](../Day043/README.md)
