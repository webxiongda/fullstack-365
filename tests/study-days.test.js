// study-days 生成物与 CLI 的自测：node --test tests/study-days.test.js
// 覆盖：365 个文件夹结构、和课程数据同步、Markdown 转换、目录链接、CLI 正反例。
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { loadLessons, norm } = require('../scripts/lib/lessons');
const { htmlToMarkdown } = require('../scripts/lib/html2md');

const ROOT = path.join(__dirname, '..');
const STUDY = path.join(ROOT, 'study-days');
const CLI = path.join(STUDY, 'day.js');
const { DAYS, PLAN } = loadLessons();
const pad = n => String(n).padStart(3, '0');

function readDay(n) {
  return fs.readFileSync(path.join(STUDY, `Day${pad(n)}`, 'README.md'), 'utf8');
}

// 去掉代码块和行内代码后，检查有没有漏转的 HTML 块标签
function proseOf(md) {
  return md.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
}

test('365 个 Day 文件夹齐全，每个都有 README 和当天标题', () => {
  for (let n = 1; n <= 365; n++) {
    const dir = path.join(STUDY, `Day${pad(n)}`);
    assert.ok(fs.statSync(dir).isDirectory(), `Day${pad(n)} 目录`);
    const md = readDay(n);
    assert.match(md, new RegExp(`^# Day ${pad(n)} · `), `第 ${n} 天标题`);
    assert.ok(md.includes(`第 ${PLAN.days[n - 1].week} 周`), `第 ${n} 天周次`);
  }
});

const CODE_DAYS = Object.keys(DAYS).map(Number).filter(n => DAYS[n].code);

test('有代码的天：example / practice / expected 齐全，且和课程数据一致', () => {
  const codeDays = CODE_DAYS;
  assert.ok(codeDays.length > 200, `课程数据里有 ${codeDays.length} 天代码`);
  for (const n of codeDays) {
    const c = DAYS[n].code;
    const ext = path.extname(c.file);
    const dir = path.join(STUDY, `Day${pad(n)}`);
    const example = path.join(dir, `example${ext}`);
    const practice = path.join(dir, c.file);
    const expected = path.join(dir, 'expected.txt');
    assert.ok(fs.existsSync(example), `第 ${n} 天 example`);
    assert.ok(fs.existsSync(practice), `第 ${n} 天 practice`);
    assert.ok(fs.existsSync(expected), `第 ${n} 天 expected`);
    assert.strictEqual(fs.readFileSync(example, 'utf8').replace(/\n$/, ''), c.src.replace(/\n$/, ''), `第 ${n} 天 example 内容`);
    assert.strictEqual(fs.readFileSync(expected, 'utf8').replace(/\n$/, ''), norm(c.checkOutput || c.output), `第 ${n} 天 expected 内容`);
    assert.match(fs.readFileSync(practice, 'utf8'), /从这里开始一行一行敲/, `第 ${n} 天练习文件头`);
  }
});

test('没有代码的天不生成 example / practice / expected，README 说明原因', () => {
  const noCode = PLAN.days.map(d => d.n).filter(n => !DAYS[n].code);
  assert.strictEqual(noCode.length, 365 - CODE_DAYS.length);
  for (const n of noCode) {
    const dir = path.join(STUDY, `Day${pad(n)}`);
    assert.ok(!fs.existsSync(path.join(dir, 'example.py')), `第 ${n} 天不应该有 example`);
    assert.match(readDay(n), /今天没有新代码/, `第 ${n} 天说明`);
  }
});

test('README 的讲解转换没有漏掉的 HTML 块标签，代码围栏成对', () => {
  for (let n = 1; n <= 365; n++) {
    const md = readDay(n);
    const prose = proseOf(md);
    const bad = [...prose.matchAll(/<\/?(table|tr|td|th|p|ul|ol|li|b|code|pre)\b/gi)].map(m => m[0]);
    assert.deepStrictEqual(bad, [], `第 ${n} 天残留标签：${bad.slice(0, 3).join(', ')}`);
    assert.strictEqual((md.match(/^```/gm) || []).length % 2, 0, `第 ${n} 天代码围栏成对`);
  }
});

test('总目录 365 行、链接指向存在的 README', () => {
  const index = fs.readFileSync(path.join(STUDY, 'INDEX.md'), 'utf8');
  const rows = [...index.matchAll(/^- \[ \] \[Day(\d{3})[^\]]*\]\((Day\d{3}\/README\.md)\)/gm)];
  assert.strictEqual(rows.length, 365);
  assert.deepStrictEqual(rows.map(r => r[1]).sort(), Array.from({ length: 365 }, (_, i) => pad(i + 1)));
  for (const row of rows) assert.ok(fs.existsSync(path.join(STUDY, row[2])), row[2]);
});

test('生成物和课程数据没有漂移：--check 通过', () => {
  const r = spawnSync('node', [path.join(ROOT, 'scripts', 'build-study-days.js'), '--check'], { encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /一致/);
});

test('HTML → Markdown：pre 里的 <2 不被当标签，表格 / 列表 / 行内代码正常', () => {
  const html = '<table class="terms"><tr><th>名词</th><th>解释</th></tr><tr><td>版本</td><td><code>x&lt;2</code></td></tr></table>'
    + '<p>结论：<b>先看这里</b>。</p>'
    + '<ol><li>第一步：<code>uv sync</code></li><li>第二步</li></ol>'
    + '<pre>dependencies = ["langgraph>=1.3,<2"]</pre>';
  const md = htmlToMarkdown(html);
  assert.match(md, /`x<2`/);
  assert.match(md, /```\ndependencies = \["langgraph>=1\.3,<2"\]\n```/);
  assert.match(md, /\*\*先看这里\*\*/);
  assert.match(md, /1\. 第一步：`uv sync`/);
  assert.match(md, /2\. 第二步/);
  assert.match(md, /\| 名词 \| 解释 \|/);
  assert.ok(!/<(table|tr|td|th|p|ol|li|pre)\b/.test(md), '不应残留块标签');
});

test('HTML → Markdown 反例：转义后的 <T> 会被包成行内代码，而不是被 Markdown 吞掉', () => {
  const md = htmlToMarkdown('<p>泛型就是 &lt;T&gt;，不是标签。</p>');
  assert.match(md, /`<T>`/);
  assert.ok(!/<T>/.test(md.replace(/`<T>`/g, '')), '正文里不应留裸 <T>');
});

test('CLI：空文件拒绝、错误输出失败、正确输出通过、answer / status 可用', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'study-days-'));
  const env = { ...process.env, STUDY_DIR: tmp, STUDY_PROGRESS: path.join(tmp, '.progress.json'), STUDY_NO_OPEN: '1' };
  const run = (...a) => spawnSync('node', [CLI, ...a], { encoding: 'utf8', env, timeout: 120000 });
  const pyDay = CODE_DAYS.find(n => DAYS[n].code.file.endsWith('.py'));
  const c = DAYS[pyDay].code;
  const dir = path.join(tmp, `Day${pad(pyDay)}`);
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(path.join(STUDY, `Day${pad(pyDay)}`, `example${path.extname(c.file)}`), path.join(dir, c.file));

  // 空练习文件：只有注释，拒绝
  fs.writeFileSync(path.join(dir, c.file), '# 还没写\n');
  let r = run(String(pyDay), 'check');
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /还没有代码/);

  // 反例：改了输出，check 失败并指出行号
  fs.writeFileSync(path.join(dir, c.file), c.src.replace('print(', 'print("x", '));
  r = run(String(pyDay), 'check');
  assert.strictEqual(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /第 1 行开始不同/);

  // 正例：参考代码通过
  fs.writeFileSync(path.join(dir, c.file), c.src);
  r = run(String(pyDay), 'check');
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, new RegExp(`✅ 第 ${pyDay} 天通过`));

  // answer 打印参考代码；status 计数；无代码日明确说明
  assert.match(run(String(pyDay), 'answer').stdout, /参考代码/);
  assert.match(run('status').stdout, new RegExp(`代码通过 1 / ${CODE_DAYS.length}`));
  fs.mkdirSync(path.join(tmp, 'Day007'), { recursive: true });
  assert.match(run('7').stdout + run('7').stderr, /没有课程数据|没有代码练习/);
  assert.match(run('7', 'done').stdout, /已标记完成/);
  assert.match(run('status').stdout, /完成 2 \/ 365/);
});
