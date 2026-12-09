/* Solução de referência: esteira de transferência */
CLP.solucao({ blocos: [{ nome: "OB1", nets: [
  CLP.N("Botão ON", "", 3, [["no", 0, 0, "S2"], ["no", 0, 1, "A0"], ["p", 0, 2, "M0.0"], ["w", 0, 3], ["L", 0, 3, 2], ["w", 1, 4], ["w", 2, 4], ["set", 0, "KM1"], ["set", 1, "KM2"], ["set", 2, "M_LIGA"]]),
  CLP.N("Botão OFF", "", 5, [["nc", 0, 0, "S0"], ["no", 1, 0, "S1"], ["L", 0, 0], ["w", 0, 1], ["L", 0, 1, 4], ["w", 1, 2], ["w", 2, 2], ["w", 3, 2], ["w", 4, 2], ["rst", 0, "KM1"], ["rst", 1, "KM2"], ["set", 2, "Y2"], ["rst", 3, "Y1"], ["rst", 4, "M_LIGA"]]),
  CLP.N("Sensor S3", "", 3, [["no", 0, 0, "M_LIGA"], ["no", 0, 1, "S3"], ["w", 0, 2], ["L", 0, 2, 2], ["w", 1, 3], ["no", 2, 3, "A0"], ["w", 2, 4], ["rst", 0, "KM1"], ["rst", 1, "KM2"], ["set", 2, "Y1"]]),
  CLP.N("Sensor magnético A1", "", 2, [["no", 0, 0, "M_LIGA"], ["no", 0, 1, "A1"], ["w", 0, 2], ["L", 0, 2], ["w", 1, 3], ["rst", 0, "Y1"], ["set", 1, "Y2"]]),
  CLP.N("Sensor magnético A0", "", 3, [["no", 0, 0, "M_LIGA"], ["no", 0, 1, "A0"], ["nc", 0, 2, "S3"], ["w", 0, 3], ["L", 0, 3, 2], ["w", 1, 4], ["w", 2, 4], ["rst", 0, "Y2"], ["set", 1, "KM1"], ["set", 2, "KM2"]]),
] }] });
