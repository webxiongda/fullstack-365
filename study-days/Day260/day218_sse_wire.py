# 第 260 天 · 2027-09-06（周一）
# SSE 还是 WebSocket（第 38 周 · 实时通信与 Generative UI）
#
# 目标：能说清 Agent 执行过程推送为什么首选 SSE、什么时候必须上 WebSocket，并能手写 SSE 的线上格式（data / event / id / retry / 注释行）和解析规则
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 260 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：只用标准库
# 参考代码：example.py（60 行，预计 30 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
