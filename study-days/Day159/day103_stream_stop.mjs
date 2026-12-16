// 第 159 天 · 2027-05-28（周五）
// 前端：流式渲染、Markdown 与停止生成（第 23 周 · 多轮对话与上下文工程）
//
// 目标：能用 fetch + ReadableStream 正确解析 SSE（跨块、中文截断），流式渲染 Markdown 时兜底未闭合代码块，并用 AbortController 停止生成且让服务端也停下
//
// 怎么练：
// 1. 先读同目录 README.md 的「核心讲解」和「分段参考」
// 2. 照着 example.mjs 一段一段敲到本文件，不要复制粘贴
// 3. 每敲完一段保存，运行：node study-days/day.js 159 check
// 4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练
//
// 需要的库：只用标准库
// 参考代码：example.mjs（73 行，预计 37 分钟）
//
// ↓↓↓ 从这里开始一行一行敲 ↓↓↓
//
//
