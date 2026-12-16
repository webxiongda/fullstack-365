import java.util.*;

// 按段落切片 + 重叠 + 元数据：先按空行切段落，段落拼到上限就出一块，下一块带上上一块的最后一段
public class Chunker {
    record Chunk(String docId, int index, String heading, String text) {
        public String toString() { return docId + "#" + index + " [" + heading + "] " + text.length() + "字 | " + text.replace("\n", " / "); }
    }

    static List<Chunk> split(String docId, String markdown, int maxChars, boolean overlap) {
        List<Chunk> chunks = new ArrayList<>();
        List<String> buf = new ArrayList<>();
        String heading = "", bufHeading = "";
        for (String para : markdown.split("\n\\s*\n")) {
            para = para.strip();
            if (para.isEmpty()) continue;
            if (para.startsWith("#")) { // 遇到新标题：先把手里的块交出去，块不跨标题
                flush(chunks, docId, bufHeading, buf);
                buf.clear();
                String[] lines = para.split("\n", 2);
                heading = lines[0].replaceFirst("^#+\\s*", "");
                if (lines.length < 2) continue;
                para = lines[1].strip();
            }
            int len = String.join("\n", buf).length();
            if (!buf.isEmpty() && len + para.length() + 1 > maxChars) {
                flush(chunks, docId, bufHeading, buf);
                String last = buf.get(buf.size() - 1);
                buf.clear();
                // 重叠：上一块的最后一段放到下一块开头，避免一句话的上下文被切断
                if (overlap && last.length() + para.length() + 1 <= maxChars) buf.add(last);
            }
            if (buf.isEmpty()) bufHeading = heading;
            buf.add(para);
        }
        flush(chunks, docId, bufHeading, buf);
        return chunks;
    }

    static void flush(List<Chunk> chunks, String docId, String heading, List<String> buf) {
        if (!buf.isEmpty()) chunks.add(new Chunk(docId, chunks.size(), heading, String.join("\n", buf)));
    }

    public static void main(String[] args) {
        String doc = """
            # 事务
            Spring 用 AOP 代理实现声明式事务。

            同一个类里方法自调用，不经过代理。

            所以自调用时事务会失效。

            # 索引
            联合索引遵循最左前缀原则。

            范围查询之后的列用不上索引。
            """;
        System.out.println("== 不重叠 maxChars=45 ==");
        split("tx.md", doc, 45, false).forEach(System.out::println);
        System.out.println("== 重叠 maxChars=45 ==");
        split("tx.md", doc, 45, true).forEach(System.out::println);
        System.out.println("== 太大 maxChars=200 ==");
        split("tx.md", doc, 200, true).forEach(System.out::println);
    }
}
