import java.util.*;

public class MapDemo {
    public static void main(String[] args) {
        // 1. 词频统计：merge 一行搞定"没有就放 1，有就加 1"
        String text = "java go java ts java go";
        Map<String, Integer> freq = new HashMap<>();
        for (String w : text.split(" ")) {
            freq.merge(w, 1, Integer::sum);
        }
        // HashMap 遍历顺序不确定，打印前转成 TreeMap 按 key 排序
        System.out.println(new TreeMap<>(freq));

        // 2. getOrDefault：取不到给默认值，避免拆箱 NPE
        System.out.println("rust 出现 " + freq.getOrDefault("rust", 0) + " 次");

        // 3. computeIfAbsent：按用户分组订单，没有 list 就先建一个
        String[][] orders = {{"bear", "A001"}, {"panda", "A002"}, {"bear", "A003"}};
        Map<String, List<String>> byUser = new TreeMap<>();
        for (String[] o : orders) {
            byUser.computeIfAbsent(o[0], k -> new ArrayList<>()).add(o[1]);
        }
        System.out.println(byUser);

        // 4. put 会覆盖并返回旧值；putIfAbsent 只在没有时才放
        Map<String, String> cfg = new HashMap<>();
        System.out.println(cfg.put("env", "dev"));
        System.out.println(cfg.put("env", "prod"));
        cfg.putIfAbsent("env", "test");
        System.out.println(cfg.get("env"));

        // 5. HashMap 允许 null 值：get 返回 null 有两种可能，要用 containsKey 区分
        cfg.put("token", null);
        System.out.println(cfg.get("token") + " " + cfg.containsKey("token"));
        System.out.println(cfg.get("none") + " " + cfg.containsKey("none"));

        // 6. 遍历用 entrySet，一次拿到 key 和 value（结果排序后再打印）
        List<String> hot = new ArrayList<>();
        for (Map.Entry<String, Integer> e : freq.entrySet()) {
            if (e.getValue() >= 2) hot.add(e.getKey() + "=" + e.getValue());
        }
        Collections.sort(hot);
        System.out.println("出现 2 次以上: " + hot);

        // 7. 坑：可变对象做 key，放进去后再改，就找不到了
        Map<List<Integer>, String> bad = new HashMap<>();
        List<Integer> key = new ArrayList<>(List.of(1));
        bad.put(key, "v");
        key.add(2);
        System.out.println("改了 key 之后: get=" + bad.get(key) + " size=" + bad.size());
    }
}
