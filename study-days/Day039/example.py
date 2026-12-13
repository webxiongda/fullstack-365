"""SQLAlchemy 2.0 异步 ORM：模型、一对多、预加载、聚合"""
import asyncio

from sqlalchemy import ForeignKey, String, func, select
from sqlalchemy.exc import InvalidRequestError
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, selectinload


class Base(DeclarativeBase):
    pass


class Run(Base):
    __tablename__ = "runs"
    id: Mapped[int] = mapped_column(primary_key=True)
    task: Mapped[str] = mapped_column(String(100))
    status: Mapped[str] = mapped_column(String(20), default="pending")
    # 一个 Run 有多个 Step，按 seq 排序；删除 Run 时一起删除 Step
    # raise_on_sql：禁止偷偷懒加载，忘了预加载直接报错，避免 N+1 和异步下的 MissingGreenlet
    steps: Mapped[list["Step"]] = relationship(
        back_populates="run", order_by="Step.seq",
        cascade="all, delete-orphan", lazy="raise_on_sql",
    )


class Step(Base):
    __tablename__ = "steps"
    id: Mapped[int] = mapped_column(primary_key=True)
    run_id: Mapped[int] = mapped_column(ForeignKey("runs.id"), index=True)
    seq: Mapped[int]
    action: Mapped[str] = mapped_column(String(50))
    run: Mapped[Run] = relationship(back_populates="steps")


async def main() -> None:
    # 换成 PostgreSQL 只改这一行：postgresql+asyncpg://user:pwd@host/db
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)  # 生产环境交给 Alembic
    Session = async_sessionmaker(engine, expire_on_commit=False)

    async with Session() as session:
        session.add_all([
            Run(task="写周报", steps=[Step(seq=2, action="write"), Step(seq=1, action="search")]),
            Run(task="查数据", steps=[Step(seq=1, action="sql")]),
        ])
        await session.commit()

    async with Session() as session:
        run = await session.scalar(select(Run).where(Run.id == 1))
        try:
            print(run.steps)  # 没有预加载就访问关系属性
        except InvalidRequestError as e:
            print("懒加载被拦截:", str(e).split(" due")[0])

        stmt = select(Run).options(selectinload(Run.steps)).where(Run.id == 1)
        run = await session.scalar(stmt)
        print("预加载:", run.task, [(s.seq, s.action) for s in run.steps])

        stmt = (
            select(Run.task, func.count(Step.id))
            .join(Run.steps)
            .group_by(Run.id)
            .order_by(Run.id)
        )
        print("每个 run 的步数:", (await session.execute(stmt)).all())

        run.status = "succeeded"  # 改对象属性，commit 时自动生成 UPDATE
        await session.commit()
        print("更新后:", await session.scalar(select(Run.status).where(Run.id == 1)))
    await engine.dispose()


asyncio.run(main())
