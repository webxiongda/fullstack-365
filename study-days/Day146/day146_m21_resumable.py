# 第 146 天 · 2027-05-08（周六）
# 项目 M21：可暂停、可恢复的 Agent（第 21 周 · LangGraph（下））
#
# 目标：项目日 M21：把 YokeAgent Runtime 升级成可暂停、可恢复的 Agent——Checkpoint 存 PostgreSQL，危险操作前 interrupt 等人工审批，进程重启后任务能继续且不重复执行工具
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 146 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：langgraph==1.3.2 langgraph-checkpoint-sqlite==3.2.0
# 参考代码：example.py（80 行，预计 40 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
