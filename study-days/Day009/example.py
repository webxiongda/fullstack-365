# 第 9 天：魔术方法与鸭子类型
from collections.abc import Callable, Iterator
from functools import total_ordering


@total_ordering  # 只写 __eq__ 和 __lt__，自动补齐 <= > >=
class Tokens:
    """token 用量：支持 + 比较 和 打印"""

    def __init__(self, n: int) -> None:
        self.n = n

    def __repr__(self) -> str:  # 给开发者看（调试、列表里显示）
        return f"Tokens({self.n})"

    def __str__(self) -> str:  # 给用户看（print / f-string）
        return f"{self.n} tokens"

    def __add__(self, other: object) -> "Tokens":
        if not isinstance(other, Tokens):
            return NotImplemented  # 告诉 Python：我不会处理，别报错，试试对方
        return Tokens(self.n + other.n)

    def __eq__(self, other: object) -> bool:
        return isinstance(other, Tokens) and self.n == other.n

    def __lt__(self, other: "Tokens") -> bool:
        return self.n < other.n

    def __hash__(self) -> int:  # 重写 __eq__ 后要自己给 __hash__，否则不能放进 set
        return hash(self.n)


class ToolRegistry:
    """像 dict 一样用的工具注册表：len、in、[]、for 都支持"""

    def __init__(self) -> None:
        self._tools: dict[str, Callable[[str], str]] = {}

    def __setitem__(self, name: str, fn: Callable[[str], str]) -> None:
        self._tools[name] = fn

    def __getitem__(self, name: str) -> Callable[[str], str]:
        return self._tools[name]

    def __len__(self) -> int:
        return len(self._tools)

    def __contains__(self, name: str) -> bool:
        return name in self._tools

    def __iter__(self) -> Iterator[str]:
        return iter(sorted(self._tools))

    def __call__(self, name: str, arg: str) -> str:  # 实例可以像函数一样调用
        return self[name](arg)


a, b = Tokens(120), Tokens(80)
print(a + b, repr(a + b), [a, b])
print(a > b, a == Tokens(120), sorted([a, b]), len({a, Tokens(120)}))
try:
    a + 5
except TypeError as e:
    print("TypeError:", e)

reg = ToolRegistry()
reg["upper"] = str.upper
reg["echo"] = lambda s: s
print(len(reg), "upper" in reg, list(reg), reg("upper", "hi"))
print(bool(ToolRegistry()))  # 没写 __bool__ 时看 __len__，为 0 就是假


# 鸭子类型：不看类型，只看有没有这个方法
class FakeFile:
    def __len__(self) -> int:
        return 42


print(len(FakeFile()), len("abc"), len([1, 2]))
