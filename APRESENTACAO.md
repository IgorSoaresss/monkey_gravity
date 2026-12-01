# Roteiro de apresentação do Monkey Gravity

Esta é a mesma versão aprovada do jogo, com código formatado e comentários em português. Os nomes de arquivos, funções e variáveis foram mantidos para facilitar a comparação. Os comentários explicam o que cada módulo faz e por que os trechos mais importantes existem.

Para encontrar rapidamente cada trecho, consulte o [índice de funções e linhas](docs/INDICE_DO_CODIGO.md). A [verificação de preservação](docs/VERIFICACAO.md) registra as comparações realizadas com a versão aprovada.

## 1. Comece pelo funcionamento do jogo

> “Monkey Gravity é um jogo cooperativo para duas pessoas no mesmo teclado. Cada astronauta tem uma orientação de gravidade, e os dois precisam trabalhar juntos para acionar mecanismos e alcançar as saídas.”

Abra a pasta no VS Code, execute `npm run start:av1` e acesse **http://localhost:8080**. No Windows, se necessário, use `npm.cmd run start:av1`.

Mostre o menu, os nomes da equipe, a seleção de setores e os controles. Depois, entre na primeira fase e demonstre o movimento dos dois jogadores. O modo de executar é o mesmo da versão anterior: não há novas dependências do jogo.

## 2. Mostre a organização dos arquivos

| Arquivo | Responsabilidade | O que destacar na apresentação |
| --- | --- | --- |
| [index.html](index.html) | Estrutura do menu | Formulário, ajuda e painel de configurações |
| [jogo.html](jogo.html) | Estrutura da partida | Cabeçalho, canvas, objetivos e registros |
| [js/inicio.js](js/inicio.js) | Comportamento do menu | Validação dos nomes e início da missão |
| [js/app.js](js/app.js) | Coordenação da página da partida | Teclado, loop, áudio, eventos e pop-ups |
| [js/engine.js](js/engine.js) | Física e regras | Classes, mapas, colisões e condições de conclusão |
| [js/render.js](js/render.js) | Desenho do cenário | Canvas, peças da estação e sprites |
| [js/selection.js](js/selection.js) | Seleção de setores | Estados dos cartões e confirmação para iniciar |
| [js/shared.js](js/shared.js) | Recursos compartilhados | Preferências, validação, ajuda e remapeamento |
| [js/sprite-frames.js](js/sprite-frames.js) | Coordenadas dos sprites | Recortes da folha de animações |
| [css/style.css](css/style.css) | Estilos compartilhados | Base dos componentes e fonte |
| [css/menu.css](css/menu.css) | Layout do menu | Composição e adaptações de tamanho |
| [css/orbital.css](css/orbital.css) | Aparência da partida e da seleção | HUD, molduras, painéis e responsividade |
| [serve.cjs](serve.cjs) | Servidor local | Entrega os arquivos usando apenas o Node.js |
| [tests/](tests/) | Verificação | Regras isoladas e soluções completas das fases |

> “O motor decide o que acontece; o renderizador desenha o resultado; o controlador conecta o motor aos botões, ao teclado e às mensagens.”

## 3. Explique as entidades em engine.js

Use a busca do VS Code para ir diretamente aos nomes das classes:

- **Jogador:** guarda posição, velocidade, gravidade, direção e informações de salto.
- **Plataforma:** representa um retângulo sólido.
- **PlacaPressao:** detecta um jogador apoiado na superfície correspondente.
- **Porta:** pode abrir por uma placa ou sinal e permanecer aberta após a travessia.
- **TerminalGravidade:** representa inversores e terminais de circuito.
- **CampoEletrico:** define as áreas que provocam falha.
- **Saida:** verifica identidade, orientação, apoio e contato do astronauta.
- **SistemaPontuacao:** separa pontos provisórios dos consolidados e evita recompensas duplicadas.
- **Fase:** transforma os dados do mapa em objetos de uma nova tentativa.
- **Jogo:** reúne o estado e coordena cada passo da simulação.

O código usa `Object.assign` nos construtores para reunir as propriedades de cada objeto. As classes não precisam acessar os elementos HTML para funcionar; por isso também podem ser exercitadas nos testes.

## 4. Apresente o loop e a física

Abra **frame**, em `app.js`, e depois **move**, em `engine.js`.

1. Os eventos do teclado registram os comandos em `held` e `pressed`.
2. `requestAnimationFrame` chama o loop da página.
3. O acumulador de tempo executa a simulação em passos de `1/60` de segundo.
4. `Jogo.step` divide o intervalo em subpassos de até `1/120` de segundo.
5. `move` calcula velocidade, salto e deslocamento de cada jogador.
6. O motor atualiza os mecanismos e verifica perigo, núcleo e saídas.
7. `render` desenha o estado resultante; a interface atualiza o placar e os indicadores.

### Pontos importantes para explicar

- **Coordenadas:** `x` aumenta para a direita; `y` aumenta para baixo.
- **Gravidade:** `g = 1` puxa para baixo e `g = -1` puxa para cima. O mesmo cálculo atende as duas orientações.
- **Aceleração e frenagem:** `approach` aproxima gradualmente a velocidade atual da desejada.
- **Salto:** um impulso atua no sentido oposto ao da gravidade. Soltar a tecla limita a subida.
- **Tolerância de borda:** `coyote` permite pular por um breve instante após sair de uma plataforma.
- **Buffer de salto:** `buffer` guarda por pouco tempo um comando pressionado antes do pouso.
- **Colisões:** o deslocamento horizontal e o vertical são resolvidos separadamente. A posição anterior e a prevista delimitam a travessia da borda do sólido.
- **Apoio:** `supported` confere se a caixa do jogador continua em contato com a superfície correta.

> “A física usa tempo em segundos. O desenho pode acontecer em outra frequência sem mudar a velocidade da simulação.”

## 5. Mostre como os mapas são definidos

Em `engine.js`, procure **levelData**. Os cinco objetos descrevem os cinco setores.

| Campo | Significado |
| --- | --- |
| `name`, `subtitle`, `hint` | Nome e instruções apresentados na interface |
| `blocks` | Plataformas sólidas: `[x, y, largura, altura]` |
| `plates` | Posição, orientação e tipo de placa |
| `gates` | Porta e placa ou sinal que a controla |
| `terminals` | Posição, orientação, modo e superfície do terminal |
| `hazards` | Posição, orientação e largura dos campos elétricos |
| `exits` | Orientação exigida para a saída de cada jogador |
| `struts` | Suportes decorativos; não são obstáculos físicos |
| `sync`, `core` | Regras específicas de Sincronia e Núcleo |
| `decor` | Tipo do mecanismo central desenhado |

O bloco de comentários acima de `levelData` apresenta a legenda completa das tuplas. Os dados das plataformas são compartilhados pelo motor e pelo renderizador, evitando que o desenho descreva um obstáculo diferente da colisão.

Os índices internos vão de **0 a 4**; a interface mostra as fases de **1 a 5**. O progresso salvo usa os números apresentados ao jogador.

## 6. Explique a cooperação e os eventos

Abra **Jogo.update**, no motor, e o callback **new Jogo**, em `app.js`.

| Evento emitido pelo motor | Resposta apresentada pela interface |
| --- | --- |
| `start` | Atualiza nome da fase, objetivo e registros |
| `terminal` | Informa que um circuito foi conectado |
| `sync` | Informa que a passagem de Sincronia foi liberada |
| `plate` | Registra a ativação de uma placa |
| `door` | Registra a abertura de uma passagem |
| `invert` | Informa a inversão e reproduz seu efeito sonoro |
| `fail` | Mostra o aviso elétrico e programa o reinício |
| `core` | Atualiza a mensagem de restauração do núcleo |
| `complete` | Salva o progresso e mostra o resultado |

> “O motor emite um acontecimento sem saber como a mensagem será exibida. O controlador escolhe o texto, o som e o painel.”

Para mostrar uma regra concreta, escolha uma destas:

- **Sincronia:** as duas placas devem permanecer ativas ao mesmo tempo até o sinal ser liberado.
- **Núcleo:** os dois terminais precisam estar ativos antes de contar o tempo das placas douradas.
- **Saída:** ambos precisam estar nas portas correspondentes até completar a barra. Se alguém sair, a contagem volta a zero.

## 7. Mostre desenho e interface

Em `render.js`, procure **render**, **monkey**, **metal** e **preview**.

- O desenho acontece em camadas: espaço, suportes/cabos, plataformas, mecanismos e personagens.
- `metal` reutiliza peças desenhadas em canvases auxiliares, guardadas em cache.
- `monkey` escolhe o quadro da folha de sprites e usa transformações para direção e gravidade.
- `save` e `restore`, do contexto do canvas, isolam as transformações de cada objeto.
- `imageSmoothingEnabled = false` mantém os recortes nítidos ao ampliar.
- `preview` reutiliza o desenho dos mapas para as miniaturas do seletor.

Os botões, os campos e os pop-ups são elementos HTML reais. O canvas fica responsável pelo cenário. A ordem de carregamento dos estilos foi preservada: a base é aplicada primeiro e os ajustes da identidade orbital vêm depois.

Em `shared.js`, **settingsUI** edita um rascunho de preferências. A ação **Salvar** aplica e grava esse rascunho. A captura de teclas usa um ouvinte temporário que é removido ao concluir ou cancelar.

## 8. Encerre demonstrando os testes

Execute:

```sh
npm test
```

Os testes cobrem colisões, gravidades opostas, salto, tolerância de borda, buffer, altura variável, consistência temporal, terminais, placas, núcleo, pontuação e conclusão dos cinco setores. O arquivo `pilot.mjs` planeja um caminho e reproduz comandos no motor para verificar as soluções completas.

Alguns testes unitários preparam o cenário posicionando objetos diretamente; os cinco percursos completos do piloto utilizam movimento, salto e interação.

## Versão curta: apresentação em cinco minutos

1. **1 minuto:** mostrar a proposta cooperativa e os controles no jogo.
2. **1 minuto:** apresentar os três papéis principais: `app.js`, `engine.js` e `render.js`.
3. **1 minuto:** explicar o loop, a gravidade invertida e a colisão em `move`.
4. **1 minuto:** mostrar `levelData` e uma regra de cooperação em `Jogo.update`.
5. **1 minuto:** demonstrar configurações, seleção de fases e execução dos testes.

## Legenda das abreviações preservadas

| Nome | Uso mais comum neste projeto |
| --- | --- |
| `p` | Jogador; em alguns laços de desenho, uma placa ou ponto |
| `f` | Fase atual; no servidor, caminho do arquivo solicitado |
| `s` | Sólido, plataforma ou objeto local de salvamento, conforme o contexto |
| `c`, `ctx` | Contexto de desenho do canvas |
| `dt` | Intervalo de simulação, em segundos |
| `vx`, `vy` | Velocidades horizontal e vertical |
| `g` | Sinal da gravidade |
| `w`, `h` | Largura e altura |
| `held` | Teclas que continuam pressionadas |
| `pressed` | Teclas cujo acionamento começou desde o último passo |
| `acc` | Tempo acumulado ainda não consumido pela simulação |
| `draft` | Rascunho de configurações ainda não salvo |

Use a busca por símbolo do VS Code (`Ctrl+Shift+O`) ou a busca de texto para localizar as funções durante a apresentação.
