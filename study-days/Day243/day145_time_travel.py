# 第 243 天 · 2027-08-20（周五）
# 时间旅行与状态回放（第 35 周 · LangGraph 生产化）
#
# 目标：能用 get_state_history 翻出一个任务的所有 Checkpoint，从过去某一步回放，或用 update_state 改状态分叉重跑，并说清原历史为什么还在
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 243 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：langgraph==1.3.2 langgraph-checkpoint-sqlite==3.2.0
# 参考代码：example.py（62 行，预计 31 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
