# 01 Java 语法速通 实操 Demo

> 规则：**代码必须自己敲，不要复制粘贴。** 敲之前先猜输出，敲完对比结果。
> 工作目录建议：`fullstack-learning/chapters/01-java-syntax/code/`
> 运行方式：Java 11+ 支持直接运行单个源文件 `java Xxx.java`，不用先 javac 编译。

---

## Demo 1：Hello Java 与编译过程

### 实操目标
理解 `.java → .class → JVM` 的过程。

### 前置条件
终端执行 `java -version` 显示 21（已确认安装）。

### 操作步骤
1. 新建 `Hello.java`。
2. 先用"传统方式"编译 + 运行，再用单文件方式运行。

### 示例代码或命令

```java
public class Hello {
    public static void main(String[] args) {
        System.out.println("Hello Java, 我是 " + args.length + " 个参数");
    }
}
```

```bash
javac Hello.java          # 生成 Hello.class
ls                        # 看看多了什么文件
java Hello a b c          # 运行字节码，注意不带 .class
java Hello.java           # 单文件模式，一步到位
```

### 运行结果
```
Hello Java, 我是 3 个参数
Hello Java, 我是 0 个参数
```

### 常见错误
- `错误: 类 Hello 是公共的, 应在名为 Hello.java 的文件中声明`：文件名和类名不一致。
- `java Hello.class`：运行时不要带 `.class` 后缀。

---

## Demo 2：基本类型的坑

### 实操目标
亲手踩一遍整数除法、溢出、浮点精度。

### 示例代码

```java
public class Basics {
    public static void main(String[] args) {
        // 1. 整数除法
        System.out.println(5 / 2);
        System.out.println(5 / 2.0);
        // 2. 溢出
        int max = Integer.MAX_VALUE;
        System.out.println(max + 1);
        long big = 3_000_000_000L;
        System.out.println(big);
        // 3. 浮点
        System.out.println(0.1 + 0.2);
        // 4. char 和 int
        char c = 'A';
        System.out.println(c + 1);
        System.out.println((char) (c + 1));
        // 5. var
        var name = "Bear";
        var age = 28;
        System.out.println(name + " " + age);
    }
}
```

### 运行结果（先自己猜再看）
<details>
<summary>点开看答案</summary>

```
2
2.5
-2147483648
3000000000
0.30000000000000004
66
B
Bear 28
```
</details>

### 常见错误
- `long big = 3000000000;` 不加 `L` 会编译报错：整数字面量默认是 int，超出范围。
- 试一下 `var age = 28; age = "28";`，看看编译器报什么错。

---

## Demo 3：String 与包装类

### 实操目标
彻底搞清 `==` 和 `equals`、String 不可变、Integer 缓存。

### 示例代码

```java
public class StringDemo {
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

        Integer x = 127, y = 127, m = 128, n = 128;
        System.out.println(x == y);
        System.out.println(m == n);
        System.out.println(m.equals(n));
    }
}
```

### 运行结果
<details>
<summary>点开看答案</summary>

```
true
false
true
Java
JAVA
0,1,2,
{"name": "Bear", "age": 28}
true
false
true
```
</details>

### 常见错误
- 认为 `m == n` 是 true：超出 -128~127 缓存范围，是两个不同对象。

---

## Demo 4：方法重载、switch 表达式、值传递

### 实操目标
掌握 Java 特有的语法，验证"只有值传递"。

### 示例代码

```java
import java.util.Arrays;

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

        int[] empty = new int[3];
        String[] names = new String[2];
        System.out.println(Arrays.toString(empty) + " " + Arrays.toString(names));
    }
}
```

### 运行结果
<details>
<summary>点开看答案</summary>

```
3
4.0
12
A B C D 
1 [100, 2, 3]
I AM A STRING
[0, 0, 0] [null, null]
```
</details>

### 常见错误
- 在 `change` 方法里写 `arr = new int[]{9, 9, 9};`，外面的 arr 会变吗？自己改一下验证。
- `if (num)` 这种 JS 写法会编译失败，条件必须是 boolean。

---

## 自我挑战（选做）

不看文档，写一个 `Fizz.java`：打印 1 到 30，3 的倍数打印 Fizz，5 的倍数打印 Buzz，同时是 3 和 5 的倍数打印 FizzBuzz。要求用一个返回 String 的 static 方法实现判断逻辑。
