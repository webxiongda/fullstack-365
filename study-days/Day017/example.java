import java.util.*;

public class HashSim {
    // 和 JDK HashMap 一样的扰动函数：把高 16 位异或到低 16 位，让高位也参与定位
    static int hash(Object key) {
        int h;
        return key == null ? 0 : (h = key.hashCode()) ^ (h >>> 16);
    }

    // 下标 = hash & (容量 - 1)，容量是 2 的幂时等价于 hash % 容量，但更快
    static int index(Object key, int cap) {
        return hash(key) & (cap - 1);
    }

    // 和 JDK 一样：把任意初始容量向上取到 2 的幂
    static int tableSizeFor(int c) {
        int n = -1 >>> Integer.numberOfLeadingZeros(c - 1);
        return n < 0 ? 1 : n + 1;
    }

    public static void main(String[] args) {
        // 1. 算出每个 key 落在哪个桶
        for (String k : List.of("java", "go", "ts")) {
            System.out.println(k + " -> 桶 " + index(k, 16));
        }

        // 2. 哈希冲突："Aa" 和 "BB" 的 hashCode 相同，必然落进同一个桶，只能靠 equals 区分
        System.out.println("Aa 和 BB 同桶: " + (index("Aa", 16) == index("BB", 16)));
        Map<String, Integer> m = new HashMap<>();
        m.put("Aa", 1);
        m.put("BB", 2);
        System.out.println("冲突也不会覆盖: " + m.get("Aa") + " " + m.get("BB"));

        // 3. 容量一定是 2 的幂
        System.out.println("tableSizeFor: 10->" + tableSizeFor(10) + " 16->" + tableSizeFor(16) + " 17->" + tableSizeFor(17));

        // 4. 扩容 16 -> 32：不用重新算 hash，看 (hash & 16) 这一位，0 留原位，1 去"原位 + 16"
        for (int k : new int[]{5, 21, 37, 53}) {
            String where = (hash(k) & 16) == 0 ? "原位" : "原位+16";
            System.out.println(k + ": 桶 " + index(k, 16) + " -> " + index(k, 32) + "（" + where + "）");
        }

        // 5. 什么时候扩容：元素个数 > 容量 × 0.75（负载因子）
        int cap = 16, resizes = 0;
        StringBuilder path = new StringBuilder("16");
        for (int size = 1; size <= 100; size++) {
            if (size > cap * 0.75) {
                cap <<= 1;
                resizes++;
                path.append(" -> ").append(cap);
            }
        }
        System.out.println("默认构造放 100 个: 扩容 " + resizes + " 次 " + path);

        // 6. 预估容量：要放 1000 个，传 1000 / 0.75 + 1，才能一次都不扩容
        int init = (int) (1000 / 0.75f + 1);
        System.out.println("new HashMap<>(" + init + ") 实际容量 " + tableSizeFor(init) + "，阈值 " + (int) (tableSizeFor(init) * 0.75));

        // 7. 树化的两个条件
        System.out.println("链表长度 >= 8 且 数组容量 >= 64 才转红黑树，否则优先扩容；树节点 <= 6 退回链表");
    }
}
