# 重试 + 指数退避 + 幂等 + 死信：asyncio.Queue 当 Broker，假时钟代替真实等待
import asyncio
import heapq
import itertools

MAX_RETRIES, BASE, CAP = 3, 2, 30  # 最多重试 3 次；退避 2s、4s、8s…，封顶 30s
now = 0                              # 假时钟（秒）
done_keys: set[str] = set()          # 幂等表：真实项目用唯一索引或 Redis SET NX
dead_letters: list[dict] = []        # 死信队列：人工排查 / 修复后重放
side_effects: list[str] = []         # 真正产生的副作用（扣费、发邮件……）
fail_plan = {"call_llm": 2, "bad_pdf": 99}  # 前 N 次执行会失败
crash_once = {"charge"}              # 执行成功但 ack 前 Worker 崩了 → 消息会被重新投递
delayed: list[tuple[int, int, dict]] = []  # 延迟队列 (到期时间, 序号, 任务)，对应 arq 的 _defer_by
seq = itertools.count()                    # 到期时间相同时按入队顺序出队


def submit(q: asyncio.Queue, name: str, key: str) -> str:
    if key in done_keys:
        return f"{key} 已处理过，直接返回"     # 接口层幂等：重复提交不再入队
    q.put_nowait({"name": name, "key": key, "attempt": 1})
    return f"{key} 已入队"


def run(task: dict) -> None:
    if fail_plan.get(task["name"], 0) >= task["attempt"]:
        raise RuntimeError("上游 503")
    side_effects.append(task["key"])


async def worker(q: asyncio.Queue) -> None:
    global now
    while not q.empty() or delayed:
        if q.empty():                          # 没有就绪任务：时钟跳到最近一个重试的到期时间
            now = delayed[0][0]
            while delayed and delayed[0][0] <= now:
                q.put_nowait(heapq.heappop(delayed)[2])
        task = q.get_nowait()
        tag = f"t={now:>2}s {task['name']}#{task['attempt']}"
        if task["key"] in done_keys:           # 消费端幂等：重复投递的消息直接丢弃
            print(tag, "重复消息，跳过")
            continue
        try:
            run(task)
        except RuntimeError as e:
            if task["attempt"] > MAX_RETRIES:
                dead_letters.append(task | {"error": str(e)})
                print(tag, "失败，超过重试次数 → 死信")
                continue
            delay = min(CAP, BASE * 2 ** (task["attempt"] - 1))
            print(tag, f"失败：{e}，{delay}s 后重试")
            retry = task | {"attempt": task["attempt"] + 1}
            heapq.heappush(delayed, (now + delay, next(seq), retry))
            continue
        if task["name"] in crash_once:
            crash_once.discard(task["name"])
            print(tag, "执行完但 ack 前崩溃 → 消息重新投递")
            done_keys.add(task["key"])         # 业务结果和幂等键在同一个事务里写入
            q.put_nowait(task)
            continue
        done_keys.add(task["key"])
        print(tag, "成功")
        await asyncio.sleep(0)


async def main() -> None:
    q: asyncio.Queue[dict] = asyncio.Queue()
    for name, key in [("send_email", "mail-1"), ("call_llm", "llm-1"), ("charge", "pay-1"), ("bad_pdf", "pdf-1")]:
        print("提交:", submit(q, name, key))
    await worker(q)
    print("提交:", submit(q, "send_email", "mail-1"))
    print("副作用:", side_effects)
    print("死信:", [(d["key"], d["attempt"], d["error"]) for d in dead_letters])


asyncio.run(main())
