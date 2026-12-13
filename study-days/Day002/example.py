# 第 2 天：变量、类型与真假值——和 JS 不一样的坑
from decimal import Decimal

# 1. 真假值：空容器都是假，这点和 JS 不同（JS 里 [] 和 {} 是真）
for value in [0, 0.0, "", "0", [], {}, None, [0], " "]:
    print(f"{value!r:>6} -> {bool(value)}")

# 2. 强类型：不会偷偷转换
try:
    print("1" + 1)
except TypeError as e:
    print("TypeError:", e)
print("1" + str(1), int("1") + 1, "ab" * 3)

# 3. 除法：/ 永远得到 float，// 向下取整（不是向 0 截断）
print(7 / 2, 7 // 2, -7 // 2, -7 % 3)

# 4. 整数不会溢出，大数随便算
print(2**64, 10**20 + 1)

# 5. 浮点误差和 JS 一样，钱用 Decimal 或整数分
print(0.1 + 0.2, 0.1 + 0.2 == 0.3)
print(Decimal("0.1") + Decimal("0.2"))

# 6. round 是"银行家舍入"：.5 时取偶数
print(round(2.5), round(3.5), round(0.125, 2))

# 7. bool 是 int 的子类
print(True + True, isinstance(True, int))

# 8. == 比值，is 比是不是同一个对象；判断 None 一律用 is
a = [1, 2]
b = [1, 2]
print(a == b, a is b, None is None)

# 9. 链式比较：1 < x < 10 就是数学里的意思
x = 5
print(1 < x < 10, 1 < x > 3)

# 10. 变量只是名字，类型跟着值走
x = "five"
print(type(x).__name__)
