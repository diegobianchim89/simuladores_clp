/* Solução de referência: abertura de válvula */
CLP.solucao({ blocos: [{ nome: "OB1", nets: [
  CLP.N("Conversão DA", "Converte a abertura da válvula em sinal elétrico (0 - 10 V).", 5, [["w", 0, 0, 0], ["box", 0, 1, "UNSCALE", { IN: "AB_VALV", HI_LIM: "100.0", LO_LIM: "0.0", BIPOLAR: "BIPOLAR", RET_VAL: "ALARME", OUT: "SAIDA" }]]),
  CLP.N("Abertura da válvula", "Cada pulso de I124.0 abre a válvula em 5%.", 3, [["nc", 0, 0, "MAX"], ["no", 0, 1, "INC"], ["p", 0, 2, "P_INC"], ["box", 0, 3, "ADD_R", { IN1: "AB_VALV", IN2: "5.0", OUT: "AB_VALV" }]]),
  CLP.N("Fechamento da válvula", "Cada pulso de I124.1 fecha a válvula em 5%.", 3, [["nc", 0, 0, "MIN"], ["no", 0, 1, "DEC"], ["p", 0, 2, "P_DEC"], ["box", 0, 3, "SUB_R", { IN1: "AB_VALV", IN2: "5.0", OUT: "AB_VALV" }]]),
  CLP.N("Limitar em 100", "Se a abertura chegar em 100%, sinaliza em MAX.", 3, [["w", 0, 0, 0], ["box", 0, 1, "GE_R", { IN1: "AB_VALV", IN2: "100.0" }], ["w", 0, 4], ["coil", 0, "MAX"]]),
  CLP.N("Limitar em 0", "Se a abertura chegar em 0%, sinaliza em MIN.", 3, [["w", 0, 0, 0], ["box", 0, 1, "LE_R", { IN1: "AB_VALV", IN2: "0.0" }], ["w", 0, 4], ["coil", 0, "MIN"]]),
  CLP.N("Leitura do primeiro scan", "Escreve em MW8 o valor do primeiro scan. No primeiro scan, esse valor é 1. Depois passa a ser 3.", 2, [["w", 0, 0, 0], ["box", 0, 1, "MOVE", { IN: "#OB1_SCAN_1", OUT: "VAL_SCAN" }]]),
  CLP.N("Inicialização do sistema", "No primeiro scan do CLP (ao passar para RUN), garante que o sinal BIPOLAR seja 0 e que a válvula comece fechada.", 3, [["w", 0, 0, 0], ["box", 0, 1, "EQ_I", { IN1: "VAL_SCAN", IN2: "1" }], ["w", 0, 4], ["L", 0, 4, 1], ["box", 1, 5, "MOVE", { IN: "0.0", OUT: "AB_VALV" }], ["rst", 0, "BIPOLAR"]]),
] }] });
