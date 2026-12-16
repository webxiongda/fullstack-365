"""泛型（3.12 新语法）、Protocol 结构化类型、TypedDict。"""
from typing import NotRequired, Protocol, TypedDict, runtime_checkable


# 1. 泛型函数：def f[T]，对照 TS 的 function first<T>(xs: T[]): T
def first[T](items: list[T], default: T) -> T:
    return items[0] if items else default


print(first([3, 1, 2], 0), first([], "空"))


# 2. 泛型类：一个只能放同一种东西的结果容器
class Result[T]:
    def __init__(self, value: T | None = None, error: str = "") -> None:
        self.value = value
        self.error = error

    def unwrap_or(self, fallback: T) -> T:
        return self.value if self.value is not None else fallback


ok: Result[int] = Result(42)
bad: Result[int] = Result(error="timeout")
print(ok.unwrap_or(0), bad.unwrap_or(-1), repr(bad.error))

# 3. type 别名（3.12）：对照 TS 的 type Json = ...
type Json = dict[str, "Json"] | list["Json"] | str | int | float | bool | None


# 4. Protocol：只看"长得像不像"，不需要继承（对照 TS interface）
@runtime_checkable
class Tool(Protocol):
    name: str

    def run(self, query: str) -> str: ...


class SearchTool:  # 没有继承 Tool
    name = "search"

    def run(self, query: str) -> str:
        return f"搜索结果：{query}"


class Calculator:
    name = "calc"

    def run(self, query: str) -> str:
        return str(sum(int(x) for x in query.split("+")))


def call_tool(tool: Tool, query: str) -> str:
    return f"[{tool.name}] {tool.run(query)}"


for t in (SearchTool(), Calculator()):
    print(call_tool(t, "1+2"))
print(isinstance(Calculator(), Tool), isinstance("str", Tool))


# 5. TypedDict：给 dict 定结构，运行时仍是普通 dict（对照 TS 的 type Msg = {...}）
class Message(TypedDict):
    role: str
    content: str
    name: NotRequired[str]  # 可选键，对照 TS 的 name?: string


msg: Message = {"role": "user", "content": "你好"}
print(type(msg).__name__, msg)
print(sorted(Message.__required_keys__), sorted(Message.__optional_keys__))
payload: Json = {"messages": [{"role": msg["role"], "content": msg["content"]}], "stream": True}
print(payload)
