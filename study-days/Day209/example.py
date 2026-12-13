# M30 最小闭环：一次 Run = 一条 Trace。模型调用记 token 和费用，工具失败记输入和错误，敏感字段导出前脱敏
import json
import re

from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter
from opentelemetry.trace import Status, StatusCode

exporter = InMemorySpanExporter()
provider = TracerProvider()
provider.add_span_processor(SimpleSpanProcessor(exporter))
tracer = provider.get_tracer("yoke.runtime")
PRICE = {"fake-4o": (2.5, 10.0)}                  # 示例价：美元 / 百万 token（输入, 输出）
SENSITIVE_KEYS = {"api_key", "password", "phone"}
RUN_INDEX: dict[str, str] = {}                     # run_id -> trace_id，真实项目存在 runs 表的 trace_id 列


def mask(obj: dict) -> str:
    safe = {k: ("***" if k in SENSITIVE_KEYS else v) for k, v in obj.items()}
    return re.sub(r"sk-[\w-]{6,}", "sk-***", json.dumps(safe, ensure_ascii=False))


def llm_step(name: str, prompt: dict, tin: int, tout: int, totals: dict) -> None:
    with tracer.start_as_current_span(name) as span:
        cost = round((tin * PRICE["fake-4o"][0] + tout * PRICE["fake-4o"][1]) / 1e6, 6)
        span.set_attributes({"gen_ai.request.model": "fake-4o", "gen_ai.usage.input_tokens": tin,
                             "gen_ai.usage.output_tokens": tout, "yoke.cost_usd": cost, "yoke.input": mask(prompt)})
        totals["tokens"] += tin + tout
        totals["cost"] += cost


def tool_step(name: str, args: dict, fail: str | None = None) -> None:
    with tracer.start_as_current_span(f"tool.{name}") as span:
        span.set_attribute("yoke.input", mask(args))   # 失败排查最需要的就是"当时传了什么"
        if fail:
            span.record_exception(RuntimeError(fail))
            span.set_status(Status(StatusCode.ERROR, fail))


def run(run_id: str) -> None:
    totals = {"tokens": 0, "cost": 0.0}
    with tracer.start_as_current_span("agent.run", attributes={"yoke.run.id": run_id}) as root:
        RUN_INDEX[run_id] = format(root.get_span_context().trace_id, "032x")
        llm_step("llm.plan", {"q": "查武汉 Agent 岗位", "api_key": "sk-live-123456"}, 900, 120, totals)
        tool_step("search_jobs", {"city": "武汉", "phone": "13812345678"})
        tool_step("fetch_jd", {"url": "https://site-a.example/jd"}, fail="403 Forbidden")
        llm_step("llm.answer", {"q": "总结 JD"}, 1500, 300, totals)
        root.set_attributes({"yoke.total_tokens": totals["tokens"], "yoke.total_cost_usd": round(totals["cost"], 6)})


run("run-42")
spans = exporter.get_finished_spans()
root = next(s for s in spans if s.parent is None)
print(f"{root.name} run.id={root.attributes['yoke.run.id']} tokens={root.attributes['yoke.total_tokens']} "
      f"cost=${root.attributes['yoke.total_cost_usd']}")
for s in spans[:-1]:                               # 子 span 按结束顺序排列，就是执行顺序
    a = s.attributes
    parts = [f"  {s.name:<17}", "OK" if s.status.is_ok else f"ERROR({s.status.description})"]
    if "yoke.cost_usd" in a:
        parts.append(f"tokens={a['gen_ai.usage.input_tokens']}+{a['gen_ai.usage.output_tokens']} cost=${a['yoke.cost_usd']}")
    parts += [f"event:{e.name}" for e in s.events] + [f"input={a['yoke.input']}"]
    print(" ".join(parts))

trace_id = RUN_INDEX["run-42"]
print("Run -> Trace -> Run 能互查:", {format(s.context.trace_id, "032x") for s in spans} == {trace_id}
      and root.attributes["yoke.run.id"] == "run-42")
dump = json.dumps([dict(s.attributes) for s in spans], ensure_ascii=False)
print("导出数据含明文密钥或手机号:", bool(re.search(r"sk-live|13812345678", dump)))
