# 第 265 天 · 2027-09-04（周六）
# 项目 M38：YokeDev：编码与测试循环（第 38 周 · 系统设计（下））
#
# 目标：项目日 M38：给 YokeDev 加上编码与测试循环：Coding Agent 写代码 → Testing Agent 在沙箱里跑测试 → 失败只把测试输出交给 Fix Agent → 最多 N 轮，每轮记录 diff，超过轮数停止并给出失败原因
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 265 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：langgraph==1.3.2
# 参考代码：example.py（79 行，预计 40 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
