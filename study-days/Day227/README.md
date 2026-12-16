# Day 227 · Redis 数据结构与缓存

> 第 33 周 · 鉴权与 Redis ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-08-04（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会选 Redis 的 5 种基本数据结构，能写出 Cache-Aside 读路径并设置合理的过期时间

**为什么值得学**：Redis 是后端面试必考中间件；YokeAgent 里的缓存、限流、分布式锁、任务队列都建在 Redis 上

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
- `node study-days/day.js 227`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 227 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 227 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 227 天：Redis 数据结构与缓存」，阶段目标：会选 Redis 的 5 种基本数据结构，能写出 Cache-Aside 读路径并设置合理的过期时间。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Redis 为什么快？
2. Cache-Aside 怎么读、怎么写？
3. 5 种基本结构各举一个用途？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Redis | 跑在内存里的键值数据库，单线程执行命令，读写一次通常不到 1 毫秒 |
| TTL | Time To Live，key 的剩余寿命，到期自动删除 |
| Cache-Aside 旁路缓存 | 读：先查缓存，没有再查库并回填；写：先改库再删缓存。最常用的缓存模式 |
| 命中率 | 命中次数 / 总读取次数，缓存有没有用就看这个数 |
| 惰性删除 + 定期删除 | Redis 删过期 key 的两种方式：访问时发现过期就删 + 后台定期随机抽查 |
| maxmemory-policy | 内存满了淘汰谁，缓存场景常用 allkeys-lru |

**结论**：Redis 快，是因为数据在内存、单线程没有锁竞争、用 IO 多路复用同时处理大量连接（和 Node 的事件循环是同一个思路）。选数据结构看**访问方式**：整体读写用 String，按字段读写用 Hash，排队用 List / Stream，去重用 Set，排行和按时间排序用 ZSet。

**1. 5 种基本结构和 YokeAgent 里的用法**

| 结构 | 常用命令 | YokeAgent 里用来干嘛 | 前端类比 |
| --- | --- | --- | --- |
| String | SET k v EX 300 / GET / INCR | Agent 详情 JSON 缓存、限流计数器、分布式锁 | localStorage 的一个 key |
| Hash | HSET / HGET / HGETALL | 一次 Run 的实时状态（status、step、tokens），只改一个字段 | 一个对象 {} |
| List | LPUSH / RPOP / BRPOP | 简单任务队列（arq 底层其实用 ZSet 按执行时间排队） | 数组 push / shift |
| Set | SADD / SISMEMBER | 已处理的幂等键、在线用户集合 | new Set() |
| ZSet | ZADD / ZINCRBY / ZREVRANGE | Agent 调用排行、按时间排序的延迟任务、滑动窗口限流 | 带分数、自动排序的 Map |

还有 Stream（带消费组的消息队列）、Bitmap（签到）、HyperLogLog（UV 估算），知道用途即可。

**2. Cache-Aside 的读写**

```
读：GET yoke:agent:a1 → 命中就返回
    → 没命中：查 PostgreSQL → SET yoke:agent:a1 <json> EX 300 → 返回
写：UPDATE agents ... → DEL yoke:agent:a1   （先改库，再删缓存，明天细讲为什么）
```

- **key 命名**：`项目:实体:id`，例如 `yoke:agent:a1`、`yoke:run:r1`。冒号分层，Redis 客户端会按层级展示，也方便按前缀排查。
- **一定要设 TTL**：没有过期时间的缓存只会越积越多，数据不一致时也没有自愈机会。详情类 5～30 分钟，配置类可以更长。
- **value 存什么**：JSON 字符串最通用；只改个别字段的用 Hash。不要存超大 value（超过 10KB 就要警惕，大 key 会阻塞单线程）。
- **TTL 返回值**：-2 表示 key 不存在，-1 表示存在但没设过期，正数是剩余秒数。今天的模拟代码按同样规则实现。

**3. 什么数据适合缓存**：读多写少（Agent 配置、模型列表）、算起来贵（统计报表）、能容忍短暂不一致。余额、库存这类强一致数据不要只靠缓存。

**4. redis-py 异步写法（项目里用这个）**

```
import json
import redis.asyncio as redis

r = redis.from_url("redis://localhost:6379/0", decode_responses=True)  # 自带连接池，全局一个实例

async def get_agent(agent_id: str) -> dict:
    key = f"yoke:agent:{agent_id}"
    if (cached := await r.get(key)) is not None:
        return json.loads(cached)
    row = await agent_repo.get(agent_id)
    await r.set(key, json.dumps(row), ex=300)
    return row

await r.hset("yoke:run:r1", mapping={"status": "running", "step": 3})
await r.zincrby("yoke:rank:calls", 1, "a1")
top = await r.zrevrange("yoke:rank:calls", 0, 9, withscores=True)
```

FastAPI 里在 lifespan 里创建客户端、关闭时 `await r.aclose()`，通过 Depends 注入，测试时换成假实现（就像今天的 MiniRedis）。

**5. 持久化一句话**：RDB 是定时快照，AOF 是记录每条写命令；缓存场景丢一点无所谓，做锁、队列时建议开 AOF everysec。第 39 周再深入集群和持久化。

**面试这样答：**Redis 基于内存、单线程执行命令、用 IO 多路复用处理连接，所以很快。常用结构有 String、Hash、List、Set、ZSet，我按访问方式选：整体缓存用 String，部分字段更新用 Hash，排行和延迟任务用 ZSet，去重用 Set。缓存用 Cache-Aside：读时未命中查库回填并设 TTL，写时先更新数据库再删除缓存；key 按"项目:实体:id"命名，所有缓存都设过期时间，并监控命中率和大 key。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day45_redis_sim.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 227        # 打开这一天
node study-days/day.js 227 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day45_redis_sim.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 5 | `class FakeClock` |
| 9 | `class MiniRedis` |
| 10 | `def __init__()` |
| 13 | `def _alive()` |
| 19 | `def set()` |
| 24 | `def get()` |
| 27 | `def ttl()` |
| 32 | `def hset()` |
| 35 | `def lpush()` |
| 38 | `def rpop()` |
| 42 | `def zincrby()` |
| 46 | `def zrevrange()` |
| 56 | `def get_agent()` |

### 分段参考（共 16 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 用 dict + 假时钟模拟 Redis 的常用结构和过期，再写一个 Cache-Aside 读路径
import json
```

#### 第 2 段 · 原文件第 5～6 行

```python
class FakeClock:
    now = 0.0  # 假时钟：测试里手动拨动，不用真的等 300 秒
```

#### 第 3 段 · 原文件第 9～11 行

```python
class MiniRedis:
    def __init__(self, clock: FakeClock) -> None:
        self.clock, self.data, self.expire_at = clock, {}, {}
```

#### 第 4 段 · 原文件第 13～17 行

```python
    def _alive(self, key: str) -> bool:
        exp = self.expire_at.get(key)
        if exp is not None and self.clock.now >= exp:  # 惰性删除：访问时才发现过期
            del self.data[key], self.expire_at[key]
        return key in self.data
```

#### 第 5 段 · 原文件第 19～22 行

```python
    def set(self, key: str, val: str, ex: int | None = None) -> None:
        self.data[key] = val
        if ex: self.expire_at[key] = self.clock.now + ex
        else: self.expire_at.pop(key, None)
```

#### 第 6 段 · 原文件第 24～25 行

```python
    def get(self, key: str) -> str | None:
        return self.data[key] if self._alive(key) else None
```

#### 第 7 段 · 原文件第 27～30 行

```python
    def ttl(self, key: str) -> int:
        if not self._alive(key): return -2           # 和 Redis 一样：不存在返回 -2
        exp = self.expire_at.get(key)
        return -1 if exp is None else int(exp - self.clock.now)
```

#### 第 8 段 · 原文件第 32～33 行

```python
    def hset(self, key: str, field: str, val: str) -> None:
        self.data.setdefault(key, {})[field] = val
```

#### 第 9 段 · 原文件第 35～36 行

```python
    def lpush(self, key: str, *vals: str) -> None:
        for v in vals: self.data.setdefault(key, []).insert(0, v)
```

#### 第 10 段 · 原文件第 38～40 行

```python
    def rpop(self, key: str) -> str | None:
        lst = self.data.get(key) or []
        return lst.pop() if lst else None
```

#### 第 11 段 · 原文件第 42～44 行

```python
    def zincrby(self, key: str, inc: float, member: str) -> None:
        z = self.data.setdefault(key, {})
        z[member] = z.get(member, 0) + inc
```

#### 第 12 段 · 原文件第 46～47 行

```python
    def zrevrange(self, key: str, n: int) -> list[tuple[str, float]]:
        return sorted(self.data.get(key, {}).items(), key=lambda kv: (-kv[1], kv[0]))[:n]
```

#### 第 13 段 · 原文件第 50～53 行

```python
clock = FakeClock()
r = MiniRedis(clock)
DB = {"a1": {"name": "客服助手", "model": "deepseek-chat"}}
stats = {"hit": 0, "miss": 0}
```

#### 第 14 段 · 原文件第 56～64 行

```python
def get_agent(agent_id: str) -> dict:
    key = f"yoke:agent:{agent_id}"           # key 命名：项目:实体:id
    if (cached := r.get(key)) is not None:
        stats["hit"] += 1
        return json.loads(cached)
    stats["miss"] += 1
    row = DB[agent_id]                        # 缓存没有 → 查库 → 回填并设置过期
    r.set(key, json.dumps(row, ensure_ascii=False), ex=300)
    return row
```

#### 第 15 段 · 原文件第 67～72 行

```python
for _ in range(3): get_agent("a1")
print("3 次读取:", stats, "TTL:", r.ttl("yoke:agent:a1"))
clock.now += 301
print("301 秒后 TTL:", r.ttl("yoke:agent:a1"))
get_agent("a1")
print("过期后再读:", stats)
```

#### 第 16 段 · 原文件第 74～80 行

```python
r.hset("yoke:run:r1", "status", "running"); r.hset("yoke:run:r1", "step", "3")
print("Hash:", r.data["yoke:run:r1"])
r.lpush("yoke:queue", "task1", "task2", "task3")
print("List 队列先进先出:", r.rpop("yoke:queue"), r.rpop("yoke:queue"))
for agent, calls in [("a1", 5), ("a2", 9), ("a3", 5)]:
    r.zincrby("yoke:rank:calls", calls, agent)
print("ZSet 排行:", r.zrevrange("yoke:rank:calls", 2))
```

### 参考输出（你的程序最后应该打印出这些）

```text
3 次读取: {'hit': 2, 'miss': 1} TTL: 300
301 秒后 TTL: -2
过期后再读: {'hit': 2, 'miss': 2}
Hash: {'status': 'running', 'step': '3'}
List 队列先进先出: task1 task2
ZSet 排行: [('a2', 9), ('a1', 5)]
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
for _ in range(3): get_agent("a1")
print(stats)
```

- A. {'hit': 3, 'miss': 0}
- B. {'hit': 2, 'miss': 1}
- C. {'hit': 0, 'miss': 3}

<details><summary>答案与解析</summary>

**正确答案：B**。第一次缓存里没有，查库回填（miss 1），后两次命中（hit 2）。

</details>

### 2. 先作答

Redis 里 TTL 某个 key 返回 -1，说明什么？

- A. key 不存在
- B. key 存在但没有设置过期时间
- C. key 已经过期

<details><summary>答案与解析</summary>

**正确答案：B**。-2 是不存在（含已过期被删），-1 是永不过期。缓存 key 出现 -1 往往是忘了设 EX。

</details>

### 3. 先作答

要实时更新一次 Run 的 status 和 step 两个字段，其他字段不动，用哪种结构？

- A. String 存整个 JSON
- B. Hash
- C. Set

<details><summary>答案与解析</summary>

**正确答案：B**。Hash 可以只改单个字段；String 存 JSON 要读出来改完再整体写回，并发时还会互相覆盖。

</details>

### 4. 看代码，猜输出

```python
ZINCRBY rank 5 a1
ZINCRBY rank 9 a2
ZINCRBY rank 5 a3
ZREVRANGE rank 0 0
```

- A. a1
- B. a2
- C. a3

<details><summary>答案与解析</summary>

**正确答案：B**。ZREVRANGE 按分数从高到低，取第 0 个，a2 分数最高。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Redis 为什么快？</summary>

数据在内存；单线程执行命令没有锁竞争；IO 多路复用同时处理大量连接。

</details>

<details><summary>2. Cache-Aside 怎么读、怎么写？</summary>

读：先查缓存，未命中查库并回填带 TTL；写：先更新数据库，再删除缓存。

</details>

<details><summary>3. 5 种基本结构各举一个用途？</summary>

String 缓存和计数；Hash 对象字段；List 简单队列；Set 去重；ZSet 排行和延迟任务。

</details>

## 动手任务

在今天的 `MiniRedis` 上加两个命令：① `incr(key)`，key 不存在时从 0 开始；② `expire(key, sec)`。然后用它们实现"每个 IP 每分钟最多 5 次"的固定窗口计数：key 为 `yoke:rl:{ip}:{分钟数}`，第一次 INCR 时 EXPIRE 60。用假时钟验证第 6 次被拒、过了一分钟恢复。交付：代码 + 输出。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Redis 的数据结构和 Cache-Aside。请你给我 5 个业务场景（比如"展示每个 Agent 的调用排行""记录一次运行的实时进度"），让我说用哪种 Redis 结构、key 怎么命名、TTL 设多久。一次给一个场景，我回答后你再点评有没有更好的选择，不要提前给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 227 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day226](../Day226/README.md) ｜ [总目录](../INDEX.md) ｜ [Day228 →](../Day228/README.md)
