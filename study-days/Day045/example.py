# 用 dict + 假时钟模拟 Redis 的常用结构和过期，再写一个 Cache-Aside 读路径
import json


class FakeClock:
    now = 0.0  # 假时钟：测试里手动拨动，不用真的等 300 秒


class MiniRedis:
    def __init__(self, clock: FakeClock) -> None:
        self.clock, self.data, self.expire_at = clock, {}, {}

    def _alive(self, key: str) -> bool:
        exp = self.expire_at.get(key)
        if exp is not None and self.clock.now >= exp:  # 惰性删除：访问时才发现过期
            del self.data[key], self.expire_at[key]
        return key in self.data

    def set(self, key: str, val: str, ex: int | None = None) -> None:
        self.data[key] = val
        if ex: self.expire_at[key] = self.clock.now + ex
        else: self.expire_at.pop(key, None)

    def get(self, key: str) -> str | None:
        return self.data[key] if self._alive(key) else None

    def ttl(self, key: str) -> int:
        if not self._alive(key): return -2           # 和 Redis 一样：不存在返回 -2
        exp = self.expire_at.get(key)
        return -1 if exp is None else int(exp - self.clock.now)

    def hset(self, key: str, field: str, val: str) -> None:
        self.data.setdefault(key, {})[field] = val

    def lpush(self, key: str, *vals: str) -> None:
        for v in vals: self.data.setdefault(key, []).insert(0, v)

    def rpop(self, key: str) -> str | None:
        lst = self.data.get(key) or []
        return lst.pop() if lst else None

    def zincrby(self, key: str, inc: float, member: str) -> None:
        z = self.data.setdefault(key, {})
        z[member] = z.get(member, 0) + inc

    def zrevrange(self, key: str, n: int) -> list[tuple[str, float]]:
        return sorted(self.data.get(key, {}).items(), key=lambda kv: (-kv[1], kv[0]))[:n]


clock = FakeClock()
r = MiniRedis(clock)
DB = {"a1": {"name": "客服助手", "model": "deepseek-chat"}}
stats = {"hit": 0, "miss": 0}


def get_agent(agent_id: str) -> dict:
    key = f"yoke:agent:{agent_id}"           # key 命名：项目:实体:id
    if (cached := r.get(key)) is not None:
        stats["hit"] += 1
        return json.loads(cached)
    stats["miss"] += 1
    row = DB[agent_id]                        # 缓存没有 → 查库 → 回填并设置过期
    r.set(key, json.dumps(row, ensure_ascii=False), ex=300)
    return row


for _ in range(3): get_agent("a1")
print("3 次读取:", stats, "TTL:", r.ttl("yoke:agent:a1"))
clock.now += 301
print("301 秒后 TTL:", r.ttl("yoke:agent:a1"))
get_agent("a1")
print("过期后再读:", stats)

r.hset("yoke:run:r1", "status", "running"); r.hset("yoke:run:r1", "step", "3")
print("Hash:", r.data["yoke:run:r1"])
r.lpush("yoke:queue", "task1", "task2", "task3")
print("List 队列先进先出:", r.rpop("yoke:queue"), r.rpop("yoke:queue"))
for agent, calls in [("a1", 5), ("a2", 9), ("a3", 5)]:
    r.zincrby("yoke:rank:calls", calls, agent)
print("ZSet 排行:", r.zrevrange("yoke:rank:calls", 2))
