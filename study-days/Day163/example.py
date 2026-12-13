# Handoff：当前 Agent 调用 transfer_to_xxx 工具，把"对话控制权 + 过滤后的历史"交给另一个 Agent
from dataclasses import dataclass, field

MAX_HANDOFFS = 3


@dataclass
class Agent:
    name: str
    tools: list[str]
    script: dict[str, dict] = field(default_factory=dict)   # 假模型：关键词 -> 固定的 tool_call / 回复

    def respond(self, user_msg: str) -> dict:
        for kw, out in self.script.items():
            if kw in user_msg:
                return out
        return {"content": f"[{self.name}] 这个问题我处理不了"}


def transfer(to: str) -> dict:
    return {"tool_call": {"name": f"transfer_to_{to}", "arguments": {"reason": f"需要 {to} 处理"}}}


AGENTS = {
    "triage": Agent("triage", ["transfer_to_billing", "transfer_to_tech"],
                    {"退款": transfer("billing"), "报错": transfer("tech")}),
    "billing": Agent("billing", ["refund", "transfer_to_triage"],
                     {"退款": {"content": "[billing] 订单 1024 已退款 99 元"}, "报错": transfer("triage")}),
    "tech": Agent("tech", ["search_logs", "transfer_to_billing"],
                  {"报错": transfer("billing")}),   # 故意写错：tech 把报错又推给 billing
}


def handoff_filter(history: list[dict]) -> list[dict]:
    # 交接时只带用户消息和交接说明，丢掉上一个 Agent 的内部工具细节，省 token 也防串味
    return [m for m in history if m["role"] in ("user", "handoff")]


def run(user_msg: str) -> None:
    current, history, hops = "triage", [{"role": "user", "content": user_msg}], []
    while True:
        out = AGENTS[current].respond(user_msg)
        call = out.get("tool_call")
        if not call:
            print(f"  {' -> '.join(['triage', *hops])} | {out['content']}")
            return
        target = call["name"].removeprefix("transfer_to_")
        if f"transfer_to_{target}" not in AGENTS[current].tools:
            print(f"  拒绝：{current} 没有交接给 {target} 的权限")
            return
        if len(hops) >= MAX_HANDOFFS:
            print(f"  交接 {len(hops)} 次仍未解决，转人工：{' -> '.join(['triage', *hops])}")
            return
        history.append({"role": "tool", "content": f"{current} 内部推理和工具结果"})
        history.append({"role": "handoff", "content": f"{current} -> {target}：{call['arguments']['reason']}"})
        hops.append(target)
        current = target
        print(f"  {target} 收到 {len(handoff_filter(history))} 条上下文（原始 {len(history)} 条）")


for q in ["我要退款，订单 1024", "页面报错 500", "你们公司在哪"]:
    print(f"用户：{q}")
    run(q)
