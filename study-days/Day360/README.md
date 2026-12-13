# Day 360 · 年度技术栈回顾

> 第 52 周 · 下一年路线 ｜ 阶段 P6 · 投递与面试
> 日期：2027-12-08（周三） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：按"Python 后端 → LLM / RAG → Agent 核心 → Agent 工程化 → YokeDev"五层回顾全年技术栈，说出每个技术为什么选、锁的哪个版本、和前端的哪个概念对应，并用技术雷达（采用 / 试用 / 评估 / 暂缓）给它们分类，找出"JD 高频但很久没用"的风险项

**为什么值得学**：面试里"介绍一下你的技术栈"是开场题，答成一串名词会被认为只会用；入职后要参与技术选型，也需要知道自己每样东西掌握到什么程度。回顾完的雷达直接决定下一年第一季度补什么

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 技术雷达四个环？
2. 怎么讲技术栈？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 技术雷达 | ThoughtWorks 提出的分类法：采用 Adopt、试用 Trial、评估 Assess、暂缓 Hold |
| 采用 | 能讲原理、扛追问、有项目证据，可以放进简历第一行 |
| 试用 | 能独立写，但证据少或原理讲不深 |
| 评估 | 只跑过 Demo，但目标岗位需要，值得投入 |
| 暂缓 | 用得少也不热门，先不投入 |

**结论**：技术栈回顾不是列清单，而是给每样技术回答三个问题：**为什么选它、掌握到哪一层、有什么证据**。今天的雷达里 FastAPI、混合检索、LangGraph 进了"采用"，这三样是简历第一行；OpenAI Agents SDK 28 周没碰但 JD 高频，是最大的风险项。

**1. 全年技术栈（以本课程锁定的版本为准）**

| 层 | 技术 | 为什么选 | 前端对照 |
| --- | --- | --- | --- |
| Python 后端 | uv + Python 3.12 | 依赖解析快、锁文件可复现、管理 Python 版本 | pnpm + nvm |
| FastAPI 0.167.0 + Pydantic 2.14.4 | 类型即文档，自动 OpenAPI，异步原生 | Express + zod |  |
| SQLAlchemy 2.1.10 + Alembic 1.20.1 | 异步 ORM、迁移可回滚 | Prisma + migrate |  |
| asyncio | 模型调用是 IO 密集，一个进程扛大量并发等待 | Event Loop + Promise |  |
| LLM / RAG | OpenAI 兼容协议 + 模型网关 | 多厂商统一接口，路由、重试、限流集中处理 | 统一的 fetch 封装 |
| pgvector + BM25 + RRF + Rerank | 复用 PostgreSQL，关键词和语义互补 | 前端搜索的模糊匹配 + 排序 |  |
| Agent 核心 | LangGraph 1.3.2 | 状态图 + 检查点 + interrupt，暂停恢复是刚需 | XState 状态机 |
| MCP 2.3.0 | 工具接入的标准协议，一次实现多处复用 | LSP（语言服务协议） |  |
| Agent 工程化 | PostgreSQL 任务表 + 租约 | 断点续跑、幂等、审计都在一个库里 | - |
| OpenTelemetry 1.46.1 | Trace 标准，不绑死某个平台 | 浏览器 Performance API |  |
| Docker 沙箱 | 隔离 Agent 执行的不可信代码 | iframe sandbox |  |
| YokeDev | Repo Map + patch + 测试循环 + worktree | 读改跑验，测试当裁判，改动可 diff | CI 里的 lint + test |

**2. 版本与升级风险**：LangGraph、MCP、OpenAI Agents SDK 这类库版本变化快，全年课程都锁了版本。入职后要做三件事：锁文件进仓库；升级前跑评测集和集成测试；在 ADR 里写清"为什么锁在这个版本、什么条件下升级"。**面试时说版本号要说"以我用的 X 版本为准"**，不要把旧版 API 当成现在的。

**3. 讲技术栈的方法**：按层讲，每层一句"选了什么 + 为什么 + 一个数字"，不要念清单。例如："后端是 FastAPI 加 SQLAlchemy 异步，Worker 用 asyncio，单进程能同时等 200 个模型调用；Agent 层用 LangGraph 做状态图和检查点，任务能暂停等审批再恢复。"

**4. 检验题（示例面试题 + 标准答案 + 追问链）**

| 题目 | 标准答案要点 | 追问链 |
| --- | --- | --- |
| 为什么后端选 Python 不用你熟悉的 Node？ | AI 生态（SDK、评测、数据处理）以 Python 为主，团队招聘也是；Node 的优势在前端和 BFF，我保留在流式展示层 | Python 的 GIL 会不会成为瓶颈（IO 密集用 asyncio，CPU 密集用多进程）→ 两种语言怎么共享类型（OpenAPI 生成 TS 类型） |
| LangGraph 版本升级把你的流程跑坏了，怎么防？ | 锁版本；升级在分支上跑评测集和检查点恢复测试；检查点的序列化格式要兼容，旧 thread 能不能继续跑要专门测 | 老的检查点数据怎么迁移 → 能不能灰度（按租户切新版本 Worker） |

**5. 今天的代码**：按熟练度和证据数分环。注意规则：**能讲原理但证据少于 3 个，也进不了"采用"**，因为简历第一行的东西一定会被深挖。提醒里有两类：热门但 12 周以上没用的（OpenAI Agents SDK），以及能写但证据少的（Celery、MCP、Docker 沙箱）。Temporal 进了"暂缓"，但第 361 天的路线里会把它和分布式基础一起放进第二季度。

**面试这样答：**（被问"介绍一下你的技术栈"）我按层说。后端是 Python 3.12、FastAPI、SQLAlchemy 异步和 PostgreSQL，Worker 用 asyncio；LLM 这层是自己写的 OpenAI 兼容网关，RAG 用 pgvector 加 BM25 做混合检索、RRF 融合再 rerank；Agent 层用 LangGraph 做状态图和检查点，工具通过 MCP 接入；工程化上有任务表加租约做断点续跑、Docker 沙箱、OpenTelemetry Trace 和评测流水线。前端是我原来的主栈 React 和 TypeScript，负责流式展示和审批交互。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day360_tech_radar.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 360        # 打开这一天
node study-days/day.js 360 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day360_tech_radar.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 5 | `class Tech` |
| 27 | `def ring()` |

### 分段参考（共 6 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 年度技术栈回顾：把全年用过的技术按"熟练度 + 证据 + 最近使用"分到技术雷达四个环（数据为示例）
from dataclasses import dataclass
```

#### 第 2 段 · 原文件第 4～11 行

```python
@dataclass(frozen=True)
class Tech:
    name: str
    layer: str
    level: int  # 1 用过、2 能独立写、3 能讲原理扛追问
    evidence: int  # 仓库里能拿出来的证据数（里程碑、测试、压测数据）
    last_week: int  # 最近一次在项目里用到是第几周
    jd_hot: bool  # 目标岗位 JD 里是否高频出现
```

#### 第 3 段 · 原文件第 13～25 行

```python
STACK = [
    Tech("FastAPI", "Python 后端", 3, 6, 52, True),
    Tech("SQLAlchemy 2.0 异步", "Python 后端", 2, 4, 51, True),
    Tech("Celery", "Python 后端", 2, 1, 27, False),
    Tech("pgvector + 混合检索", "LLM / RAG", 3, 4, 47, True),
    Tech("LangGraph", "Agent 核心", 3, 5, 51, True),
    Tech("MCP", "Agent 核心", 2, 2, 46, True),
    Tech("OpenAI Agents SDK", "Agent 核心", 1, 1, 24, True),
    Tech("OpenTelemetry Trace", "Agent 工程化", 2, 3, 49, True),
    Tech("Docker 沙箱", "Agent 工程化", 2, 2, 44, True),
    Tech("Temporal", "Agent 工程化", 1, 0, 27, False),
]
NOW = 52
```

#### 第 4 段 · 原文件第 27～33 行

```python
def ring(t: Tech) -> str:
    # 采用：能讲原理且有证据；试用：能写但证据少；评估：只是用过、但 JD 要；暂缓：不常用也不热门
    if t.level == 3 and t.evidence >= 3:
        return "采用 Adopt"
    if t.level >= 2:
        return "试用 Trial"
    return "评估 Assess" if t.jd_hot else "暂缓 Hold"
```

#### 第 5 段 · 原文件第 35～41 行

```python
order = ["采用 Adopt", "试用 Trial", "评估 Assess", "暂缓 Hold"]
groups: dict[str, list[Tech]] = {r: [] for r in order}
for t in STACK:
    groups[ring(t)].append(t)
for r in order:
    names = "、".join(t.name for t in groups[r]) or "-"
    print(f"{r:<10} {names}")
```

#### 第 6 段 · 原文件第 43～49 行

```python
print("== 提醒 ==")
for t in STACK:
    idle = NOW - t.last_week
    if idle >= 12 and t.jd_hot:  # 热门但 3 个月没碰，最容易在面试里露怯
        print(f"⚠ {t.name}：{idle} 周没用，JD 高频，下一年第一季度补一个小 Demo")
    elif t.level >= 2 and t.evidence <= 2:
        print(f"· {t.name}：能写但证据只有 {t.evidence} 个，补测试或数据")
```

### 参考输出（你的程序最后应该打印出这些）

```text
采用 Adopt   FastAPI、pgvector + 混合检索、LangGraph
试用 Trial   SQLAlchemy 2.0 异步、Celery、MCP、OpenTelemetry Trace、Docker 沙箱
评估 Assess  OpenAI Agents SDK
暂缓 Hold    Temporal
== 提醒 ==
· Celery：能写但证据只有 1 个，补测试或数据
· MCP：能写但证据只有 2 个，补测试或数据
⚠ OpenAI Agents SDK：28 周没用，JD 高频，下一年第一季度补一个小 Demo
· Docker 沙箱：能写但证据只有 2 个，补测试或数据
```

## 自测题（先作答，再点开答案）

### 1. 先作答

今天代码里哪些技术进了"采用 Adopt"？

- A. FastAPI、pgvector + 混合检索、LangGraph
- B. FastAPI、MCP、Docker 沙箱
- C. 全部

<details><summary>答案与解析</summary>

**正确答案：A**。条件是熟练度 3 且证据 &gt;= 3。

</details>

### 2. 先作答

OpenAI Agents SDK 被提醒的原因是？

- A. 证据太多
- B. 28 周没用、JD 高频
- C. 版本太新

<details><summary>答案与解析</summary>

**正确答案：B**。NOW 52 − last_week 24 = 28 周，且 jd_hot 为 True。

</details>

### 3. 先作答

Pydantic 在前端世界最接近的是？

- A. zod
- B. lodash
- C. webpack

<details><summary>答案与解析</summary>

**正确答案：A**。都是运行时校验 + 类型推导。

</details>

### 4. 先作答

面试时说到快速变化的库的 API，最稳妥的说法是？

- A. 按记忆讲最新的
- B. 说明"以我用的 X 版本为准"，并说明锁版本和升级回归的做法
- C. 说这个库不重要

<details><summary>答案与解析</summary>

**正确答案：B**。版本变化快，说清版本和升级策略显示工程经验。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 技术雷达四个环？</summary>

采用（能讲原理 + 有证据）、试用（能写但证据少）、评估（只跑过 Demo 但需要）、暂缓（不常用也不热门）。

</details>

<details><summary>2. 怎么讲技术栈？</summary>

按层讲，每层一句"选了什么 + 为什么 + 一个数字"，不念清单。

</details>

## 动手任务

把你全年用过的技术（至少 12 项）填进今天代码的 `STACK`，诚实标熟练度和证据数，运行得到你的雷达。写 `yoke-agent/docs/career/tech-radar.md`：四个环各有哪些技术、每个"采用"的技术写一句"为什么选 + 一个数字"、提醒里的风险项各写一个补救动作。最后录一段 60 秒"介绍一下你的技术栈"。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是一位 AI Agent 平台研发岗的面试官，第一题是"介绍一下你的技术栈"。规则：听我讲完后，挑我说的 3 个技术分别追问"为什么选它不选 X""你用的哪个版本、升级踩过什么坑""它的原理是什么"；如果我只是在念名词，直接指出；最后告诉我哪些技术我讲得像"采用"级别，哪些只像"试用"级别，建议我简历上怎么排序。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 360 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day359](../Day359/README.md) ｜ [总目录](../INDEX.md) ｜ [Day361 →](../Day361/README.md)
