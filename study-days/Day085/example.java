import java.util.List;

public class Day85Contract {
    static String mask(String phone) {
        return phone.substring(0, 3) + "****" + phone.substring(7);
    }

    public static void main(String[] args) {
        var q = new PageQuery(2, 20);
        var o = new OrderView("A1024", "PAID", 12900);
        System.out.println("GET /api/orders?page=" + q.page() + "&size=" + q.size());
        System.out.println("200 {id:" + o.id() + ", status:" + o.status() + ", amountFen:" + o.amountFen() + "}");
        System.out.println("401 {code:UNAUTHORIZED, message:请先登录}");
        System.out.println("403 {code:FORBIDDEN, message:无权访问该订单}");
        System.out.println("409 {code:DUPLICATE_REQUEST, message:请求已处理}");
        System.out.println("phone: " + mask("13812345678"));
        try {
            new PageQuery(0, 20);
        } catch (IllegalArgumentException e) {
            System.out.println("422 " + e.getMessage());
        }
    }
}

record PageQuery(int page, int size) {
    PageQuery {
        if (page < 1 || size < 1 || size > 100) throw new IllegalArgumentException("page >= 1, 1 <= size <= 100");
    }
}

record OrderView(String id, String status, int amountFen) {}
