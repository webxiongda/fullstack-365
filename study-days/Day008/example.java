public class Bank {
    static class Account {
        private static int count = 0;
        private final String owner;
        private long balanceCents;

        Account(String owner) {
            this.owner = owner;
            count++;
        }

        void deposit(long cents) {
            if (cents <= 0) throw new IllegalArgumentException("金额必须大于 0");
            balanceCents += cents;
        }

        boolean withdraw(long cents) {
            if (cents > balanceCents) return false;
            balanceCents -= cents;
            return true;
        }

        long getBalanceCents() { return balanceCents; }
        String getOwner() { return owner; }
        static int getCount() { return count; }
    }

    public static void main(String[] args) {
        Account a = new Account("Bear");
        Account b = new Account("Panda");
        a.deposit(10_000);
        System.out.println(a.withdraw(3_000) + " " + a.getBalanceCents());
        System.out.println(a.withdraw(99_999) + " " + a.getBalanceCents());
        System.out.println(Account.getCount());
        Account c = a;
        c.deposit(1);
        System.out.println(a.getBalanceCents());
        try {
            b.deposit(-5);
        } catch (IllegalArgumentException e) {
            System.out.println(e.getMessage());
        }
    }
}
