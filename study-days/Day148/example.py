# 短期记忆：按 session 隔离的消息列表 + token 预算裁剪 + 被裁掉的部分滚动成摘要
from dataclasses import dataclass, field


def count_tokens(text: str) -> int:
    return len(text)  # 假 tokenizer：一个字符算 1 个 token，真实项目用 tiktoken


def fake_summarize(old_summary: str, msgs: list[dict]) -> str:
    # 假模型：只保留每条用户消息的前 6 个字，模拟"压缩"
    facts = [m["content"][:6] for m in msgs if m["role"] == "user"]
    return "；".join(filter(None, [old_summary, *facts]))


@dataclass
class Session:
    system: str
    messages: list[dict] = field(default_factory=list)
    summary: str = ""


class SessionMemory:
    def __init__(self, budget: int) -> None:
        self.budget = budget
        self.sessions: dict[str, Session] = {}

    def append(self, sid: str, msg: dict) -> None:
        self.sessions.setdefault(sid, Session(system="你是 YokeAgent 助手")).messages.append(msg)

    def context(self, sid: str) -> list[dict]:
        s = self.sessions[sid]
        # 从最新往前装，装不下就停；tool 结果必须和发起它的 assistant 消息一起保留或一起丢
        kept: list[dict] = []
        used = count_tokens(s.system) + count_tokens(s.summary)
        i = len(s.messages) - 1
        while i >= 0:
            group = [s.messages[i]]
            if s.messages[i]["role"] == "tool":
                i -= 1
                group.insert(0, s.messages[i])  # 把 assistant(tool_calls) 拉进同一组
            cost = sum(count_tokens(m["content"]) for m in group)
            if used + cost > self.budget:
                break
            kept = group + kept
            used += cost
            i -= 1
        evicted = s.messages[: i + 1]
        if evicted:  # 被挤出去的消息并进摘要，原文从窗口里移除
            s.summary = fake_summarize(s.summary, evicted)
            s.messages = s.messages[i + 1 :]
        head = [{"role": "system", "content": s.system}]
        if s.summary:
            head.append({"role": "system", "content": f"之前对话摘要：{s.summary}"})
        return head + kept


mem = SessionMemory(budget=60)
mem.append("s1", {"role": "user", "content": "我叫熊，在做 YokeAgent 平台"})
mem.append("s1", {"role": "assistant", "content": "好的，记住了"})
mem.append("s1", {"role": "user", "content": "查一下北京天气"})
mem.append("s1", {"role": "assistant", "content": "[tool_call get_weather]"})
mem.append("s1", {"role": "tool", "content": "晴 3 度"})
mem.append("s1", {"role": "user", "content": "那明天呢"})
mem.append("s2", {"role": "user", "content": "另一个会话"})

for m in mem.context("s1"):
    print(f"{m['role']:>9} | {m['content']}")
print("s1 窗口剩余消息数:", len(mem.sessions["s1"].messages))
print("s2 看不到 s1:", [m["content"] for m in mem.context("s2")])
