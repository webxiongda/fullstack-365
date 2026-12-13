# M22 最小闭环：短期会话 + 长期记忆（写入判断、检索、查看、删除、租户隔离），SQLite 代替 PostgreSQL + pgvector
import hashlib
import json
import math
import re
import sqlite3


def embed(text: str, dim: int = 64) -> list[float]:  # 假 Embedding：字符哈希分桶 + 归一化
    v = [0.0] * dim
    for ch in text:
        v[int(hashlib.md5(ch.encode()).hexdigest(), 16) % dim] += 1
    n = math.sqrt(sum(x * x for x in v)) or 1.0
    return [x / n for x in v]


def fake_judge(msg: str) -> str | None:
    # 假模型："值得记吗？"只记偏好和长期事实，闲聊、一次性问题、敏感信息都不记
    if re.search(r"1[3-9]\d{9}|密码", msg):
        return None
    m = re.search(r"(以后|我(?:喜欢|习惯|是))(.+)", msg)
    return m.group(0) if m else None


class MemoryService:
    def __init__(self) -> None:
        self.db = sqlite3.connect(":memory:")
        self.db.execute("CREATE TABLE mem(id INTEGER PRIMARY KEY, tenant TEXT, user_id TEXT, text TEXT, vec TEXT)")
        self.sessions: dict[str, list[str]] = {}  # 短期记忆：session_id -> 最近消息

    def on_message(self, tenant: str, user: str, sid: str, msg: str) -> str:
        self.sessions.setdefault(sid, []).append(msg)
        self.sessions[sid] = self.sessions[sid][-6:]  # 短期只留最近 6 条
        fact = fake_judge(msg)
        if fact is None:
            return "不记"
        self.db.execute("INSERT INTO mem(tenant, user_id, text, vec) VALUES (?, ?, ?, ?)",
                        (tenant, user, fact, json.dumps(embed(fact))))
        return f"记住：{fact}"

    def recall(self, tenant: str, user: str, query: str, k: int = 2, min_score: float = 0.3) -> list[str]:
        q = embed(query)  # WHERE 里先按租户和用户过滤，再算相似度（pgvector 里是 ORDER BY vec <=> q）
        rows = self.db.execute("SELECT text, vec FROM mem WHERE tenant=? AND user_id=?", (tenant, user)).fetchall()
        scored = sorted(((sum(a * b for a, b in zip(q, json.loads(v))), t) for t, v in rows), reverse=True)
        return [t for s, t in scored[:k] if s >= min_score]

    def list_mine(self, tenant: str, user: str) -> list[tuple[int, str]]:
        return self.db.execute("SELECT id, text FROM mem WHERE tenant=? AND user_id=? ORDER BY id", (tenant, user)).fetchall()

    def delete(self, tenant: str, user: str, mid: int) -> bool:
        cur = self.db.execute("DELETE FROM mem WHERE id=? AND tenant=? AND user_id=?", (mid, tenant, user))
        return cur.rowcount == 1


svc = MemoryService()
for msg in ["你好呀", "以后代码都用 TypeScript 写", "我的手机号 13800138000", "我习惯先看结论再看细节", "帮我查下今天的天气"]:
    print(msg, "->", svc.on_message("acme", "bear", "s1", msg))
svc.on_message("globex", "bear", "s9", "以后代码都用 Go 写")  # 另一个租户的同名用户

# 新会话 s2：短期记忆是空的，但长期记忆能用上
print("s2 短期记忆:", svc.sessions.get("s2", []))
ctx = svc.recall("acme", "bear", "用什么语言写代码")
print("s2 召回:", ctx)
print("globex 召回:", svc.recall("globex", "bear", "用什么语言写代码"))
print("我的记忆:", svc.list_mine("acme", "bear"))
print("globex 删 acme 的 1 号:", svc.delete("globex", "bear", 1))
print("自己删 1 号:", svc.delete("acme", "bear", 1))
print("删后召回:", svc.recall("acme", "bear", "用什么语言写代码"))
