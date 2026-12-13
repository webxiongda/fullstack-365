# 手写 Agent Loop（下）：步数上限、token 预算、总超时，停下时返回已有结果和停止原因
import json
from dataclasses import dataclass, field

class FakeClock:  # 假时钟：时间只在"模型调用"时前进，输出完全确定
    def __init__(self):
        self.t = 0.0
    def now(self) -> float:
        return self.t

class FakeLLM:
    """每次调用返回 (回复, 本次消耗 token, 本次耗时秒)；answer_at 轮之前一直翻页搜索"""
    def __init__(self, clock: FakeClock, answer_at: int, latency: float = 2.0):
        self.clock, self.answer_at, self.latency, self.n = clock, answer_at, latency, 0
    def chat(self, messages: list[dict], timeout: float) -> tuple[dict, int]:
        self.n += 1
        if self.latency > timeout:  # 真实代码里是 httpx / asyncio.wait_for 抛超时
            self.clock.t += timeout
            raise TimeoutError
        self.clock.t += self.latency
        if self.n >= self.answer_at:
            return {"content": "找到 3 篇相关文档，结论是……", "tool_calls": []}, 300
        call = {"id": f"c{self.n}", "function": {"name": "search", "arguments": json.dumps({"page": self.n})}}
        return {"content": None, "tool_calls": [call]}, 800

@dataclass
class RunResult:
    stop_reason: str            # completed / max_steps / token_budget / timeout
    answer: str | None
    steps: int
    tokens: int
    elapsed: float
    partial: list[str] = field(default_factory=list)  # 已经拿到的工具结果，超限时也要还给调用方

def run(llm: FakeLLM, clock: FakeClock, max_steps=8, token_budget=5000, total_timeout=30.0) -> RunResult:
    start, tokens, partial = clock.now(), 0, []
    msgs: list[dict] = [{"role": "user", "content": "帮我查资料"}]
    def done(reason: str, answer=None, step=0) -> RunResult:
        return RunResult(reason, answer, step, tokens, clock.now() - start, partial)
    for step in range(1, max_steps + 1):
        remaining = total_timeout - (clock.now() - start)
        if remaining <= 0:
            return done("timeout", step=step - 1)
        if tokens >= token_budget:  # 调用前检查：已经花超了就不再发请求
            return done("token_budget", step=step - 1)
        try:
            reply, used = llm.chat(msgs, timeout=remaining)  # 单次调用的超时 = 剩余总时间
        except TimeoutError:
            return done("timeout", step=step)
        tokens += used
        msgs.append(reply)
        if not reply["tool_calls"]:
            return done("completed", reply["content"], step)
        for c in reply["tool_calls"]:
            out = f"第 {json.loads(c['function']['arguments'])['page']} 页结果"
            partial.append(out)
            msgs.append({"role": "tool", "tool_call_id": c["id"], "content": out})
    return done("max_steps", step=max_steps)

cases = {
    "正常完成": dict(answer_at=3),
    "步数上限": dict(answer_at=99, budget=100_000),
    "token 预算": dict(answer_at=99, budget=2000),
    "总超时": dict(answer_at=99, latency=7.0),
}
for name, cfg in cases.items():
    clock = FakeClock()
    llm = FakeLLM(clock, cfg["answer_at"], cfg.get("latency", 2.0))
    r = run(llm, clock, token_budget=cfg.get("budget", 5000))
    print(f"[{name}] {r.stop_reason}: steps={r.steps} tokens={r.tokens} "
          f"elapsed={r.elapsed:.0f}s partial={len(r.partial)} answer={r.answer}")
