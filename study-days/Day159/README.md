# Day 159 · 前端：流式渲染、Markdown 与停止生成

> 第 23 周 · 多轮对话与上下文工程 ｜ 阶段 P2 · Q2 · Java + AI 生产落地
> 日期：2027-05-28（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能用 fetch + ReadableStream 正确解析 SSE（跨块、中文截断），流式渲染 Markdown 时兜底未闭合代码块，并用 AbortController 停止生成且让服务端也停下

**为什么值得学**：流式体验是 AI 应用的门面，"打字机效果卡顿、代码块闪烁、停止按钮点了还在扣费"都是面试和真实项目里的高频问题；你是前端出身，这一块要讲得比纯后端候选人深

## 🧑‍🍼 保姆级带学（照着做就行）

> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：node，预计 1 小时。

### 开始前 1 分钟
- 终端输入 `node -v`，确认 ≥ 18
- 在仓库根目录运行命令
- `.mjs` 文件直接用 node 跑，不需要构建

### 手把手步骤
1. 5 分钟：读「先说结论」和今天的目标，合上资料用自己的话复述；说不清先看大图。
2. 10 分钟：读核心讲解，遇到名词查术语表，把不懂的 2 个问题写下来。
3. 25 分钟：打开 Day 文件夹，先猜代码输出并写下来，再按分段参考一行行敲；每 10 行运行一次。
4. 10 分钟：运行 check，和 expected.txt 逐行比对；不一致先看第一条差异。
5. 10 分钟：做 3 道自测题，错题写进 mistakes.md。
6. 10 分钟：完成动手任务，闭卷写 3 句总结：学了什么、哪里卡、明天先做什么。

### 复制即用命令
- `node study-days/day.js 159`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 159 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 159 answer`：卡住 20 分钟后再看参考代码

### 卡住了？常见报错
| 报错/现象 | 怎么排查 |
| --- | --- |
| `SyntaxError: Cannot use import statement outside a module` | 确认文件后缀是 .mjs，或 package.json 里 type=module |
| `ERR_MODULE_NOT_FOUND` | 检查相对路径是否带 ./ 和后缀，依赖是否安装 |
| `TypeError: Cannot read properties of undefined` | 打印上一行变量，确认对象是否为 undefined |

### 完成标准（今天算学会的证据）
- [ ] 能不看资料说出今天的目标
- [ ] 代码/任务完成并留下证据
- [ ] 3 道自测题至少对 2 道，错题已记录
- [ ] 能用自己的话向同事讲 1 分钟
- [ ] 闭卷 3 句总结写完

### 还是不会？复制这段话问 AI 教练
```text
我是 8 年前端，正在学「第 159 天：前端：流式渲染、Markdown 与停止生成」，阶段目标：能用 fetch + ReadableStream 正确解析 SSE（跨块、中文截断），流式渲染 Markdown 时兜底未闭合代码块，并用 AbortController 停止生成且让服务端也停下。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 3 个问题：

1. 前端解析 SSE 要处理哪几个坑？
2. 流式渲染 Markdown 怎么做到不卡、不闪？
3. 停止生成前后端各做什么？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| ReadableStream | fetch 返回的 res.body，可以一块一块读，不用等整个响应结束 |
| TextDecoder stream 模式 | decode(chunk, { stream: true }) 会把被切断的半个汉字留到下一块再拼，避免乱码 |
| AbortController | 浏览器和 Node 都有的取消器，abort() 后 fetch 抛 AbortError 并断开连接 |
| 增量渲染 | 每来一个 token 只更新变化的部分，不让整段 Markdown 反复从头解析 |
| 未闭合代码块 | 流到一半只来了开头的三个反引号，Markdown 会把后面所有内容都当成代码 |
| 断开检测 | 服务端发现客户端断了，就停止调用模型，不再白白消耗 token |

**结论**：前端流式三件事。**解析**：自己攒 buffer 按空行切事件，用 stream 模式解码；**渲染**：合并高频更新、只重渲染最后一块、补齐未闭合的代码块、禁止原始 HTML；**停止**：AbortController 断开连接，服务端感知断开后停止生成，已生成的内容以 stopped 状态保存。

**1. 为什么不用 EventSource**：EventSource 只能发 GET、不能自定义请求头（带不了 `Authorization`）、不能发 JSON 请求体。AI 对话要 POST 问题和会话 id，所以用 fetch 读流，或者用封装好的 `@microsoft/fetch-event-source`。

**2. 解析的三个坑（今天代码第 1 部分）**

- **一个事件被切成两块**：TCP 不按你的事件边界切，必须把收到的字符串追加到 buffer，找到 `\n\n` 才切出一个完整事件，剩下的留着。
- **一块里有多个事件**：所以要 while 循环一直切到 buffer 里没有空行。
- **中文被切在字节中间**：一个汉字 UTF-8 是 3 个字节，不带 `stream: true` 解码，半个字就变成 `�`。今天的输出里"你"变成了乱码，"好"是完整的。

**3. React 里的写法（以 React 19 + react-markdown 10 为准）**

```
function useChatStream() {
  const [text, setText] = useState('');
  const [status, setStatus] = useState<'idle' | 'streaming' | 'done' | 'stopped' | 'error'>('idle');
  const ctrlRef = useRef<AbortController | null>(null);
  const bufRef = useRef('');            // 高频 token 先攒在 ref 里

  const send = async (question: string) => {
    const ctrl = new AbortController();
    ctrlRef.current = ctrl;
    setText(''); bufRef.current = ''; setStatus('streaming');
    let raf = 0;
    const flush = () => { raf = 0; setText(bufRef.current); };   // 一帧最多渲染一次
    try {
      const res = await fetch('/api/chat/stream', {
        method: 'POST', signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ conversation_id, message: question }),
      });
      if (!res.ok) throw new Error(String(res.status));          // 流开始前的错误
      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      const parse = createParser((event, data) => {               // 今天代码里的解析器
        if (event === 'delta') {
          bufRef.current += data.text;
          if (!raf) raf = requestAnimationFrame(flush);
        }
        if (event === 'error') setStatus('error');
      });
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parse(decoder.decode(value, { stream: true }));
      }
      setStatus(s => (s === 'error' ? s : 'done'));
    } catch (e) {
      setStatus((e as Error).name === 'AbortError' ? 'stopped' : 'error');
    } finally {
      cancelAnimationFrame(raf); setText(bufRef.current);       // 最后一次补齐
    }
  };
  const stop = () => ctrlRef.current?.abort();
  return { text, status, send, stop };
}

// 渲染：只认 Markdown，不认原始 HTML；图片只允许白名单域名（昨天的外传问题）
const safeUrl = (url: string) =>
  url.startsWith('/') || url.startsWith('https://cdn.yoke.dev/') ? url : '';
const Answer = memo(({ text }: { text: string }) => (
  <div className="md">
    <Markdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]} urlTransform={safeUrl}>
      {safeMarkdown(text)}
    </Markdown>
  </div>
));
```

**4. 渲染性能**

- 模型一秒可能吐 50 个 token，每个都 setState 会让 Markdown 每秒解析 50 次。用 ref 攒、`requestAnimationFrame` 一帧合并一次（也可以用 `useDeferredValue`）。
- 长回答按空行切成段落，已经结束的段落用 `memo` 缓存，只有最后一段在变；代码高亮也只对已闭合的代码块做。
- 未闭合代码块：今天的 `safeMarkdown` 数一下三个反引号出现几次，奇数就临时补一个结尾，避免页面整段变成代码样式又闪回来。
- 自动滚动：用户在底部时跟随新内容滚动；用户往上翻了就停止跟随，显示"回到底部"按钮。
- react-markdown 默认不渲染原始 HTML，**不要随手加 rehype-raw**；确实需要时配 rehype-sanitize。

**5. 停止生成要两端配合**

1. 前端 `abort()`：fetch 抛 `AbortError`，连接断开，状态改成 stopped，已经显示的内容保留。
2. 服务端感知断开：Starlette 的 StreamingResponse 在客户端断开时会中断生成器（取消任务或在下一次发送时报错，取决于服务器支持的 ASGI 版本）。所以**把"更新消息状态为 stopped、记录用量"写在生成器的 finally 里**，哪种方式都能执行到。断开后上游模型请求也要跟着关掉，否则模型还在生成、还在计费。
3. 落库：消息带 status 字段（第 155 天），stopped 的消息前端显示"已停止"和"继续生成 / 重新生成"按钮。

今天代码第 2 部分：服务端每发一个 token，要等客户端处理完才发下一个（假时钟，让输出和机器快慢无关）。客户端在第 6 个 token 时 abort，服务端随即收到连接关闭，停在 6/8。

**在 YokeAgent 里**：对话页和 Agent 运行详情页（实时显示每一步的思考、工具调用）共用同一个流式 hook，只是事件类型更多；"停止"按钮在 Agent 场景里还要把取消信号传给正在执行的工具（第 28 周）。

**面试这样答：**我用 fetch 加 ReadableStream 读 SSE，因为 EventSource 不能 POST 也不能带鉴权头。解析时自己维护 buffer 按空行切事件，用 TextDecoder 的 stream 模式防止中文被切成乱码。渲染上 token 先攒在 ref 里，每帧合并一次 setState，已结束的段落 memo 缓存，未闭合的代码块临时补齐；Markdown 禁用原始 HTML，图片只允许白名单域名。停止生成用 AbortController，服务端在生成器的 finally 里把消息标记为 stopped 并关闭上游请求，避免继续计费。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.mjs` | 完整参考代码，运行输出就是课程真实输出 |
| `day103_stream_stop.mjs` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 159        # 打开这一天
node study-days/day.js 159 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
node day103_stream_stop.mjs
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 6 | `const TOKENS` |
| 7 | `const pace` |
| 9 | `const closedPromise` |
| 11 | `const server` |
| 21 | `function createParser` |
| 37 | `const safeMarkdown` |
| 40 | `const bytes` |
| 41 | `const parts` |
| 42 | `const naive` |
| 43 | `const decoder` |
| 44 | `const streamed` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～4 行

```javascript
// 前端流式三件事：SSE 分块解析、未闭合 Markdown 兜底、停止生成（AbortController）
// Node 24 自带 fetch / ReadableStream，和浏览器里的写法一致
import http from 'node:http';
import { EventEmitter } from 'node:events';
```

#### 第 2 段 · 原文件第 6～9 行

````javascript
const TOKENS = ['## 结论\n', '用 ', '**AbortController**', ' 停止生成。\n\n', '```js\n', 'ctrl.abort()', '\n```\n', '完毕'];
const pace = new EventEmitter(); // 假时钟：客户端处理完一个 token 才放行下一个，输出和机器快慢无关
let serverClosed;
const closedPromise = new Promise(r => (serverClosed = r));
````

#### 第 3 段 · 原文件第 11～18 行

```javascript
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no' });
  let i = 0;
  const send = () => i < TOKENS.length ? res.write(`data: ${JSON.stringify({ delta: TOKENS[i++] })}\n\n`) : res.end('event: done\ndata: {}\n\n');
  res.on('close', () => { pace.off('next', send); serverClosed(`服务端：连接断开，生成到 ${i}/${TOKENS.length} 就停，不再消耗 token`); });
  pace.on('next', send);
  send();
});
```

#### 第 4 段 · 原文件第 20～34 行

```javascript
// SSE 解析：TCP 分块不按事件边界切，必须自己攒 buffer，按空行切出完整事件
function createParser(onEvent) {
  let buf = '';
  return chunk => {
    buf += chunk;
    let idx;
    while ((idx = buf.indexOf('\n\n')) >= 0) {
      const raw = buf.slice(0, idx);
      buf = buf.slice(idx + 2);
      const event = raw.match(/^event: (.*)$/m)?.[1] ?? 'message';
      const data = raw.split('\n').filter(l => l.startsWith('data: ')).map(l => l.slice(6)).join('\n');
      onEvent(event, JSON.parse(data));
    }
  };
}
```

#### 第 5 段 · 原文件第 36～37 行

````javascript
// Markdown 兜底：流到一半代码块还没闭合时，临时补上 ```，避免整页样式错乱
const safeMarkdown = text => ((text.match(/```/g) || []).length % 2 ? text + '\n```' : text);
````

#### 第 6 段 · 原文件第 39～46 行

```javascript
// 1. 离线验证解析器：一个事件被拆成两块、中文被切在字节中间
const bytes = Buffer.from('data: {"delta":"你好"}\n\n');
const parts = [bytes.subarray(0, 17), bytes.subarray(17)];
const naive = parts.map(p => new TextDecoder().decode(p)).join('');
const decoder = new TextDecoder();
const streamed = parts.map(p => decoder.decode(p, { stream: true })).join('');
console.log('不带 stream:true 解码：', JSON.stringify(naive.trim()));
createParser((e, d) => console.log('带 stream:true + buffer：', e, d.delta))(streamed);
```

#### 第 7 段 · 原文件第 48～63 行

```javascript
// 2. 真实走一遍 HTTP 流，第 6 个 token 时用户点了"停止"
server.listen(0, '127.0.0.1', async () => {
  const ctrl = new AbortController();
  const res = await fetch(`http://127.0.0.1:${server.address().port}/chat`, { signal: ctrl.signal });
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let text = '', n = 0, stopped = false;
  const parse = createParser((event, data) => {
    if (event !== 'message' || stopped) return;
    text += data.delta;
    n += 1;
    if (n === 4 || n === 6) console.log(`第 ${n} 个 token 后渲染：`, JSON.stringify(safeMarkdown(text)));
    if (n === 6) { stopped = true; ctrl.abort(); } else pace.emit('next');
  });
  try {
    for (;;) {
```

#### 第 8 段 · 原文件第 64～73 行

```javascript
      const { done, value } = await reader.read();
      if (done) break;
      parse(dec.decode(value, { stream: true }));
    }
  } catch (e) {
    console.log(`客户端：${e.name}，保留已生成内容，消息状态记为 stopped`);
  }
  console.log(await closedPromise);
  server.close();
});
```

### 参考输出（你的程序最后应该打印出这些）

````text
不带 stream:true 解码： "data: {\"delta\":\"���好\"}"
带 stream:true + buffer： message 你好
第 4 个 token 后渲染： "## 结论\n用 **AbortController** 停止生成。\n\n"
第 6 个 token 后渲染： "## 结论\n用 **AbortController** 停止生成。\n\n```js\nctrl.abort()\n```"
客户端：AbortError，保留已生成内容，消息状态记为 stopped
服务端：连接断开，生成到 6/8 就停，不再消耗 token
````

## 自测题（先作答，再点开答案）

### 1. 看代码，猜输出

```python
// 运行今天的代码
const parts = [bytes.subarray(0, 17), bytes.subarray(17)];
parts.map(p => new TextDecoder().decode(p)).join('')
// 输出里"你好"变成了什么？
```

- A. 你好
- B. ���好
- C. 乱码，两个字都坏了

<details><summary>答案与解析</summary>

**正确答案：B**。"你"的 3 个字节被切开，每块各自解码就成了替换字符；"好"完整地落在第二块里。用同一个 decoder 加 stream: true 就正常。

</details>

### 2. 看代码，猜输出

````python
// 第 6 个 token 后渲染
safeMarkdown('...```js\nctrl.abort()')
````

- A. 删掉代码块
- B. 原样返回
- C. 末尾补上 \n```，让代码块先闭合

<details><summary>答案与解析</summary>

**正确答案：C**。三个反引号出现奇数次说明代码块还没闭合，临时补一个结尾，等真正的结尾来了再用原文。

</details>

### 3. 先作答

客户端在第 6 个 token 时 abort()，今天代码里服务端最后打印的是？

- A. 生成到 6/8 就停，不再消耗 token
- B. 服务端不知道客户端断开了
- C. 生成到 8/8

<details><summary>答案与解析</summary>

**正确答案：A**。连接断开触发 res 的 close 事件，服务端停止发送；真实项目里还要关掉上游模型请求。

</details>

### 4. 先作答

AI 对话为什么一般不用浏览器原生 EventSource？

- A. EventSource 不支持中文
- B. 只支持 GET，不能带 Authorization 请求头和 JSON 请求体
- C. EventSource 已经被浏览器废弃

<details><summary>答案与解析</summary>

**正确答案：B**。所以用 fetch + ReadableStream，或者 @microsoft/fetch-event-source。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 前端解析 SSE 要处理哪几个坑？</summary>

事件被切成多块（攒 buffer 按空行切）、一块里多个事件（循环切）、中文被切在字节中间（TextDecoder stream 模式）。

</details>

<details><summary>2. 流式渲染 Markdown 怎么做到不卡、不闪？</summary>

token 攒在 ref 里每帧合并一次更新；已完成段落 memo 缓存；未闭合代码块临时补齐；禁用原始 HTML、图片走白名单。

</details>

<details><summary>3. 停止生成前后端各做什么？</summary>

前端 AbortController.abort()，状态改 stopped 并保留已显示内容；服务端在生成器 finally 里标记 stopped、记录用量、关闭上游模型请求。

</details>

## 动手任务

改今天的 .mjs：① 让服务端的某个 token 带一个未闭合的行内代码（只有一个反引号），给 `safeMarkdown` 加上行内代码的兜底；② 把"停止"改成在收到第 3 个 token 时触发，确认服务端停在 3/8；③ 在 React 项目里实现第 3 节的 `useChatStream`，对接上周的流式接口，录一段 10 秒的屏：生成中点停止，内容保留、按钮变成"重新生成"。交付：代码 + 输出 + 录屏。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
我是 8 年前端，今天学了 AI 对话的流式渲染：fetch 读 SSE、TextDecoder stream 模式、rAF 合并更新、未闭合代码块、Markdown 安全、AbortController 停止生成。请你扮演大厂前端面试官，围绕"做一个 ChatGPT 式的对话界面"连环追问性能、安全、异常和体验细节，每个话题追问 2～3 层。一次只问一个问题，等我回答后再点评，不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 3 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 159 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day158](../Day158/README.md) ｜ [总目录](../INDEX.md) ｜ [Day160 →](../Day160/README.md)
