// 前 10 天详细课程。所有代码在 JDK 21 上实际运行过，output 为真实输出。
// 每天 60 分钟结构：回忆 5 → 学 25 → 休息 5 → 练 20 → 闭卷总结 5
window.DAYS = {
  1: {
    goal: '装好环境，理解 .java → .class → JVM 的流程，跑通第一个程序',
    why: '面试必问 JDK / JRE / JVM 区别；后面所有 Spring 项目都从 main 方法启动',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>class 类</td><td>代码的组织单位，Java 所有代码都写在类里，类似 TS 的 class</td></tr>
<tr><td>public</td><td>公开，谁都能访问；第 8 天细讲访问修饰符</td></tr>
<tr><td>new</td><td>按类创建一个对象，和 JS 的 new 一样；第 8 天细讲</td></tr>
<tr><td>String[] args</td><td>命令行参数组成的字符串数组，类似 process.argv.slice(2)</td></tr>
<tr><td>System.out.println</td><td>打印一行并换行，相当于 console.log</td></tr>
</table>
<p>Java 程序要先<b>编译</b>再运行，这一点和 JS 不同：</p>
<pre>Hello.java  --javac-->  Hello.class（字节码）  --JVM-->  运行</pre>
<p><b>两条命令</b>：<code>javac Hello.java</code> 编译出 <code>Hello.class</code>；<code>java Hello</code> 运行。<b>java 命令只写类名，不带 .class 后缀</b>，写成 <code>java Hello.class</code> 会被当成类名 "Hello.class" 去找，报"找不到或无法加载主类"。Java 11 起也能 <code>java Hello.java</code> 一步编译并运行单个源文件。</p>
<table>
<tr><th>名词</th><th>是什么</th><th>前端类比</th></tr>
<tr><td>JVM</td><td>执行字节码的虚拟机</td><td>V8</td></tr>
<tr><td>JRE</td><td>JVM + 标准库</td><td>Node 运行时</td></tr>
<tr><td>JDK</td><td>JRE + javac 编译器 + 工具</td><td>Node + tsc + CLI</td></tr>
</table>
<ul>
<li>所有代码都写在<b>类</b>里，没有顶层函数。函数叫<b>方法</b>。</li>
<li><code>public class</code> 的类名必须和文件名一样。</li>
<li><code>main</code> 是入口，<code>static</code> 表示不需要 new 就能调用。</li>
<li>类型错误在编译期暴露，相当于强制开启 strict 的 TypeScript，而且没有 any。</li>
</ul>
<p><b>面试这样答：</b>JVM 是执行字节码的虚拟机；JRE 是 JVM 加标准库，能运行程序；JDK 是 JRE 加 javac 等开发工具，能开发程序。Java 先编译成平台无关的字节码，再由各平台的 JVM 执行，所以能"一次编译，到处运行"。</p>`,
    code: { file: 'Hello.java', verified: true, checkArgs: ['a', 'b', 'c'], checkOutput: 'Hello Java, 参数个数 3', src: `public class Hello {
    public static void main(String[] args) {
        System.out.println("Hello Java, 参数个数 " + args.length);
    }
}`, run: 'javac Hello.java && java Hello a b c\njava Hello.java', output: `Hello Java, 参数个数 3
Hello Java, 参数个数 0` },
    quiz: [
      { code: '// 文件名是 Main.java\npublic class Hello { ... }', opts: ['正常运行', '编译错误', '运行时报错'], ans: 1, explain: 'public 类名必须和文件名一致，否则编译失败。' },
      { code: 'java Hello.class', opts: ['正常运行', '找不到或无法加载主类'], ans: 1, explain: '运行字节码时只写类名，不带 .class 后缀。' },
      { code: 'javac Hello.java 之后，目录里会多出什么文件？', opts: ['Hello.js', 'Hello.class', 'Hello.exe'], ans: 1, explain: 'javac 把源码编译成字节码文件 .class，交给 JVM 执行。' },
    ],
    recall: [
      ['JDK、JRE、JVM 的区别？', 'JVM 执行字节码；JRE = JVM + 标准库；JDK = JRE + javac 等开发工具。'],
      ['Java 为什么"一次编写，到处运行"？', '源码编译成平台无关的字节码，各平台有自己的 JVM 去执行。'],
    ],
    task: '在 <code>~/java-365/day01/</code> 写一个 <code>Me.java</code>，打印你的名字、工作年限、目标公司。分别用 <code>javac + java</code> 和 <code>java Me.java</code> 两种方式运行，执行 <code>ls</code> 看看多出来的 .class 文件。',
    ai: '我是高级前端，今天学了 JDK/JRE/JVM。请你扮演面试官，问我 3 个相关问题，一次只问一个，等我回答后再点评，不要提前给答案。',
  },

  2: {
    goal: '掌握 8 种基本类型，踩一遍整数除法、溢出、浮点精度的坑',
    why: '金额、时间戳、ID 的类型选错是线上事故高发区；面试常考基本类型和精度',
    theory: `
<table>
<tr><th>类型</th><th>大小</th><th>常用场景</th></tr>
<tr><td><b>int</b></td><td>4 字节，约 ±21 亿</td><td>数量、状态码</td></tr>
<tr><td><b>long</b></td><td>8 字节，字面量加 L</td><td>ID、时间戳、金额（分）</td></tr>
<tr><td><b>double</b></td><td>8 字节</td><td>科学计算，<b>不能用于金额</b></td></tr>
<tr><td><b>boolean</b></td><td>-</td><td>开关</td></tr>
<tr><td>char</td><td>2 字节，单引号</td><td>单个字符</td></tr>
<tr><td>byte / short / float</td><td>1 / 2 / 4 字节</td><td>很少用</td></tr>
</table>
<ul>
<li>两个 int 相除结果还是 int：<code>5 / 2 == 2</code>。</li>
<li>int 和 double 混合运算时，int 先提升为 double，结果是 double：<code>2 * 2.0</code> 得 <code>4.0</code>，打印时带 .0。</li>
<li>int 溢出<b>不报错</b>，静默变成负数。</li>
<li><b>先算右边，再赋值</b>：<code>long t = 2147483647 + 1;</code> 右边两个都是 int，先按 int 算并溢出成 -2147483648，再存进 long，赋给 long 救不回来。要写成 <code>2147483647L + 1</code>，让右边按 long 算。</li>
<li><b>char 参与运算会提升为 int</b>：char 本质是字符编码数字，<code>'a'</code> 是 97、<code>'A'</code> 是 65，所以 <code>'a' + 1</code> 得 98 而不是 "b"；想要字符要强转 <code>(char) ('a' + 1)</code>。JS 里 <code>'a' + 1</code> 是字符串拼接 "a1"，别混。</li>
<li><code>var</code> 只是类型推断，推断完类型固定，和 JS 的 var 无关。</li>
<li><code>final</code> 相当于 const：变量不能再赋值；如果它指向数组或对象，里面的内容仍然能改（和 JS 的 const 一样）。</li>
</ul>
<h4>类型转换：小转大自动，大转小要强转</h4>
<table>
<tr><th>写法</th><th>结果</th><th>说明</th></tr>
<tr><td><code>long x = 5;</code></td><td>5</td><td>int 自动变 long，不会丢数据</td></tr>
<tr><td><code>(int) 3.9</code></td><td>3</td><td>直接砍掉小数，不是四舍五入</td></tr>
<tr><td><code>(int) -3.9</code></td><td>-3</td><td>向 0 截断</td></tr>
<tr><td><code>(byte) 200</code></td><td>-56</td><td>超出 byte 范围，只保留低 8 位</td></tr>
<tr><td><code>-10 % 3</code></td><td>-1</td><td>取余的正负跟被除数走</td></tr>
<tr><td><code>7 / -2</code></td><td>-3</td><td>整数除法向 0 截断，JS 的 Math.floor 会得到 -4</td></tr>
</table>
<h4>溢出怎么防</h4>
<ul>
<li>可能超过 21 亿的值直接用 long：订单金额（分）、毫秒时间戳、自增 ID。</li>
<li>需要发现溢出时用 <code>Math.addExact(a, b)</code>，溢出会抛 <code>ArithmeticException: integer overflow</code>，不会悄悄变负数。</li>
<li>金额用 <code>BigDecimal</code> 时<b>一定用字符串构造</b>：<code>new BigDecimal("0.1")</code> 是精确的 0.1，<code>new BigDecimal(0.1)</code> 得到的是 0.1000000000000000055…</li>
</ul>
<p>和 JS 对比：JS 只有一种 number（64 位浮点），整数超过 2<sup>53</sup> 才丢精度；Java 把整数和小数分成不同类型，换来性能和明确性，代价是你要自己选对类型。</p>
<p><b>面试这样答：</b>Java 有 8 种基本类型：byte、short、int、long、float、double、boolean、char。整数默认 int，两个 int 相除会截断小数，超出范围会静默溢出；金额不能用 double，要用 BigDecimal 或 long 存分。</p>`,
    code: { file: 'Basics.java', verified: true, src: `public class Basics {
    public static void main(String[] args) {
        System.out.println(5 / 2);
        System.out.println(5 / 2.0);
        int max = Integer.MAX_VALUE;
        System.out.println(max + 1);
        long big = 3_000_000_000L;
        System.out.println(big);
        System.out.println(0.1 + 0.2);
        char c = 'A';
        System.out.println(c + 1);
        System.out.println((char) (c + 1));
        var name = "Bear";
        var age = 28;
        System.out.println(name + " " + age);
    }
}`, run: 'java Basics.java', output: `2
2.5
-2147483648
3000000000
0.30000000000000004
66
B
Bear 28` },
    quiz: [
      { code: 'System.out.println(7 / 2);', opts: ['3.5', '3', '4'], ans: 1, explain: '整数除法直接截断小数。' },
      { code: 'long t = 2147483647 + 1;\nSystem.out.println(t);', opts: ['2147483648', '-2147483648', '编译错误'], ans: 1, explain: '右边先按 int 计算并溢出，再赋给 long。要写成 2147483647L + 1。' },
      { code: "char c = 'a';\nSystem.out.println(c + 1);", opts: ['b', '98', 'a1'], ans: 1, explain: "char 参与运算会提升为 int，'a' 是 97。" },
    ],
    recall: [
      ['Java 的 8 种基本类型？', 'byte、short、int、long、float、double、boolean、char。'],
      ['金额为什么不能用 double？怎么存？', '浮点有精度误差（0.1+0.2≠0.3）。用 BigDecimal（字符串构造）或 long 存分。'],
      ['Integer.MAX_VALUE + 1 等于多少？', '-2147483648，静默溢出不报错。'],
    ],
    task: '写 <code>Price.java</code>：商品单价 19.9 元，买 3 件，分别用 double 和 long（分）计算总价并打印，观察差别。再用 <code>new java.math.BigDecimal("19.9")</code> 算一遍。',
    ai: '我今天学了 Java 基本类型。请出 3 道"猜输出"题考我（涉及溢出、整数除法、类型转换），一次一道，我答完你再揭晓答案并解释。',
  },

  3: {
    goal: '彻底分清 == 和 equals，理解 String 不可变和 StringBuilder',
    why: '字符串比较写错是后端新人最常见的 bug；"String 为什么不可变"是面试高频题',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>NPE</td><td>NullPointerException，对 null 调方法时抛出，类似 JS 的 Cannot read properties of null</td></tr>
<tr><td>常量池</td><td>JVM 存字符串字面量的公共区域，相同字面量只存一份</td></tr>
<tr><td>文本块 """</td><td>Java 15+ 的多行字符串，类似 JS 的模板字符串但不能插值</td></tr>
<tr><td>formatted / %s %d</td><td>按占位符填值，%s 填字符串、%d 填整数，类似 util.format</td></tr>
<tr><td>线程安全</td><td>多个线程同时用也不会出错；JS 单线程基本不用操心</td></tr>
<tr><td>hashCode</td><td>对象算出的一个整数"指纹"，HashMap 靠它快速定位；第 12 天细讲</td></tr>
<tr><td>HashMap</td><td>键值对容器，相当于 JS 的 Map；第 4 天会用到</td></tr>
</table>
<ul>
<li><code>==</code>：基本类型比值，引用类型比<b>地址</b>。</li>
<li><code>equals()</code>：比内容。字符串比较一律用 equals。</li>
<li>字符串字面量放在<b>常量池</b>，相同字面量共用一个对象；<code>new String()</code> 一定创建新对象。</li>
<li>String 不可变：<code>s.toUpperCase()</code> 返回新字符串，s 本身不变。<code>trim()</code>、<code>strip()</code>、<code>replace()</code>、<code>substring()</code> 等所有"修改"方法都一样，必须写 <code>s = s.trim()</code> 接住返回值。</li>
<li><b>+ 从左到右算，遇到字符串后变拼接</b>：<code>1 + 2 + "3"</code> 先算 1+2=3 再拼成 "33"；<code>"3" + 1 + 2</code> 是 "312"。想先算数字就加括号：<code>"3" + (1 + 2)</code> 得 "33"。规则和 JS 一样。</li>
<li>循环拼接用 <code>StringBuilder</code>，避免每次拼接都创建新对象。</li>
<li>防 NPE 写法：<code>"admin".equals(role)</code>，常量放前面。</li>
</ul>
<p><b>String 为什么不可变</b>：常量池复用省内存；天然线程安全；hashCode 可缓存，适合做 HashMap 的 key；作为类名、URL、密码参数时不会被篡改。</p>
<h4>String 常用方法（对照 JS）</h4>
<table>
<tr><th>Java</th><th>JS</th><th>注意</th></tr>
<tr><td><code>s.length()</code></td><td><code>s.length</code></td><td>Java 是方法，要加括号</td></tr>
<tr><td><code>s.charAt(0)</code></td><td><code>s[0]</code></td><td>返回 char，不是 String</td></tr>
<tr><td><code>s.substring(1, 3)</code></td><td><code>s.slice(1, 3)</code></td><td>左闭右开，不支持负数下标</td></tr>
<tr><td><code>s.contains("a")</code></td><td><code>s.includes("a")</code></td><td></td></tr>
<tr><td><code>s.strip()</code></td><td><code>s.trim()</code></td><td>Java 11+，能去掉全角空格；老的 trim 只去 ASCII 空白</td></tr>
<tr><td><code>s.isBlank()</code></td><td><code>!s.trim()</code></td><td>全是空白返回 true</td></tr>
<tr><td><code>"ab".repeat(2)</code></td><td><code>"ab".repeat(2)</code></td><td>一样</td></tr>
<tr><td><code>"a,b,,c".split(",")</code></td><td>同</td><td>结果长度 4；但<b>末尾</b>的空串会被丢掉</td></tr>
<tr><td><code>String.join("-", list)</code></td><td><code>arr.join("-")</code></td><td></td></tr>
</table>
<h4>为什么 == 有时也"碰巧对"</h4>
<p>字面量 <code>"hello"</code> 在编译期就放进常量池，两个变量拿到同一个对象，所以 <code>==</code> 为 true。但从数据库、接口、用户输入拿到的字符串都是运行时新建的对象，<code>==</code> 必然是 false。<b>测试时能过、线上出错</b>，这就是它危险的地方。</p>
<h4>比较时防 NPE</h4>
<ul>
<li><code>"admin".equals(role)</code>：常量放前面，role 为 null 也安全。</li>
<li><code>Objects.equals(a, b)</code>：两边都可能为 null 时用它，<code>Objects.equals(null, null)</code> 为 true。</li>
</ul>
<p><b>面试这样答：</b>== 对引用类型比较的是地址，equals 比较内容，String 重写了 equals。字面量在常量池里复用，new String 一定创建新对象。String 不可变，好处是常量池复用、线程安全、hashCode 可缓存，适合做 HashMap 的 key。</p>`,
    code: { file: 'StringDemo.java', verified: true, src: `public class StringDemo {
    public static void main(String[] args) {
        String a = "hello";
        String b = "hello";
        String c = new String("hello");
        System.out.println(a == b);
        System.out.println(a == c);
        System.out.println(a.equals(c));

        String s = "Java";
        s.toUpperCase();
        System.out.println(s);
        s = s.toUpperCase();
        System.out.println(s);

        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 3; i++) {
            sb.append(i).append(",");
        }
        System.out.println(sb.toString());

        String json = """
                {"name": "%s", "age": %d}
                """.formatted("Bear", 28);
        System.out.print(json);
    }
}`, run: 'java StringDemo.java', output: `true
false
true
Java
JAVA
0,1,2,
{"name": "Bear", "age": 28}` },
    quiz: [
      { code: 'String a = "hi";\nString b = new String("hi");\nSystem.out.println(a == b);', opts: ['true', 'false'], ans: 1, explain: 'new 一定创建新对象，== 比较地址。' },
      { code: 'String s = " java ";\ns.trim();\nSystem.out.println("[" + s + "]");', opts: ['[java]', '[ java ]'], ans: 1, explain: 'String 不可变，trim 的返回值没接收。' },
      { code: 'System.out.println(1 + 2 + "3" + 4 + 5);', opts: ['12345', '3345', '339', '15'], ans: 1, explain: '从左到右：1+2=3，3+"3"="33"，之后都是字符串拼接。' },
    ],
    recall: [
      ['== 和 equals 的区别？', '== 对引用类型比地址；equals 比内容（String 已重写）。'],
      ['String 为什么设计成不可变？', '常量池复用、线程安全、hashCode 可缓存、安全性。'],
      ['String / StringBuilder / StringBuffer 区别？', 'String 不可变；StringBuilder 可变、非线程安全、快；StringBuffer 方法加了 synchronized，线程安全、慢。'],
    ],
    task: '写 <code>Mask.java</code>：实现 <code>static String maskPhone(String phone)</code>，把 13812345678 变成 138****5678。phone 为 null 或长度不是 11 时原样返回。用 StringBuilder 或 substring 都行。',
    ai: '请用"苏格拉底式提问"帮我理解 Java 字符串常量池：不要直接讲答案，通过一连串问题引导我自己说出 a == b 为 true、a == c 为 false 的原因。',
  },

  4: {
    goal: '理解包装类、自动装箱 / 拆箱，避开 Integer 缓存和拆箱 NPE 两个坑',
    why: '集合里只能放包装类；Long 类型 ID 用 == 比较、Map.get 拆箱 NPE 都是真实线上 bug',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>import java.util.*</td><td>导入 java.util 包下所有类，类似 import * from，java.lang 包不用导</td></tr>
<tr><td>List&lt;Integer&gt;</td><td>尖括号是泛型，表示"装 Integer 的列表"，同 TS 的 Array&lt;number&gt;</td></tr>
<tr><td>ArrayList</td><td>可变长数组，最接近 JS 的数组；第 22 天细讲</td></tr>
<tr><td>Map / HashMap</td><td>键值对容器，Map 是接口，HashMap 是实现，类似 JS 的 Map</td></tr>
<tr><td>try / catch</td><td>捕获异常，和 JS 的 try/catch 一样；第 29 天细讲</td></tr>
</table>
<p>每个基本类型都有对应的包装类：<code>int→Integer</code>、<code>long→Long</code>、<code>double→Double</code>、<code>boolean→Boolean</code>、<code>char→Character</code>。</p>
<ul>
<li><b>自动装箱</b>：<code>Integer x = 5;</code> 实际是 <code>Integer.valueOf(5)</code>。</li>
<li><b>自动拆箱</b>：<code>int y = x;</code> 实际是 <code>x.intValue()</code>，x 为 null 时抛 NPE。</li>
<li><b>缓存</b>：Integer / Long 对 -128～127 缓存，范围内 == 为 true，超出为 false。</li>
<li><code>Long.equals(Integer)</code> 为 false：类型不同，equals 直接返回 false。注意 <code>1000</code> 不带 L 是 int 字面量，传给 equals 时被装箱成 <b>Integer</b>，所以 <code>id.equals(1000)</code> 也是 false，要写 <code>id.equals(1000L)</code>。</li>
<li><code>list.remove(1)</code> 按下标删；<code>list.remove(Integer.valueOf(1))</code> 按值删。原因：List 有 <code>remove(int index)</code> 和 <code>remove(Object o)</code> 两个重载，传 int 能精确匹配 remove(int)，编译器不会去装箱。</li>
</ul>
<p>结论：<b>包装类比较一律用 equals</b>；从 Map 取数用 <code>getOrDefault</code>。</p>
<p><b>面试这样答：</b>int 是基本类型，默认 0；Integer 是包装类，默认 null，能放进集合。自动装箱调用 valueOf，Integer 缓存了 -128～127，所以包装类比较必须用 equals。自动拆箱时如果是 null 会抛 NullPointerException，常见于 Map.get 和数据库可空字段。</p>`,
    code: { file: 'Boxing.java', verified: true, src: `import java.util.*;

public class Boxing {
    public static void main(String[] args) {
        Long a = 127L, b = 127L;
        Long c = 1000L, d = 1000L;
        System.out.println(a == b);
        System.out.println(c == d);
        System.out.println(c.equals(d));
        System.out.println(c.equals(1000));

        List<Integer> list = new ArrayList<>(List.of(10, 20, 30));
        list.remove(1);
        System.out.println(list);
        list.remove(Integer.valueOf(10));
        System.out.println(list);

        Map<String, Integer> stock = new HashMap<>();
        try {
            int n = stock.get("apple");
        } catch (NullPointerException e) {
            System.out.println("NPE: 拆箱 null");
        }
        int safe = stock.getOrDefault("apple", 0);
        System.out.println(safe);
    }
}`, run: 'java Boxing.java', output: `true
false
true
false
[10, 30]
[30]
NPE: 拆箱 null
0` },
    quiz: [
      { code: 'Integer x = 128, y = 128;\nSystem.out.println(x == y);', opts: ['true', 'false'], ans: 1, explain: '超出 -128～127 缓存范围，是两个不同对象。' },
      { code: 'Integer v = null;\nint w = v;', opts: ['w = 0', 'w = null', 'NullPointerException'], ans: 2, explain: '拆箱会调用 v.intValue()。' },
      { code: 'Long id = 1000L;\nSystem.out.println(id.equals(1000));', opts: ['true', 'false'], ans: 1, explain: '1000 被装箱成 Integer，Long.equals 类型不同直接返回 false。' },
    ],
    recall: [
      ['int 和 Integer 的区别？', 'int 是基本类型，默认 0，不能为 null；Integer 是对象，默认 null，能放进集合。'],
      ['Integer a=128, b=128; a==b？', 'false。缓存范围只有 -128～127。'],
      ['自动拆箱有什么坑？', '包装类为 null 时拆箱抛 NPE，常见于 Map.get、数据库可空字段。'],
    ],
    task: '写 <code>Stock.java</code>：用 <code>Map&lt;String, Integer&gt;</code> 存库存，实现 <code>static int take(Map&lt;String,Integer&gt; m, String sku, int n)</code>，库存不足或商品不存在时返回 -1，成功返回剩余库存。不允许出现 NPE。',
    ai: '我写了一段 Java 代码，请只指出可能的 bug 位置和原因，不要直接给修复后的代码：\n（把你的 Stock.java 粘贴在这里）',
  },

  5: {
    goal: '掌握 Java 的控制流、数组、方法重载，确认"Java 只有值传递"',
    why: '"Java 是值传递还是引用传递"是经典面试题；switch 表达式和模式匹配是现代 Java 写法',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>Object</td><td>所有类的祖宗类型，什么对象都能装，类似 TS 的 unknown</td></tr>
<tr><td>instanceof</td><td>判断对象是不是某类型，和 JS 的 instanceof 一样</td></tr>
<tr><td>int... 可变参数</td><td>调用时可传任意个 int，方法里当数组用，类似 JS 的 ...rest</td></tr>
<tr><td>Arrays</td><td>操作数组的工具类，需要 import java.util.Arrays</td></tr>
</table>
<ul>
<li><code>if</code> 条件必须是 boolean，没有 truthy / falsy。</li>
<li>增强 for：<code>for (int x : arr)</code>，类似 for...of。</li>
<li>switch 表达式（Java 14+）用 <code>-&gt;</code>，不穿透，可以直接返回值。</li>
<li>模式匹配：<code>if (obj instanceof String s)</code>，判断和转换一步完成。在 <code>&amp;&amp;</code> 右边也能直接用 s：只有左边为 true（已确认是 String 并绑定好 s）才会执行右边。</li>
<li>数组定长，<code>arr.length</code> 是属性；打印用 <code>Arrays.toString</code>。<code>new int[3]</code> 会把每个元素填成默认值：数字 0、boolean false、引用类型 null，不会是 undefined。合法下标是 0～length-1，越界直接抛异常。</li>
<li><b>重载</b>：同名方法、参数列表不同。只有返回值不同不算重载，而且两个方法签名重复，会直接编译报错（already defined）。</li>
<li><b>只有值传递</b>：引用类型传的是地址的副本。能改对象内容，但让参数指向新对象不影响外面。和 JS 一样。</li>
</ul>
<h4>方法重载怎么选：先精确，再放大，再装箱，最后可变参数</h4>
<p>有 <code>f(long)</code>、<code>f(Integer)</code>、<code>f(int...)</code> 三个重载，调用 <code>f(1)</code> 会选 <b>f(long)</b>：编译器优先做基本类型放大（int→long），其次才考虑装箱（int→Integer），可变参数排最后。面试偶尔会考这个顺序。</p>
<h4>带标签的 break / continue</h4>
<p>多层循环想直接跳出外层，用标签。JS 也有这个语法，只是很少用。</p>
<pre>outer:
for (int i = 0; i &lt; 3; i++)
    for (int j = 0; j &lt; 3; j++) {
        if (j == 1) continue outer;   // 直接进入外层下一轮
        if (i == 2) break outer;      // 直接结束两层循环
        System.out.print(i + "" + j + " ");
    }
// 输出：00 10</pre>
<h4>数组常用工具</h4>
<table>
<tr><th>需求</th><th>Java</th></tr>
<tr><td>打印</td><td><code>Arrays.toString(arr)</code></td></tr>
<tr><td>排序</td><td><code>Arrays.sort(arr)</code>（原地）</td></tr>
<tr><td>复制 / 扩容</td><td><code>Arrays.copyOf(arr, newLen)</code></td></tr>
<tr><td>填充</td><td><code>Arrays.fill(arr, 0)</code></td></tr>
<tr><td>比较内容</td><td><code>Arrays.equals(a, b)</code>，<code>a.equals(b)</code> 比的是地址</td></tr>
<tr><td>二维数组</td><td><code>int[][] g = new int[3][4];</code>，<code>g.length</code> 是行数</td></tr>
</table>
<h4>值传递再强调一次</h4>
<p>"能改到外面"只有一种情况：通过参数里的地址去<b>修改对象内容</b>（<code>arr[0] = 100</code>、<code>user.setName()</code>）。给参数重新赋值（<code>arr = new int[]{}</code>、<code>s = "x"</code>）永远只影响方法内部。String 不可变，所以传 String 进方法，外面一定不会变。</p>
<p><b>面试这样答：</b>Java 只有值传递。基本类型传的是值的副本；引用类型传的是地址的副本，所以方法里能改对象内容，但让参数指向新对象不影响外面。重载是同一个类里方法名相同、参数列表不同，编译期决定调用哪个。</p>`,
    code: { file: 'FlowDemo.java', verified: true, src: `import java.util.Arrays;

public class FlowDemo {
    static int add(int a, int b) { return a + b; }
    static double add(double a, double b) { return a + b; }
    static String add(String a, String b) { return a + b; }

    static String level(int score) {
        return switch (score / 10) {
            case 10, 9 -> "A";
            case 8 -> "B";
            case 7, 6 -> "C";
            default -> "D";
        };
    }

    static void change(int num, int[] arr) {
        num = 100;
        arr[0] = 100;
    }

    public static void main(String[] args) {
        System.out.println(add(1, 2));
        System.out.println(add(1.5, 2.5));
        System.out.println(add("1", "2"));

        int[] scores = {95, 82, 67, 40};
        for (int s : scores) {
            System.out.print(level(s) + " ");
        }
        System.out.println();

        int num = 1;
        int[] arr = {1, 2, 3};
        change(num, arr);
        System.out.println(num + " " + Arrays.toString(arr));

        Object obj = "I am a String";
        if (obj instanceof String str && str.length() > 5) {
            System.out.println(str.toUpperCase());
        }
    }
}`, run: 'java FlowDemo.java', output: `3
4.0
12
A B C D 
1 [100, 2, 3]
I AM A STRING` },
    quiz: [
      { code: 'static void f(int[] a) { a = new int[]{9}; }\nint[] arr = {1};\nf(arr);\nSystem.out.println(arr[0]);', opts: ['9', '1'], ans: 1, explain: '参数 a 指向了新数组，外面的 arr 不受影响。' },
      { code: 'int n = 0;\nif (n) { System.out.println("yes"); }', opts: ['输出 yes', '不输出', '编译错误'], ans: 2, explain: 'if 条件必须是 boolean。' },
      { code: 'int[] a = new int[3];\nSystem.out.println(a[3]);', opts: ['0', 'undefined', 'ArrayIndexOutOfBoundsException'], ans: 2, explain: 'Java 数组越界直接抛异常。' },
    ],
    recall: [
      ['Java 是值传递还是引用传递？', '只有值传递。引用类型传的是地址的副本。'],
      ['什么是方法重载？', '同一个类中方法名相同、参数列表不同。只有返回值不同不算。'],
      ['switch 表达式和传统 switch 的区别？', '箭头语法不穿透，不用写 break，可以直接作为表达式返回值。'],
    ],
    task: '写 <code>Fizz.java</code>：打印 1～30，3 的倍数打印 Fizz，5 的倍数打印 Buzz，同时满足打印 FizzBuzz。判断逻辑放进 <code>static String fizz(int n)</code>，用 switch 表达式或 if 都行，不看任何资料完成。',
    ai: '请用 3 句话以内解释"Java 只有值传递"，然后给我一段新代码让我预测输出，我答完你再判断对错。',
  },

  6: {
    goal: '项目日 M1：用你最熟的 TypeScript，写一个能流式输出的大模型对话脚本',
    why: '主线项目从今天开始。先用强项 TS 做出 AI 应用，第 12 周上线就能开始投 AI 应用 / 大前端岗；流式输出是 AI 面试必问的工程题',
    theory: `
<p>今天是<b>项目日（3 小时）</b>，不学新 Java 语法。目标是跑通主线项目的第一步。</p>
<ul>
<li>几乎所有大模型厂商都兼容 OpenAI 的接口格式：<code>POST {base}/chat/completions</code>，请求体里放 <code>model</code>、<code>messages</code>、<code>stream</code>。</li>
<li><code>messages</code> 是对话历史，<code>role</code> 有三种：<code>system</code>（设定角色）、<code>user</code>（用户）、<code>assistant</code>（模型之前的回答）。模型本身不记得上下文，<b>每次都要把历史全发过去</b>。</li>
<li><code>stream: true</code> 时，服务端用 <b>SSE</b>（Server-Sent Events）一小段一小段地推送，每段是一行 <code>data: {json}</code>，最后一行是 <code>data: [DONE]</code>。</li>
<li><b>关键难点</b>：网络会把一行切成两半送到。所以要用缓冲区：按换行切分，最后一段可能不完整，留到下一块再拼。中文字符也可能被切开，<code>TextDecoder</code> 要传 <code>{ stream: true }</code>。</li>
<li>API Key 只从环境变量读，<b>绝不写进代码或提交到 Git</b>。</li>
</ul>
<p>本例默认用 DeepSeek（<code>https://api.deepseek.com</code>，模型 <code>deepseek-flash</code>，这是官方价格页 api-docs.deepseek.com/quick_start/pricing 写明的模型名；模型名会随厂商更新，跑不通先查官方文档），换其他兼容厂商只要改 <code>LLM_BASE_URL</code> 和 <code>LLM_MODEL</code>。</p>
<p><b>运行环境</b>：<code>node chat.ts</code> 直接跑 TS 需要 Node 22.18+ / 23.6+（Node 会剥掉类型注解再执行），更低版本用 <code>npx tsx chat.ts</code>。代码里在最外层直接写了 <code>await</code>（顶层 await），只有 ES Module 支持；Node 检测到这种语法会自动按 ESM 运行，若报错就在同目录 package.json 里加 <code>"type": "module"</code>。</p>`,
    code: { file: 'chat.ts', verified: false, env: '需要大模型 API Key；解析逻辑已用本地模拟服务实际运行验证', src: "// 用法：LLM_API_KEY=你的key node chat.ts \"你的问题\"\ntype Msg = { role: 'system' | 'user' | 'assistant'; content: string }\n\nconst BASE = process.env.LLM_BASE_URL ?? 'https://api.deepseek.com'\nconst MODEL = process.env.LLM_MODEL ?? 'deepseek-flash'\nconst KEY = process.env.LLM_API_KEY\nif (!KEY) throw new Error('请先设置环境变量 LLM_API_KEY')\n\nconst messages: Msg[] = [\n  { role: 'system', content: '你是一名简洁的 Java 老师，回答不超过 3 句话。' },\n  { role: 'user', content: process.argv[2] ?? '用一句话解释 JVM' },\n]\n\nconst res = await fetch(\`${BASE}/chat/completions\`, {\n  method: 'POST',\n  headers: { 'Content-Type': 'application/json', Authorization: \`Bearer ${KEY}\` },\n  body: JSON.stringify({ model: MODEL, messages, stream: true }),\n})\nif (!res.ok || !res.body) throw new Error(\`HTTP ${res.status}: ${await res.text()}\`)\n\nconst decoder = new TextDecoder()\nlet buffer = ''\nlet chars = 0\nfor await (const chunk of res.body) {\n  buffer += decoder.decode(chunk, { stream: true })\n  const lines = buffer.split('\\n')\n  buffer = lines.pop() ?? '' // 最后一行可能被网络切断，留到下一块再拼\n  for (const line of lines) {\n    if (!line.startsWith('data:')) continue\n    const data = line.slice(5).trim()\n    if (data === '[DONE]') continue\n    const delta: string | undefined = JSON.parse(data).choices?.[0]?.delta?.content\n    if (delta) {\n      process.stdout.write(delta)\n      chars += delta.length\n    }\n  }\n}\nconsole.log(\`\\n--- 共 ${chars} 个字 ---\`)", run: '# Node 23.6+ 可以直接运行 .ts；更低版本用 npx tsx chat.ts\nexport LLM_API_KEY=你的key\nnode chat.ts "用一句话解释 JVM"', output: `JVM 是执行 Java 字节码的虚拟机。
--- 共 21 个字 ---
（这是对本地模拟服务的真实输出；接真实模型时内容会不同，但应该一个字一个字地出现）` },
    quiz: [
      { code: '大模型记得你上一句说了什么吗？', opts: ['记得，服务端保存了会话', '不记得，每次都要把历史 messages 全部发过去'], ans: 1, explain: 'Chat Completions 接口是无状态的，"记忆"靠客户端每次带上历史消息。' },
      { code: '收到一块数据：data: {"choices":[{"del\n直接 JSON.parse 会怎样？', opts: ['正常解析', '报错，因为这行还没收完整'], ans: 1, explain: '网络分包会切断一行，要用缓冲区拼接后再解析。' },
      { code: 'API Key 应该放在哪？', opts: ['写在代码里方便', '环境变量 / 服务端 .env，不进 Git', '前端 localStorage'], ans: 1, explain: 'Key 一旦进 Git 或前端就等于公开，要立即作废重发。' },
    ],
    recall: [
      ['SSE 流式输出的数据格式？', '每段一行 data: {json}，段之间空行分隔，结束是 data: [DONE]。'],
      ['流式解析为什么要缓冲区？', '网络分包会把一行切成两半，要按换行切分，最后一段不完整时留到下一块再拼接。'],
      ['大模型怎么实现"多轮对话记忆"？', '接口无状态，客户端每次把历史 messages 一起发送；历史太长时要截断或做摘要。'],
    ],
    task: '① 在 GitHub 新建仓库 <code>ai-knowledge-base</code>，把 <code>chat.ts</code> 放进去，<code>.gitignore</code> 里加 <code>.env</code>。② 去 DeepSeek 或其他厂商申请 Key，用真实模型跑通。③ 加一个功能：循环读取命令行输入，实现多轮对话（每轮把历史 messages 带上）。④ 到"项目"页把 M1 的仓库链接填上，标记完成。',
    ai: '我在做 AI 项目的第一步：用 TypeScript 调大模型流式接口。下面是我的代码（粘贴）。请按大厂 Code Review 标准指出问题：错误处理、分包解析、超时、Key 安全，只指出问题和原因，不要直接给改好的代码。',
  },

  7: {
    goal: '闭卷复盘第 1 周：先测再看，把错的记进错题本',
    why: '研究显示"自我测试"比"重读笔记"记得牢得多；复盘日不学新内容，用模拟面试检验能不能讲出来',
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，顺序很重要，<b>不要先翻笔记</b>：</p>
<ol>
<li><b>10 分钟</b>：白纸闭卷写出本周所有知识点（类型、String、包装类、值传递、switch……），能写多少写多少。</li>
<li><b>15 分钟</b>：做下面的周测，再到"复习"页把本周卡片过一遍。</li>
<li><b>15 分钟</b>：对照第 1～5 天的内容，找出白纸上漏掉的和测验错的。</li>
<li><b>30 分钟</b>：到"面试"页做一轮 <b>Java 后端八股 · 一面</b>模拟面试，结束后看评分，把薄弱点加入复习卡。</li>
<li><b>5 分钟</b>：把错的记进错题本，规划下周。</li>
</ol>
<h4>本周知识地图（白纸回忆时按这张图对照）</h4>
<table>
<tr><th>天</th><th>必须能说出来的</th><th>最常见的错</th></tr>
<tr><td>1</td><td>JDK ⊃ JRE ⊃ JVM；.java → javac → .class → JVM</td><td>文件名和 public 类名不一致；运行时加了 .class 后缀</td></tr>
<tr><td>2</td><td>8 种基本类型；int 约 ±21 亿；金额用 long 存分或 BigDecimal</td><td>5 / 2 以为是 2.5；new BigDecimal(0.1)</td></tr>
<tr><td>3</td><td>== 比地址，equals 比内容；String 不可变及原因</td><td>s.trim() 不接收返回值；用 == 比字符串</td></tr>
<tr><td>4</td><td>包装类、自动装拆箱、-128～127 缓存</td><td>Long 用 == 比较；Map.get 拆箱 NPE</td></tr>
<tr><td>5</td><td>只有值传递；重载；switch 表达式；模式匹配</td><td>if (n) 这种 JS 写法；以为给参数赋值能改外面</td></tr>
</table>
<h4>怎么判断自己真的掌握了</h4>
<ul>
<li>白纸写出的知识点覆盖上表 80% 以上。</li>
<li>周测 5 题对 4 题以上；错的题能说清<b>为什么错</b>，而不只是记住正确选项。</li>
<li>能对着别人用 30 秒讲清"== 和 equals"和"Java 只有值传递"，中间不卡壳、不翻笔记。</li>
</ul>
<h4>模拟面试建议</h4>
<p>去"面试"页选 <b>Java 后端八股 · 一面</b>。本周内容浅，重点练<b>表达结构</b>：先给一句话结论，再举一个例子，最后说一个坑。答不出来的题，在面试页手动记录里写成"知识点：正确答案"，会自动变成复习卡。</p>`,
    quiz: [
      { code: 'Integer x = 100, y = 100;\nSystem.out.println(x == y);', opts: ['true', 'false'], ans: 0, explain: '100 在缓存范围内。' },
      { code: 'System.out.println(5 / 2 * 2.0);', opts: ['5.0', '4.0', '4'], ans: 1, explain: '先算 5/2=2（整数除法），再 2*2.0=4.0。' },
      { code: 'String s = null;\nSystem.out.println("a".equals(s));', opts: ['false', 'NPE'], ans: 0, explain: '常量在前，s 为 null 也安全。反过来 s.equals("a") 才会 NPE。' },
      { code: 'final int[] arr = {1, 2};\narr[0] = 9;\nSystem.out.println(arr[0]);', opts: ['9', '编译错误'], ans: 0, explain: 'final 限制的是引用不能指向别的数组，内容可以改。' },
      { code: 'var x = 10;\nx = "ten";', opts: ['正常', '编译错误'], ans: 1, explain: 'var 推断为 int 后类型固定。' },
    ],
    recall: [
      ['用一句话讲清 == 和 equals', '== 比地址（引用类型），equals 比内容。'],
      ['本周最容易错的 3 个点？', '整数除法与溢出、包装类缓存与拆箱 NPE、String 不可变要接收返回值。（写出你自己的版本）'],
    ],
    task: '在 <code>java-365/week01-review.md</code> 写周复盘：① 本周掌握了什么 ② 周测错了哪些、为什么 ③ 下周目标。push 到 GitHub。',
    ai: '我要做费曼输出。我会用自己的话解释"Java 只有值传递"，请你：1) 指出理解错误 2) 指出表达不清的地方 3) 帮我改成面试时 30 秒的标准回答。我的解释是：（写在这里）',
  },

  8: {
    goal: '学会定义类：字段、构造器、封装、this、static',
    why: 'Spring 里的 Entity、DTO、Service 全是类；封装是面向对象三大特性之一，面试必问',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>static class 嵌套类</td><td>写在另一个类里面的类，示例为了单文件运行才这么写；第 16 天细讲</td></tr>
<tr><td>包 package</td><td>类所在的目录 / 命名空间，类似前端按文件夹分模块；第 11 天细讲</td></tr>
<tr><td>throw / 异常</td><td>throw new XxxException("原因") 抛出错误，同 JS 的 throw new Error()</td></tr>
<tr><td>IllegalArgumentException</td><td>JDK 自带的"参数不合法"异常，校验入参时最常用</td></tr>
</table>
<p>和 TS 的 class 很像，区别在于 Java 更强调<b>封装</b>：</p>
<ul>
<li>字段一般写成 <code>private</code>，通过方法访问，外部不能直接改。</li>
<li>构造器名字和类名相同，没有返回值。不写时编译器生成一个无参构造器。</li>
<li><code>this</code> 指当前对象，用来区分同名的参数和字段。</li>
<li><code>static</code> 字段属于类，所有对象共享一份，例如计数器。</li>
<li><code>final</code> 字段只能在构造器里赋值一次。</li>
<li>对象变量存的是引用：<code>Account c = a;</code> 之后 a 和 c 是同一个对象。</li>
</ul>
<p><b>为什么要封装</b>：把校验逻辑放在方法里（比如存款金额必须大于 0），任何调用方都绕不过去，数据始终合法。</p>
<h4>一个对象创建时，代码按什么顺序执行</h4>
<p>面试常考"初始化顺序"。规则是：<b>类第一次被用到时</b>先做静态部分（只做一次），之后<b>每次 new</b> 再做实例部分。</p>
<pre>static int n = init("静态字段");
static { System.out.println("静态代码块"); }
int a = init("实例字段");
F() { System.out.println("构造器"); }

// 第一次 new F() 时输出：
// 静态字段 → 静态代码块 → 实例字段 → 构造器
// 再 new 一次只输出：实例字段 → 构造器</pre>
<p>同类型的按代码书写顺序执行；有父类时先父后子（父静态 → 子静态 → 父实例 + 父构造 → 子实例 + 子构造）。</p>
<h4>访问修饰符</h4>
<table>
<tr><th>修饰符</th><th>谁能访问</th><th>TS 类比</th></tr>
<tr><td>private</td><td>只有本类</td><td>private / #field</td></tr>
<tr><td>（不写）</td><td>同一个包</td><td>无</td></tr>
<tr><td>protected</td><td>同包 + 子类</td><td>protected</td></tr>
<tr><td>public</td><td>所有人</td><td>public</td></tr>
</table>
<h4>getter / setter 不是必须的</h4>
<p>只读字段用 <code>final</code> + getter，不提供 setter；需要校验的修改写成有业务含义的方法（<code>deposit</code>、<code>withdraw</code>），而不是 <code>setBalance</code>。后面学的 record 和 Lombok 会帮你省掉样板代码，但封装的思路不变。</p>
<h4>this 的三种用法</h4>
<ul>
<li><code>this.owner = owner</code>：区分同名字段和参数。</li>
<li><code>this(...)</code>：在构造器第一行调用另一个构造器，减少重复。</li>
<li><code>return this</code>：链式调用，比如 StringBuilder 的 <code>append</code>。</li>
</ul>
<p><b>面试这样答：</b>封装就是把字段设成 private，只通过方法访问，把校验逻辑放在方法里，保证数据始终合法。static 成员属于类，所有对象共享一份；static 方法里没有 this，不能直接访问实例字段。</p>`,
    code: { file: 'Bank.java', verified: true, src: `public class Bank {
    static class Account {
        private static int count = 0;
        private final String owner;
        private long balanceCents;

        Account(String owner) {
            this.owner = owner;
            count++;
        }

        void deposit(long cents) {
            if (cents <= 0) throw new IllegalArgumentException("金额必须大于 0");
            balanceCents += cents;
        }

        boolean withdraw(long cents) {
            if (cents > balanceCents) return false;
            balanceCents -= cents;
            return true;
        }

        long getBalanceCents() { return balanceCents; }
        String getOwner() { return owner; }
        static int getCount() { return count; }
    }

    public static void main(String[] args) {
        Account a = new Account("Bear");
        Account b = new Account("Panda");
        a.deposit(10_000);
        System.out.println(a.withdraw(3_000) + " " + a.getBalanceCents());
        System.out.println(a.withdraw(99_999) + " " + a.getBalanceCents());
        System.out.println(Account.getCount());
        Account c = a;
        c.deposit(1);
        System.out.println(a.getBalanceCents());
        try {
            b.deposit(-5);
        } catch (IllegalArgumentException e) {
            System.out.println(e.getMessage());
        }
    }
}`, run: 'java Bank.java', output: `true 7000
false 7000
2
7001
金额必须大于 0` },
    quiz: [
      { code: 'Account c = a;\nc.deposit(1);\n// a 的余额会变吗？', opts: ['会', '不会'], ans: 0, explain: 'c 和 a 指向同一个对象。' },
      { code: 'static 字段 count 被几个对象共享？', opts: ['每个对象一份', '所有对象共享一份'], ans: 1, explain: 'static 属于类本身。' },
      { code: 'private final String owner;\n// 能在 deposit 方法里给 owner 赋值吗？', opts: ['能', '不能，编译错误'], ans: 1, explain: 'final 字段只能在声明或构造器中赋值一次。' },
    ],
    recall: [
      ['面向对象三大特性？', '封装、继承、多态。'],
      ['封装的好处？', '隐藏内部状态，所有修改必须经过方法，校验逻辑集中，数据始终合法。'],
      ['static 方法里能直接访问普通字段吗？', '不能。static 方法属于类，没有 this，不知道是哪个对象的字段。'],
    ],
    task: '写 <code>Cart.java</code>：购物车类，私有字段存商品数量和总价（分），提供 <code>add(long priceCents, int qty)</code>、<code>clear()</code>、<code>getTotalCents()</code>。qty ≤ 0 时抛 IllegalArgumentException。在 main 里测试正常和异常两种情况。',
    ai: '我是前端，熟悉 TS 的 class。请对比 TS class 和 Java class 的 5 个关键差异（访问修饰符、构造器、static、getter 等），用表格展示，每行一句话。',
  },

  9: {
    goal: '掌握继承、方法重写、super 和多态，理解"方法多态、字段不多态"',
    why: '多态是 Spring 依赖注入的基础；面试常问重载和重写的区别',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>方法签名</td><td>方法名 + 参数类型列表，不含返回值，编译器靠它区分方法</td></tr>
<tr><td>(Circle) s 强制转换</td><td>告诉编译器"它其实是 Circle"，类似 TS 的 as，但运行时会检查，不对就抛异常</td></tr>
<tr><td>List.of(...)</td><td>快速创建一个不可修改的列表，类似 Object.freeze([...])</td></tr>
<tr><td>String.format("%.2f", x)</td><td>按格式生成字符串，%.2f 保留两位小数，类似 x.toFixed(2)</td></tr>
</table>
<ul>
<li><code>extends</code> 继承，Java 只能<b>单继承</b>。</li>
<li><b>重写（Override）</b>：子类提供父类方法的新实现，签名相同，加 <code>@Override</code> 让编译器帮你检查。</li>
<li><code>super.xxx()</code> 调用父类版本。</li>
<li><b>多态</b>：父类引用指向子类对象，<code>Shape s = new Circle(1);</code>，调用方法时执行的是<b>实际对象</b>的版本（运行时决定）。</li>
<li><b>字段没有多态</b>：字段按引用的声明类型访问。示例里 Circle 自己声明了 name，但 describe() 在 Shape 里，读到的是 Shape 的 name。实际开发中不要在子类里定义同名字段。</li>
<li><code>abstract</code> 类不能 new，abstract 方法必须由子类实现。</li>
</ul>
<table>
<tr><th></th><th>重载 Overload</th><th>重写 Override</th></tr>
<tr><td>位置</td><td>同一个类</td><td>父子类之间</td></tr>
<tr><td>参数</td><td>必须不同</td><td>必须相同</td></tr>
<tr><td>决定时机</td><td>编译期</td><td>运行期</td></tr>
</table>
<p><b>面试这样答：</b>重写是子类提供和父类签名相同的方法，运行时根据实际对象类型决定调用哪个，这就是多态；重载是同类中参数不同，编译期决定。字段没有多态，按声明类型访问。Java 类只能单继承，接口可以多实现。</p>`,
    code: { file: 'Shapes.java', verified: true, src: `import java.util.List;

public class Shapes {
    static abstract class Shape {
        String name = "shape";
        abstract double area();
        String describe() { return name + " 面积 " + String.format("%.2f", area()); }
    }

    static class Circle extends Shape {
        String name = "circle";
        private final double r;
        Circle(double r) { this.r = r; }
        @Override double area() { return Math.PI * r * r; }
    }

    static class Rect extends Shape {
        private final double w, h;
        Rect(double w, double h) { this.w = w; this.h = h; }
        @Override double area() { return w * h; }
        @Override String describe() { return "矩形 → " + super.describe(); }
    }

    public static void main(String[] args) {
        List<Shape> shapes = List.of(new Circle(1), new Rect(2, 3));
        for (Shape s : shapes) {
            System.out.println(s.describe());
        }
        Shape s = new Circle(2);
        Circle c = (Circle) s;
        System.out.println(s.name + " " + c.name);
        System.out.println(s instanceof Circle);
        System.out.println(s instanceof Rect);
    }
}`, run: 'java Shapes.java', output: `shape 面积 3.14
矩形 → shape 面积 6.00
shape circle
true
false` },
    quiz: [
      { code: 'Shape s = new Circle(2);\ns.area();\n// 执行哪个 area？', opts: ['Shape 的', 'Circle 的'], ans: 1, explain: '方法调用看实际对象类型，这就是多态。' },
      { code: 'Shape s = new Circle(2);\nSystem.out.println(s.name);', opts: ['shape', 'circle'], ans: 0, explain: '字段不多态，按声明类型 Shape 访问。' },
      { code: 'new Shape();\n// Shape 是 abstract 类', opts: ['正常', '编译错误'], ans: 1, explain: '抽象类不能实例化。' },
    ],
    recall: [
      ['重载和重写的区别？', '重载：同类、参数不同、编译期决定。重写：父子类、签名相同、运行期决定。'],
      ['什么是多态？', '父类引用指向子类对象，调用方法时执行实际对象的实现。'],
      ['Java 支持多继承吗？', '类只能单继承，接口可以多实现。'],
    ],
    task: '写 <code>Pay.java</code>：抽象类 <code>Payment</code> 有 <code>abstract long fee(long amountCents)</code>。子类 <code>WechatPay</code> 手续费 0.6%，<code>AliPay</code> 手续费 0.55% 且最低 1 分。在 main 里用 <code>List&lt;Payment&gt;</code> 遍历，打印同一金额在两种支付方式下的手续费。',
    ai: '请给我出一道 Java 多态的"猜输出"综合题（包含重写、super、字段隐藏、类型转换），难度为大厂一面水平。我先答，答完你再讲解。',
  },

  10: {
    goal: '掌握接口、默认方法、抽象类与接口的选择，学会用 record 写 DTO',
    why: 'Spring 里大量"面向接口编程"；record 是现代 Java 写 DTO 的标准方式',
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>u -&gt; send(u, msg)</td><td>lambda 表达式，等于 JS 的箭头函数 u =&gt; send(u, msg)；第 31 天细讲</td></tr>
<tr><td>DTO</td><td>Data Transfer Object，只装数据、在层与层之间传递的对象，类似接口返回的 TS 类型</td></tr>
<tr><td>依赖注入</td><td>对象需要的依赖由外部传进来而不是自己 new，类似 React 用 props / Context 传服务</td></tr>
<tr><td>紧凑构造器</td><td>record 里不写参数列表的构造器 UserDTO { ... }，只放校验，字段赋值自动完成</td></tr>
<tr><td>HashSet</td><td>不重复元素的集合，类似 JS 的 Set，但靠 equals / hashCode 判断重复</td></tr>
<tr><td>hashCode</td><td>见第 3 天；第 12 天细讲</td></tr>
</table>
<ul>
<li><b>接口</b>定义"能做什么"，类用 <code>implements</code> 实现，可以实现多个接口。</li>
<li>接口里的方法默认是 public abstract；Java 8 起可以有 <code>default</code> 方法（带默认实现）。实现类重写时<b>必须写 public</b>：重写不能降低访问权限，不写就是包级访问，比 public 窄，编译报错。</li>
<li><b>面向接口编程</b>：变量声明为接口类型 <code>Notifier n = new SmsNotifier();</code>，以后换成邮件实现，调用方代码不用改。Spring 的依赖注入就建立在这上面。</li>
<li><b>record</b>（Java 16+）：不可变数据类，每个组件编译成一个 <b>private final 字段</b>，并自动生成构造器、访问方法 <code>name()</code>、equals、hashCode、toString（格式是 <code>类名[字段=值, ...]</code>，如 <code>UserDTO[id=1, name=Bear]</code>）。相当于 TS 里 readonly 的 interface + 值相等。读值用 <code>p.x()</code>，不能给 <code>p.x</code> 赋值。</li>
<li>record 可以写<b>紧凑构造器</b>做参数校验。</li>
</ul>
<table>
<tr><th></th><th>抽象类</th><th>接口</th></tr>
<tr><td>继承数量</td><td>单继承</td><td>多实现</td></tr>
<tr><td>字段</td><td>可以有普通字段</td><td>只能有常量</td></tr>
<tr><td>表达</td><td>"是什么"（is-a），共享代码</td><td>"能做什么"（can-do），定义能力</td></tr>
</table>
<p><b>面试这样答：</b>抽象类表达"是什么"，可以有状态和公共代码，只能单继承；接口表达"能做什么"，可以多实现，Java 8 以后能有 default 方法。我一般优先面向接口编程，方便替换实现和写测试。record 是不可变数据类，自动生成构造器、访问方法、equals、hashCode 和 toString，适合写 DTO。</p>`,
    code: { file: 'Notify.java', verified: true, src: `import java.util.*;

public class Notify {
    interface Notifier {
        void send(String to, String msg);
        default void sendAll(List<String> users, String msg) {
            users.forEach(u -> send(u, msg));
        }
    }

    static class SmsNotifier implements Notifier {
        public void send(String to, String msg) { System.out.println("[短信] " + to + ": " + msg); }
    }

    static class EmailNotifier implements Notifier {
        public void send(String to, String msg) { System.out.println("[邮件] " + to + ": " + msg); }
    }

    record UserDTO(Long id, String name) {
        UserDTO {
            if (name == null || name.isBlank()) throw new IllegalArgumentException("name 不能为空");
        }
    }

    public static void main(String[] args) {
        Notifier n = new SmsNotifier();
        n.sendAll(List.of("bear", "panda"), "上线了");
        n = new EmailNotifier();
        n.send("boss", "日报");

        UserDTO u1 = new UserDTO(1L, "Bear");
        UserDTO u2 = new UserDTO(1L, "Bear");
        System.out.println(u1);
        System.out.println(u1.equals(u2) + " " + (u1 == u2));
        System.out.println(u1.name());
        Set<UserDTO> set = new HashSet<>(List.of(u1, u2));
        System.out.println(set.size());
        try {
            new UserDTO(2L, " ");
        } catch (IllegalArgumentException e) {
            System.out.println(e.getMessage());
        }
    }
}`, run: 'java Notify.java', output: `[短信] bear: 上线了
[短信] panda: 上线了
[邮件] boss: 日报
UserDTO[id=1, name=Bear]
true false
Bear
1
name 不能为空` },
    quiz: [
      { code: 'record P(int x) {}\nSystem.out.println(new P(1).equals(new P(1)));', opts: ['true', 'false'], ans: 0, explain: 'record 自动按字段生成 equals。' },
      { code: '// record 的组件 x 编译后是 private final 字段\nrecord P(int x) {}\nnew P(1).x = 2;', opts: ['正常', '编译错误'], ans: 1, explain: 'x 是 final，创建后不能再赋值（在 record 外部的类里还会因为 private 访问不到），编译直接报错。要"改值"只能 new 一个新的 P。' },
      { code: '一个类能同时 implements 两个接口吗？', opts: ['能', '不能'], ans: 0, explain: '接口可以多实现，类只能单继承。' },
    ],
    recall: [
      ['抽象类和接口的区别？什么时候用哪个？', '抽象类单继承、可有状态，表达 is-a、复用代码；接口多实现、只有常量，表达能力。优先用接口。'],
      ['record 自动生成了什么？', '全参构造器、访问方法 x()、equals、hashCode、toString；字段 private final。'],
      ['什么是面向接口编程？好处？', '依赖接口而不是具体实现，换实现时调用方不用改，方便测试和扩展。'],
    ],
    task: '写 <code>Order.java</code>：定义 <code>interface DiscountRule { long apply(long cents); }</code>，实现"满 100 减 10"和"打 9 折"两个规则；用 <code>record OrderItem(String sku, long priceCents, int qty)</code> 表示商品。计算一个订单依次应用两个规则后的金额。',
    ai: '我刚学完 Java 接口和 record。请给我一个真实后端业务场景（比如消息通知、支付渠道），让我设计接口和实现类，我写完后你帮我 review 设计是否合理，不要先给参考答案。',
  },
};
