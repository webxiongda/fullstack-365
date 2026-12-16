import java.util.*;
import java.util.concurrent.CopyOnWriteArrayList;

public class IterDemo {
    public static void main(String[] args) {
        // 1. 坑：增强 for 里直接 list.remove → 迭代器发现 modCount 变了，抛 CME（fail-fast）
        List<String> list = new ArrayList<>(List.of("a", "b", "c", "d"));
        try {
            for (String s : list) {
                if (s.equals("a")) list.remove(s);
            }
        } catch (ConcurrentModificationException e) {
            System.out.println("CME：遍历时集合被修改");
        }

        // 2. 更隐蔽：删的是倒数第二个元素时不报错，但最后一个元素根本没被遍历到
        List<String> l2 = new ArrayList<>(List.of("a", "b", "c"));
        List<String> seen = new ArrayList<>();
        for (String s : l2) {
            seen.add(s);
            if (s.equals("b")) l2.remove(s);
        }
        System.out.println("没报错，但只看到 " + seen + "，剩下 " + l2);

        // 3. 正确做法一：用迭代器自己的 remove，它会同步 expectedModCount
        List<Integer> nums = new ArrayList<>(List.of(1, 2, 3, 4, 5, 6));
        Iterator<Integer> it = nums.iterator();
        while (it.hasNext()) {
            if (it.next() % 2 == 0) it.remove();
        }
        System.out.println("删偶数 " + nums);
        // 正确做法二：removeIf，一行搞定
        nums.removeIf(n -> n > 3);
        System.out.println("删大于 3 " + nums);

        // 4. CopyOnWriteArrayList（fail-safe）：遍历的是快照，边遍历边加不报错，也看不到新元素
        List<String> cow = new CopyOnWriteArrayList<>(List.of("x", "y"));
        int loops = 0;
        for (String s : cow) {
            cow.add(s + "!");
            loops++;
        }
        System.out.println("循环 " + loops + " 次，结果 " + cow);

        // 5. Collections 工具类：排序、最值、计数、反转
        List<Integer> scores = new ArrayList<>(List.of(70, 95, 82, 95, 60));
        Collections.sort(scores);
        System.out.println(scores + " max=" + Collections.max(scores) + " 95 出现 " + Collections.frequency(scores, 95) + " 次");
        Collections.reverse(scores);
        System.out.println("反转 " + scores);

        // 6. unmodifiableList 是"只读视图"，原列表改了它也会变；List.copyOf 才是真拷贝
        List<Integer> src = new ArrayList<>(List.of(1, 2));
        List<Integer> view = Collections.unmodifiableList(src);
        List<Integer> copy = List.copyOf(src);
        src.add(3);
        System.out.println("视图 " + view + " 拷贝 " + copy);
        try {
            view.add(4);
        } catch (UnsupportedOperationException e) {
            System.out.println("只读视图不能 add");
        }
    }
}
