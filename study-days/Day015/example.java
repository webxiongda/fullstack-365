import java.util.*;

public class ListDemo {
    public static void main(String[] args) {
        // 1. ArrayList：底层是数组，按下标取 O(1)，中间插入要把后面的元素整体后移
        List<String> arr = new ArrayList<>(List.of("A", "B", "C"));
        arr.add(1, "X");
        System.out.println(arr + " get(2)=" + arr.get(2));

        // 2. LinkedList：双向链表，同时实现了 Deque，可以当队列 / 栈用
        Deque<String> queue = new LinkedList<>();
        queue.offerLast("任务1");
        queue.offerLast("任务2");
        queue.offerFirst("加急");
        System.out.println("出队 " + queue.pollFirst() + "，剩下 " + queue);

        // 3. 扩容规则：新容量 = 旧容量 + 旧容量 / 2（1.5 倍），每次都要复制整个数组
        int cap = 10, times = 0;
        StringBuilder path = new StringBuilder("10");
        while (cap < 100) {
            cap = cap + (cap >> 1);
            times++;
            path.append(" -> ").append(cap);
        }
        System.out.println("放 100 个元素扩容 " + times + " 次: " + path);

        // 4. 坑：Arrays.asList 是定长的，能 set 不能 add
        List<Integer> fixed = Arrays.asList(1, 2, 3);
        try {
            fixed.add(4);
        } catch (UnsupportedOperationException e) {
            System.out.println("Arrays.asList 不能 add");
        }
        fixed.set(0, 9);
        System.out.println(fixed);

        // 5. 坑：List.of 完全不可变，连 set 都不行
        List<Integer> immutable = List.of(1, 2, 3);
        try {
            immutable.set(0, 9);
        } catch (UnsupportedOperationException e) {
            System.out.println("List.of 不可变");
        }

        // 6. 坑：subList 是原列表的"视图"，改它就是改原列表
        List<Integer> nums = new ArrayList<>(List.of(1, 2, 3, 4, 5));
        List<Integer> sub = nums.subList(1, 3);
        sub.set(0, 20);
        System.out.println(nums + " " + sub);

        // 7. 坑：remove(int) 按下标删，remove(Object) 按值删
        nums.remove(Integer.valueOf(20));
        nums.remove(0);
        System.out.println(nums);

        // 8. contains / indexOf 要从头扫，是 O(n)，大量查找请换 HashSet
        System.out.println(nums.contains(5) + " " + nums.indexOf(5));
    }
}
