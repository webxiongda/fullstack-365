import java.util.*;
import java.util.function.*;

public class LambdaDemo {
    // 自定义函数式接口：有且只有一个抽象方法
    @FunctionalInterface
    interface Validator {
        boolean check(String s);
    }

    record User(String name, int age) {}

    public static void main(String[] args) {
        // 1. Lambda = 函数式接口的匿名实现
        Validator notBlank = s -> s != null && !s.isBlank();
        System.out.println(notBlank.check(" ") + " " + notBlank.check("bear"));

        // 2. 四大核心函数式接口
        Function<String, Integer> len = String::length;          // 有入参，有返回
        Predicate<Integer> isAdult = age -> age >= 18;           // 有入参，返回 boolean
        Supplier<List<String>> newList = ArrayList::new;         // 无入参，有返回
        Consumer<String> printer = s -> System.out.println("> " + s); // 有入参，无返回
        List<String> l = newList.get();
        l.add("x");
        System.out.println(len.apply("spring") + " " + isAdult.test(16));
        printer.accept("consumer 收到 " + l);

        // 3. 组合：andThen 先自己后对方，compose 先对方后自己
        Function<Integer, Integer> plus1 = x -> x + 1;
        Function<Integer, Integer> times2 = x -> x * 2;
        System.out.println(plus1.andThen(times2).apply(3) + " " + plus1.compose(times2).apply(3));
        Predicate<Integer> teen = isAdult.negate().and(a -> a >= 13);
        System.out.println(teen.test(15) + " " + teen.test(20));

        // 4. 方法引用的四种形式
        Function<String, Integer> parse = Integer::parseInt;      // 类::静态方法
        BiFunction<String, String, Boolean> eq = String::equals;  // 类::实例方法（第一个参数当调用者）
        String prefix = "ID-";
        Function<String, String> addPrefix = prefix::concat;     // 对象::实例方法
        BiFunction<String, Integer, User> create = User::new;    // 构造器引用
        System.out.println(parse.apply("42") + " " + eq.apply("a", "a") + " " + addPrefix.apply("7") + " " + create.apply("Bear", 28));

        // 5. Comparator 也是函数式接口：按年龄，再按名字
        List<User> users = new ArrayList<>(List.of(new User("panda", 30), new User("cat", 28), new User("bear", 28)));
        users.sort(Comparator.comparingInt(User::age).thenComparing(User::name));
        System.out.println(users);

        // 6. 捕获的局部变量必须是 effectively final（赋值后不再改）
        int base = 10;
        // base++;  // 打开这行，下面的 Lambda 就编译失败
        IntUnaryOperator addBase = x -> x + base;
        System.out.println(addBase.applyAsInt(5));

        // 7. 用 Map + Lambda 代替一长串 if-else（策略模式）
        Map<String, BinaryOperator<Integer>> ops = new LinkedHashMap<>();
        ops.put("+", Integer::sum);
        ops.put("*", (a, b) -> a * b);
        ops.put("max", Math::max);
        StringJoiner sj = new StringJoiner(" ");
        ops.forEach((k, op) -> sj.add(k + "=" + op.apply(6, 7)));
        System.out.println(sj);
    }
}
