# Day 264 · JSBridge × AI：把原生能力变成端侧工具

> 第 38 周 · 实时通信与 Generative UI ｜ 阶段 P3 · Q3 · Python 双栈与 AI 工程壁垒
> 日期：2027-09-10（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：把 App 原生能力（语音、LBS、扫码、支付）封装成 Agent 可调用的端侧工具，处理权限、超时、降级和多端差异

**为什么值得学**：这是你相对纯后端/纯算法候选人的差异点：既懂 C 端多端体验，又能把原生能力接进 Agent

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
- `node study-days/day.js 264`：打开 Day 文件夹 + 练习文件
- `node study-days/day.js 264 check`：运行你的代码，和 expected.txt 比对
- `node study-days/day.js 264 answer`：卡住 20 分钟后再看参考代码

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
我是 8 年前端，正在学「第 264 天：JSBridge × AI：把原生能力变成端侧工具」，阶段目标：把 App 原生能力（语音、LBS、扫码、支付）封装成 Agent 可调用的端侧工具，处理权限、超时、降级和多端差异。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。
```

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. 端侧工具五件套是什么？
2. 为什么 Generative UI 不能下发 HTML/JS？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| JSBridge | H5/小程序与原生 App 互相调用的通道，通常用 postMessage/URL Scheme |
| 端侧工具 | 把原生能力包装成 Agent 能调用的 tool，有 schema、权限和超时 |
| 权限分级 | 定位/扫码可自动，支付/删除必须用户确认 |
| 降级 | Bridge 不可用时退回普通 UI 或提示用户手动操作 |
| 协议版本 | 端侧工具的参数和返回结构要版本化，老 App 不崩 |

**结论**：端侧工具不是“调个 Bridge 就完了”，而是**Schema + 权限 + 超时 + 降级 + 多端兼容**。模型只负责选工具，能不能执行由端上代码决定。

#### 1. 工具怎么定义

每个工具写清 name、description、JSON Schema 参数、权限级别、超时、返回结构。例如 `pay` 需要 amount、orderId，权限 dangerous；`getLocation` 只读，超时 3 秒。

#### 2. 通信模型

H5 调原生：`window.webkit.messageHandlers.xxx.postMessage`（iOS）、`window.android.xxx`（Android）、小程序 `wx.miniProgram.postMessage`。统一封装成 Promise，带 requestId、超时和错误码。

#### 3. 权限与确认

支付、扣款、删除必须弹原生确认页，展示金额/对象/后果；用户确认后带一次性 token 调 Bridge，服务端二次校验。不要只靠 H5 弹窗。

#### 4. 超时与降级

Bridge 可能不回调：设置超时，超时后返回 FALLBACK，前端展示手动操作入口。弱网、老版本 App、权限被拒都要有降级文案。

#### 5. Generative UI

模型下发结构化 Schema（卡片类型、字段、按钮 action），前端用白名单组件渲染；不要下发 HTML/JS，防 XSS。卡片按钮再触发端侧工具，形成“一句话直达服务”。

**面试这样答：**我把原生能力封装成端侧工具，每个工具有 JSON Schema、权限级别、超时和返回结构；只读工具自动执行，支付等危险工具走原生确认页和一次性 token。Bridge 超时或老版本不支持时降级到手动 UI。Generative UI 只渲染白名单 Schema，不下发 HTML，防 XSS。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.mjs` | 完整参考代码，运行输出就是课程真实输出 |
| `Day264Bridge.mjs` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 264        # 打开这一天
node study-days/day.js 264 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
node Day264Bridge.mjs
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 2 | `const bridge` |
| 18 | `const tools` |

### 分段参考（共 4 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～16 行

```javascript
// 把 App 原生能力包装成 Agent 端侧工具：schema + 权限 + 超时 + 降级
const bridge = {
  async call(method, params, timeoutMs = 50) {
    const table = {
      getLocation: () => ({ lat: 31.23, lng: 121.47 }),
      scanCode: () => ({ code: "ORDER-1024" }),
      pay: () => ({ ok: true, tradeNo: "T20261217" }),
      speak: (p) => ({ text: p.text }),
    };
    if (!table[method]) throw new Error("UNKNOWN_METHOD");
    return Promise.race([
      Promise.resolve(table[method](params)),
      new Promise((_, reject) => setTimeout(() => reject(new Error("TIMEOUT")), timeoutMs)),
    ]);
  },
};
```

#### 第 2 段 · 原文件第 18～22 行

```javascript
const tools = [
  { name: "getLocation", level: "read", schema: { type: "object", properties: {} } },
  { name: "scanCode", level: "read", schema: { type: "object", properties: {} } },
  { name: "pay", level: "dangerous", schema: { type: "object", properties: { amount: { type: "number" } } } },
];
```

#### 第 3 段 · 原文件第 24～31 行

```javascript
async function invoke(tool, params, userApproved) {
  if (tool.level === "dangerous" && !userApproved) return { status: "WAITING_HUMAN", tool: tool.name };
  try {
    return { status: "OK", tool: tool.name, data: await bridge.call(tool.name, params) };
  } catch (e) {
    return { status: "FALLBACK", tool: tool.name, reason: e.message };
  }
}
```

#### 第 4 段 · 原文件第 33～39 行

```javascript
(async () => {
  console.log(tools.map(t => t.name + ":" + t.level).join(", "));
  console.log(JSON.stringify(await invoke(tools[0], {})));
  console.log(JSON.stringify(await invoke(tools[2], { amount: 129 }, false)));
  console.log(JSON.stringify(await invoke(tools[2], { amount: 129 }, true)));
  console.log(JSON.stringify(await invoke({ name: "speak", level: "read" }, { text: "好的" })));
})();
```

### 参考输出（你的程序最后应该打印出这些）

```text
getLocation:read, scanCode:read, pay:dangerous
{"status":"OK","tool":"getLocation","data":{"lat":31.23,"lng":121.47}}
{"status":"WAITING_HUMAN","tool":"pay"}
{"status":"OK","tool":"pay","data":{"ok":true,"tradeNo":"T20261217"}}
{"status":"OK","tool":"speak","data":{"text":"好的"}}
```

## 自测题（先作答，再点开答案）

### 1. 先作答

支付工具应该怎么处理？

- A. 和定位一样自动执行
- B. 标记 dangerous，走原生确认页和一次性 token
- C. 只在前端弹窗

<details><summary>答案与解析</summary>

**正确答案：B**。支付有资金风险，必须原生确认 + 服务端二次校验，不能只靠 H5。

</details>

### 2. 先作答

Bridge 超时没有回调，最合适的处理是？

- A. 一直等
- B. 返回 FALLBACK 并提供手动操作入口
- C. 直接崩溃

<details><summary>答案与解析</summary>

**正确答案：B**。端上必须有超时和降级，不能让用户卡死。

</details>

### 3. 先作答

Generative UI 最安全的下发方式是？

- A. 下发 HTML/JS
- B. 下发白名单结构化 Schema，由前端组件渲染
- C. 让模型直接操作 DOM

<details><summary>答案与解析</summary>

**正确答案：B**。HTML/JS 有 XSS 风险；白名单 Schema 渲染可控。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. 端侧工具五件套是什么？</summary>

Schema、权限级别、超时、降级、多端兼容。

</details>

<details><summary>2. 为什么 Generative UI 不能下发 HTML/JS？</summary>

有 XSS 和任意代码执行风险；只下发白名单结构化 Schema，由前端组件渲染。

</details>

## 动手任务

1. 列出你 App/小程序里 5 个可被 AI 调用的原生能力，写 Schema 和权限级别。
2. 设计支付确认页文案和超时降级方案。
3. 画一张“用户说一句话 → Agent 选工具 → 端侧执行 → 卡片渲染”的时序图。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是多端 AI 应用面试官。我给你一个 JSBridge 端侧工具设计（粘贴），一次问一个问题：权限怎么分、超时怎么降级、多端怎么兼容、Generative UI 怎么防 XSS。不要直接给答案。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 264 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day263](../Day263/README.md) ｜ [总目录](../INDEX.md) ｜ [Day265 →](../Day265/README.md)
