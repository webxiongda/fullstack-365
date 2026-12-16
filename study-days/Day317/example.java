import java.util.*;

// HashMap 连环问的"现场演示"：扰动函数、下标计算、哈希冲突、扩容拆分
public class HashMapChain {
    // 和 JDK 8+ HashMap.hash() 一样：高 16 位异或到低 16 位，让高位也参与下标计算
    static int hash(Object key) {
        int h;
        return key == null ? 0 : (h = key.hashCode()) ^ (h >>> 16);
    }

    public static void main(String[] args) {
        // 第 1 问：下标怎么算？ (n - 1) & hash，n 是 2 的幂时等价于取模，但更快
        int n = 16;
        for (String k : List.of("Java", "React", "Redis")) {
            System.out.println(k + " -> 桶 " + ((n - 1) & hash(k)));
        }

        // 第 2 问：冲突了怎么办？"Aa" 和 "BB" 的 hashCode 完全相同，会落到同一个桶挂链表
        System.out.println("Aa.hashCode=" + "Aa".hashCode() + "，BB.hashCode=" + "BB".hashCode());
        Map<String, Integer> map = new HashMap<>();
        map.put("Aa", 1);
        map.put("BB", 2);
        System.out.println("冲突后都能取到：" + map.get("Aa") + "," + map.get("BB"));

        // 第 3 问：扩容时每个元素要重新算 hash 吗？不用，只看 hash & oldCap 这一位
        int oldCap = 16;
        int[] hashes = {5, 21, 37, 53};
        for (int h : hashes) {
            int oldIdx = h & (oldCap - 1);
            int newIdx = (h & oldCap) == 0 ? oldIdx : oldIdx + oldCap;
            System.out.println("hash=" + h + " 旧桶 " + oldIdx + " -> 新桶 " + newIdx
                    + ((h & oldCap) == 0 ? "（低位链，原地不动）" : "（高位链，+旧容量）"));
        }

        // 第 4 问：什么时候转红黑树？链表长度 >= 8 且数组长度 >= 64，否则先扩容
        System.out.println("TREEIFY_THRESHOLD=8，MIN_TREEIFY_CAPACITY=64，UNTREEIFY_THRESHOLD=6");

        // 第 5 问：为什么线程不安全？两个线程同时 put 到同一个空桶，后写的会覆盖先写的
        // 并发场景用 ConcurrentHashMap：空桶 CAS 写入，非空桶锁住链表头节点
        Map<String, Integer> chm = new java.util.concurrent.ConcurrentHashMap<>();
        chm.merge("pv", 1, Integer::sum);
        chm.merge("pv", 1, Integer::sum);
        System.out.println("ConcurrentHashMap merge 累加：pv=" + chm.get("pv"));
    }
}
