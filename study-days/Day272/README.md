# Day 272 · 项目 M39：YokeDev：Review 与发布

> 第 39 周 · 后端深度补强 ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-09-11（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M39：给 YokeDev 加上 Review Agent 和发布环节：审查意见按 high / medium / low 分级，高危意见处理完才能合并，合并必须人工点击确认，自动生成变更说明

**为什么值得学**："Agent 写的代码谁来负责"是 AI Coding 面试一定会问的问题；Review 分级 + 合并闸门 + 人工确认，是 YokeDev 能讲清"责任边界"的关键，也是端到端演示（M40）的最后一段

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M39 怎么保证高危问题不被合并？
2. M39 怎么体现责任边界？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**，目标是 **M39：YokeDev Review 与发布**。技术栈：Review Agent + Git（复用 M35 的 Coding 工具集、M38 的编码测试循环、M21 的 interrupt 审批）。交付物：Review Agent 输出审查意见，人工审批后合并分支，生成部署说明。下面 7 步按顺序做，每步单独提交。

**第 1 步：建表（15 分钟）**

```
reviews(id, dev_run_id FK, round, diff_sha, created_at)
findings(id, review_id FK, code TEXT,       -- 例如 R1，同一 dev_run 内唯一
         severity CHECK (severity IN ('high','medium','low')),
         file, line, message, suggestion,
         status CHECK (status IN ('open','resolved','waived')) DEFAULT 'open',
         resolved_by, resolved_round)
merges(id, dev_run_id FK UNIQUE, approved_by_user_id NOT NULL, commit_sha, changelog TEXT, created_at)
```

**坑**：`merges.approved_by_user_id NOT NULL` 并且外键指向 users，从数据层面保证"每次合并都有一个具体的人"。`dev_run_id UNIQUE` 防止重复点击产生两次合并。

**第 2 步：Review Agent 的输入和输出（30 分钟）**

- 输入：`git diff main...feature`（按文件切块，单块超过 token 预算就再切）、M38 的测试结果、M37 的方案文档（让它对照"有没有偏离方案"）。
- 输出用 Pydantic 校验的 JSON：`[{code, severity, file, line, message, suggestion}]`。
- **不认识的等级按 high 处理**（宁严勿松），今天代码里假模型返回 `critical`，被提升为 high。解析失败就重试一次，再失败整个 Review 标记失败转人工，**不能当成"没有意见"放行**。

**第 3 步：分级标准写进 Prompt（20 分钟）**

| 等级 | 标准 | 例子 |
| --- | --- | --- |
| high | 安全、数据丢失、权限、测试被改弱、密钥泄露 | SQL 拼接、删除接口没校验管理员、删掉了失败的断言 |
| medium | 缺测试、错误处理不完整、偏离方案 | 新接口没测 404、异常被吞掉 |
| low | 命名、注释、风格 | 变量名 d 不清晰 |

要求每条意见带**文件、行号和修改建议**，没有具体位置的意见丢弃。另外用规则兜底（不靠模型）：diff 里动了 `tests/` 下的断言、出现疑似密钥的字符串，直接生成 high。

**第 4 步：高危意见回到修复循环（30 分钟）**：只把 open 的 high 意见交给 M38 的 Fix Agent，修完重跑测试，再 Review 一轮。第二轮里 Review Agent 要判断上一轮的 high 是否已修复，修复的标 `resolved` 并记 `resolved_round`。轮数上限沿用 M38 的 N，超过就停下转人工，给出未解决的意见列表。中低危意见可以由人选择 `waived`（不改），但要写原因。

**第 5 步：合并闸门放在后端（30 分钟）**

```
POST /dev-runs/{id}/merge        -- 只接受人类用户的 JWT，Agent 的服务令牌没有这个权限
1. SELECT ... FROM dev_runs WHERE id = $1 FOR UPDATE          -- 防并发重复合并
2. 有 open 的 high → 409 {code: "HIGH_FINDINGS_OPEN", items: [...]}
3. 测试最后一轮不是全绿 → 409
4. git merge --no-ff feature（在 worktree 里）→ 记录 commit_sha
5. INSERT merges(...approved_by_user_id=当前用户)
6. LangGraph 用 Command(resume=...) 结束 interrupt，进入发布节点
```

前端的"确认合并"按钮只是入口，**真正的规则在后端**。合并工具在 Tool Registry 里不给任何 Agent 注册（M18 的危险级别之上），GitHub 上再开分支保护作为第二道防线。

**第 6 步：自动生成变更说明和部署说明（25 分钟）**：变更说明从约定式提交（`feat:` `fix:` `refactor:`）分组生成，不用模型也能做，今天代码就是这么做的；部署说明让模型根据 diff 补充：有没有数据库迁移、新增环境变量、回滚步骤，**这一段要人确认**。两份都存进 merges 表并写到 PR 描述里。

**第 7 步：4 条验收标准各一个测试（30 分钟）**

```
test_findings_sorted_by_severity_and_unknown_is_high
test_merge_blocked_when_high_open            # 409
test_merge_requires_human_token              # Agent 令牌 403，人类令牌 200
test_changelog_groups_conventional_commits
```

下面的代码是这个闭环的**最小可运行版本**：假模型出意见 → 解析和分级 → 第 1 轮被高危拦住 → 修复后第 2 轮 → 没有人工确认时拒绝 → 确认后合并 → 生成变更说明。先跑通再拆到你的分层结构里。

**常见坑**：解析失败当成"没有意见"放行；闸门只写在前端；Agent 令牌也能调合并接口；Review 只看 diff 不看测试有没有被改；变更说明全交给模型写，出现 diff 里没有的内容。

**面试这样答：**YokeDev 最后一段是 Review 和发布。Review Agent 读 diff、测试结果和方案文档，输出带文件行号的分级意见，不认识的等级按高危处理，解析失败转人工而不是放行；修改测试断言、疑似密钥这类问题用规则兜底。高危意见回到修复循环，后端的合并接口检查没有未处理的高危、测试全绿，并且只接受人类用户的令牌，每次合并记录审批人。Agent 可以写、可以审，但合并到主干必须由人决定，这是责任边界。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day272_m39_review_gate.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 272        # 打开这一天
node study-days/day.js 272 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day272_m39_review_gate.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `def fake_review_llm()` |
| 16 | `def parse_findings()` |
| 24 | `def merge_gate()` |
| 32 | `def changelog()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# M39 最小闭环：Review Agent（假模型）出分级意见 → 合并闸门 → 人工确认 → 自动生成变更说明
import json
```

#### 第 2 段 · 原文件第 4 行

```python
SEVERITY = {"high": 0, "medium": 1, "low": 2}  # 高危必须处理，中低危可以带着合并
```

#### 第 3 段 · 原文件第 6～14 行

```python
def fake_review_llm(diff: str) -> str:
    # 假模型：按 diff 内容返回固定的审查意见（JSON 字符串，和真实模型一样要先解析校验）
    if "f\"SELECT" in diff:
        return json.dumps([
            {"id": "R1", "severity": "high", "file": "users/repo.py", "msg": "SQL 字符串拼接，存在注入风险"},
            {"id": "R2", "severity": "low", "file": "users/api.py", "msg": "变量名 d 不清晰"},
            {"id": "R3", "severity": "critical", "file": "users/api.py", "msg": "删除用户接口没有校验管理员角色"},
        ])
    return json.dumps([{"id": "R4", "severity": "low", "file": "users/api.py", "msg": "建议补充分页参数说明"}])
```

#### 第 4 段 · 原文件第 16～22 行

```python
def parse_findings(raw: str) -> list[dict]:
    items = json.loads(raw)
    for f in items:
        if f.get("severity") not in SEVERITY:  # 等级不认识：宁严勿松，按高危处理
            print(f"  {f['id']} 等级 {f.get('severity')!r} 非法，按 high 处理")
            f["severity"] = "high"
    return sorted(items, key=lambda f: (SEVERITY[f["severity"]], f["id"]))
```

#### 第 5 段 · 原文件第 24～30 行

```python
def merge_gate(findings: list[dict], resolved: set[str], human_ok: bool) -> tuple[bool, str]:
    open_high = [f["id"] for f in findings if f["severity"] == "high" and f["id"] not in resolved]
    if open_high:
        return False, f"阻止合并：高危意见未处理 {open_high}"
    if not human_ok:
        return False, "等待人工确认：Agent 没有合并权限"
    return True, "已合并到 main"
```

#### 第 6 段 · 原文件第 32～40 行

```python
def changelog(commits: list[str]) -> str:
    groups = {"feat": "新功能", "fix": "修复", "refactor": "重构"}
    lines = ["## 变更说明"]
    for prefix, title in groups.items():
        picked = [c.split(":", 1)[1].strip() for c in commits if c.startswith(prefix + ":")]
        if picked:
            lines.append(f"### {title}")
            lines += [f"- {p}" for p in picked]
    return "\n".join(lines)
```

#### 第 7 段 · 原文件第 42～47 行

```python
diff_v1 = 'cur.execute(f"SELECT * FROM users WHERE name = \'{name}\'")'
print("第 1 轮 Review:")
findings = parse_findings(fake_review_llm(diff_v1))
for f in findings:
    print(f"  [{f['severity']}] {f['id']} {f['file']}: {f['msg']}")
print(" ", merge_gate(findings, resolved=set(), human_ok=True)[1])
```

#### 第 8 段 · 原文件第 49～56 行

```python
diff_v2 = 'cur.execute("SELECT * FROM users WHERE name = %s", (name,))'  # Fix Agent 改成参数化查询
print("第 2 轮 Review:")
findings2 = parse_findings(fake_review_llm(diff_v2))
resolved = {"R1", "R3"}  # 第 1 轮的两条高危意见已在新 diff 里修复
for f in findings2:
    print(f"  [{f['severity']}] {f['id']} {f['file']}: {f['msg']}")
print(" ", merge_gate(findings + findings2, resolved, human_ok=False)[1])
print(" ", merge_gate(findings + findings2, resolved, human_ok=True)[1])
```

#### 第 9 段 · 原文件第 58～59 行

```python
commits = ["feat: 新增用户管理 CRUD 接口", "fix: 用户查询改为参数化 SQL", "fix: 删除用户接口增加管理员校验", "chore: 更新依赖", "feat: 用户列表支持分页"]
print(changelog(commits))
```

### 参考输出（你的程序最后应该打印出这些）

```text
第 1 轮 Review:
  R3 等级 'critical' 非法，按 high 处理
  [high] R1 users/repo.py: SQL 字符串拼接，存在注入风险
  [high] R3 users/api.py: 删除用户接口没有校验管理员角色
  [low] R2 users/api.py: 变量名 d 不清晰
  阻止合并：高危意见未处理 ['R1', 'R3']
第 2 轮 Review:
  [low] R4 users/api.py: 建议补充分页参数说明
  等待人工确认：Agent 没有合并权限
  已合并到 main
## 变更说明
### 新功能
- 新增用户管理 CRUD 接口
- 用户列表支持分页
### 修复
- 用户查询改为参数化 SQL
- 删除用户接口增加管理员校验
```

## 本周项目里程碑 M39

**YokeDev：Review 与发布** ｜ 技术栈：Review Agent + Git

Review Agent 输出审查意见，人工审批后合并分支，生成部署说明

验收标准：

- [ ] 审查意见按严重程度分级
- [ ] 高危意见必须处理后才能合并
- [ ] 合并需要人工点击确认
- [ ] 自动生成变更说明

**面试讲法**：Agent 可以写和审，但合并到主干这一步必须由人决定，这是责任边界。

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码
# 第 1 轮 Review 后合并闸门的结果是？
```

- A. 已合并到 main
- B. 阻止合并：高危意见未处理 ['R1', 'R3']
- C. 阻止合并：高危意见未处理 ['R1']

<details><summary>答案与解析</summary>

**正确答案：B**。假模型把 R3 标成了不存在的 critical 等级，解析时按 high 处理，所以 R1 和 R3 两条高危都挡住了合并。

</details>

### 2. 先作答

# 第 2 轮高危都已修复，但 human_ok=False，结果是？

- A. 已合并到 main
- B. 等待人工确认：Agent 没有合并权限
- C. 阻止合并：高危意见未处理

<details><summary>答案与解析</summary>

**正确答案：B**。高危清零只是必要条件，合并还必须有人确认。

</details>

### 3. 先作答

Review Agent 的输出 JSON 解析失败了，应该怎么处理？

- A. 当成没有意见，允许合并
- B. 重试一次，仍失败就标记 Review 失败并转人工
- C. 直接合并，下次再审

<details><summary>答案与解析</summary>

**正确答案：B**。安全相关的检查要"失败即关闭"，不能因为解析失败就放行。

</details>

### 4. 先作答

"合并需要人工确认"最可靠的实现位置是？

- A. 前端按钮加二次确认弹窗
- B. 后端合并接口只接受人类用户令牌，并记录审批人
- C. 在 Prompt 里告诉 Agent 不要合并

<details><summary>答案与解析</summary>

**正确答案：B**。前端和 Prompt 都能被绕过，规则必须在后端和权限系统里。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M39 怎么保证高危问题不被合并？</summary>

Review 意见分 high / medium / low，未知等级按 high；后端合并接口检查无 open 的 high 且测试全绿，否则 409；高危回到修复循环。

</details>

<details><summary>2. M39 怎么体现责任边界？</summary>

Agent 能写能审但没有合并权限，合并接口只接受人类令牌并记录审批人；变更说明由约定式提交生成，部署说明需要人确认。

</details>

## 动手任务

按上面 7 步完成 M39，提交到 YokeAgent 仓库（YokeDev 模块），README 的 YokeDev 一节补上"Review 与发布"流程图。**验收标准**（和"项目"页一致）：① 审查意见按严重程度分级；② 高危意见必须处理后才能合并；③ 合并需要人工点击确认；④ 自动生成变更说明。跑一遍 `uv run pytest -q tests/yokedev/test_review.py` 截图，再录一段 30 秒的屏：第一次点合并被 409 拦住，修复后再点合并成功。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeDev 的 M39：Review Agent 分级审查 + 后端合并闸门 + 人工确认 + 自动变更说明（粘贴代码和测试）。请按大厂 Code Review 的标准审查：重点看有没有能绕过合并闸门的路径（解析失败、并发点击、Agent 令牌、直接 push）、分级标准是否合理、变更说明会不会出现 diff 里没有的内容。只列问题、风险等级和原因，让我自己改，不要直接给改好的代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 272 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day271](../Day271/README.md) ｜ [总目录](../INDEX.md) ｜ [Day273 →](../Day273/README.md)
