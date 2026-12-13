# 第 241 天 · 2027-08-11（周三）
# 文件编辑：diff / patch 策略（第 35 周 · Coding Agent 原理）
#
# 目标：能比较整文件重写、search/replace、unified diff 三种编辑策略，用 difflib 生成补丁，并写出一个会找偏移、遇到冲突就报出行号的 apply 函数
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 241 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：只用标准库
# 参考代码：example.py（56 行，预计 28 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
