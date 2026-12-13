# 第 60 天 · 2027-02-11（周四）
# Chat Completions API 与多轮消息（第 9 周 · LLM 基础原理）
#
# 目标：会用 openai SDK 调 Chat Completions，能管理多轮对话历史，看懂响应里的 finish_reason 和 usage
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 60 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：openai==3.66.0 httpx==0.29.0
# 参考代码：example.py（54 行，预计 27 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
