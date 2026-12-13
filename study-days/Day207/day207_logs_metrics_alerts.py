# 第 207 天 · 2027-07-08（周四）
# 日志、指标与告警（第 30 周 · 可观测性）
#
# 目标：能分清日志、指标、Trace 各自回答什么问题，写出带 run_id 的结构化日志，用 OpenTelemetry Metrics 记录计数器和延迟直方图，并设计"持续 N 个窗口才触发"的告警规则
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 207 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：opentelemetry-sdk==1.46.1
# 参考代码：example.py（68 行，预计 34 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
