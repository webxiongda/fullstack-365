# 第 120 天 · 2027-04-12（周一）
# Tool Registry 设计（第 18 周 · 工具系统）
#
# 目标：用装饰器 + 类型注解实现 Tool Registry：注册时自动生成给模型看的 JSON Schema，同时记录权限等级等元数据
#
# 怎么练：
# 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
# 2. 照着 example.py 一段一段敲到本文件，不要复制粘贴
# 3. 每敲完一段保存，运行：node study-days/day.js 120 check
# 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
#
# 需要的库：pydantic==2.14.4
# 参考代码：example.py（65 行，预计 33 分钟）
#
# ↓↓↓ 从这里开始一行一行敲 ↓↓↓
#
#
