// 第 288～301 天（第 42～43 周：前端深度复盘（下）、八股二轮（Java））
// 所有 verified: true 的代码都已在 Node 24 / JDK 21 实际运行，output 为真实输出。
Object.assign(window.DAYS, {
  288: {
    goal: "能把前端性能优化讲成\"指标 → 度量 → 定位 → 优化 → 防回退\"的体系，并当场按 p75 给 LCP / INP / CLS 定级",
    why: "大厂前端深度面必问\"你做过哪些性能优化\"。只罗列懒加载、压缩、CDN 是初级答法，面试官要听到指标、数据和定位过程",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>TTFB</td><td>从发请求到收到第一个字节的时间，主要看服务器和网络</td></tr><tr><td>TBT</td><td>总阻塞时间：FCP 后每个长任务超过 50ms 的部分加起来</td></tr><tr><td>AVIF</td><td>比 WebP 压缩率更高的新图片格式</td></tr><tr><td>srcset</td><td>img 属性，列出多种尺寸，让浏览器按屏幕挑合适的一张</td></tr><tr><td>SSG</td><td>构建时就把页面生成静态 HTML，访问时直接返回</td></tr></table>
<p><b>结论</b>：性能优化要先选对指标，再用线上数据找到慢的那一段，最后对症下药并用数据证明。没有基线数据的优化，面试官会默认你没做过。</p>
<table>
<tr><th>指标</th><th>衡量什么</th><th>good</th><th>poor</th><th>主要手段</th></tr>
<tr><td><b>LCP</b> 最大内容绘制</td><td>主内容多久出来</td><td>≤ 2.5s</td><td>&gt; 4s</td><td>TTFB、资源早发现、图片体积、SSR</td></tr>
<tr><td><b>INP</b> 交互到下一帧</td><td>点了之后多久有反应</td><td>≤ 200ms</td><td>&gt; 500ms</td><td>拆长任务、让出主线程、减少 DOM</td></tr>
<tr><td><b>CLS</b> 累积布局偏移</td><td>页面会不会乱跳</td><td>≤ 0.1</td><td>&gt; 0.25</td><td>图片写宽高、占位、字体策略</td></tr>
</table>
<p>判定看 <b>p75</b>：75% 的访问达标才算 good，看平均值会被少数快设备拉好看。2024 年 3 月起 <b>INP 正式替代 FID</b>，因为 FID 只算第一次交互的输入延迟，不算事件处理和渲染。</p>
<p><b>LCP 拆成四段，慢在哪段改哪段</b>：</p>
<ul>
<li><b>TTFB</b>：服务端慢、没走 CDN 缓存。→ 边缘缓存、SSR 流式输出。</li>
<li><b>资源加载延迟</b>：LCP 图片发现得晚（写在 CSS 背景里、JS 渲染后才插入）。→ <code>&lt;link rel="preload"&gt;</code>、<code>fetchpriority="high"</code>，首屏大图<b>不能</b>加 <code>loading="lazy"</code>：懒加载的图要等布局算完、确认它在视口内才开始下载，比正常发现晚一大截。</li>
<li><b>资源加载时长</b>：图片太大。→ AVIF / WebP、<code>srcset</code> 响应式尺寸。</li>
<li><b>渲染延迟</b>：资源到了但被 JS / CSS 阻塞，或者纯客户端渲染。→ 关键 CSS 内联、SSR / SSG。</li>
</ul>
<p><b>INP</b>：一次交互 = 输入延迟（主线程被长任务占着）+ 事件处理 + 呈现延迟（样式、布局、绘制）。页面 INP 取所有交互里最慢的一次，但每 50 次交互忽略一个最高值。优化：长任务拆片并用 <code>scheduler.yield()</code> 或 <code>setTimeout</code> 让出主线程；先给视觉反馈再做重活；React 用 <code>useTransition</code> 把非紧急更新降级；长列表虚拟滚动；避免先写样式再读布局造成的强制同步布局。</p>
<p><b>度量两条腿</b>：实验室数据（Lighthouse，可复现，放进 CI 做性能预算防回退）和线上数据（RUM，真实设备和网络）。INP 只能在线上测，实验室用 TBT 近似：TBT 把 FCP 之后每个超过 50ms 的长任务"超出 50ms 的部分"加总，长任务越多，交互时越可能卡。</p>
<pre>import { onLCP, onINP, onCLS } from 'web-vitals/attribution'
const send = m =&gt; navigator.sendBeacon('/api/vitals',
  JSON.stringify({ name: m.name, value: m.value, rating: m.rating, page: location.pathname }))
onLCP(send); onINP(send); onCLS(send)</pre>
<p>今天的代码用固定数据复刻了 p75 定级、INP 的"每 50 次忽略一次"规则和 LCP 四段拆解。</p>
<p><b>面试这样答：</b>我做性能优化分四步：先用 web-vitals 在线上采集 LCP、INP、CLS，按 p75 定级找到最差的页面；再拆解，LCP 拆成 TTFB、资源加载延迟、加载时长、渲染延迟四段，INP 拆成输入延迟、处理、呈现三段，看慢在哪；然后对症优化，比如 LCP 图片加 fetchpriority 让它尽早被发现，长任务用 scheduler.yield 拆开；最后用前后 p75 数据对比证明效果，并在 CI 里加 Lighthouse 预算防止回退。</p>`,
    code: {"file":"vitals.mjs","verified":true,"src":"// 用固定的 RUM 数据，复刻 Web Vitals 的分级规则：每个指标取 p75，再按阈值分 good / needs-improvement / poor\nconst TH = { LCP: [2500, 4000], INP: [200, 500], CLS: [0.1, 0.25] } // 官方阈值：好 ≤ 前者，差 > 后者\nconst rate = (name, v) => (v <= TH[name][0] ? 'good' : v <= TH[name][1] ? 'needs-improvement' : 'poor')\n\n// p75：排序后取第 75 百分位（向上取整的最近秩法）\nconst p75 = arr => { const s = [...arr].sort((a, b) => a - b); return s[Math.ceil(s.length * 0.75) - 1] }\n\n// 单个页面的 INP：所有交互里最慢的那次，但每 50 次交互忽略 1 个最高值（防止偶发卡顿一票否决）\nfunction inpOf(latencies) {\n  const s = [...latencies].sort((a, b) => b - a)\n  return s[Math.min(Math.floor(latencies.length / 50), s.length - 1)]\n}\n// 一次交互的延迟 = 输入延迟 + 事件处理 + 呈现延迟（到下一帧画出来）\nconst latency = ({ input, handler, present }) => input + handler + present\n\n// 8 次页面访问（真实项目里来自监控上报）\nconst views = [\n  { lcp: 1800, cls: 0.02, taps: [{ input: 8, handler: 40, present: 16 }] },\n  { lcp: 2100, cls: 0.05, taps: [{ input: 12, handler: 90, present: 20 }, { input: 5, handler: 30, present: 16 }] },\n  { lcp: 2400, cls: 0.0, taps: [{ input: 30, handler: 160, present: 24 }] },\n  { lcp: 2600, cls: 0.12, taps: [{ input: 10, handler: 60, present: 18 }] },\n  { lcp: 3100, cls: 0.08, taps: [{ input: 45, handler: 220, present: 30 }] },\n  { lcp: 1500, cls: 0.01, taps: [{ input: 6, handler: 25, present: 16 }] },\n  { lcp: 4200, cls: 0.3, taps: [{ input: 80, handler: 400, present: 40 }] },\n  { lcp: 2000, cls: 0.03, taps: Array.from({ length: 60 }, (_, i) => ({ input: 5, handler: i === 0 ? 900 : 50, present: 16 })) },\n]\n\nconsole.log('第 8 次访问 60 次交互，最慢 921ms 被忽略，INP =', inpOf(views[7].taps.map(latency)), 'ms')\nconst metrics = {\n  LCP: views.map(v => v.lcp),\n  INP: views.map(v => inpOf(v.taps.map(latency))),\n  CLS: views.map(v => v.cls),\n}\nfor (const [name, arr] of Object.entries(metrics)) {\n  const v = p75(arr)\n  console.log(name.padEnd(4), 'p75 =', String(v).padStart(4), '→', rate(name, v))\n}\n\n// LCP 四段拆解：知道慢在哪一段，才知道该改什么\nconst lcp = { ttfb: 800, loadDelay: 900, loadTime: 700, renderDelay: 700 }\nconst total = Object.values(lcp).reduce((a, b) => a + b, 0)\nconsole.log('LCP 拆解 total =', total, 'ms')\nfor (const [k, v] of Object.entries(lcp)) console.log(' ', k.padEnd(11), String(v).padStart(4), 'ms', Math.round((v / total) * 100) + '%')","run":"node vitals.mjs","output":"第 8 次访问 60 次交互，最慢 921ms 被忽略，INP = 71 ms\nLCP  p75 = 2600 → needs-improvement\nINP  p75 =  214 → needs-improvement\nCLS  p75 = 0.08 → good\nLCP 拆解 total = 3100 ms\n  ttfb         800 ms 26%\n  loadDelay    900 ms 29%\n  loadTime     700 ms 23%\n  renderDelay  700 ms 23%"},
    quiz: [
      {"code":"某页 LCP 3.6s，拆解：TTFB 400ms、资源加载延迟 2100ms、加载时长 500ms、渲染延迟 600ms。\n最该先做什么？","opts":["把图片压成 AVIF","让 LCP 图片尽早被发现：preload / fetchpriority=\"high\"，不要写在 CSS 背景里","换更快的服务器降低 TTFB"],"ans":1,"explain":"最大的一段是\"资源加载延迟\"，说明图片发现得太晚，压缩体积只能优化\"加载时长\"那 500ms。"},
      {"code":"为什么 INP 替代了 FID？","opts":["INP 更容易测","FID 只算第一次交互的输入延迟；INP 覆盖整个生命周期所有交互，且包含处理和呈现时间","FID 只在移动端有效"],"ans":1,"explain":"用户真正感受到的是\"点了到画面变化\"的全部时间，FID 漏掉了事件处理和渲染。"},
      {"code":"首屏 Banner 大图加了 loading=\"lazy\"，LCP 会怎样？","opts":["变好，少加载了资源","变差，浏览器要等布局后确认在视口内才开始下载","没影响"],"ans":1,"explain":"懒加载会推迟 LCP 图片的请求时机，首屏关键图要 eager 并提高优先级。"},
      {"code":"8 次访问的 INP 排序后是 47, 64, 71, 88, 122, 214, 295, 520（ms），按 p75 定级？","opts":["good（平均约 178ms）","needs-improvement（p75 = 214ms）","poor（最大 520ms）"],"ans":1,"explain":"p75 取第 ceil(8×0.75)=6 个，即 214ms，落在 200～500 之间。看平均值会误判成 good。"},
    ],
    recall: [
      ["LCP / INP / CLS 的 good 阈值？","LCP ≤ 2.5s，INP ≤ 200ms，CLS ≤ 0.1，按 p75 判定。"],
      ["LCP 拆成哪四段？","TTFB、资源加载延迟、资源加载时长、元素渲染延迟；最大的那段决定先优化什么。"],
      ["INP 怎么优化？","拆长任务并让出主线程（scheduler.yield），先给视觉反馈再做重活，非紧急更新用 useTransition，长列表虚拟化。"],
    ],
    task: "① 运行今天的 <code>vitals.mjs</code>，把第 8 次访问的交互改成 120 次，观察 INP 忽略几个最高值。② 打开你的 AI 项目对话页，用 DevTools Performance 面板录一次\"发送消息\"，找出最长的那个长任务，截图标出它属于输入延迟、处理还是呈现。③ 写 3 句话：如果要把这个交互优化到 200ms 内，你打算怎么拆。",
    ai: "我是 7 年前端，今天复盘 Web Vitals。请你扮演字节前端面试官，围绕\"你做过的一次性能优化\"连续追问 4 层（指标、定位方法、具体手段、如何证明和防回退），一次只问一个问题，等我答完再点评哪里不够具体，不要直接给答案。",
  },

  289: {
    goal: "能讲清打包器的通用流程，说出 Vite 开发快的真正原因、Tree Shaking 的前提，以及 pnpm + Turborepo 的 Monorepo 怎么管",
    why: "\"Vite 为什么快\"\"Webpack loader 和 plugin 区别\"\"Monorepo 怎么做缓存\"是前端工程化面试三连，资深岗还会让你讲打包器原理",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>ESM / CJS</td><td>ESM 用 import 导入；CJS 是 Node 老的 require 写法</td></tr><tr><td>esbuild</td><td>用 Go 写的超快打包 / 转译工具，Vite 用它预构建依赖</td></tr><tr><td>HMR 边界</td><td>接受热更新的那个模块，改动只往上冒泡到它为止，不刷新整页</td></tr><tr><td>tapable</td><td>Webpack 的插件钩子库，插件靠它挂到构建各阶段</td></tr><tr><td>contenthash</td><td>按文件内容算出的哈希，内容不变文件名就不变</td></tr></table>
<p><b>结论</b>：所有打包器做的事都一样：从入口出发<b>建模块依赖图</b> → 每个模块<b>转换</b>（TS、JSX、CSS）→ 按规则<b>拆成 chunk</b> → 输出带模块运行时的文件。Vite 和 Webpack 的主要区别在<b>开发阶段</b>。</p>
<table>
<tr><th></th><th>Webpack</th><th>Vite</th></tr>
<tr><td>开发启动</td><td>先把整个依赖图打包好再起服务，项目越大越慢</td><td>不打包：浏览器用原生 ESM 按需请求，服务端按需编译；第三方依赖用 esbuild <b>预构建</b>（CJS 转 ESM，把 lodash-es 这种几百个小文件合成一个）</td></tr>
<tr><td>HMR</td><td>重新构建受影响的模块和 chunk</td><td>只让被改模块到最近的 HMR 边界失效，速度基本和项目大小无关</td></tr>
<tr><td>生产构建</td><td>自己打包</td><td>用 Rollup（新版本正迁到 Rust 写的 Rolldown）</td></tr>
<tr><td>扩展方式</td><td>loader 转换单个文件，plugin 通过 tapable 钩子介入整个流程</td><td>Rollup 风格钩子 resolveId / load / transform，加 Vite 专属钩子</td></tr>
</table>
<p><b>生产为什么还要打包</b>：不打包的 ESM 会形成请求瀑布（a 加载完才知道要 b，b 加载完才知道要 c），还没法做 Tree Shaking 和合并压缩。</p>
<p><b>Tree Shaking</b>：前提是 ESM 的 import / export 是静态的，打包器能在编译期知道哪些导出没被用到，标记后交给压缩器删除。CJS 的 <code>require</code> 是运行时的，基本摇不动。<code>package.json</code> 里的 <code>"sideEffects": false</code> 告诉打包器"没用到的文件可以整个删"；如果包里有 <code>import './global.css'</code> 这种副作用导入，要写成 <code>"sideEffects": ["*.css"]</code>，否则样式会被误删。</p>
<p><b>代码分割</b>：动态 <code>import()</code> 生成异步 chunk；公共依赖抽成 vendor chunk；文件名带 <code>contenthash</code>，内容不变哈希不变，可以设一年强缓存。</p>
<p><b>Monorepo</b>：</p>
<ul>
<li><b>pnpm workspace</b>：根目录 <code>pnpm-workspace.yaml</code> 声明子包，内部依赖写 <code>"@kb/ui": "workspace:*"</code>。pnpm 用内容寻址存储 + 符号链接，node_modules 里只有你声明过的包，解决了<b>幽灵依赖</b>（没声明却能 import，npm 平铺结构下能跑，换环境就挂）。</li>
<li><b>Turborepo / Nx</b>：按包的依赖关系排任务顺序，按输入文件哈希做本地和远程缓存，没改过的包直接命中缓存；<code>--filter</code> 只跑受影响的包。</li>
</ul>
<pre>// turbo.json：build 依赖上游包先 build（^ 表示依赖的包）
{ "tasks": { "build": { "dependsOn": ["^build"], "outputs": ["dist/**"] },
             "test":  { "dependsOn": ["build"] } } }</pre>
<p>今天的代码写了一个 60 行的迷你打包器：正则解析 import、BFS 建图、拓扑排序、把 import 改写成 <code>require(id)</code>，再用模块缓存保证同一模块只执行一次。</p>
<p><b>面试这样答：</b>打包器的核心是从入口建依赖图、转换模块、拆 chunk、输出带运行时的代码。Vite 开发快，是因为开发时不打包，利用浏览器原生 ESM 按需编译，第三方依赖用 esbuild 预构建，HMR 只影响改动模块到边界的那一段；生产环境为了避免请求瀑布和做 Tree Shaking 仍用 Rollup 打包。我们的 Monorepo 用 pnpm workspace 管依赖，解决幽灵依赖，用 Turborepo 按依赖图跑任务并做远程缓存，CI 时间从 12 分钟降到 4 分钟。（数字换成你自己的）</p>`,
    code: {"file":"bundler.mjs","verified":true,"src":"// 迷你打包器：解析 import → 建依赖图 → 拓扑排序 → 包成一个 bundle 并执行（Webpack 的核心骨架）\nconst files = {\n  '/src/main.js': `import { add } from './math.js'\\nimport { fmt } from './utils/fmt.js'\\nexport const out = fmt(add(2, 3))`,\n  '/src/math.js': `import { log } from './utils/log.js'\\nexport const add = (a, b) => { log('add'); return a + b }`,\n  '/src/utils/fmt.js': `import { log } from './log.js'\\nexport const fmt = n => { log('fmt'); return '结果=' + n }`,\n  '/src/utils/log.js': `export const calls = []\\nexport const log = name => calls.push(name)`,\n}\n\n// 1. 解析：用正则找 import（真实打包器用 AST，比如 acorn / swc）\nconst parse = code => [...code.matchAll(/import \\{ ([\\w, ]+) \\} from '(.+?)'/g)].map(m => ({ names: m[1], from: m[2] }))\nconst resolve = (from, rel) => {\n  const parts = from.split('/').slice(0, -1)\n  for (const p of rel.split('/')) p === '..' ? parts.pop() : p !== '.' && parts.push(p)\n  return parts.join('/')\n}\n\n// 2. 建图：从入口 BFS，每个模块一个 id\nfunction buildGraph(entry) {\n  const graph = new Map(), queue = [entry]\n  while (queue.length) {\n    const file = queue.shift()\n    if (graph.has(file)) continue // 已访问过：同一模块只打包一次\n    const deps = parse(files[file]).map(d => ({ ...d, abs: resolve(file, d.from) }))\n    graph.set(file, { id: graph.size, deps })\n    deps.forEach(d => queue.push(d.abs))\n  }\n  return graph\n}\n\n// 3. 拓扑排序（DFS 后序）：被依赖的先执行\nfunction topo(graph, entry) {\n  const order = [], seen = new Set()\n  const visit = f => { if (seen.has(f)) return; seen.add(f); graph.get(f).deps.forEach(d => visit(d.abs)); order.push(f) }\n  visit(entry)\n  return order\n}\n\n// 4. 生成代码：import 改成 require(id)，export const 改成挂到 exports 上\nfunction transform(file, graph) {\n  let code = files[file]\n  for (const d of graph.get(file).deps) code = code.replace(`import { ${d.names} } from '${d.from}'`, `const { ${d.names} } = require(${graph.get(d.abs).id})`)\n  return code.replace(/export const (\\w+) = ([^\\n]+)/g, 'const $1 = $2; exports.$1 = $1')\n}\nfunction bundle(entry) {\n  const graph = buildGraph(entry)\n  const mods = [...graph].map(([f, m]) => `${m.id}: function (require, exports) {\\n${transform(f, graph)}\\n}`)\n  return { graph, code: `const modules = {\\n${mods.join(',\\n')}\\n}\\n` +\n    `const cache = {}\\nfunction require(id) { if (cache[id]) return cache[id].exports\\n` +\n    `  const m = (cache[id] = { exports: {} }); modules[id](require, m.exports); return m.exports }\\nreturn require` }\n}\n\nconst { graph, code } = bundle('/src/main.js')\nconsole.log('依赖图：')\nfor (const [f, m] of graph) console.log(`  [${m.id}] ${f} → ${m.deps.map(d => graph.get(d.abs).id).join(', ') || '无依赖'}`)\nconsole.log('执行顺序：', topo(graph, '/src/main.js').map(f => f.split('/').pop()).join(' → '))\nconsole.log('bundle 行数：', code.split('\\n').length)\nconst req = new Function(code)() // 运行 bundle，相当于浏览器加载 dist/main.js\nconsole.log('main.out =', req(0).out)\nconsole.log('log 被两个模块引用，但只初始化一次，调用记录：', JSON.stringify(req(3).calls))","run":"node bundler.mjs","output":"依赖图：\n  [0] /src/main.js → 1, 2\n  [1] /src/math.js → 3\n  [2] /src/utils/fmt.js → 3\n  [3] /src/utils/log.js → 无依赖\n执行顺序： log.js → math.js → fmt.js → main.js\nbundle 行数： 23\nmain.out = 结果=5\nlog 被两个模块引用，但只初始化一次，调用记录： [\"add\",\"fmt\"]"},
    quiz: [
      {"code":"Vite 开发服务器启动快的主要原因？","opts":["用 Rust 重写了打包器","开发时不打包源码，浏览器原生 ESM 按需请求、服务端按需编译，依赖用 esbuild 预构建","它把代码缓存在浏览器"],"ans":1,"explain":"冷启动只需要预构建依赖，源码在浏览器请求到时才编译。和语言关系不大。"},
      {"code":"某组件库 package.json 写了 \"sideEffects\": false，\n入口里有 import './theme.css'。\n业务方只用了 Button，结果？","opts":["正常","主题样式被 Tree Shaking 删掉了","打包报错"],"ans":1,"explain":"sideEffects: false 等于声明所有文件都没副作用，纯副作用导入会被删。应写 [\"*.css\"]。"},
      {"code":"代码里 import dayjs，但 package.json 没声明它（是别的包带进来的）。\n从 npm 换成 pnpm 后？","opts":["照常运行","报错找不到模块，因为 pnpm 不会把间接依赖平铺到根 node_modules","自动安装"],"ans":1,"explain":"这就是幽灵依赖。pnpm 的严格结构会提前暴露它，应该显式声明依赖。"},
      {"code":"Webpack 的 loader 和 plugin 区别？","opts":["没区别","loader 负责把单个文件转换成模块；plugin 通过钩子介入编译全流程（生成 HTML、压缩、注入变量）","plugin 只能处理 CSS"],"ans":1,"explain":"loader 是\"翻译器\"，plugin 是\"流程扩展\"，后者能拿到 compiler / compilation 对象。"},
    ],
    recall: [
      ["Vite 为什么开发快、生产还要打包？","开发靠原生 ESM 按需编译 + esbuild 预构建依赖；生产要避免请求瀑布、做 Tree Shaking 和压缩，所以用 Rollup 打包。"],
      ["Tree Shaking 的前提？","ESM 静态导入导出；sideEffects 声明正确；CJS 基本摇不动。"],
      ["pnpm 怎么解决幽灵依赖？","内容寻址存储 + 符号链接，node_modules 只暴露自己声明的依赖，间接依赖访问不到。"],
    ],
    task: "① 运行 <code>bundler.mjs</code>，给 <code>files</code> 加一个 <code>/src/utils/date.js</code> 并在 fmt.js 里引用，看依赖图和执行顺序的变化。② 加一个循环依赖（log.js 引用 main.js），观察会发生什么，再写一句话解释 Webpack 遇到循环依赖时为什么能拿到\"部分导出\"。③ 交付：改后的代码和两句话结论。",
    ai: "我在复习前端工程化。请你出 4 道递进的追问题：从\"Vite 为什么快\"开始，逐步追到 HMR 边界、依赖预构建、生产构建为什么用 Rollup。每次只问一题，我答完后指出漏掉的关键点，不要直接告诉我答案。",
  },

  290: {
    goal: "能设计一个前端监控 SDK：错误和性能怎么采集、怎么去重采样、怎么可靠上报、怎么还原到源码行，以及埋点体系怎么定",
    why: "监控是高级前端\"有没有线上意识\"的试金石，面试常问\"怎么发现线上问题\"\"白屏怎么监控\"\"数据怎么不丢\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>bfcache</td><td>前进后退缓存：整页冻结在内存，返回时瞬间恢复</td></tr><tr><td>CORS 头</td><td>服务端返回的 Access-Control-Allow-* 头，决定能否跨域</td></tr><tr><td>FNV-1a</td><td>一种简单快速的字符串哈希算法，这里用来算指纹和采样</td></tr><tr><td>elementsFromPoint</td><td>返回屏幕某坐标上叠着的所有元素，用来判断白屏</td></tr></table>
<p><b>结论</b>：监控 SDK 是一条流水线：<b>采集 → 处理（去重、采样、脱敏、补上下文）→ 上报 → 存储聚合 → 告警和看板</b>。面试官常追问三件事：怎么不丢数据、怎么不把服务打爆、怎么定位到源码那一行。</p>
<table>
<tr><th>采什么</th><th>怎么采</th><th>坑</th></tr>
<tr><td>JS 运行时错误</td><td><code>window.addEventListener('error')</code></td><td>跨域脚本只拿到 "Script error."：script 加 <code>crossorigin</code>，CDN 返回 CORS 头</td></tr>
<tr><td>资源加载失败</td><td>在 window 上用<b>捕获阶段</b>监听 error</td><td>资源错误不冒泡，onerror 收不到</td></tr>
<tr><td>Promise 未处理</td><td><code>unhandledrejection</code></td><td>async 函数里没 catch 的错误都在这</td></tr>
<tr><td>框架错误</td><td>React ErrorBoundary、Vue <code>app.config.errorHandler</code></td><td>ErrorBoundary 只管子组件渲染、生命周期方法和构造函数里抛的错，不管事件回调和异步</td></tr>
<tr><td>接口错误</td><td>包装 fetch / XHR，记 url、状态码、耗时、traceId</td><td>别上报 Authorization 头和响应体里的隐私数据</td></tr>
<tr><td>白屏</td><td>加载后在屏幕几个点用 <code>elementsFromPoint</code> 采样，全是容器节点就算白屏</td><td>骨架屏要排除</td></tr>
<tr><td>性能</td><td>web-vitals + 自定义指标（如 AI 首字延迟）</td><td>INP 要用 attribution 版本才知道是哪个元素</td></tr>
</table>
<p><b>处理</b>：</p>
<ul>
<li><b>指纹去重</b>：错误类型 + 归一化消息（把数字、id 抹掉）+ 栈顶帧。同一个 bug 在一万个用户身上只算一个问题，后面只计数。</li>
<li><b>采样</b>：按 sessionId 哈希决定，同一用户要么全采要么全不采，链路才完整；<code>Math.random()</code> 会把一个用户的事件采得七零八落。错误通常全量或高比例，性能和行为数据抽样。</li>
<li><b>限流和脱敏</b>：同指纹每分钟最多 N 条；手机号、token 正则脱敏。SDK 自己的异常要 try/catch 住，绝不能再上报自己，否则死循环。</li>
</ul>
<p><b>上报</b>：攒批发送；页面进入后台（<code>visibilitychange</code> 变 hidden）时用 <code>navigator.sendBeacon</code> 发最后一批，它在页面关闭后也能发出去，但只能 POST、有大小限制（约 64KB），失败时回退 <code>fetch(url, { keepalive: true })</code>。不要依赖 unload，移动端经常不触发，还会让页面进不了 bfcache。也不要在 beforeunload 里发同步 XHR：它会卡住页面关闭，Chrome 已禁止在页面关闭阶段发同步请求。</p>
<p><b>Source Map</b>：构建时生成 hidden source map，上传到监控平台私有存储，线上产物不带 .map 也不暴露 sourceMappingURL；服务端按 release 版本把压缩栈还原成源码行。</p>
<p><b>埋点</b>：代码埋点（精确、成本高）、可视化圈选、全埋点（自动采所有点击，量大但缺业务含义）。事件模型统一成 who / when / where / what / how，建<b>事件字典</b>并做 schema 校验，防止出现 <code>click_btn1</code> 这种没人看得懂的事件。曝光用 IntersectionObserver：可见面积 ≥ 50% 且停留超过一定时长才算一次曝光。</p>
<p><b>面试这样答：</b>我们的监控 SDK 分采集、处理、上报三层。采集覆盖 JS 错误、捕获阶段的资源错误、unhandledrejection、ErrorBoundary、包装 fetch 的接口错误和 web-vitals；处理层用"类型 + 归一化消息 + 栈顶帧"做指纹去重，按 sessionId 哈希做确定性采样，再做限流和脱敏；上报层批量发送，页面隐藏时用 sendBeacon 兜底。Source Map 只上传到私有平台按版本还原。上线后同类错误从几千条告警收敛成十几个问题，定位时间从小时级降到分钟级。</p>`,
    code: {"file":"reporter.mjs","verified":true,"src":"// 错误上报 SDK 的核心：指纹去重 → 按会话确定性采样 → 批量发送（Sentry 等 SDK 都是这个思路）\n// FNV-1a 哈希：同样的输入永远得到同样的数，用来做指纹和采样，结果可复现\nconst fnv = s => { let h = 0x811c9dc5; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 0x01000193) >>> 0; return h }\n\n// 指纹 = 错误类型 + 归一化后的消息 + 栈顶帧。把消息里的数字、id 抹掉，否则 \"id=1\" 和 \"id=2\" 会算成两个错误\nconst normalize = msg => msg.replace(/\\d+/g, '<n>').replace(/'[^']*'/g, \"'<s>'\")\nconst fingerprint = e => fnv(`${e.type}|${normalize(e.msg)}|${e.stack.split('\\n')[0]}`).toString(16)\n\nfunction createReporter({ sampleRate, batchSize, send }) {\n  const seen = new Map() // 指纹 → 次数：同一错误只上报第一次，后面只计数\n  const queue = []\n  const flush = reason => { if (queue.length) send(queue.splice(0), reason) }\n  return {\n    capture(e) {\n      // 采样按 sessionId 哈希决定：同一个用户要么全报、要么全不报，链路才完整（Math.random 做不到）\n      if ((fnv(e.session) % 100) >= sampleRate * 100) return 'sampled-out'\n      const fp = fingerprint(e)\n      const n = (seen.get(fp) || 0) + 1\n      seen.set(fp, n)\n      if (n > 1) return `dup x${n}`\n      queue.push({ fp, type: e.type, msg: normalize(e.msg) })\n      if (queue.length >= batchSize) flush('满批')\n      return 'queued'\n    },\n    flush, // 真实环境：visibilitychange 变 hidden 时用 navigator.sendBeacon 发出最后一批\n    stats: () => [...seen.values()].reduce((a, b) => a + b, 0),\n  }\n}\n\nconst sent = []\nconst r = createReporter({ sampleRate: 0.5, batchSize: 2, send: (batch, reason) => sent.push({ reason, batch }) })\nconst stack = 'at render (chat.tsx:42:7)'\nconst errors = [\n  { session: 'u-1', type: 'TypeError', msg: \"Cannot read properties of undefined (reading 'content')\", stack },\n  { session: 'u-1', type: 'TypeError', msg: \"Cannot read properties of undefined (reading 'role')\", stack },\n  { session: 'u-4', type: 'ApiError', msg: 'POST /api/chat 502 traceId=9081', stack: 'at fetchChat (api.ts:18:3)' },\n  { session: 'u-5', type: 'ApiError', msg: 'POST /api/chat 502 traceId=7713', stack: 'at fetchChat (api.ts:18:3)' },\n  { session: 's-2', type: 'ResourceError', msg: 'img load failed /avatar/123.png', stack: '<img>' },\n  { session: 'u-6', type: 'ApiError', msg: 'GET /api/history 500', stack: 'at loadHistory (api.ts:30:5)' },\n  { session: 's-6', type: 'TypeError', msg: 'x is not a function', stack: 'at onSend (input.tsx:12:9)' },\n]\nfor (const e of errors) console.log(e.session, e.type.padEnd(13), '→', r.capture(e))\nr.flush('页面隐藏')\nconsole.log('进入采样的错误次数：', r.stats())\nsent.forEach((s, i) => console.log(`第 ${i + 1} 批（${s.reason}）：`, s.batch.map(b => `${b.type}[${b.fp.slice(0, 4)}]`).join(', ')))","run":"node reporter.mjs","output":"u-1 TypeError     → queued\nu-1 TypeError     → dup x2\nu-4 ApiError      → queued\nu-5 ApiError      → dup x2\ns-2 ResourceError → sampled-out\nu-6 ApiError      → queued\ns-6 TypeError     → sampled-out\n进入采样的错误次数： 5\n第 1 批（满批）： TypeError[55b6], ApiError[e8aa]\n第 2 批（页面隐藏）： ApiError[af2a]"},
    quiz: [
      {"code":"<img src=\"/404.png\"> 加载失败，\nwindow.onerror = fn 能收到吗？","opts":["能","不能，资源错误不冒泡，要 window.addEventListener(\"error\", fn, true) 在捕获阶段监听","只有 Chrome 能"],"ans":1,"explain":"资源错误在元素上触发且不冒泡，只能在捕获阶段从 window 拦截，再用 event.target 是否是元素来区分。"},
      {"code":"采样写成 if (Math.random() < 0.1) report(e)，主要问题？","opts":["性能差","同一个用户的事件被随机采走一部分，复现链路断掉；应按 sessionId 哈希做确定性采样","没有问题"],"ans":1,"explain":"确定性采样保证一个会话的错误、接口、性能数据要么都在、要么都不在。"},
      {"code":"按钮 onClick 里 throw new Error()，\nReact ErrorBoundary 能捕获吗？","opts":["能","不能，ErrorBoundary 只捕获渲染、生命周期和构造函数里的错误","只在开发环境能"],"ans":1,"explain":"事件回调和异步代码要靠全局 error / unhandledrejection 或手动 try/catch 上报。"},
      {"code":"用户直接关掉页面，队列里还有 3 条没发，最可靠的做法？","opts":["beforeunload 里发同步 XHR","visibilitychange 变 hidden 时用 navigator.sendBeacon 发出","下次打开页面再补发"],"ans":1,"explain":"同步 XHR 会卡住关闭且被浏览器限制；sendBeacon 由浏览器在后台完成发送。"},
    ],
    recall: [
      ["错误指纹怎么生成？","错误类型 + 归一化消息（去掉数字和 id）+ 栈顶帧，再做哈希；同指纹只上报一次，其余计数。"],
      ["为什么采样要按 sessionId 哈希？","保证同一会话的数据要么全采要么全不采，链路完整、结果可复现。"],
      ["页面关闭时怎么保证上报？","visibilitychange 变 hidden 时 sendBeacon，失败回退 fetch keepalive；不依赖 unload。"],
    ],
    task: "① 运行 <code>reporter.mjs</code>，把 sampleRate 改成 1，看批次怎么变；② 给 <code>createReporter</code> 加\"同指纹 1 分钟最多 3 条\"的限流（用传入的时间戳，不用 Date.now，保证输出可复现）；③ 交付：代码 + 一段 3 句话说明为什么 SDK 自己的异常不能再走上报。",
    ai: "我在设计前端监控 SDK。请你扮演阿里前端架构师，按\"采集 → 处理 → 上报 → 还原\"顺序追问我的设计，每次只问一个问题。重点追问：跨域 Script error、资源错误捕获、采样一致性、sendBeacon 限制、Source Map 安全。只指出漏洞，不给完整方案。",
  },

  291: {
    goal: "能说清微前端解决什么问题、qiankun 的 JS 沙箱和样式隔离怎么做、Module Federation 和它的区别，以及 Taro / RN / Flutter 的跨端原理差异",
    why: "简历上写了中后台和多端合一，面试官一定会问\"为什么用微前端\"\"沙箱怎么实现\"\"Taro 怎么跑在小程序上\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>with(proxy)</td><td>用 with 语句把代码里的全局变量查找改到 Proxy 上，实现沙箱</td></tr><tr><td>JSI</td><td>RN 新架构里 JS 直接调用 C++ 对象的接口，不再走异步消息</td></tr><tr><td>Fabric</td><td>RN 新的渲染系统，可同步测量和更新原生视图</td></tr><tr><td>TurboModules</td><td>RN 新的原生模块机制，用到时才加载</td></tr><tr><td>Skia</td><td>Google 的 2D 绘图引擎，Flutter 用它自己画每个像素</td></tr></table>
<p><b>结论</b>：微前端解决的是<b>组织问题</b>：多团队独立开发、独立部署，老系统渐进迁移。它不提升性能，反而多了加载和隔离成本。单团队项目上微前端是负收益。</p>
<table>
<tr><th>方案</th><th>原理</th><th>代价</th></tr>
<tr><td>iframe</td><td>浏览器原生隔离</td><td>弹窗盖不住全屏、URL 不同步、通信只能 postMessage、每次重新加载</td></tr>
<tr><td>single-spa</td><td>只管路由匹配和生命周期 bootstrap / mount / unmount</td><td>不管隔离，要自己做</td></tr>
<tr><td>qiankun</td><td>single-spa + HTML Entry（fetch 子应用 HTML 解析出脚本和样式）+ JS 沙箱 + 样式隔离 + 预加载</td><td>沙箱有性能开销，部分库要适配</td></tr>
<tr><td>无界 wujie</td><td>JS 跑在 iframe 里（天然沙箱），DOM 用 Web Component 渲染到主文档</td><td>iframe 和主文档要做大量代理同步</td></tr>
<tr><td>Module Federation</td><td>构建工具层面（Webpack 5 / Rspack 等），运行时加载远程模块，<code>shared</code> 共享 React 单例（不配 singleton 时页面上会有两份 React，Hooks 直接报 Invalid hook call）</td><td>粒度是模块不是应用，不提供隔离</td></tr>
</table>
<p><b>JS 沙箱三代</b>（今天的代码实现了第 1 种和第 3 种）：</p>
<ul>
<li><b>快照沙箱</b>：激活时给 window 拍快照，失活时对比差异、记下改动并还原。改的是真 window，同一时刻只能跑一个子应用，切换时遍历 window 很慢。给不支持 Proxy 的老浏览器用。</li>
<li><b>Legacy 沙箱</b>：用 Proxy 记录新增和修改，但仍写真 window，还是单实例。</li>
<li><b>Proxy 沙箱</b>：每个子应用一个 fakeWindow，写入落在自己身上，读不到再回退真 window，可以多个子应用同时运行。子应用代码被包进 <code>with(proxy)</code> 里执行。</li>
</ul>
<p>沙箱管不到的地方要额外劫持：<code>addEventListener</code>、<code>setInterval</code> 要记录，卸载时统一清理，否则子应用切走了定时器还在跑。</p>
<p><b>样式隔离</b>：Shadow DOM（严格，但挂到 body 的弹窗样式会丢：antd 的 Modal、Popover 这类弹层默认渲染到 document.body，在 Shadow Root 外面）、运行时给选择器加前缀 <code>div[data-qiankun="app"] .btn</code>、工程约定（CSS Modules、类名前缀）。通信原则：props 下发 + 少量全局事件，<b>不要共享 store</b>，否则又耦合回去了。</p>
<p><b>跨端</b>：</p>
<table>
<tr><th>方案</th><th>原理</th><th>要点</th></tr>
<tr><td>Taro 3+</td><td>重运行时：在小程序里模拟一套 DOM / BOM，React reconciler 渲染到这棵树，再 setData 到通用模板</td><td>写 React，产物跑在小程序、H5、RN</td></tr>
<tr><td>uni-app</td><td>Vue 语法，编译 + 运行时</td><td>生态以国内小程序为主</td></tr>
<tr><td>React Native</td><td>JS 驱动原生控件；新架构用 JSI 同步调用替代异步 bridge，Fabric 渲染、TurboModules</td><td>原生体验，平台差异要自己抹平</td></tr>
<tr><td>Flutter</td><td>自绘引擎（Skia / Impeller），不用原生控件</td><td>多端一致性最好，包体大</td></tr>
</table>
<p>小程序是<b>双线程</b>：逻辑层和视图层分开，<code>setData</code> 要跨线程序列化。优化核心是减少 setData 的次数和数据量，用路径局部更新 <code>this.setData({ 'list[3].liked': true })</code>。</p>
<p><b>面试这样答：</b>我们上微前端是因为三个团队要独立发布、老系统要渐进迁移，不是为了性能。选 qiankun，它基于 single-spa 管生命周期，用 HTML Entry 加载子应用，用 Proxy 沙箱给每个子应用一个假 window，样式用选择器前缀隔离，弹窗类组件统一挂到子应用容器内。代价是首屏多了子应用加载时间，我们用空闲预加载抵消。跨端用 Taro，它在小程序里模拟 DOM，React 渲染后通过 setData 同步到视图层，所以我们重点控制 setData 的频率和数据量。</p>`,
    code: {"file":"sandbox.mjs","verified":true,"src":"// 微前端 JS 沙箱的两种实现：快照沙箱（qiankun SnapshotSandbox）和代理沙箱（ProxySandbox）\n// 用一个普通对象当 window，避免依赖浏览器\nconst win = { title: '主应用', lang: 'zh' }\nconst show = tag => console.log(tag.padEnd(14), JSON.stringify(win))\n\n// ① 快照沙箱：激活时拍快照，失活时对比 diff 并还原；再次激活时把子应用的改动重新打上\nclass SnapshotSandbox {\n  constructor(name) { this.name = name; this.snapshot = {}; this.modified = {} }\n  active() {\n    this.snapshot = { ...win } // 记录激活前的 window\n    Object.assign(win, this.modified) // 恢复上次子应用自己的改动\n  }\n  inactive() {\n    this.modified = {}\n    for (const k of new Set([...Object.keys(win), ...Object.keys(this.snapshot)])) {\n      if (win[k] !== this.snapshot[k]) { this.modified[k] = win[k]; } // 子应用改了什么\n      if (k in this.snapshot) win[k] = this.snapshot[k]; else delete win[k] // 还原\n    }\n  }\n}\n\nconst app1 = new SnapshotSandbox('app1')\nshow('初始')\napp1.active()\nwin.title = '子应用 A'; win.token = 'a-123' // 子应用直接改全局\nshow('A 运行中')\napp1.inactive()\nshow('A 卸载后')\napp1.active()\nshow('A 再次挂载')\napp1.inactive()\n\n// 快照沙箱的问题：改的是真 window，同一时刻只能跑一个子应用；每次切换都要遍历 window，慢\n// ② 代理沙箱：每个子应用一个假 window，写入落在自己的 fakeWindow，读不到再回退到真 window\nfunction createProxySandbox() {\n  const fake = {}\n  const proxy = new Proxy(fake, {\n    get: (t, k) => (k in t ? t[k] : win[k]),\n    set: (t, k, v) => { t[k] = v; return true }, // 永远不写真 window\n    has: (t, k) => k in t || k in win,\n  })\n  return { proxy, fake }\n}\nconst A = createProxySandbox(), B = createProxySandbox()\n// 真实框架用 with(proxy) { 子应用代码 } 包一层，让子应用里的全局变量都走 proxy\nconst runInSandbox = (code, proxy) => new Function('window', code)(proxy)\nrunInSandbox(\"window.title = '子应用 A'; window.count = 1\", A.proxy)\nrunInSandbox(\"window.title = '子应用 B'; window.count = (window.count || 0) + 10\", B.proxy)\nconsole.log('A 看到：', A.proxy.title, A.proxy.count, A.proxy.lang)\nconsole.log('B 看到：', B.proxy.title, B.proxy.count, B.proxy.lang)\nshow('真 window')","run":"node sandbox.mjs","output":"初始             {\"title\":\"主应用\",\"lang\":\"zh\"}\nA 运行中          {\"title\":\"子应用 A\",\"lang\":\"zh\",\"token\":\"a-123\"}\nA 卸载后          {\"title\":\"主应用\",\"lang\":\"zh\"}\nA 再次挂载         {\"title\":\"子应用 A\",\"lang\":\"zh\",\"token\":\"a-123\"}\nA 看到： 子应用 A 1 zh\nB 看到： 子应用 B 10 zh\n真 window       {\"title\":\"主应用\",\"lang\":\"zh\"}"},
    quiz: [
      {"code":"为什么快照沙箱不能让两个子应用同时运行？","opts":["快照太占内存","它直接改真 window，两个子应用会互相覆盖全局变量","浏览器限制"],"ans":1,"explain":"快照沙箱只是\"用完还原\"，运行期间大家共用同一个 window。Proxy 沙箱给每个子应用独立的 fakeWindow 才能并存。"},
      {"code":"Module Federation 里主应用和远程模块都用 React，\n没把 react 配成 shared singleton，常见报错？","opts":["页面空白但无报错","Invalid hook call：页面上出现两份 React","构建失败"],"ans":1,"explain":"Hooks 依赖同一个 React 实例的内部状态，两份 React 就会报错。"},
      {"code":"小程序长列表点赞卡顿，代码是 this.setData({ list: newList })。\n最有效的改法？","opts":["换成 Taro","只更新变化的路径：setData({ \"list[3].liked\": true })","加防抖 1 秒"],"ans":1,"explain":"setData 要跨线程序列化，整个 list 传过去开销和数据量成正比。"},
      {"code":"开启 Shadow DOM 样式隔离后，子应用里 antd 的 Modal 样式全丢了，原因？","opts":["antd 不支持 Shadow DOM","Modal 默认挂到 document.body，在 Shadow Root 外面，子应用样式管不到它","浏览器 bug"],"ans":1,"explain":"解决：getContainer 挂回子应用容器内，或改用选择器前缀方案。"},
    ],
    recall: [
      ["微前端解决什么问题？什么时候不该用？","解决多团队独立开发部署、老系统渐进迁移；单团队、无独立发布需求时不该用。"],
      ["快照沙箱和 Proxy 沙箱的区别？","快照沙箱改真 window、失活时还原，只能单实例；Proxy 沙箱每个子应用一个 fakeWindow，可多实例并存。"],
      ["Taro 3 怎么跑在小程序上？","重运行时：在小程序里模拟 DOM，React 渲染到这棵树，再通过 setData 同步给视图层模板。"],
    ],
    task: "① 运行 <code>sandbox.mjs</code>；② 给 Proxy 沙箱加一个 <code>timers</code> 数组：子应用调用 <code>proxy.setInterval</code> 时记下 id，提供 <code>destroy()</code> 统一清除（用假的 setInterval 函数，返回自增 id 即可）；③ 交付：代码 + 一句话说明为什么沙箱要劫持定时器。",
    ai: "我在复习微前端和跨端。请你扮演面试官，先问\"你们为什么用微前端\"，然后根据我的回答追问沙箱实现、样式隔离、子应用通信、性能代价，最后问一道 Taro 和 React Native 原理对比。一次一个问题，答完只点评不给答案。",
  },

  292: {
    goal: "能用\"约束 → 分层全景 → 关键决策 → 质量保障 → 数据 → 反思\"六步讲清一个前端架构，并知道怎么让架构规则由机器守住",
    why: "高级 / 资深前端面试的最后一问往往是\"讲讲你负责的系统架构\"，答成技术栈清单直接降级",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>三色 DFS</td><td>深搜时节点标白（没访问）/ 灰（在路上）/ 黑（完成），碰到灰色就是环</td></tr><tr><td>Feature-Sliced</td><td>按业务功能分层组织前端目录的方法论</td></tr><tr><td>dependency-cruiser</td><td>分析 import 关系、按规则报错的工具，可放进 CI</td></tr><tr><td>CSR / SSR / SSG / ISR</td><td>浏览器渲染 / 每次请求服务端渲染 / 构建时生成 / 静态页定时重新生成</td></tr></table>
<p><b>结论</b>：讲架构不是报技术栈，而是讲<b>在什么约束下，比较过哪些方案，为什么这么选，结果数据如何，付出了什么代价</b>。能说出代价和边界，是资深和高级的分水岭。</p>
<table>
<tr><th>步骤</th><th>讲什么</th><th>反面例子</th></tr>
<tr><td>① 约束</td><td>团队规模、业务阶段、SEO / 首屏 / 多端要求</td><td>"我们用了 Next.js + Zustand"（没说为什么）</td></tr>
<tr><td>② 全景</td><td>一张分层图：哪几层、依赖方向、数据怎么流</td><td>说半天对方脑子里没有图</td></tr>
<tr><td>③ 关键决策</td><td>挑 2～3 个，每个说清备选和取舍</td><td>每个技术都讲一遍</td></tr>
<tr><td>④ 质量保障</td><td>类型、lint、依赖规则、测试、监控、CI 门禁</td><td>"靠 Code Review"</td></tr>
<tr><td>⑤ 数据</td><td>首屏、INP、构建时长、线上错误率前后对比</td><td>"体验提升明显"</td></tr>
<tr><td>⑥ 反思</td><td>哪里做错了、如果重来会怎么改</td><td>"没什么问题"</td></tr>
</table>
<p><b>分层</b>（参考 Feature-Sliced 思路）：<code>app</code>（路由、布局、全局 Provider）→ <code>features</code>（业务功能，如 chat、kb）→ <code>entities</code>（领域模型和接口）→ <code>shared</code>（UI 组件、http、监控）。规则：<b>只能向下依赖</b>，feature 之间不互相 import，要通信走 entities 或事件。规则写在文档里会慢慢腐烂，要用 dependency-cruiser 或 eslint-plugin-boundaries 放进 CI，今天的代码就是这个检查器的迷你版（分层检查 + 三色 DFS 找循环依赖）。</p>
<p><b>状态按来源分类</b>，而不是全塞进一个 store：</p>
<ul>
<li>服务端状态：React Query / SWR 负责缓存、去重、失效重拉。把接口数据塞进 Redux 再手写 loading 是最常见的过度设计。</li>
<li>客户端 UI 状态：Zustand / Redux / Context。</li>
<li>URL 状态：筛选、分页放 query，刷新和分享不丢。</li>
<li>表单状态：React Hook Form 这类专用库。</li>
</ul>
<p><b>渲染策略按页面选</b>：营销页（官网首页这类内容很少变的页面）SSG，知识库文档页 ISR，对话页 CSR + 流式，SEO 敏感的列表页 SSR。<b>BFF</b> 负责接口聚合、字段裁剪、鉴权透传、流式代理，代价是多一层服务要运维。</p>
<p><b>决策要落成 ADR</b>（架构决策记录），面试时拿出来就是最好的证据：</p>
<pre># ADR-007 对话页状态管理
状态：已采纳
背景：消息流式更新频繁，Redux 每个 token dispatch 导致整页重渲染
备选：Redux Toolkit / Zustand / useReducer + Context
决策：Zustand + selector 精确订阅，接口数据交给 React Query
后果：INP p75 从 310ms 降到 140ms；代价是 DevTools 能力弱于 Redux</pre>
<p><b>面试这样答：</b>我负责的 AI 知识库前端，约束是三人团队、对话页交互频繁、文档页要 SEO。整体分 app、features、entities、shared 四层，只允许向下依赖，规则用依赖检查放进 CI。关键决策有两个：渲染上文档页用 ISR、对话页用 CSR 加流式；状态上接口数据交给 React Query，流式消息用 Zustand 精确订阅，INP p75 从 310ms 降到 140ms。代价是多了 BFF 一层运维。如果重来，我会更早把监控和性能预算接进 CI。</p>`,
    code: {"file":"layers.mjs","verified":true,"src":"// 架构不靠口头约定，靠机器检查：分层依赖规则 + 循环依赖检测（dependency-cruiser / eslint-plugin-boundaries 的核心思路）\n// 分层：上层可以依赖下层，下层不能反向依赖上层；features 之间不能互相引用\nconst LAYERS = ['app', 'features', 'entities', 'shared'] // 从上到下\nconst layerOf = p => p.split('/')[0]\nconst featureOf = p => (layerOf(p) === 'features' ? p.split('/')[1] : null)\n\n// 固定的模块依赖表（真实项目里从 import 语句解析出来）\nconst imports = {\n  'app/router.ts': ['features/chat/index.ts', 'features/kb/index.ts'],\n  'features/chat/index.ts': ['features/chat/useStream.ts', 'entities/message.ts'],\n  'features/chat/useStream.ts': ['shared/http.ts', 'features/kb/store.ts'], // 违规：跨 feature\n  'features/kb/index.ts': ['features/kb/store.ts'],\n  'features/kb/store.ts': ['entities/doc.ts'],\n  'entities/message.ts': ['shared/http.ts'],\n  'entities/doc.ts': ['entities/message.ts'],\n  'shared/http.ts': ['shared/monitor.ts'],\n  'shared/monitor.ts': ['app/router.ts'], // 违规：底层反向依赖顶层，还会形成环\n}\n\nfunction checkLayers() {\n  const out = []\n  for (const [from, deps] of Object.entries(imports)) for (const to of deps) {\n    const a = LAYERS.indexOf(layerOf(from)), b = LAYERS.indexOf(layerOf(to))\n    if (b < a) out.push(`反向依赖  ${from} → ${to}（${layerOf(from)} 不能依赖 ${layerOf(to)}）`)\n    const fa = featureOf(from), fb = featureOf(to)\n    if (fa && fb && fa !== fb) out.push(`跨 feature ${from} → ${to}（应通过 entities 或事件通信）`)\n  }\n  return out\n}\n\n// 三色 DFS 找环：灰色 = 正在访问的路径上，再次碰到灰色就是环\nfunction findCycles() {\n  const color = {}, stack = [], cycles = []\n  const dfs = n => {\n    color[n] = 'gray'; stack.push(n)\n    for (const m of imports[n] || []) {\n      if (color[m] === 'gray') cycles.push([...stack.slice(stack.indexOf(m)), m].map(p => p.split('/').slice(-2).join('/')).join(' → '))\n      else if (!color[m]) dfs(m)\n    }\n    color[n] = 'black'; stack.pop()\n  }\n  Object.keys(imports).forEach(n => color[n] || dfs(n))\n  return cycles\n}\n\nconst v = checkLayers(), c = findCycles()\nconsole.log(`扫描 ${Object.keys(imports).length} 个模块，发现 ${v.length} 条分层违规、${c.length} 个循环依赖`)\nv.forEach(x => console.log('  ❌', x))\nc.forEach(x => console.log('  🔁', x))\nconsole.log(v.length + c.length ? 'CI 结果：失败，阻止合并' : 'CI 结果：通过')","run":"node layers.mjs","output":"扫描 9 个模块，发现 2 条分层违规、1 个循环依赖\n  ❌ 跨 feature features/chat/useStream.ts → features/kb/store.ts（应通过 entities 或事件通信）\n  ❌ 反向依赖  shared/monitor.ts → app/router.ts（shared 不能依赖 app）\n  🔁 app/router.ts → chat/index.ts → chat/useStream.ts → shared/http.ts → shared/monitor.ts → app/router.ts\nCI 结果：失败，阻止合并"},
    quiz: [
      {"code":"面试官问\"为什么选 Zustand 不选 Redux\"，哪种回答最好？","opts":["Zustand 更新、更流行","说出当时的约束（流式高频更新）、比较过的方案、选择理由、数据结果和代价","Redux 太难用了"],"ans":1,"explain":"架构题看的是决策过程，不是技术偏好。"},
      {"code":"接口返回的列表数据、loading、错误、缓存失效，最合适放在哪？","opts":["全部放 Redux，手写 thunk","交给 React Query / SWR 这类服务端状态库","放 localStorage"],"ans":1,"explain":"服务端状态有缓存、去重、重新验证等通用需求，专用库已经做好了。"},
      {"code":"团队约定\"shared 层不能依赖 features 层\"，怎样最不容易被破坏？","opts":["写进 README","用依赖检查工具放进 CI，违规就阻止合并","每次 Code Review 时提醒"],"ans":1,"explain":"能被机器检查的规则才能长期守住。"},
      {"code":"下面哪个页面最适合用 SSG？","opts":["实时对话页","产品官网首页（内容很少变）","用户个人设置页"],"ans":1,"explain":"SSG 构建时生成静态 HTML，适合内容稳定、需要 SEO 和极致首屏的页面。"},
    ],
    recall: [
      ["讲架构的六步？","约束 → 分层全景 → 关键决策（含备选和取舍）→ 质量保障 → 数据 → 反思。"],
      ["前端状态怎么分类管理？","服务端状态用 React Query / SWR，客户端 UI 状态用 Zustand / Redux，URL 状态放 query，表单用专用库。"],
      ["怎么防止架构腐化？","把分层和依赖规则写成可执行检查（dependency-cruiser、eslint 边界规则）放进 CI，关键决策写 ADR。"],
    ],
    task: "① 运行 <code>layers.mjs</code>，修掉两条违规（把 kb/store 的共享部分挪到 entities，把 monitor 对 router 的依赖改成事件回调），让结果变成\"CI 结果：通过\"。② 给你的 AI 项目写一份 ADR，主题任选（渲染策略 / 状态管理 / BFF），按\"背景、备选、决策、后果\"四段写，后果里必须有一个数字。",
    ai: "请你扮演腾讯前端 T10 面试官，让我讲\"我负责的前端系统架构\"。我讲完后，你按\"约束、分层、关键决策、质量保障、数据、反思\"六个维度打分（每项 1～5 分），指出最弱的两项，并各追问一个问题。不要替我改答案。",
  },

  293: {
    goal: "项目日 M42：给 AI 知识库接上前端监控，错误、接口、Web Vitals 和首字延迟都能上报，并有一个简单看板",
    why: "验收标准：JS 和接口错误上报、LCP / INP 上报、简单看板。面试时能说\"监控让我发现某机型首字延迟高，定位到原因并优化\"，这是有数据的故事",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>percentile_cont</td><td>PostgreSQL 的分位数函数，算 p75 这类指标</td></tr><tr><td>AbortSignal.timeout</td><td>生成一个到时自动取消的信号，传给 fetch 实现超时</td></tr><tr><td>跨域预检</td><td>跨域复杂请求前浏览器先发 OPTIONS 问服务端是否允许</td></tr><tr><td>Route Handler</td><td>Next.js App Router 里写后端接口的文件（route.ts）</td></tr></table>
<p>今天是<b>项目日（3 小时）</b>，把第 290 天的监控知识落到你的项目里。按下面 8 步做：</p>
<ol>
<li><b>定事件模型（15 分钟）</b>：统一字段 <code>{ type, name, value, page, release, sessionId, device, traceId, ts }</code>，type 取 error / api / vital / ttft / pv。建表 <code>monitor_events</code>，在 (type, created_at) 上加索引。坑：别存完整 UA，解析出机型和系统再存。</li>
<li><b>SDK 骨架（25 分钟）</b>：在 <code>packages/monitor</code> 写 <code>init({ endpoint, release, sampleRate })</code>、队列和 <code>flush()</code>；<code>visibilitychange</code> 变 hidden 时用 sendBeacon，返回 false（超大小）时回退 <code>fetch keepalive</code>。坑：SDK 内部全部 try/catch，自己的错误不能再上报。</li>
<li><b>错误采集（20 分钟）</b>：捕获阶段的 error、unhandledrejection、ErrorBoundary 里上报 <code>componentStack</code>。指纹去重 + 按 sessionId 哈希采样，直接复用第 290 天的代码。</li>
<li><b>接口错误（20 分钟）</b>：包装 fetch，记录状态码 ≥ 400、网络错误、超时（<code>AbortSignal.timeout</code>），带上后端返回的 <code>x-trace-id</code>，前后端日志就能对上。坑：不要记录 Authorization 头和请求体。</li>
<li><b>性能和首字延迟（25 分钟）</b>：接 web-vitals 的 onLCP / onINP / onCLS；在流式对话里记录 TTFT：
<pre>const t0 = performance.now()                 // 发请求之前开始计时
const res = await fetch('/api/chat', { method: 'POST', body })
const decoder = new TextDecoder()
let first = true
for await (const chunk of res.body) {
  const text = decoder.decode(chunk, { stream: true })
  // 第一个"有内容"的 chunk 才算首字，空行、心跳不算
  if (first &amp;&amp; text.trim()) { first = false; monitor.track('ttft', Math.round(performance.now() - t0), { model }) }
  // ...原来的解析逻辑
}</pre></li>
<li><b>接收接口（25 分钟）</b>：Next.js Route Handler <code>/api/monitor</code>（或 Spring Boot Controller）：限制 body 大小、校验字段白名单、按 IP 限流，批量写库。sendBeacon 同源发送，避免跨域预检。</li>
<li><b>看板（30 分钟）</b>：按机型聚合 p75，错误 Top 10，一个页面两张表就够：
<pre>SELECT device, percentile_cont(0.75) WITHIN GROUP (ORDER BY value) AS p75
FROM monitor_events WHERE type = 'ttft' AND created_at &gt; now() - interval '1 day'
GROUP BY device ORDER BY p75 DESC;</pre>
今天的代码是看板聚合逻辑的纯内存版，可以先用它验证计算对不对。</li>
<li><b>Source Map 和验收（20 分钟）</b>：构建出 hidden source map，上传到私有目录后从产物里删掉 .map；故意在页面里抛一个错，确认看板能看到原始文件和行号。</li>
</ol>
<p>做完后用真实数据写一句面试话术："监控发现某机型首字延迟 p75 是其他机型的 X 倍，定位到是 Y，优化后降了 Z%。"没有真实差异就如实写你看到了什么。</p>`,
    code: {"file":"dashboard.mjs","verified":true,"src":"// M42 看板后端的聚合逻辑：按机型算首字延迟（TTFT）p75、LCP p75、错误率，找出最该优化的那一档\n// 上报事件（真实项目里从 monitor_events 表查出来）\nconst events = [\n  ...[620, 700, 680, 750, 900].map(v => ({ type: 'ttft', device: 'iPhone 15', v })),\n  ...[1900, 2300, 2600, 3400, 2800].map(v => ({ type: 'ttft', device: 'Redmi Note 9', v })),\n  ...[800, 950, 870, 1000].map(v => ({ type: 'ttft', device: 'Pixel 8', v })),\n  ...[1600, 1800, 2100].map(v => ({ type: 'lcp', device: 'iPhone 15', v })),\n  ...[3200, 3900, 4600].map(v => ({ type: 'lcp', device: 'Redmi Note 9', v })),\n  ...[2000, 2200].map(v => ({ type: 'lcp', device: 'Pixel 8', v })),\n  { type: 'error', device: 'Redmi Note 9', v: 'ChunkLoadError' },\n  { type: 'error', device: 'Redmi Note 9', v: 'ChunkLoadError' },\n  { type: 'error', device: 'Pixel 8', v: 'ApiError 502' },\n  ...Array.from({ length: 20 }, (_, i) => ({ type: 'pv', device: ['iPhone 15', 'Redmi Note 9', 'Pixel 8'][i % 3] })),\n]\n\nconst p75 = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.ceil(s.length * 0.75) - 1] : '-' }\nconst group = (type, device) => events.filter(e => e.type === type && e.device === device)\n\nconst devices = [...new Set(events.map(e => e.device))]\nconst rows = devices.map(d => {\n  const pv = group('pv', d).length, err = group('error', d).length\n  return { d, ttft: p75(group('ttft', d).map(e => e.v)), lcp: p75(group('lcp', d).map(e => e.v)), errRate: ((err / pv) * 100).toFixed(1) + '%' }\n}).sort((a, b) => b.ttft - a.ttft) // 按首字延迟从慢到快排\n\nconsole.log('机型'.padEnd(12), 'TTFT p75'.padStart(9), 'LCP p75'.padStart(8), '错误率'.padStart(6))\nrows.forEach(r => console.log(r.d.padEnd(14), String(r.ttft).padStart(9), String(r.lcp).padStart(8), r.errRate.padStart(8)))\n\n// 错误 Top N：按错误名聚合计数\nconst top = Object.entries(events.filter(e => e.type === 'error').reduce((m, e) => ((m[e.v] = (m[e.v] || 0) + 1), m), {}))\n  .sort((a, b) => b[1] - a[1])\nconsole.log('错误 Top：', top.map(([k, n]) => `${k} x${n}`).join('，'))\nconst worst = rows[0]\nconsole.log(`结论：${worst.d} 首字延迟 p75 ${worst.ttft}ms，是 iPhone 15 的 ${(worst.ttft / rows.find(r => r.d === 'iPhone 15').ttft).toFixed(1)} 倍，优先排查`)","run":"node dashboard.mjs","output":"机型            TTFT p75  LCP p75    错误率\nRedmi Note 9        2800     4600    28.6%\nPixel 8              950     2200    16.7%\niPhone 15            750     2100     0.0%\n错误 Top： ChunkLoadError x2，ApiError 502 x1\n结论：Redmi Note 9 首字延迟 p75 2800ms，是 iPhone 15 的 3.7 倍，优先排查"},
    quiz: [
      {"code":"SDK 在上报时自己抛了异常，又被全局 error 监听捕获并上报，会发生什么？","opts":["多一条日志而已","可能无限循环上报，把用户页面和服务端都拖垮","浏览器自动拦截"],"ans":1,"explain":"SDK 内部必须 try/catch 隔离，并给自身错误打标记直接丢弃。"},
      {"code":"首字延迟 TTFT 应该从哪里开始计时？","opts":["页面加载完成","发出对话请求的那一刻，到收到第一个有内容的 chunk","用户开始打字时"],"ans":1,"explain":"TTFT 衡量的是\"发出问题到看到第一个字\"，包含网络、网关、模型排队和推理。"},
      {"code":"接口错误上报里带上后端返回的 traceId，主要好处？","opts":["让数据更大","前端报错能直接对应到后端那次请求的日志和链路","提升接口速度"],"ans":1,"explain":"前后端用同一个 traceId 串起来，定位问题不用靠时间戳猜。"},
    ],
    recall: [
      ["M42 监控要覆盖哪几类数据？","JS 错误、资源错误、未处理 Promise、接口错误（带 traceId）、Web Vitals、AI 首字延迟。"],
      ["看板怎么算按机型的 p75？","PostgreSQL 用 percentile_cont(0.75) WITHIN GROUP (ORDER BY value) 按 device 分组。"],
    ],
    task: "3 小时交付：① <code>packages/monitor</code> SDK（错误、接口、Web Vitals、TTFT）；② <code>/api/monitor</code> 接收接口（大小限制 + 限流）；③ 看板页（机型 p75 表 + 错误 Top 10）；④ 故意抛错，截图证明能还原到源码行；⑤ README 加一节\"监控\"。最后到\"项目\"页填仓库链接、勾验收标准。",
    ai: "我给 AI 知识库项目做了前端监控（贴上 SDK 核心代码和看板截图）。请你按大厂 Code Review 标准审查：数据会不会丢、会不会刷爆服务端、隐私有没有泄露、指标算得对不对。只列问题和原因，不要直接给改好的代码。",
  },

  294: {
    goal: "闭卷复盘第 42 周：性能、工程化、监控、微前端与跨端、架构表达五块能脱稿讲 2 分钟",
    why: "前端深度面是你的主场，这一周的内容决定你在一面能不能拉开差距；闭卷检验比重读有效",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先考再看</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸画出本周知识地图（五块，每块写 3 个关键词和 1 个数字）。</li>
<li><b>15 分钟</b>：做下面的周测，再去"复习"页过本周卡片。</li>
<li><b>15 分钟</b>：对照第 288～292 天找漏。</li>
<li><b>30 分钟</b>：到"面试"页选 <b>前端深度</b> 做一轮模拟面试，要求面试官从"你做过的性能优化"开始追问到监控和架构。</li>
<li><b>10 分钟</b>：错的进错题本，写周复盘。</li>
</ol>
<table>
<tr><th>天</th><th>主题</th><th>必须能说出的</th></tr>
<tr><td>288</td><td>性能与 Web Vitals</td><td>三个阈值、p75、LCP 四段、INP 三段、实验室 vs 线上</td></tr>
<tr><td>289</td><td>工程化</td><td>打包四步、Vite 开发快的原因、Tree Shaking 前提、pnpm 幽灵依赖、Turborepo 缓存</td></tr>
<tr><td>290</td><td>监控与埋点</td><td>七类采集、指纹去重、确定性采样、sendBeacon、Source Map 私有化</td></tr>
<tr><td>291</td><td>微前端与跨端</td><td>适用场景、三代沙箱、样式隔离、MF shared、Taro 运行时、setData</td></tr>
<tr><td>292</td><td>架构表达</td><td>六步讲述、分层依赖规则、状态分类、ADR</td></tr>
<tr><td>293</td><td>M42 监控</td><td>SDK + 接收接口 + 看板 + TTFT 数据故事</td></tr>
</table>
<p>本周的判断标准：每一块都能给出<b>一个真实数字</b>。说不出数字的那块，就是下周要回项目里补数据的地方。</p>`,
    quiz: [
      {"code":"页面 CLS p75 = 0.18，最可能的原因和修法？","opts":["JS 太大，做代码分割","图片或广告位没预留尺寸、字体切换导致跳动；给媒体写宽高 / aspect-ratio、预留占位","TTFB 太慢，上 CDN"],"ans":1,"explain":"CLS 衡量布局偏移，和加载速度无直接关系。"},
      {"code":"Vite 生产环境不直接用原生 ESM 而要打包，主要原因？","opts":["浏览器不支持 ESM","避免深层 import 形成请求瀑布，并做 Tree Shaking、压缩和合并","Rollup 更流行"],"ans":1,"explain":"开发阶段本地请求快可以接受瀑布，生产环境网络延迟会被逐层放大。"},
      {"code":"跨域 CDN 脚本报错，监控里只看到 \"Script error.\"，怎么修？","opts":["换成同步脚本","script 标签加 crossorigin=\"anonymous\"，CDN 返回 Access-Control-Allow-Origin","用 try/catch 包整个文件"],"ans":1,"explain":"浏览器出于安全考虑隐藏跨域脚本的错误详情，开启 CORS 后才能拿到。"},
      {"code":"哪种场景最适合上微前端？","opts":["3 人团队的新项目","5 个团队维护的中后台，要求各自独立发布，还有一个 jQuery 老系统要逐步迁移","追求极致首屏的 C 端活动页"],"ans":1,"explain":"微前端解决的是组织和迁移问题，代价是加载和隔离成本。"},
      {"code":"讲架构时，下面哪句最能体现资深水平？","opts":["我们用了最新的技术栈","微前端让发布解耦了，但首屏多了 300ms，我们用空闲预加载抵消了 200ms，剩下的我们接受了","架构没什么问题"],"ans":1,"explain":"能说出代价、量化代价、说明怎么处理，是资深的标志。"},
      {"code":"INP 在实验室环境（Lighthouse）里怎么近似评估？","opts":["看 FCP","看 TBT（总阻塞时间），长任务越多 INP 风险越高","无法评估"],"ans":1,"explain":"INP 需要真实交互，只能线上测；实验室用 TBT 衡量主线程被长任务占用的程度。"},
    ],
    recall: [
      ["本周五块各一句话？","性能看 p75 拆段定位；工程化是建图转换拆 chunk；监控是采集处理上报还原；微前端解决组织问题；架构讲约束、决策和代价。"],
      ["本周最容易错的 3 个点？","首屏图懒加载拖慢 LCP、sideEffects 误删 CSS、ErrorBoundary 抓不到事件回调错误。（写出你自己的版本）"],
    ],
    task: "在 <code>java-365/week42-review.md</code> 写周复盘：① 五块知识地图（每块 3 个关键词 + 1 个真实数字）；② 周测错题和原因；③ 模拟面试里被追问卡住的地方；④ 下周八股二轮的计划。push 到 GitHub。",
    ai: "请你扮演字节跳动前端深度面面试官，进行 30 分钟模拟面试。从\"你做过最有成效的一次性能优化\"开始，按我的回答依次追问到 Web Vitals 指标定位、构建工具、前端监控、微前端或跨端、架构取舍。每次只问一个问题，我答完后先打分（1～5）再追问；结束后给出最弱的三个点和下周补强建议，过程中不要给标准答案。",
  },

  295: {
    goal: "闭卷过一遍 Java 基础与集合最容易失分的 15 题，能一句话答准，并识别出自己说过的错误说法",
    why: "二面、三面不会再问\"HashMap 是什么\"，而是挑你一面答得模糊的细节追问，一个\"链表超过 8 就树化\"就能暴露没吃透",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>红黑树</td><td>自平衡二叉查找树，查找 O(log n)，链表太长时替代链表</td></tr><tr><td>CAS</td><td>比较并交换：值还是旧值才改成新值，否则重试，不加锁</td></tr><tr><td>synchronized</td><td>Java 关键字，给方法或代码块加锁，同一时刻只让一个线程进</td></tr><tr><td>record</td><td>Java 16 起的不可变数据类，自动生成 equals / hashCode</td></tr><tr><td>常量池</td><td>JVM 存字符串字面量的地方，相同字面量只存一份</td></tr><tr><td>受检异常</td><td>编译器强制你 catch 或 throws 的异常，如 IOException</td></tr><tr><td>modCount</td><td>集合的修改计数器，遍历时发现它变了就抛异常（fail-fast）</td></tr><tr><td>@Override</td><td>标注“这是重写父类方法”，写错方法签名时编译报错</td></tr></table>
<p><b>结论</b>：第二轮不再学新东西，目标是把"大概知道"变成"一句话说准"。每题右边的"常见错误说法"，就是面试官最喜欢追问的地方。</p>
<p><b>闭卷用法</b>：先用手挡住右边两列，自己口述一遍答案（30 秒内），再看答案和"常见错误说法"。说错或说不全的，直接记进错题本，第 299 天统一清理。</p>
<table>
<tr><th>#</th><th>最容易失分的题</th><th>一句话答案</th><th>常见错误说法</th></tr>
<tr><td>1</td><td>== 和 equals</td><td>== 对引用比地址；Object.equals 默认也是 ==，String、Integer 等重写成比内容</td><td>❌ equals 就是比内容</td></tr>
<tr><td>2</td><td>重写 equals 为什么要重写 hashCode</td><td>HashMap 先按 hash 找桶再 equals；hash 不同直接被当成不同 key</td><td>❌ 只是规范建议，不重写也能正常用</td></tr>
<tr><td>3</td><td>Integer 缓存</td><td>valueOf 缓存 -128～127，超出范围 == 为 false，包装类一律用 equals；equals 还比类型：Long.equals(Integer) 哪怕数值相同也是 false</td><td>❌ Integer 之间可以放心用 ==</td></tr>
<tr><td>4</td><td>new String("ab") 创建几个对象</td><td>常量池没有 "ab" 时 2 个（池里一个 + 堆上一个），已有时 1 个</td><td>❌ 一定是 2 个</td></tr>
<tr><td>5</td><td>String 为什么不可变</td><td>底层数组 private 且不暴露修改方法，类是 final 不能被继承；JDK 9 起底层是 byte[] + coder</td><td>❌ 因为数组被 final 修饰（final 只锁引用）</td></tr>
<tr><td>6</td><td>Java 是值传递还是引用传递</td><td>只有值传递，对象传的是引用的副本</td><td>❌ 对象是引用传递</td></tr>
<tr><td>7</td><td>重载和重写</td><td>重载编译期按声明类型选；重写运行期按实际类型；重写时访问权限不能更小、受检异常不能更宽。例：List 的 remove(int 下标) 和 remove(Object 元素) 是重载，传 int 字面量走按下标删</td><td>❌ 返回值不同也能构成重载</td></tr>
<tr><td>8</td><td>finally 和 return</td><td>try 里 return x 后 finally 改 x，基本类型返回值不变（已暂存）；finally 里写 return 会覆盖结果并吞掉异常</td><td>❌ finally 改了变量就会改变返回值</td></tr>
<tr><td>9</td><td>接口和抽象类</td><td>接口 JDK 8 有 default / static 方法，JDK 9 有 private 方法，没有实例字段；类单继承、接口多实现</td><td>❌ 接口只能有抽象方法</td></tr>
<tr><td>10</td><td>HashMap 什么时候树化</td><td>链表长度达到 8 且数组长度 ≥ 64 才转红黑树，否则先扩容；节点数降到 6 退化回链表</td><td>❌ 链表超过 8 就转红黑树</td></tr>
<tr><td>11</td><td>容量为什么是 2 的幂</td><td>用 (n-1) &amp; hash 代替取模；hash 高 16 位异或低 16 位让高位参与；扩容时元素要么原位、要么原位 + 旧容量</td><td>❌ 为了节省内存</td></tr>
<tr><td>12</td><td>new HashMap(100) 放 100 个会扩容吗</td><td>会。容量取 128，阈值 128 × 0.75 = 96，第 97 个触发扩容，扩容一律翻倍到 256；想不扩容要传 100 / 0.75 + 1</td><td>❌ 传 100 就能放 100 个</td></tr>
<tr><td>13</td><td>HashMap 线程不安全的表现</td><td>JDK 7 头插法并发扩容可能成环死循环；JDK 8 改尾插解决了环，但仍会丢数据、size 不准</td><td>❌ JDK 8 的 HashMap 已经线程安全</td></tr>
<tr><td>14</td><td>ConcurrentHashMap（JDK 8）</td><td>取消分段锁：空桶用 CAS 放入，非空桶 synchronized 锁头节点；key 和 value 都不能是 null</td><td>❌ 还是 Segment 分段锁，而且允许 null</td></tr>
<tr><td>15</td><td>ArrayList 扩容与 fail-fast</td><td>无参构造是空数组，第一次 add 扩到 10，之后 1.5 倍；foreach 里 remove 会因 modCount 变化抛 ConcurrentModificationException</td><td>❌ new ArrayList() 时就分配了 10 个位置</td></tr>
</table>
<p><b>补充两个高频坑</b>：<code>Arrays.asList</code> 返回固定长度、背后是原数组的视图，<code>set</code> 可以，<code>add</code> / <code>remove</code> 抛 <code>UnsupportedOperationException</code>；<code>List.of</code> 返回的不可变列表连 <code>set</code> 都会抛这个异常。</p>
<p>今天的代码挑了失分率最高的第 2 题：只重写 equals 的 key 放进 HashMap 会变成两个；可变对象放进去后改字段，get 和 containsKey 都找不到它（但它还在 map 里，造成内存泄漏）。<b>结论：HashMap 的 key 用不可变对象，最好用 record。</b></p>
<p><b>面试这样答：</b>HashMap 查找时先用 key 的 hashCode 经过高低位异或扰动，再用 (n-1) &amp; hash 定位桶，桶里再用 equals 比较。所以 equals 相等的对象 hashCode 必须相等，否则会落进不同的桶，被当成两个 key。另外 key 必须不可变，放进去后改了参与 hashCode 的字段，就再也找不到它了，所以我一般用 String、包装类或 record 做 key。</p>`,
    code: {"file":"HashTrap.java","verified":true,"src":"import java.util.*;\n\n// 二轮最易错点：equals / hashCode 契约 + 可变对象做 HashMap 的 key\npublic class HashTrap {\n    // 只重写 equals，不重写 hashCode\n    static class BadKey {\n        final String id;\n        BadKey(String id) { this.id = id; }\n        @Override public boolean equals(Object o) { return o instanceof BadKey k && k.id.equals(id); }\n    }\n\n    // 两个都重写，但字段可变\n    static class MutableKey {\n        String id;\n        MutableKey(String id) { this.id = id; }\n        @Override public boolean equals(Object o) { return o instanceof MutableKey k && k.id.equals(id); }\n        @Override public int hashCode() { return id.hashCode(); }\n    }\n\n    // 正确做法：不可变 record，自动生成 equals / hashCode\n    record GoodKey(String id) {}\n\n    public static void main(String[] args) {\n        Map<BadKey, Integer> bad = new HashMap<>();\n        bad.put(new BadKey(\"u1\"), 1);\n        bad.put(new BadKey(\"u1\"), 2);\n        // 两个 key equals 为 true，但 hashCode 不同 → 落在不同桶，HashMap 当成两个 key\n        System.out.println(\"BadKey equals: \" + new BadKey(\"u1\").equals(new BadKey(\"u1\")) + \", map size: \" + bad.size());\n        System.out.println(\"BadKey get: \" + bad.get(new BadKey(\"u1\")));\n\n        Set<BadKey> set = new HashSet<>(List.of(new BadKey(\"u1\")));\n        System.out.println(\"BadKey contains: \" + set.contains(new BadKey(\"u1\")));\n\n        Map<MutableKey, Integer> mm = new HashMap<>();\n        MutableKey k = new MutableKey(\"u1\");\n        mm.put(k, 100);\n        k.id = \"u2\"; // 放进去之后改了参与 hashCode 的字段\n        System.out.println(\"改字段后 get(k): \" + mm.get(k));\n        System.out.println(\"用旧值 get(u1): \" + mm.get(new MutableKey(\"u1\")));\n        System.out.println(\"containsValue(100): \" + mm.containsValue(100) + \", size: \" + mm.size());\n\n        Map<GoodKey, Integer> good = new HashMap<>();\n        good.put(new GoodKey(\"u1\"), 1);\n        good.put(new GoodKey(\"u1\"), 2);\n        System.out.println(\"GoodKey size: \" + good.size() + \", get: \" + good.get(new GoodKey(\"u1\")));\n    }\n}","run":"java HashTrap.java","output":"BadKey equals: true, map size: 2\nBadKey get: null\nBadKey contains: false\n改字段后 get(k): null\n用旧值 get(u1): null\ncontainsValue(100): true, size: 1\nGoodKey size: 1, get: 2"},
    quiz: [
      {"code":"Map<String, Integer> m = new HashMap<>(100);\n依次 put 100 个不同的 key，会发生扩容吗？","opts":["不会，容量就是 100","会，实际容量 128，阈值 96，第 97 个触发扩容到 256","会，阈值 75"],"ans":1,"explain":"tableSizeFor 把 100 向上取到 2 的幂 128，阈值 = 128 × 0.75 = 96。"},
      {"code":"Integer a = 127, b = 127, c = 128, d = 128;\nLong e = 127L;\nSystem.out.println((a == b) + \" \" + (c == d) + \" \" + e.equals(127));","opts":["true false true","true false false","true true false"],"ans":1,"explain":"127 在缓存内；128 是两个对象；e.equals(127) 里 127 装箱成 Integer，Long.equals 要求类型也是 Long，所以 false。"},
      {"code":"static int f() {\n  int x = 1;\n  try { return x; } finally { x = 2; }\n}\nSystem.out.println(f());","opts":["1","2","编译错误"],"ans":0,"explain":"return 时把 x 的值 1 暂存起来，finally 改的是局部变量，不影响已暂存的返回值。"},
      {"code":"List<Integer> list = new ArrayList<>(List.of(1, 2, 3));\nlist.remove(1);\nSystem.out.println(list);","opts":["[2, 3]","[1, 3]","[1, 2]"],"ans":1,"explain":"remove(int) 按下标删除，删掉的是下标 1 的元素 2。要按值删写 remove(Integer.valueOf(1))。"},
      {"code":"List<String> l = Arrays.asList(\"a\", \"b\");\nl.set(0, \"x\");\nl.add(\"c\");","opts":["正常，l 变成 [x, b, c]","set 成功，add 抛 UnsupportedOperationException","set 就抛异常"],"ans":1,"explain":"Arrays.asList 返回固定长度、背后是原数组的视图：能改元素，不能增删。"},
      {"code":"HashMap 某个桶的链表长度到了 9，此时 table 长度是 16，会怎样？","opts":["转红黑树","先扩容到 32，不树化","抛异常"],"ans":1,"explain":"treeifyBin 里会检查 table 长度 < 64（MIN_TREEIFY_CAPACITY）就优先扩容。"},
    ],
    recall: [
      ["HashMap 树化条件？","链表长度达到 8 且数组长度 ≥ 64；数组不够 64 先扩容；节点降到 6 退化。"],
      ["为什么 equals 相等 hashCode 必须相等？","HashMap 先按 hash 定位桶再 equals，hash 不同会落进不同桶，被当成两个 key。"],
      ["new HashMap(100) 放 100 个会扩容吗？","会，容量 128，阈值 96，第 97 个触发扩容。"],
    ],
    task: "闭卷 20 分钟：① 遮住表格右两列，把 15 题逐题口述并录音；② 对照答案，把说错或不完整的题号写进错题本，标注错误类型（概念不清 / 记混 / 表达不完整 / 粗心）；③ 运行 <code>HashTrap.java</code>，把 MutableKey 改成 record，再跑一遍，写一句话解释输出为什么变了。",
    ai: "我在做 Java 基础与集合的二轮闭卷复习。请你扮演阿里 P7 面试官，从 HashMap 开始问我，每题我回答后你必须追问一层更深的细节（比如树化条件、扩容迁移、并发问题），连续追问 5 题。一次只问一个问题，不要提前给答案，最后告诉我哪两题答得最差。",
  },

  296: {
    goal: "闭卷过一遍并发最容易失分的 15 题，重点吃透线程池执行顺序、volatile 边界和 ThreadLocal 泄漏",
    why: "并发是 Java 后端二面的重灾区，线程池参数和执行顺序几乎必问，答错一个顺序就会被认定\"没真用过\"",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>CAS</td><td>见第 295 天：比较并交换，不加锁的原子更新</td></tr><tr><td>ABA</td><td>值从 A 改成 B 又改回 A，CAS 以为没变过</td></tr><tr><td>AQS</td><td>JUC 锁的底座：一个状态数字 + 排队等待的线程队列</td></tr><tr><td>LongAdder</td><td>把一个计数拆成多格各自累加，读时求和，高并发下比 CAS 快</td></tr><tr><td>指令重排</td><td>CPU 和编译器为了快，会调换互不依赖的指令顺序</td></tr><tr><td>虚假唤醒</td><td>没人 notify 线程也可能醒来，所以要用 while 重新检查条件</td></tr><tr><td>jstack</td><td>JDK 命令，打印 Java 进程里所有线程的状态和调用栈</td></tr><tr><td>载体线程</td><td>真正跑在操作系统上的线程，虚拟线程挂在它上面执行</td></tr></table>
<p><b>结论</b>：并发题失分大多不是"不知道"，而是边界说不准：volatile 能做什么不能做什么、线程池先入队还是先加线程、ThreadLocal 的 key 是弱引用为什么还会泄漏。</p>
<p><b>闭卷用法</b>：先用手挡住右边两列，自己口述一遍答案（30 秒内），再看答案和"常见错误说法"。说错或说不全的，直接记进错题本，第 299 天统一清理。</p>
<table>
<tr><th>#</th><th>最容易失分的题</th><th>一句话答案</th><th>常见错误说法</th></tr>
<tr><td>1</td><td>volatile 保证什么</td><td>保证可见性和禁止指令重排，不保证原子性，i++ 仍不安全</td><td>❌ volatile 可以替代 synchronized</td></tr>
<tr><td>2</td><td>synchronized 锁的是什么</td><td>锁对象：实例方法锁 this，静态方法锁 Class 对象，代码块锁括号里的对象；可重入</td><td>❌ 锁的是那段代码</td></tr>
<tr><td>3</td><td>锁升级</td><td>无锁 → 偏向锁 → 轻量级锁（CAS 自旋）→ 重量级锁；JDK 15 起偏向锁默认关闭并废弃</td><td>❌ 锁会自动降级回偏向锁</td></tr>
<tr><td>4</td><td>CAS 的问题</td><td>ABA（用 AtomicStampedReference 加版本号）、高竞争自旋浪费 CPU（用 LongAdder 分段累加）、只能保证一个变量</td><td>❌ CAS 无锁，所以永远比加锁快</td></tr>
<tr><td>5</td><td>AQS 是什么</td><td>一个 volatile int state + 双向等待队列的同步器框架，ReentrantLock、Semaphore、CountDownLatch 都基于它</td><td>❌ AQS 是一种锁</td></tr>
<tr><td>6</td><td>ReentrantLock 和 synchronized</td><td>ReentrantLock 可中断、可超时 tryLock、可选公平、可多个 Condition，必须 finally 里 unlock</td><td>❌ ReentrantLock 一定比 synchronized 快</td></tr>
<tr><td>7</td><td>线程池执行顺序</td><td>核心线程 → 入队 → 队列满了才开非核心线程到 max → 拒绝</td><td>❌ 先把线程加到 max 再入队</td></tr>
<tr><td>8</td><td>为什么不用 Executors</td><td>Fixed / Single 用无界队列，任务堆积 OOM；Cached 线程数无上限，可能耗尽资源</td><td>❌ newFixedThreadPool 很安全</td></tr>
<tr><td>9</td><td>四种拒绝策略</td><td>Abort 抛异常（默认）、CallerRuns 让提交线程自己执行（起到降速作用）、Discard、DiscardOldest</td><td>❌ 默认是直接丢弃</td></tr>
<tr><td>10</td><td>ThreadLocal 内存泄漏</td><td>ThreadLocalMap 的 key 是弱引用，value 是强引用；线程池线程长期存活，value 释放不掉还会串数据，用完 finally remove</td><td>❌ key 是弱引用，所以不会泄漏</td></tr>
<tr><td>11</td><td>CountDownLatch 和 CyclicBarrier</td><td>前者一次性，等 N 件事完成；后者可复用，N 个线程互相等齐再一起走</td><td>❌ 两者可以随便互换</td></tr>
<tr><td>12</td><td>sleep 和 wait</td><td>sleep 不释放锁；wait 释放锁，必须在 synchronized 里调用，条件判断要用 while 防虚假唤醒</td><td>❌ wait 用 if 判断条件就够了</td></tr>
<tr><td>13</td><td>线程的 6 种状态</td><td>NEW、RUNNABLE、BLOCKED、WAITING、TIMED_WAITING、TERMINATED；等 synchronized 是 BLOCKED，等 ReentrantLock 是 WAITING（jstack 里显示 WAITING (parking)，parking 指被 LockSupport.park 挂起）</td><td>❌ Java 线程有 RUNNING 状态</td></tr>
<tr><td>14</td><td>死锁四条件和解法</td><td>互斥、占有且等待、不可剥夺、循环等待；最常用的是固定加锁顺序破坏循环等待，用 jstack 定位</td><td>❌ 死锁只能重启解决</td></tr>
<tr><td>15</td><td>虚拟线程</td><td>JDK 21 正式版，适合 IO 密集，不要池化；JDK 21 里在 synchronized 内阻塞会钉住载体线程（JDK 24 已改进）</td><td>❌ 虚拟线程能让 CPU 密集任务更快</td></tr>
</table>
<p>今天的代码挑了第 7 题：core = 1、max = 2、队列容量 2，提交 5 个卡住的任务。你会看到 t2、t3 先进队列，直到队列满了 t4 才触发第 2 个线程，t5 被拒绝。对照组用无界队列，提交 100 个任务线程数始终是 1，max 设成 10 也没用。</p>
<p><b>面试这样答：</b>线程池提交任务时，线程数小于核心数就新建核心线程；否则先放进队列；队列满了且线程数小于最大值才新建非核心线程；都满了走拒绝策略。所以用无界队列时最大线程数形同虚设，任务会一直堆到 OOM。我们项目里按接口类型分了线程池，用有界队列加 CallerRunsPolicy，满了就让调用线程自己执行，起到自然限流的效果，同时监控队列长度和拒绝次数。</p>`,
    code: {"file":"PoolOrder.java","verified":true,"src":"import java.util.concurrent.*;\nimport java.util.concurrent.atomic.AtomicInteger;\n\n// 二轮最易错点：线程池的执行顺序是 核心线程 → 队列 → 非核心线程 → 拒绝，不是\"先加满线程再排队\"\npublic class PoolOrder {\n    public static void main(String[] args) throws Exception {\n        CountDownLatch gate = new CountDownLatch(1); // 让所有任务卡住，状态才可观察、可复现\n        AtomicInteger done = new AtomicInteger();\n        ThreadPoolExecutor pool = new ThreadPoolExecutor(\n                1, 2,                          // core = 1，max = 2\n                60, TimeUnit.SECONDS,\n                new ArrayBlockingQueue<>(2),   // 有界队列，容量 2\n                new ThreadPoolExecutor.AbortPolicy());\n\n        for (int i = 1; i <= 5; i++) {\n            int id = i;\n            try {\n                pool.execute(() -> {\n                    try { gate.await(); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }\n                    done.incrementAndGet();\n                });\n                System.out.printf(\"提交 t%d → 线程数 %d，队列 %d%n\", id, pool.getPoolSize(), pool.getQueue().size());\n            } catch (RejectedExecutionException e) {\n                System.out.printf(\"提交 t%d → 被拒绝（线程已到 max，队列已满）%n\", id);\n            }\n        }\n\n        gate.countDown(); // 放行\n        pool.shutdown();\n        pool.awaitTermination(5, TimeUnit.SECONDS);\n        System.out.println(\"执行完成的任务数：\" + done.get());\n\n        // 对照：无界队列时 max 形同虚设，线程数永远只有 core 个\n        ThreadPoolExecutor unbounded = new ThreadPoolExecutor(1, 10, 60, TimeUnit.SECONDS, new LinkedBlockingQueue<>());\n        CountDownLatch gate2 = new CountDownLatch(1);\n        for (int i = 0; i < 100; i++) unbounded.execute(() -> { try { gate2.await(); } catch (InterruptedException e) { } });\n        System.out.println(\"无界队列提交 100 个任务后：线程数 \" + unbounded.getPoolSize() + \"，队列 \" + unbounded.getQueue().size());\n        gate2.countDown();\n        unbounded.shutdown();\n        unbounded.awaitTermination(5, TimeUnit.SECONDS);\n    }\n}","run":"java PoolOrder.java","output":"提交 t1 → 线程数 1，队列 0\n提交 t2 → 线程数 1，队列 1\n提交 t3 → 线程数 1，队列 2\n提交 t4 → 线程数 2，队列 2\n提交 t5 → 被拒绝（线程已到 max，队列已满）\n执行完成的任务数：4\n无界队列提交 100 个任务后：线程数 1，队列 99"},
    quiz: [
      {"code":"core = 2，max = 4，ArrayBlockingQueue(10)，\n同时提交 8 个长时间运行的任务，线程数是多少？","opts":["4","2，其余 6 个在队列里","8"],"ans":1,"explain":"队列还没满（6 < 10），不会创建非核心线程。"},
      {"code":"volatile int count = 0;\n10 个线程各执行 count++ 1000 次，结果？","opts":["一定是 10000","可能小于 10000","编译错误"],"ans":1,"explain":"count++ 是读、加、写三步，volatile 只保证可见性，不保证这三步原子执行。用 AtomicInteger 或 LongAdder。"},
      {"code":"线程 A 在 ReentrantLock.lock() 上排队，jstack 里它的状态是？","opts":["BLOCKED","WAITING (parking)","RUNNABLE"],"ans":1,"explain":"AQS 用 LockSupport.park 挂起线程，状态是 WAITING；只有等 synchronized 监视器锁才是 BLOCKED。"},
      {"code":"Tomcat 线程池里用 ThreadLocal 存当前用户，\n拦截器里 set 了但没 remove，最典型的线上现象？","opts":["启动失败","后续请求复用同一线程时读到上一个用户的信息","直接 OOM 崩溃"],"ans":1,"explain":"线程被复用，ThreadLocalMap 里的旧值还在。串数据比泄漏更危险，必须 finally remove。"},
      {"code":"class A {\n  synchronized void m1() {}\n  static synchronized void m2() {}\n}\n线程 1 调 a.m1()、线程 2 同时调 A.m2()，会互斥吗？","opts":["会","不会，一个锁实例 a，一个锁 A.class","取决于 JVM"],"ans":1,"explain":"锁对象不同就不互斥。"},
      {"code":"线程池使用 CallerRunsPolicy，队列满了时会怎样？","opts":["任务被丢弃","由提交任务的线程自己执行这个任务，提交速度自然变慢","抛 RejectedExecutionException"],"ans":1,"explain":"提交线程忙着执行任务就没空继续提交，相当于反压。代价是调用方响应变慢。"},
    ],
    recall: [
      ["线程池执行顺序？","核心线程 → 队列 → 非核心线程（到 max）→ 拒绝策略；无界队列会让 max 失效。"],
      ["ThreadLocal 为什么会泄漏？","key 是弱引用会被回收，但 value 是强引用挂在长期存活的线程上；用完要 finally remove。"],
      ["volatile 能保证什么？","可见性和有序性（禁止重排），不保证复合操作的原子性。"],
    ],
    task: "闭卷 20 分钟：① 遮住右两列口述 15 题并录音，错的进错题本并标错误类型；② 运行 <code>PoolOrder.java</code>，把队列换成 <code>SynchronousQueue</code>，先写下你预测的 5 行输出，再运行对照；③ 写一句话解释 SynchronousQueue 下为什么线程会更快加到 max。",
    ai: "我在做 Java 并发二轮闭卷复习。请你扮演字节后端面试官，围绕\"你项目里的线程池怎么配置的\"连续追问：参数怎么定、队列怎么选、拒绝策略、监控指标、ThreadLocal 清理、虚拟线程能不能替代。一次一个问题，我答完先指出错误说法再追问，不要直接给标准答案。",
  },

  297: {
    goal: "闭卷过一遍 JVM 最容易失分的 15 题，重点分清类加载\"准备\"和\"初始化\"、四种引用、G1 和 ZGC 的差别",
    why: "JVM 题看起来理论，但面试官会用\"线上 CPU 100% 怎么查\"\"OOM 怎么定位\"把你拉到实战，背过和真懂一问就分出来",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>clinit</td><td>编译器把静态赋值和 static 块合成的类初始化方法</td></tr><tr><td>TLAB / 指针碰撞</td><td>每个线程在 Eden 预留一小块，分配时把指针往后挪一下就行</td></tr><tr><td>Mark Word</td><td>对象头里的一段，存哈希码、锁状态、GC 分代年龄</td></tr><tr><td>Region</td><td>G1 把堆切成很多等大的小块，按块挑垃圾最多的回收</td></tr><tr><td>染色指针 / 读屏障</td><td>ZGC 在指针里打标记位，读对象时顺手检查并修正</td></tr><tr><td>安全点</td><td>线程能被安全暂停的位置，如方法返回、循环跳转处</td></tr><tr><td>MAT 支配树</td><td>MAT 用它算“删掉这个对象能释放多少内存”，找泄漏源</td></tr><tr><td>DCL</td><td>双重检查锁单例：锁外、锁内各判一次空，实例要加 volatile</td></tr></table>
<p><b>结论</b>：JVM 二轮的重点是"说准边界"：哪个区域线程私有、对象什么时候进老年代、类什么时候被初始化、ZGC 到底有没有停顿。最后一题线上排查流程要能完整说出命令。</p>
<p><b>闭卷用法</b>：先用手挡住右边两列，自己口述一遍答案（30 秒内），再看答案和"常见错误说法"。说错或说不全的，直接记进错题本，第 299 天统一清理。</p>
<table>
<tr><th>#</th><th>最容易失分的题</th><th>一句话答案</th><th>常见错误说法</th></tr>
<tr><td>1</td><td>运行时数据区</td><td>线程私有：程序计数器、虚拟机栈、本地方法栈；共享：堆、方法区（JDK 8 起元空间，在本地内存）</td><td>❌ 字符串常量池在元空间（JDK 7 起已在堆）</td></tr>
<tr><td>2</td><td>哪些区域会 OOM</td><td>只有程序计数器不会；栈深度超了是 StackOverflowError，线程建太多是 OOM: unable to create native thread</td><td>❌ 栈只会 StackOverflowError</td></tr>
<tr><td>3</td><td>对象创建过程</td><td>类加载检查 → 分配内存（指针碰撞 / 空闲列表，优先 TLAB）→ 零值 → 设置对象头 → 执行构造方法</td><td>❌ new 是原子的，不会重排（所以 DCL 要 volatile）</td></tr>
<tr><td>4</td><td>怎么判断对象可回收</td><td>可达性分析：从 GC Roots（栈里的引用、静态变量、常量、JNI 引用、被锁住的对象）出发不可达</td><td>❌ Java 用引用计数</td></tr>
<tr><td>5</td><td>四种引用</td><td>强；软（内存不够才回收，做缓存）；弱（下次 GC 就回收，WeakHashMap、ThreadLocal 的 key）；虚（只用来收回收通知，配合引用队列）</td><td>❌ 软引用和弱引用差不多</td></tr>
<tr><td>6</td><td>三种回收算法</td><td>标记-清除有碎片；标记-复制用于新生代（Eden : S0 : S1 = 8 : 1 : 1，只浪费 10%）；标记-整理用于老年代</td><td>❌ 新生代复制算法浪费一半内存</td></tr>
<tr><td>7</td><td>对象什么时候进老年代</td><td>年龄到阈值（默认 15，对象头只有 4 位）、大对象直接进、Survivor 放不下、动态年龄判定</td><td>❌ 只有年龄到 15 才会晋升</td></tr>
<tr><td>8</td><td>什么会触发 Full GC</td><td>老年代不够、元空间不够、System.gc()、空间分配担保失败；Young GC 是 Eden 满</td><td>❌ Full GC 只回收老年代</td></tr>
<tr><td>9</td><td>G1 的特点</td><td>堆切成等大 Region，大对象放 Humongous 区；优先回收垃圾最多的 Region，可设停顿目标；JDK 9 起默认</td><td>❌ G1 不分代</td></tr>
<tr><td>10</td><td>ZGC 的特点</td><td>染色指针 + 读屏障，并发整理，停顿通常在毫秒以下且不随堆增大；JDK 21 加入分代模式；CMS 已在 JDK 14 移除</td><td>❌ ZGC 完全没有停顿</td></tr>
<tr><td>11</td><td>STW 和安全点</td><td>所有收集器都有 STW，只是长短不同；线程跑到安全点才能被暂停</td><td>❌ 并发收集器不需要暂停</td></tr>
<tr><td>12</td><td>类加载五步</td><td>加载 → 验证 → 准备（静态变量赋零值，编译期常量直接赋值）→ 解析 → 初始化（执行 clinit，按书写顺序；只执行写了“= 值”的语句，没写赋值的 static int b; 不会被重置）</td><td>❌ 准备阶段就把 static int a = 5 赋成 5</td></tr>
<tr><td>13</td><td>什么会触发类初始化</td><td>new、读写非常量静态字段、调静态方法、反射、初始化子类前先初始化父类、main 所在类；子类引用父类静态字段、new 数组、读编译期常量都不触发</td><td>❌ Child.value 会初始化 Child</td></tr>
<tr><td>14</td><td>双亲委派和打破</td><td>先交给父加载器（Bootstrap → Platform → Application），父加载不了才自己来，防止核心类被篡改，JVM 还禁止应用自己定义 java. 开头的包（抛 SecurityException）；SPI 用线程上下文类加载器、Tomcat 每个应用独立加载器都打破了它</td><td>❌ 自己写 java.lang.String 能替换 JDK 的</td></tr>
<tr><td>15</td><td>线上排查流程</td><td>CPU 高：top -Hp 找线程 → 线程 id 转 16 进制 → jstack 搜 nid；内存高：jstat -gcutil 看 GC，jmap 或 HeapDumpOnOutOfMemoryError 拿堆转储，MAT 看支配树；也可以用 Arthas</td><td>❌ OOM 了就调大 -Xmx</td></tr>
</table>
<p>今天的代码挑了第 12、13 题：经典单例计数题（a = 1，b = 0，因为 b 的赋值语句在构造器之后执行）和五种"会不会触发初始化"的场景，逐条打印证明。</p>
<p><b>面试这样答：</b>类加载分加载、验证、准备、解析、初始化。准备阶段只给静态变量分配内存并赋零值，编译期常量会直接赋值；初始化阶段才按书写顺序执行静态赋值和静态代码块。主动使用才触发初始化，比如 new、调用静态方法、读写非常量静态字段；通过子类读父类静态字段只初始化父类，new 数组和读编译期常量都不触发。这就是为什么单例里静态实例写在计数字段前面时，后面的显式赋值会把构造器里加过的值覆盖掉。</p>`,
    code: {"file":"InitOrder.java","verified":true,"src":"// 二轮最易错点：类加载的\"准备\"和\"初始化\"是两步；哪些操作会触发初始化\npublic class InitOrder {\n    // 经典题：静态字段按书写顺序初始化\n    static class Singleton {\n        private static final Singleton INSTANCE = new Singleton(); // ① 先执行构造器：a=1, b=1\n        static int a;          // ② 没有赋值语句，保持 1\n        static int b = 0;      // ③ 有赋值语句，被重新赋成 0\n        private Singleton() { a++; b++; }\n        static Singleton get() { return INSTANCE; }\n    }\n\n    static class Parent {\n        static { System.out.println(\"  Parent 初始化\"); }\n        static int value = 10;\n        static final int CONST = 20;            // 编译期常量，会被内联到调用方\n        static final Integer BOXED = 30;        // 不是编译期常量（需要运行时装箱）\n    }\n\n    static class Child extends Parent {\n        static { System.out.println(\"  Child 初始化\"); }\n    }\n\n    public static void main(String[] args) {\n        Singleton.get();\n        System.out.println(\"Singleton: a=\" + Singleton.a + \", b=\" + Singleton.b);\n\n        System.out.println(\"1. 读编译期常量 Parent.CONST：\");\n        System.out.println(\"  值 \" + Parent.CONST + \"（没有触发初始化）\");\n\n        System.out.println(\"2. 创建数组 new Child[3]：\");\n        Child[] arr = new Child[3];\n        System.out.println(\"  长度 \" + arr.length + \"（没有触发初始化）\");\n\n        System.out.println(\"3. 通过子类读父类静态字段 Child.value：\");\n        System.out.println(\"  值 \" + Child.value + \"（只初始化 Parent，不初始化 Child）\");\n\n        System.out.println(\"4. new Child()：\");\n        new Child();\n        System.out.println(\"  父类已初始化过，只剩 Child\");\n\n        System.out.println(\"5. 再读 Parent.BOXED：\" + Parent.BOXED + \"（类只初始化一次，不再打印）\");\n    }\n}","run":"java InitOrder.java","output":"Singleton: a=1, b=0\n1. 读编译期常量 Parent.CONST：\n  值 20（没有触发初始化）\n2. 创建数组 new Child[3]：\n  长度 3（没有触发初始化）\n3. 通过子类读父类静态字段 Child.value：\n  Parent 初始化\n  值 10（只初始化 Parent，不初始化 Child）\n4. new Child()：\n  Child 初始化\n  父类已初始化过，只剩 Child\n5. 再读 Parent.BOXED：30（类只初始化一次，不再打印）"},
    quiz: [
      {"code":"class S {\n  static int a = 0;\n  static S I = new S();\n  static int b;\n  S() { a++; b++; }\n}\n首次使用 S 后 a、b 分别是？","opts":["a=1, b=1","a=1, b=0","a=0, b=1"],"ans":0,"explain":"按书写顺序：a=0 → 构造器让 a=1、b=1 → b 没有赋值语句，保持 1。只有写成 static int b = 0 放在后面才会变回 0。"},
      {"code":"不断 new Thread(() -> sleep(长时间)).start()，最终最可能报什么？","opts":["StackOverflowError","OutOfMemoryError: unable to create native thread","OutOfMemoryError: Java heap space"],"ans":1,"explain":"每个线程要分配本地栈内存，操作系统线程数或内存耗尽时报这个错，调大 -Xmx 反而更糟。"},
      {"code":"对象年龄阈值为什么最大只能是 15？","opts":["经验值","对象头 Mark Word 里分代年龄只占 4 个 bit","JVM 规范规定"],"ans":1,"explain":"4 bit 最大能表示 15，-XX:MaxTenuringThreshold 设置超过 15 会被拒绝。"},
      {"code":"线上 Java 进程 CPU 100%，正确的排查顺序？","opts":["直接重启","top -Hp 找到最忙的线程 → 线程 id 转 16 进制 → jstack 里按 nid 找到对应栈","先 jmap 导出堆"],"ans":1,"explain":"CPU 问题看线程栈，内存问题才看堆。也可以用 Arthas thread -n 3 一步到位。"},
      {"code":"在自己项目里写一个 java.lang.String 类（JDK 21），会怎样？","opts":["替换掉 JDK 的 String","用不了：JDK 9+ 的 javac 直接报「程序包已存在于另一个模块中: java.base」；就算绕过编译，运行时双亲委派也只会加载 JDK 自带的 String","能编译运行，但只是普通的同名类，和 JDK 的 String 互不影响"],"ans":1,"explain":"JDK 9 起 java.lang 属于 java.base 模块，javac 不允许别的代码再声明这个包（实测 JDK 21 报「程序包已存在于另一个模块中」）。JDK 8 时代能编译，但运行时双亲委派先交给 Bootstrap，加载的仍是 JDK 的 String，自定义 java.* 包还会被 SecurityException 拒绝。"},
      {"code":"ThreadLocal 的 key 用的是哪种引用？为什么？","opts":["强引用，防止丢失","弱引用，ThreadLocal 对象没人用时 key 能被回收","软引用，内存不足才回收"],"ans":1,"explain":"key 被回收后 value 还在，要靠 remove 或下次 set / get 时清理过期条目。"},
    ],
    recall: [
      ["准备阶段和初始化阶段的区别？","准备阶段给静态变量赋零值（编译期常量直接赋值）；初始化阶段按书写顺序执行静态赋值和 static 块。"],
      ["什么操作不会触发类初始化？","子类引用父类静态字段（子类不初始化）、new 数组、读编译期常量。"],
      ["CPU 100% 怎么排查？","top -Hp 找线程 → 线程 id 转 16 进制 → jstack 按 nid 找栈；或 Arthas thread -n。"],
    ],
    task: "闭卷 20 分钟：① 遮住右两列口述 15 题并录音，错的进错题本；② 运行 <code>InitOrder.java</code>，把 <code>static int b = 0;</code> 挪到 INSTANCE 之前，先预测输出再运行；③ 把第 15 题的排查流程写成一张 5 行的命令清单，贴在错题本首页。",
    ai: "我在做 JVM 二轮闭卷复习。请你扮演腾讯后端面试官，用\"线上服务 Full GC 频繁、接口超时\"这个场景，一步步追问我：先看什么指标、用什么命令、怎么判断是内存泄漏还是配置问题、G1 怎么调。每次只问一个问题，我答错时只告诉我错在哪个方向，不要给答案。",
  },

  298: {
    goal: "闭卷过一遍 Spring 最容易失分的 15 题，重点吃透 Bean 生命周期、三级缓存、@Transactional 失效和传播行为",
    why: "Spring 是 Java 后端面试必考，二面最爱追问事务失效和循环依赖，而这正是项目里真踩过坑才答得准的地方",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>Bean</td><td>由 Spring 容器创建和管理的对象</td></tr><tr><td>IoC</td><td>控制反转：对象不自己 new 依赖，由容器创建好塞进来</td></tr><tr><td>AOP</td><td>面向切面：把事务、日志这类横切逻辑织到方法前后，像中间件</td></tr><tr><td>代理 / CGLIB</td><td>代理是包一层的替身对象；CGLIB 靠生成子类来做代理</td></tr><tr><td>Servlet / DispatcherServlet</td><td>Servlet 是 Java Web 处理请求的规范；后者是 MVC 的总入口</td></tr><tr><td>Aware</td><td>让 Bean 拿到容器信息的回调接口，如 BeanNameAware</td></tr><tr><td>BeanPostProcessor</td><td>Bean 初始化前后的钩子，AOP 代理就在这里生成</td></tr><tr><td>受检异常</td><td>见第 295 天：编译器强制处理的异常，IOException 就是</td></tr></table>
<p><b>结论</b>：Spring 题的核心只有两个机制：<b>容器</b>（Bean 怎么创建、注入、初始化）和<b>代理</b>（AOP 和事务都靠它）。大部分"失效"问题，答案都是"调用没经过代理"。</p>
<p><b>闭卷用法</b>：先用手挡住右边两列，自己口述一遍答案（30 秒内），再看答案和"常见错误说法"。说错或说不全的，直接记进错题本，第 299 天统一清理。</p>
<table>
<tr><th>#</th><th>最容易失分的题</th><th>一句话答案</th><th>常见错误说法</th></tr>
<tr><td>1</td><td>IoC 和 DI</td><td>对象的创建和依赖关系交给容器；推荐构造器注入：字段可 final、方便测试、能提前暴露循环依赖</td><td>❌ IoC 就是 @Autowired</td></tr>
<tr><td>2</td><td>Bean 生命周期</td><td>实例化 → 属性填充 → Aware 回调 → BeanPostProcessor 前置 → @PostConstruct → afterPropertiesSet → init-method → BeanPostProcessor 后置（AOP 代理在这里生成）→ 使用 → 销毁</td><td>❌ 代理在实例化时就创建好了</td></tr>
<tr><td>3</td><td>三级缓存</td><td>一级成品、二级半成品、三级是能生成早期引用（必要时提前生成代理）的工厂；只能解决单例 + 字段 / setter 注入的循环依赖；构造器注入互相依赖时启动直接报 BeanCurrentlyInCreationException</td><td>❌ 构造器注入的循环依赖也能解决</td></tr>
<tr><td>4</td><td>为什么要第三级缓存</td><td>有 AOP 时，注入给别人的早期引用必须是代理，又不想给所有 Bean 都提前创建代理，所以用工厂延迟决定</td><td>❌ 二级缓存就够了</td></tr>
<tr><td>5</td><td>Spring Boot 对循环依赖的态度</td><td>Boot 2.6 起默认禁止循环依赖，启动报错并提示 circular references，要显式开 spring.main.allow-circular-references</td><td>❌ Boot 默认就能解决循环依赖</td></tr>
<tr><td>6</td><td>AOP 用什么代理</td><td>JDK 动态代理（基于接口）和 CGLIB（生成子类）；Boot 2.0 起默认 proxyTargetClass = true 用 CGLIB；final 类和方法增强不了</td><td>❌ 有接口就一定用 JDK 代理</td></tr>
<tr><td>7</td><td>@Transactional 失效场景</td><td>自调用（this 不经过代理）、private 或 final 方法、异常被 catch 吞了、抛受检异常（默认只回滚 RuntimeException 和 Error）、类不归 Spring 管、在新线程里操作、存储引擎不支持事务</td><td>❌ 加了 @Transactional 出错就一定回滚</td></tr>
<tr><td>8</td><td>传播行为</td><td>REQUIRED 有就加入没有就新建（默认）；REQUIRES_NEW 挂起外层、开独立事务；NESTED 用保存点，外层回滚它也回滚，它回滚不影响外层</td><td>❌ REQUIRES_NEW 和 NESTED 一样</td></tr>
<tr><td>9</td><td>内层 REQUIRED 抛异常被外层 catch</td><td>内层已把整个事务标记为 rollback-only，外层提交时抛 UnexpectedRollbackException，全部回滚</td><td>❌ 外层 catch 住了就能正常提交</td></tr>
<tr><td>10</td><td>自动配置原理</td><td>@SpringBootApplication 包含 @EnableAutoConfiguration；Boot 3 从 META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports 读配置类，配合 @ConditionalOnClass、@ConditionalOnMissingBean 按条件生效</td><td>❌ Boot 3 还是读 spring.factories</td></tr>
<tr><td>11</td><td>starter 是什么</td><td>依赖聚合 + 自动配置；用户自己声明了同类型 Bean 时，自动配置因 @ConditionalOnMissingBean 让位</td><td>❌ starter 只是一个依赖集合</td></tr>
<tr><td>12</td><td>单例 Bean 线程安全吗</td><td>Bean 默认作用域是 singleton（Controller 也是），容器不保证线程安全；无状态 Bean 安全，有可变成员变量就不安全；prototype 注入到 singleton 里只注入一次</td><td>❌ Spring 的 Bean 都是线程安全的</td></tr>
<tr><td>13</td><td>@Autowired 和 @Resource</td><td>@Autowired 是 Spring 的，按类型注入，多个候选再看 @Primary、@Qualifier 和名字；@Resource 是 Jakarta 的，默认按名称</td><td>❌ 两者完全一样</td></tr>
<tr><td>14</td><td>BeanFactory 和 FactoryBean</td><td>BeanFactory 是容器顶层接口；FactoryBean 是一种特殊 Bean，用 getObject() 产出真正的对象（如 MyBatis 的 Mapper 代理），取它本身要加 &amp;</td><td>❌ 两个是一回事</td></tr>
<tr><td>15</td><td>Filter 和 Interceptor</td><td>Filter 是 Servlet 规范，在 DispatcherServlet 之前；Interceptor 是 Spring MVC 的，在 Handler 前后，能拿到 HandlerMethod；顺序 Filter → DispatcherServlet → Interceptor → Controller</td><td>❌ Interceptor 在 Filter 前面执行</td></tr>
</table>
<p>今天的代码用 JDK 动态代理模拟了 Spring 的事务拦截器：外部调 <code>bean.pay()</code> 有事务；<code>placeOrder()</code> 里调 <code>this.pay()</code> 没有事务，因为 this 是原始对象；换成注入进来的代理 <code>self.pay()</code> 就有了。</p>
<pre>// 真实项目里的三种修法
@Service class OrderService {
  @Autowired @Lazy private OrderService self;     // ① 注入自己的代理
  public void placeOrder() { self.pay(); }
  // ② ((OrderService) AopContext.currentProxy()).pay()，需要 @EnableAspectJAutoProxy(exposeProxy = true)
  // ③ 最推荐：把 pay 拆到另一个 Bean（PaymentService）
}</pre>
<p><b>面试这样答：</b>@Transactional 是靠 AOP 代理实现的，容器里放的是代理对象，调用经过代理时由事务拦截器开启、提交或回滚事务。所以只要调用不经过代理就会失效，最典型的是同类里 this 调用，另外 private 或 final 方法、异常被吞、抛受检异常没配 rollbackFor、在新线程里操作也会失效。我一般把需要事务的方法拆到独立的 Service，并且统一写 rollbackFor = Exception.class。</p>`,
    code: {"file":"TxProxy.java","verified":true,"src":"import java.lang.annotation.*;\nimport java.lang.reflect.*;\n\n// 二轮最易错点：@Transactional 自调用失效。用 JDK 动态代理模拟 Spring AOP，看清\"代理只拦截从外面进来的调用\"\npublic class TxProxy {\n    @Retention(RetentionPolicy.RUNTIME) @Target(ElementType.METHOD)\n    @interface Transactional {}\n\n    interface OrderService {\n        void placeOrder();       // 没加注解，内部调用 pay()\n        @Transactional void pay();\n    }\n\n    static class OrderServiceImpl implements OrderService {\n        OrderService self;       // 修复方案之一：注入自己的代理（真实项目里用 @Lazy 注入或拆成两个 Bean）\n        public void placeOrder() {\n            System.out.println(\"  placeOrder → this.pay()\");\n            this.pay();          // this 是原始对象，不经过代理 → 没有事务\n            System.out.println(\"  placeOrder → self.pay()\");\n            self.pay();          // self 是代理 → 有事务\n        }\n        public void pay() { System.out.println(\"    扣款 SQL 执行\"); }\n    }\n\n    // 相当于 Spring 的 TransactionInterceptor：方法上有 @Transactional 才开事务\n    static OrderService proxy(OrderService target) {\n        return (OrderService) Proxy.newProxyInstance(OrderService.class.getClassLoader(), new Class<?>[]{OrderService.class},\n            (p, m, a) -> {\n                boolean tx = m.isAnnotationPresent(Transactional.class);\n                if (tx) System.out.println(\"    [代理] 开启事务 \" + m.getName());\n                try {\n                    Object r = m.invoke(target, a);\n                    if (tx) System.out.println(\"    [代理] 提交事务 \" + m.getName());\n                    return r;\n                } catch (InvocationTargetException e) {\n                    if (tx) System.out.println(\"    [代理] 回滚事务 \" + m.getName());\n                    throw e.getCause();\n                }\n            });\n    }\n\n    public static void main(String[] args) {\n        OrderServiceImpl target = new OrderServiceImpl();\n        OrderService bean = proxy(target); // 容器里放的是代理，不是 target\n        target.self = bean;\n\n        System.out.println(\"① 外部直接调用 bean.pay()：\");\n        bean.pay();\n        System.out.println(\"② 外部调用 bean.placeOrder()：\");\n        bean.placeOrder();\n        System.out.println(\"bean 是代理类吗：\" + Proxy.isProxyClass(bean.getClass()));\n    }\n}","run":"java TxProxy.java","output":"① 外部直接调用 bean.pay()：\n    [代理] 开启事务 pay\n    扣款 SQL 执行\n    [代理] 提交事务 pay\n② 外部调用 bean.placeOrder()：\n  placeOrder → this.pay()\n    扣款 SQL 执行\n  placeOrder → self.pay()\n    [代理] 开启事务 pay\n    扣款 SQL 执行\n    [代理] 提交事务 pay\nbean 是代理类吗：true"},
    quiz: [
      {"code":"@Transactional outer() 调用另一个 Bean 的\n@Transactional(REQUIRED) inner()，inner 抛 RuntimeException，\nouter 用 try-catch 吞掉了，结果？","opts":["outer 正常提交，inner 的改动回滚","抛 UnexpectedRollbackException，outer 和 inner 的改动全部回滚","全部提交"],"ans":1,"explain":"同一个事务里，inner 抛出异常时事务已被标记 rollback-only，outer 想提交就会失败。想独立回滚要用 REQUIRES_NEW 或 NESTED。"},
      {"code":"@Transactional\npublic void save() throws IOException {\n  repo.insert(x);\n  throw new IOException(\"disk\");\n}\n默认情况下 insert 会怎样？","opts":["回滚","提交（受检异常默认不回滚）","取决于数据库"],"ans":1,"explain":"默认只对 RuntimeException 和 Error 回滚，要写 rollbackFor = Exception.class。"},
      {"code":"A 的构造器需要 B，B 的构造器需要 A，都是单例，启动会怎样？","opts":["三级缓存解决，正常启动","启动失败，报循环依赖（BeanCurrentlyInCreationException）","随机注入 null"],"ans":1,"explain":"三级缓存要求先实例化再填充属性，构造器注入在实例化阶段就需要对方，无法提前暴露。"},
      {"code":"同类里 this.pay() 导致事务失效，下面哪种修法是错的？","opts":["把 pay 拆到另一个 Bean","注入自己的代理（@Lazy self）再 self.pay()","用 AopContext.currentProxy() 并开启 exposeProxy","把 pay 改成 private 方法"],"ans":3,"explain":"private 方法代理拦截不到，事务更不会生效。"},
      {"code":"Spring Boot 3 自定义 starter，自动配置类应该注册在哪？","opts":["META-INF/spring.factories 的 EnableAutoConfiguration 键","META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports","application.yml"],"ans":1,"explain":"Boot 2.7 引入 imports 文件，Boot 3 起 spring.factories 里的自动配置键不再生效。"},
      {"code":"@RestController 里定义 private int count，每个请求 count++，有什么问题？","opts":["没问题，每个请求一个 Controller","Controller 默认单例，多线程并发修改同一个字段，不安全","编译报错"],"ans":1,"explain":"单例 Bean 的可变成员变量会被所有请求线程共享，要用局部变量、AtomicInteger 或放到外部存储。"},
    ],
    recall: [
      ["@Transactional 为什么自调用失效？","事务靠代理实现，this 调用的是原始对象，不经过代理的事务拦截器。"],
      ["三级缓存能解决哪种循环依赖？","单例 + 字段 / setter 注入；构造器注入和 prototype 解决不了；Boot 2.6 起默认禁止。"],
      ["内层 REQUIRED 抛异常被外层 catch 会怎样？","事务已被标记 rollback-only，外层提交时抛 UnexpectedRollbackException，全部回滚。"],
    ],
    task: "闭卷 20 分钟：① 遮住右两列口述 15 题并录音，错的进错题本；② 运行 <code>TxProxy.java</code>，给 pay() 里加一行 <code>throw new RuntimeException()</code>，预测并验证会打印\"回滚事务\"的是哪一次调用；③ 用一句话写出\"内层抛异常被外层吞掉\"为什么会 UnexpectedRollbackException。",
    ai: "我在做 Spring 二轮闭卷复习。请你扮演美团后端面试官，从\"说说 Bean 的生命周期\"开始，追问到 AOP 代理在哪一步生成、三级缓存为什么需要第三级、@Transactional 的 5 种失效场景、传播行为的区别。一次只问一个问题，我答完你先给 1～5 分再追问，不要直接给答案。",
  },

  299: {
    goal: "用复习卡 + 错题本 + 莱特纳盒子做一次最后清理：每道错题分类、改卡、闭卷复测，并定出\"清零\"标准",
    why: "离面试越近，越不缺新知识，缺的是把反复错的那 20% 清掉。会复盘的人每轮面试都在变强，不会复盘的人一直在同一个坑里摔",
    theory: `
<p><b>结论</b>：清零不是"错题本里没题了"，而是每张卡都满足三条：<b>连续 3 次闭卷答对、能举一个例子或写出代码、能扛住一次追问</b>。把题删了或者看懂了就划掉，都不算清零。</p>
<p><b>五步清理流程</b>：</p>
<ol>
<li><b>盘点打标签（20 分钟）</b>：把错题本和"复习"页里标了"不会 / 模糊"的卡全部拉出来，每张标一个错误类型：<b>概念不清</b>（原理没懂）、<b>记混</b>（两个相近概念串了）、<b>表达不完整</b>（知道但说不全）、<b>粗心</b>（没看清题）。</li>
<li><b>按类型改卡（30 分钟）</b>：概念不清 → 回原课重学并跑一遍代码；记混 → 做一张对比卡（A 和 B 放同一张表）；表达不完整 → 把答案改写成 30 秒口述版，关键词加粗；粗心 → 在卡片题干里标出陷阱位置。一张卡只问一个问题，问题写成面试官会问的原话。</li>
<li><b>闭卷过卡</b>：用莱特纳三盒：答对升一盒，答错<b>直接回第 1 盒</b>（不是降一级）；第 1、2、3 盒分别隔 1、2、4 天再考；第 3 盒再答对一次才算清零。</li>
<li><b>交错练习</b>：把 Java 基础、并发、JVM、Spring 的卡打乱一起抽，模拟面试官跳着问。按模块顺序复习会产生"我都会"的错觉。</li>
<li><b>输出验证</b>：挑 5 张最难的卡，讲给 AI 面试官听，被连续追问两层不卡壳才算真会。</li>
</ol>
<p><b>最后 15 张必清卡</b>（前四天失分最集中的题，今天用它们做第一轮闭卷）：</p>
<table>
<tr><th>#</th><th>最容易失分的题</th><th>一句话答案</th><th>常见错误说法</th></tr>
<tr><td>1</td><td>HashMap 树化条件</td><td>链表 ≥ 8 且数组 ≥ 64，否则先扩容</td><td>❌ 超过 8 就树化</td></tr>
<tr><td>2</td><td>new HashMap(100) 的阈值</td><td>容量 128，阈值 96</td><td>❌ 能放 100 个不扩容</td></tr>
<tr><td>3</td><td>ConcurrentHashMap 能存 null 吗</td><td>key、value 都不能，put null 直接抛 NullPointerException</td><td>❌ 和 HashMap 一样能</td></tr>
<tr><td>4</td><td>finally 改变量影响返回值吗</td><td>基本类型不影响；finally 里 return 会覆盖</td><td>❌ 会改变返回值</td></tr>
<tr><td>5</td><td>线程池执行顺序</td><td>核心 → 队列 → 非核心 → 拒绝</td><td>❌ 先加满线程再排队</td></tr>
<tr><td>6</td><td>volatile 能保证 i++ 吗</td><td>不能，只保证可见性和有序性</td><td>❌ 能</td></tr>
<tr><td>7</td><td>等 ReentrantLock 的线程状态</td><td>WAITING</td><td>❌ BLOCKED</td></tr>
<tr><td>8</td><td>ThreadLocal 为什么泄漏</td><td>value 强引用挂在长期存活的线程上</td><td>❌ key 是弱引用不会泄漏</td></tr>
<tr><td>9</td><td>DCL 单例为什么加 volatile</td><td>防止 new 的指令重排，别的线程拿到未初始化完的对象</td><td>❌ 为了可见性</td></tr>
<tr><td>10</td><td>准备阶段 static int a = 5</td><td>a 是 0，初始化阶段才是 5</td><td>❌ 准备阶段就是 5</td></tr>
<tr><td>11</td><td>子类读父类静态字段</td><td>只初始化父类</td><td>❌ 父子都初始化</td></tr>
<tr><td>12</td><td>ZGC 有没有停顿</td><td>有，通常亚毫秒</td><td>❌ 完全没有</td></tr>
<tr><td>13</td><td>@Transactional 自调用</td><td>不经过代理，失效</td><td>❌ 同一个类里也生效</td></tr>
<tr><td>14</td><td>受检异常回滚吗</td><td>默认不回滚，要 rollbackFor</td><td>❌ 所有异常都回滚</td></tr>
<tr><td>15</td><td>构造器循环依赖</td><td>解决不了，启动报错</td><td>❌ 三级缓存能解决</td></tr>
</table>
<p>今天的代码用 Java 模拟了两周的莱特纳盒子：4 张卡，一张因为第 3 盒又答错被打回第 1 盒，两周后还没清零。这正是"感觉会了"和"真的会了"的差距。</p>
<p><b>面试这样答：</b>（面试官问"你是怎么准备面试 / 怎么学习的"）我用错题本加间隔复习。每道错题先标错误类型，概念不清就回去重学写代码验证，记混就做对比卡，表达不完整就改写成 30 秒口述版。复习用莱特纳盒子，答错直接回第一盒，连续三次闭卷答对才算清零，再用模拟面试验证能不能扛住追问。这套方法让我在三个月里把 Java 从零补到能过二面。</p>`,
    code: {"file":"WrongBook.java","verified":true,"src":"import java.util.*;\n\n// 错题本清零：莱特纳盒子（Leitner）规则。答对升一盒、答错打回第 1 盒，连续 3 次闭卷答对才算清零\npublic class WrongBook {\n    static final int[] INTERVAL = {0, 1, 2, 4}; // 第 1/2/3 盒分别隔 1/2/4 天再考：越熟间隔越长\n\n    static final class Entry {\n        final String q, tag; final Deque<Character> results; // results：每次被抽到时的闭卷结果（固定数据）\n        int box = 1, due = 0;\n        Entry(String q, String tag, String r) {\n            this.q = q; this.tag = tag;\n            results = new ArrayDeque<>(); for (char c : r.toCharArray()) results.add(c);\n        }\n    }\n\n    public static void main(String[] args) {\n        List<Entry> book = List.of(\n                new Entry(\"HashMap 树化条件\", \"记混\", \"TTT\"),\n                new Entry(\"线程池执行顺序\", \"概念不清\", \"FTTFTT\"),\n                new Entry(\"类初始化时机\", \"概念不清\", \"TFTTT\"),\n                new Entry(\"@Transactional 自调用\", \"表达不完整\", \"TTFTTT\"));\n\n        for (int day = 0; day < 14; day++) {                       // 模拟两周\n            for (Entry e : book) {\n                if (e.box > 3 || e.due != day) continue;            // 已清零 / 今天没到期\n                boolean ok = e.results.poll() == 'T';\n                e.box = ok ? e.box + 1 : 1;                         // 答错不降一级，而是直接回第 1 盒\n                if (e.box <= 3) e.due = day + INTERVAL[e.box];\n                System.out.printf(\"第 %2d 天 %s %s → %s%n\", day, ok ? \"✓\" : \"✗\", e.q,\n                        e.box > 3 ? \"清零\" : \"第 \" + e.box + \" 盒，第 \" + e.due + \" 天再考\");\n            }\n        }\n\n        System.out.println(\"两周后清零 \" + book.stream().filter(e -> e.box > 3).count() + \" / \" + book.size());\n        // 没清零的带上错误类型：概念不清要回去重学，表达不完整要重写答案卡，补法不一样\n        book.stream().filter(e -> e.box <= 3).forEach(e ->\n                System.out.println(\"未清零：\" + e.q + \"（\" + e.tag + \"，第 \" + e.box + \" 盒，第 \" + e.due + \" 天再考）\"));\n    }\n}","run":"java WrongBook.java","output":"第  0 天 ✓ HashMap 树化条件 → 第 2 盒，第 2 天再考\n第  0 天 ✗ 线程池执行顺序 → 第 1 盒，第 1 天再考\n第  0 天 ✓ 类初始化时机 → 第 2 盒，第 2 天再考\n第  0 天 ✓ @Transactional 自调用 → 第 2 盒，第 2 天再考\n第  1 天 ✓ 线程池执行顺序 → 第 2 盒，第 3 天再考\n第  2 天 ✓ HashMap 树化条件 → 第 3 盒，第 6 天再考\n第  2 天 ✗ 类初始化时机 → 第 1 盒，第 3 天再考\n第  2 天 ✓ @Transactional 自调用 → 第 3 盒，第 6 天再考\n第  3 天 ✓ 线程池执行顺序 → 第 3 盒，第 7 天再考\n第  3 天 ✓ 类初始化时机 → 第 2 盒，第 5 天再考\n第  5 天 ✓ 类初始化时机 → 第 3 盒，第 9 天再考\n第  6 天 ✓ HashMap 树化条件 → 清零\n第  6 天 ✗ @Transactional 自调用 → 第 1 盒，第 7 天再考\n第  7 天 ✗ 线程池执行顺序 → 第 1 盒，第 8 天再考\n第  7 天 ✓ @Transactional 自调用 → 第 2 盒，第 9 天再考\n第  8 天 ✓ 线程池执行顺序 → 第 2 盒，第 10 天再考\n第  9 天 ✓ 类初始化时机 → 清零\n第  9 天 ✓ @Transactional 自调用 → 第 3 盒，第 13 天再考\n第 10 天 ✓ 线程池执行顺序 → 第 3 盒，第 14 天再考\n第 13 天 ✓ @Transactional 自调用 → 清零\n两周后清零 3 / 4\n未清零：线程池执行顺序（概念不清，第 3 盒，第 14 天再考）"},
    quiz: [
      {"code":"一张卡在第 3 盒时闭卷答错了，按莱特纳规则应该？","opts":["降回第 2 盒","直接回第 1 盒，明天再考","不变，再考一次"],"ans":1,"explain":"答错说明记忆还不稳，从头开始间隔复习，避免\"侥幸答对过两次就以为会了\"。"},
      {"code":"你总把 CountDownLatch 和 CyclicBarrier 说反，这类错题最好的改法？","opts":["把两个定义各抄 10 遍","做一张对比卡：是否可复用、谁等谁、典型场景放在同一张表里","跳过，面试不常考"],"ans":1,"explain":"记混类错误的根源是两个概念没放在一起比较过，对比卡专门解决这个问题。"},
      {"code":"DCL 单例 if (instance == null) { synchronized(...) { if (instance == null) instance = new S(); } }\ninstance 不加 volatile 的风险？","opts":["没有风险","new 可能被重排成\"先赋引用再初始化\"，别的线程拿到未初始化完的对象","会死锁"],"ans":1,"explain":"new 分为分配内存、初始化、赋值引用三步，后两步可能重排；volatile 禁止这种重排。"},
      {"code":"ConcurrentHashMap<String, String> m = new ConcurrentHashMap<>();\nm.put(\"k\", null);","opts":["正常","抛 NullPointerException","存成字符串 \"null\""],"ans":1,"explain":"并发 Map 里 get 返回 null 无法区分\"不存在\"和\"值是 null\"，所以 key、value 都禁止 null。"},
      {"code":"下面哪种情况才算一张错题\"清零\"？","opts":["看了答案觉得懂了","连续 3 次间隔闭卷答对，能举例或写代码，并扛住一次追问","把它从错题本删掉"],"ans":1,"explain":"\"看懂\"是识别，面试要的是回忆和表达，只有闭卷检验才算数。"},
      {"code":"复习时按\"基础 → 并发 → JVM → Spring\"顺序逐块过卡，主要问题？","opts":["太慢","同一模块连续出现会给你上下文提示，产生\"都会\"的错觉；应该打乱交错抽卡","没有问题"],"ans":1,"explain":"交错练习更接近面试官跳跃提问的真实情况，记忆提取更难但更牢。"},
    ],
    recall: [
      ["错题的四种类型和对应改法？","概念不清回去重学写代码；记混做对比卡；表达不完整改成 30 秒口述版；粗心在题干标陷阱。"],
      ["莱特纳盒子的规则？","答对升一盒，答错直接回第 1 盒；1、2、3 盒隔 1、2、4 天再考，第 3 盒答对即清零。"],
      ["清零的三条标准？","连续 3 次闭卷答对、能举例或写代码、能扛住一次追问。"],
    ],
    task: "① 把错题本里所有 Java 错题拉出来，逐张标错误类型，统计四类各几张；② 按类型改卡，至少做 2 张对比卡；③ 用上面的 15 张必清卡打乱顺序做第一轮闭卷，在每张卡上记录盒号和下次复习日期；④ 运行 <code>WrongBook.java</code>，把你自己的 5 张真实错题和今天的结果填进去，看两周后预计能清零几张。",
    ai: "我在清理 Java 八股的错题本。我会一张一张贴出我的错题卡（题目 + 我写的答案）。请你：1) 判断这张卡属于概念不清、记混、表达不完整还是粗心；2) 指出答案里不准确或缺失的地方；3) 针对这张卡问我一个追问。不要替我重写答案，让我自己改。",
  },

  300: {
    goal: "项目日 M43：把 AI 知识库开源化，README 能一键启动、有架构图和在线 Demo，录一段 3 分钟演示视频",
    why: "验收标准：README 有一键启动说明、演示视频覆盖核心功能、仓库整洁且提交信息规范。面试时直接打开在线 Demo，比口头描述有说服力得多",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>gitleaks</td><td>扫描代码和 Git 历史里有没有泄露密钥的工具</td></tr><tr><td>husky</td><td>帮你配置 Git hooks，比如提交前自动跑检查</td></tr><tr><td>commitlint</td><td>检查提交信息是否符合 feat: / fix: 这类格式</td></tr><tr><td>GitHub Actions</td><td>GitHub 自带的 CI，push 后自动跑构建和测试</td></tr></table>
<p>今天是<b>项目日（3 小时）</b>，目标是让陌生人 30 秒看懂你的项目、5 分钟跑起来。按下面 7 步做：</p>
<ol>
<li><b>清理仓库与密钥体检（20 分钟）</b>：删无用分支和临时文件；用 gitleaks 扫一遍<b>整个 Git 历史</b>。如果发现真实 Key 进过历史：<b>先去厂商后台作废并轮换</b>，再用 git filter-repo 清理历史。顺序不能反，因为别人可能已经 clone 过。</li>
<li><b>README 结构（30 分钟）</b>：一句话介绍 → 演示 GIF / 截图 → 在线 Demo 链接和只读测试账号 → 功能列表 → 架构图 → 技术亮点（每条带数据，如"首字延迟 p75 从 2.8s 降到 1.1s"）→ 一键启动 → 目录结构 → Roadmap → License。</li>
<li><b>一键启动（30 分钟）</b>：<code>docker compose up -d</code> 拉起数据库、Redis、后端、前端；<code>.env.example</code> 只放占位符；准备 <code>pnpm seed</code> 灌一份示例知识库。坑：一定要在新目录重新 clone 实测一遍，你本机能跑不代表别人能跑。</li>
<li><b>架构图（20 分钟）</b>：用 Mermaid 写在 README 里，GitHub 会直接渲染：
<pre>&#96;&#96;&#96;mermaid
graph LR
  U[浏览器] --> B[Next.js BFF]
  B --> S[Spring Boot]
  S --> M[(MySQL)] & R[(Redis)] & V[(向量库)]
  S --> Q[[MQ]] --> W[文档解析 Worker]
  S --> L[大模型 API]
&#96;&#96;&#96;</pre></li>
<li><b>在线 Demo（30 分钟）</b>：按你的部署流程发到服务器。坑：公开 Demo 最大的风险是被刷爆大模型费用，必须加 IP 限流、每日 Token 预算上限，测试账号只读，禁止上传大文件。</li>
<li><b>3 分钟演示视频（30 分钟）</b>：0:00～0:20 说清解决什么问题；0:20～2:00 核心流程（上传文档 → 提问 → 流式回答带引用 → 停止生成 → 监控看板）；2:00～2:40 讲一个技术难点和数据；2:40～3:00 架构图收尾。1080p 录屏，加字幕。</li>
<li><b>提交规范与 CI（20 分钟）</b>：Conventional Commits + commitlint + husky；GitHub Actions 跑 lint、test、build，README 挂 CI 徽章。今天的代码是一个发布前自检脚本：检查必备文件、README 章节、提交信息格式和疑似密钥，可以直接放进 CI。</li>
</ol>`,
    code: {"file":"repo-check.mjs","verified":true,"src":"// M43 开源前自检脚本：必备文件、提交信息规范、疑似密钥。真实项目里挂到 CI，失败就不让发布\nconst repo = {\n  files: ['README.md', 'LICENSE', '.gitignore', '.env.example', 'docs/architecture.png', 'docker-compose.yml', 'apps/web/package.json'],\n  gitignore: ['node_modules', '.env', 'dist'],\n  envExample: ['LLM_API_KEY=your-key-here', 'DATABASE_URL=postgres://user:pass@localhost:5432/kb', 'LLM_BASE_URL=https://api.deepseek.com'],\n  readme: '# AI 知识库问答\\n## 在线 Demo\\n## 一键启动\\n## 架构\\n## 技术亮点',\n  commits: ['feat: 支持知识库文档上传', 'fix: 修复流式输出中文乱码', 'update', 'feat(monitor): 接入 INP 上报', 'WIP 改了点东西', 'docs: 补充架构图'],\n}\n// 运行时拼出一个\"像真密钥\"的串，模拟有人把真实 Key 写进了 .env.example（源码里不出现真实密钥）\nrepo.envExample.push('OPENAI_KEY=sk-' + 'Ab3'.repeat(8))\n\nconst checks = []\nconst check = (name, ok, detail = '') => checks.push({ name, ok, detail })\n\n// 1. 必备文件\nfor (const f of ['README.md', 'LICENSE', '.env.example', 'docs/architecture.png']) check(`文件 ${f}`, repo.files.includes(f))\ncheck('.gitignore 忽略 .env', repo.gitignore.includes('.env'))\n\n// 2. README 必备章节：别人 30 秒内要能看懂、5 分钟内要能跑起来\nfor (const h of ['在线 Demo', '一键启动', '架构']) check(`README 有「${h}」`, repo.readme.includes('## ' + h))\n\n// 3. Conventional Commits：type(scope): 描述\nconst CC = /^(feat|fix|docs|refactor|perf|test|chore|ci|build|style)(\\([\\w-]+\\))?: .+/\nconst badCommits = repo.commits.filter(m => !CC.test(m))\ncheck('提交信息符合 Conventional Commits', badCommits.length === 0, badCommits.map(m => `\"${m}\"`).join('、'))\n\n// 4. 疑似密钥：sk- 开头的长串、私钥头\nconst SECRET = [/sk-[A-Za-z0-9]{20,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/]\nconst leaks = repo.envExample.filter(l => SECRET.some(r => r.test(l))).map(l => l.split('=')[0])\ncheck('.env.example 只有占位符', leaks.length === 0, leaks.length ? `疑似真实密钥：${leaks.join('、')}` : '')\n\nfor (const c of checks) console.log([c.ok ? '✅' : '❌', c.name, ...(c.ok ? [] : [c.detail ? '→ ' + c.detail : '']) ].join(' ').trim())\nconst fail = checks.filter(c => !c.ok).length\nconsole.log(`共 ${checks.length} 项，失败 ${fail} 项：${fail ? '先修再公开仓库' : '可以发布'}`)","run":"node repo-check.mjs","output":"✅ 文件 README.md\n✅ 文件 LICENSE\n✅ 文件 .env.example\n✅ 文件 docs/architecture.png\n✅ .gitignore 忽略 .env\n✅ README 有「在线 Demo」\n✅ README 有「一键启动」\n✅ README 有「架构」\n❌ 提交信息符合 Conventional Commits → \"update\"、\"WIP 改了点东西\"\n❌ .env.example 只有占位符 → 疑似真实密钥：OPENAI_KEY\n共 10 项，失败 2 项：先修再公开仓库"},
    quiz: [
      {"code":"发现半年前有一次提交把真实 API Key 写进了代码，正确顺序？","opts":["git filter-repo 清掉历史就行","先作废并轮换这个 Key，再清理 Git 历史并强推","删掉那个文件再提交一次"],"ans":1,"explain":"历史可能早被 clone 或被扫描器抓走，只清历史不轮换等于没修。"},
      {"code":"公开在线 Demo 最需要防的风险？","opts":["页面不好看","被人刷接口导致大模型费用爆掉；要加限流、Token 预算和只读测试账号","SEO 不好"],"ans":1,"explain":"AI 应用的 Demo 每次调用都在花真钱，没有预算上限的公开接口一夜就能被刷爆。"},
      {"code":"下面哪条提交信息符合 Conventional Commits？","opts":["update","feat(monitor): 接入 INP 上报","WIP 改了点东西"],"ans":1,"explain":"格式是 type(scope): 描述，type 常用 feat / fix / docs / refactor / perf / test / chore。"},
    ],
    recall: [
      ["README 的推荐结构？","一句话介绍、演示 GIF、在线 Demo、功能、架构图、带数据的技术亮点、一键启动、目录、Roadmap、License。"],
      ["Key 进了 Git 历史怎么办？","先作废轮换，再用 git filter-repo 清理历史并通知协作者重新 clone。"],
    ],
    task: "3 小时交付：① gitleaks 扫描结果截图（无泄露）；② 新 README（含 Mermaid 架构图、一键启动、在线 Demo 链接）；③ 在新目录 clone 后实测一键启动成功的截图；④ 3 分钟演示视频链接；⑤ CI 徽章变绿，<code>repo-check.mjs</code> 全部通过。最后到\"项目\"页填仓库链接、勾验收标准。",
    ai: "我把 AI 知识库项目开源了（贴上 README 全文）。请你分别扮演三个角色给反馈：1) 第一次看到仓库的面试官：30 秒内看懂了什么、没看懂什么；2) 想跑起来的开发者：一键启动缺了哪一步；3) 安全审查员：哪里可能泄露密钥或被滥用。只指出问题，不要替我重写 README。",
  },

  301: {
    goal: "闭卷复盘第 43 周：Java 基础与集合、并发、JVM、Spring 四块能扛住二面追问，错题本按清零标准过一轮",
    why: "这是面试前最后一次系统过 Java 八股，下一步就是用真实面试检验；今天测出来的薄弱点决定接下来的复习优先级",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr><tr><td>CHM</td><td>ConcurrentHashMap 缩写，线程安全版 HashMap，只锁单个桶</td></tr><tr><td>阈值 96 / 树化 8 + 64</td><td>见第 295 天：容量 128×0.75=96；链表≥8 且数组≥64 转红黑树</td></tr><tr><td>ThreadLocal</td><td>每个线程一份的变量，线程池里用完要 remove</td></tr><tr><td>TLAB / Eden</td><td>新对象先放 Eden 区；TLAB 是每个线程在 Eden 里的私有小块</td></tr><tr><td>老年代 / 元空间</td><td>老年代放存活久的对象；元空间放类的信息，在本地内存</td></tr><tr><td>G1 / ZGC</td><td>两种垃圾收集器：G1 按 Region 回收，ZGC 停顿极短</td></tr><tr><td>rollback-only</td><td>事务被内层标记“只能回滚”，外层再提交会抛异常</td></tr><tr><td>莱特纳三盒</td><td>见第 299 天：答对升盒、答错回第 1 盒的间隔复习法</td></tr></table>
<p>今天是<b>复盘日（约 2 小时）</b>，<b>先考再看</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸写出四个模块各自"最容易失分的 5 题"，不看资料。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周卡片打乱抽一遍。</li>
<li><b>15 分钟</b>：对照第 295～298 天的 15 题表格找漏，按第 299 天的方法给新错题标类型、放进第 1 盒。</li>
<li><b>30 分钟</b>：到"面试"页选 <b>Java 后端八股</b> 做一轮模拟面试（建议选二面难度），要求面试官跨模块跳着问。</li>
<li><b>10 分钟</b>：写周复盘，统计错题本里各盒的卡片数量。</li>
</ol>
<table>
<tr><th>天</th><th>模块</th><th>最该能一句话答准的</th></tr>
<tr><td>295</td><td>基础与集合</td><td>equals / hashCode 契约、HashMap 树化与阈值、CHM 的锁；Long 做 key 时 get(1) 查不到（1 装箱成 Integer，和 Long 不 equals）</td></tr>
<tr><td>296</td><td>并发</td><td>线程池执行顺序、volatile 边界、ThreadLocal 泄漏、线程状态</td></tr>
<tr><td>297</td><td>JVM</td><td>准备与初始化、触发初始化的时机（通过子类读父类静态字段只初始化父类，子类的 static 块不执行）、对象优先在 Eden 的 TLAB 分配、G1 与 ZGC、排查命令</td></tr>
<tr><td>298</td><td>Spring</td><td>生命周期、三级缓存、事务失效（事务绑定在当前线程的数据库连接上，新线程里的操作不在同一事务）、rollback-only</td></tr>
<tr><td>299</td><td>错题本清零</td><td>四类错误、莱特纳规则；清零三标准：连续 3 次闭卷答对、能举例或写出代码、能扛住一次追问</td></tr>
<tr><td>300</td><td>M43 开源化</td><td>README 结构、一键启动、Demo 防刷、演示视频</td></tr>
</table>
<p>判断标准：模拟面试里被追问两层还能答上来的模块，可以降低复习频率；第一层就卡住的模块，下周每天至少抽 5 张卡。</p>`,
    quiz: [
      {"code":"Map<Long, String> m = new HashMap<>();\nm.put(1L, \"a\");\nSystem.out.println(m.get(1));","opts":["a","null","编译错误"],"ans":1,"explain":"get(Object) 传入的 1 装箱成 Integer，Integer(1).equals(Long(1)) 为 false，所以找不到。"},
      {"code":"core = 1，max = 3，LinkedBlockingQueue（不指定容量），\n提交 50 个长任务，线程数最多是多少？","opts":["3","1","50"],"ans":1,"explain":"无界队列永远不满，永远不会创建非核心线程，max 形同虚设。"},
      {"code":"class P { static { print(\"P\"); } static int v = 1; }\nclass C extends P { static { print(\"C\"); } }\nprint(C.v);  // 会打印什么？","opts":["P C 1","P 1","C 1"],"ans":1,"explain":"通过子类引用父类静态字段，只初始化定义这个字段的父类。"},
      {"code":"@Transactional 方法里 new Thread(() -> repo.insert(x)).start()，\n主方法随后抛 RuntimeException，insert 会回滚吗？","opts":["会","不会，新线程拿不到当前事务的连接，是独立提交的","取决于传播行为"],"ans":1,"explain":"Spring 事务绑定在当前线程的 ThreadLocal 上，换线程就不在同一个事务里了。"},
      {"code":"对象创建时优先在哪里分配内存，为什么？","opts":["老年代，避免频繁 GC","Eden 里的 TLAB（线程私有分配缓冲区），避免多线程分配时竞争加锁","元空间"],"ans":1,"explain":"每个线程在 Eden 里先划一小块私有区域，分配时只需移动指针，不用 CAS 竞争。"},
      {"code":"下面哪种做法最符合\"错题清零\"？","opts":["考前把错题本从头到尾读一遍","错题按类型改卡后打乱抽卡，连续 3 次间隔闭卷答对并扛住一次追问","只复习答对过的题增强信心"],"ans":1,"explain":"闭卷检索 + 间隔 + 交错 + 追问验证，才能把\"眼熟\"变成\"会说\"。"},
    ],
    recall: [
      ["本周四个模块各一句话？","集合看 hash 契约和阈值；并发看执行顺序和边界；JVM 看初始化时机和排查命令；Spring 看代理和事务。"],
      ["本周最容易错的 3 个点？","new HashMap(100) 的阈值、无界队列让 max 失效、内层异常被吞导致 rollback-only。（写出你自己的版本）"],
    ],
    task: "在 <code>java-365/week43-review.md</code> 写周复盘：① 四个模块各列出仍未清零的卡片数和所在盒号；② 周测错题和错误类型；③ 模拟面试中被追问卡住的两个问题和你改写后的答案；④ 下周每天抽卡的数量计划。push 到 GitHub。",
    ai: "请你扮演阿里 P7 Java 后端二面面试官，进行 30 分钟模拟面试。从我的 AI 知识库项目切入（我会先用 1 分钟介绍），然后跨模块跳着追问：集合、并发、JVM、Spring 各至少 2 题，每题必须追问一层原理或线上场景。每次只问一个问题，我答完先打分（1～5）再继续；结束时列出最弱的 3 个点，告诉我应该放进错题本的哪一类，过程中不要给标准答案。",
  },

});

Object.assign(window.VISUALS, {
  288: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">性能优化 = 用 <b>p75</b> 找到最慢的页面，再<b>拆段</b>找到最慢的那一截</div></div>
<div class="meta"><div class="emo">🩺</div><div class="txt">像<b>体检</b>：先看三项总指标（LCP、INP、CLS）有没有超标，超标了再做分项检查，找到病灶再开药，开完药还要复查。</div></div>
<h4 class="vt">LCP 的四段：最大的那段先治</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🌐</div><b>TTFB</b><span>服务端 / CDN</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🔍</div><b>加载延迟</b><span>图片发现太晚</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">📦</div><b>加载时长</b><span>图片太大</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🎨</div><b>渲染延迟</b><span>被 JS / CSS 卡住</span></div>
</div>
<h4 class="vt">三项指标的及格线（按 p75）</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">LCP</span><i style="width:62%;--c:#6c8cff"></i><em>≤ 2.5s 好 · &gt; 4s 差 · 主内容多久出来</em></div>
  <div class="cup"><span class="cup-n">INP</span><i style="width:40%;--c:#b18cff"></i><em>≤ 200ms 好 · &gt; 500ms 差 · 点了多久有反应</em></div>
  <div class="cup"><span class="cup-n">CLS</span><i style="width:25%;--c:#f5b94a"></i><em>≤ 0.1 好 · &gt; 0.25 差 · 页面会不会乱跳</em></div>
</div>
<div class="traps">
  <div class="trap"><code>首屏图 lazy</code><b>LCP 变慢</b><span>浏览器推迟了关键图的下载</span></div>
  <div class="trap"><code>看平均值</code><b>误判 good</b><span>被少数快设备拉好看，要看 p75</span></div>
  <div class="trap ok"><code>scheduler.yield()</code><b>INP 变好</b><span>长任务拆开，让交互先插队</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>主内容多久出来</td><td>LCP</td><td>首屏大图 / 标题</td></tr>
  <tr><td>点了多久有反应</td><td>INP</td><td>点击到下一帧</td></tr>
  <tr><td>页面乱跳</td><td>CLS</td><td>图片没写高度</td></tr>
  <tr><td>75% 的人达标</td><td>p75</td><td>-</td></tr>
  <tr><td>真实用户数据</td><td>RUM</td><td>web-vitals 上报</td></tr>
  <tr><td>占着主线程超 50ms</td><td>长任务 Long Task</td><td>大循环、大组件渲染</td></tr></table>`,

  289: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">打包器就是：从入口<b>顺藤摸瓜建依赖图</b>，再把所有模块<b>装进一个运行时</b></div></div>
<div class="meta"><div class="emo">🧳</div><div class="txt">像<b>出差打包</b>：从清单第一项开始，看到"充电器要配线"就把线也装上。Webpack 出门前全部装好；Vite 先出门，要用什么再现取。</div></div>
<h4 class="vt">今天代码里的依赖图（log.js 被引两次，只打包一次）</h4>
<div class="tree">
  <div class="tn top">📄 [0] main.js<i>入口</i></div>
  <div class="tk">
    <div class="tn">📄 [1] math.js<i>依赖 log.js</i></div>
    <div class="tn">📄 [2] utils/fmt.js<i>依赖 log.js</i></div>
    <div class="tn shared">📄 [3] utils/log.js<i>两个模块共用，缓存里只执行一次</i></div>
  </div>
</div>
<div class="pair"><div class="box wrong"><b>Webpack 开发模式</b>先把整张图打包好<br>项目越大启动越慢</div>
  <div class="box right"><b>Vite 开发模式</b>浏览器请求到哪个文件才编译哪个<br>依赖用 esbuild 预构建</div></div>
<div class="pair"><div class="box wrong"><b>❌ "sideEffects": false</b>import './theme.css' 被当成没用删掉</div>
  <div class="box right"><b>✅ "sideEffects": ["*.css"]</b>告诉打包器 CSS 有副作用，别删</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>谁引用了谁</td><td>依赖图 module graph</td><td>import 关系</td></tr>
  <tr><td>被依赖的先执行</td><td>拓扑排序</td><td>-</td></tr>
  <tr><td>删掉没用到的导出</td><td>Tree Shaking</td><td>-</td></tr>
  <tr><td>按需拆出来的包</td><td>chunk</td><td>import() 生成的文件</td></tr>
  <tr><td>没声明却能用的包</td><td>幽灵依赖</td><td>npm 平铺带来的</td></tr>
  <tr><td>没改过就直接复用结果</td><td>任务缓存</td><td>Turborepo cache</td></tr></table>`,

  290: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">监控 SDK 三关：<b>采得全</b>、<b>报得少</b>（去重 + 采样）、<b>丢不了</b>（sendBeacon）</div></div>
<div class="meta"><div class="emo">📮</div><div class="txt">像<b>小区物业报修</b>：同一个漏水问题一百户都报，只登记一单、记次数；抽查固定几户（采样）；下班前把单子一次性交上去（批量上报）。</div></div>
<h4 class="vt">一条错误走过三道门</h4>
<div class="gates">
  <div class="gt g-in"><b>采集</b>error（捕获阶段）· unhandledrejection<span>ErrorBoundary · 包装 fetch · web-vitals</span></div>
  <div class="gt g-chk"><b>处理</b>指纹去重 · 按会话哈希采样<span>限流 · 脱敏 · 补 release / traceId</span></div>
  <div class="gt g-safe"><b>上报</b>攒批发送 · 页面隐藏时 sendBeacon<span>失败回退 fetch keepalive</span></div>
</div>
<h4 class="vt">线上压缩代码报错，怎么看到源码行</h4>
<div class="steps">
  <div class="st"><b>1</b><span>构建时生成 hidden source map，产物里不写 sourceMappingURL</span></div>
  <div class="st"><b>2</b><span>.map 按 release 版本上传到监控平台私有存储，然后从 dist 删掉</span></div>
  <div class="st"><b>3</b><span>错误上报时带上 release 版本号</span></div>
  <div class="st ok"><b>✓</b><span>服务端用对应版本的 .map 还原出原始文件、行号、函数名</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>同一个 bug 的身份证</td><td>错误指纹 fingerprint</td><td>-</td></tr>
  <tr><td>只抽一部分人</td><td>采样 sampling</td><td>-</td></tr>
  <tr><td>关页面也能寄出去</td><td>sendBeacon</td><td>navigator.sendBeacon</td></tr>
  <tr><td>压缩代码对照表</td><td>Source Map</td><td>.map 文件</td></tr>
  <tr><td>串起前后端一次请求</td><td>traceId</td><td>响应头 x-trace-id</td></tr>
  <tr><td>出现在屏幕上才算看到</td><td>曝光埋点</td><td>IntersectionObserver</td></tr></table>`,

  291: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">微前端 = 子应用按<b>统一插头</b>接入，每个子应用住进自己的<b>沙箱</b></div></div>
<div class="meta"><div class="emo">🏬</div><div class="txt">像<b>商场招商</b>：每家店（子应用）装修风格随意，但水电接口统一（生命周期）；店里怎么摆不能影响走廊（全局变量和样式隔离）。</div></div>
<div class="sock">
  <div class="sk-c">🔌 子应用协议<i>bootstrap / mount / unmount</i></div>
  <div class="sk-p">
    <div class="sk">⚛ React 子应用</div>
    <div class="sk">🟩 Vue 子应用</div>
    <div class="sk future">🧓 jQuery 老系统<i>包一层生命周期就能接入</i></div>
  </div>
</div>
<div class="duo">
  <div class="side a"><h4>📸 快照沙箱</h4><div class="sr">激活时拍快照</div><div class="sr">直接改真 window</div><div class="sr">失活时对比还原</div><div class="sr bad">同一时刻只能跑一个</div></div>
  <div class="side b"><h4>🪞 Proxy 沙箱</h4><div class="sr">每个子应用一个假 window</div><div class="sr">写入落在自己身上</div><div class="sr">读不到再回退真 window</div><div class="sr ok">多个子应用可以并存</div></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ setData 整个列表</b>this.setData({ list })<br>跨线程传全部数据，越长越卡</div>
  <div class="box right"><b>✅ 只传变化的路径</b>setData({ 'list[3].liked': true })</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>大应用拆成独立小应用</td><td>微前端</td><td>-</td></tr>
  <tr><td>用 HTML 当子应用入口</td><td>HTML Entry</td><td>fetch 再解析 script</td></tr>
  <tr><td>运行时借用别人的模块</td><td>Module Federation</td><td>远程 import</td></tr>
  <tr><td>样式关进小黑屋</td><td>Shadow DOM</td><td>Web Component</td></tr>
  <tr><td>逻辑和界面分两个线程</td><td>小程序双线程</td><td>Web Worker + 主线程</td></tr>
  <tr><td>自己画所有控件</td><td>自绘引擎</td><td>Canvas 画整个页面</td></tr></table>`,

  292: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">讲架构讲的是<b>为什么这么选</b>和<b>付出了什么代价</b>，不是技术栈清单</div></div>
<div class="meta"><div class="emo">🏗</div><div class="txt">像介绍一栋楼：先说地基和限高（约束），再画楼层图（分层），然后讲为什么选钢结构不选砖混（决策），最后给验收数据。</div></div>
<h4 class="vt">四层楼，只能往下走</h4>
<div class="tower">
  <div class="roof"></div>
  <div class="fl"><div class="fl-l" style="--c:#6c8cff"><b>app</b>路由 · 布局</div><div class="fl-r">全局 Provider、路由表、错误边界<em>只组装，不写业务</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#b18cff"><b>features</b>业务功能</div><div class="fl-r">chat、kb、monitor 看板<em>feature 之间不能互相 import</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#f5b94a"><b>entities</b>领域模型</div><div class="fl-r">message、doc 的类型和接口<em>跨 feature 共享放这里</em></div></div>
  <div class="fl"><div class="fl-l" style="--c:#3ecf8e"><b>shared</b>基础设施</div><div class="fl-r">UI 组件、http、监控 SDK<em>不能反向依赖上层</em></div></div>
  <div class="base"></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 规则写在 README</b>三个月后没人记得，循环依赖越来越多</div>
  <div class="box right"><b>✅ 规则写成检查脚本</b>放进 CI，违规就不能合并</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>架构决定的书面记录</td><td>ADR</td><td>-</td></tr>
  <tr><td>只能往下依赖</td><td>分层依赖规则</td><td>eslint-plugin-boundaries</td></tr>
  <tr><td>接口来的数据</td><td>服务端状态</td><td>React Query</td></tr>
  <tr><td>界面自己的状态</td><td>客户端状态</td><td>Zustand</td></tr>
  <tr><td>给前端定制的接口层</td><td>BFF</td><td>Next.js Route Handler</td></tr>
  <tr><td>A 引 B、B 又引 A</td><td>循环依赖</td><td>-</td></tr></table>`,

  293: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日：给 AI 知识库装上<b>监控</b>，用数据找出<b>哪台手机最慢</b></div></div>
<div class="meta"><div class="emo">📹</div><div class="txt">像给店里装<b>监控摄像头</b>：哪里摔倒了（错误）、哪个收银台排队久（性能）、顾客多久拿到第一杯饮料（首字延迟），回放一看就知道。</div></div>
<h4 class="vt">今天 3 小时，8 步走完</h4>
<div class="steps">
  <div class="st"><b>1</b><span>定事件模型 + 建 monitor_events 表</span></div>
  <div class="st"><b>2</b><span>SDK 骨架：队列、批量、sendBeacon 兜底</span></div>
  <div class="st"><b>3</b><span>错误采集：捕获阶段 error、unhandledrejection、ErrorBoundary</span></div>
  <div class="st"><b>4</b><span>包装 fetch：状态码、超时、traceId</span></div>
  <div class="st"><b>5</b><span>web-vitals + 首字延迟 TTFT</span></div>
  <div class="st"><b>6</b><span>/api/monitor：大小限制、字段白名单、限流</span></div>
  <div class="st"><b>7</b><span>看板：机型 p75 + 错误 Top 10</span></div>
  <div class="st ok"><b>✓</b><span>Source Map 还原验证 + README 写监控章节</span></div>
</div>
<div class="traps">
  <div class="trap"><code>SDK 报自己的错</code><b>死循环</b><span>内部 try/catch 隔离</span></div>
  <div class="trap"><code>记 Authorization</code><b>泄露凭据</b><span>请求头和请求体一律不采</span></div>
  <div class="trap ok"><code>按机型 p75</code><b>2800ms vs 750ms</b><span>一眼看出最该优化的机型</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>看到第一个字要多久</td><td>TTFT</td><td>首字延迟</td></tr>
  <tr><td>一次请求的身份证号</td><td>traceId</td><td>x-trace-id 响应头</td></tr>
  <tr><td>按组算第 75 百分位</td><td>percentile_cont</td><td>-</td></tr>
  <tr><td>不暴露的对照表</td><td>hidden source map</td><td>devtool 配置项</td></tr>
  <tr><td>同一时间段限次数</td><td>限流</td><td>节流 throttle</td></tr></table>`,

  294: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘日：五块前端深度知识，每块都要能说出<b>一个真实数字</b></div></div>
<div class="meta"><div class="emo">🎯</div><div class="txt">前端是你的<b>主场</b>。别人背八股，你能拿出数据讲故事。说不出数字的那块，就是项目里还缺的那块。</div></div>
<h4 class="vt">今天约 2 小时，按顺序走</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">10'</div><b>白纸地图</b><span>五块 × 3 关键词</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">15'</div><b>周测</b><span>做下面的题</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">15'</div><b>对照找漏</b><span>翻 288～292</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">30'</div><b>模拟面试</b><span>选"前端深度"</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">10'</div><b>记错题</b><span>写周复盘</span></div>
</div>
<h4 class="vt">本周关键词（灰色格子是最容易踩的坑）</h4>
<div class="arr"><span class="al">性能</span><i>p75</i><i>LCP 四段</i><i>INP</i><i class="z">首屏图 lazy</i></div>
<div class="arr"><span class="al">工程化</span><i>依赖图</i><i>预构建</i><i>pnpm</i><i class="z">sideEffects</i></div>
<div class="arr"><span class="al">监控</span><i>指纹</i><i>采样</i><i>sendBeacon</i><i class="z">Script error</i></div>
<div class="arr"><span class="al">微前端</span><i>生命周期</i><i>沙箱</i><i>shared</i><i class="z">两份 React</i></div>
<div class="arr"><span class="al">架构</span><i>约束</i><i>决策</i><i>ADR</i><i class="z">只报技术栈</i></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>合上书自己回想</td><td>检索练习</td><td>-</td></tr>
  <tr><td>用数据讲项目</td><td>量化成果</td><td>优化前后 p75 对比</td></tr>
  <tr><td>被追问到答不上</td><td>知识边界</td><td>-</td></tr></table>`,

  295: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">HashMap 认 key 先看 <b>hashCode</b> 找抽屉，再用 <b>equals</b> 对比，两者必须<b>说法一致</b></div></div>
<div class="meta"><div class="emo">🗄</div><div class="txt">像<b>按门牌号收快递</b>：门牌号（hashCode）错了，快递送到别的楼，名字（equals）对上也没用。门牌号放进去后又改了，快递就再也找不到。</div></div>
<h4 class="vt">二轮最常翻车的三个数字</h4>
<div class="traps">
  <div class="trap"><code>new HashMap(100)</code><b>阈值 96</b><span>容量取 128，放第 97 个就扩容</span></div>
  <div class="trap"><code>链表长度 8</code><b>不一定树化</b><span>数组还不到 64 时先扩容</span></div>
  <div class="trap"><code>Integer 128 == 128</code><b>false</b><span>缓存只有 -128～127</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 只重写 equals</b>两个 "u1" equals 为 true<br>HashMap 里却有 2 个 key</div>
  <div class="box right"><b>✅ 用 record 做 key</b>record GoodKey(String id)<br>自动生成且不可变</div></div>
<div class="pair"><div class="box wrong"><b>❌ 放进去后改字段</b>k.id = "u2"<br>get 不到，但还占着内存</div>
  <div class="box right"><b>✅ key 一律不可变</b>String、包装类、record</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>门牌号</td><td>hashCode</td><td>-</td></tr>
  <tr><td>按门牌分的抽屉</td><td>桶 bucket</td><td>-</td></tr>
  <tr><td>装到 75% 就换大柜子</td><td>负载因子 0.75</td><td>-</td></tr>
  <tr><td>链表太长改成树</td><td>树化 treeify</td><td>-</td></tr>
  <tr><td>遍历时被改了就报错</td><td>fail-fast</td><td>-</td></tr>
  <tr><td>只能改不能增删的列表</td><td>Arrays.asList</td><td>Object.seal 后的数组</td></tr></table>`,

  296: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">线程池先用<b>正式工</b>，忙不过来先<b>排队</b>，队排满了才招<b>临时工</b></div></div>
<div class="meta"><div class="emo">🏦</div><div class="txt">像<b>银行窗口</b>：先开常驻窗口（核心线程），人多了在大厅排队（队列），大厅坐满才临时加开窗口（到 max），还挤不下就请后来的人改天再来（拒绝）。</div></div>
<h4 class="vt">今天代码的真实顺序：core 1 · max 2 · 队列 2</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">t1</div><b>核心线程</b><span>线程数 1</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">t2 t3</div><b>进队列</b><span>队列 2（满）</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">t4</div><b>非核心线程</b><span>线程数 2</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">t5</div><b>拒绝</b><span>AbortPolicy</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>synchronized</h4><div class="sr">JVM 内置，自动释放</div><div class="sr">等锁状态 BLOCKED</div><div class="sr">不可中断、不能超时</div><div class="sr">一个等待队列</div></div>
  <div class="side b"><h4>ReentrantLock</h4><div class="sr">基于 AQS，必须 finally unlock</div><div class="sr">等锁状态 WAITING</div><div class="sr ok">可中断、tryLock 超时</div><div class="sr ok">可公平、多个 Condition</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>常驻窗口</td><td>核心线程 corePoolSize</td><td>-</td></tr>
  <tr><td>大厅排队</td><td>工作队列 workQueue</td><td>任务队列</td></tr>
  <tr><td>改了大家马上看到</td><td>volatile 可见性</td><td>-</td></tr>
  <tr><td>比较一下再换</td><td>CAS</td><td>乐观更新</td></tr>
  <tr><td>每个线程自己的小抽屉</td><td>ThreadLocal</td><td>-</td></tr>
  <tr><td>很轻的线程</td><td>虚拟线程</td><td>async 协程</td></tr></table>`,

  297: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">类加载的<b>准备</b>只给零值，<b>初始化</b>才按书写顺序赋值，而且只有<b>主动使用</b>才触发</div></div>
<div class="meta"><div class="emo">🏫</div><div class="txt">像<b>新生报到</b>：先给每人发空白档案（准备，全是 0），开学典礼才按名单顺序填内容（初始化）。只来看看校门的人（读常量、new 数组）不用报到。</div></div>
<h4 class="vt">类加载五步</h4>
<div class="steps">
  <div class="st"><b>1</b><span>加载：读 .class 字节流，生成 Class 对象</span></div>
  <div class="st"><b>2</b><span>验证：格式、语义、字节码安全检查</span></div>
  <div class="st"><b>3</b><span>准备：静态变量赋零值（编译期常量直接赋值）</span></div>
  <div class="st"><b>4</b><span>解析：符号引用换成直接引用</span></div>
  <div class="st ok"><b>5</b><span>初始化：按书写顺序执行静态赋值和 static 块</span></div>
</div>
<h4 class="vt">双亲委派：先问上级，上级不会才自己来</h4>
<div class="nest"><div class="nb n1"><div class="nl"><b>Bootstrap</b>加载 java.lang 等核心类<i>C++ 实现，Java 里拿到是 null</i></div>
  <div class="nb n2"><div class="nl"><b>Platform</b>加载平台模块<i>JDK 9 前叫 Extension</i></div>
    <div class="nb n3"><div class="nl"><b>Application</b>加载你写的类和依赖<i>classpath 上的类</i></div></div></div></div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>发空白档案</td><td>准备阶段</td><td>变量声明提升</td></tr>
  <tr><td>按名单填内容</td><td>初始化 clinit</td><td>模块顶层代码执行</td></tr>
  <tr><td>谁还在被用着</td><td>GC Roots</td><td>-</td></tr>
  <tr><td>按收益挑区域回收</td><td>G1</td><td>-</td></tr>
  <tr><td>停顿极短的收集器</td><td>ZGC</td><td>-</td></tr>
  <tr><td>全体暂停</td><td>STW</td><td>主线程长任务</td></tr></table>`,

  298: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">事务和 AOP 都靠<b>代理</b>，调用<b>没经过代理</b>，注解就等于没写</div></div>
<div class="meta"><div class="emo">🛎</div><div class="txt">像酒店<b>前台</b>：外面的客人找服务员都要经过前台登记（开事务）。服务员自己喊同事帮忙（this 调用），不经过前台，就没有登记。</div></div>
<h4 class="vt">外部调用：经过代理，有事务</h4>
<div class="gates">
  <div class="gt g-in"><b>调用方</b>bean.pay()<span>拿到的是容器里的代理</span></div>
  <div class="gt g-chk"><b>代理 / 事务拦截器</b>看到 @Transactional<span>开启 → 调目标方法 → 提交或回滚</span></div>
  <div class="gt g-safe"><b>目标对象</b>OrderServiceImpl.pay()<span>真正执行扣款 SQL</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ this.pay()</b>this 是目标对象本身<br>绕过代理，没有事务</div>
  <div class="box right"><b>✅ 拆到另一个 Bean</b>paymentService.pay()<br>调用经过代理，事务生效</div></div>
<div class="pair"><div class="box wrong"><b>❌ 内层异常被外层 catch</b>事务已标 rollback-only<br>提交时 UnexpectedRollbackException</div>
  <div class="box right"><b>✅ 要独立回滚</b>内层用 REQUIRES_NEW 或 NESTED</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>替身</td><td>代理 Proxy</td><td>JS Proxy</td></tr>
  <tr><td>生成子类当替身</td><td>CGLIB</td><td>-</td></tr>
  <tr><td>只能回滚不能提交</td><td>rollback-only</td><td>-</td></tr>
  <tr><td>有就加入，没有就新建</td><td>REQUIRED</td><td>-</td></tr>
  <tr><td>半成品先挂出来</td><td>三级缓存</td><td>-</td></tr>
  <tr><td>按条件自动装配</td><td>@ConditionalOnMissingBean</td><td>默认配置可覆盖</td></tr></table>`,

  299: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">清零 = 连续 <b>3 次闭卷答对</b> + 能<b>举例</b> + 扛住<b>一次追问</b></div></div>
<div class="meta"><div class="emo">🗃</div><div class="txt">像<b>三层抽屉</b>：答对就往上挪一层，越往上隔得越久再看；答错一次，直接打回最底层。顶层再答对，才能从抽屉里拿走。</div></div>
<h4 class="vt">莱特纳三盒：越熟隔得越久</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">第 1 盒</span><i style="width:25%;--c:#ff6b6b"></i><em>隔 1 天 · 新错题和刚答错的题</em></div>
  <div class="cup"><span class="cup-n">第 2 盒</span><i style="width:50%;--c:#f5b94a"></i><em>隔 2 天 · 答对过 1 次</em></div>
  <div class="cup"><span class="cup-n">第 3 盒</span><i style="width:100%;--c:#3ecf8e"></i><em>隔 4 天 · 再答对一次就清零</em></div>
</div>
<h4 class="vt">清理五步</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🏷</div><b>打标签</b><span>四类错误</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">✏</div><b>改卡</b><span>对比卡 / 口述版</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🗃</div><b>闭卷过卡</b><span>莱特纳三盒</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🔀</div><b>交错抽卡</b><span>四个模块打乱</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff7eb6">🎤</div><b>讲给 AI</b><span>追问两层</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>三层抽屉复习法</td><td>莱特纳盒子 Leitner</td><td>-</td></tr>
  <tr><td>隔几天再考</td><td>间隔重复</td><td>-</td></tr>
  <tr><td>打乱顺序练</td><td>交错练习</td><td>-</td></tr>
  <tr><td>A 和 B 放一起比</td><td>对比卡</td><td>-</td></tr>
  <tr><td>合上书自己说</td><td>检索练习</td><td>-</td></tr></table>`,

  300: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">开源化的目标：陌生人 <b>30 秒看懂</b>、<b>5 分钟跑起来</b>、<b>3 分钟看完演示</b></div></div>
<div class="meta"><div class="emo">🏠</div><div class="txt">像<b>卖房前收拾样板间</b>：门口挂清楚户型图（README + 架构图），钥匙放门口（一键启动），再拍一段看房视频（演示），贵重物品先收好（密钥）。</div></div>
<h4 class="vt">3 分钟演示视频怎么分配</h4>
<div class="wk">
  <div class="wd" style="--c:#6c8cff"><b>0:00～0:20 · 问题</b>一句话说清解决什么<i>谁在用、痛点是什么</i></div>
  <div class="wd" style="--c:#3ecf8e"><b>0:20～2:00 · 核心流程</b>上传 → 提问 → 流式回答带引用<i>停止生成、监控看板</i></div>
  <div class="wd" style="--c:#f5b94a"><b>2:00～3:00 · 难点 + 架构</b>一个技术难点配数据<i>架构图收尾</i></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 只删掉泄露的那行</b>Key 还在 Git 历史里<br>早就被别人 clone 走了</div>
  <div class="box right"><b>✅ 先作废轮换，再清历史</b>gitleaks 扫描 → 轮换 Key<br>→ git filter-repo</div></div>
<div class="pair"><div class="box wrong"><b>❌ Demo 接口不设限</b>一晚上被刷爆模型费用</div>
  <div class="box right"><b>✅ 限流 + Token 预算 + 只读账号</b>超预算直接返回提示</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>项目说明书</td><td>README</td><td>-</td></tr>
  <tr><td>文本写的图</td><td>Mermaid</td><td>-</td></tr>
  <tr><td>统一格式的提交信息</td><td>Conventional Commits</td><td>commitlint</td></tr>
  <tr><td>扫描历史里的密钥</td><td>gitleaks</td><td>-</td></tr>
  <tr><td>改写 Git 历史</td><td>git filter-repo</td><td>-</td></tr>
  <tr><td>自动检查流水线</td><td>CI</td><td>GitHub Actions</td></tr></table>`,

  301: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘日：四个 Java 模块<b>跳着问</b>也能答，错题本按<b>清零标准</b>再过一轮</div></div>
<div class="meta"><div class="emo">🧭</div><div class="txt">真实面试不会按章节问。今天让模拟面试官<b>跨模块跳着问</b>，哪一块一问就卡，下周就重点抽哪一块的卡。</div></div>
<h4 class="vt">本周知识地图</h4>
<div class="tower"><div class="roof"></div>
  <div class="fl" style="--c:#6c8cff"><div class="fl-l"><b>第 295 天</b>基础与集合</div><div class="fl-r">equals / hashCode、阈值 96、树化 8 + 64、CHM 锁桶头<em>高频：new HashMap(100) 会不会扩容</em></div></div>
  <div class="fl" style="--c:#b18cff"><div class="fl-l"><b>第 296 天</b>并发</div><div class="fl-r">线程池执行顺序、volatile 边界、ThreadLocal、线程状态<em>高频：无界队列让 max 失效</em></div></div>
  <div class="fl" style="--c:#f5b94a"><div class="fl-l"><b>第 297 天</b>JVM</div><div class="fl-r">准备与初始化、主动使用、G1 与 ZGC、排查命令<em>高频：单例计数题 a=1 b=0</em></div></div>
  <div class="fl" style="--c:#3ecf8e"><div class="fl-l"><b>第 298 天</b>Spring</div><div class="fl-r">生命周期、三级缓存、事务失效、传播行为<em>高频：rollback-only</em></div></div>
  <div class="fl" style="--c:#ff7eb6"><div class="fl-l"><b>第 299～300 天</b>清零 + 开源</div><div class="fl-r">第 299 天：莱特纳三盒、四类错误；第 300 天：README、Demo、演示视频<em>清零三标准：连续 3 次闭卷答对 + 能举例 + 扛住追问</em></div></div>
  <div class="base"></div>
</div>
<div class="arr"><span class="al">集合</span><i>hash</i><i>equals</i><i>阈值</i><i class="z">Long vs Integer</i></div>
<div class="arr"><span class="al">并发</span><i>core</i><i>队列</i><i>max</i><i class="z">无界队列</i></div>
<div class="arr"><span class="al">JVM</span><i>准备</i><i>初始化</i><i>TLAB</i><i class="z">子类读父类</i></div>
<div class="arr"><span class="al">Spring</span><i>代理</i><i>传播</i><i>回滚</i><i class="z">新线程事务</i></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>跨模块跳着问</td><td>交错提问</td><td>-</td></tr>
  <tr><td>追问到答不上</td><td>知识边界</td><td>-</td></tr>
  <tr><td>还没清零的卡</td><td>第 1～3 盒</td><td>-</td></tr></table>`,

});
