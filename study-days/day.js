#!/usr/bin/env node
// 365 天本地学习文件夹的命令行。
//   node study-days/day.js 25            打开 Day025（README + 练习文件），没写代码时不覆盖
//   node study-days/day.js 25 check      运行你的代码，和课程真实输出逐行比对
//   node study-days/day.js 25 answer     在终端看参考代码
//   node study-days/day.js 25 done       标记这一天完成（无代码的复盘日 / 项目日用）
//   node study-days/day.js next          打开下一个还没完成的日子
//   node study-days/day.js status        看总进度和各阶段进度
// 练习文件在 study-days/DayNNN/<课程文件名>；进度在 study-days/.progress.json（不进 Git）。
'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { loadLessons, runCode } = require('../scripts/lib/lessons');

const ROOT = path.join(__dirname, '..');
const STUDY = process.env.STUDY_DIR || __dirname;
const PROGRESS = process.env.STUDY_PROGRESS || path.join(STUDY, '.progress.json');
const { PLAN, DAYS, loadErrors } = loadLessons();
const [a1, a2] = process.argv.slice(2);

const C = { red: s => `\x1b[31m${s}\x1b[0m`, green: s => `\x1b[32m${s}\x1b[0m`, dim: s => `\x1b[2m${s}\x1b[0m`, bold: s => `\x1b[1m${s}\x1b[0m` };
const pad = n => String(n).padStart(3, '0');
const dirOf = n => path.join(STUDY, 'Day' + pad(n));
const rel = p => path.relative(process.cwd(), p) || '.';
const progress = () => { try { return JSON.parse(fs.readFileSync(PROGRESS, 'utf8')); } catch { return { passed: {}, checked: {}, done: {} }; } };
const saveProgress = p => { fs.mkdirSync(path.dirname(PROGRESS), { recursive: true }); fs.writeFileSync(PROGRESS, JSON.stringify(p, null, 2) + '\n'); };
const isDone = (p, n) => Boolean(p.passed[n] || (p.done && p.done[n]));

function die(msg) { console.error(msg); process.exit(1); }
function requireLessons() {
  if (loadErrors.length) die('课程数据加载失败：\n' + loadErrors.join('\n'));
}
function lesson(n) {
  n = parseInt(n, 10);
  if (!(n >= 1 && n <= 365)) die('天数要在 1～365 之间，例如：node study-days/day.js 25');
  const L = DAYS[n], d = PLAN.days[n - 1];
  if (!L) die(`第 ${n} 天没有课程数据。`);
  const dir = dirOf(n);
  if (!fs.existsSync(dir)) die(`还没有生成 ${rel(dir)}。先在项目根目录运行：node scripts/build-study-days.js`);
  return { n, L, d, dir, c: L.code };
}
function openInEditor(files) {
  if (process.env.STUDY_NO_OPEN) return false;
  const dir = files.dir;
  const r = spawnSync('code', [dir, ...files.list], { stdio: 'ignore' });
  if (r.status === 0) return true;
  if (process.platform === 'darwin') {
    return spawnSync('open', ['-a', 'Visual Studio Code', dir, ...files.list], { stdio: 'ignore' }).status === 0;
  }
  return false;
}

function start(n) {
  const { L, d, dir, c } = lesson(n);
  const readme = path.join(dir, 'README.md');
  console.log(C.bold(`Day ${pad(n)} · ${d.title}`));
  console.log(C.dim(`第 ${d.week} 周 · ${d.theme} ｜ ${path.relative(ROOT, dir)}`));
  console.log(`目标：${L.goal}`);
  console.log('');
  if (c) {
    const practice = path.join(dir, c.file);
    console.log(`讲解 + 分段参考：${rel(readme)}`);
    console.log(`完整参考代码：  ${rel(path.join(dir, 'example' + path.extname(c.file)))}`);
    console.log(`你的练习文件：  ${rel(practice)}`);
    console.log(`写完运行：      ${C.bold(`node study-days/day.js ${n} check`)}`);
    console.log(C.dim('第一次先从空行开始自己敲；已存在不会被覆盖。'));
    console.log(openInEditor({ dir, list: [readme, practice] }) ? '已在 VS Code 打开。' : `用 VS Code 打开：${dir}`);
  } else {
    console.log('今天没有代码练习：闭卷复盘 / 项目 / 非技术内容。');
    console.log(`打开：${rel(readme)}`);
    console.log(`做完后运行：${C.bold(`node study-days/day.js ${n} done`)} 标记完成`);
    console.log(openInEditor({ dir, list: [readme] }) ? '已在 VS Code 打开。' : `用 VS Code 打开：${dir}`);
  }
}

function check(n) {
  const { L, d, dir, c } = lesson(n);
  if (!c) die(`第 ${n} 天（${d.title}）没有代码练习，今天是闭卷复盘 / 项目 / 非技术内容。`);
  const target = path.join(dir, c.file);
  if (!fs.existsSync(target)) die(`练习文件不存在：${rel(target)}。先运行 node study-days/day.js ${n}`);
  const body = fs.readFileSync(target, 'utf8').split('\n').filter(l => l.trim() && !/^\s*(#|\/\/)/.test(l));
  if (body.length < 2) die('练习文件里还没有代码（注释不算），先自己一行一行敲。');
  console.log(C.dim(`运行 ${c.file}${c.deps && c.deps.length ? `（${c.deps.join(' ')}，第一次会下载依赖）` : ''}…`));
  const r = runCode(c, { dir });
  const p = progress(); p.checked[n] = (p.checked[n] || 0) + 1;
  if (r.error) { saveProgress(p); die(C.red(r.error)); }
  if (r.stdout) console.log(r.stdout.replace(/\n$/, ''));
  if (r.status !== 0) {
    saveProgress(p);
    console.log(C.red(`\n❌ 程序报错退出（退出码 ${r.status}）：`) + '\n' + r.stderr.split('\n').slice(-12).join('\n'));
    console.log(C.dim('先读最后一行报错，定位到你代码的行号；看不懂就把报错和 README 里的分段参考对照。'));
    process.exit(1);
  }
  if (!c.verified) {
    saveProgress(p);
    console.log(`\n⚠ 这段代码需要 ${c.env}，只运行不比对。对照 README 里的参考输出自己检查。`);
    return;
  }
  if (r.same) {
    p.passed[n] = new Date().toLocaleDateString('sv-SE'); saveProgress(p);
    console.log(C.green(`\n✅ 第 ${n} 天通过：输出和课程真实输出完全一致。`));
    console.log(C.dim(`闭卷再写一遍；看参考：node study-days/day.js ${n} answer；下一天：node study-days/day.js next`));
    return;
  }
  saveProgress(p);
  const A = r.actual.split('\n'), E = r.expect.split('\n');
  const i = A.findIndex((l, k) => l !== E[k]), at = i < 0 ? A.length : i;
  console.log(C.red(`\n❌ 输出不一致：第 ${at + 1} 行开始不同（你 ${A.length} 行，期望 ${E.length} 行）`));
  console.log(`  期望：${E[at] === undefined ? C.dim('（没有这一行）') : JSON.stringify(E[at])}`);
  console.log(`  实际：${A[at] === undefined ? C.dim('（没有这一行）') : JSON.stringify(A[at])}`);
  console.log(C.dim('先对照 README 的「参考输出」和分段参考找差别；改完再 check。'));
  process.exit(1);
}

function answer(n) {
  const { c, dir } = lesson(n);
  if (!c) die(`第 ${n} 天没有代码练习。`);
  const file = path.join(dir, 'example' + path.extname(c.file));
  console.log(C.dim(`—— 第 ${n} 天参考代码 ${rel(file)}：对照着找差别，然后关掉它自己再敲一遍 ——\n`));
  console.log(fs.readFileSync(file, 'utf8').replace(/\n$/, ''));
}

function status() {
  const withCode = Object.keys(DAYS).map(Number).filter(n => DAYS[n].code).sort((a, b) => a - b);
  const p = progress();
  const passed = withCode.filter(n => p.passed[n]);
  const doneDays = PLAN.days.map(d => d.n).filter(n => isDone(p, n));
  console.log(`学习进度：完成 ${doneDays.length} / 365（其中代码通过 ${passed.length} / ${withCode.length}）`);
  for (const ph of PLAN.PHASES) {
    const nd = PLAN.days.filter(d => d.week >= ph.weeks[0] && d.week <= ph.weeks[1]).map(d => d.n);
    const ndDone = nd.filter(n => isDone(p, n)).length;
    const ns = withCode.filter(n => { const w = PLAN.days[n - 1].week; return w >= ph.weeks[0] && w <= ph.weeks[1]; });
    const codeDone = ns.filter(n => p.passed[n]).length;
    console.log(`  ${ph.id} ${ph.name}：完成 ${ndDone} / ${nd.length}，代码 ${codeDone} / ${ns.length}`);
  }
  const extra = PLAN.days.filter(d => d.week > 52);
  if (extra.length) console.log(`  第 53 周 年度总结：完成 ${extra.filter(d => isDone(p, d.n)).length} / ${extra.length}`);
  const tried = Object.keys(p.checked).map(Number).filter(n => !p.passed[n]);
  if (tried.length) console.log(`  做了但还没通过：第 ${tried.sort((a, b) => a - b).join('、')} 天`);
  if (doneDays.length === 365) console.log(C.green('365 天全部完成。'));
}

function next() {
  const p = progress();
  const n = PLAN.days.map(d => d.n).find(n => !isDone(p, n));
  if (!n) return console.log('365 天全部完成。');
  start(n);
}

function done(n) {
  const { c, d } = lesson(n);
  const p = progress();
  p.done = p.done || {};
  p.done[n] = new Date().toLocaleDateString('sv-SE');
  saveProgress(p);
  console.log(C.green(`✅ 第 ${n} 天（${d.title}）已标记完成。`));
  if (c && !p.passed[n]) console.log(C.dim('提示：今天有代码练习，check 通过后会自动算完成；想先标记也可以。'));
  const nx = PLAN.days.map(x => x.n).find(x => !isDone(p, x));
  console.log(nx ? C.dim(`下一天：node study-days/day.js ${nx}`) : C.green('365 天全部完成。'));
}

if (a1 === 'status') status();
else if (a1 === 'next') next();
else if (!a1 || a1 === 'help' || a1 === '-h') {
  console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 9).map(l => l.replace(/^\/\/ ?/, '')).join('\n'));
} else if (!a2 || a2 === 'start') start(a1);
else if (a2 === 'check') check(a1);
else if (a2 === 'answer') answer(a1);
else if (a2 === 'done') done(a1);
else die(`不认识的命令 ${a2}，可用：check / answer / done`);
