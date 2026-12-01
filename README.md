# Monkey Gravity AV2

Jogo cooperativo para duas pessoas em computadores diferentes. A interface React e o servidor autoritativo sincronizam a partida em tempo real. O projeto preserva mapas, regras e recursos gráficos da AV1.

## Requisitos

- Node.js 20.19+ ou 22.12+.
- Java 21 para o backend Spring Boot (o Maven Wrapper baixa o Maven).
- Internet na primeira instalação, para baixar as dependências.

## Rodar com o backend Node.js

No terminal, a partir da pasta que contém `package.json`, execute:

```powershell
npm.cmd ci
npm.cmd run dev
```

Abra http://localhost:5173. Esse comando inicia o frontend React com Vite e o backend Node.js. Mantenha o terminal aberto durante o jogo; para encerrar, pressione Ctrl+C.

Para rodar a versão de produção com Node.js, use `npm.cmd start` na pasta do projeto e abra http://localhost:8090. Esse comando compila o frontend antes de iniciar o servidor.

## Rodar com o backend Spring Boot

Primeiro, na pasta do projeto, instale as dependências do frontend e gere os arquivos estáticos:

```powershell
npm.cmd ci
npm.cmd run build
```

Depois, em outro terminal, inicie o Spring Boot:

```powershell
cd backend-java
.\mvnw.cmd spring-boot:run
```

Abra http://localhost:8091. O Spring Boot serve o frontend compilado e o WebSocket do jogo. Mantenha o terminal aberto; para encerrar, pressione Ctrl+C.

### Frontend Vite com o backend Spring Boot

Para desenvolver com recarga rápida do frontend, deixe o Spring Boot rodando na porta 8091, inicie `npm.cmd run dev` em outro terminal na pasta do projeto e abra:

http://localhost:5173/?backend=http://localhost:8091

O parâmetro `backend` é a URL base do servidor; o frontend conecta automaticamente ao endpoint WebSocket `/ws`. Sem esse parâmetro, o Vite usa o backend Node.js de desenvolvimento.

## Jogar em dois computadores na mesma rede

1. Conecte os dois computadores à mesma rede Wi-Fi ou cabo.
2. No computador anfitrião, execute `npm.cmd run dev` e abra http://localhost:5173.
3. Crie uma sala e compartilhe o código com a outra pessoa.
4. No segundo computador, abra o endereço Rede local mostrado pelo Vite no terminal, por exemplo http://192.168.1.25:5173, e entre com o mesmo código.
5. Se o Windows perguntar, permita conexões do Node.js na rede privada. Se não conectar, confira o firewall e se o roteador não isola os dispositivos.

Para jogar pela internet, publique o servidor e o frontend em endereços acessíveis aos dois jogadores. Configure HTTPS/WSS e permita as conexões WebSocket no domínio público.

## Controles

| Jogador | Mover | Pular | Interagir |
| --- | --- | --- | --- |
| Azul | A / D | W | E |
| Vermelho | ← / → | ↑ | Enter |

Esc pausa ou retoma; R reinicia a tentativa. Segurar a tecla de pulo aumenta a altura. Os dois jogadores atuam ao mesmo tempo.

## Estrutura e produção

- client/: interface React e controles locais.
- server/: servidor HTTP/WebSocket, regras e estado autoritativo.
- backend-java/: backend Spring Boot alternativo, com protocolo WebSocket compatível.
- assets/, css/, js/: identidade visual, recursos e motor original reutilizados.
- `npm.cmd run dev`: inicia Vite e o backend Node.js para desenvolvimento.
- `npm.cmd run build`: compila o frontend React para `dist/`.
- `npm.cmd start`: compila e inicia a produção Node.js na porta 8090.
- `npm.cmd test`: executa as verificações automatizadas.
- `backend-java\mvnw.cmd spring-boot:run`: inicia o Spring Boot na porta 8091.

O inicializador opcional `JOGAR.cmd` inicia a versão de produção Node.js. A AV1 pode ser aberta separadamente com `npm.cmd run start:av1` na porta 8080.
