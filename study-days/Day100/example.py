# 上下文压缩：超过阈值时把早期轮次交给（假）模型做增量摘要，最近 keep_turns 轮原样保留
import json
import re


def count_tokens(text: str) -> int:  # 和第 99 天同一个粗估
    cjk = len(re.findall(r"[\u4e00-\u9fff]", text))
    return cjk + (len(re.sub(r"[\u4e00-\u9fff\s]", "", text)) + 3) // 4


class FakeSummarizer:
    """假模型：按脚本返回结构化摘要，同时记录每次收到了什么，方便检查"增量"是否生效"""

    def __init__(self, replies: list[dict]) -> None:
        self.replies, self.calls = replies, []

    def __call__(self, prev: dict | None, msgs: list[dict]) -> dict:
        self.calls.append({"带旧摘要": prev is not None, "新消息数": len(msgs)})
        return self.replies[len(self.calls) - 1]


class Conversation:
    def __init__(self, system: str, budget: int, keep_turns: int, llm: FakeSummarizer) -> None:
        self.system, self.budget, self.keep_turns, self.llm = system, budget, keep_turns, llm
        self.turns: list[list[dict]] = []  # 全量历史：数据库里永远完整保留
        self.summary: dict | None = None
        self.summarized = 0  # 已经被摘要覆盖到第几轮（对应表里的 summarized_until）

    def context(self) -> list[dict]:
        msgs = [{"role": "system", "content": self.system}]
        if self.summary:
            msgs.append({"role": "system", "content": "[早期对话摘要] " + json.dumps(self.summary, ensure_ascii=False, separators=(",", ":"))})
        return msgs + [m for t in self.turns[self.summarized:] for m in t]

    def tokens(self) -> int:
        return sum(count_tokens(m["content"]) for m in self.context())

    def add_turn(self, user: str, assistant: str) -> None:
        self.turns.append([{"role": "user", "content": user}, {"role": "assistant", "content": assistant}])
        if self.tokens() > self.budget * 0.8:  # 到 80% 就压缩，给本轮回答留余量
            cut = len(self.turns) - self.keep_turns
            evicted = [m for t in self.turns[self.summarized:cut] for m in t]
            if evicted:
                before = self.tokens()
                self.summary = self.llm(self.summary, evicted)  # 只把"旧摘要 + 新挤出去的消息"发给模型
                self.summarized = cut
                print(f"  第 {len(self.turns)} 轮触发压缩：{before} -> {self.tokens()} tokens")


llm = FakeSummarizer([
    {"目标": "帮公司选报销系统", "约束": ["预算 3 万以内", "要对接飞书"], "待办": []},
    {"目标": "帮公司选报销系统", "约束": ["预算 3 万以内", "要对接飞书", "50 人规模"], "待办": ["对比 A、B 两家"]},
])
conv = Conversation("你是采购助手。", budget=110, keep_turns=1, llm=llm)
dialog = [
    ("我们想买一个报销系统，预算 3 万以内。", "好的，预算 3 万以内，我先了解一下需求。"),
    ("必须能对接飞书审批。", "明白，对接飞书审批是硬性要求。"),
    ("公司大概 50 人。", "50 人规模，按人数计费的方案也在预算内。"),
    ("帮我对比 A 和 B 两家。", "A 家按年付费功能全，B 家按人头付费上手快。"),
    ("哪家对接飞书更省事？", "B 家有现成的飞书插件，A 家需要二次开发。"),
]
for i, (u, a) in enumerate(dialog, 1):
    conv.add_turn(u, a)
    print(f"第 {i} 轮后上下文 {conv.tokens()} tokens，原文保留 {len(conv.turns) - conv.summarized} 轮")
print("模型调用记录:", llm.calls)
print("最终摘要:", json.dumps(conv.summary, ensure_ascii=False))
print("发给模型的角色:", [m["role"] for m in conv.context()])
print("全量历史仍有", sum(len(t) for t in conv.turns), "条消息")
