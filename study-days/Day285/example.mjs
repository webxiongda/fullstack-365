// 原理模拟：Monorepo 任务编排的三件事：拓扑排序分层并行、受影响范围、内容哈希缓存（类似 Turborepo / Nx）
import { createHash } from 'node:crypto';

// YokeAgent 前端仓库：apps 依赖 packages，箭头方向是"我依赖谁"
const pkgs = {
  '@yoke/tsconfig': { deps: [], src: 'strict: true' },
  '@yoke/utils': { deps: ['@yoke/tsconfig'], src: 'export const sleep = ...' },
  '@yoke/sse-client': { deps: ['@yoke/utils'], src: 'export function parseSSE() {}' },
  '@yoke/ui': { deps: ['@yoke/utils'], src: 'export const Button = ...' },
  'console': { deps: ['@yoke/ui', '@yoke/sse-client'], src: 'App.tsx' },
  'docs': { deps: ['@yoke/ui'], src: 'index.md' },
};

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
  return out;
}
levels(pkgs).forEach((l, i) => console.log(`第 ${i + 1} 层（可并行）: ${l.join(', ')}`));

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
console.log('改 sse-client', build('API_URL=prod'));

// 4) 循环依赖要在 CI 里直接报错
pkgs['@yoke/utils'].deps.push('console');
try { levels(pkgs); } catch (e) { console.log(e.message); }
