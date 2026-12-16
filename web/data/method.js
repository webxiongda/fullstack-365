// 学习方法：来自公开研究，以及本站如何落地
window.METHOD = [
  {
    name: '检索练习（自测）',
    finding: 'Dunlosky 等人 2013 年综述评估了 10 种常见学习技巧，"自我测试"和"分散练习"是仅有的两种被评为高效用的方法；重读和划线效用低。',
    src: [['Dunlosky et al. 2013', 'https://gwern.net/doc/psychology/spaced-repetition/2013-dunlosky.pdf']],
    how: '每天先"猜输出"再看答案；算法按做题结果安排重做；复盘日闭卷周测；每天最后 5 分钟闭卷写三句总结。',
  },
  {
    name: '间隔重复',
    finding: '针对遗忘曲线，按递增间隔主动回忆，比集中复习的长期记忆效果更好，多项系统综述得到一致结论。',
    src: [['间隔与检索练习综述', 'https://www.researchgate.net/publication/362093173_The_science_of_effective_learning_with_a_focus_on_spacing_and_retrieval_practice'],
          ['医学生系统综述', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC13657408/']],
    how: '完成一天后，当天的回忆卡进入"复习"队列，按 1 / 3 / 7 / 14 / 30 / 60 天间隔出现；忘了就重置。',
  },
  {
    name: '交错练习',
    finding: '间隔、交错、检索练习、精细加工、双重编码、具体例子是心理学研究中验证较充分的六种策略。',
    src: [['六种循证学习策略', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10368606/']],
    how: '复习队列混合不同天、不同主题的卡片；第 31～36 周的算法日做"混合复习"，不按专题刷。',
  },
  {
    name: '专注 + 发散两种模式（番茄钟）',
    finding: 'Barbara Oakley《Learning How to Learn》：学习需要在高度专注和放松发散之间切换，推荐 25 分钟专注 + 短暂休息。',
    src: [['Oakley 课程摘要', 'https://dejwakh.medium.com/learning-how-to-learn-6c2dec9986da']],
    how: '每天 60 分钟固定结构：回忆 5 → 专注学习 25 → 休息 5 → 动手练 20 → 闭卷总结 5；每周 10～12 小时，忙的时候只保底课程日 + 复盘日。',
  },
  {
    name: '刻意练习',
    finding: '把复杂技能拆成可测量的小任务，并获得即时、具体的反馈。',
    src: [['刻意练习概述', 'https://www.emergentmind.com/topics/deliberate-practice-dp']],
    how: '每天一个 20 分钟内能完成的小任务；把代码交给 AI review，只要问题定位、不要答案。',
  },
  {
    name: '项目驱动',
    finding: '计算机教育研究中，项目式学习有助于保持编程知识，并把技能迁移到真实项目。',
    src: [['沉浸式项目学习研究', 'https://scholarworks.waldenu.edu/cgi/viewcontent.cgi?article=1751&context=jerap']],
    how: '每周一个项目日，52 个里程碑围绕三场战役：140 万用户多端与 Java 业务治理、YokeAgent 生产级 AI 应用、大厂面试与作品包装。每个里程碑都有交付物和验收标准，做完就更新项目页和简历。',
  },
  {
    name: '分段动画 + 先猜后看',
    finding: 'Mayer 的多媒体学习研究建议把连续动画切成学习者可控的小段（分段原则）；Richland 等人的"预测试"实验发现，先猜再学即使猜错，也比直接学记得更牢。',
    src: [['Mayer《Multimedia Learning》', 'https://doi.org/10.1017/CBO9780511811678'], ['Richland et al. 2009 预测试效应', 'https://doi.org/10.1037/a0016496']],
    how: '机制动画按 4～6 步拆开，默认手动下一步；关键步骤先让你猜"下一步会发生什么"，猜错自动进复习卡；看完用一句话复述，再进复习卡按 1 / 3 / 7 天复习。',
  },
  {
    name: '把 AI 当教练，不当答案机',
    finding: 'Bastani 等人在高中数学课的实验中，不受限地使用 GPT-4 练习后，撤掉 AI 时成绩比从未使用的学生低 17%；加了"只给提示"限制的 GPT Tutor 基本消除了这种负面影响。',
    src: [['Bastani et al.（PNAS 2025）', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12232635/']],
    how: '站内 AI 教练、算法提示、Code Review 的提示词都要求 AI 提问、分级给提示，不直接给答案；先自己写，再让 AI 看。',
  },
  {
    name: '费曼输出',
    finding: '用自己的话向别人讲清楚一个概念，能暴露理解上的漏洞（属于"自我解释"类策略）。',
    src: [['Dunlosky et al. 2013（自我解释）', 'https://gwern.net/doc/psychology/spaced-repetition/2013-dunlosky.pdf']],
    how: '每个复盘日做一轮 AI 模拟面试：一次一题、连环追问，结束后打分，薄弱点一键进复习卡。',
  },
];
