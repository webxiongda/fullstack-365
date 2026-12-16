# Day 188 · 项目 M27：Python + FastAPI Sidecar 骨架

> 第 27 周 · Python 速通（对照 TS） ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-06-26（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M27：Python + FastAPI Sidecar 骨架，完成「建独立 AI Sidecar：健康检查、鉴权、统一错误、OpenAPI」并通过验收

**为什么值得学**：把第 27 周的知识落到一个可演示的交付物上；面试时这条里程碑就是你的项目证据

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M27 的交付物
2. M27 的验收标准

都能说清 → 直接跳到「自测题」和「动手任务」，用闭卷作答验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 项目日 M27 | Python + FastAPI Sidecar 骨架 |
| 所属阶段 | Q3 · Python 双栈与 AI 工程壁垒 |
| 技术栈 | Python 3.12 + FastAPI + uv |
| 交付物 | 建独立 AI Sidecar：健康检查、鉴权、统一错误、OpenAPI |
| 验收标准 | 4 条，全部勾上才算完成 |

**结论**：项目日不是“再学一节课”，而是把这一周的知识变成一个**能演示、能验收、能讲**的交付物。先明确验收，再动手；做完记数据。

#### 分步指南

1. 明确验收：uv sync 后一条命令启动；与 Java 网关鉴权打通；有 pytest 与 ruff；README 写清部署方式
2. 画数据流 / 调用链：技术栈是 Python 3.12 + FastAPI + uv
3. 做出最小可运行版本：建独立 AI Sidecar：健康检查、鉴权、统一错误、OpenAPI
4. 补测试：正常、异常、边界、并发 / 幂等
5. 记录指标：耗时、成功率、成本或业务数据，写进 README 和项目页
6. 复盘：哪里返工、下周怎么改、面试怎么讲

#### 验收标准

| # | 标准 |
| --- | --- |
| 1 | uv sync 后一条命令启动 |
| 2 | 与 Java 网关鉴权打通 |
| 3 | 有 pytest 与 ruff |
| 4 | README 写清部署方式 |

#### 关键坑

Java 扛业务事务，Python 扛 AI 编排；Sidecar 独立部署，故障不拖垮主站。

**面试这样答：**Java 扛业务事务，Python 扛 AI 编排；Sidecar 独立部署，故障不拖垮主站。

## 今天没有新代码

这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。

## 本周项目里程碑 M27

**Python + FastAPI Sidecar 骨架** ｜ 技术栈：Python 3.12 + FastAPI + uv

建独立 AI Sidecar：健康检查、鉴权、统一错误、OpenAPI

验收标准：

- [ ] uv sync 后一条命令启动
- [ ] 与 Java 网关鉴权打通
- [ ] 有 pytest 与 ruff
- [ ] README 写清部署方式

**面试讲法**：Java 扛业务事务，Python 扛 AI 编排；Sidecar 独立部署，故障不拖垮主站。

## 自测题（先作答，再点开答案）

### 1. 先作答

本里程碑 M27 的交付物是？

- A. 建独立 AI Sidecar：健康检查、鉴权、统一错误、OpenAPI
- B. 只写一份周报，不需要可运行代码
- C. 只改前端样式，不动数据层

<details><summary>答案与解析</summary>

**正确答案：A**。M27 要求交付：建独立 AI Sidecar：健康检查、鉴权、统一错误、OpenAPI

</details>

### 2. 先作答

本里程碑的验收标准不包括？

- A. 能通过演示 / 测试证明
- B. uv sync 后一条命令启动
- C. 代码行数必须超过 2000 行

<details><summary>答案与解析</summary>

**正确答案：C**。验收看可验证的结果，不看代码行数。

</details>

### 3. 先作答

项目日结束时最应该留下什么？

- A. 可复现的代码 / 测试 / 指标 + 一页复盘
- B. 只有口头说明
- C. 只截图不发仓库

<details><summary>答案与解析</summary>

**正确答案：A**。项目日要留下可复现的证据：代码、测试、指标和复盘。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M27 的交付物</summary>

建独立 AI Sidecar：健康检查、鉴权、统一错误、OpenAPI

</details>

<details><summary>2. M27 的验收标准</summary>

uv sync 后一条命令启动；与 Java 网关鉴权打通；有 pytest 与 ruff；README 写清部署方式

</details>

## 动手任务

1. 明确验收：uv sync 后一条命令启动；与 Java 网关鉴权打通；有 pytest 与 ruff；README 写清部署方式
2. 画数据流 / 调用链：技术栈是 Python 3.12 + FastAPI + uv
3. 做出最小可运行版本：建独立 AI Sidecar：健康检查、鉴权、统一错误、OpenAPI
4. 补测试：正常、异常、边界、并发 / 幂等
5. 记录指标：耗时、成功率、成本或业务数据，写进 README 和项目页
6. 复盘：哪里返工、下周怎么改、面试怎么讲

完成后去「项目」页提交仓库链接，勾选 M27 的验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是资深 Java / AI 应用面试官。今天是项目日 M27「Python + FastAPI Sidecar 骨架」，交付物是「建独立 AI Sidecar：健康检查、鉴权、统一错误、OpenAPI」，验收标准是：uv sync 后一条命令启动；与 Java 网关鉴权打通；有 pytest 与 ruff；README 写清部署方式。请对我的交付物做 Code Review / 项目追问：一次只问一个问题，先问验收证据，再追问架构取舍、失败场景和 10 倍流量。不要直接给代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day187](../Day187/README.md) ｜ [总目录](../INDEX.md) ｜ [Day189 →](../Day189/README.md)
