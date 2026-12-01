# Monkey Gravity AV2

Jogo cooperativo para duas pessoas em computadores diferentes. A interface React e o servidor autoritativo sincronizam a partida em tempo real. O projeto preserva mapas, regras e recursos gráficos da AV1.

## Requisitos

- Node.js 22.12 ou superior (Node 20.19+ também é compatível).
- Internet na primeira instalação para baixar as dependências.

## Iniciar no VS Code

1. Extraia o ZIP e abra a pasta que contém este README.md e o package.json.
2. No VS Code, abra Terminal → Novo Terminal. Confirme que o terminal está na pasta do package.json.
3. Execute, um comando por vez: npm install e depois npm run dev.
4. Abra http://localhost:5173.

O comando npm run dev inicia o front-end React e o servidor do jogo. Deixe o terminal aberto enquanto joga. Para encerrar, pressione Ctrl+C. Use npm start apenas para gerar a versão de produção.

No Windows, se o PowerShell bloquear npm.ps1, use npm.cmd install e npm.cmd run dev.

## Jogar em dois computadores na mesma rede

1. Conecte os dois computadores à mesma rede Wi-Fi ou cabo.
2. No computador anfitrião, execute npm run dev e abra http://localhost:5173.
3. Crie uma sala e compartilhe o código com a outra pessoa.
4. No segundo computador, abra o endereço Rede local mostrado pelo Vite no terminal, por exemplo http://192.168.1.25:5173, e entre com o mesmo código.
5. Se o Windows perguntar, permita conexões do Node.js na rede privada. Se não conectar, confira o firewall e se o roteador não isola os dispositivos.

Para jogar pela internet, publique o servidor e o front-end em endereços acessíveis aos dois jogadores. O servidor e o proxy WebSocket precisam estar habilitados, com HTTPS/WSS no domínio público.

## Controles

| Jogador | Mover | Pular | Interagir |
| --- | --- | --- | --- |
| Azul | A / D | W | E |
| Vermelho | ← / → | ↑ | Enter |

Esc pausa ou retoma; R reinicia a tentativa. Segurar a tecla de pulo aumenta a altura. Os dois jogadores atuam ao mesmo tempo.

## Estrutura e produção

- client/: interface React e controles locais.
- server/: servidor HTTP/WebSocket, regras e estado autoritativo.
- assets/, css/, js/: identidade visual, recursos e motor original reutilizados.
- npm run dev: inicia Vite e servidor WebSocket para desenvolvimento.
- npm run build: compila o front-end.
- npm start: compila e inicia a versão de produção na porta 8090.
- npm test: executa as verificações automatizadas.

O inicializador opcional JOGAR.cmd inicia a versão de produção. A AV1 pode ser aberta separadamente com npm run start:av1 na porta 8080.
