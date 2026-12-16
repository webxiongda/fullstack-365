# 第 10 天：迭代器与生成器 yield
from collections.abc import Generator, Iterator
from itertools import islice


# 1. 手写迭代器协议：__iter__ 返回自己，__next__ 取下一个，没了就抛 StopIteration
class Countdown:
    def __init__(self, start: int) -> None:
        self.current = start

    def __iter__(self) -> "Countdown":
        return self

    def __next__(self) -> int:
        if self.current <= 0:
            raise StopIteration
        self.current -= 1
        return self.current + 1


print(list(Countdown(3)))


# 2. 生成器函数：带 yield 的函数，调用时不执行，返回一个生成器对象
def run_events(task: str, steps: int) -> Iterator[str]:
    print("  [生成器开始执行]")
    yield f"start {task}"
    for i in range(1, steps + 1):
        yield f"step {i}"
    yield "end"
    print("  [生成器执行完毕]")


gen = run_events("写周报", 2)
print("调用后还没执行，类型：", type(gen).__name__)
print(next(gen))  # 执行到第一个 yield 暂停
print(next(gen))
for event in gen:  # for 会自动处理 StopIteration
    print(event)

# 3. 生成器只能遍历一次，第二次是空的
print("第二次遍历：", list(gen))


# 4. 惰性：无限序列也没问题，要多少取多少
def ids() -> Iterator[int]:
    n = 0
    while True:
        n += 1
        yield n


print(list(islice(ids(), 5)))


# 5. yield from：把另一个可迭代对象的元素逐个转交出去
def all_events() -> Iterator[str]:
    yield from ["queued"]
    yield from run_events("查资料", 1)


print([e for e in all_events()])

# 6. 生成器表达式：圆括号，不会一次生成整个列表
squares = (n * n for n in range(10))
print(type(squares).__name__, sum(x for x in squares if x % 2 == 0))

# 7. send：给暂停的生成器传值，yield 表达式的结果就是传进来的值
def accumulator() -> Generator[int, int, None]:
    total = 0
    while True:
        value = yield total
        total += value


acc = accumulator()
next(acc)  # 先启动到第一个 yield
print(acc.send(10), acc.send(5))
