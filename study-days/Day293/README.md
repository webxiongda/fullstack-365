# Day 293 · 项目 M42：文档、架构图与 ADR

> 第 42 周 · Python 八股二轮 ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-10-02（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M42：给 YokeAgent 和 YokeDev 写好 README、Mermaid 架构图（部署 + 数据流）和至少 3 篇 ADR，并找一个"新人"按文档从零跑起来，再用脚本在 CI 里检查文档完整性

**为什么值得学**：面试官很可能先看 GitHub 再决定要不要约面；3 分钟看懂的 README 和写清取舍的 ADR，能证明你做决策有依据，也是项目深挖时最好的提纲

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M42 的验收标准？
2. ADR 包含哪几部分？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**。目标是 **M42：文档、架构图与 ADR**，技术栈 **Markdown + Mermaid**。交付物：两个项目的 README、架构图、至少 3 篇架构决策记录（ADR）。验收标准（和"项目"页一致）：① README 3 分钟内能看懂项目做什么；② 架构图覆盖部署和数据流；③ ADR 写清背景、方案、取舍；④ 有新人从零跑起来的步骤并亲自验证过。下面 7 步按顺序做。

**第 1 步：README 骨架（30 分钟）**：按读者的耐心排顺序，越往下越细：

```
# YokeAgent
一句话：企业级多 Agent 执行平台，任务可暂停、可恢复、可审计。
[演示 GIF / 3 分钟视频链接]

## 30 秒看懂      解决什么问题、给谁用、和直接调 LLM API 有什么不同（3～5 行）
## 核心能力        状态机与断点续跑、调度限流、沙箱、Trace、评测门禁（每条一行 + 链接到文档）
## 架构            Mermaid 图 + 每个组件一句话
## 关键数据        压测（M36）、评测成功率（M31）、Lighthouse（M41）、成本（M34）
## 从零跑起来      复制即可执行的命令，带预期输出
## 目录结构
## 架构决策        ADR 列表
## 路线图与局限
```

**关键点**：第一屏（不滚动）就要回答"这是什么、做到什么程度"；关键数据写具体数字和测试条件，不写"高性能、高可用"。

**第 2 步：架构图（30 分钟）**：画两张，不要一张图塞所有东西。部署图回答"跑在哪"，数据流图回答"一个请求怎么走"：

```
flowchart LR
  subgraph ECS["ECS 单机（docker compose）"]
    Nginx --> API["FastAPI API"]
    API --> PG[("PostgreSQL")]
    API --> Redis[("Redis")]
    Worker["Agent Worker × N"] --> PG
    Worker --> Redis
    Worker --> Sandbox["Docker 沙箱"]
  end
  Console["React 控制台"] --> Nginx
  Worker --> Gateway["模型网关"] --> LLM["模型厂商 API"]
  Worker -. Trace .-> Langfuse

sequenceDiagram
  participant U as 控制台
  participant A as API
  participant Q as 队列
  participant W as Worker
  U->>A: POST /runs（Idempotency-Key）
  A->>Q: 入队 run_id
  A-->>U: 202 run_id
  W->>Q: 领取（租约）
  W->>W: 每步写检查点
  W-->>U: SSE 事件（带 id，可续传）
```

**坑**：GitHub 渲染 Mermaid 时节点文字里有括号、引号要用双引号包起来；图里的组件名和代码目录名保持一致。

**第 3 步：ADR（45 分钟）**：每篇一页，模板（Michael Nygard 格式加"备选方案"）：

```
# ADR-0001 任务持久化用 PostgreSQL 状态机，暂不引入 Temporal
状态：已采纳（2027-xx-xx）
## 背景      当前任务量、团队规模、要解决的问题（崩溃恢复、幂等）
## 决策      runs 表状态机 + 租约 + 步骤检查点 + 幂等键
## 备选方案  Temporal：能力完整，但要多运维一套集群；Celery：没有步骤级检查点
## 后果      好处：少一个组件、和业务数据同库同事务；代价：重放、定时器要自己写；
            触发重新评估的条件：日任务量超过 X 或需要跨服务编排
```

至少写 3 篇，建议题目：① 持久化执行：PostgreSQL 状态机 vs Temporal；② 实时通信：SSE vs WebSocket（第 32 周）；③ 沙箱：Docker vs gVisor / Firecracker（第 29 周）；YokeDev 可以写"用测试作为完成标准，Fix Agent 只看失败输出"。**关键点**：后果里必须写代价和"什么情况下要推翻这个决定"，只写好处的 ADR 没有说服力。

**第 4 步：YokeDev 的 README（20 分钟）**：重点是端到端流程图（需求 → 设计 → 编码 → 测试 → 修复 → Review → 发布）和 M40 演示的数据：总耗时、总成本、人工介入次数。说清 Agent 做了什么、人做了什么。

**第 5 步：从零跑起来，找人验证（30 分钟）**：步骤要写到"复制即可执行"：clone → 复制 `.env.example` 为 `.env` → `docker compose up -d` → 迁移数据库 → 启动 → 打开某个地址看到某个页面 → 跑一个示例任务。找一个朋友（或者自己在全新的目录、全新的虚拟机里）照着做，计时，记录卡住的地方并补进文档。**坑**：作者本机有缓存、有全局安装的工具，自己跑永远是通的。

**第 6 步：文档 CI 检查（15 分钟）**：下面的代码检查 README 必备小节有没有、是不是空的、架构图有没有画数据存储、启动步骤够不够；ADR 有没有"背景、决策、备选方案、后果"。放进 GitHub Actions，文档不合格 CI 失败。

**第 7 步：GitHub 门面（10 分钟）**：仓库 About 写一句话和演示链接，加 topics（ai-agent、fastapi、langgraph、react），两个仓库 pin 到个人主页，README 顶部放 CI 徽章。

**常见坑汇总**：README 第一屏是安装命令而不是"这是什么"；架构图画成了类图；ADR 是事后美化，看不出当时为什么这么选；数据没有测试条件；从零跑起来只有作者验证过。

**面试这样答：**我给两个项目都写了 ADR，比如任务持久化为什么用 PostgreSQL 状态机而不是 Temporal：当时任务量不大，团队就我一个人，多运维一套集群的成本高于收益，而且状态机和业务数据在同一个库里可以同事务更新；代价是重放和定时器要自己实现，我也写了重新评估的条件，日任务量超过某个量级或者需要跨服务编排时就迁移。README 第一屏说清项目做什么和关键数据，从零跑起来的步骤我请朋友在新机器上照着做过一遍，修了 3 处遗漏。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day293_m42_doc_check.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 293        # 打开这一天
node study-days/day.js 293 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day293_m42_doc_check.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 26 | `def sections()` |
| 31 | `def check_readme()` |
| 47 | `def check_adr()` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 项目日 M42：文档自检脚本，CI 里跑，检查 README 和 ADR 是否满足验收标准（示例文档写在字符串里）
import re
```

#### 第 2 段 · 原文件第 4～17 行

````python
README = """# YokeAgent
企业级多 Agent 执行平台：把一个需求拆成多步任务，可暂停、可恢复、可审计。
## 30 秒看懂
## 架构
```mermaid
flowchart LR
  Console --> API --> Queue --> Worker --> Gateway
  Worker --> PG[(PostgreSQL)]
```
## 从零跑起来
1. uv sync
2. docker compose up -d
## 关键数据
"""
````

#### 第 3 段 · 原文件第 18～23 行

```python
ADRS = {
    "0001-用 PostgreSQL 状态机而不是 Temporal.md": "## 背景\n任务量小\n## 决策\n状态机 + 租约\n## 备选方案\nTemporal\n## 后果\n迁移成本",
    "0002-事件流用 SSE.md": "## 背景\n只需服务端推送\n## 决策\nSSE + Last-Event-ID\n## 后果\n需要处理代理缓冲",
    "0003-前端 Monorepo 用 pnpm + Turborepo.md": "## 背景\n## 决策\npnpm workspace\n## 备选方案\nNx\n## 后果\n缓存命中",
}
ADR_SECTIONS = ["背景", "决策", "备选方案", "后果"]
```

#### 第 4 段 · 原文件第 26～28 行

```python
def sections(md: str) -> dict[str, str]:
    parts = re.split(r"^## (.+)$", md, flags=re.M)      # [前言, 标题1, 内容1, 标题2, 内容2, ...]
    return {parts[i].strip(): parts[i + 1].strip() for i in range(1, len(parts), 2)}
```

#### 第 5 段 · 原文件第 31～44 行

````python
def check_readme(md: str) -> list[str]:
    s, problems = sections(md), []
    for need in ["30 秒看懂", "架构", "从零跑起来", "关键数据"]:
        if need not in s:
            problems.append(f"缺少小节「{need}」")
        elif not s[need]:
            problems.append(f"小节「{need}」是空的")
    mermaid = re.findall(r"```mermaid\n(.*?)```", md, flags=re.S)
    if not any("PG" in m or "PostgreSQL" in m for m in mermaid):
        problems.append("架构图没有画出数据存储")
    steps = re.findall(r"^\d+\. ", s.get("从零跑起来", ""), flags=re.M)
    if len(steps) < 4:
        problems.append(f"从零跑起来只有 {len(steps)} 步，缺少配置 .env、迁移数据库、启动、验证等步骤")
    return problems
````

#### 第 6 段 · 原文件第 47～51 行

```python
def check_adr(md: str) -> list[str]:
    s = sections(md)
    missing = [k for k in ADR_SECTIONS if k not in s]
    empty = [k for k in ADR_SECTIONS if k in s and not s[k]]
    return [f"缺少「{k}」" for k in missing] + [f"「{k}」是空的" for k in empty]
```

#### 第 7 段 · 原文件第 54～61 行

```python
print("README:")
for p in check_readme(README) or ["通过"]:
    print("  -", p)
for name, md in ADRS.items():
    problems = check_adr(md)
    print(f"{name}: {'通过' if not problems else '；'.join(problems)}")
total = len(check_readme(README)) + sum(len(check_adr(m)) for m in ADRS.values())
print(f"共 {total} 个问题，{'可以合并' if total == 0 else 'CI 失败，补完再提交'}")
```

### 参考输出（你的程序最后应该打印出这些）

```text
README:
  - 小节「30 秒看懂」是空的
  - 小节「关键数据」是空的
  - 从零跑起来只有 2 步，缺少配置 .env、迁移数据库、启动、验证等步骤
0001-用 PostgreSQL 状态机而不是 Temporal.md: 通过
0002-事件流用 SSE.md: 缺少「备选方案」
0003-前端 Monorepo 用 pnpm + Turborepo.md: 「背景」是空的
共 5 个问题，CI 失败，补完再提交
```

## 本周项目里程碑 M42

**文档、架构图与 ADR** ｜ 技术栈：Markdown + Mermaid

两个项目的 README、架构图、至少 3 篇架构决策记录（ADR）

验收标准：

- [ ] README 3 分钟内能看懂项目做什么
- [ ] 架构图覆盖部署和数据流
- [ ] ADR 写清背景、方案、取舍
- [ ] 有新人从零跑起来的步骤并亲自验证过

**面试讲法**：面试官可能先看 GitHub，文档和 ADR 能证明我做决策是有依据的。

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，0002-事件流用 SSE.md 的检查结果是？

- A. 通过
- B. 缺少「备选方案」
- C. 「背景」是空的

<details><summary>答案与解析</summary>

**正确答案：B**。它只有背景、决策、后果，没有写考虑过哪些备选方案，看不出取舍。

</details>

### 2. 先作答

# 今天代码里 README 的"从零跑起来"为什么不合格？

- A. 没有用 Mermaid
- B. 只有 2 步，缺配置 .env、迁移数据库、启动、验证等步骤
- C. 标题写错了

<details><summary>答案与解析</summary>

**正确答案：B**。步骤少于 4 步，新人照着做跑不起来。

</details>

### 3. 先作答

一篇 ADR 的"后果"部分最应该包含什么？

- A. 只写这个方案的好处
- B. 好处、代价，以及什么情况下需要重新评估这个决定
- C. 实现代码

<details><summary>答案与解析</summary>

**正确答案：B**。只写好处的 ADR 没有说服力，面试官会追问代价。

</details>

### 4. 先作答

"从零跑起来"的步骤怎么才算验证过？

- A. 作者在自己电脑上跑通
- B. 找别人或在全新环境里照着文档执行一遍，记录并修复卡住的地方
- C. CI 编译通过

<details><summary>答案与解析</summary>

**正确答案：B**。作者本机有缓存和全局工具，自己跑总是通的。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M42 的验收标准？</summary>

README 3 分钟能看懂项目做什么；架构图覆盖部署和数据流；ADR 写清背景、方案、取舍；新人从零跑起来的步骤亲自验证过。

</details>

<details><summary>2. ADR 包含哪几部分？</summary>

标题和状态、背景、决策、备选方案、后果（好处、代价、重新评估的条件）。

</details>

## 动手任务

按上面 7 步完成 M42：YokeAgent 和 YokeDev 两个仓库的 README、`docs/architecture.md`（部署图 + 数据流时序图）、`docs/adr/` 下至少 3 篇 ADR、`scripts/check_docs.py`（今天的代码改成读真实文件）并接入 CI；附上"新人从零跑起来"的验证记录（谁、用时多久、卡在哪、怎么修的）。**验收标准**（和"项目"页一致）：① README 3 分钟内能看懂项目做什么；② 架构图覆盖部署和数据流；③ ADR 写清背景、方案、取舍；④ 有新人从零跑起来的步骤并亲自验证过。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 M42：YokeAgent 和 YokeDev 的 README、架构图和 3 篇 ADR（粘贴 README 第一屏和一篇 ADR）。请你扮演一个只有 3 分钟看 GitHub 的技术面试官：先告诉我 3 分钟后你理解的"这个项目做什么、做到什么程度"，和我想表达的差在哪；然后针对 ADR 追问：当时还考虑过什么、代价是什么、现在会不会推翻。一次一个问题，只指出文档里不清楚或没有依据的地方，不要替我重写。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 293 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day292](../Day292/README.md) ｜ [总目录](../INDEX.md) ｜ [Day294 →](../Day294/README.md)
