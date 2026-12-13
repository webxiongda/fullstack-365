# Day 305 · 手写代码与算法

> 第 44 周 · 模拟面试冲刺 ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-10-14（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能在 15 分钟内手写并自测 Agent 场景最常考的三道题：LRU 缓存（哈希表 + 双向链表）、令牌桶限流、拓扑排序（带环检测），说清复杂度和面试官的扩展追问，并了解另外 8 道常考手写题的要点

**为什么值得学**：Agent 岗的手写题很少考难算法，更常考"和工作相关的小组件"：缓存、限流、DAG 调度、重试、并发池；写得快、边界想得全、能自己写测试，比刷难题更能体现工程能力

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 手写题五步？
2. LRU 的实现要点？
3. 拓扑排序怎么检测环？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 哨兵节点 | 链表头尾各放一个不存数据的假节点，插入删除时不用判断空指针 |
| 惰性补充 | 令牌桶不开定时器，每次来请求时按经过的时间一次性补上令牌 |
| 入度 | 一个节点依赖了多少个节点；入度为 0 表示可以马上执行 |
| Kahn 算法 | 反复取出入度为 0 的节点、把它的下游入度减一，最后取不完就说明有环 |

**结论**：手写题按五步走：**确认需求和边界 → 先说思路和复杂度 → 写代码 → 自己写 3～4 个测试用例跑 → 说扩展**。面试官最看重第 1 步和第 4 步：问清"容量为 0 怎么办""并发安全吗"，以及你会不会主动测边界。今天三道题都放在一个文件里，带测试输出，每道题 15 分钟内要能写完。

**今天的代码**：LRU 容量 2，依次 put a、put b、get a、put c，b 是最久没用的被淘汰，get b 返回 None；令牌桶每秒 1 个、容量 2，8 个请求的放行结果是 `[True, True, False, False, True, True, True, False]`：第 0 秒前两个用初始令牌，第 0.5 秒只补了半个不够，第 1.0 秒补满 1 个放行，第 3.0 秒补满到容量 2，放行两个后第三个被拒；拓扑排序按依赖输出 spec → code → docs → test → review，a、b 互相依赖时报"有环：['a', 'b']"。

#### 题 1：LRU 缓存

**思路**：dict 存 key → 节点，O(1) 找到；双向链表维护使用顺序，head 后面最新、tail 前面最旧，O(1) 移动和删除。get 命中就把节点移到最前；put 已存在就先删旧节点，满了就删 tail 前面那个，再插到最前。

- **为什么要双向链表？**删除中间节点需要拿到前一个节点，单链表做不到 O(1)。
- **Python 里更短的写法？**`OrderedDict` 的 `move_to_end` 和 `popitem(last=False)`，面试可以先说这个，再按要求手写链表版。
- **扩展追问**：线程安全 → 加锁或分段锁；加 TTL → 节点存过期时间，get 时检查，后台定期清理；Agent 里用在哪 → 工具结果缓存、Embedding 缓存、会话热数据。

#### 题 2：令牌桶

**思路**：存当前令牌数和上次时间；来请求时先按 `(now - last) × rate` 补充（不超过容量），够 1 个就扣掉放行，不够就拒绝或返回需要等待的时间。时间作为参数传进来（虚拟时钟），测试才是确定的。

- **和漏桶的区别**：令牌桶允许突发（最多一次放行"容量"个），漏桶按固定速率流出、更平滑。
- **扩展追问**：多实例 → Redis 里存 tokens 和 last，用 Lua 脚本让补充和扣减原子；排队而不是拒绝 → 返回等待时间，调用方 `await asyncio.sleep(wait)`（第 298 天的版本）；模型 API → 请求数桶 + token 桶两个一起扣。

#### 题 3：拓扑排序

**思路**：算每个节点的入度和"谁依赖我"的反向表；入度为 0 的进队列；每取出一个，把依赖它的节点入度减一，减到 0 就进队列。最后输出的节点数少于总数就有环，剩下的就是环上（或被环卡住）的节点。队列和遍历都排序，输出才确定。

- **复杂度**：O(V + E)。
- **扩展追问**：怎么并行执行 → 按"层"取：每一轮把当前所有入度为 0 的节点一起并发跑（这就是第 156 天 Planner 的 DAG 执行）；某个节点失败 → 只跳过它的下游；DFS 写法 → 三色标记（白 / 灰 / 黑），遇到灰色节点就是环。

#### 另外 8 道常考手写题

| 题目 | 关键点 | 回看 |
| --- | --- | --- |
| 带并发上限的 gather | asyncio.Semaphore 或 N 个 Worker 消费 Queue；结果按输入顺序返回；一个失败不影响其他（return_exceptions） | 第 25、247 天 |
| 指数退避重试 | 只重试可重试错误；base × 2^n 加 Full Jitter；总次数和总时长上限 | 第 72 天 |
| SSE 解析器 | 增量解码 + 缓冲区，按空行切事件，最后半行留到下次，多行 data 用换行拼 | 第 61 天 |
| 滑动窗口限流 | deque 存时间戳，弹出窗口外的，长度小于上限才放行 | 第 247 天 |
| 最小 Agent Loop | 调模型 → 回填 tool 消息 → 步数上限 → 死循环签名 | 第 115、297 天 |
| Top-K 高频词 / 最相似文档 | heapq.nlargest 或大小为 K 的最小堆，O(n log k) | Hot 100 |
| 前端：Promise 并发池 | 维护进行中的 Promise 数，完成一个补一个，结果按下标放 | 前端基础 |
| 前端：防抖和节流 | 防抖：最后一次触发后延迟执行；节流：固定间隔最多执行一次，注意 this 和参数 | 前端基础 |

带并发上限的 gather 参考写法：

```
async def gather_limit(coros: list, limit: int) -> list:
    sem = asyncio.Semaphore(limit)

    async def run(c):
        async with sem:                    # 同时最多 limit 个在跑
            return await c

    return await asyncio.gather(*(run(c) for c in coros), return_exceptions=True)
```

#### 现场答题的五个习惯

- 先问边界：容量 0、key 不存在、时间倒流、空图、自环。
- 先写函数签名和类型注解，再写实现。
- 边写边说：现在写的是哪一步、为什么。
- 写完立刻自己写测试：正常、边界、异常各一个。
- 主动说复杂度和"如果在生产里我还会加什么"（锁、监控、配置化）。

**前端类比**：LRU 就是浏览器的内存缓存淘汰策略；令牌桶像节流 throttle 但允许攒额度；拓扑排序像 webpack 按 import 依赖决定模块的打包顺序，循环依赖就是环。

**面试这样答：**（题目：手写一个 LRU 缓存）我先确认一下：get 和 put 都要 O(1)，容量是正整数，不考虑并发对吗？思路是 dict 加双向链表：dict 负责 O(1) 找到节点，链表维护使用顺序，头部最新、尾部最旧，用两个哨兵节点省掉空指针判断。get 命中就把节点移到头部；put 已存在就先删掉旧的，满了就删尾部前面那个。写完我用"容量 2，put a、put b、get a、put c"测一下，b 应该被淘汰。如果要线程安全就加一把锁，要过期就在节点上存过期时间。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day305_handwrite.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 305        # 打开这一天
node study-days/day.js 305 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day305_handwrite.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 5 | `class Node` |
| 6 | `def __init__()` |
| 10 | `class LRU` |
| 11 | `def __init__()` |
| 16 | `def _unlink()` |
| 19 | `def _push_front()` |
| 23 | `def get()` |
| 31 | `def put()` |
| 42 | `def bucket_allow()` |
| 52 | `def topo()` |

### 分段参考（共 11 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 手写题三连：LRU（哈希表 + 双向链表）、令牌桶（虚拟时钟）、拓扑排序（Kahn，带环检测），附自测
from collections import deque
```

#### 第 2 段 · 原文件第 5～7 行

```python
class Node:
    def __init__(self, key: str = "", val: str = "") -> None:
        self.key, self.val, self.prev, self.next = key, val, None, None
```

#### 第 3 段 · 原文件第 10～14 行

```python
class LRU:  # get / put 都是 O(1)：dict 负责查找，链表负责"最近使用"顺序
    def __init__(self, cap: int) -> None:
        self.cap, self.map = cap, {}
        self.head, self.tail = Node(), Node()          # 哨兵：head 后面最新，tail 前面最旧
        self.head.next, self.tail.prev = self.tail, self.head
```

#### 第 4 段 · 原文件第 16～17 行

```python
    def _unlink(self, n: Node) -> None:
        n.prev.next, n.next.prev = n.next, n.prev
```

#### 第 5 段 · 原文件第 19～21 行

```python
    def _push_front(self, n: Node) -> None:
        n.prev, n.next = self.head, self.head.next
        self.head.next.prev, self.head.next = n, n     # 先改旧首节点的 prev，再改 head.next
```

#### 第 6 段 · 原文件第 23～29 行

```python
    def get(self, key: str) -> str | None:
        if key not in self.map:
            return None
        n = self.map[key]
        self._unlink(n)
        self._push_front(n)
        return n.val
```

#### 第 7 段 · 原文件第 31～39 行

```python
    def put(self, key: str, val: str) -> None:
        if key in self.map:
            self._unlink(self.map.pop(key))
        elif len(self.map) == self.cap:
            old = self.tail.prev                       # 淘汰最久没用的
            self._unlink(old)
            del self.map[old.key]
        self.map[key] = n = Node(key, val)
        self._push_front(n)
```

#### 第 8 段 · 原文件第 42～49 行

```python
def bucket_allow(times: list[float], rate: float, cap: int) -> list[bool]:
    tokens, last, out = float(cap), 0.0, []
    for t in times:                                    # 惰性补充，不需要定时器
        tokens = min(cap, tokens + (t - last) * rate)
        last = t
        out.append(tokens >= 1)
        tokens -= tokens >= 1
    return out
```

#### 第 9 段 · 原文件第 52～67 行

```python
def topo(deps: dict[str, list[str]]) -> list[str]:
    indeg = {n: len(d) for n, d in deps.items()}
    users: dict[str, list[str]] = {n: [] for n in deps}
    for n, ds in deps.items():
        for d in ds:
            users[d].append(n)
    q, order = deque(sorted(n for n, k in indeg.items() if k == 0)), []
    while q:
        n = q.popleft()
        order.append(n)
        for u in sorted(users[n]):                     # 排序保证输出确定
            indeg[u] -= 1
            if indeg[u] == 0:
                q.append(u)
    if len(order) != len(deps):
        raise ValueError(f"有环：{sorted(set(deps) - set(order))}")
```

#### 第 10 段 · 原文件第 68 行

```python
    return order
```

#### 第 11 段 · 原文件第 71～80 行

```python
c = LRU(2)
c.put("a", "1"); c.put("b", "2"); c.get("a"); c.put("c", "3")
print("LRU 淘汰 b:", c.get("b"), "| a =", c.get("a"), "| c =", c.get("c"))
print("令牌桶 rate=1/s cap=2:", bucket_allow([0, 0, 0, 0.5, 1.0, 3.0, 3.0, 3.0], 1, 2))
plan = {"spec": [], "code": ["spec"], "test": ["code"], "docs": ["spec"], "review": ["test", "docs"]}
print("拓扑排序:", topo(plan))
try:
    topo({"a": ["b"], "b": ["a"], "c": []})
except ValueError as e:
    print("环检测:", e)
```

### 参考输出（你的程序最后应该打印出这些）

```text
LRU 淘汰 b: None | a = 1 | c = 3
令牌桶 rate=1/s cap=2: [True, True, False, False, True, True, True, False]
拓扑排序: ['spec', 'code', 'docs', 'test', 'review']
环检测: 有环：['a', 'b']
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 令牌桶（每秒 1 个、容量 2）在第 0.5 秒的请求为什么被拒？

- A. 桶坏了
- B. 第 0 秒用掉了 2 个令牌，到 0.5 秒只补了 0.5 个，不够 1 个
- C. 第 0.5 秒不在时间范围内

<details><summary>答案与解析</summary>

**正确答案：B**。第 0 秒前两个请求用完初始的 2 个令牌，第三个被拒；0.5 秒补到 0.5，还不够；1.0 秒补到 1，放行。

</details>

### 2. 先作答

# 第 3.0 秒连续 3 个请求，放行几个？

- A. 1 个
- B. 2 个
- C. 3 个

<details><summary>答案与解析</summary>

**正确答案：B**。从 1.0 秒到 3.0 秒补了 2 个，达到容量上限 2（多的不累积），放行两个，第三个被拒。

</details>

### 3. 先作答

# 拓扑排序里 docs 为什么排在 test 前面？

- A. docs 依赖 test
- B. spec 完成后 code 和 docs 同时变成入度 0，按排序 code 先出、docs 后出；test 要等 code 出队后才入队
- C. 随机的

<details><summary>答案与解析</summary>

**正确答案：B**。队列里依次是 spec → code、docs → test → review；排序保证同一时刻入度为 0 的节点顺序确定。

</details>

### 4. 先作答

LRU 为什么用双向链表而不是单链表？

- A. 双向链表更省内存
- B. 删除中间节点要改前一个节点的指针，双向链表能 O(1) 拿到 prev
- C. 单链表不能插入

<details><summary>答案与解析</summary>

**正确答案：B**。单链表要从头遍历才能找到前一个节点，删除变成 O(n)。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 手写题五步？</summary>

确认需求和边界 → 说思路和复杂度 → 写代码 → 自己写正常、边界、异常测试 → 说生产扩展（锁、监控、配置化）。

</details>

<details><summary>2. LRU 的实现要点？</summary>

dict 存 key → 节点 O(1) 查找，双向链表 + 头尾哨兵维护使用顺序；get 命中移到头部，put 满了删尾部前一个；Python 可用 OrderedDict。

</details>

<details><summary>3. 拓扑排序怎么检测环？</summary>

Kahn 算法：取完所有入度为 0 的节点后，输出数量少于节点总数就有环，剩下的节点就是环上或被环卡住的。

</details>

## 动手任务

关掉今天的代码，**计时 45 分钟**在白纸或空文件里把三道题从零写一遍并跑通测试（每道 15 分钟），超时的题标出卡在哪一步。然后加一道：用 `collections.deque` 写滑动窗口限流 `allow(now) -> bool`（窗口 1 秒最多 2 次），写 4 个测试。交付：四道题的代码 + 测试输出 + 每道题的实际用时。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一位后端面试官，现在考我手写代码。请从这几道里随机出一道：LRU 缓存、令牌桶限流、拓扑排序（带环检测）、带并发上限的 asyncio gather、指数退避重试、SSE 解析器、滑动窗口限流。规则：先只给题目，看我会不会主动问边界条件（如果我没问，最后扣分）；我写代码时你不要提示；我写完后你给 3 个我没测到的边界用例让我口头说结果；最后追问一个生产化扩展（并发安全、多实例、监控）。给出评分：正确性、边界意识、代码风格、沟通各 10 分。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 305 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day304](../Day304/README.md) ｜ [总目录](../INDEX.md) ｜ [Day306 →](../Day306/README.md)
