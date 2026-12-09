# 课程内容生成规范（给内容生成子任务）

项目根目录：`/Users/polarbear/orca/projects/桌面/fullstack-learning`
你只负责**一个文件** `web/data/days/wXX.js` 和分配给你的天数范围。**不要修改任何其他文件**（app.js、app.css、days.js、visuals.js、plan.js、tests/ 等都不许动）。

## 1. 先读这些文件（必读）

| 文件 | 看什么 |
|---|---|
| `web/data/plan.js` | 每周主题 `WEEKS`、每天的题目。第 n 天 = 第 ceil(n/7) 周；每周第 1～5 天是课程日，第 6 天项目日，第 7 天复盘日 |
| `web/data/project.js` | 每周项目日对应的里程碑 `M[周-1]`：标题、交付物、验收标准、面试讲法 |
| `web/data/days.js` | **第 1～10 天是标准样例**，格式和质量照着它来（第 6 天是项目日样例，第 7 天是复盘日样例） |
| `web/data/visuals.js` | **第 1～10 天的大图是标准样例**，只能用里面出现过的类名 |
| `web/app.css` | 大图组件的样式（`.vis` 开头的部分） |

## 2. 学员是谁

polarBear，7 年以上高级前端（React / TypeScript / Vue3），Java 零基础起步，目标是腾讯 / 阿里 / 字节 / 百度的**高级全栈 / AI 应用岗**。
- 讲解一律中文、用大白话，先结论后细节，多拿 **JS / TS / 前端** 做对比。
- 不要 AI 腔（不要"赋能、抓手、深入探讨、让我们"），不要排比堆砌。
- 内容要达到**大厂面试的深度**，但表达要让小白看懂。

## 3. 文件格式

```js
// 第 A～B 天（第 X～Y 周）
Object.assign(window.DAYS, {
  11: { goal: '...', why: '...', theory: `...`, code: {...}, quiz: [...], recall: [...], task: '...', ai: '...' },
  // ...
});
Object.assign(window.VISUALS, {
  11: `...大图 HTML...`,
  // ...
});
```

文件必须通过 `node --check`。**theory / visuals 用模板字符串时，内容里不能出现反引号和 `${`**（需要时写成 `&#96;` 或换成中文引号）。代码 `src` 建议用脚本 `JSON.stringify` 生成，避免转义出错（见第 6 节）。

## 4. 每天的字段

| 字段 | 要求 |
|---|---|
| `goal` | 一句话：今天学完能做到什么 |
| `why` | 一句话：为什么重要（面试 / 项目里的用处） |
| `theory` | HTML，详细讲解。用 `<p> <ul><li> <table> <code> <pre> <b>`，不超过约 2000 字。**课程日最后必须有** `<p><b>面试这样答：</b>……</p>`（30 秒标准回答） |
| `code` | 课程日必须有，项目日 / 复盘日可选。见第 5 节 |
| `quiz` | 课程日、项目日 ≥ 3 道；**复盘日 ≥ 5 道，覆盖本周 5 天的内容**。格式 `{ code, opts, ans, explain }`，`code` 是题干（可以是代码或问题），`ans` 是正确选项下标，选项不能重复 |
| `recall` | 2～3 张回忆卡 `[问题, 答案]`，答案一两句话，就是面试标准答案的浓缩 |
| `task` | HTML，今天的动手任务，20 分钟内能完成（项目日按 3 小时设计），说清楚交付什么 |
| `ai` | 一段给外部 AI 工具用的提示词：让 AI **提问、点评、给提示，不直接给答案** |

### 不同日子的写法
- **课程日**：按样例第 2～5、8～10 天的写法。
- **项目日**：照第 6 天的写法。`theory` 写成**分步骤指南**（5～8 步，每步说清做什么、关键点、常见坑），可以放关键代码片段；`task` 结尾提醒"到'项目'页填仓库链接、勾验收标准"。和 `project.js` 里该周里程碑保持一致。
- **复盘日**：照第 7 天的写法。`theory` 写复盘流程 + 本周知识地图；`quiz` 至少 5 道覆盖本周；`task` 写周复盘文档要求；`ai` 写一段针对本周主题的模拟面试提示词，并在 `theory` 里建议去"面试"页选哪种面试类型（项目深挖 / Java 后端八股 / 数据库与中间件 / 前端深度 / AI 应用 / 系统设计 / 行为面）。
- **第 365 天**：年度总结与下一年计划。

## 5. 代码与验证（最重要）

```js
code: { file: 'Xxx.java', verified: true, src: '...', run: 'java Xxx.java', output: '...真实输出...' }
code: { file: 'Xxx.java', verified: false, env: '需要 MySQL 8', src: '...', run: '...', output: '...预期输出...' }
```

- `verified: true` 的条件：**单文件、零依赖**，能用 `java Xxx.java`（JDK 21）或 `node xxx.mjs` / `node xxx.ts`（Node 24）直接运行，且你**已经实际运行过**，`output` 和真实输出**逐行一致**。校验器会重新运行并比对，不一致就报错。
- 输出必须**确定**：不要打印时间、随机数、hashCode、对象地址、线程交错顺序、GC 结果。并发示例用 join / CountDownLatch 后只打印最终结果。
- 需要框架或外部环境（Spring Boot、MyBatis、MySQL、Redis、Docker、MQ、真实大模型）时：
  - **优先用纯 JDK 写一个能运行的"原理模拟"**（例如：手写迷你 IoC 容器、用 `javax.crypto` 手写 JWT 签名、用 HashMap 模拟缓存穿透 / 击穿、模拟 MVCC 版本链、令牌桶限流、一致性哈希、Base62 短链），标 `verified: true`；
  - 真实框架写法放进 `theory` 的 `<pre>` 里作为参考；
  - 实在只能用框架 / SQL 时，标 `verified: false` 并写清 `env`。
- 代码不超过 80 行，有中文注释说明业务逻辑。
- 文件名和 `public class` 名一致。

## 6. 推荐工作流（每天）

1. 在 `/tmp/<你的范围>/dayN/` 写代码文件，运行，拿到真实输出。
2. 写一个 Node 脚本读取代码文件和输出，用 `JSON.stringify` 生成 `src` / `output` 字符串，拼进你的 `wXX.js`。
3. 每写完一周就跑一次校验：
   ```bash
   cd /Users/polarbear/orca/projects/桌面/fullstack-learning
   node tests/validate-days.js --from A --to B
   ```

## 7. 大图（VISUALS）规则

每天一张，顺序固定：**一句话结论 `tldr` → 生活比喻 `meta` → 1～3 个图形块 → 名词小抄 `gloss`（最后）**。

- 只能用样例里出现过的组件和类名：`tldr` `meta` `vt` `pipe`/`pn`/`ring`/`pa` `nest`/`nb`/`n1`/`n2`/`n3`/`nl` `pair`/`box`/`wrong`/`right` `duo`/`side`/`a`/`b`/`sr`/`ok`/`bad` `traps`/`trap` `cups`/`cup`/`cup-n` `mem`/`mrow`/`vars`/`var`/`ma`/`mo`/`pool`/`heap`/`zl`/`obj` `steps`/`st` `arr`/`al`/`z` `tree`/`tn`/`tk`/`top`/`shared` `gates`/`gt`/`g-in`/`g-chk`/`g-safe` `sock`/`sk-c`/`sk-p`/`sk`/`future` `rec`/`chips`/`lock` `tower`/`roof`/`fl`/`fl-l`/`fl-r`/`base` `wk`/`wd` `gloss`。用了未定义的类名校验器会报错。
- 颜色用 `style="--c:#6c8cff"` 这类变量（样例里的色值：`#6c8cff #b18cff #f5b94a #3ecf8e #ff6b6b #ff7eb6 #8b91a5`）。
- 比喻卡 `meta .txt` 不超过 80 个汉字。
- **每天换着用不同的图形组件**，不要连续几天都是同一种图。
- 名词小抄 `gloss` 三列：人话 / 术语 / 前端类比（没有类比写 `-`）。
- 不许出现 `<script>`、事件属性、外链图片。

## 8. 完成条件

```bash
node tests/validate-days.js --from A --to B
```
输出 `✅ 全部通过` 且退出码为 0。提醒（⚠️）可以有，但"课程日没有代码"要尽量避免。

完成后用 **5 行以内**汇报：文件路径、天数范围、已验证 / 未验证代码段数、校验结果、需要注意的地方。
