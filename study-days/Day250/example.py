# 密钥管理：模型只看到 secret:// 引用，执行时由 Broker 按工具授权注入；日志统一脱敏；审计日志用哈希链防篡改
import hashlib
import json
import re

VAULT = {"github_token": "ghp_demo1234567890abcdef", "openai_key": "sk-demo-abcdefghijklmnop"}  # 假值，模拟 Vault
GRANTS = {"git_push": {"github_token"}, "llm_call": {"openai_key"}}  # 哪个工具能用哪把钥匙


def resolve_secret(tool: str, ref: str) -> str:
    name = ref.removeprefix("secret://")
    if name not in GRANTS.get(tool, set()):
        raise PermissionError(f"{tool} 无权使用 {name}")
    return VAULT[name]


SECRET_RE = re.compile(r"(ghp_[A-Za-z0-9]{8,}|sk-[A-Za-z0-9-]{8,})")


def redact(text: str) -> str:
    return SECRET_RE.sub(lambda m: m.group(0)[:4] + "***", text)


class AuditLog:
    def __init__(self) -> None:
        self.rows: list[dict] = []

    def append(self, actor: str, action: str, result: str) -> None:
        prev = self.rows[-1]["hash"] if self.rows else "0" * 64
        row = {"seq": len(self.rows) + 1, "actor": actor, "action": redact(action), "result": result, "prev": prev}
        row["hash"] = hashlib.sha256(json.dumps(row, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
        self.rows.append(row)

    def verify(self) -> str:
        prev = "0" * 64
        for r in self.rows:
            body = {k: v for k, v in r.items() if k != "hash"}
            digest = hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
            if r["prev"] != prev or r["hash"] != digest:
                return f"第 {r['seq']} 条被篡改"
            prev = r["hash"]
        return f"完整，共 {len(self.rows)} 条"


log = AuditLog()
for tool, ref in [("git_push", "secret://github_token"), ("web_fetch", "secret://github_token")]:
    try:
        token = resolve_secret(tool, ref)
        log.append("agent:yoke-dev", f"{tool} 使用 {ref}，Authorization: Bearer {token}", "ok")
    except PermissionError as e:
        log.append("agent:yoke-dev", f"{tool} 申请 {ref}", f"denied: {e}")
log.append("user:polarbear", "审批通过 run-42 的 send_email", "ok")

for r in log.rows:
    print(r["seq"], r["actor"], r["action"], "|", r["result"], "|", r["hash"][:12])
print("校验:", log.verify())
log.rows[1]["result"] = "ok"   # 有人想把"被拒绝"改成"成功"，掩盖越权
print("篡改后校验:", log.verify())
