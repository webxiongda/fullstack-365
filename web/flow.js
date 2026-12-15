// 知识流程图：把每天 theory 的 HTML 按小节拆开，生成“先看流程 → 按需展开细节”的图解结构。
// 浏览器里挂在 window.FLOW365（app.js 使用），Node 里 require（tests/flow.test.js 使用）。
// 纯函数、不碰 DOM，方便对所有 365 天做结构校验。
(() => {
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function strip(html) {
    return String(html || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
      .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ').trim();
  }
  const cut = (s, n) => (s.length > n ? s.slice(0, n) + '…' : s);

  function termsBrief(body) {
    const m = body.match(/<table[^>]*class="terms"[^>]*>([\s\S]*?)<\/table>/i);
    if (!m) return '';
    const rows = m[1].match(/<tr[\s\S]*?<\/tr>/gi) || [];
    const names = [];
    for (const r of rows) {
      if (/<th\b/i.test(r)) continue;
      const td = r.match(/<td[^>]*>([\s\S]*?)<\/td>/i);
      if (!td) continue;
      const name = strip(td[1]);
      if (name) names.push(name);
    }
    if (!names.length) return '';
    return `${names.length} 个新名词：${names.slice(0, 4).join('、')}${names.length > 4 ? ' 等' : ''}`;
  }

  function briefOf(body) {
    const t = termsBrief(body);
    if (t) return t;
    return cut(strip(body), 58);
  }

  // theory → [{ title, brief, body }]
  function sections(html) {
    html = String(html || '');
    if (!html.trim()) return [];
    const marks = [];
    const re = /<h4[^>]*>([\s\S]*?)<\/h4>|<p>\s*<b>([^<]{1,44})<\/b>/g;
    // 这些粗体是段落里的行内标签（“标准答案：”“追问链：”），不是小节标题
    const INLINE = /^(标准答案|追问链|30 秒答|面试这样答|面试这样讲)$/;
    // 这些标题后面即使紧跟冒号，也是真正的小节
    const HEADING = /^(结论|先说结论|在 YokeAgent|YokeAgent 里|前端类比|常见坑|今天的?代码|关键点|面试官原题|面试讲法|面试题|思路|预防|怎么选|今天怎么用|自查清单|补强方法|关键流程|坑)/;
    let m;
    while ((m = re.exec(html))) {
      if (m[1] !== undefined) {
        const title = strip(m[1]);
        if (title) marks.push({ idx: m.index, end: m.index + m[0].length, title, kind: 'h4' });
      } else {
        let title = strip(m[2]);
        if (!title || INLINE.test(title)) continue;
        const after = html.slice(m.index + m[0].length, m.index + m[0].length + 2);
        const colon = /^[\s]*[：:]/.test(after) || /[：:]$/.test(title);
        const numbered = /^(\d+[.、]\s|第\s?\d+\s?步|Q\d{1,2}\b)/.test(title);
        if (/[：:]$/.test(title)) title = title.replace(/[：:]$/, '');
        if (colon && !HEADING.test(title) && !numbered) continue;
        if (title.length > 34 && !numbered) continue;
        marks.push({ idx: m.index, end: m.index + m[0].length, title: cut(title, 34), kind: 'p' });
      }
    }
    if (!marks.length) {
      const brief = briefOf(html);
      return [{ title: '本课要点', brief: brief || '看完整讲解', body: html.trim() }];
    }
    const out = [];
    const push = (title, body) => {
      body = String(body || '').trim();
      if (!strip(body)) return;
      const last = out[out.length - 1];
      if (last && last.title === title) { last.body += '\n' + body; last.brief = briefOf(last.body); return; }
      out.push({ title, brief: briefOf(body), body });
    };
    const pre = html.slice(0, marks[0].idx).trim();
    if (pre) push(/class="terms"/.test(pre) ? '本课新名词' : '先看前提', pre);
    let carry = '';
    for (let i = 0; i < marks.length; i++) {
      const mk = marks[i];
      const end = i + 1 < marks.length ? marks[i + 1].idx : html.length;
      let body = html.slice(mk.end, end).trim();
      // <p><b>标题</b> 切开后 body 缺了开头的 <p>，补回来保证标签闭合；去掉紧跟标题的冒号
      if (mk.kind === 'p' && body) body = '<p>' + body.replace(/^[：:]\s*/, '');
      // 空小节（标题下面直接是下一个小标题）不丢标题：并到下一个知识点标题前面
      if (!strip(body)) { carry = carry ? carry + ' / ' + mk.title : mk.title; continue; }
      const title = carry ? carry + ' / ' + mk.title : mk.title;
      carry = '';
      push(title, body);
    }
    if (carry && out.length) out[out.length - 1].title += ' / ' + carry;
    if (!out.length) return [{ title: '本课要点', brief: briefOf(html), body: html.trim() }];
    return out;
  }

  // 流程图节点（按钮，不改变 location.hash，避免干扰 hash 路由）
  function flowHtml(secs) {
    return `<ol class="kflow">${secs.map((s, i) =>
      `<li class="kf-i"><button type="button" class="knode" data-k="${i}"><span class="knum">${i + 1}</span><span class="ktext"><b>${esc(s.title)}</b><i>${esc(s.brief)}</i></span><span class="kgo" aria-hidden="true">→</span></button></li>`
    ).join('')}</ol>`;
  }

  // 对应的可展开讲解卡片，id="k-i" 供流程图节点跳转
  function detailHtml(secs) {
    return secs.map((s, i) =>
      `<details class="ksec" id="k-${i}" data-keep="ksec-${i}"><summary><span class="knum">${i + 1}</span><b>${esc(s.title)}</b><span class="kbrief">${esc(s.brief)}</span></summary><div class="section">${s.body}</div></details>`
    ).join('');
  }

  const api = { sections, flowHtml, detailHtml, strip };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.FLOW365 = api;
})();
