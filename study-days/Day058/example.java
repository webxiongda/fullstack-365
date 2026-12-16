import java.util.*;

public class FilterChainDemo {
    record Request(String path, String token) {}
    static class Response { int status = 200; String body = ""; }
    static class AuthException extends RuntimeException { AuthException(String m) { super(m); } }

    interface Filter { void doFilter(Request req, Response res, Chain chain); }

    // 责任链：每个过滤器决定"放行给下一个"还是"直接拦下"
    static class Chain {
        private final List<Filter> filters; private int pos = 0;
        private final Map<String, Object> context = new HashMap<>();   // 模拟 SecurityContextHolder
        Chain(List<Filter> filters) { this.filters = filters; }
        void next(Request req, Response res) {
            if (pos < filters.size()) filters.get(pos++).doFilter(req, res, this);
            else { res.body = "Controller 处理 " + req.path() + "，当前用户 " + context.get("user"); }
        }
    }

    // ① 解析 Token（对应自定义 JwtAuthenticationFilter，排在最前）
    static final Map<String, String> TOKENS = Map.of("Bearer token-bear", "bear", "Bearer token-admin", "admin"); // 模拟验签结果
    static Filter jwtFilter = (req, res, chain) -> {
        if (req.token() == null) { chain.next(req, res); return; }   // 没带 Token：不设置用户，放行，由授权决定
        String user = TOKENS.get(req.token());
        if (user == null) { res.status = 401; res.body = "Token 无效或已过期"; return; } // 带了但验签失败：直接 401
        chain.context.put("user", user);                              // 验签通过：放进上下文
        chain.next(req, res);
    };

    // ② 异常翻译（对应 ExceptionTranslationFilter）：只兜住排在它后面的授权过滤器抛出的异常
    static Filter exceptionFilter = (req, res, chain) -> {
        try { chain.next(req, res); }
        catch (AuthException e) { res.status = e.getMessage().equals("未登录") ? 401 : 403; res.body = e.getMessage(); }
    };

    // ③ 授权：白名单直接放行；/admin/** 只允许 admin；其余要求已登录
    static Filter authorizationFilter = (req, res, chain) -> {
        Object user = chain.context.get("user");
        boolean isPublic = req.path().startsWith("/public");
        if (!isPublic && user == null) throw new AuthException("未登录");
        if (req.path().startsWith("/admin") && !"admin".equals(user)) throw new AuthException("无权限");
        chain.next(req, res);
    };

    static void handle(Request req) {
        Response res = new Response();
        // 每个请求一条新链，顺序和 Spring Security 一致：认证 → 异常翻译 → 授权
        new Chain(List.of(jwtFilter, exceptionFilter, authorizationFilter)).next(req, res);
        System.out.println(req.path() + " token=" + req.token() + " → " + res.status + " " + res.body);
    }

    public static void main(String[] args) {
        handle(new Request("/public/login", null));
        handle(new Request("/api/orders", null));
        handle(new Request("/api/orders", "Bearer forged"));
        handle(new Request("/api/orders", "Bearer token-bear"));
        handle(new Request("/admin/users", "Bearer token-bear"));
        handle(new Request("/admin/users", "Bearer token-admin"));
    }
}
