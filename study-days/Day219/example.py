# Agent 事件协议：统一信封 + 按 type 区分的 payload（Pydantic 判别联合），校验、序号检查、未知类型兼容
import json
from typing import Annotated, Literal, Union

from pydantic import BaseModel, Field, TypeAdapter, ValidationError

class Base(BaseModel):
    v: Literal[1] = 1            # 协议版本，破坏性变更才升级
    run_id: str
    seq: int = Field(ge=1)       # 同一个 Run 内严格递增，断线补发靠它
    step_id: str | None = None

class RunStarted(Base):
    type: Literal["run.started"]
    task: str

class StepStarted(Base):
    type: Literal["step.started"]
    name: str

class LlmDelta(Base):
    type: Literal["llm.delta"]
    text: str                    # 只发增量，前端自己拼

class ToolCalled(Base):
    type: Literal["tool.called"]
    tool: str
    args: dict

class ApprovalRequested(Base):
    type: Literal["approval.requested"]
    approval_id: str
    risk: Literal["low", "high"]

class RunFinished(Base):
    type: Literal["run.finished"]
    status: Literal["succeeded", "failed", "cancelled"]

Event = Annotated[Union[RunStarted, StepStarted, LlmDelta, ToolCalled, ApprovalRequested, RunFinished],
                  Field(discriminator="type")]
adapter = TypeAdapter(Event)
KNOWN = {"run.started", "step.started", "llm.delta", "tool.called", "approval.requested", "run.finished"}

WIRE = [
    {"run_id": "r1", "seq": 1, "type": "run.started", "task": "退掉订单 42"},
    {"run_id": "r1", "seq": 2, "type": "step.started", "step_id": "s1", "name": "思考"},
    {"run_id": "r1", "seq": 3, "type": "llm.delta", "step_id": "s1", "text": "先查"},
    {"run_id": "r1", "seq": 4, "type": "llm.delta", "step_id": "s1", "text": "订单"},
    {"run_id": "r1", "seq": 5, "type": "step.usage", "step_id": "s1", "tokens": 88},   # 新版服务端加的类型
    {"run_id": "r1", "seq": 7, "type": "tool.called", "step_id": "s2", "tool": "refund", "args": {"id": 42}},
    {"run_id": "r1", "seq": 8, "type": "approval.requested", "step_id": "s2", "approval_id": "a1", "risk": "urgent"},
    {"run_id": "r1", "seq": 9, "type": "run.finished", "status": "succeeded"},
]

last_seq, text = 0, ""
for raw in map(json.dumps, WIRE):                      # 模拟从 SSE 的 data 里拿到的字符串
    msg = json.loads(raw)
    if msg["seq"] != last_seq + 1:
        print(f"⚠ 序号跳跃 {last_seq} -> {msg['seq']}，需要按 Last-Event-ID 补发")
    last_seq = msg["seq"]
    if msg["type"] not in KNOWN:                       # 向前兼容：老前端遇到新类型跳过，不崩
        print(f"seq={msg['seq']} 跳过未知类型 {msg['type']}")
        continue
    try:
        ev = adapter.validate_json(raw)
    except ValidationError as e:
        err = e.errors()[0]
        print(f"seq={msg['seq']} 校验失败 {err['loc']} {err['type']}")
        continue
    if isinstance(ev, LlmDelta):
        text += ev.text
    print(f"seq={ev.seq} {type(ev).__name__} ok")
print("拼好的文本:", text)
print("JSON Schema 里的类型:", sorted(adapter.json_schema()["discriminator"]["mapping"]))
