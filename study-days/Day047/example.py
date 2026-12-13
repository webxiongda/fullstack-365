# 分布式锁（SET NX PX + 校验 token 再删）与令牌桶限流，用假时钟模拟 Redis 语义
class FakeRedis:
    def __init__(self) -> None:
        self.now_ms = 0
        self.kv: dict[str, tuple[str, int]] = {}  # key -> (value, 过期时间毫秒)

    def _get(self, key: str) -> str | None:
        item = self.kv.get(key)
        if item and self.now_ms >= item[1]:
            del self.kv[key]
            return None
        return item[0] if item else None

    def set_nx_px(self, key: str, val: str, px: int) -> bool:
        # 对应 SET key val NX PX 30000：不存在才写，并且一步带上过期时间
        if self._get(key) is not None:
            return False
        self.kv[key] = (val, self.now_ms + px)
        return True

    def delete(self, key: str) -> None:
        self.kv.pop(key, None)

    def release_if_owner(self, key: str, token: str) -> bool:
        # 对应 Lua：if get(key) == token then del(key)；Redis 单线程执行整段脚本，是原子的
        if self._get(key) == token:
            del self.kv[key]
            return True
        return False


r = FakeRedis()
KEY = "lock:run:r1"
print("A 加锁:", r.set_nx_px(KEY, "token-A", px=3000))
print("B 加锁:", r.set_nx_px(KEY, "token-B", px=3000))
r.now_ms += 3500  # A 卡顿 3.5 秒（GC / 慢查询），锁已自动过期
print("A 卡顿后 B 再加锁:", r.set_nx_px(KEY, "token-B", px=3000))
print("A 用 Lua 释放:", r.release_if_owner(KEY, "token-A"), "当前持有者:", r._get(KEY))
r.delete(KEY)  # 错误示范：A 直接 DEL，不看是谁的锁
print("A 直接 DEL 后当前持有者:", r._get(KEY), "← B 的锁被误删了")


class TokenBucket:
    """容量 capacity，每秒补充 rate 个令牌；Redis 版用 Lua 把"算余量 + 扣减"做成原子操作"""

    def __init__(self, capacity: int, rate: float) -> None:
        self.capacity, self.rate = capacity, rate
        self.buckets: dict[str, tuple[float, float]] = {}  # key -> (剩余令牌, 上次时间)

    def allow(self, key: str, now: float) -> bool:
        tokens, last = self.buckets.get(key, (self.capacity, now))
        tokens = min(self.capacity, tokens + (now - last) * self.rate)  # 按经过的时间补令牌
        ok = tokens >= 1
        self.buckets[key] = (tokens - 1 if ok else tokens, now)
        return ok


login = TokenBucket(capacity=5, rate=5 / 60)  # 登录：每分钟 5 次
codes = ["200" if login.allow("login:1.2.3.4", now=0) else "429" for _ in range(7)]
print("第 0 秒连发 7 次:", " ".join(codes))
print("第 6 秒:", "200" if login.allow("login:1.2.3.4", now=6) else "429")
print("第 12 秒:", "200" if login.allow("login:1.2.3.4", now=12) else "429")
print("另一个 IP:", "200" if login.allow("login:5.6.7.8", now=12) else "429")
