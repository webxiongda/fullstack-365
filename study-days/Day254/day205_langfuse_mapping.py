# 第 254 天 · 2027-08-31（周二）
# Langfuse 接入（第 37 周 · 可观测性与评测）
#
# 目标：能说清 Langfuse 的数据模型（trace、observation、generation、session、user、score），会用 Langfuse SDK 或纯 OTLP 两种方式接入，并在数据离开进程前做脱敏
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 254 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：opentelemetry-sdk==1.46.1
# 参考代码：example.py（59 行，预计 30 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
