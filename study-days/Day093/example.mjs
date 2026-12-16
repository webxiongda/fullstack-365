// 模型每一步都会给词表里每个 token 打一个分（logit），再用 softmax 变成概率去抽样
// 这里演示：温度 temperature 如何改变分布形状，top_p 如何裁掉长尾
const vocab = ['Java', 'Go', 'Python', 'Rust', '香蕉']
const logits = [4.0, 3.0, 2.5, 1.5, -1.0]   // 题目："后端最常用的语言是___"

function softmax(xs, t) {
  const scaled = xs.map(x => x / t)
  const max = Math.max(...scaled)             // 减去最大值防止 exp 溢出（数值稳定写法）
  const exps = scaled.map(x => Math.exp(x - max))
  const sum = exps.reduce((a, b) => a + b, 0)
  return exps.map(e => e / sum)
}

const show = ps => vocab.map((w, i) => `${w}:${(ps[i] * 100).toFixed(1)}%`).join('  ')

for (const t of [0.2, 1.0, 2.0]) console.log(`T=${t.toFixed(1)}  ${show(softmax(logits, t))}`)

// top_p（核采样）：按概率从高到低累加，凑够 p 就停，只在这些候选里抽
function topP(ps, p) {
  const order = ps.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0])
  const keep = []
  let acc = 0
  for (const [v, i] of order) { keep.push(i); acc += v; if (acc >= p) break }
  const sum = keep.reduce((s, i) => s + ps[i], 0)
  return keep.map(i => `${vocab[i]}:${(ps[i] / sum * 100).toFixed(1)}%`).join('  ')
}
const p1 = softmax(logits, 1.0)
console.log('top_p=0.9 候选  ' + topP(p1, 0.9))
console.log('top_p=0.5 候选  ' + topP(p1, 0.5))

// 用固定"随机数"序列模拟抽样，看温度高低对"抽到离谱答案"的影响
function sample(ps, r) { let acc = 0; for (let i = 0; i < ps.length; i++) { acc += ps[i]; if (r < acc) return vocab[i] } return vocab.at(-1) }
const rs = [0.05, 0.35, 0.62, 0.81, 0.93, 0.995]
for (const t of [0.2, 2.0]) console.log(`T=${t.toFixed(1)} 抽 6 次  ${rs.map(r => sample(softmax(logits, t), r)).join(' ')}`)
console.log('T→0 等价于贪心解码：永远选 ' + vocab[logits.indexOf(Math.max(...logits))])
