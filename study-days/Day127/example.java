public class Day127Adapter {
    interface Client { String chat(String prompt); }
    static class Cheap implements Client { public String chat(String p) { return "cheap:" + p.length(); } }
    static class Flagship implements Client { public String chat(String p) { return "flagship:" + p.length(); } }

    static String call(Client client, String prompt) {
        return "model=" + client.getClass().getSimpleName() + " reply=" + client.chat(prompt);
    }

    public static void main(String[] args) {
        System.out.println(call(new Cheap(), "你好"));
        System.out.println(call(new Flagship(), "帮我分析 140 万用户的缓存命中率"));
        System.out.println("contract: {model, messages, stream, tools} -> {content, usage, finish_reason}");
    }
}
