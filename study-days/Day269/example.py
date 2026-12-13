# 消息队列可靠投递模拟：生产者重试 + 消费后才 ack（至少一次）+ 消费端幂等
from collections import deque
from dataclasses import dataclass

@dataclass(frozen=True)
class Msg:
    msg_id: str  # 业务唯一 ID，生产者重试也不变
    run_id: str
    tokens: int

class Broker:
    def __init__(self) -> None:
        self.queue: deque[Msg] = deque()
        self.unacked: dict[str, Msg] = {}

    def publish(self, msg: Msg) -> None:
        self.queue.append(msg)

    def deliver(self) -> Msg | None:
        if not self.queue:
            return None
        msg = self.queue.popleft()
        self.unacked[msg.msg_id] = msg  # 投递后进入"待确认"，没 ack 不算完
        return msg

    def ack(self, msg_id: str) -> None:
        self.unacked.pop(msg_id)

    def requeue_unacked(self) -> None:  # 消费者断开连接：未确认的消息重新投递
        self.queue.extend(self.unacked.values())
        self.unacked.clear()

def produce(broker: Broker) -> None:
    for i, tokens in enumerate([120, 300, 80], start=1):
        msg = Msg(f"m{i}", f"run-{i}", tokens)
        broker.publish(msg)
        if i == 2:  # 模拟 broker 的确认在网络上丢了，生产者超时重发同一条
            print("生产者: m2 确认超时，重发")
            broker.publish(msg)

def consume(broker: Broker, idempotent: bool) -> int:
    billed = 0  # 本例的业务副作用：给租户记账
    processed: set[str] = set()  # 生产里是一张带唯一约束的表，和记账在同一个数据库事务里
    crashed = False
    while True:
        msg = broker.deliver()
        if msg is None:
            if broker.unacked:
                broker.requeue_unacked()
                continue
            return billed
        if idempotent and msg.msg_id in processed:
            print(f"  跳过重复消息 {msg.msg_id}")
            broker.ack(msg.msg_id)
            continue
        billed += msg.tokens
        processed.add(msg.msg_id)
        if msg.msg_id == "m3" and not crashed:  # 处理完、ack 之前进程崩溃
            crashed = True
            print(f"  处理完 {msg.msg_id} 但 ack 前崩溃，消息会重投")
            broker.requeue_unacked()
            continue
        broker.ack(msg.msg_id)

for idem in (False, True):
    print(f"=== 消费端幂等: {idem} ===")
    b = Broker()
    produce(b)
    print("队列里的消息:", [m.msg_id for m in b.queue])
    total = consume(b, idem)
    print(f"记账 token 总数: {total}（正确应为 {120 + 300 + 80}）")
