# Tool Registry：@registry.tool 装饰器注册工具，从类型注解 + docstring 自动生成 OpenAI tools 的 JSON Schema
import inspect
import json
from typing import Annotated, Callable, Literal, get_type_hints
from pydantic import BaseModel, Field, create_model

class ToolSpec(BaseModel):
    name: str
    description: str
    level: Literal["read", "write", "danger"]
    args_model: type[BaseModel]
    fn: Callable

class ToolRegistry:
    def __init__(self):
        self._tools: dict[str, ToolSpec] = {}
    def tool(self, level: Literal["read", "write", "danger"] = "read", name: str | None = None):
        def deco(fn: Callable) -> Callable:
            tool_name = name or fn.__name__
            if tool_name in self._tools:  # 重名直接报错，避免后注册的悄悄覆盖前面的
                raise ValueError(f"工具重名：{tool_name}")
            hints = get_type_hints(fn, include_extras=True)  # include_extras 才能保留 Annotated 里的描述
            fields = {p.name: (hints[p.name], ... if p.default is p.empty else p.default)
                      for p in inspect.signature(fn).parameters.values()}
            model = create_model(f"{tool_name}_args", **fields)  # 参数模型：既生成 Schema，又负责校验
            doc = inspect.getdoc(fn) or ""
            self._tools[tool_name] = ToolSpec(name=tool_name, description=doc, level=level, args_model=model, fn=fn)
            return fn  # 原函数不变，照样能直接调用和单测
        return deco
    def openai_tools(self) -> list[dict]:
        out = []
        for t in self._tools.values():
            schema = t.args_model.model_json_schema()
            schema.pop("title", None)
            for prop in schema.get("properties", {}).values():
                prop.pop("title", None)  # title 对模型没用，删掉省 token
            out.append({"type": "function", "function": {"name": t.name, "description": t.description, "parameters": schema}})
        return out
    def get(self, name: str) -> ToolSpec | None:
        return self._tools.get(name)

registry = ToolRegistry()

@registry.tool()
def search_docs(query: Annotated[str, Field(description="检索关键词")],
                top_k: Annotated[int, Field(ge=1, le=20, description="返回条数")] = 5) -> list[str]:
    """在租户知识库里检索文档片段"""
    return [f"{query} 片段 {i}" for i in range(top_k)]

@registry.tool(level="danger")
def delete_agent(agent_id: str, reason: Literal["废弃", "误建", "合规"]) -> str:
    """删除一个 Agent 及其全部运行记录，不可恢复"""
    return f"已删除 {agent_id}"

for spec in registry.openai_tools():  # 这就是发给模型的 tools 参数
    print(json.dumps(spec["function"], ensure_ascii=False))
print("等级:", {n: registry.get(n).level for n in ["search_docs", "delete_agent"]})
print("原函数还能直接调:", search_docs("退款", top_k=2))
try:
    @registry.tool(name="search_docs")
    def another(q: str) -> str:
        """重复注册"""
        return q
except ValueError as e:
    print(e)
