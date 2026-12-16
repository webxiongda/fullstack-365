import java.lang.annotation.*;
import java.lang.reflect.*;
import java.util.*;

public class TxProxy {
    @Retention(RetentionPolicy.RUNTIME) @interface Tx {}         // 模拟 @Transactional

    static List<String> db = new ArrayList<>();                   // 模拟数据库里的订单表

    interface OrderService { void createOrder(String no); void batch(); }

    static class OrderServiceImpl implements OrderService {
        @Tx public void createOrder(String no) {
            db.add(no);                                           // 第 1 步：写订单
            if (no.startsWith("BAD")) throw new RuntimeException("扣库存失败");  // 第 2 步失败
        }
        public void batch() {                                     // 没有 @Tx 的方法
            this.createOrder("BAD-2");                            // 自调用：this 是原始对象，不是代理
        }
    }

    // 模拟 Spring 的事务代理：调用前开事务，异常回滚，正常提交
    static OrderService proxy(OrderService target) {
        return (OrderService) Proxy.newProxyInstance(
                OrderService.class.getClassLoader(), new Class<?>[]{OrderService.class},
                (p, m, args) -> {
                    Method impl = target.getClass().getMethod(m.getName(), m.getParameterTypes());
                    if (!impl.isAnnotationPresent(Tx.class)) {    // 没有 @Tx：直接放行，不开事务
                        try { return m.invoke(target, args); } catch (InvocationTargetException e) { throw e.getCause(); }
                    }
                    List<String> snapshot = new ArrayList<>(db);  // begin：记下事务开始前的状态
                    System.out.println("  [代理] 开启事务 " + m.getName());
                    try {
                        Object r = m.invoke(target, args);
                        System.out.println("  [代理] 提交");
                        return r;
                    } catch (InvocationTargetException e) {
                        db = snapshot;                            // rollback
                        System.out.println("  [代理] 回滚：" + e.getCause().getMessage());
                        throw e.getCause();
                    }
                });
    }

    static void call(String title, Runnable r) {
        System.out.println(title);
        try { r.run(); } catch (RuntimeException e) { System.out.println("  调用方收到异常：" + e.getMessage()); }
        System.out.println("  订单表 = " + db);
    }

    public static void main(String[] args) {
        OrderService service = proxy(new OrderServiceImpl());    // Spring 注入给你的就是这个代理
        call("① 通过代理调用，成功", () -> service.createOrder("OK-1"));
        call("② 通过代理调用，失败", () -> service.createOrder("BAD-1"));
        call("③ 自调用 this.createOrder，失败", service::batch);
    }
}
