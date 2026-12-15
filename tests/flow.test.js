// 知识流程图自测：node --test tests/flow.test.js
// 目标：365 天的 theory 都能拆成结构正确、内容不丢、标签闭合的知识点小节。
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

global.window = {};
for (const f of ['plan', 'project', 'days', 'visuals']) require(path.join(__dirname, '../web/data', f + '.js'));
const DAY_DIR = path.join(__dirname, '../web/data/days');
for (const f of fs.readdirSync(DAY_DIR).filter(f => /^w\d\d\.js$/.test(f))) require(path.join(DAY_DIR, f));
const FLOW = require('../web/flow.js');
const { DAYS } = window;

const VOID = new Set(['br', 'hr', 'img', 'input', 'meta', 'link', 'wbr']);
function balance(h) {
  const st = [];
  const re = /<\/?([a-zA-Z][a-zA-Z0-9]*)\b[^>]*?(\/?)>/g;
  let m;
  const s = h.replace(/<pre[\s\S]*?<\/pre>/g, '<pre></pre>');
  while ((m = re.exec(s))) {
    const t = m[1].toLowerCase();
    if (VOID.has(t) || m[2]) continue;
    if (m[0][1] === '/') {
      if (st.at(-1) === t) st.pop();
      else { if (st.includes(t)) { while (st.pop() !== t); } else return [`多余的 </${t}>`]; }
    } else st.push(t);
  }
  return st.length ? ['未闭合：' + st.join(',')] : [];
}
const cjk = s => (String(s).match(/[\u4e00-\u9fa5]/g) || []).length;

test('365 天都能拆出多个知识点，标题和一句话摘要齐全', () => {
  for (let n = 1; n <= 365; n++) {
    const secs = FLOW.sections(DAYS[n].theory);
    assert.ok(secs.length >= 2, `第 ${n} 天只拆出 ${secs.length} 个知识点`);
    for (const s of secs) {
      assert.ok(s.title && s.title.trim(), `第 ${n} 天有小节没有标题`);
      assert.ok(s.brief && s.brief.trim(), `第 ${n} 天「${s.title}」没有摘要`);
      assert.ok(FLOW.strip(s.body).length > 0, `第 ${n} 天「${s.title}」正文为空`);
    }
  }
});

test('拆分后每个小节的 HTML 标签仍然闭合（不会把 <p> / <table> 切断）', () => {
  for (let n = 1; n <= 365; n++) {
    for (const s of FLOW.sections(DAYS[n].theory)) {
      const bad = balance(s.body);
      assert.deepStrictEqual(bad, [], `第 ${n} 天「${s.title}」：${bad.join('；')}`);
    }
  }
});

test('拆分不丢内容：中文正文字数保留 95% 以上', () => {
  for (let n = 1; n <= 365; n++) {
    const theory = DAYS[n].theory;
    const secs = FLOW.sections(theory);
    // 小节标题在 p><b> 拆分时从正文里移到了 summary，所以把标题加回来一起比
    const kept = cjk(secs.map(s => s.title + s.body).join(''));
    const total = cjk(theory);
    assert.ok(kept >= total * 0.95, `第 ${n} 天内容丢失：保留 ${kept} / ${total}`);
  }
});

test('每天都能渲染出和知识点数量一致的流程图 + 展开卡片', () => {
  for (let n = 1; n <= 365; n++) {
    const secs = FLOW.sections(DAYS[n].theory);
    const flow = FLOW.flowHtml(secs), detail = FLOW.detailHtml(secs);
    assert.strictEqual((flow.match(/class="knode"/g) || []).length, secs.length, `第 ${n} 天流程图节点数不对`);
    assert.strictEqual((detail.match(/<details class="ksec"/g) || []).length, secs.length, `第 ${n} 天展开卡片数不对`);
    for (let i = 0; i < secs.length; i++) {
      assert.ok(flow.includes(`data-k="${i}"`), `第 ${n} 天缺少节点 ${i}`);
      assert.ok(detail.includes(`id="k-${i}"`), `第 ${n} 天缺少详情 ${i}`);
    }
  }
});

test('渲染时转义标题和摘要，不会把内容里的尖括号当标签', () => {
  const secs = [{ title: '<script>x</script>', brief: 'a & b', body: '<p>ok</p>' }];
  const flow = FLOW.flowHtml(secs), detail = FLOW.detailHtml(secs);
  assert.ok(!flow.includes('<script>') && flow.includes('&lt;script&gt;'), flow);
  assert.ok(flow.includes('a &amp; b'));
  assert.ok(detail.includes('&lt;script&gt;') && detail.includes('<p>ok</p>'));
});

test('自定义结构：h4 和短粗体引导段都能切开，行内强调不当标题', () => {
  const html = `<p>开场</p><h4>第一节</h4><p>正文 1</p><p><b>结论</b>：正文 2</p><p><b>面试这样答：</b>答案</p>`;
  const secs = FLOW.sections(html);
  assert.deepStrictEqual(secs.map(s => s.title), ['先看前提', '第一节', '结论']);
  assert.ok(secs[2].body.startsWith('<p>正文 2'), '结论段要保留正文并补回 <p>');
  for (const s of secs) assert.deepStrictEqual(balance(s.body), [], s.title);
});

test('“本课新名词”表格会生成名词数量和前几个术语', () => {
  const html = `<table class="terms"><tr><th>名词</th><th>解释</th></tr><tr><td>uv</td><td>包管理器</td></tr><tr><td>venv</td><td>虚拟环境</td></tr></table><h4>第一节</h4><p>正文</p>`;
  const secs = FLOW.sections(html);
  assert.strictEqual(secs[0].title, '本课新名词');
  assert.match(secs[0].brief, /2 个新名词：uv、venv/);
});

test('index.html 先加载 flow.js，再加载 app.js', () => {
  const html = fs.readFileSync(path.join(__dirname, '../web/index.html'), 'utf8');
  assert.ok(html.indexOf('flow.js') > 0, 'index.html 缺少 flow.js');
  assert.ok(html.indexOf('flow.js') < html.indexOf('app.js'), 'flow.js 必须在 app.js 之前加载');
  assert.ok(html.indexOf('recall.js') < 0, '回忆卡不应放在首屏同步加载');
});
