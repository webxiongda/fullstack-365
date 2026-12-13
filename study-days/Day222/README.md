# Day 222 · 人工审批交互设计

> 第 32 周 · 实时通信与前端 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-07-23（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能设计 Agent 人工审批的完整交互：审批卡片展示什么、批准 / 拒绝 / 修改后批准、高风险二次确认、超时策略，后端用乐观锁 + 幂等键防并发和连点，结果通过事件同步到所有页面

**为什么值得学**：企业 Agent 碰到退款、删数据、发外部邮件都要人点头，审批做不好要么误操作、要么流程卡死；面试官很爱问"两个人同时点批准怎么办""用户连点两次怎么办"，M32 验收标准里也有"审批按钮操作后状态实时更新"

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 两个人同时点审批怎么办？
2. 用户连点或网络重试怎么办？
3. 审批卡片要展示什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| HITL（Human-in-the-loop） | 让人参与 Agent 的关键决策，Agent 跑到某一步停下等人点头 |
| 乐观锁 | 提交时带上"我看到的版本号"，版本不一致就拒绝，不用真的加锁。前端类比：表单提交带 ETag / If-Match |
| 幂等键（Idempotency-Key） | 前端为一次点击生成一个唯一 key，后端见过这个 key 就直接返回上次的结果，不重复执行 |
| 二次确认 | 高风险操作要求手输一段确认文字，像 GitHub 删仓库要输入仓库名 |
| 超时策略 | 审批过了期限没人处理时怎么办：自动拒绝、升级给上级，或者通知后继续等 |

**结论**：审批是**前后端一起**的事。前端负责让人**看得懂、点得准**（影响说清楚、高风险二次确认、按钮防连点）；后端负责**无论前端怎么点都不出错**（幂等键防重复、乐观锁防并发、过期判断、权限校验），处理结果作为 `approval.resolved` 事件推给所有打开着的页面。**按钮禁用只是体验，幂等才是保证**。

**1. 审批卡片上要有什么**

| 内容 | 例子 | 为什么 |
| --- | --- | --- |
| 要做什么 | 退款 4999 元给订单 #42 | 用业务语言，不要只显示 `refund({"id":42})` |
| 为什么 | 用户说商品破损，附图已核实 | Agent 的推理摘要，审批人才能判断 |
| 影响 / 风险 | 高风险：不可撤销，金额超过 1000 元 | 颜色和图标区分风险等级 |
| 参数可改 | 金额改成 2000 元后批准 | 比"拒绝后让 Agent 重来"省事 |
| 倒计时 | 23 分钟后自动拒绝 | 让人知道不处理会怎样 |
| 拒绝原因 | 必填，会反馈给 Agent | Agent 能据此换方案，而不是直接失败 |

**2. 后端判定顺序（今天代码的 5 个场景）**

| 场景 | 判定 | 返回 |
| --- | --- | --- |
| ① 高风险没输确认文字 | risk=high 且 confirm_text 不对 | 422 |
| ② 正常批准 | 版本对得上，状态 pending | 200，version 变成 2，发 approval.resolved 事件 |
| ③ 网络重试 / 连点（同一个幂等键） | 幂等键见过 | 200，原样返回第一次的结果，不重复执行 |
| ④ 另一个标签页拿旧版本点拒绝 | 版本 1 ≠ 当前 2 | 409，告诉他已被谁处理成什么 |
| ⑤ 审批已过期 | expires_at < 当前时间 | 410，Agent 已按超时策略处理 |

注意顺序：**幂等检查放在最前面**，否则 ③ 会因为"版本已经变成 2"被误判成 409，用户明明成功了却看到报错。真实项目里幂等键存 Redis 并设 TTL（比如 24 小时），乐观锁用 SQL 一句完成：

```
UPDATE approvals SET status = 'approved', version = version + 1, decided_by = :uid
WHERE id = :id AND version = :version AND status = 'pending' AND expires_at > now()
-- 影响行数为 0 → 再查一次当前状态，决定返回 409 还是 410
```

**3. 前端状态机**

按钮有 `idle → submitting → approved / rejected / conflict / expired` 几个状态。点击时生成 `crypto.randomUUID()` 作为幂等键并禁用按钮；请求超时自动重试时**用同一个 key**。收到 409 时不要弹"出错了"，而是显示"已被张三批准"并刷新卡片。另一个页面通过 SSE 收到 `approval.resolved` 后，卡片直接变成已处理状态，不用手动刷新。

**4. Agent 这一侧**

- Agent 跑到需要审批的步骤：写入审批记录（pending、version=1、expires_at），发 `approval.requested` 事件，Run 状态变成 `waiting_approval`，**释放 worker**，不要占着线程干等。LangGraph 里就是 `interrupt()` 加 checkpoint。
- 审批完成：发 `approval.resolved`，用 `Command(resume=决定)` 从 checkpoint 恢复执行；拒绝原因作为工具结果交给模型。
- 超时：定时任务把过期审批标记为 expired，按策略恢复 Run（通常当作拒绝）。

**5. 安全**：审批人要做权限校验（按角色、金额分级，发起人不能批自己的高风险请求）；每次决定写审计日志（谁、什么时候、看到的版本、改了哪些参数）。

**面试这样答：**审批我分前后端两层做。前端卡片用业务语言说明要做什么、为什么、风险多大，参数可以改后批准，高风险要手输确认文字，按钮点击后禁用。后端不信任前端：每次点击带幂等键，见过就返回第一次的结果，所以重试和连点不会执行两次；带版本号做乐观锁，两个人同时处理只有一个成功，另一个拿到 409 并看到被谁处理了；过期返回 410。处理结果发 approval.resolved 事件推给所有页面，Agent 那边通过 checkpoint 恢复执行。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.py` | 完整参考代码，运行输出就是课程真实输出 |
| `day222_approval_api.py` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 222        # 打开这一天
node study-days/day.js 222 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
uv run --no-project --python 3.12 --with fastapi==0.167.0 --with httpx==0.29.0 --with pydantic==2.14.4 python day222_approval_api.py
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 16 | `class Decision` |
| 24 | `def decide()` |
| 42 | `def call()` |

### 分段参考（共 9 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```python
# 人工审批接口：乐观锁防并发、幂等键防重复点击、过期、高风险二次确认，结果作为事件推给所有页面
from typing import Literal
```

#### 第 2 段 · 原文件第 4～6 行

```python
from fastapi import FastAPI, Header, HTTPException
from fastapi.testclient import TestClient
from pydantic import BaseModel
```

#### 第 3 段 · 原文件第 8～14 行

```python
NOW = 100                                               # 固定的"当前时间"，保证输出确定
APPROVALS = {
    "a1": {"status": "pending", "version": 1, "risk": "high", "action": "退款 4999 元", "expires_at": 200},
    "a2": {"status": "pending", "version": 1, "risk": "low", "action": "发送邮件", "expires_at": 90},
}
IDEMPOTENT: dict[str, dict] = {}                        # 幂等键 -> 第一次的响应（真实项目放 Redis，设 TTL）
EVENTS: list[dict] = []                                 # 要通过 SSE 推出去的事件
```

#### 第 4 段 · 原文件第 16～19 行

```python
class Decision(BaseModel):
    decision: Literal["approve", "reject"]
    version: int                                        # 前端看到的版本号，用来做乐观锁
    confirm_text: str = ""                              # 高风险操作要手输确认文字
```

#### 第 5 段 · 原文件第 21 行

```python
app = FastAPI()
```

#### 第 6 段 · 原文件第 23～38 行

```python
@app.post("/approvals/{aid}/decision")
def decide(aid: str, body: Decision, idempotency_key: str = Header()) -> dict:
    if idempotency_key in IDEMPOTENT:
        return IDEMPOTENT[idempotency_key]              # 同一次点击重放：返回第一次的结果，不重复执行
    a = APPROVALS[aid]
    if a["status"] == "pending" and a["expires_at"] < NOW:
        a["status"] = "expired"
    if a["status"] == "expired":
        raise HTTPException(410, "审批已过期，Agent 已按超时策略处理")
    if a["version"] != body.version or a["status"] != "pending":
        raise HTTPException(409, f"已被处理：{a['status']}（v{a['version']}），请刷新")
    if a["risk"] == "high" and body.decision == "approve" and body.confirm_text != a["action"]:
        raise HTTPException(422, f"高风险操作请输入「{a['action']}」确认")
    a.update(status="approved" if body.decision == "approve" else "rejected", version=a["version"] + 1)
    EVENTS.append({"type": "approval.resolved", "approval_id": aid, "status": a["status"]})
    IDEMPOTENT[idempotency_key] = resp = {"approval_id": aid, "status": a["status"], "version": a["version"]}
```

#### 第 7 段 · 原文件第 39 行

```python
    return resp
```

#### 第 8 段 · 原文件第 41～44 行

```python
client = TestClient(app)
def call(label: str, aid: str, key: str, **body) -> None:
    r = client.post(f"/approvals/{aid}/decision", json=body, headers={"Idempotency-Key": key})
    print(f"{label}: {r.status_code} {r.json()}")
```

#### 第 9 段 · 原文件第 46～51 行

```python
call("① 没输确认文字", "a1", "k0", decision="approve", version=1)
call("② 输对确认文字", "a1", "k1", decision="approve", version=1, confirm_text="退款 4999 元")
call("③ 连点两次（同一幂等键）", "a1", "k1", decision="approve", version=1, confirm_text="退款 4999 元")
call("④ 另一个标签页点了拒绝", "a1", "k2", decision="reject", version=1)
call("⑤ 处理已过期的审批", "a2", "k3", decision="approve", version=1)
print("推给前端的事件:", EVENTS)
```

### 参考输出（你的程序最后应该打印出这些）

```text
① 没输确认文字: 422 {'detail': '高风险操作请输入「退款 4999 元」确认'}
② 输对确认文字: 200 {'approval_id': 'a1', 'status': 'approved', 'version': 2}
③ 连点两次（同一幂等键）: 200 {'approval_id': 'a1', 'status': 'approved', 'version': 2}
④ 另一个标签页点了拒绝: 409 {'detail': '已被处理：approved（v2），请刷新'}
⑤ 处理已过期的审批: 410 {'detail': '审批已过期，Agent 已按超时策略处理'}
推给前端的事件: [{'type': 'approval.resolved', 'approval_id': 'a1', 'status': 'approved'}]
```

## 自测题（先作答，再点开答案）

### 1. 先作答

# 今天代码的场景 ③：同一个 Idempotency-Key 再提交一次批准，返回什么？

- A. 409 已被处理
- B. 200，和第一次完全一样的结果
- C. 422
- D. 500

<details><summary>答案与解析</summary>

**正确答案：B**。幂等检查在最前面，见过这个 key 直接返回缓存的第一次响应。

</details>

### 2. 先作答

如果把幂等检查挪到乐观锁检查之后，场景 ③ 会怎样？

- A. 不受影响
- B. 版本已经是 2，会返回 409，用户明明成功了却看到报错
- C. 会重复退款
- D. 返回 410

<details><summary>答案与解析</summary>

**正确答案：B**。这就是为什么幂等检查必须放在最前面。

</details>

### 3. 先作答

前端已经在点击后禁用了按钮，为什么后端还要幂等键？

- A. 不需要
- B. 网络超时重试、多标签页、脚本调用都能绕过按钮，后端必须自己保证不重复执行
- C. 为了好看
- D. 浏览器要求

<details><summary>答案与解析</summary>

**正确答案：B**。按钮禁用是体验，幂等才是正确性保证。

</details>

### 4. 先作答

Agent 在等审批时，正确的做法是？

- A. worker 线程 sleep 轮询审批结果
- B. 保存 checkpoint、Run 状态改为 waiting_approval、释放 worker，审批后再恢复
- C. 直接执行，事后再审批
- D. 把 SSE 连接断开

<details><summary>答案与解析</summary>

**正确答案：B**。审批可能要几小时，占着 worker 干等会耗尽资源。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 两个人同时点审批怎么办？</summary>

提交带版本号做乐观锁（UPDATE ... WHERE version = ?），只有一个成功，另一个返回 409 并显示已被谁处理。

</details>

<details><summary>2. 用户连点或网络重试怎么办？</summary>

前端每次点击生成幂等键，重试用同一个；后端最先检查幂等键，见过就返回第一次的结果，不重复执行。

</details>

<details><summary>3. 审批卡片要展示什么？</summary>

要做什么（业务语言）、为什么（Agent 推理摘要）、风险等级、可修改的参数、倒计时，拒绝时必填原因反馈给 Agent。

</details>

## 动手任务

在今天的代码里加两个功能：① 支持 `decision="edit"`：带 `params`（比如改金额）后批准，事件里记录改了什么；② 加审批人权限：请求头带 `X-User`，发起人不能批准自己的高风险审批，返回 403。每个新功能各补一次 `call(...)` 并打印结果。再画一张前端按钮的状态图（idle / submitting / approved / rejected / conflict / expired）。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我在设计 Agent 的人工审批功能（下面粘贴审批接口代码和前端卡片的设计）。请你扮演一个挑剔的产品经理 + 安全工程师，轮流从"审批人看不懂 / 点错""并发与重复提交""超时没人管""越权审批""审计追溯"这几个角度给我出场景题，每次一个，问我系统会怎么表现，我答完再指出漏洞的方向，不要直接给方案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 222 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day221](../Day221/README.md) ｜ [总目录](../INDEX.md) ｜ [Day223 →](../Day223/README.md)
