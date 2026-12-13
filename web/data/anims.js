// 机制动画数据：每一步是一张 HTML 快照，同一 data-k 的元素会在步骤间平滑移动。
// 规则见 web/data/anim/SPEC.md：4～6 步、每步一句标题 + 一句解释、关键步骤带 ask、结尾带 recap。
// 只用 .an-* 组件；不含脚本、事件属性、外链图片。
(() => {
  const C = { blue: '#6c8cff', purple: '#b18cff', yellow: '#f5b94a', green: '#3ecf8e', red: '#ff6b6b', pink: '#ff7eb6', gray: '#8b91a5' };
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const N = (k, title, sub = '', cls = '', c = '') => `<div class="an-node ${cls}"${k ? ` data-k="${k}"` : ''}${c ? ` style="--c:${c}"` : ''}><b>${title}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>`;
  const lane = (label, body) => `<div class="an-lane"><span class="an-lbl">${label}</span>${body}</div>`;
  const row = body => `<div class="an-row">${body}</div>`;
  const col = body => `<div class="an-col">${body}</div>`;
  const arrow = (t = '→') => `<span class="an-arrow">${t}</span>`;
  const note = html => `<div class="an-note">${html}</div>`;
  const code = (lines, hl = {}) => `<pre class="an-code">${lines.map((l, i) => `<span class="ln ${hl[i] || ''}">${esc(l)}</span>`).join('')}</pre>`;
  const badge = (t, c = C.gray) => `<span class="an-badge" style="border-color:${c};color:${c}">${t}</span>`;
  const stack = (...nodes) => `<div class="an-stack">${nodes.join('')}</div>`;

  window.ANIMS = [
    // 1. 生成器：调用、next、yield 暂停、恢复、StopIteration
    {
      id: 'generator', day: 10, week: 2, tag: 'Python', color: C.purple, mins: 2,
      title: '生成器 yield：每次 next 到底跑了哪几行',
      intro: '调用 gen() 不会执行函数体；真正跑起来、暂停、再恢复，都发生在 next() 的那一刻。',
      steps: [
        {
          t: '调用 gen()：只创建对象', n: '函数体一行都没执行，g 只是记住"从哪开始"和"当前状态"。',
          h: row(N('gen', '生成器对象 g', '未执行', 'ghost', C.gray)) + code([
            'def gen():',
            '    print("开始")',
            '    yield 1',
            '    yield 2',
            '    print("结束")',
            '',
            'g = gen()',
          ], { 6: 'hl' }),
        },
        {
          t: '第一次 next：跑到第一个 yield', n: 'print 先执行，遇到 yield 交出 1 并暂停；局部状态留在生成器对象里。',
          h: row(N('gen', '生成器对象 g', '暂停在 yield 1', 'run', C.purple)) + row(N('ret', 'next(g) 返回', '1', 'done', C.green)) + code([
            'def gen():',
            '    print("开始")',
            '    yield 1',
            '    yield 2',
            '    print("结束")',
          ], { 1: 'hl', 2: 'hl' }),
        },
        {
          t: '第二次 next：从暂停处继续', n: '不是从头再跑，而是从 yield 1 的下一行继续，直到 yield 2。',
          ask: {
            q: '第二次 next(g) 会从哪一行继续？',
            opts: ['从函数第一行重新开始', '从 yield 1 的下一行继续', '重新执行一次 yield 1'],
            ans: 1,
            why: 'yield 会保存当前执行位置和局部变量；next 恢复时从 yield 之后继续。',
          },
          h: row(N('gen', '生成器对象 g', '暂停在 yield 2', 'run', C.purple)) + row(N('ret', 'next(g) 返回', '2', 'done', C.green)) + code([
            'def gen():',
            '    print("开始")',
            '    yield 1',
            '    yield 2',
            '    print("结束")',
          ], { 3: 'hl' }),
        },
        {
          t: '第三次 next：函数跑完', n: '执行 print("结束")，函数结束；for 循环会捕获 StopIteration 并自动停下。',
          h: row(N('gen', '生成器对象 g', '已结束', 'done', C.green)) + row(N('ret', 'next(g)', 'StopIteration', 'err', C.red)) + code([
            'def gen():',
            '    print("开始")',
            '    yield 1',
            '    yield 2',
            '    print("结束")',
          ], { 4: 'bad' }),
        },
        {
          t: '适合流式：一次只过一个元素', n: '文件行、分页结果、模型 token 都可以用生成器串成流水线：惰性、省内存、只能消费一次。',
          h: row(
            N('src', '数据源', '文件 / 分页 / token', 'ghost', C.blue) + arrow() +
            N('p1', '解析', 'yield 一行', '', C.purple) + arrow() +
            N('p2', '过滤', 'yield 通过的行', '', C.yellow) + arrow() +
            N('out', '汇总', '拿到一个处理一个', '', C.green)
          ) + note('整条链不会先把所有数据装进内存：下游要一个，上游才产出一个。'),
        },
      ],
      recap: {
        q: '用 3 句话讲清生成器的执行时机：调用时、next 时、结束后分别发生什么？',
        a: '调用 gen() 只创建生成器对象，不执行函数体；next() 才运行到下一个 yield，交出值并暂停，局部状态保留；函数结束后抛 StopIteration，for 循环自动捕获并停止。生成器惰性、省内存，但只能消费一次。',
      },
    },

    // 2. 装饰器：函数被替换、闭包保存原函数、调用顺序、functools.wraps
    {
      id: 'decorator', day: 11, week: 2, tag: 'Python', color: C.blue, mins: 2,
      title: '装饰器：@deco 到底把什么换成了什么',
      intro: '装饰器不是"给函数加个标记"，而是在 def 执行时把函数对象换成一个新的 wrapper。',
      steps: [
        {
          t: '先有一个普通函数', n: 'f 是一个函数对象：可以直接调用，也可以被当成参数传给别的函数。',
          h: row(N('f', '函数 f', 'x * 2', 'run', C.blue)) + code([
            'def f(x):',
            '    return x * 2',
            '',
            'print(f(3))   # 6',
          ]),
        },
        {
          t: '@timer 等价于 f = timer(f)', n: 'timer 收到原函数，返回一个新函数 wrapper；之后名字 f 指向 wrapper，原函数被闭包保存。',
          h: `<div class="an-wrap" data-k="wrap" style="--c:${C.purple}">${badge('wrapper', C.purple)}${N('f2', '原函数 f', '被闭包保存', 'ghost', C.blue)}</div>` + code([
            '@timer',
            'def f(x):',
            '    return x * 2',
            '',
            '# 等价于',
            'f = timer(f)',
          ], { 0: 'hl', 5: 'hl' }),
        },
        {
          t: '调用 f()：先 wrapper，再原函数', n: 'wrapper 在前后各插一段逻辑（例如计时），中间调用闭包里保存的原函数。',
          ask: {
            q: '调用装饰后的 f(3) 时，最先执行谁？',
            opts: ['原函数 f', 'wrapper 里调用前的代码', '两个同时执行'],
            ans: 1,
            why: '名字 f 已经指向 wrapper；wrapper 先跑自己的前置逻辑，再调用原函数，最后跑后置逻辑。',
          },
          h: row(N('w1', 'wrapper 前', '开始计时', 'run', C.purple) + arrow() + N('f3', '原函数 fn(3)', '返回 6', '', C.blue) + arrow() + N('w2', 'wrapper 后', '打印耗时', '', C.purple)) + code([
            'def timer(fn):',
            '    def wrapper(x):',
            '        t0 = time.perf_counter()',
            '        r = fn(x)          # 闭包里的原函数',
            '        print(time.perf_counter() - t0)',
            '        return r',
            '    return wrapper',
          ], { 3: 'hl' }),
        },
        {
          t: '多个装饰器：从下往上包，从外往里调', n: '@log 在 @timer 外面，等价于 f = log(timer(f))；调用顺序像洋葱。',
          h: `<div class="an-wrap" data-k="o1" style="--c:${C.yellow}">${badge('log（外层）', C.yellow)}<div class="an-wrap" data-k="o2" style="--c:${C.purple}">${badge('timer（内层）', C.purple)}${N('f4', '原函数 f', '', 'ghost', C.blue)}</div></div>` + row(
            N('s1', 'log 前', '', 'run', C.yellow) + arrow() + N('s2', 'timer 前', '', '', C.purple) + arrow() + N('s3', 'f', '', '', C.blue) + arrow() + N('s4', 'timer 后', '', '', C.purple) + arrow() + N('s5', 'log 后', '', '', C.yellow)
          ),
        },
        {
          t: 'functools.wraps：别把名字弄丢', n: '不加 wraps 时 f.__name__ 变成 wrapper；加上后保留原函数的 __name__、__doc__ 和签名信息。',
          h: row(N('bad', 'f.__name__', 'wrapper  ← 原函数信息丢了', 'err', C.red)) + row(N('ok', 'f.__name__', 'f  ← wraps 保留元信息', 'done', C.green)) + code([
            'import functools',
            '',
            'def timer(fn):',
            '    @functools.wraps(fn)',
            '    def wrapper(*a, **kw): ...',
            '    return wrapper',
          ], { 3: 'ok' }),
        },
      ],
      recap: {
        q: '用 3 句话讲清装饰器的本质、执行时机和多个装饰器的顺序。',
        a: '装饰器是接收函数、返回新函数的高阶函数；@deco 在 def 执行时（通常 import 时）运行，等价于 f = deco(f)；多个装饰器从下往上包裹，调用时从外往里，像洋葱。用 functools.wraps 保留原函数元信息。',
      },
    },

    // 3. 事件循环：await 让出控制权、就绪队列、定时器、恢复
    {
      id: 'event-loop', day: 23, week: 4, tag: 'asyncio', color: C.blue, mins: 3,
      title: 'await 时到底发生了什么：事件循环一步一步走',
      intro: 'await 不是"卡住等"，而是把控制权交还给事件循环；同一时刻仍然只有一个协程在跑。',
      steps: [
        {
          t: 'main 创建两个任务', n: 'create_task 把 A、B 放进就绪队列；main 自己继续执行到 await gather 才挂起。',
          h: lane('运行中', N('main', 'main()', 'create_task × 2', 'run', C.blue)) +
            lane('就绪队列', N('a', 'task A', 'a()', '', C.purple) + N('b', 'task B', 'b()', '', C.pink)) +
            lane('定时器', note('空')),
        },
        {
          t: 'A 先跑，遇到 await sleep(1)', n: 'A 打印 A1 后挂起，进入定时器；事件循环立刻去就绪队列拿下一个任务。',
          h: lane('运行中', note('空：A 刚在 await 处挂起')) +
            lane('就绪队列', N('b', 'task B', 'b()', '', C.pink)) +
            lane('定时器', N('a', 'task A', 'sleep 1.0s', '', C.purple)) +
            note('关键：A 没有占着 CPU 空等；定时器已登记，事件循环去跑 B。'),
        },
        {
          t: 'B 也挂起，两个都在等定时器', n: 'B 打印 B1 后 await sleep(0.2)；运行队列空了，事件循环按最近的定时器等。',
          ask: {
            q: 'A await sleep(1) 的这 1 秒里，CPU 在干什么？',
            opts: ['原地空转，等 A 醒来', '去跑就绪队列里的 B', '开一个新线程跑 A'],
            ans: 1,
            why: 'await 把控制权还给事件循环；事件循环去跑其他就绪任务，没任务就等最近的定时器。',
          },
          h: lane('运行中', note('空：事件循环在调度')) +
            lane('就绪队列', note('空')) +
            lane('定时器', N('a', 'task A', 'sleep 1.0s', '', C.purple) + N('b', 'task B', 'print B1 → sleep 0.2s', '', C.pink)),
        },
        {
          t: 'B 的定时器先到：恢复 B', n: '事件循环把 B 放回运行队列，B 打印 B2 并结束。',
          ask: {
            q: 'A 睡 1 秒、B 睡 0.2 秒，谁先恢复？',
            opts: ['A，因为先开始', 'B，因为定时器更早到', '同时恢复'],
            ans: 1,
            why: '恢复顺序看定时器到期时间，不看谁先开始；B 的 0.2s 先到。',
          },
          h: lane('运行中', N('b', 'task B', 'print B2 → 结束', 'run', C.green)) +
            lane('定时器', N('a', 'task A', 'sleep 1.0s 还在等', '', C.purple)) +
            lane('已完成', N('bd', 'task B', 'B2', 'done', C.green)),
        },
        {
          t: 'A 恢复，gather 拿到结果', n: '1 秒到，A 打印 A2；gather 等到两个任务都完成，返回结果列表。',
          h: lane('运行中', N('a', 'task A', 'print A2 → 结束', 'run', C.green)) + arrow('→ 完成') +
            lane('已完成', N('bd2', 'task B', 'B2', 'done', C.green) + N('ad', 'task A', 'A2', 'done', C.green)) +
            note('gather 返回 [A 的结果, B 的结果]，顺序按传入参数。'),
        },
        {
          t: '一句话记住 await', n: 'await = 我现在等一个 Future，先把控制权让出去；好了再回来。它不是多线程，也不会让同步代码并行。',
          h: row(N('y1', 'await', '挂起当前协程', 'run', C.yellow) + arrow() + N('y2', '事件循环', '去跑别的就绪任务', '', C.blue) + arrow() + N('y3', '定时器 / IO 就绪', '把任务放回就绪队列', '', C.green) + arrow() + N('y4', '恢复协程', '从 await 之后继续', '', C.purple)),
        },
      ],
      recap: {
        q: '用 3 句话讲清 await、事件循环和 gather 的关系。',
        a: 'await 在等待点挂起当前协程，把控制权交还事件循环；事件循环去跑就绪队列里的其他任务，没任务就等最近的定时器 / IO；就绪后把协程放回队列，从 await 下一行继续。gather 并发等待多个任务，结果按传参顺序返回，一个失败默认不影响其他任务。',
      },
    },

    // 4. Semaphore：并发上限、排队、释放、超时取消
    {
      id: 'semaphore', day: 26, week: 4, tag: 'asyncio', color: C.yellow, mins: 2,
      title: 'Semaphore：5 个任务为什么最多只跑 2 个',
      intro: 'Semaphore 是一张"同时进行"的许可证；拿不到就排队，释放一个才进一个。',
      steps: [
        {
          t: '5 个任务到达，只有 2 个位置', n: 'Semaphore(2) 表示最多同时 2 个协程进入临界区；其余任务在 acquire 上等待。',
          h: lane('信号量', N('sem', 'Semaphore(2)', '2 个空位', 'run', C.yellow)) +
            lane('等待队列', N('t1', 'task 1', '', '', C.blue) + N('t2', 'task 2', '', '', C.purple) + N('t3', 'task 3', '', '', C.pink) + N('t4', 'task 4', '', '', C.green) + N('t5', 'task 5', '', '', C.gray)),
        },
        {
          t: '前两个拿到许可证', n: 'task 1、task 2 进入运行；task 3～5 继续排队，CPU 不会为它们启动新协程。',
          h: lane('运行中', N('t1', 'task 1', 'work()', 'run', C.blue) + N('t2', 'task 2', 'work()', 'run', C.purple)) +
            lane('信号量', N('sem', 'Semaphore(2)', '0 个空位', '', C.yellow)) +
            lane('等待队列', N('t3', 'task 3', 'acquire 等待', '', C.pink) + N('t4', 'task 4', '', '', C.green) + N('t5', 'task 5', '', '', C.gray)),
        },
        {
          t: 'task 1 完成，释放一个位置', n: 'task 1 在 finally 里 release；事件循环唤醒 task 3，让它进入。',
          ask: {
            q: 'task 3 什么时候开始执行？',
            opts: ['任务一创建就开始', 'task 1 或 task 2 释放许可证之后', '等 5 个任务全部到达后'],
            ans: 1,
            why: 'acquire 拿不到许可证就挂起；有人 release 后，等待队列里的下一个才会被唤醒。',
          },
          h: lane('已完成', N('t1d', 'task 1', 'release ✓', 'done', C.green)) +
            lane('运行中', N('t2', 'task 2', 'work()', 'run', C.purple) + N('t3', 'task 3', 'work()', 'run', C.pink)) +
            lane('信号量', N('sem', 'Semaphore(2)', '0 个空位，立刻被 task 3 占用', '', C.yellow)) +
            lane('等待队列', N('t4', 'task 4', '', '', C.green) + N('t5', 'task 5', '', '', C.gray)),
        },
        {
          t: '超时取消也要释放位置', n: 'task 2 超时被取消；timeout 放在 sem 里面，取消后 finally 仍然 release，否则位置永远漏掉。',
          h: lane('运行中', N('t2e', 'task 2', '超时 → CancelledError', 'err', C.red) + N('t4', 'task 4', 'work()', 'run', C.green)) +
            lane('信号量', N('sem', 'Semaphore(2)', '2 个位置都在用', '', C.yellow)) +
            note('错误写法：timeout 包在 sem 外面，取消时可能还没拿到位置；释放逻辑必须放在 finally。'),
        },
        {
          t: '全部完成，峰值并发 = 2', n: '5 个任务都完成，但任意时刻最多只有 2 个在跑；这就是并发上限，不是吞吐量上限。',
          h: lane('已完成', N('t1x', 'task 1', '✓', 'done', C.green) + N('t2x', 'task 2', '超时', 'err', C.red) + N('t3x', 'task 3', '✓', 'done', C.green) + N('t4x', 'task 4', '✓', 'done', C.green) + N('t5x', 'task 5', '✓', 'done', C.green)) +
            row(N('peak', '峰值并发', '2', 'run', C.yellow) + arrow() + N('done', '完成', '4 成功 / 1 超时', 'done', C.green)),
        },
      ],
      recap: {
        q: 'Semaphore 限制的是什么？超时取消时为什么要特别小心？',
        a: 'Semaphore 限制同时进入临界区的协程数量，不是每秒请求数；拿不到就挂起等待，release 后唤醒下一个。超时 / 取消时必须在 finally 里 release，否则许可证会泄漏，位置越来越少。',
      },
    },

    // 5. FastAPI 请求生命周期：中间件、依赖树、校验、异常、清理
    {
      id: 'fastapi-request', day: 32, week: 5, tag: 'FastAPI', color: C.green, mins: 3,
      title: '一次 FastAPI 请求的完整旅程',
      intro: '请求不是直接进 handler：先过中间件，再解析依赖树，校验请求体，最后才执行你的函数。',
      steps: [
        {
          t: '请求进入：先过中间件洋葱', n: '请求从外层中间件往里走；响应再从里往外走。后注册的中间件在外层。',
          h: row(N('req', 'POST /agents', 'body JSON', 'run', C.blue) + arrow() + N('m1', 'CORS 中间件', '外层', '', C.purple) + arrow() + N('m2', '日志中间件', '内层', '', C.yellow) + arrow() + N('rt', '路由匹配', '/agents', '', C.green)),
        },
        {
          t: '解析依赖树：get_db → current_user → handler', n: 'Depends 在调用 handler 前按依赖树解析；同一个请求里默认复用同一个依赖结果。',
          h: lane('依赖树', N('db', 'get_db()', 'yield session', 'run', C.blue) + arrow() + N('user', 'current_user()', '查库 / 解 token', '', C.purple) + arrow() + N('h', 'handler', 'AgentIn + service', '', C.green)) +
            note('get_db 是 yield 依赖：请求结束（无论成功失败）才执行 yield 之后的清理。'),
        },
        {
          t: '进入 handler：校验 → 业务 → 输出模型', n: 'AgentIn 在进 handler 前完成校验；handler 返回对象，response_model 再按 AgentOut 过滤字段。',
          h: row(N('in', 'AgentIn', 'Pydantic 校验', 'done', C.green) + arrow() + N('svc', 'service', '业务逻辑 / 数据库', 'run', C.blue) + arrow() + N('out', 'AgentOut', 'response_model 过滤', 'done', C.green)) + note('敏感字段只进不出：输出模型里没有的字段不会被返回。'),
        },
        {
          t: '校验失败：handler 根本不会执行', n: '请求体不合法时，FastAPI 在进入 handler 前抛 RequestValidationError，返回 422 和 loc / type 列表。',
          ask: {
            q: '请求体字段缺失时，handler 会执行吗？',
            opts: ['会，handler 里再判断', '不会，进 handler 前就返回 422', '会执行一半再抛异常'],
            ans: 1,
            why: 'Pydantic 在依赖解析阶段校验请求体；失败直接走 RequestValidationError 处理器，handler 不执行。',
          },
          h: row(N('bad', 'AgentIn', '缺 name → ValidationError', 'err', C.red) + arrow('✗') + N('h2', 'handler', '未执行', 'dim', C.gray)) + row(N('e422', '422', 'loc / type / msg', 'err', C.red)) + note('业务异常用自定义异常 + exception_handler；500 由最外层兜底。'),
        },
        {
          t: '响应返回：中间件加头，yield 依赖清理', n: '响应从内层往外走；最外层中间件最后处理。请求结束析构依赖，关闭 session。',
          h: row(N('out2', '200 / 422', '响应体', 'done', C.green) + arrow('←') + N('m2b', '日志中间件', '记录耗时 / 状态码', '', C.yellow) + arrow('←') + N('m1b', 'CORS 中间件', '加响应头', '', C.purple)) +
            lane('请求结束', N('clean', 'get_db 的 finally', '关闭 session', 'done', C.green)) + note('未处理异常不会走完所有自定义中间件的响应阶段，所以 500 的响应头要单独验证。'),
        },
      ],
      recap: {
        q: '按顺序说出一次 FastAPI 请求经过的 5 个环节。',
        a: '请求进入 → 中间件洋葱（外到内）→ 依赖树解析（Depends，yield 依赖建立资源）→ 请求体校验（失败直接 422，不进 handler）→ handler / service / response_model → 响应从内到外经过中间件 → 请求结束执行 yield 之后的清理。',
      },
    },

    // 6. JWT：签发、携带、校验、黑名单、token_version
    {
      id: 'jwt', day: 43, week: 7, tag: '鉴权', color: C.pink, mins: 2,
      title: 'JWT：签名防篡改，但 payload 谁都能看',
      intro: 'JWT 不是加密令牌；它只保证"内容没被改过"，不保证"内容看不见"。',
      steps: [
        {
          t: '登录成功，签发三段式 token', n: 'header.payload.signature 都是 base64url；signature = HMAC(secret, header + "." + payload)。',
          h: row(N('login', '登录成功', '校验密码', 'run', C.blue) + arrow() + N('h', 'header', '{"alg":"HS256"}', '', C.purple) + N('p', 'payload', 'sub / exp / jti / ver', '', C.yellow) + N('s', 'signature', 'HMAC 签名', '', C.green)) + note('payload 只是 base64url 编码，不是加密；拿到 token 的人可以直接解开看。'),
        },
        {
          t: '客户端保存，每次请求带上', n: '浏览器 / 客户端把 token 放在 Authorization: Bearer 头里；服务端不需要存 session。',
          h: row(N('c', '客户端', 'localStorage / 内存', 'run', C.blue) + arrow('Bearer') + N('api', '服务端', '每次请求校验', '', C.green)) + code([
            'Authorization: Bearer header.payload.signature',
            '',
            'header.payload.signature',
          ], { 0: 'hl' }),
        },
        {
          t: '服务端校验：拆三段、重算签名、查 exp', n: '签名对不上 → 401；过期 → 401；payload 里的内容不能直接信任，必须先验签。',
          ask: {
            q: 'JWT 的 payload 是加密的吗？',
            opts: ['是，没密钥看不到内容', '不是，base64url 解码就能看', '只有 payload 加密，header 不加密'],
            ans: 1,
            why: 'JWT 只做签名防篡改，不做加密；敏感信息不要放进 payload，或者改用加密的 JWE。',
          },
          h: row(N('tok', 'token', 'header.payload.signature', 'run', C.pink) + arrow() + N('split', '拆三段', 'base64url 解码', '', C.blue) + arrow() + N('verify', '重算签名', '对不上 → 401', '', C.green) + arrow() + N('exp', '检查 exp', '过期 → 401', '', C.yellow)),
        },
        {
          t: '退出登录：jti 进 Redis 黑名单', n: 'JWT 本身无法撤销；把 jti 写进 Redis，TTL 设为剩余有效期，校验时多查一次黑名单。',
          h: row(N('logout', '退出登录', 'jti = abc123', 'run', C.red) + arrow() + N('redis', 'Redis 黑名单', 'abc123，TTL=剩余时间', '', C.purple)) + row(N('req', '下一次请求', '先查黑名单', '', C.blue) + arrow() + N('ok', '不在名单', '继续校验签名', 'done', C.green) + arrow() + N('no', '在名单', '401', 'err', C.red)),
        },
        {
          t: '改密码：把 token_version 加 1，让旧 token 全失效', n: 'payload 里带 ver=1；改密码后数据库里的版本变 2，所有 ver=1 的 token 一律拒绝。',
          h: row(N('v1', '旧 token', 'ver=1', '', C.gray) + arrow() + N('dbv', '用户表', 'token_version 1 → 2', 'run', C.yellow)) + row(N('check', '校验 ver', '1 ≠ 2 → 401', 'err', C.red) + N('new', '重新登录', '签发 ver=2', 'done', C.green)) + note('access token 短过期 + refresh token 轮换，才是完整的撤销方案。'),
        },
      ],
      recap: {
        q: 'JWT 能防篡改还是能防偷看？签出去之后怎么让它失效？',
        a: 'JWT 用签名防篡改，但 payload 只是 base64url，能直接被读取，不防偷看。签发后无法直接撤销：用短过期 access + 可轮换 refresh，退出时把 jti 写进 Redis 黑名单（TTL=剩余有效期），改密码时把 token_version 加 1，让旧 token 全部失效。',
      },
    },

    // 7. Tool Calling：模型只生成调用意图，应用负责执行和回传
    {
      id: 'tool-calling', day: 65, week: 10, tag: 'LLM', color: C.purple, mins: 2,
      title: 'Tool Calling：模型没有执行工具，它只写了张"调用单"',
      intro: '模型输出 tool_calls（工具名 + JSON 参数），真正执行工具的是你的应用代码。',
      steps: [
        {
          t: '请求带上工具清单', n: 'messages 里有用户问题，tools 里是工具 schema；模型只能从清单里选，不能凭空调用。',
          h: stack(N('sys', 'system', '你是天气助手', '', C.gray), N('usr', 'user', '北京今天多少度？', 'run', C.blue), N('tools', 'tools', '[get_weather(city)]', '', C.yellow)) + arrow() + N('model', '模型', '看上下文 + 工具清单', 'run', C.purple),
        },
        {
          t: '模型返回 tool_calls，不是最终回答', n: 'finish_reason=tool_calls；模型给出 id、工具名、JSON 参数，然后停下来等应用执行。',
          h: row(N('model2', '模型', '生成调用意图', 'run', C.purple) + arrow() + N('call', 'tool_calls', 'id=call_1 · get_weather · {"city":"北京"}', 'done', C.yellow)) + note('模型没有网络、没有数据库，也没有执行 get_weather；它只产出结构化参数。'),
        },
        {
          t: '应用校验参数并执行工具', n: '用 Pydantic / JSON Schema 校验参数；执行结果以字符串或 JSON 返回，不直接拼进 system prompt。',
          ask: {
            q: 'get_weather("北京") 是谁执行的？',
            opts: ['模型自己执行的', '应用代码执行的', '浏览器自动执行的'],
            ans: 1,
            why: '模型只负责生成工具名和参数；应用校验后执行真实函数，再把结果作为 tool 消息回传。',
          },
          h: row(N('app', '应用代码', '校验参数', 'run', C.blue) + arrow() + N('tool', 'get_weather', '真实函数 / HTTP', '', C.green) + arrow() + N('res', '结果', '{"temp": 3}', 'done', C.yellow)),
        },
        {
          t: '把 assistant(tool_calls) 和 tool 结果带回去', n: '第二次请求必须同时带上模型上次的 tool_calls 和 tool_call_id 对应的结果，否则模型对不上。',
          h: stack(N('a1', 'user', '北京今天多少度？', '', C.gray), N('a2', 'assistant', 'tool_calls: call_1', '', C.purple), N('a3', 'tool', 'tool_call_id=call_1 · {"temp":3}', 'run', C.yellow)) + arrow() + N('model3', '模型', '第二次调用', 'run', C.purple),
        },
        {
          t: '模型生成最终回答；需要就再循环', n: '模型看到工具结果后回答"北京 3℃"；如果又返回 tool_calls，就继续执行，但要设最大轮数。',
          h: row(N('final', 'assistant', '北京现在 3℃，记得穿外套', 'done', C.green)) + row(N('again', '又返回 tool_calls？', '是 → 再执行一轮', '', C.yellow) + arrow() + N('limit', 'max_rounds=5', '超过就报错 / 转人工', 'err', C.red)),
        },
      ],
      recap: {
        q: '完整说出 Tool Calling 的 4 个步骤，以及第二次请求必须带回什么。',
        a: '① 请求带 messages + tools schema；② 模型返回 tool_calls（id、name、arguments），finish_reason=tool_calls；③ 应用校验参数、执行真实工具、拿到结果；④ 把 assistant(tool_calls) 和 tool(tool_call_id, result) 追加进 messages，再调模型生成最终回答。第二次请求必须带回 tool_call_id 对应的结果，否则模型对不上。',
      },
    },

    // 8. Agent Loop：ReAct 循环、观察回填、停止条件
    {
      id: 'agent-loop', day: 115, week: 17, tag: 'Agent', color: C.blue, mins: 3,
      title: 'Agent Loop：想一步、做一步、看结果，再决定下一步',
      intro: 'Agent 不是一次模型调用，而是一个带工具和停止条件的循环；每一轮都要把观察结果写回上下文。',
      steps: [
        {
          t: '起点：目标 + 状态 + 预算', n: 'state 里放 messages、step、预算；预算包括步数、token / 费用和超时。',
          h: row(N('goal', '目标', '修复登录 bug', 'run', C.blue) + arrow() + N('state', 'state', 'messages · step=0 · budget=20', '', C.purple)) + note('没有预算的 Agent，就是一个可能永远转下去的 while True。'),
        },
        {
          t: '第 1 轮：先搜代码', n: '模型输出 thought + action；应用执行 search_code("login")，把结果作为 observation 回填。',
          h: row(N('think1', 'thought', '先找登录相关代码', 'run', C.purple) + arrow() + N('act1', 'action', 'search_code("login")', '', C.yellow) + arrow() + N('obs1', 'observation', '3 个文件命中', 'done', C.green)) + note('step 从 0 → 1；tool 结果进入 messages，下一轮模型能看到。'),
        },
        {
          t: '第 2 轮：读关键文件', n: '模型基于 observation 决定读 auth.py；读到的代码片段再回填。',
          h: row(N('think2', 'thought', '看 auth.py 的校验逻辑', 'run', C.purple) + arrow() + N('act2', 'action', 'read_file("auth.py")', '', C.yellow) + arrow() + N('obs2', 'observation', 'token 校验在第 42 行', 'done', C.green)) + note('step=2。每一步的输入输出都要可追踪，后面才能回放和排查。'),
        },
        {
          t: '第 3 轮：改代码、跑测试，失败', n: '测试失败不是结束：把 stderr / 失败用例放进 observation，让模型决定下一步。',
          ask: {
            q: '测试失败了，Agent 下一步最合理的做法是？',
            opts: ['直接返回"修好了"', '把失败输出放进上下文，再决策下一步', '从第 1 步重新开始'],
            ans: 1,
            why: '失败输出是最重要的观察信息；回填后模型才能定位问题。直接谎报或重头开始都会浪费预算。',
          },
          h: row(N('think3', 'thought', '改 token 过期判断', 'run', C.purple) + arrow() + N('act3', 'action', 'edit_file + pytest', '', C.yellow) + arrow() + N('obs3', 'observation', '1 failed: test_expired', 'err', C.red)) + note('step=3。失败也是 observation，不是异常退出。'),
        },
        {
          t: '第 4 轮：根据失败原因再修，测试通过', n: '模型看到具体失败用例，改边界条件；测试通过后生成最终回答并退出循环。',
          h: row(N('think4', 'thought', '边界少判了 <=', 'run', C.purple) + arrow() + N('act4', 'action', 'edit_file + pytest', '', C.yellow) + arrow() + N('obs4', 'observation', '3 passed', 'done', C.green)) + row(N('final', 'final answer', '已修复：过期边界改为 <=', 'done', C.green)),
        },
        {
          t: '什么时候必须停', n: '四类停止条件：步数上限、token / 费用预算、重复调用指纹、无进展检测；触发后进入可恢复状态，不是直接丢掉。',
          h: row(N('s1', 'max_steps', '20', '', C.red) + N('s2', '预算', 'token / 费用 / 超时', '', C.yellow) + N('s3', '重复指纹', '同工具同参数', '', C.purple) + N('s4', '无进展', '连续几轮 observation 没变化', '', C.blue)) + note('停下时保存 state 和 checkpoint，标成 stopped / needs_review；上限按评测集步数 P95 × 1.5 配。'),
        },
      ],
      recap: {
        q: '用 3 句话讲清 Agent Loop 的循环体，以及至少 3 个停止条件。',
        a: '循环体是：模型基于 messages 产出 thought / action → 应用执行工具 → 把 observation 回填 messages → 进入下一轮。每一轮都要记 step 和 trace。停止条件至少包括 max_steps、token / 费用预算、重复调用指纹、无进展检测；触发后保存状态并可恢复，而不是直接丢弃。',
      },
    },

    // 9. Checkpoint：检查点、崩溃窗口、租约、幂等键
    {
      id: 'checkpoint', day: 185, week: 27, tag: 'Agent 工程化', color: C.red, mins: 3,
      title: '断点续跑：副作用已经发生，检查点还没写怎么办',
      intro: '检查点保证"从哪继续"，幂等键保证"做过的不再做"；两者一起才能做到不丢不重。',
      steps: [
        {
          t: '每完成一步就写检查点', n: 'run-42 的 step 1～3 已完成，检查点记到 3；崩溃后可以从这里接着跑。',
          h: lane('Worker A', N('wa', 'run-42', '正在执行', 'run', C.blue)) +
            lane('检查点', N('ck3', 'ckpt = 3', 'step 1～3 已持久化', 'done', C.green)) +
            lane('副作用账本', note('空')),
        },
        {
          t: '最危险的窗口：扣款成功，检查点没写', n: 'step 4 先写意图记录，再调用扣款；扣款成功后 Worker 崩溃，检查点还停在 3。',
          h: lane('Worker A', N('crash', 'run-42', '扣款后崩溃 ✗', 'err', C.red)) +
            lane('检查点', N('ck3b', 'ckpt = 3', 'step 4 还没写', '', C.yellow)) +
            lane('副作用账本', N('intent', '意图记录', 'run-42:4:charge 已写', '', C.yellow) + N('charge', '扣款', '¥99 已发生', 'err', C.red)),
        },
        {
          t: '租约到期，Worker B 接管', n: 'B 拿到更大的 fencing token 防止旧 Worker 假死写状态；先读检查点，知道 1～3 已完成。',
          ask: {
            q: '检查点停在 3，Worker B 应该从第几步开始？',
            opts: ['从第 1 步全部重跑', '从检查点后开始，重放第 4 步', '直接从第 5 步开始'],
            ans: 1,
            why: '检查点 3 表示 1～3 已持久化；第 4 步可能已经执行过，必须重放，但要靠幂等键避免重复副作用。',
          },
          h: lane('Worker B', N('wb', 'run-42', 'fencing=2 · 接管', 'run', C.purple)) +
            lane('检查点', N('ck3c', 'ckpt = 3', '从第 4 步重放', '', C.yellow)) +
            lane('副作用账本', N('intent2', '意图记录', 'run-42:4:charge', '', C.yellow)),
        },
        {
          t: '重放第 4 步：先查幂等账本', n: '用 run_id + step + 工具名算出同一个幂等键；查到意图后先查询外部系统，确认扣款已发生就跳过。',
          h: lane('Worker B', N('replay', '重放 step 4', '先算幂等键', 'run', C.purple)) +
            lane('副作用账本', N('key', 'key=run-42:4:charge', '查到意图记录', '', C.yellow) + N('found', '外部查询', '扣款已存在 → 跳过', 'done', C.green)) +
            note('外部系统不支持幂等键时，就写意图记录 + 恢复时先查询；高危且查不到就转人工。'),
        },
        {
          t: '继续第 5 步，最终只扣一次', n: '写回 step 4 的结果和检查点，继续 step 5；语义是至少一次执行 + 幂等，效果等价于只执行一次。',
          h: lane('检查点', N('ck5', 'ckpt = 5', '全部持久化', 'done', C.green)) +
            lane('副作用账本', N('once', '扣款', '只发生 1 次', 'done', C.green)) +
            row(N('sem', 'at-least-once', '可能重放', '', C.yellow) + arrow('+') + N('idem', '幂等键', '重复无副作用', '', C.blue) + arrow('=') + N('eff', 'effectively-once', '效果只执行一次', 'done', C.green)),
        },
      ],
      recap: {
        q: '检查点和幂等键各自解决什么问题？崩溃窗口怎么处理？',
        a: '检查点解决"从哪继续"：每步完成后持久化，恢复时从最后一个检查点重放。幂等键解决"做过的不再做"：用 run_id + step + 工具名生成确定键，重复执行无副作用。最危险的窗口是副作用已发生、检查点未写；恢复时重放该步，先查幂等账本 / 外部系统，确认已发生就跳过。',
      },
    },

    // 10. RAG：文档到引用，租户硬过滤、混合检索、重排、拒答
    {
      id: 'rag', day: 89, week: 13, tag: 'RAG', color: C.green, mins: 3,
      title: 'RAG 一条答案的旅程：从文档到引用',
      intro: 'RAG 不是"把文档全塞进去"；它是一条有过滤、召回、重排和引用的流水线。',
      steps: [
        {
          t: '文档 → 解析 → 切片', n: '每个切片带 metadata：tenant、source、version、父块 id；这些字段决定后面能不能过滤和溯源。',
          h: row(N('doc', '文档', 'PDF / Word / MD', 'run', C.blue) + arrow() + N('parse', '解析', '正文 + 标题层级', '', C.purple) + arrow() + N('chunk', '切片', '子块 + 父块 + metadata', 'done', C.yellow)) + note('切片不是越短越好：父子块兼顾检索精度和上下文完整。'),
        },
        {
          t: '建两套索引：向量 + 关键词', n: 'embedding 写入 pgvector（HNSW）；同时建 BM25 / 全文索引，后面做混合召回。',
          h: lane('向量索引', N('emb', 'embedding', 'chunk → 向量', 'run', C.purple) + arrow() + N('hnsw', 'pgvector HNSW', '按相似度召回', 'done', C.green)) +
            lane('关键词索引', N('bm25', 'BM25 / 全文', '按词命中召回', 'run', C.yellow) + arrow() + N('idx', '倒排索引', '精确词也能中', 'done', C.green)),
        },
        {
          t: '查询：先硬过滤，再双路召回', n: 'tenant / version 过滤必须发生在算相似度之前；然后查询改写，向量和 BM25 各召回 top-k。',
          ask: {
            q: '跨租户的文档应该在哪一步被挡住？',
            opts: ['检索前按 tenant 做硬过滤', '生成后检查引用来源', '靠 prompt 提醒模型别看'],
            ans: 0,
            why: '相似度检索会跨租户召回；prompt 不是安全边界。必须在检索前按 tenant 硬过滤，跨租户召回按安全事故处理。',
          },
          h: lane('查询', N('q', '用户问题', '北京出差报销标准？', 'run', C.blue) + arrow() + N('filter', '硬过滤', 'tenant=acme · version=current', 'done', C.red) + arrow() + N('rewrite', '查询改写', '补全同义词', '', C.yellow)) +
            row(N('v', '向量召回', 'top 20', '', C.purple) + N('b', 'BM25 召回', 'top 20', '', C.yellow)),
        },
        {
          t: '融合 → 重排 → 拼上下文', n: 'RRF 只看名次，把两路结果融合；再用 rerank 把最相关的排前面，只取 top-n 进上下文。',
          h: row(N('rrf', 'RRF 融合', 'score = Σ 1/(60+名次)', 'run', C.blue) + arrow() + N('rerank', 'Rerank', '交叉编码器', '', C.purple) + arrow() + N('topn', 'top 3', '带 citation id', 'done', C.green)) + note('上下文里每段都带来源编号，方便模型引用和前端跳转。'),
        },
        {
          t: '生成答案 + 引用；没证据就拒答', n: '答案里的 [1][2] 对应检索片段；检索为空或分数太低时明确说"资料里没有"，不要硬编。',
          h: row(N('ans', '答案', '报销上限 500 元/晚 [1]', 'done', C.green) + arrow() + N('cite', '引用', '[1] 差旅制度 v3 · 第 2 节', '', C.yellow)) + row(N('empty', '没有召回', '拒答 + 提示换个问法', 'err', C.red)) + note('评测时分开看检索指标（Recall@k / MRR）和生成指标（忠实度 / 相关性）。'),
        },
      ],
      recap: {
        q: '按顺序说出 RAG 的 5 个环节，以及多租户过滤必须放在哪一步。',
        a: '文档解析 → 切片（带 tenant / source / version metadata）→ 向量 + BM25 双索引 → 查询改写 + 租户硬过滤 + 双路召回 → RRF 融合 + rerank + top-n → 生成答案并带引用，没证据就拒答。租户过滤必须在算相似度之前，不能靠生成后的检查或 prompt。',
      },
    },
  ];
})();
