# 三种切片策略对比：固定长度 + 重叠、递归按分隔符、父子块（小块检索，大块喂给模型）
from dataclasses import dataclass

DOC = ("退款政策。普通用户 7 天内可无理由退款。VIP 用户 30 天内可退款。\n\n"
       "发票说明。电子发票在付款后 24 小时内开出。纸质发票需要联系财务，邮寄 5 个工作日。\n\n"
       "账号安全。密码连续输错 5 次锁定 15 分钟。")

def fixed_chunks(text: str, size: int, overlap: int) -> list[str]:
    # 按字符数硬切，step = size - overlap；简单，但会把一句话拦腰切断
    step = size - overlap
    return [text[i:i + size] for i in range(0, len(text), step) if text[i:i + size].strip()]

def recursive_chunks(text: str, size: int, seps: tuple[str, ...] = ("\n\n", "。")) -> list[str]:
    # 先按大的分隔符（段落）切，太长再用小的（句号）切，最后才硬切；和 LangChain 的 RecursiveCharacterTextSplitter 同一思路
    if len(text) <= size:
        return [text.strip()] if text.strip() else []
    if not seps:
        return fixed_chunks(text, size, 0)
    sep, rest = seps[0], seps[1:]
    parts = [p + (sep if sep == "。" else "") for p in text.split(sep) if p.strip()]
    chunks, buf = [], ""
    for p in parts:
        if len(buf) + len(p) <= size:
            buf += p        # 相邻的小片段尽量合并，避免碎成一句一个块
        else:
            chunks += recursive_chunks(buf, size, rest) if buf else []
            buf = p
    return chunks + recursive_chunks(buf, size, rest)

@dataclass
class Child:
    id: str
    parent_id: str
    text: str

def parent_child(text: str) -> tuple[dict[str, str], list[Child]]:
    # 父块 = 一个段落（上下文完整），子块 = 一句话（向量更"专一"，好召回）
    parents = {f"P{i}": p.strip() for i, p in enumerate(text.split("\n\n"), 1)}
    children = [Child(f"{pid}-{j}", pid, s + "。")
                for pid, p in parents.items()
                for j, s in enumerate([s for s in p.split("。") if s], 1)]
    return parents, children

print("== 固定长度 size=20 overlap=5")
for c in fixed_chunks(DOC, 20, 5)[:4]:
    print(repr(c))
print("== 递归分隔符 size=40")
for c in recursive_chunks(DOC, 40):
    print(len(c), repr(c))
print("== 父子块")
parents, children = parent_child(DOC)
print("父块", len(parents), "个，子块", len(children), "个")
hit = next(c for c in children if "纸质发票" in c.text)   # 假设检索命中这个子块
print("命中子块:", hit.id, hit.text)
print("喂给模型:", parents[hit.parent_id])
