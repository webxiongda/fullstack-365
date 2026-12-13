"""M3：Agent 配置 Schema（Pydantic）+ 参数化测试（pytest），直接 python 运行。"""
import contextlib
import io
import sys
from typing import Any, Literal

import pytest
from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator

ModelName = Literal["deepseek-chat", "qwen-max", "glm-4"]


class ToolRef(BaseModel):
    name: str = Field(pattern=r"^[a-z][a-z0-9_]{0,31}$")
    level: Literal["read", "write", "danger"] = "read"


class AgentConfig(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)  # 配置加载后不可改

    name: str = Field(min_length=1, max_length=40)
    model: ModelName
    max_steps: int = Field(default=10, ge=1, le=50)
    budget_usd: float = Field(default=1.0, gt=0, le=20)
    tools: tuple[ToolRef, ...] = ()

    @model_validator(mode="after")
    def danger_limits_steps(self) -> "AgentConfig":
        # 业务规则：带危险工具的 Agent，最大步数不能超过 20
        if any(t.level == "danger" for t in self.tools) and self.max_steps > 20:
            raise ValueError("带 danger 工具时 max_steps 不能超过 20")
        return self


def explain(data: dict[str, Any]) -> str:
    """把校验结果变成一行人能看懂的话：ok 或 字段路径 + 原因。"""
    try:
        cfg = AgentConfig.model_validate(data)
        return f"ok {cfg.name} steps={cfg.max_steps}"
    except ValidationError as e:
        return "; ".join(f"{'.'.join(map(str, x['loc'])) or '<root>'}: {x['type']}" for x in e.errors())


BASE = {"name": "coder", "model": "deepseek-chat"}
CASES = [
    ({**BASE}, "ok coder steps=10"),
    ({**BASE, "max_steps": "30", "tools": [{"name": "search"}]}, "ok coder steps=30"),
    ({**BASE, "max_steps": 0}, "max_steps: greater_than_equal"),
    ({**BASE, "budget_usd": -1}, "budget_usd: greater_than"),
    ({**BASE, "model": "gpt-x"}, "model: literal_error"),
    ({**BASE, "tools": [{"name": "Rm-Rf"}]}, "tools.0.name: string_pattern_mismatch"),
    ({**BASE, "temperature": 0.7}, "temperature: extra_forbidden"),
    ({**BASE, "max_steps": 30, "tools": [{"name": "shell", "level": "danger"}]}, "<root>: value_error"),
]


@pytest.mark.parametrize(("data", "expected"), CASES)
def test_agent_config(data: dict[str, Any], expected: str) -> None:
    assert explain(data) == expected


def test_frozen() -> None:
    cfg = AgentConfig.model_validate(BASE)
    with pytest.raises(ValidationError):
        cfg.max_steps = 99  # type: ignore[misc]


if __name__ == "__main__":
    for data, _ in CASES:
        print(explain(data))
    with contextlib.redirect_stdout(io.StringIO()) as buf:
        code = pytest.main([__file__, "-q", "-p", "no:cacheprovider"])
    print("pytest:", buf.getvalue().strip().splitlines()[-1].split(" in ")[0])
    sys.exit(int(code))
