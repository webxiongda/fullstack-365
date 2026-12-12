#!/usr/bin/env node
// 生成 web/data/days/index.js：每个课程文件覆盖哪些天 + 内容哈希 + 全部回忆卡。
// 网页启动只加载这个小索引，打开某天时再按需下载对应的 wXX.js?v=<哈希>（文件变了地址就变，浏览器可以放心长期缓存）。
// 用法：node scripts/build-index.js（deploy.sh 会自动执行）
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const DIR = path.join(__dirname, '..', 'web', 'data', 'days');

const files = [], recall = {};
for (const f of fs.readdirSync(DIR).filter(f => /^w\d{2}\.js$/.test(f)).sort()) {
  global.window = { DAYS: {}, VISUALS: {} };
  delete require.cache[require.resolve(path.join(DIR, f))];
  require(path.join(DIR, f));
  const ns = Object.keys(window.DAYS).map(Number).sort((a, b) => a - b);
  if (!ns.length) continue;
  const hash = crypto.createHash('sha256').update(fs.readFileSync(path.join(DIR, f))).digest('hex').slice(0, 10);
  files.push([f.replace(/\.js$/, ''), ns[0], ns.at(-1), hash]);
  for (const n of ns) recall[n] = window.DAYS[n].recall || [];
}
// 检查文件之间的天数不重叠
files.forEach((a, i) => files.slice(i + 1).forEach(b => {
  if (a[1] <= b[2] && b[1] <= a[2]) throw new Error(`${a[0]} 和 ${b[0]} 的天数范围重叠`);
}));
const out = `// 自动生成，不要手改：node scripts/build-index.js\nwindow.DAY_INDEX = ${JSON.stringify({ files, recall })};\n`;
fs.writeFileSync(path.join(DIR, 'index.js'), out);
console.log(`index.js：${files.length} 个文件，${Object.keys(recall).length} 天的回忆卡，${(Buffer.byteLength(out) / 1024).toFixed(0)} KB`);
