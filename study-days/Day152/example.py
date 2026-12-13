# 记忆的隐私与权限：写入前脱敏、按 (租户, 用户) 强制隔离、用户可查看/删除、删除连向量索引一起删、审计日志
import re
from dataclasses import dataclass


@dataclass(frozen=True)
class Caller:
    tenant: str
    user: str
    role: str  # member / admin


PII = [(re.compile(r"1[3-9]\d{9}"), "[手机号]"), (re.compile(r"[\w.]+@[\w.]+"), "[邮箱]"),
       (re.compile(r"sk-[A-Za-z0-9]{8,}"), "[密钥]")]


def redact(text: str) -> str:
    for pattern, mask in PII:
        text = pattern.sub(mask, text)
    return text


class MemoryRepo:
    def __init__(self) -> None:
        self.rows: dict[str, dict] = {}  # 主存储（PostgreSQL 表）
        self.vectors: dict[str, list[float]] = {}  # 向量索引（pgvector / 向量库）
        self.audit: list[str] = []
        self.seq = 0

    def _scope(self, c: Caller) -> tuple[str, str]:
        return (c.tenant, c.user)  # 命名空间只从登录态取，绝不信请求参数

    def write(self, c: Caller, text: str) -> str:
        self.seq += 1
        mid = f"m{self.seq}"
        clean = redact(text)  # 先脱敏，再存库、再算向量，原文不落盘
        self.rows[mid] = {"scope": self._scope(c), "text": clean}
        self.vectors[mid] = [float(len(clean))]  # 假向量
        self.audit.append(f"{c.user} write {mid}")
        return mid

    def list_mine(self, c: Caller) -> list[str]:
        return [f"{k}:{r['text']}" for k, r in sorted(self.rows.items()) if r["scope"] == self._scope(c)]

    def delete(self, c: Caller, mid: str) -> str:
        row = self.rows.get(mid)
        if row is None or row["scope"] != self._scope(c):
            self.audit.append(f"{c.user} delete {mid} DENIED")
            return "404"  # 不是你的就当不存在，不暴露别人有这条记忆
        del self.rows[mid], self.vectors[mid]  # 主存储和向量索引一起删，否则检索还能召回
        self.audit.append(f"{c.user} delete {mid}")
        return "204"

    def forget_me(self, c: Caller) -> int:
        mine = [k for k, r in self.rows.items() if r["scope"] == self._scope(c)]
        for k in mine:
            del self.rows[k], self.vectors[k]
        self.audit.append(f"{c.user} forget_me {len(mine)}")
        return len(mine)

    def stats(self, c: Caller) -> dict[str, int]:
        if c.role != "admin":
            raise PermissionError("只有管理员能看统计")
        return {"rows": sum(1 for r in self.rows.values() if r["scope"][0] == c.tenant)}  # 只给数量不给内容


bear, cat = Caller("acme", "bear", "member"), Caller("acme", "cat", "member")
admin, eve = Caller("acme", "boss", "admin"), Caller("globex", "eve", "member")
repo = MemoryRepo()
repo.write(bear, "我的手机 13800138000，邮箱 bear@acme.com")
repo.write(bear, "偏好 TypeScript，key 是 sk-abcdef123456")
repo.write(cat, "cat 喜欢 Go")
print("bear 看到:", repo.list_mine(bear))
print("eve 删 bear 的 m1:", repo.delete(eve, "m1"))
print("cat 删 bear 的 m1:", repo.delete(cat, "m1"))
print("bear 删 m1:", repo.delete(bear, "m1"), "| 向量还在吗:", "m1" in repo.vectors)
print("admin 统计:", repo.stats(admin))
print("bear 一键遗忘:", repo.forget_me(bear), "| 剩下:", sorted(repo.rows))
print("审计:", repo.audit)
