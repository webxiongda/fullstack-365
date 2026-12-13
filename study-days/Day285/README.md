# Day 285 · 前端工程化与 Monorepo

> 第 41 周 · 前端深度复盘 ｜ 阶段 P5 · YokeDev × 系统设计 × 包装
> 日期：2027-09-24（周五） ｜ 类型：课程日

## 先说结论

**今天学完你要能做到**：能讲清前端 Monorepo 的三件核心事（依赖管理、任务编排、边界治理）：pnpm workspace 和严格 node_modules、按依赖图拓扑排序并行构建、受影响范围和内容哈希缓存，并用模拟代码演示 Turborepo 的工作原理

**为什么值得学**：资深前端面试常问"你们的工程化怎么做、Monorepo 怎么管"；YokeAgent 的控制台、文档站、共享 UI 和 SSE 客户端放在一个仓库里，CI 只构建受影响的包

## 30 秒判断：今天要不要细读

先不看答案，试着回答下面 2 个问题：

1. Monorepo 工具链要解决哪三件事？
2. Turborepo 的缓存键由什么组成？

都能说清 → 直接跳到「代码」和「自测题」，用输出验证；说不清 → 按顺序读「核心讲解」。

## 核心讲解

| 名词 | 一句话人话解释 |
| --- | --- |
| pnpm workspace | 一个仓库多个包，用 pnpm-workspace.yaml 声明包的位置，包之间用 `workspace:*` 互相引用 |
| 幽灵依赖 | 没写在自己 package.json 里却能 import 到的包（被别的包带进来、提升到根目录的），换个环境就挂 |
| 任务图 | "build 之前要先 build 依赖包"这样的关系画成的有向无环图，按拓扑顺序执行 |
| 受影响范围 affected | 改了某个包，所有直接、间接依赖它的包 |
| 内容哈希缓存 | 把任务的输入（源码、依赖的哈希、环境变量）算成哈希，命中就直接复用上次的产物和日志 |
| catalog | pnpm 的统一版本表，所有包写 `catalog:`，版本只在一处维护 |

**结论**：Monorepo 的价值是**改一处、所有用到的地方一起验证**，代价是仓库越大构建越慢、边界越容易乱。所以工具链要解决三件事：依赖装得快且严格（pnpm），任务只跑该跑的且能复用（Turborepo / Nx 的任务图、affected、缓存），包之间的依赖方向受约束（lint 规则、循环依赖检测）。

#### 1. 依赖管理：为什么是 pnpm

- 所有版本的包只在全局内容寻址存储里存一份，项目里是硬链接，装得快、省磁盘。
- node_modules 顶层只放自己声明的依赖，其余在 `.pnpm` 目录里用软链接组织，**没声明就 import 不到**，从根上消灭幽灵依赖。npm / yarn v1 的扁平结构做不到。
- `workspace:*` 引用本地包，发布时自动替换成真实版本号；catalog 统一 React、TypeScript 等公共依赖的版本，避免一个仓库里装三个 React。

#### 2. 任务编排：Turborepo 在做什么

```
// turbo.json（Turborepo 2.x，字段名是 tasks）
{
  "tasks": {
    "build": { "dependsOn": ["^build"], "outputs": ["dist/**"], "env": ["VITE_API_URL"] },
    "test":  { "dependsOn": ["build"], "inputs": ["src/**", "test/**"] },
    "lint":  {}
  }
}
// CI 里只跑和 main 相比受影响的包
// pnpm turbo run build test --filter="...[origin/main]"
```

- `"^build"` 表示"先跑我依赖的包的 build"，Turborepo 据此建任务图，同一层并行。今天代码分出 4 层，第 3 层的 sse-client 和 ui 可以并行。
- **缓存键**由包的输入文件、依赖包的缓存键、声明的环境变量、任务配置一起算出来。今天代码第二次构建全部 HIT；只改 sse-client 后，它和依赖它的 console 是 MISS，ui、docs 仍然 HIT。**坑**：影响产物的环境变量没写进 `env`，换了 API 地址还命中旧缓存，线上请求打到测试环境。
- **远程缓存**：缓存放到共享存储，同事和 CI 之间复用，一个人构建过的别人直接下载产物。
- Nx 思路相同，额外提供代码生成器和模块边界规则；小团队 Turborepo 配置更少。

#### 3. 边界治理

- 依赖方向只能 apps → packages，packages 之间分层（ui 可以用 utils，utils 不能用 ui），用 ESLint 的 import 规则或 Nx 的 tags 约束；循环依赖在 CI 里直接报错（今天代码最后一段）。
- TypeScript：用 project references（`tsc -b`）增量检查，或者内部包直接导出 TS 源码、由应用的构建工具编译（"内部包"模式，省掉每个包的构建步骤）。
- 前后端契约：从 FastAPI 的 OpenAPI 生成 TS 类型放进 `packages/types`，后端改字段前端类型检查马上报错。
- 版本发布：对外发布的包用 changesets 记录变更、生成 CHANGELOG、按依赖关系一起升版本。

#### Monorepo 还是多仓库

| 维度 | Monorepo | 多仓库 |
| --- | --- | --- |
| 跨包改动 | 一个 PR 原子提交，一起测试 | 先发包再升版本，多个 PR |
| CI 速度 | 依赖 affected 和缓存，没配好会很慢 | 每个仓库小而快 |
| 权限 | 粗，要用 CODEOWNERS 细分 | 天然隔离 |
| 适合 | 共享代码多、团队协作紧的产品 | 团队独立、发布节奏差异大 |

**YokeAgent 里用在哪**：前端仓库 `apps/console`、`apps/docs`，`packages/ui`、`packages/sse-client`（第 283 天的流式解析）、`packages/types`（从 OpenAPI 生成）；CI 用 `--filter="...[origin/main]"` 只构建受影响的包，远程缓存让 PR 构建从几分钟降到几十秒。

**面试这样答：**我们的 Monorepo 用 pnpm workspace 加 Turborepo。pnpm 用内容寻址存储和严格的 node_modules，装得快而且没有幽灵依赖，公共依赖用 catalog 统一版本。Turborepo 按 dependsOn 建任务图，拓扑排序后同层并行，缓存键由源码、依赖包的哈希和声明的环境变量算出来，命中就直接复用产物，CI 里只跑和主干相比受影响的包，再配远程缓存。边界上限制依赖方向只能从应用到公共包，循环依赖在 CI 里报错，前后端类型从 OpenAPI 生成。踩过的坑是影响产物的环境变量没声明，导致命中了错误的缓存。

## 代码：一行一行敲

这个文件夹里的四个文件各管一件事：

| 文件 | 作用 |
| --- | --- |
| `README.md` | 讲解、分段参考、自测、任务（就是本页） |
| `example.mjs` | 完整参考代码，运行输出就是课程真实输出 |
| `day285_monorepo.mjs` | **你的练习文件**，从空行开始自己敲 |
| `expected.txt` | 期望输出，check 时逐行比对 |

```bash
node study-days/day.js 285        # 打开这一天
node study-days/day.js 285 check  # 运行你的代码并和 expected.txt 比对
```

需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：

```bash
node day285_monorepo.mjs
```

### 代码地图（先知道每一段在干什么）

| 行 | 内容 |
| --- | --- |
| 5 | `const pkgs` |
| 15 | `function levels` |
| 35 | `function affected` |
| 48 | `const cache` |
| 49 | `function build` |

### 分段参考（共 8 段，建议每段敲完保存一次）

#### 第 1 段 · 原文件第 1～2 行

```javascript
// 原理模拟：Monorepo 任务编排的三件事：拓扑排序分层并行、受影响范围、内容哈希缓存（类似 Turborepo / Nx）
import { createHash } from 'node:crypto';
```

#### 第 2 段 · 原文件第 4～12 行

```javascript
// YokeAgent 前端仓库：apps 依赖 packages，箭头方向是"我依赖谁"
const pkgs = {
  '@yoke/tsconfig': { deps: [], src: 'strict: true' },
  '@yoke/utils': { deps: ['@yoke/tsconfig'], src: 'export const sleep = ...' },
  '@yoke/sse-client': { deps: ['@yoke/utils'], src: 'export function parseSSE() {}' },
  '@yoke/ui': { deps: ['@yoke/utils'], src: 'export const Button = ...' },
  'console': { deps: ['@yoke/ui', '@yoke/sse-client'], src: 'App.tsx' },
  'docs': { deps: ['@yoke/ui'], src: 'index.md' },
};
```

#### 第 3 段 · 原文件第 14～29 行

```javascript
// 1) 拓扑排序分层：同一层之间没有依赖，可以并行 build（Kahn 算法，层内按名字排序保证确定）
function levels(graph) {
  const indeg = Object.fromEntries(Object.keys(graph).map(k => [k, graph[k].deps.length]));
  const out = [];
  let layer = Object.keys(indeg).filter(k => indeg[k] === 0).sort();
  let seen = 0;
  while (layer.length) {
    out.push(layer); seen += layer.length;
    const nextLayer = [];
    for (const [k, v] of Object.entries(graph)) if (indeg[k] > 0 && v.deps.some(d => layer.includes(d))) {
      indeg[k] -= v.deps.filter(d => layer.includes(d)).length;
      if (indeg[k] === 0) nextLayer.push(k);
    }
    layer = nextLayer.sort();
  }
  if (seen < Object.keys(graph).length) throw new Error('存在循环依赖，无法排序的包：' + Object.keys(indeg).filter(k => indeg[k] > 0).sort().join(', '));
```

#### 第 4 段 · 原文件第 30～32 行

```javascript
  return out;
}
levels(pkgs).forEach((l, i) => console.log(`第 ${i + 1} 层（可并行）: ${l.join(', ')}`));
```

#### 第 5 段 · 原文件第 34～45 行

```javascript
// 2) 受影响范围：改了某个包，所有直接或间接依赖它的包都要重新 build / test
function affected(changed) {
  const result = new Set([changed]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const [k, v] of Object.entries(pkgs)) if (!result.has(k) && v.deps.some(d => result.has(d))) { result.add(k); grew = true; }
  }
  return [...result].sort();
}
console.log('改了 @yoke/sse-client，受影响:', affected('@yoke/sse-client').join(', '));
console.log('改了 @yoke/ui，受影响:', affected('@yoke/ui').join(', '));
```

#### 第 6 段 · 原文件第 47～62 行

```javascript
// 3) 缓存键 = 自己源码 + 依赖包的缓存键 + 影响产物的环境变量，任何一项变了才重新执行
const cache = new Map();
function build(env) {
  const keys = {}, report = [];
  for (const name of levels(pkgs).flat()) {
    const h = createHash('sha256').update(pkgs[name].src).update(env);
    for (const d of pkgs[name].deps) h.update(keys[d]);
    keys[name] = h.digest('hex').slice(0, 8);
    report.push(`${name}:${cache.has(keys[name]) ? 'HIT' : 'MISS'}`);
    cache.set(keys[name], `dist of ${name}`);
  }
  return report.join(' ');
}
console.log('首次构建  ', build('API_URL=prod'));
console.log('什么都没改', build('API_URL=prod'));
pkgs['@yoke/sse-client'].src += ' // 支持 Last-Event-ID';
```

#### 第 7 段 · 原文件第 63 行

```javascript
console.log('改 sse-client', build('API_URL=prod'));
```

#### 第 8 段 · 原文件第 65～67 行

```javascript
// 4) 循环依赖要在 CI 里直接报错
pkgs['@yoke/utils'].deps.push('console');
try { levels(pkgs); } catch (e) { console.log(e.message); }
```

### 参考输出（你的程序最后应该打印出这些）

```text
第 1 层（可并行）: @yoke/tsconfig
第 2 层（可并行）: @yoke/utils
第 3 层（可并行）: @yoke/sse-client, @yoke/ui
第 4 层（可并行）: console, docs
改了 @yoke/sse-client，受影响: @yoke/sse-client, console
改了 @yoke/ui，受影响: @yoke/ui, console, docs
首次构建   @yoke/tsconfig:MISS @yoke/utils:MISS @yoke/sse-client:MISS @yoke/ui:MISS console:MISS docs:MISS
什么都没改 @yoke/tsconfig:HIT @yoke/utils:HIT @yoke/sse-client:HIT @yoke/ui:HIT console:HIT docs:HIT
改 sse-client @yoke/tsconfig:HIT @yoke/utils:HIT @yoke/sse-client:MISS @yoke/ui:HIT console:MISS docs:HIT
存在循环依赖，无法排序的包：@yoke/sse-client, @yoke/ui, @yoke/utils, console, docs
```

## 自测题（先作答，再点开答案）

### 1. 先作答

// 运行今天的代码，只改了 @yoke/sse-client 之后再构建，哪些是 MISS？

- A. 只有 @yoke/sse-client
- B. @yoke/sse-client 和 console
- C. 全部 6 个包

<details><summary>答案与解析</summary>

**正确答案：B**。console 依赖 sse-client，依赖的缓存键变了它的键也变；ui、docs 不依赖它，仍然 HIT。

</details>

### 2. 先作答

turbo.json 里 "dependsOn": ["^build"] 的意思是？

- A. 先跑本包的 build 再跑别的
- B. 先跑所有依赖包的 build
- C. 只在 main 分支跑 build

<details><summary>答案与解析</summary>

**正确答案：B**。^ 表示依赖包上的同名任务，这是任务图的来源。

</details>

### 3. 先作答

换了 VITE_API_URL 重新构建，结果用的还是旧地址，最可能的原因？

- A. pnpm 没装好
- B. 这个环境变量没写进任务的 env，缓存键没变，命中了旧产物
- C. Vite 不支持环境变量

<details><summary>答案与解析</summary>

**正确答案：B**。影响产物的环境变量必须参与缓存键计算。

</details>

### 4. 先作答

pnpm 为什么能防止幽灵依赖？

- A. 安装时会扫描源码
- B. node_modules 顶层只放自己声明的依赖，其余藏在 .pnpm 里用软链接组织
- C. 它禁止 import 第三方包

<details><summary>答案与解析</summary>

**正确答案：B**。没声明的包不在可解析路径上，import 直接报错。

</details>

## 回忆卡（面试标准答案的浓缩）

<details><summary>1. Monorepo 工具链要解决哪三件事？</summary>

依赖管理（pnpm 快且严格，无幽灵依赖）、任务编排（任务图拓扑并行、affected、内容哈希缓存和远程缓存）、边界治理（依赖方向、循环检测、类型契约）。

</details>

<details><summary>2. Turborepo 的缓存键由什么组成？</summary>

包的输入文件、依赖包的缓存键、声明的环境变量和任务配置；任何一项变了才重新执行。

</details>

## 动手任务

20 分钟：① 在今天的代码里新增一个 `@yoke/types` 包（console 和 sse-client 都依赖它），预测分层和"改 types 之后哪些 MISS"，再运行验证；② 给 `build` 函数加一个参数，让环境变量只影响 apps 不影响 packages 的缓存键，说明为什么这样更合理。交付：代码、输出、两句话结论。

## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）

```text
你是资深前端架构师面试官，考我"前端工程化与 Monorepo"。请让我先介绍我们仓库的结构，然后一次一个问题追问：为什么选 Monorepo、pnpm 和 npm 的区别、幽灵依赖、workspace 协议和 catalog、Turborepo 的任务图和缓存键、affected 怎么算、远程缓存的安全问题、环境变量导致的缓存错误、包边界怎么约束、TS 项目引用和内部包模式、发布用 changesets。我答得太笼统时追问一个具体例子，只给提示不给答案，最后指出我最该补的一点。
```

## 完成标准（今天算学会的证据）

- [ ] 2 张回忆卡能不看资料说清楚
- [ ] `node study-days/day.js 285 check` 通过，输出和 `expected.txt` 一致
- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`
- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）
- [ ] 能用自己的话向一个前端同事解释今天的内容

---

[← Day284](../Day284/README.md) ｜ [总目录](../INDEX.md) ｜ [Day286 →](../Day286/README.md)
