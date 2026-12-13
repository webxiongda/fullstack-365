# 闭卷自测：Python 基础与数据模型里最容易答错的 3 个点，先自己写下答案再运行对照
from dataclasses import dataclass


def check(no: int, question: str, actual: object, why: str) -> None:
    print(f"Q{no} {question}")
    print(f"   实际: {actual}")
    print(f"   原因: {why}")


# 1. 可变默认参数：默认值在 def 执行时只求值一次，所有调用共用同一个 list
def add_tag(tag: str, tags: list[str] = []) -> list[str]:
    tags.append(tag)
    return tags


add_tag("a")
check(1, 'add_tag("a"); add_tag("b") 第二次返回什么？', add_tag("b"),
      "默认值存在 add_tag.__defaults__ 里，被两次调用共享；改成 tags: list[str] | None = None")


# 2. 闭包晚绑定：lambda 记住的是变量 i，不是当时的值，调用时循环早已结束
funcs = [lambda: i for i in range(3)]
fixed = [lambda i=i: i for i in range(3)]          # 用默认参数在定义时把值"拍下来"
check(2, "[lambda: i for i in range(3)] 依次调用得到？", [f() for f in funcs],
      f"查找发生在调用时，i 已经是 2；用 lambda i=i: i 修正后得到 {[f() for f in fixed]}")


# 3. 只写 __eq__ 不写 __hash__：Python 会把 __hash__ 设成 None，对象不能放进 set / 当 dict 的键
class Point:
    def __init__(self, x: int, y: int) -> None:
        self.x, self.y = x, y

    def __eq__(self, other: object) -> bool:
        return isinstance(other, Point) and (self.x, self.y) == (other.x, other.y)


try:
    {Point(1, 2)}
    result = "可以放进 set"
except TypeError as e:
    result = f"TypeError: {e}"
check(3, "只定义了 __eq__ 的 Point 能放进 set 吗？", result,
      "相等的对象必须哈希相同，Python 无法自动保证，干脆禁用；需要时手写 __hash__ 或用 frozen dataclass")


@dataclass(frozen=True)
class FrozenPoint:
    x: int
    y: int


print("   对照: frozen dataclass ->", sorted({FrozenPoint(1, 2), FrozenPoint(1, 2), FrozenPoint(0, 1)}, key=lambda p: (p.x, p.y)))
@dataclass
class PlainPoint:          # 默认 eq=True、frozen=False：同样会把 __hash__ 设成 None
    x: int


print("   对照: 普通 @dataclass 的 __hash__ ->", PlainPoint.__hash__)
