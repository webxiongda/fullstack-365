# 第 267 天 · 2027-09-06（周一）
# PostgreSQL：MVCC、隔离级别与锁（第 39 周 · 后端深度补强）
#
# 目标：能讲清 PostgreSQL 的 MVCC 版本链和快照可见性规则，说出 Read Committed、Repeatable Read、Serializable 在 PostgreSQL 里分别会出什么现象，并知道丢失更新和死锁怎么防
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 267 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：只用标准库
# 参考代码：example.py（79 行，预计 40 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
