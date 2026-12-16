// 作品集 README 体检：面试官打开仓库 30 秒内要看到什么？顺便扫一遍有没有泄露密钥
// 演示用的假密钥在运行时拼出来，源码里不出现完整的密钥格式
const readme = `# AI 知识库问答平台
在线 Demo：https://demo.example.com （测试账号见下方）
![对话页截图](docs/chat.png)
## 架构
![架构图](docs/arch.png)
## 快速开始
docker compose up -d
## 技术难点
1. 流式输出分包解析 2. 混合检索 + 重排 3. 多租户 Token 配额
## 配置
LLM_API_KEY=${'sk-' + 'demo'.repeat(5)}
`

// 必备区块：[名称, 检查规则, 为什么需要]
const SECTIONS = [
  ['在线 Demo', /demo|在线体验/i, '面试官不会本地跑你的项目'],
  ['截图 / 动图', /!\[.*\]\(.*\.(png|gif|jpg)\)/, '没有 Demo 时，截图是第一印象'],
  ['架构图', /架构/, '一张图说明前端、BFF、Java 服务、数据库的关系'],
  ['快速开始', /快速开始|quick start/i, '一条命令能跑起来，说明工程化合格'],
  ['技术难点', /难点|亮点/, '和简历上的亮点对应，面试会照着问'],
  ['性能 / 评估数据', /压测|评估|QPS|P99|LCP|命中率/i, '有数据才可信'],
  ['License', /license|许可/i, '开源仓库的基本规范'],
]
// 常见密钥格式：OpenAI 风格 sk-、AWS AK、私钥头、明文 password
const SECRETS = [/sk-[A-Za-z0-9]{16,}/, /AKIA[0-9A-Z]{16}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /password\s*[:=]\s*\S+/i]

let ok = 0
for (const [name, re, why] of SECTIONS) {
  const has = re.test(readme)
  if (has) ok++
  console.log(`${has ? '✓' : '✗'} ${name}${has ? '' : '：' + why}`)
}
console.log(`完整度 ${ok}/${SECTIONS.length}`)

const leaks = SECRETS.filter(re => re.test(readme))
if (leaks.length) {
  // 只提示数量和处理办法，不打印密钥本身，避免在终端 / CI 日志里二次泄露
  console.log(`⚠ 发现 ${leaks.length} 处疑似密钥：立刻作废重发，并用 git filter-repo 清理历史`)
  console.log('README 里改成占位：LLM_API_KEY=<在 .env 里配置>')
}
