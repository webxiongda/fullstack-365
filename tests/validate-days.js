#!/usr/bin/env node
// 课程内容校验器。
// 用法：node tests/validate-days.js [--from 1 --to 56] [--no-run]
//   课程按阶段生成：默认校验第 1 天到"已生成的最后一天"，中间缺任何一天都报错；
//   显式给 --to 时，范围内缺课程同样报错。
//   verified: true 的代码会实际运行，并和 output 逐行比对：
//     .py 用 Python 3.12（环境变量 PYTHON 可指定解释器）；写了 deps 时用 uv run --with 安装固定版本依赖后运行
//     .java 用 JDK 21，.ts / .mjs / .js 用 Node
const fs = require('fs');
const path = require('path');
const { ROOT, loadLessons, runCode: run } = require('../scripts/lib/lessons');

const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const RUN = !args.includes('--no-run');

const { PLAN, DAYS, VISUALS, loadErrors } = loadLessons();
const lastGenerated = Math.max(0, ...Object.keys(DAYS).map(Number));
const FROM = +(opt('--from') || 1), TO = +(opt('--to') || lastGenerated);

// CSS 里定义过的类名，大图只能用这些
const css = fs.readFileSync(path.join(ROOT, 'app.css'), 'utf8');
const CLASSES = new Set((css.match(/\.[a-zA-Z][\w-]*/g) || []).map(s => s.slice(1)));

const errs = [], warns = [];
let ran = 0, verifiedN = 0, unverifiedN = 0;
const E = (n, m) => errs.push(`第 ${n} 天：${m}`);
const isStr = v => typeof v === 'string' && v.trim().length > 0;
const cn = s => (String(s).replace(/<[^>]+>/g, '').match(/[\u4e00-\u9fff]/g) || []).length;

function runCode(n, c) {
  const r = run(c, { src: c.src });
  if (r.error) return E(n, r.error);
  ran++;
  if (r.status !== 0 && !c.expectFail) return E(n, `退出码 ${r.status}：${r.stderr.split('\n').slice(0, 3).join(' | ')}`);
  if (!r.same) E(n, `输出不一致\n  期望：${JSON.stringify(r.expect).slice(0, 300)}\n  实际：${JSON.stringify(r.actual).slice(0, 300)}`);
}

for (let n = FROM; n <= TO; n++) {
  const d = PLAN.days[n - 1], L = DAYS[n], V = VISUALS[n];
  if (!L) { E(n, '缺少课程'); continue; }
  for (const k of ['goal', 'why', 'theory', 'task', 'ai']) if (!isStr(L[k])) E(n, `缺少字段 ${k}`);
  if (/<script|onerror=|onclick=|javascript:/i.test(L.theory + L.task + (V || ''))) E(n, '包含脚本或事件属性');
  const minQ = d.type === 'review' ? 5 : 3;
  if (!Array.isArray(L.quiz) || L.quiz.length < minQ) E(n, `猜输出 / 自测题至少 ${minQ} 道`);
  (L.quiz || []).forEach((q, i) => {
    if (!isStr(q.code) || !Array.isArray(q.opts) || q.opts.length < 2 || !isStr(q.explain)) E(n, `第 ${i + 1} 题字段不全`);
    else if (!(Number.isInteger(q.ans) && q.ans >= 0 && q.ans < q.opts.length)) E(n, `第 ${i + 1} 题答案下标越界`);
    else if (new Set(q.opts).size !== q.opts.length) E(n, `第 ${i + 1} 题选项重复`);
  });
  if (!Array.isArray(L.recall) || L.recall.length < 2 || !L.recall.every(r => Array.isArray(r) && isStr(r[0]) && isStr(r[1]))) E(n, '回忆卡至少 2 张，格式 [问题, 答案]');
  if (L.code) {
    const c = L.code;
    if (!isStr(c.file) || !isStr(c.src) || !isStr(c.run) || !isStr(c.output)) E(n, 'code 字段不全（file / src / run / output）');
    else if (typeof c.verified !== 'boolean') E(n, 'code.verified 必须是 true / false');
    else if (c.verified) { verifiedN++; if (RUN) runCode(n, c); }
    else { unverifiedN++; if (!isStr(c.env)) E(n, 'verified 为 false 时必须写 env（需要什么环境才能运行）'); }
    if (c.src.split('\n').length > 80) warns.push(`第 ${n} 天：代码超过 80 行`);
  } else if (d.type === 'learn') warns.push(`第 ${n} 天：课程日没有代码`);
  if (!isStr(V)) E(n, '缺少大图 VISUALS');
  else {
    const o = (V.match(/<div\b/g) || []).length, c = (V.match(/<\/div>/g) || []).length;
    if (o !== c) E(n, `大图 div 不平衡 ${o}:${c}`);
    if (!/class="tldr"/.test(V)) E(n, '大图缺少一句话结论 tldr');
    if (!/class="gloss"/.test(V)) E(n, '大图缺少名词小抄 gloss');
    const used = new Set((V.match(/class="([^"]+)"/g) || []).flatMap(m => m.slice(7, -1).split(/\s+/)));
    const unknown = [...used].filter(k => k && !CLASSES.has(k));
    if (unknown.length) E(n, `大图用了未定义的类名：${unknown.join(', ')}`);
    for (const m of V.matchAll(/class="txt">([\s\S]*?)<\/div>/g)) if (cn(m[1]) > 80) warns.push(`第 ${n} 天：比喻卡超过 80 字`);
  }
}

console.log(`校验第 ${FROM}～${TO} 天`);
if (TO < 365) console.log(`ℹ 第 ${TO + 1}～365 天还没有生成课程（按阶段生成，页面上这些天走"AI 讲这一课"）`);
if (TO < FROM) { console.log('❌ 没有可校验的课程'); process.exit(1); }
if (loadErrors.length) console.log('❌ 文件加载失败：\n  ' + loadErrors.join('\n  '));
console.log(`代码：已验证 ${verifiedN} 段（本次实际运行 ${ran} 段），未验证 ${unverifiedN} 段`);
if (warns.length) console.log(`⚠️ 提醒 ${warns.length} 条：\n  ` + warns.slice(0, 30).join('\n  '));
if (errs.length) { console.log(`❌ 错误 ${errs.length} 条：\n  ` + errs.join('\n  ')); process.exit(1); }
if (loadErrors.length) process.exit(1);
console.log('✅ 全部通过');
