import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

public class Day169State {
    enum State { PENDING, RUNNING, WAITING_HUMAN, SUCCEEDED, FAILED, CANCELLED }

    static Map<State, Set<State>> ALLOWED = Map.of(
        State.PENDING, Set.of(State.RUNNING, State.CANCELLED),
        State.RUNNING, Set.of(State.WAITING_HUMAN, State.SUCCEEDED, State.FAILED, State.CANCELLED),
        State.WAITING_HUMAN, Set.of(State.RUNNING, State.CANCELLED),
        State.SUCCEEDED, Set.of(),
        State.FAILED, Set.of(),
        State.CANCELLED, Set.of());

    static State move(State from, State to) {
        if (!ALLOWED.get(from).contains(to)) throw new IllegalStateException(from + " -> " + to + " 不允许");
        return to;
    }

    public static void main(String[] args) {
        State state = State.PENDING;
        for (State to : List.of(State.RUNNING, State.WAITING_HUMAN, State.RUNNING, State.SUCCEEDED)) {
            state = move(state, to);
            System.out.println("state=" + state);
        }
        try {
            move(State.SUCCEEDED, State.RUNNING);
        } catch (IllegalStateException e) {
            System.out.println("reject: " + e.getMessage());
        }
        Set<String> done = new HashSet<>();
        System.out.println("idempotent first=" + done.add("run-1024:send-coupon"));
        System.out.println("idempotent second=" + done.add("run-1024:send-coupon"));
    }
}
