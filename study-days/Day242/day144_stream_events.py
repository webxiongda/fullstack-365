# 第 242 天 · 2027-08-19（周四）
# 流式事件输出（第 35 周 · LangGraph 生产化）
#
# 目标：能用 stream_mode 组合同时拿到节点完成事件、自定义进度和模型 token，并知道怎么把它们转成 SSE 推给前端
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 242 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：langgraph==1.3.2 langgraph-checkpoint-sqlite==3.2.0 langchain-core==1.9.4
# 参考代码：example.py（61 行，预计 31 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
