# 工具执行超时与重试：asyncio.wait_for 做超时，只对"可重试错误"做指数退避，写操作靠幂等键防重复
import asyncio

class TransientError(Exception):  # 临时错误：网络抖动、429、503，可以重试
    pass

BACKOFF_LOG: list[float] = []
async def fake_sleep(seconds: float) -> None:  # 退避等待用假 sleep：只记录不真等，输出确定
    BACKOFF_LOG.append(seconds)

async def call_with_policy(fn, args: dict, *, timeout: float, retries: int, idempotent: bool) -> str:
    for attempt in range(1, retries + 2):
        try:
            return await asyncio.wait_for(fn(**args), timeout=timeout)  # 超时会取消工具协程
        except (TransientError, TimeoutError) as e:
            kind = "超时" if isinstance(e, TimeoutError) else f"临时错误 {e}"
            if not idempotent or attempt > retries:  # 非幂等的写操作不能盲目重试
                return f"工具失败：{kind}（第 {attempt} 次尝试），请换个方式或告诉用户稍后再试"
            await fake_sleep(0.5 * 2 ** (attempt - 1))  # 0.5s、1s、2s……生产环境再加随机抖动
        except ValueError as e:  # 参数类错误重试也没用，直接回传给模型
            return f"工具失败：参数错误 {e}，不会重试"
    raise AssertionError("unreachable")

FLAKY_CALLS = {"n": 0}
async def flaky_search(q: str) -> str:
    FLAKY_CALLS["n"] += 1
    if FLAKY_CALLS["n"] <= 2:
        raise TransientError("503")
    return f"搜到 {q} 的 4 条结果"

async def slow_report(month: str) -> str:
    await asyncio.sleep(10)  # 远大于超时时间，保证每次都超时
    return "不会返回"

async def bad_query(sql: str) -> str:
    raise ValueError("只允许 SELECT")

ORDERS: dict[str, str] = {}  # 模拟下游订单服务，按幂等键去重
SLOW_ONCE = {"pending": True}
async def create_order(sku: str, idem_key: str) -> str:
    if idem_key in ORDERS:
        return f"订单已存在 {ORDERS[idem_key]}（幂等命中，没有重复下单）"
    ORDERS[idem_key] = f"O-{len(ORDERS) + 1:03d}"
    if SLOW_ONCE["pending"]:  # 第一次：下游其实已经下单成功，但响应慢导致我们这边超时
        SLOW_ONCE["pending"] = False
        await asyncio.sleep(10)
    return f"下单成功 {ORDERS[idem_key]}"

async def main() -> None:
    print(await call_with_policy(flaky_search, {"q": "退款"}, timeout=0.5, retries=3, idempotent=True))
    print("退避间隔:", BACKOFF_LOG)
    BACKOFF_LOG.clear()
    print(await call_with_policy(slow_report, {"month": "11"}, timeout=0.05, retries=2, idempotent=True))
    print("退避间隔:", BACKOFF_LOG)
    print(await call_with_policy(bad_query, {"sql": "DROP TABLE"}, timeout=0.5, retries=3, idempotent=True))
    print(await call_with_policy(create_order, {"sku": "S1", "idem_key": "run42-step3"}, timeout=0.05, retries=0, idempotent=False))
    # Agent 下一轮决定重试：带同一个幂等键（run_id + step），下游不会重复下单
    print(await call_with_policy(create_order, {"sku": "S1", "idem_key": "run42-step3"}, timeout=0.05, retries=0, idempotent=False))
    print("订单表:", ORDERS)

asyncio.run(main())
