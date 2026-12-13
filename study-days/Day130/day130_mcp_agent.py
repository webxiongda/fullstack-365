# 第 130 天 · 2027-04-22（周四）
# MCP Client 接入 Agent（第 19 周 · MCP）
#
# 目标：能把多个 MCP Server 的工具接进自己的 Agent Loop：发现工具、转成模型的 tools 格式、按前缀路由调用、把错误回传给模型
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 130 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：mcp==2.3.0
# 参考代码：example.py（80 行，预计 40 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
