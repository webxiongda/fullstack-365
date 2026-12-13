# M18 最小闭环：@tool 生成 Schema → 参数校验 → 权限分级（danger 暂停等确认）→ 超时 → 结果截断，每条验收标准都有测试
import asyncio
import inspect
from dataclasses import dataclass
from typing import Annotated, Any, Callable, Literal, get_type_hints
from pydantic import BaseModel, ConfigDict, Field, ValidationError, create_model

@dataclass
class Tool:
    level: Literal["read", "write", "danger"]
    timeout: float
    args: type[BaseModel]
    fn: Callable

Status = Literal["ok", "error", "timeout", "need_approval"]  # Runner 按状态决定继续 / 暂停，content 回填给模型

class Registry:
    def __init__(self, max_chars: int = 200):
        self.tools: dict[str, Tool] = {}
        self.max_chars, self.audit = max_chars, []
    def tool(self, level: Literal["read", "write", "danger"] = "read", timeout: float = 5.0):
        def deco(fn: Callable) -> Callable:
            hints = get_type_hints(fn, include_extras=True)
            fields: dict[str, Any] = {p.name: (hints[p.name], ... if p.default is p.empty else p.default)
                                      for p in inspect.signature(fn).parameters.values()}
            model = create_model(fn.__name__, __config__=ConfigDict(extra="forbid"), **fields)
            self.tools[fn.__name__] = Tool(level, timeout, model, fn)
            return fn
        return deco
    def schemas(self) -> list[dict]:
        return [{"type": "function", "function": {"name": t.fn.__name__, "description": inspect.getdoc(t.fn),
                 "parameters": t.args.model_json_schema()}} for t in self.tools.values()]
    async def call(self, name: str, raw_args: str, approved: bool = False) -> tuple[Status, str]:
        t = self.tools.get(name)
        if t is None:
            return ("error", f"不存在工具 {name}，可用：{sorted(self.tools)}")
        try:
            args = t.args.model_validate_json(raw_args)
        except ValidationError as e:
            return ("error", "; ".join(f"{'.'.join(map(str, x['loc']))}: {x['msg']}" for x in e.errors()))
        if t.level == "danger" and not approved:  # Runner 收到这个状态就把 run 置为 waiting_approval
            return ("need_approval", f"{name} 是危险操作，已暂停等待人工确认")
        if t.level != "read":
            self.audit.append(f"{name} {raw_args}")
        try:
            out = str(await asyncio.wait_for(t.fn(**args.model_dump()), timeout=t.timeout))
        except TimeoutError:
            return ("timeout", f"{name} 超过 {t.timeout}s 未返回，已取消，请缩小范围或换个工具")
        if len(out) > self.max_chars:
            out = out[: self.max_chars] + f"...[截断，原长 {len(out)} 字符]"
        return ("ok", out)

reg = Registry()

@reg.tool()
async def search_kb(query: Annotated[str, Field(description="关键词")], top_k: Annotated[int, Field(ge=1, le=10)] = 3) -> str:
    """检索知识库"""
    return " | ".join(f"{query}-{i}" for i in range(top_k)) if query != "全部" else "x" * 1000
@reg.tool(timeout=0.05)
async def export_report(month: str) -> str:
    """导出月报"""
    await asyncio.sleep(10)
    return "不会返回"
@reg.tool(level="danger")
async def delete_kb(kb_id: str) -> str:
    """删除知识库，不可恢复"""
    return f"已删除 {kb_id}"
async def main() -> None:
    p = reg.schemas()[0]["function"]["parameters"]
    assert p["required"] == ["query"] and p["properties"]["top_k"]["maximum"] == 10; print("PASS 自动生成 Schema")
    status, msg = await reg.call("export_report", '{"month": "11"}')
    assert status == "timeout"; print("PASS 超时回传:", msg)
    status, msg = await reg.call("delete_kb", '{"kb_id": "kb1"}')
    assert status == "need_approval" and reg.audit == []; print("PASS 危险工具暂停:", msg)
    status, msg = await reg.call("delete_kb", '{"kb_id": "kb1"}', approved=True)
    assert msg == "已删除 kb1" and reg.audit == ['delete_kb {"kb_id": "kb1"}']; print("PASS 确认后执行并审计")
    status, msg = await reg.call("search_kb", '{"query": "全部"}')
    assert msg.endswith("[截断，原长 1000 字符]"); print("PASS 超长截断:", msg[-20:])
    print("参数错误:", await reg.call("search_kb", '{"query": "退款", "top_k": 50}'))
asyncio.run(main())
