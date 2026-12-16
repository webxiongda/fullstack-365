# 第 234 天 · 2027-08-11（周三）
# Dockerfile 与 docker compose（第 34 周 · 异步任务与部署）
#
# 目标：能写出用 uv 的多阶段 Dockerfile 和包含 api、worker、postgres、redis 的 docker compose，说清镜像层缓存和服务之间怎么通信
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 234 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：只用标准库
# 参考代码：example.py（68 行，预计 34 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
