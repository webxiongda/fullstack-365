# 第 209 天 · 2027-07-10（周六）
# 项目 M30：全链路 Trace（第 30 周 · 可观测性）
#
# 目标：项目日 M30：给 YokeAgent 的每次 Run 生成一条完整 Trace：每次模型调用记 token 和费用，工具调用记输入和错误，Run 和 Trace 能互相跳转，敏感字段导出前脱敏，并在 Langfuse 里看到调用树
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 209 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：opentelemetry-sdk==1.46.1
# 参考代码：example.py（70 行，预计 35 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
