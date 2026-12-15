// 学习进度的数据结构：空状态、类型修正、两台设备的进度合并、按条目记录修改时间。
// 浏览器里挂在 window.FS365_STATE（app.js 使用），Node 里 require（tests/state.test.js 使用）。
// 合并规则：能并集的都并集（完成的天、答题、卡片、打卡、算法、投递……），
// 两边改了同一项时按条目自己的修改时间（stamps）取舍，没有 stamps 的旧数据退回整份 updatedAt。
// 结果与参数顺序无关，合并后再和任一边合并也不会变，两台设备最终一致。
(() => {
  const blank = () => ({ done: {}, quiz: {}, wrongCards: {}, reviewLog: [], quizOk: {}, notes: {}, cards: {}, custom: {}, checkins: [], algo: {}, proj: {}, projDesc: '', iv: [], ivCur: null, jobs: [], deleted: {}, anim: {}, stamps: {}, updatedAt: 0 });
  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const cmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
  const keys = (...objs) => [...new Set(objs.flatMap(o => (isObj(o) ? Object.keys(o) : [])))].sort();
  const has = (o, k) => isObj(o) && Object.prototype.hasOwnProperty.call(o, k);
  const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);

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
    // 已结束的面试记录只用于历史页展示报告，对话原文（msgs）不再保留，避免同步状态越滚越大
    if (Array.isArray(s.iv)) s.iv = s.iv.filter(isObj).map(r => {
      if (!has(r, 'msgs')) return r;
      const { msgs, ...rest } = r;
      return rest;
    });
    return s;
  }

  // 没有任何学习记录（空笔记、空 stamps 不算）
  const filled = v => (Array.isArray(v) ? v.length > 0 : isObj(v) ? Object.entries(v).some(([k, x]) => k !== 'msgs' && x !== '' && x != null) : !!v);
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
    // 同一个条目取哪边：先比条目自己的修改时间 stamps，没有就退回整份 updatedAt；
    // 时间一样再比较内容（保证合并与顺序无关、重复合并结果不变）
    const stampOf = (s, key) => { const v = num(s.stamps && s.stamps[key]); return v !== null ? v : s.updatedAt; };
    const pick = (key, x, y) => {
      if (x === undefined || x === null) return y;
      if (y === undefined || y === null) return x;
      const jx = JSON.stringify(x), jy = JSON.stringify(y);
      if (jx === jy) return x;
      const sa = stampOf(a, key), sb = stampOf(b, key);
      if (sa !== sb) return sa > sb ? x : y;
      return jx >= jy ? x : y;
    };

    const out = blank();
    const known = new Set(Object.keys(out));
    // 不认识的字段（route、archive 等）原样保留
    for (const k of keys(a, b)) if (!known.has(k)) out[k] = pick('field:' + k, a[k], b[k]);

    // 每个条目的修改时间取两边较新的（并集，重复合并不变）
    for (const k of keys(a.stamps, b.stamps)) {
      const sa = num(a.stamps && a.stamps[k]), sb = num(b.stamps && b.stamps[k]);
      if (sa !== null || sb !== null) out.stamps[k] = Math.max(sa === null ? 0 : sa, sb === null ? 0 : sb);
    }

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
        const chosen = !has(b.quiz[n], i) ? pa : !has(a.quiz[n], i) ? pb : pick(`quiz:${n}:${i}`, pa, pb);
        (out.quiz[n] = out.quiz[n] || {})[i] = chosen[0];
        if (chosen[1] !== undefined) (out.quizOk[n] = out.quizOk[n] || {})[i] = chosen[1];
      }
    }
    // 两边都答错同一题会各生成一张错题卡：留一张，另一张连同它的复习进度一起去掉
    const losers = new Set();
    for (const k of keys(a.wrongCards, b.wrongCards)) {
      const v = pick(`wrongCards:${k}`, a.wrongCards[k], b.wrongCards[k]);
      out.wrongCards[k] = v;
      for (const id of [a.wrongCards[k], b.wrongCards[k]]) if (id !== undefined && id !== v) losers.add(id);
    }
    for (const id of keys(a.custom, b.custom)) if (!losers.has(id)) out.custom[id] = pick(`custom:${id}`, a.custom[id], b.custom[id]);

    // 卡片：两边都复习过取到期日更晚的（复习一次到期日就会往后推），再比箱子
    for (const id of keys(a.cards, b.cards)) {
      if (id.startsWith('c-') && losers.has(id.slice(2))) continue;
      const x = a.cards[id], y = b.cards[id];
      out.cards[id] = !isObj(x) ? y : !isObj(y) ? x : x.due !== y.due ? (x.due > y.due ? x : y) : (x.box || 0) !== (y.box || 0) ? ((x.box || 0) > (y.box || 0) ? x : y) : pick(`cards:${id}`, x, y);
    }
    out.reviewLog = mergeLog(a.reviewLog, b.reviewLog);
    out.checkins = [...new Set([...a.checkins, ...b.checkins])].sort();

    // 算法：做题记录更长的一份更完整；一样长再按条目的修改时间
    for (const id of keys(a.algo, b.algo)) {
      const x = a.algo[id], y = b.algo[id], lx = x?.log?.length || 0, ly = y?.log?.length || 0;
      out.algo[id] = !x ? y : !y ? x : lx !== ly ? (lx > ly ? x : y) : pick(`algo:${id}`, x, y);
    }
    // 笔记和项目简介：不让空值覆盖另一边写过的内容；两边都写了按各自的修改时间
    for (const n of keys(a.notes, b.notes)) {
      const x = a.notes[n] || '', y = b.notes[n] || '';
      out.notes[n] = !x ? y : !y ? x : pick(`notes:${n}`, x, y);
    }
    out.projDesc = !a.projDesc ? b.projDesc : !b.projDesc ? a.projDesc : pick('projDesc', a.projDesc, b.projDesc);
    for (const w of keys(a.proj, b.proj)) out.proj[w] = pick(`proj:${w}`, a.proj[w], b.proj[w]);
    out.ivCur = pick('ivCur', a.ivCur, b.ivCur);

    // 模拟面试、投递：按 id 并集，删除记录（墓碑）里的不要
    const byId = (A, B, order, prefix) => {
      const ma = new Map(A.filter(isObj).map(x => [x.id, x])), mb = new Map(B.filter(isObj).map(x => [x.id, x]));
      return keys(Object.fromEntries(ma), Object.fromEntries(mb)).filter(id => id && !dead(id))
        .map(id => (!mb.has(id) ? ma.get(id) : !ma.has(id) ? mb.get(id) : pick(`${prefix}:${id}`, ma.get(id), mb.get(id)))).sort(order);
    };
    out.iv = byId(a.iv, b.iv, (p, q) => cmp(String(p.at), String(q.at)) || cmp(p.id, q.id), 'iv').slice(-30);
    out.jobs = byId(a.jobs, b.jobs, (p, q) => cmp(p.id, q.id), 'jobs');
    out.updatedAt = Math.max(a.updatedAt, b.updatedAt);
    return out;
  }

  // 把会参与冲突取舍的条目拍平成 key → JSON 字符串，用来找出本设备这次改了哪些条目
  function flat(s) {
    const m = new Map();
    const put = (k, v) => m.set(k, JSON.stringify(v === undefined ? null : v));
    const obj = o => (isObj(o) ? o : {});
    put('projDesc', s.projDesc || '');
    put('ivCur', s.ivCur || null);
    for (const [k, v] of Object.entries(obj(s.notes))) put('notes:' + k, v);
    for (const [k, v] of Object.entries(obj(s.proj))) put('proj:' + k, v);
    for (const [k, v] of Object.entries(obj(s.algo))) put('algo:' + k, v);
    for (const [k, v] of Object.entries(obj(s.anim))) put('anim:' + k, v);
    for (const [k, v] of Object.entries(obj(s.custom))) put('custom:' + k, v);
    for (const [k, v] of Object.entries(obj(s.cards))) put('cards:' + k, v);
    for (const [k, v] of Object.entries(obj(s.wrongCards))) put('wrongCards:' + k, v);
    for (const [k, v] of Object.entries(obj(s.done))) put('done:' + k, v);
    for (const [k, v] of Object.entries(obj(s.deleted))) put('deleted:' + k, v);
    for (const [n, ans] of Object.entries(obj(s.quiz))) for (const [i, o] of Object.entries(obj(ans))) put(`quiz:${n}:${i}`, [o, s.quizOk?.[n]?.[i]]);
    for (const j of Array.isArray(s.jobs) ? s.jobs : []) if (isObj(j) && j.id) put('jobs:' + j.id, j);
    for (const r of Array.isArray(s.iv) ? s.iv : []) if (isObj(r) && r.id) put('iv:' + r.id, r);
    return m;
  }

  // 和上一次快照比较，返回这次改动过的条目 key（save 时写进 state.stamps）
  function diffStamps(prev, s, now) {
    const cur = flat(s), out = {};
    for (const [k, v] of cur) if (!prev || prev.get(k) !== v) out[k] = now;
    return out;
  }

  const api = { blank, normalize, merge, isBlank, flat, diffStamps };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.FS365_STATE = api;
})();
