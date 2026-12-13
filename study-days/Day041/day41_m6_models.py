# 第 41 天 · 2027-01-23（周六）
# 项目 M6：接入 PostgreSQL（第 6 周 · PostgreSQL 与 ORM）
#
# 目标：项目日 M6：YokeAgent 接入 PostgreSQL，表结构由 Alembic 管理，Run / Step 一对多，Step 用 JSONB，列表分页、常用查询有索引
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 41 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：sqlalchemy[asyncio]==2.1.10 aiosqlite==0.22.1
# 参考代码：example.py（71 行，预计 36 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
