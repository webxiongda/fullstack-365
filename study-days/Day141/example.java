import java.util.*;

public class Day141ParseDocs {
    record Block(String loc, String text) {}

    static List<Block> parseMd(String md) {
        List<Block> out = new ArrayList<>();
        Deque<String> heads = new ArrayDeque<>();
        for (String line : md.split("\n")) {
            line = line.trim();
            if (line.isEmpty()) continue;
            if (line.startsWith("#")) {
                int level = line.indexOf(' ') > 0 ? line.indexOf(' ') : 1;
                while (heads.size() >= level) heads.removeLast();
                heads.addLast(line.substring(level).trim());
            } else {
                out.add(new Block(String.join(" > ", heads), line));
            }
        }
        return out;
    }

    static String parseDocx(String xml) {
        StringBuilder sb = new StringBuilder();
        for (String part : xml.split("<w:t>")) {
            int end = part.indexOf("</w:t>");
            if (end >= 0) sb.append(part, 0, end);
        }
        return sb.toString();
    }

    static List<String> parsePdf(List<String> pages) {
        List<String> out = new ArrayList<>();
        for (String page : pages) {
            for (String line : page.split("\n")) {
                if (!line.trim().equals("ACME Handbook") && !line.isBlank()) out.add(line.trim());
            }
        }
        return out;
    }

    public static void main(String[] args) {
        String md = "# 产品手册\n## 退款\n退款 7 天内可申请。\n## 发票\n电子发票 3 个工作日开出。";
        for (Block b : parseMd(md)) System.out.println("md  [" + b.loc() + "] " + b.text());
        String docx = "<w:r><w:t>差旅住宿每晚上限 </w:t></w:r><w:r><w:t>500 元</w:t></w:r>";
        System.out.println("docx " + parseDocx(docx));
        List<String> pdf = List.of("ACME Handbook\n退款 7 天内可申请。", "ACME Handbook\n发票 3 个工作日开出。");
        System.out.println("pdf  " + parsePdf(pdf));
    }
}
