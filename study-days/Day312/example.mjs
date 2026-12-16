// 成果数据化检查：找出简历里"没有数字"的成果描述，并按动词提示该补哪类指标
// 同时把 X% / Y 毫秒这类占位符挑出来，提醒投递前换成真实数据
// 注意：第 2 行的 3.2 秒 / 1.1 秒只是演示格式的示例数字，不是你的数据
const lines = [
  '负责 AI 知识库前端开发，优化了页面性能',
  '首屏 LCP 从 3.2 秒降到 1.1 秒（Lighthouse 移动端，5 次中位数）',
  '搭建组件库，提升团队开发效率',
  '流式渲染改为 rAF 合并更新，长会话 INP 从 X 毫秒降到 Y 毫秒',
  '设计混合检索方案，问答准确率显著提高',
  '接入前端监控，线上 JS 错误率下降 Z%',
]

// 动词 → 应该补的指标类型（性能看耗时，效率看人天，质量看错误率，效果看准确率 / 转化率）
const HINTS = [
  [/优化|性能|加载|渲染/, '耗时类：LCP / INP / P99，写清测量条件'],
  [/效率|组件库|工具|脚手架/, '效率类：接入项目数、使用人数、节省人天'],
  [/准确|检索|推荐|命中/, '效果类：准确率 / 命中率，写清评估集规模'],
  [/监控|错误|稳定|故障/, '质量类：错误率、告警到定位时长'],
]
const PLACEHOLDER = /[XYZ]\s*(%|毫秒|秒|倍|人天)/
const HAS_NUMBER = /\d/

lines.forEach((line, i) => {
  const no = i + 1
  if (PLACEHOLDER.test(line)) return console.log(`${no}. 占位符未替换 → 换成你压测 / 埋点得到的真实数字`)
  if (HAS_NUMBER.test(line)) return console.log(`${no}. 有数据 ✓`)
  const hint = HINTS.find(([re]) => re.test(line))
  console.log(`${no}. 没有数字 → 补${hint ? hint[1] : '规模或结果：多少用户 / 多少数据 / 前后对比'}`)
})

// 汇总：有真实数字的成果占比，大厂简历建议 70% 以上
const real = lines.filter(l => HAS_NUMBER.test(l) && !PLACEHOLDER.test(l)).length
console.log(`真实数据覆盖：${real}/${lines.length}`)
