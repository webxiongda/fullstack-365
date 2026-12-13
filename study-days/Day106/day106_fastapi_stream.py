# 第 106 天 · 2027-03-29（周一）
# React + FastAPI 流式全链路（第 16 周 · AI 全栈整合）
#
# 目标：能设计一套流式事件协议，用 FastAPI StreamingResponse 实现带鉴权、落库、引用和错误事件的流式接口，并和 React 前端、Nginx 串成完整链路
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 106 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：fastapi==0.167.0 httpx==0.29.0
# 参考代码：example.py（75 行，预计 38 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
