# 第 3 天：list / dict / set / tuple 与推导式
# 场景：YokeAgent 一次运行产生的步骤记录
steps = ["plan", "search", "read", "search", "answer"]

# 1. list 切片：左闭右开，支持负数，越界不报错
print(steps[1:3], steps[-2:], steps[::-1][:2], steps[10:])

# 2. 切片得到浅拷贝；直接赋值只是多一个名字
alias = steps
copy = steps[:]
steps.append("done")
print(len(alias), len(copy))

# 3. dict：保持插入顺序，取不存在的键会 KeyError
tools = {"search": 2, "read": 1}
print(tools.get("shell"), tools.get("shell", 0))
try:
    tools["shell"]
except KeyError as e:
    print("KeyError:", e)

# 4. 统计每个步骤出现次数（get 给默认值，类似 JS 的 ?? 0）
counts: dict[str, int] = {}
for name in steps:
    counts[name] = counts.get(name, 0) + 1
print(counts)

# 5. 推导式：list / dict / set 三种写法
lengths = [len(s) for s in steps if s != "done"]
upper = {s: s.upper() for s in ("plan", "read")}
unique = {s for s in steps}
print(lengths, upper, sorted(unique))

# 6. set 运算：交集、差集（打印前先 sorted，set 本身无序）
allowed = {"search", "read", "answer"}
used = set(steps)
print(sorted(used & allowed), sorted(used - allowed))

# 7. tuple：不可变，可以当 dict 的键；单元素要加逗号
pos = (3, "read")
print(type((1)).__name__, type((1,)).__name__)
cache = {pos: "已读取"}
print(cache[(3, "read")])

# 8. 解包：和 JS 解构很像，* 收集剩余部分
first, *middle, last = steps
print(first, middle, last)

# 9. 经典坑：[[0] * 3] * 3 是同一个子列表复制了 3 次
grid = [[0] * 3] * 3
grid[0][0] = 9
print(grid)
safe = [[0] * 3 for _ in range(3)]
safe[0][0] = 9
print(safe)
