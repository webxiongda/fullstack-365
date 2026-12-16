public class TwrDemo {
    // 模拟一个用完必须关闭的资源（数据库连接、文件流、HTTP 连接）
    static class Res implements AutoCloseable {
        private final String name;
        private final boolean failOnClose;

        Res(String name, boolean failOnClose) {
            this.name = name;
            this.failOnClose = failOnClose;
            System.out.println("打开 " + name);
        }

        @Override
        public void close() {
            System.out.println("关闭 " + name);
            if (failOnClose) throw new IllegalStateException(name + " 关闭失败");
        }
    }

    // 自定义业务异常：带错误码；继承 RuntimeException，调用链上不用到处写 throws
    static class BizException extends RuntimeException {
        private final int code;

        BizException(int code, String msg) {
            super(msg);
            this.code = code;
        }

        int code() { return code; }
    }

    // 细分的子类，方便按类型处理
    static class NotFoundException extends BizException {
        NotFoundException(String what) { super(404, what + " 不存在"); }
    }

    // 模拟 Service：查会话
    static String findSession(long userId, long sessionId) {
        if (sessionId == 404) throw new NotFoundException("会话 " + sessionId);
        if (userId != 1) throw new BizException(403, "无权访问");
        return "会话#" + sessionId;
    }

    // 模拟全局异常处理器：把异常翻译成统一返回体，未知异常不暴露细节
    static String handle(Runnable r) {
        try {
            r.run();
            return "{code:0, msg:'ok'}";
        } catch (BizException e) {
            return "{code:" + e.code() + ", msg:'" + e.getMessage() + "'}";
        } catch (Exception e) {
            return "{code:500, msg:'系统繁忙'}";
        }
    }

    public static void main(String[] args) {
        // 1. 多个资源：按声明的相反顺序自动关闭
        try (Res conn = new Res("连接", false); Res stmt = new Res("语句", false)) {
            System.out.println("执行 SQL");
        }

        // 2. 业务异常 + 关闭异常同时发生：主异常保留，关闭异常挂在 suppressed 里
        try (Res f = new Res("文件", true)) {
            throw new IllegalArgumentException("读取失败");
        } catch (Exception e) {
            System.out.println("主异常: " + e.getMessage());
            for (Throwable s : e.getSuppressed()) System.out.println("被抑制: " + s.getMessage());
        }

        // 3. 自定义异常 + 统一处理
        System.out.println(handle(() -> findSession(1, 7)));
        System.out.println(handle(() -> findSession(2, 7)));
        System.out.println(handle(() -> findSession(1, 404)));
        System.out.println(handle(() -> Integer.parseInt("not-a-number")));
    }
}
