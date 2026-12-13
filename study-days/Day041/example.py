"""M6 精简版：Run / Step 一对多，Step 用 JSONB 存输入输出，联合索引 + 分页"""
import asyncio

from sqlalchemy import JSON, ForeignKey, Index, String, func, select
from sqlalchemy.dialects import postgresql
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship
from sqlalchemy.schema import CreateIndex, CreateTable

# PostgreSQL 上用 JSONB，SQLite 测试时退回普通 JSON
JsonB = JSON().with_variant(postgresql.JSONB(), "postgresql")


class Base(DeclarativeBase):
    pass


class Run(Base):
    __tablename__ = "runs"
    id: Mapped[int] = mapped_column(primary_key=True)
    status: Mapped[str] = mapped_column(String(20), default="pending", index=True)
    steps: Mapped[list["Step"]] = relationship(order_by="Step.seq", lazy="raise_on_sql")


class Step(Base):
    __tablename__ = "steps"
    __table_args__ = (Index("uq_steps_run_seq", "run_id", "seq", unique=True),)
    id: Mapped[int] = mapped_column(primary_key=True)
    run_id: Mapped[int] = mapped_column(ForeignKey("runs.id", ondelete="CASCADE"))
    seq: Mapped[int]
    output: Mapped[dict] = mapped_column(JsonB, default=dict)


async def list_runs(session: AsyncSession, page: int, size: int) -> dict:
    """列表接口的分页：先查总数，再 ORDER BY + LIMIT / OFFSET"""
    total = await session.scalar(select(func.count()).select_from(Run))
    rows = await session.scalars(
        select(Run).order_by(Run.id.desc()).limit(size).offset((page - 1) * size)
    )
    return {"total": total, "page": page, "items": [r.id for r in rows]}


async def main() -> None:
    pg = postgresql.dialect()
    print(str(CreateTable(Step.__table__).compile(dialect=pg)).strip())
    print(str(CreateIndex(next(iter(Step.__table__.indexes))).compile(dialect=pg)))

    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    Session = async_sessionmaker(engine, expire_on_commit=False)
    async with Session() as s:
        for i in range(1, 8):
            s.add(Run(id=i))
        s.add_all([Step(run_id=1, seq=n, output={"tool": "search", "hits": n}) for n in (2, 1)])
        await s.commit()
        print("第 1 页:", await list_runs(s, 1, 3))
        print("第 3 页:", await list_runs(s, 3, 3))
        steps = await s.scalars(select(Step).where(Step.run_id == 1).order_by(Step.seq))
        print("回放 run 1:", [(st.seq, st.output) for st in steps])
        s.add(Step(run_id=1, seq=1, output={}))
        try:
            await s.commit()
        except IntegrityError:  # 同一 run 的序号重复，被唯一索引拦住
            await s.rollback()
            print("重复序号被拒绝，run 1 仍有", await s.scalar(select(func.count(Step.id))), "步")
    await engine.dispose()


asyncio.run(main())
