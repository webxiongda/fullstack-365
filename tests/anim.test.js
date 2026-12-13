// 机制动画数据自测：node --test tests/anim.test.js
// 目标：场景 id / 天数唯一、步骤完整、HTML 闭合、data-k 不重复、预测题合法、复盘卡完整。
const { test } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
global.window = {};
require(path.join(__dirname, '../web/data/plan.js'));
require(path.join(__dirname, '../web/data/anims.js'));
global.window.matchMedia = () => ({ matches: false });
require(path.join(__dirname, '../web/anim.js'));
const { PLAN, ANIMS } = window;

const VOID = new Set(['br', 'hr', 'img', 'input', 'meta', 'link', 'wbr']);
// 检查 HTML 标签闭合，返回问题列表；反例用它证明检查器有效
function balance(h) {
  const stack = [], bad = [];
  const re = /<\/?([a-zA-Z][a-zA-Z0-9]*)\b[^>]*?(\/?)>/g;
  let m;
  while ((m = re.exec(String(h)))) {
    const tag = m[1].toLowerCase();
    if (VOID.has(tag) || m[2]) continue;
    if (m[0][1] === '/') {
      if (stack.at(-1) === tag) stack.pop();
      else {
        bad.push(`</${tag}> 期望 </${stack.at(-1) || '无'}>`);
        if (stack.includes(tag)) while (stack.pop() !== tag);
      }
    } else stack.push(tag);
  }
  if (stack.length) bad.push('未闭合: ' + stack.join(','));
  return bad;
}
const keysOf = h => [...String(h).matchAll(/data-k="([^"]+)"/g)].map(m => m[1]);

test('场景完整：10 个、id / day 唯一、都落在课程日', () => {
  assert.strictEqual(ANIMS.length, 10);
  assert.strictEqual(new Set(ANIMS.map(s => s.id)).size, ANIMS.length);
  assert.strictEqual(new Set(ANIMS.map(s => s.day)).size, ANIMS.length);
  for (const s of ANIMS) {
    assert.match(s.id, /^[a-z][a-z0-9-]+$/, s.id);
    assert.ok(s.day >= 1 && s.day <= 365, s.id);
    assert.strictEqual(PLAN.days[s.day - 1].type, 'learn', `${s.id} 必须挂课程日`);
    assert.ok(s.week >= 1 && s.week <= 52, s.id);
    assert.ok(s.title && s.intro && s.tag && s.color && s.mins, s.id);
    assert.ok(s.steps.length >= 4 && s.steps.length <= 6, `${s.id} 步骤数 ${s.steps.length}`);
  }
});

test('每一步：标题、解释、HTML 闭合、data-k 唯一、无脚本 / 外链', () => {
  for (const s of ANIMS) {
    for (const [i, step] of s.steps.entries()) {
      const at = `${s.id} 第 ${i + 1} 步`;
      assert.ok(step.t && step.t.length <= 60, at + ' 标题');
      assert.ok(step.n && step.n.length >= 10, at + ' 解释');
      assert.deepStrictEqual(balance(step.h), [], at + ' HTML');
      const keys = keysOf(step.h);
      assert.strictEqual(new Set(keys).size, keys.length, at + ' data-k 重复: ' + keys.join(','));
      assert.doesNotMatch(step.h, /<script|on(load|click|error|mouseover)\s*=|href\s*=|src\s*=|<img|<style/i, at + ' 出现不允许的标签 / 属性');
      assert.doesNotMatch([step.t, step.n, step.ask?.q, step.ask?.why, ...(step.ask?.opts || [])].join(' '), /<script|on(load|click|error)\s*=|href\s*=|src\s*=|<img|<style/i, at + ' 文案出现不允许的标签 / 属性');
    }
  }
});

test('预测题：每个场景至少 1 道，选项不重复、答案下标合法、解释够用', () => {
  let n = 0;
  for (const s of ANIMS) {
    const asks = s.steps.filter(x => x.ask);
    assert.ok(asks.length >= 1, s.id + ' 没有预测题');
    for (const step of asks) {
      const q = step.ask;
      n++;
      assert.ok(q.q && q.q.length >= 8, s.id + ' 预测题干');
      assert.ok(Array.isArray(q.opts) && q.opts.length >= 2, s.id + ' 预测选项');
      assert.strictEqual(new Set(q.opts).size, q.opts.length, s.id + ' 预测选项重复');
      assert.ok(Number.isInteger(q.ans) && q.ans >= 0 && q.ans < q.opts.length, s.id + ' 预测答案下标');
      assert.ok(q.why && q.why.length >= 15, s.id + ' 预测解释');
    }
  }
  assert.ok(n >= 10, '预测题总数 ' + n);
});

test('复盘卡：每场景都有问题 + 标准答案', () => {
  for (const s of ANIMS) {
    assert.ok(s.recap && s.recap.q && s.recap.a, s.id);
    assert.ok(s.recap.a.length >= 40, s.id + ' 复盘答案太短');
    assert.doesNotMatch(s.recap.a, /见上文|同上|略/, s.id + ' 复盘答案不能指回上文');
    assert.doesNotMatch([s.title, s.intro, s.recap.q, s.recap.a].join(' '), /<script|on(load|click|error)\s*=|href\s*=|src\s*=|<img|<style/i, s.id + ' 文案出现不允许的标签 / 属性');
  }
});

test('反例：HTML 不闭合 / data-k 重复会被检查器发现', () => {
  assert.notDeepEqual(balance('<div><span></div>'), []);
  const dup = keysOf('<div data-k="a"></div><div data-k="a"></div>');
  assert.strictEqual(new Set(dup).size, dup.length - 1);
  assert.strictEqual(balance('<div><span></span></div>').length, 0);
});

test('播放器：id 查不到时返回 null，不会拿到 Object.prototype', () => {
  assert.strictEqual(window.ANIM.byId('__proto__'), null);
  assert.strictEqual(window.ANIM.byId('constructor'), null);
  assert.strictEqual(window.ANIM.byId('toString'), null);
  assert.strictEqual(window.ANIM.byId('event-loop').day, 23);
  assert.strictEqual(window.ANIM.byDay(23).id, 'event-loop');
  assert.strictEqual(window.ANIM.byDay(24), null);
});

test('首页加载了动画数据与播放器，导航有入口', () => {
  const html = require('node:fs').readFileSync(path.join(__dirname, '../web/index.html'), 'utf8');
  assert.match(html, /data\/anims\.js/);
  assert.match(html, /anim\.js/);
  assert.match(html, /href="#\/anim"/);
  assert.ok(html.indexOf('data/anims.js') < html.indexOf('app.js'), '数据要在 app.js 之前加载');
  assert.ok(html.indexOf('anim.js') < html.indexOf('app.js'), '播放器要在 app.js 之前加载');
});
