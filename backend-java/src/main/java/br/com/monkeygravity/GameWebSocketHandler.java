package br.com.monkeygravity;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.*;
import org.springframework.web.socket.handler.TextWebSocketHandler;

@Component
public class GameWebSocketHandler extends TextWebSocketHandler {
    private static final Logger LOGGER = LoggerFactory.getLogger(GameWebSocketHandler.class);
    private static final TypeReference<Map<String, Object>> MESSAGE_TYPE = new TypeReference<>() {};
    private static final String CODE_PATTERN = "^[A-HJ-NP-Z2-9]{6}$";
    private final ObjectMapper json;
    private final Map<String, GameRoom> rooms = new ConcurrentHashMap<>();
    private final Map<String, Peer> peers = new ConcurrentHashMap<>();
    private long clockNanos = System.nanoTime();
    private long frame;
    private long heartbeatNanos = System.nanoTime();

    private static final class Peer {
        GameRoom room;
        int id = -1;
        volatile boolean alive = true;
        WebSocketSession session;
    }

    public GameWebSocketHandler(ObjectMapper json) {
        this.json = json;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        Peer peer = new Peer();
        peer.session = session;
        peers.put(session.getId(), peer);
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws IOException {
        if (message.getPayloadLength() > 1024) return;
        Map<String, Object> data;
        try {
            data = json.readValue(message.getPayload(), MESSAGE_TYPE);
        } catch (com.fasterxml.jackson.core.JsonProcessingException ignored) {
            return;
        }
        if (data == null) return;
        Peer peer = peers.computeIfAbsent(session.getId(), ignored -> new Peer());
        peer.session = session;
        String type = text(data.get("type"));
        synchronized (peer) {
            if ("leave".equals(type)) {
                detach(session, peer, true);
                return;
            }
            if (peer.room != null) {
                synchronized (peer.room) { peer.room.command(peer.id, data); }
                return;
            }
            String name = data.get("name") instanceof String value ? value.trim() : "";
            if ("create".equals(type)) {
                if (!validName(name)) {
                    reject(session, "name", "Informe um nome de até 20 caracteres.");
                    return;
                }
                String code;
                do { code = GameRoom.newCode(); } while (rooms.containsKey(code));
                peer.room = new GameRoom(code);
                rooms.put(code, peer.room);
                peer.id = 0;
            } else if ("join".equals(type) || "resume".equals(type)) {
                String code = text(data.get("code"));
                GameRoom found = code.matches(CODE_PATTERN) ? rooms.get(code) : null;
                if (found == null) {
                    reject(session, "missing", "Sala encerrada ou código incorreto.");
                    return;
                }
                synchronized (found) {
                    if ("resume".equals(type)) {
                        String token = text(data.get("token"));
                        int id = -1;
                        for (int i = 0; i < found.slots.length; i++)
                            if (found.slots[i] != null && found.slots[i].token.equals(token)) id = i;
                        if (id < 0) {
                            reject(session, "expired", "Sua reserva expirou. Entre novamente com o código.");
                            return;
                        }
                        if (found.slots[id].socket != null && found.slots[id].socket.isOpen()) {
                            reject(session, "busy", "Aguardando a conexão anterior encerrar.");
                            return;
                        }
                        peer.room = found;
                        peer.id = id;
                    } else {
                        if (!validName(name)) {
                            reject(session, "name", "Informe um nome de até 20 caracteres.");
                            return;
                        }
                        int id = -1;
                        for (int i = 0; i < found.slots.length; i++)
                            if (found.slots[i] == null) { id = i; break; }
                        if (id < 0) {
                            reject(session, "full", "A sala está cheia ou com uma vaga reservada.");
                            return;
                        }
                        peer.room = found;
                        peer.id = id;
                    }
                }
            } else return;

            synchronized (peer.room) {
                String token = peer.room.attach(peer.id, session, name);
                send(session, map("type", "joined", "code", peer.room.code, "id", peer.id, "token", token));
                publish(peer.room);
            }
        }
    }

    @Override
    protected void handleBinaryMessage(WebSocketSession session, BinaryMessage message) {
    }

    @Override
    protected void handlePongMessage(WebSocketSession session, PongMessage message) {
        Peer peer = peers.get(session.getId());
        if (peer != null) peer.alive = true;
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        Peer peer = peers.remove(session.getId());
        if (peer != null) synchronized (peer) { detach(session, peer, false); }
    }

    @Override
    public void handleTransportError(WebSocketSession session, Throwable exception) throws Exception {
        if (session.isOpen()) session.close(CloseStatus.SERVER_ERROR);
    }

    @Scheduled(fixedRate = 8)
    public void update() {
        long now = System.nanoTime();
        if (now - heartbeatNanos >= 4_000_000_000L) {
            heartbeatNanos = now;
            for (Peer peer : peers.values()) {
                WebSocketSession session = peer.session;
                if (session == null || !session.isOpen()) continue;
                if (!peer.alive) {
                    try { session.close(CloseStatus.GOING_AWAY); }
                    catch (IOException error) { LOGGER.warn("Falha ao encerrar WebSocket sem heartbeat.", error); }
                } else {
                    peer.alive = false;
                    try {
                        synchronized (session) {
                            if (session.isOpen()) session.sendMessage(new PingMessage());
                        }
                    } catch (IOException error) {
                        try { if (session.isOpen()) session.close(CloseStatus.SERVER_ERROR); }
                        catch (IOException closeError) { error.addSuppressed(closeError); }
                        LOGGER.warn("Falha ao enviar heartbeat WebSocket.", error);
                    }
                }
            }
        }
        double elapsed = Math.max(0, Math.min((now - clockNanos) / 1_000_000_000d, .1));
        clockNanos = now;
        accumulator += elapsed;
        boolean broadcast = false;
        while (accumulator >= GameRoom.STEP) {
            accumulator -= GameRoom.STEP;
            for (GameRoom room : rooms.values()) synchronized (room) { room.step(); }
            if (++frame % 2 == 0) broadcast = true;
        }
        if (broadcast) {
            long nowMs = System.currentTimeMillis();
            for (GameRoom room : rooms.values()) {
                synchronized (room) {
                    if (room.expire(nowMs)) rooms.remove(room.code, room);
                    else publish(room);
                }
            }
        }
    }
    private double accumulator;

    private void detach(WebSocketSession session, Peer peer, boolean leaving) {
        GameRoom room = peer.room;
        if (room == null) return;
        synchronized (room) {
            room.detach(peer.id, session, leaving, System.currentTimeMillis());
            if (Arrays.stream(room.slots).allMatch(Objects::isNull)) rooms.remove(room.code, room);
            else publish(room);
        }
        peer.room = null;
        peer.id = -1;
    }

    private void publish(GameRoom room) {
        String state;
        try { state = json.writeValueAsString(room.snapshot()); }
        catch (com.fasterxml.jackson.core.JsonProcessingException error) {
            throw new IllegalStateException("Falha ao serializar o estado da sala.", error);
        }
        for (GameRoom.Slot slot : room.slots)
            if (slot != null && slot.socket != null) sendText(slot.socket, state);
    }

    private void reject(WebSocketSession session, String code, String message) {
        send(session, map("type", "error", "code", code, "message", message));
    }

    private void send(WebSocketSession session, Object payload) {
        try { sendText(session, json.writeValueAsString(payload)); }
        catch (com.fasterxml.jackson.core.JsonProcessingException error) {
            throw new IllegalStateException("Falha ao serializar mensagem WebSocket.", error);
        }
    }

    private void sendText(WebSocketSession session, String payload) {
        if (!session.isOpen() || session.getTextMessageSizeLimit() < payload.length()) return;
        try {
            synchronized (session) {
                if (session.isOpen()) session.sendMessage(new TextMessage(payload));
            }
        } catch (IOException error) {
            try { if (session.isOpen()) session.close(CloseStatus.SERVER_ERROR); }
            catch (IOException closeError) { error.addSuppressed(closeError); }
        }
    }

    private static boolean validName(String name) { return !name.isEmpty() && name.length() <= 20; }
    private static String text(Object value) { return value instanceof String s ? s : ""; }
    private static Map<String, Object> map(Object... pairs) {
        Map<String, Object> result = new LinkedHashMap<>();
        for (int i = 0; i < pairs.length; i += 2) result.put((String) pairs[i], pairs[i + 1]);
        return result;
    }
}
