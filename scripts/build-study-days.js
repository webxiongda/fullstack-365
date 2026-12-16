#!/usr/bin/env node
// 生成 study-days/Day001～Day365：每天一个自包含的学习文件夹。
//   node scripts/build-study-days.js                 生成 / 更新（不覆盖已写过的练习文件）
//   node scripts/build-study-days.js --check         只检查生成物是否和课程数据一致
//   node scripts/build-study-days.js --force-practice 连练习文件一起重置（会覆盖你写的代码，慎用）
//   node scripts/build-study-days.js --only 25       只生成第 25 天（调试用）
// 内容唯一来源是 web/data（plan.js / project.js / days/wXX.js），不在这里手写课程。
'use strict';

const fs = require('fs');
const path = require('path');
const { loadLessons, norm } = require('./lib/lessons');
const { htmlToMarkdown } = require('./lib/html2md');
const NANNY = require('../web/nanny');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'study-days');
const { PLAN, PROJECT, DAYS, loadErrors } = loadLessons();

const args = process.argv.slice(2);
const CHECK = args.includes('--check');
const FORCE_PRACTICE = args.includes('--force-practice');
const onlyIndex = args.indexOf('--only');
const ONLY = onlyIndex >= 0 ? Number(args[onlyIndex + 1]) : 0;

const pad = n => String(n).padStart(3, '0');
const dayDirName = n => `Day${pad(n)}`;
const dayDir = n => path.join(OUT, dayDirName(n));
const WEEKDAY = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function dateOf(n) {
  const start = new Date(`${PLAN.START}T00:00:00Z`);
  return new Date(start.getTime() + (n - 1) * 86400000);
}
function dateText(n, withWeekday = true) {
  const d = dateOf(n);
  const ymd = d.toISOString().slice(0, 10);
  return withWeekday ? `${ymd}（${WEEKDAY[d.getUTCDay()]}）` : ymd;
}
function shortDate(n) {
  const d = dateOf(n);
  return `${d.toISOString().slice(0, 10)} ${WEEKDAY[d.getUTCDay()]}`;
}

function phaseOf(week) {
  return PLAN.PHASES.find(p => week >= p.weeks[0] && week <= p.weeks[1]) || PLAN.PHASES[0];
}
function typeName(type) {
  return { learn: '课程日', project: '项目日', review: '复盘日' }[type] || type;
}
function langOf(file) {
  return file.endsWith('.py') ? 'python' : file.endsWith('.java') ? 'java' : file.endsWith('.mjs') || file.endsWith('.js') ? 'javascript' : '';
}
// 普通文本里的 < > 按字面显示（选择题里可能出现 <b> 这类选项）
const esc = s => String(s).replace(/</g, '&lt;').replace(/>/g, '&gt;');
function fence(code, lang = '') {
  const runs = (String(code).match(/`{3,}/g) || []).map(x => x.length);
  const f = '`'.repeat(Math.max(3, ...runs.map(n => n + 1)));
  return `${f}${lang}\n${String(code).replace(/\s+$/, '')}\n${f}`;
}
const problems = [];
function writeFile(file, content) {
  const body = content.endsWith('\n') ? content : content + '\n';
  if (CHECK) {
    const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
    if (old !== body) problems.push(`${path.relative(ROOT, file)}（${old === null ? '缺失' : '内容过期'}）`);
    return;
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  if (old !== body) fs.writeFileSync(file, body);
}

// 把代码按空行分段；过长的段再按顶层定义 / 编号注释切开，保证每段适合一次敲完
function splitCode(src, maxLines = 16) {
  const lines = String(src).replace(/\r/g, '').split('\n');
  const groups = [];
  let start = 0;
  for (let i = 0; i <= lines.length; i++) {
    if (i === lines.length || lines[i].trim() === '') {
      if (i > start) groups.push({ from: start + 1, to: i, lines: lines.slice(start, i) });
      start = i + 1;
    }
  }
  const chunks = [];
  for (const g of groups) {
    let from = g.from;
    let rest = g.lines;
    while (rest.length > maxLines) {
      let cut = -1;
      for (let i = 3; i < Math.min(rest.length - 1, maxLines + 8); i++) {
        if (/^(async\s+def |def |class |@|#\s*\d+[.、]|[A-Z][A-Z0-9_]*\s*=)/.test(rest[i])) { cut = i; break; }
      }
      if (cut < 0) cut = maxLines;
      chunks.push({ from, to: from + cut - 1, lines: rest.slice(0, cut) });
      rest = rest.slice(cut);
      from += cut;
    }
    if (rest.length) chunks.push({ from, to: from + rest.length - 1, lines: rest });
  }
  return chunks;
}

function codeMap(src) {
  const rows = [];
  const lines = String(src).replace(/\r/g, '').split('\n');
  lines.forEach((line, i) => {
    let label = '';
    let m;
    if ((m = line.match(/^\s*(?:async\s+)?def\s+(\w+)/))) label = `def ${m[1]}()`;
    else if ((m = line.match(/^\s*class\s+(\w+)/))) label = `class ${m[1]}`;
    else if ((m = line.match(/^(?:export\s+)?(?:const|function|class)\s+(\w+)/))) label = m[0].replace(/\s+/g, ' ');
    else if ((m = line.match(/^#\s*(\d+)[.、]/))) label = m[0].trim();
    if (label) rows.push({ line: i + 1, label: label.slice(0, 70) });
  });
  return rows.slice(0, 14);
}

function renderQuiz(L) {
  const out = [];
  L.quiz.forEach((q, i) => {
    out.push(`### ${i + 1}. ${String(q.code).includes('\n') ? '看代码，猜输出' : '先作答'}`);
    out.push('');
    out.push(String(q.code).includes('\n') ? fence(q.code, 'python') : esc(q.code));
    out.push('');
    q.opts.forEach((opt, k) => out.push(`- ${String.fromCharCode(65 + k)}. ${esc(opt)}`));
    out.push('');
    const ans = String.fromCharCode(65 + q.ans);
    out.push(`<details><summary>答案与解析</summary>`);
    out.push('');
    out.push(`**正确答案：${ans}**。${esc(q.explain)}`);
    out.push('');
    out.push(`</details>`);
    out.push('');
  });
  return out.join('\n').trim();
}

function renderRecall(L) {
  return L.recall.map(([q, a], i) =>
    `<details><summary>${i + 1}. ${esc(q)}</summary>\n\n${esc(a)}\n\n</details>`).join('\n\n');
}

function practiceHeader(n, L, d, c) {
  const cm = c.file.endsWith('.py') ? '#' : '//';
  const runtime = c.verified ? '' : `，这段代码需要 ${c.env}，check 只运行不比对`;
  const deps = c.deps && c.deps.length ? c.deps.join(' ') : '只用标准库';
  const out = [
    `第 ${n} 天 · ${dateText(n)}`,
    `${d.title}（第 ${d.week} 周 · ${d.theme}）`,
    '',
    `目标：${L.goal}`,
    '',
    '怎么练：',
    '1. 先读同目录 README.md 的「核心讲解」和「分段参考」',
    `2. 照着 example${path.extname(c.file)} 一段一段敲到本文件，不要复制粘贴`,
    `3. 每敲完一段保存，运行：node study-days/day.js ${n} check`,
    '4. 通过后合上 example，闭卷再写一遍；卡住再看 README 或问 AI 教练',
    '',
    `需要的库：${deps}${runtime}`,
    `参考代码：example${path.extname(c.file)}（${c.src.split('\n').length} 行，预计 ${Math.max(10, Math.round(c.src.split('\n').length * 0.5))} 分钟）`,
    '',
    '↓↓↓ 从这里开始一行一行敲 ↓↓↓',
    '',
    '',
  ];
  return out.map(l => (l ? `${cm} ${l}` : cm)).join('\n');
}

function renderCodeSection(n, L, d, c) {
  const ext = path.extname(c.file);
  const chunks = splitCode(c.src);
  const map = codeMap(c.src);
  const runCmd = c.deps && c.deps.length
    ? `uv run --no-project --python 3.12 ${c.deps.map(x => `--with ${x}`).join(' ')} python ${c.file}`
    : c.file.endsWith('.py') ? `python ${c.file}` : c.file.endsWith('.java') ? `java ${c.file}` : `node ${c.file}`;
  const out = [];
  out.push('## 代码：一行一行敲');
  out.push('');
  out.push('这个文件夹里的四个文件各管一件事：');
  out.push('');
  out.push('| 文件 | 作用 |');
  out.push('| --- | --- |');
  out.push(`| \`README.md\` | 讲解、分段参考、自测、任务（就是本页） |`);
  out.push(`| \`example${ext}\` | 完整参考代码，运行输出就是课程真实输出 |`);
  out.push(`| \`${c.file}\` | **你的练习文件**，从空行开始自己敲 |`);
  out.push('| `expected.txt` | 期望输出，check 时逐行比对 |');
  out.push('');
  out.push('```bash');
  out.push(`node study-days/day.js ${n}` + '        # 打开这一天');
  out.push(`node study-days/day.js ${n} check` + '  # 运行你的代码并和 expected.txt 比对');
  out.push('```');
  out.push('');
  if (!c.verified) out.push(`> 注意：这一天需要 ${c.env}，check 只运行不比对输出。\n`);
  out.push(`需要第三方库时，check 会自动按固定版本运行。手动运行等价命令：\n`);
  out.push('```bash');
  out.push(runCmd);
  out.push('```');
  out.push('');
  if (map.length) {
    out.push('### 代码地图（先知道每一段在干什么）');
    out.push('');
    out.push('| 行 | 内容 |');
    out.push('| --- | --- |');
    for (const r of map) out.push(`| ${r.line} | \`${r.label.replace(/\|/g, '\\|')}\` |`);
    out.push('');
  }
  out.push(`### 分段参考（共 ${chunks.length} 段，建议每段敲完保存一次）`);
  out.push('');
  chunks.forEach((ch, i) => {
    out.push(`#### 第 ${i + 1} 段 · 原文件${ch.from === ch.to ? `第 ${ch.from} 行` : `第 ${ch.from}～${ch.to} 行`}`);
    out.push('');
    out.push(fence(ch.lines.join('\n'), langOf(c.file)));
    out.push('');
  });
  out.push('### 参考输出（你的程序最后应该打印出这些）');
  out.push('');
  out.push(fence(norm(c.checkOutput || c.output || ''), 'text'));
  out.push('');
  return out.join('\n');
}

function renderMilestone(week) {
  const m = PROJECT.M[week - 1];
  if (!m) return '';
  const out = [];
  out.push(`## 本周项目里程碑 M${week}`);
  out.push('');
  out.push(`**${m.t}** ｜ 技术栈：${m.s}`);
  out.push('');
  out.push(m.g);
  out.push('');
  out.push('验收标准：');
  out.push('');
  m.a.forEach(x => out.push(`- [ ] ${x}`));
  out.push('');
  out.push(`**面试讲法**：${m.i}`);
  out.push('');
  return out.join('\n');
}

function renderReadme(n, L, d) {
  const c = L.code;
  const ph = phaseOf(d.week);
  const prev = n > 1 ? `[← Day${pad(n - 1)}](../Day${pad(n - 1)}/README.md)` : '[← 总目录](../INDEX.md)';
  const next = n < 365 ? `[Day${pad(n + 1)} →](../Day${pad(n + 1)}/README.md)` : '[回到总目录 →](../INDEX.md)';
  const out = [];

  out.push(`# Day ${pad(n)} · ${d.title}`);
  out.push('');
  out.push(`> 第 ${d.week} 周 · ${d.theme} ｜ 阶段 ${ph.id} · ${ph.name}`);
  out.push(`> 日期：${dateText(n)} ｜ 类型：${typeName(d.type)}`);
  out.push('');
  out.push('## 先说结论');
  out.push('');
  out.push(`**今天学完你要能做到**：${esc(L.goal)}`);
  out.push('');
  out.push(`**为什么值得学**：${esc(L.why)}`);
  out.push('');
  out.push(NANNY.markdown(d, L, d.type === 'project' ? PROJECT.M[d.week - 1] : null));
  out.push('## 30 秒判断：今天要不要细读');
  out.push('');
  out.push(`先不看答案，试着回答下面 ${L.recall.length} 个问题：`);
  out.push('');
  L.recall.forEach(([q], i) => out.push(`${i + 1}. ${q}`));
  out.push('');
  out.push('都能说清 → ' + (c ? '直接跳到「代码」和「自测题」，用输出验证' : '直接跳到「自测题」和「动手任务」，用闭卷作答验证') + '；说不清 → 按顺序读「核心讲解」。');
  out.push('');

  out.push('## 核心讲解');
  out.push('');
  out.push(htmlToMarkdown(L.theory));
  out.push('');

  if (c) {
    out.push(renderCodeSection(n, L, d, c));
  } else {
    out.push('## 今天没有新代码');
    out.push('');
    out.push('这一天以闭卷复盘 / 面试表达为主，不新增代码练习。把「自测题」和「动手任务」当作今天的代码量：手写答案、画图、写复盘文档，都算动手。');
    out.push('');
  }

  if (d.type === 'project') out.push(renderMilestone(d.week));

  out.push('## 自测题（先作答，再点开答案）');
  out.push('');
  out.push(renderQuiz(L));
  out.push('');

  out.push('## 回忆卡（面试标准答案的浓缩）');
  out.push('');
  out.push(renderRecall(L));
  out.push('');

  out.push('## 动手任务');
  out.push('');
  out.push(htmlToMarkdown(L.task));
  out.push('');

  out.push('## 给 AI 教练的提示词（复制到 Kiro / ChatGPT / DeepSeek）');
  out.push('');
  out.push('```text');
  out.push(L.ai.trim());
  out.push('```');
  out.push('');

  out.push('## 完成标准（今天算学会的证据）');
  out.push('');
  out.push(`- [ ] ${L.recall.length} 张回忆卡能不看资料说清楚`);
  if (c) out.push(`- [ ] \`node study-days/day.js ${n} check\` 通过，输出和 \`expected.txt\` 一致`);
  out.push('- [ ] 自测题正确率 ≥ 80%，错题写进 `mistakes.md`');
  out.push('- [ ] 动手任务有交付物（代码 / 文档 / 图 / 录音）');
  out.push('- [ ] 能用自己的话向一个前端同事解释今天的内容');
  out.push('');
  out.push('---');
  out.push('');
  out.push(`${prev} ｜ [总目录](../INDEX.md) ｜ ${next}`);
  out.push('');
  return out.join('\n');
}

function renderIndex() {
  const out = [];
  out.push('# 365 天总目录');
  out.push('');
  out.push('> 每天一个文件夹，点进去就是当天的讲解、例子、练习文件和期望输出。');
  out.push('> 勾选框可以当作本地进度表；网页端的进度仍然在网站里。');
  out.push('');
  out.push('## 阶段总览');
  out.push('');
  out.push('| 阶段 | 周 | 天数 | 有代码 | 目标 |');
  out.push('| --- | --- | --- | --- | --- |');
  for (const ph of PLAN.PHASES) {
    const ns = PLAN.days.filter(x => x.week >= ph.weeks[0] && x.week <= ph.weeks[1]).map(x => x.n);
    const codeDays = ns.filter(x => DAYS[x] && DAYS[x].code).length;
    out.push(`| ${ph.id} ${ph.name} | ${ph.weeks[0]}–${ph.weeks[1]} | ${ns.length} | ${codeDays} | ${ph.goal} |`);
  }
  const extraDays = PLAN.days.filter(x => x.week > 52);
  if (extraDays.length) {
    const codeDays = extraDays.filter(x => DAYS[x.n] && DAYS[x.n].code).length;
    out.push(`| 年度总结 | 第 53 周 | ${extraDays.length} | ${codeDays} | 复盘全年、写一页纸总结和下一年计划 |`);
  }
  out.push('');
  for (const ph of PLAN.PHASES) {
    out.push(`## ${ph.id} · ${ph.name}（第 ${ph.weeks[0]}–${ph.weeks[1]} 周）`);
    out.push('');
    for (let w = ph.weeks[0]; w <= ph.weeks[1]; w++) {
      const wd = PLAN.WEEKS[w - 1];
      if (!wd) continue;
      const days = PLAN.days.filter(x => x.week === w);
      out.push(`### 第 ${w} 周 · ${wd[0]}（Day${pad(days[0].n)}–Day${pad(days[days.length - 1].n)}）`);
      out.push('');
      for (const d of days) {
        const L = DAYS[d.n];
        const mark = d.type === 'learn' ? '课' : d.type === 'project' ? '项目' : '复盘';
        const code = L && L.code ? `｜代码 ${L.code.file}` : '｜无代码';
        out.push(`- [ ] [Day${pad(d.n)} · ${shortDate(d.n)} · ${d.title}](Day${pad(d.n)}/README.md) \`${mark}\`${code}`);
      }
      out.push('');
    }
  }
  for (const d of extraDays) {
    const L = DAYS[d.n];
    const mark = d.type === 'learn' ? '课' : d.type === 'project' ? '项目' : '复盘';
    const code = L && L.code ? `｜代码 ${L.code.file}` : '｜无代码';
    out.push(`### 第 53 周 · ${d.theme}`);
    out.push('');
    out.push(`- [ ] [Day${pad(d.n)} · ${shortDate(d.n)} · ${d.title}](Day${pad(d.n)}/README.md) \`${mark}\`${code}`);
    out.push('');
  }
  out.push('---');
  out.push('');
  out.push('生成命令：`node scripts/build-study-days.js`。内容来自 `web/data/`，不要直接改这里的讲解；课程更新后重新生成即可。');
  out.push('');
  return out.join('\n');
}

function renderTopReadme() {
  const codeDays = Object.values(DAYS).filter(x => x.code).length;
  const out = [];
  out.push('# 365 天本地学习文件夹');
  out.push('');
  out.push(`把网站上的 365 天课程拆成 **每天一个自包含文件夹**：讲解、完整例子、空白练习文件、期望输出都在里面。${codeDays} 天有可运行代码；其余 ${365 - codeDays} 天是闭卷复盘 / 非技术内容（项目日的代码也算在代码天里）。`);
  out.push('');
  out.push('每个 Day 的 README 顶部都有 **🧑‍🍼 保姆级带学**：开始前检查、手把手步骤、复制即用命令、常见报错、完成标准，照着做就行。');
  out.push('');
  out.push('## 四个命令就够');
  out.push('');
  out.push('```bash');
  out.push('node study-days/day.js 1        # 打开 Day001：README + 练习文件');
  out.push('node study-days/day.js 1 check  # 跑你敲的代码，和 expected.txt 逐行比对');
  out.push('node study-days/day.js 1 done   # 无代码的复盘日 / 项目日，做完手动标记完成');
  out.push('node study-days/day.js next     # 打开下一个还没完成的日子');
  out.push('```');
  out.push('');
  out.push('其他命令：`node study-days/day.js status` 看进度；`node study-days/day.js 25 answer` 在终端看参考代码。');
  out.push('');
  out.push('## 每个文件夹长什么样');
  out.push('');
  out.push('```text');
  out.push('Day001/');
  out.push('├── README.md          # 今天的讲解 + 分段参考 + 自测 + 任务');
  out.push('├── example.java       # 完整参考代码（能直接跑）');
  out.push('├── Hello.java         # 你的练习文件，从空行开始自己敲');
  out.push('└── expected.txt       # 期望输出，check 用它逐行比对');
  out.push('```');
  out.push('');
  out.push('没有代码的天（复盘日 / 非技术日）只有 `README.md`，里面是闭卷题、复盘模板和动手任务。');
  out.push('');
  out.push('## 每天怎么用（推荐 60～90 分钟）');
  out.push('');
  out.push('| 时间 | 做什么 | 为什么 |');
  out.push('| --- | --- | --- |');
  out.push('| 5 分钟 | 看 README「30 秒判断」的回忆卡问题 | 先测会不会，避免无效通读 |');
  out.push('| 20 分钟 | 读「核心讲解」，不懂的标记 | 建立概念地图 |');
  out.push('| 25 分钟 | 照着「分段参考」在练习文件里一行一行敲 | 手比眼快，敲过才会 |');
  out.push('| 10 分钟 | `check` 通过 → 做自测题 → 写错题 | 用输出和答题验证，不靠感觉 |');
  out.push('| 10 分钟 | 合上例子，闭卷重写关键段 | 这一步才真正记住 |');
  out.push('');
  out.push('**不要复制粘贴。** 复制会让「看懂了」的错觉一直留到面试。敲错、报错、改对，才是今天真正的学习量。');
  out.push('');
  out.push('## 快速掌握的四条规则');
  out.push('');
  out.push('1. **先猜后看**：每段代码先猜它输出什么，再运行。');
  out.push('2. **一段一跑**：不要 80 行全敲完才运行，报错会找不到位置。');
  out.push('3. **通过后闭卷**：`check` 只是及格线，合上 `example` 重写一遍才是掌握。');
  out.push('4. **错题当天记**：答错的概念写进根目录 `mistakes.md`，第二天先复习。');
  out.push('');
  out.push('## 和网站怎么配合');
  out.push('');
  out.push('| 场景 | 用哪边 |');
  out.push('| --- | --- |');
  out.push('| 看大图、动画、猜输出题、记进度 | 网站 `npm run dev` 或线上站 |');
  out.push('| 一行一行敲代码、对真实输出 | 这里的 Day 文件夹 |');
  out.push('| 闭卷考、模拟面试 | 网站「面试」「复习」页 + 这里 README 的自测 |');
  out.push('');
  out.push('## 总目录');
  out.push('');
  out.push('365 天按阶段和周排好的清单在 [INDEX.md](INDEX.md)。');
  out.push('');
  out.push('## 生成与校验');
  out.push('');
  out.push('```bash');
  out.push('node scripts/build-study-days.js            # 课程更新后重新生成');
  out.push('node scripts/build-study-days.js --check    # 检查生成物是否过期');
  out.push('node --test tests/study-days.test.js        # 结构 + CLI 自测');
  out.push('```');
  out.push('');
  out.push('> 生成器不会覆盖已经写过的练习文件；只有加 `--force-practice` 才会重置，慎用。');
  out.push('');
  return out.join('\n');
}

function main() {
  if (loadErrors.length) {
    console.error('课程数据加载失败：\n' + loadErrors.join('\n'));
    process.exit(1);
  }
  const days = ONLY ? [ONLY] : PLAN.days.map(d => d.n);
  for (const n of days) {
    if (!(n >= 1 && n <= 365)) { console.error(`天数越界：${n}`); process.exit(1); }
    const d = PLAN.days[n - 1];
    const L = DAYS[n];
    if (!L) { console.error(`第 ${n} 天没有课程数据`); process.exit(1); }
    const dir = dayDir(n);
    if (!CHECK && FORCE_PRACTICE) fs.rmSync(dir, { recursive: true, force: true });
    if (!CHECK) fs.mkdirSync(dir, { recursive: true });
    if (L.code) {
      const ext = path.extname(L.code.file);
      writeFile(path.join(dir, `example${ext}`), L.code.src);
      writeFile(path.join(dir, 'expected.txt'), norm(L.code.checkOutput || L.code.output || ''));
      const practice = path.join(dir, L.code.file);
      if (CHECK) {
        if (!fs.existsSync(practice)) problems.push(`${path.relative(ROOT, practice)}（缺失）`);
      } else if (FORCE_PRACTICE || !fs.existsSync(practice)) {
        fs.writeFileSync(practice, practiceHeader(n, L, d, L.code) + '\n');
      }
    }
    writeFile(path.join(dir, 'README.md'), renderReadme(n, L, d));
  }
  writeFile(path.join(OUT, 'INDEX.md'), renderIndex());
  writeFile(path.join(OUT, 'README.md'), renderTopReadme());
  if (CHECK) {
    if (problems.length) {
      console.log(`有 ${problems.length} 个文件需要重新生成：`);
      for (const p of problems.slice(0, 30)) console.log(`- ${p}`);
      if (problems.length > 30) console.log(`- ……还有 ${problems.length - 30} 个`);
      console.log('运行 node scripts/build-study-days.js 重新生成（不会覆盖练习文件）。');
      process.exit(1);
    }
    console.log('study-days 生成物和课程数据一致。');
    return;
  }
  console.log(`已生成 ${days.length} 天：${path.relative(ROOT, OUT)}/`);
}

main();
