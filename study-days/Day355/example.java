import java.util.*;

// 结构化表达自检：先结论、有分点、有收尾、时长合适（总分总）
public class AnswerShape {
    static final String[] CONCLUSION = {"结论", "我选", "我会", "核心是", "一句话"};
    static final String[] POINTS = {"第一", "第二", "第三"};
    static final String[] CLOSING = {"所以", "总结", "总的来说"};

    static boolean hasAny(String s, String[] keys) {
        for (String k : keys) if (s.contains(k)) return true;
        return false;
    }

    static void check(String label, String answer) {
        String[] sentences = answer.split("[。！？]");
        String first = sentences[0];
        String last = sentences[sentences.length - 1];
        int points = 0;
        for (String p : POINTS) if (answer.contains(p)) points++;
        double seconds = answer.length() / 200.0 * 60;   // 口语约每分钟 200 字
        System.out.println("== " + label + "（" + answer.length() + " 字，约 " + Math.round(seconds) + " 秒）");
        System.out.println("  先结论：" + (hasAny(first, CONCLUSION) && first.length() <= 40 ? "✅" : "❌ 第一句没给结论"));
        System.out.println("  有分点：" + (points >= 2 ? "✅ " + points + " 点" : "❌ 没有分点"));
        System.out.println("  有收尾：" + (hasAny(last, CLOSING) ? "✅" : "❌ 没有回扣结论"));
        System.out.println("  时长：" + (seconds <= 90 ? "✅" : "❌ 超过 90 秒，面试官会打断"));
    }

    public static void main(String[] args) {
        // 问题："你们为什么用 Redis 做分布式锁，不用 ZooKeeper？"
        String a = "这个其实挺复杂的，我们一开始也考虑过很多方案，当时团队对 ZooKeeper 不太熟，"
            + "而且 Redis 本来就有，然后我们查了一些资料，发现 Redisson 用的人挺多的，看门狗也能续期，"
            + "后来上线也没出什么大问题，就一直这么用了，当然 ZooKeeper 也有它的好处。";
        String b = "结论是我们选了 Redis，因为场景能接受极小概率的锁失效。"
            + "第一，锁只用来防重复提交，真正的兜底是数据库唯一索引。"
            + "第二，Redis 已经在用，ZooKeeper 要多维护一套集群。"
            + "第三，Redisson 看门狗解决了续期，主从切换丢锁的风险由唯一索引兜住。"
            + "所以在强一致要求更高的场景，比如库存扣减，我会换成 ZooKeeper 或数据库锁。";
        check("回答 A：想到哪说到哪", a);
        check("回答 B：总分总", b);
    }
}
