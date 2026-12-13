# JSON Schema 校验模型输出 + 检查 Schema 是否满足 OpenAI Structured Output 的 strict 要求
import json

from jsonschema import Draft202012Validator

# 让模型把需求拆成任务计划时要求的输出格式
PLAN_SCHEMA = {
    "type": "object",
    "properties": {
        "title": {"type": "string", "maxLength": 20},
        "priority": {"type": "string", "enum": ["low", "medium", "high"]},
        "steps": {"type": "array", "items": {"type": "string"}, "minItems": 1},
        "owner": {"type": ["string", "null"]},  # strict 模式下"可选"要写成"可以为 null"
    },
    "required": ["title", "priority", "steps", "owner"],
    "additionalProperties": False,
}


def strict_problems(schema: dict, path: str = "$") -> list[str]:
    # strict 模式的两条硬规则：每个 object 都要关掉额外字段、所有字段都必须出现在 required 里
    probs = []
    if schema.get("type") == "object":
        if schema.get("additionalProperties") is not False:
            probs.append(f"{path} 没写 additionalProperties: false")
        missing = sorted(set(schema.get("properties", {})) - set(schema.get("required", [])))
        if missing:
            probs.append(f"{path} 有字段不在 required 里: {missing}")
        for k, sub in schema.get("properties", {}).items():
            probs += strict_problems(sub, f"{path}.{k}")
    if schema.get("type") == "array":
        probs += strict_problems(schema["items"], f"{path}[]")
    return probs


Draft202012Validator.check_schema(PLAN_SCHEMA)  # Schema 本身写错会直接抛异常
print("PLAN_SCHEMA strict 检查:", strict_problems(PLAN_SCHEMA) or "通过")
loose = {"type": "object", "properties": {"a": {"type": "string"}, "b": {"type": "integer"}}, "required": ["a"]}
print("loose strict 检查:", strict_problems(loose))

validator = Draft202012Validator(PLAN_SCHEMA)
replies = {
    "合格": '{"title": "接入 Redis", "priority": "high", "steps": ["加依赖", "写缓存"], "owner": null}',
    "多字段+枚举错": '{"title": "接入 Redis", "priority": "urgent", "steps": ["加依赖"], "owner": null, "eta": 3}',
    "缺字段+空数组+超长": '{"title": "一个超级超级超级超级超级超级超级超级长的标题", "priority": "low", "steps": []}',
    "不是 JSON": '好的，计划如下：1. 加依赖',
}
for name, text in replies.items():
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        print(f"[{name}] JSON 解析失败: 第 {e.colno} 列")
        continue
    errors = sorted(validator.iter_errors(data), key=lambda e: (list(e.path), e.validator))
    if not errors:
        print(f"[{name}] 通过 -> steps={data['steps']}")
    for e in errors:  # path 指出哪个字段，validator 指出违反了哪条规则
        loc = "$" + "".join(f".{p}" for p in e.path)
        print(f"[{name}] 位置 {loc} 规则 {e.validator}: {e.message}")
