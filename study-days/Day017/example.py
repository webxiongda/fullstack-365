"""Pydantic v2：在边界上校验 + 序列化（对照 zod 的 parse / safeParse）。"""
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator, model_validator


class ToolSpec(BaseModel):
    name: str = Field(min_length=1, pattern=r"^[a-z_]+$")
    timeout_s: float = Field(default=10.0, gt=0, le=60)


class AgentConfig(BaseModel):
    model_config = ConfigDict(extra="forbid")  # 多传字段直接报错，对照 zod 的 .strict()

    name: str
    model: Literal["deepseek-chat", "qwen-max"] = "deepseek-chat"
    max_steps: int = Field(default=10, ge=1, le=50)
    budget_usd: float = Field(default=1.0, gt=0, alias="budgetUsd")  # 前端传驼峰
    tools: list[ToolSpec] = []

    @field_validator("name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("名字不能为空")
        return v

    @model_validator(mode="after")
    def check_tools(self) -> "AgentConfig":
        names = [t.name for t in self.tools]
        if len(names) != len(set(names)):
            raise ValueError("工具名重复")
        return self


# 1. 合法输入：字符串 "8" 会被宽松转换成 int（lax 模式）
cfg = AgentConfig.model_validate(
    {"name": "  coder ", "max_steps": "8", "budgetUsd": 0.5, "tools": [{"name": "search"}]}
)
print(repr(cfg.name), cfg.max_steps, type(cfg.max_steps).__name__)
print(cfg.model_dump())
print(cfg.model_dump_json(by_alias=True, exclude_defaults=True))

# 2. 非法输入：一次性收集所有错误，每个错误带字段路径
try:
    AgentConfig.model_validate(
        {"name": "x", "model": "gpt-9", "max_steps": 100, "tools": [{"name": "Bad Name", "timeout_s": 0}], "foo": 1}
    )
except ValidationError as e:
    print(e.error_count(), "个错误")
    for err in e.errors():
        print(" ", ".".join(str(p) for p in err["loc"]), "|", err["type"])

# 3. model_validator：跨字段规则
try:
    AgentConfig(name="a", budgetUsd=1, tools=[ToolSpec(name="s"), ToolSpec(name="s")])
except ValidationError as e:
    print(e.errors()[0]["msg"])


# 4. strict 模式：不做类型转换（对照 zod 默认就是 strict）
class StrictStep(BaseModel):
    model_config = ConfigDict(strict=True)
    index: int


try:
    StrictStep(index="1")  # type: ignore[arg-type]
except ValidationError as e:
    print(e.errors()[0]["type"])

# 5. 自动生成 JSON Schema：后面做工具调用直接用
schema = ToolSpec.model_json_schema()
print(schema["required"], schema["properties"]["timeout_s"])
