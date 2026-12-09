/* Solução de referência: seletora de materiais */
CLP.solucao({ blocos: [{ nome: "OB1", nets: [
  CLP.N("Ligar memória de estado ligado", "", 1, [["no", 0, 0, "B1"], ["p", 0, 1, "M0.1"], ["w", 0, 2], ["set", 0, "M_LIGA"]]),
  CLP.N("Indicador luminoso LAMP", "Acionamento do indicador luminoso.", 1, [["no", 0, 0, "M_LIGA"], ["w", 0, 1], ["coil", 0, "LAMP"]]),
  CLP.N("Acionamento do motor M1", "", 1, [["no", 0, 0, "M_LIGA"], ["no", 0, 1, "S1"], ["nc", 0, 2, "C1"], ["nc", 0, 3, "C2"], ["w", 0, 4], ["set", 0, "M1"]]),
  CLP.N("Reset do motor M1", "", 2, [["no", 0, 0, "M_LIGA"], ["no", 0, 1, "S3"], ["nc", 1, 0, "M_LIGA"], ["w", 1, 1, 1], ["L", 0, 1], ["w", 0, 2], ["rst", 0, "M1"]]),
  CLP.N("Acionamento do cilindro C1", "", 1, [["no", 0, 0, "M_LIGA"], ["no", 0, 1, "S2"], ["no", 0, 2, "S3"], ["nc", 0, 3, "C2"], ["w", 0, 4], ["set", 0, "C1"]]),
  CLP.N("Reset do cilindro C1", "", 2, [["no", 0, 0, "M_LIGA"], ["no", 0, 1, "S5"], ["nc", 1, 0, "M_LIGA"], ["w", 1, 1, 1], ["L", 0, 1], ["w", 0, 2], ["rst", 0, "C1"]]),
  CLP.N("Funcionamento do cilindro C2", "", 2, [["no", 0, 0, "M_LIGA"], ["nc", 0, 1, "S4"], ["nc", 0, 2, "S2"], ["no", 0, 3, "S3"], ["no", 1, 2, "C2"], ["w", 1, 3, 3], ["L", 0, 1], ["L", 0, 3], ["nc", 0, 4, "C1"], ["w", 0, 5], ["coil", 0, "C2"]]),
  CLP.N("Desligar o sistema", "", 1, [["nc", 0, 0, "B0"], ["w", 0, 1], ["rst", 0, "M_LIGA"]]),
] }] });
