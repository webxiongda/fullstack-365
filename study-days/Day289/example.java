import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;

// 大文件上传：整文件哈希做秒传 → 切片上传 → 服务端记录已传分片实现断点续传 → 合并后校验哈希
public class ChunkUpload {
    static final int CHUNK = 8;                                    // 演示用 8 字节一片，生产上 5～10 MB
    static final Map<String, String> fileStore = new HashMap<>();  // 哈希 → 对象存储路径（已存在的文件）
    static final Map<String, TreeMap<Integer, byte[]>> parts = new HashMap<>(); // 上传中的分片

    static String sha256(byte[] data) throws Exception {
        byte[] d = MessageDigest.getInstance("SHA-256").digest(data);
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 6; i++) sb.append(String.format("%02x", d[i])); // 演示只取前 12 位，生产用完整 64 位
        return sb.toString();
    }

    // 第一步：客户端先报哈希，服务端回答"秒传"或"还缺哪些分片"
    static List<Integer> prepare(String hash, int total) {
        if (fileStore.containsKey(hash)) return List.of();         // 秒传：别人传过同样的文件
        Set<Integer> done = parts.computeIfAbsent(hash, k -> new TreeMap<>()).keySet();
        List<Integer> missing = new ArrayList<>();
        for (int i = 0; i < total; i++) if (!done.contains(i)) missing.add(i);
        return missing;
    }

    static void uploadPart(String hash, int idx, byte[] data) { parts.get(hash).put(idx, data); }

    static boolean merge(String hash) throws Exception {
        var buf = new java.io.ByteArrayOutputStream();
        for (byte[] p : parts.get(hash).values()) buf.write(p);       // TreeMap 保证按分片序号拼接
        boolean ok = sha256(buf.toByteArray()).equals(hash);         // 合并后重新算哈希，防止分片损坏
        if (ok) { fileStore.put(hash, "oss://kb/" + hash); parts.remove(hash); }
        return ok;
    }

    public static void main(String[] args) throws Exception {
        byte[] file = "Fullstack365-system-design-notes-v1".getBytes(StandardCharsets.UTF_8);
        int total = (file.length + CHUNK - 1) / CHUNK;               // 向上取整
        String hash = sha256(file);
        System.out.println("文件 " + file.length + " 字节，切成 " + total + " 片，哈希 " + hash);

        List<Integer> todo = prepare(hash, total);
        System.out.println("第一次 prepare，需要上传：" + todo);
        for (int i : todo) {
            if (i == 3) { System.out.println("上传第 3 片时断网了"); break; }
            uploadPart(hash, i, Arrays.copyOfRange(file, i * CHUNK, Math.min(file.length, (i + 1) * CHUNK)));
        }
        todo = prepare(hash, total);                                   // 恢复网络后重新问一次
        System.out.println("断点续传，只需补传：" + todo);
        for (int i : todo) uploadPart(hash, i, Arrays.copyOfRange(file, i * CHUNK, Math.min(file.length, (i + 1) * CHUNK)));
        System.out.println("合并校验：" + (merge(hash) ? "通过，存到 " + fileStore.get(hash) : "失败"));

        // 另一个用户上传同一份文件：哈希相同，直接秒传
        System.out.println("同文件再传：" + (prepare(hash, total).isEmpty() ? "秒传，0 字节上传" : "需要上传"));
        byte[] other = "Fullstack365-system-design-notes-v2".getBytes(StandardCharsets.UTF_8);
        System.out.println("改了 1 个字的文件：哈希 " + sha256(other) + "，需要上传 " + prepare(sha256(other), total));
    }
}
