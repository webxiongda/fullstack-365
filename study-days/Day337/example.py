# 面试复盘（五）：用假模型复现"Agent 死循环怎么办"的标准答案——四类停止条件
import json
from dataclasses import dataclass, field

@dataclass
class Budget:
    max_steps: int = 6  # 最多几轮模型调用
    max_tokens: int = 3000  # 单个 Run 的 token 预算
    max_repeat: int = 2  # 同一个工具 + 同样参数最多调用几次

@dataclass
class RunState:
    steps: int = 0
    tokens: int = 0
    seen: dict[str, int] = field(default_factory=dict)
    log: list[str] = field(default_factory=list)

def fake_llm(script: list[dict], step: int) -> dict:
    # 假模型：按剧本返回固定回复，剧本放完就一直重复最后一条
    return script[min(step, len(script) - 1)]

def run_agent(name: str, script: list[dict], budget: Budget) -> str:
    st = RunState()
    while True:
        if st.steps >= budget.max_steps:
            return finish(name, st, "max_steps")
        reply = fake_llm(script, st.steps)
        st.steps += 1
        st.tokens += reply["tokens"]
        if st.tokens > budget.max_tokens:  # 先记账再判断，超了立刻停
            return finish(name, st, "budget")
        if reply["type"] == "final":
            st.log.append("final")
            return finish(name, st, "done")
        key = reply["tool"] + json.dumps(reply["args"], sort_keys=True)  # 参数排序后做指纹
        st.seen[key] = st.seen.get(key, 0) + 1
        if st.seen[key] > budget.max_repeat:
            return finish(name, st, "repeat")
        st.log.append(f"{reply['tool']}({reply['args']['q']})")

def finish(name: str, st: RunState, reason: str) -> str:
    return f"[{name}] steps={st.steps} tokens={st.tokens} stop={reason} | " + " -> ".join(st.log)

def call(q: str, tokens: int = 400) -> dict:
    return {"type": "tool", "tool": "search", "args": {"q": q}, "tokens": tokens}

normal = [call("退款政策"), call("订单 1001"), {"type": "final", "tokens": 300}]
loop = [call("订单 1001")]  # 模型卡住，一直查同一个订单
wander = [call(f"第{i}页") for i in range(10)]  # 每次参数不同，指纹拦不住
fat = [call("全文", 1200), call("附件", 1200), call("日志", 1200)]  # 每步返回很大

for name, script in [("正常", normal), ("重复调用", loop), ("乱逛", wander), ("超预算", fat)]:
    print(run_agent(name, script, Budget()))
