# 第 4 天：函数——默认参数陷阱、*args / **kwargs、作用域
from collections.abc import Callable


# 1. 默认参数陷阱：默认值在 def 执行时只算一次，所有调用共用同一个 list
def add_step_bad(step: str, history: list[str] = []) -> list[str]:
    history.append(step)
    return history


print(add_step_bad("plan"), add_step_bad("act"))


# 正确写法：用 None 做哨兵，函数里再新建
def add_step(step: str, history: list[str] | None = None) -> list[str]:
    if history is None:
        history = []
    history.append(step)
    return history


print(add_step("plan"), add_step("act"))


# 2. *args 收集多余的位置参数（tuple），**kwargs 收集多余的关键字参数（dict）
def call_tool(name: str, *args: int, **kwargs: str) -> str:
    return f"{name} args={args} kwargs={kwargs}"


print(call_tool("add", 1, 2, mode="fast"))

# 调用时 * 和 ** 反过来是"展开"，类似 JS 的 ...
nums = [3, 4]
opts = {"mode": "safe"}
print(call_tool("add", *nums, **opts))


# 3. / 之前只能按位置传，* 之后只能按关键字传
def run_agent(task: str, /, *, max_steps: int = 5, dry_run: bool = False) -> str:
    return f"{task}: max_steps={max_steps}, dry_run={dry_run}"


print(run_agent("写周报", max_steps=3))
try:
    run_agent("写周报", 3)  # 第二个参数只能写 max_steps=3
except TypeError as e:
    print("TypeError:", e)

# 4. 作用域 LEGB：Local -> Enclosing -> Global -> Built-in
total = 0


def bump_bad() -> None:
    try:
        total += 1  # 函数里有赋值，total 就被当成局部变量
    except UnboundLocalError as e:
        print("UnboundLocalError:", e)


bump_bad()


def make_counter() -> Callable[[], int]:
    count = 0

    def inc() -> int:
        nonlocal count  # 改外层函数的变量要声明 nonlocal
        count += 1
        return count

    return inc


counter = make_counter()
print(counter(), counter(), counter())

# 5. 函数是一等公民：可以当参数、放进 dict
handlers = {"double": lambda x: x * 2, "square": lambda x: x**2}
print({name: fn(5) for name, fn in handlers.items()})
