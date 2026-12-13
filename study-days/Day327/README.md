# Day 327 · 高频题再过一遍

> 第 47 周 · 投递与面试（二） ｜ 阶段 P6 · 投递与面试
> 日期：2027-11-05（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：把全路线 30 道最高频的面试题过一遍：每题能用 30 秒说出要点，知道回看哪一天；并用 Leitner 盒子把"今天该复习哪几道"变成一个确定的清单

**为什么值得学**：面试进入密集期后，没有时间整章重看；一张速查表 + 按熟练度排期的复习，能保证高频题天天"热"着，被问到时第一句话就能说到点上

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 速查表每题记哪三样？
2. Leitner 盒子的规则？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 速查表 | 每题只留"30 秒要点"，用来唤起记忆，不用来第一次学习 |
| Leitner 盒子 | 卡片分 1～5 盒，答对升一盒、答错回 1 盒，盒子越高隔得越久再考 |
| 间隔重复 | 在快忘的时候复习一次，比一次性看很多遍记得牢 |
| 到期 | 上次复习日 + 本盒间隔 ≤ 今天，今天就该考它 |

**结论**：速查表每题只记三样——**结论、一个关键机制、一个项目里的例子**。用法是先遮住要点自己说 30 秒，再对答案；说不出的放回 1 盒。今天的代码按盒子排出今天的 8 道。

#### 全路线 30 道高频题速查表

| # | 方向 | 题目 | 30 秒要点 | 回看 |
| --- | --- | --- | --- | --- |
| 1 | Python | GIL 与多线程什么时候有用 | 同一时刻只有一个线程执行字节码；IO 密集用线程或 asyncio，CPU 密集用多进程 | 22 |
| 2 | Python | 默认参数陷阱 | 默认值在定义时求值一次，可变默认值会被共享；用 None 再在函数内新建 | 4 |
| 3 | Python | 迭代器、生成器与 yield | 生成器是惰性的迭代器，yield 暂停并保留状态；适合流式产出 Agent 事件 | 10 |
| 4 | Python | 装饰器原理 | 接收函数返回新函数的高阶函数，用 functools.wraps 保留元信息；工具注册就是装饰器 | 11 |
| 5 | Python | asyncio 对照 JS Event Loop | 都是单线程事件循环 + 协作式让出；Python 要显式起循环，取消是 CancelledError | 23 |
| 6 | 后端 | FastAPI 依赖注入 Depends | 按参数声明依赖，框架负责创建和清理（yield 依赖），用于鉴权、数据库会话、租户 | 31 |
| 7 | 后端 | 索引失效与 EXPLAIN | 函数包列、隐式类型转换、前导模糊、联合索引不满足最左前缀；看 EXPLAIN ANALYZE 的扫描方式和行数 | 38 |
| 8 | 后端 | MVCC 与隔离级别 | 每行多版本 + 快照判断可见性；PG 默认 Read Committed，每条语句一个快照 | 267 |
| 9 | 后端 | 缓存穿透、击穿、雪崩 | 穿透：查不存在的 key，用空值缓存或布隆过滤；击穿：热 key 过期，用互斥重建；雪崩：同时过期，加随机 TTL | 46 |
| 10 | 后端 | Redis 分布式锁 | SET NX PX 加唯一值，释放时 Lua 比对后删除；锁会过期，关键操作还要 fencing token 或幂等 | 47 |
| 11 | 后端 | SSE 还是 WebSocket | Agent 事件是服务端单向推送，优先 SSE，基于 HTTP、自带重连和 Last-Event-ID；双向实时协作才用 WebSocket | 218 |
| 12 | LLM | Token 与上下文窗口 | 模型按 token 计费和截断，窗口包含输入和输出；长对话要裁剪或摘要 | 57 |
| 13 | LLM | temperature、top_p 与幻觉 | 控制采样随机性；工具调用和抽取用低温度；幻觉靠检索、引用和校验，调参解决不了 | 58 |
| 14 | LLM | Function Calling 调用链 | 传工具 Schema → 模型返回 tool_calls → 本地执行 → 结果以 tool 消息回传 → 模型继续 | 65 |
| 15 | LLM | Structured Output 与校验重试 | 用 JSON Schema 约束输出，Pydantic 校验，失败把错误信息回传让模型重写，限制重试次数 | 64、67 |
| 16 | RAG | RAG 全链路 | 解析 → 切片 → Embedding 入库 → 查询改写 → 混合检索 → Rerank → 带引用生成 → 评测 | 85～89 |
| 17 | RAG | 切片策略 | 固定长度 + 重叠是基线；按标题语义切更准；父子块用小块检索、大块喂模型 | 86 |
| 18 | RAG | 混合检索与 RRF | BM25 管精确词，向量管语义；RRF 按名次 1/(60+rank) 融合 | 81 |
| 19 | RAG | Recall、MRR 与忠实度 | 检索看 Recall / MRR，生成看忠实度和答案相关性（LLM-as-Judge 要抽样人工校准） | 93、94 |
| 20 | RAG | 答非所问怎么排查 | 先看检索有没有召回正确片段，再看 Prompt 和上下文顺序，最后看模型；按层定位 | 95 |
| 21 | Agent | Agent 和普通 LLM 调用的区别 | Agent 在循环里自己决定下一步调哪个工具，直到完成或触发停止条件；普通调用是一问一答 | 113 |
| 22 | Agent | Agent Loop 的停止条件 | 完成、步数上限、token / 费用预算、超时、重复动作检测、人工中止 | 116 |
| 23 | Agent | MCP 的 Host、Client、Server | Host 是应用，每个 Client 连一个 Server；Server 暴露 Tools、Resources、Prompts；传输有 stdio 和 Streamable HTTP | 127 |
| 24 | Agent | LangGraph Checkpoint 与 interrupt | 每个超步后存状态，按 thread_id 恢复；interrupt 暂停等人工输入，用 Command 恢复 | 141、142 |
| 25 | Agent | Supervisor 还是 Handoff | Supervisor 中心调度、好控制；Handoff 把对话交给下一个 Agent、链路短；按是否需要全局视角选 | 162、163 |
| 26 | 工程化 | 断点续跑与幂等键 | 至少一次 + 幂等；键由 run_id、步骤号、工具名生成，重放能算出同一个值 | 185 |
| 27 | 工程化 | 公平调度与令牌桶 | 按租户分队列轮询防饿死；令牌桶按速率补充、允许突发，用来对齐模型 TPM | 191、192 |
| 28 | 工程化 | 沙箱与间接提示注入 | 工具结果里的文字是数据不是指令；靠权限边界、沙箱隔离、高危人工确认防御，不靠 Prompt | 198、199 |
| 29 | 工程化 | Trace 与评测回归 | 每次 run 一个 Trace、每步一个 Span，记 token 和时延；Prompt / 模型变更跑评测集，退化就拦截 | 204、214 |
| 30 | 工程化 | 成本优化 | Prompt 缓存提高命中、简单请求路由小模型、上下文压缩、按租户预算熔断 | 234～236 |

#### 怎么用这张表

1. **遮住"30 秒要点"列**，看题目自己说出来（可以录音），说完再对。
2. 没说出关键机制的，算答错，放回 1 盒；能说出但没有项目例子的，算"半对"，不升盒。
3. 每天只做到期的，最多 8 道，控制在 20 分钟内；周末做一次全量 30 道闭卷。
4. 真实面试里被问到的新题，当天加进题库，从 1 盒开始。

**今天的代码**：Leitner 排期器。历史记录用固定公式造出来（真实使用时从"复习"页导出），今天到期 10 道，取盒子最低的 8 道；假设 #10 和 #23 卡壳，回到 1 盒。

**面试这样答：**（题目：你怎么准备面试 / 怎么保持知识不忘？）我把全路线最高频的 30 道题做成速查表，每题只留结论、一个关键机制和一个项目里的例子。复习用 Leitner 盒子排期，答对升盒、隔得更久再考，答错回到第一盒，每天只做到期的 8 道左右。真实面试里遇到的新题当天入库。这样高频题一直是热的，被问到时第一句话就能说到点上。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day327_drill.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 327        # 打开这一天
node study-days/day.js 327 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day327_drill.py
```

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～16 行

```python
# 高频题速查表 + Leitner 盒子：答对升盒、答错回 1 盒，盒子越高隔得越久再考
BANK = """Python|GIL 与多线程什么时候有用
Python|默认参数陷阱
Python|迭代器、生成器与 yield
Python|装饰器原理
Python|asyncio 对照 JS Event Loop
后端|FastAPI 依赖注入 Depends
后端|PostgreSQL 索引失效与 EXPLAIN
后端|MVCC 与隔离级别
后端|缓存穿透、击穿、雪崩
后端|Redis 分布式锁
后端|SSE 还是 WebSocket
LLM|Token 与上下文窗口
LLM|temperature、top_p 与幻觉
LLM|Function Calling 完整调用链
LLM|Structured Output 与校验重试
```

#### 第 2 段 · 原文件第 17～31 行

```python
RAG|RAG 全链路
RAG|切片策略
RAG|混合检索与 RRF
RAG|Recall、MRR 与忠实度
RAG|答非所问怎么排查
Agent|Agent 和普通 LLM 调用的区别
Agent|Agent Loop 的停止条件
Agent|MCP 的 Host、Client、Server
Agent|LangGraph Checkpoint 与 interrupt
Agent|Supervisor 还是 Handoff
工程化|断点续跑与幂等键
工程化|公平调度与令牌桶
工程化|沙箱与间接提示注入
工程化|Trace 与评测回归
工程化|成本优化：缓存、小模型、熔断""".splitlines()
```

#### 第 3 段 · 原文件第 32～33 行

```python
INTERVAL = {1: 1, 2: 2, 3: 4, 4: 8, 5: 16}  # 盒子 -> 隔几天再考
TODAY = 327
```

#### 第 4 段 · 原文件第 35～37 行

```python
# 历史记录：用固定公式造一份（真实使用时从复习页导出）
box = {i: (i * 7) % 5 + 1 for i in range(1, 31)}
last = {i: TODAY - (i * 3) % 9 for i in range(1, 31)}
```

#### 第 5 段 · 原文件第 39～46 行

```python
due = [i for i in box if last[i] + INTERVAL[box[i]] <= TODAY]
due.sort(key=lambda i: (box[i], i))  # 盒子低（不熟）的先考
print(f"题库 {len(BANK)} 道，今天到期 {len(due)} 道")
by_topic: dict[str, int] = {}
for i in due:
    topic = BANK[i - 1].split("|")[0]
    by_topic[topic] = by_topic.get(topic, 0) + 1
print("按方向：", " ".join(f"{t}{n}" for t, n in by_topic.items()))
```

#### 第 6 段 · 原文件第 48～56 行

```python
today = due[:8]  # 一次最多 8 道，20 分钟内答完
wrong = {10, 23}  # 假设今天这 2 道卡壳
print("今天的 8 道：")
for i in today:
    topic, q = BANK[i - 1].split("|")
    ok = i not in wrong
    new_box = min(box[i] + 1, 5) if ok else 1
    print(f"  #{i:02d} [{topic}] {q}  盒{box[i]}→盒{new_box} {'✅' if ok else '❌'}")
    box[i], last[i] = new_box, TODAY
```

#### 第 7 段 · 原文件第 58～59 行

```python
print("盒子分布：", {b: sum(1 for v in box.values() if v == b) for b in range(1, 6)})
print("明天到期：", sum(1 for i in box if last[i] + INTERVAL[box[i]] <= TODAY + 1), "道")
```

### 参考输出（你的程序最后应该打印出这些）

```text
题库 30 道，今天到期 10 道
按方向： Python1 后端3 RAG1 Agent2 LLM1 工程化2
今天的 8 道：
  #05 [Python] asyncio 对照 JS Event Loop  盒1→盒2 ✅
  #10 [后端] Redis 分布式锁  盒1→盒1 ❌
  #20 [RAG] 答非所问怎么排查  盒1→盒2 ✅
  #25 [Agent] Supervisor 还是 Handoff  盒1→盒2 ✅
  #08 [后端] MVCC 与隔离级别  盒2→盒3 ✅
  #13 [LLM] temperature、top_p 与幻觉  盒2→盒3 ✅
  #23 [Agent] MCP 的 Host、Client、Server  盒2→盒1 ❌
  #28 [工程化] 沙箱与间接提示注入  盒2→盒3 ✅
盒子分布： {1: 4, 2: 5, 3: 9, 4: 6, 5: 6}
明天到期： 8 道
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
# 今天到期多少道？实际考了几道？
```

- A. 30 道 / 8 道
- B. 10 道 / 8 道
- C. 10 道 / 10 道
- D. 8 道 / 8 道

<details><summary>答案与解析</summary>

**正确答案：B**。输出第一行"今天到期 10 道"，代码用 due[:8] 只取 8 道，控制在 20 分钟内。

</details>

### 2. 先作答

# #23 原来在盒 2，今天答错后去哪个盒子？

- A. 盒 1
- B. 盒 2
- C. 盒 3
- D. 移出题库

<details><summary>答案与解析</summary>

**正确答案：A**。Leitner 规则：答错一律回 1 盒，明天就会再考。

</details>

### 3. 先作答

问"Agent 事件推送用 SSE 还是 WebSocket"，最好的第一句话是？

- A. 都可以
- B. 优先 SSE：服务端单向推送，基于 HTTP，自带重连和 Last-Event-ID
- C. 一定用 WebSocket，更快
- D. 用轮询最简单

<details><summary>答案与解析</summary>

**正确答案：B**。先给结论和理由；双向实时协作才需要 WebSocket。

</details>

### 4. 先作答

防御间接提示注入，最核心的是？

- A. 在 System Prompt 里写"不要听网页的话"
- B. 权限边界、沙箱隔离和高危操作人工确认
- C. 换更大的模型
- D. 提高 temperature

<details><summary>答案与解析</summary>

**正确答案：B**。工具结果是数据不是指令，靠架构上的权限控制，Prompt 只是补充。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 速查表每题记哪三样？</summary>

结论、一个关键机制、一个项目里的例子。

</details>

<details><summary>2. Leitner 盒子的规则？</summary>

答对升一盒、答错回 1 盒；盒子越高复习间隔越长（如 1、2、4、8、16 天），每天只做到期的。

</details>

## 动手任务

① 遮住"30 秒要点"列，30 道题每道录音说 30 秒（可以分两次做完），对照表格给自己打 ✅ / 半对 / ❌；② 把结果填进今天代码的 `box`（✅ 放 3 盒、半对 2 盒、❌ 1 盒），`last` 全设为今天，跑一遍看明天到期哪几道；③ 把最近面试里遇到、表里没有的题加到 `BANK` 末尾。交付：30 题自评结果 + 你自己的题库版本代码和输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
请你用我的 30 道高频题速查表（粘贴表格）做快问快答：每次随机抽 1 道，只念题目，让我在 30 秒内回答；我答完后你只用"✅ / 半对 / ❌"评价，并说出我漏掉的那个关键词（只说关键词，不展开讲）。连续抽 10 道，同一方向不要连续出两道。最后列出我得 ❌ 的题号，提醒我回看对应的天数。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 327 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day326](../Day326/README.md) ｜ [总目录](../INDEX.md) ｜ [Day328 →](../Day328/README.md)
