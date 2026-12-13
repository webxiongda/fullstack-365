# Day 170 · Claude Agent SDK 与 Skills

> 第 25 周 · Agent SDK 与生态 ｜ 阶段 P3 · Agent 核心
> 日期：2027-06-01（周二） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能讲清 Claude Agent SDK 的定位（把 Claude Code 的循环和工具开放出来）以及 Skills 的"渐进式加载"三层机制，并用纯 Python 模拟出按需加载

**为什么值得学**：Skills 是 2025 年 Agent 工程里最实用的上下文管理办法之一，面试问"工具 / 知识太多塞不进上下文怎么办"时它是标准答案之一；YokeAgent 的"技能市场"可以直接照这个格式做

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. Skills 的渐进式加载分哪三层？
2. Claude Agent SDK 和 OpenAI Agents SDK 定位的区别？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| Claude Agent SDK | Anthropic 把 Claude Code 背后的 Agent 循环、内置工具（读写文件、Bash、搜索）、权限和 Hook 打包成的库，原名 Claude Code SDK |
| Skill 技能 | 一个文件夹：里面一份 SKILL.md（开头写 name 和 description），可以再带脚本、模板、参考文档 |
| 渐进式加载 | Progressive Disclosure：先只给模型看"目录"，用到哪个再展开哪个，不一次性全塞进上下文 |
| Hook | 在工具调用前后（PreToolUse / PostToolUse 等）插入自己的检查代码，比如拦截危险命令 |
| Subagent | 主 Agent 派出的子 Agent，有独立的上下文，干完只把结论交回来 |

**结论**：Claude Agent SDK 的思路和 OpenAI 那个不一样，它不是"给你一个循环自己配工具"，而是**直接把一个成熟的 Coding Agent（Claude Code）开放给你用**：文件读写、Bash、搜索、权限审批、上下文压缩、子 Agent 都是现成的。Skills 解决的是"**能力越来越多、上下文装不下**"：启动时只加载每个 Skill 的一两句描述，模型判断要用哪个，才去读它的正文，正文里提到的参考文件和脚本再按需读取或执行。

说明：今天不能联网，以下 SDK 写法根据 Anthropic 官方文档整理，包名和参数以你实际安装的版本为准（这个 SDK 更新很快，装上后先读源码确认）。代码部分只用纯 Python 模拟 Skills 的加载机制。

**1. Claude Agent SDK 长什么样（参考写法，不在今天运行）**

```
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions

async def main():
    options = ClaudeAgentOptions(
        system_prompt="你是 YokeAgent 的运维助手",
        allowed_tools=["Read", "Grep", "Bash", "Skill"],   # 白名单，Skill 也是一个工具
        permission_mode="default",                         # 危险操作需要确认
        cwd="/srv/yoke-agent",
        setting_sources=["project"],                       # 从项目的 .claude/skills/ 加载 Skills
    )
    async for message in query(prompt="看下最近的报错日志", options=options):
        print(message)

asyncio.run(main())
```

- 它在底层启动 Claude Code CLI 作为子进程，通过消息流通信，所以**运行环境要装 Node 和 Claude Code**，这点和纯 Python 库不同。
- 自定义工具用 `@tool` 装饰器写函数，再用 `create_sdk_mcp_server` 包成一个**进程内 MCP Server** 挂进去，工具扩展方式就是第 19 周学的 MCP。
- 多轮对话用 `ClaudeSDKClient`，单次任务用 `query()`。

**2. Skill 的文件格式**

```
.claude/skills/pdf-report/
├── SKILL.md            # 必须有
├── reference/layout.md # 可选：详细参考，正文里提到时才读
└── scripts/make_pdf.py # 可选：可执行脚本，运行它，源码不进上下文

# SKILL.md
---
name: pdf-report
description: 把数据整理成 PDF 周报。用户说"生成周报""导出 PDF"时使用
---
# PDF 周报
1. 先读 reference/layout.md 了解版式
2. 运行 scripts/make_pdf.py
```

**3. 三层加载（今天代码模拟的就是这个）**

| 层 | 什么时候加载 | 放什么 | 今天代码里的大小 |
| --- | --- | --- | --- |
| ① 元数据 | 启动时，全部 Skill 都加载 | name + description | 3 个 Skill 共 146 字 |
| ② 正文 | 模型判断要用这个 Skill 时 | SKILL.md 正文：步骤、规则 | 1639 字 |
| ③ 附带资源 | 正文让它读 / 跑时 | 参考文档读进来；脚本只执行，只有输出进上下文 | 513 字 |

结果：无关问题只花 146 字；写周报花 2298 字；如果把所有 Skill 全塞进系统提示词要 5607 字，而且 Skill 越多差距越大。前端类比：就是**路由懒加载** `React.lazy(() => import('./Page'))`，首屏只加载路由表，进了页面才下载页面代码。

**4. description 是整个机制的命门**：模型只靠这一两句话决定用不用。要写清"**做什么 + 什么时候用**"，最好带上用户会说的原话（触发词）。你自己电脑上 `~/.config/opencode/skills/` 里的 Skill 就是这么写的，可以打开几个看看。

**5. Skills、MCP、Subagent 怎么区分**

|  | 解决什么 | 本质 |
| --- | --- | --- |
| MCP | 让 Agent **能调用**外部系统 | 工具协议（第 19 周） |
| Skill | 让 Agent **知道怎么做**一类事 | 按需加载的说明书 + 脚本 |
| Subagent | 让一件事在**独立上下文**里做完 | 上下文隔离（第 24 周） |

常见坑：Skill 的脚本是会被执行的代码，第三方 Skill 等同于第三方依赖，要审查后再装（第 29 周沙箱）；description 写得太宽，所有问题都命中它，渐进式加载就失效了。

**在 YokeAgent 里**：把"写周报""查日志""发版说明"这类流程做成 Skill 包，Agent 启动只注入元数据，后端记录每个 Skill 的命中次数和 token 消耗，作为技能市场的排序依据。

**面试这样答：**Claude Agent SDK 是把 Claude Code 的 Agent 循环、内置工具、权限和 Hook 开放出来的库，自定义工具通过进程内 MCP Server 接入。Skills 用渐进式加载解决上下文装不下的问题：启动只加载每个 Skill 的 name 和 description，模型判断要用时才读 SKILL.md 正文，正文提到的参考文件按需读取，脚本只执行、只有结果进上下文。所以 description 必须写清做什么和什么时候用。它和 MCP 的区别是：MCP 给 Agent 调用能力，Skill 教 Agent 怎么做事。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day170_skills.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 170        # 打开这一天
node study-days/day.js 170 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day170_skills.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 17 | `def write_skills()` |
| 28 | `def parse()` |
| 34 | `class SkillLoader` |
| 35 | `def __init__()` |
| 41 | `def pick()` |
| 48 | `def read()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```python
# 用纯 Python 模拟 Claude Agent Skills 的"渐进式加载"：启动只读元数据，命中才读正文，正文里提到的文件再按需读
import re
import tempfile
from pathlib import Path
```

#### 第 2 段 · 原文件第 6～14 行

```python
SKILLS = {
    "pdf-report": ("把数据整理成 PDF 周报。用户说'生成周报''导出 PDF'时使用",
                   "# PDF 周报\n1. 先读 reference/layout.md 了解版式\n2. 运行 scripts/make_pdf.py\n" + "细节说明。" * 300),
    "sql-review": ("审查 SQL 的性能和安全问题。用户贴 SQL 或说'帮我看下这条 SQL'时使用",
                   "# SQL 审查\n检查索引、注入、全表扫描\n" + "细节说明。" * 400),
    "release-note": ("根据 git log 写发版说明。用户说'写 release note'时使用",
                     "# 发版说明\n按 feat / fix 分组\n" + "细节说明。" * 250),
}
EXTRA = {"pdf-report/reference/layout.md": "版式：A4，标题 18 号" + "。" * 500}
```

#### 第 3 段 · 原文件第 17～25 行

```python
def write_skills(root: Path) -> None:
    for name, (desc, body) in SKILLS.items():
        d = root / name
        d.mkdir(parents=True)
        (d / "SKILL.md").write_text(f"---\nname: {name}\ndescription: {desc}\n---\n{body}", encoding="utf-8")
    for rel, text in EXTRA.items():
        p = root / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text, encoding="utf-8")
```

#### 第 4 段 · 原文件第 28～31 行

```python
def parse(path: Path) -> tuple[dict, str]:
    _, head, body = path.read_text(encoding="utf-8").split("---\n", 2)
    meta = dict(line.split(": ", 1) for line in head.strip().splitlines())
    return meta, body
```

#### 第 5 段 · 原文件第 34～39 行

```python
class SkillLoader:
    def __init__(self, root: Path) -> None:
        self.root, self.loaded_chars = root, 0
        # 第 1 层：启动时只把 name + description 放进系统提示词
        self.index = {m["name"]: m["description"] for m, _ in (parse(p) for p in sorted(root.glob("*/SKILL.md")))}
        self.loaded_chars += sum(len(k) + len(v) for k, v in self.index.items())
```

#### 第 6 段 · 原文件第 41～46 行

```python
    def pick(self, user_msg: str) -> str | None:
        # 真实场景是模型读 description 自己决定；这里用"引号里的触发词"模拟
        for name, desc in self.index.items():
            if any(w in user_msg for w in re.findall(r"'(.+?)'", desc)):
                return name
        return None
```

#### 第 7 段 · 原文件第 48～52 行

```python
    def read(self, rel: str) -> str:  # 第 2、3 层：用到才读
        text = (self.root / rel).read_text(encoding="utf-8")
        self.loaded_chars += len(text)
        print(f"  读取 {rel}（{len(text)} 字）")
        return text
```

#### 第 8 段 · 原文件第 55～69 行

```python
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    write_skills(root)
    full = sum(len(p.read_text(encoding="utf-8")) for p in root.rglob("*.md"))
    for msg in ["今天天气怎么样", "帮我生成周报，导出 PDF"]:
        loader = SkillLoader(root)
        print(f"用户：{msg}  启动时已加载 {loader.loaded_chars} 字元数据（{len(loader.index)} 个 Skill）")
        name = loader.pick(msg)
        if name:
            body = loader.read(f"{name}/SKILL.md")
            for ref in re.findall(r"reference/\S+\.md", body):  # 正文提到的参考文件，执行到这步才读
                loader.read(f"{name}/{ref}")
            for script in re.findall(r"scripts/\S+\.py", body):  # 脚本只执行，只有运行结果进上下文
                print(f"  执行 {script}（源码不进上下文）")
        print(f"  命中 {name or '无'}，本次共加载 {loader.loaded_chars} 字；全部塞进上下文要 {full} 字")
```

### 参考输出（你的程序最后应该打印出这些）

```text
用户：今天天气怎么样  启动时已加载 146 字元数据（3 个 Skill）
  命中 无，本次共加载 146 字；全部塞进上下文要 5607 字
用户：帮我生成周报，导出 PDF  启动时已加载 146 字元数据（3 个 Skill）
  读取 pdf-report/SKILL.md（1639 字）
  读取 pdf-report/reference/layout.md（513 字）
  执行 scripts/make_pdf.py（源码不进上下文）
  命中 pdf-report，本次共加载 2298 字；全部塞进上下文要 5607 字
```

## 自测题（先作答，再点开答案）

### 1. 先作答

今天代码里，用户问"今天天气怎么样"，一共加载了多少字？

- A. 0 字
- B. 146 字
- C. 2298 字
- D. 5607 字

<details><summary>答案与解析</summary>

**正确答案：B**。只加载了 3 个 Skill 的元数据（146 字），没有命中任何 Skill。

</details>

### 2. 先作答

Skill 里的 scripts/make_pdf.py 是怎么进入 Agent 的？

- A. 源码全部读进上下文
- B. 只执行，只有运行结果进上下文
- C. 启动时预编译
- D. 作为 MCP 工具注册

<details><summary>答案与解析</summary>

**正确答案：B**。脚本只执行，省 token，也避免模型改写脚本。

</details>

### 3. 先作答

模型决定用不用某个 Skill，主要看什么？

- A. 文件夹名字
- B. SKILL.md 的正文
- C. frontmatter 里的 description
- D. 脚本的文件名

<details><summary>答案与解析</summary>

**正确答案：C**。启动时模型只看得到 name 和 description，所以要写清"做什么 + 什么时候用"。

</details>

### 4. 先作答

"让 Agent 能查公司的工单系统"更适合用哪个？

- A. Skill
- B. MCP Server
- C. Subagent
- D. 加长系统提示词

<details><summary>答案与解析</summary>

**正确答案：B**。调用外部系统是 MCP 的事；Skill 是教 Agent 怎么做一类事的说明书。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Skills 的渐进式加载分哪三层？</summary>

启动只加载 name + description；命中后读 SKILL.md 正文；正文提到的参考文件按需读、脚本只执行。

</details>

<details><summary>2. Claude Agent SDK 和 OpenAI Agents SDK 定位的区别？</summary>

OpenAI 的给你一个薄循环自己配工具；Claude 的直接开放 Claude Code：内置文件 / Bash 工具、权限、Hook、子 Agent，自定义工具走进程内 MCP。

</details>

## 动手任务

在 `yoke-agent/skills/` 下写 2 个真实的 Skill（例如"查 YokeAgent 运行日志""写周复盘"），每个包含 SKILL.md（frontmatter 的 description 写清楚做什么 + 3 个触发原话）和至少 1 个 reference 文件；再把今天的 SkillLoader 改成读这个目录，打印两种问题各加载了多少字。交付：两个 Skill 文件夹 + 运行输出截图。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天学了 Claude Agent SDK 的定位和 Skills 的渐进式加载（元数据 → SKILL.md 正文 → 参考文件 / 脚本）。我会贴出我写的两份 SKILL.md，请你当评审：逐条指出 description 哪里会导致误命中或漏命中、正文是否该拆出 reference 文件、脚本有没有安全隐患。只提问题和改进方向，不要直接帮我重写，最后问我一个关于"Skill 和 MCP 怎么选"的问题。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 170 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day169](../Day169/README.md) ｜ [总目录](../INDEX.md) ｜ [Day171 →](../Day171/README.md)
