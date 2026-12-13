# Day 056 · 复盘日：异步任务与部署（闭卷 + 模拟面试）

> 第 8 周 · 异步任务与部署 ｜ 阶段 P1 · Python 后端基本盘
> 日期：2027-02-07（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 8 周，并做阶段一总复盘：确认自己能独立写出并上线一个带鉴权、数据库、缓存、异步任务的 FastAPI 服务

**为什么值得学**：阶段一的目标是"保底能当 Python 后端干活"；把 8 周的知识串成一条请求链路讲清楚，阶段二加上 LLM 之后才不会地基不稳

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 用 1 分钟介绍 YokeAgent 阶段一的后端骨架
2. 本周最容易错的 3 个点？
3. 阶段一你最薄弱的一块是什么，打算怎么补？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**复盘日（约 2.5 小时）**，比平时多 30 分钟，用来做阶段一总复盘。**全程先闭卷**：

1. **10 分钟**：白纸画出 M8 的部署架构：用户 → Nginx → api → PostgreSQL / Redis → 队列 → worker，标出每个箭头上用的协议和端口。
2. **15 分钟**：做下面的周测，再到"复习"页过本周回忆卡。
3. **20 分钟**：**阶段一总复盘**：对着下面的"阶段一知识地图"，每周用一句话说出最核心的点，说不出来的标红。
4. **40 分钟**：到"面试"页先做一轮 **项目深挖**（讲 YokeAgent 后端骨架），再做一轮 **Python 后端**。
5. **15 分钟**：写阶段一总结，标红的知识点加进复习卡，补完 M8 没做完的验收项。

#### 第 8 周知识地图

| 天 | 必须能说出来的 | 最常见的错 |
| --- | --- | --- |
| 50 任务队列 | API 落库 + 投递 + 202，Worker 执行；Broker / Worker / 结果后端；Celery vs arq 选型理由 | 长任务放在请求里同步跑；先投递再落库 |
| 51 重试与幂等 | 只重试临时错误；指数退避 + 抖动 + 上限；三层幂等；死信与重放 | 422 也重试；Worker 里 sleep 等重试；以为消息只会到一次 |
| 52 Docker | 层缓存顺序；slim + 非 root + exec 格式 CMD；compose 服务名通信；healthcheck + service_healthy | 容器里连 localhost；COPY . 放在装依赖前；.env 打进镜像 |
| 53 Linux 与 Nginx | 进程 → 端口 → 日志 → 资源；反代传真实 IP；SSE 关缓冲调超时；502 vs 504；location 匹配 | proxy_pass 结尾斜杠；SSE 被缓冲；限流拿到的全是 Nginx 的 IP |
| 54 CI/CD | ruff → pytest → 构建（sha tag）→ 部署 → 冒烟 → 回滚；Secrets；迁移向前兼容 | 只用 latest 无法回滚；冒烟只看状态码不看版本 |

#### 阶段一知识地图（第 1～8 周）

| 周 | 主题 | 一句话核心 | 里程碑 |
| --- | --- | --- | --- |
| 1 | Python 速通 | uv 管理环境；真假值、可变默认参数、作用域和 import 与 JS 的差异 | M1 仓库初始化 |
| 2 | Python 进阶语法 | dataclass、魔术方法、生成器 yield、装饰器、with 与异常 | M2 领域模型 Agent / Task / Run / Step |
| 3 | 类型系统与工程化 | 类型注解 + Protocol；Pydantic 在边界校验；pytest fixture / 参数化；ruff | M3 Agent 配置 Schema |
| 4 | 并发与 asyncio | GIL 下 IO 密集用 asyncio；gather / TaskGroup；超时与取消；Semaphore 限并发 | M4 异步执行器原型 |
| 5 | FastAPI | 路由 + Pydantic 模型；Depends 依赖注入；统一异常；lifespan | M5 Agent / Task 接口 |
| 6 | PostgreSQL 与 ORM | 约束与 JSONB；索引与 EXPLAIN；SQLAlchemy 2.0 async；Alembic 迁移与事务 | M6 接入 PostgreSQL |
| 7 | 鉴权与 Redis | JWT、RBAC、租户隔离；缓存三问题与一致性；分布式锁与限流 | M7 用户、JWT 与 RBAC |
| 8 | 异步任务与部署 | 队列 + 重试 + 幂等 + 死信；Docker、Nginx、CI/CD 上线 | M8 异步任务 + 部署上线 |

#### 阶段一达标自测（对照阶段目标"能独立写出带鉴权、数据库、缓存、异步任务的 FastAPI 服务，并部署上线"）

- 不看资料，能用 30 分钟从零搭一个有登录、一张业务表、一个缓存接口的 FastAPI 项目。
- 能把"一个请求从浏览器到数据库再返回"的全链路讲 3 分钟：Nginx → uvicorn → 中间件 → Depends 鉴权 → repository 带 tenant_id → Redis / PostgreSQL → 响应模型。
- YokeAgent 公网健康检查能访问，CI 是绿的，M1～M8 的验收标准都勾上了。
- 做不到的项写进下周计划，阶段二第 1 周每天抽 20 分钟补。

#### 模拟面试建议

第一轮选 **项目深挖**：准备一段 1 分钟的 YokeAgent 后端骨架介绍，结构是"做了什么 → 架构怎么分层 → 一个难点和取舍 → 结果（可以访问的地址、测试覆盖）"。第二轮选 **Python 后端**，重点会被问到 asyncio、FastAPI 依赖注入、事务、幂等。时间够再做一轮 **数据库与中间件**，把第 7 周的 Redis 再过一遍。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 先作答

用户点击"生成报告"，生成需要 40 秒，接口应该怎么设计？

- A. 同步执行完再返回 200
- B. 先落库再投递任务，返回 202 和 task_id，前端轮询或订阅进度
- C. 前端把超时调到 60 秒

<details><summary>答案与解析</summary>

**正确答案：B**。长任务放在请求里会占住连接、容易超时，也无法重试。API 只投递，Worker 执行。

</details>

### 2. 先作答

消息队列是"至少一次投递"，发邮件任务怎么防止重复发送？

- A. 把队列设置成只投递一次
- B. 消费端做幂等：业务结果和幂等键同一事务写入，重复消息直接跳过
- C. 减少 Worker 数量

<details><summary>答案与解析</summary>

**正确答案：B**。绝大多数队列做不到恰好一次，可靠的做法是让消费端幂等。

</details>

### 3. 先作答

下面哪个 Dockerfile 写法能让"只改源码"时不重装依赖？

- A. COPY . . 然后 RUN uv sync
- B. COPY pyproject.toml uv.lock ./ → RUN uv sync → COPY src ./src
- C. RUN uv sync 写在 FROM 之前

<details><summary>答案与解析</summary>

**正确答案：B**。依赖清单不变时，安装依赖那层命中缓存；源码在后面复制，只影响后面的层。

</details>

### 4. 先作答

部署后 SSE 接口每次正好 60 秒断开，Nginx 日志是 504，改哪里？

- A. proxy_read_timeout 调大
- B. client_max_body_size 调大
- C. 把 listen 改成 8080

<details><summary>答案与解析</summary>

**正确答案：A**。proxy_read_timeout 默认 60 秒，长连接要调大，同时关掉 proxy_buffering。

</details>

### 5. 先作答

冒烟检查时 /health 返回 200，但 version 是上一个版本，应该？

- A. 判定部署成功
- B. 判定失败并回滚，说明新容器没有起来
- C. 再等一天

<details><summary>答案与解析</summary>

**正确答案：B**。旧容器还在响应会让只看状态码的检查误判成功，必须核对版本号。

</details>

### 6. 看代码，猜输出

```python
# 第 55 天代码
move("t_ok", "succeeded", "running")
```

- A. 返回 True
- B. 返回 False
- C. 抛 ValueError：非法流转 succeeded -&gt; running

<details><summary>答案与解析</summary>

**正确答案：C**。状态机里 succeeded 没有合法的下一状态，直接拒绝，防止已完成的任务被重放。

</details>

### 7. 先作答

阶段一回顾：FastAPI 里"测试时把真实数据库换成内存实现"靠的是？

- A. 全局变量
- B. Depends 依赖注入 + app.dependency_overrides
- C. 改源码

<details><summary>答案与解析</summary>

**正确答案：B**。依赖注入让存储层可替换，这是 M5 起就定下的分层设计。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 用 1 分钟介绍 YokeAgent 阶段一的后端骨架</summary>

FastAPI 分 router / service / repository 三层，PostgreSQL + Alembic 管数据，JWT + RBAC + tenant_id 做鉴权和隔离，Redis 做缓存和限流，arq Worker 执行任务并带重试、死信和幂等，docker compose 部署在 ECS，GitHub Actions 跑 ruff + pytest。

</details>

<details><summary>2. 本周最容易错的 3 个点？</summary>

消息至少投递一次所以任务必须幂等；容器里的 localhost 是容器自己；SSE 经过 Nginx 要关缓冲调超时。（写出你自己的版本）

</details>

<details><summary>3. 阶段一你最薄弱的一块是什么，打算怎么补？</summary>

（写出你自己的答案：哪一周、哪个知识点、阶段二第 1 周哪天补）

</details>

## 动手任务

在 `yoke-agent/docs/review/` 下写两份文档并 push：① `week08.md`：本周周测和模拟面试的错题（错在哪 + 正确说法）、M8 验收完成情况；② `phase1.md` 阶段一总结：一张架构图（可以用 Mermaid）、8 个里程碑完成情况表、1 分钟项目介绍稿、最薄弱的 3 个知识点和补强计划、阶段二（LLM 应用）的目标。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一位武汉 AI 应用公司的后端面试官，现在对我做 25 分钟的综合模拟面试，背景是我刚完成一个 FastAPI 后端骨架（JWT + RBAC + 多租户、PostgreSQL + Alembic、Redis 缓存和限流、arq 异步任务带重试和死信、docker compose 部署到 ECS、GitHub Actions CI）。前 5 分钟让我做项目介绍，然后围绕异步任务可靠性、部署与回滚、缓存一致性、asyncio 原理连环追问，每个话题追问 2～3 层。一次只问一个问题，不要替我回答，最后按"技术深度 / 表达结构 / 项目真实感"三项各打 10 分并给出改进建议。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day055](../Day055/README.md) ｜ [总目录](../INDEX.md) ｜ [Day057 →](../Day057/README.md)
