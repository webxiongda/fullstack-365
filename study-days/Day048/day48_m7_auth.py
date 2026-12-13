# 第 48 天 · 2027-01-30（周六）
# 项目 M7：用户、JWT 与 RBAC（第 7 周 · 鉴权与 Redis）
#
# 目标：项目日 M7：给 YokeAgent 加上注册登录、JWT 鉴权、管理员 / 成员角色、多租户隔离，用 Redis 做缓存和登录限流
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 48 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：fastapi==0.167.0 httpx==0.29.0 pyjwt==2.15.1 pydantic==2.14.4
# 参考代码：example.py（71 行，预计 36 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
