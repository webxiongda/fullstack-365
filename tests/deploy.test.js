// 服务器端部署脚本自测：node --test tests/deploy.test.js
// 用假的 nginx / pm2 / curl 在本地临时目录里跑 scripts/remote/*.sh（和 deploy.sh 发给服务器的是同一份），
// 覆盖：增量部署成功、上传损坏、服务器文件被改过、Nginx 配置测试失败、健康检查失败自动回滚、手动回滚
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const RELEASE = path.join(ROOT, 'scripts', 'release.js');
const REMOTE = path.join(ROOT, 'scripts', 'remote');
const APP = 'fullstack365';
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
// 目录里每个文件的 "sha256  ./路径"，和服务器上 find | sha256sum 的输出格式一致
const sums = d => walk(d).map(f => `${sha(f)}  ./${path.relative(d, f)}`).sort().join('\n') + '\n';
const tree = d => Object.fromEntries(walk(d).map(f => [path.relative(d, f), sha(f)]));

const STUBS = {
  nginx: 'echo "nginx $*" >> "$STUB_LOG"\nif [ "$1" = "-t" ]; then grep -q BROKEN_CONF "$STUB_CONF" 2>/dev/null && { echo "nginx: [emerg] unexpected token"; exit 1; }; echo "test is successful"; fi\nexit 0',
  pm2: 'echo "pm2 $*" >> "$STUB_LOG"\nexit 0',
  curl: 'echo "curl $*" >> "$STUB_LOG"\n[ -f "$STUB_SITE/index.html" ] || exit 22\ngrep -q BROKEN_SERVER "$STUB_SITE/server.js" 2>/dev/null && exit 22\nexit 0',
  sleep: 'exit 0',
  'firewall-cmd': 'exit 0',
};

function env() {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'fs365-deploy-'));
  const e = { T, BIN: path.join(T, 'bin'), WORK: path.join(T, 'work'), SITE: path.join(T, 'www', APP), DATA: path.join(T, 'www', APP + '-data'), CONF: path.join(T, 'nginx', APP + '.conf'), LOG: path.join(T, 'calls.log') };
  for (const d of [e.BIN, e.WORK, path.dirname(e.SITE), path.dirname(e.CONF)]) fs.mkdirSync(d, { recursive: true });
  for (const [name, body] of Object.entries(STUBS)) fs.writeFileSync(path.join(e.BIN, name), '#!/bin/bash\n' + body + '\n', { mode: 0o755 });
  fs.writeFileSync(e.CONF, '# 旧的 nginx 配置\n');
  return e;
}

// 从 web/ 的一份副本出包（edit 可以改副本里的文件），site 参数决定 nginx.conf 里的 root
function release(e, out, edit) {
  let src;
  if (edit) {
    src = path.join(fs.mkdtempSync(path.join(e.T, 'src-')), 'web');
    fs.cpSync(path.join(ROOT, 'web'), src, { recursive: true, filter: f => !f.includes('data-store') });
    edit(src);
  }
  const r = spawnSync('node', [RELEASE, 'build', out, '--site', e.SITE], { encoding: 'utf8', env: { ...process.env, ...(src ? { RELEASE_SRC: src } : {}) } });
  assert.strictEqual(r.status, 0, r.stderr);
  return out;
}
// 改发布包里的一个文件，同时更新清单（模拟"内容合法但有问题"的版本）
function patch(rel, file, fn) {
  const p = path.join(rel, file), m = path.join(rel, 'MANIFEST.sha256');
  fs.writeFileSync(p, fn(fs.readFileSync(p, 'utf8')));
  fs.writeFileSync(m, fs.readFileSync(m, 'utf8').split('\n').map(l => (l.endsWith('  ./' + file) ? `${sha(p)}  ./${file}` : l)).join('\n'));
}
// 和 deploy.sh 一样：按服务器现有文件算变更包，base64 后放进分片目录
function upload(e, rel, corrupt) {
  fs.writeFileSync(path.join(e.WORK, 'remote.sums'), fs.existsSync(e.SITE) ? sums(e.SITE) : '');
  const tgz = path.join(e.WORK, 'delta.tgz');
  const r = spawnSync('node', [RELEASE, 'delta', rel, path.join(e.WORK, 'remote.sums'), tgz], { encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stderr);
  const parts = path.join(e.WORK, APP + '.parts');
  fs.mkdirSync(parts, { recursive: true });
  const b64 = fs.readFileSync(tgz).toString('base64');
  fs.writeFileSync(path.join(parts, '0000'), corrupt ? b64.slice(0, -40) : b64);
  return { changed: +r.stdout.trim(), sum: sha(tgz) };
}
function remote(e, script, vars = {}) {
  const head = Object.entries({ APP, SITE: e.SITE, DATA: e.DATA, PORT: 8090, API_PORT: 3005, CONF: e.CONF, WORK: e.WORK, HEALTH_TRIES: 2, ...vars }).map(([k, v]) => `${k}='${v}'`).join('\n');
  const file = path.join(e.WORK, 'run.sh');
  fs.writeFileSync(file, head + '\n' + fs.readFileSync(path.join(REMOTE, 'lib.sh'), 'utf8') + fs.readFileSync(path.join(REMOTE, script), 'utf8'));
  const r = spawnSync('bash', [file], { encoding: 'utf8', env: { ...process.env, PATH: `${e.BIN}:${process.env.PATH}`, STUB_LOG: e.LOG, STUB_CONF: e.CONF, STUB_SITE: e.SITE } });
  return { status: r.status, out: r.stdout + r.stderr, log: fs.existsSync(e.LOG) ? fs.readFileSync(e.LOG, 'utf8') : '' };
}
// 线上旧版本（和现在服务器上一样是老格式：没有清单和 nginx.conf）：样式和现在不同，还多一个早就删掉的文件
function oldSite(e) {
  release(e, e.SITE, src => fs.appendFileSync(path.join(src, 'app.css'), '\n/* 旧版本 */\n'));
  for (const f of ['MANIFEST.sha256', 'nginx.conf']) fs.rmSync(path.join(e.SITE, f));
  fs.writeFileSync(path.join(e.SITE, 'old-only.js'), '// 旧文件');
  return tree(e.SITE);
}

test('增量部署：只传变化的文件，服务器还原出完整新版本，删掉多余文件，换配置并重启', () => {
  const e = env(), before = oldSite(e);
  const rel = release(e, path.join(e.T, 'rel'));
  const { changed, sum } = upload(e, rel);
  assert.ok(changed > 0 && changed <= 4, `应只传少量文件，实际 ${changed} 个`);
  const r = remote(e, 'activate.sh', { SUM: sum });
  assert.strictEqual(r.status, 0, r.out);
  assert.deepStrictEqual(tree(e.SITE), tree(rel), '线上文件和发布包完全一致');
  assert.deepStrictEqual(tree(e.SITE + '-bak'), before, '旧版本完整留在 -bak');
  assert.strictEqual(fs.readFileSync(e.CONF, 'utf8'), fs.readFileSync(path.join(rel, 'nginx.conf'), 'utf8'));
  assert.match(r.log, new RegExp(`pm2 start ${e.SITE}/server.js --name ${APP}`));
  assert.match(r.log, /nginx -s reload/);
  assert.ok(!fs.existsSync(path.join(e.WORK, APP + '.parts')) && !fs.existsSync(e.SITE + '-new'), '临时文件已清理');
});

test('反例：上传的分片不完整，校验失败，线上版本和配置都不动', () => {
  const e = env(), before = oldSite(e);
  const { sum } = upload(e, release(e, path.join(e.T, 'rel')), true);
  const r = remote(e, 'activate.sh', { SUM: sum });
  assert.notStrictEqual(r.status, 0);
  assert.match(r.out, /变更包校验失败/);
  assert.deepStrictEqual(tree(e.SITE), before);
  assert.strictEqual(fs.readFileSync(e.CONF, 'utf8'), '# 旧的 nginx 配置\n');
  assert.doesNotMatch(r.log, /pm2 start/);
});

test('反例：算完变更包后服务器文件被改过，按清单校验失败，不切换', () => {
  const e = env(); oldSite(e);
  const { sum } = upload(e, release(e, path.join(e.T, 'rel')));
  fs.appendFileSync(path.join(e.SITE, 'data', 'plan.js'), '\n// 有人在服务器上改过\n');
  const before = tree(e.SITE);
  const r = remote(e, 'activate.sh', { SUM: sum });
  assert.strictEqual(r.status, 1);
  assert.match(r.out, /文件校验失败/);
  assert.deepStrictEqual(tree(e.SITE), before);
  assert.ok(!fs.existsSync(e.SITE + '-new'));
});

test('反例：新 Nginx 配置测试不通过，恢复原配置，不切换', () => {
  const e = env(), before = oldSite(e);
  const rel = release(e, path.join(e.T, 'rel'));
  patch(rel, 'nginx.conf', s => s + '\nBROKEN_CONF\n');
  const r = remote(e, 'activate.sh', { SUM: upload(e, rel).sum });
  assert.strictEqual(r.status, 1);
  assert.match(r.out, /Nginx 配置测试失败/);
  assert.strictEqual(fs.readFileSync(e.CONF, 'utf8'), '# 旧的 nginx 配置\n', '坏配置不能留在磁盘上');
  assert.deepStrictEqual(tree(e.SITE), before);
  assert.doesNotMatch(r.log, /nginx -s reload/);
});

test('反例：切换后健康检查失败，自动回滚到上一个版本和原配置', () => {
  const e = env(), before = oldSite(e);
  const rel = release(e, path.join(e.T, 'rel'));
  patch(rel, 'server.js', s => s + '\n// BROKEN_SERVER\n');
  const r = remote(e, 'activate.sh', { SUM: upload(e, rel).sum });
  assert.strictEqual(r.status, 1);
  assert.match(r.out, /自动回滚/);
  assert.match(r.out, /已回滚，线上是上一个版本/);
  assert.deepStrictEqual(tree(e.SITE), before);
  assert.strictEqual(fs.readFileSync(e.CONF, 'utf8'), '# 旧的 nginx 配置\n');
  assert.match(fs.readFileSync(path.join(e.SITE + '-failed', 'server.js'), 'utf8'), /BROKEN_SERVER/);
});

test('手动回滚：线上和上一个版本互换，再执行一次换回来', () => {
  const e = env(), old = oldSite(e);
  const rel = release(e, path.join(e.T, 'rel'));
  assert.strictEqual(remote(e, 'activate.sh', { SUM: upload(e, rel).sum }).status, 0);
  const r1 = remote(e, 'rollback.sh');
  assert.strictEqual(r1.status, 0, r1.out);
  assert.deepStrictEqual(tree(e.SITE), old);
  assert.deepStrictEqual(tree(e.SITE + '-bak'), tree(rel));
  const conf = fs.readFileSync(path.join(rel, 'nginx.conf'), 'utf8');
  assert.strictEqual(fs.readFileSync(e.CONF, 'utf8'), conf, '老版本没有自带配置，继续用当前配置');
  fs.writeFileSync(e.CONF, '# 被别人改过的配置\n');
  const r2 = remote(e, 'rollback.sh');
  assert.strictEqual(r2.status, 0, r2.out);
  assert.deepStrictEqual(tree(e.SITE), tree(rel));
  assert.strictEqual(fs.readFileSync(e.CONF, 'utf8'), conf, '换回新版本时装上它自带的配置');
  fs.rmSync(e.SITE + '-bak', { recursive: true });
  const r3 = remote(e, 'rollback.sh');
  assert.strictEqual(r3.status, 1);
  assert.match(r3.out, /没有可回滚的版本/);
});
