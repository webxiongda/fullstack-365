# 工具权限分级与人工确认：read 直接执行，write 记审计，danger 暂停等人批准；批准绑定参数哈希，防止批完换参数
import hashlib
import itertools
import json
from dataclasses import dataclass

LEVEL = {"search_docs": "read", "update_ticket": "write", "refund": "danger", "drop_table": "danger"}
ROLE_MAX = {"viewer": "read", "member": "write", "admin": "danger"}  # 角色最多能触发到哪一级
ORDER = ["read", "write", "danger"]
AUDIT: list[str] = []
SEQ = itertools.count(1)
PENDING: dict[str, dict] = {}  # 待审批：approval_id -> 调用快照（生产环境存数据库，进程重启不丢）

@dataclass
class Call:
    run_id: str
    user: str
    role: str
    tool: str
    args: dict

def digest(c: Call) -> str:
    return hashlib.sha256(json.dumps([c.tool, c.args], sort_keys=True).encode()).hexdigest()[:12]

def execute(c: Call) -> str:
    return f"{c.tool}({c.args}) 已执行"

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

def resume(aid: str, approver: str, approved: bool, call_now: Call) -> str:
    """审批回来后恢复执行；执行时的参数必须和审批时一模一样"""
    item = PENDING.pop(aid)
    if not approved:
        return f"{approver} 拒绝了 {aid}，把\"用户拒绝\"作为工具结果回传给模型"
    if digest(call_now) != item["hash"]:
        return f"拒绝：{aid} 审批的参数和现在要执行的不一致"
    AUDIT.append(f"{approver} 批准 {call_now.user} {call_now.tool} {json.dumps(call_now.args, ensure_ascii=False)}")
    return execute(call_now)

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
