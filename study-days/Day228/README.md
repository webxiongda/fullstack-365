# Day 228 · 缓存穿透、击穿、雪崩与一致性

> 第 33 周 · 鉴权与 Redis ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-08-05（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能区分缓存穿透、击穿、雪崩并给出对应方案，说清"先更新库再删缓存"为什么是默认选择

**为什么值得学**：缓存三兄弟和缓存一致性是 Redis 面试出现频率最高的题；Agent 详情、模型配置被高频读取，处理不好会把数据库打挂

## 🧑‍🍼 保姆级带学（照着做就行）

> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：python，预计 1 小时。

### 开始前 1 分钟
- 终端输入 `uv --version`，没有就 `brew install uv`
- 第三方库由 `check` 按固定版本自动安装，不用手动 pip
- 在仓库根目录运行命令

### 手把手步骤
1. 5 分钟：读「先说结论」和今天的目标，合上资料用自己的话复述；说不清先看大图。
2. 10 分钟：读核心讲解，遇到名词查术语表，把不懂的 2 个问题写下来。
3. 25 分钟：打开 Day 文件夹，先猜代码输出并写下来，再按分段参考一行行敲；每 10 行运行一次。
4. 10 分钟：运行 check，和 expected.txt 逐行比对；不一致先看第一条差异。
5. 10 分钟：做 3 道自测题，错题写进 mistakes.md。
6. 10 分钟：完成动手任务，闭卷写 3 句总结：学了什么、哪里卡、明天先做什么。

### 复制即用命令
- `node study-days/day.js 228`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 228 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 228 answer`：卡住 20 分钟后再看参考代码

### 卡住了？常见报错
| 报错/现象 | 怎么排查 |
| --- | --- |
| `ModuleNotFoundError` | 用 `uv run` 或课程的 `check` 运行；不要用系统 python3 |
| `IndentationError` | 统一 4 个空格，不要 Tab 和空格混用 |
| `SyntaxError: invalid character` | 检查中文引号、全角空格、全角冒号 |
| `AttributeError` | 先 `print(type(x))` 看对象类型，再核对库版本和 API |

### 完成标准（今天算学会的证据）
- [ ] 能不看资料说出今天的目标
- [ ] 代码/任务完成并留下证据
- [ ] 3 道自测题至少对 2 道，错题已记录
- [ ] 能用自己的话向同事讲 1 分钟
- [ ] 闭卷 3 句总结写完

### 还是不会？复制这段话问 AI 教练
```text
我是 8 年前端，正在学「第 228 天：缓存穿透、击穿、雪崩与一致性」，阶段目标：能区分缓存穿透、击穿、雪崩并给出对应方案，说清"先更新库再删缓存"为什么是默认选择。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 穿透、击穿、雪崩的区别和方案？
2. 为什么是先更新数据库再删缓存？
3. 互斥锁防击穿为什么要双重检查？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 穿透 | 查一个**根本不存在**的数据，缓存永远没有，每次都打到数据库 |
| 击穿 | 一个**热点 key 刚好过期**，瞬间大量请求同时去查库 |
| 雪崩 | **大批 key 同时过期**或 Redis 整个挂了，流量全部压到数据库 |
| 布隆过滤器 | 用很少内存判断"一定不存在 / 可能存在"的数据结构，挡掉非法 id |
| singleflight | 同一个 key 的并发请求只放一个去执行，其他等它的结果，前端类比：缓存同一个进行中的 Promise |
| 延迟双删 | 改库后删一次缓存，过几百毫秒再删一次，兜住并发读回填的旧值 |

**结论**：三个问题的共同点是"缓存没挡住，流量直接压到数据库"，区别在**没挡住的原因**：穿透是数据不存在，击穿是单个热点过期，雪崩是大面积失效。对应方案分别是：**空值缓存 + 布隆过滤器**、**互斥锁 / 逻辑过期**、**随机 TTL + 高可用 + 限流降级**。

**1. 三个问题对照表**

|  | 现象 | 方案 | 今天代码里的效果 |
| --- | --- | --- | --- |
| 穿透 | 有人拿 id=-1、随机 UUID 刷接口 | ① 空值缓存（短 TTL，如 60 秒）② 布隆过滤器先判断 id 是否可能存在 ③ 参数校验 + 限流 | 100 次请求查库从 100 次降到 1 次 |
| 击穿 | 首页热门 Agent 的缓存过期那一刻 | ① 互斥锁：只放一个请求查库回填，其他等待后读缓存 ② 逻辑过期：value 里存过期时间，过期了先返回旧值，后台异步刷新 ③ 热点 key 不过期，靠主动更新 | 50 个并发查库从 50 次降到 1 次 |
| 雪崩 | 批量预热时 TTL 全是 300 秒；或 Redis 宕机 | ① TTL 加随机抖动 ② Redis 主从 + 哨兵 / 集群 ③ 本地缓存兜底 + 限流 + 降级 | 同一秒最多过期从 1000 个降到 25 个 |

**2. 互斥锁为什么要"双重检查"**：拿到锁之后先再查一次缓存。因为你在排队等锁的时候，前一个人已经查完库回填了，不检查就会再查一次库。单进程里用 `asyncio.Lock`（今天的代码）；多台机器时换成 Redis 分布式锁（明天讲）。这个模式在前端也有：并发请求同一个接口时，把进行中的 Promise 存进 Map，后来的直接 await 同一个 Promise。

**3. 缓存和数据库的一致性**：更新数据时，缓存怎么办？四种组合里只有一种是默认推荐：

| 做法 | 问题 |
| --- | --- |
| 先更新缓存，再更新库 | 库更新失败，缓存里是脏数据 |
| 先更新库，再更新缓存 | 两个并发写，可能后写的库值配上先写的缓存值；而且写了的缓存不一定有人读 |
| 先删缓存，再更新库 | 删完、改库之前，有读请求把**旧值**读出来又回填进缓存，脏数据一直留到过期 |
| **先更新库，再删缓存** | 出问题需要"读请求在改库前读到旧值，并且在删缓存之后才回填"，窗口非常小；再加 TTL 兜底 |

- 删缓存失败怎么办：重试；或者把删除动作发到消息队列；更稳的做法是订阅数据库变更日志（MySQL 用 Canal 读 binlog，PostgreSQL 用逻辑复制 / Debezium）统一删缓存。
- **延迟双删**：改库 → 删缓存 → 等 500ms → 再删一次，进一步缩小窗口，代价是多一次删除。
- 要强一致就别用缓存，或者读写都加锁，代价是性能。面试时要说出"最终一致 + TTL 兜底"这个取舍。

**4. 真实写法参考**

```
# 空值缓存：查不到也写一个占位，TTL 短
await r.set(key, "__null__", ex=60)

# 互斥锁防击穿（多机版）：SET NX PX 抢锁，抢不到就短暂等待后重读缓存
if await r.set(f"lock:{key}", token, nx=True, px=3000):
    try:
        row = await repo.get(agent_id)
        await r.set(key, json.dumps(row), ex=300 + random.randint(0, 60))   # 顺带加随机 TTL
    finally:
        await release_lock(f"lock:{key}", token)                            # 明天讲安全释放
else:
    await asyncio.sleep(0.05)
    return await get_agent(agent_id)
```

**在 YokeAgent 里**：Agent 详情接口用空值缓存防止有人拿随机 id 刷；首页"热门 Agent"列表用逻辑过期，永远先返回旧值；修改 Agent 配置时先更新 PostgreSQL 再删缓存，删除失败写日志并重试。

**面试这样答：**穿透是查不存在的数据，用空值缓存加布隆过滤器和参数校验；击穿是热点 key 过期瞬间并发查库，用互斥锁只放一个请求回源、拿锁后双重检查，或者用逻辑过期异步刷新；雪崩是大量 key 同时失效或 Redis 宕机，用随机 TTL、Redis 高可用、本地缓存和限流降级。一致性方面我默认先更新数据库再删除缓存，配合 TTL 兜底，删除失败走重试或订阅 binlog 异步删除，接受短暂的最终一致。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day46_cache_problems.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 228        # 打开这一天
node study-days/day.js 228 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day46_cache_problems.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 10 | `def query_db()` |
| 16 | `def get_no_protect()` |
| 25 | `def get_protected()` |
| 37 | `def main()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～3 行

```python
# 缓存三大问题的模拟：穿透（空值缓存）、击穿（互斥锁 / singleflight）、雪崩（随机 TTL）
import asyncio
import random
```

#### 第 2 段 · 原文件第 5～7 行

```python
NULL = "__null__"  # 空值占位：数据库里也没有的 key，缓存一个特殊值
db_hits = {"n": 0}
DB = {"a1": "客服助手"}
```

#### 第 3 段 · 原文件第 10～13 行

```python
async def query_db(key: str) -> str | None:
    db_hits["n"] += 1
    await asyncio.sleep(0.01)  # 模拟一次 10ms 的慢查询
    return DB.get(key)
```

#### 第 4 段 · 原文件第 16～22 行

```python
async def get_no_protect(cache: dict, key: str) -> str | None:
    if key in cache:
        return cache[key]
    val = await query_db(key)
    if val is not None:  # 查不到就不缓存 → 每次都打到库
        cache[key] = val
    return val
```

#### 第 5 段 · 原文件第 25～34 行

```python
async def get_protected(cache: dict, locks: dict, key: str) -> str | None:
    if key in cache:
        return None if cache[key] == NULL else cache[key]
    lock = locks.setdefault(key, asyncio.Lock())
    async with lock:  # 同一个 key 只放一个请求去查库
        if key in cache:  # 双重检查：排队进来时别人可能已经回填了
            return None if cache[key] == NULL else cache[key]
        val = await query_db(key)
        cache[key] = NULL if val is None else val  # 真实项目里空值 TTL 要短，如 60 秒
        return val
```

#### 第 6 段 · 原文件第 37～48 行

```python
async def main() -> None:
    # 1. 穿透：有人拿不存在的 id 刷接口 100 次
    db_hits["n"] = 0
    cache: dict = {}
    for _ in range(100):
        await get_no_protect(cache, "not-exist")
    print("穿透-无保护 查库次数:", db_hits["n"])
    db_hits["n"] = 0
    cache, locks = {}, {}
    for _ in range(100):
        await get_protected(cache, locks, "not-exist")
    print("穿透-空值缓存 查库次数:", db_hits["n"])
```

#### 第 7 段 · 原文件第 50～57 行

```python
    # 2. 击穿：热点 key 刚过期，50 个请求同时到达
    db_hits["n"] = 0
    await asyncio.gather(*(get_no_protect({}, "a1") for _ in range(50)))
    print("击穿-无保护 查库次数:", db_hits["n"])
    db_hits["n"] = 0
    cache, locks = {}, {}
    results = await asyncio.gather(*(get_protected(cache, locks, "a1") for _ in range(50)))
    print("击穿-互斥锁 查库次数:", db_hits["n"], "结果都一致:", set(results) == {"客服助手"})
```

#### 第 8 段 · 原文件第 59～65 行

```python
    # 3. 雪崩：1000 个 key 在同一时刻写入缓存
    rng = random.Random(42)  # 固定种子，输出可复现
    same = [300 for _ in range(1000)]
    jitter = [300 + rng.randint(0, 60) for _ in range(1000)]
    worst = lambda ttls: max(ttls.count(t) for t in set(ttls))
    print("雪崩-固定 TTL 同一秒最多过期:", worst(same))
    print("雪崩-随机 TTL 同一秒最多过期:", worst(jitter), "过期时间范围:", min(jitter), "~", max(jitter))
```

#### 第 9 段 · 原文件第 68 行

```python
asyncio.run(main())
```

### 参考输出（你的程序最后应该打印出这些）

```text
穿透-无保护 查库次数: 100
穿透-空值缓存 查库次数: 1
击穿-无保护 查库次数: 50
击穿-互斥锁 查库次数: 1 结果都一致: True
雪崩-固定 TTL 同一秒最多过期: 1000
雪崩-随机 TTL 同一秒最多过期: 25 过期时间范围: 300 ~ 360
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
for _ in range(100):
    await get_protected(cache, locks, "not-exist")
print("查库次数:", db_hits["n"])
```

- A. 查库次数: 100
- B. 查库次数: 1
- C. 查库次数: 0

<details><summary>答案与解析</summary>

**正确答案：B**。第一次查库发现不存在，写入空值占位 __null__，后面 99 次都命中占位。

</details>

### 2. 先作答

热门 Agent 的缓存过期，同一瞬间来了 50 个请求，这属于？

- A. 穿透
- B. 击穿
- C. 雪崩

<details><summary>答案与解析</summary>

**正确答案：B**。单个热点 key 过期导致的并发回源叫击穿。大量 key 一起失效才是雪崩。

</details>

### 3. 先作答

更新 Agent 名称时，哪种顺序最不容易出现长期脏数据？

- A. 先删缓存，再更新数据库
- B. 先更新数据库，再删缓存
- C. 先更新数据库，再更新缓存

<details><summary>答案与解析</summary>

**正确答案：B**。先删缓存时，并发读会在改库前把旧值回填；先改库再删缓存，出问题的时间窗口最小，再用 TTL 兜底。

</details>

### 4. 看代码，猜输出

```python
rng = random.Random(42)
ttls = [300 + rng.randint(0, 60) for _ in range(1000)]
给 TTL 加随机数主要防的是？
```

- A. 穿透
- B. 击穿
- C. 雪崩

<details><summary>答案与解析</summary>

**正确答案：C**。随机 TTL 让同一批写入的 key 分散在一分钟内过期，避免同一时刻大面积失效。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 穿透、击穿、雪崩的区别和方案？</summary>

穿透：数据不存在，用空值缓存 + 布隆过滤器；击穿：热点 key 过期，用互斥锁或逻辑过期；雪崩：大量 key 同时失效或 Redis 挂，用随机 TTL + 高可用 + 限流降级。

</details>

<details><summary>2. 为什么是先更新数据库再删缓存？</summary>

先删缓存会被并发读回填旧值；先改库再删缓存的不一致窗口最小，配合 TTL 和删除重试做到最终一致。

</details>

<details><summary>3. 互斥锁防击穿为什么要双重检查？</summary>

排队等锁期间别人可能已经回填了缓存，拿到锁后再查一次缓存，避免重复查库。

</details>

## 动手任务

把今天代码里的击穿方案改成**逻辑过期**：缓存 value 存 `{"data": ..., "expire_at": 时间}`，用假时钟，过期后第一个请求返回旧值并启动一个后台任务刷新（`asyncio.create_task`），其他请求也直接返回旧值。验证：50 个并发请求全部立即拿到数据，查库只有 1 次，刷新完成后再读拿到新值。交付：代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在准备 Redis 缓存相关的面试。请你扮演面试官，用连环追问的方式考我：从"缓存穿透怎么办"开始，根据我的回答一路追问到布隆过滤器的误判、空值缓存的副作用、先更新库再删缓存仍然可能不一致的具体时序。每次只问一个问题，我答完你再指出不严谨的地方，不要直接给标准答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 228 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day227](../Day227/README.md) ｜ [总目录](../INDEX.md) ｜ [Day229 →](../Day229/README.md)
