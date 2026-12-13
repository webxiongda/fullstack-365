# 第 79 天 · 2027-03-02（周二）
# pgvector：存储与 HNSW / IVFFlat 索引（第 12 周 · Embedding 与向量检索）
#
# 目标：能讲清 pgvector 怎么存向量，HNSW 和 IVFFlat 两种索引的原理、参数和取舍，会写建表、建索引和检索 SQL
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 79 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：numpy==2.5.5
# 参考代码：example.py（70 行，预计 35 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
