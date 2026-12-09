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
const { PLAN, PROJECT, DAYS, VISUALS, ALGO, INTERVIEW, DAY_INDEX } = window;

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

test('前 10 天课程：题目答案下标合法，类型和计划一致', () => {
  for (const n of Object.keys(DAYS)) {
    const L = DAYS[n];
    L.quiz.forEach((q, i) => assert.ok(q.ans >= 0 && q.ans < q.opts.length, `第 ${n} 天第 ${i + 1} 题`));
    assert.ok(L.recall.length >= 2, `第 ${n} 天回忆卡`);
  }
  assert.ok(DAYS[6].goal.includes('项目日 M1'));
});

test('大图 HTML 的 div 开闭数量一致', () => {
  for (const [k, h] of Object.entries(VISUALS)) {
    assert.strictEqual((h.match(/<div\b/g) || []).length, (h.match(/<\/div>/g) || []).length, '大图 ' + k);
  }
});

test('面试提示词包含关键约束', () => {
  const s = INTERVIEW.system({ type: 'ai', round: 'r2', company: '字节跳动', project: 'RAG 平台', level: '第 10 天' });
  assert.ok(s.includes('一次只问一个问题') && s.includes('字节跳动') && s.includes('RAG 平台'));
  assert.ok(/总分：XX \/ 100/.test(INTERVIEW.SCORE_PROMPT));
});

test('365 天都有课程和大图', () => {
  for (let n = 1; n <= 365; n++) { assert.ok(DAYS[n], `第 ${n} 天缺课程`); assert.ok(VISUALS[n], `第 ${n} 天缺大图`); }
});

test('按需加载索引和文件一致：覆盖第 11～365 天，回忆卡相同', () => {
  const covered = new Set();
  DAY_INDEX.files.forEach(([, a, b]) => { for (let n = a; n <= b; n++) covered.add(n); });
  for (let n = 11; n <= 365; n++) assert.ok(covered.has(n), `索引没有覆盖第 ${n} 天`);
  for (let n = 11; n <= 365; n++) assert.deepStrictEqual(DAY_INDEX.recall[n], DAYS[n].recall, `第 ${n} 天回忆卡和索引不一致，请运行 node scripts/build-index.js`);
});
