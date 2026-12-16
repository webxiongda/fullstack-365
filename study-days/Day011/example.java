import java.util.*;
import java.util.function.Function;

public class GenericDemo {
    // ① 泛型类：后端统一返回体，T 是 data 的类型（Spring 项目里天天用）
    record Result<T>(int code, String msg, T data) {
        static <T> Result<T> ok(T data) { return new Result<>(0, "ok", data); }
        static <T> Result<T> fail(String msg) { return new Result<>(500, msg, null); }

        // 把 data 从 T 转成 R，失败结果原样透传
        <R> Result<R> map(Function<T, R> fn) {
            return code == 0 ? ok(fn.apply(data)) : fail(msg);
        }
    }

    // ② 两个类型参数
    record Pair<K, V>(K key, V value) {}

    // ③ 泛型方法 + 上界：T 必须能比较大小
    static <T extends Comparable<T>> T max(List<T> list) {
        if (list.isEmpty()) throw new IllegalArgumentException("列表为空");
        T best = list.get(0);
        for (T x : list) if (x.compareTo(best) > 0) best = x;
        return best;
    }

    // ④ 泛型方法：编译器根据参数推断 T
    static <T> List<T> repeat(T x, int n) {
        List<T> out = new ArrayList<>();
        for (int i = 0; i < n; i++) out.add(x);
        return out;
    }

    @SuppressWarnings("unchecked") // raw 类型会有 unchecked 警告，演示用先压掉
    public static void main(String[] args) {
        Result<String> r = Result.ok("Bear");
        String name = r.data();                      // 不用强转，编译期就知道是 String
        System.out.println(r + " " + name.length());

        Result<Integer> len = r.map(String::length);
        System.out.println(len.data() + 1);

        Result<Integer> bad = Result.<String>fail("用户不存在").map(String::length);
        System.out.println(bad);

        Pair<String, Long> p = new Pair<>("uid", 1001L);
        System.out.println(p.key() + "=" + p.value());

        System.out.println(max(List.of(3, 9, 4)) + " " + max(List.of("apple", "pear", "fig")));
        System.out.println(repeat("ha", 3));

        // 没有泛型的年代：raw List 什么都能放，取出来要强转，错了运行时才炸
        List raw = new ArrayList();
        raw.add("text");
        raw.add(42);
        try {
            String s = (String) raw.get(1);
        } catch (ClassCastException e) {
            System.out.println("ClassCastException: 运行时才发现类型错");
        }
        // List<int> 不允许：类型参数只能是引用类型，要写 List<Integer>
    }
}
