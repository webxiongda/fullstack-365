// 原理模拟：Hooks 是挂在 fiber.memoizedState 上的单向链表，按调用顺序一一对应
let fiber = null, cursor = null, isMount = true;
const effects = [], timers = [];

function nextHook(kind) {
  if (isMount) { // 首次渲染：新建节点，接到链表尾部
    const hook = { kind, memoizedState: undefined, queue: [], next: null };
    if (cursor) cursor.next = hook; else fiber.memoizedState = hook;
    return (cursor = hook);
  }
  cursor = cursor ? cursor.next : fiber.memoizedState; // 更新：只按顺序往后走，不看名字
  return cursor;
}
function useState(init) {
  const hook = nextHook('state');
  if (isMount) hook.memoizedState = init;
  for (const action of hook.queue) // 批处理：一次渲染里把排队的更新按顺序算完
    hook.memoizedState = typeof action === 'function' ? action(hook.memoizedState) : action;
  hook.queue = [];
  return [hook.memoizedState, action => hook.queue.push(action)];
}
function useRef(init) {
  const hook = nextHook('ref');
  if (isMount) hook.memoizedState = { current: init };
  return hook.memoizedState;
}
function useEffect(create, deps) {
  const hook = nextHook('effect');
  const prev = hook.memoizedState;
  const changed = !prev || deps.some((d, i) => !Object.is(d, prev[i])); // 依赖用 Object.is 浅比较
  if (changed) effects.push(create);
  hook.memoizedState = deps;
}
function render(f, Comp, props) {
  fiber = f; cursor = null; isMount = !f.memoizedState;
  const out = Comp(props);
  effects.splice(0).forEach(fn => fn()); // commit 之后才执行 effect
  return out;
}
const chain = f => { const k = []; for (let h = f.memoizedState; h; h = h.next) k.push(h.kind); return k.join(' -> '); };

function Counter() {
  const [count, setCount] = useState(0);
  const latest = useRef(count);
  latest.current = count;
  useEffect(() => { // 依赖写成 []：只在挂载时注册一次，闭包永远记住第一次渲染的 count
    timers.push(() => console.log(`定时器回调：闭包里 count=${count}，ref.current=${latest.current}`));
  }, []);
  return { count, setCount };
}

const counter = { memoizedState: null };
let ui = render(counter, Counter);
console.log('挂载后 hook 链表:', chain(counter));
for (let i = 0; i < 3; i++) ui.setCount(ui.count + 1); // 三次都基于同一个快照 count=0
ui = render(counter, Counter);
console.log('setCount(count + 1) 调 3 次 ->', ui.count);
for (let i = 0; i < 3; i++) ui.setCount(c => c + 1);   // 函数式更新：基于队列里上一次的结果
ui = render(counter, Counter);
console.log('setCount(c => c + 1) 调 3 次 ->', ui.count);
timers.forEach(t => t());

function Bad({ show }) { // 反例：把 Hook 写在 if 里
  if (show) useState('A');
  const [b] = useState('B');
  return b;
}
const bad = { memoizedState: null };
console.log('Bad 首次渲染 b =', render(bad, Bad, { show: true }));
console.log('Bad 第二次渲染 b =', render(bad, Bad, { show: false }), '（顺序错位，读到了第 1 个 Hook 的值）');
