// 飞书每日打卡的纯函数自测：node --test tests/feishu-daily.test.js（不联网）
// 覆盖：日期 / 第几天换算、难度递进、README → 飞书 Markdown、打卡表记录、Workflow 定义；含反例。
const { test } = require('node:test');
const assert = require('node:assert');
const F = require('../scripts/lib/feishu-daily');

const FIELDS = Object.fromEntries(
  ['标题', '星期', '阶段', '周主题', '难度', '类型', '预计时长', '今日目标', '学习文档', '已打卡'].map((n, i) => [n, `fld${i}`])
);

test('第几天按北京时间换算：开学当天 = 1，跨午夜进入下一天', () => {
  assert.strictEqual(F.dayNumberAt(new Date('2026-12-21T00:00:00+08:00')), 1);
  assert.strictEqual(F.dayNumberAt(new Date('2026-12-21T23:59:59+08:00')), 1);
  assert.strictEqual(F.dayNumberAt(new Date('2026-12-22T00:00:00+08:00')), 2);
  // UTC 还是 12-21 16:00，但北京时间已经是 12-22
  assert.strictEqual(F.dayNumberAt(new Date('2026-12-21T16:30:00Z')), 2);
  assert.strictEqual(F.dayNumberAt(new Date('2026-12-20T12:00:00+08:00')), 0);
  assert.strictEqual(F.dayNumberAt(new Date('2027-12-20T11:00:00+08:00')), 365);
});

test('365 天日期连续、第 1 天是周一，最后一天是 2027-12-20', () => {
  assert.strictEqual(F.totalDays(), 365);
  const first = F.dayInfo(1);
  assert.strictEqual(first.date, '2026-12-21');
  assert.strictEqual(first.weekday, '周一');
  assert.strictEqual(F.dayInfo(365).date, '2027-12-20');
  for (let n = 2; n <= 365; n++) {
    const gap = Date.parse(F.dayInfo(n).date) - Date.parse(F.dayInfo(n - 1).date);
    assert.strictEqual(gap, 86400000, `第 ${n} 天日期不连续`);
  }
});

test('难度只升不降：前期入门，最后冲刺', () => {
  let prev = 0;
  for (let n = 1; n <= 365; n++) {
    const s = F.dayInfo(n).difficulty.stars;
    assert.ok(s >= prev, `第 ${n} 天难度下降了`);
    prev = s;
  }
  assert.strictEqual(F.dayInfo(1).difficulty.text, '★☆☆☆☆ 入门');
  assert.strictEqual(F.dayInfo(92).difficulty.stars, 3);
  assert.strictEqual(F.dayInfo(365).difficulty.text, '★★★★★ 冲刺');
});

test('反例：超出 1～365 的天数直接报错', () => {
  assert.throws(() => F.dayInfo(0), RangeError);
  assert.throws(() => F.dayInfo(366), RangeError);
  assert.throws(() => F.dayInfo(1.5), RangeError);
});

test('正文里的 < 和 $ 被转义，代码里的保持原样', () => {
  assert.strictEqual(F.escapeProse('List<String> 价格 $1'), 'List\\<String> 价格 \\$1');
  assert.strictEqual(F.escapeProse('用 `Map<K, V>` 存 $x'), '用 `Map<K, V>` 存 \\$x');
  // 已转义的不重复转义
  assert.strictEqual(F.escapeProse('a \\< b'), 'a \\< b');
});

test('365 篇 README 都能转成飞书 Markdown：无折叠块 HTML、无相对链接、代码块成对', () => {
  for (let n = 1; n <= 365; n++) {
    const info = F.dayInfo(n);
    const md = F.toFeishuMarkdown(F.readReadme(n), info, { baseUrl: 'https://example.feishu.cn/base/x' });
    assert.ok(md.startsWith(`> 📅 ${info.date} ${info.weekday}`), `第 ${n} 天页头`);
    assert.ok(md.includes(info.difficulty.text), `第 ${n} 天难度`);
    const outside = md.split('\n').filter((l, i, all) => {
      const fences = all.slice(0, i + 1).filter(x => /^\s*```/.test(x)).length;
      return !/^\s*```/.test(l) && fences % 2 === 0;
    });
    assert.ok(!outside.some(l => /^# /.test(l)), `第 ${n} 天残留 H1`);
    const prose = md.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
    assert.ok(!/<\/?(details|summary)>/.test(prose), `第 ${n} 天残留折叠块`);
    assert.ok(!/\]\(\.\.?\//.test(prose), `第 ${n} 天残留相对链接`);
    assert.ok(!/(^|[^\\])</.test(prose), `第 ${n} 天有未转义的 <`);
    assert.strictEqual((md.match(/^\s*```/gm) || []).length % 2, 0, `第 ${n} 天代码块不成对`);
  }
});

test('打卡表记录：课程字段齐全，不覆盖「已打卡」「打卡心得」', () => {
  const r = F.recordOf(F.dayInfo(2), 'https://x.feishu.cn/docx/abc');
  assert.strictEqual(r.日期, '2026-12-22 00:00');
  assert.strictEqual(r.第几天, 2);
  assert.deepStrictEqual(r.类型, ['课程日']);
  assert.match(r.学习文档, /^\[Day002 · .+\]\(https:\/\/x\.feishu\.cn\/docx\/abc\)$/);
  assert.ok(!('已打卡' in r) && !('打卡心得' in r));
  const names = F.BASE_FIELDS.map(f => f.name);
  for (const k of Object.keys(r)) assert.ok(names.includes(k), `记录字段 ${k} 不在表结构里`);
});

test('11:00 推送 Workflow：按「日期」当天触发，按钮能打开文档和打卡', () => {
  const wf = F.morningWorkflow({ openId: 'ou_test', fields: FIELDS });
  const [t, msg] = wf.steps;
  assert.strictEqual(t.type, 'ReminderTrigger');
  assert.deepStrictEqual([t.data.field_name, t.data.offset, t.data.unit, t.data.hour, t.data.minute], ['日期', 0, 'DAY', 11, 0]);
  assert.strictEqual(t.next, msg.id);
  assert.strictEqual(msg.next, null);
  assert.deepStrictEqual(msg.data.receiver, [{ value_type: 'user', value: { id: 'ou_test' } }]);
  const refs = JSON.stringify(msg.data).match(/\$\.[\w.]+/g);
  for (const r of refs) assert.ok(r.startsWith('$.t.'), `引用了不存在的步骤：${r}`);
  const [open, checkin] = msg.data.btn_list;
  assert.deepStrictEqual(open.link, [{ value_type: 'ref', value: '$.t.fld8.link' }]);
  assert.strictEqual(checkin.btn_action, 'setRecord');
  assert.ok(wf.client_token);
});

test('22:00 提醒只在未打卡时触发', () => {
  const wf = F.eveningWorkflow({ openId: 'ou_test', fields: FIELDS });
  const t = wf.steps[0];
  assert.strictEqual(t.data.hour, 22);
  assert.deepStrictEqual(t.data.condition_list[0].conditions[0], {
    field_name: '已打卡', operator: 'is', value: [{ value_type: 'boolean', value: false }],
  });
  assert.match(wf.client_token, /^fs365-evening-/);
});

test('反例：缺字段 id 时拒绝生成 Workflow', () => {
  const { 学习文档, ...rest } = FIELDS;
  assert.throws(() => F.morningWorkflow({ openId: 'ou_test', fields: rest }), /缺少字段 id：学习文档/);
});
