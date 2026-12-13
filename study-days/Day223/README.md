# Day 223 · 项目 M32：执行过程可视化

> 第 32 周 · 实时通信与前端 ｜ 阶段 P4 · Agent 工程化
> 日期：2027-07-24（周六） ｜ 类型：项目日

## 先说结论

**今天学完你要能做到**：项目日 M32：给 YokeAgent 做执行过程可视化：React + SSE 实时显示每一步、工具调用和审批按钮；事件带递增序号，断线重连用 Last-Event-ID 补发；能展开每一步的输入输出；1000 个事件不卡

**为什么值得学**：这是我前端经验的发挥点：事件协议、断线补发、长列表虚拟滚动，让用户看得见 Agent 在做什么；面试时能现场演示"断网再联网，过程一条不少"，比讲概念有力得多

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. M32 的断线补发怎么做的？
2. 审批按钮怎么保证多页面状态一致？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

今天是**项目日（3 小时）**。目标是 **M32：执行过程可视化**，技术栈 **React + SSE**。验收标准（和"项目"页一致）：① 事件带递增序号，重连时用 Last-Event-ID 补发；② 页面能展开查看每一步的输入输出；③ 审批按钮操作后状态实时更新；④ 1000 个事件的长任务页面不卡。下面 7 步按顺序做，每步都能单独提交。

**第 1 步：事件表和事件协议（20 分钟）**：按第 219 天的信封建 `run_events` 表，`(run_id, seq)` 唯一，seq 在同一个事务里取 `max(seq)+1`，或者用 Redis `INCR run:{id}:seq`。Agent 执行器里所有"发事件"都走一个 `emit()` 函数：先写表、再发布到 Redis 频道。**坑**：先发布后写表，补发时会查不到刚发出去的事件。

```
CREATE TABLE run_events (
  run_id TEXT NOT NULL, seq INTEGER NOT NULL, type TEXT NOT NULL,
  payload JSONB NOT NULL, created_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (run_id, seq)
);
```

**第 2 步：SSE 端点（30 分钟）**：`GET /runs/{id}/events` 读 `Last-Event-ID`，先订阅实时、再从表里补发 `seq > last`、再转发实时（按 seq 去掉重叠部分）。响应头 `text/event-stream`、`Cache-Control: no-cache`、`X-Accel-Buffering: no`，每 15 秒一行 `: ping`，`run.finished` 后结束响应。**坑**：客户端断开后要退出生成器，否则协程泄漏。

**第 3 步：快照接口（15 分钟）**：`GET /runs/{id}` 返回步骤列表、Run 状态、待处理审批和 `last_seq`。首屏先拉快照，再用 `last_seq` 订阅事件；收到 `reset` 也走这条路（第 220 天）。

**第 4 步：审批接口（20 分钟）**：直接用第 222 天的接口：幂等键 → 过期 → 版本 → 二次确认 → 执行，成功后 `emit(approval.resolved)` 并恢复 Agent。

**第 5 步：前端数据层（40 分钟）**：`useRunEvents(runId)`：EventSource + 队列 + rAF 批量 dispatch + 纯函数 reducer（第 221 天）。reducer 第一行按 seq 去重；发现跳号就关掉连接并带 lastSeq 重连。给 reducer 写 Vitest 单测：重复事件、未知类型、跳号、审批状态变化。

**第 6 步：时间线和审批卡片（40 分钟）**：`RunTimeline` 虚拟滚动（`@tanstack/react-virtual`），`StepItem` 用 memo，展开状态存在父组件的 `Set` 里，展开时显示 `input`（工具参数）和 `output`，大输出点开再请求详情。审批卡片按第 222 天的设计，按钮状态由 `approval.resolved` 事件驱动，**不要**在点击成功后本地直接改状态（两个来源会打架）。

**第 7 步：验证四条验收标准（15 分钟）**：

- 断线：DevTools Network 切 Offline 10 秒再恢复，看请求头里有 `Last-Event-ID`，步骤数和服务端事件表一致；再试一次"重启后端"。
- 展开：随便点开一步，能看到工具参数和返回。
- 审批：开两个标签页，一边点批准，另一边按钮自动变成"已批准"。
- 性能：假 Agent 生成 1000 个事件，Performance 面板录制，没有超过 50ms 的长任务，Profiler 里一次 flush 只重渲染 1～2 个 StepItem。

下面的代码是今天的**最小闭环**（Node 24 单文件，不需要 React）：服务端预先产生 991 个事件，客户端读到 seq=400 时断网，带 `Last-Event-ID=400` 重连，补发剩下的事件；收到审批请求后 POST 批准，服务端推出 `approval.resolved` 和 `run.finished`。最终客户端 993 个事件一个不缺不重。

**常见坑汇总**：先发布后写表导致补发缺事件；Nginx 缓冲让页面一次性刷出；点击批准后前端本地改状态，和 SSE 推来的状态打架；展开状态放在被虚拟滚动卸载的行里；组件卸载没关 EventSource，切换几次 Run 页面后连接数打满。

**面试讲法**：执行过程页面是我前端经验的发挥点。每个事件写表时分配 Run 内递增的 seq，SSE 的 id 就是 seq，断网恢复后浏览器带 Last-Event-ID 重连，服务端补发后再接实时流，前端按 seq 去重。前端用纯函数 reducer 折叠事件，按帧批量更新加虚拟滚动，1000 个事件也只渲染可视区的二三十行。审批按钮的状态完全由事件驱动，两个标签页看到的永远一致。演示时我会直接断网再联网，让面试官看到过程一条不少。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.mjs` | 完整参考代码，运行输出就是课程真实输出 |
| `day223_m32_live_run.mjs` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 223        # 打开这一天
node study-days/day.js 223 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
node day223_m32_live_run.mjs
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 4 | `const log` |
| 5 | `const subs` |
| 6 | `const emit` |
| 19 | `const server` |
| 32 | `const base` |
| 34 | `const view` |
| 35 | `function apply` |
| 70 | `const gaps` |
| 73 | `const rows` |

### 分段参考（共 7 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```javascript
// M32 最小闭环（Node 24，不联网）：SSE 服务端 + 带序号事件 + 断线用 Last-Event-ID 补发 + 审批后实时更新 + 虚拟滚动
import http from 'node:http';
```

#### 第 2 段 · 原文件第 4～17 行

```javascript
const log = [];                                  // 事件日志：seq 就是数组下标 + 1
const subs = new Set();                          // 当前在线的 SSE 连接
const emit = (e) => {
  const ev = { seq: log.length + 1, ...e };
  log.push(ev);
  for (const res of subs) res.write(`id: ${ev.seq}\nevent: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`);
  if (ev.type === 'run.finished') for (const res of subs) res.end();
};
for (let s = 1; s <= 110; s++) {                 // 预先产生 110 步 × 9 = 990 个事件，最后一步需要审批
  emit({ type: 'step.started', step_id: `s${s}` });
  for (let k = 0; k < 7; k++) emit({ type: 'llm.delta', step_id: `s${s}`, text: 'x' });
  emit({ type: 'step.finished', step_id: `s${s}`, status: 'succeeded' });
}
emit({ type: 'approval.requested', approval_id: 'a1', step_id: 's111' });
```

#### 第 3 段 · 原文件第 19～32 行

```javascript
const server = http.createServer((req, res) => {
  if (req.method === 'POST') {                   // 审批：写入结果事件，Agent 继续跑完
    emit({ type: 'approval.resolved', approval_id: 'a1', status: 'approved' });
    emit({ type: 'run.finished', status: 'succeeded' });
    return res.end('{"ok":true}');
  }
  const last = Number(req.headers['last-event-id'] || 0);
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
  for (const ev of log.slice(last)) res.write(`id: ${ev.seq}\nevent: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`);
  subs.add(res);
  req.on('close', () => subs.delete(res));      // 断开就摘掉，避免往死连接里写
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
```

#### 第 4 段 · 原文件第 34～42 行

```javascript
const view = { lastSeq: 0, received: [], approval: 'none', status: 'running' };
function apply(ev) {                             // 前端 reducer 的简化版：按 seq 去重
  if (ev.seq <= view.lastSeq) return;
  view.lastSeq = ev.seq;
  view.received.push(ev.seq);
  if (ev.type === 'approval.requested') view.approval = 'pending';
  if (ev.type === 'approval.resolved') view.approval = ev.status;
  if (ev.type === 'run.finished') view.status = ev.status;
}
```

#### 第 5 段 · 原文件第 44～59 行

```javascript
async function connect(stopAt) {
  const ctrl = new AbortController();
  const headers = view.lastSeq ? { 'Last-Event-ID': String(view.lastSeq) } : {};
  const res = await fetch(`${base}/runs/r1/events`, { headers, signal: ctrl.signal });
  let buf = '';
  try {
    for await (const chunk of res.body.pipeThrough(new TextDecoderStream())) {
      buf += chunk;
      const blocks = buf.split('\n\n');
      buf = blocks.pop();                        // 最后半块留到下次拼
      for (const b of blocks) {
        const ev = JSON.parse(b.split('\n').find((l) => l.startsWith('data: ')).slice(6));
        apply(ev);
        if (ev.seq === stopAt) { ctrl.abort(); console.log(`第 1 次连接：读到 seq=${ev.seq} 后断网`); return; }
        if (ev.type === 'approval.requested') {
          console.log(`seq=${ev.seq} 收到审批请求，页面显示按钮，用户点"批准"`);
```

#### 第 6 段 · 原文件第 60～65 行

```javascript
          await fetch(`${base}/approvals/a1/decision`, { method: 'POST' });
        }
      }
    }
  } catch (e) { if (e.name !== 'AbortError') throw e; }
}
```

#### 第 7 段 · 原文件第 67～76 行

```javascript
await connect(400);
console.log(`第 2 次连接：带 Last-Event-ID=${view.lastSeq}`);
await connect();
const gaps = view.received.some((s, i) => s !== i + 1);
console.log(`共收到 ${view.received.length} 个事件，服务端 ${log.length} 个，缺失或重复: ${gaps}`);
console.log(`审批状态 ${view.approval}，Run 状态 ${view.status}`);
const rows = Math.ceil(600 / 36) + 1 + 2 * 5;
console.log(`虚拟滚动：${log.length} 行只渲染约 ${rows} 行`);
server.closeAllConnections();
server.close();
```

### 参考输出（你的程序最后应该打印出这些）

```text
第 1 次连接：读到 seq=400 后断网
第 2 次连接：带 Last-Event-ID=400
seq=991 收到审批请求，页面显示按钮，用户点"批准"
共收到 993 个事件，服务端 993 个，缺失或重复: false
审批状态 approved，Run 状态 succeeded
虚拟滚动：993 行只渲染约 28 行
```

## 本周项目里程碑 M32

**执行过程可视化** ｜ 技术栈：React + SSE

实时显示 Agent 的每一步、工具调用和审批按钮；断线重连后补发错过的事件

验收标准：

- [ ] 事件带递增序号，重连时用 Last-Event-ID 补发
- [ ] 页面能展开查看每一步的输入输出
- [ ] 审批按钮操作后状态实时更新
- [ ] 1000 个事件的长任务页面不卡

**面试讲法**：这块是我前端经验的发挥点：事件协议、断线补发、长列表虚拟滚动，让用户看得见 Agent 在做什么。

## 自测题（先作答，再点开答案）

### 1. 先作答

# 运行今天的代码，第 2 次连接带的 Last-Event-ID 是多少？最终客户端收到多少个事件？

- A. 0；993
- B. 400；993
- C. 400；593
- D. 991；2

<details><summary>答案与解析</summary>

**正确答案：B**。第 1 次读到 seq=400 断开，第 2 次带 400 重连，补发 401～991，再收到审批后的 2 个事件，共 993 个。

</details>

### 2. 先作答

emit() 里"先发布到 Redis 频道，再写入 run_events 表"会有什么问题？

- A. 没问题
- B. 刚好在这个间隙重连的客户端查表补发时查不到这条，之后也收不到
- C. 会让 seq 变成字符串
- D. 前端会卡

<details><summary>答案与解析</summary>

**正确答案：B**。要先持久化再发布，补发和实时才能无缝衔接。

</details>

### 3. 先作答

审批卡片：用户点"批准"拿到 200 后，前端应该怎么更新按钮状态？

- A. 立刻把本地状态改成 approved，忽略后面的事件
- B. 以 SSE 推来的 approval.resolved 为准，请求成功只负责退出 submitting
- C. 刷新整个页面
- D. 等 5 秒再查一次

<details><summary>答案与解析</summary>

**正确答案：B**。状态只有一个来源（事件），多个标签页才一致，也不会和事件打架。

</details>

### 4. 先作答

怎么证明"1000 个事件的长任务页面不卡"？

- A. 自己感觉不卡
- B. Performance 录制看长任务和帧率，Profiler 看每次 flush 重渲染了几个组件
- C. 看 CPU 风扇
- D. 看 Network 面板

<details><summary>答案与解析</summary>

**正确答案：B**。验收要有数据：没有 &gt; 50ms 的长任务，每次只重渲染 1～2 个 StepItem。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. M32 的断线补发怎么做的？</summary>

事件写表时分配 Run 内递增 seq 作为 SSE id；重连带 Last-Event-ID，服务端先订阅实时再查表补发，前端 reducer 按 seq 去重；缺口太大发 reset 拉快照。

</details>

<details><summary>2. 审批按钮怎么保证多页面状态一致？</summary>

按钮状态只由 approval.resolved 事件驱动，点击请求只负责 submitting；后端幂等 + 乐观锁保证只处理一次。

</details>

## 动手任务

按上面 7 步完成 M32，提交到 YokeAgent 仓库。**验收标准**（和"项目"页一致）：① 事件带递增序号，重连时用 Last-Event-ID 补发；② 页面能展开查看每一步的输入输出；③ 审批按钮操作后状态实时更新；④ 1000 个事件的长任务页面不卡。交付：`run_events` 迁移、SSE 端点和快照接口、`web/src/features/run/`（hook、reducer 单测、时间线、审批卡片）、一段"断网再联网"的录屏 GIF、Performance 截图，README 加一节"执行过程可视化"。完成后到"项目"页填仓库链接、勾验收标准。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我完成了 YokeAgent 的 M32 执行过程可视化：事件表 + SSE 端点（Last-Event-ID 补发）+ 快照接口 + 审批接口，前端 useRunEvents、reducer、虚拟滚动时间线和审批卡片（下面粘贴关键代码和目录结构）。请按大厂 Code Review 的标准指出问题：补发有没有缝隙、多实例部署、连接泄漏、reducer 的边界情况、渲染性能、审批状态一致性、可访问性。只列问题和原因，让我自己改，不要直接给改好的代码。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 223 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day222](../Day222/README.md) ｜ [总目录](../INDEX.md) ｜ [Day224 →](../Day224/README.md)
