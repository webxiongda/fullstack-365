// 机制动画播放器：把"执行顺序 / 状态变化"拆成可单步播放的 HTML 快照。
// 学习设计：默认手动下一步；关键步骤先让学员猜（预测），答错进复习卡；看完用一句话复述再进复习卡。
// 数据在 web/data/anims.js；同一 data-k 的元素在步骤切换时用 FLIP 平滑移动，其余元素淡入。
// 对外：window.ANIM = { list, byId, byDay, player, bind }
(() => {
  const SCENES = (window.ANIMS || []).slice().sort((a, b) => a.day - b.day);
  const MAP = Object.create(null);
  SCENES.forEach(s => { MAP[s.id] = s; });
  const REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const SPEEDS = [1, 1.5, 2];
  const BASE_MS = 2600;

  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const stepAt = (scene, i) => (scene.steps && scene.steps[i]) || { t: '', n: '', h: '' };

  function player(scene, opts = {}) {
    if (!scene || !scene.steps || !scene.steps.length) return '<div class="anim-error">动画数据缺失</div>';
    const s = stepAt(scene, 0);
    return `<div class="anim" data-anim="${esc(scene.id)}" tabindex="0" aria-label="机制动画：${esc(scene.title)}">
      <div class="an-head">
        <span class="an-kicker">机制动画</span>
        <div class="an-title"><b>${scene.title}</b><span class="an-sub">${scene.intro || ''}</span></div>
        <span class="an-state ${opts.watched ? 'ok' : ''}">${opts.watched ? '已看过' : `约 ${scene.mins || 2} 分钟`}</span>
      </div>
      <div class="an-progress"><i style="width:${100 / scene.steps.length}%"></i></div>
      <div class="an-stage" data-an-stage>${s.h}</div>
      <div class="an-cap" aria-live="polite">
        <b data-an-step>1 / ${scene.steps.length} · ${s.t}</b>
        <span data-an-note>${s.n}</span>
      </div>
      <div class="an-ask" data-an-ask hidden role="status" aria-live="polite"></div>
      <div class="an-ctrl">
        <button data-an-prev>← 上一步</button>
        <button class="primary" data-an-next>下一步 →</button>
        <button data-an-play title="${REDUCED ? '系统开启了减少动态效果' : '每 2.6 秒自动走一步'}" ${REDUCED ? 'disabled' : ''}>▶ 自动播放</button>
        <button data-an-speed title="切换自动播放速度">1×</button>
        <span class="an-count">1 / ${scene.steps.length}</span>
        <span class="an-spacer"></span>
        <span class="an-dots" aria-hidden="true">${scene.steps.map((_, i) => `<i class="${i === 0 ? 'on' : ''}"></i>`).join('')}</span>
      </div>
      <div class="an-done" data-an-done hidden role="status" aria-live="polite"></div>
    </div>`;
  }

  // FLIP：先把旧元素的位置记下来，替换 HTML 后让同 data-k 的元素从旧位置滑到新位置
  function morph(stage, html) {
    const old = new Map();
    stage.querySelectorAll('[data-k]').forEach(el => old.set(el.dataset.k, el.getBoundingClientRect()));
    stage.innerHTML = html;
    if (REDUCED) return;
    stage.querySelectorAll('[data-k]').forEach(el => {
      const b = el.getBoundingClientRect();
      const a = old.get(el.dataset.k);
      if (a && b.width > 0) {
        const dx = a.left - b.left, dy = a.top - b.top;
        const sx = a.width / b.width, sy = a.height / b.height;
        el.animate([
          { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, transformOrigin: 'top left' },
          { transform: 'none', transformOrigin: 'top left' },
        ], { duration: 360, easing: 'cubic-bezier(.2,.8,.2,1)' });
      } else {
        el.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
      }
    });
  }

  function bind(el, scene, hooks = {}) {
    if (!el || !scene || el.dataset.bound === '1') return;
    el.dataset.bound = '1';
    const $ = s => el.querySelector(s);
    const stage = $('[data-an-stage]'), capStep = $('[data-an-step]'), capNote = $('[data-an-note]');
    const askBox = $('[data-an-ask]'), doneBox = $('[data-an-done]');
    const prev = $('[data-an-prev]'), next = $('[data-an-next]'), play = $('[data-an-play]'), speedBtn = $('[data-an-speed]');
    const bar = $('.an-progress i'), count = $('.an-count'), dots = [...el.querySelectorAll('.an-dots i')];
    const total = scene.steps.length;
    let i = 0, playing = null, speed = 0, answered = new Set(), wrongDone = new Set(), finished = false;

    const stop = () => { if (playing) { clearInterval(playing); playing = null; } if (play) play.textContent = '▶ 自动播放'; };

    // 更新进度、圆点、按钮和字幕；不动舞台内容（舞台由 render 负责）
    function update() {
      const s = stepAt(scene, i);
      if (capStep) capStep.textContent = `${i + 1} / ${total} · ${s.t}`;
      if (capNote) capNote.innerHTML = s.n;
      if (bar) bar.style.width = `${(i + 1) / total * 100}%`;
      if (count) count.textContent = `${i + 1} / ${total}`;
      dots.forEach((d, k) => { d.className = k === i ? 'on' : k < i ? 'seen' : ''; });
      if (prev) prev.disabled = i === 0;
      if (next) { next.disabled = false; next.textContent = i === total - 1 ? '完成 →' : '下一步 →'; }
    }

    function render(n, animate = true) {
      i = n;
      const s = stepAt(scene, n);
      if (animate) morph(stage, s.h); else stage.innerHTML = s.h;
      update();
    }

    function finish() {
      if (finished) return;
      finished = true;
      stop();
      if (next) next.disabled = true;
      if (prev) prev.disabled = true;
      const r = scene.recap || {};
      if (doneBox) {
        doneBox.hidden = false;
        doneBox.innerHTML = `<div class="an-q">✅ 走完了。闭卷复述：${r.q || '用自己的话讲一遍这个机制'}</div>
          <div class="an-a">${r.a || ''}</div>
          <div class="an-row" style="justify-content:flex-start">
            <button class="primary" data-an-recap>把这张复述卡加进复习</button>
            <button data-an-restart>再看一遍</button>
          </div>`;
        const recap = doneBox.querySelector('[data-an-recap]');
        if (recap) recap.onclick = () => {
          recap.disabled = true; recap.textContent = '已加入复习 ✓';
          try { hooks.addCard && hooks.addCard(r.q, r.a); } catch (e) { console.error(e); }
        };
        const restart = doneBox.querySelector('[data-an-restart]');
        if (restart) restart.onclick = () => {
          finished = false; answered = new Set(); wrongDone = new Set();
          doneBox.hidden = true; askBox.hidden = true;
          if (next) next.disabled = false;
          render(0);
          el.focus({ preventScroll: true });
        };
      }
      const st = el.querySelector('.an-state');
      if (st) { st.textContent = '已看过'; st.classList.add('ok'); }
      try { hooks.onDone && hooks.onDone(scene); } catch (e) { console.error(e); }
    }

    function askFor(target) {
      const s = stepAt(scene, target), q = s.ask;
      if (!q || answered.has(target)) return false;
      stop();
      if (next) next.disabled = true;
      askBox.hidden = false;
      askBox.innerHTML = `<div class="an-q">🤔 先猜一下：${q.q}</div>
        <div data-an-opts>${q.opts.map((o, k) => `<button data-o="${k}">${esc(o)}</button>`).join('')}</div>
        <div class="an-why" data-an-why></div>
        <div class="an-go" data-an-go hidden><button class="primary" data-an-continue>继续看下一步 →</button></div>`;
      const opts = askBox.querySelector('[data-an-opts]');
      const why = askBox.querySelector('[data-an-why]');
      const go = askBox.querySelector('[data-an-go]');
      askBox.querySelectorAll('[data-o]').forEach(b => b.onclick = () => {
        const k = +b.dataset.o, ok = k === q.ans;
        askBox.querySelectorAll('[data-o]').forEach(x => {
          x.disabled = true;
          if (+x.dataset.o === q.ans) x.classList.add('right');
          else if (+x.dataset.o === k) x.classList.add('wrong');
        });
        why.innerHTML = `<b class="${ok ? 'an-ok' : 'an-bad'}">${ok ? '✓ 猜对了。' : '✗ 没猜对。'}</b>${q.why || ''}`;
        go.hidden = false;
        answered.add(target);
        if (!ok && !wrongDone.has(target)) {
          wrongDone.add(target);
          try { hooks.onWrong && hooks.onWrong(q, target); } catch (e) { console.error(e); }
        }
        const cont = askBox.querySelector('[data-an-continue]');
        if (cont) cont.onclick = () => { askBox.hidden = true; if (next) next.disabled = false; render(target); };
        cont && cont.focus({ preventScroll: true });
      });
      opts.querySelector('button')?.focus({ preventScroll: true });
      return true;
    }

    function go(delta, auto = false) {
      if (finished) return false;
      if (!auto) stop();
      const target = i + delta;
      if (target < 0) return false;
      if (target >= total) { finish(); return false; }
      if (delta > 0 && askFor(target)) return false;
      askBox.hidden = true;
      render(target);
      return true;
    }

    prev.onclick = () => { if (finished) return; go(-1); if (askBox.hidden) el.focus({ preventScroll: true }); };
    next.onclick = () => { if (finished) return; go(1); if (askBox.hidden) el.focus({ preventScroll: true }); };

    play.onclick = () => {
      if (finished) return;
      if (playing) { stop(); return; }
      if (REDUCED) return;
      playing = setInterval(() => { if (!go(1, true)) stop(); }, BASE_MS / SPEEDS[speed]);
      play.textContent = '⏸ 暂停';
      el.focus({ preventScroll: true });
    };

    speedBtn.onclick = () => {
      speed = (speed + 1) % SPEEDS.length;
      speedBtn.textContent = SPEEDS[speed] + '×';
      if (playing) { clearInterval(playing); playing = setInterval(() => { if (!go(1, true)) stop(); }, BASE_MS / SPEEDS[speed]); }
    };

    // 键盘只在播放器获得焦点时生效，避免和页面其他快捷键冲突；按钮上的空格交给按钮自己
    el.addEventListener('keydown', e => {
      if (/^(BUTTON|A|INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); go(-1); }
    });

    render(0, false);
    update();
    el.__animStop = stop;
  }

  window.ANIM = {
    list: SCENES,
    byId: id => MAP[id] || null,
    byDay: n => SCENES.find(s => s.day === n) || null,
    player,
    bind,
    // 路由重绘前停掉所有自动播放，避免离开页面后定时器还在跑
    stopAll() { document.querySelectorAll('.anim').forEach(el => { if (el.__animStop) el.__animStop(); }); },
  };
})();
