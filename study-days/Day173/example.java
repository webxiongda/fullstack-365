import java.util.List;

public class Day173Eval {
    record Case(String id, boolean success, boolean rightTool) {}

    public static void main(String[] args) {
        var cases = List.of(
            new Case("c1", true, true),
            new Case("c2", true, false),
            new Case("c3", false, true),
            new Case("c4", true, true),
            new Case("c5", false, false));
        long ok = cases.stream().filter(Case::success).count();
        long tool = cases.stream().filter(Case::rightTool).count();
        System.out.printf("task success: %d/%d = %.0f%%%n", ok, cases.size(), ok * 100.0 / cases.size());
        System.out.printf("tool accuracy: %d/%d = %.0f%%%n", tool, cases.size(), tool * 100.0 / cases.size());
        System.out.println("failed cases: c3,c5 -> 进回归集");
    }
}
