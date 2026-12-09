// 第 22～35 天（第 4～5 周）：集合框架；异常、Lambda 与 Stream。
// 所有 verified 代码都在 JDK 21 / Node 24 上实际运行过，output 为真实输出。
Object.assign(window.DAYS, {
  22: {
    goal: "分清 ArrayList 和 LinkedList 的底层结构、复杂度和使用场景，避开 Arrays.asList、subList 等常见坑",
    why: "\"ArrayList 和 LinkedList 的区别\"是 Java 集合第一道必问题；列表是后端代码里用得最多的容器",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>O(1) / O(n)</td><td>时间复杂度：O(1) 耗时和元素个数无关，O(n) 随个数线性增长</td></tr>
<tr><td>均摊 O(1)</td><td>偶尔一次很慢（扩容复制），平摊到每次操作仍是常数时间</td></tr>
<tr><td>CME</td><td>ConcurrentModificationException，遍历时集合被改了；第 26 天细讲</td></tr>
<tr><td>old &gt;&gt; 1</td><td>右移一位，等于除以 2 取整，所以 old + (old &gt;&gt; 1) 是 1.5 倍</td></tr>
<tr><td>对象头</td><td>每个 Java 对象自带的十几字节元信息（类型、锁状态等）</td></tr>
<tr><td>CPU 缓存友好</td><td>数据在内存里连续，CPU 一次读进一整块，遍历更快</td></tr>
<tr><td>CopyOnWriteArrayList / Vector</td><td>线程安全的 List：前者写时复制整个数组，后者每个方法加锁，已过时</td></tr>
</table>
<p>先说结论：<b>业务代码 99% 用 ArrayList</b>；要队列 / 栈用 <code>ArrayDeque</code>；LinkedList 基本只在面试题里出现。</p>
<table>
<tr><th></th><th>ArrayList</th><th>LinkedList</th></tr>
<tr><td>底层</td><td><code>Object[] elementData</code> 动态数组</td><td>双向链表，每个节点存 prev / item / next</td></tr>
<tr><td>按下标 get(i)</td><td><b>O(1)</b>，直接算地址</td><td>O(n)，从离得近的一端一个个走过去</td></tr>
<tr><td>尾部 add</td><td>均摊 O(1)，偶尔扩容</td><td>O(1)</td></tr>
<tr><td>中间插入 / 删除</td><td>O(n)，要用 <code>System.arraycopy</code> 挪后面的元素。<code>add(i, e)</code> 在下标 i 插入，原来 i 及之后的元素整体后移一位</td><td>找到位置 O(n)，改指针 O(1)</td></tr>
<tr><td>内存</td><td>紧凑，CPU 缓存友好</td><td>每个节点多 2 个指针 + 对象头，零散分布</td></tr>
</table>
<p><b>扩容机制</b>（面试常追问）：</p>
<ul>
<li>JDK 8 起，<code>new ArrayList&lt;&gt;()</code> 时数组长度是 <b>0</b>，第一次 add 才分配 10。</li>
<li>放不下时扩到 <b>1.5 倍</b>：<code>newCap = old + (old &gt;&gt; 1)</code>，再用 <code>Arrays.copyOf</code> 整体复制。</li>
<li>知道大概数量时写 <code>new ArrayList&lt;&gt;(n)</code>，省掉多次复制。</li>
</ul>
<p><b>和 JS 对比</b>：JS 的 Array 就相当于 ArrayList，V8 底层也是连续数组 + 扩容。Java 没有 <code>arr[i]</code> 语法，列表用 <code>get(i)</code> / <code>set(i, v)</code>，长度是 <code>size()</code>。</p>
<p><b>三个常见坑</b>：</p>
<ul>
<li><code>Arrays.asList</code> 返回的是定长列表，能 set 不能 add / remove。</li>
<li><code>List.of</code> 完全不可变，连 set 都抛 <code>UnsupportedOperationException</code>，也不允许 null。</li>
<li><code>subList</code> 是原列表的视图，改子列表就是改原列表；原列表结构变了之后再用子列表会抛 CME。</li>
</ul>
<p>两者都<b>不是线程安全</b>的。多线程读多写少用 <code>CopyOnWriteArrayList</code>，老的 <code>Vector</code> 已经不推荐。</p>
<p><b>面试这样答：</b>ArrayList 底层是动态数组，按下标访问 O(1)，尾插均摊 O(1)，中间插删要挪元素是 O(n)，容量不够时扩到 1.5 倍并复制数组；LinkedList 是双向链表，头尾增删 O(1)，但按下标访问要遍历是 O(n)，而且节点分散、缓存不友好。实际开发几乎都用 ArrayList，并在已知数量时指定初始容量；需要队列时用 ArrayDeque。</p>`,
    code: {"file":"ListDemo.java","verified":true,"src":"import java.util.*;\n\npublic class ListDemo {\n    public static void main(String[] args) {\n        // 1. ArrayList：底层是数组，按下标取 O(1)，中间插入要把后面的元素整体后移\n        List<String> arr = new ArrayList<>(List.of(\"A\", \"B\", \"C\"));\n        arr.add(1, \"X\");\n        System.out.println(arr + \" get(2)=\" + arr.get(2));\n\n        // 2. LinkedList：双向链表，同时实现了 Deque，可以当队列 / 栈用\n        Deque<String> queue = new LinkedList<>();\n        queue.offerLast(\"任务1\");\n        queue.offerLast(\"任务2\");\n        queue.offerFirst(\"加急\");\n        System.out.println(\"出队 \" + queue.pollFirst() + \"，剩下 \" + queue);\n\n        // 3. 扩容规则：新容量 = 旧容量 + 旧容量 / 2（1.5 倍），每次都要复制整个数组\n        int cap = 10, times = 0;\n        StringBuilder path = new StringBuilder(\"10\");\n        while (cap < 100) {\n            cap = cap + (cap >> 1);\n            times++;\n            path.append(\" -> \").append(cap);\n        }\n        System.out.println(\"放 100 个元素扩容 \" + times + \" 次: \" + path);\n\n        // 4. 坑：Arrays.asList 是定长的，能 set 不能 add\n        List<Integer> fixed = Arrays.asList(1, 2, 3);\n        try {\n            fixed.add(4);\n        } catch (UnsupportedOperationException e) {\n            System.out.println(\"Arrays.asList 不能 add\");\n        }\n        fixed.set(0, 9);\n        System.out.println(fixed);\n\n        // 5. 坑：List.of 完全不可变，连 set 都不行\n        List<Integer> immutable = List.of(1, 2, 3);\n        try {\n            immutable.set(0, 9);\n        } catch (UnsupportedOperationException e) {\n            System.out.println(\"List.of 不可变\");\n        }\n\n        // 6. 坑：subList 是原列表的\"视图\"，改它就是改原列表\n        List<Integer> nums = new ArrayList<>(List.of(1, 2, 3, 4, 5));\n        List<Integer> sub = nums.subList(1, 3);\n        sub.set(0, 20);\n        System.out.println(nums + \" \" + sub);\n\n        // 7. 坑：remove(int) 按下标删，remove(Object) 按值删\n        nums.remove(Integer.valueOf(20));\n        nums.remove(0);\n        System.out.println(nums);\n\n        // 8. contains / indexOf 要从头扫，是 O(n)，大量查找请换 HashSet\n        System.out.println(nums.contains(5) + \" \" + nums.indexOf(5));\n    }\n}","run":"java ListDemo.java","output":"[A, X, B, C] get(2)=B\n出队 加急，剩下 [任务1, 任务2]\n放 100 个元素扩容 6 次: 10 -> 15 -> 22 -> 33 -> 49 -> 73 -> 109\nArrays.asList 不能 add\n[9, 2, 3]\nList.of 不可变\n[1, 20, 3, 4, 5] [20, 3]\n[3, 4, 5]\ntrue 2"},
    quiz: [
      {"code":"List<Integer> list = new ArrayList<>(List.of(1, 2, 3));\nlist.remove(1);\nSystem.out.println(list);","opts":["[2, 3]","[1, 3]","[1, 2]"],"ans":1,"explain":"参数是 int，调用的是 remove(int index)，删掉下标 1 的元素 2。按值删要写 remove(Integer.valueOf(1))。"},
      {"code":"List<Integer> a = Arrays.asList(1, 2);\na.add(3);","opts":["[1, 2, 3]","UnsupportedOperationException","编译错误"],"ans":1,"explain":"Arrays.asList 返回的是数组的定长包装，不支持 add / remove。要可变就 new ArrayList<>(Arrays.asList(...))。"},
      {"code":"JDK 8+ 里 new ArrayList<>() 刚创建时，底层数组长度是多少？","opts":["10","0，第一次 add 时才分配 10","16"],"ans":1,"explain":"懒加载：先指向一个共享的空数组，第一次 add 才扩到默认容量 10。16 是 HashMap 的默认容量。"},
      {"code":"要按下标随机读取 100 万个元素中的任意一个，选哪个？","opts":["ArrayList","LinkedList"],"ans":0,"explain":"ArrayList 按下标 O(1)；LinkedList 要从头或尾走过去，O(n)。"},
    ],
    recall: [
      ["ArrayList 和 LinkedList 的区别？","ArrayList 是动态数组，随机访问 O(1)，中间插删 O(n)；LinkedList 是双向链表，头尾增删 O(1)，随机访问 O(n)，内存开销大。实际几乎都用 ArrayList。"],
      ["ArrayList 怎么扩容？","默认容量 10（第一次 add 时分配），不够时扩到 1.5 倍，用 Arrays.copyOf 复制到新数组。已知数量时指定初始容量。"],
      ["Arrays.asList 和 List.of 有什么坑？","Arrays.asList 定长，能 set 不能 add/remove；List.of 完全不可变，也不允许 null。"],
    ],
    task: `写 <code>Todo.java</code>：用 <code>ArrayList&lt;String&gt;</code> 实现一个待办列表，提供 <code>add(String)</code>、<code>insertTop(String)</code>（插到最前面）、<code>done(int index)</code>（按下标删除并返回内容）、<code>print()</code>。下标越界时打印"没有这一项"而不是抛异常。最后在注释里写一句：如果 insertTop 调用特别频繁，你会换成什么集合，为什么。`,
    ai: "我是前端，刚学完 Java 的 ArrayList 和 LinkedList。请你扮演大厂面试官，围绕\"ArrayList 和 LinkedList 的区别\"连续追问我 4 层（底层结构 → 复杂度 → 扩容 → 实际选型），一次只问一个问题，等我回答后点评并指出遗漏，不要提前给答案。",
  },

  23: {
    goal: "熟练使用 HashMap 的常用 API：merge、computeIfAbsent、getOrDefault、entrySet 遍历",
    why: "计数、分组、缓存、去重都离不开 Map；写得好的 Map 代码能把十几行 if-else 压成一行",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>Map.Entry</td><td>一个键值对对象，getKey() / getValue()，类似 JS Map 遍历出的 [k, v]</td></tr>
<tr><td>var</td><td>见第 2 天：类型推断，for 里的 var e 推断为 Map.Entry&lt;K, V&gt;</td></tr>
<tr><td>TreeMap</td><td>按 key 排序的 Map；第 25 天细讲</td></tr>
<tr><td>ConcurrentHashMap</td><td>线程安全的 HashMap；第 20 周细讲</td></tr>
</table>
<p>HashMap 就是 Java 版的 JS <code>Map</code>：按 key 存取 value，平均 O(1)。区别在于 Java 靠 <b>equals + hashCode</b> 判断 key 是否相同，JS 的 Map 对对象 key 比的是引用。</p>
<table>
<tr><th>场景</th><th>Java 写法</th><th>JS 对照</th></tr>
<tr><td>取不到给默认值</td><td><code>m.getOrDefault(k, 0)</code></td><td><code>m.get(k) ?? 0</code></td></tr>
<tr><td>计数 +1</td><td><code>m.merge(k, 1, Integer::sum)</code></td><td><code>m.set(k, (m.get(k) ?? 0) + 1)</code></td></tr>
<tr><td>分组：没有就建 list</td><td><code>m.computeIfAbsent(k, x -&gt; new ArrayList&lt;&gt;()).add(v)</code></td><td><code>(m.get(k) ?? m.set(k, []).get(k)).push(v)</code></td></tr>
<tr><td>没有才放</td><td><code>m.putIfAbsent(k, v)</code></td><td><code>if (!m.has(k)) m.set(k, v)</code></td></tr>
<tr><td>遍历</td><td><code>for (var e : m.entrySet())</code></td><td><code>for (const [k, v] of m)</code></td></tr>
</table>
<p><b>要记住的细节</b>：</p>
<ul>
<li><code>put</code> 返回<b>旧值</b>，第一次放返回 null。</li>
<li>HashMap 允许<b>一个 null key 和多个 null value</b>，所以 <code>get</code> 返回 null 可能是"没有这个 key"，也可能是"value 就是 null"，要用 <code>containsKey</code> 区分。</li>
<li><b>遍历顺序不确定</b>，也不是插入顺序。要插入顺序用 <code>LinkedHashMap</code>，要按 key 排序用 <code>TreeMap</code>（第 25 天）。</li>
<li>遍历时要同时用 key 和 value，用 <code>entrySet()</code>，别先 <code>keySet()</code> 再逐个 <code>get</code>，多一次查找。</li>
<li><b>别用可变对象做 key</b>：放进去后改了它，hashCode 变了，就再也找不到了。key 用 String、Long、record 这类不可变对象。</li>
<li><code>Map.of(...)</code> 不可变、不允许 null、不允许重复 key：创建时传了重复 key 直接抛 <code>IllegalArgumentException: duplicate key</code>，不会像 put 那样覆盖。</li>
<li>HashMap 不是线程安全的，多线程用 <code>ConcurrentHashMap</code>（它不允许 null key / value：多线程下 get 返回 null 时，再调 containsKey 区分"没有"和"值为 null"，两步之间可能已被别的线程改掉，结果不可靠，所以干脆禁止 null）。</li>
</ul>
<p><b>面试这样答：</b>HashMap 按 key 的 hashCode 定位桶、用 equals 判断相等，平均 O(1) 存取，允许一个 null key，不保证顺序，也不是线程安全的。日常我会用 merge 做计数、computeIfAbsent 做分组、getOrDefault 避免拆箱 NPE，遍历用 entrySet；key 用不可变对象，需要顺序时换 LinkedHashMap 或 TreeMap，并发场景用 ConcurrentHashMap。</p>`,
    code: {"file":"MapDemo.java","verified":true,"src":"import java.util.*;\n\npublic class MapDemo {\n    public static void main(String[] args) {\n        // 1. 词频统计：merge 一行搞定\"没有就放 1，有就加 1\"\n        String text = \"java go java ts java go\";\n        Map<String, Integer> freq = new HashMap<>();\n        for (String w : text.split(\" \")) {\n            freq.merge(w, 1, Integer::sum);\n        }\n        // HashMap 遍历顺序不确定，打印前转成 TreeMap 按 key 排序\n        System.out.println(new TreeMap<>(freq));\n\n        // 2. getOrDefault：取不到给默认值，避免拆箱 NPE\n        System.out.println(\"rust 出现 \" + freq.getOrDefault(\"rust\", 0) + \" 次\");\n\n        // 3. computeIfAbsent：按用户分组订单，没有 list 就先建一个\n        String[][] orders = {{\"bear\", \"A001\"}, {\"panda\", \"A002\"}, {\"bear\", \"A003\"}};\n        Map<String, List<String>> byUser = new TreeMap<>();\n        for (String[] o : orders) {\n            byUser.computeIfAbsent(o[0], k -> new ArrayList<>()).add(o[1]);\n        }\n        System.out.println(byUser);\n\n        // 4. put 会覆盖并返回旧值；putIfAbsent 只在没有时才放\n        Map<String, String> cfg = new HashMap<>();\n        System.out.println(cfg.put(\"env\", \"dev\"));\n        System.out.println(cfg.put(\"env\", \"prod\"));\n        cfg.putIfAbsent(\"env\", \"test\");\n        System.out.println(cfg.get(\"env\"));\n\n        // 5. HashMap 允许 null 值：get 返回 null 有两种可能，要用 containsKey 区分\n        cfg.put(\"token\", null);\n        System.out.println(cfg.get(\"token\") + \" \" + cfg.containsKey(\"token\"));\n        System.out.println(cfg.get(\"none\") + \" \" + cfg.containsKey(\"none\"));\n\n        // 6. 遍历用 entrySet，一次拿到 key 和 value（结果排序后再打印）\n        List<String> hot = new ArrayList<>();\n        for (Map.Entry<String, Integer> e : freq.entrySet()) {\n            if (e.getValue() >= 2) hot.add(e.getKey() + \"=\" + e.getValue());\n        }\n        Collections.sort(hot);\n        System.out.println(\"出现 2 次以上: \" + hot);\n\n        // 7. 坑：可变对象做 key，放进去后再改，就找不到了\n        Map<List<Integer>, String> bad = new HashMap<>();\n        List<Integer> key = new ArrayList<>(List.of(1));\n        bad.put(key, \"v\");\n        key.add(2);\n        System.out.println(\"改了 key 之后: get=\" + bad.get(key) + \" size=\" + bad.size());\n    }\n}","run":"java MapDemo.java","output":"{go=2, java=3, ts=1}\nrust 出现 0 次\n{bear=[A001, A003], panda=[A002]}\nnull\ndev\nprod\nnull true\nnull false\n出现 2 次以上: [go=2, java=3]\n改了 key 之后: get=null size=1"},
    quiz: [
      {"code":"Map<String, Integer> m = new HashMap<>();\nm.merge(\"a\", 1, Integer::sum);\nm.merge(\"a\", 1, Integer::sum);\nSystem.out.println(m.get(\"a\"));","opts":["1","2","null"],"ans":1,"explain":"第一次没有 key，直接放 1；第二次已有，用 Integer::sum 合并成 2。"},
      {"code":"Map<String, Integer> m = new HashMap<>();\nint n = m.get(\"x\");","opts":["n = 0","NullPointerException","编译错误"],"ans":1,"explain":"get 返回 null，赋给 int 时自动拆箱抛 NPE。用 getOrDefault(\"x\", 0)。"},
      {"code":"Map<String, String> m = new HashMap<>();\nSystem.out.println(m.put(\"k\", \"v1\"));\nSystem.out.println(m.put(\"k\", \"v2\"));","opts":["null 和 v1","v1 和 v2","null 和 null"],"ans":0,"explain":"put 返回被覆盖的旧值，第一次没有旧值返回 null。"},
      {"code":"Map.of(\"a\", 1, \"a\", 2);","opts":["{a=2}","IllegalArgumentException：重复 key","{a=1}"],"ans":1,"explain":"Map.of 创建时就检查重复 key，直接抛异常，不会覆盖。"},
    ],
    recall: [
      ["HashMap 计数和分组的标准写法？","计数用 merge(k, 1, Integer::sum)；分组用 computeIfAbsent(k, x -> new ArrayList<>()).add(v)。"],
      ["HashMap 的 get 返回 null 说明什么？","可能没有这个 key，也可能 value 就是 null，要用 containsKey 区分。"],
      ["为什么不能用可变对象做 HashMap 的 key？","放入后修改会改变 hashCode，再 get 时定位到别的桶，找不到原来的值，还会造成内存泄漏。"],
    ],
    task: `写 <code>WordTop.java</code>：给一段英文（自己写 30 个词左右，有重复），统计每个单词出现次数（忽略大小写），按次数从高到低打印前 3 个，次数相同按字母排序。要求用 <code>merge</code> 计数，排序可以把 <code>entrySet()</code> 放进 ArrayList 再 <code>sort</code>。`,
    ai: "我刚学了 Java HashMap 的 merge、computeIfAbsent、getOrDefault。请给我 3 个真实后端小需求（比如按用户分组订单、统计接口调用次数），一次给一个，让我写代码，你只指出问题和更简洁的写法提示，不要直接给完整答案。",
  },

  24: {
    goal: "讲清 HashMap 的底层：数组 + 链表 + 红黑树、扰动函数、下标计算、扩容和树化条件",
    why: "HashMap 原理是 Java 面试出现频率最高的题之一，几乎每家大厂一面都会问到 put 流程和扩容",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>红黑树</td><td>一种自动保持平衡的二叉查找树，查找和插入都是 O(log n)</td></tr>
<tr><td>O(log n)</td><td>每一步排除一半，100 万个元素大约 20 步就找到</td></tr>
<tr><td>^ 异或</td><td>两位相同得 0、不同得 1，这里用来把高位信息混进低位</td></tr>
<tr><td>&gt;&gt;&gt; 无符号右移</td><td>右移并在高位补 0；h &gt;&gt;&gt; 16 把高 16 位挪到低 16 位</td></tr>
<tr><td>&amp; 与 / 取模</td><td>n 是 2 的幂时 (n-1) &amp; hash 等于 hash % n，只取低几位，比除法快</td></tr>
<tr><td>泊松分布</td><td>估算"某个桶里有几个元素"概率的公式，结论是链表到 8 几乎不可能</td></tr>
<tr><td>tableSizeFor</td><td>JDK 源码里的方法，把你传的容量向上取成最近的 2 的幂，如 10 → 16</td></tr>
</table>
<p>JDK 8 的 HashMap = <b>Node 数组（桶）+ 链表 + 红黑树</b>。每个桶放一条链表，链表太长就转成红黑树。</p>
<p><b>put 一个元素的完整流程</b>：</p>
<ol>
<li>算 hash：<code>h ^ (h &gt;&gt;&gt; 16)</code>，把 hashCode 的高 16 位混到低 16 位（扰动函数）。因为下标只用低几位，不混的话高位完全没用，冲突会变多。</li>
<li>算下标：<code>(n - 1) &amp; hash</code>，n 是数组长度。</li>
<li>数组还没建（懒加载）就先 resize 初始化成 16。</li>
<li>桶为空：直接放新节点。</li>
<li>桶不为空：第一个节点 key 相同（hash 相等且 equals）就覆盖 value；是树节点就按红黑树插入；否则遍历链表，找到相同 key 就覆盖，没找到就<b>尾插</b>。</li>
<li>链表长度达到 <b>8</b> 时尝试树化：如果数组长度 <b>&lt; 64</b>，先扩容；否则转红黑树。</li>
<li><code>++size &gt; threshold</code>（容量 × 0.75）就扩容。</li>
</ol>
<p><b>扩容</b>：容量翻倍，元素重新分配。巧的地方是不用重新算 hash，只看 <code>hash &amp; oldCap</code> 那一位：0 留在原位 i，1 搬到 <b>i + oldCap</b>。原链表拆成高低两条，保持原顺序。</p>
<table>
<tr><th>为什么</th><th>答案</th></tr>
<tr><td>容量为什么是 2 的幂</td><td>让 <code>(n-1) &amp; hash</code> 等价于取模且更快；扩容时只需看一位就能决定去向。<code>new HashMap&lt;&gt;(10)</code> 实际容量是 16</td></tr>
<tr><td>负载因子为什么是 0.75</td><td>空间和冲突的折中：太大冲突多，太小浪费内存、扩容频繁</td></tr>
<tr><td>树化阈值为什么是 8</td><td>hash 均匀时，链表长度到 8 的概率不到千万分之一（泊松分布），到了说明 hashCode 很差，用红黑树兜底成 O(log n)；节点降到 6 退回链表，留出缓冲防止来回转换</td></tr>
<tr><td>为什么改成尾插</td><td>JDK 7 头插法在多线程扩容时会把链表顺序反转，可能形成环，get 时死循环；JDK 8 尾插保持顺序</td></tr>
</table>
<p><b>线程不安全</b>：两个线程同时 put 可能互相覆盖、size 不准。并发用 <code>ConcurrentHashMap</code>（第 20 周细讲）。</p>
<p><b>预估容量</b>：阈值 = 容量 × 0.75，元素个数超过阈值就扩容；构造参数会被 tableSizeFor 向上取成 2 的幂。要放 1000 个元素，传 <code>1000 / 0.75 + 1</code>（实际容量 2048，阈值 1536，放满 1000 个也不扩容）；Java 19 起可以直接用 <code>HashMap.newHashMap(1000)</code>。</p>
<p><b>面试这样答：</b>JDK 8 的 HashMap 是数组加链表加红黑树。put 时先用扰动函数把 hashCode 高 16 位异或到低位，再用 (n-1)&amp;hash 算下标；桶空就直接放，不空就比较 key，相同覆盖，不同就尾插到链表，链表长度到 8 且数组长度至少 64 时转红黑树，否则先扩容。元素个数超过容量乘 0.75 时扩容为 2 倍，元素根据 hash&amp;oldCap 那一位决定留在原位还是去原位加旧容量。它线程不安全，并发用 ConcurrentHashMap。</p>`,
    code: {"file":"HashSim.java","verified":true,"src":"import java.util.*;\n\npublic class HashSim {\n    // 和 JDK HashMap 一样的扰动函数：把高 16 位异或到低 16 位，让高位也参与定位\n    static int hash(Object key) {\n        int h;\n        return key == null ? 0 : (h = key.hashCode()) ^ (h >>> 16);\n    }\n\n    // 下标 = hash & (容量 - 1)，容量是 2 的幂时等价于 hash % 容量，但更快\n    static int index(Object key, int cap) {\n        return hash(key) & (cap - 1);\n    }\n\n    // 和 JDK 一样：把任意初始容量向上取到 2 的幂\n    static int tableSizeFor(int c) {\n        int n = -1 >>> Integer.numberOfLeadingZeros(c - 1);\n        return n < 0 ? 1 : n + 1;\n    }\n\n    public static void main(String[] args) {\n        // 1. 算出每个 key 落在哪个桶\n        for (String k : List.of(\"java\", \"go\", \"ts\")) {\n            System.out.println(k + \" -> 桶 \" + index(k, 16));\n        }\n\n        // 2. 哈希冲突：\"Aa\" 和 \"BB\" 的 hashCode 相同，必然落进同一个桶，只能靠 equals 区分\n        System.out.println(\"Aa 和 BB 同桶: \" + (index(\"Aa\", 16) == index(\"BB\", 16)));\n        Map<String, Integer> m = new HashMap<>();\n        m.put(\"Aa\", 1);\n        m.put(\"BB\", 2);\n        System.out.println(\"冲突也不会覆盖: \" + m.get(\"Aa\") + \" \" + m.get(\"BB\"));\n\n        // 3. 容量一定是 2 的幂\n        System.out.println(\"tableSizeFor: 10->\" + tableSizeFor(10) + \" 16->\" + tableSizeFor(16) + \" 17->\" + tableSizeFor(17));\n\n        // 4. 扩容 16 -> 32：不用重新算 hash，看 (hash & 16) 这一位，0 留原位，1 去\"原位 + 16\"\n        for (int k : new int[]{5, 21, 37, 53}) {\n            String where = (hash(k) & 16) == 0 ? \"原位\" : \"原位+16\";\n            System.out.println(k + \": 桶 \" + index(k, 16) + \" -> \" + index(k, 32) + \"（\" + where + \"）\");\n        }\n\n        // 5. 什么时候扩容：元素个数 > 容量 × 0.75（负载因子）\n        int cap = 16, resizes = 0;\n        StringBuilder path = new StringBuilder(\"16\");\n        for (int size = 1; size <= 100; size++) {\n            if (size > cap * 0.75) {\n                cap <<= 1;\n                resizes++;\n                path.append(\" -> \").append(cap);\n            }\n        }\n        System.out.println(\"默认构造放 100 个: 扩容 \" + resizes + \" 次 \" + path);\n\n        // 6. 预估容量：要放 1000 个，传 1000 / 0.75 + 1，才能一次都不扩容\n        int init = (int) (1000 / 0.75f + 1);\n        System.out.println(\"new HashMap<>(\" + init + \") 实际容量 \" + tableSizeFor(init) + \"，阈值 \" + (int) (tableSizeFor(init) * 0.75));\n\n        // 7. 树化的两个条件\n        System.out.println(\"链表长度 >= 8 且 数组容量 >= 64 才转红黑树，否则优先扩容；树节点 <= 6 退回链表\");\n    }\n}","run":"java HashSim.java","output":"java -> 桶 3\ngo -> 桶 8\nts -> 桶 15\nAa 和 BB 同桶: true\n冲突也不会覆盖: 1 2\ntableSizeFor: 10->16 16->16 17->32\n5: 桶 5 -> 5（原位）\n21: 桶 5 -> 21（原位+16）\n37: 桶 5 -> 5（原位）\n53: 桶 5 -> 21（原位+16）\n默认构造放 100 个: 扩容 4 次 16 -> 32 -> 64 -> 128 -> 256\nnew HashMap<>(1334) 实际容量 2048，阈值 1536\n链表长度 >= 8 且 数组容量 >= 64 才转红黑树，否则优先扩容；树节点 <= 6 退回链表"},
    quiz: [
      {"code":"new HashMap<>(10) 的实际数组容量是多少？","opts":["10","16","8"],"ans":1,"explain":"tableSizeFor 把容量向上取到 2 的幂，10 → 16。"},
      {"code":"容量 16、负载因子 0.75 的 HashMap，放第几个元素时会扩容？","opts":["第 12 个","第 13 个","第 16 个"],"ans":1,"explain":"阈值是 16 × 0.75 = 12，条件是 ++size > 12，所以放第 13 个时扩容。"},
      {"code":"某个桶的链表长度达到 8，但数组长度只有 16，会怎样？","opts":["立刻转红黑树","先扩容，暂不树化","抛出异常"],"ans":1,"explain":"树化要同时满足链表长度 ≥ 8 和数组长度 ≥ 64，数组小的时候扩容更划算。"},
      {"code":"JDK 8 的 HashMap 往链表里插入新节点用的是？","opts":["头插法","尾插法"],"ans":1,"explain":"JDK 7 用头插法，并发扩容可能成环；JDK 8 改成尾插法。但 HashMap 依然不是线程安全的。"},
    ],
    recall: [
      ["HashMap 的 put 流程？","扰动 hash → (n-1)&hash 定位桶 → 空桶直接放 → 否则比较 key 覆盖或尾插链表 → 链表到 8 且容量 ≥ 64 转红黑树 → size 超过阈值扩容 2 倍。"],
      ["HashMap 容量为什么是 2 的幂？","(n-1)&hash 等价于取模且更快；扩容时只看 hash&oldCap 一位就能决定留在原位还是去原位加旧容量。"],
      ["为什么链表长度 8 才转红黑树？","hash 均匀时链表长到 8 的概率极低，红黑树节点占内存大，只作为 hashCode 很差时的兜底；降到 6 退回链表。"],
    ],
    task: `不看资料，在纸上（或 <code>hashmap.md</code>）画出 HashMap 的 put 流程图，至少包含：扰动函数、下标计算、空桶、覆盖、尾插、树化判断、扩容判断 7 个节点。然后修改示例代码，把 key 换成 <code>1, 17, 33, 49</code>，先预测它们在容量 16 和 32 时的桶下标，再运行验证。`,
    ai: "我在准备 HashMap 原理面试题。请你扮演字节跳动的面试官，从\"HashMap 底层结构\"开始，根据我的回答逐层追问（put 流程、扰动函数、扩容、树化、线程安全、JDK 7 和 8 的区别），一次只问一个，最后给我打分并指出哪里讲得不清楚。不要提前给答案。",
  },

  25: {
    goal: "会选 HashSet / LinkedHashSet / TreeSet / LinkedHashMap / TreeMap，并能用 LinkedHashMap 写出 LRU 缓存",
    why: "\"要不要有序、按什么排序\"决定了用哪个集合；LRU 缓存是大厂手写代码高频题（LeetCode 146）",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>红黑树</td><td>见第 24 天</td></tr>
<tr><td>NavigableMap</td><td>支持 floorKey、ceilingKey 等"找最近的 key"的有序 Map 接口</td></tr>
<tr><td>Comparator.comparing / thenComparing</td><td>按某字段排序，相同再按下一个字段，类似 sort((a, b) =&gt; a.x - b.x || a.y - b.y)</td></tr>
<tr><td>super(16, 0.75f, true)</td><td>调父类构造器：初始容量 16、负载因子 0.75、true 表示按访问顺序排</td></tr>
<tr><td>0.75f</td><td>f 后缀表示 float 字面量；不写后缀的小数默认是 double</td></tr>
<tr><td>SequencedMap</td><td>Java 21 的"有首尾顺序的 Map"接口，提供 firstEntry / lastEntry / reversed</td></tr>
</table>
<p><b>Set 底层就是 Map</b>：HashSet 内部是一个 HashMap，元素存在 key 上，value 统一放一个占位对象 <code>PRESENT</code>。<code>add(e)</code> 实际是 <code>map.put(e, PRESENT) == null</code>，所以去重规则和 HashMap 的 key 完全一样：<b>equals + hashCode</b>。</p>
<table>
<tr><th>集合</th><th>底层</th><th>顺序</th><th>复杂度</th><th>典型场景</th></tr>
<tr><td>HashMap / HashSet</td><td>哈希表</td><td>不保证</td><td>O(1)</td><td>默认选择</td></tr>
<tr><td>LinkedHashMap / LinkedHashSet</td><td>哈希表 + 双向链表</td><td>插入顺序（或访问顺序）</td><td>O(1)</td><td>保持顺序、LRU 缓存</td></tr>
<tr><td>TreeMap / TreeSet</td><td>红黑树</td><td>按 key 排序</td><td>O(log n)</td><td>排行榜、区间查找</td></tr>
</table>
<p><b>插入顺序的细节</b>：对已存在的 key 再 put，只更新 value，<b>位置不变</b>，还在第一次插入的地方（和 JS Map 的 set 一样）；只有 accessOrder = true 的访问顺序模式下，put / get 才会把它移到末尾。</p>
<p><b>和 JS 对比</b>：JS 的 Map / Set 天生保持插入顺序，相当于 Java 的 LinkedHashMap / LinkedHashSet。Java 的 HashMap 不保证顺序，前端同学最容易在这里踩坑。</p>
<p><b>TreeMap 的区间查找</b>（NavigableMap）：</p>
<ul>
<li><code>floorKey(k)</code> ≤ k 的最大 key，<code>ceilingKey(k)</code> ≥ k 的最小 key，<code>higherKey / lowerKey</code> 是严格大于 / 小于。</li>
<li><code>headMap(k)</code> 小于 k 的部分，<code>tailMap(k)</code> 大于等于 k 的部分，<code>subMap(a, b)</code> 区间。</li>
<li>适合"积分 → 等级""时间 → 价格档位"这种按区间匹配的需求。</li>
</ul>
<p><b>TreeMap 的坑</b>：</p>
<ul>
<li>判断 key 是否相同用的是 <code>compareTo / compare 返回 0</code>，<b>不看 equals</b>。只按长度比较的 TreeSet 里，"go" 和 "ts" 会被当成同一个元素。</li>
<li>key 必须可比较（实现 Comparable 或传 Comparator），自然排序时不能放 null key。</li>
</ul>
<p><b>LRU 缓存</b>：LinkedHashMap 构造时传 <code>accessOrder = true</code>，每次 get / put 都把元素移到链表尾部；再重写 <code>removeEldestEntry</code>，超出容量时删掉头部（最久没用的）。</p>
<pre>class Lru&lt;K, V&gt; extends LinkedHashMap&lt;K, V&gt; {
    private final int max;
    Lru(int max) { super(16, 0.75f, true); this.max = max; }
    protected boolean removeEldestEntry(Map.Entry&lt;K, V&gt; e) { return size() &gt; max; }
}</pre>
<p>Java 21 新增了 <code>SequencedMap</code> 接口，LinkedHashMap 和 TreeMap 都能直接用 <code>firstEntry()</code>、<code>lastEntry()</code>、<code>reversed()</code>。</p>
<p><b>面试这样答：</b>HashSet 底层是 HashMap，元素存在 key 上，所以靠 equals 和 hashCode 去重，O(1) 但无序；LinkedHashMap 在哈希表之外加了一条双向链表，能保持插入顺序或访问顺序，开启访问顺序再重写 removeEldestEntry 就是 LRU 缓存；TreeMap 是红黑树，按 key 排序，O(log n)，支持 floorKey、ceilingKey 等区间查找，它用 compare 结果为 0 判断重复，不看 equals。</p>`,
    code: {"file":"SetMapDemo.java","verified":true,"src":"import java.util.*;\n\npublic class SetMapDemo {\n    record Tag(String name) {}\n\n    // LRU 缓存：LinkedHashMap 开启\"访问顺序\"，超出容量时删掉最久没用的那个\n    static class Lru<K, V> extends LinkedHashMap<K, V> {\n        private final int max;\n\n        Lru(int max) {\n            super(16, 0.75f, true);\n            this.max = max;\n        }\n\n        @Override\n        protected boolean removeEldestEntry(Map.Entry<K, V> eldest) {\n            return size() > max;\n        }\n    }\n\n    public static void main(String[] args) {\n        // 1. HashSet 去重：底层就是一个 HashMap，元素存在 key 上\n        Set<String> tags = new HashSet<>(List.of(\"java\", \"ts\", \"go\"));\n        System.out.println(tags.add(\"ts\") + \" \" + tags.add(\"rust\") + \" size=\" + tags.size());\n        // 遍历顺序不确定，打印前排序\n        System.out.println(new TreeSet<>(tags));\n\n        // 2. 自定义对象去重靠 equals + hashCode；record 自动生成了这两个方法\n        Set<Tag> t2 = new HashSet<>(List.of(new Tag(\"a\")));\n        t2.add(new Tag(\"a\"));\n        System.out.println(\"record 去重后 \" + t2.size() + \" 个\");\n\n        // 3. TreeMap 按 key 有序（红黑树），还能做\"区间查找\"：积分 -> 会员等级\n        TreeMap<Integer, String> level = new TreeMap<>(Map.of(0, \"普通\", 1000, \"银卡\", 5000, \"金卡\", 20000, \"钻石\"));\n        for (int score : new int[]{300, 1000, 8888, 99999}) {\n            System.out.println(score + \" 分 -> \" + level.floorEntry(score).getValue());\n        }\n        System.out.println(level.firstKey() + \" \" + level.ceilingKey(1001) + \" \" + level.headMap(5000));\n\n        // 4. TreeSet 自定义排序：先按长度，再按字母\n        TreeSet<String> words = new TreeSet<>(Comparator.comparing(String::length).thenComparing(Comparator.naturalOrder()));\n        words.addAll(List.of(\"spring\", \"go\", \"java\", \"ts\", \"redis\"));\n        System.out.println(words + \" 最短 \" + words.first() + \" 最长 \" + words.last());\n\n        // 5. LinkedHashMap 默认保持插入顺序\n        Map<String, Integer> linked = new LinkedHashMap<>();\n        linked.put(\"z\", 1);\n        linked.put(\"a\", 2);\n        linked.put(\"m\", 3);\n        System.out.println(\"插入顺序 \" + linked.keySet() + \"，TreeMap 顺序 \" + new TreeMap<>(linked).keySet());\n\n        // 6. LRU：容量 2，先访问 a，再放 c，被淘汰的是最久没用的 b\n        Lru<String, Integer> lru = new Lru<>(2);\n        lru.put(\"a\", 1);\n        lru.put(\"b\", 2);\n        lru.get(\"a\");\n        lru.put(\"c\", 3);\n        System.out.println(\"LRU 剩下 \" + lru.keySet());\n    }\n}","run":"java SetMapDemo.java","output":"false true size=4\n[go, java, rust, ts]\nrecord 去重后 1 个\n300 分 -> 普通\n1000 分 -> 银卡\n8888 分 -> 金卡\n99999 分 -> 钻石\n0 5000 {0=普通, 1000=银卡}\n[go, ts, java, redis, spring] 最短 go 最长 spring\n插入顺序 [z, a, m]，TreeMap 顺序 [a, m, z]\nLRU 剩下 [a, c]"},
    quiz: [
      {"code":"Set<String> s = new TreeSet<>(Comparator.comparing(String::length));\ns.addAll(List.of(\"go\", \"ts\", \"java\"));\nSystem.out.println(s);","opts":["[go, ts, java]","[go, java]","[java, go, ts]"],"ans":1,"explain":"TreeSet 用 compare 返回 0 判断重复。\"ts\" 和 \"go\" 长度相同，被当成重复元素丢掉了。"},
      {"code":"Map<String, Integer> m = new LinkedHashMap<>();\nm.put(\"b\", 1); m.put(\"a\", 2); m.put(\"b\", 3);\nSystem.out.println(m);","opts":["{a=2, b=3}","{b=3, a=2}","{b=1, a=2, b=3}"],"ans":1,"explain":"插入顺序模式下，覆盖已有 key 不会改变它的位置。"},
      {"code":"TreeMap<Integer, String> t = new TreeMap<>(Map.of(10, \"a\", 20, \"b\"));\nSystem.out.println(t.floorKey(15) + \" \" + t.ceilingKey(15));","opts":["10 20","20 10","null null"],"ans":0,"explain":"floorKey 取 ≤ 15 的最大 key 是 10；ceilingKey 取 ≥ 15 的最小 key 是 20。"},
      {"code":"HashSet 的 add(e) 底层做了什么？","opts":["map.put(e, PRESENT)，根据返回值是否为 null 决定 true / false","遍历所有元素逐个 equals","先排序再二分查找"],"ans":0,"explain":"HashSet 就是包了一层的 HashMap，元素是 key，value 是固定的占位对象。"},
    ],
    recall: [
      ["HashSet 怎么去重？","底层是 HashMap，元素作为 key，靠 hashCode 定位、equals 判断相等。自定义对象要同时重写 equals 和 hashCode。"],
      ["HashMap、LinkedHashMap、TreeMap 怎么选？","不关心顺序用 HashMap；要插入顺序或做 LRU 用 LinkedHashMap；要按 key 排序或区间查找用 TreeMap，代价是 O(log n)。"],
      ["怎么用 LinkedHashMap 实现 LRU？","构造时 accessOrder 传 true，重写 removeEldestEntry，size 超过容量时返回 true，自动删掉最久未访问的元素。"],
    ],
    task: `写 <code>Rank.java</code>：用 <code>TreeMap&lt;Integer, String&gt;</code> 存"最低分 → 段位"（0 青铜、1200 白银、1600 黄金、2000 钻石），实现 <code>static String rankOf(int score)</code>，负分返回"无效"。再用今天示例里的 LRU 写一个容量为 3 的"最近浏览商品"，依次浏览 A B C A D，打印最终剩下哪些（先自己预测）。`,
    ai: "请你出一道 LRU 缓存的手写题，要求 get 和 put 都是 O(1)。我会先用 LinkedHashMap 写一版，再尝试用 HashMap + 双向链表手写一版。每版写完你只帮我找 bug 和边界问题（容量为 1、重复 put 同一个 key），不要直接给参考答案。",
  },

  26: {
    goal: "理解 Iterator 和 fail-fast 机制，会在遍历中安全删除元素，会用 Collections 工具类",
    why: "\"for 循环里删除元素报 ConcurrentModificationException\"是新人最常见的线上 bug 之一，也是面试高频追问",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>结构性修改</td><td>改变元素个数的操作，add / remove 算，set 只改值不算</td></tr>
<tr><td>游标 cursor</td><td>迭代器内部记录的"下一个要返回的下标"</td></tr>
<tr><td>size</td><td>集合当前的元素个数，即 list.size()</td></tr>
<tr><td>TimSort</td><td>归并 + 插入混合的稳定排序算法，V8 的 Array.sort 也用它</td></tr>
<tr><td>快照</td><td>某一时刻数据的副本，之后的修改和它无关</td></tr>
<tr><td>synchronized</td><td>Java 关键字，同一时间只让一个线程进入；第 19 周细讲</td></tr>
<tr><td>并发集合</td><td>java.util.concurrent 包里多线程可安全使用的集合</td></tr>
</table>
<p><b>增强 for 只是语法糖</b>：<code>for (String s : list)</code> 编译后就是 <code>Iterator</code> 的 <code>hasNext()</code> + <code>next()</code>。</p>
<p><b>fail-fast 机制</b>：</p>
<ul>
<li>集合内部有个计数器 <code>modCount</code>，每次结构性修改（add / remove，不包括 set）都会 +1。</li>
<li>创建迭代器时，它把当时的值记成 <code>expectedModCount</code>。</li>
<li>每次 <code>next()</code> 都检查两者是否相等，不等就抛 <code>ConcurrentModificationException</code>（CME）。</li>
<li>所以在 for 循环里直接 <code>list.remove()</code>，下一次 next 就会报错。</li>
<li>注意 remove 的重载（回忆第 4 天）：<code>for (Integer x : l)</code> 里的 x 是 Integer 对象，<code>l.remove(x)</code> 精确匹配 <code>remove(Object)</code>，<b>按值删</b>；写 <code>l.remove(1)</code> 这种 int 才是按下标删。</li>
<li>例外：删的是<b>倒数第二个</b>元素时，删完后 <code>hasNext()</code> 发现游标等于 size，循环直接结束，不报错，但最后一个元素被跳过了。这种"不报错的 bug"更危险。</li>
</ul>
<p><b>正确的删除方式</b>：</p>
<pre>// 1. 迭代器自己的 remove，会同步 expectedModCount
Iterator&lt;Integer&gt; it = list.iterator();
while (it.hasNext()) if (it.next() % 2 == 0) it.remove();

// 2. Java 8+ 推荐：removeIf
list.removeIf(n -&gt; n % 2 == 0);

// 3. 用 Stream 过滤出一个新列表
List&lt;Integer&gt; odd = list.stream().filter(n -&gt; n % 2 != 0).toList();</pre>
<p><b>fail-fast 和 fail-safe</b>：</p>
<table>
<tr><th></th><th>fail-fast</th><th>fail-safe（弱一致）</th></tr>
<tr><td>代表</td><td>ArrayList、HashMap</td><td>CopyOnWriteArrayList、ConcurrentHashMap</td></tr>
<tr><td>遍历时修改</td><td>抛 CME</td><td>不抛，遍历快照或当前状态</td></tr>
<tr><td>能看到新元素吗</td><td>-</td><td>COW 看不到（遍历的是旧数组）</td></tr>
</table>
<p>COW 为什么看不到新元素：CopyOnWriteArrayList 每次写都复制出一个新数组，改完再把内部引用换成新数组；迭代器创建时拿的是旧数组的引用，所以遍历期间别人加的元素它看不到，也就不会冲突。</p>
<p>注意：fail-fast 只是<b>尽力检测</b>，不能当并发安全手段。多线程要用并发集合。</p>
<p><b>Collections 工具类常用方法</b>：<code>sort</code>（稳定排序 TimSort）、<code>reverse</code>、<code>shuffle</code>、<code>max / min</code>、<code>frequency</code>、<code>emptyList</code>、<code>nCopies</code>。</p>
<ul>
<li><code>Collections.unmodifiableList(src)</code> 是<b>只读视图</b>：不能通过它改，但原列表改了它会跟着变。</li>
<li><code>List.copyOf(src)</code> 是真正的不可变拷贝。对外暴露内部列表时用它。</li>
<li><code>Collections.synchronizedList</code> 给每个方法加锁，但遍历时仍需手动 <code>synchronized (list)</code>。</li>
</ul>
<p><b>和 JS 对比</b>：JS 在 <code>forEach</code> 里 splice 不会报错，只会悄悄跳过元素。Java 至少会用 CME 提醒你。</p>
<p><b>面试这样答：</b>增强 for 底层是迭代器，集合用 modCount 记录结构修改次数，迭代器创建时记下 expectedModCount，每次 next 都比较，不一致就抛 ConcurrentModificationException，这就是 fail-fast。遍历中删除要用 Iterator.remove 或 removeIf。fail-fast 只是尽力检测，不保证并发安全，并发场景用 CopyOnWriteArrayList 或 ConcurrentHashMap，它们遍历时修改不会抛异常。</p>`,
    code: {"file":"IterDemo.java","verified":true,"src":"import java.util.*;\nimport java.util.concurrent.CopyOnWriteArrayList;\n\npublic class IterDemo {\n    public static void main(String[] args) {\n        // 1. 坑：增强 for 里直接 list.remove → 迭代器发现 modCount 变了，抛 CME（fail-fast）\n        List<String> list = new ArrayList<>(List.of(\"a\", \"b\", \"c\", \"d\"));\n        try {\n            for (String s : list) {\n                if (s.equals(\"a\")) list.remove(s);\n            }\n        } catch (ConcurrentModificationException e) {\n            System.out.println(\"CME：遍历时集合被修改\");\n        }\n\n        // 2. 更隐蔽：删的是倒数第二个元素时不报错，但最后一个元素根本没被遍历到\n        List<String> l2 = new ArrayList<>(List.of(\"a\", \"b\", \"c\"));\n        List<String> seen = new ArrayList<>();\n        for (String s : l2) {\n            seen.add(s);\n            if (s.equals(\"b\")) l2.remove(s);\n        }\n        System.out.println(\"没报错，但只看到 \" + seen + \"，剩下 \" + l2);\n\n        // 3. 正确做法一：用迭代器自己的 remove，它会同步 expectedModCount\n        List<Integer> nums = new ArrayList<>(List.of(1, 2, 3, 4, 5, 6));\n        Iterator<Integer> it = nums.iterator();\n        while (it.hasNext()) {\n            if (it.next() % 2 == 0) it.remove();\n        }\n        System.out.println(\"删偶数 \" + nums);\n        // 正确做法二：removeIf，一行搞定\n        nums.removeIf(n -> n > 3);\n        System.out.println(\"删大于 3 \" + nums);\n\n        // 4. CopyOnWriteArrayList（fail-safe）：遍历的是快照，边遍历边加不报错，也看不到新元素\n        List<String> cow = new CopyOnWriteArrayList<>(List.of(\"x\", \"y\"));\n        int loops = 0;\n        for (String s : cow) {\n            cow.add(s + \"!\");\n            loops++;\n        }\n        System.out.println(\"循环 \" + loops + \" 次，结果 \" + cow);\n\n        // 5. Collections 工具类：排序、最值、计数、反转\n        List<Integer> scores = new ArrayList<>(List.of(70, 95, 82, 95, 60));\n        Collections.sort(scores);\n        System.out.println(scores + \" max=\" + Collections.max(scores) + \" 95 出现 \" + Collections.frequency(scores, 95) + \" 次\");\n        Collections.reverse(scores);\n        System.out.println(\"反转 \" + scores);\n\n        // 6. unmodifiableList 是\"只读视图\"，原列表改了它也会变；List.copyOf 才是真拷贝\n        List<Integer> src = new ArrayList<>(List.of(1, 2));\n        List<Integer> view = Collections.unmodifiableList(src);\n        List<Integer> copy = List.copyOf(src);\n        src.add(3);\n        System.out.println(\"视图 \" + view + \" 拷贝 \" + copy);\n        try {\n            view.add(4);\n        } catch (UnsupportedOperationException e) {\n            System.out.println(\"只读视图不能 add\");\n        }\n    }\n}","run":"java IterDemo.java","output":"CME：遍历时集合被修改\n没报错，但只看到 [a, b]，剩下 [a, c]\n删偶数 [1, 3, 5]\n删大于 3 [1, 3]\n循环 2 次，结果 [x, y, x!, y!]\n[60, 70, 82, 95, 95] max=95 95 出现 2 次\n反转 [95, 95, 82, 70, 60]\n视图 [1, 2, 3] 拷贝 [1, 2]\n只读视图不能 add"},
    quiz: [
      {"code":"List<Integer> l = new ArrayList<>(List.of(1, 2, 3));\nfor (Integer x : l) if (x == 1) l.remove(x);","opts":["正常结束，l = [2, 3]","ConcurrentModificationException"],"ans":1,"explain":"删除后 modCount 变了，下一次 next() 检查不一致，抛 CME。"},
      {"code":"List<Integer> l = new ArrayList<>(List.of(1, 2, 3));\nfor (Integer x : l) if (x == 2) l.remove(x);\nSystem.out.println(l);","opts":["[1, 3]","ConcurrentModificationException","[1, 2, 3]"],"ans":0,"explain":"删的是倒数第二个，删完 size=2、游标=2，hasNext() 返回 false，循环直接结束，元素 3 根本没被遍历。"},
      {"code":"List<Integer> src = new ArrayList<>(List.of(1));\nList<Integer> v = Collections.unmodifiableList(src);\nsrc.add(2);\nSystem.out.println(v);","opts":["[1]","[1, 2]","UnsupportedOperationException"],"ans":1,"explain":"unmodifiableList 是视图，只禁止通过它修改，原列表的变化会反映出来。"},
      {"code":"fail-fast 能保证多线程并发修改时一定抛 CME 吗？","opts":["能","不能，只是尽力检测"],"ans":1,"explain":"modCount 不是 volatile，检查也不是原子的，并发下可能检测不到。不能把它当并发安全机制。"},
    ],
    recall: [
      ["什么是 fail-fast？","迭代器创建时记下 modCount，每次 next 检查是否被修改，不一致就抛 ConcurrentModificationException。"],
      ["遍历 ArrayList 时怎么安全删除？","用 Iterator.remove() 或 list.removeIf(条件)，不要在增强 for 里调 list.remove。"],
      ["unmodifiableList 和 List.copyOf 的区别？","unmodifiableList 是只读视图，原列表变它也变；List.copyOf 是不可变拷贝，和原列表无关。"],
    ],
    task: `写 <code>Clean.java</code>：给一个 <code>List&lt;String&gt;</code> 用户名列表（含空字符串、null、重复项），用三种方式各写一遍"删除空白和 null"：① Iterator.remove ② removeIf ③ Stream filter。最后再去重并保持原顺序（提示：LinkedHashSet）。每种方式打印结果，确认一致。`,
    ai: "请给我出 3 道关于 ConcurrentModificationException 的\"猜输出\"题，包括一道\"删除倒数第二个元素\"的特殊情况和一道 HashMap 遍历时 remove 的情况。一次一道，我先答，你再讲 modCount 的变化过程。",
  },

  27: {
    goal: "项目日 M4：给 AI 对话加上注册登录，每个用户只能看到和操作自己的会话",
    why: "有了登录，项目才像一个真实产品；越权是最常见的安全漏洞，\"怎么防越权\"是全栈面试的必问题",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>bcrypt / 盐</td><td>专为密码设计的慢哈希；盐是每个用户随机的一段字符，混进密码再哈希</td></tr>
<tr><td>彩虹表</td><td>预先算好"常见密码 → 哈希"的大表，拿哈希反查密码；加盐后失效</td></tr>
<tr><td>XSS</td><td>跨站脚本：攻击者的 JS 在你的页面里运行，能读 localStorage</td></tr>
<tr><td>CSRF</td><td>跨站请求伪造：别的网站诱导浏览器带着你的 Cookie 发请求</td></tr>
<tr><td>httpOnly / Secure / SameSite</td><td>Cookie 属性：JS 读不到 / 只走 HTTPS / 跨站请求不带上</td></tr>
<tr><td>401 / 403 / 404 / 409</td><td>未登录 / 已登录但没权限 / 资源不存在 / 冲突（如邮箱已注册）</td></tr>
<tr><td>IDOR 越权</td><td>改请求里的 id 就能读写别人的数据，靠查询时带 userId 防</td></tr>
<tr><td>HS256 / 时序攻击</td><td>HS256 是用密钥做 HMAC-SHA256 签名；比签名要用定长比较，防按耗时猜</td></tr>
</table>
<p>今天是<b>项目日（3 小时）</b>，继续用 TypeScript（Next.js + Prisma）。目标对应里程碑 M4：<b>登录与多会话</b>。下面的示例代码是认证核心逻辑的零依赖版本，用 Node 24 直接运行，先把原理跑通，再落到项目里。</p>
<p><b>第 1 步：表结构（20 分钟）</b></p>
<pre>model User {
  id           Int      @id @default(autoincrement())
  email        String   @unique
  passwordHash String
  conversations Conversation[]
  createdAt    DateTime @default(now())
}
model Conversation {
  id        Int      @id @default(autoincrement())
  userId    Int
  title     String
  updatedAt DateTime @updatedAt
  user      User     @relation(fields: [userId], references: [id])
  @@index([userId, updatedAt])
}</pre>
<p>关键点：email 唯一索引；会话表加 <code>userId</code> 和 <code>(userId, updatedAt)</code> 联合索引，侧边栏按用户查最近会话会走索引。坑：老数据没有 userId，迁移时先给一个默认用户。</p>
<p><b>第 2 步：注册（25 分钟）</b>校验邮箱格式和密码长度（≥ 8），用 <code>bcrypt.hash(pw, 10)</code> 存哈希。邮箱已存在返回 409。坑：不要把"邮箱已注册"和"密码错误"的提示做得太细，会被用来探测账号。</p>
<p><b>第 3 步：登录与 Token（30 分钟）</b>用 Auth.js 的 Credentials Provider（session 策略选 jwt），或者自己签 JWT。Token 放 <b>httpOnly + Secure + SameSite=Lax 的 Cookie</b>，不要放 localStorage，否则一次 XSS 就能把 Token 偷走。</p>
<p><b>JWT 不是加密</b>：它由 <code>header.payload.signature</code> 三段组成，前两段只是 base64url 编码，任何人拿到都能解码看到内容；签名只能防篡改，不能防查看。所以 payload 只放用户 id、角色、过期时间，不放手机号、密码等敏感信息。</p>
<p><b>第 4 步：取当前用户（20 分钟）</b>封装一个 <code>getCurrentUser()</code>，所有 Route Handler 第一行调用，未登录返回 401。<code>middleware.ts</code> 负责把未登录用户重定向到登录页，但它只是体验层，<b>不能代替接口里的校验</b>。</p>
<p><b>第 5 步：数据层防越权（30 分钟，今天的重点）</b></p>
<pre>// 每个查询都带上 userId，别人的 id 查出来就是 null
const conv = await prisma.conversation.findFirst({
  where: { id: convId, userId: user.id },
})
if (!conv) return Response.json({ error: '无权访问' }, { status: 403 })</pre>
<p>坑：只在页面上隐藏别人的会话没用，攻击者直接改请求里的 id。更新和删除也要带 userId 条件：<code>updateMany({ where: { id, userId } })</code>，再看影响行数。是返回 403 还是 404：<b>本项目统一返回 403</b>（验收标准这样定）；业界也有返回 404 的做法，好处是别人无法探测某个 id 是否存在。面试时能讲出这两种取舍即可。</p>
<p><b>第 6 步：会话列表（35 分钟）</b>左侧列表按 updatedAt 倒序，支持新建、重命名（PATCH）、删除（DELETE，消息级联删除或软删除）。前端用乐观更新，失败时回滚并提示。</p>
<p><b>第 7 步：越权测试（20 分钟）</b>注册 A、B 两个账号，用 A 的 Cookie 去 GET / PATCH / DELETE B 的会话 id，三个请求都必须返回 403。把这几个请求写成脚本或测试，以后每次改接口都跑一遍。</p>
<p>面试时可以这样讲：密码用 bcrypt 加盐哈希；Token 放 httpOnly Cookie 防 XSS 窃取；越权在数据访问层统一加 userId 条件，并用两个账号的自动化测试来保证。</p>`,
    code: {"file":"auth.ts","verified":true,"src":"// M4 认证核心逻辑的零依赖版本：密码哈希 + JWT 签发校验 + 数据层防越权\nimport { scryptSync, randomBytes, timingSafeEqual, createHmac } from 'node:crypto'\n\n// 1. 密码哈希：每个用户一个随机盐，库里存 \"salt:hash\"（项目里换成 bcrypt，原理相同）\nfunction hashPassword(pw: string): string {\n  const salt = randomBytes(16).toString('hex')\n  return `${salt}:${scryptSync(pw, salt, 32).toString('hex')}`\n}\nfunction verifyPassword(pw: string, stored: string): boolean {\n  const [salt, hash] = stored.split(':')\n  const a = Buffer.from(hash, 'hex')\n  const b = scryptSync(pw, salt, 32)\n  return a.length === b.length && timingSafeEqual(a, b) // 常量时间比较，防时序攻击\n}\n\n// 2. JWT（HS256）= base64url(header).base64url(payload).签名；密钥只从环境变量读\nconst SECRET = process.env.JWT_SECRET ?? randomBytes(32).toString('hex')\nconst b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')\nconst hmac = (s: string) => createHmac('sha256', SECRET).update(s).digest('base64url')\n\nfunction sign(payload: { sub: number; exp: number }): string {\n  const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(payload)}`\n  return `${body}.${hmac(body)}`\n}\nfunction verify(token: string, now: number): { sub: number; exp: number } | null {\n  const [h, p, s] = token.split('.')\n  if (!h || !p || !s) return null\n  const expect = Buffer.from(hmac(`${h}.${p}`))\n  if (expect.length !== s.length || !timingSafeEqual(expect, Buffer.from(s))) return null // 签名不对：被篡改\n  const payload = JSON.parse(Buffer.from(p, 'base64url').toString())\n  return payload.exp > now ? payload : null // 过期\n}\n\n// 3. 数据访问层：每条查询都带 userId 条件，而不是只在页面上隐藏\ntype Conv = { id: number; userId: number; title: string }\nconst convs: Conv[] = [\n  { id: 1, userId: 1, title: '学 Java 集合' },\n  { id: 2, userId: 2, title: '别人的会话' },\n]\nfunction getConversation(userId: number, id: number): [number, string] {\n  const c = convs.find(x => x.id === id && x.userId === userId)\n  if (c) return [200, c.title]\n  return convs.some(x => x.id === id) ? [403, '无权访问'] : [404, '会话不存在']\n}\n\n// ---- 演示 ----\nconst stored = hashPassword('demo-password')\nconsole.log('库里不是明文:', !stored.includes('demo-password'))\nconsole.log('同一密码两次哈希不同:', hashPassword('demo-password') !== stored)\nconsole.log('密码正确:', verifyPassword('demo-password', stored))\nconsole.log('密码错误:', verifyPassword('wrong-password', stored))\n\nconst now = 1_700_000_000 // 固定\"当前时间\"，让演示结果可复现\nconst token = sign({ sub: 1, exp: now + 3600 })\nconsole.log('token 段数:', token.split('.').length)\nconsole.log('校验通过, sub =', verify(token, now)?.sub)\nconsole.log('2 小时后已过期:', verify(token, now + 7200))\nconst [h, , s] = token.split('.')\nconsole.log('把 sub 改成 2:', verify(`${h}.${b64({ sub: 2, exp: now + 3600 })}.${s}`, now))\n\nconst me = verify(token, now)!.sub\nfor (const id of [1, 2, 99]) {\n  const [status, body] = getConversation(me, id)\n  console.log(`GET /api/conversations/${id} ->`, status, body)\n}","run":"# Node 23.6+ 可以直接运行 .ts；项目里请用 JWT_SECRET 环境变量（至少 32 字节随机串）\nnode auth.ts","output":"库里不是明文: true\n同一密码两次哈希不同: true\n密码正确: true\n密码错误: false\ntoken 段数: 3\n校验通过, sub = 1\n2 小时后已过期: null\n把 sub 改成 2: null\nGET /api/conversations/1 -> 200 学 Java 集合\nGET /api/conversations/2 -> 403 无权访问\nGET /api/conversations/99 -> 404 会话不存在"},
    quiz: [
      {"code":"登录后的 JWT 放哪里更安全？","opts":["localStorage","httpOnly + Secure + SameSite 的 Cookie","URL 参数"],"ans":1,"explain":"httpOnly Cookie 不能被 JS 读取，XSS 偷不走；SameSite 能挡住大部分 CSRF。localStorage 任何脚本都能读。"},
      {"code":"用户 A 把请求里的会话 id 改成 B 的，正确的防护放在哪一层？","opts":["前端隐藏按钮","数据访问层查询带 userId 条件","把 id 改成足够长的随机串"],"ans":1,"explain":"前端控制都能被绕过；随机 id 只能增加猜测难度。真正的防护是服务端每次查询都校验归属。"},
      {"code":"密码为什么要加随机盐再哈希？","opts":["让哈希结果更短","相同密码哈希结果不同，预先算好的彩虹表失效","方便以后解密"],"ans":1,"explain":"哈希不可逆，不存在解密。加盐后同一个密码在不同用户那里存的值也不同。"},
      {"code":"JWT 的 payload 里能放手机号、密码这类敏感信息吗？","opts":["可以，有签名保护","不能，payload 只是 base64url 编码，谁都能解开"],"ans":1,"explain":"签名只防篡改，不防查看。payload 只放用户 id、角色、过期时间这类非敏感信息。"},
    ],
    recall: [
      ["怎么防止越权访问？","服务端每个查询、更新、删除都带上当前用户 id 作为条件，不信任前端传来的资源 id；再用两个账号做自动化越权测试。"],
      ["JWT 由哪三部分组成？能防什么不能防什么？","header.payload.signature。签名能防篡改，但 payload 只是编码，谁都能看；签发后无法主动失效，要配合短过期时间和刷新机制。"],
      ["Token 为什么放 httpOnly Cookie 而不是 localStorage？","httpOnly Cookie 不能被 JS 读取，XSS 偷不走；配合 SameSite 和 Secure 防 CSRF 和明文传输。"],
    ],
    task: `按上面 7 步完成 M4（约 3 小时），交付：① 注册、登录、退出可用 ② 侧边栏会话列表支持新建、重命名、删除 ③ 一个越权测试脚本，用 A 账号访问 B 的会话，GET / PATCH / DELETE 都返回 403 ④ README 补一段"鉴权设计"。完成后到"项目"页填仓库链接、勾验收标准。`,
    ai: "我在做 AI 知识库项目的登录和多会话功能（Next.js + Prisma + JWT）。下面是我的鉴权相关代码（粘贴）。请按大厂安全评审的标准检查：密码存储、Token 存放位置、过期处理、越权、错误提示是否泄露信息。只列出问题、风险等级和原因，不要直接给改好的代码。",
  },

  28: {
    goal: "闭卷复盘第 4 周集合框架：能脱稿讲清 ArrayList、HashMap 原理、各种 Map / Set 的选型和 fail-fast",
    why: "集合是 Java 八股里分量最重的一块，HashMap 几乎必考；复盘日用闭卷和模拟面试检验能不能讲出来",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，先测再看，<b>不要先翻笔记</b>：</p>
<ol>
<li><b>15 分钟</b>：白纸闭卷，画出 HashMap 的结构图和 put 流程，再写出 ArrayList 扩容规则和 fail-fast 原理。</li>
<li><b>20 分钟</b>：做下面的周测，再到"复习"页把本周卡片过一遍。</li>
<li><b>20 分钟</b>：对照第 22～26 天，找出白纸上漏掉的和测验错的。</li>
<li><b>45 分钟</b>：到"面试"页选 <b>Java 后端八股</b>，主题说明写"集合框架"，让面试官重点追问 HashMap。</li>
<li><b>20 分钟</b>：把错的记进错题本，写周复盘。</li>
</ol>
<p><b>本周知识地图</b></p>
<table>
<tr><th>天</th><th>主题</th><th>必须能讲出来的点</th></tr>
<tr><td>22</td><td>ArrayList / LinkedList</td><td>数组 vs 双向链表、复杂度、默认容量 10、1.5 倍扩容、Arrays.asList 定长</td></tr>
<tr><td>23</td><td>HashMap 用法</td><td>merge 计数、computeIfAbsent 分组、getOrDefault、null key、可变 key 的坑</td></tr>
<tr><td>24</td><td>HashMap 原理</td><td>扰动函数、(n-1)&amp;hash、尾插、8 和 64 树化、0.75 扩容、hash&amp;oldCap 拆分</td></tr>
<tr><td>25</td><td>Set / TreeMap / LinkedHashMap</td><td>HashSet 底层是 HashMap、TreeMap 红黑树和 floorKey、LRU 写法</td></tr>
<tr><td>26</td><td>Iterator / fail-fast</td><td>modCount、CME、Iterator.remove / removeIf、fail-safe 集合、只读视图</td></tr>
</table>
<p><b>本周高频连环问</b>（模拟面试时让 AI 按这个顺序问）：HashMap 底层结构 → put 流程 → 为什么容量是 2 的幂 → 扩容怎么迁移 → 为什么 8 转红黑树 → 线程安全吗 → 怎么替代 → HashSet 怎么去重 → 怎么实现 LRU。</p>`,
    quiz: [
      {"code":"List<String> l = new ArrayList<>(List.of(\"a\", \"b\", \"c\"));\nl.add(1, \"x\");\nSystem.out.println(l.get(2));","opts":["b","x","c"],"ans":0,"explain":"在下标 1 插入 x 后变成 [a, x, b, c]，下标 2 是 b。"},
      {"code":"Map<String, Integer> m = new HashMap<>();\nfor (String w : \"a b a\".split(\" \")) m.merge(w, 1, Integer::sum);\nSystem.out.println(m.getOrDefault(\"a\", 0) + m.getOrDefault(\"c\", 0));","opts":["2","3","NullPointerException"],"ans":0,"explain":"a 出现 2 次，c 不存在取默认值 0，2 + 0 = 2。"},
      {"code":"预计放 100 个元素、不想中途扩容，new HashMap<>(?) 最合适？","opts":["100","134","64"],"ans":1,"explain":"传 100 实际容量 128，阈值 96，放到第 97 个就扩容。传 100 / 0.75 + 1 = 134，容量 256，阈值 192。"},
      {"code":"LinkedHashMap 构造时 accessOrder 传 true，并重写 removeEldestEntry，能实现什么？","opts":["LRU 缓存","线程安全的 Map","按 key 排序"],"ans":0,"explain":"访问顺序模式下每次访问都把元素移到尾部，头部就是最久没用的，超容量时删掉它。"},
      {"code":"List<Integer> list = new ArrayList<>(List.of(1, 2, 3, 4));\nIterator<Integer> it = list.iterator();\nwhile (it.hasNext()) if (it.next() % 2 == 0) it.remove();\nSystem.out.println(list);","opts":["[1, 3]","ConcurrentModificationException","[2, 4]"],"ans":0,"explain":"迭代器自己的 remove 会同步 expectedModCount，不会触发 fail-fast。"},
      {"code":"record P(int x) {}\nSet<P> s = new HashSet<>();\ns.add(new P(1)); s.add(new P(1));\nSystem.out.println(s.size());","opts":["1","2"],"ans":0,"explain":"record 自动按字段生成 equals 和 hashCode，两个 P(1) 被判断为同一个元素。"},
    ],
    recall: [
      ["用 1 分钟讲清 HashMap","数组加链表加红黑树；扰动 hash 后 (n-1)&hash 定位；冲突尾插，链表到 8 且容量 ≥ 64 转树；超过容量 × 0.75 扩容两倍；线程不安全，并发用 ConcurrentHashMap。"],
      ["本周最容易错的 3 个点？","remove(int) 和 remove(Object) 混淆、TreeSet 用 compare 去重不看 equals、for 循环里删除元素触发 CME 或漏遍历。（写出你自己的版本）"],
    ],
    task: `在 <code>java-365/week04-review.md</code> 写周复盘：① 画一张本周集合选型图（什么场景用哪个集合）② 周测和模拟面试里答错的题及原因 ③ HashMap 原理用自己的话写一段 200 字以内的讲稿 ④ 下周目标。push 到 GitHub。`,
    ai: "请你扮演阿里巴巴的 Java 面试官，对我进行 20 分钟的\"集合框架\"专项模拟面试。从 ArrayList 和 LinkedList 的区别开始，重点追问 HashMap 的 put 流程、扩容、树化和线程安全，再问 HashSet 去重和 LRU 实现。规则：一次只问一个问题；我回答后先指出错误和遗漏，再追问更深一层；全部结束后按\"准确性、深度、表达\"三项各打 10 分制分数，并列出我最需要补的 3 个点。不要提前给答案。",
  },

  29: {
    goal: "分清 Error、受检异常、非受检异常，掌握 try / catch / finally 的执行顺序和异常链",
    why: "\"受检异常和非受检异常的区别\"是 Java 基础必问题；异常处理写得好不好，直接决定线上排障效率",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>System.exit</td><td>立即结束整个 JVM 进程，类似 Node 的 process.exit</td></tr>
<tr><td>堆栈 stack trace</td><td>异常创建时记录的方法调用链；收集它要遍历调用栈，有开销</td></tr>
<tr><td>@SuppressWarnings</td><td>见第 17 天</td></tr>
<tr><td>全局异常处理器</td><td>框架层统一 catch 异常并转成标准返回，类似 Express 的错误中间件；第 7 周实现</td></tr>
<tr><td>heap dump</td><td>把 JVM 内存里的所有对象存成文件，用 MAT 等工具分析谁占满了内存</td></tr>
</table>
<p>JS 里 <code>throw</code> 什么都行，TS 也没法在类型上标注一个函数会抛什么。Java 不一样：异常是有继承体系的类，而且编译器会<b>强制你处理一部分异常</b>。</p>
<pre>Throwable
├── Error                 JVM 级严重问题，不要 catch：OutOfMemoryError、StackOverflowError
└── Exception
    ├── RuntimeException  非受检：NPE、IllegalArgumentException、IllegalStateException、
    │                      IndexOutOfBoundsException（子类 ArrayIndexOutOfBoundsException）、
    │                      ClassCastException、ArithmeticException
    └── 其他               受检：IOException、SQLException、InterruptedException</pre>
<table>
<tr><th></th><th>受检异常 checked</th><th>非受检异常 unchecked</th></tr>
<tr><td>范围</td><td>Exception 中除 RuntimeException 以外的</td><td>RuntimeException 及子类</td></tr>
<tr><td>编译器</td><td>必须 catch 或在方法上 <code>throws</code>，否则编译失败</td><td>不强制</td></tr>
<tr><td>含义</td><td>外部原因，调用方可能恢复（文件不存在、网络断了）</td><td>多半是程序 bug（空指针、参数非法）</td></tr>
</table>
<p><b>try / catch / finally 规则</b>：</p>
<ul>
<li>catch 按顺序匹配，<b>子类必须写在父类前面</b>，反过来编译报错（子类那个 catch 永远到不了）。</li>
<li>多个异常处理方式一样时用 <code>catch (A | B e)</code>。</li>
<li><code>finally</code> 一定执行（除非 <code>System.exit</code> 或 JVM 崩溃）。try 里 return 时，<b>返回值先存起来</b>，再执行 finally，所以 finally 里改变量不影响已经确定的返回值。</li>
<li><b>不要在 finally 里 return</b>：它会覆盖 try 的返回值，还会把异常吞掉。</li>
</ul>
<p><b>Error 怎么处理</b>：OutOfMemoryError 这类 Error 不要 catch 后硬撑，要保留现场排查。启动参数加 <code>-XX:+HeapDumpOnOutOfMemoryError</code>，OOM 时 JVM 自动导出 heap dump 文件；也可以用 <code>jmap -dump</code> 手动导出，再用 MAT 分析。</p>
<p><b>异常链</b>：底层异常包装成业务异常时，一定把原异常作为 cause 传进去：<code>new RuntimeException("加载配置失败", e)</code>。不传的话日志里只有上层信息，根因丢了。</p>
<p><b>受检异常的争议</b>：它让签名变啰嗦，而且和 Lambda 配合很差（<code>Function</code> 不能抛受检异常）。所以 Spring 把 <code>SQLException</code> 统一转成了非受检的 <code>DataAccessException</code>。业务代码里自定义异常基本都继承 RuntimeException（明天讲）。</p>
<p><b>几条实践</b>：只 catch 你能处理的异常；不要 <code>catch (Exception e) {}</code> 空着吞掉；不要用异常控制正常流程（创建异常要收集堆栈，开销不小）；日志在边界层打一次，不要每层都打。</p>
<p><b>面试这样答：</b>Java 异常都继承 Throwable，分 Error 和 Exception。Error 是 JVM 级的严重问题，比如 OOM，一般不捕获；Exception 里 RuntimeException 及子类是非受检异常，多是程序 bug，编译器不强制处理；其余是受检异常，比如 IOException，必须 catch 或 throws。finally 一定执行，但不要在里面 return，会吞异常；包装异常时要保留 cause。实际项目里业务异常一般继承 RuntimeException，由全局异常处理器统一处理。</p>`,
    code: {"file":"ExDemo.java","verified":true,"src":"import java.io.*;\nimport java.util.*;\n\npublic class ExDemo {\n    // 受检异常（checked）：方法签名必须写 throws，调用方必须 catch 或继续往上抛\n    static String readConfig(String name) throws IOException {\n        if (!name.endsWith(\".yml\")) throw new FileNotFoundException(name + \" 不存在\");\n        return \"port: 8080\";\n    }\n\n    // 非受检异常（unchecked）：RuntimeException 的子类，编译器不强制处理\n    static int parsePort(String s) {\n        return Integer.parseInt(s);\n    }\n\n    // finally 一定会执行：return 的值先存起来，再执行 finally\n    static int tryFinally() {\n        int x = 1;\n        try {\n            return x;\n        } finally {\n            x = 2;\n            System.out.println(\"finally 执行了, x=\" + x);\n        }\n    }\n\n    // 反面教材：finally 里写 return，会把 try 里的异常吞掉\n    @SuppressWarnings(\"finally\")\n    static int swallow() {\n        try {\n            throw new IllegalStateException(\"真正的错误\");\n        } finally {\n            return -1;\n        }\n    }\n\n    public static void main(String[] args) {\n        // 1. catch 顺序：子类在前，父类在后\n        try {\n            System.out.println(readConfig(\"app.yml\"));\n            readConfig(\"app.txt\");\n            System.out.println(\"这行不会执行\");\n        } catch (FileNotFoundException e) {\n            System.out.println(\"子类先 catch: \" + e.getMessage());\n        } catch (IOException e) {\n            System.out.println(\"父类兜底\");\n        }\n\n        // 2. 多异常合并 catch，用 | 连接\n        for (String s : List.of(\"80\", \"abc\")) {\n            try {\n                System.out.println(\"端口 \" + parsePort(s));\n            } catch (NumberFormatException | NullPointerException e) {\n                System.out.println(e.getClass().getSimpleName() + \": \" + e.getMessage());\n            }\n        }\n\n        // 3. finally 执行顺序：返回的是 1，不是 2\n        System.out.println(\"返回 \" + tryFinally());\n\n        // 4. finally 里 return 吞异常\n        System.out.println(\"swallow 返回 \" + swallow() + \"，异常不见了\");\n\n        // 5. 异常链：包装成新异常时把原异常作为 cause 传进去，排查时才能找到根因\n        try {\n            try {\n                readConfig(\"db.txt\");\n            } catch (IOException e) {\n                throw new RuntimeException(\"加载配置失败\", e);\n            }\n        } catch (RuntimeException e) {\n            System.out.println(e.getMessage() + \" <- 根因 \" + e.getCause().getClass().getSimpleName());\n        }\n\n        // 6. 继承关系：Throwable 下面分 Error 和 Exception\n        System.out.println(new FileNotFoundException() instanceof IOException);\n        System.out.println(\"RuntimeException 的父类: \" + RuntimeException.class.getSuperclass().getSimpleName());\n        System.out.println(\"Exception / Error 的父类: \" + Exception.class.getSuperclass().getSimpleName() + \" / \" + Error.class.getSuperclass().getSimpleName());\n    }\n}","run":"java ExDemo.java","output":"port: 8080\n子类先 catch: app.txt 不存在\n端口 80\nNumberFormatException: For input string: \"abc\"\nfinally 执行了, x=2\n返回 1\nswallow 返回 -1，异常不见了\n加载配置失败 <- 根因 FileNotFoundException\ntrue\nRuntimeException 的父类: Exception\nException / Error 的父类: Throwable / Throwable"},
    quiz: [
      {"code":"static int f() {\n  try { return 1; }\n  finally { System.out.print(\"F \"); }\n}\nSystem.out.println(f());","opts":["1","F 1","1 F"],"ans":1,"explain":"f() 先执行完（包括 finally 打印 F），println 才拿到返回值 1 打印。"},
      {"code":"IOException 属于哪一类？","opts":["受检异常，必须 catch 或 throws","非受检异常","Error"],"ans":0,"explain":"IOException 继承 Exception 但不是 RuntimeException，所以是受检异常。"},
      {"code":"try { int[] a = new int[1]; a[2] = 1; }\ncatch (RuntimeException e) { System.out.println(\"R\"); }\ncatch (ArrayIndexOutOfBoundsException e) { System.out.println(\"A\"); }","opts":["R","A","编译错误"],"ans":2,"explain":"父类 RuntimeException 写在前面，后面的子类 catch 永远到不了，编译器直接报错。"},
      {"code":"线上出现 OutOfMemoryError，应该 catch 住让服务继续跑吗？","opts":["应该，防止服务挂掉","一般不应该，要 dump 内存排查根因"],"ans":1,"explain":"Error 表示 JVM 已经处于不健康状态，硬撑着跑结果不可预期。正确做法是保留现场（heap dump）排查。"},
    ],
    recall: [
      ["受检异常和非受检异常的区别？","受检异常（Exception 中除 RuntimeException 外）编译器强制 catch 或 throws，表示可恢复的外部问题；非受检异常（RuntimeException 及子类）不强制，多是程序 bug。"],
      ["finally 里 return 有什么问题？","会覆盖 try 里的返回值，还会吞掉 try 里抛出的异常，导致问题被掩盖。"],
      ["包装异常时要注意什么？","把原异常作为 cause 传进新异常，保留异常链，否则根因丢失，日志里查不到真正原因。"],
    ],
    task: `写 <code>ParseAge.java</code>：实现 <code>static int parseAge(String s)</code>，s 为 null、不是数字、小于 0 或大于 150 时，统一抛 <code>IllegalArgumentException</code>，消息写清原因，不是数字的情况要把 <code>NumberFormatException</code> 作为 cause 传进去。在 main 里用 5 个输入测试，打印每个结果或异常消息，以及 cause 的类名。`,
    ai: "我刚学了 Java 异常体系。请给我 4 道\"猜输出\"题，覆盖 finally 执行顺序、finally 里 return、catch 顺序、异常链 cause。一次一道，我答完你再揭晓并解释，最后总结我哪类题最容易错。",
  },

  30: {
    goal: "会用 try-with-resources 自动关闭资源，会设计带错误码的业务异常和统一异常处理",
    why: "忘记关闭连接是连接池耗尽的常见原因；统一异常处理是每个 Spring Boot 项目第一天就要搭的基础设施",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>effectively final</td><td>见第 16 天：赋值后再没改过的变量</td></tr>
<tr><td>Connection / PreparedStatement / ds</td><td>JDBC 的数据库连接 / 预编译 SQL 语句 / 数据源（连接池）；第 10 周细讲</td></tr>
<tr><td>log</td><td>日志对象，一般由 SLF4J 创建；第 38 天细讲</td></tr>
<tr><td>Result.fail</td><td>第 17 天统一返回体 Result 的"失败"工厂方法</td></tr>
<tr><td>@RestControllerAdvice</td><td>Spring 注解，全局拦截 Controller 抛出的异常；第 7 周实现</td></tr>
</table>
<p><b>try-with-resources</b>（Java 7+）：资源写在 <code>try (...)</code> 括号里，块结束时自动调用 <code>close()</code>，不管有没有异常。资源类只要实现 <code>AutoCloseable</code> 接口。</p>
<pre>// 老写法：finally 里关，还得判空、再 try 一层
Connection conn = null;
try { conn = ds.getConnection(); ... }
finally { if (conn != null) try { conn.close(); } catch (SQLException e) { ... } }

// 新写法：一行搞定
try (Connection conn = ds.getConnection();
     PreparedStatement ps = conn.prepareStatement(sql)) {
    ...
}</pre>
<ul>
<li>多个资源按<b>声明的相反顺序</b>关闭：先关语句，再关连接。</li>
<li>try 块抛了异常、close 又抛了异常时，<b>主异常保留</b>，close 的异常挂在 <code>e.getSuppressed()</code> 里，不会互相覆盖。老写法里 finally 的异常会把主异常盖掉。</li>
<li>Java 9 起可以直接写已有的 effectively final 变量：<code>try (conn) { ... }</code>。</li>
</ul>
<p><b>前端类比</b>：TS 5.2 的 <code>using</code> 声明（显式资源管理提案）就是照着这个设计的，离开作用域自动调用 <code>Symbol.dispose</code>。</p>
<p><b>自定义业务异常</b>：</p>
<ul>
<li>继承 <b>RuntimeException</b>，调用链上不用到处写 throws。</li>
<li>带上<b>错误码</b>，前端靠错误码判断展示什么，不靠解析中文消息。</li>
<li>按类型细分（NotFound、Forbidden、参数错误），全局处理器按类型映射 HTTP 状态码。</li>
<li>构造器保留 <code>(String msg, Throwable cause)</code> 版本，包装底层异常时不丢根因。</li>
</ul>
<p><b>统一异常处理</b>（第 7 周会在 Spring Boot 里实现，先看写法）：</p>
<pre>@RestControllerAdvice
public class GlobalExceptionHandler {
    @ExceptionHandler(BizException.class)
    public Result&lt;Void&gt; biz(BizException e) {
        return Result.fail(e.getCode(), e.getMessage());
    }
    @ExceptionHandler(Exception.class)
    public Result&lt;Void&gt; unknown(Exception e) {
        log.error("未知异常", e);          // 完整堆栈只进日志
        return Result.fail(500, "系统繁忙"); // 不把堆栈返回给前端
    }
}</pre>
<p>今天的示例代码用一个 <code>handle()</code> 方法模拟了这个处理器。</p>
<p><b>面试这样答：</b>try-with-resources 会在 try 块结束时按声明的相反顺序自动调用资源的 close，资源要实现 AutoCloseable；如果业务代码和 close 都抛异常，主异常保留，close 的异常作为 suppressed 附加上去，不会像 finally 那样把主异常覆盖。业务异常我会继承 RuntimeException 并带错误码，按类型细分，再用 @RestControllerAdvice 统一转换成标准返回体，未知异常只返回"系统繁忙"，完整堆栈记日志。</p>`,
    code: {"file":"TwrDemo.java","verified":true,"src":"public class TwrDemo {\n    // 模拟一个用完必须关闭的资源（数据库连接、文件流、HTTP 连接）\n    static class Res implements AutoCloseable {\n        private final String name;\n        private final boolean failOnClose;\n\n        Res(String name, boolean failOnClose) {\n            this.name = name;\n            this.failOnClose = failOnClose;\n            System.out.println(\"打开 \" + name);\n        }\n\n        @Override\n        public void close() {\n            System.out.println(\"关闭 \" + name);\n            if (failOnClose) throw new IllegalStateException(name + \" 关闭失败\");\n        }\n    }\n\n    // 自定义业务异常：带错误码；继承 RuntimeException，调用链上不用到处写 throws\n    static class BizException extends RuntimeException {\n        private final int code;\n\n        BizException(int code, String msg) {\n            super(msg);\n            this.code = code;\n        }\n\n        int code() { return code; }\n    }\n\n    // 细分的子类，方便按类型处理\n    static class NotFoundException extends BizException {\n        NotFoundException(String what) { super(404, what + \" 不存在\"); }\n    }\n\n    // 模拟 Service：查会话\n    static String findSession(long userId, long sessionId) {\n        if (sessionId == 404) throw new NotFoundException(\"会话 \" + sessionId);\n        if (userId != 1) throw new BizException(403, \"无权访问\");\n        return \"会话#\" + sessionId;\n    }\n\n    // 模拟全局异常处理器：把异常翻译成统一返回体，未知异常不暴露细节\n    static String handle(Runnable r) {\n        try {\n            r.run();\n            return \"{code:0, msg:'ok'}\";\n        } catch (BizException e) {\n            return \"{code:\" + e.code() + \", msg:'\" + e.getMessage() + \"'}\";\n        } catch (Exception e) {\n            return \"{code:500, msg:'系统繁忙'}\";\n        }\n    }\n\n    public static void main(String[] args) {\n        // 1. 多个资源：按声明的相反顺序自动关闭\n        try (Res conn = new Res(\"连接\", false); Res stmt = new Res(\"语句\", false)) {\n            System.out.println(\"执行 SQL\");\n        }\n\n        // 2. 业务异常 + 关闭异常同时发生：主异常保留，关闭异常挂在 suppressed 里\n        try (Res f = new Res(\"文件\", true)) {\n            throw new IllegalArgumentException(\"读取失败\");\n        } catch (Exception e) {\n            System.out.println(\"主异常: \" + e.getMessage());\n            for (Throwable s : e.getSuppressed()) System.out.println(\"被抑制: \" + s.getMessage());\n        }\n\n        // 3. 自定义异常 + 统一处理\n        System.out.println(handle(() -> findSession(1, 7)));\n        System.out.println(handle(() -> findSession(2, 7)));\n        System.out.println(handle(() -> findSession(1, 404)));\n        System.out.println(handle(() -> Integer.parseInt(\"not-a-number\")));\n    }\n}","run":"java TwrDemo.java","output":"打开 连接\n打开 语句\n执行 SQL\n关闭 语句\n关闭 连接\n打开 文件\n关闭 文件\n主异常: 读取失败\n被抑制: 文件 关闭失败\n{code:0, msg:'ok'}\n{code:403, msg:'无权访问'}\n{code:404, msg:'会话 404 不存在'}\n{code:500, msg:'系统繁忙'}"},
    quiz: [
      {"code":"// Res 就是示例里的类：第二个参数 false 表示 close 时不抛异常\ntry (Res a = new Res(\"A\", false); Res b = new Res(\"B\", false)) {}\n// close() 会打印自己的名字，输出顺序是？","opts":["A B","B A"],"ans":1,"explain":"按声明的相反顺序关闭，后打开的先关。"},
      {"code":"try 块里抛了异常 E1，close() 又抛了异常 E2，最终 catch 到的是？","opts":["E2，E1 丢失","E1，E2 在 getSuppressed() 里","两个都会被抛出"],"ans":1,"explain":"try-with-resources 保留主异常，把 close 的异常作为 suppressed 附加上去。"},
      {"code":"项目里自定义的业务异常，一般继承谁？","opts":["Exception（受检）","RuntimeException","Error"],"ans":1,"explain":"继承 RuntimeException 不用在整条调用链上写 throws，由全局异常处理器统一处理。"},
      {"code":"catch (SQLException e) {\n  throw new RuntimeException(\"保存失败\");\n}\n// 这样写有什么问题？","opts":["没问题","丢了原始异常 e，应写成 new RuntimeException(\"保存失败\", e)"],"ans":1,"explain":"不传 cause，日志里看不到是哪条 SQL、什么原因失败的。"},
    ],
    recall: [
      ["try-with-resources 的关闭顺序和异常处理？","按声明的相反顺序关闭；try 块和 close 都抛异常时保留主异常，close 的异常放进 suppressed。"],
      ["自定义业务异常怎么设计？","继承 RuntimeException，带错误码，按类型细分，保留 cause 构造器，由全局异常处理器统一转成返回体。"],
      ["全局异常处理器对未知异常怎么处理？","完整堆栈记日志，给前端只返回通用的\"系统繁忙\"和错误码，不暴露内部细节。"],
    ],
    task: `写 <code>Transfer.java</code>：定义 <code>BizException(int code, String msg)</code> 和两个子类 <code>InsufficientBalanceException</code>（错误码 4001）、<code>AccountNotFoundException</code>（4004）。实现 <code>transfer(from, to, cents)</code>，用 <code>Map&lt;String, Long&gt;</code> 存余额。再写一个实现 AutoCloseable 的 <code>TxLog</code>，在 close 时打印"日志已保存"。用 try-with-resources 包住转账，测试成功、余额不足、账户不存在三种情况。`,
    ai: "我在设计一个 Spring Boot 项目的异常体系（业务异常基类、错误码、全局异常处理器）。我先描述我的方案，请你按大厂代码规范 review：错误码怎么分段、哪些信息不能返回给前端、日志打在哪一层。只提问题和改进方向，不要直接给代码。",
  },

  31: {
    goal: "理解函数式接口和 Lambda 的关系，会用 Function / Predicate / Supplier / Consumer 和四种方法引用",
    why: "Stream、CompletableFuture、Spring 的各种回调全建立在 Lambda 上；看不懂方法引用就读不懂现代 Java 代码",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>装箱</td><td>见第 4 天：int 自动包成 Integer，有对象开销</td></tr>
<tr><td>匿名内部类</td><td>见第 16 天</td></tr>
<tr><td>AtomicInteger</td><td>见第 16 天</td></tr>
<tr><td>策略模式</td><td>见第 15 天</td></tr>
<tr><td>invokedynamic</td><td>见第 16 天</td></tr>
<tr><td>LambdaMetafactory</td><td>JDK 内部工厂类，运行时为 lambda 生成实现对象</td></tr>
</table>
<p>JS 里函数是一等公民，可以直接传来传去。Java 没有独立的函数类型，它的办法是：<b>Lambda 是"函数式接口"的一个实现</b>。</p>
<ul>
<li><b>函数式接口</b>：有且只有一个抽象方法的接口（可以有 default / static 方法）。<code>@FunctionalInterface</code> 注解让编译器帮你检查。JDK 里的 <code>Runnable</code>（只有 run）、<code>Callable</code>（只有 call）、<code>Comparator</code>（只有 compare，它声明的 equals 来自 Object，不算）都是函数式接口；<code>List</code>、<code>Map</code> 这类集合接口有几十个抽象方法，不是。</li>
<li><code>s -&gt; s.isBlank()</code> 本身没有类型，赋给哪个接口，它就是那个接口的实现。</li>
</ul>
<table>
<tr><th>接口</th><th>方法</th><th>用途</th><th>TS 类型对照</th></tr>
<tr><td><code>Function&lt;T, R&gt;</code></td><td><code>R apply(T)</code></td><td>转换</td><td><code>(t: T) =&gt; R</code></td></tr>
<tr><td><code>Predicate&lt;T&gt;</code></td><td><code>boolean test(T)</code></td><td>判断、过滤</td><td><code>(t: T) =&gt; boolean</code></td></tr>
<tr><td><code>Supplier&lt;T&gt;</code></td><td><code>T get()</code></td><td>延迟创建</td><td><code>() =&gt; T</code></td></tr>
<tr><td><code>Consumer&lt;T&gt;</code></td><td><code>void accept(T)</code></td><td>消费、副作用</td><td><code>(t: T) =&gt; void</code></td></tr>
<tr><td><code>BiFunction / UnaryOperator / BinaryOperator</code></td><td>两个参数 / 入参出参同类型</td><td>-</td><td>-</td></tr>
</table>
<p>基本类型有专门版本：<code>IntPredicate</code>、<code>IntUnaryOperator</code>、<code>ToLongFunction</code> 等，避免装箱开销。</p>
<p><b>方法引用</b>是 Lambda 的简写，四种形式：</p>
<table>
<tr><th>形式</th><th>例子</th><th>等价 Lambda</th></tr>
<tr><td>类::静态方法</td><td><code>Integer::parseInt</code></td><td><code>s -&gt; Integer.parseInt(s)</code></td></tr>
<tr><td>类::实例方法</td><td><code>String::length</code></td><td><code>s -&gt; s.length()</code>（第一个参数当调用者）</td></tr>
<tr><td>对象::实例方法</td><td><code>prefix::concat</code></td><td><code>s -&gt; prefix.concat(s)</code></td></tr>
<tr><td>构造器</td><td><code>ArrayList::new</code></td><td><code>() -&gt; new ArrayList&lt;&gt;()</code></td></tr>
</table>
<p><b>和 JS 闭包的两个关键区别</b>：</p>
<ul>
<li><b>捕获的局部变量必须是 effectively final</b>（赋值后不再改）。JS 闭包捕获的是变量本身，外面改了里面能看到；Java 捕获的是值的拷贝，为了不让人误以为能看到后续修改，干脆禁止修改。要累加就用 <code>AtomicInteger</code> 或者改用 Stream 的 sum。</li>
<li>Lambda 里的 <code>this</code> 指外层对象，和 JS 箭头函数一样；匿名内部类里的 <code>this</code> 指匿名类自己。</li>
</ul>
<p><b>组合</b>：<code>f.andThen(g)</code> 先 f 后 g，<code>f.compose(g)</code> 先 g 后 f；<code>Predicate</code> 有 <code>and / or / negate</code>；<code>Comparator.comparing(...).thenComparing(...).reversed()</code>。</p>
<p><b>底层实现</b>（加分项）：Lambda 不会像匿名内部类那样生成一个 .class 文件，而是编译成 <code>invokedynamic</code> 指令，运行时由 <code>LambdaMetafactory</code> 生成实现。</p>
<p><b>面试这样答：</b>Lambda 是函数式接口的实例，函数式接口就是只有一个抽象方法的接口，JDK 内置了 Function、Predicate、Supplier、Consumer 等。方法引用是 Lambda 的简写，有静态方法、类的实例方法、对象的实例方法、构造器四种。Lambda 捕获的局部变量必须是 effectively final，因为捕获的是值的拷贝；Lambda 里的 this 指外层对象。底层通过 invokedynamic 在运行时生成实现，不会生成匿名类文件。</p>`,
    code: {"file":"LambdaDemo.java","verified":true,"src":"import java.util.*;\nimport java.util.function.*;\n\npublic class LambdaDemo {\n    // 自定义函数式接口：有且只有一个抽象方法\n    @FunctionalInterface\n    interface Validator {\n        boolean check(String s);\n    }\n\n    record User(String name, int age) {}\n\n    public static void main(String[] args) {\n        // 1. Lambda = 函数式接口的匿名实现\n        Validator notBlank = s -> s != null && !s.isBlank();\n        System.out.println(notBlank.check(\" \") + \" \" + notBlank.check(\"bear\"));\n\n        // 2. 四大核心函数式接口\n        Function<String, Integer> len = String::length;          // 有入参，有返回\n        Predicate<Integer> isAdult = age -> age >= 18;           // 有入参，返回 boolean\n        Supplier<List<String>> newList = ArrayList::new;         // 无入参，有返回\n        Consumer<String> printer = s -> System.out.println(\"> \" + s); // 有入参，无返回\n        List<String> l = newList.get();\n        l.add(\"x\");\n        System.out.println(len.apply(\"spring\") + \" \" + isAdult.test(16));\n        printer.accept(\"consumer 收到 \" + l);\n\n        // 3. 组合：andThen 先自己后对方，compose 先对方后自己\n        Function<Integer, Integer> plus1 = x -> x + 1;\n        Function<Integer, Integer> times2 = x -> x * 2;\n        System.out.println(plus1.andThen(times2).apply(3) + \" \" + plus1.compose(times2).apply(3));\n        Predicate<Integer> teen = isAdult.negate().and(a -> a >= 13);\n        System.out.println(teen.test(15) + \" \" + teen.test(20));\n\n        // 4. 方法引用的四种形式\n        Function<String, Integer> parse = Integer::parseInt;      // 类::静态方法\n        BiFunction<String, String, Boolean> eq = String::equals;  // 类::实例方法（第一个参数当调用者）\n        String prefix = \"ID-\";\n        Function<String, String> addPrefix = prefix::concat;     // 对象::实例方法\n        BiFunction<String, Integer, User> create = User::new;    // 构造器引用\n        System.out.println(parse.apply(\"42\") + \" \" + eq.apply(\"a\", \"a\") + \" \" + addPrefix.apply(\"7\") + \" \" + create.apply(\"Bear\", 28));\n\n        // 5. Comparator 也是函数式接口：按年龄，再按名字\n        List<User> users = new ArrayList<>(List.of(new User(\"panda\", 30), new User(\"cat\", 28), new User(\"bear\", 28)));\n        users.sort(Comparator.comparingInt(User::age).thenComparing(User::name));\n        System.out.println(users);\n\n        // 6. 捕获的局部变量必须是 effectively final（赋值后不再改）\n        int base = 10;\n        // base++;  // 打开这行，下面的 Lambda 就编译失败\n        IntUnaryOperator addBase = x -> x + base;\n        System.out.println(addBase.applyAsInt(5));\n\n        // 7. 用 Map + Lambda 代替一长串 if-else（策略模式）\n        Map<String, BinaryOperator<Integer>> ops = new LinkedHashMap<>();\n        ops.put(\"+\", Integer::sum);\n        ops.put(\"*\", (a, b) -> a * b);\n        ops.put(\"max\", Math::max);\n        StringJoiner sj = new StringJoiner(\" \");\n        ops.forEach((k, op) -> sj.add(k + \"=\" + op.apply(6, 7)));\n        System.out.println(sj);\n    }\n}","run":"java LambdaDemo.java","output":"false true\n6 false\n> consumer 收到 [x]\n8 7\ntrue false\n42 true ID-7 User[name=Bear, age=28]\n[User[name=bear, age=28], User[name=cat, age=28], User[name=panda, age=30]]\n15\n+=13 *=42 max=7"},
    quiz: [
      {"code":"Function<Integer, Integer> f = x -> x + 1, g = x -> x * 10;\nSystem.out.println(f.andThen(g).apply(2));","opts":["30","21","12"],"ans":0,"explain":"andThen 先执行 f：2 + 1 = 3，再执行 g：3 × 10 = 30。compose 才是反过来。"},
      {"code":"int n = 1;\nRunnable r = () -> System.out.println(n);\nn = 2;","opts":["运行 r 打印 2","运行 r 打印 1","编译错误"],"ans":2,"explain":"n 被 Lambda 捕获，后面又被修改，不再是 effectively final，编译失败。"},
      {"code":"下面哪个不是函数式接口？","opts":["Runnable","Comparator","List"],"ans":2,"explain":"Runnable 只有 run，Comparator 只有 compare（equals 来自 Object，不算）。List 有很多抽象方法。"},
      {"code":"Supplier<T> 的抽象方法签名是？","opts":["T get()","void accept(T t)","boolean test(T t)"],"ans":0,"explain":"Supplier 无入参有返回；accept 是 Consumer，test 是 Predicate。"},
    ],
    recall: [
      ["什么是函数式接口？Lambda 和它什么关系？","只有一个抽象方法的接口；Lambda 就是这个接口的一个实现，赋给哪个接口就是哪个接口的实例。"],
      ["方法引用有哪四种？","类::静态方法、类::实例方法（第一个参数当调用者）、对象::实例方法、类::new 构造器引用。"],
      ["Lambda 为什么只能捕获 effectively final 变量？","Lambda 捕获的是局部变量值的拷贝，可能在别的线程或稍后执行，允许修改会造成\"看起来共享其实不同步\"的误解。"],
    ],
    task: `写 <code>Rules.java</code>：用 <code>Predicate&lt;String&gt;</code> 定义三条密码规则（长度 ≥ 8、包含数字、包含大写字母），用 <code>and</code> 组合成一条总规则；再用 <code>Map&lt;String, Predicate&lt;String&gt;&gt;</code>（LinkedHashMap）存"规则名 → 规则"，对 3 个测试密码逐条检查，打印没通过的规则名。至少用一次方法引用。`,
    ai: "我是前端，熟悉 JS 的箭头函数和闭包。请你用对比的方式考我 Java Lambda：每次给一段 JS 代码，让我改写成等价的 Java（需要选对函数式接口、处理 effectively final 限制），我写完你点评，指出类型选择和写法上的问题，不要先给答案。一共 3 题。",
  },

  32: {
    goal: "会用 Stream 的 filter / map / sorted / flatMap / collect 写数据处理，理解惰性求值和短路",
    why: "后端代码里列表转换、过滤、汇总几乎都用 Stream 写；\"Stream 的执行顺序和惰性求值\"是面试常见追问",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>装箱</td><td>见第 4 天</td></tr>
<tr><td>有状态操作</td><td>要看完所有元素才能输出的操作，如 sorted、distinct</td></tr>
<tr><td>summaryStatistics</td><td>一次算出 count / sum / min / max / average</td></tr>
<tr><td>ForkJoinPool</td><td>JDK 的公共线程池，并行流默认用它，整个 JVM 共享一个</td></tr>
</table>
<p>Stream 就是 Java 版的数组链式调用 <code>arr.filter().map()</code>，但执行方式完全不同。</p>
<pre>orders.stream()                         // 1. 数据源
      .filter(o -&gt; o.cents() &gt;= 5000)   // 2. 中间操作（惰性，返回新 Stream）
      .map(Order::user)
      .toList();                        // 3. 终止操作（触发执行，返回结果）</pre>
<table>
<tr><th></th><th>JS 数组链</th><th>Java Stream</th></tr>
<tr><td>执行时机</td><td>每一步立刻执行</td><td><b>惰性</b>：没有终止操作，什么都不执行</td></tr>
<tr><td>执行方式</td><td>横向：filter 全部跑完生成新数组，再 map 全部</td><td><b>纵向</b>：每个元素走完整条流水线，再处理下一个</td></tr>
<tr><td>中间数组</td><td>每步都生成一个</td><td>不生成</td></tr>
<tr><td>短路</td><td>只有 find / some 等少数方法</td><td>limit、findFirst、anyMatch 拿到结果就停</td></tr>
<tr><td>复用</td><td>数组可以反复用</td><td><b>只能消费一次</b>，再用抛 IllegalStateException</td></tr>
</table>
<p><b>常用操作</b>：</p>
<ul>
<li>中间操作：<code>filter</code>、<code>map</code>、<code>flatMap</code>（一对多后拍平）、<code>distinct</code>、<code>sorted</code>、<code>limit / skip</code>、<code>peek</code>（调试用）。</li>
<li>终止操作：<code>toList()</code>、<code>collect(...)</code>、<code>count</code>、<code>anyMatch / allMatch / noneMatch</code>、<code>findFirst</code>、<code>min / max</code>、<code>reduce</code>、<code>forEach</code>。</li>
<li>数值流：<code>mapToInt / mapToLong</code> 之后能直接 <code>sum()</code>、<code>average()</code>、<code>summaryStatistics()</code>，避免装箱。</li>
<li><code>sorted</code>、<code>distinct</code> 是<b>有状态</b>操作，要看到所有元素才能输出，不能短路。</li>
</ul>
<p><b>几个坑</b>：</p>
<ul>
<li><code>Stream.toList()</code>（Java 16+）返回<b>不可变</b>列表；<code>Collectors.toList()</code> 目前返回 ArrayList，但规范不保证可变。要改就 <code>new ArrayList&lt;&gt;(...)</code>。</li>
<li>不要在 <code>map / filter</code> 里修改外部状态，结果难以预测，并行时还会出错。</li>
<li><code>parallelStream()</code> 用的是公共 ForkJoinPool，Web 服务里处理 IO 任务会把公共线程池占满，数据量小时还更慢。默认别用。</li>
<li><code>peek</code> 只用于调试。<code>count()</code> 在能直接算出数量时会跳过 peek / map：比如 <code>list.stream().peek(...).count()</code>，中间没有 filter 这类会改变个数的操作，Java 9+ 直接返回 list 的大小，peek 一次都不执行；加了 filter 才会逐个走流水线。所以不要依赖它们的副作用。</li>
</ul>
<p><b>面试这样答：</b>Stream 由数据源、中间操作和终止操作组成。中间操作是惰性的，只有调用终止操作才执行，而且是每个元素依次走完整条流水线，不像 JS 数组链那样每步生成中间数组；limit、findFirst、anyMatch 这类短路操作拿到结果就停。Stream 只能消费一次。我日常用 filter、map、flatMap、sorted 加 toList 或 collect，数值汇总用 mapToLong 避免装箱，不在 Lambda 里改外部状态，并行流在 Web 服务里一般不用。</p>`,
    code: {"file":"StreamDemo.java","verified":true,"src":"import java.util.*;\nimport java.util.stream.*;\n\npublic class StreamDemo {\n    record Order(String user, String city, long cents, List<String> items) {}\n\n    public static void main(String[] args) {\n        List<Order> orders = List.of(\n                new Order(\"bear\", \"深圳\", 12900, List.of(\"键盘\", \"鼠标\")),\n                new Order(\"panda\", \"北京\", 5900, List.of(\"鼠标\")),\n                new Order(\"cat\", \"深圳\", 39900, List.of(\"显示器\", \"键盘\")),\n                new Order(\"dog\", \"上海\", 800, List.of(\"贴纸\")));\n\n        // 1. filter + sorted + map + toList：金额 >= 50 元的用户，按金额从高到低\n        List<String> big = orders.stream()\n                .filter(o -> o.cents() >= 5000)\n                .sorted(Comparator.comparingLong(Order::cents).reversed())\n                .map(Order::user)\n                .toList();\n        System.out.println(big);\n\n        // 2. mapToLong：数值流，直接 sum / average / max\n        LongSummaryStatistics st = orders.stream().mapToLong(Order::cents).summaryStatistics();\n        System.out.println(\"总额 \" + st.getSum() + \" 分，平均 \" + st.getAverage() + \"，最大 \" + st.getMax());\n\n        // 3. flatMap：把每个订单的商品列表\"拍平\"成一条流，再去重排序\n        List<String> items = orders.stream().flatMap(o -> o.items().stream()).distinct().sorted().toList();\n        System.out.println(items);\n\n        // 4. Collectors.joining：拼字符串\n        System.out.println(orders.stream().map(Order::city).distinct().collect(Collectors.joining(\"、\", \"城市：\", \"\")));\n\n        // 5. 匹配：anyMatch / allMatch / noneMatch\n        System.out.println(orders.stream().anyMatch(o -> o.cents() > 30000) + \" \" + orders.stream().allMatch(o -> o.cents() > 1000));\n\n        // 6. 惰性求值：没有终止操作，中间操作一行都不执行\n        Stream<Integer> s = Stream.of(1, 2, 3).map(x -> {\n            System.out.println(\"map \" + x);\n            return x * 10;\n        });\n        System.out.println(\"还没执行\");\n        System.out.println(s.toList());\n\n        // 7. 流只能消费一次\n        try {\n            s.toList();\n        } catch (IllegalStateException e) {\n            System.out.println(\"第二次使用: \" + e.getMessage());\n        }\n\n        // 8. 短路 + 逐个处理：每个元素走完整条流水线，找到第一个偶数就停\n        List<Integer> firstEven = Stream.of(1, 3, 4, 5, 6)\n                .peek(x -> System.out.println(\"处理 \" + x))\n                .filter(x -> x % 2 == 0)\n                .limit(1)\n                .toList();\n        System.out.println(firstEven);\n\n        // 9. Stream.toList() 返回不可变列表；要可变用 Collectors.toList() 或 new ArrayList<>(...)\n        try {\n            big.add(\"x\");\n        } catch (UnsupportedOperationException e) {\n            System.out.println(\"toList() 结果不可修改\");\n        }\n    }\n}","run":"java StreamDemo.java","output":"[cat, bear, panda]\n总额 59500 分，平均 14875.0，最大 39900\n[显示器, 贴纸, 键盘, 鼠标]\n城市：深圳、北京、上海\ntrue false\n还没执行\nmap 1\nmap 2\nmap 3\n[10, 20, 30]\n第二次使用: stream has already been operated upon or closed\n处理 1\n处理 3\n处理 4\n[4]\ntoList() 结果不可修改"},
    quiz: [
      {"code":"Stream.of(1, 2, 3).filter(x -> {\n  System.out.print(x);\n  return x > 1;\n});\n// 后面没有任何终止操作","opts":["打印 123","什么都不打印","打印 23"],"ans":1,"explain":"中间操作是惰性的，没有终止操作就不会执行。"},
      {"code":"List<Integer> r = Stream.of(3, 1, 2).sorted().map(x -> x * 2).toList();\nSystem.out.println(r);","opts":["[6, 2, 4]","[2, 4, 6]","[1, 2, 3]"],"ans":1,"explain":"先排序成 1 2 3，再各乘 2。"},
      {"code":"List<String> l = Stream.of(\"a\").toList();\nl.add(\"b\");","opts":["[a, b]","UnsupportedOperationException"],"ans":1,"explain":"Stream.toList() 返回不可变列表。"},
      {"code":"Stream.of(1, 2, 3, 4)\n  .peek(x -> System.out.print(x))\n  .anyMatch(x -> x == 2);","opts":["1234","12","2"],"ans":1,"explain":"纵向执行 + 短路：1 不匹配，2 匹配后立刻停止，3 和 4 不会进入流水线。"},
    ],
    recall: [
      ["Stream 的惰性求值是什么意思？","中间操作只是记录，直到调用终止操作才真正执行；执行时每个元素依次走完整条流水线。"],
      ["Stream 和 JS 数组链式调用的区别？","JS 每一步立刻执行并生成新数组；Stream 惰性、纵向逐个处理、不生成中间集合、支持短路，且只能消费一次。"],
      ["Stream.toList() 和 Collectors.toList() 的区别？","Stream.toList() 返回不可变列表；Collectors.toList() 目前返回 ArrayList，但规范不保证可变性。"],
    ],
    task: `写 <code>Report.java</code>：定义 <code>record Employee(String name, String dept, int salary, List&lt;String&gt; skills)</code>，造 6 条数据。用 Stream 完成：① 工资 ≥ 15000 的人名，按工资降序 ② 全公司工资总和和平均值 ③ 所有人的技能去重后按字母排序 ④ 是否有人会 "Java"。每一问都只用一条 Stream 链。`,
    ai: "我刚学了 Java Stream API（filter / map / flatMap / sorted / collect）。请给我一段用 for 循环写的、20 行左右的数据处理代码（比如订单统计），让我改写成 Stream。我写完后你点评可读性和性能问题（比如重复遍历、装箱），不要直接给改写答案。",
  },

  33: {
    goal: "会用 groupingBy / partitioningBy / toMap 做分组统计，会用 Optional 安全地处理\"可能没有值\"",
    why: "报表、看板、按维度汇总都是 groupingBy；Optional 用得对能消灭一大类 NPE，用错了反而更乱",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>下游收集器</td><td>分组后对每组再做的汇总，如 counting()，类似 SQL 里的 COUNT(*)</td></tr>
<tr><td>Map 工厂</td><td>TreeMap::new 这类构造器引用，指定结果用哪种 Map</td></tr>
<tr><td>toCollection</td><td>收集到指定集合，如 toCollection(TreeSet::new)</td></tr>
<tr><td>TreeSet</td><td>按元素排序的 Set；见第 25 天</td></tr>
<tr><td>import static</td><td>见第 11 天：导入后直接写 counting()，不用写 Collectors.counting()</td></tr>
</table>
<p><b>groupingBy：SQL 的 GROUP BY 搬进 Java</b></p>
<pre>// SELECT city, COUNT(*) FROM orders GROUP BY city
groupingBy(Order::city, TreeMap::new, counting())
//         分组依据      结果用什么 Map   每组怎么汇总（下游收集器）</pre>
<ul>
<li>只传第一个参数时，结果是 <code>HashMap&lt;K, List&lt;T&gt;&gt;</code>，<b>顺序不确定</b>。要有序就传 <code>TreeMap::new</code> 或 <code>LinkedHashMap::new</code>。</li>
<li>常用下游收集器：<code>counting()</code>、<code>summingLong(...)</code>、<code>averagingInt(...)</code>、<code>mapping(f, toList())</code>（每组只取某个字段）、<code>maxBy(...)</code>、<code>toSet()</code>。</li>
<li><code>partitioningBy(条件)</code>：只分 true / false 两组，结果里两个 key 一定都在；它用一个专门的两键 Map，打印时<b>固定 false 在前</b>：<code>{false=[1, 2], true=[3, 4]}</code>。</li>
<li><code>toMap(k, v)</code>：<b>重复 key 直接抛 IllegalStateException</b>（消息原文：<code>Duplicate key a (attempted merging values 1 and 1)</code>），要传第三个参数合并函数，如 <code>Long::sum</code>；value 为 null 时抛 NPE。</li>
</ul>
<p><b>拼字符串用 joining</b>：<code>joining()</code> 直接连在一起（"ba"）；<code>joining("-")</code> 用分隔符连接（"b-a"），等于 JS 的 <code>arr.join("-")</code>；<code>joining(",", "[", "]")</code> 再加前后缀（"[b,a]"）。</p>
<p><b>前端类比</b>：ES2024 的 <code>Object.groupBy(arr, fn)</code>、lodash 的 <code>groupBy / countBy / keyBy</code>。</p>
<p><b>Optional：一个可能为空的盒子</b></p>
<table>
<tr><th>操作</th><th>作用</th><th>JS 对照</th></tr>
<tr><td><code>Optional.ofNullable(x)</code></td><td>x 可能是 null 时用；<code>Optional.of(null)</code> 直接 NPE</td><td>-</td></tr>
<tr><td><code>map(User::email)</code></td><td>有值就转换，null 结果自动变空</td><td><code>user?.email</code></td></tr>
<tr><td><code>orElse(默认值)</code></td><td>为空时给默认值，<b>参数总会先求值</b></td><td><code>?? 默认值</code></td></tr>
<tr><td><code>orElseGet(() -&gt; ...)</code></td><td>为空时才调用，适合默认值计算代价大（查库）</td><td>-</td></tr>
<tr><td><code>orElseThrow(() -&gt; ...)</code></td><td>必须有值，没有就抛业务异常</td><td>-</td></tr>
<tr><td><code>ifPresent / ifPresentOrElse</code></td><td>有值时执行</td><td><code>if (x != null)</code></td></tr>
</table>
<p><b>Optional 的使用规范</b>：</p>
<ul>
<li>只用作<b>方法返回值</b>，表示"可能查不到"，比如 Spring Data 的 <code>findById</code>。</li>
<li>不要用作字段、方法参数、集合元素；集合为空就返回空集合，不要返回 <code>Optional&lt;List&gt;</code>。</li>
<li>不要 <code>if (opt.isPresent()) opt.get()</code>，这和判 null 没区别；直接 <code>get()</code> 更不行。</li>
</ul>
<p><b>面试这样答：</b>分组统计我用 Collectors.groupingBy，第一个参数是分组依据，可以传 Map 工厂控制顺序，再传 counting、summingLong、mapping 这类下游收集器做每组的汇总；二分用 partitioningBy；toMap 遇到重复 key 会抛 IllegalStateException，要给合并函数。Optional 用来表达返回值可能为空，配合 map 链式取值、orElseGet 惰性给默认值、orElseThrow 抛业务异常；注意 orElse 的参数总会被求值，Optional 不用作字段和参数。</p>`,
    code: {"file":"GroupDemo.java","verified":true,"src":"import java.util.*;\nimport static java.util.stream.Collectors.*;\n\npublic class GroupDemo {\n    record Order(String user, String city, long amount) {}\n    record User(String name, String email) {}\n\n    // 模拟查库：查不到返回 Optional.empty()，而不是 null\n    static Optional<User> findUser(String name) {\n        if (\"bear\".equals(name)) return Optional.of(new User(\"bear\", \"bear@x.com\"));\n        if (\"ghost\".equals(name)) return Optional.of(new User(\"ghost\", null));\n        return Optional.empty();\n    }\n\n    static String queryDb() {\n        System.out.println(\"  （查了一次库）\");\n        return \"db\";\n    }\n\n    public static void main(String[] args) {\n        List<Order> orders = List.of(new Order(\"bear\", \"深圳\", 129), new Order(\"panda\", \"北京\", 59),\n                new Order(\"cat\", \"深圳\", 399), new Order(\"bear\", \"深圳\", 20), new Order(\"dog\", \"上海\", 8));\n\n        // 1. 分组计数；传 TreeMap::new 让结果按 key 有序（默认是 HashMap，顺序不确定）\n        Map<String, Long> cnt = orders.stream().collect(groupingBy(Order::city, TreeMap::new, counting()));\n        System.out.println(cnt);\n        // 2. 分组求和\n        Map<String, Long> sum = orders.stream().collect(groupingBy(Order::city, TreeMap::new, summingLong(Order::amount)));\n        System.out.println(sum);\n        // 3. 分组后只要用户名，并去重排序（下游收集器 mapping）\n        Map<String, Set<String>> users = orders.stream()\n                .collect(groupingBy(Order::city, TreeMap::new, mapping(Order::user, toCollection(TreeSet::new))));\n        System.out.println(users);\n        // 4. partitioningBy：按条件一分为二，false 组和 true 组\n        Map<Boolean, List<Long>> parts = orders.stream().collect(partitioningBy(o -> o.amount() >= 100, mapping(Order::amount, toList())));\n        System.out.println(parts);\n\n        // 5. toMap 遇到重复 key 直接抛异常，要传合并函数\n        try {\n            orders.stream().collect(toMap(Order::user, Order::amount));\n        } catch (IllegalStateException e) {\n            System.out.println(\"toMap 报错: \" + e.getMessage().split(\" \\\\(\")[0]);\n        }\n        Map<String, Long> byUser = orders.stream().collect(toMap(Order::user, Order::amount, Long::sum, TreeMap::new));\n        System.out.println(byUser);\n\n        // 6. max 返回 Optional：集合可能为空\n        orders.stream().max(Comparator.comparingLong(Order::amount))\n                .ifPresent(o -> System.out.println(\"最大单 \" + o.user() + \" \" + o.amount()));\n\n        // 7. Optional 链式取值：代替一层层判 null\n        for (String n : List.of(\"bear\", \"ghost\", \"nobody\")) {\n            String email = findUser(n).map(User::email).map(String::toUpperCase).orElse(\"无邮箱\");\n            System.out.println(n + \" -> \" + email);\n        }\n\n        // 8. orElse 的参数一定会先算出来；orElseGet 只在为空时才调用\n        System.out.println(\"orElse: \" + Optional.of(\"cache\").orElse(queryDb()));\n        System.out.println(\"orElseGet: \" + Optional.of(\"cache\").orElseGet(GroupDemo::queryDb));\n\n        // 9. 必须有值的场景用 orElseThrow，抛出明确的业务异常\n        try {\n            findUser(\"nobody\").orElseThrow(() -> new NoSuchElementException(\"用户 nobody 不存在\"));\n        } catch (NoSuchElementException e) {\n            System.out.println(e.getMessage());\n        }\n    }\n}","run":"java GroupDemo.java","output":"{上海=1, 北京=1, 深圳=3}\n{上海=8, 北京=59, 深圳=548}\n{上海=[dog], 北京=[panda], 深圳=[bear, cat]}\n{false=[59, 20, 8], true=[129, 399]}\ntoMap 报错: Duplicate key bear\n{bear=149, cat=399, dog=8, panda=59}\n最大单 cat 399\nbear -> BEAR@X.COM\nghost -> 无邮箱\nnobody -> 无邮箱\n  （查了一次库）\norElse: cache\norElseGet: cache\n用户 nobody 不存在"},
    quiz: [
      {"code":"Map<Boolean, List<Integer>> m = Stream.of(1, 2, 3, 4)\n  .collect(Collectors.partitioningBy(x -> x > 2));\nSystem.out.println(m);","opts":["{false=[1, 2], true=[3, 4]}","{true=[3, 4], false=[1, 2]}","[[1, 2], [3, 4]]"],"ans":0,"explain":"partitioningBy 返回的 Map 固定先 false 后 true，两个 key 一定都在。"},
      {"code":"Stream.of(\"a\", \"b\", \"a\")\n  .collect(Collectors.toMap(s -> s, s -> 1));","opts":["{a=1, b=1}","IllegalStateException: Duplicate key a","{a=2, b=1}"],"ans":1,"explain":"toMap 默认不允许重复 key。要累加写 toMap(s -> s, s -> 1, Integer::sum)。"},
      {"code":"Object r = Optional.ofNullable(null)\n  .map(Object::toString)\n  .orElse(\"空\");\nSystem.out.println(r);","opts":["null","空","NullPointerException"],"ans":1,"explain":"ofNullable(null) 得到空 Optional，map 不执行，orElse 返回默认值。"},
      {"code":"String v = Optional.of(\"A\").orElse(load());\n// load() 会被调用吗？","opts":["不会，有值就不调用","会，orElse 的参数总是先求值"],"ans":1,"explain":"orElse 是普通方法调用，参数在调用前就算好了。只在为空时才执行要用 orElseGet(() -> load())。"},
    ],
    recall: [
      ["groupingBy 的三个参数分别是什么？","分组依据（classifier）、结果 Map 的工厂（如 TreeMap::new）、每组的下游收集器（counting、summingLong、mapping 等）。"],
      ["toMap 有什么坑？","重复 key 抛 IllegalStateException，要传合并函数；value 为 null 时抛 NPE；默认 HashMap 无序。"],
      ["orElse 和 orElseGet 的区别？","orElse 的参数总会先求值；orElseGet 传 Supplier，只有为空时才调用，默认值代价大时用它。"],
    ],
    task: `写 <code>Dashboard.java</code>：用 <code>record Msg(String user, String model, int tokens)</code> 造 8 条 AI 对话记录。用一条条 Stream 输出：① 每个模型的调用次数（按模型名排序）② 每个用户消耗的 token 总数 ③ token ≥ 1000 和 &lt; 1000 的记录分两组 ④ 写一个 <code>Optional&lt;Msg&gt; maxOf(String user)</code> 返回该用户 token 最多的一条，查不到时打印"无记录"。`,
    ai: "我刚学完 Collectors.groupingBy 和 Optional。请给我 3 个\"把 SQL 翻译成 Stream\"的练习（GROUP BY + COUNT、GROUP BY + SUM、带 HAVING 条件），一次一个，我写完你检查正确性和结果顺序是否确定，再出下一题。不要直接给答案。",
  },

  34: {
    goal: "项目日 M5：支持上传 PDF / Markdown / 网页链接，解析成纯文本并按语义边界切片，每片带元数据",
    why: "切片质量直接决定 RAG 检索效果，是 AI 应用面试必问的工程细节；文件上传和抓取网页也是常见的安全风险点",
    theory: `
<table class="terms"><tr><th>名词</th><th>一句话人话解释</th></tr>
<tr><td>MIME</td><td>文件类型标识，如 application/pdf，浏览器上传时放在请求里</td></tr>
<tr><td>正则后行断言 (?&lt;=...)</td><td>只匹配"前面紧跟某内容"的位置、不吞掉它；示例用它在句号后切分</td></tr>
<tr><td>DNS / 保留地址段</td><td>DNS 把域名解析成 IP；127.0.0.1、10.x、192.168.x 等是内网或保留地址</td></tr>
<tr><td>云元数据地址</td><td>云服务器内部的 169.254.169.254，能查到机器凭证，SSRF 最爱打它</td></tr>
<tr><td>XSS / CSRF</td><td>见第 27 天；两者都是攻击用户浏览器，不是让服务端去请求内网</td></tr>
<tr><td>pdf-parse / Readability</td><td>Node 的 PDF 文本提取库 / Mozilla 的网页正文提取库</td></tr>
<tr><td>jsonb</td><td>PostgreSQL 的二进制 JSON 列类型，能存对象并按字段查询</td></tr>
<tr><td>Embedding</td><td>把文本变成一串数字向量，意思相近的文本向量也相近；第 15 周细讲</td></tr>
</table>
<p>今天是<b>项目日（3 小时）</b>，继续用 Node + TypeScript。目标对应里程碑 M5：<b>文档上传与切片</b>。示例代码是切片核心逻辑的零依赖版本，Node 24 直接运行。</p>
<p><b>第 1 步：上传接口（30 分钟）</b>Next.js Route Handler 里用 <code>await req.formData()</code> 取文件。关键点：限制大小（如 10 MB）和类型（扩展名 + MIME 都查）；文件名用服务端生成的 id，不信任用户传的文件名。新建 <code>documents</code> 表：id、userId、name、sourceType、status、createdAt。</p>
<p><b>第 2 步：三种来源的解析（40 分钟）</b></p>
<ul>
<li>Markdown：直接读文本，保留 <code>#</code> 标题，后面按标题分节。</li>
<li>PDF：用 <code>pdf-parse</code> 或 <code>pdfjs-dist</code> <b>按页</b>提取文本，记住页码，引用来源时要用。扫描件提取不到文字，标记为失败并提示。</li>
<li>网页链接：服务端 fetch 后去掉 script / style / 导航栏，正文提取可以用 <code>@mozilla/readability</code>。<b>坑：SSRF</b>，用户可以提交 <code>http://127.0.0.1</code> 或云服务器的元数据地址来探测内网。只允许 http / https，解析 DNS 后拒绝内网和保留地址段，设置超时和最大响应体积。</li>
</ul>
<p><b>第 3 步：清洗（15 分钟）</b>合并多余空白，去掉 PDF 每页重复的页眉页脚和页码行，统一全角半角标点。</p>
<p><b>第 4 步：切片（40 分钟，今天的重点）</b></p>
<pre>1. 按标题拆成"节"：同一片不跨章节，标题作为元数据
2. 节内按段落累加，超过上限（300～800 字）就切一刀
3. 单个段落超长：按句号、问号再拆
4. 新片开头带上一片末尾 10%～15% 的内容（重叠）</pre>
<p>为什么要重叠：一句完整的意思可能正好落在切点上，重叠能保证检索到任意一片时上下文还在。示例里按字符取重叠，会出现半个词（输出里的 "4 时转红黑树"），项目里改成<b>按整句重叠</b>效果更好。</p>
<p><b>第 5 步：元数据（15 分钟）</b>每片至少带：<code>docId</code>、<code>userId</code>、<code>source</code>（文件名或 URL）、<code>page</code>、<code>title</code>、<code>index</code>。M7 回答时要显示引用来源，第 24 周做知识库权限过滤，都靠这些字段。</p>
<p><b>第 6 步：落库与状态（20 分钟）</b><code>chunks</code> 表：docId、idx、text、meta（jsonb）。文档状态：<code>pending → parsing → done / failed</code>，失败时把错误原因存下来，前端能看到。大文件先同步处理，第 21 周会改成线程池异步。</p>
<p><b>第 7 步：验收（20 分钟）</b>三种来源各传一个，写个脚本打印每个文档的片数、平均长度、最长和最短，抽查 5 片看有没有切断句子、混进导航栏文字。</p>
<p>面试时可以这样讲：切片太大检索不准，太小丢上下文，我按标题和段落这些语义边界切，每片 300～800 字，再加 10%～15% 的重叠；每片带来源、页码、标题等元数据，用于引用溯源和权限过滤。</p>`,
    code: {"file":"chunk.ts","verified":true,"src":"// M5 文档切片核心逻辑（零依赖）：网页 / Markdown → 纯文本 → 按标题分节 → 按段落切片 + 重叠 → 带元数据\ntype Chunk = { id: string; source: string; title: string; text: string }\n\n// 1. 网页转文本：先删 script / style，块级标签换成空行，再去掉其余标签\nfunction htmlToText(html: string): string {\n  return html\n    .replace(/<(script|style)[\\s\\S]*?<\\/\\1>/gi, '')\n    .replace(/<h[1-3][^>]*>/gi, '\\n\\n# ')\n    .replace(/<\\/(p|h[1-6]|li|div)>/gi, '\\n\\n')\n    .replace(/<[^>]+>/g, '')\n    .replace(/&nbsp;/g, ' ')\n    .replace(/[ \\t]+/g, ' ')\n    .trim()\n}\n\n// 2. 按 Markdown 标题拆成\"节\"，每节记住自己的标题（切片元数据要用）\nfunction splitSections(md: string): { title: string; body: string }[] {\n  const out: { title: string; body: string }[] = []\n  let cur = { title: '（无标题）', body: '' }\n  for (const line of md.split('\\n')) {\n    const m = /^#{1,3}\\s+(.*)/.exec(line.trim())\n    if (m) {\n      if (cur.body.trim()) out.push(cur)\n      cur = { title: m[1].trim(), body: '' }\n    } else cur.body += line + '\\n'\n  }\n  if (cur.body.trim()) out.push(cur)\n  return out\n}\n\n// 3. 节内按段落累加，放不下就切一刀；新片开头带上一片末尾 overlap 个字，避免语义被切断\nfunction chunkText(body: string, max: number, overlap: number): string[] {\n  const units = body.split(/\\n\\s*\\n/).map(p => p.trim()).filter(Boolean)\n    .flatMap(p => (p.length > max ? p.split(/(?<=[。！？])/) : [p])) // 超长段落按句子再拆\n  const chunks: string[] = []\n  let buf = ''\n  let fresh = false // buf 里有没有\"新内容\"（不只是重叠部分）\n  for (const u of units) {\n    if (fresh && buf.length + u.length > max) {\n      chunks.push(buf)\n      buf = buf.slice(-overlap)\n      fresh = false\n    }\n    buf += u\n    fresh = true\n  }\n  if (fresh) chunks.push(buf)\n  return chunks\n}\n\nfunction ingest(source: string, md: string, max = 40, overlap = 8): Chunk[] {\n  return splitSections(md).flatMap(sec =>\n    chunkText(sec.body, max, overlap).map(text => ({ id: '', source, title: sec.title, text })))\n    .map((c, i) => ({ ...c, id: `${source}#${i}` }))\n}\n\n// ---- 演示：为了看得清，max 设成 40 字；项目里用 300～800 字、重叠 10%～15% ----\nconst md = `# 集合框架\nArrayList 底层是数组，按下标访问很快。\n\n扩容时容量变为 1.5 倍，需要复制数组。\n\n## HashMap\nHashMap 用数组加链表加红黑树。链表长度到 8 且容量到 64 时转红黑树。负载因子默认 0.75，超过阈值就扩容。`\n\nconst html = `<html><style>p{color:red}</style><body><h2>异常</h2><p>受检异常必须处理。</p>\n<script>alert(1)</script><p>运行时异常&nbsp;不强制处理。</p></body></html>`\n\nconst chunks = [...ingest('java.md', md), ...ingest('error.html', htmlToText(html))]\nfor (const c of chunks) console.log(`[${c.id}] 《${c.title}》 ${c.text.length} 字：${c.text}`)\nconsole.log('共', chunks.length, '片，最长', Math.max(...chunks.map(c => c.text.length)), '字')\nconsole.log('网页里的脚本被去掉:', !chunks.some(c => c.text.includes('alert')))","run":"# Node 23.6+ 可以直接运行 .ts\nnode chunk.ts","output":"[java.md#0] 《集合框架》 24 字：ArrayList 底层是数组，按下标访问很快。\n[java.md#1] 《集合框架》 29 字：按下标访问很快。扩容时容量变为 1.5 倍，需要复制数组。\n[java.md#2] 《HashMap》 19 字：HashMap 用数组加链表加红黑树。\n[java.md#3] 《HashMap》 30 字：加链表加红黑树。链表长度到 8 且容量到 64 时转红黑树。\n[java.md#4] 《HashMap》 28 字：4 时转红黑树。负载因子默认 0.75，超过阈值就扩容。\n[error.html#0] 《异常》 21 字：受检异常必须处理。运行时异常 不强制处理。\n共 6 片，最长 30 字\n网页里的脚本被去掉: true"},
    quiz: [
      {"code":"切片时加 10%～15% 的重叠，主要是为了什么？","opts":["节省 Token","防止一句完整的意思被切到两片里，检索时丢上下文","让片数更少"],"ans":1,"explain":"重叠会增加一点存储和 Token，但保证切点附近的内容在相邻两片里都完整。"},
      {"code":"用户提交一个网页链接，让服务端去抓取内容，最需要防的安全风险是？","opts":["XSS","SSRF：服务端被利用去访问内网地址","CSRF"],"ans":1,"explain":"服务端发起请求时，攻击者可以填内网 IP 或云厂商的元数据地址。要校验协议、解析后的 IP 段，并限制超时和体积。"},
      {"code":"为什么每个切片都要带 source、页码、标题等元数据？","opts":["让数据库更好看","回答时能引用来源，检索时能按文档或权限过滤","Embedding 接口要求必须传"],"ans":1,"explain":"RAG 的引用溯源和权限过滤都依赖元数据，Embedding 本身只需要文本。"},
    ],
    recall: [
      ["RAG 文档怎么切片？","先按标题分节，节内按段落累加到 300～800 字切一刀，超长段落按句子拆，相邻片保留 10%～15% 重叠，每片带来源、页码、标题等元数据。"],
      ["抓取用户提交的网页链接有什么风险？怎么防？","SSRF。只允许 http / https，解析 DNS 后拒绝内网和保留地址，限制超时、重定向次数和响应体积。"],
    ],
    task: `按上面 7 步完成 M5（约 3 小时），交付：① 上传接口支持 PDF、Markdown、网页链接三种来源，有大小和类型限制 ② 切片结果入库，每片带 docId、source、page、title、index ③ 一个统计脚本，打印每个文档的片数和长度分布 ④ README 写一段"切片策略"，说明你选的大小和重叠比例及理由。完成后到"项目"页填仓库链接、勾验收标准。`,
    ai: "我在做 RAG 项目的文档切片模块。下面是我的切片函数和一份样例文档的切片结果（粘贴）。请你从检索效果的角度评审：切片大小是否合理、有没有切断语义、元数据够不够用、网页抓取有没有 SSRF 风险。只指出问题并提问引导我思考，不要直接给改好的代码。",
  },

  35: {
    goal: "闭卷复盘第 5 周：能脱稿讲清异常体系、try-with-resources、Lambda、Stream 和 Optional",
    why: "这一周的内容会贯穿后面所有 Spring 代码；Stream 和异常处理也是代码题和八股题的常客",
    theory: `
<p>今天是<b>复盘日（约 2 小时）</b>，先测再看，<b>不要先翻笔记</b>：</p>
<ol>
<li><b>15 分钟</b>：白纸闭卷，画出异常继承树，写出四大函数式接口的签名，再写出一条"按城市统计订单金额"的 Stream。</li>
<li><b>20 分钟</b>：做下面的周测，再到"复习"页把本周卡片过一遍。</li>
<li><b>20 分钟</b>：对照第 29～33 天，找出漏掉的和错的。</li>
<li><b>45 分钟</b>：到"面试"页选 <b>Java 后端八股</b>，主题说明写"异常、Lambda 与 Stream"，最后加一道现场写 Stream 的代码题。</li>
<li><b>20 分钟</b>：把错的记进错题本，写周复盘。</li>
</ol>
<p><b>本周知识地图</b></p>
<table>
<tr><th>天</th><th>主题</th><th>必须能讲出来的点</th></tr>
<tr><td>29</td><td>异常体系</td><td>Error / 受检 / 非受检、catch 顺序、finally 执行时机、finally 里不要 return、异常链 cause</td></tr>
<tr><td>30</td><td>try-with-resources</td><td>AutoCloseable、反序关闭、suppressed 异常、业务异常带错误码、全局异常处理</td></tr>
<tr><td>31</td><td>Lambda</td><td>函数式接口、四大接口、四种方法引用、effectively final、this 指向、invokedynamic</td></tr>
<tr><td>32</td><td>Stream（上）</td><td>惰性求值、纵向执行、短路、只能用一次、toList 不可变、慎用并行流</td></tr>
<tr><td>33</td><td>Stream（下）</td><td>groupingBy 三参数、partitioningBy、toMap 重复 key、joining 拼字符串、Optional 的正确用法</td></tr>
</table>
<p><b>本周高频连环问</b>：受检和非受检异常的区别 → 项目里业务异常怎么设计 → 全局异常怎么处理 → try-with-resources 和 finally 的区别 → Lambda 和匿名内部类的区别 → Stream 为什么是惰性的 → 怎么做分组统计 → Optional 怎么用、哪些地方不该用。</p>`,
    quiz: [
      {"code":"static int f() {\n  int x = 1;\n  try { return x; }\n  finally { x = 9; }\n}\nSystem.out.println(f());","opts":["1","9"],"ans":0,"explain":"return 时返回值 1 已经存起来了，finally 里改 x 不影响返回值。"},
      {"code":"try (A a = new A(); B b = new B()) {\n  System.out.print(\"T \");\n}\n// close() 时打印各自的类名","opts":["T A B","T B A","A B T"],"ans":1,"explain":"先执行 try 块，再按声明的相反顺序关闭：B 先关，A 后关。"},
      {"code":"Function<Integer, Integer> f = x -> x * 2;\nFunction<Integer, Integer> g = x -> x + 3;\nSystem.out.println(f.compose(g).apply(1));","opts":["5","8","4"],"ans":1,"explain":"compose 先执行参数 g：1 + 3 = 4，再执行 f：4 × 2 = 8。"},
      {"code":"System.out.println(Stream.of(\"b\", \"a\", \"c\")\n  .sorted()\n  .collect(Collectors.joining(\"-\")));","opts":["a-b-c","b-a-c","abc"],"ans":0,"explain":"先排序成 a b c，再用 \"-\" 连接。"},
      {"code":"Map<Integer, Long> m = Stream.of(\"a\", \"bb\", \"cc\", \"d\")\n  .collect(groupingBy(String::length, TreeMap::new, counting()));\nSystem.out.println(m);","opts":["{1=2, 2=2}","{a=1, bb=2}","{2=2, 1=2}"],"ans":0,"explain":"按长度分组，长度 1 有 a、d，长度 2 有 bb、cc；TreeMap 按 key 升序。"},
      {"code":"Optional<String> o = Optional.of(null);","opts":["得到 Optional.empty","NullPointerException"],"ans":1,"explain":"Optional.of 要求参数非 null。可能为 null 时用 Optional.ofNullable。"},
    ],
    recall: [
      ["用 1 分钟讲清 Java 异常体系和项目里的处理方式","Throwable 分 Error 和 Exception，Exception 分受检和非受检。项目里业务异常继承 RuntimeException 并带错误码，资源用 try-with-resources，全局异常处理器统一转返回体，未知异常只记日志不外露。"],
      ["本周最容易错的 3 个点？","finally 改变量不影响返回值、orElse 参数总会先求值、toMap 重复 key 抛异常。（写出你自己的版本）"],
    ],
    task: `在 <code>java-365/week05-review.md</code> 写周复盘：① 本周知识点用一张图串起来（异常 → Lambda → Stream → Optional）② 周测和模拟面试里答错的题及原因 ③ 把第 4 周写过的一个 for 循环统计代码改写成 Stream，贴出前后对比 ④ 下周目标。push 到 GitHub。`,
    ai: "请你扮演腾讯的 Java 面试官，对我进行 20 分钟的\"异常、Lambda 与 Stream\"专项模拟面试。先问 4 个八股题（受检与非受检异常、try-with-resources、Lambda 与匿名内部类的区别、Stream 惰性求值），再出一道现场代码题：给订单列表，用 Stream 按城市统计金额并找出每个城市金额最高的订单。规则：一次只问一个问题；我回答后先指出错误和遗漏再追问；代码题只给提示不给答案；最后按\"准确性、深度、代码\"三项打 10 分制分数，并列出最需要补的 3 个点。",
  },
});

Object.assign(window.VISUALS, {
  22: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>ArrayList</b> 是一排连号座位，<b>LinkedList</b> 是手拉手的队伍</div></div>
<div class="meta"><div class="emo">🎬</div><div class="txt">电影院连号座位（ArrayList）：报座位号直接走过去，但中间插一个人，后面的人全得挪。手拉手的队伍（LinkedList）：插人只要松开两只手，但找第 5 个人得从头数。</div></div>
<h4 class="vt">ArrayList 底层：一个会扩容的数组（容量 10，已用 4 个）</h4>
<div class="arr"><span class="al">下标</span><i class="z">0</i><i class="z">1</i><i class="z">2</i><i class="z">3</i><i class="z">4</i><i class="z">5</i><i class="z">…</i><i class="z">9</i></div>
<div class="arr"><span class="al">数组</span><i>A</i><i>X</i><i>B</i><i>C</i><i class="z">空</i><i class="z">空</i><i class="z">…</i><i class="z">空</i></div>
<div class="duo">
  <div class="side a"><h4>🪑 ArrayList（连号座位）</h4><div class="sr ok">get(i)：O(1)，直接算位置</div><div class="sr">尾部 add：均摊 O(1)</div><div class="sr bad">中间插入 / 删除：O(n)，后面全挪</div><div class="sr">满了扩到 1.5 倍，整体复制</div></div>
  <div class="side b"><h4>🤝 LinkedList（手拉手）</h4><div class="sr bad">get(i)：O(n)，从头或尾数过去</div><div class="sr ok">头尾增删：O(1)</div><div class="sr">每个节点多存前后两个指针</div><div class="sr">内存零散，CPU 缓存不友好</div></div>
</div>
<h4 class="vt">三个常见坑</h4>
<div class="traps">
  <div class="trap"><code>Arrays.asList(1,2).add(3)</code><b>报错</b><span>定长列表，能 set 不能 add</span></div>
  <div class="trap"><code>List.of(1,2).set(0,9)</code><b>报错</b><span>完全不可变</span></div>
  <div class="trap"><code>list.remove(1)</code><b>删下标 1</b><span>按值删要传 Integer.valueOf(1)</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>会自动变大的数组</td><td>ArrayList</td><td>JS Array</td></tr>
  <tr><td>手拉手的队伍</td><td>双向链表 LinkedList</td><td>-</td></tr>
  <tr><td>座位不够换大厅</td><td>扩容 grow（1.5 倍）</td><td>V8 数组扩容</td></tr>
  <tr><td>原列表的一扇窗</td><td>视图 subList</td><td>-</td></tr>
  <tr><td>两头都能进出的队列</td><td>Deque / ArrayDeque</td><td>数组 push / shift</td></tr></table>`,

  23: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>HashMap</b> 就是 Java 版的 JS Map，但<b>不保证顺序</b>，key 相同看 <b>equals</b></div></div>
<div class="meta"><div class="emo">🗄️</div><div class="txt">像小区的<b>快递柜</b>：报取件码（key）直接开对应的格子，不用一个个翻。但格子的排列和你存件的先后顺序无关。</div></div>
<h4 class="vt">7 个最常用的 API</h4>
<div class="rec">
  <code>Map&lt;String, Integer&gt; m = new HashMap&lt;&gt;();</code>
  <div class="chips"><span>put → 返回旧值</span><span>get → 可能是 null</span><span>getOrDefault</span><span>merge 计数</span><span>computeIfAbsent 分组</span><span>putIfAbsent</span><span>entrySet 遍历</span><span class="lock">🔀 遍历顺序不确定</span></div>
</div>
<h4 class="vt">merge(k, 1, Integer::sum) 一行做了什么</h4>
<div class="steps">
  <div class="st"><b>1</b>查 key 在不在 Map 里</div>
  <div class="st"><b>2</b>不在：直接放入 1</div>
  <div class="st"><b>3</b>在：把旧值和 1 交给 Integer::sum，得到新值</div>
  <div class="st ok"><b>✓</b>结果放回去。词频统计从 5 行变成 1 行</div>
</div>
<div class="pair"><div class="box wrong"><b>❌ 取不到直接拆箱</b>int n = m.get("x");<br>→ NullPointerException</div>
  <div class="box right"><b>✅ 给默认值</b>int n = m.getOrDefault("x", 0);</div></div>
<div class="pair"><div class="box wrong"><b>❌ 可变对象做 key</b>放进去后改了 list<br>→ 再也 get 不到</div>
  <div class="box right"><b>✅ 不可变对象做 key</b>String、Long、record</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>取件码 → 包裹</td><td>键值对 key-value</td><td>Map / 对象字面量</td></tr>
  <tr><td>取不到给默认</td><td>getOrDefault</td><td>m.get(k) ?? 0</td></tr>
  <tr><td>有就合并没有就放</td><td>merge</td><td>-</td></tr>
  <tr><td>没有就先建一个</td><td>computeIfAbsent</td><td>m.get(k) ?? m.set(k, [])</td></tr>
  <tr><td>一对一对拿出来</td><td>entrySet</td><td>Object.entries</td></tr></table>`,

  24: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">先用 hash <b>算出格子号</b>，格子里挤了就<b>排成链表</b>，太长了就<b>变成树</b></div></div>
<div class="meta"><div class="emo">🏨</div><div class="txt">像酒店分房：按身份证号算出房间号。两个人算到同一间就排队（链表），排到 8 个人还挤就改成按号码排好的<b>树形登记表</b>；入住率超过 75% 就换一栋两倍大的楼。</div></div>
<h4 class="vt">put 一个 key 走 5 步</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">#</div><b>hashCode</b><span>key.hashCode()</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">⊕</div><b>扰动</b><span>h ^ (h &gt;&gt;&gt; 16)</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🔢</div><b>算下标</b><span>(n-1) &amp; hash</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🪣</div><b>放进桶</b><span>同 key 覆盖，否则尾插</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">🌳</div><b>检查</b><span>树化？扩容？</span></div>
</div>
<h4 class="vt">容量 16 的桶数组：5、21、37、53 都挤在 5 号桶</h4>
<div class="arr"><span class="al">桶</span><i class="z">0</i><i class="z">1</i><i class="z">…</i><i class="z">4</i><i>5</i><i class="z">6</i><i class="z">…</i><i class="z">15</i></div>
<div class="arr"><span class="al">链表</span><i>5</i><i>21</i><i>37</i><i>53</i></div>
<h4 class="vt">扩容到 32 后：看 hash &amp; 16 那一位决定去哪</h4>
<div class="arr"><span class="al">桶 5</span><i>5</i><i>37</i><i class="z">留原位</i></div>
<div class="arr"><span class="al">桶 21</span><i>21</i><i>53</i><i class="z">+16</i></div>
<h4 class="vt">默认构造放 100 个元素，扩容阈值一路翻倍</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">16</span><i style="width:6%;--c:#6c8cff"></i><em>阈值 12，放第 13 个时扩容</em></div>
  <div class="cup"><span class="cup-n">32</span><i style="width:12%;--c:#b18cff"></i><em>阈值 24</em></div>
  <div class="cup"><span class="cup-n">64</span><i style="width:25%;--c:#f5b94a"></i><em>阈值 48，到这里才允许树化</em></div>
  <div class="cup"><span class="cup-n">128</span><i style="width:50%;--c:#3ecf8e"></i><em>阈值 96</em></div>
  <div class="cup"><span class="cup-n">256</span><i style="width:100%;--c:#ff6b6b"></i><em>阈值 192，共扩容 4 次</em></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>格子 / 房间</td><td>桶 bucket（Node 数组）</td><td>-</td></tr>
  <tr><td>把高位搅进低位</td><td>扰动函数</td><td>-</td></tr>
  <tr><td>两人算到同一间</td><td>哈希冲突</td><td>-</td></tr>
  <tr><td>入住率上限</td><td>负载因子 0.75</td><td>-</td></tr>
  <tr><td>排队太长改成树</td><td>树化 treeify（8 / 64）</td><td>-</td></tr>
  <tr><td>换两倍大的楼</td><td>扩容 resize</td><td>-</td></tr></table>`,

  25: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">不要顺序用 <b>Hash</b>，要插入顺序用 <b>Linked</b>，要排序用 <b>Tree</b></div></div>
<div class="meta"><div class="emo">📚</div><div class="txt">三种书架：随手塞（HashMap，最快）；按买书先后排（LinkedHashMap）；按书名字母排（TreeMap，找"B 开头的书"很方便，放书稍慢）。</div></div>
<div class="sock">
  <div class="sk-c">🗂️ interface Map&lt;K, V&gt;<i>put / get / remove 都一样用</i></div>
  <div class="sk-p">
    <div class="sk">HashMap<i>无序 · O(1)</i></div>
    <div class="sk">LinkedHashMap<i>插入 / 访问顺序 · O(1)</i></div>
    <div class="sk">TreeMap<i>按 key 排序 · O(log n)</i></div>
  </div>
</div>
<h4 class="vt">Set 底层就是 Map：元素存在 key 上</h4>
<div class="tree">
  <div class="tn top">HashSet.add("java")<i>实际执行 map.put("java", PRESENT)</i></div>
  <div class="tk">
    <div class="tn">返回 null<i>原来没有 → add 返回 true</i></div>
    <div class="tn">返回 PRESENT<i>已经有了 → add 返回 false</i></div>
    <div class="tn shared">LinkedHashSet / TreeSet<i>同理，分别包了 LinkedHashMap / TreeMap</i></div>
  </div>
</div>
<div class="pair"><div class="box wrong"><b>❌ TreeSet 只按长度比较</b>add("go"); add("ts");<br>compare 返回 0 → "ts" 被当成重复丢掉</div>
  <div class="box right"><b>✅ 比较规则要能区分所有元素</b>comparing(String::length)<br>.thenComparing(naturalOrder())</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>随手塞的书架</td><td>HashMap / HashSet</td><td>-</td></tr>
  <tr><td>按先后排的书架</td><td>LinkedHashMap</td><td>JS Map（天生有序）</td></tr>
  <tr><td>按名字排的书架</td><td>TreeMap（红黑树）</td><td>排好序的数组</td></tr>
  <tr><td>不超过 x 的最大一个</td><td>floorKey</td><td>-</td></tr>
  <tr><td>最久没用的先扔</td><td>LRU 缓存</td><td>lru-cache 包</td></tr></table>`,

  26: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">一边遍历一边改集合，迭代器发现<b>"被动过了"</b>就立刻报错</div></div>
<div class="meta"><div class="emo">📋</div><div class="txt">像<b>点名</b>：老师拿着名单逐个点，有人偷偷改了名单，老师发现名单版本号对不上，直接停下来喊"谁动了名单"（CME）。</div></div>
<h4 class="vt">每次 next() 都过一道检查</h4>
<div class="gates">
  <div class="gt g-in"><b>创建迭代器</b>expectedModCount = modCount = 4<span>记下名单版本号</span></div>
  <div class="gt g-chk"><b>循环里 list.remove</b>modCount 变成 5<span>❌ 下次 next() 发现 4 ≠ 5，抛 CME</span></div>
  <div class="gt g-safe"><b>it.remove()</b>删完同步 expectedModCount<span>✅ 版本号一致，继续遍历</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>⚡ fail-fast</h4><div class="sr">ArrayList、HashMap</div><div class="sr bad">遍历时改 → 抛 CME</div><div class="sr">只是尽力检测，不保证并发安全</div></div>
  <div class="side b"><h4>🛡️ fail-safe</h4><div class="sr">CopyOnWriteArrayList、ConcurrentHashMap</div><div class="sr ok">遍历时改 → 不抛异常</div><div class="sr">COW 遍历的是旧快照，看不到新元素</div></div>
</div>
<h4 class="vt">同样是循环里 remove，结果不一样</h4>
<div class="traps">
  <div class="trap"><code>[a,b,c,d] 删 a</code><b>CME</b><span>下一次 next 检查失败</span></div>
  <div class="trap"><code>[a,b,c] 删 b</code><b>[a, c]</b><span>不报错，但 c 没被遍历到</span></div>
  <div class="trap ok"><code>removeIf(...)</code><b>安全</b><span>推荐写法</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>逐个点名的人</td><td>迭代器 Iterator</td><td>for...of 背后的 iterator</td></tr>
  <tr><td>名单版本号</td><td>modCount</td><td>-</td></tr>
  <tr><td>发现被改立刻报错</td><td>fail-fast</td><td>-</td></tr>
  <tr><td>谁动了名单</td><td>ConcurrentModificationException</td><td>forEach 里 splice 会跳元素</td></tr>
  <tr><td>只能看不能改的窗口</td><td>unmodifiableList</td><td>Object.freeze 的浅视图</td></tr></table>`,

  27: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日 M4：先<b>认出你是谁</b>，再保证你<b>只能碰自己的数据</b></div></div>
<div class="meta"><div class="emo">🏢</div><div class="txt">像写字楼：前台验身份证发<b>门禁卡</b>（登录发 Token），但门禁卡只能刷开<b>自己公司</b>的门。只在电梯里不显示别人的楼层没用，每扇门都要刷卡校验。</div></div>
<h4 class="vt">今天的 7 步</h4>
<div class="steps">
  <div class="st"><b>1</b>表结构：User 表 + 会话表加 userId 和联合索引</div>
  <div class="st"><b>2</b>注册：校验参数，bcrypt 加盐哈希，邮箱重复返回 409</div>
  <div class="st"><b>3</b>登录：校验密码，签发 Token，放 httpOnly Cookie</div>
  <div class="st"><b>4</b>getCurrentUser()：每个接口第一行调用，未登录 401</div>
  <div class="st"><b>5</b>数据层防越权：查询、更新、删除都带 userId 条件</div>
  <div class="st"><b>6</b>会话列表：新建、重命名、删除，乐观更新</div>
  <div class="st ok"><b>7</b>越权测试：A 访问 B 的会话，必须 403</div>
</div>
<div class="pair"><div class="box wrong"><b>❌ Token 放 localStorage</b>一次 XSS，任何脚本都能读走</div>
  <div class="box right"><b>✅ httpOnly + Secure + SameSite</b>JS 读不到，HTTPS 才发送</div></div>
<h4 class="vt">用 A 的 Token 请求三个会话</h4>
<div class="traps">
  <div class="trap ok"><code>GET /conversations/1</code><b>200</b><span>A 自己的会话</span></div>
  <div class="trap"><code>GET /conversations/2</code><b>403</b><span>B 的会话，拒绝</span></div>
  <div class="trap"><code>GET /conversations/99</code><b>404</b><span>不存在</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>验明正身</td><td>认证 Authentication</td><td>登录页</td></tr>
  <tr><td>能不能进这扇门</td><td>授权 Authorization</td><td>路由守卫（只是体验层）</td></tr>
  <tr><td>门禁卡</td><td>JWT Token</td><td>-</td></tr>
  <tr><td>改 id 看别人数据</td><td>越权 IDOR</td><td>-</td></tr>
  <tr><td>JS 读不到的 Cookie</td><td>httpOnly</td><td>document.cookie 里看不到</td></tr></table>`,

  28: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">集合周复盘：<b>HashMap 必考</b>，其余靠<b>选型</b>串起来</div></div>
<div class="meta"><div class="emo">🧰</div><div class="txt">本周学的是一套<b>收纳工具</b>：排成一排的（List）、贴标签的（Map）、不许重复的（Set）。复盘就是闭上眼，能说出每种工具的结构和适用场景。</div></div>
<h4 class="vt">本周知识地图（从下往上搭）</h4>
<div class="tower"><div class="roof"></div>
  <div class="fl" style="--c:#ff6b6b"><div class="fl-l"><b>第 26 天</b>Iterator / fail-fast</div><div class="fl-r">modCount 检查、Iterator.remove、removeIf、fail-safe 集合<em>高频：for 里 remove 为什么报 CME</em></div></div>
  <div class="fl" style="--c:#3ecf8e"><div class="fl-l"><b>第 25 天</b>Set / TreeMap / LinkedHashMap</div><div class="fl-r">HashSet 底层是 HashMap，TreeMap 红黑树区间查找<em>高频：手写 LRU</em></div></div>
  <div class="fl" style="--c:#f5b94a"><div class="fl-l"><b>第 24 天</b>HashMap 原理</div><div class="fl-r">扰动、(n-1)&amp;hash、尾插、8 / 64 树化、0.75 扩容<em>高频：put 流程、扩容迁移</em></div></div>
  <div class="fl" style="--c:#b18cff"><div class="fl-l"><b>第 23 天</b>HashMap 用法</div><div class="fl-r">merge、computeIfAbsent、getOrDefault、entrySet<em>坑：可变 key、拆箱 NPE</em></div></div>
  <div class="fl" style="--c:#6c8cff"><div class="fl-l"><b>第 22 天</b>ArrayList / LinkedList</div><div class="fl-r">数组 vs 链表、1.5 倍扩容<em>高频：两者区别和选型</em></div></div>
<div class="base"></div></div>
<h4 class="vt">今天约 2 小时，按顺序走</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">15'</div><b>白纸画图</b><span>HashMap 结构</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">20'</div><b>周测</b><span>6 道题</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">20'</div><b>对照找漏</b><span>翻第 22～26 天</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">45'</div><b>模拟面试</b><span>Java 后端八股</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">20'</div><b>周复盘</b><span>记错题</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>排成一排</td><td>List</td><td>Array</td></tr>
  <tr><td>贴标签存取</td><td>Map</td><td>Map</td></tr>
  <tr><td>不许重复</td><td>Set</td><td>Set</td></tr>
  <tr><td>闭卷回想</td><td>检索练习</td><td>-</td></tr></table>`,

  29: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">异常分三类：<b>Error 别管</b>，<b>受检异常必须处理</b>，<b>运行时异常</b>多半是 bug</div></div>
<div class="meta"><div class="emo">🚗</div><div class="txt">开车出状况：发动机爆了（Error），修不了，停车排查；前方修路（受检异常），出发前就得想好绕路方案；忘加油（运行时异常），是自己的失误。</div></div>
<h4 class="vt">异常家族树</h4>
<div class="tree">
  <div class="tn top">Throwable<i>所有异常的祖先</i></div>
  <div class="tk">
    <div class="tn">Error<i>OOM、栈溢出 · 不要 catch</i></div>
    <div class="tn">Exception · 受检<i>IOException、SQLException · 必须处理</i></div>
    <div class="tn shared">RuntimeException · 非受检<i>Exception 的特殊子类 · NPE、参数非法 · 不强制</i></div>
  </div>
</div>
<div class="duo">
  <div class="side a"><h4>📋 受检异常 checked</h4><div class="sr">编译器强制 catch 或 throws</div><div class="sr">外部原因：文件、网络、数据库</div><div class="sr">调用方可能有办法恢复</div></div>
  <div class="side b"><h4>🐛 非受检异常 unchecked</h4><div class="sr">RuntimeException 及子类</div><div class="sr">程序 bug：空指针、越界</div><div class="sr ok">项目里的业务异常也继承它</div></div>
</div>
<h4 class="vt">finally 的三个结论</h4>
<div class="traps">
  <div class="trap ok"><code>try { return x; } finally { x = 2; }</code><b>返回 1</b><span>返回值先存好，finally 改不了</span></div>
  <div class="trap"><code>finally { return -1; }</code><b>异常没了</b><span>会吞掉 try 里的异常</span></div>
  <div class="trap ok"><code>new RuntimeException(msg, e)</code><b>保留根因</b><span>包装时一定传 cause</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>必须提前想好怎么处理</td><td>受检异常 checked</td><td>-（TS 无法标注 throw 类型）</td></tr>
  <tr><td>自己代码的 bug</td><td>RuntimeException</td><td>TypeError</td></tr>
  <tr><td>不管怎样最后都执行</td><td>finally</td><td>finally</td></tr>
  <tr><td>往上交给调用方</td><td>throws</td><td>-</td></tr>
  <tr><td>出事的根本原因</td><td>cause 异常链</td><td>new Error(msg, { cause })</td></tr></table>`,

  30: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">资源写进 <b>try ( )</b> 括号里，用完<b>自动关</b>；业务错误用<b>带错误码</b>的自定义异常</div></div>
<div class="meta"><div class="emo">🚪</div><div class="txt">像带<b>自动关门</b>的房间：进门时登记（打开资源），不管你是正常离开还是被叫走（异常），门都会自己关上，而且先关里屋再关外屋。</div></div>
<h4 class="vt">资源一层套一层，关的时候从里往外</h4>
<div class="nest"><div class="nb n1"><div class="nl"><b>连接 conn</b>第一个打开<i>最后关闭</i></div>
  <div class="nb n2"><div class="nl"><b>语句 stmt</b>第二个打开<i>先关闭</i></div>
    <div class="nb n3"><div class="nl"><b>执行 SQL</b>try 块里的业务代码<i>抛异常也照样关</i></div></div></div></div></div>
<h4 class="vt">业务异常和关闭异常同时发生</h4>
<div class="steps">
  <div class="st"><b>1</b>try 块抛出"读取失败"（主异常）</div>
  <div class="st"><b>2</b>自动调用 close()，又抛出"关闭失败"</div>
  <div class="st"><b>3</b>关闭异常被挂到主异常的 suppressed 列表里</div>
  <div class="st ok"><b>✓</b>catch 拿到的是主异常，两个信息都没丢</div>
</div>
<h4 class="vt">全局异常处理器：把异常翻译成统一返回体</h4>
<div class="gates">
  <div class="gt g-in"><b>NotFoundException</b>会话 404 不存在<span>→ {code: 404}</span></div>
  <div class="gt g-chk"><b>BizException</b>无权访问<span>→ {code: 403}</span></div>
  <div class="gt g-safe"><b>其他未知异常</b>堆栈只写日志<span>→ {code: 500, 系统繁忙}</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>自动关门的房间</td><td>try-with-resources</td><td>TS 5.2 的 using</td></tr>
  <tr><td>能被自动关的东西</td><td>AutoCloseable</td><td>Symbol.dispose</td></tr>
  <tr><td>被压下去的次要异常</td><td>suppressed</td><td>AggregateError</td></tr>
  <tr><td>带编号的业务错误</td><td>自定义异常 + 错误码</td><td>接口返回的 code 字段</td></tr>
  <tr><td>统一翻译异常的地方</td><td>@RestControllerAdvice</td><td>axios 响应拦截器</td></tr></table>`,

  31: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>Lambda</b> 就是只有一个方法的接口的<b>简写实现</b></div></div>
<div class="meta"><div class="emo">🔌</div><div class="txt">函数式接口是一个<b>只有一个插孔</b>的插座，Lambda 是现场捏出来的插头。插孔形状（参数和返回值）对上了，就能插。</div></div>
<div class="sock">
  <div class="sk-c">🔌 @FunctionalInterface Validator<i>boolean check(String s)</i></div>
  <div class="sk-p">
    <div class="sk">s -&gt; !s.isBlank()<i>Lambda</i></div>
    <div class="sk">String::isEmpty<i>方法引用</i></div>
    <div class="sk future">new Validator() { ... }<i>匿名内部类，老写法</i></div>
  </div>
</div>
<h4 class="vt">JDK 自带的四大函数式接口</h4>
<div class="rec">
  <code>import java.util.function.*;</code>
  <div class="chips"><span>Function&lt;T,R&gt;：T → R</span><span>Predicate&lt;T&gt;：T → boolean</span><span>Supplier&lt;T&gt;：() → T</span><span>Consumer&lt;T&gt;：T → void</span><span>BiFunction / UnaryOperator</span><span class="lock">🔒 捕获的变量不能再改</span></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ JS 习惯：闭包里累加外部变量</b>int sum = 0;<br>list.forEach(x -&gt; sum += x); → 编译失败</div>
  <div class="box right"><b>✅ Java 写法</b>int sum = list.stream()<br>.mapToInt(x -&gt; x).sum();</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>只有一个插孔的插座</td><td>函数式接口</td><td>函数类型 (x: T) =&gt; R</td></tr>
  <tr><td>现场捏的插头</td><td>Lambda 表达式</td><td>箭头函数</td></tr>
  <tr><td>直接拿现成方法当插头</td><td>方法引用 ::</td><td>arr.map(String)</td></tr>
  <tr><td>赋值后不再改</td><td>effectively final</td><td>const</td></tr>
  <tr><td>先做 f 再做 g</td><td>andThen</td><td>pipe(f, g)</td></tr></table>`,

  32: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">Stream 是一条<b>流水线</b>：不按下开关（终止操作）<b>一动不动</b></div></div>
<div class="meta"><div class="emo">🏭</div><div class="txt">像工厂<b>流水线</b>：先把工位（filter、map）摆好，按下开关后，零件一个一个从头走到尾。JS 数组链更像每道工序都先把整批货做完再交给下一道。</div></div>
<h4 class="vt">一条 Stream 的三段</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">📦</div><b>数据源</b><span>list.stream()</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">🔍</div><b>过滤</b><span>filter</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🔄</div><b>转换</b><span>map / flatMap</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">📥</div><b>收集</b><span>toList / collect</span></div>
</div>
<div class="duo">
  <div class="side a"><h4>🟨 JS 数组链</h4><div class="sr">每一步立刻执行</div><div class="sr">横向：整批 filter 完再整批 map</div><div class="sr bad">每步生成一个新数组</div><div class="sr">数组可以反复用</div></div>
  <div class="side b"><h4>☕ Java Stream</h4><div class="sr">惰性：没有终止操作不执行</div><div class="sr">纵向：一个元素走完全程再下一个</div><div class="sr ok">不生成中间集合，能短路</div><div class="sr bad">只能用一次</div></div>
</div>
<h4 class="vt">三个容易猜错的结果</h4>
<div class="traps">
  <div class="trap"><code>Stream.of(1,2,3).map(...)</code><b>不执行</b><span>没有终止操作</span></div>
  <div class="trap ok"><code>filter 偶数 + limit(1)</code><b>处理 1 3 4 就停</b><span>短路，5 和 6 不会进来</span></div>
  <div class="trap"><code>s.toList(); s.toList();</code><b>IllegalStateException</b><span>流已经被消费</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>摆工位，不开工</td><td>中间操作（惰性）</td><td>RxJS 的 pipe</td></tr>
  <tr><td>按下开关</td><td>终止操作</td><td>subscribe()</td></tr>
  <tr><td>拿够了就停</td><td>短路 short-circuit</td><td>arr.some / find</td></tr>
  <tr><td>一对多再拍平</td><td>flatMap</td><td>arr.flatMap</td></tr>
  <tr><td>专门算数字的流</td><td>IntStream / LongStream</td><td>-</td></tr></table>`,

  33: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say"><b>groupingBy</b> 是 Java 版的 GROUP BY，<b>Optional</b> 是可能为空的<b>盒子</b></div></div>
<div class="meta"><div class="emo">🧺</div><div class="txt">分拣快递：按城市分进不同的筐（groupingBy），再数每筐几件、总重多少（下游收集器）。Optional 像快递柜的格子：可能有件，可能是空的，打开前先想好空了怎么办。</div></div>
<h4 class="vt">groupingBy(城市, TreeMap::new, summingLong(金额))</h4>
<div class="cups">
  <div class="cup"><span class="cup-n">深圳</span><i style="width:100%;--c:#6c8cff"></i><em>3 单 · 548 元</em></div>
  <div class="cup"><span class="cup-n">北京</span><i style="width:11%;--c:#b18cff"></i><em>1 单 · 59 元</em></div>
  <div class="cup"><span class="cup-n">上海</span><i style="width:2%;--c:#f5b94a"></i><em>1 单 · 8 元</em></div>
</div>
<div class="pair"><div class="box wrong"><b>❌ toMap 遇到重复 key</b>toMap(Order::user, Order::amount)<br>→ IllegalStateException</div>
  <div class="box right"><b>✅ 给合并函数</b>toMap(Order::user, Order::amount, Long::sum)</div></div>
<h4 class="vt">Optional 链式取值：findUser(n).map(User::email).orElse("无邮箱")</h4>
<div class="steps">
  <div class="st"><b>1</b>bear：查到用户 → 取邮箱 → 转大写 → BEAR@X.COM</div>
  <div class="st"><b>2</b>ghost：查到用户 → 邮箱是 null → 自动变空 → 无邮箱</div>
  <div class="st"><b>3</b>nobody：没查到 → 后面的 map 全跳过 → 无邮箱</div>
  <div class="st ok"><b>✓</b>全程不用写一个 if (x != null)</div>
</div>
<div class="pair"><div class="box wrong"><b>❌ orElse(queryDb())</b>有值也会先查一次库</div>
  <div class="box right"><b>✅ orElseGet(() -&gt; queryDb())</b>为空时才查库</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>按某个字段分筐</td><td>groupingBy</td><td>Object.groupBy</td></tr>
  <tr><td>每筐怎么汇总</td><td>下游收集器 counting / summingLong</td><td>lodash countBy</td></tr>
  <tr><td>一分为二</td><td>partitioningBy</td><td>lodash partition</td></tr>
  <tr><td>可能为空的盒子</td><td>Optional</td><td>T | undefined</td></tr>
  <tr><td>有值才往下取</td><td>Optional.map</td><td>?.</td></tr>
  <tr><td>为空时给默认</td><td>orElse / orElseGet</td><td>??</td></tr></table>`,

  34: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">项目日 M5：把文档<b>拆成带标签的小块</b>，后面检索才找得准</div></div>
<div class="meta"><div class="emo">🍱</div><div class="txt">像切菜装<b>便当</b>：按菜品分格（按标题分节），每格分量适中（300～800 字），格子之间留一点重叠，每格贴上标签（来源、页码、标题）。</div></div>
<h4 class="vt">一份文档入库要走 5 步</h4>
<div class="pipe">
  <div class="pn"><div class="ring" style="--c:#6c8cff">📤</div><b>上传</b><span>限大小和类型</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#b18cff">📄</div><b>解析</b><span>PDF / MD / 网页</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#f5b94a">🧹</div><b>清洗</b><span>去页眉、空白</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#3ecf8e">🔪</div><b>切片</b><span>标题 → 段落 → 重叠</span></div><div class="pa"></div>
  <div class="pn"><div class="ring" style="--c:#ff6b6b">🏷️</div><b>贴元数据</b><span>source / page / title</span></div>
</div>
<h4 class="vt">相邻两片共享一小段（重叠）</h4>
<div class="arr"><span class="al">片 0</span><i>段1</i><i>段2</i><i>段3</i><i>尾</i></div>
<div class="arr"><span class="al">片 1</span><i class="z">尾</i><i>段4</i><i>段5</i><i>段6</i></div>
<div class="pair"><div class="box wrong"><b>❌ 用户给什么 URL 都去抓</b>http://127.0.0.1:6379<br>→ SSRF，服务器替攻击者探内网</div>
  <div class="box right"><b>✅ 抓取前先校验</b>只允许 http / https，拒绝内网 IP<br>限制超时和响应大小</div></div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>把长文切成小块</td><td>切片 chunking</td><td>分页</td></tr>
  <tr><td>相邻块共享一段</td><td>重叠 overlap</td><td>-</td></tr>
  <tr><td>每块的标签</td><td>元数据 metadata</td><td>data-* 属性</td></tr>
  <tr><td>服务器被骗去访问内网</td><td>SSRF</td><td>-</td></tr>
  <tr><td>文件上传表单</td><td>multipart/form-data</td><td>FormData</td></tr></table>`,

  35: `
<div class="tldr"><div class="tag">一句话说清</div><div class="say">第 5 周复盘：<b>异常</b>管出错，<b>Lambda</b> 让函数能传递，<b>Stream</b> 管数据处理</div></div>
<div class="meta"><div class="emo">🧩</div><div class="txt">本周是四块拼图：异常（出了错怎么办）、Lambda（把动作当参数传）、Stream（用这些动作处理数据）、Optional（结果可能为空）。拼好之后，Spring 代码就能读顺了。</div></div>
<h4 class="vt">本周知识地图（从下往上搭）</h4>
<div class="tower"><div class="roof"></div>
  <div class="fl" style="--c:#ff6b6b"><div class="fl-l"><b>第 33 天</b>groupingBy / Optional</div><div class="fl-r">分组统计三参数、partitioningBy、toMap 重复 key<em>高频：orElse 和 orElseGet 的区别</em></div></div>
  <div class="fl" style="--c:#3ecf8e"><div class="fl-l"><b>第 32 天</b>Stream 基础</div><div class="fl-r">中间操作惰性、纵向执行、短路、只能用一次<em>高频：和 for 循环 / JS 数组链的区别</em></div></div>
  <div class="fl" style="--c:#f5b94a"><div class="fl-l"><b>第 31 天</b>Lambda</div><div class="fl-r">函数式接口、四种方法引用、effectively final<em>高频：Lambda 和匿名内部类的区别</em></div></div>
  <div class="fl" style="--c:#b18cff"><div class="fl-l"><b>第 30 天</b>try-with-resources</div><div class="fl-r">反序关闭、suppressed、业务异常 + 错误码<em>高频：全局异常处理怎么设计</em></div></div>
  <div class="fl" style="--c:#6c8cff"><div class="fl-l"><b>第 29 天</b>异常体系</div><div class="fl-r">Error / 受检 / 非受检、finally、异常链<em>高频：受检和非受检的区别</em></div></div>
<div class="base"></div></div>
<h4 class="vt">本周三个最容易猜错的结果</h4>
<div class="traps">
  <div class="trap"><code>try { return x; } finally { x = 9; }</code><b>返回 1</b><span>finally 改不了已确定的返回值</span></div>
  <div class="trap"><code>Optional.of("A").orElse(load())</code><b>load 被调用</b><span>orElse 参数总会先求值</span></div>
  <div class="trap"><code>toMap 遇到重复 key</code><b>抛异常</b><span>要传合并函数</span></div>
</div>
<table class="gloss"><tr><th>人话</th><th>术语</th><th>前端类比</th></tr>
  <tr><td>出错了怎么办</td><td>异常处理</td><td>try / catch</td></tr>
  <tr><td>把动作当参数传</td><td>Lambda</td><td>回调函数</td></tr>
  <tr><td>数据流水线</td><td>Stream</td><td>数组链式调用</td></tr>
  <tr><td>可能为空的结果</td><td>Optional</td><td>可选链 ?.</td></tr></table>`,
});
