# Day 354 · 算法短板补强

> 第 51 周 · 查漏补缺 ｜ 阶段 P6 · 投递与面试
> 日期：2027-12-02（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：按题型给自己的算法练习做自查，把最常写错的三个模板（滑动窗口、二分查找左边界、Kahn 拓扑排序）默写出来，每个配边界用例自测通过，并能按"澄清 → 举例 → 思路 → 编码 → 走查"的流程完成一道手写题

**为什么值得学**：大厂 Agent 岗一面基本都有 1 道手写题，题目不难但边界一错就挂；拓扑排序还直接对应 YokeAgent 的任务 DAG 和 YokeDev 的"设计 → 编码 → 测试 → Review → 发布"流水线

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 二分左边界的三处配套写法？
2. 拓扑排序怎么判环？
3. 手写题的口头流程？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 模板题 | 解法套路固定的题型，背熟模板再处理边界就能做对 |
| 边界用例 | 空输入、单元素、全相同、目标比所有都大或都小、有环这类最容易出错的输入 |
| 左闭右开 | 二分区间写成 [lo, hi)，循环条件 lo < hi，hi = mid；三处写法要配套 |
| 入度 | 有多少个任务必须先做完它才能开始；入度为 0 的可以马上执行 |
| 走查 | 写完代码后拿一个小例子，逐行念出变量的值，代替"运行一下看看" |

**结论**：算法短板一般不是"没见过这类题"，而是**模板记得模糊 + 边界没测**。补强方法很简单：按题型统计全年练习记录，找出首次通过率最低的 3 类，每类默写模板、写 3 个边界用例、限时 25 分钟做 2 道新题。今天的代码把三个最常写错的模板和 8 个边界用例放在一起，**8/8 通过才算这一项补完**。

**1. 自查清单：按题型看练习记录**

| 题型 | 代表题 | 最常见的错 | 过关标准 |
| --- | --- | --- | --- |
| 滑动窗口 | 无重复字符的最长子串 | 左指针往回跳（"abba"） | 能说清为什么要判断 last[ch] >= left |
| 二分查找 | 第一个 >= target 的位置 | 开闭区间混用导致死循环 | 三处写法（初值、条件、收缩）能配套 |
| 拓扑排序 | 课程表、任务 DAG | 忘了判环 | 出队数量小于节点数就是有环 |
| 堆 Top K | 前 K 个高频元素 | 用最大堆导致 O(n log n) | 大小为 K 的最小堆，O(n log K) |
| 哈希 + 双向链表 | LRU 缓存 | 更新已有 key 时没移到最新 | 能用 OrderedDict 的 move_to_end 写出来 |
| BFS | 最短步数 | 入队时没标记，重复入队 | 入队即标记 visited |

**2. 补强方法**

- **默写模板**：白纸写，不看答案，写完对照今天的代码逐行比。
- **先写边界用例再写代码**：和测试驱动一样，用例比实现更能暴露理解漏洞。
- **限时 25 分钟**：做同类型的新题。超时就看题解，第二天重做，记进错题本。
- **口头流程**（面试时边讲边写）：① 澄清输入范围和边界（能为空吗、有重复吗）；② 举一个小例子；③ 说思路和复杂度，面试官点头再写；④ 编码；⑤ 拿例子走查，再说边界。

**3. 检验题（示例面试题 + 标准答案 + 追问链）**

| 题目 | 标准答案要点 | 追问链 |
| --- | --- | --- |
| 给你一组 Agent 任务和依赖，判断能不能执行完、按什么顺序执行 | Kahn 拓扑排序：算入度，入度 0 的入队，出队时把后继入度减一；出队数少于节点数说明有环，返回错误 | 能并行执行的有哪些（同一时刻队列里的节点）→ 某个任务失败了怎么办（它的所有后继标记跳过）→ 节点很多时怎么找环的具体路径（DFS 三色标记） |
| "abba" 的最长无重复子串长度 | 2。第二个 a 时上次位置 0 已经在窗口左边（left 是 2），不能让 left 跳回 1 | 字符集很大怎么办（dict 就行，空间 O(min(n, 字符集))）→ 要返回子串本身呢（记录 best 时的 left） |
| lower_bound([1, 2, 5], 9) 返回什么 | 3，即数组长度，表示"应该插在最后" | 改成"最后一个 <= target"（找第一个 > target 的位置再减一）→ Python 里现成的是什么（bisect.bisect_left） |

**4. 今天的代码**：三个模板各自的坑都写在注释里。拓扑排序里对后继节点 `sorted` 了一下，保证同一层的顺序固定：code 做完后 review 和 test 同时变成可执行，按名字先 review 后 test。实际调度中，这一层的两个任务可以**并行**跑，这就是 YokeAgent 任务 DAG 的执行方式。

**面试这样答：**（被问"Agent 的多个子任务有依赖关系，怎么调度"）把任务建成 DAG，用 Kahn 拓扑排序：先算每个任务的入度，入度为 0 的放进就绪队列，可以并行执行；一个任务完成后把它后继的入度减一，减到 0 就进队列。如果最后执行的数量少于任务总数，说明有环，在提交阶段就拒绝。某个任务失败时，它的下游全部标记为跳过，其他分支继续跑。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day354_templates.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 354        # 打开这一天
node study-days/day.js 354 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day354_templates.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 4 | `def longest_unique()` |
| 15 | `def lower_bound()` |
| 26 | `def topo_order()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 算法短板补强：最常写错的三个模板，各配一组边界用例自测
from collections import deque
```

#### 第 2 段 · 原文件第 4～13 行

```python
def longest_unique(s: str) -> int:
    # 滑动窗口：右指针扩张，出现重复就把左指针跳到重复字符上次位置的下一位
    last: dict[str, int] = {}
    left = best = 0
    for right, ch in enumerate(s):
        if ch in last and last[ch] >= left:  # 坑：必须判断上次位置还在窗口内
            left = last[ch] + 1
        last[ch] = right
        best = max(best, right - left + 1)
    return best
```

#### 第 3 段 · 原文件第 15～24 行

```python
def lower_bound(nums: list[int], target: int) -> int:
    # 二分：返回第一个 >= target 的下标，左闭右开 [lo, hi)，循环条件 lo < hi
    lo, hi = 0, len(nums)
    while lo < hi:
        mid = (lo + hi) // 2
        if nums[mid] < target:
            lo = mid + 1
        else:
            hi = mid
    return lo
```

#### 第 4 段 · 原文件第 26～41 行

```python
def topo_order(deps: dict[str, list[str]]) -> list[str] | None:
    # Kahn 拓扑排序：Agent 任务 DAG 的执行顺序；有环返回 None
    nodes = sorted(set(deps) | {d for ds in deps.values() for d in ds})
    indeg = {n: 0 for n in nodes}
    nxt: dict[str, list[str]] = {n: [] for n in nodes}
    for node, ds in deps.items():
        for d in ds:  # d 先做，node 后做
            nxt[d].append(node)
            indeg[node] += 1
    q = deque(n for n in nodes if indeg[n] == 0)
    order = []
    while q:
        n = q.popleft()
        order.append(n)
        for m in sorted(nxt[n]):
            indeg[m] -= 1
```

#### 第 5 段 · 原文件第 42～44 行

```python
            if indeg[m] == 0:
                q.append(m)
    return order if len(order) == len(nodes) else None  # 坑：出队数不足说明有环
```

#### 第 6 段 · 原文件第 46～61 行

```python
CASES = [
    ("滑窗 abba", longest_unique("abba"), 2),
    ("滑窗 空串", longest_unique(""), 0),
    ("滑窗 pwwkew", longest_unique("pwwkew"), 3),
    ("二分 命中重复值", lower_bound([1, 2, 2, 2, 5], 2), 1),
    ("二分 比所有都大", lower_bound([1, 2, 5], 9), 3),
    ("二分 空数组", lower_bound([], 3), 0),
    ("拓扑 研发流水线", topo_order({"code": ["design"], "test": ["code"], "review": ["code"], "release": ["test", "review"]}),
     ["design", "code", "review", "test", "release"]),
    ("拓扑 有环", topo_order({"a": ["b"], "b": ["a"]}), None),
]
passed = 0
for name, got, want in CASES:
    ok = got == want
    passed += ok
    print(f"{'✅' if ok else '❌'} {name}: {got}")
```

#### 第 7 段 · 原文件第 62 行

```python
print(f"{passed}/{len(CASES)} 通过")
```

### 参考输出（你的程序最后应该打印出这些）

```text
✅ 滑窗 abba: 2
✅ 滑窗 空串: 0
✅ 滑窗 pwwkew: 3
✅ 二分 命中重复值: 1
✅ 二分 比所有都大: 3
✅ 二分 空数组: 0
✅ 拓扑 研发流水线: ['design', 'code', 'review', 'test', 'release']
✅ 拓扑 有环: None
8/8 通过
```

## 自测题（先作答，再点开答案）

### 1. 先作答

longest_unique("abba") 如果去掉 and last[ch] &gt;= left 这个判断，返回多少？

- A. 2
- B. 3
- C. 4

<details><summary>答案与解析</summary>

**正确答案：B**。走到最后的 a 时 left 会从 2 跳回 1，窗口变成 "bba" 长度 3，答案错误。

</details>

### 2. 先作答

今天代码里拓扑排序"研发流水线"的输出是？

- A. ['design', 'code', 'test', 'review', 'release']
- B. ['design', 'code', 'review', 'test', 'release']
- C. None

<details><summary>答案与解析</summary>

**正确答案：B**。code 的后继按名字排序后 review 在 test 前面。

</details>

### 3. 先作答

lower_bound([1, 2, 2, 2, 5], 2) 返回？

- A. 1
- B. 2
- C. 3

<details><summary>答案与解析</summary>

**正确答案：A**。第一个 &gt;= 2 的位置是下标 1。

</details>

### 4. 先作答

Kahn 算法怎么判断有环？

- A. 某个节点入度大于 1
- B. 出队的节点数少于总节点数
- C. 队列里同时有两个节点

<details><summary>答案与解析</summary>

**正确答案：B**。环上的节点入度永远减不到 0，不会出队。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 二分左边界的三处配套写法？</summary>

hi = len(nums)，while lo &lt; hi，nums[mid] &lt; target 时 lo = mid + 1，否则 hi = mid。

</details>

<details><summary>2. 拓扑排序怎么判环？</summary>

出队的节点数少于总节点数，说明有节点入度永远不为 0，存在环。

</details>

<details><summary>3. 手写题的口头流程？</summary>

澄清边界 → 举小例子 → 说思路和复杂度 → 编码 → 拿例子走查。

</details>

## 动手任务

统计你全年的算法练习记录（"算法"页），按题型算首次通过率，找出最低的 3 类写进 `gap-week51.md`。对其中一类：白纸默写模板，写 3 个边界用例，然后限时 25 分钟做一道同类新题（例如课程表 II、LRU 缓存），录下自己边讲边写的过程，检查有没有按"澄清 → 举例 → 思路 → 编码 → 走查"走。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一位一面技术面试官，现在给我出一道和 Agent 场景相关的手写算法题（例如任务 DAG 调度、工具调用去重、滑动窗口限流），难度中等。规则：先只给题目，等我澄清问题再回答；我说思路时你只问复杂度和边界，不给提示；我写完代码后，你给 3 个边界用例让我口头走查；最后按"沟通、正确性、边界、复杂度、代码风格"5 项打分，指出最该改进的一项。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 354 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day353](../Day353/README.md) ｜ [总目录](../INDEX.md) ｜ [Day355 →](../Day355/README.md)
