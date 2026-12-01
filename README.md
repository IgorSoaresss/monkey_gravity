# Monkey Gravity AV2

Jogo cooperativo para duas pessoas em computadores diferentes. O frontend React e o backend Spring Boot sincronizam a partida em tempo real. O projeto preserva mapas, regras e recursos gráficos da AV1.

## Requisitos

- Node.js 20.19+ ou 22.12+ e npm para instalar dependências e compilar/desenvolver o frontend.
- Java 21 para executar o backend Spring Boot (o Maven Wrapper baixa o Maven).
- Internet na primeira instalação, para baixar dependências.

## Executar o jogo

Na pasta do projeto, instale as dependências e compile o frontend:

```powershell
npm.cmd ci
npm.cmd run build
```

Inicie o único backend do jogo:

```powershell
cd backend-java
.\mvnw.cmd spring-boot:run
```

Abra http://localhost:8091. O Spring Boot serve os arquivos do frontend e o WebSocket do jogo. O atalho `JOGAR.cmd` também compila o frontend, inicia o Spring Boot e abre o jogo.

## Desenvolvimento do frontend

Com o Spring Boot rodando na porta 8091, inicie o Vite em outro terminal, na pasta do projeto:

```powershell
npm.cmd run dev
```

Abra http://localhost:5173. O Vite encaminha automaticamente as conexões `/ws` para o Spring Boot; não há seleção de backend.

## Jogar em dois computadores na mesma rede

1. Conecte os dois computadores à mesma rede Wi-Fi ou cabo.
2. No computador anfitrião, inicie o backend Spring Boot e descubra o endereço IP local.
3. No segundo computador, abra `http://<IP-do-anfitrião>:8091` e entre com o código da sala.
4. Se solicitado, permita conexões do Java na rede privada do Windows. Confira o firewall e se o roteador não isola os dispositivos.

Para jogar pela internet, publique o backend e configure HTTPS/WSS e o acesso ao WebSocket no domínio público.

## Controles

| Jogador | Mover | Pular | Interagir |
| --- | --- | --- | --- |
| Azul | A / D | W | E |
| Vermelho | ← / → | ↑ | Enter |

Esc pausa ou retoma; R reinicia a tentativa. Segurar a tecla de pulo aumenta a altura. Os dois jogadores atuam ao mesmo tempo.

## Estrutura e comandos

- `client/`: interface React e controles locais.
- `backend-java/`: backend Spring Boot, servidor HTTP e WebSocket autoritativo.
- `assets/`, `css/`, `js/`: identidade visual, recursos e motor original reutilizados.
- `npm.cmd run dev`: inicia somente o servidor de desenvolvimento do frontend; requer o Spring Boot em execução.
- `npm.cmd run build`: compila o frontend React para `dist/`.
- `npm.cmd test`: executa as verificações automatizadas.
- `backend-java\mvnw.cmd spring-boot:run`: inicia o Spring Boot na porta 8091.
- `npm.cmd run start:av1`: inicia o servidor estático da versão AV1 na porta 8080.
