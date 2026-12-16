# 三种缓存：厂商侧 Prompt 前缀缓存（看命中多少 token）、网关精确缓存、语义缓存
import hashlib, json, math


def cached_prefix(prev: list[str], cur: list[str]) -> int:
    # 前缀缓存按"从头开始完全相同的部分"命中；这里一个字符串段代表一段 token
    n = 0
    for a, b in zip(prev, cur):
        if a != b:
            break
        n += len(a)
    return n


SYSTEM, TOOLS = "S" * 3000, "T" * 1500           # 固定的系统提示和工具定义
bad = lambda now, q: [f"现在时间 {now}", SYSTEM, TOOLS, q]  # 动态内容放最前面
good = lambda now, q: [SYSTEM, TOOLS, f"现在时间 {now}", q]  # 稳定内容在前、动态在后
for name, build in [("动态在前", bad), ("稳定在前", good)]:
    hit = cached_prefix(build("10:00", "问题1"), build("10:01", "问题2"))
    print(f"{name}: 第二次请求命中前缀 {hit} 字符")


def exact_key(req: dict) -> str | None:
    if req.get("temperature", 1) > 0:  # 有随机性的请求不缓存
        return None
    canon = json.dumps(req, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return "llm:exact:" + hashlib.sha256(canon.encode()).hexdigest()[:16]


r1 = {"model": "small", "temperature": 0, "messages": [{"role": "user", "content": "你好"}]}
r2 = {"messages": [{"role": "user", "content": "你好"}], "temperature": 0, "model": "small"}
print("字段顺序不同 key 相同:", exact_key(r1) == exact_key(r2), "| temperature=0.7:", exact_key({**r1, "temperature": 0.7}))


def embed(text: str, dim: int = 64) -> list[float]:
    # 假 Embedding：字符二元组哈希到 64 维再归一化（真实项目调 embedding 模型）
    v = [0.0] * dim
    for i in range(len(text) - 1):
        v[int(hashlib.md5(text[i:i + 2].encode()).hexdigest(), 16) % dim] += 1
    norm = math.sqrt(sum(x * x for x in v)) or 1
    return [x / norm for x in v]


def cos(a: list[float], b: list[float]) -> float:
    return sum(x * y for x, y in zip(a, b))


class SemanticCache:
    def __init__(self, threshold: float):
        self.threshold, self.items = threshold, []  # [(tenant, 向量, 原问题, 答案)]
    def put(self, tenant: str, q: str, answer: str) -> None:
        self.items.append((tenant, embed(q), q, answer))
    def get(self, tenant: str, q: str) -> str:
        qv = embed(q)
        best = max(((cos(qv, v), oq, a) for t, v, oq, a in self.items if t == tenant), default=(0.0, "", ""))
        tag = "命中" if best[0] >= self.threshold else "未命中"
        return f"{tag} sim={best[0]:.2f} 最像「{best[1]}」"


cache = SemanticCache(threshold=0.8)
cache.put("acme", "退款多久能到账", "1～3 个工作日")
cache.put("acme", "北京明天天气怎么样", "晴")
for tenant, q in [("acme", "退款多久能到账呢"), ("acme", "上海明天天气怎么样"),
                  ("acme", "多久能退款到账"), ("globex", "退款多久能到账")]:
    print(f"{tenant} {q} -> {cache.get(tenant, q)}")
