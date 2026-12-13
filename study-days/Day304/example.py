# YokeDev 连环问里最常被追问的三道闸：测试文件只读、连续两轮相同失败提前停、合并只接受人类令牌（假 Agent）
from dataclasses import dataclass, field

PROTECTED = ("tests/",)                       # 测试目录对 Coding / Fix Agent 只读
MAX_ROUNDS = 3


@dataclass
class Round:
    patch: dict[str, str]                     # 这一轮 Agent 想改的文件 → 新内容（示意）
    failed: list[str]                         # 打完补丁后在沙箱里跑测试，失败的用例


@dataclass
class Report:
    rounds: list[str] = field(default_factory=list)
    status: str = "running"


def fix_loop(script: list[Round]) -> Report:
    rep, last_failed = Report(), None
    for i, r in enumerate(script[:MAX_ROUNDS], start=1):
        bad = [f for f in r.patch if f.startswith(PROTECTED)]
        if bad:                               # 想靠改测试过关：整轮补丁拒绝，不进沙箱
            rep.rounds.append(f"第 {i} 轮：拒绝补丁，试图修改 {bad}")
            continue
        rep.rounds.append(f"第 {i} 轮：改 {sorted(r.patch)}，失败 {r.failed or '无'}")
        if not r.failed:
            rep.status = "green"
            return rep
        if r.failed == last_failed:           # 原地打转：同样的失败连续两轮
            rep.status = "stuck：连续两轮失败相同，提前停并转人工"
            return rep
        last_failed = r.failed
    rep.status = f"exhausted：{MAX_ROUNDS} 轮用完仍未全绿，转人工"
    return rep


def merge(branch: str, token: str, high_risk_open: int) -> str:
    if not token.startswith("human:"):        # Agent 的服务令牌没有合并权限
        return f"拒绝合并 {branch}：需要人类审批令牌"
    if high_risk_open:
        return f"拒绝合并 {branch}：还有 {high_risk_open} 条高危 Review 意见未处理"
    return f"已合并 {branch}，审批人 {token.removeprefix('human:')}"


CASES = {
    "正常修复": [Round({"app/users.py": "..."}, ["test_delete_requires_admin"]),
             Round({"app/deps.py": "..."}, [])],
    "改测试过关": [Round({"tests/test_users.py": "assert True"}, []),
              Round({"app/users.py": "..."}, ["test_page_size"]),
              Round({"app/users.py": "..."}, [])],
    "原地打转": [Round({"app/users.py": "v1"}, ["test_page_size"]),
             Round({"app/users.py": "v2"}, ["test_page_size"])],
}
for name, script in CASES.items():
    rep = fix_loop(script)
    print(f"[{name}] -> {rep.status}")
    for line in rep.rounds:
        print("   ", line)
print(merge("yokedev/user-crud", "agent:review-bot", 0))
print(merge("yokedev/user-crud", "human:polarbear", 1))
print(merge("yokedev/user-crud", "human:polarbear", 0))
