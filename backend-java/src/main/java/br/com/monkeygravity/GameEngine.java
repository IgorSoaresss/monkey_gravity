package br.com.monkeygravity;

import java.util.*;

final class GameEngine {
    static final int WIDTH = 1280;
    static final int HEIGHT = 520;
    static final int FLOOR = 480;
    static final int CEILING = 32;
    static final int LEVEL_COUNT = 5;
    private static final double SPEED = 260;
    private static final double ACCELERATION = 2400;
    private static final double DRAG = 3100;
    private static final double GRAVITY = 1500;
    private static final double JUMP = 560;
    private static final double FALL = 760;
    private static final double COYOTE = .1;
    private static final double BUFFER = .12;
    private static final List<LevelData> LEVELS = levels();

    static final class Player {
        final int id;
        String name;
        double x, y, w = 30, h = 46, vx, vy, g, facing, walk, coyote, buffer;
        boolean grounded;

        Player(int id, String name) {
            this.id = id;
            this.name = name;
            reset();
        }

        void reset() {
            x = 120;
            y = id == 1 ? CEILING : FLOOR - h;
            vx = 0;
            vy = 0;
            g = id == 1 ? -1 : 1;
            grounded = true;
            facing = 1;
            walk = 0;
            coyote = COYOTE;
            buffer = 0;
        }

        Map<String, Object> json() {
            return map("id", id, "nome", name, "w", w, "h", h, "x", x, "y", y,
                    "vx", vx, "vy", vy, "g", g, "grounded", grounded,
                    "facing", facing, "walk", walk, "coyote", coyote, "buffer", buffer);
        }
    }

    private record Rect(double x, double y, double w, double h) {
        Map<String, Object> json() {
            return map("x", x, "y", y, "w", w, "h", h);
        }
    }

    private static final class Plate {
        final String id;
        final double x, face, surface, y, w = 64, h = 8;
        final boolean core;
        boolean active;
        Player owner;

        Plate(String id, double x, double face, boolean core, double surface) {
            this.id = id;
            this.x = x;
            this.face = face;
            this.core = core;
            this.surface = surface;
            this.y = face == 1 ? surface - 8 : surface;
        }

        void update(List<Player> players) {
            owner = players.stream().filter(p -> p.g == face && p.grounded
                    && p.x + p.w > x + 5 && p.x < x + w - 5
                    && Math.abs((face == 1 ? p.y + p.h : p.y) - surface) < 2)
                    .findFirst().orElse(null);
            active = owner != null;
        }

        Map<String, Object> json() {
            return map("id", id, "x", x, "face", face, "core", core, "surface", surface,
                    "y", y, "w", w, "h", h, "active", active);
        }
    }

    private static final class Gate {
        final String id, plate;
        final double x, face, y, w = 26, h = 100;
        boolean open, latched;

        Gate(String id, double x, double face, String plate) {
            this.id = id;
            this.x = x;
            this.face = face;
            this.plate = plate;
            this.y = face == 1 ? FLOOR - 100 : CEILING;
        }

        void update(List<Plate> plates, List<Player> players, boolean signal) {
            if (open && players.stream().anyMatch(p -> p.g == face && p.x > x + w + 2))
                latched = true;
            boolean plateActive = plates.stream().anyMatch(p -> p.id.equals(plate) && p.active);
            if (latched || signal || plateActive) open = true;
            else if (players.stream().noneMatch(p -> overlaps(p.x, p.y, p.w, p.h, x, y, w, h)))
                open = false;
        }

        Map<String, Object> json() {
            return map("id", id, "x", x, "face", face, "plate", plate, "y", y,
                    "w", w, "h", h, "open", open, "latched", latched);
        }
    }

    private static final class Terminal {
        final String id, mode;
        final double x, face, surface, y, w = 44, h = 44;
        boolean active;

        Terminal(String id, double x, double face, String mode, double surface) {
            this.id = id;
            this.x = x;
            this.face = face;
            this.mode = mode;
            this.surface = surface;
            this.y = face == 1 ? surface - 44 : surface;
        }

        boolean near(Player p) {
            return p.grounded && p.g == face
                    && Math.abs(p.x + p.w / 2 - (x + w / 2)) < 60
                    && Math.abs((face == 1 ? p.y + p.h : p.y) - surface) < 3;
        }

        Map<String, Object> json(Integer nearby) {
            Map<String, Object> result = map("id", id, "x", x, "face", face, "mode", mode,
                    "surface", surface, "y", y, "w", w, "h", h, "active", active);
            if (nearby != null) result.put("nearby", nearby);
            return result;
        }
    }

    private static final class Hazard {
        final double x, w, face, y, h = 12;
        Hazard(double x, double face, double w) {
            this.x = x;
            this.face = face;
            this.w = w;
            this.y = face == 1 ? FLOOR - 12 : CEILING;
        }
        Map<String, Object> json() { return map("x", x, "w", w, "face", face, "y", y, "h", h); }
    }

    private static final class Exit {
        final int id;
        final double face, x = 1150, y, w = 84, h = 94;
        Exit(int id, double face) {
            this.id = id;
            this.face = face;
            this.y = face == 1 ? FLOOR - 94 : CEILING;
        }
        boolean contains(Player p) {
            return p.id == id && p.g == face && p.grounded
                    && overlaps(p.x, p.y, p.w, p.h, x, y, w, h);
        }
        Map<String, Object> json() {
            return map("id", id, "face", face, "x", x, "y", y, "w", w, "h", h);
        }
    }

    private static final class LevelData {
        final String name, subtitle, hint, decor;
        final List<Double> exitFaces;
        final List<Object[]> terminals, plates, gates, hazards, blocks, struts;
        final boolean sync, core;
        LevelData(String name, String subtitle, String hint, String decor, List<Double> exitFaces,
                  List<Object[]> terminals, List<Object[]> plates, List<Object[]> gates,
                  List<Object[]> hazards, List<Object[]> blocks, List<Object[]> struts,
                  boolean sync, boolean core) {
            this.name = name; this.subtitle = subtitle; this.hint = hint; this.decor = decor;
            this.exitFaces = exitFaces; this.terminals = terminals; this.plates = plates;
            this.gates = gates; this.hazards = hazards; this.blocks = blocks; this.struts = struts;
            this.sync = sync; this.core = core;
        }
    }

    static final class Phase {
        final int index;
        final LevelData data;
        final List<Rect> platforms = new ArrayList<>();
        final List<Plate> plates = new ArrayList<>();
        final List<Gate> gates = new ArrayList<>();
        final List<Terminal> terminals = new ArrayList<>();
        final List<Hazard> hazards = new ArrayList<>();
        final List<Exit> exits = new ArrayList<>();
        boolean restored, synchronizedPlates;
        double coreTime, exitTime, cooldown, syncTime;

        Phase(int index) {
            this.index = index;
            data = LEVELS.get(index);
            platforms.add(new Rect(0, 0, WIDTH, CEILING));
            platforms.add(new Rect(0, FLOOR, WIDTH, HEIGHT - FLOOR));
            platforms.add(new Rect(0, 0, 24, HEIGHT));
            platforms.add(new Rect(WIDTH - 24, 0, 24, HEIGHT));
            for (Object[] b : data.blocks) platforms.add(rect(b));
            for (int i = 0; i < data.plates.size(); i++) {
                Object[] p = data.plates.get(i);
                double face = n(p[1]);
                plates.add(new Plate("plate" + i, n(p[0]), face,
                        p.length > 2 && Boolean.TRUE.equals(p[2]),
                        p.length > 3 ? n(p[3]) : face == 1 ? FLOOR : CEILING));
            }
            for (int i = 0; i < data.gates.size(); i++) {
                Object[] g = data.gates.get(i);
                Object target = g[2];
                String key = target instanceof Number ? "plate" + ((Number) target).intValue() : target.toString();
                gates.add(new Gate("gate" + i, n(g[0]), n(g[1]), key));
            }
            for (int i = 0; i < data.terminals.size(); i++) {
                Object[] t = data.terminals.get(i);
                double face = n(t[1]);
                terminals.add(new Terminal("term" + i, n(t[0]), face, t[2].toString(),
                        t.length > 3 ? n(t[3]) : face == 1 ? FLOOR : CEILING));
            }
            for (Object[] h : data.hazards) hazards.add(new Hazard(n(h[0]), n(h[1]), n(h[2])));
            List<Double> faces = data.exitFaces.isEmpty() ? List.of(1d, -1d) : data.exitFaces;
            for (int id = 0; id < faces.size(); id++) exits.add(new Exit(id, faces.get(id)));
            restored = !data.core;
        }

        Map<String, Object> json(List<Player> players) {
            Map<String, Object> out = map("index", index, "name", data.name, "subtitle", data.subtitle,
                    "hint", data.hint, "blocks", raw(data.blocks), "struts", raw(data.struts), "decor", data.decor,
                    "platforms", platforms.stream().map(Rect::json).toList(),
                    "plates", plates.stream().map(Plate::json).toList(),
                    "gates", gates.stream().map(Gate::json).toList(),
                    "hazards", hazards.stream().map(Hazard::json).toList(),
                    "exits", exits.stream().map(Exit::json).toList());
            if (data.sync) out.put("sync", true);
            if (data.core) out.put("core", true);
            List<Map<String, Object>> terminalJson = new ArrayList<>();
            for (Terminal terminal : terminals) {
                Integer nearby = players.stream().filter(terminal::near).map(p -> p.id).findFirst().orElse(null);
                terminalJson.add(terminal.json(nearby));
            }
            out.put("terminals", terminalJson);
            out.put("restored", restored);
            out.put("coreTime", coreTime);
            out.put("exitTime", exitTime);
            out.put("cooldown", cooldown);
            out.put("syncTime", syncTime);
            out.put("synchronized", synchronizedPlates);
            out.put("exitOccupied", exits.stream().map(e -> e.contains(players.get(e.id))).toList());
            return out;
        }
    }

    static final class Input {
        int axis;
        boolean jumpHeld, jump, act;
        void clear() { axis = 0; jumpHeld = false; jump = false; act = false; }
        Map<String, Object> json() {
            return map("axis", axis, "jumpHeld", jumpHeld, "jump", jump, "act", act);
        }
    }

    final List<Player> players = new ArrayList<>();
    final int[] total = {0, 0}, temp = {0, 0};
    private final Set<String> seen = new HashSet<>();
    private final Set<Integer> completed = new HashSet<>();
    String state = "select";
    Phase phase;
    int tick;

    GameEngine(List<String> names) {
        for (int i = 0; i < 2; i++) players.add(new Player(i, names.get(i)));
    }

    void start(int index) {
        phase = new Phase(index);
        players.forEach(Player::reset);
        temp[0] = temp[1] = 0;
        seen.clear();
        state = "playing";
    }

    void step(Input[] inputs, double dt) {
        if (!"playing".equals(state) || !Double.isFinite(dt) || dt <= 0) return;
        int count = Math.max(1, (int) Math.ceil(Math.min(dt, .1) / (1d / 120)));
        double slice = Math.min(dt, .1) / count;
        for (int i = 0; i < count && "playing".equals(state); i++)
            update(inputs, i == 0, slice);
    }

    void award(int player, String id, int value) {
        if (phase != null && !completed.contains(phase.index) && seen.add(id)) temp[player] += value;
    }

    private void update(Input[] inputs, boolean first, double dt) {
        if (!"playing".equals(state)) return;
        Phase f = phase;
        f.cooldown = Math.max(0, f.cooldown - dt);
        if (first) {
            for (Player p : players) {
                if (!inputs[p.id].act) continue;
                Terminal t = f.terminals.stream().filter(term -> term.near(p)).findFirst().orElse(null);
                if (t == null) continue;
                if ("invert".equals(t.mode)) {
                    if (f.cooldown <= 0) {
                        for (Player q : players) {
                            q.g *= -1; q.vy = 0; q.grounded = false; q.coyote = 0; q.buffer = 0;
                        }
                        f.cooldown = .85;
                        award(p.id, t.id, 10);
                        break;
                    }
                } else if (!t.active) {
                    t.active = true;
                    award(p.id, t.id, 10);
                }
            }
        }
        List<Rect> solids = new ArrayList<>(f.platforms);
        for (Gate gate : f.gates) if (!gate.open) solids.add(new Rect(gate.x, gate.y, gate.w, gate.h));
        for (Player p : players) move(p, inputs[p.id], first, solids, dt);
        for (Plate plate : f.plates) {
            boolean old = plate.active;
            plate.update(players);
            if (plate.active && !old && !plate.core) award(plate.owner.id, plate.id, 10);
        }
        if (f.data.sync && !f.synchronizedPlates) {
            f.syncTime = f.plates.stream().allMatch(p -> p.active) ? f.syncTime + dt : 0;
            if (f.syncTime >= .35) f.synchronizedPlates = true;
        }
        for (Gate gate : f.gates) {
            boolean signal = switch (gate.plate) {
                case "sync" -> f.synchronizedPlates;
                case "circuit0" -> f.terminals.size() > 0 && f.terminals.get(0).active;
                case "circuit1" -> f.terminals.size() > 1 && f.terminals.get(1).active;
                default -> false;
            };
            gate.update(f.plates, players, signal);
        }
        if (players.stream().anyMatch(p -> f.hazards.stream().anyMatch(h ->
                overlaps(p.x, p.y, p.w, p.h, h.x, h.y, h.w, h.h)) || p.y < -80 || p.y > HEIGHT + 80)) {
            state = "failed";
            temp[0] = temp[1] = 0;
            seen.clear();
            return;
        }
        if (f.data.core && !f.restored) {
            boolean powered = f.terminals.stream().allMatch(t -> t.active);
            f.coreTime = powered && f.plates.size() == 2 && f.plates.stream().allMatch(p -> p.active)
                    ? f.coreTime + dt : 0;
            if (f.coreTime >= .6) {
                f.restored = true;
                award(0, "core0", 30);
                award(1, "core1", 30);
            }
        }
        f.exitTime = f.restored && f.exits.stream().allMatch(e -> e.contains(players.get(e.id)))
                ? f.exitTime + dt : 0;
        if (f.exitTime >= .5) {
            state = "complete";
            int[] delta = completed.contains(f.index) ? new int[]{0, 0} : new int[]{temp[0] + 100, temp[1] + 100};
            total[0] += delta[0];
            total[1] += delta[1];
            completed.add(f.index);
            temp[0] = temp[1] = 0;
        }
        tick++;
    }

    Map<String, Object> json() {
        Map<String, Object> game = map("players", players.stream().map(Player::json).toList(),
                "score", map("total", List.of(total[0], total[1]), "temp", List.of(temp[0], temp[1])));
        if (phase != null) game.put("fase", phase.json(players));
        return game;
    }

    private static void move(Player p, Input input, boolean first, List<Rect> solids, double dt) {
        dt = Math.max(0, Math.min(dt, 1d / 30));
        if (dt == 0) return;
        int axis = Math.max(-1, Math.min(1, input.axis));
        p.buffer = first && input.jump ? BUFFER : Math.max(0, p.buffer - dt);
        p.grounded = supported(p, solids) && p.vy * p.g >= 0;
        p.coyote = p.grounded ? COYOTE : Math.max(0, p.coyote - dt);
        if (p.buffer > 0 && p.coyote > 0) {
            p.vy = -p.g * JUMP; p.grounded = false; p.coyote = 0; p.buffer = 0;
        }
        p.vx = approach(p.vx, axis * SPEED, (axis != 0 ? ACCELERATION : DRAG) * dt);
        if (axis != 0) p.facing = Math.signum(axis);
        if (!input.jumpHeld && p.vy * p.g < -220) p.vy = -p.g * 220;
        p.vy = Math.max(-FALL, Math.min(FALL, p.vy + p.g * GRAVITY * dt));
        double oldX = p.x, dx = p.vx * dt, nextX = oldX + dx;
        for (Rect s : solids) {
            if (p.y < s.y + s.h - .01 && p.y + p.h > s.y + .01) {
                if (dx > 0 && oldX + p.w <= s.x + .05 && nextX + p.w > s.x)
                    nextX = Math.min(nextX, s.x - p.w);
                if (dx < 0 && oldX >= s.x + s.w - .05 && nextX < s.x + s.w)
                    nextX = Math.max(nextX, s.x + s.w);
            }
        }
        p.x = nextX;
        if (Math.abs(nextX - oldX - dx) > .01) p.vx = 0;
        double oldY = p.y, dy = p.vy * dt, nextY = oldY + dy;
        for (Rect s : solids) {
            if (p.x < s.x + s.w - .01 && p.x + p.w > s.x + .01) {
                if (dy > 0 && oldY + p.h <= s.y + .05 && nextY + p.h > s.y)
                    nextY = Math.min(nextY, s.y - p.h);
                if (dy < 0 && oldY >= s.y + s.h - .05 && nextY < s.y + s.h)
                    nextY = Math.max(nextY, s.y + s.h);
            }
        }
        p.y = nextY;
        if (Math.abs(nextY - oldY - dy) > .01) p.vy = 0;
        p.grounded = supported(p, solids) && p.vy * p.g >= 0;
        p.walk += Math.abs(p.x - oldX);
    }

    private static boolean supported(Player p, List<Rect> solids) {
        double edge = p.g == 1 ? p.y + p.h : p.y;
        return solids.stream().anyMatch(s -> p.x + p.w > s.x + .01 && p.x < s.x + s.w - .01
                && Math.abs(edge - (p.g == 1 ? s.y : s.y + s.h)) < .08);
    }

    private static double approach(double a, double b, double distance) {
        return a < b ? Math.min(b, a + distance) : Math.max(b, a - distance);
    }

    private static boolean overlaps(double ax, double ay, double aw, double ah,
                                    double bx, double by, double bw, double bh) {
        return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
    }

    private static double n(Object value) { return ((Number) value).doubleValue(); }
    private static Rect rect(Object[] values) {
        return new Rect(n(values[0]), n(values[1]), n(values[2]), n(values[3]));
    }
    private static Map<String, Object> map(Object... pairs) {
        Map<String, Object> result = new LinkedHashMap<>();
        for (int i = 0; i < pairs.length; i += 2) result.put((String) pairs[i], pairs[i + 1]);
        return result;
    }
    private static List<List<Object>> raw(List<Object[]> rows) {
        return rows.stream().map(row -> Arrays.asList(row)).toList();
    }
    private static Object[] row(Object... values) { return values; }
    private static List<Object[]> rows(Object[]... values) { return List.of(values); }

    private static List<LevelData> levels() {
        return List.of(
            new LevelData("DESPERTAR", "Uma estação. Duas gravidades.",
                "Acionem o inversor inicial. Azul mantém a placa superior; Vermelho abre a segunda passagem.", "hub",
                List.of(-1d, 1d),
                rows(row(175, 1, "invert"), row(175, -1, "invert")),
                rows(row(400, -1), row(810, 1)),
                rows(row(660, 1, 0), row(1010, -1, 1)), List.of(),
                rows(row(300, 155, 470, 28), row(745, 155, 28, 75), row(745, 210, 250, 28),
                    row(970, 155, 245, 28), row(275, 300, 280, 28), row(555, 275, 140, 50),
                    row(695, 300, 195, 28), row(865, 300, 28, 65), row(865, 345, 350, 28),
                    row(480, 460, 290, 20)),
                rows(row(340, 32, 155), row(615, 183, 275), row(615, 325, 460), row(1040, 32, 155)),
                false, false),
            new LevelData("CONEXÃO", "Conectem os circuitos da estação.",
                "Ativem os dois terminais: um na plataforma inferior e outro na superior. Cada circuito abre uma porta.", "relay",
                List.of(),
                rows(row(570, 1, "connect", 400), row(360, -1, "connect", 112)),
                List.of(),
                rows(row(1060, 1, "circuit1"), row(1060, -1, "circuit0")), List.of(),
                rows(row(255, 84, 220, 28), row(455, 120, 360, 28), row(795, 150, 180, 28),
                    row(955, 120, 260, 28), row(255, 320, 160, 28), row(395, 285, 190, 28),
                    row(585, 285, 135, 45), row(720, 285, 145, 28), row(845, 320, 370, 28),
                    row(460, 400, 300, 28)),
                rows(row(270, 32, 84), row(595, 148, 285), row(595, 330, 400), row(325, 348, 480),
                    row(880, 32, 150), row(1040, 32, 120)), false, false),
            new LevelData("INVERSÃO", "O teto também é um caminho.",
                "No terminal inicial, invertam a gravidade dos dois. Saltem os campos elétricos antes das saídas.", "inverter",
                List.of(-1d, 1d),
                rows(row(180, 1, "invert"), row(180, -1, "invert")), List.of(), List.of(),
                rows(row(760, 1, 76), row(870, -1, 76)),
                rows(row(250, 118, 135, 26), row(430, 142, 250, 28), row(820, 200, 190, 28),
                    row(1010, 145, 205, 28), row(350, 265, 155, 28), row(550, 305, 170, 28),
                    row(820, 265, 140, 28), row(1035, 325, 180, 28), row(265, 380, 125, 28),
                    row(400, 415, 120, 26), row(550, 420, 175, 28), row(930, 400, 100, 28)),
                rows(row(275, 32, 118), row(455, 32, 142), row(600, 170, 305), row(875, 32, 122),
                    row(875, 293, 480), row(1110, 173, 325)), false, false),
            new LevelData("SINCRONIA", "Só se abre com os dois.",
                "Pisem juntos nas duas placas do setor esquerdo até liberar a porta central. Depois, saltem os campos elétricos.", "sync",
                List.of(),
                List.of(), rows(row(360, 1), row(360, -1)),
                rows(row(630, 1, "sync"), row(630, -1, "sync")),
                rows(row(970, 1, 76), row(850, -1, 76)),
                rows(row(230, 150, 160, 28), row(365, 260, 145, 28), row(535, 175, 215, 28),
                    row(535, 350, 215, 28), row(805, 150, 150, 28), row(805, 260, 150, 28),
                    row(835, 365, 110, 28), row(1030, 320, 185, 28), row(1010, 145, 205, 28)),
                rows(row(275, 32, 150), row(275, 178, 480), row(850, 32, 150), row(850, 178, 260),
                    row(850, 288, 365), row(1110, 32, 145), row(1110, 173, 320)), true, false),
            new LevelData("NÚCLEO", "Restaurem o coração da estação.",
                "Ativem os dois terminais. Depois, ocupem juntos as placas douradas para restaurar o núcleo e liberar as saídas.", "core",
                List.of(),
                rows(row(300, 1, "power", 455), row(300, -1, "power")),
                rows(row(1000, 1, true), row(1000, -1, true)), List.of(),
                rows(row(475, 1, 80), row(850, 1, 72), row(850, -1, 72)),
                rows(row(225, 150, 220, 28), row(255, 300, 235, 28), row(500, 285, 70, 28),
                    row(710, 285, 70, 28), row(810, 150, 110, 28), row(965, 150, 250, 28),
                    row(810, 300, 110, 28), row(965, 300, 250, 28), row(210, 455, 150, 25)),
                rows(row(280, 32, 150), row(280, 178, 300), row(280, 328, 455),
                    row(1060, 32, 150), row(1060, 178, 300), row(1060, 328, 480)), false, true)
        );
    }
}
