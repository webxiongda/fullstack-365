import java.util.*;

// Feed 推拉结合：普通作者发帖"推"到粉丝收件箱；大 V 发帖只写自己的发件箱，粉丝读时再"拉"
public class FeedDemo {
    record Post(long ts, String author, String text) {}

    static final int BIG_V = 3;                                    // 粉丝数 ≥ 3 算大 V（生产上是几十万）
    static final Map<String, List<String>> fans = new HashMap<>();
    static final Map<String, List<String>> follows = new HashMap<>();
    static final Map<String, Deque<Post>> outbox = new HashMap<>(); // 发件箱：每个作者自己的帖子
    static final Map<String, Deque<Post>> inbox = new HashMap<>();  // 收件箱：推给粉丝的帖子
    static int pushWrites = 0;

    static void follow(String fan, String author) {
        fans.computeIfAbsent(author, k -> new ArrayList<>()).add(fan);
        follows.computeIfAbsent(fan, k -> new ArrayList<>()).add(author);
    }

    static boolean isBigV(String author) { return fans.getOrDefault(author, List.of()).size() >= BIG_V; }

    static void publish(Post p) {
        outbox.computeIfAbsent(p.author(), k -> new ArrayDeque<>()).addFirst(p);
        if (isBigV(p.author())) return;                            // 大 V 不写扩散，避免一次写几百万
        for (String f : fans.getOrDefault(p.author(), List.of())) { // 普通作者：写扩散到每个粉丝
            inbox.computeIfAbsent(f, k -> new ArrayDeque<>()).addFirst(p);
            pushWrites++;
        }
    }

    // 读 Feed：自己的收件箱 + 拉取关注的大 V 发件箱，按时间倒序合并，取前 n 条
    static List<String> timeline(String user, int n) {
        List<Post> all = new ArrayList<>(inbox.getOrDefault(user, new ArrayDeque<>()));
        for (String a : follows.getOrDefault(user, List.of()))
            if (isBigV(a)) outbox.get(a).stream().limit(n).forEach(all::add); // 每个大 V 只取最新 n 条
        all.sort(Comparator.comparingLong(Post::ts).reversed());
        return all.stream().limit(n).map(p -> p.ts() + " " + p.author() + "：" + p.text()).toList();
    }

    public static void main(String[] args) {
        for (String u : List.of("小明", "小红", "小刚")) follow(u, "科技博主");  // 科技博主 3 个粉丝 → 大 V
        follow("小明", "同事A");
        follow("小红", "同事A");
        System.out.println("科技博主是大 V：" + isBigV("科技博主") + "，同事A是大 V：" + isBigV("同事A"));

        publish(new Post(1001, "同事A", "今天上线了"));
        publish(new Post(1002, "科技博主", "新品发布会"));
        publish(new Post(1003, "同事A", "周末爬山"));
        publish(new Post(1004, "科技博主", "感谢大家支持"));
        System.out.println("写扩散次数：" + pushWrites + "（大 V 的 2 条帖子没有扩散）");

        System.out.println("小明的 Feed：");
        timeline("小明", 3).forEach(s -> System.out.println("  " + s));
        System.out.println("小刚的 Feed：");
        timeline("小刚", 3).forEach(s -> System.out.println("  " + s));
    }
}
