# Trace / Span 入门：用 OpenTelemetry SDK 记录一次 Agent Run，导出到内存，再按父子关系打印调用树
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter
from opentelemetry.trace import SpanKind, Status, StatusCode
from opentelemetry.trace.propagation.tracecontext import TraceContextTextMapPropagator

exporter = InMemorySpanExporter()                     # 测试用：span 结束后存进内存，生产换成 OTLP 导出器
provider = TracerProvider(resource=Resource.create({"service.name": "yoke-agent"}))
provider.add_span_processor(SimpleSpanProcessor(exporter))
tracer = provider.get_tracer("yoke.runtime")
propagator = TraceContextTextMapPropagator()


def tool_server(headers: dict[str, str], query: str) -> str:
    # 模拟另一个服务（MCP 工具服务）：从请求头里取出 traceparent，接到同一条 Trace 上
    ctx = propagator.extract(headers)
    with tracer.start_as_current_span("mcp.search_jobs", context=ctx, kind=SpanKind.SERVER) as span:
        span.set_attribute("tool.query", query)
        return "12 条"


with tracer.start_as_current_span("agent.run", attributes={"run.id": "run-42", "agent": "job-scout"}):
    with tracer.start_as_current_span("llm.chat", kind=SpanKind.CLIENT) as span:
        span.set_attributes({"gen_ai.request.model": "fake-4o", "gen_ai.usage.input_tokens": 820})
    with tracer.start_as_current_span("tool.search_jobs", kind=SpanKind.CLIENT):
        headers: dict[str, str] = {}
        propagator.inject(headers)                    # 把当前 Trace 上下文写进 HTTP 头
        version, trace_id, parent_id, flags = headers["traceparent"].split("-")
        print("traceparent 各段长度:", [len(version), len(trace_id), len(parent_id), len(flags)],
              "| 已采样:", bool(int(flags, 16) & 1))
        tool_server(headers, "武汉 Agent")
    with tracer.start_as_current_span("tool.fetch_jd") as span:
        try:
            raise TimeoutError("site_a 5s 无响应")
        except TimeoutError as e:
            span.record_exception(e)                  # 异常记成 span 上的 event
            span.set_status(Status(StatusCode.ERROR, str(e)))

spans = exporter.get_finished_spans()                 # 按"结束顺序"排列：子 span 先结束
print("span 数:", len(spans), "| 同一条 Trace:", len({s.context.trace_id for s in spans}) == 1)
children: dict[int | None, list] = {}
for s in spans:
    children.setdefault(s.parent.span_id if s.parent else None, []).append(s)


def show(span, depth: int = 0) -> None:
    parts = [span.name, f"[{span.kind.name}]", span.status.status_code.name]
    if span.status.description:
        parts.append(f"({span.status.description})")
    parts += [f"{k}={v}" for k, v in span.attributes.items()]
    parts += [f"event:{e.name}" for e in span.events]
    print("  " * depth + " ".join(parts))
    for c in children.get(span.context.span_id, []):
        show(c, depth + 1)


show(children[None][0])
