public class Day129Route {
    static String route(String q) {
        return q.length() > 10 || q.contains("推理") ? "flagship" : "cheap";
    }

    static String call(String model, boolean fail) {
        if (fail) throw new RuntimeException(model + " unavailable");
        return model + " answer";
    }

    public static void main(String[] args) {
        for (String q : new String[]{"你好", "帮我推理一下 140 万用户缓存方案"}) {
            String model = route(q);
            try {
                System.out.println(q + " -> " + model + " -> " + call(model, model.equals("flagship")));
            } catch (RuntimeException e) {
                System.out.println(q + " -> fallback -> " + call("cheap", false));
            }
        }
    }
}
