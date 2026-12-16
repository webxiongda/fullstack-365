import java.util.List;

public class Day170Tools {
    enum Level { READ_ONLY, WRITE, DANGEROUS }
    record Tool(String name, Level level) {}

    static String call(Tool tool, boolean approved) {
        if (tool.level() == Level.DANGEROUS && !approved) return "PAUSED: " + tool.name() + " 需要人工确认";
        return "OK: " + tool.name();
    }

    public static void main(String[] args) {
        var tools = List.of(
            new Tool("queryOrder", Level.READ_ONLY),
            new Tool("updateAddress", Level.WRITE),
            new Tool("refund", Level.DANGEROUS));
        for (Tool tool : tools) System.out.println(call(tool, false));
        System.out.println(call(tools.get(2), true));
        System.out.println("audit: queryOrder,updateAddress,refund");
    }
}
