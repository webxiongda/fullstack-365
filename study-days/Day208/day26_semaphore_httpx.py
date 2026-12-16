# 第 208 天 · 2027-07-16（周五）
# Semaphore 并发上限与 httpx 异步请求（第 30 周 · 并发与 asyncio）
#
# 目标：用 Semaphore 给并发加上限，用 httpx.AsyncClient 发异步请求并正确处理超时和错误状态码，用 MockTransport 写不依赖网络的测试
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 208 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：httpx==0.29.0
# 参考代码：example.py（59 行，预计 30 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
