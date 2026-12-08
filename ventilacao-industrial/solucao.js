/* Solução de referência: ventilação industrial */
CLP.solucao({ blocos: [{ nome: "OB1", nets: [
  CLP.N("Sinal para ligar inversor", "", 2, [["no", 0, 0, "LIGA"], ["p", 0, 1, "M_LIGA"], ["w", 0, 2], ["L", 0, 2], ["w", 1, 3], ["set", 0, "GIRA_PARA"], ["rst", 1, "BIPOLAR"]]),
  CLP.N("Sinal para desligar inversor", "", 1, [["nc", 0, 0, "DESL"], ["w", 0, 1], ["rst", 0, "GIRA_PARA"]]),
  CLP.N("Leitura do valor analógico", "", 5, [["w", 0, 0, 0], ["box", 0, 1, "SCALE", { IN: "SENSOR_TEMP", HI_LIM: "180.0", LO_LIM: "30.0", BIPOLAR: "BIPOLAR", RET_VAL: "ERRO_SCALE", OUT: "TEMPERATURA" }]]),
  CLP.N("Temperatura menor que 70 graus Celsius", "", 3, [["w", 0, 0, 0], ["box", 0, 1, "LT_R", { IN1: "TEMPERATURA", IN2: "70.0" }], ["w", 0, 4], ["L", 0, 4], ["w", 1, 5], ["rst", 0, "DI3"], ["rst", 1, "DI4"]]),
  CLP.N("Temperatura entre 70 e 110 graus Celsius", "", 3, [["w", 0, 0, 0], ["box", 0, 1, "GE_R", { IN1: "TEMPERATURA", IN2: "70.0" }], ["box", 0, 4, "LT_R", { IN1: "TEMPERATURA", IN2: "110.0" }], ["w", 0, 7], ["L", 0, 7], ["rst", 0, "DI3"], ["set", 1, "DI4"]]),
  CLP.N("Temperatura entre 110 e 140 graus Celsius", "", 3, [["w", 0, 0, 0], ["box", 0, 1, "GE_R", { IN1: "TEMPERATURA", IN2: "110.0" }], ["box", 0, 4, "LT_R", { IN1: "TEMPERATURA", IN2: "140.0" }], ["w", 0, 7], ["L", 0, 7], ["set", 0, "DI3"], ["rst", 1, "DI4"]]),
  CLP.N("Temperatura acima de 140 graus Celsius", "", 3, [["w", 0, 0, 0], ["box", 0, 1, "GE_R", { IN1: "TEMPERATURA", IN2: "140.0" }], ["w", 0, 4], ["L", 0, 4], ["w", 1, 5], ["set", 0, "DI3"], ["set", 1, "DI4"]]),
] }] });
