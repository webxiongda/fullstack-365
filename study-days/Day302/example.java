public class Day302Binary {
    static int search(int[] a, int target) {
        int left = 0, right = a.length - 1;
        while (left <= right) {
            int mid = (left + right) >>> 1;
            if (a[mid] == target) return mid;
            if (a[left] <= a[mid]) {
                if (a[left] <= target && target < a[mid]) right = mid - 1;
                else left = mid + 1;
            } else {
                if (a[mid] < target && target <= a[right]) left = mid + 1;
                else right = mid - 1;
            }
        }
        return -1;
    }

    public static void main(String[] args) {
        int[] a = {4, 5, 6, 7, 0, 1, 2};
        System.out.println("target 0 -> index " + search(a, 0));
        System.out.println("target 3 -> index " + search(a, 3));
        System.out.println("target 7 -> index " + search(a, 7));
    }
}
