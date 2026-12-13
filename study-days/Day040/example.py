"""Alembic 迁移原理（用 alembic.operations 手动跑 upgrade / downgrade）+ 事务与保存点"""
import sqlalchemy as sa
from alembic.migration import MigrationContext
from alembic.operations import Operations

engine = sa.create_engine("sqlite://")


# 每个迁移 = 版本号 + upgrade + downgrade，和 alembic/versions/*.py 里的结构一样
def v1_up(op: Operations) -> None:
    op.create_table("agents", sa.Column("id", sa.Integer, primary_key=True),
                    sa.Column("name", sa.String(50), nullable=False))


def v1_down(op: Operations) -> None:
    op.drop_table("agents")


def v2_up(op: Operations) -> None:
    op.add_column("agents", sa.Column("model", sa.String(50), server_default="deepseek-chat"))


def v2_down(op: Operations) -> None:
    with op.batch_alter_table("agents") as batch:  # SQLite 改表要用 batch 模式
        batch.drop_column("model")


MIGRATIONS = [("a1_create_agents", v1_up, v1_down), ("b2_add_model", v2_up, v2_down)]


def migrate(conn: sa.Connection, target: int) -> None:
    """target = 要升到 / 降到第几个版本（0 表示全部撤销）"""
    conn.execute(sa.text("CREATE TABLE IF NOT EXISTS alembic_version (version_num VARCHAR(32))"))
    row = conn.execute(sa.text("SELECT version_num FROM alembic_version")).scalar()
    current = [m[0] for m in MIGRATIONS].index(row) + 1 if row else 0
    op = Operations(MigrationContext.configure(conn))
    for i in range(current, target):  # 升级：按顺序执行 upgrade
        MIGRATIONS[i][1](op)
    for i in range(current - 1, target - 1, -1):  # 降级：倒序执行 downgrade
        MIGRATIONS[i][2](op)
    conn.execute(sa.text("DELETE FROM alembic_version"))
    if target:
        conn.execute(sa.text("INSERT INTO alembic_version VALUES (:v)"), {"v": MIGRATIONS[target - 1][0]})
    cols = [c["name"] for c in sa.inspect(conn).get_columns("agents")] if target else []
    print(f"迁移到 {target}: version={MIGRATIONS[target - 1][0] if target else None} 列={cols}")


with engine.begin() as conn:  # begin()：块内全部成功才提交
    migrate(conn, 2)
    migrate(conn, 1)
    migrate(conn, 2)

insert = sa.text("INSERT INTO agents (name) VALUES (:n)")
count = sa.text("SELECT count(*) FROM agents")
try:
    with engine.begin() as conn:
        conn.execute(insert, {"n": "planner"})
        conn.execute(insert, {"n": None})  # 违反 NOT NULL，整个事务回滚
except sa.exc.IntegrityError:
    print("事务失败已回滚")
with engine.connect() as conn:
    print("回滚后行数:", conn.execute(count).scalar())

with engine.begin() as conn:
    conn.execute(insert, {"n": "planner"})
    try:
        with conn.begin_nested():  # SAVEPOINT：只撤销这一小段
            conn.execute(insert, {"n": "coder"})
            raise ValueError("工具调用失败")
    except ValueError:
        print("保存点回滚，外层事务继续")
    print("提交前行数:", conn.execute(count).scalar())
with engine.connect() as conn:
    rows = conn.execute(sa.text("SELECT name, model FROM agents")).all()
    print("最终数据:", rows)
