# 第 236 天 · 2027-08-13（周五）
# GitHub Actions CI 与部署到 ECS（第 34 周 · 异步任务与部署）
#
# 目标：能写出 GitHub Actions 工作流：push 到 main 自动跑 ruff + pytest，通过后构建镜像并部署到 ECS，最后做冒烟检查和失败回滚
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 236 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：只用标准库
# 参考代码：example.py（58 行，预计 29 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
