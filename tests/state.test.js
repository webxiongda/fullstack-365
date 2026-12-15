// 多设备进度合并的自测：node --test tests/state.test.js
// 场景：两台设备从同一份进度出发，各自学了一些，再同步。合并结果不能丢任何一边的记录。
const { test } = require('node:test');
const assert = require('node:assert');
const S = require('../web/state.js');

const clone = x => JSON.parse(JSON.stringify(x));
// 两台设备共同的起点：第 1 天已完成，一张回忆卡在复习中，一条求职记录
const base = () => S.normalize({
  done: { 1: '2026-12-14' }, quiz: { 1: { 0: 1 } }, quizOk: { 1: { 0: true } },
  cards: { '1-0': { box: 0, due: '2026-12-15' } }, checkins: ['2026-12-14'],
  jobs: [{ id: 'j1', company: '小米', stage: 'prep', date: '2026-12-14', note: '' }],
  updatedAt: 1000,
});

// 设备 A（笔记本）：完成第 2 天、复习一张卡
function deviceA() {
  const s = clone(base());
  s.done[2] = '2026-12-15';
  s.quiz[2] = { 0: 0, 1: 2 }; s.quizOk[2] = { 0: true, 1: false };
  s.cards['1-0'] = { box: 1, due: '2026-12-18' };
  s.reviewLog.push({ d: '2026-12-15', ok: true, box: 0, c: '1-0' });
  s.notes[2] = '今天学了 list 和 dict 的区别';
  s.checkins.push('2026-12-15');
  s.updatedAt = 2000;
  return s;
}
// 设备 B（手机，没刷新过）：记了一道算法、加了一张卡、新增一条投递
function deviceB() {
  const s = clone(base());
  s.algo[1] = { log: [{ d: '2026-12-15', r: 'hint' }], streak: 0, due: '2026-12-18' };
  s.custom.k1 = { q: 'GIL 是什么', a: '全局解释器锁', src: '手动添加' };
  s.cards['c-k1'] = { box: 0, due: '2026-12-16' };
  s.jobs.push({ id: 'j2', company: '金山办公', stage: 'applied', date: '2026-12-15', note: '' });
  s.checkins.push('2026-12-15', '2026-12-16');
  s.updatedAt = 3000;
  return s;
}

// 检查合并结果是否包含 a、b 两边的全部进度，返回丢失的条目
function lost(m, ...states) {
  const miss = [];
  for (const s of states) {
    for (const n of Object.keys(s.done)) if (!m.done[n]) miss.push('done ' + n);
    for (const n of Object.keys(s.quiz)) for (const i of Object.keys(s.quiz[n])) if (m.quiz[n]?.[i] === undefined) miss.push(`quiz ${n}:${i}`);
    for (const id of Object.keys(s.cards)) if (!m.cards[id]) miss.push('card ' + id);
    for (const id of Object.keys(s.custom)) if (!m.custom[id]) miss.push('custom ' + id);
    for (const id of Object.keys(s.algo)) if (!m.algo[id]) miss.push('algo ' + id);
    for (const j of s.jobs) if (!m.jobs.some(x => x.id === j.id)) miss.push('job ' + j.id);
    for (const d of s.checkins) if (!m.checkins.includes(d)) miss.push('checkin ' + d);
    for (const n of Object.keys(s.notes)) if (s.notes[n] && !m.notes[n]) miss.push('note ' + n);
    for (const id of Object.keys(s.anim || {})) if (!m.anim?.[id]) miss.push('anim ' + id);
    for (const e of s.reviewLog) if (!m.reviewLog.some(x => x.d === e.d && x.c === e.c)) miss.push('review ' + e.d + ' ' + e.c);
  }
  return miss;
}

test('正例：两台设备各自的进度合并后都在', () => {
  const a = deviceA(), b = deviceB(), m = S.merge(a, b);
  assert.deepStrictEqual(lost(m, a, b), []);
  assert.deepStrictEqual(m.cards['1-0'], { box: 1, due: '2026-12-18' }, '复习过的卡取到期日更晚的一份');
  assert.deepStrictEqual(m.checkins, ['2026-12-14', '2026-12-15', '2026-12-16']);
  assert.strictEqual(m.updatedAt, 3000);
});

test('反例：旧的"整份覆盖"同步会丢进度，检查器能发现', () => {
  const a = deviceA(), b = deviceB();
  const lastWriteWins = (x, y) => (x.updatedAt >= y.updatedAt ? x : y);
  const miss = lost(lastWriteWins(a, b), a, b);
  assert.ok(miss.includes('done 2') && miss.includes('quiz 2:0') && miss.includes('note 2'), miss.join(', '));
});

test('合并与顺序无关，重复合并结果不变（两台设备最终一致）', () => {
  const a = deviceA(), b = deviceB(), m = S.merge(a, b);
  assert.deepStrictEqual(S.merge(b, a), m);
  assert.deepStrictEqual(S.merge(m, m), m);
  assert.deepStrictEqual(S.merge(m, a), m);
  assert.deepStrictEqual(S.merge(b, m), m);
});

test('冲突规则：完成日期取较早、笔记不被空值覆盖、算法记录取更长的、项目取较新的', () => {
  const a = clone(base()), b = clone(base());
  a.done[3] = '2026-12-16'; b.done[3] = '2026-12-17';
  a.notes[3] = '旧设备写的总结'; b.notes[3] = '';
  a.algo[1] = { log: [{ d: '2026-12-15', r: 'self' }, { d: '2026-12-22', r: 'self' }], streak: 2, due: '2027-01-12' };
  b.algo[1] = { log: [{ d: '2026-12-15', r: 'self' }], streak: 1, due: '2026-12-22' };
  a.proj[1] = { status: 'doing', link: '', note: '', acc: [true] };
  b.proj[1] = { status: 'done', link: 'https://github.com/x/y', note: '', acc: [true, true] };
  a.updatedAt = 1500; b.updatedAt = 2500;
  const m = S.merge(a, b);
  assert.strictEqual(m.done[3], '2026-12-16');
  assert.strictEqual(m.notes[3], '旧设备写的总结');
  assert.strictEqual(m.algo[1].log.length, 2);
  assert.strictEqual(m.proj[1].status, 'done');
});

test('看过的机制动画：两台设备取并集，两边都看过取较早日期', () => {
  const a = clone(base()), b = clone(base());
  a.anim = { generator: '2026-12-15' }; a.updatedAt = 2000;
  b.anim = { generator: '2026-12-17', 'event-loop': '2026-12-16' }; b.updatedAt = 3000;
  const m = S.merge(a, b);
  assert.deepStrictEqual(m.anim, { generator: '2026-12-15', 'event-loop': '2026-12-16' });
  assert.deepStrictEqual(S.merge(b, a), m, '合并与顺序无关');
});

test('删除的投递记录不会被另一台设备的旧数据带回来', () => {
  const a = clone(base()), b = clone(base());
  b.jobs = []; b.deleted.j1 = '2026-12-15'; b.updatedAt = 2000;   // 手机上删了 j1
  a.jobs[0].note = '笔记本上还在改'; a.updatedAt = 1500;          // 笔记本是旧数据
  const m = S.merge(a, b);
  assert.deepStrictEqual(m.jobs, []);
  assert.strictEqual(m.deleted.j1, '2026-12-15');
});

test('两台设备都答错同一道题，只保留一张错题卡', () => {
  const a = clone(base()), b = clone(base());
  for (const [s, id] of [[a, 'wa'], [b, 'wb']]) {
    s.quiz[2] = { 0: 3 }; s.quizOk[2] = { 0: false };
    s.wrongCards['2:0'] = id;
    s.custom[id] = { q: '题目', a: '答案', src: '第 2 天错题' };
    s.cards['c-' + id] = { box: 0, due: '2026-12-16' };
  }
  a.updatedAt = 1500; b.updatedAt = 2500;
  const m = S.merge(a, b);
  assert.strictEqual(m.wrongCards['2:0'], 'wb');
  assert.deepStrictEqual(Object.keys(m.custom), ['wb']);
  assert.ok(m.cards['c-wb'] && !m.cards['c-wa']);
  assert.deepStrictEqual(S.merge(b, a), m);
});

test('复习记录：按 日期 + 卡片 去重，旧格式按条数取多的一边，最多 2000 条', () => {
  const a = clone(base()), b = clone(base());
  const old = { d: '2026-12-10', ok: true, box: 0 };
  a.reviewLog = [old, old, { d: '2026-12-15', ok: true, box: 0, c: '1-0' }];
  b.reviewLog = [old, { d: '2026-12-15', ok: true, box: 0, c: '1-0' }, { d: '2026-12-15', ok: false, box: 1, c: '2-0' }];
  const m = S.merge(a, b);
  assert.strictEqual(m.reviewLog.length, 4);
  assert.strictEqual(m.reviewLog.filter(x => !x.c).length, 2);
  b.reviewLog = Array.from({ length: 2100 }, (_, i) => ({ d: '2026-12-15', ok: true, box: 0, c: 'k' + i }));
  assert.strictEqual(S.merge(a, b).reviewLog.length, 2000);
});

test('normalize：字段类型不对时回退成空值，不让页面崩溃', () => {
  const s = S.normalize({ done: null, cards: [], jobs: {}, updatedAt: 'x', ivCur: 5, projDesc: 3, extra: 1 });
  assert.deepStrictEqual([s.done, s.cards, s.jobs, s.updatedAt, s.ivCur, s.projDesc], [{}, {}, [], 0, null, '']);
  assert.strictEqual(s.extra, 1, '不认识的字段原样保留');
  assert.deepStrictEqual(S.normalize('not a state'), S.blank());
  assert.deepStrictEqual(S.normalize(null), S.blank());
});

test('isBlank：只有空笔记也算没有进度', () => {
  assert.ok(S.isBlank(S.blank()));
  assert.ok(S.isBlank({ ...S.blank(), notes: { 1: '' }, updatedAt: 99 }));
  assert.ok(!S.isBlank(base()));
});

// 随机生成两台设备的修改（固定种子，可复现），检查三条性质：不丢进度、与顺序无关、再合并一次不变
test('随机 400 组两设备修改：不丢进度、与顺序无关、可重复合并', () => {
  let seed = 20261214;
  const rnd = n => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) % n);
  const pick = arr => arr[rnd(arr.length)];
  const day = () => '2026-12-' + String(14 + rnd(10)).padStart(2, '0');
  function edit(s) {
    for (let k = rnd(6) + 1; k > 0; k--) {
      const n = 1 + rnd(6), op = rnd(9);
      if (op === 0) s.done[n] = day();
      else if (op === 1) { const i = rnd(3), o = rnd(4); (s.quiz[n] = s.quiz[n] || {})[i] = o; (s.quizOk[n] = s.quizOk[n] || {})[i] = o === 0; }
      else if (op === 2) s.cards[`${n}-${rnd(2)}`] = { box: rnd(5), due: day() };
      else if (op === 3) s.reviewLog.push({ d: day(), ok: !!rnd(2), box: rnd(4), c: `${n}-${rnd(2)}` });
      else if (op === 4) s.notes[n] = pick(['', '总结 ' + rnd(99)]);
      else if (op === 5) s.algo[n] = { log: Array.from({ length: 1 + rnd(3) }, () => ({ d: day(), r: pick(['self', 'hint', 'sol']) })), streak: rnd(3), due: day() };
      else if (op === 6) s.jobs.push({ id: 'j' + rnd(1e6), company: '公司' + n, stage: 'applied', date: day(), note: '' });
      else if (op === 7) s.checkins.push(day());
      else s.proj[n] = { status: pick(['todo', 'doing', 'done']), link: '', note: '', acc: [] };
    }
    s.checkins = [...new Set(s.checkins)];
    s.updatedAt = 1000 + rnd(5);   // 故意制造更新时间相同的情况
    return s;
  }
  for (let t = 0, T = +(process.env.FUZZ_N || 400); t < T; t++) {
    const a = edit(clone(base())), b = edit(clone(base()));
    const m = S.merge(a, b);
    assert.deepStrictEqual(lost(m, a, b), [], `第 ${t} 组丢了进度`);
    assert.deepStrictEqual(S.merge(b, a), m, `第 ${t} 组与顺序有关`);
    assert.deepStrictEqual(S.merge(m, a), m, `第 ${t} 组再合并 a 结果变了`);
    assert.deepStrictEqual(S.merge(m, b), m, `第 ${t} 组再合并 b 结果变了`);
  }
});

test('按条目时间戳合并：两台设备改不同条目时，两边的修改都保留（不会用旧副本回滚）', () => {
  const a = S.normalize({ notes: { 5: '旧笔记' }, updatedAt: 1000 });
  const b = clone(a);
  // A 在 10:30 改了 Day5 笔记；B 早先拉取过，11:00 才改 Day6 笔记（全局 updatedAt 更晚）
  a.notes[5] = 'A 在 10:30 的新笔记'; a.stamps = { 'notes:5': 1030 }; a.updatedAt = 1030;
  b.notes[6] = 'B 在 11:00 的新笔记'; b.stamps = { 'notes:5': 1000, 'notes:6': 1100 }; b.updatedAt = 1100;
  const m = S.merge(a, b);
  assert.strictEqual(m.notes[5], 'A 在 10:30 的新笔记', 'A 的新修改不能被 B 的旧副本盖掉');
  assert.strictEqual(m.notes[6], 'B 在 11:00 的新笔记');
  assert.strictEqual(m.stamps['notes:5'], 1030);
  assert.strictEqual(m.stamps['notes:6'], 1100);
  assert.deepStrictEqual(S.merge(b, a), m, '合并与顺序无关');
  assert.deepStrictEqual(S.merge(m, a), m, '再合并 a 结果不变');
  assert.deepStrictEqual(S.merge(m, b), m, '再合并 b 结果不变');
});

test('没有 stamps 的旧数据退回整份 updatedAt，行为和以前一致', () => {
  const a = S.normalize({ notes: { 5: '旧' }, updatedAt: 1000 });
  const b = S.normalize({ notes: { 5: '新' }, updatedAt: 2000 });
  assert.strictEqual(S.merge(a, b).notes[5], '新');
  assert.strictEqual(S.merge(b, a).notes[5], '新');
});

test('normalize：已完成面试记录去掉对话原文 msgs，进行中的 ivCur 保留', () => {
  const s = S.normalize({
    iv: [{ id: 'a1', at: '2026-12-15', report: '报告', msgs: [{ role: 'user', content: 'x' }] }],
    ivCur: { type: 'project', msgs: [{ role: 'user', content: '进行中' }] },
  });
  assert.deepStrictEqual(s.iv, [{ id: 'a1', at: '2026-12-15', report: '报告' }]);
  assert.strictEqual(s.ivCur.msgs.length, 1);
});

test('diffStamps：找出这次改了哪些条目，没改的不打时间戳', () => {
  const s = S.normalize({ notes: { 5: '旧' }, proj: { 1: { status: 'todo' } } });
  const prev = S.flat(s);
  s.notes[5] = '新笔记';
  s.proj[1] = { status: 'doing' };
  s.quiz[2] = { 0: 1 }; s.quizOk[2] = { 0: true };
  const changed = S.diffStamps(prev, s, 2000);
  assert.strictEqual(changed['notes:5'], 2000);
  assert.strictEqual(changed['proj:1'], 2000);
  assert.strictEqual(changed['quiz:2:0'], 2000);
  assert.strictEqual(changed['notes:6'], undefined);
  assert.deepStrictEqual(S.diffStamps(S.flat(s), s, 3000), {}, '没有改动时返回空');
});
