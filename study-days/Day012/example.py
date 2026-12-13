# 第 12 天：上下文管理器 with 与异常体系
import asyncio
from collections.abc import Iterator
from contextlib import contextmanager, suppress


# 1. 自定义异常体系：业务异常都继承一个根，调用方可以按层级捕获
class YokeError(Exception): ...  # YokeAgent 所有业务异常的基类


class ToolError(YokeError): ...


class BudgetExceeded(YokeError): ...


# 2. try / except / else / finally 的执行顺序
for b in (3, 0):
    try:
        result = 6 // b
    except ZeroDivisionError:
        print("  except：除数为 0")
    else:
        print("  else：没出错才执行，结果", result)
    finally:
        print("  finally：无论如何都执行")


# 3. raise ... from：把底层异常包成业务异常，保留原始原因（类似 JS 的 new Error(msg, { cause })）
def call_tool(name: str) -> str:
    try:
        return {"search": "ok"}[name]
    except KeyError as e:
        raise ToolError(f"工具 {name} 未注册") from e


try:
    call_tool("shell")
except YokeError as e:  # 捕获基类，子类都能接住
    print(type(e).__name__, "|", e, "| 原因：", repr(e.__cause__))


# 4. 类写法的上下文管理器：__enter__ 进入，__exit__ 一定会执行
class Sandbox:
    def __init__(self, name: str) -> None:
        self.name = name

    def __enter__(self) -> "Sandbox":
        print(f"  创建沙箱 {self.name}")
        return self  # 返回值就是 as 后面的变量

    def __exit__(self, exc_type: type[BaseException] | None, *_: object) -> bool:
        print(f"  销毁沙箱 {self.name}，异常：{exc_type.__name__ if exc_type else None}")
        return exc_type is BudgetExceeded  # 返回 True 表示"异常我处理了，别往外抛"


with Sandbox("a") as box:
    print("  在沙箱里运行", box.name)
with Sandbox("b"):
    raise BudgetExceeded("超出预算")  # 被 __exit__ 吞掉
print("BudgetExceeded 被吞掉，程序继续")


# 5. 生成器写法：yield 之前是 enter，之后（放 finally 里）是 exit
@contextmanager
def run_scope(run_id: str) -> Iterator[list[str]]:
    logs: list[str] = [f"open {run_id}"]
    try:
        yield logs
    finally:
        logs.append(f"close {run_id}")
        print("  run_scope 日志：", logs)


with suppress(ToolError), run_scope("r1") as logs:  # suppress：指定的异常直接忽略
    logs.append("step 1")
    call_tool("shell")
# 6. except Exception 接不住 Ctrl+C 和协程取消，这是故意的设计
print("KeyboardInterrupt 是 Exception 子类吗？", issubclass(KeyboardInterrupt, Exception))
print("CancelledError 是 Exception 子类吗？", issubclass(asyncio.CancelledError, Exception))
