#!/usr/bin/env node
// 练习命令：在 VS Code 里自己敲当天的代码，然后和课程的真实输出比对。
//   node practice/day.js 25            开始第 25 天：建好练习文件（已存在不覆盖），用 VS Code 打开
//   node practice/day.js 25 check      运行你的代码，和课程真实输出逐行比对
//   node practice/day.js 25 answer     看参考代码（至少自己 check 过一次才给看）
//   node practice/day.js next          打开下一个还没通过的练习
//   node practice/day.js status        看哪些天已经通过
// 你的代码在 practice/my/dayNNN/ 下，不进 Git（.gitignore 已排除），想留存可以自己建仓库。
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { loadLessons, runCode } = require('../scripts/lib/lessons');

const MY = process.env.PRACTICE_DIR || path.join(__dirname, 'my');  // 测试时可指定临时目录
const STATE = path.join(MY, '.progress.json');
const { PLAN, DAYS } = loadLessons();
const [a1, a2] = process.argv.slice(2);

const C = { red: s => `\x1b[31m${s}\x1b[0m`, green: s => `\x1b[32m${s}\x1b[0m`, dim: s => `\x1b[2m${s}\x1b[0m`, bold: s => `\x1b[1m${s}\x1b[0m` };
const pad = n => String(n).padStart(3, '0');
const dirOf = n => path.join(MY, 'day' + pad(n));
const rel = p => path.relative(process.cwd(), p) || '.';
const progress = () => { try { return JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch { return { passed: {}, checked: {} }; } };
const saveProgress = p => { fs.mkdirSync(MY, { recursive: true }); fs.writeFileSync(STATE, JSON.stringify(p, null, 2)); };
const text = html => String(html || '').replace(/<pre[^>]*>([\s\S]*?)<\/pre>/g, '\n$1\n').replace(/<li[^>]*>/g, '\n- ').replace(/<(br|\/p|\/h\d|\/tr)[^>]*>/g, '\n')
  .replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#96;/g, '`').replace(/&#36;/g, '$').replace(/&#(\d+);/g, (_, c) => String.fromCharCode(+c)).replace(/&amp;/g, '&')
  .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

function lesson(n) {
  n = parseInt(n, 10);
  if (!(n >= 1 && n <= 365)) die('天数要在 1～365 之间，例如：node practice/day.js 25');
  const L = DAYS[n], d = PLAN.days[n - 1];
  if (!L.code) die(`第 ${n} 天（${d.title}）没有代码练习。这一天按网页上的"动手任务"做，项目日的代码写在你自己的 YokeAgent 仓库里。`);
  return { n, L, d, c: L.code, file: path.join(dirOf(n), L.code.file) };
}
function die(msg) { console.error(msg); process.exit(1); }

function openInEditor(file) {
  if (process.env.PRACTICE_NO_OPEN) return false;  // 自测时不弹窗
  const r = spawnSync('code', [__dirname, '-g', file], { stdio: 'ignore' });
  if (r.status === 0) return true;
  if (process.platform === 'darwin') return spawnSync('open', ['-a', 'Visual Studio Code', __dirname, file], { stdio: 'ignore' }).status === 0;
  return false;
}

function start(n) {
  const { L, d, c, file } = lesson(n);
  const cm = /\.py$/.test(c.file) ? '#' : '//';
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const lines = [
      `第 ${n} 天：${d.title}（第 ${d.week} 周 · ${d.theme}）`,
      `目标：${text(L.goal)}`,
      '',
      '要求：自己敲，不要复制网页上的参考代码。可以看讲解，写不出来先问 AI 教练要提示。',
      `写完运行：node practice/day.js ${n} check   （和课程的真实输出逐行比对）`,
      c.deps && c.deps.length ? `需要的库：${c.deps.join(' ')}（check 时自动用这些版本运行；VS Code 补全先在 practice/ 下 uv sync 一次）` : '只用标准库。',
      c.verified ? '' : `注意：这段代码需要 ${c.env}，check 只运行不比对。`,
      '',
      '动手任务（网页第 ⑤ 部分）：',
      ...text(L.task).split('\n'),
    ].filter((l, i, arr) => !(l === '' && arr[i - 1] === ''));
    fs.writeFileSync(file, lines.map(l => (l ? `${cm} ${l}` : cm)).join('\n') + '\n\n');
    console.log(`已创建 ${rel(file)}`);
  } else console.log(`继续练习 ${rel(file)}（已存在，没有覆盖）`);
  console.log(openInEditor(file) ? '已在 VS Code 打开。' : `用 VS Code 打开：${file}`);
  console.log(`写完运行：${C.bold(`node practice/day.js ${n} check`)}`);
}

function check(n) {
  const { c, file } = lesson(n);
  if (!fs.existsSync(file)) die(`还没有练习文件，先运行：node practice/day.js ${n}`);
  const body = fs.readFileSync(file, 'utf8').split('\n').filter(l => l.trim() && !/^\s*(#|\/\/)/.test(l));
  if (body.length < 2) die('文件里还没有代码（注释不算），先自己写。');
  console.log(C.dim(`运行 ${c.file}${c.deps && c.deps.length ? `（${c.deps.join(' ')}，第一次会下载依赖）` : ''}…`));
  const r = runCode(c, { dir: path.dirname(file) });
  const p = progress(); p.checked[n] = (p.checked[n] || 0) + 1;
  if (r.error) { saveProgress(p); die(C.red(r.error)); }
  if (r.stdout) console.log(r.stdout.replace(/\n$/, ''));
  if (r.status !== 0) {
    saveProgress(p);
    console.log(C.red(`\n❌ 程序报错退出（退出码 ${r.status}）：`) + '\n' + r.stderr.split('\n').slice(-12).join('\n'));
    console.log(C.dim('先读最后一行报错，定位到你代码的行号；看不懂就把报错贴给 AI 教练要提示。'));
    process.exit(1);
  }
  if (!c.verified) { saveProgress(p); console.log(`\n⚠ 这段代码需要 ${c.env}，只运行不比对。对照网页上的预期输出自己检查。`); return; }
  if (r.same) {
    p.passed[n] = new Date().toLocaleDateString('sv-SE'); saveProgress(p);
    console.log(C.green(`\n✅ 第 ${n} 天通过：输出和课程真实输出完全一致。`));
    console.log(C.dim(`想对照参考写法：node practice/day.js ${n} answer；下一天：node practice/day.js next`));
    return;
  }
  saveProgress(p);
  const A = r.actual.split('\n'), E = r.expect.split('\n');
  const i = A.findIndex((l, k) => l !== E[k]), at = i < 0 ? A.length : i;
  console.log(C.red(`\n❌ 输出不一致：第 ${at + 1} 行开始不同（你 ${A.length} 行，期望 ${E.length} 行）`));
  console.log(`  期望：${E[at] === undefined ? C.dim('（没有这一行）') : JSON.stringify(E[at])}`);
  console.log(`  实际：${A[at] === undefined ? C.dim('（没有这一行）') : JSON.stringify(A[at])}`);
  console.log(C.dim('先想想为什么不同（空格、标点、顺序也算）。改完再 check；实在想不出来再看 answer。'));
  process.exit(1);
}

function answer(n) {
  const { c } = lesson(n);
  if (!progress().checked[n]) die(`先自己写并至少 check 一次：node practice/day.js ${n} check`);
  console.log(C.dim(`—— 第 ${n} 天参考代码 ${c.file}：对照着找差别，然后关掉它自己再敲一遍 ——\n`));
  console.log(c.src);
}

function status() {
  const p = progress(), withCode = Object.keys(DAYS).map(Number).filter(n => DAYS[n].code).sort((a, b) => a - b);
  const passed = withCode.filter(n => p.passed[n]);
  console.log(`代码练习：已通过 ${passed.length} / ${withCode.length}`);
  for (const ph of PLAN.PHASES) {
    const ns = withCode.filter(n => { const w = PLAN.days[n - 1].week; return w >= ph.weeks[0] && w <= ph.weeks[1]; });
    console.log(`  ${ph.name}：${ns.filter(n => p.passed[n]).length} / ${ns.length}`);
  }
  const tried = Object.keys(p.checked).map(Number).filter(n => !p.passed[n]);
  if (tried.length) console.log(`  做了但还没通过：第 ${tried.sort((a, b) => a - b).join('、')} 天`);
}

function next() {
  const p = progress();
  const n = Object.keys(DAYS).map(Number).sort((a, b) => a - b).find(n => DAYS[n].code && !p.passed[n]);
  if (!n) return console.log('全部代码练习都通过了。');
  start(n);
}

if (a1 === 'status') status();
else if (a1 === 'next') next();
else if (!a1 || a1 === 'help' || a1 === '-h') console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 9).map(l => l.replace(/^\/\/ ?/, '')).join('\n'));
else if (!a2 || a2 === 'start') start(a1);
else if (a2 === 'check') check(a1);
else if (a2 === 'answer') answer(a1);
else die(`不认识的命令 ${a2}，可用：check / answer`);
