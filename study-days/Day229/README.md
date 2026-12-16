# Day 229 · Redis 分布式锁与限流

> 第 33 周 · 鉴权与 Redis ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-08-06（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：会用 SET NX PX 加锁、用 Lua 校验持有者再释放，能手写令牌桶并说清几种限流算法的差别

**为什么值得学**：分布式锁和限流是"高并发"面试的必考题；YokeAgent 要防止同一个 Run 被两个 Worker 同时执行，还要给登录和模型调用限流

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
- `node study-days/day.js 229`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 229 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 229 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 229 天：Redis 分布式锁与限流」，阶段目标：会用 SET NX PX 加锁、用 Lua 校验持有者再释放，能手写令牌桶并说清几种限流算法的差别。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. Redis 分布式锁怎么加、怎么释放？
2. 锁过期了业务还没执行完怎么办？
3. 令牌桶和固定窗口的区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 分布式锁 | 多台机器、多个进程之间的互斥锁，同一时间只有一个能拿到 |
| SET NX PX | key 不存在才写入（NX），并设置毫秒级过期（PX），一条命令完成，是原子的 |
| Lua 脚本 | Redis 会把整段脚本当一条命令执行，中间不会插入别的命令，用来实现"先判断再删除" |
| 看门狗 watchdog | 持有锁的进程定时给锁续期，任务没做完锁就不会过期（Redisson 的做法） |
| 令牌桶 | 桶里按固定速度放令牌，请求拿到令牌才放行，允许一定突发 |
| 429 | HTTP Too Many Requests，限流时返回，配合 Retry-After 头告诉客户端多久后再试 |

**结论**：加锁用 `SET key 随机token NX PX 30000` 一条命令；释放时**必须先确认锁还是自己的再删**，这个"判断 + 删除"要用 Lua 保证原子。限流按需求选：固定窗口最简单，滑动窗口更准，令牌桶允许突发且最常用于 API。

**1. 加锁为什么要一条命令**：老写法 `SETNX key 1` 之后再 `EXPIRE key 30`，两条命令之间进程崩了，锁永远不过期，所有人都拿不到。`SET ... NX PX` 一步完成。

**2. 释放为什么要校验 token**：今天代码演示的就是这个时序：

1. A 加锁，过期时间 3 秒。
2. A 因为 GC、慢查询卡了 3.5 秒，锁自动过期。
3. B 加锁成功，开始干活。
4. A 醒来执行 `DEL`，删掉的其实是 **B 的锁**，C 又能进来，互斥失效。

所以加锁时 value 存一个只有自己知道的随机 token，释放时比对：

```
-- release.lua：KEYS[1] 是锁名，ARGV[1] 是自己的 token
if redis.call("GET", KEYS[1]) == ARGV[1] then
  return redis.call("DEL", KEYS[1])
else
  return 0
end
```

```
import secrets
token = secrets.token_hex(16)
if await r.set("lock:run:r1", token, nx=True, px=30_000):
    try:
        await execute_run("r1")
    finally:
        await r.eval(RELEASE_LUA, 1, "lock:run:r1", token)
```

先 GET 再 DEL 分两条命令发，中间锁可能刚好过期又被别人拿走，所以必须放进 Lua。

**3. 锁过期了任务还没做完怎么办**

- **续期**：起一个后台协程每 10 秒检查一次，锁还是自己的就 `PEXPIRE` 续到 30 秒（看门狗）。
- **fencing token**：每次加锁拿一个递增编号，写数据库时带上，数据库只接受比上次大的编号。这才是真正安全的做法，因为续期也挡不住长时间卡顿。
- **Redlock**：向 5 个独立 Redis 加锁，过半成功才算成功。争议很大（依赖时钟），面试知道这个争议即可。要求强一致的锁用 etcd / ZooKeeper，或者直接用数据库行锁和条件更新。

**4. 限流算法对照**

| 算法 | 做法 | 优点 | 缺点 |
| --- | --- | --- | --- |
| 固定窗口 | INCR key:分钟数，第一次 EXPIRE 60 | 最简单 | 窗口边界可以放过 2 倍流量（59 秒 5 次 + 61 秒 5 次） |
| 滑动窗口日志 | ZSet 存每次请求的时间戳，ZREMRANGEBYSCORE 删掉一分钟前的，再 ZCARD | 精确 | 每个请求存一条，内存大 |
| 令牌桶 | 按速度补令牌，有令牌才放行 | 允许短时突发，平均速率可控 | 要存"剩余令牌 + 上次时间"，需 Lua 保证原子 |
| 漏桶 | 请求进桶，按固定速度流出 | 输出最平滑 | 不允许突发，排队有延迟 |

令牌桶在 Redis 里的实现：用 Hash 存 `tokens` 和 `ts`，Lua 脚本里读出来、按经过时间补令牌、判断并扣减、写回，整个过程原子执行。今天的 Python 版就是这段 Lua 的逻辑。

**5. 限流维度**：登录按 IP + 用户名；API 按租户 + 接口；调大模型按租户的 Token 配额。超限返回 429 和 `Retry-After`，前端拿到后提示"请稍后再试"并禁用按钮。

**在 YokeAgent 里**：同一个 Run 只能被一个 Worker 执行，用 `lock:run:{id}`；但最终防重靠数据库的条件更新（第 237 天），锁只是减少冲突。登录接口每分钟 5 次（M33 验收标准），第 28 周会用令牌桶给模型 API 做限流。

**面试这样答：**Redis 分布式锁用 SET key token NX PX 一条命令加锁，token 是随机值；释放时用 Lua 脚本先比对 token 再删除，防止锁过期后误删别人的锁。任务可能超过锁的过期时间，我会用看门狗续期，关键写操作再配合 fencing token 或数据库条件更新兜底。限流我常用令牌桶，Redis 里用 Hash 存剩余令牌和上次时间，Lua 脚本原子地补充和扣减，超限返回 429 加 Retry-After。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day47_lock_ratelimit.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 229        # 打开这一天
node study-days/day.js 229 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day47_lock_ratelimit.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 2 | `class FakeRedis` |
| 3 | `def __init__()` |
| 7 | `def _get()` |
| 14 | `def set_nx_px()` |
| 21 | `def delete()` |
| 24 | `def release_if_owner()` |
| 43 | `class TokenBucket` |
| 46 | `def __init__()` |
| 50 | `def allow()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～5 行

```python
# 分布式锁（SET NX PX + 校验 token 再删）与令牌桶限流，用假时钟模拟 Redis 语义
class FakeRedis:
    def __init__(self) -> None:
        self.now_ms = 0
        self.kv: dict[str, tuple[str, int]] = {}  # key -> (value, 过期时间毫秒)
```

#### 第 2 段 · 原文件第 7～12 行

```python
    def _get(self, key: str) -> str | None:
        item = self.kv.get(key)
        if item and self.now_ms >= item[1]:
            del self.kv[key]
            return None
        return item[0] if item else None
```

#### 第 3 段 · 原文件第 14～19 行

```python
    def set_nx_px(self, key: str, val: str, px: int) -> bool:
        # 对应 SET key val NX PX 30000：不存在才写，并且一步带上过期时间
        if self._get(key) is not None:
            return False
        self.kv[key] = (val, self.now_ms + px)
        return True
```

#### 第 4 段 · 原文件第 21～22 行

```python
    def delete(self, key: str) -> None:
        self.kv.pop(key, None)
```

#### 第 5 段 · 原文件第 24～29 行

```python
    def release_if_owner(self, key: str, token: str) -> bool:
        # 对应 Lua：if get(key) == token then del(key)；Redis 单线程执行整段脚本，是原子的
        if self._get(key) == token:
            del self.kv[key]
            return True
        return False
```

#### 第 6 段 · 原文件第 32～40 行

```python
r = FakeRedis()
KEY = "lock:run:r1"
print("A 加锁:", r.set_nx_px(KEY, "token-A", px=3000))
print("B 加锁:", r.set_nx_px(KEY, "token-B", px=3000))
r.now_ms += 3500  # A 卡顿 3.5 秒（GC / 慢查询），锁已自动过期
print("A 卡顿后 B 再加锁:", r.set_nx_px(KEY, "token-B", px=3000))
print("A 用 Lua 释放:", r.release_if_owner(KEY, "token-A"), "当前持有者:", r._get(KEY))
r.delete(KEY)  # 错误示范：A 直接 DEL，不看是谁的锁
print("A 直接 DEL 后当前持有者:", r._get(KEY), "← B 的锁被误删了")
```

#### 第 7 段 · 原文件第 43～44 行

```python
class TokenBucket:
    """容量 capacity，每秒补充 rate 个令牌；Redis 版用 Lua 把"算余量 + 扣减"做成原子操作"""
```

#### 第 8 段 · 原文件第 46～48 行

```python
    def __init__(self, capacity: int, rate: float) -> None:
        self.capacity, self.rate = capacity, rate
        self.buckets: dict[str, tuple[float, float]] = {}  # key -> (剩余令牌, 上次时间)
```

#### 第 9 段 · 原文件第 50～55 行

```python
    def allow(self, key: str, now: float) -> bool:
        tokens, last = self.buckets.get(key, (self.capacity, now))
        tokens = min(self.capacity, tokens + (now - last) * self.rate)  # 按经过的时间补令牌
        ok = tokens >= 1
        self.buckets[key] = (tokens - 1 if ok else tokens, now)
        return ok
```

#### 第 10 段 · 原文件第 58～63 行

```python
login = TokenBucket(capacity=5, rate=5 / 60)  # 登录：每分钟 5 次
codes = ["200" if login.allow("login:1.2.3.4", now=0) else "429" for _ in range(7)]
print("第 0 秒连发 7 次:", " ".join(codes))
print("第 6 秒:", "200" if login.allow("login:1.2.3.4", now=6) else "429")
print("第 12 秒:", "200" if login.allow("login:1.2.3.4", now=12) else "429")
print("另一个 IP:", "200" if login.allow("login:5.6.7.8", now=12) else "429")
```

### 参考输出（你的程序最后应该打印出这些）

```text
A 加锁: True
B 加锁: False
A 卡顿后 B 再加锁: True
A 用 Lua 释放: False 当前持有者: token-B
A 直接 DEL 后当前持有者: None ← B 的锁被误删了
第 0 秒连发 7 次: 200 200 200 200 200 429 429
第 6 秒: 429
第 12 秒: 200
另一个 IP: 200
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# A 的锁已过期，B 刚拿到锁
r.release_if_owner(KEY, "token-A")
print(r._get(KEY))
```

- A. None
- B. token-A
- C. token-B

<details><summary>答案与解析</summary>

**正确答案：C**。Lua 版释放先比对 token，A 的 token 对不上，不删，锁还是 B 的。

</details>

### 2. 看代码，猜输出

```python
# 容量 5、每秒补 5/60 个令牌，第 0 秒连发 7 次
["200" if login.allow(ip, now=0) else "429" for _ in range(7)]
```

- A. 7 个 200
- B. 5 个 200，2 个 429
- C. 1 个 200，6 个 429

<details><summary>答案与解析</summary>

**正确答案：B**。桶一开始是满的，有 5 个令牌，允许突发 5 次，之后没有令牌就返回 429。

</details>

### 3. 先作答

下面哪种加锁写法有问题？

- A. SET lock token NX PX 30000
- B. SETNX lock 1 后再 EXPIRE lock 30
- C. SET lock token NX EX 30

<details><summary>答案与解析</summary>

**正确答案：B**。两条命令之间崩溃，锁就永远不会过期。另外两种都是一条命令原子完成。

</details>

### 4. 先作答

固定窗口限流"每分钟 5 次"，最坏情况下 2 秒内能放过多少次请求？

- A. 5 次
- B. 10 次
- C. 无限次

<details><summary>答案与解析</summary>

**正确答案：B**。第 59 秒 5 次 + 下一分钟第 0 秒 5 次，窗口边界会放过 2 倍流量，这是固定窗口的缺陷。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Redis 分布式锁怎么加、怎么释放？</summary>

加：SET key 随机token NX PX 毫秒，一条命令原子完成；释放：Lua 脚本先比对 token 再 DEL，防止误删别人的锁。

</details>

<details><summary>2. 锁过期了业务还没执行完怎么办？</summary>

看门狗定时续期；关键写操作用 fencing token 或数据库条件更新兜底；强一致需求用 etcd / ZooKeeper。

</details>

<details><summary>3. 令牌桶和固定窗口的区别？</summary>

固定窗口按时间段计数，边界可放过 2 倍流量；令牌桶按速率补令牌，允许有上限的突发，平均速率可控。

</details>

## 动手任务

用 ZSet 的思路实现**滑动窗口日志**限流：用一个 list 存每次请求的时间戳（模拟 ZADD），每次请求先删掉 60 秒前的（模拟 ZREMRANGEBYSCORE），再看数量是否小于 5。用假时钟跑这组时间点：0、10、20、30、40、50、59、61、71，打印每次是 200 还是 429，并和固定窗口的结果对比，写一句话说明差别。交付：代码 + 两种算法的输出对比。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Redis 分布式锁和限流。请你出 3 道场景题考我：1) 一个定时任务部署了 3 个实例，怎么保证只执行一次；2) 锁的过期时间设多少、设短设长各有什么问题；3) 给大模型 API 按租户限流该用哪种算法。一次只问一题，我回答后你指出漏洞并追问一层，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 229 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day228](../Day228/README.md) ｜ [总目录](../INDEX.md) ｜ [Day230 →](../Day230/README.md)
