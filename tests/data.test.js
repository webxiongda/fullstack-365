// 校验课程数据的一致性：node --test tests/*.test.js
const { test } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
global.window = {};
for (const f of ['plan', 'project', 'days', 'method', 'visuals', 'algo', 'interview']) require(path.join(__dirname, '../web/data', f + '.js'));
const fs = require('node:fs');
const DAY_DIR = path.join(__dirname, '../web/data/days');
for (const f of fs.readdirSync(DAY_DIR).filter(f => /^w\d{2}\.js$/.test(f))) require(path.join(DAY_DIR, f));
require(path.join(DAY_DIR, 'index.js'));
require(path.join(DAY_DIR, 'recall.js'));
const { PLAN, PROJECT, DAYS, VISUALS, ALGO, INTERVIEW, DAY_INDEX, DAY_RECALL } = window;

test('365 天编号连续，52 周 × (5 课 + 1 项目 + 1 复盘) + D365', () => {
  assert.strictEqual(PLAN.days.length, 365);
  PLAN.days.forEach((d, i) => assert.strictEqual(d.n, i + 1));
  assert.strictEqual(PLAN.WEEKS.length, 52);
  PLAN.WEEKS.forEach(w => assert.strictEqual(w[1].length, 5, w[0]));
  for (let w = 1; w <= 52; w++) {
    const types = PLAN.days.filter(d => d.week === w).map(d => d.type).join(',');
    assert.strictEqual(types, 'learn,learn,learn,learn,learn,project,review', '第 ' + w + ' 周');
  }
});

test('52 个项目里程碑完整，项目日标题来自里程碑', () => {
  assert.strictEqual(PROJECT.M.length, 52);
  PROJECT.M.forEach((m, i) => { assert.ok(m.t && m.g && m.i, 'M' + (i + 1)); assert.ok(m.a.length >= 3, 'M' + (i + 1) + ' 验收标准'); });
  assert.strictEqual(PLAN.days[5].title, '项目 M1：' + PROJECT.M[0].t);
  const covered = PROJECT.STAGES.flatMap(s => Array.from({ length: s.weeks[1] - s.weeks[0] + 1 }, (_, i) => s.weeks[0] + i));
  assert.deepStrictEqual(covered, Array.from({ length: 52 }, (_, i) => i + 1));
});

test('里程碑都落在项目日', () => {
  PLAN.MILESTONES.forEach(m => assert.strictEqual(PLAN.days[m.day - 1].type, 'project', m.text));
});

test('Hot 100：100 道、题号和 slug 唯一、难度合法', () => {
  assert.strictEqual(ALGO.LIST.length, 100);
  assert.strictEqual(new Set(ALGO.LIST.map(p => p.id)).size, 100);
  assert.strictEqual(new Set(ALGO.LIST.map(p => p.slug)).size, 100);
  ALGO.LIST.forEach(p => assert.ok(['E', 'M', 'H'].includes(p.lv), p.name));
  assert.deepStrictEqual([ALGO.RESULTS.self.next(0), ALGO.RESULTS.self.next(1), ALGO.RESULTS.self.next(5)], [7, 21, 60]);
});

test('已生成的课程：题目答案下标合法，回忆卡至少 2 张', () => {
  for (const n of Object.keys(DAYS)) {
    const L = DAYS[n];
    L.quiz.forEach((q, i) => assert.ok(q.ans >= 0 && q.ans < q.opts.length, `第 ${n} 天第 ${i + 1} 题`));
    assert.ok(L.recall.length >= 2, `第 ${n} 天回忆卡`);
  }
  if (DAYS[6]) assert.ok(DAYS[6].goal.includes('M1'), '第 6 天是项目日 M1');
});

test('大图 HTML 的 div 开闭数量一致', () => {
  for (const [k, h] of Object.entries(VISUALS)) {
    assert.strictEqual((h.match(/<div\b/g) || []).length, (h.match(/<\/div>/g) || []).length, '大图 ' + k);
  }
});

test('面试提示词包含关键约束，目标公司和岗位是新路线', () => {
  const s = INTERVIEW.system({ type: 'java', round: 'r2', company: '腾讯', project: 'YokeAgent', level: '第 10 天' });
  assert.ok(s.includes('一次只问一个问题') && s.includes('腾讯') && s.includes('YokeAgent') && s.includes('资深全栈'));
  assert.ok(/总分：XX \/ 100/.test(INTERVIEW.SCORE_PROMPT));
  assert.ok(INTERVIEW.TYPES.some(t => t.id === 'java') && INTERVIEW.TYPES.some(t => t.id === 'python'));
});

test('新路线：开始日期是周一，阶段覆盖 52 周，Java + Python + Agent 都在计划里', () => {
  assert.strictEqual(new Date(PLAN.START + 'T00:00:00').getDay(), 1);
  const weeks = PLAN.PHASES.flatMap(p => Array.from({ length: p.weeks[1] - p.weeks[0] + 1 }, (_, i) => p.weeks[0] + i));
  assert.deepStrictEqual(weeks, Array.from({ length: 52 }, (_, i) => i + 1));
  assert.strictEqual(PLAN.PHASES.length, 4, '四个季度四个阶段');
  const titles = PLAN.days.map(d => d.title + d.theme).join('|');
  assert.ok(/Java|Spring|JVM/.test(titles), '计划里缺少 Java 课');
  assert.ok(/Spring AI/.test(titles) && /RAG/.test(titles) && /Python/.test(titles) && /FastAPI/.test(titles) && /LangGraph/.test(titles) && /MCP/.test(titles));
  assert.ok(!/武汉/.test(titles), '计划里还有旧城市');
});

test('已生成的课程从第 1 天开始连续，每天都有大图', () => {
  const ns = Object.keys(DAYS).map(Number).sort((a, b) => a - b);
  assert.ok(ns.length > 0, '还没有任何课程');
  ns.forEach((n, i) => assert.strictEqual(n, i + 1, `第 ${i + 1} 天缺课程`));
  for (const n of ns) assert.ok(VISUALS[n], `第 ${n} 天缺大图`);
});

test('按需加载索引和课程文件一致，回忆卡单独放在 recall.js', () => {
  const covered = new Set();
  DAY_INDEX.files.forEach(([, a, b]) => { for (let n = a; n <= b; n++) covered.add(n); });
  assert.deepStrictEqual([...covered].sort((a, b) => a - b), Object.keys(DAYS).map(Number).sort((a, b) => a - b), '索引覆盖范围和课程不一致，请运行 node scripts/build-index.js');
  for (const n of covered) assert.deepStrictEqual(DAY_RECALL[n], DAYS[n].recall, `第 ${n} 天回忆卡和 recall.js 不一致，请运行 node scripts/build-index.js`);
  const recallTxt = fs.readFileSync(path.join(DAY_DIR, 'recall.js'));
  const hash = require('node:crypto').createHash('sha256').update(recallTxt).digest('hex').slice(0, 10);
  assert.strictEqual(DAY_INDEX.recallHash, hash, 'recall.js 改过但索引没更新，请运行 node scripts/build-index.js');
  assert.ok(!('recall' in DAY_INDEX), 'index.js 不应再内嵌回忆卡，否则首屏会变大');
});

test('索引里的内容哈希和课程文件一致（浏览器按哈希长期缓存，哈希旧了用户会看到旧课程）', () => {
  const crypto = require('node:crypto');
  for (const [f, , , hash] of DAY_INDEX.files) {
    const real = crypto.createHash('sha256').update(fs.readFileSync(path.join(DAY_DIR, f + '.js'))).digest('hex').slice(0, 10);
    assert.strictEqual(hash, real, `${f}.js 改过但索引没更新，请运行 node scripts/build-index.js`);
  }
});

test('今天页和计划页的大图存在，只用 app.css 里定义过的类名', () => {
  const css = fs.readFileSync(path.join(__dirname, '../web/app.css'), 'utf8');
  const classes = new Set((css.match(/\.[a-zA-Z][\w-]*/g) || []).map(s => s.slice(1)));
  for (const k of ['hour', 'plan']) {
    const h = VISUALS[k];
    assert.ok(typeof h === 'string' && h.length > 200, `缺少大图 VISUALS.${k}`);
    assert.strictEqual((h.match(/<div\b/g) || []).length, (h.match(/<\/div>/g) || []).length, `大图 ${k} 的 div 不平衡`);
    const used = [...new Set((h.match(/class="([^"]+)"/g) || []).flatMap(m => m.slice(7, -1).split(/\s+/)))];
    assert.deepStrictEqual(used.filter(c => !classes.has(c)), [], `大图 ${k} 用了未定义的类名`);
  }
  for (const p of PLAN.PHASES) assert.ok(VISUALS.plan.includes(p.name), '计划大图缺少阶段 ' + p.name);
  for (const s of PROJECT.STAGES) assert.ok(VISUALS.plan.includes(s.name), '计划大图缺少项目阶段 ' + s.name);
});
