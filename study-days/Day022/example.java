import java.io.*;
import java.util.*;

public class ExDemo {
    // 受检异常（checked）：方法签名必须写 throws，调用方必须 catch 或继续往上抛
    static String readConfig(String name) throws IOException {
        if (!name.endsWith(".yml")) throw new FileNotFoundException(name + " 不存在");
        return "port: 8080";
    }

    // 非受检异常（unchecked）：RuntimeException 的子类，编译器不强制处理
    static int parsePort(String s) {
        return Integer.parseInt(s);
    }

    // finally 一定会执行：return 的值先存起来，再执行 finally
    static int tryFinally() {
        int x = 1;
        try {
            return x;
        } finally {
            x = 2;
            System.out.println("finally 执行了, x=" + x);
        }
    }

    // 反面教材：finally 里写 return，会把 try 里的异常吞掉
    @SuppressWarnings("finally")
    static int swallow() {
        try {
            throw new IllegalStateException("真正的错误");
        } finally {
            return -1;
        }
    }

    public static void main(String[] args) {
        // 1. catch 顺序：子类在前，父类在后
        try {
            System.out.println(readConfig("app.yml"));
            readConfig("app.txt");
            System.out.println("这行不会执行");
        } catch (FileNotFoundException e) {
            System.out.println("子类先 catch: " + e.getMessage());
        } catch (IOException e) {
            System.out.println("父类兜底");
        }

        // 2. 多异常合并 catch，用 | 连接
        for (String s : List.of("80", "abc")) {
            try {
                System.out.println("端口 " + parsePort(s));
            } catch (NumberFormatException | NullPointerException e) {
                System.out.println(e.getClass().getSimpleName() + ": " + e.getMessage());
            }
        }

        // 3. finally 执行顺序：返回的是 1，不是 2
        System.out.println("返回 " + tryFinally());

        // 4. finally 里 return 吞异常
        System.out.println("swallow 返回 " + swallow() + "，异常不见了");

        // 5. 异常链：包装成新异常时把原异常作为 cause 传进去，排查时才能找到根因
        try {
            try {
                readConfig("db.txt");
            } catch (IOException e) {
                throw new RuntimeException("加载配置失败", e);
            }
        } catch (RuntimeException e) {
            System.out.println(e.getMessage() + " <- 根因 " + e.getCause().getClass().getSimpleName());
        }

        // 6. 继承关系：Throwable 下面分 Error 和 Exception
        System.out.println(new FileNotFoundException() instanceof IOException);
        System.out.println("RuntimeException 的父类: " + RuntimeException.class.getSuperclass().getSimpleName());
        System.out.println("Exception / Error 的父类: " + Exception.class.getSuperclass().getSimpleName() + " / " + Error.class.getSuperclass().getSimpleName());
    }
}
