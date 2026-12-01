package br.com.monkeygravity;

import java.security.SecureRandom;
import java.util.*;
import org.springframework.web.socket.WebSocketSession;

final class GameRoom {
    static final double STEP = 1d / 60;
    private static final long RESERVATION_MS = 120_000;
    private static final String CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    static final class Slot {
        final String token;
        final String name;
        WebSocketSession socket;
        long expires;

        Slot(String token, String name) {
            this.token = token;
            this.name = name;
        }
    }

    final String code;
    final Slot[] slots = new Slot[2];
    final GameEngine.Input[] inputs = {new GameEngine.Input(), new GameEngine.Input()};
    GameEngine game;
    int revision;
    int unlocked;
    int failureSteps;

    GameRoom(String code) {
        this.code = code;
        game = new GameEngine(List.of("Azul", "Vermelho"));
        resetInputs();
    }

    static String newCode() {
        StringBuilder result = new StringBuilder(6);
        for (int i = 0; i < 6; i++)
            result.append(CODE_ALPHABET.charAt(RANDOM.nextInt(CODE_ALPHABET.length())));
        return result.toString();
    }

    static String newToken() {
        byte[] bytes = new byte[24];
        RANDOM.nextBytes(bytes);
        return HexFormat.of().formatHex(bytes);
    }

    boolean ready() {
        return Arrays.stream(slots).allMatch(slot -> slot != null && slot.socket != null && slot.socket.isOpen());
    }

    String attach(int id, WebSocketSession socket, String name) {
        Slot slot = slots[id];
        if (slot == null) {
            slot = new Slot(newToken(), name);
            slots[id] = slot;
        }
        slot.socket = socket;
        game.players.get(id).name = slot.name;
        resetInputs();
        return slot.token;
    }

    void detach(int id, WebSocketSession socket, boolean leaving, long now) {
        Slot slot = slots[id];
        if (slot == null || slot.socket != socket) return;
        if (leaving) slots[id] = null;
        else {
            slot.socket = null;
            slot.expires = now + RESERVATION_MS;
        }
        resetInputs();
    }

    void resetInputs() {
        revision++;
        for (GameEngine.Input input : inputs) input.clear();
    }

    void start(int index) {
        resetInputs();
        game.start(index);
    }

    void command(int id, Map<String, Object> message) {
        if (!ready() || integer(message.get("revision")) != revision) return;
        String type = string(message.get("type"));
        int index = game.phase == null ? -1 : game.phase.index;
        switch (type) {
            case "input" -> {
                Object axisValue = message.get("axis");
                Object jumpHeldValue = message.get("jumpHeld");
                if (!"playing".equals(game.state) || !(axisValue instanceof Number axis)
                        || !(axis.intValue() == -1 || axis.intValue() == 0 || axis.intValue() == 1)
                        || axis.doubleValue() != axis.intValue() || !(jumpHeldValue instanceof Boolean))
                    return;
                GameEngine.Input input = inputs[id];
                input.axis = axis.intValue();
                input.jumpHeld = (Boolean) jumpHeldValue;
                input.jump |= Boolean.TRUE.equals(message.get("jump"));
                input.act |= Boolean.TRUE.equals(message.get("act"));
                if (Boolean.TRUE.equals(message.get("clear"))) input.clear();
            }
            case "start" -> {
                Object requested = message.get("index");
                if (!"failed".equals(game.state) && requested instanceof Number number
                        && number.doubleValue() == number.intValue()
                        && number.intValue() >= 0 && number.intValue() <= unlocked)
                    start(number.intValue());
            }
            case "restart" -> {
                if ("playing".equals(game.state) || "paused".equals(game.state)) start(index);
            }
            case "pause" -> {
                if ("playing".equals(game.state) || "paused".equals(game.state)) {
                    game.state = "playing".equals(game.state) ? "paused" : "playing";
                    resetInputs();
                }
            }
            case "next" -> {
                if ("complete".equals(game.state) && index < GameEngine.LEVEL_COUNT - 1) start(index + 1);
            }
            case "newMission" -> {
                if ("complete".equals(game.state) && index == GameEngine.LEVEL_COUNT - 1) {
                    unlocked = 0;
                    failureSteps = 0;
                    game = new GameEngine(List.of(slots[0].name, slots[1].name));
                    resetInputs();
                    start(0);
                }
            }
            default -> { }
        }
    }

    void step() {
        if (!ready()) return;
        if ("failed".equals(game.state)) {
            if (--failureSteps == 0) start(game.phase.index);
            return;
        }
        if (!"playing".equals(game.state)) return;
        game.step(inputs, STEP);
        if ("failed".equals(game.state)) {
            failureSteps = 45;
            resetInputs();
        } else if ("complete".equals(game.state)) {
            unlocked = Math.max(unlocked, Math.min(game.phase.index + 1, GameEngine.LEVEL_COUNT - 1));
            resetInputs();
        }
        for (GameEngine.Input input : inputs) {
            input.jump = false;
            input.act = false;
        }
    }

    boolean expire(long now) {
        for (int i = 0; i < slots.length; i++) {
            Slot slot = slots[i];
            if (slot != null && slot.socket == null && slot.expires <= now) slots[i] = null;
        }
        return Arrays.stream(slots).allMatch(Objects::isNull);
    }

    Map<String, Object> snapshot() {
        List<Object> members = new ArrayList<>(2);
        for (Slot slot : slots)
            members.add(slot == null ? null : map("name", slot.name,
                    "connected", slot.socket != null && slot.socket.isOpen()));
        return map("type", "state", "code", code, "revision", revision,
                "status", game.state, "unlocked", unlocked, "ready", ready(),
                "members", members, "game", game.json());
    }

    private static int integer(Object value) {
        if (!(value instanceof Number number) || number.doubleValue() != number.intValue()) return Integer.MIN_VALUE;
        return number.intValue();
    }

    private static String string(Object value) { return value instanceof String text ? text : ""; }
    private static Map<String, Object> map(Object... pairs) {
        Map<String, Object> result = new LinkedHashMap<>();
        for (int i = 0; i < pairs.length; i += 2) result.put((String) pairs[i], pairs[i + 1]);
        return result;
    }
}
