/* Solução de referência: controle de nível abcd */
CLP.solucao({ blocos: [{ nome: "OB1", nets: [
  CLP.N("Bomba M1", "", 1, [["no", 0, 0, "SD"], ["w", 0, 1], ["coil", 0, "M1"]]),
  CLP.N("Bomba M2", "", 1, [["no", 0, 0, "SB"], ["w", 0, 1], ["coil", 0, "M2"]]),
  CLP.N("Alarme AL", "", 1, [["nc", 0, 0, "SC"], ["w", 0, 1], ["coil", 0, "AL"]]),
  CLP.N("Válvula P", "", 2, [["nc", 0, 0, "SB"], ["no", 1, 0, "P"], ["L", 0, 0], ["nc", 0, 1, "SA"], ["w", 0, 2], ["coil", 0, "P"]]),
] }] });
