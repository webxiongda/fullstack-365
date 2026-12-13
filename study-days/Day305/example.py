# 手写题三连：LRU（哈希表 + 双向链表）、令牌桶（虚拟时钟）、拓扑排序（Kahn，带环检测），附自测
from collections import deque


class Node:
    def __init__(self, key: str = "", val: str = "") -> None:
        self.key, self.val, self.prev, self.next = key, val, None, None


class LRU:  # get / put 都是 O(1)：dict 负责查找，链表负责"最近使用"顺序
    def __init__(self, cap: int) -> None:
        self.cap, self.map = cap, {}
        self.head, self.tail = Node(), Node()          # 哨兵：head 后面最新，tail 前面最旧
        self.head.next, self.tail.prev = self.tail, self.head

    def _unlink(self, n: Node) -> None:
        n.prev.next, n.next.prev = n.next, n.prev

    def _push_front(self, n: Node) -> None:
        n.prev, n.next = self.head, self.head.next
        self.head.next.prev, self.head.next = n, n     # 先改旧首节点的 prev，再改 head.next

    def get(self, key: str) -> str | None:
        if key not in self.map:
            return None
        n = self.map[key]
        self._unlink(n)
        self._push_front(n)
        return n.val

    def put(self, key: str, val: str) -> None:
        if key in self.map:
            self._unlink(self.map.pop(key))
        elif len(self.map) == self.cap:
            old = self.tail.prev                       # 淘汰最久没用的
            self._unlink(old)
            del self.map[old.key]
        self.map[key] = n = Node(key, val)
        self._push_front(n)


def bucket_allow(times: list[float], rate: float, cap: int) -> list[bool]:
    tokens, last, out = float(cap), 0.0, []
    for t in times:                                    # 惰性补充，不需要定时器
        tokens = min(cap, tokens + (t - last) * rate)
        last = t
        out.append(tokens >= 1)
        tokens -= tokens >= 1
    return out


def topo(deps: dict[str, list[str]]) -> list[str]:
    indeg = {n: len(d) for n, d in deps.items()}
    users: dict[str, list[str]] = {n: [] for n in deps}
    for n, ds in deps.items():
        for d in ds:
            users[d].append(n)
    q, order = deque(sorted(n for n, k in indeg.items() if k == 0)), []
    while q:
        n = q.popleft()
        order.append(n)
        for u in sorted(users[n]):                     # 排序保证输出确定
            indeg[u] -= 1
            if indeg[u] == 0:
                q.append(u)
    if len(order) != len(deps):
        raise ValueError(f"有环：{sorted(set(deps) - set(order))}")
    return order


c = LRU(2)
c.put("a", "1"); c.put("b", "2"); c.get("a"); c.put("c", "3")
print("LRU 淘汰 b:", c.get("b"), "| a =", c.get("a"), "| c =", c.get("c"))
print("令牌桶 rate=1/s cap=2:", bucket_allow([0, 0, 0, 0.5, 1.0, 3.0, 3.0, 3.0], 1, 2))
plan = {"spec": [], "code": ["spec"], "test": ["code"], "docs": ["spec"], "review": ["test", "docs"]}
print("拓扑排序:", topo(plan))
try:
    topo({"a": ["b"], "b": ["a"], "c": []})
except ValueError as e:
    print("环检测:", e)
