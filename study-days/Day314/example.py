# M45 补实现：被问倒的"上下文超长怎么裁剪"。裁剪时 system 必留，assistant 的 tool_calls 和对应的 tool 结果必须成组保留或成组丢弃
Msg = dict

HISTORY: list[Msg] = [
    {"role": "system", "content": "你是 YokeAgent 的运维助手" * 2},
    {"role": "user", "content": "帮我查一下昨天失败的任务" * 3},
    {"role": "assistant", "tool_calls": [{"id": "t1", "name": "list_runs"}], "content": ""},
    {"role": "tool", "tool_call_id": "t1", "content": "run-7 失败，原因超时。" * 6},
    {"role": "assistant", "content": "昨天有 1 个任务失败：run-7 超时。"},
    {"role": "user", "content": "重跑 run-7"},
    {"role": "assistant", "tool_calls": [{"id": "t2", "name": "retry_run"}], "content": ""},
    {"role": "tool", "tool_call_id": "t2", "content": "run-7 已重新入队"},
]


def tokens(m: Msg) -> int:
    return len(m.get("content", "")) + 10 * len(m.get("tool_calls", []))  # 示意：按字符数估算


def check(msgs: list[Msg]) -> str:
    """模拟 API 的校验：tool 消息前面必须有发起它的 tool_calls"""
    open_ids: set[str] = set()
    for m in msgs:
        open_ids |= {c["id"] for c in m.get("tool_calls", [])}
        if m["role"] == "tool" and m["tool_call_id"] not in open_ids:
            return f"400 错误：tool 消息 {m['tool_call_id']} 找不到对应的 tool_calls"
    return "合法"


def naive_trim(msgs: list[Msg], budget: int) -> list[Msg]:
    """被问倒时的做法：保留 system，从最早的消息开始一条条删"""
    sys, rest = msgs[:1], msgs[1:]
    while sum(map(tokens, sys + rest)) > budget:
        rest = rest[1:]
    return sys + rest


def group(msgs: list[Msg]) -> list[list[Msg]]:
    """把 assistant(tool_calls) 和紧跟着的 tool 结果打成一组，组是裁剪的最小单位"""
    groups: list[list[Msg]] = []
    for m in msgs:
        if m["role"] == "tool":
            groups[-1].append(m)
        else:
            groups.append([m])
    return groups


def safe_trim(msgs: list[Msg], budget: int) -> list[Msg]:
    sys, groups = msgs[:1], group(msgs[1:])
    kept: list[list[Msg]] = []
    used = sum(map(tokens, sys)) + 20             # 给"已省略"提示预留 20
    for g in reversed(groups):                    # 从最新的一组往回装，装不下就停
        cost = sum(map(tokens, g))
        if used + cost > budget:
            break
        kept.insert(0, g)
        used += cost
    dropped = len(groups) - len(kept)
    note = [{"role": "user", "content": f"（已省略更早的 {dropped} 组对话）"}] if dropped else []
    return sys + note + [m for g in kept for m in g]


BUDGET = 175
print("原始 token：", sum(map(tokens, HISTORY)), "预算：", BUDGET)
for name, fn in [("逐条删", naive_trim), ("按组删", safe_trim)]:
    out = fn(HISTORY, BUDGET)
    roles = " ".join(m["role"][0] for m in out)
    print(f"{name}：保留 {len(out)} 条 [{roles}] token={sum(map(tokens, out))} → {check(out)}")
