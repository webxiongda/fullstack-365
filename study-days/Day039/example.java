import java.util.*;
import java.util.function.*;

public class MiniAdvice {
    // 统一返回体：前端只认 code / msg / data 三个字段
    record Result<T>(int code, String msg, T data) {
        static <T> Result<T> ok(T data) { return new Result<>(0, "ok", data); }
        static <T> Result<T> fail(int code, String msg) { return new Result<>(code, msg, null); }
        String toJson() {
            String d = data == null ? "null" : data instanceof String s ? "\"" + s + "\"" : String.valueOf(data);
            return "{\"code\":" + code + ",\"msg\":\"" + msg + "\",\"data\":" + d + "}";
        }
    }

    // 业务异常：带业务错误码，抛出来就是"可预期的失败"
    static class BizException extends RuntimeException {
        final int code;
        BizException(int code, String msg) { super(msg); this.code = code; }
    }
    static class NotFoundException extends BizException {
        NotFoundException(String what) { super(40400, what + "不存在"); }
    }

    // 模拟 @RestControllerAdvice：异常类型 → 处理方法
    static final Map<Class<?>, Function<Throwable, Result<?>>> HANDLERS = new LinkedHashMap<>();
    static {
        HANDLERS.put(BizException.class, e -> Result.fail(((BizException) e).code, e.getMessage()));
        HANDLERS.put(IllegalArgumentException.class, e -> Result.fail(40000, "参数错误：" + e.getMessage()));
        HANDLERS.put(Exception.class, e -> {
            // 未知异常：日志里记完整信息，返回给前端的只说"系统繁忙"，不暴露堆栈和 SQL
            System.out.println("  [ERROR 日志] " + e.getClass().getSimpleName() + "，完整堆栈写进日志文件");
            return Result.fail(50000, "系统繁忙，请稍后再试");
        });
    }

    // 沿着父类往上找最近的处理器：NotFoundException → BizException → ... → Exception
    static Result<?> handle(Throwable e) {
        for (Class<?> c = e.getClass(); c != null; c = c.getSuperclass()) {
            var h = HANDLERS.get(c);
            if (h != null) return h.apply(e);
        }
        throw new IllegalStateException("没有兜底处理器");
    }

    // 模拟 DispatcherServlet：调用 Controller，成功包成 ok，异常交给全局处理器
    static String invoke(Supplier<Object> controller) {
        try {
            Object data = controller.get();
            return (data instanceof Result<?> r ? r : Result.ok(data)).toJson();
        } catch (Exception e) {
            return handle(e).toJson();
        }
    }

    static final Map<Long, String> USERS = Map.of(1L, "Bear");

    // Controller 只写正常流程，不写 try-catch
    static String getUser(long id) {
        if (id <= 0) throw new IllegalArgumentException("id 必须大于 0");
        String name = USERS.get(id);
        if (name == null) throw new NotFoundException("用户");
        return name;
    }

    static int balance(long id) {
        if (id == 1) throw new BizException(40901, "余额不足");
        String vip = USERS.get(id);
        return vip.length(); // 模拟代码 bug：用户不存在时 NPE
    }

    public static void main(String[] args) {
        System.out.println(invoke(() -> getUser(1)));
        System.out.println(invoke(() -> getUser(99)));
        System.out.println(invoke(() -> getUser(-1)));
        System.out.println(invoke(() -> balance(1)));
        System.out.println(invoke(() -> balance(2)));
    }
}
