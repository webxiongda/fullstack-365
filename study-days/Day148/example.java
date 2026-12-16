import java.util.*;

public class Day148EvalSet {
    record Case(String q, String answer, List<String> gold, String kind) {}

    static int stableHash(String s) {
        return Math.floorMod(s.hashCode(), 1000003);
    }

    public static void main(String[] args) {
        List<Case> cases = List.of(
            new Case("VIP 退款多久到账？", "30 天内可退，5 个工作日到账", List.of("doc1#退款"), "单跳"),
            new Case("怎么把钱退回来", "提交退款申请后 5 个工作日到账", List.of("doc1#退款"), "口语改写"),
            new Case("YokePro 负责人所在部门报销上限", "研发部 800 元", List.of("doc2#组织", "doc3#报销"), "多跳"),
            new Case("公司年会在哪办？", "不知道", List.of(), "无答案"),
            new Case("发票多久开出", "3 个工作日", List.of("doc4#发票"), "单跳"),
            new Case("VIP 退款多久到账？", "重复题", List.of("doc1#退款"), "单跳"),
            new Case("配送范围", "全国包邮", List.of("doc9#配送"), "单跳"));
        Set<String> docs = Set.of("doc1", "doc2", "doc3", "doc4");
        Set<String> seen = new HashSet<>();
        List<String> issues = new ArrayList<>();
        for (Case c : cases) {
            if (!seen.add(c.q())) issues.add("重复题: " + c.q());
            for (String g : c.gold()) if (!docs.contains(g.split("#")[0])) issues.add("gold 不存在: " + g);
        }
        int dev = 0, test = 0;
        for (Case c : cases) {
            if (stableHash(c.q()) % 10 < 3) dev++;
            else test++;
        }
        System.out.println("cases=" + cases.size() + " issues=" + issues);
        System.out.println("dev=" + dev + " test=" + test);
    }
}
