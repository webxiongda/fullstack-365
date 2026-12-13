# Redis 持久化与集群原理模拟：AOF 追加与重放、AOF 重写、RDB 快照丢失窗口、Cluster 槽位计算
def apply(db: dict[str, int], cmd: list[str]) -> None:
    op, key, *rest = cmd
    if op == "SET":
        db[key] = int(rest[0])
    elif op == "INCRBY":
        db[key] = db.get(key, 0) + int(rest[0])
    elif op == "DEL":
        db.pop(key, None)

def replay(aof: list[list[str]]) -> dict[str, int]:
    db: dict[str, int] = {}  # 重启时从空库开始，逐条重放 AOF
    for cmd in aof:
        apply(db, cmd)
    return db

def rewrite(db: dict[str, int]) -> list[list[str]]:
    # AOF 重写：不读旧文件，直接把当前内存状态写成最少的命令
    return [["SET", k, str(v)] for k, v in sorted(db.items())]

def crc16(data: bytes) -> int:  # Redis Cluster 用的 CRC16-XMODEM
    crc = 0
    for byte in data:
        crc ^= byte << 8
        for _ in range(8):
            crc = ((crc << 1) ^ 0x1021) if crc & 0x8000 else crc << 1
            crc &= 0xFFFF
    return crc

def key_slot(key: str) -> int:
    start = key.find("{")  # hash tag：只用 {} 里的内容算槽位
    if start != -1:
        end = key.find("}", start + 1)
        if end > start + 1:
            key = key[start + 1:end]
    return crc16(key.encode()) % 16384

# 1. AOF：每条写命令追加到文件末尾，重启时重放
aof = [["SET", "quota:t1", "1000"]]
aof += [["INCRBY", "quota:t1", "-10"] for _ in range(30)]  # 30 次扣减 token 配额
aof += [["SET", "tmp", "1"], ["DEL", "tmp"]]
print("AOF 命令数:", len(aof), "重放结果:", replay(aof))
small = rewrite(replay(aof))
print("重写后命令数:", len(small), "内容:", small)

# 2. RDB：每隔一段时间拍一次全量快照，宕机丢掉"最后一次快照之后"的写
db: dict[str, int] = {}
snapshot: dict[str, int] = {}
for i in range(1, 8):
    apply(db, ["INCRBY", "runs", "1"])
    if i % 3 == 0:  # 假设每 3 次写触发一次 bgsave
        snapshot = dict(db)
print("宕机前 runs =", db["runs"], "RDB 恢复后 runs =", snapshot["runs"], "丢失", db["runs"] - snapshot["runs"], "次写入")

# 3. Cluster：16384 个槽位，key 先算槽位再找节点
nodes = [(0, 5460, "node-A"), (5461, 10922, "node-B"), (10923, 16383, "node-C")]
print("CRC16('123456789') =", hex(crc16(b"123456789")))
for key in ["run:1001", "run:1002", "{tenant:7}:quota", "{tenant:7}:runs"]:
    slot = key_slot(key)
    node = next(n for lo, hi, n in nodes if lo <= slot <= hi)
    print(f"{key:<18} slot={slot:<5} -> {node}")
