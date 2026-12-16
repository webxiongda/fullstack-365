// 事件循环连环问的"现场演示"：同步 → 微任务 → 宏任务，以及 await 后面的代码算什么
const log = []

console.log('1 同步：script 开始')

setTimeout(() => {
  console.log('8 宏任务：setTimeout 0')
  // 宏任务里再产生的微任务，会在下一个宏任务之前清空
  Promise.resolve().then(() => console.log('9 微任务：setTimeout 里产生的 then'))
}, 0)

setTimeout(() => console.log('10 宏任务：第二个 setTimeout'), 0)

async function load() {
  console.log('2 同步：async 函数体在 await 之前是同步执行的')
  await null
  // await 之后的代码等价于 .then 回调，进微任务队列
  console.log('4 微任务：await 之后的代码')
}
load()

Promise.resolve().then(() => console.log('5 微任务：Promise.then'))
queueMicrotask(() => console.log('6 微任务：queueMicrotask'))
// Node 特有：.mjs 模块本身跑在微任务里，nextTick 要等当前微任务队列清空后才执行
process.nextTick(() => console.log('7 nextTick：ESM 里排在 Promise 后面（CommonJS 里会最先）'))

console.log('3 同步：script 结束')

// 模拟"时间切片"：把 10 个任务按每片最多 3 个切开，避免一次长任务卡住渲染
const tasks = Array.from({ length: 10 }, (_, i) => i + 1)
let slice = 0
function workLoop() {
  slice++
  const done = tasks.splice(0, 3)
  log.push(`第 ${slice} 片处理 ${done.join(',')}`)
  if (tasks.length) setTimeout(workLoop, 0) // 让出主线程，下一片放到后面的宏任务
  else console.log('11 时间切片完成：' + log.join(' | '))
}
setTimeout(workLoop, 0)
