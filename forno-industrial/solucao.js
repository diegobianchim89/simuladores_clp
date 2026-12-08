/* Solução de referência: forno industrial */
CLP.solucao({ blocos: [{ nome: "OB1", nets: [
  CLP.N("Leitura da temperatura", "Para a leitura da temperatura no processo, utiliza-se diretamente um bloco SCALE, que recebe a variável e já a adequa ao processo.", 5, [["w", 0, 0, 0], ["box", 0, 1, "SCALE", { IN: "SENSOR_TEMP", HI_LIM: "300.0", LO_LIM: "20.0", BIPOLAR: "M_BIPOLAR", RET_VAL: "ERRO_SCALE", OUT: "VALOR_TEMP" }]]),
  CLP.N("Sinal de temperatura baixa", "Utiliza um comparador \"menor ou igual a\" (LE) para variável REAL.", 3, [["w", 0, 0, 0], ["box", 0, 1, "LE_R", { IN1: "VALOR_TEMP", IN2: "180.0" }], ["w", 0, 4], ["coil", 0, "TEMP_BAIXA"]]),
  CLP.N("Sinal de temperatura alta", "Utiliza um comparador \"maior ou igual a\" (GE) para variável REAL.", 3, [["w", 0, 0, 0], ["box", 0, 1, "GE_R", { IN1: "VALOR_TEMP", IN2: "250.0" }], ["w", 0, 4], ["coil", 0, "TEMP_ALTA"]]),
] }] });
