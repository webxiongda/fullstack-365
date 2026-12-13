# 第 25 天 · 2027-01-07（周四）
# 超时、取消与 TaskGroup（第 4 周 · 并发与 asyncio）
#
# 目标：会给协程加超时、手动取消任务并在 finally 里释放资源，用 TaskGroup 实现"一个失败全部取消"
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 25 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：只用标准库
# 参考代码：example.py（71 行，预计 36 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
