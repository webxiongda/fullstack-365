// 小白版大图：每天课程顶部的"一张图看懂"
// 规则：先一句话结论 → 生活比喻 → 图 → 名词小抄（人话 → 术语）
window.VISUALS = {
  1: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">Java 代码要先<b>翻译</b>成字节码，再交给 <b>JVM</b> 去执行</div></div>
<div class="meta"><div class="emo">🍳</div><div class="txt">像写<b>菜谱</b>：你用中文写好（.java），翻译成全世界厨师都看得懂的<b>通用菜谱</b>（.class），哪个国家的厨师（JVM）都能照着做。</div></div>
<h4 class="vt">从写代码到出结果，走 4 步</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">✍️</div><b>写代码</b><span>Hello.java</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🔤</div><b>翻译</b><span>javac</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">📦</div><b>字节码</b><span>Hello.class</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">⚙️</div><b>执行</b><span>JVM</span></div>
</div>
<h4 class="vt">JDK、JRE、JVM 是套娃关系</h4>
<div class="nest"><div class="nb n1"><div class="nl"><b>JDK</b>开发工具箱 = JRE + 翻译器 javac<i>≈ Node + tsc</i></div>
  <div class="nb n2"><div class="nl"><b>JRE</b>运行环境 = JVM + 标准库<i>≈ Node 运行时</i></div>
    <div class="nb n3"><div class="nl"><b>JVM</b>真正执行字节码的机器<i>≈ V8 引擎</i></div></div></div></div></div>
<div class="pair"><div class="box wrong"><b>❌ 文件名和类名不一样</b>Main.java 里写 public class Hello → 编译失败</div>
  <div class="box right"><b>✅ 名字必须一致</b>Hello.java 里写 public class Hello</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>翻译器</td><td>javac</td><td>tsc</td></tr>
  <tr><td>翻译后的通用菜谱</td><td>字节码 .class</td><td>打包后的 bundle</td></tr>
  <tr><td>执行菜谱的厨师</td><td>JVM</td><td>V8</td></tr>
  <tr><td>程序从这里开始</td><td>main 方法</td><td>入口 index.js</td></tr></table>`,

  2: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">数字装在<b>不同大小的盒子</b>里，装不下时会<b>悄悄溢出</b>，不报错</div></div>
<div class="meta"><div class="emo">🥤</div><div class="txt">像奶茶杯：int 是<b>中杯</b>（约 21 亿），long 是<b>大桶</b>。中杯倒满了再加一滴，不会提醒你，而是直接变成负数。</div></div>
<h4 class="vt">常用的盒子，越长装得越多</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">byte</span><i style="width:12%;--c:#8b91a5"></i><em>1 字节 · 很少用</em></div>
  <div class="cup"><span class="cup-n">int</span><i style="width:45%;--c:#6c8cff"></i><em>4 字节 · 约 ±21 亿 · 最常用</em></div>
  <div class="cup"><span class="cup-n">long</span><i style="width:90%;--c:#b18cff"></i><em>8 字节 · ID、时间戳、金额（分）</em></div>
  <div class="cup"><span class="cup-n">double</span><i style="width:90%;--c:#f5b94a"></i><em>8 字节 · 小数 · 不能用来存钱</em></div>
  <div class="cup"><span class="cup-n">boolean</span><i style="width:6%;--c:#3ecf8e"></i><em>只有 true / false</em></div>
</div>
<h4 class="vt">三个一定会踩的坑</h4>
<div class="traps">
  <div class="trap"><code>5 / 2</code><b>2</b><span>两个整数相除，小数直接丢掉</span></div>
  <div class="trap"><code>MAX + 1</code><b>-2147483648</b><span>中杯溢出，变成负数</span></div>
  <div class="trap"><code>0.1 + 0.2</code><b>0.30000000000000004</b><span>小数有误差，钱要用 long 存分</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>固定大小的盒子</td><td>基本类型 primitive</td><td>number 被拆成好几种</td></tr>
  <tr><td>装不下变负数</td><td>溢出 overflow</td><td>JS 里几乎不会遇到</td></tr>
  <tr><td>让编译器猜类型</td><td>var</td><td>TS 的类型推断</td></tr>
  <tr><td>不能再改</td><td>final</td><td>const</td></tr></table>`,

  3: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>==</b> 问"是不是<b>同一个</b>"，<b>equals</b> 问"内容<b>一不一样</b>"</div></div>
<div class="meta"><div class="emo">👯</div><div class="txt">像一对<b>双胞胎</b>：长得一模一样（equals 为 true），但不是同一个人（== 为 false）。</div></div>
<h4 class="vt">三个变量，指向哪里？</h4>
<div class="mem">
  <div class="mrow"><div class="vars"><span class="var">a</span><span class="var">b</span></div><div class="ma">指向</div>
    <div class="mo pool"><span class="zl">字符串常量池：相同字面量共用一个</span><span class="obj">"hello"</span></div></div>
  <div class="mrow"><div class="vars"><span class="var">c</span></div><div class="ma">指向</div>
    <div class="mo heap"><span class="zl">new String() 一定新造一个</span><span class="obj">"hello"</span></div></div>
</div>
<div class="traps">
  <div class="trap ok"><code>a == b</code><b>true</b><span>同一个对象</span></div>
  <div class="trap"><code>a == c</code><b>false</b><span>内容一样，但不是同一个</span></div>
  <div class="trap ok"><code>a.equals(c)</code><b>true</b><span>只比内容</span></div>
</div>
<h4 class="vt">String 改不了，要接住新的</h4>
<div class="pair"><div class="box wrong"><b>❌ 没接返回值</b>s.toUpperCase();<br>s 还是 "Java"</div>
  <div class="box right"><b>✅ 重新赋值</b>s = s.toUpperCase();<br>s 变成 "JAVA"</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>是不是同一个</td><td>==</td><td>对象用 === 比较</td></tr>
  <tr><td>内容一样吗</td><td>equals()</td><td>字符串用 === 比较</td></tr>
  <tr><td>字符串共用仓库</td><td>字符串常量池</td><td>-</td></tr>
  <tr><td>改不了</td><td>不可变 immutable</td><td>JS 字符串也不可变</td></tr>
  <tr><td>拼接神器</td><td>StringBuilder</td><td>数组 push 再 join</td></tr></table>`,

  4: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>Integer</b> 是装进<b>信封</b>的数字，信封可能是<b>空的</b></div></div>
<div class="meta"><div class="emo">✉️</div><div class="txt">int 是一张<b>钞票</b>，Integer 是装钞票的<b>信封</b>。List、Map 只收信封。拆开一个空信封（null），程序当场报错。</div></div>
<div class="duo">
  <div class="side a"><h4>💵 int（钞票）</h4><div class="sr">默认值是 0</div><div class="sr">不能是 null</div><div class="sr">不能放进 List</div><div class="sr">== 比较没问题</div></div>
  <div class="side b"><h4>✉️ Integer（信封）</h4><div class="sr">默认值是 null</div><div class="sr">可以是空信封</div><div class="sr">可以放进 List / Map</div><div class="sr">比较必须用 equals</div></div>
</div>
<h4 class="vt">装信封、拆信封，Java 自动帮你做</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">5</div><b>钞票</b><span>int</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">✉️</div><b>装箱</b><span>Integer.valueOf</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">5</div><b>拆箱</b><span>intValue()</span></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">💥</div><b>空信封拆箱</b><span>NPE</span></div>
</div>
<h4 class="vt">-128～127 有个"公用货架"</h4>
<div class="traps">
  <div class="trap ok"><code>127 == 127</code><b>true</b><span>都从公用货架拿，同一个信封</span></div>
  <div class="trap"><code>128 == 128</code><b>false</b><span>超出货架，各自新做一个信封</span></div>
  <div class="trap ok"><code>128 equals 128</code><b>true</b><span>所以包装类一律用 equals</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>信封</td><td>包装类 Integer / Long</td><td>new Number(5)</td></tr>
  <tr><td>装进信封</td><td>自动装箱 autoboxing</td><td>-</td></tr>
  <tr><td>拆开信封</td><td>自动拆箱 unboxing</td><td>-</td></tr>
  <tr><td>拆空信封报错</td><td>NullPointerException</td><td>Cannot read properties of null</td></tr>
  <tr><td>取不到就给默认值</td><td>getOrDefault</td><td>map.get(k) ?? 0</td></tr></table>`,

  5: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">Java 传参永远是<b>复印一份</b>，区别只在复印的是<b>数字</b>还是<b>地址</b></div></div>
<div class="meta"><div class="emo">📄</div><div class="txt">给朋友一张<b>复印件</b>。复印的是数字，他改了不影响你。复印的是<b>家庭住址</b>，他上门搬家具，你家真的变了；但他把纸条改成别的地址，你家不受影响。</div></div>
<div class="duo">
  <div class="side a"><h4>🔢 传数字 int num = 1</h4><div class="sr">复印一个 1 给方法</div><div class="sr">方法里改成 100</div><div class="sr ok">外面还是 1</div></div>
  <div class="side b"><h4>🏠 传数组 int[] arr</h4><div class="sr">复印一张"地址纸条"</div><div class="sr">按地址改 arr[0] = 100</div><div class="sr bad">外面变成 [100, 2, 3]</div><div class="sr">改纸条 arr = new int[]{9}</div><div class="sr ok">外面不受影响</div></div>
</div>
<h4 class="vt">和 JS 不一样的两个地方</h4>
<div class="pair"><div class="box wrong"><b>❌ JS 习惯</b>if (n) { ... }<br>编译失败：条件必须是 boolean</div>
  <div class="box right"><b>✅ Java 写法</b>if (n != 0) { ... }</div></div>
<div class="pair"><div class="box wrong"><b>❌ 数组越界</b>JS 返回 undefined</div>
  <div class="box right"><b>✅ Java 直接报错</b>ArrayIndexOutOfBoundsException</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>复印一份传进去</td><td>值传递 pass by value</td><td>JS 也是这样</td></tr>
  <tr><td>地址纸条</td><td>引用 reference</td><td>对象引用</td></tr>
  <tr><td>同名但参数不同</td><td>方法重载 overload</td><td>TS 重载签名</td></tr>
  <tr><td>带箭头的 switch</td><td>switch 表达式</td><td>对象查表</td></tr>
  <tr><td>判断类型顺便转换</td><td>instanceof 模式匹配</td><td>typeof 类型守卫</td></tr></table>`,

  6: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日：用你最熟的 <b>TypeScript</b>，让大模型的回答<b>一个字一个字</b>地流出来</div></div>
<div class="meta"><div class="emo">🚰</div><div class="txt">像<b>接水管</b>：水（文字）一段一段流过来，有时一句话被管子接口切成两截。你要先用<b>桶</b>（缓冲区）接住，凑成完整一行再用。</div></div>
<h4 class="vt">一次流式对话走 4 步</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">📤</div><b>发请求</b><span>stream: true</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🌊</div><b>收数据块</b><span>可能被切断</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🪣</div><b>按行拼接</b><span>缓冲区</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">✍️</div><b>逐字打印</b><span>delta.content</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 收到就 JSON.parse</b>data: {"choices":[{"del<br>→ 半行数据，解析报错</div>
  <div class="box right"><b>✅ 先拼完整再解析</b>最后半行留在缓冲区<br>等下一块到了再拼上</div></div>
<div class="pair"><div class="box wrong"><b>❌ Key 写在代码里</b>一提交 GitHub 就泄露</div>
  <div class="box right"><b>✅ 放环境变量</b>process.env.LLM_API_KEY<br>.env 加进 .gitignore</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>一段一段推送</td><td>SSE 流式输出</td><td>EventSource</td></tr>
  <tr><td>对话历史</td><td>messages</td><td>聊天记录数组</td></tr>
  <tr><td>设定角色</td><td>system 消息</td><td>-</td></tr>
  <tr><td>接水的桶</td><td>缓冲区 buffer</td><td>字符串拼接</td></tr>
  <tr><td>本次新增的几个字</td><td>delta.content</td><td>增量</td></tr></table>`,

  7: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">复盘日<b>先考再看</b>，再让 AI 面试官<b>追问</b>你</div></div>
<div class="meta"><div class="emo">🌿</div><div class="txt">记忆像草地上的<b>小路</b>：每次自己从脑子里"走"一遍，路就更清楚。翻书重读只是看别人走，自己的路没变宽。</div></div>
<h4 class="vt">今天约 2 小时，按顺序走</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">10'</div><b>白纸回忆</b><span>不看任何资料</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">15'</div><b>周测</b><span>做下面的题</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">15'</div><b>对照找漏</b><span>翻第 1～5 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">30'</div><b>模拟面试</b><span>AI 面试官追问</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">5'</div><b>记错题</b><span>写周复盘</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 反复重读笔记</b>看着眼熟，"感觉都会了"</div>
  <div class="box right"><b>✅ 合上书自己写</b>写不出来的地方，才是真不会</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th></tr>
  <tr><td>合上书自己回想</td><td>检索练习 retrieval practice</td></tr>
  <tr><td>讲给别人听</td><td>费曼学习法</td></tr>
  <tr><td>隔几天再复习一次</td><td>间隔重复 spaced repetition</td></tr></table>`,

  8: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>类</b>是图纸，<b>对象</b>是按图纸造出来的房子</div></div>
<div class="meta"><div class="emo">🏠</div><div class="txt">一张户型图（类）能盖很多套房（对象）。每套房的存款各自独立；小区门口的<b>住户总数牌</b>（static）大家共用一块。</div></div>
<div class="tree">
  <div class="tn top">📐 class Account（图纸）</div>
  <div class="tk">
    <div class="tn">🏠 a = new Account("Bear")<i>存款 7001 分</i></div>
    <div class="tn">🏠 b = new Account("Panda")<i>存款 0 分</i></div>
    <div class="tn shared">🪧 static count = 2<i>所有房子共用</i></div>
  </div>
</div>
<h4 class="vt">封装：钱只能通过柜台存</h4>
<div class="gates">
  <div class="gt g-in"><b>外部代码</b>a.deposit(-5)<span>想存 -5 分</span></div>
  <div class="gt g-chk"><b>柜台 deposit()</b>检查：金额必须大于 0<span>❌ 拒绝，抛出异常</span></div>
  <div class="gt g-safe"><b>保险柜 private</b>balanceCents<span>外面碰不到，只能经过柜台</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>图纸</td><td>类 class</td><td>TS class</td></tr>
  <tr><td>造出来的房子</td><td>对象 / 实例</td><td>new 出来的实例</td></tr>
  <tr><td>保险柜</td><td>private 字段</td><td>#私有字段</td></tr>
  <tr><td>柜台</td><td>方法 method</td><td>类方法</td></tr>
  <tr><td>大家共用的牌子</td><td>static</td><td>static</td></tr>
  <tr><td>盖房时做的事</td><td>构造器</td><td>constructor</td></tr></table>`,

  9: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">同一个按钮，执行谁的版本，看<b>实际插的是哪台机器</b></div></div>
<div class="meta"><div class="emo">🎮</div><div class="txt"><b>万能遥控器</b>（父类 Shape）按下"算面积"：插的是圆就按圆算，插的是矩形就按矩形算。这就是<b>多态</b>。</div></div>
<div class="tree">
  <div class="tn top">🔷 abstract Shape<i>area() 只定规矩，不写做法</i></div>
  <div class="tk">
    <div class="tn">⚪ Circle<i>area = π × r²</i></div>
    <div class="tn">▭ Rect<i>area = 宽 × 高，describe 加前缀</i></div>
  </div>
</div>
<div class="pair"><div class="box right"><b>✅ 方法看实际对象</b>Shape s = new Circle(2);<br>s.area() → 用 Circle 的</div>
  <div class="box wrong"><b>⚠️ 字段看声明类型</b>s.name → "shape"（Shape 的）<br>子类别定义同名字段</div></div>
<div class="duo">
  <div class="side a"><h4>重载 Overload</h4><div class="sr">同一个类里</div><div class="sr">参数必须不同</div><div class="sr">编译时就定了</div></div>
  <div class="side b"><h4>重写 Override</h4><div class="sr">父类和子类之间</div><div class="sr">参数必须相同</div><div class="sr">运行时才决定</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>儿子继承爸爸</td><td>继承 extends</td><td>class extends</td></tr>
  <tr><td>儿子改写爸爸的做法</td><td>重写 @Override</td><td>覆盖父类方法</td></tr>
  <tr><td>调用爸爸的版本</td><td>super</td><td>super</td></tr>
  <tr><td>一个遥控器管多台机器</td><td>多态</td><td>-</td></tr>
  <tr><td>只定规矩不能 new</td><td>抽象类 abstract</td><td>-</td></tr></table>`,

  10: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>接口</b>是插座标准，<b>record</b> 是填好就不能改的快递单</div></div>
<div class="meta"><div class="emo">🔌</div><div class="txt">国家规定了<b>插座标准</b>（接口 Notifier）。短信、邮件按标准做插头（implements），都能插上。以后换成微信通知，墙上的插座不用改。</div></div>
<div class="sock">
  <div class="sk-c">🔌 interface Notifier<i>send(to, msg)</i></div>
  <div class="sk-p">
    <div class="sk">📱 SmsNotifier</div>
    <div class="sk">📧 EmailNotifier</div>
    <div class="sk future">💬 WechatNotifier<i>以后加，调用方不用改</i></div>
  </div>
</div>
<h4 class="vt">record：一行代码，自动生成 5 样东西</h4>
<div class="rec">
  <code>record UserDTO(Long id, String name) {}</code>
  <div class="chips"><span>全参构造器</span><span>id() / name()</span><span>equals</span><span>hashCode</span><span>toString</span><span class="lock">🔒 字段不能改</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>抽象类：是什么</h4><div class="sr">只能继承一个</div><div class="sr">可以有普通字段</div><div class="sr">适合共享代码</div></div>
  <div class="side b"><h4>接口：能做什么</h4><div class="sr">可以实现多个</div><div class="sr">只有常量</div><div class="sr">优先用它</div></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>插座标准</td><td>接口 interface</td><td>TS interface（但带行为）</td></tr>
  <tr><td>按标准做插头</td><td>implements</td><td>implements</td></tr>
  <tr><td>标准里自带的功能</td><td>default 方法</td><td>-</td></tr>
  <tr><td>填好不能改的快递单</td><td>record</td><td>Readonly 对象</td></tr>
  <tr><td>只认标准不认品牌</td><td>面向接口编程</td><td>依赖抽象</td></tr></table>`,
};

// 365 计划页的大图
window.VISUALS.plan = `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">两条线一起走：<b>工作日学 Java</b>，<b>项目日用 TS 先做 AI 项目</b>，第 12 周就开始面试</div></div>
<div class="meta"><div class="emo">🚄</div><div class="txt">像<b>边开车边修路</b>：用你最熟的前端（TS）先把 AI 项目做出来、上线、去面试；Java 一边学，一边把项目后端换成 Java，冲更高的岗位。</div></div>
<h4 class="vt">双轨道：两条线并行，第 12 周开始投简历</h4>
<div class="lanes">
  <div class="lane"><div class="ln-h" style="--c:#6c8cff">📘 工作日<i>每天 1 小时课 + 1 道算法</i></div>
    <div class="ln-r"><span style="--c:#3ecf8e">Java 基础<i>1～6 周</i></span><span style="--c:#6c8cff">后端工程<i>7～12 周</i></span><span style="--c:#b18cff">AI 原理 · Spring 原理 · 并发<i>13～26 周</i></span><span style="--c:#f5b94a">JVM · MySQL · MQ · 系统设计<i>27～40 周</i></span><span style="--c:#ff6b6b">前端深度 · 八股二轮<i>41～52 周</i></span></div></div>
  <div class="lane"><div class="ln-h" style="--c:#3ecf8e">🛠️ 项目日<i>每周 3 小时</i></div>
    <div class="ln-r"><span style="--c:#3ecf8e">A · TS 版 AI 应用<i>1～12 周</i></span><span style="--c:#6c8cff">B · 后端迁到 Java<i>13～26 周</i></span><span style="--c:#f5b94a">C · 高并发改造<i>27～40 周</i></span><span style="--c:#ff6b6b">D · 打磨包装<i>41～52 周</i></span></div></div>
  <div class="lane"><div class="ln-h" style="--c:#ff7eb6">💼 求职<i>第 12 周开始</i></div>
    <div class="ln-r"><span style="--c:#8b91a5;flex:2.6">准备期<i>1～11 周：练模拟面试</i></span><span style="--c:#b18cff;flex:3">投 AI 应用 / 大前端岗<i>12～26 周</i></span><span style="--c:#ff6b6b;flex:6">冲大厂高级全栈<i>26 周起</i></span></div></div>
</div>
<h4 class="vt">每一周都是这样一个循环</h4>
<div class="wk">
  <div class="wd" style="--c:#6c8cff"><b>第 1～5 天 · 课程日</b>1 小时课 + 1 道算法<i>Java / 后端 / 面试知识</i></div>
  <div class="wd" style="--c:#3ecf8e"><b>第 6 天 · 项目日</b>3 小时<i>完成一个项目里程碑</i></div>
  <div class="wd" style="--c:#f5b94a"><b>第 7 天 · 复盘日</b>2 小时<i>闭卷周测 + AI 模拟面试</i></div>
</div>
<div class="meta"><div class="emo">⏱️</div><div class="txt">每周约 <b>12 小时</b>：工作日每天约 1 小时 20 分钟，项目日 3 小时，复盘日 2 小时。项目日和复盘日<b>放在你的周末</b>。</div></div>`;

// 今天页：课程日的时间安排
window.VISUALS.hour = `
<div class="pipe big">
  <div class="pn"><div class="ring" style="--c:#6c8cff">5'</div><b>回忆</b><span>做复习卡</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">25'</div><b>专注学习</b><span>看大图 + 讲解</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#8b91a5">5'</div><b>离开屏幕</b><span>让大脑消化</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">20'</div><b>动手任务</b><span>自己敲代码</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">5'</div><b>闭卷总结</b><span>写 3 句话</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff7eb6">20'</div><b>1 道算法</b><span>Hot 100</span></div>
</div>`;
