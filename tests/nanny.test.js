// 保姆级带学自测：365 天都能生成步骤/命令/报错/完成标准，HTML 结构闭合。
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { loadLessons } = require('../scripts/lib/lessons');
const NANNY = require('../web/nanny');

const { PLAN, PROJECT, DAYS } = loadLessons();

test('365 天都有保姆级 HTML：步骤、命令、常见报错、完成标准齐全', () => {
  for (let n = 1; n <= 365; n++) {
    const day = PLAN.days[n - 1], L = DAYS[n];
    const m = day.type === 'project' ? PROJECT.M[day.week - 1] : null;
    const html = NANNY.html(day, L, m);
    assert.ok(html.includes('保姆级带学'), `第 ${n} 天缺保姆标题`);
    assert.ok(html.includes('手把手步骤'), `第 ${n} 天缺步骤`);
    assert.ok(html.includes('卡住了？常见报错'), `第 ${n} 天缺报错`);
    assert.ok(html.includes('完成标准'), `第 ${n} 天缺完成标准`);
    assert.ok(html.includes(`node study-days/day.js ${n}`), `第 ${n} 天缺命令`);
    assert.ok(!/(\[object Object\]|>undefined<|>NaN<)/.test(html), `第 ${n} 天有渲染残留`);
    assert.strictEqual((html.match(/<details\b/g) || []).length, (html.match(/<\/details>/g) || []).length, `第 ${n} 天 details 不闭合`);
  }
});

test('365 天都有保姆级 Markdown，和学习文件夹一致', () => {
  for (let n = 1; n <= 365; n++) {
    const day = PLAN.days[n - 1], L = DAYS[n];
    const m = day.type === 'project' ? PROJECT.M[day.week - 1] : null;
    const md = NANNY.markdown(day, L, m);
    assert.ok(md.includes('## 🧑‍🍼 保姆级带学'), `第 ${n} 天 Markdown 标题`);
    assert.ok(md.includes('### 手把手步骤'), `第 ${n} 天 Markdown 步骤`);
    assert.ok(md.includes('### 完成标准'), `第 ${n} 天 Markdown 完成标准`);
    assert.ok(md.includes(`node study-days/day.js ${n}`), `第 ${n} 天 Markdown 命令`);
  }
});

test('按语言给出对应环境检查和报错表', () => {
  const javaDay = PLAN.days.find(d => DAYS[d.n].code && DAYS[d.n].code.file.endsWith('.java'));
  const pyDay = PLAN.days.find(d => DAYS[d.n].code && DAYS[d.n].code.file.endsWith('.py'));
  const nodeDay = PLAN.days.find(d => DAYS[d.n].code && /\.mjs$/.test(DAYS[d.n].code.file));
  assert.match(NANNY.html(javaDay, DAYS[javaDay.n]), /java -version/);
  assert.match(NANNY.html(pyDay, DAYS[pyDay.n]), /uv --version/);
  assert.match(NANNY.html(nodeDay, DAYS[nodeDay.n]), /node -v/);
});

test('首页先加载 nanny.js，再加载 app.js', () => {
  const html = fs.readFileSync(path.join(__dirname, '../web/index.html'), 'utf8');
  assert.ok(html.indexOf('nanny.js') > 0 && html.indexOf('nanny.js') < html.indexOf('app.js'));
});
