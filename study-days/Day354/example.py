# 算法短板补强：最常写错的三个模板，各配一组边界用例自测
from collections import deque

def longest_unique(s: str) -> int:
    # 滑动窗口：右指针扩张，出现重复就把左指针跳到重复字符上次位置的下一位
    last: dict[str, int] = {}
    left = best = 0
    for right, ch in enumerate(s):
        if ch in last and last[ch] >= left:  # 坑：必须判断上次位置还在窗口内
            left = last[ch] + 1
        last[ch] = right
        best = max(best, right - left + 1)
    return best

def lower_bound(nums: list[int], target: int) -> int:
    # 二分：返回第一个 >= target 的下标，左闭右开 [lo, hi)，循环条件 lo < hi
    lo, hi = 0, len(nums)
    while lo < hi:
        mid = (lo + hi) // 2
        if nums[mid] < target:
            lo = mid + 1
        else:
            hi = mid
    return lo

def topo_order(deps: dict[str, list[str]]) -> list[str] | None:
    # Kahn 拓扑排序：Agent 任务 DAG 的执行顺序；有环返回 None
    nodes = sorted(set(deps) | {d for ds in deps.values() for d in ds})
    indeg = {n: 0 for n in nodes}
    nxt: dict[str, list[str]] = {n: [] for n in nodes}
    for node, ds in deps.items():
        for d in ds:  # d 先做，node 后做
            nxt[d].append(node)
            indeg[node] += 1
    q = deque(n for n in nodes if indeg[n] == 0)
    order = []
    while q:
        n = q.popleft()
        order.append(n)
        for m in sorted(nxt[n]):
            indeg[m] -= 1
            if indeg[m] == 0:
                q.append(m)
    return order if len(order) == len(nodes) else None  # 坑：出队数不足说明有环

CASES = [
    ("滑窗 abba", longest_unique("abba"), 2),
    ("滑窗 空串", longest_unique(""), 0),
    ("滑窗 pwwkew", longest_unique("pwwkew"), 3),
    ("二分 命中重复值", lower_bound([1, 2, 2, 2, 5], 2), 1),
    ("二分 比所有都大", lower_bound([1, 2, 5], 9), 3),
    ("二分 空数组", lower_bound([], 3), 0),
    ("拓扑 研发流水线", topo_order({"code": ["design"], "test": ["code"], "review": ["code"], "release": ["test", "review"]}),
     ["design", "code", "review", "test", "release"]),
    ("拓扑 有环", topo_order({"a": ["b"], "b": ["a"]}), None),
]
passed = 0
for name, got, want in CASES:
    ok = got == want
    passed += ok
    print(f"{'✅' if ok else '❌'} {name}: {got}")
print(f"{passed}/{len(CASES)} 通过")
