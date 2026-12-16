// 保姆级带学：给每一天生成“照着做就行”的步骤、环境检查、常见报错和完成标准。
// 浏览器挂在 window.NANNY；Node 里 require（build-study-days 使用）。
(function () {
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const strip = s => String(s ?? '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

  function langOf(code) {
    const f = (code && code.file) || '';
    if (/\.java$/.test(f)) return 'java';
    if (/\.py$/.test(f)) return 'python';
    if (/\.(mjs|js|ts)$/.test(f)) return 'node';
    return 'none';
  }

  const RUNTIME = {
    java: ['终端输入 `java -version`，确认是 21.x（不是 8/11/17）', '在仓库根目录运行命令，路径才对', '这段代码只用 JDK 标准库，不用装依赖'],
    python: ['终端输入 `uv --version`，没有就 `brew install uv`', '第三方库由 `check` 按固定版本自动安装，不用手动 pip', '在仓库根目录运行命令'],
    node: ['终端输入 `node -v`，确认 ≥ 18', '在仓库根目录运行命令', '`.mjs` 文件直接用 node 跑，不需要构建'],
    none: ['准备一张纸/笔记，今天以闭卷、写作或项目任务为主', '在仓库根目录运行命令', '遇到不会的先写 3 行自己的理解，再问 AI'],
  };

  const ERRORS = {
    java: [
      ['错误: 找不到或无法加载主类', '运行时写类名，不写 .class；public class 名必须和文件名一致'],
      ['错误: 需要 class, interface 或 enum', '检查大括号是否配对、行尾是否少了分号、引号是不是中文引号'],
      ['NullPointerException', '看堆栈第一行自己的文件，检查对象有没有 new / 是否为 null'],
      ['UnsupportedClassVersionError', '编译和运行用的 JDK 版本不一致，统一用 JDK 21'],
    ],
    python: [
      ['ModuleNotFoundError', '用 `uv run` 或课程的 `check` 运行；不要用系统 python3'],
      ['IndentationError', '统一 4 个空格，不要 Tab 和空格混用'],
      ['SyntaxError: invalid character', '检查中文引号、全角空格、全角冒号'],
      ['AttributeError', '先 `print(type(x))` 看对象类型，再核对库版本和 API'],
    ],
    node: [
      ['SyntaxError: Cannot use import statement outside a module', '确认文件后缀是 .mjs，或 package.json 里 type=module'],
      ['ERR_MODULE_NOT_FOUND', '检查相对路径是否带 ./ 和后缀，依赖是否安装'],
      ['TypeError: Cannot read properties of undefined', '打印上一行变量，确认对象是否为 undefined'],
    ],
    none: [
      ['不知道从哪开始', '先做完成标准里的第一条，再回来做第二条'],
      ['写不出来', '先写 3 行伪代码或画一张图，再补细节'],
      ['学完记不住', '合上资料，用自己的话讲 1 分钟；讲不出的地方就是没学会'],
    ],
  };

  function plan(day, lesson, milestone) {
    const n = day.n, type = day.type, code = lesson && lesson.code;
    const lang = langOf(code);
    const isProject = type === 'project', isReview = type === 'review';
    const commands = [];
    if (isProject || isReview) {
      commands.push({ cmd: `node study-days/day.js ${n}`, desc: '打开今天的 README 和任务' });
      commands.push({ cmd: `node study-days/day.js ${n} done`, desc: '做完后标记完成' });
    } else if (code) {
      commands.push({ cmd: `node study-days/day.js ${n}`, desc: '打开 Day 文件夹 + 练习文件' });
      commands.push({ cmd: `node study-days/day.js ${n} check`, desc: '运行你的代码，和 expected.txt 比对' });
      commands.push({ cmd: `node study-days/day.js ${n} answer`, desc: '卡住 20 分钟后再看参考代码' });
    } else {
      commands.push({ cmd: `node study-days/day.js ${n}`, desc: '打开今天的复盘/任务说明' });
      commands.push({ cmd: `node study-days/day.js ${n} done`, desc: '做完后标记完成' });
    }

    let steps;
    if (isProject) {
      steps = [
        '10 分钟：读里程碑的交付物和验收标准，抄成一张 checklist；说不清验收就不动手。',
        '20 分钟：画数据流 / 调用链 / 表结构，标出最可能出问题的一步。',
        '90 分钟：先做最小可运行版本，跑通主流程，再补异常和边界。',
        '30 分钟：补测试或自测记录，至少覆盖正常、失败、重复请求三种情况。',
        '20 分钟：把指标/截图/链接更新到项目页，写清“做成了什么、数据是多少”。',
        '10 分钟：写复盘：哪里返工、下周怎么改、面试怎么讲。',
      ];
    } else if (isReview) {
      steps = [
        '15 分钟：合上资料，在白纸写出本周 5 个主题和它们的关系。',
        '20 分钟：做 5 道闭卷题，不查资料；不确定的标记出来。',
        '20 分钟：翻本周课程对照，找出白纸漏掉的知识点。',
        '45 分钟：去“面试”页做一轮模拟面试，一次只答一题。',
        '20 分钟：错题写进 mistakes.md，300 字周复盘。',
      ];
    } else if (code) {
      steps = [
        '5 分钟：读「先说结论」和今天的目标，合上资料用自己的话复述；说不清先看大图。',
        '10 分钟：读核心讲解，遇到名词查术语表，把不懂的 2 个问题写下来。',
        '25 分钟：打开 Day 文件夹，先猜代码输出并写下来，再按分段参考一行行敲；每 10 行运行一次。',
        '10 分钟：运行 check，和 expected.txt 逐行比对；不一致先看第一条差异。',
        '10 分钟：做 3 道自测题，错题写进 mistakes.md。',
        '10 分钟：完成动手任务，闭卷写 3 句总结：学了什么、哪里卡、明天先做什么。',
      ];
    } else {
      steps = [
        '5 分钟：读目标，用自己的话复述今天要解决的问题。',
        '20 分钟：读核心讲解，画出 3 个关键词之间的关系。',
        '20 分钟：做自测题，错题写进 mistakes.md。',
        '20 分钟：完成动手任务（写文档/画图/口述录音），留下证据。',
        '5 分钟：闭卷写 3 句总结。',
      ];
    }

    const checklist = isProject
      ? ['交付物能演示或能指向仓库/文档', '验收标准逐条勾选，至少 3 条有证据', '有测试/自测记录或指标数据', '项目页已更新', '能用 1 分钟讲清取舍']
      : isReview
        ? ['白纸能画出本周知识地图', '5 道闭卷题完成，错题已记录', '模拟面试完成 1 轮', '300 字复盘写完', '下周先补的 2 件事已写']
        : ['能不看资料说出今天的目标', '代码/任务完成并留下证据', '3 道自测题至少对 2 道，错题已记录', '能用自己的话向同事讲 1 分钟', '闭卷 3 句总结写完'];

    const topic = strip(day.title);
    const goal = strip(lesson && lesson.goal);
    const prompt = `我是 8 年前端，正在学「第 ${n} 天：${topic}」，阶段目标：${goal}。我卡在：（把报错/不懂的句子贴这里）。请你只给提示和下一步，不要直接给完整答案；一次只问一个问题，等我回答后再继续。`;

    return { n, type, lang, runtime: RUNTIME[lang], errors: ERRORS[lang], commands, steps, checklist, prompt, milestone };
  }

  function html(day, lesson, milestone) {
    const p = plan(day, lesson, milestone);
    const cmdHtml = p.commands.map(c => `<div class="row"><code>${esc(c.cmd)}</code><span class="sub">${esc(c.desc)}</span><button data-copy="${esc(c.cmd)}">复制</button></div>`).join('');
    const errHtml = p.errors.map(([e, fix]) => `<tr><td><code>${esc(e)}</code></td><td>${esc(fix)}</td></tr>`).join('');
    return `<details class="nanny" open data-keep="nanny">
      <summary>🧑‍🍼 保姆级带学 <span class="sub">照着做就行 · 约 ${p.type === 'project' ? '3 小时' : p.type === 'review' ? '2 小时' : '1 小时'}</span></summary>
      <div class="nanny-grid">
        <div><h4>今天只做 3 件事</h4><ol><li>看懂：大图 + 讲解，能复述目标</li><li>跟做：代码/任务，留下证据</li><li>验收：自测题 + 闭卷总结</li></ol></div>
        <div><h4>开始前 1 分钟</h4><ul>${p.runtime.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
      </div>
      <h4>手把手步骤</h4><ol class="nanny-steps">${p.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      <h4>复制即用命令</h4><div class="vsc">${cmdHtml}</div>
      <h4>卡住了？常见报错</h4><table class="nanny-errors"><tr><th>报错/现象</th><th>怎么排查</th></tr>${errHtml}</table>
      <h4>完成标准（今天算学会的证据）</h4><ul class="nanny-check">${p.checklist.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <details class="nanny-ask"><summary>还是不会？复制这段话问 AI 教练</summary><pre>${esc(p.prompt)}</pre><button data-copy="${esc(p.prompt)}">复制提问</button></details>
    </details>`;
  }


  function markdown(day, lesson, milestone) {
    const p = plan(day, lesson, milestone);
    return [
      '## 🧑‍🍼 保姆级带学（照着做就行）',
      '',
      `> 今天只做 3 件事：**看懂 → 跟做 → 验收**。语言：${p.lang}，预计 ${p.type === 'project' ? '3 小时' : p.type === 'review' ? '2 小时' : '1 小时'}。`,
      '',
      '### 开始前 1 分钟',
      ...p.runtime.map(x => `- ${x}`),
      '',
      '### 手把手步骤',
      ...p.steps.map((x, i) => `${i + 1}. ${x}`),
      '',
      '### 复制即用命令',
      ...p.commands.map(c => `- \`${c.cmd}\`：${c.desc}`),
      '',
      '### 卡住了？常见报错',
      '| 报错/现象 | 怎么排查 |',
      '| --- | --- |',
      ...p.errors.map(([e, fix]) => `| \`${e}\` | ${fix} |`),
      '',
      '### 完成标准（今天算学会的证据）',
      ...p.checklist.map(x => `- [ ] ${x}`),
      '',
      '### 还是不会？复制这段话问 AI 教练',
      '```text',
      p.prompt,
      '```',
      '',
    ].join('\n');
  }

  const api = { plan, html, markdown, langOf, RUNTIME, ERRORS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.NANNY = api;
})();
