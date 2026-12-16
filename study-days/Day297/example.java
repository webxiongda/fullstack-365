public class Day297List {
    static class Node {
        int value;
        Node next;
        Node(int value) { this.value = value; }
    }

    static Node reverse(Node head) {
        Node prev = null;
        while (head != null) {
            Node next = head.next;
            head.next = prev;
            prev = head;
            head = next;
        }
        return prev;
    }

    static boolean hasCycle(Node head) {
        Node slow = head, fast = head;
        while (fast != null && fast.next != null) {
            slow = slow.next;
            fast = fast.next.next;
            if (slow == fast) return true;
        }
        return false;
    }

    static String show(Node head) {
        StringBuilder out = new StringBuilder();
        while (head != null) {
            out.append(head.value);
            if (head.next != null) out.append("->");
            head = head.next;
        }
        return out.toString();
    }

    public static void main(String[] args) {
        Node head = new Node(1);
        head.next = new Node(2);
        head.next.next = new Node(3);
        System.out.println("reverse=" + show(reverse(head)));
        Node a = new Node(1), b = new Node(2);
        a.next = b;
        b.next = a;
        System.out.println("cycle=" + hasCycle(a));
        System.out.println("no cycle=" + hasCycle(new Node(1)));
    }
}
