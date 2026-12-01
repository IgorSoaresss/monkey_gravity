# Verificação: jogo preservado

A referência desta revisão foi a pasta da versão 2 aprovada. A nova cópia recebeu formatação, comentários e documentação para apresentação. As dependências de execução, os caminhos dos arquivos e os comandos de início foram preservados.

## Código e recursos

- **11 arquivos JavaScript:** a árvore sintática foi comparada antes e depois, desconsiderando comentários, posições no arquivo e representação textual dos literais. O resultado foi igual em todos os arquivos. Isso inclui motor, controladores, renderizador, seletor, dados dos sprites, servidor e testes.
- **3 arquivos CSS:** após remover comentários e normalizar a formatação, as regras e a ordem da cascata permaneceram iguais.
- **2 arquivos JSON:** os dados de `package.json` e `.vscode/tasks.json` permaneceram iguais.
- **6 recursos gráficos e de fonte:** os arquivos foram preservados byte a byte. Os hashes SHA-256 constam em [equivalencia-do-codigo.json](equivalencia-do-codigo.json).
- **2 páginas HTML:** receberam comentários e formatação. A navegação e a aparência foram conferidas no navegador.

Os formatadores e analisadores usados na revisão ficaram nas ferramentas de trabalho. Não foram adicionados ao jogo e não são necessários para executá-lo.

## Testes do projeto

`npm test` passou sem falhas. O relatório do Node.js apresentou 20 registros aprovados: 18 casos explícitos do motor, o carregamento do módulo do piloto e a verificação de estrutura.

Os cinco testes de percurso completo continuaram concluindo as fases com comandos de movimento, salto e interação.

## Navegação e funcionamento

A cópia comentada também passou pela verificação em navegador de teclado, pausa, remapeamento, conflito de teclas, persistência, seleção, desbloqueio, conclusão das cinco fases, falha elétrica, reinício automático e layout em tela estreita, sem erros JavaScript.

## Comparação visual com a versão aprovada

As duas versões foram capturadas no mesmo navegador, com os mesmos dados, dimensões de tela, recursos carregados e tempo de desenho controlado. Nas capturas finais, os pixels foram iguais nos 20 estados abaixo.

1. Menu inicial.
2. Ajuda expansível.
3. Configurações no menu.
4. Seleção no menu.
5. Fase 1 — Despertar.
6. Fase 2 — Conexão.
7. Fase 3 — Inversão.
8. Fase 4 — Sincronia.
9. Fase 5 — Núcleo.
10. Pausa.
11. Configurações durante a partida.
12. Captura de tecla.
13. Conflito de tecla.
14. Confirmação de configurações salvas.
15. Fase concluída.
16. Seleção com progresso e setores bloqueados.
17. Missão concluída.
18. Falha elétrica.
19. Partida em tela estreita.
20. Seleção em tela estreita.

O resultado bruto está em [comparacao-visual.json](comparacao-visual.json).
