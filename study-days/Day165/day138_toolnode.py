# 第 165 天 · 2027-06-03（周四）
# 工具调用节点与子图（第 24 周 · LangGraph 可控工作流）
#
# 目标：能用 ToolNode + tools_condition 搭出"模型 → 工具 → 模型"的工具调用循环，看懂 AIMessage.tool_calls 和 ToolMessage 的结构，正确配置工具错误处理
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 165 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：langgraph==1.3.2 langchain-core==1.9.4
# 参考代码：example.py（61 行，预计 31 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
