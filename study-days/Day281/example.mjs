// 原理模拟：Fiber 三指针链表 + 5ms 时间切片 + Lane 优先级打断（虚拟时钟，输出确定）
const SyncLane = 0b0000001, TransitionLane = 0b1000000; // 位越低优先级越高（和 React 一样）
const COST = { App: 1, Header: 1, Input: 1, List: 1, Item: 2, Footer: 1 }; // 每个组件 render 的虚拟耗时 ms
const FRAME = 5; // Scheduler 默认每个时间片 5ms，用完就让出主线程

// 把嵌套描述变成 child / sibling / return 链表，这样遍历可以随时暂停、随时继续
function build([name, kids = []], ret = null) {
  const fiber = { name, child: null, sibling: null, return: ret };
  let prev = null;
  for (const k of kids) {
    const c = build(k, fiber);
    if (prev) prev.sibling = c; else fiber.child = c;
    prev = c;
  }
  return fiber;
}
// 深度优先的下一个工作单元：先 child，再 sibling，都没有就沿 return 往上找叔叔节点
function next(f) {
  if (f.child) return f.child;
  for (let n = f; n; n = n.return) if (n.sibling) return n.sibling;
  return null;
}
const highestLane = lanes => lanes & -lanes; // 取最低位的 1，就是最高优先级

let now = 0, pendingLanes = 0;
const jobs = new Map(); // lane -> 正在进行的渲染（workInProgress 指针）
const arrivals = [
  { at: 0, lane: TransitionLane, label: 'startTransition: 渲染搜索结果', tree: ['App', [['Header'], ['List', [['Item#1'], ['Item#2'], ['Item#3'], ['Item#4']]], ['Footer']]] },
  { at: 6, lane: SyncLane, label: '用户在输入框打字', tree: ['App', [['Header', [['Input']]]]] },
];
let current = null; // 当前正在渲染的 lane

function receive() {
  while (arrivals.length && arrivals[0].at <= now) {
    const a = arrivals.shift();
    pendingLanes |= a.lane;
    jobs.set(a.lane, { ...a, root: build(a.tree), wip: null, done: 0 });
    console.log(`t=${now}ms 收到更新 lane=${a.lane.toString(2).padStart(7, '0')} ${a.label}`);
  }
}

receive();
while (pendingLanes) {
  const lane = highestLane(pendingLanes);
  const job = jobs.get(lane);
  if (current !== null && current !== lane) {
    const old = jobs.get(current);
    console.log(`  高优先级插队：丢弃 Transition 渲染已完成的 ${old.done} 个 fiber，之后从根重新开始`);
    old.wip = null; old.done = 0;
  }
  current = lane;
  if (!job.wip && job.done === 0) job.wip = job.root;
  const start = now, names = [];
  // SyncLane 不切片，一口气做完；Transition 每 5ms 检查一次 shouldYield
  while (job.wip && (lane === SyncLane || now - start < FRAME)) {
    now += COST[job.wip.name.split('#')[0]];
    names.push(job.wip.name); job.done++;
    job.wip = next(job.wip);
  }
  console.log(`t=${start}~${now}ms render ${lane === SyncLane ? '[Sync]' : '[Transition]'} ${names.join(' ')}`);
  if (job.wip) {
    console.log('  时间片用完，让出主线程（浏览器去处理输入和绘制）');
    now += 1; receive();
    continue;
  }
  console.log(`  commit：同步一次性提交 ${job.done} 个 fiber 的变更，不可打断`);
  pendingLanes &= ~lane; jobs.delete(lane); current = null;
  receive();
}
console.log(`全部完成 t=${now}ms`);
