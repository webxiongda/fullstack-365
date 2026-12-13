# Day 262 · 设计 AI Coding 平台

> 第 38 周 · 系统设计（下） ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-09-01（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能设计一个 AI Coding 平台（类似 Cursor 后台 / Devin / 云端 Coding Agent）：讲清会话、代码索引、沙箱池、编辑与测试循环、Git 隔离，以及为什么要用一致性哈希把同一仓库路由到同一台沙箱机

**为什么值得学**：AI Coding 是 Agent 落地最成熟的方向，金山办公、小米的研发效能团队都在做；这道题能把第 35 周的 Coding Agent 原理和这周的系统设计结合起来，也是 YokeDev 的放大版

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. AI Coding 平台的四层？
2. 为什么沙箱调度要用一致性哈希？
3. 热点仓库怎么办？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 沙箱池 | 预先启动好的一批隔离容器 / 微虚拟机，Agent 在里面 clone 代码、改文件、跑测试 |
| 代码索引 | 对仓库做的符号表、Repo Map、向量索引，让 Agent 快速找到相关代码（第 35 周） |
| 一致性哈希 | 把机器和仓库都映射到一个环上，仓库顺时针找最近的机器；加减机器时只有一小部分仓库换机器 |
| 虚拟节点 | 每台机器在环上放很多个点，让分布更均匀 |
| 预热 | 提前把常用仓库 clone 好、依赖装好，用户来了直接用 |

**结论**：AI Coding 平台的难点不在模型调用，而在**"让 Agent 在真实代码仓库里安全、快速地干活"**：每个会话一个隔离的沙箱和 Git 分支，代码索引和依赖缓存决定速度，测试结果决定是否完成。同一个仓库的会话要**尽量落在同一台沙箱机**，才能复用已经 clone 的代码和装好的依赖，这就需要一致性哈希。

**1. 需求澄清**

- 形态：IDE 插件里的实时补全 / 对话（毫秒到秒级），还是云端异步 Agent（提交一个 Issue，几十分钟后给 PR）？今天按**云端异步 Agent** 设计。
- 仓库规模：平均多大？有没有几 GB 的 monorepo？
- 安全：代码能不能出公司网络？沙箱能不能联网（装依赖需要）？
- 完成标准：测试通过、Lint 通过、人工 Review？

**2. 容量估算**：1 万名开发者，每人每天 2 个异步任务，每个任务平均 15 分钟沙箱时间。每天 2 万个任务，集中在 10 小时内，平均每秒 0.56 个；同时占用的沙箱 = 0.56 × 900 秒 ≈ **500 个**，峰值按 2 倍算 1000 个。每个沙箱 2 核 4GB，需要约 2000 核 4TB 内存，按 32 核机器算 60～70 台。冷启动 clone + 装依赖要 2～5 分钟，**缓存命中率每提高 10%，就少等很多分钟**，所以亲和性路由很值钱。

**3. 架构**

| 层 | 组件 | 关键点 |
| --- | --- | --- |
| 接入 | Issue / IDE / Slack 入口、任务 API | 任务绑定仓库、分支、需求描述 |
| 会话与编排 | Coding Agent 主循环：读 → 改 → 跑 → 验（第 35 周） | 每步写 Checkpoint；最大轮数和预算 |
| 代码理解 | 索引服务：ripgrep、AST 符号表、Repo Map、向量索引 | 按 commit 增量更新，多会话共享 |
| 沙箱层 | 沙箱调度器 + 沙箱机（容器 / Firecracker 微虚拟机） | 一致性哈希按仓库路由；预热池；资源限制；网络白名单 |
| Git 层 | 每个任务一个 worktree / 分支，产出 PR | 不直接推主分支；commit 带 Agent 标识 |
| 模型层 | 模型网关（第 260 天）：规划用强模型，改代码 / 总结用便宜模型 | 按任务记 token 成本 |

**4. 数据模型**

```
coding_task(id, tenant_id, repo, base_commit, branch, issue_text, status,
            max_rounds, rounds, pr_url, cost)
coding_step(task_id, seq, kind, tool, args, result_ref, tokens)   -- 读 / 改 / 跑 / 验
sandbox(id, host, repo, status, leased_by, last_used_at)
repo_cache(host, repo, commit, deps_hash, size_mb, last_hit_at)
```

**5. 关键流程**

1. 任务进来，沙箱调度器用一致性哈希算出仓库对应的沙箱机；那台机器有空位且有缓存就直接用，满了就顺时针找下一台。
2. 沙箱里 `git worktree add` 出任务分支（第 35 周），依赖缓存按 lock 文件哈希复用。
3. Coding Agent 循环：用索引找相关文件 → 生成 patch → 应用 → 跑测试 → 失败把输出交给 Fix 步骤（第 265 天的 M38），最多 N 轮。
4. 测试全绿后推分支、开 PR，PR 描述里附上改动说明和测试结果；沙箱归还到池子，worktree 清理。

**为什么用一致性哈希**（今天的代码）：2000 个仓库分到 4 台沙箱机。如果用 `hash % 机器数`，扩到 5 台时 **81.1%** 的仓库会换机器，缓存几乎全部失效；一致性哈希只搬走 **23.8%**（理论值 1/5），而且被搬走的全部去了新机器 sandbox-5，老机器之间不互相搬。虚拟节点从 1 个加到 100 个，最忙和最闲的机器从 1038 对 173 变成 541 对 459，分布均匀了。前端类比：像 CDN 按 URL 哈希选边缘节点，加节点时不想让整个缓存失效。

**6. 扩展与故障**

- **热点仓库**：一个 monorepo 有几百个会话，一台机器扛不住。热点仓库在环上映射到多台机器（取顺时针的前 K 台），或者单独给它一组专用沙箱机。
- **沙箱机宕机**：它的仓库自然落到环上的下一台，冷启动一次；正在跑的任务从 Checkpoint 恢复（第 256 天）。
- **安全**：沙箱默认无网络，只放行包管理源；密钥不进沙箱，需要时通过受控的代理调用（第 29 周）；Agent 生成的代码当作不可信代码执行。
- **成本**：沙箱空闲 10 分钟回收，夜间缩容；大部分 token 花在读代码上，用 Repo Map 和精确检索减少塞进上下文的文件。

**7. 面试官追问**

- "为什么不每次都起新容器？"→ 冷启动 clone + 装依赖要几分钟，会话体验和成本都受不了；用预热池 + 仓库亲和路由，把大部分任务变成热启动。
- "怎么判断 Agent 改对了？"→ 以测试为客观标准，再加 Lint 和类型检查；没有测试的仓库先让 Agent 补测试再改；最终由人 Review PR。
- "同一个仓库两个任务同时改同一个文件？"→ 每个任务独立 worktree 和分支，互不影响，冲突在合并 PR 时由 Git 处理。

**面试这样答：**我把 AI Coding 平台拆成任务编排、代码理解、沙箱和 Git 四层。每个任务在独立沙箱里开一个 worktree 分支，Coding Agent 按"读、改、跑、验"循环，以测试通过作为完成标准，最后开 PR 由人 Review。性能关键在沙箱缓存：按估算峰值要上千个沙箱，冷启动要几分钟，所以沙箱调度用一致性哈希按仓库路由，同一仓库落在同一台机器上复用代码和依赖；扩容时只有约 1/N 的仓库换机器，取模会让八成缓存失效。热点仓库映射到多台机器，沙箱默认无网络、密钥不进沙箱。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day262_consistent_hash.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 262        # 打开这一天
node study-days/day.js 262 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day262_consistent_hash.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 7 | `def h()` |
| 11 | `class Ring` |
| 12 | `def __init__()` |
| 17 | `def get()` |
| 22 | `def mod_n()` |

### 分段参考（共 10 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# AI Coding 平台：同一个仓库的会话尽量落到同一台沙箱机（仓库缓存、依赖缓存命中），扩容时只搬一小部分
import bisect
import hashlib
from collections import Counter
```

#### 第 2 段 · 原文件第 7～8 行

```python
def h(key: str) -> int:
    return int(hashlib.md5(key.encode()).hexdigest()[:8], 16)   # 确定性哈希，别用内置 hash()
```

#### 第 3 段 · 原文件第 11～15 行

```python
class Ring:
    def __init__(self, nodes: list[str], vnodes: int = 100) -> None:
        # 每台机器在环上放 vnodes 个虚拟节点，分布更均匀
        self.points = sorted((h(f"{n}#{i}"), n) for n in nodes for i in range(vnodes))
        self.keys = [p for p, _ in self.points]
```

#### 第 4 段 · 原文件第 17～19 行

```python
    def get(self, repo: str) -> str:
        i = bisect.bisect(self.keys, h(repo)) % len(self.points)   # 顺时针找第一个节点
        return self.points[i][1]
```

#### 第 5 段 · 原文件第 22～23 行

```python
def mod_n(nodes: list[str], repo: str) -> str:
    return nodes[h(repo) % len(nodes)]          # 取模：机器数一变，大部分仓库都换机器
```

#### 第 6 段 · 原文件第 26～28 行

```python
repos = [f"github.com/team{i % 37}/repo{i}" for i in range(2000)]
old_nodes = ["sandbox-1", "sandbox-2", "sandbox-3", "sandbox-4"]
new_nodes = old_nodes + ["sandbox-5"]
```

#### 第 7 段 · 原文件第 30～31 行

```python
old_ring, new_ring = Ring(old_nodes), Ring(new_nodes)
print("4 台机器的分布:", dict(sorted(Counter(old_ring.get(r) for r in repos).items())))
```

#### 第 8 段 · 原文件第 33～36 行

```python
moved_mod = sum(mod_n(old_nodes, r) != mod_n(new_nodes, r) for r in repos)
moved_ring = sum(old_ring.get(r) != new_ring.get(r) for r in repos)
print(f"扩容到 5 台，取模要搬 {moved_mod / len(repos):.1%} 的仓库")
print(f"扩容到 5 台，一致性哈希只搬 {moved_ring / len(repos):.1%}（理论值 1/5 = 20%）")
```

#### 第 9 段 · 原文件第 38～39 行

```python
targets = Counter(new_ring.get(r) for r in repos if old_ring.get(r) != new_ring.get(r))
print("被搬走的仓库都去了:", dict(targets))
```

#### 第 10 段 · 原文件第 41～43 行

```python
for v in (1, 10, 100):
    counts = Counter(Ring(old_nodes, v).get(r) for r in repos)
    print(f"虚拟节点 {v:>3} 个：最多 {max(counts.values())}，最少 {min(counts.values())}")
```

### 参考输出（你的程序最后应该打印出这些）

```text
4 台机器的分布: {'sandbox-1': 541, 'sandbox-2': 491, 'sandbox-3': 509, 'sandbox-4': 459}
扩容到 5 台，取模要搬 81.1% 的仓库
扩容到 5 台，一致性哈希只搬 23.8%（理论值 1/5 = 20%）
被搬走的仓库都去了: {'sandbox-5': 476}
虚拟节点   1 个：最多 1038，最少 173
虚拟节点  10 个：最多 596，最少 417
虚拟节点 100 个：最多 541，最少 459
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，从 4 台扩到 5 台，取模方式要搬走多少仓库？

- A. 20.0%
- B. 23.8%
- C. 81.1%

<details><summary>答案与解析</summary>

**正确答案：C**。取模的结果和机器数强相关，机器数一变绝大部分仓库都换了机器；一致性哈希只搬 23.8%。

</details>

### 2. 先作答

# 一致性哈希扩容时，被搬走的仓库去了哪里？

- A. {'sandbox-5': 476}
- B. 平均分到 5 台机器
- C. {'sandbox-1': 476}

<details><summary>答案与解析</summary>

**正确答案：A**。新机器在环上插入的点只会"抢走"它逆时针方向那一小段，所以被搬走的全部去了新机器，老机器之间不互相搬。

</details>

### 3. 先作答

# 虚拟节点只有 1 个时，最忙和最闲的机器分别分到多少仓库？

- A. 最多 541，最少 459
- B. 最多 1038，最少 173
- C. 最多 596，最少 417

<details><summary>答案与解析</summary>

**正确答案：B**。每台机器在环上只有一个点，各自负责的弧长差别很大；加到 100 个虚拟节点后变成 541 对 459。

</details>

### 4. 先作答

为什么代码里用 hashlib.md5 而不是 Python 内置的 hash()？

- A. md5 更快
- B. 内置 hash() 对字符串每次进程启动会随机加盐，不同机器 / 重启后结果不同，路由会乱
- C. hash() 不能用于字符串

<details><summary>答案与解析</summary>

**正确答案：B**。路由要求所有调度器实例对同一个仓库算出同一个结果，必须用确定性哈希。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. AI Coding 平台的四层？</summary>

任务编排（读、改、跑、验循环 + Checkpoint）、代码理解（ripgrep、AST、Repo Map、向量索引）、沙箱（预热池、亲和路由、资源和网络限制）、Git（每任务一个 worktree 分支，产出 PR）。

</details>

<details><summary>2. 为什么沙箱调度要用一致性哈希？</summary>

同一仓库落在同一台机器上能复用 clone 和依赖缓存；扩缩容时只有约 1/N 的仓库换机器，取模会让大部分缓存失效；虚拟节点让分布均匀。

</details>

<details><summary>3. 热点仓库怎么办？</summary>

把热点仓库映射到环上顺时针的前 K 台机器分担，或者给它单独一组专用沙箱机。

</details>

## 动手任务

1. 给今天的 Ring 加 `get_n(repo, n)`：返回顺时针方向前 n 台**不同的**机器，用来给热点仓库分配多台机器；打印某个仓库的前 3 台。
2. 模拟 sandbox-2 宕机：从环上去掉它，统计有多少仓库换了机器、都去了哪些机器。
3. 在 `docs/system-design/ai-coding.md` 写下 YokeDev（M35、M38）和今天设计的平台差在哪，至少 3 条。

交付：修改后的代码输出、差距清单。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在练系统设计题"设计 AI Coding 平台"（云端异步 Coding Agent，提交 Issue 后自动开 PR），下面是我的分层架构、沙箱调度和 Coding Agent 循环设计（粘贴）。请你扮演面试官，重点追问：沙箱冷启动和缓存、一致性哈希和热点仓库、沙箱安全（网络、密钥、恶意代码）、怎么判断 Agent 改对了、成本控制。每次只问一个问题，我回答后只指出遗漏，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 262 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day261](../Day261/README.md) ｜ [总目录](../INDEX.md) ｜ [Day263 →](../Day263/README.md)
