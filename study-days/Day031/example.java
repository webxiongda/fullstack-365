import java.lang.annotation.*;
import java.lang.reflect.*;
import java.util.*;

public class MiniIoC {
    // 模拟 Spring 的 @Component：贴了它的类交给容器管理
    @Retention(RetentionPolicy.RUNTIME) @interface Component {}

    // 迷你容器：登记类 → 按类型找实现 → 构造器注入 → 单例缓存
    static class Container {
        private final List<Class<?>> registry = new ArrayList<>();
        private final Map<Class<?>, Object> singletons = new HashMap<>();
        private final LinkedHashSet<Class<?>> creating = new LinkedHashSet<>(); // 正在创建的，用来发现循环依赖

        Container(Class<?>... classes) {
            for (Class<?> c : classes) if (c.isAnnotationPresent(Component.class)) registry.add(c);
        }

        @SuppressWarnings("unchecked")
        <T> T getBean(Class<T> type) {
            // 按类型找：接口也能找到它唯一的实现类
            List<Class<?>> found = registry.stream().filter(type::isAssignableFrom).toList();
            if (found.isEmpty()) throw new IllegalStateException("找不到 Bean: " + type.getSimpleName());
            if (found.size() > 1) throw new IllegalStateException("有 " + found.size() + " 个实现，不知道注入哪个: " + type.getSimpleName());
            Class<?> impl = found.get(0);
            if (singletons.containsKey(impl)) return (T) singletons.get(impl);
            if (!creating.add(impl)) {
                List<String> chain = new ArrayList<>(creating.stream().map(Class::getSimpleName).toList());
                chain.add(impl.getSimpleName());
                throw new IllegalStateException("循环依赖: " + String.join(" -> ", chain));
            }
            try {
                Constructor<?> ctor = impl.getDeclaredConstructors()[0];
                // 构造器要什么参数，就先去容器里拿什么（递归）
                Object[] deps = Arrays.stream(ctor.getParameterTypes()).map(this::getBean).toArray();
                Object bean = ctor.newInstance(deps);
                singletons.put(impl, bean);
                System.out.println("创建 Bean: " + impl.getSimpleName());
                return (T) bean;
            } catch (ReflectiveOperationException e) {
                throw new IllegalStateException(e);
            } finally {
                creating.remove(impl);
            }
        }
    }

    interface UserRepository { String findName(long id); }

    @Component static class MemoryUserRepository implements UserRepository {
        public String findName(long id) { return id == 1 ? "Bear" : "游客"; }
    }

    @Component static class UserService {
        private final UserRepository repo; // 只依赖接口，不关心具体实现
        UserService(UserRepository repo) { this.repo = repo; }
        String hello(long id) { return "Hello, " + repo.findName(id); }
    }

    @Component static class UserController {
        private final UserService service;
        UserController(UserService service) { this.service = service; }
        String get(long id) { return service.hello(id); }
    }

    @Component static class A { A(B b) {} }
    @Component static class B { B(A a) {} }

    public static void main(String[] args) {
        Container ctx = new Container(UserController.class, UserService.class, MemoryUserRepository.class);
        UserController controller = ctx.getBean(UserController.class);
        System.out.println(controller.get(1));
        System.out.println("单例: " + (ctx.getBean(UserService.class) == controller.service));
        try {
            new Container(A.class, B.class).getBean(A.class);
        } catch (IllegalStateException e) {
            System.out.println(e.getMessage());
        }
    }
}
