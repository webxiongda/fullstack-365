#!/usr/bin/env node
// 发布包工具（deploy.sh 调用，tests/release.test.js、tests/deploy.test.js 自测）
//   node scripts/release.js build <空目录> [--site 路径] [--port 8090] [--api-port 3005] [--app fullstack365]
//       把 web/ 里要上线的文件复制过去；首页引用的 js / css 加 ?v=<内容哈希>（配合 Nginx 长期缓存）；
//       生成 Nginx 配置 nginx.conf 和全部文件的 sha256 清单 MANIFEST.sha256（服务器按清单逐个校验）
//   node scripts/release.js delta <发布目录> <服务器文件哈希列表> <输出 .tgz>
//       和服务器上现有文件比对，只把有变化的文件（加上清单）打进变更包，打印变化的文件数
// 环境变量 RELEASE_SRC 可以换掉源目录（默认 web/），只给自测用
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const SRC = process.env.RELEASE_SRC || path.join(__dirname, '..', 'web');
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const fail = msg => { console.error('❌ ' + msg); process.exit(1); };

// 要上线的文件：web/ 根目录的 html / js / css / json，data/ 和 data/days/ 下的 js（SPEC.md、data-store/ 不上线）
function sourceFiles() {
  const pick = (dir, re) => fs.readdirSync(path.join(SRC, dir)).filter(f => re.test(f) && fs.statSync(path.join(SRC, dir, f)).isFile()).sort().map(f => (dir ? dir + '/' : '') + f);
  return [...pick('', /\.(html|js|css|json)$/), ...pick('data', /\.js$/), ...pick('data/days', /\.js$/)];
}

// 课程索引和回忆卡索引里的哈希必须和文件一致，否则浏览器会长期缓存旧内容
function checkDayIndex() {
  const txt = fs.readFileSync(path.join(SRC, 'data/days/index.js'), 'utf8');
  const idx = JSON.parse(txt.slice(txt.indexOf('=') + 1).trim().replace(/;$/, ''));
  for (const [f, , , hash] of idx.files) {
    const real = sha(fs.readFileSync(path.join(SRC, 'data/days', f + '.js'))).slice(0, 10);
    if (hash !== real) fail(`${f}.js 的哈希和课程索引不一致，请先运行 node scripts/build-index.js`);
  }
  const recallReal = sha(fs.readFileSync(path.join(SRC, 'data/days/recall.js'))).slice(0, 10);
  if (idx.recallHash !== recallReal) fail(`recall.js 的哈希和课程索引不一致，请先运行 node scripts/build-index.js`);
}

// 首页里的本地 js / css 引用加 ?v=<内容哈希>；引用了不存在的文件直接报错
function versioned(html, list) {
  return html.replace(/(<(?:script|link)\b[^>]*?\s(?:src|href)=")([^"?#:]+\.(?:js|css))(")/g, (m, a, p, b) => {
    if (!list.includes(p)) fail(`index.html 引用了 ${p}，但它不在发布文件里`);
    return a + p + '?v=' + sha(fs.readFileSync(path.join(SRC, p))).slice(0, 10) + b;
  });
}

function nginxConf({ app, site, port, apiPort }) {
  const H = JSON.parse(fs.readFileSync(path.join(SRC, 'security-headers.json'), 'utf8'));
  const sec = Object.entries(H).map(([k, v]) => `        add_header ${k} "${v}" always;`).join('\n');
  const cc = `$${app.replace(/\W/g, '_')}_cache_control`;
  return `# 自动生成：scripts/release.js（每次部署覆盖，不要手改）
# 带 ?v=<内容哈希> 的资源内容变了地址就变，可以长期缓存；首页和不带版本号的资源每次回源校验
map $arg_v ${cc} {
    ""      "no-cache";
    default "public, max-age=31536000, immutable";
}
server {
    listen ${port};
    server_name _;
    root ${site};
    charset utf-8;
    server_tokens off;
    access_log /www/wwwlogs/${app}.access.log;
    error_log  /www/wwwlogs/${app}.error.log;

    location = / {
        try_files /index.html =404;
        add_header Cache-Control "no-cache" always;
${sec}
    }
    location = /index.html {
        add_header Cache-Control "no-cache" always;
${sec}
    }
    location = /server.js { return 404; }
    # 只放行前端用到的 js / css
    location ~ ^/[A-Za-z0-9_./-]+\\.(js|css)$ {
        add_header Cache-Control ${cc} always;
${sec}
    }
    location /api/ai/ {
        proxy_pass http://127.0.0.1:${apiPort};
        proxy_set_header X-Real-IP $remote_addr;
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 150s;
        client_max_body_size 128k;
    }
    location /api/ {
        proxy_pass http://127.0.0.1:${apiPort};
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        client_max_body_size 3m;
    }
    # 其他路径（清单、配置、json 等）一律 404
    location / { return 404; }
}
`;
}

function build(out, opts) {
  if (!out) fail('用法：node scripts/release.js build <空目录>');
  if (fs.existsSync(out) && fs.readdirSync(out).length) fail(`输出目录不是空的：${out}`);
  checkDayIndex();
  const list = sourceFiles();
  for (const f of list) {
    fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true });
    if (f === 'index.html') fs.writeFileSync(path.join(out, f), versioned(fs.readFileSync(path.join(SRC, f), 'utf8'), list));
    else fs.writeFileSync(path.join(out, f), fs.readFileSync(path.join(SRC, f)));
  }
  fs.writeFileSync(path.join(out, 'nginx.conf'), nginxConf(opts));
  const all = [...list, 'nginx.conf'].sort();
  const manifest = all.map(f => `${sha(fs.readFileSync(path.join(out, f)))}  ./${f}`).join('\n') + '\n';
  fs.writeFileSync(path.join(out, 'MANIFEST.sha256'), manifest);
  const bytes = all.reduce((s, f) => s + fs.statSync(path.join(out, f)).size, 0);
  console.log(`发布包：${all.length} 个文件，${(bytes / 1024 / 1024).toFixed(1)} MB → ${out}`);
}

function delta(rel, remoteSums, outTgz) {
  if (!rel || !remoteSums || !outTgz) fail('用法：node scripts/release.js delta <发布目录> <服务器文件哈希列表> <输出 .tgz>');
  const remote = new Set(fs.readFileSync(remoteSums, 'utf8').split('\n').map(l => l.trim()).filter(l => /^[0-9a-f]{64} {2}\.\//.test(l)));
  const local = fs.readFileSync(path.join(rel, 'MANIFEST.sha256'), 'utf8').split('\n').filter(Boolean);
  const changed = local.filter(l => !remote.has(l)).map(l => l.slice(66));
  const listFile = outTgz + '.list';
  fs.writeFileSync(listFile, ['./MANIFEST.sha256', ...changed].join('\n') + '\n');
  // macOS 的 tar 默认会带上扩展属性和 ._ 文件，Linux 上解压会报警告，这里关掉
  const r = spawnSync('tar', ['--no-xattrs', '-czf', outTgz, '-C', rel, '-T', listFile], { encoding: 'utf8', env: { ...process.env, COPYFILE_DISABLE: '1' } });
  fs.rmSync(listFile, { force: true });
  if (r.status !== 0) fail('打包失败：' + r.stderr);
  console.log(changed.length);
}

const [cmd, ...args] = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
if (cmd === 'build') build(args[0], { site: opt('--site', '/www/wwwroot/fullstack365'), port: opt('--port', '8090'), apiPort: opt('--api-port', '3005'), app: opt('--app', 'fullstack365') });
else if (cmd === 'delta') delta(args[0], args[1], args[2]);
else fail('用法：node scripts/release.js build <空目录> | delta <发布目录> <服务器文件哈希列表> <输出 .tgz>');
