# MVCC 原理模拟：版本链 + 快照可见性，对比 Read Committed 和 Repeatable Read
from dataclasses import dataclass, field

@dataclass
class Version:  # 一行数据的一个版本（PostgreSQL 里叫 tuple）
    value: int
    xmin: int  # 创建这个版本的事务 ID
    xmax: int | None = None  # 删除 / 覆盖这个版本的事务 ID

@dataclass
class Snapshot:  # 拍快照那一刻：哪些事务还没提交
    next_xid: int  # 大于等于它的事务都"在未来"，看不见
    active: frozenset[int] = field(default_factory=frozenset)

class DB:
    def __init__(self) -> None:
        self.next_xid = 100
        self.committed: set[int] = set()
        self.active: set[int] = set()
        self.chain: list[Version] = []  # 只有一行数据：账户余额

    def begin(self) -> int:
        xid = self.next_xid
        self.next_xid += 1
        self.active.add(xid)
        return xid

    def commit(self, xid: int) -> None:
        self.active.discard(xid)
        self.committed.add(xid)

    def snapshot(self) -> Snapshot:
        return Snapshot(self.next_xid, frozenset(self.active))

    def _done(self, xid: int, snap: Snapshot, me: int) -> bool:
        # 对"我"来说，事务 xid 的结果是否已生效
        if xid == me:
            return True
        return xid in self.committed and xid < snap.next_xid and xid not in snap.active

    def read(self, snap: Snapshot, me: int) -> int:
        for v in self.chain:  # 沿版本链找第一个对我可见的版本
            if self._done(v.xmin, snap, me) and not (v.xmax and self._done(v.xmax, snap, me)):
                return v.value
        raise LookupError("没有可见版本")

    def update(self, snap: Snapshot, me: int, new: int, level: str) -> None:
        head = self.chain[0]
        if head.xmax is None and head.xmin != me and not self._done(head.xmin, snap, me):
            # 最新版本是别人在我快照之后提交的：RR 下不能覆盖，否则就是丢失更新
            if level == "RR":
                raise RuntimeError("could not serialize access due to concurrent update")
        head.xmax = me  # 旧版本打上删除标记，不原地改
        self.chain.insert(0, Version(new, xmin=me))

def scenario(level: str) -> None:
    db = DB()
    t0 = db.begin()
    db.chain.append(Version(100, xmin=t0))
    db.commit(t0)
    t1 = db.begin()  # T1：先读余额，过一会儿再读一次
    s1 = db.snapshot()
    print(f"[{level}] T1 第一次读: {db.read(s1, t1)}")
    t2 = db.begin()  # T2：扣 20 并提交
    db.update(db.snapshot(), t2, 80, level)
    db.commit(t2)
    s1 = db.snapshot() if level == "RC" else s1  # RC 每条语句重新拍快照，RR 沿用事务开始的快照
    print(f"[{level}] T1 第二次读: {db.read(s1, t1)}")
    try:
        db.update(s1, t1, db.read(s1, t1) - 50, level)  # T1 再扣 50
        db.commit(t1)
        print(f"[{level}] T1 更新成功，最终余额: {db.read(db.snapshot(), 999)}")
    except RuntimeError as e:
        print(f"[{level}] T1 更新失败: {e}")
    print(f"[{level}] 版本链: " + " -> ".join(f"{v.value}(xmin={v.xmin},xmax={v.xmax})" for v in db.chain))

scenario("RC")
scenario("RR")
