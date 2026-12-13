# 薄弱点检验题：自己先手算，再运行对答案。错一次就说明这个点还没补好
import json

# ---- 检验题 1：RAG 指标。3 个问题，每个问题的标准答案块 + 检索返回的前 5 个块 ----
CASES = {
    "年假怎么结转": ({"c7"}, ["c3", "c7", "c1", "c9", "c2"]),
    "报销发票抬头": ({"c4", "c5"}, ["c4", "c8", "c6", "c5", "c1"]),
    "试用期多久": ({"c2"}, ["c9", "c3", "c6", "c8", "c1"]),
}


def recall_at(k: int, gold: set[str], got: list[str]) -> float:
    return len(gold & set(got[:k])) / len(gold)  # 标准答案块里被前 k 个找回来的比例


def reciprocal_rank(gold: set[str], got: list[str]) -> float:
    for i, c in enumerate(got, 1):
        if c in gold:
            return 1 / i                         # 第一个命中块排第几，取倒数
    return 0.0                                   # 没命中算 0，不能跳过这个问题


for q, (gold, got) in CASES.items():
    print(f"{q}：Recall@3={recall_at(3, gold, got):.2f} RR={reciprocal_rank(gold, got):.2f}")
n = len(CASES)
print(f"平均 Recall@3={sum(recall_at(3, g, r) for g, r in CASES.values()) / n:.2f}")
print(f"MRR={sum(reciprocal_rank(g, r) for g, r in CASES.values()) / n:.2f}")
hit = [reciprocal_rank(g, r) for g, r in CASES.values() if reciprocal_rank(g, r) > 0]
print(f"常见错答：跳过没命中的问题再平均 = {sum(hit) / len(hit):.2f}（偏高）")

# ---- 检验题 2：流式 tool_calls 的增量拼接。arguments 是分好几块到的，要按 index 拼 ----
CHUNKS = [
    {"index": 0, "id": "call_a", "name": "search_kb", "arguments": ""},
    {"index": 0, "arguments": '{"query": "年'},
    {"index": 1, "id": "call_b", "name": "get_user", "arguments": '{"uid'},
    {"index": 0, "arguments": '假结转"}'},
    {"index": 1, "arguments": '": 42}'},
]


def merge(chunks: list[dict]) -> list[dict]:
    calls: dict[int, dict] = {}
    for ch in chunks:
        c = calls.setdefault(ch["index"], {"id": "", "name": "", "arguments": ""})
        c["id"] = ch.get("id") or c["id"]        # id 和 name 只在第一块出现
        c["name"] = ch.get("name") or c["name"]
        c["arguments"] += ch.get("arguments", "")  # arguments 是字符串，要拼接
    return [calls[i] for i in sorted(calls)]


for c in merge(CHUNKS):
    print(f"{c['id']} {c['name']} {json.loads(c['arguments'])}")
try:
    wrong = "".join(ch.get("arguments", "") for ch in CHUNKS)  # 错误做法：不分 index 直接拼
    json.loads(wrong)
except json.JSONDecodeError as e:
    print(f"常见错答：不按 index 拼接 → JSONDecodeError: {e.msg}")
