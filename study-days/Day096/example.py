# GraphRAG：用三元组图做多跳；Agentic RAG：让（假）模型决定搜什么、搜几次、什么时候停
import json
from collections import defaultdict

CHUNKS = {"c1": "YokePro 项目的负责人是张三。", "c2": "张三属于研发部。",
          "c3": "研发部的差旅报销上限是每晚 800 元。", "c4": "市场部的差旅报销上限是每晚 600 元。"}
# GraphRAG 入库时让 LLM 从每个切片抽取 (实体, 关系, 实体)，这里直接写出抽取结果
TRIPLES = [("YokePro", "负责人", "张三", "c1"), ("张三", "所属部门", "研发部", "c2"),
           ("研发部", "报销上限", "每晚 800 元", "c3"), ("市场部", "报销上限", "每晚 600 元", "c4")]
GRAPH: dict[str, list[tuple[str, str, str]]] = defaultdict(list)
for h, r, t, src in TRIPLES:
    GRAPH[h].append((r, t, src))

def graph_walk(start: str, relations: list[str]) -> tuple[str, list[str]]:
    node, path = start, []
    for rel in relations:                      # 沿着关系一跳一跳走，每跳记下证据片段
        r, node, src = next(e for e in GRAPH[node] if e[0] == rel)
        path.append(src)
    return node, path

def keyword_search(q: str, k: int = 2) -> list[str]:
    score = {cid: sum(w in t for w in q.split()) for cid, t in CHUNKS.items()}
    return [cid for cid in sorted(score, key=lambda c: (-score[c], c)) if score[cid] > 0][:k]

question = "YokePro 负责人 所在部门 报销上限"
print("一次检索 top2:", keyword_search(question), "<- 缺第二跳 c2；c3 只是同分时碰巧排在 c4 前面")
print("图上三跳:", graph_walk("YokePro", ["负责人", "所属部门", "报销上限"]))

# Agentic RAG：假模型按脚本输出"下一步动作"，真实项目里就是带 search 工具的 tool calling
SCRIPT = iter([
    {"action": "search", "query": "YokePro 负责人"},
    {"action": "search", "query": "张三 属于"},
    {"action": "search", "query": "研发部 报销上限"},
    {"action": "answer", "text": "每晚 800 元", "cite": ["c1", "c2", "c3"]},
])
def fake_llm(messages: list[dict]) -> dict:
    return next(SCRIPT)

def agentic_rag(question: str, max_steps: int = 5) -> dict:
    messages, seen = [{"role": "user", "content": question}], []
    for step in range(1, max_steps + 1):       # 一定要有步数上限，防止模型一直搜下去
        act = fake_llm(messages)
        if act["action"] == "answer":
            missing = [c for c in act["cite"] if c not in seen]   # 只能引用自己真正检索到的片段
            return {"answer": act["text"], "steps": step, "cite": act["cite"], "非法引用": missing}
        hits = keyword_search(act["query"], k=1)
        seen += hits
        print(f"第 {step} 步 search({act['query']}) -> {hits} {CHUNKS[hits[0]]}")
        messages.append({"role": "tool", "content": json.dumps({h: CHUNKS[h] for h in hits}, ensure_ascii=False)})
    return {"answer": "不知道", "steps": max_steps, "cite": [], "非法引用": []}

print(agentic_rag("YokePro 负责人所在部门的差旅报销上限是多少？"))
