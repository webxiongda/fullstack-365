# 缓存三大问题的模拟：穿透（空值缓存）、击穿（互斥锁 / singleflight）、雪崩（随机 TTL）
import asyncio
import random

NULL = "__null__"  # 空值占位：数据库里也没有的 key，缓存一个特殊值
db_hits = {"n": 0}
DB = {"a1": "客服助手"}


async def query_db(key: str) -> str | None:
    db_hits["n"] += 1
    await asyncio.sleep(0.01)  # 模拟一次 10ms 的慢查询
    return DB.get(key)


async def get_no_protect(cache: dict, key: str) -> str | None:
    if key in cache:
        return cache[key]
    val = await query_db(key)
    if val is not None:  # 查不到就不缓存 → 每次都打到库
        cache[key] = val
    return val


async def get_protected(cache: dict, locks: dict, key: str) -> str | None:
    if key in cache:
        return None if cache[key] == NULL else cache[key]
    lock = locks.setdefault(key, asyncio.Lock())
    async with lock:  # 同一个 key 只放一个请求去查库
        if key in cache:  # 双重检查：排队进来时别人可能已经回填了
            return None if cache[key] == NULL else cache[key]
        val = await query_db(key)
        cache[key] = NULL if val is None else val  # 真实项目里空值 TTL 要短，如 60 秒
        return val


async def main() -> None:
    # 1. 穿透：有人拿不存在的 id 刷接口 100 次
    db_hits["n"] = 0
    cache: dict = {}
    for _ in range(100):
        await get_no_protect(cache, "not-exist")
    print("穿透-无保护 查库次数:", db_hits["n"])
    db_hits["n"] = 0
    cache, locks = {}, {}
    for _ in range(100):
        await get_protected(cache, locks, "not-exist")
    print("穿透-空值缓存 查库次数:", db_hits["n"])

    # 2. 击穿：热点 key 刚过期，50 个请求同时到达
    db_hits["n"] = 0
    await asyncio.gather(*(get_no_protect({}, "a1") for _ in range(50)))
    print("击穿-无保护 查库次数:", db_hits["n"])
    db_hits["n"] = 0
    cache, locks = {}, {}
    results = await asyncio.gather(*(get_protected(cache, locks, "a1") for _ in range(50)))
    print("击穿-互斥锁 查库次数:", db_hits["n"], "结果都一致:", set(results) == {"客服助手"})

    # 3. 雪崩：1000 个 key 在同一时刻写入缓存
    rng = random.Random(42)  # 固定种子，输出可复现
    same = [300 for _ in range(1000)]
    jitter = [300 + rng.randint(0, 60) for _ in range(1000)]
    worst = lambda ttls: max(ttls.count(t) for t in set(ttls))
    print("雪崩-固定 TTL 同一秒最多过期:", worst(same))
    print("雪崩-随机 TTL 同一秒最多过期:", worst(jitter), "过期时间范围:", min(jitter), "~", max(jitter))


asyncio.run(main())
