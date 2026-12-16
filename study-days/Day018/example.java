import java.util.*;

public class SetMapDemo {
    record Tag(String name) {}

    // LRU 缓存：LinkedHashMap 开启"访问顺序"，超出容量时删掉最久没用的那个
    static class Lru<K, V> extends LinkedHashMap<K, V> {
        private final int max;

        Lru(int max) {
            super(16, 0.75f, true);
            this.max = max;
        }

        @Override
        protected boolean removeEldestEntry(Map.Entry<K, V> eldest) {
            return size() > max;
        }
    }

    public static void main(String[] args) {
        // 1. HashSet 去重：底层就是一个 HashMap，元素存在 key 上
        Set<String> tags = new HashSet<>(List.of("java", "ts", "go"));
        System.out.println(tags.add("ts") + " " + tags.add("rust") + " size=" + tags.size());
        // 遍历顺序不确定，打印前排序
        System.out.println(new TreeSet<>(tags));

        // 2. 自定义对象去重靠 equals + hashCode；record 自动生成了这两个方法
        Set<Tag> t2 = new HashSet<>(List.of(new Tag("a")));
        t2.add(new Tag("a"));
        System.out.println("record 去重后 " + t2.size() + " 个");

        // 3. TreeMap 按 key 有序（红黑树），还能做"区间查找"：积分 -> 会员等级
        TreeMap<Integer, String> level = new TreeMap<>(Map.of(0, "普通", 1000, "银卡", 5000, "金卡", 20000, "钻石"));
        for (int score : new int[]{300, 1000, 8888, 99999}) {
            System.out.println(score + " 分 -> " + level.floorEntry(score).getValue());
        }
        System.out.println(level.firstKey() + " " + level.ceilingKey(1001) + " " + level.headMap(5000));

        // 4. TreeSet 自定义排序：先按长度，再按字母
        TreeSet<String> words = new TreeSet<>(Comparator.comparing(String::length).thenComparing(Comparator.naturalOrder()));
        words.addAll(List.of("spring", "go", "java", "ts", "redis"));
        System.out.println(words + " 最短 " + words.first() + " 最长 " + words.last());

        // 5. LinkedHashMap 默认保持插入顺序
        Map<String, Integer> linked = new LinkedHashMap<>();
        linked.put("z", 1);
        linked.put("a", 2);
        linked.put("m", 3);
        System.out.println("插入顺序 " + linked.keySet() + "，TreeMap 顺序 " + new TreeMap<>(linked).keySet());

        // 6. LRU：容量 2，先访问 a，再放 c，被淘汰的是最久没用的 b
        Lru<String, Integer> lru = new Lru<>(2);
        lru.put("a", 1);
        lru.put("b", 2);
        lru.get("a");
        lru.put("c", 3);
        System.out.println("LRU 剩下 " + lru.keySet());
    }
}
