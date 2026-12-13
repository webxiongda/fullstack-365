# AI Coding 平台：同一个仓库的会话尽量落到同一台沙箱机（仓库缓存、依赖缓存命中），扩容时只搬一小部分
import bisect
import hashlib
from collections import Counter


def h(key: str) -> int:
    return int(hashlib.md5(key.encode()).hexdigest()[:8], 16)   # 确定性哈希，别用内置 hash()


class Ring:
    def __init__(self, nodes: list[str], vnodes: int = 100) -> None:
        # 每台机器在环上放 vnodes 个虚拟节点，分布更均匀
        self.points = sorted((h(f"{n}#{i}"), n) for n in nodes for i in range(vnodes))
        self.keys = [p for p, _ in self.points]

    def get(self, repo: str) -> str:
        i = bisect.bisect(self.keys, h(repo)) % len(self.points)   # 顺时针找第一个节点
        return self.points[i][1]


def mod_n(nodes: list[str], repo: str) -> str:
    return nodes[h(repo) % len(nodes)]          # 取模：机器数一变，大部分仓库都换机器


repos = [f"github.com/team{i % 37}/repo{i}" for i in range(2000)]
old_nodes = ["sandbox-1", "sandbox-2", "sandbox-3", "sandbox-4"]
new_nodes = old_nodes + ["sandbox-5"]

old_ring, new_ring = Ring(old_nodes), Ring(new_nodes)
print("4 台机器的分布:", dict(sorted(Counter(old_ring.get(r) for r in repos).items())))

moved_mod = sum(mod_n(old_nodes, r) != mod_n(new_nodes, r) for r in repos)
moved_ring = sum(old_ring.get(r) != new_ring.get(r) for r in repos)
print(f"扩容到 5 台，取模要搬 {moved_mod / len(repos):.1%} 的仓库")
print(f"扩容到 5 台，一致性哈希只搬 {moved_ring / len(repos):.1%}（理论值 1/5 = 20%）")

targets = Counter(new_ring.get(r) for r in repos if old_ring.get(r) != new_ring.get(r))
print("被搬走的仓库都去了:", dict(targets))

for v in (1, 10, 100):
    counts = Counter(Ring(old_nodes, v).get(r) for r in repos)
    print(f"虚拟节点 {v:>3} 个：最多 {max(counts.values())}，最少 {min(counts.values())}")
