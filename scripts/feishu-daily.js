#!/usr/bin/env node
// 飞书每日打卡：把 365 天课程同步成飞书文档 + 多维表格打卡表，并配置每天 11:00 的飞书云端推送。
//   node scripts/feishu-daily.js setup                 创建飞书文件夹 + 打卡表（已存在则跳过）
//   node scripts/feishu-daily.js docs [--from N] [--to M] [--force]
//                                                      生成每天的飞书文档并写入打卡表（断点续传；--force 重建文档）
//   node scripts/feishu-daily.js workflows             创建并启用 11:00 推送 + 22:00 未打卡提醒
//   node scripts/feishu-daily.js today [--day N]       预览今天（或第 N 天）会推送什么，不联网
//   node scripts/feishu-daily.js status                看同步进度
// 依赖已登录的 lark-cli（user 身份）；飞书资源 token 存在 .feishu/state.json（不进 Git）。
'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const F = require('./lib/feishu-daily');

const WORK = process.env.FEISHU_DAILY_DIR || path.join(F.ROOT, '.feishu');
const STATE = path.join(WORK, 'state.json');
const OPEN_ID = process.env.FEISHU_OPEN_ID || 'ou_b7f556aece665c23c2b76f67d0af002d';
const FOLDER_NAME = 'Fullstack 365 · 每日学习打卡';
const BASE_NAME = 'Fullstack 365 打卡表';

const args = process.argv.slice(2);
const cmd = args[0];
const opt = name => {
  const i = args.indexOf(`--${name}`);
  return i > -1 ? args[i + 1] : undefined;
};
const flag = name => args.includes(`--${name}`);

function loadState() {
  try {
    return JSON.parse(fs.readFileSync(STATE, 'utf8'));
  } catch {
    return { docs: {}, records: {} };
  }
}
function saveState(s) {
  fs.mkdirSync(WORK, { recursive: true });
  fs.writeFileSync(STATE, JSON.stringify(s, null, 2) + '\n');
}

const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

// 调 lark-cli，返回 data；失败按退避重试（飞书接口偶发限流 99991400）
function lark(argv, { retries = 6 } = {}) {
  for (let attempt = 1; ; attempt++) {
    const r = spawnSync('lark-cli', [...argv, '--as', 'user'], { cwd: WORK, encoding: 'utf8', maxBuffer: 64 << 20 });
    let out;
    try {
      out = JSON.parse(r.stdout);
    } catch {
      out = { ok: false, error: { message: (r.stderr || r.stdout || '').slice(0, 500) } };
    }
    if (out.ok) return out.data;
    const msg = (out.error && out.error.message) || JSON.stringify(out).slice(0, 500);
    if (attempt >= retries) throw new Error(`lark-cli ${argv.slice(0, 2).join(' ')} 失败：${msg}`);
    const wait = /frequency|rate/i.test(msg) ? attempt * 5000 : attempt * 2000;
    console.error(`  第 ${attempt} 次失败，${wait / 1000}s 后重试：${msg.split('\n')[0].slice(0, 200)}`);
    sleep(wait);
  }
}

function setup() {
  const s = loadState();
  if (!s.folderToken) {
    const d = lark(['drive', '+create-folder', '--name', FOLDER_NAME]);
    Object.assign(s, { folderToken: d.folder_token, folderUrl: d.url });
    saveState(s);
    console.log(`已创建文件夹：${d.url}`);
  }
  if (!s.baseToken) {
    const d = lark([
      'base', '+base-create', '--name', BASE_NAME, '--folder-token', s.folderToken, '--time-zone', 'Asia/Shanghai',
      '--table-name', F.TABLE_NAME, '--fields', JSON.stringify(F.BASE_FIELDS),
    ]);
    Object.assign(s, { baseToken: d.base.base_token, baseUrl: d.base.url });
    saveState(s);
    console.log(`已创建打卡表：${d.base.url}`);
  }
  if (!s.tableId || !s.fields) {
    const t = lark(['base', '+table-list', '--base-token', s.baseToken]);
    const table = (t.tables || t.items || []).find(x => x.name === F.TABLE_NAME);
    if (!table) throw new Error(`打卡表里找不到数据表「${F.TABLE_NAME}」`);
    s.tableId = table.id || table.table_id;
    const f = lark(['base', '+field-list', '--base-token', s.baseToken, '--table-id', s.tableId]);
    s.fields = Object.fromEntries((f.fields || f.items).map(x => [x.name, x.id || x.field_id]));
    saveState(s);
  }
  // 已有的记录（重复跑 setup / docs 时按「第几天」对上，不重复建行）
  const list = listRecords(s);
  for (const [n, id] of list) s.records[n] = id;
  saveState(s);
  console.log(`文件夹：${s.folderUrl}\n打卡表：${s.baseUrl}\n数据表：${s.tableId}，字段 ${Object.keys(s.fields).length} 个，已有记录 ${list.length} 条`);
  return s;
}

function listRecords(s) {
  const file = '_records.ndjson';
  const r = spawnSync('lark-cli', [
    'base', '+record-list', '--base-token', s.baseToken, '--table-id', s.tableId, '--field-id', '第几天',
    '--format', 'ndjson', '--output', file, '--overwrite', '--as', 'user',
  ], { cwd: WORK, encoding: 'utf8' });
  let manifest;
  try {
    manifest = JSON.parse(r.stdout);
  } catch {
    throw new Error(`读取打卡表记录失败：${(r.stderr || r.stdout).slice(0, 300)}`);
  }
  if (manifest.ok === false || manifest.has_more) throw new Error(`读取打卡表记录失败：${r.stdout.slice(0, 300)}`);
  const p = path.join(WORK, file);
  const rows = fs.existsSync(p) ? fs.readFileSync(p, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];
  for (const f of [p, manifest.manifest_file]) if (f) fs.rmSync(f, { force: true });
  return rows.map(r => [Number(r['第几天'] ?? (r.fields && r.fields['第几天'])), r.record_id]).filter(([n, id]) => n && id);
}

function writeRecords(s, days) {
  const create = days.filter(n => !s.records[n]);
  const update = days.filter(n => s.records[n]);
  for (let i = 0; i < create.length; i += 100) {
    const batch = create.slice(i, i + 100);
    const json = { create_records: batch.map(n => F.recordOf(F.dayInfo(n), s.docs[n] && s.docs[n].url)) };
    fs.writeFileSync(path.join(WORK, '_batch.json'), JSON.stringify(json));
    const d = lark(['base', '+record-batch-create', '--base-token', s.baseToken, '--table-id', s.tableId, '--json', '@./_batch.json']);
    const ids = d.record_id_list || (d.records || []).map(r => r.record_id);
    if (!ids || ids.length !== batch.length) throw new Error(`新建记录返回数量不对：${JSON.stringify(d).slice(0, 300)}`);
    batch.forEach((n, k) => (s.records[n] = ids[k]));
    saveState(s);
  }
  for (let i = 0; i < update.length; i += 100) {
    const batch = update.slice(i, i + 100);
    // 只覆盖课程信息，不动「已打卡」「打卡心得」
    const json = { update_records: Object.fromEntries(batch.map(n => [s.records[n], F.recordOf(F.dayInfo(n), s.docs[n] && s.docs[n].url)])) };
    fs.writeFileSync(path.join(WORK, '_batch.json'), JSON.stringify(json));
    lark(['base', '+record-batch-update', '--base-token', s.baseToken, '--table-id', s.tableId, '--json', '@./_batch.json']);
  }
  fs.rmSync(path.join(WORK, '_batch.json'), { force: true });
  console.log(`打卡表：新建 ${create.length} 条，更新 ${update.length} 条`);
}

function docs() {
  const s = setup();
  const from = Number(opt('from') || 1);
  const to = Number(opt('to') || F.totalDays());
  const force = flag('force');
  const days = [];
  for (let n = from; n <= to; n++) days.push(n);
  let made = 0;
  for (const n of days) {
    if (s.docs[n] && !force) continue;
    const info = F.dayInfo(n);
    if (s.docs[n]) lark(['drive', '+delete', '--file-token', s.docs[n].token, '--type', 'docx', '--yes']);
    fs.writeFileSync(path.join(WORK, '_doc.md'), F.toFeishuMarkdown(F.readReadme(n), info, { baseUrl: s.baseUrl }));
    const d = lark(['docs', '+create', '--doc-format', 'markdown', '--parent-token', s.folderToken, '--title', info.docTitle, '--content', '@./_doc.md']);
    s.docs[n] = { token: d.document.document_id, url: d.document.url };
    saveState(s);
    made++;
    console.log(`${info.docTitle} → ${d.document.url}`);
    sleep(1000);
  }
  fs.rmSync(path.join(WORK, '_doc.md'), { force: true });
  console.log(`文档：本次新建 ${made} 篇，共 ${Object.keys(s.docs).length} 篇`);
  writeRecords(s, days);
}

function workflows() {
  const s = setup();
  s.workflows = s.workflows || {};
  const defs = {
    morning: F.morningWorkflow({ openId: OPEN_ID, fields: s.fields }),
    evening: F.eveningWorkflow({ openId: OPEN_ID, fields: s.fields }),
  };
  for (const [key, wf] of Object.entries(defs)) {
    if (!s.workflows[key]) {
      fs.writeFileSync(path.join(WORK, '_wf.json'), JSON.stringify(wf));
      const d = lark(['base', '+workflow-create', '--base-token', s.baseToken, '--json', '@./_wf.json'], { retries: 1 });
      s.workflows[key] = d.workflow_id || (d.workflow && (d.workflow.workflow_id || d.workflow.id)) || d.id;
      if (!s.workflows[key]) throw new Error(`没拿到 workflow id：${JSON.stringify(d).slice(0, 300)}`);
      saveState(s);
      console.log(`已创建 ${wf.title}：${s.workflows[key]}`);
    } else {
      // 已存在就整体覆盖成当前定义（改了时间 / 文案后重跑即可生效）
      const { client_token, ...body } = wf;
      fs.writeFileSync(path.join(WORK, '_wf.json'), JSON.stringify(body));
      lark(['base', '+workflow-update', '--base-token', s.baseToken, '--workflow-id', s.workflows[key], '--json', '@./_wf.json'], { retries: 1 });
      console.log(`已更新 ${wf.title}：${s.workflows[key]}`);
    }
    lark(['base', '+workflow-enable', '--base-token', s.baseToken, '--workflow-id', s.workflows[key]]);
    console.log(`已启用 ${wf.title}`);
  }
  fs.rmSync(path.join(WORK, '_wf.json'), { force: true });
}

function today() {
  const n = Number(opt('day') || F.dayNumberAt(new Date()));
  if (n < 1) return console.log(`还没开学：第 1 天是 ${F.dayInfo(1).date}`);
  if (n > F.totalDays()) return console.log('365 天已经全部结束。');
  const i = F.dayInfo(n);
  const s = loadState();
  console.log(`📚 今日打卡 · ${i.docTitle}
📅 ${i.date} ${i.weekday} ｜ ${i.phase}
📖 本周主题：${i.theme}
🎯 难度：${i.difficulty.text} ｜ ${i.type} · ${i.time}
✅ 今日目标：${i.goal}
文档：${(s.docs && s.docs[n] && s.docs[n].url) || '（还没同步）'}`);
}

function status() {
  const s = loadState();
  const n = F.dayNumberAt(new Date());
  console.log(`文件夹：${s.folderUrl || '未创建'}
打卡表：${s.baseUrl || '未创建'}
文档：${Object.keys(s.docs || {}).length}/${F.totalDays()} 篇，记录：${Object.keys(s.records || {}).length} 条
推送：${s.workflows ? Object.entries(s.workflows).map(([k, v]) => `${k}=${v}`).join('，') : '未配置'}
今天：第 ${n} 天`);
}

const COMMANDS = { setup, docs, workflows, today, status };
if (!COMMANDS[cmd]) {
  console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 9).map(l => l.replace(/^\/\/ ?/, '')).join('\n'));
  process.exit(cmd ? 1 : 0);
}
try {
  COMMANDS[cmd]();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
