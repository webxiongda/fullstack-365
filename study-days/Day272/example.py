# M39 最小闭环：Review Agent（假模型）出分级意见 → 合并闸门 → 人工确认 → 自动生成变更说明
import json

SEVERITY = {"high": 0, "medium": 1, "low": 2}  # 高危必须处理，中低危可以带着合并

def fake_review_llm(diff: str) -> str:
    # 假模型：按 diff 内容返回固定的审查意见（JSON 字符串，和真实模型一样要先解析校验）
    if "f\"SELECT" in diff:
        return json.dumps([
            {"id": "R1", "severity": "high", "file": "users/repo.py", "msg": "SQL 字符串拼接，存在注入风险"},
            {"id": "R2", "severity": "low", "file": "users/api.py", "msg": "变量名 d 不清晰"},
            {"id": "R3", "severity": "critical", "file": "users/api.py", "msg": "删除用户接口没有校验管理员角色"},
        ])
    return json.dumps([{"id": "R4", "severity": "low", "file": "users/api.py", "msg": "建议补充分页参数说明"}])

def parse_findings(raw: str) -> list[dict]:
    items = json.loads(raw)
    for f in items:
        if f.get("severity") not in SEVERITY:  # 等级不认识：宁严勿松，按高危处理
            print(f"  {f['id']} 等级 {f.get('severity')!r} 非法，按 high 处理")
            f["severity"] = "high"
    return sorted(items, key=lambda f: (SEVERITY[f["severity"]], f["id"]))

def merge_gate(findings: list[dict], resolved: set[str], human_ok: bool) -> tuple[bool, str]:
    open_high = [f["id"] for f in findings if f["severity"] == "high" and f["id"] not in resolved]
    if open_high:
        return False, f"阻止合并：高危意见未处理 {open_high}"
    if not human_ok:
        return False, "等待人工确认：Agent 没有合并权限"
    return True, "已合并到 main"

def changelog(commits: list[str]) -> str:
    groups = {"feat": "新功能", "fix": "修复", "refactor": "重构"}
    lines = ["## 变更说明"]
    for prefix, title in groups.items():
        picked = [c.split(":", 1)[1].strip() for c in commits if c.startswith(prefix + ":")]
        if picked:
            lines.append(f"### {title}")
            lines += [f"- {p}" for p in picked]
    return "\n".join(lines)

diff_v1 = 'cur.execute(f"SELECT * FROM users WHERE name = \'{name}\'")'
print("第 1 轮 Review:")
findings = parse_findings(fake_review_llm(diff_v1))
for f in findings:
    print(f"  [{f['severity']}] {f['id']} {f['file']}: {f['msg']}")
print(" ", merge_gate(findings, resolved=set(), human_ok=True)[1])

diff_v2 = 'cur.execute("SELECT * FROM users WHERE name = %s", (name,))'  # Fix Agent 改成参数化查询
print("第 2 轮 Review:")
findings2 = parse_findings(fake_review_llm(diff_v2))
resolved = {"R1", "R3"}  # 第 1 轮的两条高危意见已在新 diff 里修复
for f in findings2:
    print(f"  [{f['severity']}] {f['id']} {f['file']}: {f['msg']}")
print(" ", merge_gate(findings + findings2, resolved, human_ok=False)[1])
print(" ", merge_gate(findings + findings2, resolved, human_ok=True)[1])

commits = ["feat: 新增用户管理 CRUD 接口", "fix: 用户查询改为参数化 SQL", "fix: 删除用户接口增加管理员校验", "chore: 更新依赖", "feat: 用户列表支持分页"]
print(changelog(commits))
