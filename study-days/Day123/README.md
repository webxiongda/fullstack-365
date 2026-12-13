# Day 123 · 工具权限分级与人工确认

> 第 18 周 · 工具系统 ｜ 阶段 P3 · Agent 核心
> 日期：2027-04-15（周四） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：把工具分成只读、写入、危险三级：只读直接执行、写入记审计、危险操作暂停等人工确认，并让审批和参数绑定，批完不能换参数

**为什么值得学**：M18 的面试讲法就是"工具权限分级是平台安全的第一道门"；企业客户最关心"Agent 会不会乱删数据、乱退款"，这一层是 YokeAgent 能卖给企业的前提

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 工具权限怎么分级处理？
2. 危险操作的审批流有哪些坑？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| 权限分级 | 按"出事后果"给工具分级：read 只读、write 有副作用可恢复、danger 不可逆或涉及钱 |
| Human-in-the-loop | 人在回路：关键步骤停下来，由人确认后再继续 |
| 审批单 | 一条持久化记录：哪个 run、要调什么、参数是什么、谁发起、谁批的、什么时候过期 |
| waiting_approval | run 的一个状态：暂停中，等审批结果 |
| 参数哈希绑定 | 审批时记下参数的哈希，执行时再算一遍，不一致就拒绝 |
| 审计日志 | 只追加不修改的操作记录：谁、什么时候、做了什么、谁批准的 |

**结论**：工具等级由**开发者在注册时定**，不由模型决定；执行前先看**调用者角色够不够**，再按等级处理：**read 直接执行，write 执行并记审计，danger 暂停等人批准**。批准绑定参数哈希，拒绝也要作为工具结果回传给模型。

**1. 三级怎么分**

| 等级 | 例子 | 处理 |
| --- | --- | --- |
| read | 检索知识库、查订单、读文件 | 直接执行 |
| write | 改工单状态、发内部消息、写草稿 | 执行 + 审计日志 |
| danger | 退款、删库、对外发邮件、执行 shell、合并代码 | 暂停 → 人工确认 → 执行 + 审计 |

判断标准是**出错后能不能撤回、影响有多大**。"对外发邮件"技术上只是一次写入，但发出去收不回，所以算 danger。

**2. 两道检查：先看人，再看工具**：工具等级和用户角色（第 7 周的 RBAC）组合判断。今天代码里 viewer 最多 read、member 最多 write、admin 才能触发 danger。**权限不够的连审批都不让发起**，否则 member 可以通过 Agent 发起一堆退款审批去骚扰财务。注意这里检查的是**发起 run 的用户**，不是 Agent 本身，Agent 永远不能拥有比用户更大的权限。

**3. danger 工具的暂停和恢复**

1. Runtime 拦下调用，生成审批单写库：run_id、工具、参数、参数哈希、发起人、过期时间。
2. run 状态改为 waiting_approval，**当前进程可以退出**，审批可能要几个小时。
3. 通知审批人（页面待办、飞书消息），审批页展示人能看懂的参数和风险说明。
4. 批准：重新加载 run，**校验参数哈希一致**后执行，审计日志记"谁批准的"。
5. 拒绝：把"用户拒绝了此操作"作为 tool 消息回传，模型可以解释原因或换方案，run 正常继续。

第 2 步说明暂停必须是**持久化**的，不能是在内存里 `await input()` 等着，这正是第 21 周 LangGraph 的 Checkpoint 和 interrupt 要解决的问题。

**4. 为什么要绑定参数哈希**：审批的是"给 O-1 退款 99 元"，如果执行时参数变成了"退款 9999 元"或者换了表名，审批就失去了意义。今天代码里 ap-2 审批的是 drop_table(orders)，执行时换成 users，被拒绝。这类漏洞叫 TOCTOU（检查时和使用时不一致），审批流里很常见。

**5. 审批疲劳**：如果每个小操作都要确认，审批人很快会闭着眼点"同意"，审批就形同虚设。所以 danger 的范围要小，并配合策略放宽：退款 100 元以下自动通过、同一个 run 内对同一资源只确认一次、测试环境不需要审批。前端可以借鉴 GitHub 删仓库时"输入仓库名才能确认"的设计，让高危操作有一个刻意的动作。

**6. 审计日志**：只追加、不修改、不删除，至少记录时间、租户、用户、run_id、工具、参数、结果、审批人。只读工具一般不进审计（量太大），但要进 Trace（第 30 周）。

**在 YokeAgent 里**：`@registry.tool(level="danger")` 声明等级；执行器先查 `ROLE_MAX[user.role]`，再按等级分流；approvals 表存审批单，前端"待审批"页列出并支持批准 / 拒绝；批准后通过任务队列恢复 run。M18 先做到"危险工具调用会暂停并等待确认"，持久化恢复在 M21 用 LangGraph 完成。

**面试这样答：**我按出错后果把工具分成三级：只读直接执行，写入执行并记审计，危险操作暂停等人工确认。等级是开发者注册时定的，模型改不了；执行前还要检查发起 run 的用户角色能触发到哪一级，权限不够连审批都不能发起。危险调用会生成持久化的审批单并把 run 置为等待状态，审批通过后校验参数哈希一致才执行，防止批完换参数；拒绝则作为工具结果回传给模型。为了避免审批疲劳，危险工具范围尽量小，并配合金额阈值等策略自动放行。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day123_permission.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 123        # 打开这一天
node study-days/day.js 123 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
python day123_permission.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 15 | `class Call` |
| 22 | `def digest()` |
| 25 | `def execute()` |
| 28 | `def gate()` |
| 42 | `def resume()` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～5 行

```python
# 工具权限分级与人工确认：read 直接执行，write 记审计，danger 暂停等人批准；批准绑定参数哈希，防止批完换参数
import hashlib
import itertools
import json
from dataclasses import dataclass
```

#### 第 2 段 · 原文件第 7～12 行

```python
LEVEL = {"search_docs": "read", "update_ticket": "write", "refund": "danger", "drop_table": "danger"}
ROLE_MAX = {"viewer": "read", "member": "write", "admin": "danger"}  # 角色最多能触发到哪一级
ORDER = ["read", "write", "danger"]
AUDIT: list[str] = []
SEQ = itertools.count(1)
PENDING: dict[str, dict] = {}  # 待审批：approval_id -> 调用快照（生产环境存数据库，进程重启不丢）
```

#### 第 3 段 · 原文件第 14～20 行

```python
@dataclass
class Call:
    run_id: str
    user: str
    role: str
    tool: str
    args: dict
```

#### 第 4 段 · 原文件第 22～23 行

```python
def digest(c: Call) -> str:
    return hashlib.sha256(json.dumps([c.tool, c.args], sort_keys=True).encode()).hexdigest()[:12]
```

#### 第 5 段 · 原文件第 25～26 行

```python
def execute(c: Call) -> str:
    return f"{c.tool}({c.args}) 已执行"
```

#### 第 6 段 · 原文件第 28～40 行

```python
def gate(c: Call) -> str:
    level = LEVEL.get(c.tool)
    if level is None:
        return "拒绝：未注册的工具"
    if ORDER.index(level) > ORDER.index(ROLE_MAX[c.role]):  # 权限不够连审批都不给发起
        return f"拒绝：{c.role} 不能调用 {level} 级工具 {c.tool}"
    if level == "danger":
        aid = f"ap-{next(SEQ)}"
        PENDING[aid] = {"call": c, "hash": digest(c)}
        return f"已暂停：{c.tool} 需要人工确认，审批单 {aid}（run 状态 -> waiting_approval）"
    if level == "write":
        AUDIT.append(f"{c.user} {c.tool} {json.dumps(c.args, ensure_ascii=False)}")
    return execute(c)
```

#### 第 7 段 · 原文件第 42～50 行

```python
def resume(aid: str, approver: str, approved: bool, call_now: Call) -> str:
    """审批回来后恢复执行；执行时的参数必须和审批时一模一样"""
    item = PENDING.pop(aid)
    if not approved:
        return f"{approver} 拒绝了 {aid}，把\"用户拒绝\"作为工具结果回传给模型"
    if digest(call_now) != item["hash"]:
        return f"拒绝：{aid} 审批的参数和现在要执行的不一致"
    AUDIT.append(f"{approver} 批准 {call_now.user} {call_now.tool} {json.dumps(call_now.args, ensure_ascii=False)}")
    return execute(call_now)
```

#### 第 8 段 · 原文件第 52～67 行

```python
alice = dict(run_id="r7", user="alice", role="member")
boss = dict(run_id="r8", user="bob", role="admin")
print(gate(Call(**alice, tool="search_docs", args={"q": "退款规则"})))
print(gate(Call(**alice, tool="update_ticket", args={"id": 12, "status": "处理中"})))
print(gate(Call(**alice, tool="refund", args={"order": "O-1", "amount": 99})))
print(gate(Call(**dict(alice, role="viewer"), tool="update_ticket", args={"id": 12})))
refund = Call(**boss, tool="refund", args={"order": "O-1", "amount": 99})
print(gate(refund))
print(resume("ap-1", "财务-王", True, refund))
print(gate(Call(**boss, tool="drop_table", args={"table": "orders"})))
print(resume("ap-2", "DBA-李", True, Call(**boss, tool="drop_table", args={"table": "users"})))
print(gate(Call(**boss, tool="drop_table", args={"table": "orders"})))
print(resume("ap-3", "DBA-李", False, Call(**boss, tool="drop_table", args={"table": "orders"})))
print("审计日志:")
for line in AUDIT:
    print(" ", line)
```

### 参考输出（你的程序最后应该打印出这些）

```text
search_docs({'q': '退款规则'}) 已执行
update_ticket({'id': 12, 'status': '处理中'}) 已执行
拒绝：member 不能调用 danger 级工具 refund
拒绝：viewer 不能调用 write 级工具 update_ticket
已暂停：refund 需要人工确认，审批单 ap-1（run 状态 -> waiting_approval）
refund({'order': 'O-1', 'amount': 99}) 已执行
已暂停：drop_table 需要人工确认，审批单 ap-2（run 状态 -> waiting_approval）
拒绝：ap-2 审批的参数和现在要执行的不一致
已暂停：drop_table 需要人工确认，审批单 ap-3（run 状态 -> waiting_approval）
DBA-李 拒绝了 ap-3，把"用户拒绝"作为工具结果回传给模型
审计日志:
  alice update_ticket {"id": 12, "status": "处理中"}
  财务-王 批准 bob refund {"order": "O-1", "amount": 99}
```

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
# 运行今天的代码，alice（member）调用 refund
# 输出是？
```

- A. 已暂停：refund 需要人工确认
- B. 拒绝：member 不能调用 danger 级工具 refund
- C. refund 已执行

<details><summary>答案与解析</summary>

**正确答案：B**。member 最多只能触发 write 级工具，权限不够连审批都不能发起。

</details>

### 2. 看代码，猜输出

```python
# ap-2 审批的是 drop_table(orders)，执行时参数变成了 users
# 结果是？
```

- A. 按审批执行 drop_table(orders)
- B. 拒绝：审批的参数和现在要执行的不一致
- C. 执行 drop_table(users)

<details><summary>答案与解析</summary>

**正确答案：B**。执行前重新计算参数哈希，和审批时记录的不一致就拒绝，防止批完换参数。

</details>

### 3. 先作答

# 程序结束时，审计日志有几行？

- A. 2 行
- B. 3 行
- C. 5 行

<details><summary>答案与解析</summary>

**正确答案：A**。只读的 search_docs 不审计；alice 的 update_ticket 记 1 行；refund 批准后记 1 行；ap-2 被拒、ap-3 被审批人拒绝都没执行。

</details>

### 4. 先作答

审批人拒绝了一个危险操作，Runtime 应该怎么做？

- A. 直接终止 run 并报错
- B. 把"用户拒绝"作为 tool 结果回传，让模型解释或换方案
- C. 自动重新发起审批

<details><summary>答案与解析</summary>

**正确答案：B**。拒绝是正常业务结果，回传后模型可以告诉用户原因或换一条路，run 正常继续。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 工具权限怎么分级处理？</summary>

read 直接执行；write 执行并写审计；danger 暂停生成审批单，人工批准后才执行。等级由开发者注册时定，执行前还要检查用户角色。

</details>

<details><summary>2. 危险操作的审批流有哪些坑？</summary>

暂停必须持久化（审批可能几小时）；审批要绑定参数哈希防止批完换参数；拒绝要回传给模型；范围过大会导致审批疲劳。

</details>

## 动手任务

运行今天的代码，然后：① 给审批单加 `expires_at`（用假时钟），过期后 `resume` 返回"审批已过期，请重新发起"；② 加一条策略：`refund` 的 amount 小于 100 时自动通过，但仍写审计日志并标注"策略自动通过"；③ 画出（或用文字写出）审批单的状态机：pending → approved / rejected / expired。交付：代码、输出和状态机。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我今天实现了工具权限分级和危险操作的人工确认（粘贴代码）。请你扮演一位关心安全的企业客户 CTO 来质询我："你们的 Agent 会不会乱删数据、乱退款？"然后连环追问权限模型、审批流程、审批被绕过的可能、审计。一次只问一个问题，我回答后再追问，不要替我回答，最后告诉我哪里最不能让客户放心。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 123 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day122](../Day122/README.md) ｜ [总目录](../INDEX.md) ｜ [Day124 →](../Day124/README.md)
