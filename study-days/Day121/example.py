# 工具参数校验与错误回传：Pydantic 校验模型给的 arguments，失败时生成"模型看得懂、能照着改"的错误信息
import json
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, ValidationError

class CreateTicketArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")  # 模型编出来的多余参数直接拒绝，不悄悄忽略
    title: str = Field(min_length=4, max_length=50)
    priority: Literal["low", "medium", "high"] = "medium"
    assignee_id: int = Field(gt=0)

def to_model_message(e: ValidationError) -> str:
    """把 Pydantic 的错误压成几行：哪个字段、错在哪、收到了什么，不把堆栈丢给模型"""
    lines = []
    for err in e.errors(include_url=False):
        field = ".".join(str(x) for x in err["loc"]) or "(整体)"
        got = json.dumps(err.get("input"), ensure_ascii=False)[:40]
        lines.append(f"- {field}: {err['msg']}（收到 {got}）")
    return "参数校验失败，请修正后重新调用 create_ticket：\n" + "\n".join(lines)

def call_tool(raw_arguments: str) -> dict:
    """返回给 Agent Loop 的统一结构：ok + content；content 会作为 tool 消息回填给模型"""
    try:
        args = CreateTicketArgs.model_validate_json(raw_arguments)  # JSON 解析 + 校验一步完成
    except ValidationError as e:
        return {"ok": False, "content": to_model_message(e)}
    return {"ok": True, "content": f"已创建工单《{args.title}》 priority={args.priority} assignee={args.assignee_id}"}

cases = [
    '{"title": "退款接口 500", "assignee_id": 7}',
    '{"title": "退款接口 500", "assignee_id": "7"}',                       # 数字写成字符串：宽松模式自动转换
    '{"title": "坏了", "priority": "urgent", "assignee_id": 0}',          # 三处错误一次性全部返回
    '{"title": "退款接口 500", "assignee_id": 7, "notify_ceo": true}',     # 编造的参数
    '{"title": "退款接口 500", "assignee_id": 7',                         # JSON 被截断
]
for raw in cases:
    r = call_tool(raw)
    print(("✓ " if r["ok"] else "✗ ") + r["content"])

# 严格模式：不做 "7" -> 7 的转换。对模型来说宽松模式更友好，对外部 API 入参才考虑严格模式
try:
    CreateTicketArgs.model_validate_json('{"title": "退款接口 500", "assignee_id": "7"}', strict=True)
except ValidationError as e:
    print("strict:", e.errors(include_url=False)[0]["msg"])
