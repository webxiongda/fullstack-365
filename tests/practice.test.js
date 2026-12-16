// 练习命令 practice/day.js 的自测：node --test tests/practice.test.js
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { loadLessons } = require('../scripts/lib/lessons');

const CLI = path.join(__dirname, '..', 'practice', 'day.js');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'practice-'));
const env = { ...process.env, PRACTICE_DIR: dir, PRACTICE_NO_OPEN: '1' };
const run = (...a) => spawnSync('node', [CLI, ...a], { encoding: 'utf8', env, timeout: 120000 });
const { DAYS } = loadLessons();
const pyDay = Object.keys(DAYS).map(Number).find(n => DAYS[n].code && DAYS[n].code.file.endsWith('.py'));
const file = path.join(dir, `day${String(pyDay).padStart(3, '0')}`, DAYS[pyDay].code.file);

test('越界天数、没有代码的天、没写代码就 check、没 check 就看答案：都拒绝', () => {
  assert.strictEqual(run('999').status, 1);
  assert.match(run('7').stderr, /没有代码练习/);
  assert.strictEqual(run(String(pyDay)).status, 0);
  assert.ok(fs.existsSync(file), '应创建练习文件');
  assert.match(run(String(pyDay), 'check').stderr, /还没有代码/);
  assert.match(run(String(pyDay), 'answer').stderr, /先自己写/);
});

test('反例：输出不对时 check 失败并指出第几行', () => {
  fs.writeFileSync(file, DAYS[pyDay].code.src.replace('print(', 'print("x", '));
  const r = run(String(pyDay), 'check');
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout, /第 1 行开始不同/);
});

test('正例：写对后 check 通过，再次 start 不覆盖，answer 可看，status 计数', () => {
  fs.writeFileSync(file, DAYS[pyDay].code.src);
  const r = run(String(pyDay), 'check');
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, new RegExp(`✅ 第 ${pyDay} 天通过`));
  run(String(pyDay));
  assert.strictEqual(fs.readFileSync(file, 'utf8'), DAYS[pyDay].code.src);
  assert.match(run(String(pyDay), 'answer').stdout, /参考代码/);
  assert.match(run('status').stdout, /已通过 1 \//);
});
