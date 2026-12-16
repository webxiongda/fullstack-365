import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.zip.CRC32;

// 三种负载均衡算法：轮询、平滑加权轮询（Nginx 的做法）、带虚拟节点的一致性哈希
public class LoadBalance {
    // 1. 轮询：下标 % 节点数
    static int rr = 0;
    static String roundRobin(List<String> nodes) { return nodes.get(rr++ % nodes.size()); }

    // 2. 平滑加权轮询：每轮 current += weight，选最大的，被选中的再减去总权重
    static String[] names = {"A", "B", "C"};
    static int[] weight = {5, 1, 1}, current = new int[3];
    static String smoothWeighted() {
        int total = 0, best = 0;
        for (int i = 0; i < names.length; i++) {
            current[i] += weight[i];
            total += weight[i];
            if (current[i] > current[best]) best = i;
        }
        current[best] -= total;
        return names[best];
    }

    // 3. 一致性哈希：节点和 key 都映射到 0～2^32 的环上，key 顺时针找第一个节点
    static long hash(String s) {
        CRC32 crc = new CRC32(); // 用 CRC32 保证每次运行结果一样（不用 hashCode）
        crc.update(s.getBytes(StandardCharsets.UTF_8));
        return crc.getValue();
    }
    static TreeMap<Long, String> ring(List<String> nodes, int vnodes) {
        TreeMap<Long, String> r = new TreeMap<>();
        for (String n : nodes) for (int i = 0; i < vnodes; i++) r.put(hash(n + "#" + i), n);
        return r;
    }
    static String locate(TreeMap<Long, String> r, String key) {
        Map.Entry<Long, String> e = r.ceilingEntry(hash(key));
        return (e != null ? e : r.firstEntry()).getValue(); // 走到环尾就绕回开头
    }

    public static void main(String[] args) {
        List<String> nodes = List.of("A", "B", "C");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 6; i++) sb.append(roundRobin(nodes));
        System.out.println("轮询     " + sb);

        sb.setLength(0);
        for (int i = 0; i < 7; i++) sb.append(smoothWeighted());
        System.out.println("平滑加权 " + sb + "（权重 5:1:1，A 不会连着 5 次）");

        // 一致性哈希：10000 个 key，先 3 个节点，再加 1 个节点
        List<String> keys = new ArrayList<>();
        for (int i = 0; i < 10000; i++) keys.add("user:" + i);
        TreeMap<Long, String> r3 = ring(nodes, 150);
        TreeMap<Long, String> r4 = ring(List.of("A", "B", "C", "D"), 150);
        Map<String, Integer> dist = new TreeMap<>();
        int moved = 0, movedToD = 0;
        for (String k : keys) {
            String before = locate(r3, k), after = locate(r4, k);
            dist.merge(after, 1, Integer::sum);
            if (!before.equals(after)) { moved++; if (after.equals("D")) movedToD++; }
        }
        System.out.println("加节点后分布 " + dist);
        System.out.println("迁移 key " + moved + " 个，其中迁到 D 的 " + movedToD + " 个");

        // 对比：普通取模 hash % N，节点数从 3 变 4
        int modMoved = 0;
        for (String k : keys) if (hash(k) % 3 != hash(k) % 4) modMoved++;
        System.out.println("取模迁移 key " + modMoved + " 个");
    }
}
