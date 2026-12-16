# Langfuse 接入原理：Langfuse 本质是一个 OTLP 后端。按它的属性约定打 span，导出时它映射成 trace / generation / tool
# 不联网：用一个"模拟 Langfuse 映射规则"的导出器代替 OTLPSpanExporter
import contextvars
import json
import re

from opentelemetry.sdk.trace import SpanProcessor, TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor, SpanExporter, SpanExportResult
from opentelemetry.trace import Status, StatusCode

TRACE_ATTRS: contextvars.ContextVar[dict] = contextvars.ContextVar("trace_attrs", default={})


class PropagateAttrs(SpanProcessor):
    # 对应 Langfuse SDK 的 propagate_attributes：user / session 要打到每个 span 上才能按用户筛选
    def on_start(self, span, parent_context=None) -> None:
        span.set_attributes(TRACE_ATTRS.get())


def mask(text: str) -> str:  # 对应 Langfuse(mask=...)：数据离开进程之前脱敏
    return re.sub(r"1[3-9]\d{9}", "1**********", re.sub(r"sk-[\w-]{6,}", "sk-***", text))


class LangfuseLikeExporter(SpanExporter):
    def __init__(self) -> None:
        self.rows: list[str] = []

    def export(self, spans) -> SpanExportResult:
        for s in spans:
            a = dict(s.attributes)
            # 映射规则：显式 langfuse.observation.type 优先，其次有模型名就算 generation，否则 span
            kind = a.get("langfuse.observation.type") or ("generation" if "gen_ai.request.model" in a else "span")
            level = "ERROR" if s.status.status_code is StatusCode.ERROR else "DEFAULT"
            usage = {k.split(".")[-1]: v for k, v in a.items() if k.startswith("gen_ai.usage.")}
            io = mask(a.get("langfuse.observation.input", ""))
            self.rows.append(f"{kind:<10} {s.name:<16} {level:<7} user={a.get('user.id')} "
                             f"session={a.get('session.id')} usage={usage or '-'} input={io or '-'}")
        return SpanExportResult.SUCCESS


exporter = LangfuseLikeExporter()
provider = TracerProvider()
provider.add_span_processor(PropagateAttrs())
provider.add_span_processor(SimpleSpanProcessor(exporter))
tracer = provider.get_tracer("yoke.runtime")

TRACE_ATTRS.set({"user.id": "u-polarbear", "session.id": "s-0712"})
with tracer.start_as_current_span("agent.run", attributes={"langfuse.observation.type": "agent"}):
    question = "我的手机号 13812345678，帮我查武汉 Agent 岗位"
    with tracer.start_as_current_span("llm.plan") as span:
        span.set_attributes({"gen_ai.request.model": "fake-4o", "gen_ai.usage.input_tokens": 812,
                             "gen_ai.usage.output_tokens": 64,
                             "langfuse.observation.input": json.dumps({"q": question}, ensure_ascii=False)})
    with tracer.start_as_current_span("search_jobs", attributes={"langfuse.observation.type": "tool"}) as span:
        span.set_attribute("langfuse.observation.input", '{"city": "武汉", "api_key": "sk-live-abc123"}')
        span.set_status(Status(StatusCode.ERROR, "429 Too Many Requests"))

print("\n".join(exporter.rows))   # 子 span 先结束，所以根 span 最后导出
