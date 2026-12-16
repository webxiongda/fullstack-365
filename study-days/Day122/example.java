import java.util.*;
import java.util.concurrent.*;

public class Day122Parallel {
    record ToolResult(String tool, String status, String data) {}

    static ToolResult call(String tool) {
        if (tool.equals("stock")) throw new RuntimeException("timeout");
        return new ToolResult(tool, "OK", tool + "-data");
    }

    public static void main(String[] args) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(3);
        List<String> tools = List.of("order", "stock", "coupon");
        List<Future<ToolResult>> futures = new ArrayList<>();
        for (String tool : tools) futures.add(pool.submit(() -> call(tool)));
        for (int i = 0; i < tools.size(); i++) {
            try {
                System.out.println(futures.get(i).get());
            } catch (ExecutionException e) {
                System.out.println(new ToolResult(tools.get(i), "ERROR", e.getCause().getMessage()));
            }
        }
        pool.shutdown();
    }
}
