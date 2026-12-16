import java.util.*;

public class WebChain {
    record Req(String method, String path, Map<String, String> headers) {}

    interface Chain { void next(Req r, List<String> log); }
    interface Filter { void doFilter(Req r, List<String> log, Chain chain); }
    interface Interceptor { boolean preHandle(Req r, List<String> log); void postHandle(List<String> log); void afterCompletion(List<String> log); }

    static final Set<String> ALLOWED = Set.of("http://localhost:5173", "https://app.bear.com");

    // CORS 过滤器：必须排在最前面，预检请求在这里直接返回，不往后走
    static Filter cors = (r, log, chain) -> {
        String origin = r.headers().get("Origin");
        if (origin != null && !ALLOWED.contains(origin)) { log.add("CorsFilter: 403 不在白名单 " + origin); return; }
        boolean preflight = r.method().equals("OPTIONS") && r.headers().containsKey("Access-Control-Request-Method");
        if (preflight) { log.add("CorsFilter: 预检 204，Allow-Origin=" + origin + "，Max-Age=3600"); return; }
        if (origin != null) log.add("CorsFilter: 加响应头 Allow-Origin=" + origin);
        chain.next(r, log);
    };
    // 日志过滤器：前后包住后面的所有逻辑，像洋葱
    static Filter logging = (r, log, chain) -> {
        log.add("LogFilter: 进入 " + r.method() + " " + r.path());
        chain.next(r, log);
        log.add("LogFilter: 离开");
    };
    // 登录拦截器：在 Spring MVC 里，能拿到要调用的 Controller 方法
    static Interceptor auth = new Interceptor() {
        public boolean preHandle(Req r, List<String> log) {
            boolean ok = r.headers().containsKey("Authorization");
            log.add("AuthInterceptor.preHandle: " + (ok ? "放行" : "401 未登录"));
            return ok;
        }
        public void postHandle(List<String> log) { log.add("AuthInterceptor.postHandle: Controller 正常返回后"); }
        public void afterCompletion(List<String> log) { log.add("AuthInterceptor.afterCompletion: 收尾，出异常也会执行"); }
    };

    // 模拟 DispatcherServlet：preHandle → Controller → postHandle → afterCompletion
    static void dispatch(Req r, List<String> log) {
        if (!auth.preHandle(r, log)) return; // preHandle 返回 false：Controller、postHandle 都不执行
        log.add("OrderController.list() 执行业务");
        auth.postHandle(log);
        auth.afterCompletion(log);
    }

    // 过滤器链：用下标递归，最后一个过滤器之后进入 DispatcherServlet
    static void run(List<Filter> filters, Req r) {
        List<String> log = new ArrayList<>();
        Chain[] chain = new Chain[1];
        int[] i = {0};
        chain[0] = (req, l) -> {
            if (i[0] < filters.size()) filters.get(i[0]++).doFilter(req, l, chain[0]);
            else dispatch(req, l);
        };
        chain[0].next(r, log);
        log.forEach(s -> System.out.println("  " + s));
    }

    public static void main(String[] args) {
        List<Filter> filters = List.of(cors, logging);
        String web = "http://localhost:5173";
        System.out.println("① 浏览器预检 OPTIONS");
        run(filters, new Req("OPTIONS", "/api/orders", Map.of("Origin", web, "Access-Control-Request-Method", "POST")));
        System.out.println("② 带 token 的正式请求");
        run(filters, new Req("GET", "/api/orders", Map.of("Origin", web, "Authorization", "Bearer t1")));
        System.out.println("③ 没带 token");
        run(filters, new Req("GET", "/api/orders", Map.of("Origin", web)));
        System.out.println("④ 陌生域名");
        run(filters, new Req("GET", "/api/orders", Map.of("Origin", "https://evil.com")));
    }
}
