# 第 205 天 · 2027-07-13（周二）
# asyncio 事件循环：对照 JS Event Loop（第 30 周 · 并发与 asyncio）
#
# 目标：能对照 JS Event Loop 讲清 asyncio 事件循环怎么调度协程，并准确预测 await、create_task、call_soon 的执行顺序
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 205 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：只用标准库
# 参考代码：example.py（58 行，预计 29 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
