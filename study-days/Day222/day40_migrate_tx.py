# 第 222 天 · 2027-07-30（周五）
# Alembic 迁移与事务（第 32 周 · PostgreSQL 与 ORM）
#
# 目标：理解 Alembic 迁移的 upgrade / downgrade 机制，会用事务和保存点保证多步写入的原子性
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 222 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：sqlalchemy==2.1.10 alembic==1.20.1
# 参考代码：example.py（75 行，预计 38 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
