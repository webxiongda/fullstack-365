import java.util.PriorityQueue;

public class Day303Heap {
    static int kthLargest(int[] a, int k) {
        PriorityQueue<Integer> heap = new PriorityQueue<>();
        for (int x : a) {
            heap.add(x);
            if (heap.size() > k) heap.poll();
        }
        return heap.peek();
    }

    public static void main(String[] args) {
        int[] a = {3, 2, 1, 5, 6, 4};
        System.out.println("k=2 -> " + kthLargest(a, 2));
        System.out.println("k=3 -> " + kthLargest(a, 3));
        System.out.println("top3: 6,5,4");
    }
}
