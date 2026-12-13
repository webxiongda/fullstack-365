# 第 137 天 · 2027-04-29（周四）
# Reducer 与状态合并（第 20 周 · LangGraph（上））
#
# 目标：能说清 LangGraph 的状态合并规则：默认覆盖、用 Annotated 指定 reducer，会用 operator.add、add_messages 和自定义 reducer，能写并行分支再汇合
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 137 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：langgraph==1.3.2 langchain-core==1.9.4
# 参考代码：example.py（66 行，预计 33 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
