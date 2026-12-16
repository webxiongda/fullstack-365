import java.lang.reflect.*;
import java.util.*;

// 八股失分点：四句"听起来对"的说法，用代码逐个验证
public class BaguTraps {
    interface OrderService { void place(); void save(); }

    static class OrderServiceImpl implements OrderService {
        public void place() { System.out.println("  place 执行"); save(); } // 内部直接调用 this.save()
        public void save() { System.out.println("  save 执行"); }
    }

    static class Key { int id; Key(int id) { this.id = id; }
        @Override public boolean equals(Object o) { return o instanceof Key k && k.id == id; }
        @Override public int hashCode() { return id; } }

    @SuppressWarnings("finally")
    static int tryFinally() { try { return 1; } finally { return 2; } }

    public static void main(String[] args) {
        // 说法 1："@Transactional 加在方法上就一定生效" → 用 JDK 动态代理模拟 Spring AOP
        OrderService target = new OrderServiceImpl();
        OrderService proxy = (OrderService) Proxy.newProxyInstance(
                OrderService.class.getClassLoader(), new Class<?>[]{OrderService.class},
                (p, m, a) -> {
                    System.out.println("  [代理] 开启事务 → " + m.getName());
                    Object r = m.invoke(target, a);
                    System.out.println("  [代理] 提交事务 → " + m.getName());
                    return r;
                });
        System.out.println("1. 外部调用 proxy.place()：");
        proxy.place();
        System.out.println("   save 没经过代理，它自己的事务注解不生效");

        // 说法 2："HashMap 的 key 随便用对象" → key 放进去后改了字段，就再也取不出来
        Map<Key, String> map = new HashMap<>();
        Key k = new Key(1);
        map.put(k, "订单A");
        k.id = 2;
        System.out.println("2. 改 key 后 get：" + map.get(k) + "，size=" + map.size());

        // 说法 3："Arrays.asList 返回的就是 ArrayList"
        List<String> list = Arrays.asList("a", "b");
        try { list.add("c"); } catch (UnsupportedOperationException e) {
            System.out.println("3. Arrays.asList 不能 add：" + e.getClass().getSimpleName());
        }

        // 说法 4："finally 只是用来释放资源，不影响返回值"
        System.out.println("4. try 里 return 1，finally 里 return 2，结果：" + tryFinally());
    }
}
