import java.util.*;
import java.util.concurrent.*;

// CompletableFuture 编排：并行查询 → 合并 → 串联 → 批量等待 → 异常兜底 → 超时降级
public class CfDemo {
    static String sleepThen(String v, long ms) {
        try { Thread.sleep(ms); } catch (InterruptedException e) { throw new RuntimeException(e); }
        return v;
    }

    public static void main(String[] args) {
        // 一定要传自定义线程池，默认的 ForkJoinPool.commonPool 是全局共享的
        ExecutorService io = Executors.newFixedThreadPool(4);

        // 1. 两个互不依赖的查询并行跑，都完成后合并（类似 Promise.all 取两个结果）
        CompletableFuture<String> user = CompletableFuture.supplyAsync(() -> sleepThen("Bear", 50), io);
        CompletableFuture<Integer> orders = CompletableFuture.supplyAsync(() -> sleepThen("3", 30), io)
                .thenApply(Integer::parseInt);                       // 类似 .then(x => parseInt(x))
        String profile = user.thenCombine(orders, (u, o) -> u + " 有 " + o + " 个订单").join();
        System.out.println("thenCombine: " + profile);

        // 2. 有依赖的串联：先查 userId，再用 userId 查积分（类似 then 里返回 Promise）
        int points = CompletableFuture.supplyAsync(() -> 1001L, io)
                .thenCompose(id -> CompletableFuture.supplyAsync(() -> id == 1001L ? 520 : 0, io))
                .join();
        System.out.println("thenCompose: 积分 " + points);

        // 3. 批量：allOf 等全部完成，再按提交顺序收集结果（顺序稳定）
        List<CompletableFuture<String>> chunks = new ArrayList<>();
        for (int i = 1; i <= 5; i++) {
            int idx = i;
            chunks.add(CompletableFuture.supplyAsync(() -> sleepThen("片段" + idx, 60 - idx * 10L), io));
        }
        CompletableFuture.allOf(chunks.toArray(new CompletableFuture[0])).join();
        System.out.println("allOf: " + chunks.stream().map(CompletableFuture::join).toList());

        // 4. 异常兜底：exceptionally 相当于 .catch，返回降级值
        String rec = CompletableFuture.supplyAsync(() -> {
                    if (true) throw new IllegalStateException("推荐服务挂了");
                    return "推荐列表";
                }, io)
                .exceptionally(ex -> "默认推荐（原因: " + ex.getCause().getMessage() + "）")
                .join();
        System.out.println("exceptionally: " + rec);

        // 5. 超时：一个永远不完成的调用，orTimeout 到点抛 TimeoutException；completeOnTimeout 直接给默认值
        CompletableFuture<String> hang = new CompletableFuture<>();
        try {
            hang.orTimeout(50, TimeUnit.MILLISECONDS).join();
        } catch (CompletionException e) {
            System.out.println("orTimeout: " + e.getCause().getClass().getSimpleName());
        }
        String v = new CompletableFuture<String>().completeOnTimeout("缓存兜底值", 50, TimeUnit.MILLISECONDS).join();
        System.out.println("completeOnTimeout: " + v);

        // 6. handle 同时拿到结果和异常，适合统一记录日志
        String h = CompletableFuture.supplyAsync(() -> 10 / 0, io)
                .handle((r, ex) -> ex == null ? "结果 " + r : "失败: " + ex.getCause().getClass().getSimpleName())
                .join();
        System.out.println("handle: " + h);
        io.shutdown();
    }
}
