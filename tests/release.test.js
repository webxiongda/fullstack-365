// 发布包自测：node --test tests/release.test.js
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const CLI = path.join(ROOT, 'scripts', 'release.js');
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const tmp = p => fs.mkdtempSync(path.join(os.tmpdir(), p));
const build = (out, env = {}) => spawnSync('node', [CLI, 'build', out, '--site', '/srv/fs365', '--port', '8099', '--api-port', '3999'], { encoding: 'utf8', env: { ...process.env, ...env } });

const rel = path.join(tmp('fs365-rel-'), 'out');
const r0 = build(rel);

test('发布包：首页引用的 js / css 都带上和内容一致的 ?v= 哈希', () => {
  assert.strictEqual(r0.status, 0, r0.stderr);
  const html = fs.readFileSync(path.join(rel, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))\?v=([0-9a-f]{10})"/g)];
  assert.ok(refs.length >= 10, '首页应引用至少 10 个脚本和样式');
  for (const [, p, v] of refs) assert.strictEqual(v, sha(path.join(rel, p)).slice(0, 10), p);
  assert.doesNotMatch(html, /(?:src|href)="(?!data:)[^"?]+\.(?:js|css)"/, '还有没加版本号的本地资源');
  // 根目录和 data/ 下的前端脚本都要被首页引用（data/days/ 下的课程按需加载，server.js 是服务端）
  const front = fs.readdirSync(rel).filter(f => f.endsWith('.js') && f !== 'server.js').concat(fs.readdirSync(path.join(rel, 'data')).filter(f => f.endsWith('.js')).map(f => 'data/' + f));
  assert.deepStrictEqual(front.filter(f => !refs.some(([, p]) => p === f)), [], '这些脚本上线了但首页没引用');
});

test('发布包：清单覆盖全部文件且哈希正确，开发文件不上线', () => {
  const lines = fs.readFileSync(path.join(rel, 'MANIFEST.sha256'), 'utf8').trim().split('\n');
  const listed = lines.map(l => l.slice(66));
  for (const l of lines) assert.strictEqual(l.slice(0, 64), sha(path.join(rel, l.slice(66))), l);
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const actual = walk(rel).map(f => './' + path.relative(rel, f)).filter(f => f !== './MANIFEST.sha256').sort();
  assert.deepStrictEqual(listed, actual);
  for (const f of ['./server.js', './state.js', './nginx.conf', './security-headers.json', './data/days/index.js', './data/days/recall.js', './data/days/w52.js']) assert.ok(listed.includes(f), f);
  assert.ok(!listed.some(f => /SPEC\.md|data-store/.test(f)), '开发文件不应上线');
});

test('Nginx 配置：首页不缓存、带版本号的资源长期缓存、安全头和本地开发一致、其余路径 404', () => {
  const conf = fs.readFileSync(path.join(rel, 'nginx.conf'), 'utf8');
  assert.match(conf, /listen 8099;/);
  assert.match(conf, /root \/srv\/fs365;/);
  assert.match(conf, /proxy_pass http:\/\/127\.0\.0\.1:3999;/);
  assert.match(conf, /default "public, max-age=31536000, immutable";/);
  assert.match(conf, /location = \/server\.js \{ return 404; \}/);
  assert.match(conf, /location \/ \{ return 404; \}/);
  const headers = JSON.parse(fs.readFileSync(path.join(ROOT, 'web', 'security-headers.json'), 'utf8'));
  for (const [k, v] of Object.entries(headers)) assert.strictEqual(conf.split(`add_header ${k} "${v}" always;`).length - 1, 3, k + ' 应出现在首页、index.html、静态资源 3 个 location');
  assert.strictEqual((conf.match(/\{/g) || []).length, (conf.match(/\}/g) || []).length, '花括号不配对');
});

test('反例：课程改了没重建索引、输出目录不是空的，都拒绝出包', () => {
  const src = path.join(tmp('fs365-src-'), 'web');
  fs.cpSync(path.join(ROOT, 'web'), src, { recursive: true, filter: f => !f.includes('data-store') });
  fs.appendFileSync(path.join(src, 'data/days/w04.js'), '\n// 改了一下\n');
  const r = build(path.join(tmp('fs365-rel-'), 'out'), { RELEASE_SRC: src });
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /w04\.js 的哈希和课程索引不一致/);
  const r2 = build(rel);
  assert.strictEqual(r2.status, 1);
  assert.match(r2.stderr, /输出目录不是空的/);
});

test('变更包：只打包和服务器不同的文件，清单总在里面', () => {
  const lines = fs.readFileSync(path.join(rel, 'MANIFEST.sha256'), 'utf8').trim().split('\n');
  const remote = path.join(tmp('fs365-remote-'), 'sums');
  // 服务器上：app.css 内容不同，少了 state.js，多了一个旧文件
  fs.writeFileSync(remote, lines.filter(l => !l.endsWith('./state.js')).map(l => (l.endsWith('./app.css') ? '0'.repeat(64) + l.slice(64) : l)).concat(['f'.repeat(64) + '  ./old.js', '']).join('\n'));
  const tgz = path.join(path.dirname(remote), 'delta.tgz');
  const r = spawnSync('node', [CLI, 'delta', rel, remote, tgz], { encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(r.stdout.trim(), '2');
  const names = spawnSync('tar', ['-tzf', tgz], { encoding: 'utf8' }).stdout.trim().split('\n').sort();
  assert.deepStrictEqual(names, ['./MANIFEST.sha256', './app.css', './state.js']);
});

test('反例：回忆卡 recall.js 改了没重建索引，拒绝出包', () => {
  const src = path.join(tmp('fs365-src-'), 'web');
  fs.cpSync(path.join(ROOT, 'web'), src, { recursive: true, filter: f => !f.includes('data-store') });
  fs.appendFileSync(path.join(src, 'data/days/recall.js'), '\n// 改了一下\n');
  const r = build(path.join(tmp('fs365-rel-'), 'out'), { RELEASE_SRC: src });
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /recall\.js 的哈希和课程索引不一致/);
});
