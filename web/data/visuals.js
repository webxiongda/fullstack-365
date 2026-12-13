// 小白版大图：每天课程顶部的"一张图看懂"，和课程一起放在 web/data/days/wXX.js 里。
// 规则：先一句话结论 → 生活比喻 → 图 → 名词小抄（人话 → 术语）
// 这里只放两张页面级大图：计划页（由 PLAN / PROJECT 数据生成，路线改了自动跟着变）和今天页的课程日时间分配。
window.VISUALS = {};

// 今天页：课程日 1 小时怎么分（和 practice/README.md 的推荐顺序一致）
window.VISUALS.hour = `
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#b18cff">5'</div><b>复习卡</b><span>先清到期的卡</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#6c8cff">20'</div><b>看懂</b><span>动画 / 大图 → 讲解 → 猜输出</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">25'</div><b>敲会</b><span>VS Code 里 check 到通过</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">10'</div><b>做题 + 总结</b><span>闭卷写 3 句</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff7eb6">20'</div><b>1 道算法</b><span>可选，每周至少 3 道</span></div>
</div>`;

// 计划页：三条线（课程、项目、求职）按周对齐
(() => {
  const P = window.PLAN, J = window.PROJECT;
  if (!P || !J) return;
  const span = (c, name, w, flex) => `<span style="--c:${c};flex:${flex}">${name}<i>第 ${w[0]}～${w[1]} 周</i></span>`;
  const weeks = w => w[1] - w[0] + 1;
  const jobs = [['#8b91a5', '准备期：练模拟面试', [1, 25]], ['#b18cff', '试投 2～3 家拿反馈', [26, 39]], ['#ff6b6b', '正式投递', [40, 52]]];
  window.VISUALS.plan = `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">前 16 周打 <b>AI 全栈基本盘</b>，后 36 周深挖 <b>Agent</b>，第 26 周试投、第 40 周正式投递</div></div>
<div class="meta"><div class="emo">🧱</div><div class="txt">像<b>先打地基再盖楼</b>：Python 后端和 RAG 是地基，第 16 周就能保底投 AI 应用全栈岗；Agent Runtime 和工程化是楼层。学到的东西都落进同一个项目 YokeAgent。</div></div>
<h4 class="vt">三条线一起走，按周对齐</h4>
<div class="lanes">
  <div class="lane"><div class="ln-h" style="--c:#6c8cff">📘 课程日<i>每天 1 小时，算法可选</i></div>
    <div class="ln-r">${P.PHASES.map(p => span(p.color, p.name, p.weeks, weeks(p.weeks))).join('')}</div></div>
  <div class="lane"><div class="ln-h" style="--c:#3ecf8e">🛠 项目日<i>每周 3 小时，1 个里程碑</i></div>
    <div class="ln-r">${J.STAGES.map(s => span(s.color, s.name, s.weeks, weeks(s.weeks))).join('')}</div></div>
  <div class="lane"><div class="ln-h" style="--c:#ff7eb6">💼 求职<i>先练面试，再投递</i></div>
    <div class="ln-r">${jobs.map(([c, name, w]) => span(c, name, w, weeks(w))).join('')}</div></div>
</div>
<h4 class="vt">每一周都是这样一个循环</h4>
<div class="wk">
  <div class="wd" style="--c:#6c8cff"><b>第 1～5 天 · 课程日</b>1 小时课<i>大图 + 讲解 + 猜输出 + 动手 + 闭卷总结</i></div>
  <div class="wd" style="--c:#3ecf8e"><b>第 6 天 · 项目日</b>3 小时<i>完成 YokeAgent 的一个里程碑</i></div>
  <div class="wd" style="--c:#f5b94a"><b>第 7 天 · 复盘日</b>2 小时<i>闭卷周测 + AI 模拟面试</i></div>
</div>
<div class="meta"><div class="emo">⏱</div><div class="txt">每周约 <b>10～12 小时</b>：课程日每天 1 小时，算法每道约 20 分钟、每周至少 3 道；项目日和复盘日<b>放在周末</b>。</div></div>`;
})();
