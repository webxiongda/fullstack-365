# 第 11 天：闭包与装饰器
import functools
from collections.abc import Callable
from typing import Any

# 1. 闭包的经典坑：循环里的 lambda 记住的是变量，不是当时的值
late = [lambda: i for i in range(3)]
bound = [lambda i=i: i for i in range(3)]  # 用默认参数把当时的值"拍个快照"
print([f() for f in late], [f() for f in bound])

# 2. 装饰器 = 接收函数、返回新函数的高阶函数；@tool 等价于 fn = tool(fn)
TOOLS: dict[str, Callable[..., Any]] = {}


def tool(fn: Callable[..., Any]) -> Callable[..., Any]:
    TOOLS[fn.__name__] = fn  # 注册后原样返回，不包装
    return fn


# 3. 带参数的装饰器 = 三层：参数 -> 装饰器 -> 包装函数
def retry(times: int) -> Callable[[Callable[..., Any]], Callable[..., Any]]:
    def decorator(fn: Callable[..., Any]) -> Callable[..., Any]:
        @functools.wraps(fn)  # 保留原函数的 __name__ / __doc__
        def wrapper(*args: Any, **kwargs: Any) -> Any:
            for attempt in range(1, times + 1):
                try:
                    return fn(*args, **kwargs)
                except ConnectionError as e:
                    print(f"  第 {attempt} 次失败：{e}")
            raise RuntimeError(f"{fn.__name__} 重试 {times} 次仍失败")

        return wrapper

    return decorator


def log_call(fn: Callable[..., Any]) -> Callable[..., Any]:
    @functools.wraps(fn)
    def wrapper(*args: Any, **kwargs: Any) -> Any:
        print(f"→ 调用 {fn.__name__}，参数 {args}")
        return fn(*args, **kwargs)

    return wrapper


calls = {"n": 0}  # 用来模拟"前两次网络失败，第三次成功"


@tool  # 最外层：最后装饰，拿到的是已经包了 retry 和 log 的函数
@log_call
@retry(times=3)  # 最里层：最先装饰
def web_search(query: str) -> str:
    """搜索网页"""
    calls["n"] += 1
    if calls["n"] < 3:
        raise ConnectionError("网络抖动")
    return f"关于 {query} 的 5 条结果"


print(web_search("uv 是什么"))
print(list(TOOLS), web_search.__name__, web_search.__doc__)


@retry(times=2)
def always_fail() -> None:
    raise ConnectionError("服务挂了")


try:
    always_fail()
except RuntimeError as e:
    print("RuntimeError:", e)
