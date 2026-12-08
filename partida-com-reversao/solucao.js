/* Solução de referência: partida direta com reversão */
CLP.solucao({ blocos: [{ nome: "OB1", nets: [
  CLP.N("Giro direto", "Partida do motor no sentido convencional. F1 é NF físico (1 = normal), por isso usa contato NA.", 2, [
    ["no", 0, 0, "DESL"], ["no", 0, 1, "LIGA_DIR"], ["no", 1, 1, "DIRETA"], ["L", 0, 0], ["L", 0, 1], ["nc", 0, 2, "REVERSA"], ["no", 0, 3, "F1"], ["w", 0, 4], ["coil", 0, "DIRETA"],
  ]),
  CLP.N("Giro reverso", "Partida do motor com sentido reverso ao convencional.", 2, [
    ["no", 0, 0, "DESL"], ["no", 0, 1, "LIGA_REV"], ["no", 1, 1, "REVERSA"], ["L", 0, 0], ["L", 0, 1], ["nc", 0, 2, "DIRETA"], ["no", 0, 3, "F1"], ["w", 0, 4], ["coil", 0, "REVERSA"],
  ]),
] }] });
