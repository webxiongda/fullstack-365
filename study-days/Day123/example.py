# Pydantic 生成 JSON Schema 给模型 + 校验失败把错误回传给模型重试
import json
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError


class Triage(BaseModel):
    """工单分诊结果"""
    model_config = ConfigDict(extra="forbid")  # 生成 additionalProperties: false，strict 模式要求
    label: Literal["bug", "feature", "question"]
    priority: int = Field(ge=1, le=5, description="1 最低，5 最高")
    summary: str = Field(max_length=30)


schema = Triage.model_json_schema()
print("生成的 Schema:", json.dumps(schema, ensure_ascii=False))
tool = {"type": "function", "function": {"name": "submit_triage", "description": schema["description"],
                                         "parameters": schema, "strict": True}}
print("tool 参数里的必填字段:", tool["function"]["parameters"]["required"])

# 假模型：前两次输出有问题，看到错误反馈后第三次改对
SCRIPT = iter([
    '```json\n{"label": "bug", "priority": 3, "summary": "登录 500"}\n```',
    '{"label": "Bug", "priority": 9, "summary": "登录报 500", "confidence": 0.9}',
    '{"label": "bug", "priority": 4, "summary": "登录接口报 500"}',
])


def fake_llm(messages: list[dict]) -> str:
    return next(SCRIPT)


def feedback(e: ValidationError) -> str:
    # 只把字段路径、错误类型和简短说明交回去，模型据此修正
    return "; ".join(f"{'.'.join(map(str, x['loc'])) or '(root)'}: {x['type']}" for x in e.errors())


def triage(ticket: str, max_attempts: int = 3) -> Triage | None:
    messages = [{"role": "system", "content": "只输出符合 Schema 的 JSON"}, {"role": "user", "content": ticket}]
    for attempt in range(1, max_attempts + 1):
        reply = fake_llm(messages)
        try:
            result = Triage.model_validate_json(reply)  # 解析 + 校验一步完成
            print(f"第 {attempt} 次: 通过 -> {result.model_dump()}")
            return result
        except ValidationError as e:
            fb = feedback(e)
            print(f"第 {attempt} 次: 失败 {e.error_count()} 处 -> {fb}")
            messages += [{"role": "assistant", "content": reply},
                         {"role": "user", "content": f"上次输出不合法：{fb}。请只输出修正后的 JSON。"}]
    return None  # 超过次数：记录日志并走兜底，不要无限重试


result = triage("登录接口一直报 500")
print("最终 priority:", result.priority if result else "失败")
