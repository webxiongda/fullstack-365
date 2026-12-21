// 飞书每日打卡：纯函数部分（不联网，便于单测）。
// 负责：第 N 天的元信息（日期 / 难度 / 时长）、README → 飞书 Markdown、Base 字段与 Workflow 定义。
'use strict';

const fs = require('fs');
const path = require('path');
const { loadLessons } = require('./lessons');

const ROOT = path.join(__dirname, '..', '..');
const STUDY = path.join(ROOT, 'study-days');
const REPO_URL = 'https://github.com/webxiongda/fullstack-365/blob/main';
const WEEKDAY = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const TYPE_TEXT = { learn: '课程日', project: '项目日', review: '复盘日' };
const TYPE_TIME = { learn: '约 1 小时', project: '约 3 小时', review: '约 2 小时' };

// 难度按周递进：入门 → 基础 → 进阶 → 高阶 → 冲刺，和课程四个季度对齐
const LEVELS = [
  { maxWeek: 4, stars: 1, name: '入门' },
  { maxWeek: 13, stars: 2, name: '基础' },
  { maxWeek: 26, stars: 3, name: '进阶' },
  { maxWeek: 39, stars: 4, name: '高阶' },
  { maxWeek: Infinity, stars: 5, name: '冲刺' },
];

const pad = n => String(n).padStart(3, '0');

let cache;
function lessons() {
  if (!cache) {
    cache = loadLessons();
    if (cache.loadErrors.length) throw new Error('课程数据加载失败：\n' + cache.loadErrors.join('\n'));
  }
  return cache;
}

function dateOf(n, start = lessons().PLAN.START) {
  const d = new Date(`${start}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n - 1);
  return d;
}

const ymd = d => d.toISOString().slice(0, 10);

// 北京时间的某个时刻对应第几天（课程按 Asia/Shanghai 排期）
function dayNumberAt(now = new Date(), start = lessons().PLAN.START) {
  const cn = new Date(now.getTime() + 8 * 3600 * 1000);
  const today = Date.UTC(cn.getUTCFullYear(), cn.getUTCMonth(), cn.getUTCDate());
  const begin = Date.parse(`${start}T00:00:00Z`);
  return Math.floor((today - begin) / 86400000) + 1;
}

function difficulty(week) {
  const lv = LEVELS.find(l => week <= l.maxWeek);
  return { stars: lv.stars, name: lv.name, text: `${'★'.repeat(lv.stars)}${'☆'.repeat(5 - lv.stars)} ${lv.name}` };
}

function dayInfo(n) {
  const { PLAN, DAYS } = lessons();
  if (!(Number.isInteger(n) && n >= 1 && n <= PLAN.days.length)) throw new RangeError(`天数要在 1～${PLAN.days.length} 之间：${n}`);
  const d = PLAN.days[n - 1];
  const L = DAYS[n] || {};
  const phase = PLAN.PHASES.find(p => p.id === d.phase);
  const date = dateOf(n);
  return {
    n,
    key: `Day${pad(n)}`,
    title: d.title,
    docTitle: `Day${pad(n)} · ${d.title}`,
    date: ymd(date),
    weekday: WEEKDAY[date.getUTCDay()],
    week: d.week,
    theme: d.theme,
    phase: phase ? `${phase.id} · ${phase.name}` : '年度总结',
    type: TYPE_TEXT[d.type] || d.type,
    time: TYPE_TIME[d.type] || '约 1 小时',
    difficulty: difficulty(d.week),
    goal: L.goal || '',
  };
}

// 正文里（代码以外）的 < 和 $ 会被飞书当成 XML 标签 / 公式，需要转义
function escapeProse(line) {
  return line
    .split(/(`[^`]*`)/)
    .map((seg, i) => (i % 2 ? seg : seg.replace(/\\?</g, '\\<').replace(/\\?\$/g, '\\$')))
    .join('');
}

// 课程 README → 飞书文档 Markdown：去掉 H1 与底部导航，折叠块改成「先想再看」，相对链接指向 GitHub
function toFeishuMarkdown(readme, info, { baseUrl } = {}) {
  const lines = readme.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let inFence = false;
  let i0 = 0;
  // 跳过 H1 和紧跟其后的元信息引用块（日期 / 周次已经放进新的页头）
  if (/^# /.test(lines[0] || '')) {
    i0 = 1;
    while (i0 < lines.length && (lines[i0].trim() === '' || /^>/.test(lines[i0]))) i0++;
  }
  for (let i = i0; i < lines.length; i++) {
    let line = lines[i];
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      out.push(line);
      continue;
    }
    if (inFence) {
      out.push(line);
      continue;
    }
    if (/^\[.*\]\(\.\.\/(INDEX|Day\d{3}\/README)\.md\)/.test(line)) continue;
    // 正文中途的 H1 是题干里的代码注释（如「# 运行今天的代码…」），按字面显示
    if (/^# /.test(line)) line = '\\' + line;
    line = line.replace(/<details><summary>(.*?)<\/summary>/g, (_, s) => `**▶ ${s.trim()}**（先自己想，再往下看）`);
    line = line.replace(/<\/details>/g, '');
    line = line.replace(/\]\((?!https?:|#|mailto:)([^)\s]+)\)/g, (m, p) => {
      if (/^[\w./-]+\.(md|java|py|mjs|js|txt|ts)$/.test(p)) {
        const abs = path.posix.normalize(`study-days/${info.key}/${p}`);
        return `](${REPO_URL}/${abs})`;
      }
      return m;
    });
    out.push(escapeProse(line));
  }
  while (out.length && out[out.length - 1].trim() === '') out.pop();
  if (out.length && out[out.length - 1].trim() === '---') out.pop();

  const head = [
    `> 📅 ${info.date} ${info.weekday} ｜ 第 ${info.week} 周 · ${escapeProse(info.theme)} ｜ ${escapeProse(info.phase)}`,
    `> 🎯 难度 ${info.difficulty.text} ｜ ${info.type} · ${info.time}`,
    `> ✅ 打卡方式：学完点飞书推送消息里的「✅ 今日打卡」，或在《Fullstack 365 打卡表》里勾选「已打卡」${baseUrl ? `：[打开打卡表](${baseUrl})` : ''}`,
    '',
  ];
  return head.concat(out).join('\n') + '\n';
}

function readReadme(n) {
  return fs.readFileSync(path.join(STUDY, `Day${pad(n)}`, 'README.md'), 'utf8');
}

// 打卡表字段（第一列是主字段）
const TABLE_NAME = '每日打卡';
const BASE_FIELDS = [
  { name: '标题', type: 'text' },
  { name: '第几天', type: 'number', style: { type: 'plain', precision: 0 } },
  { name: '日期', type: 'datetime', style: { format: 'yyyy/MM/dd' } },
  { name: '星期', type: 'text' },
  { name: '阶段', type: 'text' },
  { name: '周主题', type: 'text' },
  { name: '类型', type: 'select', options: [{ name: '课程日' }, { name: '项目日' }, { name: '复盘日' }] },
  { name: '难度', type: 'text' },
  { name: '预计时长', type: 'text' },
  { name: '今日目标', type: 'text' },
  { name: '学习文档', type: 'text', style: { type: 'url' } },
  { name: '已打卡', type: 'checkbox' },
  { name: '打卡心得', type: 'text' },
];

function recordOf(info, docUrl) {
  return {
    标题: info.docTitle,
    第几天: info.n,
    日期: `${info.date} 00:00`,
    星期: info.weekday,
    阶段: info.phase,
    周主题: info.theme,
    类型: [info.type],
    难度: info.difficulty.text,
    预计时长: info.time,
    今日目标: info.goal,
    学习文档: docUrl ? `[${info.docTitle}](${docUrl})` : null,
  };
}

const text = value => ({ value_type: 'text', value });
const ref = value => ({ value_type: 'ref', value });

// 每天 11:00：给当天的记录推一条消息（ReminderTrigger 按「日期」字段逐条触发，不依赖本机开机）
function morningWorkflow({ openId, fields, hour = 11, minute = 0, title = 'Fullstack 365 · 每天 11:00 推送今日学习' }) {
  const f = name => {
    if (!fields[name]) throw new Error(`缺少字段 id：${name}`);
    return `$.t.${fields[name]}`;
  };
  return {
    client_token: `fs365-morning-${Date.now()}`,
    title,
    steps: [
      {
        id: 't',
        type: 'ReminderTrigger',
        title: `每天 ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} 按日期触发当天记录`,
        next: 'msg',
        data: { table_name: TABLE_NAME, field_name: '日期', offset: 0, unit: 'DAY', hour, minute, condition_list: null },
      },
      {
        id: 'msg',
        type: 'LarkMessageAction',
        title: '推送今日学习内容',
        next: null,
        data: {
          receiver: [{ value_type: 'user', value: { id: openId } }],
          send_to_everyone: false,
          title: [text('📚 今日打卡 · '), ref(f('标题'))],
          content: [
            text('📅 '), ref(f('星期')), text(' ｜ '), ref(f('阶段')),
            text('\n📖 本周主题：'), ref(f('周主题')),
            text('\n🎯 难度：'), ref(f('难度')), text(' ｜ '), ref(f('类型')), text(' · '), ref(f('预计时长')),
            text('\n✅ 今日目标：'), ref(f('今日目标')),
            text('\n\n打卡三步：① 打开今日学习文档，照「保姆级带学」做完 ② 运行 node study-days/day.js check（无代码的日子用 done）③ 回来点「✅ 今日打卡」'),
          ],
          btn_list: [
            { text: '📖 打开今日学习文档', btn_action: 'openLink', link: [ref(`${f('学习文档')}.link`)] },
            { text: '✅ 今日打卡', btn_action: 'setRecord', record_values: [{ field_name: '已打卡', value: [{ value_type: 'boolean', value: true }] }] },
            { text: '📋 打开打卡表', btn_action: 'openLink', link: [ref('$.t.recordLink')] },
          ],
        },
      },
    ],
  };
}

// 每天 22:00：当天还没打卡才提醒一次
function eveningWorkflow({ openId, fields, hour = 22, minute = 0 }) {
  const wf = morningWorkflow({ openId, fields, hour, minute, title: 'Fullstack 365 · 22:00 未打卡提醒' });
  wf.client_token = `fs365-evening-${Date.now()}`;
  const [t, msg] = wf.steps;
  t.title = `每天 ${hour}:${String(minute).padStart(2, '0')} 检查当天是否已打卡`;
  t.data.condition_list = [
    { conjunction: 'and', conditions: [{ field_name: '已打卡', operator: 'is', value: [{ value_type: 'boolean', value: false }] }] },
  ];
  msg.title = '未打卡提醒';
  msg.data.title = [text('⏰ 今天还没打卡 · '), ref(`$.t.${fields['标题']}`)];
  msg.data.content = [
    text('今天的目标：'), ref(`$.t.${fields['今日目标']}`),
    text('\n时间不够就只做「保姆级带学」前 3 步（约 30 分钟），做完点「✅ 今日打卡」，别断签。'),
  ];
  return wf;
}

module.exports = {
  ROOT,
  STUDY,
  TABLE_NAME,
  BASE_FIELDS,
  pad,
  dateOf,
  dayNumberAt,
  difficulty,
  dayInfo,
  escapeProse,
  toFeishuMarkdown,
  readReadme,
  recordOf,
  morningWorkflow,
  eveningWorkflow,
  totalDays: () => lessons().PLAN.days.length,
};
