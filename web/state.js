// 学习进度的数据结构：空状态、类型修正、两台设备的进度合并。
// 浏览器里挂在 window.FS365_STATE（app.js 使用），Node 里 require（tests/state.test.js 使用）。
// 合并规则：能并集的都并集（完成的天、答题、卡片、打卡、算法、投递……），
// 两边改了同一项时按字段取舍。结果与参数顺序无关，合并后再和任一边合并也不会变，两台设备最终一致。
(() => {
  const blank = () => ({ done: {}, quiz: {}, wrongCards: {}, reviewLog: [], quizOk: {}, notes: {}, cards: {}, custom: {}, checkins: [], algo: {}, proj: {}, projDesc: '', iv: [], ivCur: null, jobs: [], deleted: {}, anim: {}, updatedAt: 0 });
  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const cmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
  const keys = (...objs) => [...new Set(objs.flatMap(o => (isObj(o) ? Object.keys(o) : [])))].sort();
  const has = (o, k) => isObj(o) && Object.prototype.hasOwnProperty.call(o, k);

  // 字段类型不对（同步文件被改坏、导入了别的 JSON）时回退成空值；不认识的字段原样保留
  function normalize(x) {
    const d = blank(), s = Object.assign(blank(), isObj(x) ? x : {});
    for (const k of Object.keys(d)) {
      const v = s[k];
      if (Array.isArray(d[k])) { if (!Array.isArray(v)) s[k] = d[k]; }
      else if (isObj(d[k])) { if (!isObj(v)) s[k] = d[k]; }
      else if (k === 'ivCur') { if (v !== null && !isObj(v)) s[k] = null; }
      else if (typeof v !== typeof d[k] || (typeof v === 'number' && !Number.isFinite(v))) s[k] = d[k];
    }
    return s;
  }

  // 没有任何学习记录（空笔记不算）
  const filled = v => (Array.isArray(v) ? v.length > 0 : isObj(v) ? Object.values(v).some(x => x !== '' && x != null) : !!v);
  const isBlank = s => { const n = normalize(s); return !['done', 'quiz', 'cards', 'custom', 'algo', 'proj', 'notes', 'iv', 'jobs', 'checkins', 'reviewLog', 'projDesc', 'ivCur', 'anim'].some(k => filled(n[k])); };

  // 复习记录：新记录带卡片 id，按"日期 + 卡片"去重（同一张卡一天最多复习一次）；
  // 旧记录没有 id，同样内容按两边各自的条数取多的一边
  function mergeLog(x, y) {
    const keyed = new Map(), legacy = new Map();
    for (const list of [x, y]) {
      const local = new Map();
      for (const e of list) {
        if (!isObj(e) || typeof e.d !== 'string') continue;
        const j = JSON.stringify(e);
        if (e.c) { const k = e.d + '|' + e.c, cur = keyed.get(k); if (!cur || j < cur.j) keyed.set(k, { e, j }); }
        else { const n = (local.get(j) || 0) + 1; local.set(j, n); if (n > (legacy.get(j)?.n || 0)) legacy.set(j, { e, j, n }); }
      }
    }
    const all = [...keyed.values()];
    for (const v of legacy.values()) for (let i = 0; i < v.n; i++) all.push(v);
    return all.sort((p, q) => cmp(p.e.d, q.e.d) || cmp(p.j, q.j)).slice(-2000).map(v => v.e);
  }

  function merge(a, b) {
    a = normalize(a); b = normalize(b);
    // 两边改了同一项：取更新时间较新的一份；更新时间相同就比较这一项的内容。
    // 按字段比较内容（而不是比较整份状态），合并结果再和任一边合并时取舍不会变
    const newer = a.updatedAt === b.updatedAt ? null : a.updatedAt > b.updatedAt ? a : b;
    const aWins = (x, y) => (newer ? newer === a : JSON.stringify(x) >= JSON.stringify(y));
    const win = (x, y) => (aWins(x, y) ? x : y);
    // 只有一边有就取那一边，两边都有再按 win 取舍
    const either = (A, B, k) => (!has(B, k) ? A[k] : !has(A, k) ? B[k] : win(A[k], B[k]));

    const out = blank();
    const known = new Set(Object.keys(out));
    for (const k of keys(a, b)) if (!known.has(k)) out[k] = either(a, b, k);   // 不认识的字段（route、archive 等）

    for (const id of keys(a.deleted, b.deleted)) out.deleted[id] = [a.deleted[id], b.deleted[id]].filter(Boolean).sort().at(-1);
    const dead = id => has(out.deleted, id);

    // 完成的天：并集，两边都完成取较早的日期
    for (const n of keys(a.done, b.done)) out.done[n] = [a.done[n], b.done[n]].filter(Boolean).sort()[0];
    // 看过的机制动画：并集，两边都看过取较早的日期
    for (const id of keys(a.anim, b.anim)) out.anim[id] = [a.anim[id], b.anim[id]].filter(Boolean).sort()[0];

    // 答题：按（天，题）合并；quiz 和 quizOk 成对取自同一边，保证对错一致
    for (const n of keys(a.quiz, b.quiz)) {
      for (const i of keys(a.quiz[n], b.quiz[n])) {
        const pa = [a.quiz[n]?.[i], a.quizOk[n]?.[i]], pb = [b.quiz[n]?.[i], b.quizOk[n]?.[i]];
        const src = !has(b.quiz[n], i) ? a : !has(a.quiz[n], i) ? b : aWins(pa, pb) ? a : b;
        (out.quiz[n] = out.quiz[n] || {})[i] = src.quiz[n][i];
        if (has(src.quizOk[n], i)) (out.quizOk[n] = out.quizOk[n] || {})[i] = src.quizOk[n][i];
      }
    }
    // 两边都答错同一题会各生成一张错题卡：留一张，另一张连同它的复习进度一起去掉
    const losers = new Set();
    for (const k of keys(a.wrongCards, b.wrongCards)) {
      const v = either(a.wrongCards, b.wrongCards, k);
      out.wrongCards[k] = v;
      for (const id of [a.wrongCards[k], b.wrongCards[k]]) if (id !== undefined && id !== v) losers.add(id);
    }
    for (const id of keys(a.custom, b.custom)) if (!losers.has(id)) out.custom[id] = either(a.custom, b.custom, id);

    // 卡片：两边都复习过取到期日更晚的（复习一次到期日就会往后推），再比箱子
    for (const id of keys(a.cards, b.cards)) {
      if (id.startsWith('c-') && losers.has(id.slice(2))) continue;
      const x = a.cards[id], y = b.cards[id];
      out.cards[id] = !isObj(x) ? y : !isObj(y) ? x : x.due !== y.due ? (x.due > y.due ? x : y) : (x.box || 0) !== (y.box || 0) ? ((x.box || 0) > (y.box || 0) ? x : y) : win(x, y);
    }
    out.reviewLog = mergeLog(a.reviewLog, b.reviewLog);
    out.checkins = [...new Set([...a.checkins, ...b.checkins])].sort();

    // 算法：做题记录更长的一份更完整
    for (const id of keys(a.algo, b.algo)) {
      const x = a.algo[id], y = b.algo[id], lx = x?.log?.length || 0, ly = y?.log?.length || 0;
      out.algo[id] = !x ? y : !y ? x : lx !== ly ? (lx > ly ? x : y) : win(x, y);
    }
    // 笔记和项目简介：不让空值覆盖另一边写过的内容
    for (const n of keys(a.notes, b.notes)) { const x = a.notes[n] || '', y = b.notes[n] || ''; out.notes[n] = x && y ? win(x, y) : x || y; }
    out.projDesc = a.projDesc && b.projDesc ? win(a.projDesc, b.projDesc) : a.projDesc || b.projDesc;
    for (const w of keys(a.proj, b.proj)) out.proj[w] = either(a.proj, b.proj, w);
    out.ivCur = JSON.stringify(a.ivCur) === JSON.stringify(b.ivCur) ? a.ivCur : win(a.ivCur, b.ivCur);

    // 模拟面试、投递：按 id 并集，删除记录（墓碑）里的不要
    const byId = (A, B, order) => {
      const ma = new Map(A.filter(isObj).map(x => [x.id, x])), mb = new Map(B.filter(isObj).map(x => [x.id, x]));
      return keys(Object.fromEntries(ma), Object.fromEntries(mb)).filter(id => id && !dead(id))
        .map(id => (!mb.has(id) ? ma.get(id) : !ma.has(id) ? mb.get(id) : win(ma.get(id), mb.get(id)))).sort(order);
    };
    out.iv = byId(a.iv, b.iv, (p, q) => cmp(String(p.at), String(q.at)) || cmp(p.id, q.id)).slice(-30);
    out.jobs = byId(a.jobs, b.jobs, (p, q) => cmp(p.id, q.id));
    out.updatedAt = Math.max(a.updatedAt, b.updatedAt);
    return out;
  }

  const api = { blank, normalize, merge, isBlank };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.FS365_STATE = api;
})();
