# 执行回放：录制时把每次模型 / 工具的输入输出写进事件日志；回放时不调真实模型，按日志喂回去
# 用途：原样重现线上问题、改代码后检测"从第几步开始走偏"、从第 N 步分叉调试
import hashlib
import json


def digest(obj) -> str:
    return hashlib.sha256(json.dumps(obj, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:8]


def live_llm(messages: list[str]) -> str:     # 线上的模型（这里是假模型，输出固定）
    if len(messages) < 3:
        return ["call:search", "call:fetch"][len(messages) - 1]
    return "final:数据源被拦截，结论不可信" if "403" in messages[-1] else "final:月薪 30-40K"


def live_tool(name: str) -> str:
    return {"search": "12 条岗位", "fetch": "403 被拦截"}[name]


class Recorder:
    def __init__(self, events: list[dict] | None = None, live_after: int | None = None) -> None:
        self.events = list(events or [])
        self.live_after = len(self.events) if live_after is None else live_after  # 前几步用录制结果
        self.cursor = 0

    def call(self, kind: str, fn, arg):
        key = digest([kind, arg])                 # 用输入的哈希对齐：输入变了，说明执行路径变了
        if self.cursor < self.live_after:
            ev = self.events[self.cursor]
            self.cursor += 1
            if ev["kind"] != kind or ev["in"] != key:
                raise RuntimeError(f"第 {ev['step']} 步走偏：录制时 {ev['kind']}({ev['in']})，现在 {kind}({key})")
            return ev["out"]                      # 不调真实模型 / 工具，直接返回录制结果
        out = fn(arg)
        self.events = self.events[:self.cursor] + [{"step": self.cursor + 1, "kind": kind, "in": key, "out": out}]
        self.cursor += 1
        return out


def agent(rec: Recorder, system: str, tool=live_tool) -> str:
    messages = [system]
    while True:
        reply = rec.call("llm", live_llm, messages)
        if reply.startswith("final:"):
            return reply.removeprefix("final:")
        messages = messages + [rec.call("tool", tool, reply.removeprefix("call:"))]


rec = Recorder(live_after=0)
print("线上运行:", agent(rec, "你是求职助手"))
for ev in rec.events:
    print(f"  #{ev['step']} {ev['kind']:<4} in={ev['in']} out={ev['out']}")

log = json.loads(json.dumps(rec.events))         # 模拟从数据库读出事件日志
print("原样回放:", agent(Recorder(log), "你是求职助手"))
try:
    agent(Recorder(log), "你是求职助手，只用官方数据")   # 改了提示词再回放
except RuntimeError as e:
    print("改提示词后回放:", e)

fixed_tool = lambda name: "官网 JD 8 份" if name == "fetch" else live_tool(name)
fork = Recorder(log, live_after=3)               # 前 3 步用录制结果，第 4 步起换成修好的 fetch
print("从第 4 步分叉:", agent(fork, "你是求职助手", tool=fixed_tool))
print("分叉后的事件:", [f"#{e['step']} {e['out']}" for e in fork.events[3:]])
