// 1) 迷你 BPE：从字符开始，反复把"出现最多的相邻一对"合并成新 token
// 2) 上下文窗口：按 token 预算裁剪对话历史，保留 system 和最近的消息
const corpus = ['low', 'lower', 'lowest', 'newest', 'widest', 'low']

function trainBpe(words, merges) {
  let seqs = words.map(w => [...w])
  const rules = []
  for (let k = 0; k < merges; k++) {
    const count = new Map()
    for (const s of seqs) for (let i = 0; i < s.length - 1; i++) {
      const pair = s[i] + ' ' + s[i + 1]
      count.set(pair, (count.get(pair) ?? 0) + 1)
    }
    // 次数最多的一对；并列时按字典序，保证结果确定
    const [best] = [...count].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]
    rules.push(best)
    const [x, y] = best.split(' ')
    seqs = seqs.map(s => {
      const out = []
      for (let i = 0; i < s.length; i++) {
        if (s[i] === x && s[i + 1] === y) { out.push(x + y); i++ } else out.push(s[i])
      }
      return out
    })
  }
  return { rules, seqs }
}

const { rules, seqs } = trainBpe(corpus, 4)
console.log('合并规则:', rules.join(' | '))
corpus.forEach((w, i) => console.log(`${w.padEnd(7)} → [${seqs[i].join(', ')}]  ${seqs[i].length} 个 token`))

// 粗略估算：英文约 4 个字符 1 个 token，中文约 1 个字 1～2 个 token（这里按 1.5 算）
const estimate = text => {
  const zh = (text.match(/[\u4e00-\u9fff]/g) ?? []).length
  return Math.ceil(zh * 1.5 + (text.length - zh) / 4)
}

function fitWindow(messages, budget) {
  const [system, ...rest] = messages
  let used = estimate(system.content)
  const kept = []
  for (let i = rest.length - 1; i >= 0; i--) {           // 从最新的往回装
    const t = estimate(rest[i].content)
    if (used + t > budget) break
    used += t
    kept.unshift(rest[i])
  }
  return { kept: [system, ...kept], used, dropped: rest.length - kept.length }
}

const history = [
  { role: 'system', content: '你是 Java 面试官' },
  { role: 'user', content: '什么是 JVM？' },
  { role: 'assistant', content: 'JVM 是执行字节码的虚拟机，负责类加载、内存管理和垃圾回收。' },
  { role: 'user', content: 'Redis 为什么快？' },
  { role: 'assistant', content: '纯内存操作、单线程避免锁竞争、IO 多路复用、高效的数据结构。' },
  { role: 'user', content: '那分布式锁怎么做？' },
]
const { kept, used, dropped } = fitWindow(history, 70)
console.log(`预算 70 token：保留 ${kept.length} 条，丢弃最早的 ${dropped} 条，实际占用 ${used}`)
console.log('保留的角色:', kept.map(m => m.role).join(' → '))
