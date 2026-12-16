# Day 238 · 复盘日：异步任务与部署（闭卷 + 模拟面试）

> 第 34 周 · 异步任务与部署 ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-08-15（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 34 周「异步任务与部署」，能讲清 5 个主题并说出本周项目证据

**为什么值得学**：不复盘就会“学过但讲不出”；面试考的是提取和表达，不是重读

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 4 个问题：

1. 为什么要用任务队列？
2. Celery 和 arq 怎么选？
3. Celery 的 acks_late 是干什么的？
4. 重试策略怎么设计？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

**今天不学新知识**，把第 34 周「异步任务与部署」闭卷过一遍。判断标准只有一个：能不能不看资料，把下面 5 个主题讲给一个前端同事听。

#### 本周知识地图

1. 任务队列：Celery 与 arq 选型
2. 任务重试、幂等与死信
3. Dockerfile 与 docker compose
4. Linux 常用命令与 Nginx 反向代理
5. GitHub Actions CI 与部署到 ECS

#### 闭卷三问（先作答，再看回忆卡）

1. 为什么要用任务队列？
2. Celery 和 arq 怎么选？
3. Celery 的 acks_late 是干什么的？

#### 复盘流程（2 小时）

1. 30 分钟：闭卷做下面的 5 道题，不查资料。
2. 30 分钟：把错题和没讲清的概念写成 3 条「下周要补」。
3. 30 分钟：更新项目页 / 简历：这周新增了什么证据、什么数据。
4. 30 分钟：做一轮 AI 模拟面试，重点讲这周的项目和取舍。

#### 下周预习

下周主题是「LangGraph 生产化」。先花 10 分钟看标题，写下 3 个你猜会讲的问题，带着问题上课。

**面试这样答：**我能把「异步任务与部署」讲成一条线：为什么需要、怎么做、失败了怎么办、在 140 万用户业务里怎么取舍。每个点都有一个项目或数据作为证据。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
print(submit(broker, "解析 PDF", 0.06))
print(RESULTS["t1"].status)   # Worker 还没启动
```

- A. running
- B. pending
- C. succeeded

<details><summary>答案与解析</summary>

**正确答案：B**。API 只落库和投递，立刻返回；Worker 还没取走任务，状态是 pending。

</details>

### 2. 看代码，猜输出

```python
# charge 执行完、ack 前 Worker 崩溃，消息被重新投递
print("副作用:", side_effects)
```

- A. ['mail-1', 'pay-1', 'pay-1', 'llm-1']
- B. ['mail-1', 'pay-1', 'llm-1']
- C. ['mail-1', 'llm-1']

<details><summary>答案与解析</summary>

**正确答案：B**。第一次执行已经产生了副作用并写入幂等键，重新投递时消费端发现 pay-1 已处理，直接跳过，所以只扣一次。

</details>

### 3. 先作答

# 运行今天的代码，compose 的启动批次是？

- A. postgres, redis → api, worker → nginx
- B. nginx → api → postgres
- C. 全部同时启动

<details><summary>答案与解析</summary>

**正确答案：A**。拓扑排序：没有依赖的 postgres、redis 先起；依赖它们的 api、worker 第二批；依赖 api 的 nginx 最后。

</details>

### 4. 看代码，猜输出

```python
location /api/ { proxy_pass http://up/; }
请求 /api/agents，后端收到的路径是？
```

- A. /api/agents
- B. /agents
- C. /api/

<details><summary>答案与解析</summary>

**正确答案：B**。proxy_pass 带了 URI（结尾斜杠），匹配到的 /api/ 会被替换成 /。

</details>

### 5. 看代码，猜输出

```python
# 运行今天的代码：服务前 2 次返回 503
wait_healthy(url, "v1.4.2")   # 最多 5 次
```

- A. 第 1 次就成功
- B. 第 3 次成功，部署成功
- C. 5 次都失败，回滚

<details><summary>答案与解析</summary>

**正确答案：B**。前两次 503 被捕获并退避等待，第三次返回 200 且版本号匹配。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 为什么要用任务队列？</summary>

把接收请求和执行任务解耦：接口不被长任务阻塞、Worker 可单独扩容、失败可重试、能削峰和做定时任务。

</details>

<details><summary>2. Celery 和 arq 怎么选？</summary>

Celery 功能最全、Broker 多、生态大，但偏同步、配置复杂；arq 原生 asyncio、只依赖 Redis、轻量，但只做维护。全 async 小团队选 arq 并封装接口留退路。

</details>

<details><summary>3. Celery 的 acks_late 是干什么的？</summary>

任务执行完才 ack；默认取到就 ack，Worker 崩溃会丢任务。开了 acks_late 后可能重复执行，所以任务要幂等。

</details>

<details><summary>4. 重试策略怎么设计？</summary>

只重试临时错误（超时、5xx、429）；指数退避加抖动、设上限；通过延迟重新投递而不是 sleep；超过次数进死信。

</details>

## 动手任务

1. 闭卷做 5 道题，错题写进 mistakes.md。
2. 写 300 字周复盘：学会了什么、哪里卡住、下周怎么改。
3. 更新项目页 M34 的证据；做一轮模拟面试。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是资深技术面试官。今天复盘第 34 周「异步任务与部署」，范围是：任务队列：Celery 与 arq 选型；任务重试、幂等与死信；Dockerfile 与 docker compose；Linux 常用命令与 Nginx 反向代理；GitHub Actions CI 与部署到 ECS。请一次只问一个问题，先问概念，再追项目里的落地和失败场景。我答完你再指出漏洞，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 4 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day237](../Day237/README.md) ｜ [总目录](../INDEX.md) ｜ [Day239 →](../Day239/README.md)
