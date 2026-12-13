# M17 最小闭环：AgentRunner + Step 表 + 5 种停止条件 + 5 个测试（sqlite3 内存库代替 PostgreSQL）
import json
import sqlite3
from dataclasses import dataclass

@dataclass
class Reply:  # 假模型的一轮输出
    tool: str | None = None
    args: dict | None = None
    answer: str | None = None
    tokens: int = 100
    latency: float = 1.0

class FakeLLM:
    def __init__(self, script: list[Reply], repeat_last: bool = False):
        self.script, self.repeat_last, self.n = script, repeat_last, 0
    def chat(self, messages: list[dict]) -> Reply:
        i = min(self.n, len(self.script) - 1) if self.repeat_last else self.n
        self.n += 1
        return self.script[i]

TOOLS = {"search": lambda q: f"关于 {q} 的 3 条结果", "read": lambda doc: f"{doc} 的正文"}

class AgentRunner:
    def __init__(self, db: sqlite3.Connection, max_steps=6, token_budget=1000, timeout=20.0, loop_limit=3):
        self.db, self.max_steps, self.budget, self.timeout, self.loop_limit = db, max_steps, token_budget, timeout, loop_limit
    def log(self, run_id: str, step: int, kind: str, detail: str) -> None:  # 每一步写入 Step 表
        self.db.execute("INSERT INTO steps VALUES (?, ?, ?, ?)", (run_id, step, kind, detail))
    def run(self, run_id: str, llm: FakeLLM, question: str) -> dict:
        msgs, tokens, clock, calls, results = [{"role": "user", "content": question}], 0, 0.0, [], []
        def stop(reason: str, step: int, answer=None) -> dict:
            self.log(run_id, step, "stop", reason)
            return {"reason": reason, "answer": answer, "partial": results, "tokens": tokens}
        for step in range(1, self.max_steps + 1):
            if tokens >= self.budget:
                return stop("token_budget", step)
            r = llm.chat(msgs)
            tokens, clock = tokens + r.tokens, clock + r.latency  # 假时钟：只按脚本里的 latency 前进
            if clock > self.timeout:
                return stop("timeout", step)
            if r.answer is not None:
                self.log(run_id, step, "answer", r.answer)
                return stop("completed", step, r.answer)
            calls.append(r.tool + json.dumps(r.args, sort_keys=True))
            if calls[-self.loop_limit:] == [calls[-1]] * self.loop_limit:
                return stop("loop_detected", step)
            out = TOOLS[r.tool](**r.args)
            results.append(out)
            self.log(run_id, step, "tool", f"{r.tool}{r.args} -> {out}")
            msgs.append({"role": "tool", "content": out})
        return stop("max_steps", self.max_steps)

db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE steps (run_id TEXT, step INT, kind TEXT, detail TEXT)")
runner = AgentRunner(db)
S, R = Reply(tool="search", args={"q": "退款政策"}), Reply(tool="read", args={"doc": "doc1"})

def test_completed():
    out = runner.run("r1", FakeLLM([S, R, Reply(answer="7 天无理由退款")]), "退款政策？")
    assert out["reason"] == "completed" and out["answer"] == "7 天无理由退款"
def test_loop_detected():
    out = runner.run("r2", FakeLLM([S], repeat_last=True), "q")
    assert out["reason"] == "loop_detected" and len(out["partial"]) == 2  # 第 3 次相同调用不执行
def test_max_steps():
    pages = [Reply(tool="search", args={"q": f"第{i}页"}) for i in range(10)]
    out = runner.run("r3", FakeLLM(pages), "q")
    assert out["reason"] == "max_steps" and len(out["partial"]) == 6  # 停下时带回已有结果
def test_token_budget():
    out = runner.run("r4", FakeLLM([Reply("search", {"q": str(i)}, tokens=400) for i in range(5)]), "q")
    assert out["reason"] == "token_budget" and out["tokens"] == 1200
def test_timeout():
    out = runner.run("r5", FakeLLM([Reply("search", {"q": str(i)}, latency=9.0) for i in range(5)]), "q")
    assert out["reason"] == "timeout" and len(out["partial"]) == 2

for t in [test_completed, test_loop_detected, test_max_steps, test_token_budget, test_timeout]:
    t()
    print("PASS", t.__name__)
for row in db.execute("SELECT run_id, step, kind, detail FROM steps WHERE run_id IN ('r1', 'r2') ORDER BY rowid"):
    print(row)
print("Step 表总行数:", db.execute("SELECT COUNT(*) FROM steps").fetchone()[0])
