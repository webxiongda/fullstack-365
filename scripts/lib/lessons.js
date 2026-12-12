// 课程数据加载 + 代码运行，校验器（tests/validate-days.js）和练习命令（practice/*.js）共用
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..', '..', 'web');

// 加载 plan / project / 全部课程；返回 { PLAN, PROJECT, DAYS, VISUALS, loadErrors }
function loadLessons() {
  global.window = {};
  for (const f of ['plan', 'project', 'days', 'visuals']) require(path.join(ROOT, 'data', f + '.js'));
  const dayDir = path.join(ROOT, 'data', 'days');
  const loadErrors = [];
  if (fs.existsSync(dayDir)) for (const f of fs.readdirSync(dayDir).filter(f => /^w\d{2}\.js$/.test(f)).sort()) {
    try { require(path.join(dayDir, f)); } catch (e) { loadErrors.push(`${f}: ${e.message.split('\n')[0]}`); }
  }
  return { ...window, loadErrors };
}

// Python 解释器：优先 PYTHON 环境变量，其次 uv 管理的 3.12，最后 python3.12
let PY;
function python() {
  if (PY) return PY;
  if (process.env.PYTHON) return (PY = process.env.PYTHON);
  const r = spawnSync('uv', ['python', 'find', '3.12'], { encoding: 'utf8' });
  return (PY = r.status === 0 && r.stdout.trim() ? r.stdout.trim() : 'python3.12');
}

// 输出比对前统一：去掉 \r、行尾空白、末尾空行
const norm = s => String(s).replace(/\r/g, '').split('\n').map(l => l.replace(/\s+$/, '')).join('\n').replace(/\n+$/, '');

// 运行命令：.py 有 deps 时用 uv run --with 固定版本临时安装，和课程校验完全一致
function command(c) {
  if (c.file.endsWith('.py')) {
    if (c.deps && c.deps.length) {
      const bad = c.deps.filter(d => !/^[A-Za-z0-9_.\[\]-]+==[0-9][\w.]*$/.test(d));
      if (bad.length) return { error: `deps 必须固定版本（包名==版本）：${bad.join(', ')}` };
      return { cmd: 'uv', args: ['run', '--quiet', '--no-project', '--python', python(), ...c.deps.flatMap(d => ['--with', d]), 'python', c.file] };
    }
    return { cmd: python(), args: [c.file] };
  }
  if (c.file.endsWith('.java')) return { cmd: 'java', args: [c.file, ...(c.checkArgs || [])] };
  if (/\.(ts|mjs|js)$/.test(c.file)) return { cmd: 'node', args: [c.file] };
  return { error: `只支持 .py / .java / .ts / .mjs / .js，当前是 ${c.file}` };
}

// 在 dir 里运行 c.file；src 不为空时先把它写进去（校验器用），为空时运行 dir 里已有的文件（练习用）
// 返回 { error } 或 { status, stdout, stderr, actual, expect, same }
function runCode(c, { dir, src } = {}) {
  dir = dir || fs.mkdtempSync(path.join(os.tmpdir(), 'lesson-'));
  if (src !== undefined) fs.writeFileSync(path.join(dir, c.file), src);
  const cm = command(c);
  if (cm.error) return { error: cm.error };
  const r = spawnSync(cm.cmd, cm.args, { cwd: dir, encoding: 'utf8', timeout: 120000,
    env: { ...process.env, PYTHONHASHSEED: '0', PYTHONDONTWRITEBYTECODE: '1', ...(c.env_vars || {}) } });
  if (r.error) return { error: `运行失败：${r.error.message}` };
  const actual = norm((r.stdout || '') + (c.stderr ? r.stderr || '' : ''));
  const expect = norm(c.checkOutput || c.output || '');
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '', actual, expect, same: actual === expect };
}

module.exports = { ROOT, loadLessons, python, norm, command, runCode };
