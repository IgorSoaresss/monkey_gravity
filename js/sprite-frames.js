/**
 * METADADOS DA FOLHA DE SPRITES — somente coordenadas de recorte.
 * Primeira linha: astronauta azul; segunda linha: astronauta vermelho.
 * Em cada linha: parado, caminhada 1, caminhada 2, salto, queda e celebração.
 * Cada tupla contém [x, y, largura, altura], em pixels da imagem astronauts.png.
 * Os números descrevem a imagem; não são posições ou tamanhos de colisão do jogo.
 */

export const frames = [
  [
    [13, 214, 224, 245],
    [275, 214, 224, 248],
    [529, 212, 225, 254],
    [784, 185, 216, 254],
    [1032, 227, 229, 259],
    [1288, 203, 238, 260],
  ],
  [
    [13, 610, 221, 246],
    [275, 610, 225, 250],
    [530, 610, 225, 253],
    [786, 582, 217, 253],
    [1032, 618, 229, 260],
    [1287, 601, 239, 259],
  ],
];
