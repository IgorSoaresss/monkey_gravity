package br.com.monkeygravity;

import static org.junit.jupiter.api.Assertions.*;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class GameEngineTest {
    @Test
    void everySectorExportsTheFrontendStateShape() {
        List<String> names = List.of("DESPERTAR", "CONEXÃO", "INVERSÃO", "SINCRONIA", "NÚCLEO");
        GameEngine game = new GameEngine(List.of("Azul", "Vermelho"));

        for (int index = 0; index < names.size(); index++) {
            game.start(index);
            Map<?, ?> phase = (Map<?, ?>) game.json().get("fase");
            assertEquals(names.get(index), phase.get("name"));
            for (String property : List.of("platforms", "plates", "gates", "terminals",
                    "hazards", "exits", "blocks", "struts", "exitOccupied"))
                assertInstanceOf(List.class, phase.get(property), property);
            assertEquals(2, ((List<?>) game.json().get("players")).size());
        }
    }

    @Test
    void movementUsesTheSameFixedStepPhysics() {
        GameEngine game = new GameEngine(List.of("Azul", "Vermelho"));
        game.start(0);
        GameEngine.Input[] inputs = {new GameEngine.Input(), new GameEngine.Input()};
        inputs[1].axis = 1;
        game.step(inputs, GameRoom.STEP);
        assertEquals(120.5, game.players.get(1).x, .000001);
    }
}
