import java.util.*;

public class Day177Upload {
    static Map<String, String> hashToId = new LinkedHashMap<>();
    static Map<String, String> status = new LinkedHashMap<>();
    static int seq = 0;

    static String upload(String name, String content) {
        if (name.endsWith(".exe")) return "415 UNSUPPORTED_MEDIA_TYPE";
        if (content.length() > 4096) return "413 PAYLOAD_TOO_LARGE";
        String hash = Integer.toHexString(content.hashCode());
        if (hashToId.containsKey(hash)) {
            String id = hashToId.get(hash);
            return "202 {file_id:" + id + ", status:" + status.get(id) + ", dedup:true}";
        }
        String id = "f_" + (++seq);
        hashToId.put(hash, id);
        status.put(id, "pending");
        return "202 {file_id:" + id + ", status:pending, dedup:false}";
    }

    static void parse(String id, boolean ok) {
        status.put(id, "parsing");
        if (ok) {
            status.put(id, "ready");
            System.out.println("worker: " + id + " -> ready, chunks=2");
        } else {
            status.put(id, "failed");
            System.out.println("worker: " + id + " -> failed, error=OCR_TIMEOUT");
        }
    }

    public static void main(String[] args) {
        System.out.println("upload 1: " + upload("报销.md", "发票需在 30 天内提交"));
        parse("f_1", true);
        System.out.println("upload 2: " + upload("报销-副本.md", "发票需在 30 天内提交"));
        System.out.println("upload 3: " + upload("setup.exe", "MZ"));
        System.out.println("upload 4: " + upload("big.txt", "x".repeat(5000)));
        System.out.println("upload 5: " + upload("合同.pdf", "%PDF-1.4 scanned"));
        parse("f_2", false);
    }
}
