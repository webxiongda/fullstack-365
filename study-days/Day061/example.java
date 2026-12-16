import java.util.*;

// 用"手动排好的执行顺序"模拟两个并发请求，看哪种更新顺序会留下脏缓存
public class CacheAside {
    static Map<String, Integer> db = new HashMap<>(), cache = new HashMap<>();
    static List<String> log = new ArrayList<>();

    static void reset() { db.put("stock", 10); cache.clear(); cache.put("stock", 10); log.clear(); }
    static void step(String who, String what) { log.add(who + ":" + what); }
    static String result() {
        boolean ok = Objects.equals(db.get("stock"), cache.get("stock")) || !cache.containsKey("stock");
        return "DB=" + db.get("stock") + " 缓存=" + cache.getOrDefault("stock", null) + (ok ? " ✅ 一致" : " ❌ 脏数据");
    }

    public static void main(String[] args) {
        // 方案 1：先删缓存，再更新 DB。写请求 W 把库存改成 9，读请求 R 恰好插在中间
        reset();
        cache.remove("stock");            step("W", "删缓存");
        int read = db.get("stock");       step("R", "缓存未命中，读到旧值 " + read);
        cache.put("stock", read);         step("R", "把旧值写回缓存");
        db.put("stock", 9);               step("W", "更新 DB=9");
        System.out.println("先删缓存再改库  " + log);
        System.out.println("  → " + result());

        // 方案 2：先更新 DB，再删缓存（Cache Aside 标准做法）
        reset();
        db.put("stock", 9);               step("W", "更新 DB=9");
        cache.remove("stock");            step("W", "删缓存");
        read = db.get("stock");           step("R", "未命中，读到 " + read);
        cache.put("stock", read);         step("R", "写回缓存");
        System.out.println("先改库再删缓存  " + log);
        System.out.println("  → " + result());

        // 方案 2 的极端情况：缓存刚好过期，R 读到旧值后卡顿，晚于 W 删缓存才写回
        reset(); cache.remove("stock");
        read = db.get("stock");           step("R", "未命中，读到旧值 " + read);
        db.put("stock", 9);               step("W", "更新 DB=9");
        cache.remove("stock");            step("W", "删缓存");
        cache.put("stock", read);         step("R", "卡顿后写回旧值");
        System.out.println("极端时序        " + log);
        System.out.println("  → " + result());
        // 兜底 1：延迟双删，过一会儿再删一次
        cache.remove("stock");            step("W", "延迟 500ms 再删一次");
        System.out.println("  延迟双删后 → " + result());

        // 为什么是"删"缓存而不是"改"缓存：两个写请求乱序到达
        reset();
        db.put("stock", 9);               step("W1", "DB=9");
        db.put("stock", 8);               step("W2", "DB=8");
        cache.put("stock", 8);            step("W2", "缓存=8");
        cache.put("stock", 9);            step("W1", "缓存=9（迟到）");
        System.out.println("写后更新缓存    " + log);
        System.out.println("  → " + result());
    }
}
