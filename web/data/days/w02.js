// 第 1～14 天（第 1～2 周）：Python 速通（对照 TS）、Python 进阶语法。
// 所有 verified: true 的代码都在 Python 3.12 上实际运行过，output 为真实输出。由 /tmp/w02gen/gen.js 生成。
Object.assign(window.DAYS, {
  1: {
    goal: "装好 uv 和 Python 3.12，建出第一个 Python 项目，说清 uv / .venv / pyproject.toml 分别对应前端的什么",
    why: "YokeAgent 整个后端都跑在 uv 管理的项目里；面试问\"Python 依赖怎么管、虚拟环境是什么\"，答得出 uv 和锁文件就说明你真写过 Python 项目",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>uv</td><td>Rust 写的 Python 包管理器，一个工具干完 pip + venv + pyenv + pipx 的活，约等于 pnpm + nvm 合体</td></tr>
<tr><td>解释器 interpreter</td><td>真正执行 .py 文件的程序（python3.12），相当于 node 可执行文件</td></tr>
<tr><td>虚拟环境 .venv</td><td>项目私有的一份 Python + 依赖目录，相当于 node_modules，但里面还带着解释器</td></tr>
<tr><td>site-packages</td><td>.venv 里真正放第三方包的目录，import 时从这里找</td></tr>
<tr><td>pyproject.toml</td><td>项目配置文件，相当于 package.json，格式是 TOML 不是 JSON</td></tr>
<tr><td>uv.lock</td><td>锁定每个依赖的精确版本，相当于 pnpm-lock.yaml，要提交 Git</td></tr>
<tr><td>PyPI</td><td>Python 官方包仓库，相当于 npm registry</td></tr>
</table>
<p><b>结论</b>：Python 项目的三件套是 <b>uv（工具）+ .venv（依赖装在哪）+ pyproject.toml（依赖写在哪）</b>。前端怎么用 pnpm，这里就怎么用 uv。</p>
<h4>1. 工具对照：uv 一个顶前端好几个</h4>
<table>
<tr><th>要做的事</th><th>前端</th><th>Python（uv）</th></tr>
<tr><td>装运行时版本</td><td><code>nvm install 24</code></td><td><code>uv python install 3.12</code></td></tr>
<tr><td>锁定项目用哪个版本</td><td><code>.nvmrc</code></td><td><code>uv python pin 3.12</code> → 生成 <code>.python-version</code></td></tr>
<tr><td>新建项目</td><td><code>pnpm init</code></td><td><code>uv init --package yoke-agent</code></td></tr>
<tr><td>加依赖</td><td><code>pnpm add httpx</code></td><td><code>uv add httpx</code></td></tr>
<tr><td>加开发依赖</td><td><code>pnpm add -D vitest</code></td><td><code>uv add --dev pytest</code></td></tr>
<tr><td>按锁文件安装</td><td><code>pnpm install --frozen-lockfile</code></td><td><code>uv sync --locked</code></td></tr>
<tr><td>在项目环境里跑命令</td><td><code>pnpm exec vitest</code></td><td><code>uv run pytest</code></td></tr>
<tr><td>临时跑一个工具不安装</td><td><code>npx</code> / <code>pnpm dlx</code></td><td><code>uvx ruff check</code></td></tr>
</table>
<p>注意一个差别：<b>uv（截至 0.13 版）没有 npm scripts 那样的任务表</b>，pyproject.toml 里没有 "scripts": {"dev": ...}。日常直接敲 <code>uv run pytest</code>，命令多了再加 Makefile 或 justfile。</p>
<h4>2. .venv 和 node_modules：像，但有三处关键不同</h4>
<ul>
<li><b>找包的方式不同</b>：Node 从当前文件往上逐级找 node_modules，天然"就近"。Python 没有这个机制，它只看<b>当前运行的是哪个解释器</b>，再去这个解释器的 site-packages 找。所以用错解释器（系统自带的 python3）就会 <code>ModuleNotFoundError</code>，哪怕 .venv 里明明装了。</li>
<li><b>.venv 里带着解释器</b>：<code>.venv/bin/python</code> 是指向 uv 管理的 3.12 的链接，<code>pyvenv.cfg</code> 记录它来自哪。以前要 <code>source .venv/bin/activate</code> 把它放进 PATH；用 uv 就不用激活，<code>uv run</code> 自动用项目的 .venv。</li>
<li><b>同一个包只能装一个版本</b>：node_modules 可以嵌套，A 依赖 lodash@3、B 依赖 lodash@4 能共存。Python 一个环境里每个包只能有一个版本，冲突了就装不上。这也是 Python 的依赖解析比 npm 严格的原因。</li>
</ul>
<p>.venv 里有绝对路径，换台机器就不能用，所以<b>不提交 Git</b>，靠 <code>uv.lock</code> 在任何机器上 <code>uv sync</code> 重建，和 node_modules 一样。</p>
<h4>3. pyproject.toml 对照 package.json</h4>
<pre>[project]                          # ≈ package.json 顶层
name = "yoke-agent"                # name（包名用 -，导入名用 _：yoke_agent）
version = "0.1.0"                  # version
requires-python = "&gt;=3.12"        # engines.node
dependencies = ["httpx&gt;=0.29"]    # dependencies（数组，不是对象）

[project.scripts]                  # bin
yoke = "yoke_agent.cli:main"       # 命令名 = "模块路径:函数名"

[dependency-groups]                # devDependencies
dev = ["pytest&gt;=9.2", "ruff&gt;=0.17"]

[tool.ruff]                        # ≈ 写在 package.json 里的 eslintConfig
line-length = 120

[build-system]                     # 怎么打包成 wheel，前端没有直接对应
requires = ["uv_build&gt;=0.13.0,&lt;0.14.0"]
build-backend = "uv_build"</pre>
<ul>
<li>版本写法不一样：Python 没有 <code>^</code>，用 <code>&gt;=0.29</code>（下限）、<code>~=0.29.0</code>（≈ ~0.29.0，即 &gt;=0.29.0,&lt;0.30）、<code>==0.29.0</code>（精确）。</li>
<li><code>uv init --package</code> 会生成 <b>src 布局</b>：代码放在 <code>src/yoke_agent/</code>，好处是测试时只能 import 安装后的包，不会误用当前目录的同名文件。</li>
</ul>
<h4>4. 第一个脚本的两个习惯</h4>
<ul>
<li>Python 不用编译，<code>python hello.py</code> 直接执行。会顺手生成 <code>__pycache__/*.pyc</code> 缓存，加进 .gitignore（uv init 已经帮你加了）。</li>
<li>文件末尾写 <code>if __name__ == "__main__": main()</code>：直接运行时 <code>__name__</code> 是 <code>"__main__"</code>，被别人 import 时是模块名，main 不会执行。等价于 Node 的 <code>require.main === module</code>。</li>
</ul>
<h4>在 YokeAgent 里用在哪</h4>
<p>第 6 天的项目日就是用 <code>uv init --package</code> 建 YokeAgent 仓库；第 8 周的 Dockerfile 里用 <code>uv sync --locked</code> 安装依赖，CI 也一样，保证线上和本地版本完全一致。</p>
<p><b>面试这样答：</b>我用 uv 管理 Python 项目，它同时负责 Python 版本、虚拟环境和依赖，类似 pnpm 加 nvm。依赖写在 pyproject.toml，精确版本锁在 uv.lock 并提交 Git；.venv 是项目私有环境，不提交。和 node_modules 最大的区别是一个环境里每个包只能有一个版本，而且 Python 按"当前解释器"找包，所以命令统一用 uv run 执行，避免用错解释器。</p>`,
    code: {"file":"day01_hello.py","verified":true,"src":"# 第 1 天：第一个 Python 脚本，顺便读懂 pyproject.toml\nimport json\nimport sys\nimport tomllib  # 3.11+ 标准库自带，只能读不能写\n\n# 一份最小的 pyproject.toml（相当于 package.json）\nPYPROJECT = \"\"\"\n[project]\nname = \"yoke-agent\"\nversion = \"0.1.0\"\nrequires-python = \">=3.12\"\ndependencies = [\"httpx>=0.29\"]\n\n[project.scripts]\nyoke = \"yoke_agent.cli:main\"\n\n[dependency-groups]\ndev = [\"pytest>=9.2\", \"ruff>=0.17\"]\n\"\"\"\n\n# 同样的信息，用 package.json 的写法表达\nPACKAGE_JSON = \"\"\"\n{\n  \"name\": \"yoke-agent\",\n  \"version\": \"0.1.0\",\n  \"engines\": {\"node\": \">=24\"},\n  \"dependencies\": {\"httpx\": \"^0.29\"},\n  \"bin\": {\"yoke\": \"./dist/cli.js\"},\n  \"devDependencies\": {\"pytest\": \"^9.2\", \"ruff\": \"^0.17\"}\n}\n\"\"\"\n\n\ndef summarize(py: dict, pkg: dict) -> list[str]:\n    \"\"\"把两份配置的同一个概念摆在一起对照\"\"\"\n    project = py[\"project\"]\n    return [\n        f\"名字      {project['name']:<20} | {pkg['name']}\",\n        f\"运行时    {project['requires-python']:<20} | node {pkg['engines']['node']}\",\n        f\"依赖      {project['dependencies'][0]:<20} | httpx {pkg['dependencies']['httpx']}\",\n        f\"命令入口  {project['scripts']['yoke']:<20} | {pkg['bin']['yoke']}\",\n        f\"开发依赖  {len(py['dependency-groups']['dev'])} 个{'':<17}| {len(pkg['devDependencies'])} 个\",\n    ]\n\n\ndef main() -> None:\n    print(\"Python 版本够新吗？\", sys.version_info >= (3, 12))\n    py = tomllib.loads(PYPROJECT)  # TOML 字符串 -> dict\n    pkg = json.loads(PACKAGE_JSON)  # JSON 字符串 -> dict\n    print(\"两边解析出来都是：\", type(py).__name__, type(pkg).__name__)\n    for line in summarize(py, pkg):\n        print(line)\n\n\n# 只有直接运行这个文件时才执行 main()，被 import 时不执行\nif __name__ == \"__main__\":\n    main()","run":"uv run --python 3.12 day01_hello.py\n# 或者：python3.12 day01_hello.py","output":"Python 版本够新吗？ True\n两边解析出来都是： dict dict\n名字      yoke-agent           | yoke-agent\n运行时    >=3.12               | node >=24\n依赖      httpx>=0.29          | httpx ^0.29\n命令入口  yoke_agent.cli:main  | ./dist/cli.js\n开发依赖  2 个                 | 2 个"},
    quiz: [
      {"code":"刚 git clone 一个 uv 项目（有 pyproject.toml 和 uv.lock），第一条命令应该敲什么？","opts":["pip install -r requirements.txt","uv sync","uv init","source .venv/bin/activate"],"ans":1,"explain":"uv sync 按 uv.lock 创建 .venv 并装好依赖，相当于 pnpm install。uv init 是新建项目；.venv 还不存在，没东西可激活。"},
      {"code":"项目 A 的依赖要 pydantic 1.x，依赖 B 要 pydantic 2.x，在同一个 .venv 里会怎样？","opts":["像 node_modules 一样嵌套共存","解析失败，装不上，必须统一版本","自动装两个，按 import 顺序选"],"ans":1,"explain":"Python 一个环境里每个包只能有一个版本，uv 解析依赖时会直接报冲突。"},
      {"code":"# a.py\nprint(__name__)\n\n# b.py\nimport a\n\n运行 python b.py，输出？","opts":["__main__","a","b"],"ans":1,"explain":"被 import 的模块 __name__ 是模块名 a；只有直接运行的文件才是 __main__。"},
      {"code":".venv 和 uv.lock 哪个要提交到 Git？","opts":["都提交","只提交 uv.lock","只提交 .venv","都不提交"],"ans":1,"explain":".venv 里有绝对路径，换机器不能用；uv.lock 记录精确版本，用来在任何机器重建环境。"},
    ],
    recall: [
      ["uv、.venv、pyproject.toml 分别对应前端的什么？","uv ≈ pnpm + nvm；.venv ≈ node_modules（但带解释器）；pyproject.toml ≈ package.json，uv.lock ≈ pnpm-lock.yaml。"],
      ["装了包却报 ModuleNotFoundError，最常见原因？","用错了解释器（比如系统 python3），没用项目 .venv 里的。用 uv run 执行就不会错。"],
      [".venv 和 node_modules 最大的区别？","Python 按当前解释器的 site-packages 找包，不会逐级向上找；一个环境里每个包只能有一个版本。"],
    ],
    task: `① 装 uv（<code>brew install uv</code>），执行 <code>uv python install 3.12</code>。② <code>uv init --package hello-py</code>，进目录后 <code>uv add httpx</code>，打开 pyproject.toml 和 uv.lock 看看多了什么，<code>ls .venv/bin</code> 找到 python。③ 把今天的 <code>day01_hello.py</code> 放进去，用 <code>uv run python day01_hello.py</code> 跑通。④ 在 README 里写一张 5 行的表：uv 命令 ↔ pnpm 命令。`,
    ai: "我是 7 年前端，今天第一次用 uv 建 Python 项目。请你扮演面试官，一次只问一个问题，考我 uv、虚拟环境、pyproject.toml、uv.lock 的理解（可以让我和 pnpm / node_modules 对比）。我回答后你点评哪里说错或说得不完整，给一点提示让我再答一次，不要直接给标准答案。答完 4 题后总结我的薄弱点。",
  },
  2: {
    goal: "能说清 Python 的类型规则：动态但强类型、真假值、/ 和 //、== 和 is，避开从 JS 带过来的坑",
    why: "Agent 代码里到处是\"有没有结果\"\"列表是不是空\"的判断，真假值和 None 判断写错就是线上 bug；面试常用猜输出题考这些",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>动态类型</td><td>变量没有类型，值才有类型，同一个变量可以先存数字再存字符串（和 JS 一样）</td></tr>
<tr><td>强类型</td><td>不同类型不会偷偷互相转换，"1" + 1 直接报错（JS 会拼成 "11"）</td></tr>
<tr><td>真假值 truthy / falsy</td><td>放进 if 里时被当成 True 还是 False</td></tr>
<tr><td>None</td><td>Python 唯一的"空值"，相当于 JS 的 null 和 undefined 合二为一</td></tr>
<tr><td>is</td><td>判断是不是<b>同一个对象</b>，类似 JS 对对象用 ===</td></tr>
<tr><td>f-string</td><td>f"你好 {name}"，相当于 JS 的模板字符串</td></tr>
<tr><td>Decimal</td><td>标准库里的精确小数，算钱用</td></tr>
</table>
<p><b>结论</b>：Python 和 JS 一样是动态类型，但它是<b>强类型</b>，不做隐式转换；真假值规则里<b>空容器是假</b>，这是和 JS 最不一样的地方。</p>
<h4>1. 真假值：记住"空的、零、None 是假"</h4>
<table>
<tr><th>值</th><th>Python</th><th>JS</th></tr>
<tr><td><code>0</code> <code>0.0</code> <code>""</code></td><td>假</td><td>假</td></tr>
<tr><td><code>None</code></td><td>假</td><td>null / undefined 也是假</td></tr>
<tr><td><code>[]</code> <code>{}</code> <code>set()</code></td><td><b>假</b></td><td><b>真</b>（这是最大的坑）</td></tr>
<tr><td><code>"0"</code> <code>" "</code> <code>"False"</code></td><td>真</td><td>真</td></tr>
</table>
<ul>
<li>所以 Python 里判断列表非空直接写 <code>if steps:</code>，不用写 <code>if len(steps) &gt; 0</code>。</li>
<li>但"空"和"没有"要分开：<code>if result:</code> 会把 0、空字符串也当成没有。判断 None 一律写 <code>if result is None:</code>。</li>
<li><code>and</code> / <code>or</code> 返回的是操作数本身，和 JS 的 <code>&amp;&amp;</code> / <code>||</code> 一样：<code>count or 10</code> 在 count 为 0 时得到 10。Python <b>没有 ??</b>，要保留 0 就写 <code>10 if count is None else count</code>。</li>
<li>三元表达式写法是 <code>a if 条件 else b</code>，顺序和 JS 的 <code>条件 ? a : b</code> 不一样。</li>
</ul>
<h4>2. 强类型：不会帮你转</h4>
<ul>
<li><code>"1" + 1</code> 抛 <code>TypeError</code>，要自己转：<code>"1" + str(1)</code> 或 <code>int("1") + 1</code>。</li>
<li><code>"1" == 1</code> 是 <code>False</code>，没有 JS 那种 == 的类型转换规则，所以 Python 只有一个 <code>==</code>。</li>
<li><code>"ab" * 3</code> 得 <code>"ababab"</code>，字符串乘整数是重复，这是专门定义的运算，不是转换。</li>
</ul>
<h4>3. 数字：三个和 JS 不一样的地方</h4>
<table>
<tr><th>写法</th><th>Python</th><th>说明</th></tr>
<tr><td><code>7 / 2</code></td><td>3.5</td><td><code>/</code> 永远返回 float，<code>4 / 2</code> 也是 2.0</td></tr>
<tr><td><code>7 // 2</code>、<code>-7 // 2</code></td><td>3、-4</td><td><code>//</code> 是<b>向下取整</b>，等于 Math.floor(a / b)，不是向 0 截断</td></tr>
<tr><td><code>-7 % 3</code></td><td>2</td><td>余数符号跟除数走；JS 的 -7 % 3 是 -1</td></tr>
<tr><td><code>2 ** 64</code></td><td>18446744073709551616</td><td>int 是任意精度，不会溢出，也没有 2<sup>53</sup> 精度问题，不需要 BigInt</td></tr>
<tr><td><code>round(2.5)</code></td><td>2</td><td>"银行家舍入"：正好 .5 时取偶数，round(3.5) 是 4</td></tr>
<tr><td><code>0.1 + 0.2</code></td><td>0.30000000000000004</td><td>和 JS 一样是 IEEE 754 浮点，钱用 <code>Decimal("0.1")</code> 或整数分</td></tr>
</table>
<p>另外：Python 没有 <code>++</code> / <code>--</code>，写 <code>i += 1</code>；<code>bool</code> 是 <code>int</code> 的子类，<code>True + True == 2</code>，所以 <code>{1: "a", True: "b"}</code> 只有一个键。</p>
<h4>4. == 和 is</h4>
<ul>
<li><code>==</code> 比<b>值</b>（会调用对象的 <code>__eq__</code>），<code>[1, 2] == [1, 2]</code> 是 True。</li>
<li><code>is</code> 比<b>是不是同一个对象</b>，两个新建的列表 <code>is</code> 是 False。</li>
<li><code>is</code> 只用在 <code>None</code>、<code>True</code>/<code>False</code> 这类单例上。小整数（-5～256）和短字符串会被缓存，<code>a is b</code> 有时"碰巧"为 True，不能依赖。</li>
</ul>
<h4>5. 变量与命名</h4>
<ul>
<li>变量就是贴在值上的标签，类型跟着值走：<code>x = 5</code> 后再 <code>x = "five"</code> 合法。类型约束靠第 3 周的类型注解 + mypy，相当于给 JS 加 TS。</li>
<li>命名用 <code>snake_case</code>，常量用全大写 <code>MAX_STEPS = 10</code>。Python 没有 const，全大写只是约定。</li>
<li>链式比较：<code>1 &lt; x &lt; 10</code> 就是数学含义，等价于 <code>1 &lt; x and x &lt; 10</code>。JS 里 <code>1 &lt; x &lt; 10</code> 永远为 true，是个经典 bug。</li>
</ul>
<h4>在 YokeAgent 里用在哪</h4>
<p>工具调用的返回值可能是 0、空列表或 None，含义完全不同："返回 0 条结果"和"工具没返回"要分开处理，所以判断 None 必须用 <code>is None</code>。费用统计（token 单价 × 用量）用 Decimal 或整数，不能用 float 累加。</p>
<p><b>面试这样答：</b>Python 是动态强类型：变量没有类型，但不同类型之间不做隐式转换，"1" + 1 直接 TypeError。真假值方面 0、空字符串、None 和所有空容器都是假，这和 JS 里空数组为真不同。判断 None 用 is，比较值用 ==。数字上 / 总是返回浮点，// 向下取整，int 任意精度不会溢出，涉及金额用 Decimal。</p>`,
    code: {"file":"day02_truthy.py","verified":true,"src":"# 第 2 天：变量、类型与真假值——和 JS 不一样的坑\nfrom decimal import Decimal\n\n# 1. 真假值：空容器都是假，这点和 JS 不同（JS 里 [] 和 {} 是真）\nfor value in [0, 0.0, \"\", \"0\", [], {}, None, [0], \" \"]:\n    print(f\"{value!r:>6} -> {bool(value)}\")\n\n# 2. 强类型：不会偷偷转换\ntry:\n    print(\"1\" + 1)\nexcept TypeError as e:\n    print(\"TypeError:\", e)\nprint(\"1\" + str(1), int(\"1\") + 1, \"ab\" * 3)\n\n# 3. 除法：/ 永远得到 float，// 向下取整（不是向 0 截断）\nprint(7 / 2, 7 // 2, -7 // 2, -7 % 3)\n\n# 4. 整数不会溢出，大数随便算\nprint(2**64, 10**20 + 1)\n\n# 5. 浮点误差和 JS 一样，钱用 Decimal 或整数分\nprint(0.1 + 0.2, 0.1 + 0.2 == 0.3)\nprint(Decimal(\"0.1\") + Decimal(\"0.2\"))\n\n# 6. round 是\"银行家舍入\"：.5 时取偶数\nprint(round(2.5), round(3.5), round(0.125, 2))\n\n# 7. bool 是 int 的子类\nprint(True + True, isinstance(True, int))\n\n# 8. == 比值，is 比是不是同一个对象；判断 None 一律用 is\na = [1, 2]\nb = [1, 2]\nprint(a == b, a is b, None is None)\n\n# 9. 链式比较：1 < x < 10 就是数学里的意思\nx = 5\nprint(1 < x < 10, 1 < x > 3)\n\n# 10. 变量只是名字，类型跟着值走\nx = \"five\"\nprint(type(x).__name__)","run":"python day02_truthy.py","output":"     0 -> False\n   0.0 -> False\n    '' -> False\n   '0' -> True\n    [] -> False\n    {} -> False\n  None -> False\n   [0] -> True\n   ' ' -> True\nTypeError: can only concatenate str (not \"int\") to str\n11 2 ababab\n3.5 3 -4 2\n18446744073709551616 100000000000000000001\n0.30000000000000004 False\n0.3\n2 4 0.12\n2 True\nTrue False True\nTrue True\nstr"},
    quiz: [
      {"code":"print(7 // -2)","opts":["-3","-4","-3.5"],"ans":1,"explain":"// 向下取整，-3.5 向下是 -4。JS 的 Math.trunc 才会得到 -3。"},
      {"code":"print(bool(\"False\"), not [])","opts":["False True","True True","True False"],"ans":1,"explain":"非空字符串都是真，哪怕内容是 \"False\"；空列表是假，not [] 为 True。"},
      {"code":"count = 0\nprint(count or 10)","opts":["0","10","True"],"ans":1,"explain":"or 返回第一个真值，0 是假，所以得到 10。要保留 0 应该写 10 if count is None else count。"},
      {"code":"print({1: \"a\", True: \"b\"})","opts":["{1: 'a', True: 'b'}","{1: 'b'}","{True: 'b'}"],"ans":1,"explain":"True == 1 且哈希相同，被当成同一个键；键保留第一次的 1，值被覆盖成 \"b\"。"},
      {"code":"print(round(2.5), round(3.5))","opts":["3 4","2 4","2 3"],"ans":1,"explain":"round 用银行家舍入，.5 时取最近的偶数。"},
    ],
    recall: [
      ["Python 里哪些值是假？和 JS 最大的不同？","0、0.0、\"\"、None、空容器（[]、{}、set()）是假。JS 里空数组和空对象是真。"],
      ["== 和 is 的区别？什么时候用 is？","== 比值，is 比是不是同一个对象；只在判断 None / True / False 这种单例时用 is。"],
      ["/ 和 // 的区别？","/ 永远返回 float；// 向下取整（-7 // 2 是 -4），不是向 0 截断。"],
    ],
    task: `写 <code>price.py</code>：给定 token 单价 <code>"0.000002"</code> 元、用量 <code>[1200, 0, 3500]</code>（0 表示这次调用没用 token，None 表示没统计到，自己再加一个 None）。① 用 Decimal 算总费用；② 统计"没统计到"的次数，要求 0 不能被算进去；③ 打印 <code>f"共 {n} 次调用，费用 {total} 元"</code>。写完故意把 <code>is None</code> 改成 <code>not x</code>，看结果哪里变了。`,
    ai: "我今天学了 Python 的类型和真假值，我是 JS 背景。请出 5 道\"猜输出\"题考我，重点是和 JS 行为不同的地方（真假值、//、%、round、==/is、and/or）。一次只出一道，我答完你再告诉我对错并解释原理，答错的题最后汇总成一张对照表。",
  },
  3: {
    goal: "熟练使用 list / dict / set / tuple 四种容器和推导式，知道每种的时间复杂度和可变性陷阱",
    why: "Agent 的消息列表、工具注册表、去重后的检索结果全靠这四种容器；\"list 和 tuple 区别\"\"dict 为什么快\"是 Python 面试开场题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>list</td><td>可变有序列表，相当于 JS 数组</td></tr>
<tr><td>dict</td><td>键值对，相当于 JS 的 Map / 普通对象，3.7 起保证按插入顺序</td></tr>
<tr><td>set</td><td>不重复元素的集合，相当于 JS 的 Set，<b>无序</b></td></tr>
<tr><td>tuple</td><td>不可变的有序序列，相当于 TS 的 readonly 元组</td></tr>
<tr><td>切片 slice</td><td>a[开始:结束:步长]，左闭右开，类似 arr.slice() 但更强</td></tr>
<tr><td>推导式 comprehension</td><td>一行生成新容器：[x * 2 for x in a if x &gt; 0]，相当于 filter + map</td></tr>
<tr><td>可哈希 hashable</td><td>值不会变、能算出固定哈希值的对象，只有它能当 dict 的键或放进 set</td></tr>
</table>
<p><b>结论</b>：<b>有顺序要改用 list，查找用 dict / set，固定不变用 tuple</b>。推导式是 Python 最常用的写法，替代 JS 里的 map / filter 链。</p>
<h4>1. 四种容器对照</h4>
<table>
<tr><th></th><th>list</th><th>dict</th><th>set</th><th>tuple</th></tr>
<tr><td>字面量</td><td><code>[1, 2]</code></td><td><code>{"a": 1}</code></td><td><code>{1, 2}</code>（空集合只能写 <code>set()</code>）</td><td><code>(1, 2)</code>，单元素 <code>(1,)</code></td></tr>
<tr><td>可变</td><td>是</td><td>是</td><td>是</td><td><b>否</b></td></tr>
<tr><td>有序</td><td>是</td><td>按插入顺序</td><td><b>否</b></td><td>是</td></tr>
<tr><td>查找 <code>x in c</code></td><td>O(n) 逐个比</td><td>O(1) 哈希</td><td>O(1) 哈希</td><td>O(n)</td></tr>
<tr><td>JS 对应</td><td>Array</td><td>Map / Object</td><td>Set</td><td>readonly 元组</td></tr>
</table>
<ul>
<li><code>{}</code> 是空 dict 不是空 set；<code>(1)</code> 就是数字 1，括号只是分组，<b>逗号才是 tuple</b>：<code>t = 1, 2</code> 也是 tuple。</li>
<li>dict 的键必须可哈希：str、int、tuple 可以，list、dict 不行（会 <code>TypeError: unhashable type: 'list'</code>）。需要用"组合键"时就用 tuple，比如 <code>cache[(user_id, model)]</code>。</li>
<li>大量 <code>in</code> 判断时把 list 转成 set，复杂度从 O(n) 降到 O(1)。</li>
</ul>
<h4>2. 常用操作对照 JS</h4>
<table>
<tr><th>Python</th><th>JS</th><th>注意</th></tr>
<tr><td><code>a.append(x)</code></td><td><code>a.push(x)</code></td><td>返回 None</td></tr>
<tr><td><code>a[-1]</code></td><td><code>a.at(-1)</code></td><td>负数下标从后往前</td></tr>
<tr><td><code>a[1:3]</code>、<code>a[::-1]</code></td><td><code>a.slice(1, 3)</code>、<code>[...a].reverse()</code></td><td>切片越界不报错，返回空列表</td></tr>
<tr><td><code>a.sort()</code> / <code>sorted(a)</code></td><td><code>a.sort()</code> / <code>a.toSorted()</code></td><td>sort 原地改并返回 None；sorted 返回新列表</td></tr>
<tr><td><code>d.get("k", 0)</code></td><td><code>obj.k ?? 0</code></td><td><code>d["k"]</code> 键不存在直接 KeyError，不是 undefined</td></tr>
<tr><td><code>{**d, "a": 9}</code> / <code>d | other</code></td><td><code>{...d, a: 9}</code></td><td>后面的覆盖前面的</td></tr>
<tr><td><code>first, *rest = a</code></td><td><code>const [first, ...rest] = a</code></td><td>* 可以放在中间</td></tr>
<tr><td><code>for i, x in enumerate(a)</code></td><td><code>a.forEach((x, i) =&gt; ...)</code></td><td>同时拿下标和值</td></tr>
<tr><td><code>for k, v in d.items()</code></td><td><code>Object.entries(d)</code></td><td></td></tr>
</table>
<h4>3. 推导式</h4>
<pre>[s.upper() for s in steps if s != "done"]   # list：filter + map
{name: len(name) for name in tools}         # dict
{s for s in steps}                          # set，自动去重
(x * x for x in nums)                       # 圆括号是生成器，第 10 天讲</pre>
<p>推导式比 for + append 更快也更清楚。超过两层嵌套或有复杂分支时，改回普通 for 循环，可读性优先。</p>
<h4>4. 可变性的三个坑</h4>
<ul>
<li><b>赋值不复制</b>：<code>b = a</code> 只是多贴一个标签，改 b 就是改 a，和 JS 一样。复制用 <code>a[:]</code>、<code>list(a)</code>、<code>a.copy()</code>。</li>
<li><b>浅拷贝</b>：<code>a[:]</code> 只复制外层，里面的子列表还是共享的，嵌套结构要 <code>copy.deepcopy</code>（相当于 structuredClone）。</li>
<li><b><code>[[0] * 3] * 3</code></b>：外层把<b>同一个</b>子列表复制了 3 次，改一格三行一起变。要写成 <code>[[0] * 3 for _ in range(3)]</code>。</li>
<li>tuple 不可变指的是"里面放的引用不能换"，如果放了 list，这个 list 自己还能改：<code>t = (1, [2]); t[1].append(3)</code> 合法。所以含 list 的 tuple 不能当 dict 的键。</li>
</ul>
<h4>5. dict 为什么快（面试追问）</h4>
<p>dict 底层是<b>哈希表</b>：用 <code>hash(key)</code> 算出位置直接定位，平均 O(1)。3.6 之后 CPython 改成"紧凑字典"：一个数组按插入顺序存键值，另一个稀疏的索引表存位置，既省内存又保留了插入顺序，3.7 起顺序成为语言规范。set 也是哈希表，只是没有值。</p>
<h4>在 YokeAgent 里用在哪</h4>
<p>对话历史 <code>messages</code> 是 list[dict]；工具注册表是 <code>dict[str, Tool]</code>，按名字 O(1) 查找；允许的工具白名单用 set 做 <code>in</code> 判断；Step 的唯一标识 <code>(run_id, index)</code> 用 tuple 当键。</p>
<p><b>面试这样答：</b>list 是可变有序序列，查找 O(n)；tuple 不可变，可以当 dict 的键，适合表示固定结构的记录；dict 和 set 底层是哈希表，查找平均 O(1)，键必须可哈希，dict 从 3.7 起保证插入顺序。复制时要注意赋值只是引用，切片和 copy 是浅拷贝，嵌套结构要 deepcopy。</p>`,
    code: {"file":"day03_collections.py","verified":true,"src":"# 第 3 天：list / dict / set / tuple 与推导式\n# 场景：YokeAgent 一次运行产生的步骤记录\nsteps = [\"plan\", \"search\", \"read\", \"search\", \"answer\"]\n\n# 1. list 切片：左闭右开，支持负数，越界不报错\nprint(steps[1:3], steps[-2:], steps[::-1][:2], steps[10:])\n\n# 2. 切片得到浅拷贝；直接赋值只是多一个名字\nalias = steps\ncopy = steps[:]\nsteps.append(\"done\")\nprint(len(alias), len(copy))\n\n# 3. dict：保持插入顺序，取不存在的键会 KeyError\ntools = {\"search\": 2, \"read\": 1}\nprint(tools.get(\"shell\"), tools.get(\"shell\", 0))\ntry:\n    tools[\"shell\"]\nexcept KeyError as e:\n    print(\"KeyError:\", e)\n\n# 4. 统计每个步骤出现次数（get 给默认值，类似 JS 的 ?? 0）\ncounts: dict[str, int] = {}\nfor name in steps:\n    counts[name] = counts.get(name, 0) + 1\nprint(counts)\n\n# 5. 推导式：list / dict / set 三种写法\nlengths = [len(s) for s in steps if s != \"done\"]\nupper = {s: s.upper() for s in (\"plan\", \"read\")}\nunique = {s for s in steps}\nprint(lengths, upper, sorted(unique))\n\n# 6. set 运算：交集、差集（打印前先 sorted，set 本身无序）\nallowed = {\"search\", \"read\", \"answer\"}\nused = set(steps)\nprint(sorted(used & allowed), sorted(used - allowed))\n\n# 7. tuple：不可变，可以当 dict 的键；单元素要加逗号\npos = (3, \"read\")\nprint(type((1)).__name__, type((1,)).__name__)\ncache = {pos: \"已读取\"}\nprint(cache[(3, \"read\")])\n\n# 8. 解包：和 JS 解构很像，* 收集剩余部分\nfirst, *middle, last = steps\nprint(first, middle, last)\n\n# 9. 经典坑：[[0] * 3] * 3 是同一个子列表复制了 3 次\ngrid = [[0] * 3] * 3\ngrid[0][0] = 9\nprint(grid)\nsafe = [[0] * 3 for _ in range(3)]\nsafe[0][0] = 9\nprint(safe)","run":"python day03_collections.py","output":"['search', 'read'] ['search', 'answer'] ['answer', 'search'] []\n6 5\nNone 0\nKeyError: 'shell'\n{'plan': 1, 'search': 2, 'read': 1, 'answer': 1, 'done': 1}\n[4, 6, 4, 6, 6] {'plan': 'PLAN', 'read': 'READ'} ['answer', 'done', 'plan', 'read', 'search']\n['answer', 'read', 'search'] ['done', 'plan']\nint tuple\n已读取\nplan ['search', 'read', 'search', 'answer'] done\n[[9, 0, 0], [9, 0, 0], [9, 0, 0]]\n[[9, 0, 0], [0, 0, 0], [0, 0, 0]]"},
    quiz: [
      {"code":"a = [1, 2, 3]\nc = a\nc += [4]\nprint(a)","opts":["[1, 2, 3]","[1, 2, 3, 4]","TypeError"],"ans":1,"explain":"c 和 a 是同一个列表，+= 对 list 是原地扩展。注意 c = c + [4] 会创建新列表，a 不变。"},
      {"code":"nums = [3, 1, 2]\nprint(nums.sort(), nums)","opts":["[1, 2, 3] [1, 2, 3]","None [1, 2, 3]","None [3, 1, 2]"],"ans":1,"explain":"list.sort() 原地排序并返回 None；想要返回值用 sorted(nums)。"},
      {"code":"m = [[1, 2], [3, 4]]\ncopy = m[:]\ncopy[0].append(9)\nprint(m)","opts":["[[1, 2], [3, 4]]","[[1, 2, 9], [3, 4]]","[[1, 2], [3, 4], 9]"],"ans":1,"explain":"切片是浅拷贝，外层是新列表，但子列表还是同一个对象。"},
      {"code":"print(type((1)).__name__, type((1,)).__name__)","opts":["tuple tuple","int tuple","int int"],"ans":1,"explain":"括号只是分组，逗号才构成 tuple。"},
    ],
    recall: [
      ["list 和 tuple 的区别？","list 可变，tuple 不可变；tuple 可哈希（元素都可哈希时），能当 dict 的键，适合表示固定结构。"],
      ["dict 查找为什么是 O(1)？为什么有序？","底层是哈希表，按 hash(key) 直接定位；3.6 起紧凑字典按插入顺序存条目，3.7 起顺序写进语言规范。"],
      ["[[0] * 3] * 3 有什么问题？","三行是同一个子列表，改一格三行一起变；要写 [[0] * 3 for _ in range(3)]。"],
    ],
    task: `写 <code>messages.py</code>：给一段对话历史 <code>list[dict]</code>（每条有 role、content，至少 6 条，含重复的 user 消息）。用推导式完成：① 取出所有 user 消息的内容；② 统计每种 role 的条数（dict）；③ 对 user 内容去重并按字母排序；④ 只保留最后 4 条消息（切片）。每一步打印结果，并在注释里写出对应的 JS 写法。`,
    ai: "我今天学了 Python 的 list、dict、set、tuple 和推导式。请给我 3 个小需求（例如对话历史统计、工具去重、按键分组），一次一个，让我用推导式写出来。看完我的代码后指出：可读性问题、复杂度问题、有没有更 Pythonic 的写法，只给提示不要直接给答案。最后追问一个\"dict 底层原理\"的面试题。",
  },
  4: {
    goal: "会写带默认值、*args / **kwargs、仅关键字参数的函数，能解释默认参数陷阱和 LEGB 作用域规则",
    why: "Agent 的工具函数签名、装饰器、框架回调都建立在函数参数机制上；\"可变默认参数\"是 Python 面试出现频率最高的坑题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>位置参数</td><td>按顺序传的参数：f(1, 2)</td></tr>
<tr><td>关键字参数</td><td>按名字传的参数：f(a=1, b=2)，顺序随意，JS 只能靠传对象模拟</td></tr>
<tr><td>*args</td><td>把多出来的位置参数收集成 tuple，相当于 JS 的 ...rest</td></tr>
<tr><td>**kwargs</td><td>把多出来的关键字参数收集成 dict</td></tr>
<tr><td>作用域 LEGB</td><td>找变量的顺序：Local 本函数 → Enclosing 外层函数 → Global 模块 → Built-in 内置</td></tr>
<tr><td>nonlocal / global</td><td>声明"我要改的是外层 / 模块级的那个变量"</td></tr>
<tr><td>一等公民</td><td>函数可以赋值、当参数、当返回值，和 JS 一样</td></tr>
</table>
<p><b>结论</b>：Python 函数的参数比 JS 灵活（关键字参数、仅位置 / 仅关键字），但有一个和 JS 正好相反的规则：<b>默认值只在定义函数时计算一次</b>。</p>
<h4>1. 默认参数陷阱（必考）</h4>
<pre>def add_step(step, history=[]):   # [] 在 def 执行时就创建好了
    history.append(step)
    return history

add_step("plan")   # ['plan']
add_step("act")    # ['plan', 'act']  ← 上次的还在</pre>
<ul>
<li><b>原因</b>：<code>def</code> 是一条执行语句，执行时把默认值算好存在函数对象的 <code>__defaults__</code> 里。之后每次调用不传 history，用的都是这同一个列表。</li>
<li><b>和 JS 相反</b>：JS 的 <code>function f(h = [])</code> 每次调用都会重新求值，得到新数组。所以前端转 Python 特别容易踩。</li>
<li><b>正确写法</b>：用 <code>None</code> 当哨兵，<code>history: list[str] | None = None</code>，函数里 <code>if history is None: history = []</code>。</li>
<li>dict、set、自定义对象做默认值同理。ruff 的 B006 规则会直接报出来，第 3 周接上 ruff 后就不会漏。</li>
</ul>
<h4>2. 参数的五种形态</h4>
<pre>def run(task, /, model="gpt", *tools, max_steps=5, **extra):
#       ↑仅位置  ↑普通          ↑收集位置  ↑仅关键字     ↑收集关键字</pre>
<table>
<tr><th>写法</th><th>含义</th><th>用途</th></tr>
<tr><td><code>/</code> 之前</td><td>只能按位置传</td><td>参数名以后想改也不影响调用方</td></tr>
<tr><td><code>*args</code></td><td>多余位置参数 → tuple</td><td>不定数量的输入，如 <code>print(*values)</code></td></tr>
<tr><td>单独一个 <code>*</code> 或 *args 之后</td><td>只能按关键字传</td><td>布尔开关、配置项，强制写 <code>dry_run=True</code>，可读性高</td></tr>
<tr><td><code>**kwargs</code></td><td>多余关键字参数 → dict</td><td>透传参数，装饰器里最常用</td></tr>
</table>
<ul>
<li>调用时 <code>*</code> / <code>**</code> 反过来是<b>展开</b>：<code>f(*[1, 2], **{"mode": "fast"})</code>，相当于 JS 的 <code>f(...arr)</code>，而 <code>**</code> 展开 dict 在 JS 里没有直接对应。</li>
<li>规则顺序：位置参数必须在关键字参数前面，<code>f(a=1, 2)</code> 是语法错误。</li>
<li>传参方式和 JS 一样是"传对象引用"：函数里给参数重新赋值不影响外面，但修改参数指向的 list 会影响外面。</li>
</ul>
<h4>3. 作用域：LEGB 和 UnboundLocalError</h4>
<ul>
<li>读变量按 L → E → G → B 的顺序找，所以函数里可以直接读全局变量。</li>
<li><b>关键规则</b>：只要函数体里<b>对某个名字赋值</b>（包括 <code>+=</code>），Python 在编译时就把它当成局部变量。于是 <code>total += 1</code> 会先读局部的 total，此时还没赋值，抛 <code>UnboundLocalError</code>。JS 里对应的是 let 的暂时性死区。</li>
<li>要改模块级变量写 <code>global total</code>，要改外层函数的变量写 <code>nonlocal count</code>。实际项目里尽量少用 global，把状态放进对象或参数里。</li>
<li><b>if / for / while 不会创建新作用域</b>（函数、类、推导式才会）：for 循环结束后循环变量还能访问，行为像 JS 的 var，不像 let。</li>
</ul>
<h4>4. 函数是对象</h4>
<ul>
<li>可以放进 dict 做分发表：<code>handlers = {"search": search, "read": read}</code>，然后 <code>handlers[name](arg)</code>，这就是最简单的工具路由。</li>
<li><code>lambda</code> 只能写<b>一个表达式</b>，不能有语句和多行，比 JS 箭头函数弱很多；逻辑稍复杂就用 def。</li>
<li>函数第一行的字符串是 <b>docstring</b>，通过 <code>fn.__doc__</code> 读取。后面做工具调用时，工具的描述就从 docstring 和类型注解自动生成。</li>
</ul>
<h4>在 YokeAgent 里用在哪</h4>
<p>工具函数签名统一写成 <code>def tool(query: str, *, limit: int = 5) -> str</code>：业务参数按位置，配置项强制关键字。执行器透传参数时用 <code>**kwargs</code>；记录调用历史的 list 绝不能当默认参数，否则不同用户的运行会串数据。</p>
<p><b>面试这样答：</b>默认参数在 def 执行时只求值一次，保存在函数对象上，所以可变默认值会在多次调用之间共享，正确做法是用 None 做默认值再在函数内新建。*args 收集多余位置参数为 tuple，**kwargs 收集多余关键字参数为 dict，单独的星号之后是仅关键字参数。变量查找按 LEGB，函数里对变量赋值会让它成为局部变量，要改外层变量需要 nonlocal 或 global。</p>`,
    code: {"file":"day04_functions.py","verified":true,"src":"# 第 4 天：函数——默认参数陷阱、*args / **kwargs、作用域\nfrom collections.abc import Callable\n\n\n# 1. 默认参数陷阱：默认值在 def 执行时只算一次，所有调用共用同一个 list\ndef add_step_bad(step: str, history: list[str] = []) -> list[str]:\n    history.append(step)\n    return history\n\n\nprint(add_step_bad(\"plan\"), add_step_bad(\"act\"))\n\n\n# 正确写法：用 None 做哨兵，函数里再新建\ndef add_step(step: str, history: list[str] | None = None) -> list[str]:\n    if history is None:\n        history = []\n    history.append(step)\n    return history\n\n\nprint(add_step(\"plan\"), add_step(\"act\"))\n\n\n# 2. *args 收集多余的位置参数（tuple），**kwargs 收集多余的关键字参数（dict）\ndef call_tool(name: str, *args: int, **kwargs: str) -> str:\n    return f\"{name} args={args} kwargs={kwargs}\"\n\n\nprint(call_tool(\"add\", 1, 2, mode=\"fast\"))\n\n# 调用时 * 和 ** 反过来是\"展开\"，类似 JS 的 ...\nnums = [3, 4]\nopts = {\"mode\": \"safe\"}\nprint(call_tool(\"add\", *nums, **opts))\n\n\n# 3. / 之前只能按位置传，* 之后只能按关键字传\ndef run_agent(task: str, /, *, max_steps: int = 5, dry_run: bool = False) -> str:\n    return f\"{task}: max_steps={max_steps}, dry_run={dry_run}\"\n\n\nprint(run_agent(\"写周报\", max_steps=3))\ntry:\n    run_agent(\"写周报\", 3)  # 第二个参数只能写 max_steps=3\nexcept TypeError as e:\n    print(\"TypeError:\", e)\n\n# 4. 作用域 LEGB：Local -> Enclosing -> Global -> Built-in\ntotal = 0\n\n\ndef bump_bad() -> None:\n    try:\n        total += 1  # 函数里有赋值，total 就被当成局部变量\n    except UnboundLocalError as e:\n        print(\"UnboundLocalError:\", e)\n\n\nbump_bad()\n\n\ndef make_counter() -> Callable[[], int]:\n    count = 0\n\n    def inc() -> int:\n        nonlocal count  # 改外层函数的变量要声明 nonlocal\n        count += 1\n        return count\n\n    return inc\n\n\ncounter = make_counter()\nprint(counter(), counter(), counter())\n\n# 5. 函数是一等公民：可以当参数、放进 dict\nhandlers = {\"double\": lambda x: x * 2, \"square\": lambda x: x**2}\nprint({name: fn(5) for name, fn in handlers.items()})","run":"python day04_functions.py","output":"['plan', 'act'] ['plan', 'act']\n['plan'] ['act']\nadd args=(1, 2) kwargs={'mode': 'fast'}\nadd args=(3, 4) kwargs={'mode': 'safe'}\n写周报: max_steps=3, dry_run=False\nTypeError: run_agent() takes 1 positional argument but 2 were given\nUnboundLocalError: cannot access local variable 'total' where it is not associated with a value\n1 2 3\n{'double': 10, 'square': 25}"},
    quiz: [
      {"code":"def f(a, b=[]):\n    b.append(a)\n    return len(b)\n\nprint(f(1), f(2), f(3, []))","opts":["1 1 1","1 2 1","1 2 3"],"ans":1,"explain":"前两次共用同一个默认列表；第三次传了新列表，所以是 1。"},
      {"code":"def h(*args, **kw):\n    return len(args), sorted(kw)\n\nprint(h(1, 2, a=3, b=4))","opts":["(4, [])","(2, ['a', 'b'])","(2, [3, 4])"],"ans":1,"explain":"1、2 进 args；a、b 进 kw，sorted(dict) 排序的是键。"},
      {"code":"total = 0\ndef bump():\n    total += 1\nbump()","opts":["total 变成 1","UnboundLocalError","什么都不发生"],"ans":1,"explain":"函数里对 total 赋值，它被当成局部变量；+= 要先读它，此时还没赋值。需要 global total。"},
      {"code":"def run(task, *, dry_run=False): ...\n\n下面哪个调用合法？","opts":["run(\"a\", True)","run(\"a\", dry_run=True)","run(task=\"a\", True)"],"ans":1,"explain":"* 之后的参数只能按关键字传；位置参数也不能写在关键字参数后面。"},
    ],
    recall: [
      ["为什么不能用可变对象做默认参数？","默认值在 def 执行时只算一次，存在函数对象上，多次调用共用同一个对象；用 None 做哨兵，函数里再新建。"],
      ["*args 和 **kwargs 分别是什么类型？","*args 是 tuple，收集多余位置参数；**kwargs 是 dict，收集多余关键字参数。调用时 * / ** 表示展开。"],
      ["什么时候会出现 UnboundLocalError？","函数里对一个名字赋值，它就成了局部变量；赋值前先读它就报错。改外层变量要 nonlocal / global。"],
    ],
    task: `写 <code>tool_call.py</code>：① 定义 <code>def call_tool(name: str, /, *args: str, timeout: float = 10, **options: str) -&gt; str</code>，返回一段描述调用的字符串。② 用一个 dict 做分发表，注册 <code>upper</code> 和 <code>reverse</code> 两个工具函数，<code>call_tool</code> 按名字查表执行。③ 写一个 <code>make_history()</code> 闭包，每次调用 <code>record(step)</code> 返回当前全部记录，验证两个 history 之间互不影响。④ 故意写一个可变默认参数的版本，用 <code>uvx ruff check --select B006</code> 看它能不能被检查出来。`,
    ai: "我今天学了 Python 函数参数和作用域。请出 4 道题考我：默认参数陷阱、*args/**kwargs 展开、仅关键字参数、UnboundLocalError，每题先让我预测输出，再让我解释原因。我答错时给提示让我重新推理，不要直接说答案。最后问我一个\"Python 和 JS 默认参数有什么区别\"的面试题并点评我的回答。",
  },
  5: {
    goal: "能把代码拆成包和模块，说清 import 的执行与缓存机制、相对导入、循环导入和 python -m 的用法",
    why: "YokeAgent 会按 api / services / tools / runtime 分包，import 出问题是 Python 新人最常见的报错；\"循环导入怎么解决\"在面试里常被问到",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>模块 module</td><td>一个 .py 文件就是一个模块，相当于一个 ES 模块文件</td></tr>
<tr><td>包 package</td><td>带 __init__.py 的目录，相当于带 index.ts 的文件夹</td></tr>
<tr><td>__init__.py</td><td>import 包时执行的文件，常用来"重新导出"，类似 index.ts 桶文件</td></tr>
<tr><td>sys.modules</td><td>已加载模块的缓存 dict，相当于 Node 的 require.cache</td></tr>
<tr><td>sys.path</td><td>Python 找模块的目录列表，类似 Node 的模块解析路径</td></tr>
<tr><td>相对导入</td><td>from . import x / from ..config import Y，只能在包内使用</td></tr>
<tr><td>python -m</td><td>把模块当脚本运行：python -m yoke.cli，能正确识别包结构</td></tr>
</table>
<p><b>结论</b>：import 做三件事：<b>找到文件 → 第一次执行它的顶层代码 → 把模块对象存进 sys.modules</b>。之后再 import 直接拿缓存，这点和 ES Module 一样；不一样的是 <code>from x import y</code> 拿到的是<b>当时的值</b>，不是 ESM 那种实时绑定。</p>
<h4>1. 包的目录结构（src 布局）</h4>
<pre>yoke-agent/
├── pyproject.toml
└── src/yoke_agent/          # 导入名：yoke_agent
    ├── __init__.py          # import yoke_agent 时执行
    ├── cli.py               # yoke_agent.cli
    ├── config.py
    └── tools/
        ├── __init__.py      # from .search import search  （桶文件）
        └── search.py        # yoke_agent.tools.search</pre>
<ul>
<li>uv sync 会把项目本身以"可编辑模式"装进 .venv，所以在任何地方都能 <code>import yoke_agent</code>，改代码不用重装。</li>
<li>没有 __init__.py 的目录也能被导入（命名空间包），但普通项目一律写上，避免奇怪的查找行为。</li>
</ul>
<h4>2. import 的几种写法</h4>
<table>
<tr><th>Python</th><th>ES Module</th><th>说明</th></tr>
<tr><td><code>import json</code></td><td><code>import * as json from 'json'</code></td><td>用的时候写 <code>json.dumps</code></td></tr>
<tr><td><code>from json import dumps</code></td><td><code>import { dumps } from 'json'</code></td><td>直接拿名字</td></tr>
<tr><td><code>from json import dumps as to_json</code></td><td><code>import { dumps as toJson }</code></td><td>起别名</td></tr>
<tr><td><code>from .search import search</code></td><td><code>import { search } from './search'</code></td><td>相对导入，只能在包内</td></tr>
<tr><td><code>__all__ = ["search"]</code></td><td><code>export { search }</code></td><td>只影响 <code>from x import *</code></td></tr>
</table>
<p>Python 没有 export 关键字，<b>模块里所有顶层名字默认都能被导入</b>。下划线开头（<code>_helper</code>）是"内部使用"的约定，<code>import *</code> 不会导入它，但写明名字还是能导入。</p>
<h4>3. 执行与缓存</h4>
<ul>
<li>模块的顶层代码只在<b>第一次</b> import 时执行一次，之后从 sys.modules 拿。所以模块级变量天然是单例，配置对象、数据库连接池常放在模块顶层。</li>
<li>import 包里的子模块时，会从外到内依次执行：<code>from yoke.tools import search</code> 先执行 <code>yoke/__init__.py</code>，再执行 <code>yoke/tools/__init__.py</code>。</li>
<li><b>不是实时绑定</b>：<code>from config import MAX</code> 是把 MAX 当时指向的值绑定到当前模块，之后 <code>config.MAX = 10</code> 不会影响你手里的 MAX。想看到最新值就 <code>import config</code> 后用 <code>config.MAX</code>。写测试 mock 时也是这个原因：要 patch "使用方模块里的名字"，而不是定义的地方。</li>
</ul>
<h4>4. 三个最常见的 import 报错</h4>
<table>
<tr><th>报错</th><th>原因</th><th>解决</th></tr>
<tr><td><code>attempted relative import with no known parent package</code></td><td>用 <code>python yoke/tools/search.py</code> 直接运行包内文件，它的 __name__ 是 __main__，不知道自己在哪个包里</td><td>在项目根用 <code>python -m yoke.tools.search</code>，或者走 <code>[project.scripts]</code> 入口</td></tr>
<tr><td><code>cannot import name 'A' from partially initialized module 'a'</code></td><td><b>循环导入</b>：a 导入 b，b 又从 a 导入名字，此时 a 还没执行完</td><td>把公共部分抽到第三个模块；或者改成 <code>import a</code> 在用到时再取 <code>a.A</code>；或者把 import 挪到函数里</td></tr>
<tr><td>标准库功能"消失"了</td><td>自己的文件叫 <code>json.py</code> / <code>random.py</code>，脚本目录在 sys.path 最前面，挡住了标准库</td><td>别用标准库名字给文件命名</td></tr>
</table>
<h4>5. sys.path：Python 去哪找模块</h4>
<p>顺序大致是：<b>被运行脚本所在目录</b>（用 -m 时是当前目录）→ 环境变量 PYTHONPATH → 标准库 → .venv 的 site-packages。和 Node 不同，它不会顺着目录往上找。遇到"明明装了却找不到"，先打印 <code>sys.executable</code> 看用的是哪个解释器，再看 <code>sys.path</code>。</p>
<h4>在 YokeAgent 里用在哪</h4>
<p>项目按层分包：<code>yoke_agent/api</code>（路由）、<code>services</code>（业务）、<code>tools</code>（工具）、<code>runtime</code>（Agent 循环）。依赖方向只能自上而下，tools 不能反过来 import api，这样从结构上避免循环导入。tools 包的 __init__.py 统一导出所有工具，注册表只 import 这一处。</p>
<p><b>面试这样答：</b>import 时 Python 按 sys.path 找到模块，第一次导入执行顶层代码并缓存到 sys.modules，之后重复导入直接用缓存。包是带 __init__.py 的目录，包内用相对导入，运行包内模块要用 python -m。from x import y 绑定的是当时的对象，不是实时绑定。循环导入的根本解法是调整依赖方向、抽公共模块，临时办法是延迟到函数内导入。</p>`,
    code: {"file":"day05_modules.py","verified":true,"src":"# 第 5 天：模块、包与 import 机制\n# 为了单文件可运行，先在临时目录里生成一个小包，再 import 它\nimport importlib\nimport sys\nimport tempfile\nfrom pathlib import Path\n\nFILES = {\n    \"yoke/__init__.py\": 'print(\"执行 yoke/__init__.py\")\\nVERSION = \"0.1.0\"\\n',\n    \"yoke/tools/__init__.py\": \"from .search import search\\n__all__ = ['search']\\n\",\n    \"yoke/tools/search.py\": (\n        'print(\"执行 search.py，__name__ =\", __name__)\\n'\n        \"from ..config import MAX_RESULTS\\n\"\n        \"def search(q: str) -> str:\\n\"\n        \"    return f'搜索 {q}，最多 {MAX_RESULTS} 条'\\n\"\n        \"def _helper() -> None: ...\\n\"\n    ),\n    \"yoke/config.py\": 'print(\"执行 config.py\")\\nMAX_RESULTS = 3\\n',\n}\n\nwith tempfile.TemporaryDirectory() as root:\n    for rel, text in FILES.items():\n        path = Path(root, rel)\n        path.parent.mkdir(parents=True, exist_ok=True)\n        path.write_text(text, encoding=\"utf-8\")\n    sys.path.insert(0, root)  # 相当于把目录加进模块搜索路径\n    sys.dont_write_bytecode = True\n\n    print(\"--- 第一次 import ---\")\n    from yoke.tools import search  # 会依次执行 yoke、yoke.tools、search、config\n\n    print(search(\"uv\"))\n\n    print(\"--- 第二次 import ---\")\n    import yoke.tools.search  # 已在 sys.modules 缓存里，不会再执行\n\n    print(\"yoke.tools.search\" in sys.modules, yoke.VERSION)\n\n    # from 包 import * 只导入 __all__ 里列出的名字\n    ns: dict[str, object] = {}\n    exec(\"from yoke.tools import *\", ns)\n    print(sorted(k for k in ns if not k.startswith(\"__\")))\n\n    # 两种 import 方式拿到的是同一个对象\n    mod = importlib.import_module(\"yoke.config\")\n    print(mod is sys.modules[\"yoke.config\"], mod.MAX_RESULTS)\n\n    # 直接运行的文件 __name__ 是 \"__main__\"\n    print(\"当前文件 __name__ =\", __name__)\n    sys.path.remove(root)","run":"python day05_modules.py","output":"--- 第一次 import ---\n执行 yoke/__init__.py\n执行 search.py，__name__ = yoke.tools.search\n执行 config.py\n搜索 uv，最多 3 条\n--- 第二次 import ---\nTrue 0.1.0\n['search']\nTrue 3\n当前文件 __name__ = __main__"},
    quiz: [
      {"code":"# config.py\nMAX = 3\n\n# main.py\nfrom config import MAX\nimport config\nconfig.MAX = 10\nprint(MAX, config.MAX)","opts":["10 10","3 10","3 3"],"ans":1,"explain":"from import 把当时的值绑定到 main 的 MAX 上，后续改 config.MAX 不影响它。和 ESM 的实时绑定不同。"},
      {"code":"search.py 里有 from ..config import X，在项目根直接运行 python yoke/tools/search.py，结果？","opts":["正常运行","ImportError: attempted relative import with no known parent package","ModuleNotFoundError: yoke"],"ans":1,"explain":"直接运行时文件是 __main__，没有父包信息；要用 python -m yoke.tools.search。"},
      {"code":"项目根目录有个自己写的 json.py（只有一行 print），另一个脚本里 import json 后调用 json.dumps，会怎样？","opts":["正常调用标准库","导入的是你的 json.py，dumps 不存在报 AttributeError","报循环导入"],"ans":1,"explain":"脚本所在目录排在 sys.path 最前面，同名文件挡住了标准库。"},
      {"code":"两个文件都写了 import yoke，yoke/__init__.py 里的 print 会执行几次？","opts":["0 次","1 次","2 次"],"ans":1,"explain":"第一次导入后模块缓存在 sys.modules，再导入直接复用，不会重复执行顶层代码。"},
    ],
    recall: [
      ["import 一个模块时发生了什么？","按 sys.path 找文件 → 第一次执行顶层代码 → 模块对象缓存到 sys.modules；之后再导入直接拿缓存。"],
      ["循环导入怎么解决？","根本上调整依赖方向或抽出公共模块；临时可以改成 import 模块再用属性访问，或把 import 挪到函数内部。"],
      ["什么时候要用 python -m？","运行包内带相对导入的模块时；-m 会按包路径导入，__package__ 正确，相对导入才能工作。"],
    ],
    task: `在第 1 天的 <code>hello-py</code> 项目里：① 建 <code>src/hello_py/tools/</code> 包，放 <code>search.py</code> 和 <code>read.py</code> 两个模块，各写一个函数；② 在 <code>tools/__init__.py</code> 统一导出，并写 <code>__all__</code>；③ 在 <code>src/hello_py/__init__.py</code> 的 main 里 <code>from .tools import search, read</code> 调用它们，<code>uv run hello-py</code> 跑通；④ 故意制造一次循环导入，把报错原文贴进笔记，再用"抽公共模块"的办法修好。`,
    ai: "我今天学了 Python 的模块、包和 import。请你出 3 个\"排查 import 报错\"的场景题（给出目录结构、运行命令和报错信息），让我判断原因并说出修复方法。一次一题，我答完你点评，答错只给方向提示。最后让我用 1 分钟讲清\"Python import 和 ES Module 的区别\"，并指出我漏掉的点。",
  },
  6: {
    goal: "项目日 M1：用 uv 初始化 YokeAgent 仓库，分好目录层，做出能运行的 yoke hello 命令，接上 ruff 和 pytest",
    why: "YokeAgent 是贯穿 52 周的主线项目，今天的骨架决定后面每周往哪加代码；面试时\"项目从第一天就工程化\"是区分练手项目和真项目的细节",
    theory: "\n<p>今天是<b>项目日（3 小时）</b>，不学新语法，把第 1～5 天的内容落到 YokeAgent 仓库里。做完要满足 4 条验收标准：</p>\n<table>\n<tr><th>验收标准</th><th>怎么自查</th></tr>\n<tr><td>uv sync 之后一条命令就能运行</td><td>新开终端，<code>git clone</code> → <code>uv sync</code> → <code>uv run yoke hello</code></td></tr>\n<tr><td>ruff 和 pytest 能跑，至少 1 个测试通过</td><td><code>uv run ruff check .</code> 无报错，<code>uv run pytest -q</code> 显示 1 passed</td></tr>\n<tr><td>README 写清项目目标、本地运行步骤和目录说明</td><td>让一个没看过的人照着 README 能跑起来</td></tr>\n<tr><td>.gitignore 排除 .venv、.env</td><td><code>git status</code> 里看不到这两个</td></tr>\n</table>\n<h4>第 1 步：初始化项目（15 分钟）</h4>\n<pre>uv init --package yoke-agent --python 3.12\ncd yoke-agent</pre>\n<ul>\n<li>生成的文件：<code>pyproject.toml</code>、<code>.python-version</code>（内容 3.12）、<code>README.md</code>、<code>.gitignore</code>、<code>src/yoke_agent/__init__.py</code>，还会顺手 <code>git init</code>。</li>\n<li><b>坑</b>：不加 <code>--package</code> 生成的是\"应用\"模式，只有一个 main.py，没有 src 布局，也不能配置命令入口。</li>\n<li>包名 <code>yoke-agent</code>（发布名，用 -），导入名 <code>yoke_agent</code>（模块名，用 _），这两个不一样是正常的。</li>\n</ul>\n<h4>第 2 步：分好目录层（20 分钟）</h4>\n<pre>src/yoke_agent/\n├── __init__.py\n├── cli.py          # 命令行入口（今天写）\n├── api/            # 第 5 周：FastAPI 路由\n├── services/       # 业务逻辑\n├── runtime/        # Agent 执行循环（第 17 周起的核心）\n└── tools/          # 工具实现\ntests/\n└── test_cli.py</pre>\n<ul>\n<li>每个子目录都放一个 <code>__init__.py</code>，第一行写一句 docstring 说明这一层负责什么，例如 <code>\"\"\"业务逻辑层：不依赖 HTTP，可以被 API 和 CLI 共用\"\"\"</code>。</li>\n<li>依赖方向定死：<b>cli / api → services → runtime → tools</b>，下层不能 import 上层，第 5 天讲的循环导入就从结构上杜绝了。</li>\n<li><b>坑</b>：不要提前写一堆空类和空接口，目录先有、代码按周填，避免过度设计。</li>\n</ul>\n<h4>第 3 步：写 CLI 入口（30 分钟）</h4>\n<p>把下面的 <code>cli.py</code> 放进 <code>src/yoke_agent/</code>，然后改 pyproject.toml：</p>\n<pre>[project.scripts]\nyoke = \"yoke_agent.cli:main\"     # 原来是 yoke-agent = \"yoke_agent:main\"，改掉</pre>\n<pre>uv sync\nuv run yoke hello                  # hello, YokeAgent\nuv run yoke hello --name polarBear # hello, polarBear</pre>\n<ul>\n<li><code>main(argv=None)</code> 接收参数列表而不是直接读 <code>sys.argv</code>，测试时可以直接 <code>main([\"hello\"])</code>，不用起子进程。</li>\n<li>入口函数返回 int，uv 生成的 <code>.venv/bin/yoke</code> 会执行 <code>sys.exit(main())</code>，返回值就是进程退出码，CI 和 shell 脚本靠它判断成败。</li>\n<li>用标准库 argparse 就够，第 3 周以后想换 typer 再换。</li>\n</ul>\n<h4>第 4 步：接上 ruff 和 pytest（30 分钟）</h4>\n<pre>uv add --dev ruff pytest</pre>\n<p>在 pyproject.toml 末尾加配置（相当于 eslint / vitest 配置写进 package.json）：</p>\n<pre>[tool.ruff]\nline-length = 120\ntarget-version = \"py312\"\n\n[tool.ruff.lint]\nselect = [\"E\", \"F\", \"I\", \"B\", \"UP\"]   # 基础错误、import 排序、常见 bug、新语法\n\n[tool.pytest.ini_options]\ntestpaths = [\"tests\"]</pre>\n<p>写第一个测试 <code>tests/test_cli.py</code>：</p>\n<pre>from yoke_agent.cli import main\n\n\ndef test_hello(capsys) -&gt; None:\n    assert main([\"hello\", \"--name\", \"bear\"]) == 0\n    assert capsys.readouterr().out == \"hello, bear\\n\"</pre>\n<ul>\n<li><code>capsys</code> 是 pytest 内置的 fixture，能捕获 print 的输出，第 3 周细讲。</li>\n<li>跑 <code>uv run pytest -q</code> 应该看到 <code>1 passed</code>；<code>uv run ruff check .</code> 应该是 <code>All checks passed!</code>，有问题先 <code>uv run ruff check --fix .</code>。</li>\n<li><b>坑</b>：测试里 <code>from yoke_agent.cli import main</code> 能成功，是因为 uv sync 把项目以可编辑模式装进了 .venv。如果用系统的 pytest 跑，会报 ModuleNotFoundError，永远用 <code>uv run pytest</code>。</li>\n</ul>\n<h4>第 5 步：补齐 .gitignore 和 .env.example（10 分钟）</h4>\n<p>uv 生成的 .gitignore 已经有 <code>.venv</code> 和 <code>__pycache__/</code>，再加上 <code>.env</code>、<code>.pytest_cache/</code>、<code>.ruff_cache/</code>。新建 <code>.env.example</code> 只写变量名（如 <code>LLM_API_KEY=</code>），真实 Key 只放 .env，<b>永远不进 Git</b>。</p>\n<h4>第 6 步：写 README（30 分钟）</h4>\n<ul>\n<li><b>项目目标</b>：一句话说清 YokeAgent 是什么（企业级多 Agent 执行平台），再写本阶段目标（第 1～8 周做后端骨架）。</li>\n<li><b>本地运行</b>：装 uv → <code>uv sync</code> → <code>uv run yoke hello</code> → <code>uv run pytest</code>，每条都是能复制粘贴的命令。</li>\n<li><b>目录说明</b>：把第 2 步的目录树贴上，每层一句话说明职责和依赖方向。</li>\n</ul>\n<h4>第 7 步：提交并自查（20 分钟）</h4>\n<pre>git add -A\ngit commit -m \"feat: 初始化 YokeAgent 项目骨架与 yoke hello 命令\"\ngit push -u origin main\n# 自查：换个目录重新 clone，从零跑一遍\ngit clone &lt;仓库地址&gt; /tmp/yoke-check &amp;&amp; cd /tmp/yoke-check\nuv sync &amp;&amp; uv run yoke hello &amp;&amp; uv run pytest -q</pre>\n<p>uv.lock 一定要提交。自查这一步不能省，它是验收标准第 1 条的唯一证明。</p>\n<p><b>面试这样讲：</b>我从第一周就把学习内容落到同一个仓库，用 uv 管理 Python 版本和依赖，相当于前端的 pnpm + nvm；项目是 src 布局，按 cli / api / services / runtime / tools 分层，依赖只能自上而下，避免循环导入；CLI 入口通过 project.scripts 注册，main 接收参数列表方便测试，ruff 和 pytest 从第一天就接上。</p>",
    code: {"file":"cli.py","verified":true,"src":"# src/yoke_agent/cli.py：YokeAgent 的命令行入口\n# pyproject.toml 里配置 [project.scripts] yoke = \"yoke_agent.cli:main\"\n# uv sync 之后就能在终端敲 uv run yoke hello\nimport argparse\n\n\ndef build_parser() -> argparse.ArgumentParser:\n    parser = argparse.ArgumentParser(prog=\"yoke\", description=\"YokeAgent 命令行\")\n    sub = parser.add_subparsers(dest=\"command\", required=True)\n    hello = sub.add_parser(\"hello\", help=\"打个招呼，确认安装成功\")\n    hello.add_argument(\"--name\", default=\"YokeAgent\")\n    return parser\n\n\ndef main(argv: list[str] | None = None) -> int:\n    # argv 为 None 时 argparse 读 sys.argv[1:]；测试时直接传列表\n    args = build_parser().parse_args(argv)\n    if args.command == \"hello\":\n        print(f\"hello, {args.name}\")\n    return 0  # 返回值就是进程退出码，0 表示成功\n\n\nif __name__ == \"__main__\":\n    # 本地演示：模拟两次命令行调用（真实使用走 uv run yoke hello）\n    main([\"hello\"])\n    main([\"hello\", \"--name\", \"polarBear\"])","run":"# 项目里：uv run yoke hello\n# 单文件演示：\npython cli.py","output":"hello, YokeAgent\nhello, polarBear"},
    quiz: [
      {"code":"pyproject.toml 里 yoke = \"yoke_agent.cli:main\" 是什么意思？","opts":["运行 yoke 命令时执行 yoke_agent/cli.py 里的 main 函数","把 yoke_agent 打包成 cli.main 文件","定义一个叫 yoke 的依赖"],"ans":0,"explain":"格式是 \"模块路径:函数名\"，uv sync 后会在 .venv/bin 生成 yoke 命令，相当于 package.json 的 bin。"},
      {"code":"为什么 main 写成 main(argv: list[str] | None = None)，而不是直接读 sys.argv？","opts":["argparse 要求必须这么写","测试时可以直接传参数列表调用，不用起子进程","为了让命令运行更快"],"ans":1,"explain":"argv 为 None 时 argparse 自己读 sys.argv[1:]，测试时传列表即可，易测性高。"},
      {"code":"用系统自带的 pytest 跑测试，报 ModuleNotFoundError: No module named 'yoke_agent'，原因？","opts":["测试文件名写错了","系统 Python 的环境里没装 yoke_agent，应该用 uv run pytest","src 布局不支持测试"],"ans":1,"explain":"uv sync 只把项目装进了项目自己的 .venv，换解释器就找不到。"},
      {"code":"下面哪个文件不应该提交到 Git？","opts":["uv.lock",".python-version",".env",".env.example"],"ans":2,"explain":".env 放真实密钥，必须进 .gitignore；.env.example 只有变量名，可以提交。"},
    ],
    recall: [
      ["YokeAgent 的目录怎么分层？依赖方向？","src 布局，cli / api → services → runtime → tools，下层不能 import 上层，从结构上避免循环导入。"],
      ["命令行入口是怎么注册的？","pyproject.toml 的 [project.scripts] 写 yoke = \"yoke_agent.cli:main\"，uv sync 后生成 .venv/bin/yoke，执行 sys.exit(main())。"],
      ["怎么证明\"uv sync 之后一条命令就能运行\"？","换目录重新 clone，从零执行 uv sync、uv run yoke hello、uv run pytest，全部成功才算。"],
    ],
    task: `按上面 7 步完成 YokeAgent 仓库初始化（约 3 小时）。交付物：① GitHub 仓库 <code>yoke-agent</code>，包含 src 布局、分层目录、<code>yoke hello</code> 命令；② <code>uv run pytest -q</code> 至少 1 个测试通过，<code>uv run ruff check .</code> 无报错；③ README 有项目目标、本地运行步骤、目录说明；④ .gitignore 排除 .venv 和 .env。全部完成后到"项目"页填 M1 的仓库链接，逐条勾选验收标准。`,
    ai: "我刚完成 YokeAgent 项目的初始化（Python 3.12 + uv，src 布局，argparse CLI，ruff + pytest）。下面是我的目录树、pyproject.toml 和 README（粘贴）。请你按资深 Python 工程师做 Code Review 的标准，指出：目录分层是否合理、依赖方向有没有隐患、pyproject 配置缺了什么、README 能不能让新人跑起来。只指出问题和原因，不要直接给我改好的文件。",
  },
  7: {
    goal: "闭卷复盘第 1 周：不看资料写出 uv、类型、容器、函数、import 的要点，做完周测和一轮 Python 后端模拟面试",
    why: "第 1 周是后面所有 Python 内容的地基；自己从脑子里\"取\"一遍比重读笔记记得牢，模拟面试检验能不能用嘴讲出来",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，不学新内容。顺序很重要，<b>先考再看，不要先翻笔记</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸闭卷，写出本周所有知识点（uv 命令、真假值、四种容器、参数形态、import 机制……），能写多少写多少。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周的回忆卡过一遍。</li>
<li><b>15 分钟</b>：对照第 1～5 天的讲解和下面的知识地图，用红笔补上白纸上漏掉的、写错的。</li>
<li><b>30 分钟</b>：到"面试"页做一轮 <b>Python 后端</b>模拟面试，结束后看评分，把答不上来的点加进复习卡。</li>
<li><b>10 分钟</b>：把错题记进错题本，写周复盘，规划下周（下周是类、生成器、装饰器、with）。</li>
</ol>
<h4>本周知识地图（白纸回忆时按这张表对照）</h4>
<table>
<tr><th>天</th><th>必须能说出来的</th><th>最常见的错</th></tr>
<tr><td>1</td><td>uv ≈ pnpm + nvm；.venv ≈ node_modules（带解释器）；pyproject.toml ≈ package.json；uv.lock 要提交</td><td>直接用系统 python3 运行导致 ModuleNotFoundError；把 .venv 提交进 Git</td></tr>
<tr><td>2</td><td>动态强类型；0 / "" / None / 空容器是假；/ 返回 float，// 向下取整；判断 None 用 is</td><td>以为 [] 是真；用 <code>x or 默认值</code> 把 0 也替换掉；-7 // 2 答成 -3</td></tr>
<tr><td>3</td><td>list / dict / set / tuple 的可变性、有序性、查找复杂度；推导式；dict 是哈希表且保持插入顺序</td><td>b = a 以为复制；切片是浅拷贝；<code>[[0] * 3] * 3</code></td></tr>
<tr><td>4</td><td>默认值只算一次；*args 是 tuple、**kwargs 是 dict；/ 和 * 的含义；LEGB</td><td>可变默认参数；函数里 <code>total += 1</code> 报 UnboundLocalError</td></tr>
<tr><td>5</td><td>import 执行一次并缓存到 sys.modules；包内相对导入要用 python -m；from import 不是实时绑定</td><td>直接运行包内文件；循环导入；文件名和标准库重名</td></tr>
<tr><td>6</td><td>YokeAgent 骨架：src 布局、分层依赖方向、project.scripts 入口、ruff + pytest</td><td>只在本机跑过，没有重新 clone 自查</td></tr>
</table>
<h4>怎么判断自己真的掌握了</h4>
<ul>
<li>白纸写出的知识点覆盖上表 80% 以上。</li>
<li>周测 6 题对 5 题以上，错的题能说清<b>为什么错</b>，而不只是记住选项。</li>
<li>能不翻笔记、30 秒讲清这三题：<b>"可变默认参数为什么有坑"</b>、<b>"Python 真假值和 JS 有什么不同"</b>、<b>"import 的执行和缓存机制"</b>。</li>
<li>能对照前端说清 uv 的 5 个常用命令：<code>uv init</code>、<code>uv add</code>、<code>uv sync</code>、<code>uv run</code>、<code>uvx</code>。</li>
</ul>
<h4>模拟面试建议</h4>
<p>去"面试"页选 <b>Python 后端</b>。本周内容偏语言基础，面试官大概率从"Python 和你熟悉的 JS 有什么区别"切入，然后追问默认参数、可变与不可变、dict 原理。练习重点是<b>表达结构</b>：先给一句结论，再举一个代码例子，最后说一个坑或在 YokeAgent 里的用法。答不上来的题，在面试页的手动记录里写成"知识点：正确答案"，会自动变成复习卡。</p>
<p>如果还有时间，再选一轮 <b>项目深挖</b>，让面试官问 M1 的目录分层和依赖管理，提前练"为什么这样设计"的说法。</p>`,
    quiz: [
      {"code":"CI 里安装依赖，要求\"锁文件和 pyproject.toml 不一致就直接失败\"，用哪条命令？","opts":["uv add","uv sync --locked","uv lock --upgrade","pip install ."],"ans":1,"explain":"--locked 要求 uv.lock 是最新的，否则报错，相当于 pnpm install --frozen-lockfile。"},
      {"code":"print(-7 // 2, -7 % 3)","opts":["-3 -1","-4 2","-4 -1"],"ans":1,"explain":"// 向下取整得 -4；余数符号跟除数走，-7 = 3 × (-3) + 2。"},
      {"code":"print([] == False, not [])","opts":["True True","False True","False False"],"ans":1,"explain":"[] 在 if 里是假，但它不等于 False（类型不同，不做转换）；not [] 是 True。"},
      {"code":"t = (1, [2])\nt[1].append(3)\nprint(t)","opts":["TypeError","(1, [2, 3])","(1, [2])"],"ans":1,"explain":"tuple 不能换掉里面的引用，但引用指向的 list 自己可以改。"},
      {"code":"def f(x, items=[]):\n    items.append(x)\n    return items\n\nprint(f(1) is f(2), f(3))","opts":["False [3]","True [1, 2, 3]","False [1, 2, 3]"],"ans":1,"explain":"三次调用共用同一个默认列表，f(1) 和 f(2) 返回的是同一个对象。"},
      {"code":"a.py 里 import b，b.py 里 from a import A，运行 import a 时报 \"cannot import name 'A' from partially initialized module 'a'\"。最根本的修法是？","opts":["把 import 写两遍","调整依赖方向或抽出公共模块，消除循环","把文件改名"],"ans":1,"explain":"这是循环导入。延迟导入能临时绕过，根本解法是让依赖单向。"},
    ],
    recall: [
      ["用 30 秒讲清 Python 和 JS 真假值的区别","0、\"\"、None、空容器都是假；JS 里空数组、空对象是真。判断\"没有值\"用 is None，别用 not x。"],
      ["本周最容易错的 3 个点？","可变默认参数、浅拷贝 / 赋值不复制、// 向下取整。（写出你自己的版本）"],
    ],
    task: `在 YokeAgent 仓库新建 <code>docs/review/week01.md</code> 写周复盘：① 本周掌握了什么（对照知识地图打勾）；② 周测错了哪些、为什么错；③ 模拟面试里答得最差的一题，重写成 30 秒标准回答；④ 下周目标。commit 并 push。`,
    ai: "你是一位武汉 AI 创业公司的 Python 后端面试官，候选人是 7 年前端、刚学一周 Python。请围绕这些主题面试我：uv 与虚拟环境、Python 和 JS 的类型差异、list / dict / tuple 的区别与 dict 原理、可变默认参数、*args / **kwargs、import 机制与循环导入。一次只问一个问题，根据我的回答追问一层原理或实际场景；我答不上来时给一个提示，不要直接给答案。问完 6 题后，按\"准确性、深度、表达结构\"三项打分，并列出我最该补的 3 个点。",
  },
  8: {
    goal: "会写 Python 类（属性、property、classmethod、继承），能用 dataclass 定义数据模型并避开可变默认值和类属性共享的坑",
    why: "YokeAgent 的 Agent / Task / Run / Step 模型就是 dataclass，后面换成 Pydantic 和 SQLAlchemy 模型也是同一套类语法；\"类属性和实例属性的区别\"是常见面试题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>self</td><td>当前实例，相当于 JS 的 this，但必须写成方法的第一个参数</td></tr>
<tr><td>__init__</td><td>初始化方法，相当于 constructor（对象已经创建好了，它负责填属性）</td></tr>
<tr><td>类属性 / 实例属性</td><td>写在 class 下面的是类属性，所有实例共享；self.x = 写的是实例属性</td></tr>
<tr><td>@property</td><td>把方法伪装成属性读取，相当于 TS 的 get 访问器</td></tr>
<tr><td>@classmethod</td><td>第一个参数是类本身 cls，常用来写"备用构造器"，如 from_dict</td></tr>
<tr><td>MRO</td><td>方法解析顺序：多继承时按什么顺序找方法，Cls.__mro__ 可查看</td></tr>
<tr><td>dataclass</td><td>标准库装饰器，根据字段注解自动生成 __init__ / __repr__ / __eq__</td></tr>
</table>
<p><b>结论</b>：Python 的类和 TS 的类很像，区别是 <b>self 要显式写、没有真正的 private、类属性会被所有实例共享</b>。只装数据的类，直接用 <code>@dataclass</code>，省掉一堆样板代码。</p>
<h4>1. 类的基本写法对照 TS</h4>
<table>
<tr><th>TS</th><th>Python</th><th>说明</th></tr>
<tr><td><code>constructor(name: string)</code></td><td><code>def __init__(self, name: str) -&gt; None</code></td><td>没有 new 关键字，直接 <code>Tool("search")</code></td></tr>
<tr><td><code>this.name = name</code></td><td><code>self.name = name</code></td><td>self 是普通参数，名字是约定</td></tr>
<tr><td><code>private _timeout</code> / <code>#timeout</code></td><td><code>self._timeout</code></td><td>单下划线只是约定；双下划线 <code>__x</code> 会被改名成 <code>_类名__x</code>，防的是子类误覆盖，不是安全手段</td></tr>
<tr><td><code>get timeout()</code></td><td><code>@property def timeout(self)</code></td><td>要可写再加 <code>@timeout.setter</code></td></tr>
<tr><td><code>static fromDict()</code></td><td><code>@classmethod def from_dict(cls, data)</code></td><td>用 cls 构造，子类调用时得到子类实例</td></tr>
<tr><td><code>static util()</code></td><td><code>@staticmethod</code></td><td>和类无关的工具函数，用得少，通常写成模块函数</td></tr>
<tr><td><code>class B extends A</code></td><td><code>class B(A):</code></td><td>覆盖方法直接重写，<code>super().run()</code> 调父类</td></tr>
</table>
<h4>2. 类属性 vs 实例属性（必考）</h4>
<pre>class Tool:
    registry = []          # 类属性：只有一份，挂在类上
    def __init__(self, name):
        self.name = name   # 实例属性：每个对象一份</pre>
<ul>
<li>读 <code>obj.x</code> 时先找实例自己的属性，找不到再去类上找，类似 JS 的原型链查找。</li>
<li>所以 <code>a.registry.append(1)</code> 改的是类上那一个列表，<code>b.registry</code> 也会看到。这和第 4 天的可变默认参数是同一类问题：<b>可变对象被共享</b>。</li>
<li>但 <code>a.n = 5</code> 是<b>赋值</b>，会在实例 a 上新建一个 n，挡住类属性，<code>A.n</code> 还是原值。</li>
<li>结论：类属性只放常量和真正需要共享的东西（比如注册表、计数器），实例数据一律在 __init__ 里用 self 赋值。</li>
</ul>
<h4>3. 继承与 MRO</h4>
<ul>
<li>Python 支持多继承：<code>class C(A, B)</code>。找方法的顺序由 C3 算法决定，可以用 <code>C.__mro__</code> 看，<code>super()</code> 也是按 MRO 找"下一个"，不一定是直接父类。</li>
<li>实际项目里多继承主要用于 <b>Mixin</b>（只提供一组方法、不带状态的小类），比如 <code>class Agent(LoggingMixin, BaseAgent)</code>。别用多继承表达复杂的"是一个"关系，能组合就组合。</li>
<li><code>isinstance(obj, Tool)</code> 会考虑继承，子类实例也算；判断精确类型才用 <code>type(obj) is Tool</code>。</li>
</ul>
<h4>4. dataclass：数据类的首选</h4>
<pre>@dataclass
class Step:
    index: int
    action: str
    output: str = ""
    tags: list[str] = field(default_factory=list)</pre>
<ul>
<li>根据<b>带类型注解的类变量</b>自动生成 <code>__init__(self, index, action, output="", tags=...)</code>、<code>__repr__</code>、<code>__eq__</code>（按字段逐个比较）。</li>
<li><b>可变默认值必须用 <code>field(default_factory=list)</code></b>，直接写 <code>= []</code> 会在定义类时就报 ValueError，dataclass 帮你挡住了第 4 天那个坑。</li>
<li>有默认值的字段必须写在没默认值的字段后面，和函数参数规则一样；字段多时用 <code>@dataclass(kw_only=True)</code> 强制关键字传参。</li>
<li><code>frozen=True</code>：创建后不能改（改了抛 FrozenInstanceError），而且可哈希，能当 dict 的键。普通 dataclass 定义了 __eq__ 后 __hash__ 被设成 None，<b>不能放进 set</b>。</li>
<li><code>slots=True</code>：用固定槽位存属性，更省内存、访问更快，也不能随手加新属性，适合大量创建的小对象（比如成千上万个 Step）。</li>
<li><code>__post_init__</code> 里写校验：比如 max_steps 必须大于 0。复杂校验和 JSON 解析留给第 3 周的 Pydantic。</li>
<li><code>dataclasses.asdict(obj)</code> 递归转成 dict，方便打印和转 JSON。</li>
</ul>
<table>
<tr><th>场景</th><th>用什么</th></tr>
<tr><td>内部数据模型、值对象</td><td>dataclass（标准库，零依赖，快）</td></tr>
<tr><td>接口入参、配置文件、外部 JSON</td><td>Pydantic（第 3 周，带运行时校验）</td></tr>
<tr><td>只想描述 dict 的形状给类型检查器看</td><td>TypedDict（第 3 周）</td></tr>
</table>
<h4>在 YokeAgent 里用在哪</h4>
<p>第 13 天的 M2 用 dataclass 定义 Agent（frozen，配置不可变）、Task、Run、Step；工具基类用普通类加继承，需要审批的 ShellTool 覆盖 run 方法加一层检查。</p>
<p><b>面试这样答：</b>Python 的类用 __init__ 初始化，self 显式传入，没有真正的私有，单下划线是约定，双下划线会改名。类属性挂在类上被所有实例共享，读属性时先找实例再找类，所以可变的类属性会被共享。只存数据的类用 dataclass，它根据注解生成 init、repr、eq，可变默认值要用 default_factory，frozen 让对象不可变且可哈希，slots 节省内存。</p>`,
    code: {"file":"day08_dataclass.py","verified":true,"src":"# 第 8 天：类、继承与 dataclass\nfrom dataclasses import asdict, dataclass, field\n\n\n# 1. 普通类：self 必须显式写，__init__ 相当于 constructor\nclass Tool:\n    registry: list[str] = []  # 类属性：所有实例共享（小心可变对象）\n\n    def __init__(self, name: str, timeout: float = 10.0) -> None:\n        self.name = name  # 实例属性\n        self._timeout = timeout  # 单下划线 = 约定私有，不是真私有\n        Tool.registry.append(name)\n\n    @property\n    def timeout(self) -> float:  # 像 TS 的 get 访问器\n        return self._timeout\n\n    @classmethod\n    def from_dict(cls, data: dict) -> \"Tool\":  # 备用构造器，cls 是类本身\n        return cls(data[\"name\"], data.get(\"timeout\", 10.0))\n\n    def run(self, query: str) -> str:\n        return f\"[{self.name}] {query}\"\n\n\n# 2. 继承：super() 调父类，方法覆盖不需要关键字\nclass ShellTool(Tool):\n    def run(self, query: str) -> str:\n        return \"需审批 \" + super().run(query)\n\n\nsearch = Tool(\"search\")\nshell = ShellTool.from_dict({\"name\": \"shell\", \"timeout\": 3})\nprint(search.run(\"uv\"), \"|\", shell.run(\"ls\"))\nprint(type(shell).__name__, isinstance(shell, Tool), shell.timeout)\nprint(Tool.registry, [c.__name__ for c in ShellTool.__mro__])\n\n\n# 3. dataclass：自动生成 __init__ / __repr__ / __eq__，类似 TS 的类型 + 构造器\n@dataclass\nclass Step:\n    index: int\n    action: str\n    output: str = \"\"\n    tags: list[str] = field(default_factory=list)  # 可变默认值必须用工厂\n\n\ns1 = Step(1, \"search\")\ns2 = Step(1, \"search\")\ns1.tags.append(\"slow\")\nprint(s1)\nprint(s1 == s2, s2.tags, asdict(s2))\n\n\n# 4. frozen=True：创建后不能改，可以做 dict 的键（类似 Readonly）\n@dataclass(frozen=True, slots=True)\nclass ModelConfig:\n    name: str\n    temperature: float = 0.2\n\n\ncfg = ModelConfig(\"deepseek-chat\")\ntry:\n    cfg.temperature = 1.0  # type: ignore[misc]\nexcept AttributeError as e:\n    print(type(e).__name__, \"->\", e)\nprint({cfg: \"默认模型\"}[ModelConfig(\"deepseek-chat\")])","run":"python day08_dataclass.py","output":"[search] uv | 需审批 [shell] ls\nShellTool True 3\n['search', 'shell'] ['ShellTool', 'Tool', 'object']\nStep(index=1, action='search', output='', tags=['slow'])\nFalse [] {'index': 1, 'action': 'search', 'output': '', 'tags': []}\nFrozenInstanceError -> cannot assign to field 'temperature'\n默认模型"},
    quiz: [
      {"code":"class A:\n    items = []\n\na, b = A(), A()\na.items.append(1)\nprint(b.items)","opts":["[]","[1]","AttributeError"],"ans":1,"explain":"items 是类属性，a.items 找到的是类上那一个列表，append 修改了共享对象。"},
      {"code":"class B:\n    n = 0\n\nx = B()\nx.n = 5\nprint(B.n, x.n)","opts":["5 5","0 5","0 0"],"ans":1,"explain":"赋值会在实例上新建属性 n，挡住类属性，类属性本身不变。"},
      {"code":"@dataclass\nclass P:\n    tags: list = []\n\n定义这个类时会怎样？","opts":["正常，所有实例共享一个列表","ValueError: mutable default ... use default_factory","每个实例自动得到新列表"],"ans":1,"explain":"dataclass 在定义时检查到 list 默认值直接报错，要写 field(default_factory=list)。"},
      {"code":"@dataclass\nclass S:\n    i: int\n\nprint({S(1)})","opts":["{S(i=1)}","TypeError: unhashable type: 'S'","{1}"],"ans":1,"explain":"dataclass 默认生成 __eq__ 并把 __hash__ 设为 None；加 frozen=True 才可哈希。"},
    ],
    recall: [
      ["类属性和实例属性的区别？","类属性挂在类上所有实例共享，实例属性在 __init__ 里用 self 赋值各自一份；读取时先找实例再找类，可变类属性会被共享。"],
      ["dataclass 自动生成了什么？常用参数？","__init__、__repr__、__eq__；frozen=True 不可变且可哈希，slots=True 省内存，可变默认值用 field(default_factory=...)。"],
      ["classmethod 和 staticmethod 的区别？","classmethod 第一个参数是类 cls，常做备用构造器，子类调用得到子类实例；staticmethod 不接收类和实例，就是放在类里的普通函数。"],
    ],
    task: `写 <code>agent_model.py</code>：① 用 dataclass 定义 <code>Message(role: str, content: str, tokens: int = 0)</code>，在 <code>__post_init__</code> 里校验 role 只能是 system / user / assistant；② 定义 <code>Conversation</code>，字段 <code>messages: list[Message]</code> 用 default_factory，加一个 <code>@property total_tokens</code>；③ 加 <code>@classmethod from_dicts(cls, data: list[dict])</code>；④ 创建两个 Conversation，证明它们的 messages 互不影响，并用 <code>asdict</code> 打印。`,
    ai: "我今天学了 Python 的类和 dataclass，我是 TypeScript 背景。下面是我写的 agent_model.py（粘贴）。请你：1) 指出和 TS 习惯不同导致的问题（比如类属性共享、私有属性）；2) 判断哪些类该用 frozen / slots；3) 追问我一个\"dataclass 和 Pydantic 怎么选\"的问题。只指出问题和给提示，不要直接给改好的代码。",
  },
  9: {
    goal: "理解 Python 数据模型：len、+、==、in、for 背后调用的是哪个魔术方法，会让自己的类支持这些语法，能讲清鸭子类型",
    why: "框架大量依赖魔术方法（Pydantic 的 __eq__、FastAPI 依赖的 __call__、SQLAlchemy 的运算符重载）；\"__repr__ 和 __str__ 区别\"\"__eq__ 和 __hash__ 的关系\"是 Python 面试高频题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>魔术方法 dunder</td><td>前后两个下划线的方法，如 __len__，由 Python 在特定语法时自动调用</td></tr>
<tr><td>数据模型</td><td>"什么语法调用什么魔术方法"的整套规则，官方文档叫 Data Model</td></tr>
<tr><td>__repr__ / __str__</td><td>repr 给开发者看（调试、日志），str 给用户看（print）</td></tr>
<tr><td>NotImplemented</td><td>运算方法的特殊返回值，意思是"我不会算，换对方试试"，不是异常</td></tr>
<tr><td>鸭子类型</td><td>不看对象是什么类，只看它有没有需要的方法</td></tr>
<tr><td>协议 protocol</td><td>一组约定好的方法，如迭代协议 = __iter__ + __next__</td></tr>
<tr><td>ABC</td><td>抽象基类，collections.abc 里有 Sized、Iterable 等，可以做 isinstance 判断</td></tr>
</table>
<p><b>结论</b>：Python 的语法是"翻译"成方法调用的：<code>len(x)</code> 就是 <code>x.__len__()</code>，<code>a + b</code> 就是 <code>a.__add__(b)</code>。给自己的类实现这些方法，它就能像内置类型一样用。Python 在<b>运行时</b>只看方法存不存在，这就是鸭子类型。</p>
<h4>1. 语法和魔术方法对照表</h4>
<table>
<tr><th>你写的</th><th>Python 调用的</th><th>JS 里的近似</th></tr>
<tr><td><code>repr(x)</code>、调试器、列表里显示</td><td><code>__repr__</code></td><td>console.log 显示的结构</td></tr>
<tr><td><code>str(x)</code>、<code>print(x)</code>、f-string</td><td><code>__str__</code>（没写就用 __repr__）</td><td><code>toString()</code></td></tr>
<tr><td><code>a == b</code></td><td><code>__eq__</code></td><td>无，=== 不能重载</td></tr>
<tr><td><code>a &lt; b</code>、<code>sorted()</code></td><td><code>__lt__</code></td><td>sort 的比较函数</td></tr>
<tr><td><code>a + b</code></td><td><code>__add__</code>，失败再试 <code>b.__radd__</code></td><td>无运算符重载</td></tr>
<tr><td><code>len(x)</code></td><td><code>__len__</code></td><td><code>.length</code></td></tr>
<tr><td><code>x[k]</code>、<code>x[k] = v</code></td><td><code>__getitem__</code> / <code>__setitem__</code></td><td>Proxy 的 get / set</td></tr>
<tr><td><code>k in x</code></td><td><code>__contains__</code></td><td><code>has()</code></td></tr>
<tr><td><code>for i in x</code></td><td><code>__iter__</code>（明天细讲）</td><td><code>[Symbol.iterator]</code></td></tr>
<tr><td><code>if x:</code></td><td><code>__bool__</code>，没有就看 <code>__len__</code> 是否为 0</td><td>无，对象永远是真</td></tr>
<tr><td><code>x(...)</code></td><td><code>__call__</code></td><td>函数本身</td></tr>
<tr><td><code>with x:</code></td><td><code>__enter__</code> / <code>__exit__</code>（第 12 天）</td><td>using + Symbol.dispose</td></tr>
<tr><td><code>hash(x)</code>、当 dict 键、放进 set</td><td><code>__hash__</code></td><td>无</td></tr>
</table>
<h4>2. __repr__ 和 __str__</h4>
<ul>
<li>repr 的目标是<b>无歧义</b>，最好能看出怎么重建这个对象：<code>Tokens(200)</code>。str 的目标是<b>好读</b>：<code>200 tokens</code>。</li>
<li>只写一个时写 <code>__repr__</code>：print 找不到 __str__ 会退回用 repr；但 list、dict 里的元素<b>永远用 repr 显示</b>，所以 <code>print([a, b])</code> 看到的是 <code>[Tokens(120), Tokens(80)]</code>。</li>
<li>日志里推荐用 <code>f"{obj!r}"</code> 打 repr，能区分字符串 <code>'1'</code> 和数字 <code>1</code>。</li>
</ul>
<h4>3. __eq__ 和 __hash__ 的约定（必考）</h4>
<ul>
<li>规则：<b>相等的对象哈希值必须相同</b>。否则 dict / set 会出现"明明相等却找不到"的情况。</li>
<li>因此只要你重写了 <code>__eq__</code> 而没写 <code>__hash__</code>，Python 会把 <code>__hash__</code> 设成 None，这个类就不能放进 set、不能当 dict 键（报 <code>unhashable type</code>）。这也是昨天 dataclass 默认不可哈希的原因。</li>
<li>要可哈希就用参与比较的、<b>不会变</b>的字段算哈希：<code>return hash((self.a, self.b))</code>。可变对象不应该可哈希，因为改了字段哈希就变了，在 dict 里就"丢了"。</li>
</ul>
<h4>4. 运算符重载与 NotImplemented</h4>
<ul>
<li><code>a + b</code> 的流程：先调 <code>a.__add__(b)</code>；如果返回 <code>NotImplemented</code>，再调 <code>b.__radd__(a)</code>；两边都不支持才抛 TypeError。</li>
<li>所以类型不对时要 <code>return NotImplemented</code>，而不是 raise，给对方一个机会。</li>
<li>经典坑：<code>sum([Tokens(1), Tokens(2)])</code> 会报错，因为 sum 从整数 0 开始加，<code>0 + Tokens</code> 两边都不支持。解决：<code>sum(items, Tokens(0))</code> 指定起始值，或者实现 <code>__radd__</code>。</li>
<li><code>functools.total_ordering</code>：写 __eq__ 和 __lt__，自动补齐 &lt;= &gt; &gt;=。</li>
</ul>
<h4>5. 鸭子类型 vs TS 结构类型</h4>
<ul>
<li>"走起来像鸭子、叫起来像鸭子，就是鸭子"。<code>len()</code> 不关心你是 list 还是自定义类，有 <code>__len__</code> 就行。</li>
<li>TS 的结构类型是<b>编译期</b>按形状检查；Python 的鸭子类型是<b>运行时</b>才发现方法不存在（AttributeError）。想要编译期检查，第 3 周用 <code>typing.Protocol</code>，它就是 Python 版的 TS interface。</li>
<li><code>collections.abc</code> 里的 ABC 能识别鸭子类型：只要类实现了 __len__，<code>isinstance(obj, Sized)</code> 就是 True，不需要继承。</li>
<li>Python 风格偏 <b>EAFP</b>（先做，出错再处理）：直接调用，用 try/except 接 AttributeError / KeyError，而不是先层层 if 判断。</li>
</ul>
<h4>在 YokeAgent 里用在哪</h4>
<p>工具注册表实现 <code>__getitem__</code> / <code>__contains__</code> / <code>__len__</code> / <code>__iter__</code>，用起来和 dict 一样，但内部可以加权限检查和日志；token 用量对象实现 <code>__add__</code>，多步运行的用量直接相加；Run 的 <code>__repr__</code> 只显示 id 和状态，避免日志里打出整段对话。</p>
<p><b>面试这样答：</b>Python 的语法会映射到魔术方法，比如 len 调 __len__、加号调 __add__、in 调 __contains__，实现这些方法就能让自定义类像内置类型一样使用，这叫数据模型。repr 面向开发者要求无歧义，str 面向用户，容器里显示的是 repr。重写 __eq__ 必须同时考虑 __hash__，相等的对象哈希必须相同，否则不可哈希。Python 是鸭子类型，运行时只看有没有方法，需要静态检查时用 Protocol。</p>`,
    code: {"file":"day09_dunder.py","verified":true,"src":"# 第 9 天：魔术方法与鸭子类型\nfrom collections.abc import Callable, Iterator\nfrom functools import total_ordering\n\n\n@total_ordering  # 只写 __eq__ 和 __lt__，自动补齐 <= > >=\nclass Tokens:\n    \"\"\"token 用量：支持 + 比较 和 打印\"\"\"\n\n    def __init__(self, n: int) -> None:\n        self.n = n\n\n    def __repr__(self) -> str:  # 给开发者看（调试、列表里显示）\n        return f\"Tokens({self.n})\"\n\n    def __str__(self) -> str:  # 给用户看（print / f-string）\n        return f\"{self.n} tokens\"\n\n    def __add__(self, other: object) -> \"Tokens\":\n        if not isinstance(other, Tokens):\n            return NotImplemented  # 告诉 Python：我不会处理，别报错，试试对方\n        return Tokens(self.n + other.n)\n\n    def __eq__(self, other: object) -> bool:\n        return isinstance(other, Tokens) and self.n == other.n\n\n    def __lt__(self, other: \"Tokens\") -> bool:\n        return self.n < other.n\n\n    def __hash__(self) -> int:  # 重写 __eq__ 后要自己给 __hash__，否则不能放进 set\n        return hash(self.n)\n\n\nclass ToolRegistry:\n    \"\"\"像 dict 一样用的工具注册表：len、in、[]、for 都支持\"\"\"\n\n    def __init__(self) -> None:\n        self._tools: dict[str, Callable[[str], str]] = {}\n\n    def __setitem__(self, name: str, fn: Callable[[str], str]) -> None:\n        self._tools[name] = fn\n\n    def __getitem__(self, name: str) -> Callable[[str], str]:\n        return self._tools[name]\n\n    def __len__(self) -> int:\n        return len(self._tools)\n\n    def __contains__(self, name: str) -> bool:\n        return name in self._tools\n\n    def __iter__(self) -> Iterator[str]:\n        return iter(sorted(self._tools))\n\n    def __call__(self, name: str, arg: str) -> str:  # 实例可以像函数一样调用\n        return self[name](arg)\n\n\na, b = Tokens(120), Tokens(80)\nprint(a + b, repr(a + b), [a, b])\nprint(a > b, a == Tokens(120), sorted([a, b]), len({a, Tokens(120)}))\ntry:\n    a + 5\nexcept TypeError as e:\n    print(\"TypeError:\", e)\n\nreg = ToolRegistry()\nreg[\"upper\"] = str.upper\nreg[\"echo\"] = lambda s: s\nprint(len(reg), \"upper\" in reg, list(reg), reg(\"upper\", \"hi\"))\nprint(bool(ToolRegistry()))  # 没写 __bool__ 时看 __len__，为 0 就是假\n\n\n# 鸭子类型：不看类型，只看有没有这个方法\nclass FakeFile:\n    def __len__(self) -> int:\n        return 42\n\n\nprint(len(FakeFile()), len(\"abc\"), len([1, 2]))","run":"python day09_dunder.py","output":"200 tokens Tokens(200) [Tokens(120), Tokens(80)]\nTrue True [Tokens(80), Tokens(120)] 1\nTypeError: unsupported operand type(s) for +: 'Tokens' and 'int'\n2 True ['echo', 'upper'] HI\nFalse\n42 3 2"},
    quiz: [
      {"code":"class T:\n    def __eq__(self, other):\n        return True\n\nprint({T()})","opts":["{<T object>}","TypeError: unhashable type: 'T'","set()"],"ans":1,"explain":"只重写 __eq__ 时 __hash__ 被设为 None，对象不可哈希。"},
      {"code":"class K:\n    def __init__(self, n): self.n = n\n    def __repr__(self): return f\"K({self.n})\"\n    def __str__(self): return f\"{self.n}k\"\n\nprint([K(1)], K(1))","opts":["[1k] 1k","[K(1)] 1k","[K(1)] K(1)"],"ans":1,"explain":"容器里的元素用 repr 显示，单独 print 用 str。"},
      {"code":"K 实现了 __add__（类型不对时返回 NotImplemented），没有 __radd__。\nprint(sum([K(1), K(2)]))","opts":["3k","TypeError: unsupported operand type(s) for +: 'int' and 'K'","K(3)"],"ans":1,"explain":"sum 从 0 开始，0 + K(1) 两边都不支持。写 sum(items, K(0)) 或实现 __radd__。"},
      {"code":"class L:\n    def __len__(self):\n        return 0\n\nprint(bool(L()))","opts":["True","False","TypeError"],"ans":1,"explain":"没有 __bool__ 时看 __len__，长度为 0 就是假。"},
    ],
    recall: [
      ["__repr__ 和 __str__ 的区别？","repr 给开发者看、要求无歧义，容器和调试器用它；str 给用户看，print 用它，没写 str 时退回 repr。"],
      ["为什么重写 __eq__ 后对象不能放进 set？","相等的对象哈希必须相同，只改 eq 不改 hash 会破坏约定，所以 Python 把 __hash__ 设为 None；要可哈希就用不可变字段实现 __hash__。"],
      ["什么是鸭子类型？和 TS 结构类型的区别？","只看对象有没有需要的方法，不看类型；Python 在运行时检查，TS 在编译期按形状检查，Python 的静态版本是 Protocol。"],
    ],
    task: `写 <code>messages_box.py</code>：实现 <code>MessageList</code> 类，内部用 list 存消息 dict。① 支持 <code>len()</code>、<code>box[i]</code>、<code>"user" in box</code>（判断有没有该角色的消息）、<code>for m in box</code>；② <code>__repr__</code> 只显示条数和最后一条的角色；③ 实现 <code>__add__</code> 把两个 MessageList 合并成新对象，类型不对返回 NotImplemented；④ 空列表在 <code>if box:</code> 里为假。每个功能写一行 assert 验证。`,
    ai: "我今天学了 Python 的魔术方法和鸭子类型。请你出 4 道题：先给一段使用自定义类的代码（涉及 repr/str、eq/hash、NotImplemented、bool/len），让我预测输出或报错，一次一题。我答完你点评，答错时提示我该去看哪个魔术方法，不要直接给答案。最后让我解释\"为什么 Python 需要 Protocol\"，并和 TS interface 对比。",
  },
  10: {
    goal: "分清可迭代对象和迭代器，会用 yield 写生成器做惰性、逐步产出的数据流，避开\"生成器只能用一次\"的坑",
    why: "Agent 运行是一步一步产出事件的，大模型流式输出是一段一段到达的，都是生成器的思路；M2 要用生成器模拟一次 Run，后面的 SSE 流式接口也用它",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>可迭代对象 iterable</td><td>能被 for 遍历的东西（list、dict、str、文件），实现了 __iter__</td></tr>
<tr><td>迭代器 iterator</td><td>真正"一个一个往外给"的对象，实现了 __next__，给完了抛 StopIteration</td></tr>
<tr><td>生成器 generator</td><td>带 yield 的函数返回的对象，是最省事的迭代器写法，相当于 JS 的 function*</td></tr>
<tr><td>yield</td><td>交出一个值并暂停，下次 next 时从这里继续</td></tr>
<tr><td>惰性 lazy</td><td>用到才算，不提前把所有结果算好放进内存</td></tr>
<tr><td>yield from</td><td>把另一个可迭代对象的元素逐个转交出去，相当于 JS 的 yield*</td></tr>
<tr><td>itertools</td><td>标准库里的迭代工具箱：islice、chain、batched 等</td></tr>
</table>
<p><b>结论</b>：for 循环背后就是"先 iter() 拿迭代器，再不停 next()，直到 StopIteration"。生成器函数用 yield 一次交出一个值，<b>按需计算、只能遍历一次</b>，特别适合流式数据和逐步执行的任务。</p>
<h4>1. for 循环背后发生了什么</h4>
<pre>for step in steps:          # 等价于下面这段
    print(step)

it = iter(steps)            # 调 steps.__iter__()，拿到迭代器
while True:
    try:
        step = next(it)     # 调 it.__next__()
    except StopIteration:   # 没有了就结束
        break
    print(step)</pre>
<table>
<tr><th></th><th>Python</th><th>JS</th></tr>
<tr><td>可迭代协议</td><td><code>__iter__()</code></td><td><code>[Symbol.iterator]()</code></td></tr>
<tr><td>取下一个</td><td><code>__next__()</code> 直接返回值</td><td><code>next()</code> 返回 <code>{ value, done }</code></td></tr>
<tr><td>结束信号</td><td>抛 <code>StopIteration</code> 异常</td><td><code>done: true</code></td></tr>
<tr><td>生成器</td><td><code>def f(): yield 1</code></td><td><code>function* f() { yield 1 }</code></td></tr>
<tr><td>委托</td><td><code>yield from other</code></td><td><code>yield* other</code></td></tr>
</table>
<ul>
<li><b>可迭代对象 ≠ 迭代器</b>：list 是可迭代对象，每次 <code>iter(list)</code> 都给一个新的迭代器，所以 list 能遍历无数次。迭代器的 <code>__iter__</code> 返回自己，用完就空了。</li>
<li>迭代器是有状态的：<code>it = iter([1, 2, 3])</code> 之后 <code>1 in it</code> 会消耗掉 1，接着 <code>list(it)</code> 只剩 [2, 3]。</li>
</ul>
<h4>2. 生成器：最省事的迭代器</h4>
<ul>
<li>函数里只要出现 <code>yield</code>，调用它就<b>不会执行函数体</b>，而是返回一个生成器对象。第一次 <code>next()</code> 才开始执行，跑到第一个 yield 暂停，局部变量全部保留。</li>
<li>函数执行完（或 return）就抛 StopIteration，return 的值放在 <code>StopIteration.value</code> 里，for 循环拿不到它。</li>
<li><b>只能用一次</b>：遍历完再遍历就是空的，不报错。这是最常见的 bug：把生成器传给两个函数，第二个拿到空数据。需要多次用就 <code>list(gen)</code> 存下来，或者每次重新调用生成器函数。</li>
<li>生成器表达式 <code>(x * x for x in nums)</code>：圆括号版推导式，不建列表。当唯一参数时括号可省：<code>sum(x * x for x in nums)</code>。</li>
</ul>
<h4>3. 为什么要惰性</h4>
<table>
<tr><th>场景</th><th>用 list</th><th>用生成器</th></tr>
<tr><td>读 2GB 日志文件</td><td>全读进内存可能爆掉</td><td><code>for line in open(path)</code> 文件对象本身就是迭代器，一次一行</td></tr>
<tr><td>分页拉取 1 万条记录</td><td>等全部拉完才能处理</td><td>拉一页 yield 一页，边拉边处理</td></tr>
<tr><td>无限序列（自增 ID）</td><td>做不到</td><td><code>while True: yield n</code>，配合 <code>islice</code> 取前 N 个</td></tr>
<tr><td>大模型流式输出</td><td>等完整回答才显示</td><td>每来一段 yield 一段，前端逐字显示</td></tr>
</table>
<h4>4. 进阶：yield from、send 和 itertools</h4>
<ul>
<li><code>yield from sub()</code>：把子生成器的值原样转交，还能拿到子生成器 return 的值。用来把一个大流程拆成几个小生成器组合。</li>
<li><code>gen.send(value)</code>：给暂停中的生成器传值，<code>x = yield y</code> 里的 x 就是传进来的值。第一次必须先 <code>next(gen)</code> 启动。这是早期 Python 协程的基础，今天了解即可，第 4 周的 async / await 是它的升级版。</li>
<li><code>itertools</code> 常用：<code>islice(it, 5)</code> 取前 5 个；<code>chain(a, b)</code> 首尾相接；<code>batched(it, 100)</code>（3.12 新增）每 100 个一批，做 Embedding 批量请求时非常好用。</li>
</ul>
<h4>在 YokeAgent 里用在哪</h4>
<p>M2 里 <code>execute(run)</code> 写成生成器，按顺序 yield <code>start → step × N → end</code> 事件：调用方可以一边执行一边打印、存库、推给前端，也可以在任意一步停止。第 9 周做流式对话时，把这里的 <code>def</code> 换成 <code>async def</code>、<code>for</code> 换成 <code>async for</code>，就是 FastAPI 的 SSE 流式响应。</p>
<p><b>面试这样答：</b>可迭代对象实现 __iter__，每次返回一个新的迭代器；迭代器实现 __next__，取完抛 StopIteration，for 循环就是在背后调用这两个方法。生成器是用 yield 实现迭代器的简便写法，调用时不执行，每次 next 运行到下一个 yield 暂停并保留状态，所以是惰性的、省内存，但只能遍历一次。适合大文件、分页、流式输出这类按需产生数据的场景。</p>`,
    code: {"file":"day10_generator.py","verified":true,"src":"# 第 10 天：迭代器与生成器 yield\nfrom collections.abc import Generator, Iterator\nfrom itertools import islice\n\n\n# 1. 手写迭代器协议：__iter__ 返回自己，__next__ 取下一个，没了就抛 StopIteration\nclass Countdown:\n    def __init__(self, start: int) -> None:\n        self.current = start\n\n    def __iter__(self) -> \"Countdown\":\n        return self\n\n    def __next__(self) -> int:\n        if self.current <= 0:\n            raise StopIteration\n        self.current -= 1\n        return self.current + 1\n\n\nprint(list(Countdown(3)))\n\n\n# 2. 生成器函数：带 yield 的函数，调用时不执行，返回一个生成器对象\ndef run_events(task: str, steps: int) -> Iterator[str]:\n    print(\"  [生成器开始执行]\")\n    yield f\"start {task}\"\n    for i in range(1, steps + 1):\n        yield f\"step {i}\"\n    yield \"end\"\n    print(\"  [生成器执行完毕]\")\n\n\ngen = run_events(\"写周报\", 2)\nprint(\"调用后还没执行，类型：\", type(gen).__name__)\nprint(next(gen))  # 执行到第一个 yield 暂停\nprint(next(gen))\nfor event in gen:  # for 会自动处理 StopIteration\n    print(event)\n\n# 3. 生成器只能遍历一次，第二次是空的\nprint(\"第二次遍历：\", list(gen))\n\n\n# 4. 惰性：无限序列也没问题，要多少取多少\ndef ids() -> Iterator[int]:\n    n = 0\n    while True:\n        n += 1\n        yield n\n\n\nprint(list(islice(ids(), 5)))\n\n\n# 5. yield from：把另一个可迭代对象的元素逐个转交出去\ndef all_events() -> Iterator[str]:\n    yield from [\"queued\"]\n    yield from run_events(\"查资料\", 1)\n\n\nprint([e for e in all_events()])\n\n# 6. 生成器表达式：圆括号，不会一次生成整个列表\nsquares = (n * n for n in range(10))\nprint(type(squares).__name__, sum(x for x in squares if x % 2 == 0))\n\n# 7. send：给暂停的生成器传值，yield 表达式的结果就是传进来的值\ndef accumulator() -> Generator[int, int, None]:\n    total = 0\n    while True:\n        value = yield total\n        total += value\n\n\nacc = accumulator()\nnext(acc)  # 先启动到第一个 yield\nprint(acc.send(10), acc.send(5))","run":"python day10_generator.py","output":"[3, 2, 1]\n调用后还没执行，类型： generator\n  [生成器开始执行]\nstart 写周报\nstep 1\nstep 2\nend\n  [生成器执行完毕]\n第二次遍历： []\n[1, 2, 3, 4, 5]\n  [生成器开始执行]\n  [生成器执行完毕]\n['queued', 'start 查资料', 'step 1', 'end']\ngenerator 120\n10 15"},
    quiz: [
      {"code":"g = (x for x in range(3))\nprint(list(g), list(g))","opts":["[0, 1, 2] [0, 1, 2]","[0, 1, 2] []","TypeError"],"ans":1,"explain":"生成器只能遍历一次，第二次是空的，而且不会报错。"},
      {"code":"def gen():\n    print(\"A\")\n    yield 1\n\ng = gen()\nprint(\"C\")\nprint(next(g))","opts":["A C 1（各占一行）","C A 1（各占一行）","C 1（各占一行）"],"ans":1,"explain":"调用 gen() 不执行函数体，next 时才运行到 yield，所以先打印 C。"},
      {"code":"it = iter([1, 2, 3])\nprint(1 in it, list(it))","opts":["True [1, 2, 3]","True [2, 3]","False []"],"ans":1,"explain":"in 会从迭代器里一个个取，找到 1 就停，1 已经被消耗掉了。"},
      {"code":"from itertools import batched\nprint(list(batched(\"abcde\", 2)))","opts":["[('a', 'b'), ('c', 'd'), ('e',)]","[('a', 'b'), ('c', 'd')]","['ab', 'cd', 'e']"],"ans":0,"explain":"batched 每 n 个打包成 tuple，最后不够的也保留。3.12 新增。"},
    ],
    recall: [
      ["可迭代对象和迭代器有什么区别？","可迭代对象实现 __iter__，每次返回新迭代器，可以反复遍历；迭代器实现 __next__，有状态，用完就空。"],
      ["生成器有什么特点？适合什么场景？","调用时不执行，next 时运行到下一个 yield 暂停并保留状态；惰性、省内存、只能用一次。适合大文件、分页、流式输出。"],
      ["for 循环在背后做了什么？","先 iter(x) 拿迭代器，再反复 next()，捕获 StopIteration 后结束。"],
    ],
    task: `写 <code>stream_demo.py</code>：① 写生成器 <code>fake_llm_stream(text: str, size: int)</code>，把一段回答每 size 个字 yield 一次，模拟大模型流式输出；② 写生成器 <code>with_index(stream)</code>，在每段前加序号，用 <code>yield from</code> 或 for 实现；③ 用 <code>itertools.islice</code> 只取前 3 段打印；④ 演示一次"生成器被用了两次第二次是空的"，再改成正确写法。`,
    ai: "我今天学了 Python 的迭代器和生成器，我熟悉 JS 的 function* 和 Symbol.iterator。请你出 3 道\"预测执行顺序 / 输出\"的题（涉及生成器暂停恢复、只能遍历一次、yield from），一次一道。我答完你点评，答错时提示我画出每次 next 时代码停在哪一行，不要直接给答案。最后问我\"生成器和 async 生成器在流式接口里分别怎么用\"。",
  },
  11: {
    goal: "理解闭包和延迟绑定，能手写普通装饰器、带参数的装饰器和注册型装饰器，说清多个装饰器的执行顺序",
    why: "FastAPI 的 @app.get、Agent 框架的 @tool、重试和限流都是装饰器；\"手写一个带参数的重试装饰器\"是 Python 面试的经典手写题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>闭包 closure</td><td>内层函数记住了外层函数的变量，外层函数返回后还能用，和 JS 完全一样</td></tr>
<tr><td>延迟绑定 late binding</td><td>闭包记住的是<b>变量</b>，调用时才去读它当时的值，不是创建时的值</td></tr>
<tr><td>装饰器 decorator</td><td>接收一个函数、返回一个新函数的函数；@deco 是语法糖</td></tr>
<tr><td>高阶函数</td><td>参数或返回值是函数的函数，装饰器就是高阶函数</td></tr>
<tr><td>functools.wraps</td><td>把原函数的名字、文档复制到包装函数上，避免"改头换面"</td></tr>
<tr><td>注册型装饰器</td><td>不包装函数，只是把函数登记到某个表里再原样返回，如 @app.get、@tool</td></tr>
<tr><td>lru_cache</td><td>标准库自带的缓存装饰器，相同参数直接返回上次结果</td></tr>
</table>
<p><b>结论</b>：<code>@deco</code> 放在函数上面，等价于定义完之后执行 <code>fn = deco(fn)</code>。装饰器就是前端熟悉的<b>高阶函数 / React HOC</b>，只是 Python 给了一个专门的语法，而且<b>在定义函数时（通常是 import 时）就执行</b>。</p>
<h4>1. 闭包和延迟绑定</h4>
<ul>
<li>闭包和 JS 一样：<code>make_counter()</code> 返回的 <code>inc</code> 记住了 count，改它要写 <code>nonlocal count</code>（第 4 天）。</li>
<li><b>延迟绑定坑</b>：<code>[lambda: i for i in range(3)]</code> 三个函数调用结果都是 2。因为它们记住的是同一个变量 i，调用时循环早已结束，i 停在 2。</li>
<li>JS 里 <code>for (var i ...)</code> 有同样的问题，<code>let</code> 每轮新建绑定所以没问题。<b>Python 没有 let</b>，修法是用默认参数在创建时"拍快照"：<code>lambda i=i: i</code>，或者用 <code>functools.partial</code>。</li>
<li>这个坑在 Agent 代码里很常见：循环里给每个工具生成回调函数，结果所有回调都指向最后一个工具。</li>
</ul>
<h4>2. 装饰器的三种写法</h4>
<pre># ① 最基本的包装型：在调用前后加逻辑
def log_call(fn):
    @functools.wraps(fn)
    def wrapper(*args, **kwargs):
        print("调用", fn.__name__)
        return fn(*args, **kwargs)
    return wrapper

# ② 带参数：多一层，先接参数，返回真正的装饰器
def retry(times):
    def decorator(fn):
        @functools.wraps(fn)
        def wrapper(*args, **kwargs):
            ...  # 失败就重试 times 次
        return wrapper
    return decorator

@retry(times=3)        # 先执行 retry(3) 得到 decorator，再 decorator(fn)
def web_search(q): ...

# ③ 注册型：不包装，只登记
TOOLS = {}
def tool(fn):
    TOOLS[fn.__name__] = fn
    return fn</pre>
<ul>
<li>wrapper 用 <code>*args, **kwargs</code> 接收并原样透传，这样能装饰任何签名的函数（第 4 天学的就用在这里）。</li>
<li><b>一定加 <code>@functools.wraps(fn)</code></b>：不加的话被装饰后的函数 <code>__name__</code> 变成 "wrapper"、docstring 丢失。注册表按名字登记、日志打印函数名、FastAPI 根据签名生成文档都会出错。</li>
<li>带参数和不带参数的区别只看 <code>@</code> 后面：<code>@retry(times=3)</code> 有括号，说明 retry 是"返回装饰器的函数"。</li>
</ul>
<h4>3. 多个装饰器的顺序（必考）</h4>
<pre>@tool          # 第 3 个装饰，拿到的是已经包了两层的函数
@log_call      # 第 2 个装饰
@retry(3)      # 第 1 个装饰，离函数最近
def web_search(q): ...
# 等价于：web_search = tool(log_call(retry(3)(web_search)))</pre>
<p><b>装饰时从下往上，调用时从外往里</b>。像洋葱：retry 在最里层，log 在外面，所以日志只打一次，重试在日志里面发生；如果把 log_call 放到 retry 下面，每次重试都会打一条日志。</p>
<h4>4. 装饰器什么时候执行</h4>
<ul>
<li>装饰器在 <b>def 语句执行时</b>运行，也就是模块被 import 时，而不是函数被调用时。</li>
<li>所以注册型装饰器有个隐含前提：<b>定义工具的模块必须被 import 过</b>，工具才会出现在注册表里。这就是为什么 YokeAgent 要在 <code>tools/__init__.py</code> 里统一 import 所有工具模块。FastAPI 的路由也是同理。</li>
</ul>
<h4>5. 和前端对照，以及常见内置装饰器</h4>
<table>
<tr><th>Python</th><th>前端</th></tr>
<tr><td>函数装饰器</td><td>高阶函数 <code>withRetry(fn)</code>、React HOC <code>withAuth(Page)</code></td></tr>
<tr><td>装饰类、方法</td><td>TS / ES 装饰器（只能用在 class 和成员上，Python 能用在任何函数上）</td></tr>
<tr><td><code>@functools.lru_cache</code></td><td><code>useMemo</code> / lodash.memoize</td></tr>
<tr><td><code>@app.get("/runs")</code></td><td>Express 的 <code>app.get("/runs", handler)</code></td></tr>
</table>
<p>本周已经见过的内置装饰器：<code>@property</code>、<code>@classmethod</code>、<code>@dataclass</code>、<code>@total_ordering</code>，明天还有 <code>@contextmanager</code>。给装饰器写精确的类型注解要用 <code>ParamSpec</code>，第 3 周学泛型时补上。</p>
<h4>在 YokeAgent 里用在哪</h4>
<p><code>@tool</code> 把函数注册进工具表，并从函数名、docstring、类型注解生成给模型看的工具描述；<code>@retry</code> 包住调用外部 API 的工具，只对网络类错误重试；后面还会有 <code>@trace</code> 记录每次工具调用的参数和耗时。</p>
<p><b>面试这样答：</b>装饰器是接收函数返回新函数的高阶函数，@deco 等价于 fn = deco(fn)，在函数定义时执行。包装函数用 *args、**kwargs 透传参数，并用 functools.wraps 保留原函数的元信息。带参数的装饰器多一层，先接收参数再返回装饰器。多个装饰器从下往上装饰、从外往里执行。闭包记住的是变量而不是值，循环里创建闭包要用默认参数绑定当前值。</p>`,
    code: {"file":"day11_decorator.py","verified":true,"src":"# 第 11 天：闭包与装饰器\nimport functools\nfrom collections.abc import Callable\nfrom typing import Any\n\n# 1. 闭包的经典坑：循环里的 lambda 记住的是变量，不是当时的值\nlate = [lambda: i for i in range(3)]\nbound = [lambda i=i: i for i in range(3)]  # 用默认参数把当时的值\"拍个快照\"\nprint([f() for f in late], [f() for f in bound])\n\n# 2. 装饰器 = 接收函数、返回新函数的高阶函数；@tool 等价于 fn = tool(fn)\nTOOLS: dict[str, Callable[..., Any]] = {}\n\n\ndef tool(fn: Callable[..., Any]) -> Callable[..., Any]:\n    TOOLS[fn.__name__] = fn  # 注册后原样返回，不包装\n    return fn\n\n\n# 3. 带参数的装饰器 = 三层：参数 -> 装饰器 -> 包装函数\ndef retry(times: int) -> Callable[[Callable[..., Any]], Callable[..., Any]]:\n    def decorator(fn: Callable[..., Any]) -> Callable[..., Any]:\n        @functools.wraps(fn)  # 保留原函数的 __name__ / __doc__\n        def wrapper(*args: Any, **kwargs: Any) -> Any:\n            for attempt in range(1, times + 1):\n                try:\n                    return fn(*args, **kwargs)\n                except ConnectionError as e:\n                    print(f\"  第 {attempt} 次失败：{e}\")\n            raise RuntimeError(f\"{fn.__name__} 重试 {times} 次仍失败\")\n\n        return wrapper\n\n    return decorator\n\n\ndef log_call(fn: Callable[..., Any]) -> Callable[..., Any]:\n    @functools.wraps(fn)\n    def wrapper(*args: Any, **kwargs: Any) -> Any:\n        print(f\"→ 调用 {fn.__name__}，参数 {args}\")\n        return fn(*args, **kwargs)\n\n    return wrapper\n\n\ncalls = {\"n\": 0}  # 用来模拟\"前两次网络失败，第三次成功\"\n\n\n@tool  # 最外层：最后装饰，拿到的是已经包了 retry 和 log 的函数\n@log_call\n@retry(times=3)  # 最里层：最先装饰\ndef web_search(query: str) -> str:\n    \"\"\"搜索网页\"\"\"\n    calls[\"n\"] += 1\n    if calls[\"n\"] < 3:\n        raise ConnectionError(\"网络抖动\")\n    return f\"关于 {query} 的 5 条结果\"\n\n\nprint(web_search(\"uv 是什么\"))\nprint(list(TOOLS), web_search.__name__, web_search.__doc__)\n\n\n@retry(times=2)\ndef always_fail() -> None:\n    raise ConnectionError(\"服务挂了\")\n\n\ntry:\n    always_fail()\nexcept RuntimeError as e:\n    print(\"RuntimeError:\", e)","run":"python day11_decorator.py","output":"[2, 2, 2] [0, 1, 2]\n→ 调用 web_search，参数 ('uv 是什么',)\n  第 1 次失败：网络抖动\n  第 2 次失败：网络抖动\n关于 uv 是什么 的 5 条结果\n['web_search'] web_search 搜索网页\n  第 1 次失败：服务挂了\n  第 2 次失败：服务挂了\nRuntimeError: always_fail 重试 2 次仍失败"},
    quiz: [
      {"code":"fs = [lambda: i for i in range(3)]\nprint([f() for f in fs])","opts":["[0, 1, 2]","[2, 2, 2]","[3, 3, 3]"],"ans":1,"explain":"三个 lambda 记住的是同一个变量 i，调用时 i 已经是 2。用 lambda i=i: i 修复。"},
      {"code":"def deco(fn):\n    print(\"装饰\", fn.__name__)\n    return fn\n\n@deco\ndef a():\n    print(\"运行 a\")\n\nprint(\"开始\")\na()","opts":["开始 / 装饰 a / 运行 a","装饰 a / 开始 / 运行 a","开始 / 运行 a"],"ans":1,"explain":"装饰器在 def 执行时就运行，比\"开始\"更早。"},
      {"code":"def tag(name):\n    def deco(fn):\n        def w():\n            return f\"<{name}>{fn()}</{name}>\"\n        return w\n    return deco\n\n@tag(\"b\")\n@tag(\"i\")\ndef hi():\n    return \"hi\"\n\nprint(hi())","opts":["<i><b>hi</b></i>","<b><i>hi</i></b>","<b>hi</b>"],"ans":1,"explain":"从下往上装饰：先包 i，再在外面包 b；调用时从外往里。"},
      {"code":"接上题，print(hi.__name__) 输出？","opts":["hi","w","deco"],"ans":1,"explain":"没用 functools.wraps，被装饰后的函数就是内部的 w。"},
    ],
    recall: [
      ["装饰器的本质是什么？什么时候执行？","接收函数返回新函数的高阶函数，@deco 等价于 fn = deco(fn)；在 def 执行时（通常是 import 时）运行。"],
      ["为什么要用 functools.wraps？","保留原函数的 __name__、__doc__、签名等元信息，否则注册表、日志、文档生成都会拿到 wrapper。"],
      ["多个装饰器的执行顺序？","装饰时从下往上（离函数最近的先装饰），调用时从外往里，像洋葱。"],
    ],
    task: `写 <code>tool_decorators.py</code>：① 写注册型装饰器 <code>@tool</code>，把函数登记到 <code>TOOLS</code>，同时记录它的 docstring 作为描述；② 写带参数的 <code>@timeout_budget(max_calls: int)</code>，同一个函数调用超过 max_calls 次就抛异常（用闭包计数）；③ 写 <code>@log_call</code> 打印函数名和参数；④ 三个叠在一个工具上，调换 log_call 和 timeout_budget 的顺序，观察输出差别，并在注释里解释。`,
    ai: "我今天学了 Python 闭包和装饰器。请你像面试官一样让我现场手写一个带参数的重试装饰器 retry(times, exceptions)：只对指定异常重试，最终失败时抛出最后一次的异常，并保留原函数元信息。我贴出代码后，你逐条指出问题（有没有 wraps、异常有没有被吞、参数透传是否完整），只给提示不给答案。然后追问\"多个装饰器的执行顺序\"和\"装饰器在什么时候执行\"。",
  },
  12: {
    goal: "掌握 Python 异常体系和 try / except / else / finally，会自定义业务异常、用 raise from 保留原因，能用类和 @contextmanager 写上下文管理器",
    why: "Agent 要在沙箱、数据库事务、锁、临时文件这些资源用完后保证释放，靠的就是 with；异常分层决定了\"哪些错误重试、哪些直接失败\"，面试常追问 CancelledError 为什么不是 Exception",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>BaseException / Exception</td><td>所有异常的根是 BaseException；业务代码只捕获它的子类 Exception</td></tr>
<tr><td>raise ... from e</td><td>抛新异常时挂上原始原因，相当于 JS 的 new Error(msg, { cause: e })</td></tr>
<tr><td>上下文管理器</td><td>实现了 __enter__ / __exit__ 的对象，配合 with 使用，保证收尾代码一定执行</td></tr>
<tr><td>@contextmanager</td><td>用一个带 yield 的生成器函数写上下文管理器，yield 前是进入，后是退出</td></tr>
<tr><td>EAFP</td><td>"先做了再说，出错再处理"，Python 推荐的风格，对应 LBYL "先检查再做"</td></tr>
<tr><td>ExceptionGroup</td><td>3.11 新增，一次装多个异常，配合 except* 使用，并发任务里会遇到</td></tr>
</table>
<p><b>结论</b>：<b>业务异常自己建一棵继承树，调用方按层级捕获；资源一律用 with 管理</b>，不管中间有没有异常，__exit__ 都会执行。with 就是把 try / finally 封装成可复用的对象。</p>
<h4>1. 异常体系（只记关键分支）</h4>
<pre>BaseException
├── SystemExit              # sys.exit() 抛的
├── KeyboardInterrupt       # Ctrl + C
├── GeneratorExit
├── asyncio.CancelledError  # 3.8 起在这里，不在 Exception 下面
└── Exception               # 业务代码只捕获这一支
    ├── ValueError / TypeError / KeyError / IndexError
    ├── OSError → FileNotFoundError, ConnectionError, TimeoutError
    └── YokeError（自己定义的根）→ ToolError, BudgetExceeded …</pre>
<ul>
<li><code>except Exception</code> 故意接不住 Ctrl+C 和协程取消：如果 Agent 的工具代码写了 <code>except Exception: pass</code>，用户点"停止"时取消信号不会被吞掉，任务能正常停下。这就是 CancelledError 被移出 Exception 的原因。</li>
<li><b>永远不要写裸的 <code>except:</code></b>，它连 KeyboardInterrupt 都会吞掉。</li>
</ul>
<h4>2. try 的完整形态</h4>
<table>
<tr><th>块</th><th>什么时候执行</th><th>JS 对应</th></tr>
<tr><td><code>try</code></td><td>正常执行</td><td>try</td></tr>
<tr><td><code>except X as e</code></td><td>抛了 X（或子类）时，可以写多个，从上到下匹配第一个</td><td>catch（只能一个，要自己 instanceof）</td></tr>
<tr><td><code>else</code></td><td>try 没抛异常时，放"只在成功后才做"的代码，避免被误捕获</td><td>无</td></tr>
<tr><td><code>finally</code></td><td>无论如何都执行，包括 try 里 return 了</td><td>finally</td></tr>
</table>
<ul>
<li>try 里 return 了，finally 仍然会在返回前执行；finally 里如果也 return，会覆盖 try 的返回值（别这么写）。</li>
<li><code>except ... as e</code> 的 e 在块结束后会被删除，块外再用 e 是 NameError。要保留就赋给别的变量。</li>
<li>在 except 里原样往上抛用 <code>raise</code>（不带参数），能保留完整调用栈。</li>
</ul>
<h4>3. 自定义异常与 raise from</h4>
<ul>
<li>每个项目定义一个根异常（<code>class YokeError(Exception)</code>），下面按含义分子类。调用方可以 <code>except ToolError</code> 精确处理，也可以 <code>except YokeError</code> 兜底，不会误捕获第三方库的异常。</li>
<li>把底层异常翻译成业务异常时用 <code>raise ToolError(...) from e</code>：原异常存进 <code>__cause__</code>，日志里会显示 "The above exception was the direct cause of…"，排查时两层都能看到。</li>
<li>不写 from 时 Python 也会把原异常存进 <code>__context__</code>，但提示语是 "During handling of the above exception, another exception occurred"，看起来像处理过程又出了 bug。想刻意隐藏原因就写 <code>from None</code>。</li>
<li>Python 偏好 <b>EAFP</b>：直接 <code>d[key]</code> 然后 <code>except KeyError</code>，而不是先 <code>if key in d</code>。在并发场景里"先检查再做"之间状态可能已经变了，EAFP 更安全。</li>
</ul>
<h4>4. with 和上下文管理器</h4>
<pre>with Sandbox("a") as box:   # 1. 调 __enter__()，返回值赋给 box
    ...                     # 2. 执行代码块
                            # 3. 不管有没有异常，都调 __exit__(类型, 异常, 栈)</pre>
<ul>
<li><code>__exit__</code> 收到异常信息；<b>返回 True 表示"这个异常我处理了"</b>，异常就不会往外抛。大多数情况应返回 False / None，让异常继续传播。</li>
<li><code>@contextmanager</code> 写法更短：yield 之前是 enter，yield 的值给 as，yield 之后是 exit。<b>yield 必须包在 try / finally 里</b>，否则代码块抛异常时 yield 后面的清理代码不会执行，资源就泄漏了。</li>
<li>标准库里的现成工具：<code>open()</code> 文件、<code>threading.Lock()</code>、<code>tempfile.TemporaryDirectory()</code>、<code>contextlib.suppress(异常)</code> 忽略指定异常、<code>contextlib.ExitStack</code> 动态管理不定数量的资源。</li>
<li>前端对照：TS 5.2 的 <code>using res = getResource()</code> 配合 <code>Symbol.dispose</code>，作用域结束自动释放，就是借鉴的 with。</li>
</ul>
<h4>5. 3.11 的 ExceptionGroup（了解）</h4>
<p>并发跑多个任务时可能同时失败好几个，<code>ExceptionGroup</code> 把它们装在一起，用 <code>except* ToolError</code> 按类型分别处理。第 4 周的 <code>asyncio.TaskGroup</code> 会直接抛它，到时候细讲。</p>
<h4>在 YokeAgent 里用在哪</h4>
<p>工具执行包在 <code>with sandbox(run_id):</code> 里，退出时一定清理临时目录和子进程；数据库事务用 <code>with session.begin():</code>，异常自动回滚；工具报错统一翻译成 <code>ToolError</code>，执行器据此决定"回传给模型重试"还是"直接失败"，而 CancelledError 永远不吞，保证用户能随时停止。</p>
<p><b>面试这样答：</b>Python 异常的根是 BaseException，业务代码只捕获 Exception，KeyboardInterrupt 和 asyncio.CancelledError 不在 Exception 下面，避免被通用捕获吞掉。try 的 else 在没有异常时执行，finally 总会执行。项目里定义一个根业务异常再分子类，转换底层异常时用 raise from 保留原因。资源用 with 管理，__enter__ 获取，__exit__ 在任何情况下释放，返回 True 会吞掉异常；用 contextmanager 写时要把 yield 放进 try / finally。</p>`,
    code: {"file":"day12_context.py","verified":true,"src":"# 第 12 天：上下文管理器 with 与异常体系\nimport asyncio\nfrom collections.abc import Iterator\nfrom contextlib import contextmanager, suppress\n\n\n# 1. 自定义异常体系：业务异常都继承一个根，调用方可以按层级捕获\nclass YokeError(Exception): ...  # YokeAgent 所有业务异常的基类\n\n\nclass ToolError(YokeError): ...\n\n\nclass BudgetExceeded(YokeError): ...\n\n\n# 2. try / except / else / finally 的执行顺序\nfor b in (3, 0):\n    try:\n        result = 6 // b\n    except ZeroDivisionError:\n        print(\"  except：除数为 0\")\n    else:\n        print(\"  else：没出错才执行，结果\", result)\n    finally:\n        print(\"  finally：无论如何都执行\")\n\n\n# 3. raise ... from：把底层异常包成业务异常，保留原始原因（类似 JS 的 new Error(msg, { cause })）\ndef call_tool(name: str) -> str:\n    try:\n        return {\"search\": \"ok\"}[name]\n    except KeyError as e:\n        raise ToolError(f\"工具 {name} 未注册\") from e\n\n\ntry:\n    call_tool(\"shell\")\nexcept YokeError as e:  # 捕获基类，子类都能接住\n    print(type(e).__name__, \"|\", e, \"| 原因：\", repr(e.__cause__))\n\n\n# 4. 类写法的上下文管理器：__enter__ 进入，__exit__ 一定会执行\nclass Sandbox:\n    def __init__(self, name: str) -> None:\n        self.name = name\n\n    def __enter__(self) -> \"Sandbox\":\n        print(f\"  创建沙箱 {self.name}\")\n        return self  # 返回值就是 as 后面的变量\n\n    def __exit__(self, exc_type: type[BaseException] | None, *_: object) -> bool:\n        print(f\"  销毁沙箱 {self.name}，异常：{exc_type.__name__ if exc_type else None}\")\n        return exc_type is BudgetExceeded  # 返回 True 表示\"异常我处理了，别往外抛\"\n\n\nwith Sandbox(\"a\") as box:\n    print(\"  在沙箱里运行\", box.name)\nwith Sandbox(\"b\"):\n    raise BudgetExceeded(\"超出预算\")  # 被 __exit__ 吞掉\nprint(\"BudgetExceeded 被吞掉，程序继续\")\n\n\n# 5. 生成器写法：yield 之前是 enter，之后（放 finally 里）是 exit\n@contextmanager\ndef run_scope(run_id: str) -> Iterator[list[str]]:\n    logs: list[str] = [f\"open {run_id}\"]\n    try:\n        yield logs\n    finally:\n        logs.append(f\"close {run_id}\")\n        print(\"  run_scope 日志：\", logs)\n\n\nwith suppress(ToolError), run_scope(\"r1\") as logs:  # suppress：指定的异常直接忽略\n    logs.append(\"step 1\")\n    call_tool(\"shell\")\n# 6. except Exception 接不住 Ctrl+C 和协程取消，这是故意的设计\nprint(\"KeyboardInterrupt 是 Exception 子类吗？\", issubclass(KeyboardInterrupt, Exception))\nprint(\"CancelledError 是 Exception 子类吗？\", issubclass(asyncio.CancelledError, Exception))","run":"python day12_context.py","output":"  else：没出错才执行，结果 2\n  finally：无论如何都执行\n  except：除数为 0\n  finally：无论如何都执行\nToolError | 工具 shell 未注册 | 原因： KeyError('shell')\n  创建沙箱 a\n  在沙箱里运行 a\n  销毁沙箱 a，异常：None\n  创建沙箱 b\n  销毁沙箱 b，异常：BudgetExceeded\nBudgetExceeded 被吞掉，程序继续\n  run_scope 日志： ['open r1', 'step 1', 'close r1']\nKeyboardInterrupt 是 Exception 子类吗？ False\nCancelledError 是 Exception 子类吗？ False"},
    quiz: [
      {"code":"def f():\n    try:\n        return \"try\"\n    finally:\n        print(\"finally\")\n\nprint(f())","opts":["只输出 try","先 finally 后 try（两行）","先 try 后 finally（两行）"],"ans":1,"explain":"return 之前会先执行 finally，所以先打印 finally，再打印返回值。"},
      {"code":"@contextmanager\ndef scope():\n    print(\"open\")\n    yield\n    print(\"close\")\n\ntry:\n    with scope():\n        raise ValueError(\"x\")\nexcept ValueError:\n    print(\"caught\")","opts":["open / close / caught","open / caught","open / close"],"ans":1,"explain":"异常在 yield 处抛出，yield 后面的代码没执行。要把 yield 包进 try / finally 才能保证 close。"},
      {"code":"try:\n    1 / 0\nexcept ZeroDivisionError as e:\n    pass\nprint(e)","opts":["division by zero","NameError: name 'e' is not defined","None"],"ans":1,"explain":"except 块结束时 e 会被删除，避免异常对象和调用栈形成循环引用。"},
      {"code":"Agent 工具代码里写了 except Exception: pass，用户点击\"停止\"触发 asyncio.CancelledError，会怎样？","opts":["被吞掉，任务继续运行","不会被捕获，取消正常生效","程序崩溃"],"ans":1,"explain":"CancelledError 从 3.8 起继承 BaseException，except Exception 接不住它。"},
    ],
    recall: [
      ["为什么 CancelledError 和 KeyboardInterrupt 不继承 Exception？","防止业务代码的 except Exception 把\"停止 / 取消\"信号吞掉，让任务能可靠地被终止。"],
      ["raise X from e 有什么用？","把原始异常存进 __cause__，日志里同时显示两层原因；把底层异常翻译成业务异常时使用。"],
      ["with 背后发生了什么？@contextmanager 要注意什么？","进入调 __enter__，退出无论是否异常都调 __exit__，返回 True 会吞异常；生成器写法要把 yield 包进 try / finally。"],
    ],
    task: `写 <code>run_guard.py</code>：① 定义 <code>YokeError</code> → <code>ToolError</code>、<code>BudgetExceeded</code> 异常树；② 用 <code>@contextmanager</code> 写 <code>run_guard(run_id: str, budget: int)</code>：进入时打印开始，退出时一定打印"清理 run_id"，代码块里抛 BudgetExceeded 时记录并吞掉，其他异常继续往外抛；③ 写一个函数把 KeyError 翻译成 ToolError（用 raise from），在 with 里调用它，验证异常能传出来且 <code>__cause__</code> 是 KeyError；④ 去掉 try / finally 再跑一次，观察"清理"那行是否消失。`,
    ai: "我今天学了 Python 的异常体系和上下文管理器。请你给我 3 段有问题的代码（裸 except、contextmanager 没有 try/finally、在 except 里 raise e 丢栈、__exit__ 错误地返回 True 等），一次一段，让我找出问题并说明后果。我回答后你点评，答不全时提示我从\"资源有没有释放、异常有没有被吞\"两个角度想，不要直接给答案。最后问我\"为什么 CancelledError 不继承 Exception\"。",
  },
  13: {
    goal: "项目日 M2：用 dataclass 定义 Agent / Task / Run / Step 四个领域模型，用生成器模拟一次运行逐步产出事件，并写测试覆盖步数上限",
    why: "这四个模型是 YokeAgent 的核心，后面的数据库表、Trace、回放、前端事件流都围绕它们展开；面试讲项目时，\"一次 Run 由多个 Step 组成\"是讲清 Agent 平台的起点",
    theory: `
<p>今天是<b>项目日（3 小时）</b>，把本周的 dataclass、魔术方法、生成器、异常用到 YokeAgent 里。验收标准：</p>
<table>
<tr><th>验收标准</th><th>怎么自查</th></tr>
<tr><td>4 个模型有类型注解和合理默认值</td><td>只传必填字段就能创建对象；可变默认值全部用 default_factory</td></tr>
<tr><td>生成器按顺序产出 start → step × N → end 事件</td><td>测试断言事件类型列表</td></tr>
<tr><td>测试覆盖：步数超过上限时停止</td><td>pytest 参数化几种计划长度，超过上限的状态是 stopped</td></tr>
<tr><td>模型可以转成 dict 打印</td><td><code>asdict(run)</code> 能 <code>json.dumps</code></td></tr>
</table>
<h4>第 1 步：先画模型关系（20 分钟）</h4>
<table>
<tr><th>模型</th><th>是什么</th><th>关键字段</th><th>可变吗</th></tr>
<tr><td>Agent</td><td>一个智能体的配置（用哪个模型、能用哪些工具、最多几步）</td><td>name, model, tools, max_steps</td><td>不可变，<code>frozen=True</code></td></tr>
<tr><td>Task</td><td>用户交给它的一件事</td><td>id, prompt, plan</td><td>可变</td></tr>
<tr><td>Run</td><td>Agent 执行某个 Task 的一次运行，同一个 Task 可以跑多次</td><td>id, agent, task, status, steps</td><td>可变，状态会流转</td></tr>
<tr><td>Step</td><td>Run 里的一步（一次思考或一次工具调用）</td><td>index, action, output</td><td>可变</td></tr>
</table>
<p>关系：<b>Agent + Task → Run（1 对多）→ Step（1 对多）</b>。先在 README 或 docs 里画出来，再写代码。现在 Task 里的 <code>plan</code> 是"模拟模型想做的动作"，第 17 周接入真实模型后由 LLM 每一步决定。</p>
<h4>第 2 步：写模型（40 分钟）</h4>
<p>新建 <code>src/yoke_agent/models.py</code>，只放模型，不 import 项目里的其他模块（它是最底层，谁都能用它）：</p>
<ul>
<li>状态用 <code>StrEnum</code>（3.11+）：<code>RunStatus.SUCCEEDED == "succeeded"</code> 为 True，转 JSON 直接是字符串。状态先定 4 个：pending → running → succeeded / stopped，第 8 周再加 failed 和重试。</li>
<li>Agent 用 <code>@dataclass(frozen=True)</code>，tools 用 <code>tuple[str, ...]</code> 而不是 list，这样整个对象真正不可变、可哈希。</li>
<li><code>steps: list[Step] = field(default_factory=list)</code>，<b>坑</b>：写成 <code>= []</code> 定义类时就会报错（第 8 天）。</li>
<li>字段顺序：没默认值的在前，有默认值的在后。</li>
</ul>
<h4>第 3 步：写生成器执行器（40 分钟）</h4>
<p>新建 <code>src/yoke_agent/runtime/executor.py</code>，实现 <code>execute(run) -&gt; Iterator[dict]</code>（完整代码见下方，演示时把两部分放在一个文件里）：</p>
<ul>
<li>进入时把状态改成 running，yield start 事件；每执行一步 yield 一个 step 事件；结束时改状态并 yield end 事件。</li>
<li><b>步数上限</b>：第 i 步超过 <code>agent.max_steps</code> 时，状态改成 stopped，yield 带 <code>reason: "max_steps"</code> 的 end 事件后 <code>return</code>。这是 Agent 平台防止死循环烧钱的第一道闸。</li>
<li>事件是普通 dict（<code>{"type": "step", **asdict(step)}</code>），状态用 <code>.value</code> 放字符串，方便直接 json.dumps 推给前端。</li>
<li><b>坑</b>：生成器是惰性的，只调用 <code>execute(run)</code> 不遍历，什么都不会发生，run.status 还是 pending。测试里要 <code>list(execute(run))</code> 把它跑完。</li>
</ul>
<h4>第 4 步：写测试（40 分钟）</h4>
<pre>import json
from dataclasses import asdict

import pytest

from yoke_agent.models import Agent, Run, RunStatus, Task
from yoke_agent.runtime.executor import execute


def make_run(plan: list[str], max_steps: int = 3) -&gt; Run:
    return Run("r1", Agent("tester", max_steps=max_steps), Task("t1", "demo", plan))


def test_events_in_order() -&gt; None:
    run = make_run(["search", "read"])
    assert [e["type"] for e in execute(run)] == ["start", "step", "step", "end"]
    assert run.status == RunStatus.SUCCEEDED


@pytest.mark.parametrize("plan_len", [3, 4, 10])
def test_stop_when_exceed_max_steps(plan_len: int) -&gt; None:
    run = make_run(["search"] * plan_len, max_steps=3)
    events = list(execute(run))
    assert len(run.steps) == 3
    if plan_len &gt; 3:
        assert run.status == RunStatus.STOPPED
        assert events[-1]["reason"] == "max_steps"


def test_run_to_dict_is_json_serializable() -&gt; None:
    run = make_run(["search"])
    list(execute(run))
    assert json.loads(json.dumps(asdict(run)))["status"] == "succeeded"</pre>
<ul>
<li>边界值一定要测：<b>正好等于上限</b>（3 步、上限 3）应该成功，超过 1 步就停止。</li>
<li><code>@pytest.mark.parametrize</code> 一个测试跑多组数据，第 3 周细讲，今天照着用。</li>
<li>跑 <code>uv run pytest -q</code> 和 <code>uv run ruff check .</code>，都要通过。</li>
</ul>
<h4>第 5 步：转 dict 和打印（20 分钟）</h4>
<ul>
<li><code>asdict(run)</code> 会递归把 Agent、Task、Step 都转成 dict，tuple 保留为 tuple，<code>json.dumps</code> 时变成数组。</li>
<li>中文要正常显示：<code>json.dumps(data, ensure_ascii=False, indent=2)</code>。</li>
<li>可选：给 Run 写一个 <code>__repr__</code>，只显示 id、状态和步数，避免日志里打出整个对象。</li>
</ul>
<h4>第 6 步（可选）：接到 CLI 上（20 分钟）</h4>
<p>在 cli.py 加一个 <code>yoke demo --steps 5 --max-steps 3</code> 子命令，遍历 <code>execute(run)</code> 逐行打印事件。这样就能在终端里"看到"一次 Agent 运行，演示时很直观。</p>
<h4>第 7 步：提交（10 分钟）</h4>
<pre>git add -A
git commit -m "feat: 新增 Agent/Task/Run/Step 领域模型与生成器执行器"
git push</pre>
<p>README 的目录说明里补上 models.py 和 runtime/executor.py 各负责什么。</p>
<p><b>面试这样讲：</b>平台的核心对象从第二周就定下来了：Agent 是不可变的配置，Task 是要做的事，一次 Run 是某个 Agent 执行某个 Task，由多个 Step 组成。执行器写成生成器，逐步产出 start、step、end 事件，调用方可以边执行边存库或推给前端；超过最大步数就停止并标记原因，防止死循环。后面的持久化、Trace、回放都是围绕 Run 和 Step 这两张表展开的。</p>`,
    code: {"file":"models.py","verified":true,"src":"# 演示用单文件：仓库里拆成 models.py（4 个模型）和 runtime/executor.py（execute）\nfrom collections.abc import Iterator\nfrom dataclasses import asdict, dataclass, field\nfrom enum import StrEnum\n\n\nclass RunStatus(StrEnum):  # StrEnum 的成员就是字符串，转 JSON 很方便\n    PENDING = \"pending\"\n    RUNNING = \"running\"\n    SUCCEEDED = \"succeeded\"\n    STOPPED = \"stopped\"  # 步数超过上限被强制停止\n\n\n@dataclass(frozen=True)\nclass Agent:  # 配置类对象，创建后不改\n    name: str\n    model: str = \"deepseek-chat\"\n    tools: tuple[str, ...] = ()\n    max_steps: int = 5\n\n\n@dataclass\nclass Task:\n    id: str\n    prompt: str\n    plan: list[str] = field(default_factory=list)  # 模拟\"模型想做的动作\"\n\n\n@dataclass\nclass Step:\n    index: int\n    action: str\n    output: str = \"\"\n\n\n@dataclass\nclass Run:\n    id: str\n    agent: Agent\n    task: Task\n    status: RunStatus = RunStatus.PENDING\n    steps: list[Step] = field(default_factory=list)\n\n\ndef execute(run: Run) -> Iterator[dict[str, object]]:\n    \"\"\"逐步产出事件：start -> step x N -> end；超过 max_steps 就停\"\"\"\n    run.status = RunStatus.RUNNING\n    yield {\"type\": \"start\", \"run_id\": run.id, \"agent\": run.agent.name}\n    for i, action in enumerate(run.task.plan, start=1):\n        if i > run.agent.max_steps:\n            run.status = RunStatus.STOPPED\n            yield {\"type\": \"end\", \"status\": run.status.value, \"reason\": \"max_steps\"}\n            return\n        step = Step(i, action, output=f\"{action} done\")\n        run.steps.append(step)\n        yield {\"type\": \"step\", **asdict(step)}\n    run.status = RunStatus.SUCCEEDED\n    yield {\"type\": \"end\", \"status\": run.status.value, \"steps\": len(run.steps)}\n\n\nif __name__ == \"__main__\":\n    agent = Agent(\"researcher\", tools=(\"search\", \"read\"), max_steps=2)\n    ok = Run(\"r1\", agent, Task(\"t1\", \"查 uv 资料\", [\"search\", \"read\"]))\n    for event in execute(ok):\n        print(event)\n\n    too_long = Run(\"r2\", agent, Task(\"t2\", \"无限循环\", [\"search\"] * 5))\n    events = list(execute(too_long))\n    print(events[-1], len(too_long.steps))\n\n    # 测试：步数超过上限时停止（正式版写进 tests/test_models.py）\n    assert too_long.status == RunStatus.STOPPED and len(too_long.steps) == 2\n    assert [e[\"type\"] for e in events] == [\"start\", \"step\", \"step\", \"end\"]\n    print(asdict(ok)[\"agent\"], ok.status == \"succeeded\")","run":"python models.py","output":"{'type': 'start', 'run_id': 'r1', 'agent': 'researcher'}\n{'type': 'step', 'index': 1, 'action': 'search', 'output': 'search done'}\n{'type': 'step', 'index': 2, 'action': 'read', 'output': 'read done'}\n{'type': 'end', 'status': 'succeeded', 'steps': 2}\n{'type': 'end', 'status': 'stopped', 'reason': 'max_steps'} 2\n{'name': 'researcher', 'model': 'deepseek-chat', 'tools': ('search', 'read'), 'max_steps': 2} True"},
    quiz: [
      {"code":"run = make_run([\"search\"] * 5, max_steps=3)\nevents = execute(run)\nprint(run.status)\n\n只调用 execute 不遍历，状态是？","opts":["running","pending","stopped"],"ans":1,"explain":"生成器是惰性的，调用时函数体一行都没执行，要 list(execute(run)) 或 for 遍历才会推进。"},
      {"code":"为什么 Agent 用 frozen=True，tools 用 tuple 而不是 list？","opts":["tuple 比 list 快","Agent 是配置，创建后不该被改；tuple 让整个对象真正不可变且可哈希","dataclass 不支持 list 字段"],"ans":1,"explain":"frozen 只阻止给字段重新赋值，如果 tools 是 list，仍然能 append 进去。"},
      {"code":"max_steps=3，plan 正好有 3 步，最终状态应该是？","opts":["stopped","succeeded","running"],"ans":1,"explain":"只有第 4 步才超过上限。边界值必须写进测试。"},
      {"code":"RunStatus 继承 StrEnum，print(RunStatus.STOPPED == \"stopped\") 输出？","opts":["True","False","TypeError"],"ans":0,"explain":"StrEnum 的成员本身就是 str，可以直接和字符串比较、直接 json.dumps。"},
    ],
    recall: [
      ["YokeAgent 的四个核心模型和关系？","Agent（不可变配置）+ Task（要做的事）→ Run（一次执行，1 对多）→ Step（每一步，1 对多）。"],
      ["执行器为什么写成生成器？","逐步产出事件，调用方可以边执行边存库、推前端，也能随时停止；后面换成 async 生成器就是 SSE 流式接口。"],
      ["怎么防止 Agent 死循环？","每一步检查是否超过 max_steps，超过就把状态改成 stopped、带上原因结束；测试要覆盖正好等于和超过上限两种边界。"],
    ],
    task: `按上面的步骤完成 M2（约 3 小时）。交付物：① <code>src/yoke_agent/models.py</code>：Agent / Task / Run / Step + RunStatus，全部有类型注解和默认值；② <code>src/yoke_agent/runtime/executor.py</code>：生成器 <code>execute(run)</code>，按 start → step × N → end 产出事件，超过 max_steps 停止；③ <code>tests/test_executor.py</code>：覆盖事件顺序、步数上限（含边界）、asdict 可序列化；④ <code>uv run pytest -q</code> 和 <code>uv run ruff check .</code> 全部通过并 push。完成后到"项目"页填 M2 的仓库链接，逐条勾选验收标准。`,
    ai: "我完成了 YokeAgent 的 M2：用 dataclass 定义了 Agent / Task / Run / Step，用生成器 execute(run) 逐步产出事件，超过 max_steps 停止。下面是我的 models.py、executor.py 和测试（粘贴）。请按资深后端的标准 Review：模型字段是否够后面持久化和 Trace 用、状态流转是否完整、生成器有没有隐藏问题、测试漏了哪些边界。只指出问题和理由，不要直接给代码。最后用面试官口吻追问我一个\"为什么 Run 和 Step 要分开建模\"的问题。",
  },
  14: {
    goal: "闭卷复盘第 2 周：不看资料写出类、魔术方法、生成器、装饰器、with 的要点，做完周测和一轮 Python 后端模拟面试",
    why: "本周内容是 Python 面试\"进阶题\"的主战场（数据模型、生成器、装饰器、上下文管理器），也是 FastAPI、Pydantic、SQLAlchemy 的底层基础，必须能讲出原理",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，不学新内容。和上周一样，<b>先考再看</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸闭卷写出本周知识点。建议按"语法 → 背后调用的魔术方法 → 一个坑"三列来写。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周回忆卡过一遍。</li>
<li><b>15 分钟</b>：对照第 8～12 天和下面的知识地图补漏。重点检查能不能<b>不看资料手写</b>一个带参数的装饰器和一个 @contextmanager。</li>
<li><b>30 分钟</b>：到"面试"页做一轮 <b>Python 后端</b>模拟面试；时间够再做一轮<b>项目深挖</b>，让面试官追问 M2 的模型设计。</li>
<li><b>10 分钟</b>：记错题、写周复盘，看一眼下周主题（类型系统、Pydantic、pytest、ruff）。</li>
</ol>
<h4>本周知识地图</h4>
<table>
<tr><th>天</th><th>必须能说出来的</th><th>最常见的错</th></tr>
<tr><td>8</td><td>类属性共享、实例属性各一份；property / classmethod；MRO；dataclass 生成 init / repr / eq，frozen、slots、default_factory</td><td>可变类属性被所有实例共享；dataclass 默认不可哈希</td></tr>
<tr><td>9</td><td>语法映射魔术方法；repr 和 str 的分工；eq 和 hash 的约定；NotImplemented；鸭子类型 vs Protocol</td><td>只重写 __eq__ 后放进 set 报错；sum 自定义对象没给起始值</td></tr>
<tr><td>10</td><td>for 背后是 iter + next + StopIteration；可迭代对象 vs 迭代器；生成器惰性、暂停恢复、只能用一次；yield from；batched</td><td>同一个生成器用两次，第二次是空的</td></tr>
<tr><td>11</td><td>闭包与延迟绑定；装饰器 = 高阶函数，定义时执行；wraps；带参数三层；多个装饰器从下往上装饰、从外往里执行</td><td>循环里的 lambda 都拿到最后一个值；忘了 wraps</td></tr>
<tr><td>12</td><td>异常树：CancelledError / KeyboardInterrupt 不在 Exception 下；else / finally；raise from；with 的 enter / exit；@contextmanager</td><td>yield 没包 try / finally；__exit__ 误返回 True 吞异常；裸 except</td></tr>
<tr><td>13</td><td>M2：Agent / Task / Run / Step 的关系，生成器执行器，max_steps 闸门</td><td>只调用生成器不遍历，以为已经执行了</td></tr>
</table>
<h4>怎么判断自己真的掌握了</h4>
<ul>
<li>周测 6 题对 5 题以上，错题能说清是哪个机制导致的。</li>
<li>5 分钟内白纸手写出 <code>retry(times)</code> 装饰器（有 wraps、透传参数、最终失败会抛异常）。</li>
<li>能 30 秒讲清：<b>"生成器的执行过程"</b>、<b>"装饰器的执行时机和顺序"</b>、<b>"with 背后发生了什么"</b>。</li>
<li>能把本周概念和前端对上号：dataclass ↔ TS 参数属性，魔术方法 ↔ Symbol 钩子，生成器 ↔ function*，装饰器 ↔ HOC，with ↔ using。</li>
</ul>
<h4>模拟面试建议</h4>
<p>去"面试"页选 <b>Python 后端</b>。本周是 Python 二面常见的"原理追问"区：面试官通常会从"装饰器怎么实现"或"生成器和普通函数的区别"开始，一路追到"FastAPI 的 @app.get 是什么装饰器""yield 和 async / await 有什么关系"。答题时用"<b>结论 → 机制 → 例子 → 坑</b>"四步。答不上来的点记到面试页手动记录里，会自动变成复习卡。</p>
<p>再选一轮<b>项目深挖</b>，重点练 M2 的讲法：为什么 Run 和 Step 分开、为什么执行器用生成器、max_steps 防的是什么。</p>`,
    quiz: [
      {"code":"class P:\n    def hi(self): return \"P\"\nclass B(P): pass\nclass Q(P):\n    def hi(self): return \"Q\"\nclass D(B, Q): pass\n\nprint(D().hi())","opts":["P","Q","TypeError"],"ans":1,"explain":"MRO 是 D → B → Q → P → object，B 没有 hi，下一个是 Q，先于 P 被找到。"},
      {"code":"@dataclass(frozen=True)\nclass C:\n    x: int\n\nc = C(1)\nprint(c == C(1), hash(c) == hash(C(1)))","opts":["False False","True True","True False"],"ans":1,"explain":"dataclass 按字段比较；frozen=True 时会按字段生成 __hash__，相等的对象哈希相同。"},
      {"code":"class A:\n    def __repr__(self):\n        return \"A()\"\n\nprint(f\"{A()}\")","opts":["<__main__.A object at ...>","A()","空字符串"],"ans":1,"explain":"f-string 用 __str__，没有定义时退回 __repr__。"},
      {"code":"def g():\n    yield 1\n    yield 2\n\nx = g()\nprint(next(x), list(x), list(x))","opts":["1 [1, 2] [1, 2]","1 [2] []","1 [2] [2]"],"ans":1,"explain":"next 取走 1，list 取完剩下的 2，生成器已耗尽，再 list 是空。"},
      {"code":"def count(fn):\n    n = 0\n    def w(*a):\n        nonlocal n\n        n += 1\n        return n\n    return w\n\n@count\ndef f(): pass\n\nf(); f()\nprint(f())","opts":["None","1","3"],"ans":2,"explain":"f 已经被替换成 w，闭包里的 n 在三次调用间累加。原函数根本没被调用。"},
      {"code":"class M:\n    def __enter__(self): print(\"in\"); return self\n    def __exit__(self, *a): print(\"out\")\n\ntry:\n    with M():\n        raise KeyError(\"k\")\nexcept KeyError:\n    print(\"caught\")","opts":["in / caught","in / out / caught","in / out"],"ans":1,"explain":"__exit__ 一定执行；它返回 None（假），异常继续往外抛，被外层捕获。"},
    ],
    recall: [
      ["用 30 秒讲清装饰器的执行时机和顺序","@deco 等价于 fn = deco(fn)，在 def 执行时（import 时）运行；多个装饰器从下往上装饰，调用时从外往里。"],
      ["本周最容易错的 3 个点？","可变类属性共享、生成器只能用一次、contextmanager 的 yield 没包 try/finally。（写出你自己的版本）"],
    ],
    task: `在 YokeAgent 仓库新建 <code>docs/review/week02.md</code>：① 按"语法 → 魔术方法 / 机制 → 坑"写一张本周总结表；② 周测错题和原因；③ 白纸手写的 retry 装饰器拍照或誊写进去，并标出和标准写法的差异；④ 模拟面试里答得最差的一题，重写成 30 秒回答；⑤ 下周目标。commit 并 push。`,
    ai: "你是金山办公 AI 平台组的 Python 后端面试官，候选人是转 Python 两周的资深前端，项目是 YokeAgent（多 Agent 执行平台）。请围绕这些主题做二面：类属性与实例属性、dataclass 的 frozen / slots / default_factory、__eq__ 与 __hash__、迭代器协议与生成器、装饰器（会让我口述手写带参数的 retry）、上下文管理器与异常体系（追问 CancelledError）。每个问题根据我的回答追问一层原理，再追问一层\"在 YokeAgent 里怎么用\"。我卡住时只给提示。问完 6 题后按\"准确性、深度、项目结合、表达\"四项打分，并给出下周最该补的 3 个点。",
  },
});

Object.assign(window.VISUALS, {
  1: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>uv</b> 就是 Python 的 <b>pnpm + nvm</b>，依赖装进项目自己的 <b>.venv</b></div></div>
<div class="meta"><div class="emo">🧳</div><div class="txt">每个项目一个<b>行李箱</b>（.venv）：里面放好指定版本的 Python 和要用的包。<b>清单</b>（pyproject.toml）写要带什么，uv 照清单打包。</div></div>
<h4 class="vt">uv 管三层东西，一层套一层</h4>
<div class="nest"><div class="nb n1"><div class="nl"><b>uv</b>管 Python 版本和所有项目<i>≈ pnpm + nvm</i></div>
  <div class="nb n2"><div class="nl"><b>.venv</b>项目私有环境，带一份解释器<i>≈ node_modules + node</i></div>
    <div class="nb n3"><div class="nl"><b>site-packages</b>第三方包真正放的地方<i>≈ node_modules 里的包</i></div></div></div></div></div>
<h4 class="vt">一个项目从零到跑起来</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🐍</div><b>装版本</b><span>uv python install 3.12</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">📁</div><b>建项目</b><span>uv init --package</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">➕</div><b>加依赖</b><span>uv add httpx</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">▶</div><b>运行</b><span>uv run python x.py</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 直接 python3 x.py</b>用的是系统 Python<br>→ ModuleNotFoundError</div>
  <div class="box right"><b>✅ uv run python x.py</b>自动用项目 .venv<br>不用手动 activate</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>包管理工具</td><td>uv</td><td>pnpm + nvm</td></tr>
  <tr><td>项目私有环境</td><td>虚拟环境 .venv</td><td>node_modules</td></tr>
  <tr><td>依赖清单</td><td>pyproject.toml</td><td>package.json</td></tr>
  <tr><td>精确版本快照</td><td>uv.lock</td><td>pnpm-lock.yaml</td></tr>
  <tr><td>临时跑个工具</td><td>uvx</td><td>npx</td></tr>
  <tr><td>官方包仓库</td><td>PyPI</td><td>npm registry</td></tr></table>`,
  2: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">Python 和 JS 都是动态类型，但 Python <b>不偷偷转类型</b>，而且<b>空容器是假</b></div></div>
<div class="meta"><div class="emo">🚪</div><div class="txt">if 像一个<b>门卫</b>：空盒子、0、None 一律拦下。JS 的门卫会放空盒子 [] 进去，Python 的门卫不放。</div></div>
<h4 class="vt">放进 if 里，结果一样吗？</h4>
<div class="duo">
  <div class="side a"><h4>🐍 Python</h4><div class="sr bad">[] → 假</div><div class="sr bad">{} → 假</div><div class="sr ok">"0" → 真</div><div class="sr">"1" + 1 → TypeError</div><div class="sr">-7 // 2 → -4</div></div>
  <div class="side b"><h4>🟨 JS</h4><div class="sr ok">[] → 真</div><div class="sr ok">{} → 真</div><div class="sr ok">"0" → 真</div><div class="sr">"1" + 1 → "11"</div><div class="sr">Math.trunc(-7 / 2) → -3</div></div>
</div>
<h4 class="vt">四个猜输出必考坑</h4>
<div class="traps">
  <div class="trap"><code>count or 10</code><b>10</b><span>count 为 0 时被当成"没有"</span></div>
  <div class="trap"><code>round(2.5)</code><b>2</b><span>.5 时取偶数</span></div>
  <div class="trap"><code>-7 % 3</code><b>2</b><span>余数符号跟除数走</span></div>
  <div class="trap ok"><code>x is None</code><b>推荐</b><span>判断空值只用 is</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>不偷偷转类型</td><td>强类型</td><td>-</td></tr>
  <tr><td>空值</td><td>None</td><td>null + undefined</td></tr>
  <tr><td>是不是同一个</td><td>is</td><td>对象 ===</td></tr>
  <tr><td>向下取整除</td><td>//</td><td>Math.floor(a / b)</td></tr>
  <tr><td>精确小数</td><td>Decimal</td><td>decimal.js</td></tr>
  <tr><td>模板字符串</td><td>f-string</td><td>模板字符串</td></tr></table>`,
  3: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>要顺序用 list</b>，<b>要查找用 dict / set</b>，<b>不许改用 tuple</b></div></div>
<div class="meta"><div class="emo">🗄</div><div class="txt">list 是<b>排队的队伍</b>，找人得挨个看；dict 是<b>带编号的储物柜</b>，报编号直接开门；tuple 是<b>封好的快递盒</b>，装好就不能换。</div></div>
<h4 class="vt">切片：左闭右开，负数从后往前数</h4>
<div class="arr"><span class="al">下标</span><i class="z">0</i><i class="z">1</i><i class="z">2</i><i class="z">3</i><i class="z">4</i></div>
<div class="arr"><span class="al">值</span><i>10</i><i>20</i><i>30</i><i>40</i><i>50</i></div>
<div class="arr"><span class="al">负</span><i class="z">-5</i><i class="z">-4</i><i class="z">-3</i><i class="z">-2</i><i class="z">-1</i></div>
<div class="traps">
  <div class="trap ok"><code>a[1:3]</code><b>[20, 30]</b><span>不含下标 3</span></div>
  <div class="trap ok"><code>a[-2:]</code><b>[40, 50]</b><span>最后两个</span></div>
  <div class="trap ok"><code>a[10:]</code><b>[]</b><span>越界不报错</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>✏ 可变</h4><div class="sr">list · dict · set</div><div class="sr bad">不能当 dict 的键</div><div class="sr">b = a 是同一个</div></div>
  <div class="side b"><h4>🔒 不可变</h4><div class="sr">tuple · str · int</div><div class="sr ok">可以当 dict 的键</div><div class="sr">"修改"都返回新对象</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>排队的队伍</td><td>list</td><td>Array</td></tr>
  <tr><td>带编号的柜子</td><td>dict</td><td>Map / Object</td></tr>
  <tr><td>不重复的一堆</td><td>set</td><td>Set</td></tr>
  <tr><td>封好的盒子</td><td>tuple</td><td>readonly 元组</td></tr>
  <tr><td>一行造新容器</td><td>推导式</td><td>filter + map</td></tr>
  <tr><td>只复制外层</td><td>浅拷贝</td><td>[...arr]</td></tr></table>`,
  4: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">默认参数<b>只在定义时算一次</b>，可变默认值会被<b>所有调用共用</b></div></div>
<div class="meta"><div class="emo">🥄</div><div class="txt">食堂门口放着一个<b>公用勺子</b>（默认列表）。每个人没带勺子就用它，上一个人留下的饭粒，下一个人也会吃到。</div></div>
<h4 class="vt">两次调用，history 指向同一个列表</h4>
<div class="mem">
  <div class="mrow"><div class="vars"><span class="var">第 1 次调用</span><span class="var">第 2 次调用</span></div><div class="ma">都指向</div>
    <div class="mo heap"><span class="zl">def 执行时创建，存在 __defaults__ 里</span><span class="obj">['plan', 'act']</span></div></div>
  <div class="mrow"><div class="vars"><span class="var">history=None</span></div><div class="ma">每次新建</div>
    <div class="mo pool"><span class="zl">函数体里 history = []</span><span class="obj">['plan']</span></div></div>
</div>
<h4 class="vt">找变量的顺序 LEGB</h4>
<div class="steps">
  <div class="st"><b>L</b>Local：当前函数里赋值过的名字</div>
  <div class="st"><b>E</b>Enclosing：外层函数（闭包），改它要 nonlocal</div>
  <div class="st"><b>G</b>Global：模块顶层，改它要 global</div>
  <div class="st ok"><b>B</b>Built-in：print、len、range 这些内置名字</div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>按顺序传</td><td>位置参数</td><td>普通参数</td></tr>
  <tr><td>按名字传</td><td>关键字参数</td><td>传一个 options 对象</td></tr>
  <tr><td>多余的收成一包</td><td>*args / **kwargs</td><td>...rest</td></tr>
  <tr><td>必须写名字</td><td>仅关键字参数</td><td>-</td></tr>
  <tr><td>改外层变量</td><td>nonlocal</td><td>闭包里直接改</td></tr>
  <tr><td>赋值前先读</td><td>UnboundLocalError</td><td>暂时性死区 TDZ</td></tr></table>`,
  5: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">import = <b>找到文件</b> → <b>只执行一次</b> → <b>放进缓存</b>，之后都用缓存</div></div>
<div class="meta"><div class="emo">📚</div><div class="txt">像去<b>图书馆借书</b>：第一次要去书架找、登记（执行模块）；登记过的书放在<b>前台</b>（sys.modules），之后谁要都直接从前台拿。</div></div>
<h4 class="vt">包的结构：目录就是命名空间</h4>
<div class="tree">
  <div class="tn top">📦 yoke_agent<i>__init__.py</i></div>
  <div class="tk">
    <div class="tn">📄 cli.py<i>yoke_agent.cli</i></div>
    <div class="tn">📄 config.py<i>yoke_agent.config</i></div>
    <div class="tn shared">📦 tools<i>__init__.py 统一导出</i></div>
  </div>
</div>
<h4 class="vt">from yoke.tools import search 的执行顺序</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">🔍</div><b>查缓存</b><span>sys.modules</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">1</div><b>执行</b><span>yoke/__init__.py</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">2</div><b>执行</b><span>tools/__init__.py</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">3</div><b>执行</b><span>search.py</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ python yoke/tools/search.py</b>相对导入报错<br>不知道自己属于哪个包</div>
  <div class="box right"><b>✅ python -m yoke.tools.search</b>按包路径导入<br>相对导入正常</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>一个文件</td><td>模块 module</td><td>ES 模块</td></tr>
  <tr><td>一个文件夹</td><td>包 package</td><td>带 index.ts 的目录</td></tr>
  <tr><td>前台缓存</td><td>sys.modules</td><td>require.cache</td></tr>
  <tr><td>去哪找</td><td>sys.path</td><td>模块解析路径</td></tr>
  <tr><td>你导我我导你</td><td>循环导入</td><td>循环依赖</td></tr>
  <tr><td>对外列出的名字</td><td>__all__</td><td>export 列表</td></tr></table>`,
  6: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日：用 <b>uv</b> 搭好 YokeAgent 的<b>骨架</b>，一条 <b>uv run yoke hello</b> 能跑通</div></div>
<div class="meta"><div class="emo">🏗</div><div class="txt">像盖楼先打<b>地基和框架</b>：今天每层楼只立柱子不装修，后面每周往对应楼层里填东西，楼层之间只能从上往下走。</div></div>
<h4 class="vt">YokeAgent 的分层：上层调下层，下层不碰上层</h4>
<div class="tower">
  <div class="roof"></div>
  <div class="fl" style="--c:#6c8cff"><div class="fl-l"><b>cli / api</b>入口层</div><div class="fl-r">命令行和 HTTP 接口，只做参数解析<em>今天：yoke hello</em></div></div>
  <div class="fl" style="--c:#b18cff"><div class="fl-l"><b>services</b>业务层</div><div class="fl-r">业务逻辑，不依赖 HTTP<em>第 5 周起</em></div></div>
  <div class="fl" style="--c:#f5b94a"><div class="fl-l"><b>runtime</b>执行层</div><div class="fl-r">Agent 循环、Run / Step 调度<em>第 17 周起的核心</em></div></div>
  <div class="fl" style="--c:#3ecf8e"><div class="fl-l"><b>tools</b>工具层</div><div class="fl-r">搜索、读文件、执行代码等工具<em>最底层，不 import 上面</em></div></div>
  <div class="base"></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 只在自己电脑上跑过</b>别人 clone 下来缺依赖、版本不一致</div>
  <div class="box right"><b>✅ 重新 clone 自查</b>uv sync → uv run yoke hello → uv run pytest</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>代码放 src 里</td><td>src 布局</td><td>src/ 目录</td></tr>
  <tr><td>注册命令</td><td>[project.scripts]</td><td>package.json 的 bin</td></tr>
  <tr><td>命令行参数解析</td><td>argparse</td><td>commander / yargs</td></tr>
  <tr><td>代码检查 + 格式化</td><td>ruff</td><td>ESLint + Prettier</td></tr>
  <tr><td>测试框架</td><td>pytest</td><td>vitest / jest</td></tr>
  <tr><td>进程退出码</td><td>sys.exit(main())</td><td>process.exit(code)</td></tr></table>`,
  7: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘日<b>先闭卷写</b>，再做题、对照、模拟面试，最后记错题</div></div>
<div class="meta"><div class="emo">🧭</div><div class="txt">像学车后<b>自己开一圈</b>：教练坐旁边不说话，哪里熄火、哪里压线，才是真没学会的地方。光看别人开没用。</div></div>
<h4 class="vt">今天约 2 小时，按顺序走</h4>
<div class="steps">
  <div class="st"><b>1</b>10 分钟：白纸闭卷写本周知识点</div>
  <div class="st"><b>2</b>15 分钟：做周测 + 过复习卡</div>
  <div class="st"><b>3</b>15 分钟：对照知识地图，红笔补漏</div>
  <div class="st"><b>4</b>30 分钟："面试"页选 Python 后端，模拟一面</div>
  <div class="st ok"><b>5</b>10 分钟：记错题，写 week01.md</div>
</div>
<h4 class="vt">本周五块内容</h4>
<div class="wk">
  <div class="wd" style="--c:#6c8cff"><b>第 1～5 天 · 语言基础</b>uv · 类型 · 容器 · 函数 · import<i>重点：和 JS 不一样的地方</i></div>
  <div class="wd" style="--c:#3ecf8e"><b>第 6 天 · M1</b>YokeAgent 骨架<i>yoke hello</i></div>
  <div class="wd" style="--c:#f5b94a"><b>第 7 天 · 复盘</b>周测 + 面试<i>Python 后端</i></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>合上书自己回想</td><td>检索练习</td><td>-</td></tr>
  <tr><td>讲给别人听</td><td>费曼学习法</td><td>-</td></tr>
  <tr><td>隔几天再复习</td><td>间隔重复</td><td>-</td></tr></table>`,
  8: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">类是<b>模具</b>；只装数据的类用 <b>@dataclass</b>，自动生成构造器、打印和比较</div></div>
<div class="meta"><div class="emo">🍪</div><div class="txt">类是<b>饼干模具</b>，实例是压出来的饼干。模具上刻的花纹（类属性）所有饼干共用，往模具上粘一颗糖（改可变类属性），每块饼干都会沾上。</div></div>
<h4 class="vt">属性查找：先找自己，再找类，再找父类</h4>
<div class="tree">
  <div class="tn top">🔧 class Tool<i>registry = [] 所有实例共享</i></div>
  <div class="tk">
    <div class="tn">🔍 search = Tool("search")<i>self.name = "search"</i></div>
    <div class="tn">🐚 ShellTool(Tool)<i>覆盖 run，super().run() 调父类</i></div>
    <div class="tn shared">📋 Tool.registry<i>['search', 'shell']</i></div>
  </div>
</div>
<h4 class="vt">@dataclass 一行装饰，自动生成这些</h4>
<div class="rec">
  <code>@dataclass class Step: index: int; action: str</code>
  <div class="chips"><span>__init__</span><span>__repr__</span><span>__eq__</span><span>asdict 转 dict</span><span>default_factory</span><span class="lock">🔒 frozen=True 不可改</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ tags: list = []</b>定义类时就报 ValueError</div>
  <div class="box right"><b>✅ field(default_factory=list)</b>每个实例新建一个列表</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>当前这个对象</td><td>self</td><td>this</td></tr>
  <tr><td>初始化</td><td>__init__</td><td>constructor</td></tr>
  <tr><td>伪装成属性的方法</td><td>@property</td><td>get 访问器</td></tr>
  <tr><td>备用构造器</td><td>@classmethod</td><td>static 工厂方法</td></tr>
  <tr><td>找方法的顺序</td><td>MRO</td><td>原型链</td></tr>
  <tr><td>自动生成的数据类</td><td>dataclass</td><td>TS 参数属性 + 类型</td></tr></table>`,
  9: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">Python 语法都是<b>翻译成方法调用</b>：len(x) 就是 x.__len__()，有这个方法就能用</div></div>
<div class="meta"><div class="emo">🦆</div><div class="txt">招聘只看<b>技能</b>不看学历：会游泳、会嘎嘎叫就能当鸭子。len() 不管你是什么类，有 __len__ 就收。</div></div>
<h4 class="vt">一个"插座"，什么类都能插，只要有对应方法</h4>
<div class="sock">
  <div class="sk-c">🔌 len(x)<i>只认 x.__len__()</i></div>
  <div class="sk-p">
    <div class="sk">📋 list</div>
    <div class="sk">🧰 ToolRegistry<i>自己写了 __len__</i></div>
    <div class="sk future">📄 FakeFile<i>没继承任何东西也行</i></div>
  </div>
</div>
<h4 class="vt">三个面试常考的坑</h4>
<div class="traps">
  <div class="trap"><code>只写 __eq__</code><b>不可哈希</b><span>__hash__ 被设成 None，放不进 set</span></div>
  <div class="trap"><code>sum([K(1), K(2)])</code><b>TypeError</b><span>从 0 开始加，要传起始值</span></div>
  <div class="trap ok"><code>print([K(1)])</code><b>[K(1)]</b><span>容器里永远显示 repr</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>双下划线方法</td><td>魔术方法 dunder</td><td>Symbol.iterator 这类钩子</td></tr>
  <tr><td>给开发者看的样子</td><td>__repr__</td><td>console.log 输出</td></tr>
  <tr><td>给用户看的样子</td><td>__str__</td><td>toString()</td></tr>
  <tr><td>"我不会算，换你"</td><td>NotImplemented</td><td>-</td></tr>
  <tr><td>只看会不会</td><td>鸭子类型</td><td>结构类型（但在运行时）</td></tr>
  <tr><td>静态版鸭子类型</td><td>Protocol</td><td>TS interface</td></tr></table>`,
  10: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">生成器是<b>会暂停的函数</b>：yield 交出一个值就停下，下次 next 从原地继续</div></div>
<div class="meta"><div class="emo">🍣</div><div class="txt">像<b>回转寿司</b>：厨师不会一次做好 100 盘堆在桌上，你拿一盘他做一盘。传送带转完一圈就没了，想再吃得重新点。</div></div>
<h4 class="vt">一次 Run 的事件，按需一个个产出</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#8b91a5">⏸</div><b>调用</b><span>gen = run_events()</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#6c8cff">1</div><b>next</b><span>yield "start"</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">2</div><b>next</b><span>yield "step 1"</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">3</div><b>next</b><span>yield "end"</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">⏹</div><b>再 next</b><span>StopIteration</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>📋 list 可迭代对象</h4><div class="sr">每次 for 都给新迭代器</div><div class="sr ok">可以遍历很多次</div><div class="sr bad">一次全放进内存</div></div>
  <div class="side b"><h4>🍣 生成器</h4><div class="sr">自己就是迭代器</div><div class="sr bad">只能遍历一次</div><div class="sr ok">用一个算一个，省内存</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>能被 for 遍历</td><td>可迭代对象 iterable</td><td>实现 Symbol.iterator</td></tr>
  <tr><td>一个一个往外给</td><td>迭代器 iterator</td><td>iterator.next()</td></tr>
  <tr><td>会暂停的函数</td><td>生成器 generator</td><td>function*</td></tr>
  <tr><td>交出一个值并暂停</td><td>yield</td><td>yield</td></tr>
  <tr><td>转交别人的值</td><td>yield from</td><td>yield*</td></tr>
  <tr><td>给完了</td><td>StopIteration</td><td>done: true</td></tr></table>`,
  11: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">装饰器就是<b>给函数套一层外壳</b>：@deco 等于 fn = deco(fn)</div></div>
<div class="meta"><div class="emo">🧅</div><div class="txt">像<b>洋葱</b>：原函数是芯，每个装饰器包一层皮。包的时候从里往外（从下往上），切开吃的时候从外往里。</div></div>
<h4 class="vt">@tool @log_call @retry(3) 叠在一起</h4>
<div class="nest"><div class="nb n1"><div class="nl"><b>@tool</b>最外层：登记进工具表<i>最后装饰</i></div>
  <div class="nb n2"><div class="nl"><b>@log_call</b>打印一次调用日志<i>第二个装饰</i></div>
    <div class="nb n3"><div class="nl"><b>@retry(3)</b>失败重试，包住原函数 web_search<i>最先装饰</i></div></div></div></div></div>
<h4 class="vt">带参数的装饰器为什么是三层</h4>
<div class="steps">
  <div class="st"><b>1</b>retry(times=3)：接收参数，返回 decorator</div>
  <div class="st"><b>2</b>decorator(fn)：接收原函数，返回 wrapper</div>
  <div class="st ok"><b>3</b>wrapper(*args, **kwargs)：真正被调用，循环重试</div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 没写 functools.wraps</b>__name__ 变成 "wrapper"<br>注册表和日志全错</div>
  <div class="box right"><b>✅ @functools.wraps(fn)</b>名字、文档、签名都保留</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>记住外面的变量</td><td>闭包 closure</td><td>闭包</td></tr>
  <tr><td>调用时才读值</td><td>延迟绑定</td><td>for 里的 var</td></tr>
  <tr><td>给函数套外壳</td><td>装饰器</td><td>高阶函数 / HOC</td></tr>
  <tr><td>保留原名字</td><td>functools.wraps</td><td>hoist-non-react-statics</td></tr>
  <tr><td>只登记不包装</td><td>注册型装饰器</td><td>app.get(path, handler)</td></tr>
  <tr><td>相同参数直接给结果</td><td>lru_cache</td><td>useMemo / memoize</td></tr></table>`,
  12: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>with</b> 保证"进门开灯、出门关灯"，中间出了事也会<b>关灯</b></div></div>
<div class="meta"><div class="emo">💡</div><div class="txt">像进<b>会议室</b>：进门自动开灯（__enter__），离开自动关灯（__exit__）。就算开会吵起来摔门走（异常），灯也会关上。</div></div>
<h4 class="vt">with Sandbox("b") 里抛了异常</h4>
<div class="gates">
  <div class="gt g-in"><b>__enter__</b>创建沙箱<span>返回值给 as 变量</span></div>
  <div class="gt g-chk"><b>代码块</b>raise BudgetExceeded<span>异常交给 __exit__</span></div>
  <div class="gt g-safe"><b>__exit__</b>销毁沙箱，返回 True<span>异常被吞掉，程序继续</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>✅ Exception 这一支</h4><div class="sr">ValueError · KeyError</div><div class="sr">ConnectionError · TimeoutError</div><div class="sr">YokeError → ToolError</div><div class="sr ok">业务代码放心捕获</div></div>
  <div class="side b"><h4>⛔ 不在 Exception 下</h4><div class="sr">KeyboardInterrupt</div><div class="sr">SystemExit</div><div class="sr">asyncio.CancelledError</div><div class="sr bad">吞掉就停不下来</div></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ yield 没包 try / finally</b>代码块出错，清理代码不执行</div>
  <div class="box right"><b>✅ try: yield finally: 清理</b>任何情况都会清理</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>进门开灯出门关灯</td><td>上下文管理器 with</td><td>using + Symbol.dispose</td></tr>
  <tr><td>一定会执行</td><td>finally</td><td>finally</td></tr>
  <tr><td>挂上原始原因</td><td>raise from</td><td>new Error(msg, { cause })</td></tr>
  <tr><td>先做再说</td><td>EAFP</td><td>try 一下</td></tr>
  <tr><td>一次装多个错误</td><td>ExceptionGroup</td><td>AggregateError</td></tr>
  <tr><td>生成器写法</td><td>@contextmanager</td><td>-</td></tr></table>`,
  13: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日：<b>Agent + Task → Run → Step</b>，用生成器把一次运行<b>一步一步</b>放出来</div></div>
<div class="meta"><div class="emo">🎬</div><div class="txt">Agent 是<b>演员的档案</b>，Task 是<b>剧本</b>，Run 是某一场<b>演出</b>，Step 是演出里的每个<b>镜头</b>。同一个剧本可以演很多场。</div></div>
<h4 class="vt">四个模型的关系</h4>
<div class="tree">
  <div class="tn top">🎞 Run（一次运行）<i>status: pending → running → succeeded / stopped</i></div>
  <div class="tk">
    <div class="tn">🤖 Agent<i>frozen，max_steps = 2</i></div>
    <div class="tn">📝 Task<i>prompt + plan</i></div>
    <div class="tn shared">👣 steps: list[Step]<i>每一步一条记录</i></div>
  </div>
</div>
<h4 class="vt">execute(run) 产出的事件流</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">▶</div><b>start</b><span>状态 running</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">1</div><b>step</b><span>search</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">2</div><b>step</b><span>read</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">■</div><b>end</b><span>succeeded</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 没有步数上限</b>模型一直调工具，死循环烧钱</div>
  <div class="box right"><b>✅ 超过 max_steps 就停</b>status = stopped<br>reason = "max_steps"</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>演员档案</td><td>Agent</td><td>组件配置 props</td></tr>
  <tr><td>剧本</td><td>Task</td><td>-</td></tr>
  <tr><td>一场演出</td><td>Run</td><td>一次请求</td></tr>
  <tr><td>一个镜头</td><td>Step</td><td>Redux 的一条 action</td></tr>
  <tr><td>状态是字符串的枚举</td><td>StrEnum</td><td>TS 字符串枚举</td></tr>
  <tr><td>一步步放出事件</td><td>生成器</td><td>function*</td></tr></table>`,
  14: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">第 2 周的五件事，其实都是<b>"语法背后调了哪个方法"</b></div></div>
<div class="meta"><div class="emo">🔎</div><div class="txt">像拆开<b>遥控器</b>看电路：按键（语法）背后连着哪根线（魔术方法），搞清楚了，哪个键失灵你都知道去哪修。</div></div>
<h4 class="vt">语法 → 背后的机制</h4>
<div class="traps">
  <div class="trap ok"><code>@dataclass</code><b>__init__ / __eq__</b><span>按字段自动生成</span></div>
  <div class="trap ok"><code>len(x) / a + b</code><b>__len__ / __add__</b><span>数据模型</span></div>
  <div class="trap ok"><code>for x in g</code><b>iter + next</b><span>StopIteration 结束</span></div>
  <div class="trap ok"><code>@deco</code><b>fn = deco(fn)</b><span>定义时执行</span></div>
  <div class="trap ok"><code>with x</code><b>__enter__ / __exit__</b><span>出错也会退出</span></div>
</div>
<h4 class="vt">今天约 2 小时</h4>
<div class="steps">
  <div class="st"><b>1</b>10 分钟：白纸写"语法 → 机制 → 坑"三列表</div>
  <div class="st"><b>2</b>15 分钟：周测 + 复习卡</div>
  <div class="st"><b>3</b>15 分钟：补漏，手写 retry 和 contextmanager</div>
  <div class="st"><b>4</b>30 分钟：Python 后端面试 + 项目深挖</div>
  <div class="st ok"><b>5</b>10 分钟：写 week02.md</div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>数据类</td><td>dataclass</td><td>TS 参数属性</td></tr>
  <tr><td>语法钩子</td><td>魔术方法</td><td>Symbol 钩子</td></tr>
  <tr><td>会暂停的函数</td><td>生成器</td><td>function*</td></tr>
  <tr><td>函数外壳</td><td>装饰器</td><td>HOC</td></tr>
  <tr><td>自动收尾</td><td>with</td><td>using</td></tr></table>`,
});
