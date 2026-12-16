import java.lang.annotation.*;
import java.lang.reflect.*;
import java.util.*;

public class MiniJUnit {
    // 自己定义两个注解，模拟 JUnit 5 的 @Test 和 @BeforeEach
    @Retention(RetentionPolicy.RUNTIME) @interface Test { String value() default ""; }
    @Retention(RetentionPolicy.RUNTIME) @interface BeforeEach {}

    // 迷你断言：失败就抛 AssertionError，测试框架靠"有没有抛异常"判断成败
    static void assertEquals(Object expected, Object actual) {
        if (!Objects.equals(expected, actual))
            throw new AssertionError("expected: <" + expected + "> but was: <" + actual + ">");
    }

    static <T extends Throwable> T assertThrows(Class<T> type, Runnable r) {
        try { r.run(); } catch (Throwable t) {
            if (type.isInstance(t)) return type.cast(t);
            throw new AssertionError("期望抛 " + type.getSimpleName() + "，实际抛 " + t.getClass().getSimpleName());
        }
        throw new AssertionError("期望抛 " + type.getSimpleName() + "，但什么都没抛");
    }

    // 被测代码：满 100 元减 10 元，单位是分（这里故意留了一个边界 bug）
    static class PriceCalculator {
        long pay(long cents) {
            if (cents < 0) throw new IllegalArgumentException("金额不能为负");
            return cents > 100_00 ? cents - 10_00 : cents; // bug：应该是 >=
        }
    }

    // 测试类：每个测试方法都会 new 一个新实例，测试之间互不影响
    static class PriceCalculatorTest {
        PriceCalculator calc;
        int counter = 0;

        @BeforeEach void setUp() { calc = new PriceCalculator(); counter++; }

        @Test("不满 100 不减") void t1_notEnough() { assertEquals(99_00L, calc.pay(99_00)); }
        @Test("满 200 减 10") void t2_enough() { assertEquals(190_00L, calc.pay(200_00)); }
        @Test("刚好 100 也要减") void t3_boundary() { assertEquals(90_00L, calc.pay(100_00)); }
        @Test("负数抛异常") void t4_negative() {
            var e = assertThrows(IllegalArgumentException.class, () -> calc.pay(-1));
            assertEquals("金额不能为负", e.getMessage());
        }
        @Test("每个测试都是新实例") void t5_fresh() { assertEquals(1, counter); }
    }

    // 迷你测试运行器：反射找到所有 @Test 方法，逐个执行并统计
    static void run(Class<?> clazz) throws Exception {
        List<Method> tests = new ArrayList<>();
        Method before = null;
        for (Method m : clazz.getDeclaredMethods()) {
            if (m.isAnnotationPresent(Test.class)) tests.add(m);
            if (m.isAnnotationPresent(BeforeEach.class)) before = m;
        }
        tests.sort(Comparator.comparing(Method::getName)); // 反射返回的顺序不固定，排序保证输出稳定
        int pass = 0;
        for (Method m : tests) {
            Object instance = clazz.getDeclaredConstructor().newInstance();
            String name = m.getAnnotation(Test.class).value();
            try {
                if (before != null) before.invoke(instance);
                m.invoke(instance);
                pass++;
                System.out.println("✅ " + name);
            } catch (InvocationTargetException e) { // 测试方法里抛出的异常被包了一层
                System.out.println("❌ " + name + " → " + e.getCause().getMessage());
            }
        }
        System.out.printf("测试 %d 个，通过 %d，失败 %d%n", tests.size(), pass, tests.size() - pass);
    }

    public static void main(String[] args) throws Exception {
        run(PriceCalculatorTest.class);
    }
}
