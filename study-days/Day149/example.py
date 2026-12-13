# 长期记忆三类：语义（事实/偏好）、情景（发生过的事）、程序（做事的规则），用假向量检索
import hashlib
import math
from dataclasses import dataclass


def embed(text: str, dim: int = 64) -> list[float]:
    # 假 Embedding：每个字符按 md5 落到一个桶里计数，再归一化；相同的字越多越相似
    v = [0.0] * dim
    for ch in text:
        v[int(hashlib.md5(ch.encode()).hexdigest(), 16) % dim] += 1
    n = math.sqrt(sum(x * x for x in v)) or 1.0
    return [x / n for x in v]


def cosine(a: list[float], b: list[float]) -> float:
    return sum(x * y for x, y in zip(a, b))


@dataclass
class Memory:
    kind: str  # semantic / episodic / procedural
    text: str
    vec: list[float]


class LongTermMemory:
    def __init__(self) -> None:
        self.items: dict[tuple[str, str], list[Memory]] = {}  # 命名空间 (租户, 用户)

    def add(self, ns: tuple[str, str], kind: str, text: str) -> None:
        self.items.setdefault(ns, []).append(Memory(kind, text, embed(text)))

    def search(self, ns: tuple[str, str], query: str, kind: str, k: int = 1) -> list[tuple[float, str]]:
        q = embed(query)
        hits = [(round(cosine(q, m.vec), 3), m.text) for m in self.items.get(ns, []) if m.kind == kind]
        return sorted(hits, reverse=True)[:k]


ltm = LongTermMemory()
ns = ("acme", "u_bear")
ltm.add(ns, "semantic", "用户偏好 TypeScript，回答里的代码用 TS 写")
ltm.add(ns, "semantic", "用户在武汉，时区 Asia/Shanghai")
ltm.add(ns, "episodic", "12-20 部署 YokeAgent 失败：8000 端口被占用，换 8001 解决")
ltm.add(ns, "episodic", "12-22 RAG 召回差：切片太大，改成 500 字后变好")
ltm.add(ns, "procedural", "部署前先跑 lsof -i 检查端口，再 docker compose up")
ltm.add(ns, "procedural", "改完代码先跑 ruff 和 pytest 再提交")

query = "部署又失败了，端口好像被占用"
print("query:", query)
for kind in ["semantic", "episodic", "procedural"]:
    print(f"{kind:>10}:", ltm.search(ns, query, kind))

# 组装进 Prompt：三类记忆放在不同段落，模型知道哪个是事实、哪个是经验、哪个是规则
profile = ltm.search(ns, "代码用什么语言写", "semantic")[0][1]
episode = ltm.search(ns, query, "episodic")[0][1]
rule = ltm.search(ns, query, "procedural")[0][1]
print("--- system prompt ---")
print(f"[用户事实] {profile}\n[相关经历] {episode}\n[操作规程] {rule}")
print("别的用户查不到:", ltm.search(("acme", "u_other"), query, "episodic"))
