#!/usr/bin/env node
// 学习效果自测：把课程变成"闭卷考卷"，让模拟学员作答，再按标准答案评分。
//   node scripts/exam.js make [--days 1-365] [--papers 15] [--only 3:2,15:1]
//       生成 /tmp/fs365-exam/papers/pNN.md（讲解 + 大图文字 + 无答案的题）和 key.json（答案，学员不可见）
//   node scripts/exam.js grade
//       读取 /tmp/fs365-exam/answers/pNN.jsonl，输出正确率、讲解覆盖率、错题清单 report.json
// 答卷每行一个 JSON：{"day":3,"q":2,"choice":"B","basis":"lesson|outside|guess","quote":"讲解里的依据","unclear":"看不懂的地方"}
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', 'web', 'data');
const OUT = process.env.EXAM_DIR || '/tmp/fs365-exam';
const [cmd = 'make', ...args] = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };

function load() {
  global.window = {};
  for (const f of ['plan', 'project', 'days', 'visuals']) require(path.join(ROOT, f + '.js'));
  for (const f of fs.readdirSync(path.join(ROOT, 'days')).filter(f => /^w\d{2}\.js$/.test(f))) require(path.join(ROOT, 'days', f));
  return window;
}

// HTML → 纯文本：保留表格行、列表、代码块
function text(html) {
  return String(html || '')
    .replace(/<pre[^>]*>([\s\S]*?)<\/pre>/g, (_, c) => '\n```\n' + c.replace(/<[^>]+>/g, '') + '\n```\n')
    .replace(/<\/(td|th)>/g, ' | ').replace(/<tr[^>]*>/g, '\n| ').replace(/<li[^>]*>/g, '\n- ')
    .replace(/<(br|\/p|\/h\d|\/div|\/table)[^>]*>/g, '\n').replace(/<h\d[^>]*>/g, '\n### ')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#96;/g, '`').replace(/&#36;/g, '$').replace(/&#58;/g, ':').replace(/&#(\d+);/g, (_, c) => String.fromCharCode(+c)).replace(/&amp;/g, '&')
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

// 与网站相同思路的确定性打乱（种子不同，避免和网页上的顺序一致）
function perm(n, i, len) {
  let seed = (n * 7919 + i * 104729 + 13) >>> 0;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const p = [...Array(len).keys()];
  for (let k = len - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [p[k], p[j]] = [p[j], p[k]]; }
  return p;
}
const LET = 'ABCDEFG';

function make() {
  const { PLAN, DAYS, VISUALS } = load();
  const [a, b] = (opt('--days') || '1-365').split('-').map(Number);
  const only = opt('--only') ? new Set(opt('--only').split(',')) : null;
  const papersN = +(opt('--papers') || 15);
  const days = [];
  for (let n = a; n <= (b || a); n++) if (DAYS[n]) days.push(n);  // 课程按阶段生成，跳过还没生成的天
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, 'papers'), { recursive: true });
  fs.mkdirSync(path.join(OUT, 'answers'), { recursive: true });
  const key = {}, per = Math.ceil(days.length / papersN);
  let papers = 0, qs = 0;
  for (let p = 0; p * per < days.length; p++) {
    const chunk = days.slice(p * per, (p + 1) * per);
    let md = `# 考卷 p${String(p + 1).padStart(2, '0')}：第 ${chunk[0]}～${chunk.at(-1)} 天\n\n`;
    for (const n of chunk) {
      const d = PLAN.days[n - 1], L = DAYS[n];
      const qsHere = L.quiz.map((q, i) => [q, i]).filter(([, i]) => !only || only.has(`${n}:${i + 1}`));
      if (!qsHere.length) continue;
      md += `\n---\n\n## 第 ${n} 天：${d.title}（${d.theme}）\n\n### 讲解\n\n${text(VISUALS[n])}\n\n${text(L.theory)}\n\n`;
      if (L.code) md += `### 代码 ${L.code.file}\n\n\`\`\`\n${L.code.src}\n\`\`\`\n\n`;
      md += `### 题目\n\n`;
      for (const [q, i] of qsHere) {
        const order = perm(n, i, q.opts.length);
        key[`${n}:${i + 1}`] = { ans: LET[order.indexOf(q.ans)], order };
        md += `**第 ${n} 天 · 第 ${i + 1} 题**\n\n\`\`\`\n${q.code}\n\`\`\`\n\n${order.map((o, j) => `- ${LET[j]}. ${q.opts[o]}`).join('\n')}\n\n`;
        qs++;
      }
    }
    fs.writeFileSync(path.join(OUT, 'papers', `p${String(p + 1).padStart(2, '0')}.md`), md);
    papers++;
  }
  fs.writeFileSync(path.join(OUT, '..', 'fs365-exam-key.json'), JSON.stringify(key));
  console.log(`生成 ${papers} 份考卷，${qs} 道题 → ${OUT}/papers；答案在 ${path.join(OUT, '..', 'fs365-exam-key.json')}`);
}

function grade() {
  const { DAYS } = load();
  const key = JSON.parse(fs.readFileSync(path.join(OUT, '..', 'fs365-exam-key.json'), 'utf8'));
  const got = {}, unclear = [];
  for (const f of fs.readdirSync(path.join(OUT, 'answers')).filter(f => f.endsWith('.jsonl'))) {
    for (const line of fs.readFileSync(path.join(OUT, 'answers', f), 'utf8').split('\n')) {
      if (!line.trim()) continue;
      let a; try { a = JSON.parse(line); } catch { continue; }
      if (a.day && a.q) got[`${a.day}:${a.q}`] = a;
      else if (a.day && a.unclear) unclear.push(a);
    }
  }
  const ids = Object.keys(key);
  let right = 0, answered = 0, lesson = 0;
  const wrong = [], byWeek = {}, basis = { lesson: 0, outside: 0, guess: 0 };
  for (const id of ids) {
    const a = got[id], k = key[id], [n, qi] = id.split(':').map(Number), w = Math.ceil(n / 7);
    byWeek[w] = byWeek[w] || { n: 0, right: 0, lesson: 0 };
    byWeek[w].n++;
    if (!a) continue;
    answered++;
    const ok = String(a.choice || '').trim().toUpperCase().startsWith(k.ans);
    basis[a.basis] = (basis[a.basis] || 0) + 1;
    if (a.basis === 'lesson') { lesson++; byWeek[w].lesson++; }
    if (ok) { right++; byWeek[w].right++; }
    else {
      const q = DAYS[n].quiz[qi - 1];
      const chosen = k.order[LET.indexOf(String(a.choice || '').trim().toUpperCase()[0])];
      wrong.push({ id, code: q.code, opts: q.opts, ans: q.ans, chosen, basis: a.basis, quote: a.quote, unclear: a.unclear, explain: q.explain });
    }
    if (a.unclear) unclear.push({ day: n, q: qi, unclear: a.unclear });
  }
  const pct = (x, y) => (y ? Math.round(x / y * 1000) / 10 : 0);
  const weak = Object.entries(byWeek).map(([w, v]) => ({ w: +w, acc: pct(v.right, v.n), cover: pct(v.lesson, v.n), n: v.n })).sort((a, b) => a.acc - b.acc);
  const report = { total: ids.length, answered, accuracy: pct(right, answered), coverage: pct(lesson, answered), basis, weakWeeks: weak.slice(0, 8), wrong, unclear };
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
  console.log(`题目 ${ids.length}，作答 ${answered}，正确率 ${report.accuracy}%，讲解覆盖率 ${report.coverage}%（作答依据：${JSON.stringify(basis)}）`);
  console.log(`错题 ${wrong.length}，"看不懂"反馈 ${unclear.length} 条 → ${OUT}/report.json`);
  console.log('最弱的周：' + weak.slice(0, 6).map(x => `第${x.w}周 ${x.acc}%/覆盖${x.cover}%`).join('，'));
}

({ make, grade })[cmd]();
