// 执行过程可视化的"大脑"：纯函数 reducer 把事件折叠成页面状态 + 按帧批量更新 + 虚拟滚动窗口
// 这三个函数原样搬进 React：useReducer(reducer)、rAF 批量 dispatch、useVirtualizer 的计算原理

const initial = { lastSeq: 0, status: 'running', order: [], steps: {} };

export function reducer(state, ev) {
  if (ev.seq <= state.lastSeq) return state;                 // 重复 / 补发的旧事件：直接返回原对象
  const next = { ...state, lastSeq: ev.seq };
  const step = state.steps[ev.step_id];
  switch (ev.type) {
    case 'step.started':
      return { ...next, order: [...state.order, ev.step_id],
        steps: { ...state.steps, [ev.step_id]: { name: ev.name, status: 'running', output: '' } } };
    case 'llm.delta':                                         // 只替换变了的那一步，其余步骤引用不变
      return { ...next, steps: { ...state.steps, [ev.step_id]: { ...step, output: step.output + ev.text } } };
    case 'step.finished':
      return { ...next, steps: { ...state.steps, [ev.step_id]: { ...step, status: ev.status } } };
    case 'run.finished':
      return { ...next, status: ev.status };
    default:
      return next;                                            // 不认识的类型：只推进 seq，不崩
  }
}

// 造 1000 个事件：100 个步骤，每步 started + 8 个 delta + finished
const events = [];
for (let s = 1; s <= 100; s++) {
  const id = `s${s}`;
  events.push({ type: 'step.started', step_id: id, name: s % 3 ? '调用工具' : '思考' });
  for (let k = 0; k < 8; k++) events.push({ type: 'llm.delta', step_id: id, text: `${k}` });
  events.push({ type: 'step.finished', step_id: id, status: s === 42 ? 'failed' : 'succeeded' });
}
events.push({ type: 'run.finished', status: 'failed' });
events.forEach((e, i) => { e.seq = i + 1; });

let state = initial;
const before = state;
for (const e of events) state = reducer(state, e);
console.log('事件数', events.length, '步骤数', state.order.length, 'Run 状态', state.status);
console.log('s42', JSON.stringify(state.steps.s42));
console.log('重复事件返回同一个对象:', reducer(state, events[500]) === state, '初始状态未被修改:', before.order.length === 0);

const a = reducer(state, { seq: 2000, type: 'llm.delta', step_id: 's100', text: '!' });
console.log('只改 s100，s1 引用不变（React.memo 可跳过）:', a.steps.s1 === state.steps.s1, a.steps.s100 === state.steps.s100);

// 按帧批量：事件每 2ms 到一个，每 16ms 一帧才 dispatch 一次
const frames = new Set(events.map((_, i) => Math.floor((i * 2) / 16)));
console.log('逐个 setState 渲染次数', events.length, '按帧批量渲染次数', frames.size);

// 虚拟滚动：只渲染可视区 + 上下各 overscan 行
function visibleRange(count, rowHeight, viewport, scrollTop, overscan = 5) {
  const start = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
  const end = Math.min(count - 1, Math.ceil((scrollTop + viewport) / rowHeight) + overscan);
  return { start, end, rendered: end - start + 1, totalHeight: count * rowHeight };
}
console.log('滚到中间', JSON.stringify(visibleRange(1001, 36, 600, 18000)));
console.log('滚到底部', JSON.stringify(visibleRange(1001, 36, 600, 1001 * 36 - 600)));
