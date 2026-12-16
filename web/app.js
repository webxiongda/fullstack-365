(() => {
  const { START, PHASES, WEEKS, MILESTONES, days } = window.PLAN;
  const DAYS = window.DAYS, METHOD = window.METHOD, VIS = window.VISUALS || {};
  const ANIM = window.ANIM || { list: [], byId: () => null, byDay: () => null, player: () => '', bind: () => {} };
  const ALGO = window.ALGO, PROJ = window.PROJECT, IV = window.INTERVIEW;
  const IDX = window.DAY_INDEX || { files: [], recallHash: '' };
  const FLOW = window.FLOW365 || { sections: h => [{ title: '详细讲解', brief: '', body: h || '' }], flowHtml: () => '', detailHtml: h => '' };
  // 回忆卡数据单独放 recall.js：首屏只加载很小的 index.js，进复习页或空闲时再按需加载
  let RECALL = window.DAY_RECALL || null;
  const FS = window.FS365_STATE;   // web/state.js：空状态、类型修正、多设备合并

  // 课程按需加载：打开某天时才下载对应的 wXX.js；索引里带内容哈希，文件一变地址就变，浏览器可以长期缓存
  const fileFor = n => (IDX.files.find(([, a, b]) => n >= a && n <= b) || [])[0];
  const hashOf = f => (IDX.files.find(x => x[0] === f) || [])[3];
  const loading = {};
  function loadFile(f) {
    if (!loading[f]) loading[f] = new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = `data/days/${f}.js` + (hashOf(f) ? '?v=' + hashOf(f) : '');
      s.onload = ok;
      s.onerror = () => { delete loading[f]; s.remove(); fail(new Error('load ' + f)); };
      document.head.appendChild(s);
    });
    return loading[f];
  }
  let recallLoading = null;
  function loadRecall() {
    if (RECALL) return Promise.resolve(RECALL);
    if (!recallLoading) recallLoading = new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = 'data/days/recall.js' + (IDX.recallHash ? '?v=' + IDX.recallHash : '');
      s.onload = () => { RECALL = window.DAY_RECALL || {}; ok(RECALL); };
      s.onerror = () => { recallLoading = null; s.remove(); fail(new Error('load recall')); };
      document.head.appendChild(s);
    });
    return recallLoading;
  }
  const INTERVALS = [1, 3, 7, 14, 30, 60];
  const KEY = 'fs365-state', CFG = 'fs365-sync', AICFG = 'fs365-ai';

  // ---------- 工具 ----------
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const today = () => new Date().toLocaleDateString('sv-SE');
  const addDays = (d, n) => { const t = new Date(d + 'T00:00:00'); t.setDate(t.getDate() + n); return t.toLocaleDateString('sv-SE'); };
  const diff = (a, b) => Math.round((new Date(a + 'T00:00:00') - new Date(b + 'T00:00:00')) / 864e5);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  // 选项按"天数 + 题号"固定打乱：避免正确答案总在同一个位置；保存的仍是原始下标
  function perm(n, i, len) {
    let seed = (n * 2654435761 + i * 40503 + 97) >>> 0;
    const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
    const p = [...Array(len).keys()];
    for (let k = len - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [p[k], p[j]] = [p[j], p[k]]; }
    return p;
  }
  const safeUrl = u => (/^https?:\/\//i.test(u || '') ? u : '');
  function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2200); }
  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(() => toast('已复制'));
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('已复制'); } catch { toast('复制失败，请手动选择'); }
    ta.remove();
  }
  // 输入框防抖保存：切页面 / 关页面时统一 flush，避免输完立刻刷新丢掉最后一段文字
  const pendingFlushes = new Set();
  function debounceSave(fn, ms = 600) {
    let t = null, last;
    const run = () => { t = null; fn(last); };
    const f = v => { last = v; clearTimeout(t); t = setTimeout(run, ms); };
    f.flush = () => { if (t) { clearTimeout(t); run(); } };
    pendingFlushes.add(f);
    return f;
  }
  function flushPending() { for (const f of [...pendingFlushes]) f.flush(); pendingFlushes.clear(); }
  // 大图放大查看：手机上小图看不清时，点按钮全屏看图，Esc / 点空白 / 点关闭按钮退出
  let closeVisZoom = null;
  function openVisZoom(html) {
    if (closeVisZoom) closeVisZoom();
    const m = document.createElement('div');
    m.id = 'visModal'; m.className = 'vis-modal on';
    m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', '大图放大查看');
    m.innerHTML = `<div class="vis-modal-box"><div class="row vis-modal-bar"><span class="sub">放大看图 · 按 Esc 或点击空白处关闭</span><button type="button" id="visModalClose">关闭 ✕</button></div><div class="vis vis-zoomed">${html}</div></div>`;
    document.body.appendChild(m);
    document.body.style.overflow = 'hidden';
    const onKey = e => { if (e.key === 'Escape') close(); };
    const close = () => {
      document.removeEventListener('keydown', onKey);
      m.remove(); document.body.style.overflow = ''; closeVisZoom = null;
    };
    closeVisZoom = close;
    m.addEventListener('click', e => { if (e.target === m) close(); });
    m.querySelector('#visModalClose').onclick = close;
    document.addEventListener('keydown', onKey);
  }

  // 极简 Markdown（先转义再加标签，AI 输出不会注入 HTML）
  function md(src) {
    const blocks = [];
    let s = String(src || '').replace(/```[\w-]*\n?([\s\S]*?)(```|$)/g, (_, c) => { blocks.push('<pre><code>' + esc(c.replace(/\n$/, '')) + '</code></pre>'); return '\u0000' + (blocks.length - 1) + '\u0000'; });
    s = esc(s);
    const inl = t => t.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
    let html = '', list = null, table = [];
    const flushList = () => { if (list) { html += `</${list}>`; list = null; } };
    const flushTable = () => {
      if (!table.length) return;
      const rows = table.filter(r => !/^\s*\|?\s*:?-{2,}/.test(r)).map(r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => inl(c.trim())));
      html += '<table>' + rows.map((r, i) => '<tr>' + r.map(c => (i ? `<td>${c}</td>` : `<th>${c}</th>`)).join('') + '</tr>').join('') + '</table>';
      table = [];
    };
    for (const line of s.split('\n')) {
      const tl = line.trim(); let m;
      if (/^\u0000\d+\u0000$/.test(tl)) { flushList(); flushTable(); html += blocks[+tl.slice(1, -1)]; continue; }
      if (/^\|.*\|$/.test(tl)) { flushList(); table.push(tl); continue; }
      flushTable();
      if ((m = tl.match(/^(#{1,4})\s+(.*)/))) { flushList(); html += `<h4 class="md-h">${inl(m[2])}</h4>`; }
      else if ((m = tl.match(/^[-*]\s+(.*)/))) { if (list !== 'ul') { flushList(); html += '<ul>'; list = 'ul'; } html += `<li>${inl(m[1])}</li>`; }
      else if ((m = tl.match(/^\d+[.)]\s+(.*)/))) { if (list !== 'ol') { flushList(); html += '<ol>'; list = 'ol'; } html += `<li>${inl(m[1])}</li>`; }
      else if (!tl) flushList();
      else { flushList(); html += `<p>${inl(tl)}</p>`; }
    }
    flushList(); flushTable();
    return html.replace(/\u0000(\d+)\u0000/g, (_, i) => blocks[+i]);
  }

  // ---------- 状态 ----------
  // 2026-12-17 路线改为 Java 全栈 + AI 应用：旧的课程、项目进度归档到 state.archive，不串到新课程；算法、求职、面试记录保留
  const ROUTE = 'fullstack-java-ai-v3';
  function migrate(s) {
    if (s.route === ROUTE) return s;
    const wrongIds = new Set(Object.values(s.wrongCards || {}));
    const old = Object.keys(s.done).length || Object.keys(s.quiz).length || Object.keys(s.proj).length || Object.keys(s.cards).length;
    if (old) {
      const custom = Object.fromEntries(Object.entries(s.custom).filter(([id]) => wrongIds.has(id)));
      s.archive = { route: s.route || 'legacy', at: today(), done: s.done, quiz: s.quiz, quizOk: s.quizOk, notes: s.notes, proj: s.proj, wrongCards: s.wrongCards, custom };
    }
    s.done = {}; s.quiz = {}; s.quizOk = {}; s.notes = {}; s.proj = {}; s.wrongCards = {};
    for (const id of Object.keys(s.cards)) if (/^\d+-\d+$/.test(id) || wrongIds.has(id.slice(2))) delete s.cards[id];
    for (const id of wrongIds) delete s.custom[id];
    s.route = ROUTE; if (old) s.updatedAt = Date.now();  // 有旧数据才算一次修改，空状态不覆盖服务器
    return s;
  }
  const load = x => migrate(FS.normalize(x));
  let state, prevFlat = new Map();
  try { state = load(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { state = load({}); }
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch { if (!persist.warned) { persist.warned = true; toast('本地存储已满，进度可能没保存，请到设置页导出备份'); } }
  }
  function resetFlat() { prevFlat = FS.flat(state); }
  resetFlat();
  persist();
  // 保存时自动标出这次改了哪些条目（state.stamps），多设备合并按条目时间取舍，不会用旧副本盖掉另一台设备的新修改
  function save() {
    const now = Date.now();
    state.updatedAt = now;
    const changed = FS.diffStamps(prevFlat, state, now);
    if (Object.keys(changed).length) {
      state.stamps = state.stamps || {};
      for (const [k, t] of Object.entries(changed)) state.stamps[k] = Math.max(t, (state.stamps[k] || 0) + 1);
    }
    prevFlat = FS.flat(state);
    persist(); Sync.push();
  }
  const checkin = () => { if (!state.checkins.includes(today())) state.checkins.push(today()); };

  const curDay = () => { for (let n = 1; n <= 365; n++) if (!state.done[n]) return n; return 365; };
  const calDay = () => Math.min(365, Math.max(1, diff(today(), START) + 1));
  const curWeek = () => days[curDay() - 1].week;
  const allCards = () => {
    const m = {};
    const add = (n, list) => (list || []).forEach((r, i) => { m[`${n}-${i}`] = { q: r[0], a: r[1], src: `第 ${n} 天` }; });
    Object.entries(RECALL || {}).forEach(([n, list]) => add(n, list));
    Object.keys(DAYS).forEach(n => add(n, DAYS[n].recall));
    Object.entries(state.custom).forEach(([id, c]) => { m['c-' + id] = c; });
    return m;
  };
  const dueCards = () => { const all = allCards(); return Object.entries(state.cards).filter(([id, c]) => c.due <= today() && all[id]); };
  // 徽标 / 今天页只需要“今天到期几张”，不用等回忆卡内容加载完
  const dueCount = () => Object.values(state.cards).filter(c => c && c.due <= today()).length;
  function addCard(q, a, src) {
    const id = uid();
    state.custom[id] = { q, a, src };
    state.cards['c-' + id] = { box: 0, due: addDays(today(), 1) };
  }
  function streak() {
    const set = new Set(state.checkins); let s = 0, d = today();
    if (!set.has(d)) d = addDays(d, -1);
    while (set.has(d)) { s++; d = addDays(d, -1); }
    return s;
  }
  // 算法
  const algoDone = () => ALGO.LIST.filter(p => state.algo[p.id]?.log?.length).length;
  const algoMastered = () => ALGO.LIST.filter(p => (state.algo[p.id]?.streak || 0) >= 3).length;
  const algoDueList = () => ALGO.LIST.filter(p => state.algo[p.id]?.due && state.algo[p.id].due <= today()).sort((a, b) => state.algo[a.id].due.localeCompare(state.algo[b.id].due));
  function algoToday() {
    const due = algoDueList();
    if (due.length) return { p: due[0], redo: true, dueN: due.length };
    return { p: ALGO.LIST.find(p => !state.algo[p.id]?.log?.length), redo: false, dueN: 0 };
  }
  const algoTodayCount = () => Object.values(state.algo).filter(a => a.log?.some(l => l.d === today())).length;
  function algoRecord(id, r) {
    const a = state.algo[id] || { log: [], streak: 0 };
    a.log.push({ d: today(), r });
    a.streak = r === 'self' ? (a.streak || 0) + 1 : 0;
    a.due = a.streak >= 3 ? null : addDays(today(), ALGO.RESULTS[r].next(Math.max(0, a.streak - 1)));
    state.algo[id] = a;
    checkin(); save();
  }
  // 项目
  const projOf = w => state.proj[w] || { status: 'todo', link: '', note: '', acc: [] };
  const projDoneN = () => PROJ.M.filter((_, i) => projOf(i + 1).status === 'done').length;
  const projCur = () => { for (let w = 1; w <= 52; w++) if (projOf(w).status !== 'done') return w; return 52; };
  // 面试
  const ivAvg = () => { const s = state.iv.filter(x => typeof x.score === 'number').slice(-5); return s.length ? Math.round(s.reduce((a, b) => a + b.score, 0) / s.length) : null; };
  const ivThisWeek = () => state.iv.filter(x => diff(today(), x.at.slice(0, 10)) < 7).length;

  // ---------- 同步 ----------
  // 服务器给每份进度一个版本号 rev。上传时带上本机最后见过的 rev：别的设备先改过（409）就把两边合并后再传，
  // 旧设备不会覆盖新进度。dirty = 本机有还没传上去的修改（存在 localStorage，关掉页面也不丢）。
  const SYNC_ERR = { 400: '数据格式不对，请刷新页面后重试', 413: '进度超过 2MB，请先在设置页导出备份', 429: '请求太频繁，稍后会自动重试', 507: '服务器上的同步口令已满' };
  const Sync = {
    seq: 0, last: 0, q: Promise.resolve(),
    cfg() { try { const c = JSON.parse(localStorage.getItem(CFG) || 'null'); return c && typeof c.key === 'string' ? c : null; } catch { return null; } },
    set(patch) { const c = this.cfg(); if (c) localStorage.setItem(CFG, JSON.stringify({ ...c, ...patch })); },
    dot(cls, title) { const d = $('#syncDot'); d.className = 'sync-dot ' + cls; d.title = title; },
    ok() { this.dot('ok', '已同步 ' + new Date().toLocaleTimeString()); },
    fail(e) { this.dot('err', '同步失败：' + e.message); },
    async req(method, body) {
      const c = this.cfg(); if (!c) throw new Error('未开启同步');
      const headers = { 'Content-Type': 'application/json', 'X-Sync-Key': c.key };
      if (method === 'GET' && typeof c.rev === 'number') headers['X-Sync-Rev'] = String(c.rev);
      const r = await fetch('api/state', { method, headers, body: body && JSON.stringify(body) });
      if (r.status === 204) return { status: 204, data: null };            // 服务器没变化，不用下载进度
      if (!r.ok && r.status !== 409) throw new Error(SYNC_ERR[r.status] || 'HTTP ' + r.status);
      return { status: r.status, data: await r.json() };
    },
    // 同步操作排队执行，拉取和上传不会同时进行
    run(fn) { const p = this.q.then(fn); this.q = p.catch(() => {}); return p; },
    // 收下服务器的进度：本机没有未上传的修改就直接用，有就合并（合并结果要再传上去）；内容变了才重绘页面
    absorb(remote) {
      if (!remote) return;
      const c = this.cfg(), mergeIt = !!c.dirty || c.rev === undefined;   // 旧版本的同步配置没有 rev，按"有未上传修改"处理
      const before = JSON.stringify(state);
      state = mergeIt ? FS.merge(state, load(remote)) : load(remote);
      resetFlat();
      if (mergeIt) this.set({ dirty: true });
      if (JSON.stringify(state) !== before) { persist(); route(true); }
    },
    async put() {
      for (let i = 0; i < 4; i++) {
        const seq = this.seq;
        const { status, data } = await this.req('PUT', { state, rev: this.cfg().rev || 0 });
        if (status === 200) { this.set({ rev: data.rev, ...(seq === this.seq ? { dirty: false } : {}) }); return; }
        this.absorb(data.state); this.set({ rev: data.rev });      // 409：别的设备先改过，合并后用新版本号重试
      }
      throw new Error('冲突重试次数过多，稍后再试');
    },
    // 拉取：页面打开、切回前台、窗口获得焦点、网络恢复时调用；3 秒内不重复拉。返回是否成功
    pull(force) {
      if (!this.cfg()) { this.dot('', '未开启同步'); return Promise.resolve(false); }
      if (!force && Date.now() - this.last < 3000) return Promise.resolve(true);
      this.last = Date.now();
      return this.run(async () => {
        if (Chat.busy) return true;
        this.dot('ing', '同步中');
        try {
          const { status, data } = await this.req('GET');
          if (status === 204) { if (this.cfg().dirty) await this.put(); this.ok(); return true; }
          const c = this.cfg();
          if (data.rev !== c.rev) {
            if (data.state) this.absorb(data.state);
            this.set({ rev: data.rev, ...(data.state ? {} : { dirty: !FS.isBlank(state) }) });   // 服务器上没有：把本机进度传上去
          }
          if (this.cfg().dirty) await this.put();
          this.ok(); return true;
        } catch (e) { this.fail(e); return false; }
      });
    },
    // 本机有修改：标记 dirty，800ms 内的连续修改合成一次上传
    push() {
      if (!this.cfg()) return;
      this.seq++; this.set({ dirty: true }); this.dot('ing', '待同步');
      clearTimeout(this.t);
      this.t = setTimeout(() => this.run(async () => { try { await this.put(); this.ok(); } catch (e) { this.fail(e); } }), 800);
    },
  };

  // ---------- AI ----------
  const AI = {
    enabled: false, model: null,
    code() { try { return JSON.parse(localStorage.getItem(AICFG) || '{}').code || ''; } catch { return ''; } },
    ready() { return this.enabled && !!this.code(); },
    async status() {
      try { const r = await (await fetch('api/ai/status')).json(); this.enabled = !!r.enabled; this.model = r.model; } catch { this.enabled = false; }
    },
    async stream(messages, onDelta, signal) {
      const r = await fetch('api/ai/chat', { method: 'POST', signal,
        headers: { 'Content-Type': 'application/json', 'X-AI-Code': this.code() }, body: JSON.stringify({ messages }) });
      if (!r.ok) {
        const map = { 401: 'AI 口令不对，请到"设置"页重新填写', 503: '服务器还没开启 AI', 429: '请求太频繁或今天额度已用完，稍后再试', 413: '对话太长了，请结束本轮再重新开始', 502: '大模型服务暂时不可用，请稍后重试' };
        throw new Error(map[r.status] || 'AI 请求失败：HTTP ' + r.status);
      }
      const reader = r.body.getReader(), dec = new TextDecoder();
      let buf = '', full = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const parts = buf.split('\n\n'); buf = parts.pop();
        for (const p of parts) {
          const line = p.trim(); if (!line.startsWith('data:')) continue;
          const e = JSON.parse(line.slice(5));
          if (e.t) { full += e.t; onDelta(full); }
          if (e.error) throw new Error('AI 回答中断：' + e.error);
        }
      }
      return full;
    },
  };

  // 通用聊天组件：AI 已开启时站内对话，否则显示可复制的提示词
  const Chat = {
    busy: false,
    fallback(prompt, note) {
      return `<div class="ai-off"><div class="sub">${note || '复制下面的提示词，粘贴到你常用的 AI 工具（Kiro、ChatGPT、DeepSeek 等）里使用：'}</div>
        <pre class="prompt">${esc(prompt)}</pre><button data-copy="${esc(prompt)}">复制提示词</button></div>`;
    },
    mount(el, o) {
      const msgs = (o.msgs || []).map(m => ({ ...m }));
      el.innerHTML = `<div class="chat"><div class="chat-log"></div><div class="chat-err" hidden></div>
        <div class="chat-in"><textarea aria-label="对话输入" placeholder="${esc(o.placeholder || '输入你的回答或问题')}"></textarea>
        <div class="row"><button class="primary c-send">发送</button><button class="c-stop" hidden>停止</button>
        <span class="sub">⌘ / Ctrl + Enter 发送</span><span style="flex:1"></span>${(o.extra || []).map((b, i) => `<button class="c-x ${b.cls || ''}" data-i="${i}">${esc(b.label)}</button>`).join('')}</div></div></div>`;
      const log = el.querySelector('.chat-log'), ta = el.querySelector('textarea'), err = el.querySelector('.chat-err');
      const sendBtn = el.querySelector('.c-send'), stopBtn = el.querySelector('.c-stop');
      let ctrl = null, raf = 0, streaming = null;
      const msgHtml = m => m.hidden && !m.label ? '' : `<div class="msg ${m.role}"><div class="who">${m.role === 'user' ? '我' : (o.aiName || 'AI')}</div>
          <div class="md">${m.role === 'user' ? esc(m.label || m.content).replace(/\n/g, '<br>') : (m.content ? md(m.content) : '<span class="typing">思考中…</span>')}</div></div>`;
      const render = () => {
        log.innerHTML = msgs.map(msgHtml).join('');
        log.scrollTop = log.scrollHeight;
      };
      // 流式输出只更新最后一条 AI 消息，避免每个动画帧重建整个聊天记录（长对话会越来越卡）
      const paintStream = () => {
        raf = 0;
        if (streaming === null) return;
        const last = log.lastElementChild, box = last && last.querySelector('.md');
        if (box) { box.innerHTML = md(streaming); log.scrollTop = log.scrollHeight; }
      };
      const api = {
        msgs,
        async send(text, opt = {}) {
          if (Chat.busy || !text.trim()) return null;
          err.hidden = true; Chat.busy = true;
          msgs.push({ role: 'user', content: text, ...(opt.hidden ? { hidden: true, label: opt.label } : {}) });
          const a = { role: 'assistant', content: '' }; msgs.push(a); render();
          sendBtn.disabled = true; stopBtn.hidden = false; el.querySelectorAll('.c-x').forEach(b => (b.disabled = true));
          ctrl = new AbortController();
          const sys = typeof o.system === 'function' ? o.system() : o.system;
          try {
            await AI.stream([{ role: 'system', content: sys }, ...msgs.slice(0, -1).map(m => ({ role: m.role, content: m.content }))],
              full => { a.content = full; streaming = full; if (!raf) raf = requestAnimationFrame(paintStream); }, ctrl.signal);
          } catch (e) {
            if (e.name !== 'AbortError') { err.textContent = e.message; err.hidden = false; }
          } finally {
            streaming = null;
            if (raf) { cancelAnimationFrame(raf); raf = 0; }
            Chat.busy = false; sendBtn.disabled = false; stopBtn.hidden = true; el.querySelectorAll('.c-x').forEach(b => (b.disabled = false));
            if (!a.content) { msgs.pop(); msgs.pop(); if (!opt.hidden) ta.value = text; }
            render(); o.onChange && o.onChange(msgs);
          }
          return a.content || null;
        },
      };
      sendBtn.onclick = () => { const t = ta.value; ta.value = ''; api.send(t); };
      ta.onkeydown = e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); sendBtn.click(); } };
      stopBtn.onclick = () => ctrl && ctrl.abort();
      el.querySelectorAll('.c-x').forEach(b => (b.onclick = () => o.extra[+b.dataset.i].onClick(api)));
      render();
      if (o.autoStart && !msgs.length) api.send(o.autoStart, { hidden: true });
      return api;
    },
  };

  // ---------- 提示词 ----------
  const P = {
    coach: (n, title) => `你是 AI 学习教练。学员是 8 年以上的高级前端 / 全栈（React / TypeScript / Taro），在 140 万用户 C 端业务做多端合一和 JSBridge，正在补 Java 全栈与 AI 应用，目标是腾讯等大厂的资深全栈 / AI 应用研发岗。今天是第 ${n} 天，主题「${title}」。
规则：用中文，回答简短；学员提问时先给提示，引导他自己想出来，不要直接给完整答案；需要讲解时按"一句话结论 → 生活比喻 → 和 JS/TS 对比"的顺序；可以主动出题检验他的理解。`,
    teach: (n, d) => `你是 AI 学习教练，现在给学员讲第 ${n} 天的课：「${d.title}」（所在单元：${d.theme}）。学员是 8 年以上的高级前端 / 全栈（React / TypeScript / Taro），在 140 万用户 C 端业务做多端合一和 JSBridge，正在补 Java 全栈与 AI 应用，目标是腾讯等大厂的资深全栈 / AI 应用研发岗。
请按这个结构讲，整体控制在 900 字以内：
1. 一句话说清（加粗关键词）
2. 一个生活比喻
3. 和 JS / TS 的对比（表格）
4. 最小可运行示例（按当天主题用 Java 21 / Python 3.12 / Node，优先只用标准库，不超过 30 行）和它的输出；不确定的 API 或输出要明确说明"请运行确认"
5. 面试常问的 2 个问题（只列问题）
6. 3 道检验题（猜输出或概念题），只出题不给答案
讲完后等学员作答，再逐题判断对错并解释。之后学员的提问，先给提示再给答案。`,
    algo: p => `你是算法教练。题目：LeetCode ${p.id}. ${p.name}（https://leetcode.cn/problems/${p.slug}/），题型：${p.group}。学员用 Java 做题。
规则：绝不直接给完整代码。分三级提示：第 1 级只点出题型和思路方向；学员说"再给提示"才给第 2 级（关键数据结构和步骤）；第 3 级给伪代码。学员贴代码时，只指出 bug 的位置和原因，并问他打算怎么改。做完后让他说出时间和空间复杂度。`,
    review: (w, m) => `你是资深全栈 / AI 应用面试官，正在做 Code Review。这是主线项目「YokeAgent + 140 万用户业务」的里程碑 M${w}「${m.t}」（${m.s}）。
交付物：${m.g}
验收标准：${m.a.map((x, i) => `${i + 1}. ${x}`).join('；')}
学员会贴出代码、diff 或实现说明。请按顺序输出：① 是否满足每条验收标准 ② 问题清单（按严重程度，写出位置和原因）③ 面试官可能追问的 3 个问题。不要直接给出改好的完整代码。`,
    review_ext: (w, m, link) => `${P.review(w, m)}\n\n我的仓库：${link || '（填写 GitHub 链接）'}\n我的代码：\n（粘贴代码或 diff）`,
  };
  const levelText = () => { const d = days[curDay() - 1]; return `第 ${d.n} 天（第 ${d.week} 周「${d.theme}」），项目进度 M${projCur()}，算法已做 ${algoDone()} / 100`; };

  // ---------- 页面 ----------
  const TYPE_LABEL = { learn: '课程日', project: '项目日', review: '复盘日' };
  const TYPE_TIME = { learn: '约 1 小时 + 1 道算法', project: '约 3 小时', review: '约 2 小时' };

  const views = {};

  // ===== 今天 =====
  views.today = {
    html() {
      const n = curDay(), d = days[n - 1], doneN = Object.keys(state.done).length, an = ANIM.byDay(n);
      const lag = calDay() - n, phase = PHASES.find(p => p.id === d.phase);
      const next = MILESTONES.find(m => m.day >= n) || MILESTONES.at(-1);
      const at = algoToday(), due = dueCount(), w = projCur(), pm = PROJ.M[w - 1];
      const ck = state.checkins.includes(today()), avg = ivAvg();
      const items = [
        { ok: !!state.done[n], icon: { learn: '📘', project: '🛠️', review: '🔁' }[d.type], t: `${TYPE_LABEL[d.type]} · 第 ${n} 天：${d.title}`, s: TYPE_TIME[d.type], href: `#/day/${n}` },
        an && { ok: !!state.anim[an.id], icon: '🎬', t: `动画：${an.title}`, s: state.anim[an.id] ? '已看过，可再看一遍' : `约 ${an.mins || 2} 分钟 · 先猜下一步再看`, href: `#/day/${n}` },
        at.p && (algoTodayCount() > 0
          ? { ok: true, icon: '🧮', t: `算法：今天已完成 ${algoTodayCount()} 道`, s: `下一道：${at.redo ? '重做 ' : ''}${at.p.id}. ${at.p.name}`, href: '#/algo' }
          : { ok: false, icon: '🧮', t: `算法：${at.redo ? '重做 ' : ''}${at.p.id}. ${at.p.name}`, s: `${at.p.group}${at.dueN > 1 ? ` · 还有 ${at.dueN - 1} 道待重做` : ''}`, href: '#/algo' }),
        { ok: due === 0, icon: '🃏', t: due ? `复习卡：${due} 张到期` : '复习卡：今天没有到期', s: '先回忆再看答案', href: '#/review' },
        { ok: projOf(w).status === 'done', icon: '🏗️', t: `项目 M${w}：${pm.t}`, s: `${projOf(w).status === 'doing' ? '进行中' : '未开始'} · 在项目日完成`, href: `#/project/${w}` },
        d.type === 'review' && { ok: ivThisWeek() > 0, icon: '🎤', t: '模拟面试：做一轮', s: `本周已做 ${ivThisWeek()} 轮`, href: '#/interview' },
      ].filter(Boolean);
      return `
      <div class="card">
        <div class="hero"><div>
          <div class="sub">${phase.name} · 第 ${d.week} 周 · ${esc(d.theme)}</div>
          <h1>第 ${n} 天：${esc(d.title)}</h1>
          <div class="sub">${lag > 0 ? `按日历今天是第 ${calDay()} 天，落后 ${lag} 天。不用补，按顺序往下学。` : lag < 0 ? `比日历超前 ${-lag} 天。` : '进度和日历一致。'}</div>
        </div><a class="btn primary" href="#/day/${n}">开始 →</a></div>
        <h3 style="margin-top:18px">今日清单</h3>
        <div class="todo">${items.map(i => `<a class="todo-i ${i.ok ? 'ok' : ''}" href="${i.href}"><span class="ti">${i.ok ? '✅' : i.icon}</span><span><b>${esc(i.t)}</b><i>${esc(i.s)}</i></span><span class="go">→</span></a>`).join('')}</div>
        ${d.type === 'learn' ? `<h3 style="margin-top:18px">课程日的时间这样分</h3><div class="vis">${VIS.hour || ''}</div>` : ''}
      </div>
      <div class="grid g4">
        <div class="card stat"><span class="sub">总进度</span><b>${doneN} / 365</b><div class="bar"><i style="width:${doneN / 3.65}%"></i></div></div>
        <div class="card stat"><span class="sub">算法</span><b>${algoDone()} / 100</b><span class="sub">掌握 ${algoMastered()} 道</span></div>
        <div class="card stat"><span class="sub">项目里程碑</span><b>${projDoneN()} / 52</b><span class="sub">当前 M${w}</span></div>
        <div class="card stat"><span class="sub">模拟面试</span><b>${avg === null ? '—' : avg + ' 分'}</b><span class="sub">共 ${state.iv.length} 轮 · 近 5 轮均分</span></div>
      </div>
      <div class="grid g2">
        <div class="card"><h3>打卡 · 连续 ${streak()} 天</h3>
          <button class="primary" id="checkin" ${ck ? 'disabled' : ''}>${ck ? '今日已打卡 ✓' : '今日打卡'}</button>
          <span class="sub" style="margin-left:8px">完成课程或记录算法时自动打卡</span>
          <div class="cal">${Array.from({ length: 28 }, (_, i) => { const day = addDays(today(), i - 27); return `<span class="${state.checkins.includes(day) ? 'on' : ''}" title="${day}"></span>`; }).join('')}</div></div>
        <div class="card"><h3>下一个里程碑 · 第 ${next.day} 天</h3><p style="margin:0 0 10px">${esc(next.text)}</p>
          <div class="sub">求职：${state.jobs.length ? `${state.jobs.filter(j => !['offer', 'fail', 'prep'].includes(j.stage)).length} 个进行中，${state.jobs.filter(j => j.stage === 'offer').length} 个 Offer` : (d.week >= 48 ? '正式投递阶段，去"求职"页记录' : d.week >= 40 ? '可以投 2～3 家非首选大厂拿反馈，去"求职"页记录' : '先在第 40 周试投、第 48 周正式投递；之前先在"面试"页练习')}</div></div>
      </div>`;
    },
    bind() { const ck = $('#checkin'); if (ck) ck.onclick = () => { checkin(); save(); route(true); toast('已打卡'); }; },
  };

  // ===== 计划 =====
  views.plan = {
    html() {
      const cur = curDay();
      const bar = PHASES.map(p => `<i style="flex:${p.weeks[1] - p.weeks[0] + 1};background:${p.color}"></i>`).join('');
      return `<div class="card"><h1>365 天计划</h1>
        <div class="vis" style="margin:14px 0 18px">${VIS.plan || ''}</div>
        <div class="sub">下面是每一天的安排：蓝色是课程日，绿色是项目日，黄色是复盘日。365 天都有完整课程，点格子进入当天。</div>
        <div class="phase-bar">${bar}</div>
        <div class="phase-legend">${PHASES.map(p => `<span style="--c:${p.color}">${p.name}（第 ${p.weeks[0]}～${p.weeks[1]} 周）</span>`).join('')}</div>
        <h3 style="margin-top:16px">里程碑</h3>
        ${MILESTONES.map(m => `<div class="ms"><b>第 ${m.day} 天</b><span>第 ${m.week} 周 · ${esc(m.text)}</span></div>`).join('')}</div>` +
        PHASES.map(p => `<div class="phase-head"><h2 style="color:${p.color}">${p.name}</h2><span class="sub">${esc(p.goal)}</span></div>
        <div class="card">${WEEKS.slice(p.weeks[0] - 1, p.weeks[1]).map((w, i) => {
          const wk = p.weeks[0] + i;
          const cells = days.filter(d => d.week === wk).map(d => `<a class="cell ${d.type} ${state.done[d.n] ? 'done' : ''} ${d.n === cur ? 'cur' : ''} " href="#/day/${d.n}" title="${esc(d.title)}">
            <div class="dn">D${d.n}</div><div class="tt">${esc(d.type === 'learn' ? d.title : d.type === 'project' ? PROJ.M[wk - 1].t : '闭卷 + 模拟面试')}</div></a>`).join('');
          return `<div class="week"><div class="week-name"><b>第 ${wk} 周</b>${esc(w[0])}</div><div class="cells">${cells}</div></div>`;
        }).join('')}</div>`).join('') +
        `<div class="card"><a class="cell review" href="#/day/365" style="display:inline-block;padding:10px 14px"><span class="dn">D365</span> 年度总结与下一年计划</a></div>`;
    },
  };

  // ===== 某一天 =====
  // 一道猜输出题。选项按固定种子打乱；答题后只替换这一块（见 views.day.bind）
  const quizItem = (n, q, i, a) => `<div class="q"><b>${i + 1}.</b><pre>${esc(q.code)}</pre><div class="opts">${perm(n, i, q.opts.length).map(j => {
    const cls = a === undefined ? '' : j === q.ans ? 'right' : j === a ? 'wrong' : '';
    return `<button class="opt ${cls}" data-q="${i}" data-o="${j}" ${a !== undefined ? 'disabled' : ''}>${esc(q.opts[j])}</button>`;
  }).join('')}</div>${a !== undefined ? `<div class="explain" tabindex="-1">${a === q.ans ? '✓ 正确。' : '✗ 错了。'}${esc(q.explain)}</div>` : ''}</div>`;
  // 机制动画：课程页和动画库共用；看完记进 state.anim，预测答错 / 复述卡进复习卡
  function animCard(q, a, scene, msg) {
    if (Object.values(allCards()).some(c => c.q === q)) return toast('这张卡已经在复习里了');
    addCard(q, a, `动画：${scene.title}`); save(); toast(msg || '已加进复习卡');
  }
  function bindAnims() {
    $$('#app .anim[data-anim]').forEach(el => {
      const sc = ANIM.byId(el.dataset.anim);
      if (!sc) return;
      ANIM.bind(el, sc, {
        onDone: () => { state.anim[sc.id] = today(); save(); },
        onWrong: q => animCard(`动画预测：${q.q}`, `${q.opts[q.ans]}。${q.why}`, sc, '猜错了，这道预测已加入复习卡'),
        addCard: (q, a) => animCard(q, a, sc),
      });
    });
  }

  // ===== 动画库 =====
  views.anim = {
    html(arg) {
      const sc = arg && ANIM.byId(arg);
      if (sc) {
        const d = days[sc.day - 1];
        return `<div class="card an-page">
          <div class="row"><a class="btn" href="#/anim">← 动画库</a><span class="sub">第 ${sc.day} 天 · 第 ${sc.week} 周 · ${esc(d.theme)}</span></div>
          <div style="margin-top:12px">${ANIM.player(sc, { watched: !!state.anim[sc.id] })}</div>
          <div class="row" style="margin-top:14px"><a class="btn primary" href="#/day/${sc.day}">去第 ${sc.day} 天课程 →</a><span class="sub">动画是引子，完整讲解、代码和题目在课程页</span></div>
        </div>`;
      }
      const watched = ANIM.list.filter(s => state.anim[s.id]).length;
      const groups = PHASES.map(p => ({ p, list: ANIM.list.filter(s => s.week >= p.weeks[0] && s.week <= p.weeks[1]) })).filter(x => x.list.length);
      const card = s => {
        const d = days[s.day - 1];
        return `<a class="an-card" href="#/anim/${s.id}" style="--c:${s.color || 'var(--accent)'}">
          <span class="an-ico">▶</span>
          <span class="an-info"><b>${s.title}</b><i>第 ${s.day} 天 · 第 ${s.week} 周 · ${esc(d.theme)}</i><span>${s.intro}</span></span>
          <span class="an-st ${state.anim[s.id] ? 'ok' : ''}">${state.anim[s.id] ? '已看过 ✓' : `${s.steps.length} 步 · 约 ${s.mins || 2} 分钟`}</span>
        </a>`;
      };
      return `<div class="card"><div class="hero"><div><h1>机制动画</h1>
        <p class="sub" style="margin:0">把"谁先执行、状态怎么变"画成一步一步的过程。先猜下一步，再看结果，最后闭卷复述——猜错和复述都会变成复习卡。</p></div>
        <div class="stat" style="text-align:right"><span class="sub">已看</span><b>${watched} / ${ANIM.list.length}</b></div></div>
        <div class="vis" style="margin-top:14px"><div class="pipe an-steps">
          <div class="pn"><div class="ring" style="--c:#6c8cff">1</div><b>先猜</b><span>下一步会发生什么</span></div><div class="pa"></div>
          <div class="pn"><div class="ring" style="--c:#b18cff">2</div><b>再看</b><span>单步播放 / 回退</span></div><div class="pa"></div>
          <div class="pn"><div class="ring" style="--c:#f5b94a">3</div><b>复述</b><span>闭卷讲一遍</span></div><div class="pa"></div>
          <div class="pn"><div class="ring" style="--c:#3ecf8e">4</div><b>进复习</b><span>按间隔重复</span></div>
        </div></div></div>
        ${groups.map(({ p, list }) => `<div class="phase-head"><h2 style="color:${p.color}">${p.name}</h2><span class="sub">第 ${p.weeks[0]}～${p.weeks[1]} 周</span></div><div class="card">${list.map(card).join('')}</div>`).join('')}
        <div class="card"><h3>为什么动画要"手动一步一步看"</h3>
          <p>连续播放很容易产生"我看懂了"的错觉。这里每个动画默认停在每一步，关键步骤先让你猜，猜完再揭晓；看不懂可以回退，看完还要用自己的话复述。研究依据见<a href="#/method">方法</a>页的"分段动画 + 先猜后看"。</p>
          <p class="sub">目前覆盖第 2～27 周最需要"看过程"的机制；后面阶段按同一套模板补，新增规范在 <code>web/data/anim/SPEC.md</code>。</p></div>`;
    },
    bind(arg) {
      bindAnims();
      if (arg && ANIM.byId(arg)) {
        const el = $('#app .anim');
        if (el) el.focus({ preventScroll: true });
      }
    },
  };

  views.day = {
    html(arg) {
      const n = Math.min(365, Math.max(1, parseInt(arg, 10) || curDay()));
      const d = days[n - 1], L = DAYS[n], done = !!state.done[n], scene = ANIM.byDay(n);
      const nav = `<div class="lesson-nav">${n > 1 ? `<a class="btn" href="#/day/${n - 1}">← 第 ${n - 1} 天</a>` : '<span></span>'}
        <a class="btn" href="#/plan">计划</a>${n < 365 ? `<a class="btn" href="#/day/${n + 1}">第 ${n + 1} 天 →</a>` : '<span></span>'}</div>`;
      const header = `<div class="card ${done ? 'done-box' : ''}">
        <div class="row"><span class="tag ${d.type}">${TYPE_LABEL[d.type]} · ${TYPE_TIME[d.type]}</span><span class="sub">第 ${d.week} 周 · ${esc(d.theme)}</span>${done ? `<span class="tag review">已完成 ${state.done[n]}</span>` : ''}</div>
        <h1 style="margin-top:8px">第 ${n} 天：${esc(d.title)}</h1>
        ${L ? `<div><b>目标：</b>${L.goal}</div><div class="sub"><b>为什么重要：</b>${L.why}</div>` : ''}</div>`;
      let body = '';
      if (L) {
        const qs = state.quiz[n] || {};
        const quiz = (L.quiz || []).map((q, i) => quizItem(n, q, i, qs[i])).join('');
        const pad = String(n).padStart(3, '0');
        const ksecs = FLOW.sections(L.theory || '');
        const flow = ksecs.length > 1
          ? `<div class="card kflow-card">
              <div class="kflow-top"><h3>② 知识流程图 <span class="sub">${ksecs.length} 个知识点 · 点节点展开，先扫流程再看细节</span></h3>
                <button type="button" id="kToggle">展开全部讲解</button></div>
              ${FLOW.flowHtml(ksecs)}
              <h4 class="vt k-detail-title">③ 按知识点展开讲解（点标题展开）</h4>
              <div class="kdetails">${FLOW.detailHtml(ksecs)}</div>
            </div>`
          : `<div class="card"><h3>② 知识流程图</h3><div class="section">${L.theory}</div></div>`;
        const code = L.code ? `<div class="card"><h3>④ 代码 Demo · ${esc(L.code.file)}（先看懂，再去 VS Code 自己敲）</h3>
          ${L.hideCode ? `<div class="out hide" id="codeBox" data-keep="code"><pre><code>${esc(L.code.src)}</code></pre><div class="reveal"><button id="revealCode">先自己写 20 分钟，写不出来再看参考代码</button></div></div>` : `<pre><code>${esc(L.code.src)}</code></pre>`}
          <div class="sub">运行：</div><pre>${esc(L.code.run)}</pre>
          ${L.code.verified === false ? `<div class="vwarn">⚠️ 这段代码需要：${esc(L.code.env || '额外环境')}。下面是<b>预期输出</b>，请自己运行确认。</div>` : '<div class="vok">✅ 已在 JDK 21 / Python 3.12 / Node 实际运行，下面是真实输出</div>'}
          <div class="vsc"><b>💻 在 VS Code / 终端里敲一遍</b>（在仓库根目录运行）
            <div class="row"><code>node study-days/day.js ${n}</code><span class="sub">打开 Day${pad} 文件夹 + 练习文件</span><button data-copy="node study-days/day.js ${n}">复制</button></div>
            <div class="row"><code>node study-days/day.js ${n} check</code><span class="sub">运行你的代码，和 expected.txt 逐行比对</span><button data-copy="node study-days/day.js ${n} check">复制</button></div>
            <details data-keep="vsc"><summary class="sub">第一次用 / 更多命令</summary><pre>node study-days/day.js ${n} answer   # 看参考答案（先自己写完）
node study-days/day.js next         # 打开下一个还没完成的日子
node study-days/day.js status       # 总进度 + 各阶段进度

# 旧版 practice/ 仍可用：node practice/day.js ${n}</pre>
            <div class="sub">每天的讲解、完整例子、练习文件和期望输出都在 <code>study-days/Day${pad}/</code>，练习进度存在 <code>study-days/.progress.json</code>（不进 Git）。</div></details></div>
          <div class="sub">先猜输出，再点开：</div>
          <div class="out hide" id="outBox" data-keep="out"><pre>${esc(L.code.output)}</pre><div class="reveal"><button id="revealOut">我猜好了，看真实输出</button></div></div></div>` : '';
        body = `${(VIS[n] || scene) ? `<div class="card"><div class="kvis-head"><h3>① ${scene ? '先看懂：动画 + 一张图' : '一张图看懂（先看这里）'}</h3>
            ${VIS[n] ? '<button type="button" class="vis-zoom-btn" id="visZoom">⤢ 放大看图</button>' : ''}</div>
            ${scene ? `<div class="an-inline"><div class="an-first-hint">▶ 先动起来看：每一步先猜，再看结果；看完用一句话复述。</div>${ANIM.player(scene, { watched: !!state.anim[scene.id] })}</div>` : ''}
            ${scene && VIS[n] ? `<h4 class="vt" style="margin:18px 0 10px">看完动画，再看这张总结图</h4>` : ''}
            ${VIS[n] ? `<div class="vis" id="visMain">${VIS[n]}</div>` : ''}</div>` : ''}
          ${flow}
          ${code}
          <div class="card"><h3>⑤ 猜输出（检索练习）</h3>${quiz}</div>
          <div class="card"><h3>⑥ 动手任务</h3><div>${L.task}</div>${d.type === 'project' ? `<p><a class="btn" href="#/project/${d.week}">去项目页提交 M${d.week} →</a></p>` : ''}${d.type === 'review' ? `<p><a class="btn" href="#/interview">去做模拟面试 →</a></p>` : ''}</div>
          <div class="card"><h3>⑦ AI 教练（让 AI 提问和点评，不要它直接给答案）</h3>
            ${AI.ready() ? '<div id="coach"></div>' : Chat.fallback(L.ai)}</div>`;
      } else if (d.type === 'project') {
        const w = d.week, m = PROJ.M[w - 1], ps = projOf(w);
        body = `<div class="card"><h3>本周里程碑 M${w} · ${esc(m.s)}</h3><h2>${esc(m.t)}</h2>
          <p><b>交付物：</b>${esc(m.g)}</p><b>验收标准：</b><ul>${m.a.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
          <div class="talk"><b>🎤 面试时怎么讲：</b>${esc(m.i)}</div>
          <p class="row"><span class="tag ${ps.status === 'done' ? 'review' : ps.status === 'doing' ? 'practice' : ''}">${{ todo: '未开始', doing: '进行中', done: '已完成' }[ps.status]}</span>
          <a class="btn primary" href="#/project/${w}">去项目页：填仓库链接、勾验收、让 AI review →</a></p></div>`;
      } else if (d.type === 'review') {
        body = `<div class="card"><h3>复盘日流程（约 2 小时）</h3>
          <div class="vis"><div class="pipe">
            <div class="pn"><div class="ring" style="--c:#6c8cff">15'</div><b>白纸回忆</b><span>写出本周知识点</span></div><div class="pa"></div>
            <div class="pn"><div class="ring" style="--c:#b18cff">20'</div><b>复习卡</b><span>闭卷过一遍</span></div><div class="pa"></div>
            <div class="pn"><div class="ring" style="--c:#f5b94a">20'</div><b>对照找漏</b><span>翻本周课程</span></div><div class="pa"></div>
            <div class="pn"><div class="ring" style="--c:#3ecf8e">45'</div><b>模拟面试</b><span>本周主题</span></div><div class="pa"></div>
            <div class="pn"><div class="ring" style="--c:#ff6b6b">20'</div><b>记错题</b><span>薄弱点进复习卡</span></div></div></div>
          <p class="row"><a class="btn" href="#/review">去复习卡</a><a class="btn primary" href="#/interview">去模拟面试</a></p></div>`;
      } else {
        const prompt = P.teach(n, d);
        body = `<div class="card"><h3>① AI 讲这一课</h3>
          <p class="sub">这一天还没有离线课程。${AI.ready() ? '点下面的按钮，AI 教练会按"一句话 → 比喻 → 对比 → 代码 → 检验题"的结构现场讲，讲完你作答。' : ''}AI 生成的代码请自己运行确认。课程按阶段生成，每个阶段开始前一周补齐；也可以对 Kiro 说"按 web/data/days/SPEC.md 生成第 ${n} 天所在阶段的课程"，生成后会有大图和实际运行过的代码。</p>
          ${AI.ready() ? '<div id="teach"><button class="primary" id="startTeach">开始上课</button></div>' : Chat.fallback(prompt)}</div>`;
      }
      const nanny = window.NANNY && L ? window.NANNY.html(d, L, PROJ.M[d.week - 1], n) : '';
      return nav + header + nanny + body + this.finish(n, L, d) + nav;
    },
    finish(n, L, d) {
      const done = !!state.done[n];
      const qTotal = L ? (L.quiz || []).length : 0, qDone = Object.keys(state.quiz[n] || {}).length;
      const ph = { learn: '用自己的话写 3 句：今天学了什么、最容易错的点、和 JS / 前端的区别。', project: '写下：完成了什么、卡在哪里、下周项目日先做什么。', review: '写下：本周最薄弱的 2 个点、模拟面试得分、下周重点。' }[d.type];
      return `<div class="card ${done ? 'done-box' : ''}"><h3>⑧ 闭卷总结（不看上面内容）</h3>
        <textarea id="note" aria-label="闭卷总结" placeholder="${ph}">${esc(state.notes[n] || '')}</textarea>
        <div class="row" style="margin-top:10px">${done ? `<button id="undo">撤销完成</button><span class="sub">完成于 ${state.done[n]}</span>`
          : `<button class="green" id="finish">完成第 ${n} 天</button><span class="sub">${qTotal ? `猜输出 <span id="qDone">${qDone}</span>/${qTotal} · ` : ''}总结至少 20 字</span>`}</div>
        ${L && L.recall ? `<div class="sub" style="margin-top:10px">完成后，这 ${L.recall.length} 张回忆卡会按 1 / 3 / 7 / 14 / 30 / 60 天间隔出现在"复习"里。</div>` : ''}</div>`;
    },
    bind(arg) {
      const n = Math.min(365, Math.max(1, parseInt(arg, 10) || curDay())), L = DAYS[n], d = days[n - 1];
      bindAnims();
      // 知识流程图：点节点展开对应小节并滚动过去；支持展开 / 收起全部
      const ksecs = $$('.ksec'), kToggle = $('#kToggle');
      const syncKToggle = () => { if (!kToggle || !ksecs.length) return; kToggle.textContent = ksecs.every(x => x.open) ? '收起全部讲解' : '展开全部讲解'; };
      if (kToggle) {
        kToggle.onclick = () => { const openAll = !ksecs.every(x => x.open); ksecs.forEach(x => { x.open = openAll; }); syncKToggle(); };
        ksecs.forEach(x => x.addEventListener('toggle', syncKToggle));
        syncKToggle();
      }
      $$('.knode').forEach(b => (b.onclick = () => {
        const el = $('#k-' + b.dataset.k); if (!el) return;
        el.open = true;
        const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        syncKToggle();
      }));
      const vz = $('#visZoom'), vm = $('#visMain');
      if (vz && vm) vz.onclick = () => openVisZoom(vm.innerHTML);
      $$('.opt').forEach(b => (b.onclick = () => {
        const i = +b.dataset.q; state.quiz[n] = state.quiz[n] || {};
        if (state.quiz[n][i] !== undefined) return;
        state.quiz[n][i] = +b.dataset.o;
        const q = L.quiz[i];
        (state.quizOk[n] = state.quizOk[n] || {})[i] = +b.dataset.o === q.ans;
        if (+b.dataset.o !== q.ans && !state.wrongCards[`${n}:${i}`]) {
          // 答错的题自动变成复习卡：明天先考一次，按间隔重复巩固
          const id = uid();
          state.custom[id] = { q: q.code.length > 400 ? q.code.slice(0, 400) + '…' : q.code, a: `${q.opts[q.ans]}。${q.explain}`, src: `第 ${n} 天错题` };
          state.cards['c-' + id] = { box: 0, due: addDays(today(), 1) };
          state.wrongCards[`${n}:${i}`] = id;
          toast('答错了，这道题已加入复习卡，明天再考你一次');
        }
        save();
        // 只替换这一道题：整页重绘会收起"详细讲解"、重新模糊已揭晓的输出，页面还会跳走
        const box = b.closest('.q'), top = box.getBoundingClientRect().top, tmp = document.createElement('div');
        tmp.innerHTML = quizItem(n, q, i, state.quiz[n][i]);
        const fresh = tmp.firstElementChild; box.replaceWith(fresh);
        window.scrollBy(0, fresh.getBoundingClientRect().top - top);       // 抵消浏览器滚动锚定带来的偏移，题目停在原位
        fresh.querySelector('.explain').focus({ preventScroll: true });   // 读屏软件能读到对错和解析
        const qd = $('#qDone'); if (qd) qd.textContent = Object.keys(state.quiz[n]).length;
      }));
      const ro = $('#revealOut'); if (ro) ro.onclick = () => $('#outBox').classList.remove('hide');
      const rc = $('#revealCode'); if (rc) rc.onclick = () => $('#codeBox').classList.remove('hide');
      const coach = $('#coach'); if (coach) Chat.mount(coach, { system: P.coach(n, d.title), aiName: 'AI 教练', placeholder: '问 AI 教练，或说"考考我"' });
      const st = $('#startTeach');
      if (st) st.onclick = () => Chat.mount($('#teach'), { system: P.teach(n, d), aiName: 'AI 教练', autoStart: `开始讲第 ${n} 天：${d.title}`, placeholder: '回答检验题，或继续提问' });
      const note = $('#note');
      if (note) {
        const saveNote = debounceSave(v => { state.notes[n] = v; save(); });
        note.oninput = () => saveNote(note.value);
      }
      const fin = $('#finish');
      if (fin) fin.onclick = () => {
        const qTotal = L ? (L.quiz || []).length : 0, qDone = Object.keys(state.quiz[n] || {}).length;
        if (qDone < qTotal) return toast(`还有 ${qTotal - qDone} 道猜输出没做`);
        if (note.value.trim().length < 20) return toast('闭卷总结至少写 20 字');
        fin.disabled = true;
        state.done[n] = today(); state.notes[n] = note.value; checkin();
        (L?.recall || []).forEach((_, i) => { const id = `${n}-${i}`; if (!state.cards[id]) state.cards[id] = { box: 0, due: addDays(today(), INTERVALS[0]) }; });
        save(); toast(`第 ${n} 天完成`);
        location.hash = n < 365 ? `#/day/${n + 1}` : '#/today';
      };
      const undo = $('#undo');
      if (undo) undo.onclick = () => { if (!confirm(`撤销第 ${n} 天的完成状态？已加入复习的卡片会保留。`)) return; delete state.done[n]; save(); route(true); };
    },
  };

  // ===== 算法 =====
  let algoOpen = null;
  views.algo = {
    html() {
      const at = algoToday(), dueL = algoDueList(), R = ALGO.RESULTS;
      const chip = p => {
        const a = state.algo[p.id];
        if (!a?.log?.length) return '<span class="chip">未做</span>';
        if (a.streak >= 3) return '<span class="chip ok">已掌握</span>';
        const last = a.log.at(-1).r;
        return `<span class="chip" style="--c:${R[last].color}">${R[last].label}</span><span class="sub">${a.due <= today() ? '今天重做' : a.due + ' 重做'}</span>`;
      };
      const btns = p => Object.entries(R).map(([k, v]) => `<button class="rb" data-id="${p.id}" data-r="${k}" style="--c:${v.color}">${v.label}</button>`).join('');
      const pct = algoDone();
      return `<div class="card"><h1>算法 · LeetCode 热题 100</h1>
        <div class="vis"><div class="tldr"><div class="tag">一句话说清</div><div class="say">每天 <b>1 道</b>，做错的题<b>过几天再做一遍</b>，直到连续 3 次独立做出</div></div></div>
        <div class="grid g4" style="margin-top:14px">
          <div class="stat"><span class="sub">做过</span><b>${pct} / 100</b><div class="bar"><i style="width:${pct}%"></i></div></div>
          <div class="stat"><span class="sub">已掌握</span><b>${algoMastered()}</b><span class="sub">连续 3 次独立做出</span></div>
          <div class="stat"><span class="sub">待重做</span><b>${dueL.length}</b><span class="sub">今天到期</span></div>
          <div class="stat"><span class="sub">今天已记录</span><b>${algoTodayCount()} 道</b><span class="sub">目标 1 道</span></div></div></div>
      ${at.p ? `<div class="card today-algo"><h3>${at.redo ? '🔁 今天先重做这道' : '🆕 今天这道'}</h3>
        <h2><a href="https://leetcode.cn/problems/${at.p.slug}/" target="_blank" rel="noopener">${at.p.id}. ${esc(at.p.name)} ↗</a> <span class="lv lv-${at.p.lv}">${{ E: '简单', M: '中等', H: '困难' }[at.p.lv]}</span></h2>
        <div class="sub">${esc(at.p.group)}：${esc(at.p.tip)}</div>
        <ol class="sub"><li>先自己想 15 分钟，写不出来再要提示</li><li>用 Java 提交通过后，回来记录结果</li><li>能说出时间和空间复杂度才算做完</li></ol>
        <div class="row">${btns(at.p)}</div>
        <div style="margin-top:14px">${AI.ready() ? `<div id="algoChat"><button id="algoHint">问 AI 要提示（不给答案）</button></div>` : Chat.fallback(P.algo(at.p))}</div></div>`
        : '<div class="card"><h2>🎉 100 道都做过了，按重做队列继续巩固</h2></div>'}
      <div class="card"><h3>全部题目（按题型）</h3>
        ${ALGO.GROUPS.map(([g, tip, ps]) => {
          const list = ALGO.LIST.filter(p => p.group === g), n = list.filter(p => state.algo[p.id]?.log?.length).length;
          return `<details class="ag" ${algoOpen === g || (!algoOpen && at.p && at.p.group === g) ? 'open' : ''} data-g="${esc(g)}"><summary><b>${esc(g)}</b><span class="sub">${n} / ${ps.length} · ${esc(tip)}</span></summary>
            ${list.map(p => `<div class="arow"><a href="https://leetcode.cn/problems/${p.slug}/" target="_blank" rel="noopener">${p.id}. ${esc(p.name)}</a>
              <span class="lv lv-${p.lv}">${{ E: '简单', M: '中等', H: '困难' }[p.lv]}</span><span class="st">${chip(p)}</span><span class="rbs">${btns(p)}</span></div>`).join('')}</details>`;
        }).join('')}</div>`;
    },
    bind() {
      $$('.rb').forEach(b => (b.onclick = () => {
        const p = ALGO.LIST.find(x => x.id === +b.dataset.id);
        algoRecord(p.id, b.dataset.r); algoOpen = p.group;
        const a = state.algo[p.id];
        toast(a.due ? `已记录，${diff(a.due, today())} 天后重做` : '已掌握，移出重做队列');
        route(true);
      }));
      $$('details.ag').forEach(dt => dt.addEventListener('toggle', () => { if (dt.open) algoOpen = dt.dataset.g; }));
      const h = $('#algoHint');
      if (h) h.onclick = () => { const p = algoToday().p; Chat.mount($('#algoChat'), { system: P.algo(p), aiName: '算法教练', autoStart: '我准备做这道题，请给我第 1 级提示。', placeholder: '说"再给提示"，或贴出你的代码' }); };
    },
  };

  // ===== 项目 =====
  views.project = {
    html(arg) {
      const cur = projCur(), open = parseInt(arg, 10) || cur;
      const stages = PROJ.STAGES.map(s => {
        const ws = PROJ.M.slice(s.weeks[0] - 1, s.weeks[1]), done = ws.filter((_, i) => projOf(s.weeks[0] + i).status === 'done').length;
        return `<div class="stg" style="--c:${s.color}"><b>${esc(s.name)}</b><i>第 ${s.weeks[0]}～${s.weeks[1]} 周 · ${done} / ${ws.length}</i><div class="bar"><i style="width:${done / ws.length * 100}%;background:${s.color}"></i></div><span class="sub">${esc(s.desc)}</span></div>`;
      }).join('');
      return `<div class="card"><h1>主线项目：YokeAgent + 140 万用户业务</h1>
        <div class="vis"><div class="tldr"><div class="tag">一句话说清</div><div class="say">每个项目日完成 <b>1 个里程碑</b>，52 个里程碑 = 一个能写进简历、能现场演示的<b>真项目</b></div></div></div>
        <div class="stgs">${stages}</div>
        <h3 style="margin-top:16px">一句话项目简介（模拟面试"项目深挖"会用到）</h3>
        <textarea id="projDesc" aria-label="一句话项目简介" placeholder="例如：YokeAgent 生产级 AI 应用平台，React/Taro + Spring Boot + Spring AI + Python FastAPI Sidecar + PostgreSQL/pgvector + LangGraph + MCP；支持流式多端、工具权限、断点续跑、人工审批、全链路 Trace，评测成功率从 62% 提升到 85%">${esc(state.projDesc)}</textarea></div>
      ${PROJ.STAGES.map(s => `<div class="phase-head"><h2 style="color:${s.color}">${esc(s.name)}</h2><span class="sub">${esc(s.desc)}</span></div><div class="card">
        ${PROJ.M.slice(s.weeks[0] - 1, s.weeks[1]).map((m, i) => {
          const w = s.weeks[0] + i, ps = projOf(w), link = safeUrl(ps.link);
          return `<details class="mile ${ps.status}" id="m${w}" ${w === open ? 'open' : ''} data-w="${w}" data-keep="m${w}"><summary>
            <span class="mw">M${w}</span><b>${esc(m.t)}</b><span class="sub">${esc(m.s)}</span><span class="chip ${ps.status === 'done' ? 'ok' : ''}">${{ todo: '未开始', doing: '进行中', done: '✓ 已完成' }[ps.status]}</span>${w === cur ? '<span class="chip cur">当前</span>' : ''}</summary>
            <div class="mile-b">
              <p><b>交付物：</b>${esc(m.g)}</p>
              <div><b>验收标准：</b>${m.a.map((x, j) => `<label class="acc"><input type="checkbox" data-w="${w}" data-j="${j}" ${ps.acc?.[j] ? 'checked' : ''}> ${esc(x)}</label>`).join('')}</div>
              <div class="talk"><b>🎤 面试时怎么讲：</b>${esc(m.i)}</div>
              <div class="row" style="margin-top:10px"><input type="text" class="plink" aria-label="里程碑仓库链接" data-w="${w}" placeholder="GitHub 仓库 / PR / commit 链接" value="${esc(ps.link)}" style="flex:1;min-width:220px">
                ${link ? `<a class="btn" href="${esc(link)}" target="_blank" rel="noopener">打开 ↗</a>` : ''}</div>
              <textarea class="pnote" aria-label="里程碑记录" data-w="${w}" placeholder="记录：做了什么、遇到的坑、拿到的数据（面试素材）" style="margin-top:8px">${esc(ps.note)}</textarea>
              <div class="row" style="margin-top:8px">${['todo', 'doing', 'done'].map(k => `<button class="pst ${ps.status === k ? 'primary' : ''}" data-w="${w}" data-s="${k}">${{ todo: '未开始', doing: '进行中', done: '完成' }[k]}</button>`).join('')}</div>
              <h4 style="margin:16px 0 6px">AI Code Review</h4>
              ${AI.ready() ? `<div class="rv" data-w="${w}"><button class="rvStart" data-w="${w}">开始 review（把代码或 diff 贴给 AI）</button></div>` : Chat.fallback(P.review_ext(w, m, ps.link))}
            </div></details>`;
        }).join('')}</div>`).join('')}`;
    },
    bind(arg) {
      const open = parseInt(arg, 10);
      if (open) setTimeout(() => { const el = $('#m' + open); if (el) el.scrollIntoView({ block: 'start' }); }, 0);
      const set = (w, patch) => { state.proj[w] = { ...projOf(w), ...patch }; save(); };
      const pd = $('#projDesc');
      if (pd) { const saveDesc = debounceSave(v => { state.projDesc = v; save(); }); pd.oninput = () => saveDesc(pd.value); }
      $$('.acc input').forEach(c => (c.onchange = () => { const w = +c.dataset.w, acc = [...(projOf(w).acc || [])]; acc[+c.dataset.j] = c.checked; set(w, { acc, status: projOf(w).status === 'todo' ? 'doing' : projOf(w).status }); }));
      $$('.plink').forEach(i => (i.onchange = () => { const v = i.value.trim(); if (v && !safeUrl(v)) return toast('链接要以 http:// 或 https:// 开头'); set(+i.dataset.w, { link: v }); history.replaceState(null, '', '#/project/' + i.dataset.w); route(true); }));
      $$('.pnote').forEach(t => { const saveNote = debounceSave(v => set(+t.dataset.w, { note: v })); t.oninput = () => saveNote(t.value); });
      $$('.pst').forEach(b => (b.onclick = () => {
        const w = +b.dataset.w, s = b.dataset.s, m = PROJ.M[w - 1], ps = projOf(w);
        if (s === 'done') {
          const unchecked = m.a.length - (ps.acc || []).filter(Boolean).length;
          if (unchecked && !confirm(`还有 ${unchecked} 条验收标准没勾选，确定标记完成？`)) return;
          if (!ps.link && !confirm('还没填仓库链接，确定标记完成？')) return;
        }
        set(w, { status: s, doneAt: s === 'done' ? today() : null }); if (s === 'done') { checkin(); save(); toast(`M${w} 完成`); }
        history.replaceState(null, '', '#/project/' + w); route(true);
      }));
      $$('.rvStart').forEach(b => (b.onclick = () => {
        const w = +b.dataset.w, m = PROJ.M[w - 1];
        Chat.mount(b.parentElement, { system: P.review(w, m), aiName: 'Reviewer', placeholder: '贴代码、diff 或实现说明（长代码分几次发）' });
      }));
    },
  };

  // ===== 模拟面试 =====
  let ivSetup = { type: 'project', round: 'r1', company: '腾讯' };
  views.interview = {
    html(arg) {
      if (arg && IV.TYPES.some(t => t.id === arg)) ivSetup.type = arg;
      const cur = state.ivCur;
      const hist = state.iv.slice().reverse();
      const scores = state.iv.filter(x => typeof x.score === 'number').slice(-12);
      const tName = id => (IV.TYPES.find(t => t.id === id) || {}).name || id;
      const rName = id => (IV.ROUNDS.find(t => t.id === id) || {}).name || id;
      const setup = `<div class="ivtypes">${IV.TYPES.map(t => `<button class="ivt ${ivSetup.type === t.id ? 'on' : ''}" data-t="${t.id}"><span>${t.icon}</span><b>${t.name}</b><i>${t.desc}</i></button>`).join('')}</div>
        <div class="row" style="margin-top:12px"><label>轮次 <select id="ivRound">${IV.ROUNDS.map(r => `<option value="${r.id}" ${ivSetup.round === r.id ? 'selected' : ''}>${r.name}</option>`).join('')}</select></label>
        <label>公司风格 <select id="ivCo">${IV.COMPANIES.map(c => `<option ${ivSetup.company === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label></div>
        ${ivSetup.type === 'project' && !state.projDesc ? '<p class="sub">提示：先到"项目"页写一句话项目简介，面试官会围绕它追问。</p>' : ''}`;
      const opts = { ...ivSetup, project: state.projDesc, level: levelText() };
      return `<div class="card"><h1>AI 模拟面试</h1>
        <div class="vis"><div class="tldr"><div class="tag">一句话说清</div><div class="say">AI 扮演目标公司面试官，<b>一次问一题、连环追问</b>，结束后<b>打分并列出薄弱点</b></div></div></div></div>
      ${cur ? `<div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">进行中：${tName(cur.type)} · ${rName(cur.round)} · ${esc(cur.company)}</h2><button id="ivAbort">放弃本轮</button></div>
          <p class="sub">像真实面试一样回答，不要查资料。答完所有问题后点"结束并评分"。</p><div id="ivChat"></div></div>`
        : `<div class="card"><h3>选择面试类型</h3>${setup}
          <div style="margin-top:14px">${AI.ready() ? '<button class="primary" id="ivStart">开始面试</button>'
            : Chat.fallback(IV.external(opts), '复制下面的提示词，粘贴到你常用的 AI 工具里开始面试；结束后把分数和薄弱点记在下方，薄弱点会自动变成复习卡。')}</div>
          ${AI.ready() ? '' : `<div class="manual"><h4>手动记录一轮面试</h4><div class="row"><input type="text" id="mScore" aria-label="面试总分" placeholder="总分 0～100" style="width:140px"></div>
            <textarea id="mWeak" aria-label="面试薄弱点" placeholder="薄弱点，每行一条，格式：知识点：正确答案（会自动变成复习卡）" style="margin-top:8px"></textarea>
            <button id="mSave" style="margin-top:8px">保存记录</button></div>`}</div>`}
      <div class="card"><h3>面试记录 · 共 ${state.iv.length} 轮${ivAvg() !== null ? ` · 近 5 轮均分 ${ivAvg()}` : ''}</h3>
        ${scores.length ? `<div class="sbars">${scores.map(s => `<div class="sb" title="${s.at.slice(0, 10)} ${tName(s.type)}"><i style="height:${s.score}%;background:${s.score >= 80 ? 'var(--green)' : s.score >= 60 ? 'var(--yellow)' : 'var(--red)'}"></i><span>${s.score}</span></div>`).join('')}</div>` : '<p class="sub">还没有记录。</p>'}
        ${hist.map(h => `<details class="ivh" data-keep="iv-${esc(h.id)}"><summary><b>${h.at.slice(0, 10)}</b> ${tName(h.type)} · ${rName(h.round)} · ${esc(h.company || '')}<span class="chip" style="--c:${h.score >= 80 ? 'var(--green)' : h.score >= 60 ? 'var(--yellow)' : 'var(--red)'}">${h.score ?? '—'} 分</span>${h.verdict ? `<span class="sub">${esc(h.verdict)}</span>` : ''}</summary>
          <div class="md">${md(h.report || '')}</div>
          <div class="row"><button class="ivCards" data-id="${h.id}" ${h.carded ? 'disabled' : ''}>${h.carded ? '薄弱点已加入复习卡' : '把"需要复习的知识点"加入复习卡'}</button><button class="ivDel" data-id="${h.id}">删除</button></div></details>`).join('')}</div>`;
    },
    bind() {
      $$('.ivt').forEach(b => (b.onclick = () => { ivSetup.type = b.dataset.t; route(true); }));
      const r = $('#ivRound'); if (r) r.onchange = () => { ivSetup.round = r.value; route(true); };
      const c = $('#ivCo'); if (c) c.onchange = () => { ivSetup.company = c.value; route(true); };
      const start = $('#ivStart');
      if (start) start.onclick = () => { state.ivCur = { ...ivSetup, project: state.projDesc, level: levelText(), at: new Date().toISOString(), msgs: [] }; save(); route(); };
      const ab = $('#ivAbort'); if (ab) ab.onclick = () => { if (Chat.busy) return toast('请先等 AI 说完或点停止'); if (!confirm('放弃本轮面试？不会保存记录。')) return; state.ivCur = null; save(); route(); };
      const cur = state.ivCur, el = $('#ivChat');
      if (cur && el) {
        if (!AI.ready()) { el.innerHTML = Chat.fallback(IV.external(cur)); return bindCopy(); }
        Chat.mount(el, {
          system: IV.system(cur), msgs: cur.msgs, aiName: '面试官', placeholder: '回答面试官的问题',
          autoStart: '你好，我准备好了，请开始面试。',
          onChange: msgs => { if (state.ivCur) { state.ivCur.msgs = msgs; save(); } },
          extra: [{ label: '结束并评分', cls: 'green', onClick: async chat => {
            if (chat.msgs.filter(m => m.role === 'user' && !m.hidden).length < 2) return toast('至少回答 2 个问题再评分');
            const report = await chat.send(IV.SCORE_PROMPT, { hidden: true, label: '结束面试，请给我评分。' });
            if (!report) return;
            const sm = report.match(/总分[：:]\s*(\d{1,3})/), vm = report.match(/(不通过|待定|通过)/);
            // 历史记录只展示报告，不再保存对话原文 msgs（否则同步状态会膨胀到超过 2MB 上限）
            state.iv.push({ id: uid(), at: cur.at, type: cur.type, round: cur.round, company: cur.company,
              score: sm ? Math.min(100, +sm[1]) : null, verdict: vm ? vm[1] : '', report });
            if (state.iv.length > 30) state.iv = state.iv.slice(-30);
            state.ivCur = null; checkin(); save(); toast('评分已保存'); route();
          } }],
        });
      }
      const ms = $('#mSave');
      if (ms) ms.onclick = () => {
        const sc = parseInt($('#mScore').value, 10);
        if (!(sc >= 0 && sc <= 100)) return toast('请填写 0～100 的分数');
        const weak = $('#mWeak').value.trim();
        state.iv.push({ id: uid(), at: new Date().toISOString(), ...ivSetup, score: sc, verdict: '', report: weak ? '## 需要复习的知识点\n' + weak.split('\n').filter(Boolean).map(l => '- ' + l.replace(/^[-*]\s*/, '')).join('\n') : '' });
        checkin(); save(); toast('已保存'); route(true);
      };
      $$('.ivCards').forEach(b => (b.onclick = () => {
        const h = state.iv.find(x => x.id === b.dataset.id); if (!h) return;
        const sec = (h.report.split(/##\s*需要复习的知识点/)[1] || '').split(/\n##\s/)[0];
        const items = sec.split('\n').map(l => l.replace(/^\s*[-*\d.)]+\s*/, '').trim()).filter(Boolean)
          .map(l => { const i = l.search(/[：:]/); return i > 0 ? [l.slice(0, i).replace(/\*\*/g, ''), l.slice(i + 1).trim()] : null; }).filter(Boolean);
        if (!items.length) return toast('报告里没找到"知识点：答案"格式的内容');
        items.forEach(([q, a]) => addCard(q, a, '模拟面试 ' + h.at.slice(0, 10)));
        h.carded = true; save(); toast(`已加入 ${items.length} 张复习卡`); route(true);
      }));
      $$('.ivDel').forEach(b => (b.onclick = () => { if (!confirm('删除这条面试记录？')) return; state.iv = state.iv.filter(x => x.id !== b.dataset.id); state.deleted[b.dataset.id] = today(); save(); route(true); }));
    },
  };

  // ===== 求职 =====
  views.jobs = {
    html() {
      const S = IV.STAGES, count = id => state.jobs.filter(j => j.stage === id).length;
      return `<div class="card"><h1>求职看板</h1>
        <div class="vis"><div class="tldr"><div class="tag">一句话说清</div><div class="say">每次投递和面试都<b>记下来</b>，被问倒的题<b>一键变成复习卡</b></div></div></div>
        <div class="funnel">${S.map(s => `<div style="--c:${s.color}"><b>${count(s.id)}</b><span>${s.name}</span></div>`).join('')}</div>
        <h3 style="margin-top:16px">新增投递</h3>
        <div class="jform"><input type="text" id="jCo" aria-label="公司" placeholder="公司（必填）"><input type="text" id="jPos" aria-label="岗位" placeholder="岗位，例如 资深全栈 / AI 应用研发">
          <select id="jCh" aria-label="投递渠道">${IV.CHANNELS.map(c => `<option>${c}</option>`).join('')}</select>
          <select id="jSt" aria-label="投递阶段">${S.map(s => `<option value="${s.id}" ${s.id === 'applied' ? 'selected' : ''}>${s.name}</option>`).join('')}</select>
          <button class="primary" id="jAdd">添加</button></div>
        ${curWeek() < 40 ? '<p class="sub">计划第 40 周试投 2～3 家非首选大厂拿反馈，第 48 周正式投递。现在可以先把腾讯、阿里、字节等目标公司记成"准备中"，每周研究几个岗位要求。</p>' : ''}</div>
      ${S.filter(s => count(s.id)).map(s => `<div class="phase-head"><h2 style="color:${s.color}">${s.name} · ${count(s.id)}</h2></div><div class="card">
        ${state.jobs.filter(j => j.stage === s.id).map(j => `<details class="job" data-keep="job-${esc(j.id)}"><summary><b>${esc(j.company)}</b><span>${esc(j.pos || '')}</span><span class="sub">${esc(j.channel)} · ${j.date}</span></summary>
          <div class="row" style="margin:8px 0"><label>阶段 <select class="jStage" aria-label="投递阶段" data-id="${j.id}">${S.map(x => `<option value="${x.id}" ${x.id === j.stage ? 'selected' : ''}>${x.name}</option>`).join('')}</select></label>
            <button class="jDel" data-id="${j.id}">删除</button></div>
          <textarea class="jNote" aria-label="投递备注" data-id="${j.id}" placeholder="面试问了什么、答得怎么样、面试官反馈">${esc(j.note || '')}</textarea>
          <div class="row" style="margin-top:8px"><input type="text" class="jQ" aria-label="被问倒的题" data-id="${j.id}" placeholder="被问倒的题" style="flex:1;min-width:180px"><input type="text" class="jA" aria-label="正确答案" data-id="${j.id}" placeholder="正确答案（回去查清楚再填）" style="flex:2;min-width:200px">
            <button class="jCard" data-id="${j.id}">加入复习卡</button></div></details>`).join('')}</div>`).join('')}`;
    },
    bind() {
      $('#jAdd').onclick = () => {
        const co = $('#jCo').value.trim(); if (!co) return toast('请填写公司');
        state.jobs.push({ id: uid(), company: co, pos: $('#jPos').value.trim(), channel: $('#jCh').value, stage: $('#jSt').value, date: today(), note: '' });
        save(); toast('已添加'); route(true);
      };
      const find = id => state.jobs.find(j => j.id === id);
      $$('.jStage').forEach(s => (s.onchange = () => { find(s.dataset.id).stage = s.value; find(s.dataset.id).date = today(); save(); route(true); }));
      $$('.jNote').forEach(t => { const saveNote = debounceSave(v => { find(t.dataset.id).note = v; save(); }); t.oninput = () => saveNote(t.value); });
      $$('.jDel').forEach(b => (b.onclick = () => { const j = find(b.dataset.id); if (!confirm(`删除 ${j.company} 的记录？`)) return; state.jobs = state.jobs.filter(x => x !== j); state.deleted[j.id] = today(); save(); route(true); }));
      $$('.jCard').forEach(b => (b.onclick = () => {
        const q = $(`.jQ[data-id="${b.dataset.id}"]`), a = $(`.jA[data-id="${b.dataset.id}"]`);
        if (!q.value.trim() || !a.value.trim()) return toast('题目和答案都要填');
        addCard(q.value.trim(), a.value.trim(), find(b.dataset.id).company + ' 面试'); q.value = ''; a.value = ''; save(); toast('已加入复习卡，明天开始复习');
      }));
    },
  };

  // ===== 复习 =====
  let curCard = null;
  views.review = {
    html() {
      const due = dueCards(), all = allCards();
      const total = Object.keys(state.cards).length, upcoming = Object.values(state.cards).filter(c => c.due > today()).length;
      const add = `<div class="card"><h3>添加复习卡</h3><div class="row"><input type="text" id="cq" aria-label="复习卡问题" placeholder="问题" style="flex:1;min-width:200px"><input type="text" id="ca" aria-label="复习卡答案" placeholder="答案" style="flex:2;min-width:200px"><button id="cadd">添加</button></div>
        <p class="sub">模拟面试的薄弱点和求职页里被问倒的题，也会自动加到这里。</p></div>`;
      if (!due.length) return `<div class="card"><h1>复习</h1><p>今天没有到期的卡片。</p><div class="sub">已入库 ${total} 张，未来待复习 ${upcoming} 张。</div></div>` + add;
      if (!curCard || !due.some(([id]) => id === curCard)) curCard = due[Math.floor(Math.random() * due.length)][0];
      const c = state.cards[curCard], card = all[curCard];
      return `<div class="card"><div class="row" style="justify-content:space-between"><h1>复习</h1><span class="sub">今天剩 ${due.length} 张 · 来自${esc(card.src)} · 第 ${c.box + 1} 轮</span></div>
        <div class="card flash" style="background:var(--panel2)"><div>${esc(card.q)}</div><div class="ans" id="ans" hidden>${esc(card.a)}</div></div>
        <div class="row" id="step1"><button class="primary" id="show">先在心里回答，再看答案（空格）</button></div>
        <div class="row" id="step2" hidden><button id="forgot">✗ 忘了（明天再来）</button>
        <button class="green" id="remember">✓ 记得（${INTERVALS[Math.min(c.box + 1, INTERVALS.length - 1)]} 天后）</button></div></div>` + add;
    },
    bind() {
      const show = () => { const a = $('#ans'); if (!a) return; a.hidden = false; $('#step1').hidden = true; $('#step2').hidden = false; };
      const s = $('#show'); if (s) s.onclick = show;
      const grade = ok => () => {
        const c = state.cards[curCard];
        state.reviewLog.push({ d: today(), ok, box: c.box, c: curCard });   // c = 卡片 id，多设备合并时用来去重
        if (state.reviewLog.length > 2000) state.reviewLog = state.reviewLog.slice(-2000);
        c.box = ok ? Math.min(c.box + 1, INTERVALS.length - 1) : 0;
        c.due = addDays(today(), ok ? INTERVALS[c.box] : 1);
        curCard = null; checkin(); save(); route();
      };
      const f = $('#forgot'); if (f) f.onclick = grade(false);
      const m = $('#remember'); if (m) m.onclick = grade(true);
      document.onkeydown = e => { if (/TEXTAREA|INPUT|SELECT/.test(e.target.tagName)) return; if (e.code === 'Space' && $('#show')) { e.preventDefault(); show(); } };
      $('#cadd').onclick = () => {
        const q = $('#cq').value.trim(), a = $('#ca').value.trim();
        if (!q || !a) return toast('问题和答案都要填');
        addCard(q, a, '手动添加'); save(); toast('已添加，明天开始复习'); route(true);
      };
    },
  };

  // ===== 学习效果 =====
  views.stats = {
    html() {
      const pct = (a, b) => (b ? Math.round(a / b * 100) : null);
      // 题目正确率：按周汇总（只统计已答的题，题目数据来自已加载的课程）
      const byWeek = {};
      let qa = 0, qr = 0;
      for (const [n, ans] of Object.entries(state.quiz)) {
        const w = days[n - 1].week;
        for (const [i, o] of Object.entries(ans)) {
          // 新记录直接读 quizOk；旧记录（没有 quizOk）在课程已加载时现算
          const rec = state.quizOk[n]?.[i];
          const ok = rec !== undefined ? rec : (DAYS[n] ? DAYS[n].quiz[i]?.ans === o : null);
          if (ok === null) continue;
          byWeek[w] = byWeek[w] || { a: 0, r: 0 };
          byWeek[w].a++; qa++; if (ok) { byWeek[w].r++; qr++; }
        }
      }
      const weeks = Object.entries(byWeek).map(([w, v]) => ({ w: +w, a: v.a, acc: pct(v.r, v.a) }));
      const weak = weeks.filter(x => x.a >= 3).sort((a, b) => a.acc - b.acc).slice(0, 5);
      // 复习卡留存率：最近 30 天"记得"的比例
      const since = addDays(today(), -30);
      const log = state.reviewLog.filter(x => x.d >= since);
      const ret = pct(log.filter(x => x.ok).length, log.length);
      const cards = Object.values(state.cards), mastered = cards.filter(c => c.box >= 4).length;
      const wrongN = Object.keys(state.wrongCards).length;
      const wrongPending = Object.values(state.wrongCards).filter(id => state.cards['c-' + id] && state.cards['c-' + id].box < 2).length;
      // 最近 14 天每天做了什么
      const act = Array.from({ length: 14 }, (_, i) => {
        const d = addDays(today(), i - 13);
        const lessons = Object.values(state.done).filter(x => x === d).length;
        const algo = Object.values(state.algo).reduce((s, a) => s + (a.log || []).filter(l => l.d === d).length, 0);
        const rev = state.reviewLog.filter(x => x.d === d).length;
        return { d, lessons, algo, rev };
      });
      const maxAct = Math.max(1, ...act.map(a => a.lessons * 3 + a.algo * 2 + a.rev));
      const algoG = ALGO.GROUPS.map(([g]) => { const l = ALGO.LIST.filter(p => p.group === g); return { g, n: l.length, done: l.filter(p => state.algo[p.id]?.log?.length).length, m: l.filter(p => (state.algo[p.id]?.streak || 0) >= 3).length }; });
      const color = v => (v === null ? 'var(--line)' : v >= 80 ? 'var(--green)' : v >= 60 ? 'var(--yellow)' : 'var(--red)');
      const advice = [];
      if (qa && pct(qr, qa) < 70) advice.push('题目正确率低于 70%：先别往后赶，回到最弱的那周重读"一张图看懂"，再做一遍题。');
      if (ret !== null && ret < 75) advice.push('复习卡留存率低于 75%：复习时先在心里完整说出答案再翻面，答"忘了"的卡明天会再出现。');
      if (wrongPending > 10) advice.push(`还有 ${wrongPending} 道错题没巩固：每天先清复习卡，再学新课。`);
      if (calDay() - curDay() > 7) advice.push(`进度比日历慢 ${calDay() - curDay()} 天：不用补，保证每天 1 小时，周末项目日可以适当延长。`);
      if (!advice.length) advice.push(qa ? '状态不错，保持"先复习、再学新课、最后做 1 道算法"的顺序。' : '开始做每天的"猜输出"后，这里会显示你的正确率和薄弱周。');
      return `<div class="card"><h1>学习效果</h1>
        <div class="vis"><div class="tldr"><div class="tag">一句话说清</div><div class="say">看三个数：<b>题目正确率</b>、<b>复习留存率</b>、<b>错题巩固</b>，哪个低就补哪个</div></div></div>
        <div class="grid g4" style="margin-top:14px">
          <div class="stat"><span class="sub">题目正确率</span><b style="color:${color(pct(qr, qa))}">${qa ? pct(qr, qa) + '%' : '—'}</b><span class="sub">已答 ${qa} 题</span></div>
          <div class="stat"><span class="sub">复习留存率（30 天）</span><b style="color:${color(ret)}">${ret === null ? '—' : ret + '%'}</b><span class="sub">复习 ${log.length} 次</span></div>
          <div class="stat"><span class="sub">错题</span><b>${wrongN}</b><span class="sub">待巩固 ${wrongPending} 道</span></div>
          <div class="stat"><span class="sub">已牢固的卡片</span><b>${mastered} / ${cards.length}</b><span class="sub">间隔达到 30 天以上</span></div></div>
        <div class="sub" style="margin-top:10px">机制动画：已看 ${ANIM.list.filter(s => state.anim[s.id]).length} / ${ANIM.list.length} · <a href="#/anim">去动画库</a></div>
        <h3 style="margin-top:16px">建议</h3><ul class="advice">${advice.map(a => `<li>${esc(a)}</li>`).join('')}</ul></div>
      <div class="card"><h3>最近 14 天</h3><div class="actbars">${act.map(a => `<div class="ab" title="${a.d}：课程 ${a.lessons}，算法 ${a.algo}，复习 ${a.rev}"><i style="height:${(a.lessons * 3 + a.algo * 2 + a.rev) / maxAct * 100}%"></i><span>${a.d.slice(8)}</span></div>`).join('')}</div>
        <div class="sub">柱子高度 = 课程 ×3 + 算法 ×2 + 复习次数</div></div>
      <div class="card"><h3>各周题目正确率</h3>
        ${weeks.length ? `<div class="wkacc">${weeks.map(x => `<a href="#/day/${(x.w - 1) * 7 + 1}" title="第 ${x.w} 周：${x.acc}%（${x.a} 题）" style="background:${color(x.acc)}">${x.w}</a>`).join('')}</div>` : '<p class="sub">还没有答题记录。</p>'}
        ${weak.length ? `<h3 style="margin-top:14px">最需要回顾的周</h3>${weak.map(x => `<div class="ms"><b>第 ${x.w} 周</b><span>${esc(WEEKS[x.w - 1][0])} · 正确率 ${x.acc}%（${x.a} 题）</span><a class="btn" style="margin-left:auto" href="#/day/${x.w * 7}">去复盘日</a></div>`).join('')}` : ''}</div>
      <div class="card"><h3>算法（按题型）</h3><table><tr><th>题型</th><th>做过</th><th>掌握</th></tr>
        ${algoG.map(x => `<tr><td>${esc(x.g)}</td><td>${x.done} / ${x.n}</td><td>${x.m}</td></tr>`).join('')}</table></div>`;
    },
  };

  // ===== 方法 =====
  views.method = {
    html() {
      return `<div class="card"><h1>为什么这样学</h1><p class="sub">每条方法都附了来源，研究结论为转述，原文见链接。"本站怎么做"是这套计划里对应的设计。</p></div>
        <div class="card">${METHOD.map(m => `<div class="m"><h2>${m.name}</h2><div>${esc(m.finding)}</div>
          <div class="sub">来源：${m.src.map(s => `<a href="${s[1]}" target="_blank" rel="noopener">${esc(s[0])}</a>`).join('、')}</div>
          <div class="how"><b>本站怎么做：</b>${esc(m.how)}</div></div>`).join('')}</div>
        <div class="card"><h2>每周节奏（约 10～12 小时）</h2><table>
          <tr><th>第 1～5 天 · 课程日</th><td>1 小时课（动画 / 大图 + 讲解 + 猜输出 + 动手 + 闭卷总结）+ 可选 1 道 Hot 100 算法（约 20 分钟，每周至少 3 道）</td></tr>
          <tr><th>第 6 天 · 项目日</th><td>3 小时，完成一个项目里程碑，提交 GitHub 并让 AI review</td></tr>
          <tr><th>第 7 天 · 复盘日</th><td>2 小时，闭卷周测 + 复习卡 + 一轮 AI 模拟面试，薄弱点进复习卡</td></tr></table>
          <h2 style="margin-top:16px">为什么先 Java 站稳，再补 Python 双栈</h2>
          <p>你有 8 年以上前端经验，又在 140 万用户 C 端核心业务，缺的不是页面能力，而是后端生产力和 AI 工程化。Q1 先用公司真实业务把 Java、Spring Boot、MySQL、Redis、事务、并发、MQ 和线上排障练到能独立交付；Q2 用 Spring AI + RAG + 可控 Agent 做出一个真实上线的 AI 项目；Q3 再补 Python FastAPI + LangGraph Sidecar，形成 Java 扛业务、Python 扛 AI 编排的双栈架构；Q4 集中算法、系统设计和面试，冲腾讯等大厂资深全栈 / AI 应用研发岗。</p></div>`;
    },
  };

  // ===== 设置 =====
  views.settings = {
    html() {
      const c = Sync.cfg();
      return `<div class="card"><h1>设置</h1><h2>多设备同步</h2>
        <p class="sub">进度默认只存在当前浏览器。设置同步口令后，进度保存到你的服务器，手机、公司电脑输入同一个口令即可同步。服务器只保存口令的哈希值。</p>
        ${c ? `<p>已开启同步。口令：<code>${esc(c.key.slice(0, 2))}${'*'.repeat(Math.max(0, c.key.length - 2))}</code></p>
          <div class="row"><button class="primary" id="syncNow">立即同步</button><button id="syncOff">在本设备关闭同步</button></div>`
        : `<div class="row" style="align-items:stretch"><input type="password" id="syncKey" aria-label="同步口令" placeholder="至少 8 位，自己记住" style="flex:1;min-width:220px"><button class="primary" id="syncOn">开启同步</button></div>
          <p class="sub">第一台设备：设置口令后上传本地进度。其他设备：输入同一口令，服务器和本设备的进度会自动合并，不会丢任何一边的记录。</p>`}
        <p class="sub">多台设备同时改也没关系：上传时发现服务器上有更新，会先合并再上传。服务器每天留一份快照，保留 7 天。</p>
        <p class="sub">当前站点是 HTTP，口令以明文传输，不要使用你在其他地方用过的密码。</p></div>
      ${AI.enabled ? `<div class="card"><h2>站内 AI</h2>
        <p>服务器状态：<span class="chip ok">已开启</span> 模型 <code>${esc(AI.model)}</code></p>
        <p class="sub">填写服务器上设置的 AI 口令后，本设备就能在站内使用 AI。口令只保存在本设备，不参与同步。</p>
        <div class="row"><input type="password" id="aiCode" aria-label="AI 口令" placeholder="AI 口令" value="${esc(AI.code())}" style="flex:1;min-width:220px"><button class="primary" id="aiSave">保存并测试</button></div><div id="aiTest" class="sub" style="margin-top:8px"></div></div>` : ''}
      <div class="card"><h2>备份</h2><div class="row"><button id="exp">导出进度 JSON</button><label class="btn">导入进度 JSON<input type="file" id="imp" aria-label="导入进度 JSON" accept=".json" hidden></label></div></div>`;
    },
    bind() {
      const on = $('#syncOn');
      if (on) on.onclick = async () => {
        const key = $('#syncKey').value.trim();
        if (key.length < 8) return toast('口令至少 8 位');
        on.disabled = true; localStorage.setItem(CFG, JSON.stringify({ key, rev: 0, dirty: false }));
        try {
          const { data } = await Sync.req('GET');
          const remote = data.state && !FS.isBlank(data.state) ? data.state : null;
          let msg = '同步已开启';
          if (remote && !FS.isBlank(state)) {
            // 两边都有进度：合并，不覆盖任何一边；点取消什么都不改
            if (!confirm('服务器上已有这个口令的进度，本设备也有进度。\n确定 = 合并两边的进度（两边的记录都保留）\n取消 = 不开启同步，什么都不改')) { localStorage.removeItem(CFG); on.disabled = false; return; }
            state = FS.merge(state, load(remote)); resetFlat(); persist(); Sync.set({ rev: data.rev, dirty: true }); msg = '同步已开启，已合并服务器上的进度';
          } else if (remote) { state = load(remote); resetFlat(); persist(); Sync.set({ rev: data.rev }); msg = '同步已开启，已拉取服务器上的进度'; }
          else Sync.set({ rev: data.rev, dirty: !FS.isBlank(state) });
          await Sync.run(async () => { if (Sync.cfg().dirty) await Sync.put(); });
          Sync.ok(); toast(msg); route();
        } catch (e) { localStorage.removeItem(CFG); on.disabled = false; Sync.fail(e); toast('连接服务器失败：' + e.message); }
      };
      const now = $('#syncNow'); if (now) now.onclick = async () => { toast((await Sync.pull(true)) ? '同步完成' : $('#syncDot').title); };
      const off = $('#syncOff'); if (off) off.onclick = () => { clearTimeout(Sync.t); localStorage.removeItem(CFG); Sync.dot('', '未开启同步'); route(); };
      const as = $('#aiSave');
      if (as) as.onclick = async () => {
        localStorage.setItem(AICFG, JSON.stringify({ code: $('#aiCode').value.trim() }));
        const out = $('#aiTest'); out.textContent = '测试中…'; as.disabled = true;
        try { const r = await AI.stream([{ role: 'user', content: '只回复两个字：可以' }], t => (out.textContent = 'AI 回复：' + t)); out.textContent = '✅ 可以使用。AI 回复：' + r; }
        catch (e) { out.textContent = '❌ ' + e.message; }
        as.disabled = false;
      };
      $('#exp').onclick = () => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
        a.download = `fullstack365-${today()}.json`; a.click();
      };
      $('#imp').onchange = e => {
        const f = e.target.files[0]; if (!f) return;
        f.text().then(t => {
          try { const s = JSON.parse(t); if (typeof s.done !== 'object') throw 0; if (!confirm('用导入的进度覆盖当前进度？')) return; state = load(s); resetFlat(); save(); toast('已导入'); route(); }
          catch { toast('文件格式不对'); }
        });
      };
    },
  };

  // ---------- 路由 ----------
  const NAV = { day: 'plan', sync: 'settings' };
  function bindCopy() { $$('[data-copy]').forEach(b => (b.onclick = () => copy(b.dataset.copy))); }
  // 同一页重绘时（同步拉到新进度、撤销完成等）保留用户展开 / 揭晓过的内容：带 data-keep 的 details 和 .out
  const keepState = () => Object.fromEntries($$('#app [data-keep]').map(el => [el.dataset.keep, el.tagName === 'DETAILS' ? el.open : !el.classList.contains('hide')]));
  const restoreKeep = k => $$('#app [data-keep]').forEach(el => {
    const v = k[el.dataset.keep]; if (v === undefined) return;
    if (el.tagName === 'DETAILS') el.open = v; else el.classList.toggle('hide', !v);
  });
  // 手机上导航放不下：当前页滚到可见位置，两侧还有内容时渐隐提示可以横滑
  const nav = $('#nav');
  const navFade = () => { const max = nav.scrollWidth - nav.clientWidth; nav.classList.toggle('fade-l', nav.scrollLeft > 4); nav.classList.toggle('fade-r', nav.scrollLeft < max - 4); };
  nav.addEventListener('scroll', navFade, { passive: true });
  window.addEventListener('resize', navFade);
  function showNav() {
    const on = nav.querySelector('a.on');
    if (on && nav.scrollWidth > nav.clientWidth) {
      const off = on.getBoundingClientRect().left - nav.getBoundingClientRect().left;
      nav.scrollTo({ left: nav.scrollLeft + off - (nav.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' });
    }
    navFade();
  }
  let lastHash = null;
  function route(keepScroll) {
    if (closeVisZoom) closeVisZoom();
    if (Chat.busy && keepScroll === true && document.querySelector('.chat')) return;  // AI 回答中不重绘，避免打断
    flushPending();                                                                  // 切页前把还没落盘的笔记保存掉
    const h = (location.hash || '#/today').slice(2).split('/');
    let name = h[0] || 'today'; if (name === 'sync') name = 'settings';
    const v = views[name] || views.today, arg = h[1] ? decodeURIComponent(h[1]) : undefined;
    if (v === views.day) {
      const n = Math.min(365, Math.max(1, parseInt(arg, 10) || curDay())), f = fileFor(n);
      if (!DAYS[n] && f && !loading[f]?.done) {
        $('#app').innerHTML = '<div class="card"><p class="sub">正在加载第 ' + n + ' 天的课程…</p></div>';
        loadFile(f).then(() => { loading[f].done = true; route(keepScroll); })
          .catch(() => { $('#app').innerHTML = `<div class="card"><h2>课程加载失败</h2><p class="sub">请检查网络后刷新页面。</p><button id="reloadBtn">刷新</button></div>`; $('#reloadBtn').onclick = () => location.reload(); });
        return;
      }
    }
    if (v === views.review && !RECALL) {
      $('#app').innerHTML = '<div class="card"><p class="sub">正在加载复习卡…</p></div>';
      loadRecall().then(() => route(keepScroll))
        .catch(() => { $('#app').innerHTML = `<div class="card"><h2>复习卡加载失败</h2><p class="sub">请检查网络后刷新页面。</p><button id="reloadBtn">刷新</button></div>`; $('#reloadBtn').onclick = () => location.reload(); });
      return;
    }
    const y = window.scrollY, same = location.hash === lastHash, kept = same ? keepState() : {};
    document.onkeydown = null;
    ANIM.stopAll && ANIM.stopAll();
    $('#app').innerHTML = v.html(arg);
    if (same) restoreKeep(kept);
    lastHash = location.hash;
    $$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.r === (NAV[name] || name)));
    const due = dueCount(); $('#dueBadge').textContent = due || '';
    const ad = algoTodayCount() ? '' : (algoToday().p ? '1' : ''); $('#algoBadge').textContent = ad;
    bindCopy();
    v.bind && v.bind(arg);
    window.scrollTo(0, keepScroll ? y : 0);
    if (!same) showNav();
  }
  window.addEventListener('hashchange', () => { if (Chat.busy && !confirm('AI 还在回答，离开会中断，确定离开？')) return; Chat.busy = false; route(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushPending(); else Sync.pull(); });
  window.addEventListener('focus', () => Sync.pull());          // 桌面上切换窗口不一定触发 visibilitychange
  window.addEventListener('online', () => Sync.pull(true));
  window.addEventListener('pagehide', flushPending);
  window.addEventListener('beforeunload', e => { flushPending(); if (Chat.busy) { e.preventDefault(); e.returnValue = ''; } });
  route();
  AI.status().then(() => { if (AI.enabled) route(true); });
  // 空闲时预取今天和明天的课程文件、回忆卡数据（首屏不阻塞）
  const prefetch = () => {
    [curDay(), Math.min(365, curDay() + 1)].map(fileFor).filter(Boolean).forEach(f => loadFile(f).then(() => (loading[f].done = true)).catch(() => {}));
    loadRecall().catch(() => {});
  };
  (window.requestIdleCallback || (cb => setTimeout(cb, 1500)))(prefetch);
  Sync.pull();
})();
