# Day 268 · Redis 持久化与集群

> 第 39 周 · 后端深度补强 ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-09-07（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能讲清 RDB 和 AOF 的原理、丢数据窗口和取舍，理解 AOF 重写，算出一个 key 在 Redis Cluster 里落在哪个槽位，并说出主从切换会丢什么

**为什么值得学**："Redis 挂了数据会丢吗""集群怎么分片"是后端面试的高频题；YokeAgent 用 Redis 做缓存、限流、分布式锁和任务队列，每种用途对丢数据的容忍度不同，要能说清怎么配

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. RDB 和 AOF 怎么选？
2. Redis Cluster 怎么分片？
3. Redis 主从切换会丢数据吗？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| RDB 快照 | 定期把整个内存拍成一个二进制文件，恢复快，但会丢最后一次快照之后的写 |
| AOF 追加日志 | 把每条写命令追加到文件末尾，重启时从头重放一遍 |
| appendfsync | AOF 多久真正刷到磁盘：always 每条、everysec 每秒（默认）、no 交给操作系统 |
| AOF 重写 | 按当前内存状态生成最短的命令集合，替换越来越长的旧 AOF |
| fork + 写时复制 | 做快照或重写时，Redis fork 一个子进程，父子先共享内存页，谁改哪页才复制哪页 |
| 哈希槽 slot | Redis Cluster 把 key 空间分成 16384 个槽，每个节点负责一段 |
| hash tag | key 里的 {...} 部分，只用它算槽位，让相关的 key 落在同一个节点 |
| Sentinel 哨兵 | 监控主从、主库挂了自动选新主的组件（不分片） |

**结论**：Redis 是内存数据库，持久化是"兜底"。**RDB 适合备份和快速重启，AOF 适合少丢数据**，生产一般两个都开（Redis 7 默认的 AOF 基础文件就是 RDB 格式）。集群用 **CRC16(key) mod 16384** 分片，主从是**异步复制**，切换时可能丢掉刚写成功的数据，所以 Redis 不能当唯一的"真账本"。

**1. RDB 和 AOF 对比**

|  | RDB | AOF |
| --- | --- | --- |
| 存什么 | 某一时刻的全量内存 | 每条写命令 |
| 宕机丢多少 | 最后一次快照之后的全部写（分钟级） | everysec 最多约 1 秒；always 几乎不丢但慢 |
| 重启速度 | 快，直接加载 | 慢，要重放（重写后好很多） |
| 文件大小 | 小，压缩的二进制 | 大，靠重写瘦身 |
| 典型用途 | 定时备份、主从全量同步 | 需要少丢数据的场景 |

今天的代码：30 次 INCRBY 扣配额加一对 SET/DEL，AOF 里 33 条命令；重写后只剩 1 条 `SET quota:t1 700`。**重写不读旧 AOF**，而是直接把当前内存写出来，所以中间那对 SET/DEL 完全消失。RDB 部分每 3 次写拍一次快照，宕机时第 7 次写丢了。

```
# redis.conf 常见生产配置（以 Redis 7 为准）
appendonly yes
appendfsync everysec          # 折中：每秒刷盘，最多丢约 1 秒
aof-use-rdb-preamble yes      # 重写后的基础文件用 RDB 格式，加载快
save 3600 1 300 100 60 10000  # RDB 触发条件：时间窗口内写次数
# Redis 7 起 AOF 是多文件：appendonlydir/ 下有 base、incr 文件和 manifest
```

**fork 的坑**：bgsave 和 AOF 重写都会 fork，内存越大 fork 越慢；写很频繁时写时复制会让内存短时间翻倍。所以 Redis 机器要留足内存余量，单实例不要太大（常见建议几 GB 到十几 GB）。

**2. 高可用的三层**

- **主从复制**：从库异步复制主库，读可以分流。
- **Sentinel**：监控主库，挂了就把一个从库提升为主库，客户端通过 Sentinel 找当前主库。数据还是只有一份，不分片。
- **Cluster**：数据按槽分到多个主节点，每个主节点带从节点，自动故障转移。

**3. Cluster 怎么分片（今天代码的第 3 部分）**

- 槽位 = `CRC16(key) % 16384`，代码里自己实现了 CRC16，`CRC16('123456789') = 0x31c3` 是这个算法的标准校验值。
- 客户端连错节点会收到 `MOVED 槽号 正确节点`，智能客户端会缓存槽位表；迁移中的槽返回 `ASK`，只临时跳一次。
- **多 key 操作**（MGET、事务、Lua 脚本）要求所有 key 在同一个槽，否则报 `CROSSSLOT`。解法是 hash tag：`{tenant:7}:quota` 和 `{tenant:7}:runs` 都只用 `tenant:7` 算槽，代码里两者都是 2624。代价是同一个租户的数据集中在一个节点，大租户会造成热点。
- 为什么是 16384：节点之间心跳要带上"我负责哪些槽"的位图，16384 位只有 2KB；官方建议集群不超过 1000 个节点，这个数量够用。

**4. 主从切换会丢什么**：主库回复"OK"后还没同步给从库就挂了，从库被提升，这条写就没了。`WAIT 1 100` 可以等至少 1 个从库确认，降低但不能消除风险。所以**分布式锁**在切换时可能被两个人同时持有，涉及钱或副作用的操作要加 fencing token（递增版本号）在数据库层再校验一次。

**在 YokeAgent 里按用途分配置**：缓存实例（Agent 详情、检索结果）可以不开 AOF、`maxmemory-policy allkeys-lru`；队列和限流实例开 AOF everysec、`noeviction`（宁可报错也不能悄悄删任务）；token 配额的**真实数字在 PostgreSQL**，Redis 只做计数加速，定期对账。前端类比：Redis 像 localStorage 里的缓存，后端数据库才是"真数据"。

**面试这样答：**Redis 有 RDB 和 AOF 两种持久化。RDB 是 fork 子进程定期做全量快照，文件小、恢复快，但会丢最后一次快照之后的数据；AOF 追加每条写命令，everysec 最多丢约 1 秒，文件会越来越大，靠重写按当前内存生成最短命令集。生产一般两者都开，Redis 7 的 AOF 基础文件就是 RDB 格式。集群把 key 按 CRC16 对 16384 取模分到槽，多 key 操作要用 hash tag 放在同一个槽。主从是异步复制，切换时可能丢已确认的写，所以我在 YokeAgent 里把配额的真实值放在 PostgreSQL，Redis 只做加速，锁也配合 fencing token。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day268_redis_persist.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 268        # 打开这一天
node study-days/day.js 268 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day268_redis_persist.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 2 | `def apply()` |
| 11 | `def replay()` |
| 17 | `def rewrite()` |
| 21 | `def crc16()` |
| 30 | `def key_slot()` |
| 38 | `# 1.` |
| 46 | `# 2.` |
| 55 | `# 3.` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～9 行

```python
# Redis 持久化与集群原理模拟：AOF 追加与重放、AOF 重写、RDB 快照丢失窗口、Cluster 槽位计算
def apply(db: dict[str, int], cmd: list[str]) -> None:
    op, key, *rest = cmd
    if op == "SET":
        db[key] = int(rest[0])
    elif op == "INCRBY":
        db[key] = db.get(key, 0) + int(rest[0])
    elif op == "DEL":
        db.pop(key, None)
```

#### 第 2 段 · 原文件第 11～15 行

```python
def replay(aof: list[list[str]]) -> dict[str, int]:
    db: dict[str, int] = {}  # 重启时从空库开始，逐条重放 AOF
    for cmd in aof:
        apply(db, cmd)
    return db
```

#### 第 3 段 · 原文件第 17～19 行

```python
def rewrite(db: dict[str, int]) -> list[list[str]]:
    # AOF 重写：不读旧文件，直接把当前内存状态写成最少的命令
    return [["SET", k, str(v)] for k, v in sorted(db.items())]
```

#### 第 4 段 · 原文件第 21～28 行

```python
def crc16(data: bytes) -> int:  # Redis Cluster 用的 CRC16-XMODEM
    crc = 0
    for byte in data:
        crc ^= byte << 8
        for _ in range(8):
            crc = ((crc << 1) ^ 0x1021) if crc & 0x8000 else crc << 1
            crc &= 0xFFFF
    return crc
```

#### 第 5 段 · 原文件第 30～36 行

```python
def key_slot(key: str) -> int:
    start = key.find("{")  # hash tag：只用 {} 里的内容算槽位
    if start != -1:
        end = key.find("}", start + 1)
        if end > start + 1:
            key = key[start + 1:end]
    return crc16(key.encode()) % 16384
```

#### 第 6 段 · 原文件第 38～44 行

```python
# 1. AOF：每条写命令追加到文件末尾，重启时重放
aof = [["SET", "quota:t1", "1000"]]
aof += [["INCRBY", "quota:t1", "-10"] for _ in range(30)]  # 30 次扣减 token 配额
aof += [["SET", "tmp", "1"], ["DEL", "tmp"]]
print("AOF 命令数:", len(aof), "重放结果:", replay(aof))
small = rewrite(replay(aof))
print("重写后命令数:", len(small), "内容:", small)
```

#### 第 7 段 · 原文件第 46～53 行

```python
# 2. RDB：每隔一段时间拍一次全量快照，宕机丢掉"最后一次快照之后"的写
db: dict[str, int] = {}
snapshot: dict[str, int] = {}
for i in range(1, 8):
    apply(db, ["INCRBY", "runs", "1"])
    if i % 3 == 0:  # 假设每 3 次写触发一次 bgsave
        snapshot = dict(db)
print("宕机前 runs =", db["runs"], "RDB 恢复后 runs =", snapshot["runs"], "丢失", db["runs"] - snapshot["runs"], "次写入")
```

#### 第 8 段 · 原文件第 55～61 行

```python
# 3. Cluster：16384 个槽位，key 先算槽位再找节点
nodes = [(0, 5460, "node-A"), (5461, 10922, "node-B"), (10923, 16383, "node-C")]
print("CRC16('123456789') =", hex(crc16(b"123456789")))
for key in ["run:1001", "run:1002", "{tenant:7}:quota", "{tenant:7}:runs"]:
    slot = key_slot(key)
    node = next(n for lo, hi, n in nodes if lo <= slot <= hi)
    print(f"{key:<18} slot={slot:<5} -> {node}")
```

### 参考输出（你的程序最后应该打印出这些）

```text
AOF 命令数: 33 重放结果: {'quota:t1': 700}
重写后命令数: 1 内容: [['SET', 'quota:t1', '700']]
宕机前 runs = 7 RDB 恢复后 runs = 6 丢失 1 次写入
CRC16('123456789') = 0x31c3
run:1001           slot=11144 -> node-C
run:1002           slot=7147  -> node-B
{tenant:7}:quota   slot=2624  -> node-A
{tenant:7}:runs    slot=2624  -> node-A
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
# AOF 重写之后剩几条命令？
```

- A. 33
- B. 31
- C. 1

<details><summary>答案与解析</summary>

**正确答案：C**。重写按当前内存状态生成，只有 quota:t1=700 一个 key，tmp 已经被删掉，所以只剩 1 条 SET。

</details>

### 2. 先作答

# {tenant:7}:quota 和 {tenant:7}:runs 的槽位关系？

- A. 不同槽，可能在不同节点
- B. 同一个槽 2624，都在 node-A
- C. 取决于写入顺序

<details><summary>答案与解析</summary>

**正确答案：B**。hash tag 只用 {} 里的 tenant:7 计算 CRC16，所以两个 key 一定同槽，可以一起用 MGET 或 Lua。

</details>

### 3. 先作答

appendfsync everysec 下 Redis 进程崩溃，最多大约丢多少数据？

- A. 不丢
- B. 约 1 秒的写入
- C. 最后一次 RDB 之后的全部写入

<details><summary>答案与解析</summary>

**正确答案：B**。每秒 fsync 一次，最坏丢掉还在缓冲区里约 1 秒的写。

</details>

### 4. 先作答

Redis Cluster 里执行 MGET user:1 user:2 报 CROSSSLOT，原因是？

- A. 两个 key 不存在
- B. 两个 key 落在不同槽位
- C. 集群没开 AOF

<details><summary>答案与解析</summary>

**正确答案：B**。多 key 命令要求同槽，用 {user}:1 这类 hash tag 或改成逐个 GET。

</details>

### 5. 先作答

YokeAgent 的任务队列放在 Redis 里，maxmemory-policy 应该选？

- A. allkeys-lru
- B. noeviction
- C. volatile-random

<details><summary>答案与解析</summary>

**正确答案：B**。队列数据不能被悄悄淘汰，内存满了宁可写入报错、触发告警；缓存实例才用 LRU。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. RDB 和 AOF 怎么选？</summary>

RDB 定期全量快照，恢复快但丢最后一段；AOF 追加写命令，everysec 最多丢约 1 秒，靠重写瘦身；生产一般都开，Redis 7 的 AOF 基础文件用 RDB 格式。

</details>

<details><summary>2. Redis Cluster 怎么分片？</summary>

CRC16(key) mod 16384 得到槽位，每个主节点负责一段槽；连错节点返回 MOVED；多 key 操作要同槽，用 hash tag。

</details>

<details><summary>3. Redis 主从切换会丢数据吗？</summary>

会，复制是异步的，主库确认后还没同步就挂会丢；WAIT 只能降低风险，关键数据以数据库为准，锁要配 fencing token。

</details>

## 动手任务

运行今天的代码，然后：① 给 AOF 部分加一个"AOF 文件最后一条命令只写了一半"的情况（比如 `["INCRBY", "quota:t1"]` 缺参数），让 `replay()` 跳过并打印警告（对应 Redis 的 `aof-load-truncated yes`）；② 算出 `{run:1001}:steps`、`{run:1001}:events` 的槽位，验证同槽；③ 写一张表：YokeAgent 里 Redis 的 4 种用途（缓存、限流、锁、队列）分别用什么持久化和淘汰策略、丢了会怎样。交付：代码、输出和这张表。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Redis 的 RDB、AOF、AOF 重写、主从、Sentinel 和 Cluster（粘贴我的代码和笔记）。请你扮演面试官，从"Redis 挂了数据会丢吗"开始连环追问：RDB 和 AOF 的原理和取舍、fork 和写时复制的影响、Cluster 槽位和 hash tag、主从切换丢数据和分布式锁的安全性。一次只问一个问题，我答完先点评再追问，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 268 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day267](../Day267/README.md) ｜ [总目录](../INDEX.md) ｜ [Day269 →](../Day269/README.md)
