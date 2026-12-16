import java.util.*;

// 下单 = 扣库存 + 扣余额 + 发优惠券。模拟某一步失败时，四种分布式事务方案各自怎么收场
public class TxPatterns {
    static Map<String, Integer> db = new LinkedHashMap<>();
    static { db.put("余额", 100); db.put("冻结余额", 0); } // 用 LinkedHashMap 保证打印顺序固定
    static void log(String s) { System.out.println("  " + s); }

    // 1) 2PC：协调者先问所有参与者"能不能提交"，有一个说不行就全部回滚
    static void twoPC(boolean couponOk) {
        System.out.println("[2PC]");
        Map<String, Boolean> votes = new LinkedHashMap<>();
        votes.put("库存服务", true); votes.put("账户服务", true); votes.put("优惠券服务", couponOk);
        votes.forEach((k, v) -> log("prepare " + k + " → " + (v ? "YES（锁住资源等待）" : "NO")));
        boolean all = votes.values().stream().allMatch(b -> b);
        log(all ? "全部 YES → commit" : "有人 NO → 全部 rollback，资源锁到此刻才释放");
    }

    // 2) TCC：Try 预留资源，Confirm 真正扣，Cancel 释放预留；业务自己写三个方法
    static void tcc(boolean couponOk) {
        System.out.println("[TCC]");
        db.merge("余额", -30, Integer::sum); db.merge("冻结余额", 30, Integer::sum);
        log("Try 账户：冻结 30 → " + db);
        if (!couponOk) {
            log("Try 优惠券失败 → 调 Cancel");
            db.merge("余额", 30, Integer::sum); db.merge("冻结余额", -30, Integer::sum);
            log("Cancel 账户：解冻 30 → " + db);
        }
    }

    // 3) Saga：每步直接提交，失败时按相反顺序执行补偿动作
    static void saga(int failAt) {
        System.out.println("[Saga]");
        List<String> steps = List.of("扣库存", "扣余额", "发优惠券");
        List<String> undo = List.of("加回库存", "退回余额", "收回优惠券");
        Deque<Integer> done = new ArrayDeque<>();
        for (int i = 0; i < steps.size(); i++) {
            if (i == failAt) { log(steps.get(i) + " 失败，开始补偿"); break; }
            log(steps.get(i) + " 已提交"); done.push(i);
        }
        while (!done.isEmpty()) log("补偿：" + undo.get(done.pop()));
    }

    // 4) 本地消息表：订单和消息在同一个本地事务里写入，定时任务反复投递，消费方按消息 ID 去重
    static void localMessage() {
        System.out.println("[本地消息表]");
        Map<String, String> msgTable = new LinkedHashMap<>();
        msgTable.put("msg-1", "待发送");
        log("本地事务：插入订单 + 插入 msg-1，一起提交");
        Set<String> consumed = new HashSet<>();
        int[] failTimes = {2}; // 前 2 次投递网络超时
        for (int round = 1; msgTable.containsValue("待发送"); round++) {
            if (failTimes[0]-- > 0) { log("第 " + round + " 次投递超时，稍后重试"); continue; }
            boolean first = consumed.add("msg-1");
            log("第 " + round + " 次投递成功，消费方" + (first ? "发券" : "已处理过，跳过"));
            msgTable.put("msg-1", "已发送");
        }
        log("重复投递一次：" + (consumed.add("msg-1") ? "又发了券（错误）" : "去重，不重复发券"));
    }

    public static void main(String[] args) {
        twoPC(false);
        tcc(false);
        saga(2);
        localMessage();
    }
}
