# 第 121 天 · 2027-04-20（周二）
# Tool Calling 完整调用链（第 18 周 · 结构化输出与工具调用）
#
# 目标：能完整写出一次 Tool Calling：传 tools 定义 → 模型返回 tool_calls → 执行 → 用 tool 消息交回 → 拿到最终回答
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 121 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：openai==3.66.0 httpx==0.29.0
# 参考代码：example.py（55 行，预计 28 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
