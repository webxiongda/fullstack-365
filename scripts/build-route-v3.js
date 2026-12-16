#!/usr/bin/env node
// 从两套已验证语料 + 新写的 21 天，生成 v3 路线：
//   node scripts/build-route-v3.js
// 源语料：git tag v1-java-route（Java 全栈）、git tag v2-agent-route（Python / LLM / Agent）。
// 生成：web/data/plan.js、project.js、days/w02.js～w52.js。
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');
const { START, PHASES, WEEKS, MILESTONES } = require('./route-v3');
const { sections } = require('../web/flow');
const { runCode } = require('./lib/lessons');
const NEW_DAYS = {
  ...require('./route-v3-new-days'),
  ...require('./route-v3-q2-weeks-a'),
  ...require('./route-v3-q2-weeks-b'),
  ...require('./route-v3-q2-weeks-c'),
  ...require('./route-v3-q2-weeks-d'),
};

const ROOT = path.join(__dirname, '..');
const DATA = path.join(ROOT, 'web', 'data');
const DAYS = path.join(DATA, 'days');
const CORPUS = { v1: 'v1-java-route', v2: 'v2-agent-route' };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function gitShow(ref, file) {
  return execFileSync('git', ['show', `${ref}:${file}`], { encoding: 'utf8', maxBuffer: 30 * 1024 * 1024 });
}

function loadCorpus(ref) {
  const days = {}, visuals = {};
  const files = ['days.js'];
  for (let w = 2; w <= 52; w += 2) files.push(`days/w${String(w).padStart(2, '0')}.js`);
  for (const file of files) {
    let src;
    try { src = gitShow(ref, `web/data/${file}`); } catch { continue; }
    const sandbox = { window: { DAYS: {}, VISUALS: {} } };
    vm.runInNewContext(src, sandbox);
    Object.assign(days, sandbox.window.DAYS);
    Object.assign(visuals, sandbox.window.VISUALS);
  }
  // v1 的第 1～10 天大图放在 visuals.js，不在 days.js 里
  try {
    const src = gitShow(ref, 'web/data/visuals.js');
    const sandbox = { window: { VISUALS: {} } };
    vm.runInNewContext(src, sandbox);
    for (const [k, v] of Object.entries(sandbox.window.VISUALS)) if (/^\d+$/.test(k) && !visuals[k]) visuals[k] = v;
  } catch {}
  return { days, visuals };
}

const SOURCE = { v1: loadCorpus(CORPUS.v1), v2: loadCorpus(CORPUS.v2) };

const srcInfo = week => Array.isArray(week.src[1])
  ? { corpus: week.src[0], list: week.src[1] }
  : { corpus: week.src[0], list: week.src };

// 源天数 -> 新天数；源周 -> 新周
const MAPS = {
  v1: { day: {}, week: {} },
  v2: { day: {}, week: {} },
};
WEEKS.forEach((week, wi) => {
  const newWeek = wi + 1;
  const { corpus, list } = srcInfo(week);
  list.forEach((srcDay, di) => {
    if (srcDay == null || !corpus) return;
    const oldWeek = Math.ceil(srcDay / 7);
    const map = MAPS[corpus];
    map.day[srcDay] = map.day[srcDay] || (wi * 7 + di + 1);
    if (!map.week[oldWeek]) map.week[oldWeek] = newWeek;
    if (!map.day[oldWeek * 7 - 1]) map.day[oldWeek * 7 - 1] = newWeek * 7 - 1;
    if (!map.day[oldWeek * 7]) map.day[oldWeek * 7] = newWeek * 7;
  });
});

// 被新 Java 课替换掉的 v2 源天数仍保留映射，保证后文“第 N 天 / 第 N 周”引用指向新位置
const V2_REPLACED = {
  64: 120, 65: 121, 66: 122, 67: 123, 68: 124,
  71: 127, 72: 128, 73: 129, 74: 130, 75: 131,
  78: 134, 79: 135, 80: 136, 81: 137, 82: 138,
  85: 141, 86: 142, 87: 143, 88: 144, 89: 145,
  92: 148, 93: 149, 94: 150, 95: 151, 96: 152,
  99: 155, 100: 156, 101: 157, 102: 158,
  106: 176, 107: 177, 108: 178, 109: 179, 110: 180,
};
for (const [srcDay, newDay] of Object.entries(V2_REPLACED)) {
  MAPS.v2.day[srcDay] = MAPS.v2.day[srcDay] || +newDay;
  const oldWeek = Math.ceil(+srcDay / 7);
  MAPS.v2.week[oldWeek] = MAPS.v2.week[oldWeek] || Math.ceil(+newDay / 7);
}

function transform(text, corpus, srcDay) {
  if (typeof text !== 'string') return text;
  const map = MAPS[corpus];
  return text
    .replace(/第\s*(\d{1,3})\s*天/g, (m, n) => (map.day[n] ? `第 ${map.day[n]} 天` : m))
    .replace(/第\s*(\d{1,2})\s*周/g, (m, n) => (map.week[n] ? `第 ${map.week[n]} 周` : m))
    .replace(/M(\d{1,2})/g, (m, n) => (map.week[n] ? `M${map.week[n]}` : m))
    .replace(/AI 知识库问答平台/g, 'YokeAgent')
    .replace(/知识库问答平台/g, 'YokeAgent')
    .replace(/AI 知识库/g, 'YokeAgent')
    .replace(/YokeAgent 知识库/g, 'YokeAgent')
    .replace(/Next\.js/g, 'React / Taro')
    .replace(/TS 版/g, '前端版')
    .replace(/AI Agent 开发工程师 \/ AI Agent 平台研发工程师/g, '资深全栈 / AI 应用研发工程师')
    .replace(/AI Agent 开发 \/ 平台研发岗/g, '资深全栈 / AI 应用研发岗')
    .replace(/AI Agent 开发岗/g, '资深全栈 / AI 应用研发岗')
    .replace(/AI 应用全栈岗/g, 'AI 应用研发岗')
    .replace(/AI Agent 平台研发/g, 'AI 应用研发')
    .replace(/AI Agent 开发/g, 'AI 应用研发')
    .replace(/小米、金山办公、金山云、东风汽车/g, '腾讯、阿里、字节等大厂')
    .replace(/小米 \/ 金山办公 \/ 金山云/g, '腾讯 / 阿里 / 字节')
    .replace(/武汉 AI 创业公司/g, '头部 AI 公司')
    .replace(/武汉/g, '大厂')
    .replace(/30[–-]40K/g, '大厂资深岗');
}

function contextualize(text, week) {
  if (typeof text !== 'string') return text;
  let s = text
    .replace(/7 年以上前端/g, '8 年以上前端')
    .replace(/7 年前端/g, '8 年前端')
    .replace(/7 年经验/g, '8 年经验')
    .replace(/武汉 AI Agent 岗位/g, '大厂 AI 应用岗位')
    .replace(/武汉 Agent/g, '大厂 AI 应用')
    .replace(/武汉/g, '大厂')
    .replace(/30[–-]40K/g, '大厂资深岗');
  // Q1 讲公司业务，不提后面的个人项目；Q4 履历统一成三场战役和新目标岗位
  if (week <= 13) s = s.replace(/YokeAgent(?: 知识库)?/g, '140 万用户业务');
  else if (week >= 40) s = s
    .replace(/7 年以上前端/g, '8 年以上前端')
    .replace(/7 年前端/g, '8 年前端')
    .replace(/7 年经验/g, '8 年经验')
    .replace(/AI 知识库/g, 'YokeAgent')
    .replace(/Next\.js/g, 'React / Taro');
  return s;
}

function transformLesson(lesson, corpus, srcDay, week) {
  const out = { ...lesson };
  for (const k of ['goal', 'why', 'theory', 'task', 'ai']) out[k] = contextualize(transform(out[k], corpus, srcDay), week);
  out.recall = (lesson.recall || []).map(([q, a]) => [contextualize(transform(q, corpus, srcDay), week), contextualize(transform(a, corpus, srcDay), week)]);
  // 有些老课程只有一个大段，知识流程图拆不出来；补一个“核心讲解”小节，保证每天至少两级。
  if (sections(out.theory).length < 2) {
    const i = out.theory.indexOf('</table>');
    out.theory = i >= 0
      ? out.theory.slice(0, i + 8) + '<h4>核心讲解</h4>' + out.theory.slice(i + 8)
      : '<h4>核心讲解</h4>' + out.theory;
  }
  return out;
}

function transformVisual(html, corpus, srcDay, week) {
  return contextualize(transform(html, corpus, srcDay), week);
}

function uniqueRecall(courseDays) {
  const seen = new Set(), out = [];
  for (const d of courseDays) for (const [q, a] of d.recall || []) {
    if (seen.has(q)) continue;
    seen.add(q);
    out.push([q, a]);
  }
  return out;
}

function projectDay(week) {
  const m = MILESTONES[week - 1];
  const n = (week - 1) * 7 + 6;
  const stage = PHASES.find(p => week >= p.weeks[0] && week <= p.weeks[1]);
  const steps = [
    `明确验收：${m.a.join('；')}`,
    `画数据流 / 调用链：技术栈是 ${m.s}`,
    `做出最小可运行版本：${m.g}`,
    '补测试：正常、异常、边界、并发 / 幂等',
    '记录指标：耗时、成功率、成本或业务数据，写进 README 和项目页',
    '复盘：哪里返工、下周怎么改、面试怎么讲',
  ];
  const theory = `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>项目日 M${week}</td><td>${esc(m.t)}</td></tr>
<tr><td>所属阶段</td><td>${esc(stage.name)}</td></tr>
<tr><td>技术栈</td><td>${esc(m.s)}</td></tr>
<tr><td>交付物</td><td>${esc(m.g)}</td></tr>
<tr><td>验收标准</td><td>${m.a.length} 条，全部勾上才算完成</td></tr>
</table>
<p><b>结论</b>：项目日不是“再学一节课”，而是把这一周的知识变成一个<b>能演示、能验收、能讲</b>的交付物。先明确验收，再动手；做完记数据。</p>
<h4>分步指南</h4>
<ol>${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
<h4>验收标准</h4>
<table><tr><th>#</th><th>标准</th></tr>${m.a.map((a, i) => `<tr><td>${i + 1}</td><td>${esc(a)}</td></tr>`).join('')}</table>
<h4>关键坑</h4>
<p>${esc(m.i)}</p>
<p><b>面试这样答：</b>${esc(m.i)}</p>`;
  const quiz = [
    { code: `本里程碑 M${week} 的交付物是？`, opts: [m.g, '只写一份周报，不需要可运行代码', '只改前端样式，不动数据层'], ans: 0, explain: `M${week} 要求交付：${m.g}` },
    { code: `本里程碑的验收标准不包括？`, opts: ['能通过演示 / 测试证明', m.a[0], '代码行数必须超过 2000 行'], ans: 2, explain: '验收看可验证的结果，不看代码行数。' },
    { code: '项目日结束时最应该留下什么？', opts: ['可复现的代码 / 测试 / 指标 + 一页复盘', '只有口头说明', '只截图不发仓库'], ans: 0, explain: '项目日要留下可复现的证据：代码、测试、指标和复盘。' },
  ];
  return {
    goal: `项目日 M${week}：${m.t}，完成「${m.g}」并通过验收`,
    why: `把第 ${week} 周的知识落到一个可演示的交付物上；面试时这条里程碑就是你的项目证据`,
    theory,
    quiz,
    recall: [[`M${week} 的交付物`, m.g], [`M${week} 的验收标准`, m.a.join('；')]],
    task: `<ol>${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol><p>完成后去「项目」页提交仓库链接，勾选 M${week} 的验收标准。</p>`,
    ai: `你是资深 Java / AI 应用面试官。今天是项目日 M${week}「${m.t}」，交付物是「${m.g}」，验收标准是：${m.a.join('；')}。请对我的交付物做 Code Review / 项目追问：一次只问一个问题，先问验收证据，再追问架构取舍、失败场景和 10 倍流量。不要直接给代码。`,
    visual: `
<div class="tldr"><div class="tag">项目日 M${week}</div><div class="say">${esc(m.t)}：<b>${esc(m.g)}</b></div></div>
<div class="meta"><div class="emo">🏗</div><div class="txt">像装修的一个节点：这周把水电（数据）、墙面（接口）、验收（测试）做完，监理按清单逐项打勾，不合格就返工。</div></div>
<h4 class="vt">交付物</h4>
<div class="steps">
  <div class="st"><b>1</b><span>${esc(m.g)}</span></div>
  <div class="st"><b>2</b><span>${esc(m.s)}</span></div>
  <div class="st ok"><b>3</b><span>${esc(m.a[0])}</span></div>
</div>
<h4 class="vt">验收标准</h4>
<div class="traps">
  ${m.a.slice(0, 4).map((a, i) => `<div class="trap ${i === 0 ? 'ok' : ''}"><code>${i + 1}</code><b>${esc(a)}</b><span>逐项打勾</span></div>`).join('')}
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>本周交付</td><td>Milestone</td><td>迭代目标</td></tr>
  <tr><td>怎么算完成</td><td>验收标准</td><td>测试断言</td></tr>
  <tr><td>能演示</td><td>Demo</td><td>预览环境</td></tr>
</table>`,
  };
}

function reviewDay(week, courseDays) {
  const theme = WEEKS[week - 1].theme;
  const topics = WEEKS[week - 1].topics;
  const quiz = courseDays.map((d, i) => d.quiz[i % d.quiz.length]).filter(Boolean).slice(0, 5);
  while (quiz.length < 5) quiz.push({ code: `第 ${week} 周最重要的三个概念是什么？`, opts: ['能用自己的话讲清并举例', '只会背名词', '只看过标题'], ans: 0, explain: '复盘要求能讲清、能举例。' });
  const recalls = uniqueRecall(courseDays).slice(0, 4);
  const theory = `
<p><b>今天不学新知识</b>，把第 ${week} 周「${esc(theme)}」闭卷过一遍。判断标准只有一个：能不能不看资料，把下面 5 个主题讲给一个前端同事听。</p>
<h4>本周知识地图</h4>
<ol>${topics.map(t => `<li>${esc(t)}</li>`).join('')}</ol>
<h4>闭卷三问（先作答，再看回忆卡）</h4>
<ol>${recalls.slice(0, 3).map(([q]) => `<li>${esc(q)}</li>`).join('')}</ol>
<h4>复盘流程（2 小时）</h4>
<ol>
<li>30 分钟：闭卷做下面的 5 道题，不查资料。</li>
<li>30 分钟：把错题和没讲清的概念写成 3 条「下周要补」。</li>
<li>30 分钟：更新项目页 / 简历：这周新增了什么证据、什么数据。</li>
<li>30 分钟：做一轮 AI 模拟面试，重点讲这周的项目和取舍。</li>
</ol>
<h4>下周预习</h4>
<p>下周主题是「${esc(WEEKS[week] ? WEEKS[week].theme : '年度总结')}」。先花 10 分钟看标题，写下 3 个你猜会讲的问题，带着问题上课。</p>
<p><b>面试这样答：</b>我能把「${esc(theme)}」讲成一条线：为什么需要、怎么做、失败了怎么办、在 140 万用户业务里怎么取舍。每个点都有一个项目或数据作为证据。</p>`;
  return {
    goal: `闭卷复盘第 ${week} 周「${theme}」，能讲清 5 个主题并说出本周项目证据`,
    why: '不复盘就会“学过但讲不出”；面试考的是提取和表达，不是重读',
    theory,
    quiz,
    recall: recalls.length >= 2 ? recalls : [['本周主题', theme], ['本周项目证据', MILESTONES[week - 1].g]],
    task: `<ol><li>闭卷做 5 道题，错题写进 mistakes.md。</li><li>写 300 字周复盘：学会了什么、哪里卡住、下周怎么改。</li><li>更新项目页 M${week} 的证据；做一轮模拟面试。</li></ol>`,
    ai: `你是资深技术面试官。今天复盘第 ${week} 周「${theme}」，范围是：${topics.join('；')}。请一次只问一个问题，先问概念，再追项目里的落地和失败场景。我答完你再指出漏洞，不要直接给答案。`,
    visual: `
<div class="tldr"><div class="tag">复盘第 ${week} 周</div><div class="say">能<b>不看资料讲清</b>这 5 个主题，才算真的会</div></div>
<div class="meta"><div class="emo">🧭</div><div class="txt">像出门前不看地图先画一遍路线：画得出来的是真记住了，画不出来的地方就是今天要补的。</div></div>
<h4 class="vt">本周的一条主线</h4>
<div class="pipe">
  ${topics.map((t, i) => `<div class="pn"><div class="ring" style="--c:${['#6c8cff', '#b18cff', '#f5b94a', '#3ecf8e', '#ff7eb6'][i]}">${i + 1}</div><b>${esc(t.slice(0, 10))}</b><span>第 ${(week - 1) * 7 + i + 1} 天</span></div>${i < 4 ? '<div class="pa"></div>' : ''}`).join('')}
</div>
<div class="duo">
  <div class="side a"><h4>✅ 会了</h4><div class="sr">能用自己的话讲</div><div class="sr">能举项目例子</div><div class="sr">能回答失败场景</div><div class="sr ok">有数据 / 代码证据</div></div>
  <div class="side b"><h4>❌ 没会</h4><div class="sr">只会背名词</div><div class="sr">换个问法就卡</div><div class="sr">说不出取舍</div><div class="sr bad">没有项目证据</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>合上书自己写</td><td>检索练习</td><td>手写代码</td></tr>
  <tr><td>隔几天再复习</td><td>间隔重复</td><td>复习卡</td></tr>
  <tr><td>讲给别人听</td><td>费曼输出</td><td>技术分享</td></tr>
</table>`,
  };
}

function annualDay() {
  const course = [351, 352, 353, 354, 355].map(n => generated[n]);
  const base = reviewDay(52, course);
  return {
    ...base,
    goal: '完成年度复盘：三场战役、量化数据、能力短板和下一年路线',
    why: '一年后要能拿着一页纸讲清“我从纯前端变成了什么”，而不是只列课程',
    theory: base.theory + `<h4>年度复盘模板</h4><ol>
<li>三场战役：140 万用户多端、Java 全栈治理、生产级 AI 应用；每场写背景、动作、结果、数据。</li>
<li>能力矩阵：Java、Spring、MySQL、Redis、并发、AI 工程、系统设计、算法，各打 1～5 分并写证据。</li>
<li>失败复盘：一次线上问题、一次面试被问倒、一次项目返工，各写根因和改进。</li>
<li>下一年：继续做大厂资深全栈 / AI 应用研发，还是转架构 / 管理；列出 3 个可验证目标。</li>
</ol>`,
  };
}

// 新写的天：代码实际跑一遍回填 output，保证页面输出就是真实输出
function fillOutput(d, n) {
  if (!d || !d.code || d.code.output) return d;
  const r = runCode(d.code, { src: d.code.src });
  if (r.error) throw new Error(`第 ${n} 天代码运行失败：${r.error}`);
  if (r.status !== 0) throw new Error(`第 ${n} 天代码退出码 ${r.status}：${(r.stderr || '').split('\n').slice(0, 3).join(' | ')}`);
  return { ...d, code: { ...d.code, output: r.actual } };
}

// ---------- 生成课程 ----------
const generated = {};
const generatedVisuals = {};

WEEKS.forEach((week, wi) => {
  const newWeek = wi + 1;
  const { corpus, list } = srcInfo(week);
  list.forEach((srcDay, di) => {
    const n = wi * 7 + di + 1;
    if (srcDay == null) {
      const d = fillOutput(NEW_DAYS[n], n);
      if (!d) throw new Error(`缺少新写的第 ${n} 天课程`);
      generated[n] = d;
      generatedVisuals[n] = d.visual;
      return;
    }
    const source = SOURCE[corpus].days[srcDay];
    if (!source) throw new Error(`源语料 ${corpus} 缺少第 ${srcDay} 天（新第 ${n} 天）`);
    generated[n] = transformLesson(source, corpus, srcDay, newWeek);
    generatedVisuals[n] = transformVisual(SOURCE[corpus].visuals[srcDay] || '', corpus, srcDay, newWeek);
  });
  const course = list.map((_, di) => generated[wi * 7 + di + 1]);
  generated[newWeek * 7 - 1] = projectDay(newWeek);
  generated[newWeek * 7] = reviewDay(newWeek, course);
  generatedVisuals[newWeek * 7 - 1] = generated[newWeek * 7 - 1].visual;
  generatedVisuals[newWeek * 7] = generated[newWeek * 7].visual;
});
generated[365] = annualDay();
generatedVisuals[365] = generated[365].visual;

// ---------- 写 plan.js ----------
const planMilestones = [
  [13, 'Q1 验收：能独立交付 Java 后端需求，拿到组内正向反馈'],
  [26, 'Q2 上线：真实业务 AI 微创新 + 准确率 / TTFT / 成本数据'],
  [39, 'Q3 双栈上线：FastAPI Sidecar + Evals + 成本优化'],
  [48, '简历终版 + 模拟面试 80 分，开始正式投递大厂'],
  [52, '拿到资深全栈 / AI 应用研发 offer，完成年度复盘'],
].map(([w, text]) => ({ day: (w - 1) * 7 + 6, week: w, text }));

const planOut = `// 365 天计划 v3：Java 业务站稳 → Java + AI 生产落地 → Python 双栈 → 大厂冲刺。
// 自动生成，不要手改：node scripts/build-route-v3.js
// 每周：第 1～5 天课程，第 6 天项目日，第 7 天复盘日；第 365 天年度总结。
window.PLAN = (() => {
  const START = ${JSON.stringify(START)};
  const PHASES = ${JSON.stringify(PHASES, null, 2)};
  const WEEKS = ${JSON.stringify(WEEKS.map(w => [w.theme, w.topics]), null, 2)};
  const MILESTONES = ${JSON.stringify(planMilestones, null, 2)};
  const PROJECT_TITLES = ${JSON.stringify(MILESTONES.map(m => m.t))};
  const days = [];
  WEEKS.forEach(([theme, topics], wi) => {
    const week = wi + 1;
    const phase = PHASES.find(p => week >= p.weeks[0] && week <= p.weeks[1]);
    topics.forEach((t, i) => days.push({ n: wi * 7 + i + 1, week, phase: phase.id, type: 'learn', title: t, theme }));
    days.push({ n: wi * 7 + 6, week, phase: phase.id, type: 'project', title: '项目 M' + week + '：' + PROJECT_TITLES[wi], theme });
    days.push({ n: wi * 7 + 7, week, phase: phase.id, type: 'review', title: '复盘日：' + theme + '（闭卷 + 模拟面试）', theme });
  });
  days.push({ n: 365, week: 53, phase: 'P4', type: 'review', title: '年度总结与下一年计划', theme: '年度总结' });
  return { START, PHASES, WEEKS, MILESTONES, days };
})();
`;
fs.writeFileSync(path.join(DATA, 'plan.js'), planOut);

// ---------- 写 project.js ----------
const stages = PHASES.map(p => ({
  weeks: p.weeks,
  name: p.name,
  color: p.color,
  desc: p.goal,
}));
const projectOut = `// 主线项目：52 个可验收里程碑，围绕 140 万用户 C 端业务 + YokeAgent。
// 自动生成，不要手改：node scripts/build-route-v3.js
window.PROJECT = (() => {
  const STAGES = ${JSON.stringify(stages, null, 2)};
  const M = ${JSON.stringify(MILESTONES, null, 2)};
  return { STAGES, M };
})();
`;
fs.writeFileSync(path.join(DATA, 'project.js'), projectOut);

// ---------- 写 days/wXX.js ----------
const chunks = [];
for (let end = 14; end <= 350; end += 14) chunks.push([end - 13, end]);
chunks.push([351, 365]);
for (const [start, end] of chunks) {
  const weekNo = Math.min(Math.ceil(end / 7), 52);
  const file = `w${String(weekNo).padStart(2, '0')}.js`;
  const lessons = [], visuals = [];
  for (let n = start; n <= end; n++) {
    lessons.push(`  ${n}: ${JSON.stringify(generated[n])}`);
    visuals.push(`  ${n}: ${JSON.stringify(generatedVisuals[n])}`);
  }
  const out = `// 第 ${start}～${end} 天（第 ${Math.ceil(start / 7)}～${Math.ceil(end / 7)} 周）。
// 自动生成，不要手改：node scripts/build-route-v3.js
Object.assign(window.DAYS, {
${lessons.join(',\n')}
});
Object.assign(window.VISUALS, {
${visuals.join(',\n')}
});
`;
  fs.writeFileSync(path.join(DAYS, file), out);
}

// 清掉不再使用的 w 文件（理论上文件名一致，不会触发）
const keep = new Set(Array.from({ length: 26 }, (_, i) => `w${String((i + 1) * 2).padStart(2, '0')}.js`));
for (const f of fs.readdirSync(DAYS)) if (/^w\d{2}\.js$/.test(f) && !keep.has(f)) fs.unlinkSync(path.join(DAYS, f));

console.log(`生成 365 天：课程 ${Object.keys(generated).length} 天，项目日 52 天，复盘日 52 天，年度 1 天`);
console.log(`源语料：v1 ${Object.keys(SOURCE.v1.days).length} 天，v2 ${Object.keys(SOURCE.v2.days).length} 天`);
