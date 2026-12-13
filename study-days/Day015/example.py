"""Type Hints 只给工具看：运行时不检查，mypy / pyright 才会报错。"""
from collections.abc import Callable
from typing import get_type_hints


def add(a: int, b: int) -> int:
    return a + b


# 运行时不拦截：传字符串照样执行（mypy 会在这一行报 arg-type 错误）
print(add(1, 2))
print(add("1", "2"))  # type: ignore[arg-type]

# 注解存在函数对象上，框架（FastAPI / Pydantic）就是读这里
print(add.__annotations__)
print(get_type_hints(add))


# X | None 必须先收窄，才能当 X 用（对照 TS 的 string | undefined）
def find_agent(agents: dict[str, int], name: str) -> int | None:
    return agents.get(name)


def max_steps_of(agents: dict[str, int], name: str) -> int:
    steps = find_agent(agents, name)
    if steps is None:  # 收窄：这个分支之后 steps 的类型是 int
        return 0
    return steps * 2


agents = {"planner": 5, "coder": 10}
print(max_steps_of(agents, "coder"), max_steps_of(agents, "nobody"))


# 变量注解也不会在运行时生效
retries: int = "3"  # type: ignore[assignment]
print(type(retries).__name__)


# 集合与可调用对象的写法（3.9+ 直接用内置 list / dict）
Handler = Callable[[str], str]


def apply_all(handlers: list[Handler], text: str) -> list[str]:
    return [h(text) for h in handlers]


print(apply_all([str.upper, str.title], "yoke agent"))
