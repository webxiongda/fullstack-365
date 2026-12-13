# Day 294 · 复盘日：Python 八股二轮（闭卷 + 模拟面试）

> 第 42 周 · Python 八股二轮 ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-10-03（周日） ｜ 类型：复盘日

## 先说结论

**今天学完你要能做到**：闭卷复盘第 42 周：Python 基础与数据模型、asyncio 与并发、FastAPI、数据库与缓存四套高频题，错题本清零进度，以及 M42 文档和 ADR，能在"Python 后端"和"数据库与中间件"两轮模拟面试里稳定拿到 7 分以上

**为什么值得学**：下一周开始 AI 八股二轮、再往后是模拟面试冲刺和正式投递；Python 后端这块要在今天收口，后面只靠错题本每天 10 分钟维持

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 第 42 周一条主线怎么讲？
2. 本周最容易错的 3 个点？

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**复盘日（2 小时）**。**先闭卷，再看笔记**：

1. **15 分钟**：白纸默写 40 道高频题的题目（只写题目），能写出 30 道以上算记住了框架；再随机挑 5 道各说 30 秒。
2. **15 分钟**：做下面的周测，再到"复习"页把本周回忆卡过一遍。
3. **10 分钟**：错题本状态检查：还剩几道、哪类错因最多、明天要复测哪些。
4. **50 分钟**：到"面试"页做两轮模拟面试：**Python 后端**（要求面试官结合 YokeAgent 的 API 层和 Worker 提问），**数据库与中间件**（从"任务列表接口变慢怎么排查"开始）。
5. **30 分钟**：错题写进错题本，补完 M42 的验收项，写周复盘文档。

#### 本周知识地图

| 天 | 必须能说出来的 | 最常见的错 |
| --- | --- | --- |
| 288 基础与数据模型 | 名字与对象；is 与 ==；默认参数；深浅拷贝；LEGB；闭包晚绑定；装饰器与 wraps；生成器；__eq__ / __hash__；MRO 与 super | 默认参数每次新建；闭包记住的是值 |
| 289 asyncio | GIL；三种并发选型；事件循环对照 JS；Task 引用；gather 与 TaskGroup；取消要重抛；超时分层；Semaphore 与令牌桶；阻塞调用；contextvars | gather 会取消其余任务；协程调用就执行 |
| 290 FastAPI | ASGI；async def 与 def；路由顺序；参数来源；422；Depends 缓存与 yield；中间件洋葱；lifespan；CORS；任务队列与 SSE | async def 里调同步库；校验失败是 400 |
| 291 数据库与缓存 | B+ 树与最左前缀；EXPLAIN；N+1；MVCC 与隔离级别；SKIP LOCKED；短事务；Redis 结构；穿透击穿雪崩；Cache Aside；分布式锁 | 先删缓存再写库；PostgreSQL 默认可重复读 |
| 292 错题本 | 4 类错因各自的补法；1 / 3 / 7 天间隔；连续 3 次答对才移出；一页错点清单 | 只抄答案不复测 |
| 293 M42 | README 第一屏；部署图 + 时序图；ADR 五部分；新人验证；文档 CI | ADR 只写好处 |

#### 怎么判断本周过关了

- 40 道题随机抽 10 道，每道 40 秒内说清关键词并接住一层追问，至少 8 道合格。
- 错题本里 Python 相关的题，至少一半已经连续答对 2 次以上。
- 两轮模拟面试都在 7 分以上；低于 7 分的那一轮，把最差的 3 题写进错题本。
- M42 四项验收标准全部勾上，README 第一屏有关键数据。

#### 模拟面试建议

"面试"页选 **Python 后端** 时，常见的追问链："讲讲 YokeAgent 的 API 层 → 为什么用 FastAPI → async def 里能不能调 requests → 依赖注入怎么做鉴权 → Worker 怎么并发执行工具 → gather 一个失败了怎么办 → 怎么取消一个正在跑的 Run → trace_id 怎么传"。选 **数据库与中间件** 时："Run 表怎么设计 → 索引怎么建 → 多个 Worker 怎么领任务 → 隔离级别 → 配置缓存怎么保证一致 → 模型限流放在哪"。每一问尽量回到项目里的具体代码和数据。前端出身的人常被问"Python 写了多久、生产经验有多少"，如实说时间，然后用 YokeAgent 的里程碑和数据证明深度。

**面试这样答：**（被问"Agent Worker 里怎么并发执行工具并保证可取消"时的 30 秒版本）Worker 是 asyncio 的，每个 Run 是一个 Task，Run 里的并行工具调用用 gather 加 return_exceptions，失败的工具结果交给模型决定下一步，外层用 Semaphore 限制并发，每次调用用 asyncio.timeout 设超时。用户点停止时，API 写取消标记并通知 Worker，Worker cancel 这个 Run 的 Task，CancelledError 沿 await 链传播到正在进行的模型请求，finally 里释放租约、写 cancelled 状态，然后重新抛出。工具里不能有阻塞调用，同步库用 to_thread；trace_id 用 contextvars 传。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
def f(items=[]):
    items.append(1)
    return len(items)
print(f(), f(), f([]))
```

- A. 1 1 1
- B. 1 2 1
- C. 1 2 3

<details><summary>答案与解析</summary>

**正确答案：B**。默认列表被前两次调用共享；第三次传了新列表。

</details>

### 2. 先作答

asyncio.gather(a(), b()) 中 a 抛出异常，b 还在 await 中，b 会怎样？

- A. 立即被取消
- B. 继续运行直到结束
- C. 抛出 CancelledError 给调用方

<details><summary>答案与解析</summary>

**正确答案：B**。gather 不取消其余任务；需要取消用 TaskGroup。

</details>

### 3. 先作答

FastAPI 中先注册 /agents/{agent_id}（agent_id: int）再注册 /agents/me，请求 /agents/me 得到？

- A. /agents/me 的响应
- B. 422
- C. 404

<details><summary>答案与解析</summary>

**正确答案：B**。按注册顺序匹配，"me" 转 int 失败返回 422。

</details>

### 4. 先作答

复合索引 (tenant_id, status, created_at)，下面哪个查询用不上索引定位？

- A. WHERE tenant_id = 't1'
- B. WHERE tenant_id = 't1' AND status = 'done'
- C. WHERE status = 'done'

<details><summary>答案与解析</summary>

**正确答案：C**。跳过最左列，违反最左前缀。

</details>

### 5. 先作答

更新 Agent 配置后，缓存应该怎么处理？

- A. 先删缓存，再更新数据库
- B. 先更新数据库，再删除缓存，删除失败重试
- C. 更新数据库后不管缓存，等 TTL 过期

<details><summary>答案与解析</summary>

**正确答案：B**。Cache Aside 的标准写法，TTL 只做兜底。

</details>

### 6. 先作答

错题本里一道题连续答对 2 次后第 3 次答错了，按今天的规则？

- A. 保持 2 次，明天再测
- B. 计数清零，1 天后重新开始
- C. 直接移出错题本

<details><summary>答案与解析</summary>

**正确答案：B**。任何一次答错都清零，这样才能保证真的稳住了。

</details>

### 7. 先作答

M42 的 ADR 里，"后果"部分最容易漏掉什么？

- A. 决策日期
- B. 代价和需要重新评估的条件
- C. 作者名字

<details><summary>答案与解析</summary>

**正确答案：B**。只写好处的 ADR 没有说服力。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 第 42 周一条主线怎么讲？</summary>

四套高频题（基础、asyncio、FastAPI、数据库缓存）闭卷过一遍 → 错题按错因分类、间隔复测清零 → M42 用 README、架构图和 ADR 把项目讲清楚。

</details>

<details><summary>2. 本周最容易错的 3 个点？</summary>

gather 不会取消其余任务；async def 里调同步库会阻塞事件循环；先删缓存再写库会回填旧值。（写出你自己的版本）

</details>

## 动手任务

写周复盘文档 `yoke-agent/docs/review/week42.md` 并 push：① 40 道题的自评表（题目、分数、错因），低于 2 分的标红；② 错题本状态：总数、本周清零数、剩余题按错因分布、下周复测计划；③ 两轮模拟面试的分数和最差的 3 题；④ M42 的完成情况和"新人从零跑起来"的验证记录；⑤ 下周 AI 八股二轮（LLM、RAG、Agent 与 MCP、Agent 工程化）的复习顺序。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是 AI Agent 平台公司的 Python 后端面试官，对我做 30 分钟综合模拟面试。我是 7 年以上前端转 Python / Agent 方向，项目是 YokeAgent（FastAPI API 层 + asyncio Worker + PostgreSQL + Redis）。范围：Python 基础与数据模型、asyncio 与并发、FastAPI、数据库与缓存。规则：从"讲讲 YokeAgent 的 API 层和 Worker 是怎么写的"开始，一次只问一个问题，每个回答追问 2～3 层，中间插一道"看代码说输出"（闭包或可变默认参数）和一道排查题（接口变慢）；我答完不要马上给答案，最后统一打分（满分 10 分），列出最差的 3 个点，并告诉我分别该回去看哪一周的内容。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day293](../Day293/README.md) ｜ [总目录](../INDEX.md) ｜ [Day295 →](../Day295/README.md)
