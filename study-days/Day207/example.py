# 日志、指标、告警：结构化日志带 run_id；指标用 OpenTelemetry Metrics 记录；告警规则带"持续 N 个窗口"才触发
import json
import logging
import sys

from opentelemetry.sdk.metrics import Histogram, MeterProvider
from opentelemetry.sdk.metrics.export import InMemoryMetricReader
from opentelemetry.sdk.metrics.view import ExplicitBucketHistogramAggregation, View


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:   # 一行一个 JSON，方便 Loki / ELK 按字段查
        return json.dumps({"level": record.levelname, "msg": record.getMessage(),
                           **getattr(record, "ctx", {})}, ensure_ascii=False)


handler = logging.StreamHandler(sys.stdout)
handler.setFormatter(JsonFormatter())
log = logging.getLogger("yoke")
log.addHandler(handler)
log.setLevel(logging.INFO)

reader = InMemoryMetricReader()
bounds = [100, 500, 1000, 3000]   # 延迟桶边界（毫秒）
provider = MeterProvider(metric_readers=[reader], views=[
    View(instrument_type=Histogram, aggregation=ExplicitBucketHistogramAggregation(boundaries=bounds))])
meter = provider.get_meter("yoke.runtime")
tool_calls = meter.create_counter("yoke.tool.calls")
llm_latency = meter.create_histogram("yoke.llm.latency", unit="ms")

TOOL_RESULTS = [("search", "ok")] * 6 + [("search", "error")] * 2 + [("fetch", "ok")] * 2   # 标签只放低基数字段
for tool, status in TOOL_RESULTS:
    tool_calls.add(1, {"tool": tool, "status": status})
for ms in [80, 120, 300, 450, 700, 900, 1200, 2500, 4200, 6100]:
    llm_latency.record(ms, {"model": "fake-4o"})
log.error("tool failed", extra={"ctx": {"run_id": "run-42", "tool": "search", "error": "429"}})
log.warning("llm slow", extra={"ctx": {"run_id": "run-42", "latency_ms": 6100}})

metrics = {m.name: m.data.data_points for rm in reader.get_metrics_data().resource_metrics
           for sm in rm.scope_metrics for m in sm.metrics}
calls = {(p.attributes["tool"], p.attributes["status"]): p.value for p in metrics["yoke.tool.calls"]}
print("工具调用:", dict(sorted(calls.items())))
hist = metrics["yoke.llm.latency"][0]
print("延迟桶:", list(zip([f"<={b}" for b in bounds] + [">3000"], hist.bucket_counts)), "count", hist.count)


def p95_upper(bucket_counts, bounds) -> str:   # 直方图只能估出"p95 落在哪个桶"，不是精确值
    need, acc = 0.95 * sum(bucket_counts), 0
    for i, c in enumerate(bucket_counts):
        acc += c
        if acc >= need:
            return f"<={bounds[i]}ms" if i < len(bounds) else f">{bounds[-1]}ms"


err_rate = calls[("search", "error")] / (calls[("search", "error")] + calls[("search", "ok")])
print(f"search 错误率 {err_rate:.0%}，LLM p95 {p95_upper(hist.bucket_counts, bounds)}")


def evaluate(windows: list[float], threshold: float, for_n: int) -> list[str]:
    states, streak = [], 0                          # 连续 for_n 个窗口超阈值才 FIRING，防止抖动误报
    for v in windows:
        streak = streak + 1 if v > threshold else 0
        states.append("FIRING" if streak >= for_n else ("PENDING" if streak else "OK"))
    return states


print("错误率告警（>10% 持续 3 个窗口）:", evaluate([0.02, 0.25, 0.04, 0.15, 0.18, err_rate, 0.03], 0.10, 3))
