public class Day86Index {
    static String recommend(String where, String orderBy) {
        if (where.contains("user_id") && where.contains("status") && orderBy.equals("created_at"))
            return "idx_user_status_created(user_id, status, created_at)";
        if (where.contains("tenant_id") && where.contains("created_at"))
            return "idx_tenant_created(tenant_id, created_at)";
        if (where.contains("order_no"))
            return "uk_order_no(order_no)";
        return "no index: 先补查询条件，避免全表扫描";
    }

    public static void main(String[] args) {
        System.out.println("Q1 user_id + status ORDER BY created_at -> " + recommend("user_id = ? AND status = ?", "created_at"));
        System.out.println("Q2 tenant_id + created_at range -> " + recommend("tenant_id = ? AND created_at >= ?", "created_at"));
        System.out.println("Q3 order_no lookup -> " + recommend("order_no = ?", ""));
        System.out.println("deep page: WHERE id < ? ORDER BY id DESC LIMIT 20  -- 游标翻页");
    }
}
