import java.util.*;

// MySQL 补强：用版本链 + ReadView 模拟 RR 下的快照读，再看"先读后写"为什么会丢更新
public class MvccLostUpdate {
    record Version(int value, int trxId) {}                    // 每次修改留一个版本，记下是哪个事务改的
    static final Deque<Version> chain = new ArrayDeque<>();    // 版本链，头部最新
    static final Set<Integer> active = new HashSet<>();        // 还没提交的事务

    record ReadView(Set<Integer> activeIds, int maxId) {       // 快照：创建时有哪些事务没提交
        boolean visible(int trxId, int self) {
            return trxId == self || (trxId < maxId && !activeIds.contains(trxId));
        }
    }
    static int nextTrx = 100;
    static ReadView view() { return new ReadView(new HashSet<>(active), nextTrx); }

    static int snapshotRead(ReadView rv, int self) {           // 普通 SELECT：沿版本链找第一个可见的
        for (Version v : chain) if (rv.visible(v.trxId, self)) return v.value;
        throw new IllegalStateException("无可见版本");
    }
    static int currentRead() { return chain.peekFirst().value; } // UPDATE / FOR UPDATE：读最新已提交值（真实 MySQL 还会加锁等待）
    static void write(int value, int trxId) { chain.addFirst(new Version(value, trxId)); }

    public static void main(String[] args) {
        write(10, 1);                                          // 初始库存 10
        int a = nextTrx++, b = nextTrx++;                      // 事务 A=100、B=101 同时开始
        active.add(a); active.add(b);
        ReadView rvA = view(), rvB = view();                   // RR：第一次读时生成 ReadView，整个事务复用

        // 写法一：先 SELECT 再 UPDATE stock = ?（在 Java 里算好再写回）
        int readA = snapshotRead(rvA, a), readB = snapshotRead(rvB, b);
        write(readA - 1, a); active.remove(a);                 // A 写 9 并提交
        System.out.println("A 提交后，B 的快照读仍是：" + snapshotRead(rvB, b));
        write(readB - 1, b); active.remove(b);                 // B 也写 9
        System.out.println("写法一 卖出 2 件，库存 = " + currentRead() + "（丢了一次更新）");

        // 写法二：UPDATE stock = stock - 1 WHERE stock > 0，用的是当前读
        chain.clear(); write(10, 1);
        int c = nextTrx++, d = nextTrx++;
        active.add(c); active.add(d);
        write(currentRead() - 1, c); active.remove(c);
        write(currentRead() - 1, d); active.remove(d);
        System.out.println("写法二 卖出 2 件，库存 = " + currentRead());

        // 写法三：乐观锁 UPDATE ... SET stock=?, version=version+1 WHERE version=?，看影响行数
        int stock = 10, version = 0;
        int vA = version, vB = version;                       // A、B 读到同一个版本 0
        int rowsA = (vA == version) ? 1 : 0; if (rowsA == 1) { stock--; version++; }
        int rowsB = (vB == version) ? 1 : 0; if (rowsB == 1) { stock--; version++; }
        System.out.println("写法三 A 影响 " + rowsA + " 行，B 影响 " + rowsB + " 行（B 需要重试），库存 = " + stock);
    }
}
