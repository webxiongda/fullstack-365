# 工具结果裁剪与上下文预算：单个结果头尾截断 / 列表只留前 N 条；整段对话超预算时先压缩旧的工具结果
import json
import math

def est_tokens(text: str) -> int:
    """粗估 token：中文约 1 字 1 token，其余约 4 字符 1 token（生产环境用 tiktoken 等分词器）"""
    cjk = sum(1 for ch in text if "\u4e00" <= ch <= "\u9fff")
    return cjk + math.ceil((len(text) - cjk) / 4)

ARTIFACTS: dict[str, str] = {}  # 完整结果另存（生产环境放对象存储），模型需要时再用工具按需读取

def clip_text(text: str, max_chars: int, ref: str) -> str:
    if len(text) <= max_chars:
        return text
    ARTIFACTS[ref] = text
    head, tail = text[: max_chars * 2 // 3], text[-(max_chars // 3):]  # 日志类结果：开头和结尾最有用
    head, tail = head[: head.rfind("\n") + 1 or None], tail[tail.find("\n") + 1:]  # 对齐到整行，不切半行
    return f"{head}...[省略 {len(text) - len(head) - len(tail)} 字符，完整内容 {ref}]...\n{tail}"

def clip_rows(rows: list[dict], keep: int) -> str:
    """列表结果只留前 keep 条，并告诉模型一共多少条，让它决定要不要翻页"""
    return json.dumps({"total": len(rows), "shown": rows[:keep], "truncated": len(rows) > keep}, ensure_ascii=False)

def fit_budget(messages: list[dict], budget: int, keep_recent: int = 2) -> list[dict]:
    """超预算时从最旧的 tool 消息开始换成占位符；system、user 和最近 keep_recent 条不动"""
    msgs = [dict(m) for m in messages]  # 不改原历史，原历史还要写库
    total = lambda: sum(est_tokens(m["content"]) for m in msgs)
    for i, m in enumerate(msgs[: len(msgs) - keep_recent]):
        if total() <= budget:
            break
        if m["role"] == "tool":
            m["content"] = f"[第 {i} 条工具结果已压缩，需要时调用 read_artifact]"
    return msgs

log = "\n".join(f"2026-12-01 10:00:{i:02d} INFO request ok" for i in range(40)) + "\nERROR db timeout at pool.acquire"
clipped = clip_text(log, 120, "artifact://run9/step2.log")
print(clipped)
print("原始", est_tokens(log), "tokens -> 裁剪后", est_tokens(clipped), "tokens")

rows = [{"id": i, "title": f"工单{i}"} for i in range(1, 501)]
print(clip_rows(rows, keep=3))

history = [
    {"role": "system", "content": "你是运维 Agent"},
    {"role": "user", "content": "排查昨晚的告警"},
    {"role": "tool", "content": "告警列表 " * 300},
    {"role": "tool", "content": "CPU 曲线 " * 60},
    {"role": "assistant", "content": "数据库连接池可能耗尽，我去看日志"},
    {"role": "tool", "content": clipped},
]
before = sum(est_tokens(m["content"]) for m in history)
fitted = fit_budget(history, budget=600)
after = sum(est_tokens(m["content"]) for m in fitted)
print(f"上下文 {before} -> {after} tokens（预算 600）")
for m in fitted:
    print(f"  {m['role']:9} {m['content'][:28]!r}")
