/* Solução de referência: controle de vagas */
CLP.solucao({ blocos: [{ nome: "OB1", nets: [
  CLP.N("Contador de veículos", "A cada pulso no sensor de entrada o contador incrementa, impedido quando o estacionamento lotar. A cada pulso de saída decrementa, impedido quando estiver vazio.", 5, [
    ["no", 0, 0, "SENSOR_IN"], ["p", 0, 1, "P_IN"], ["nc", 0, 2, "LOTADO"], ["box", 0, 3, "S_CUD", { num: "C0", CV: "C_VEICULO" }],
    ["no", 1, 0, "SENSOR_OUT"], ["p", 1, 1, "P_OUT"], ["nc", 1, 2, "M_VAZIO"],
    ["no", 4, 0, "ZERA"], ["w", 4, 1, 2],
  ]),
  CLP.N("Indicador de lotado", "Se o número de veículos atingir 20, liga o sinal LOTADO. Senão, o sinal de VAGAS fica acionado.", 3, [
    ["w", 0, 0, 0], ["box", 0, 1, "GE_I", { IN1: "C_VEICULO", IN2: "20" }], ["w", 0, 4], ["L", 0, 3], ["not", 1, 4], ["w", 1, 5], ["coil", 0, "LOTADO"], ["coil", 1, "VAGAS"],
  ]),
  CLP.N("Limitador de vazio", "Se o número de veículos chegar a 0, sinaliza uma memória para impedir contagem negativa.", 3, [
    ["w", 0, 0, 0], ["box", 0, 1, "LE_I", { IN1: "C_VEICULO", IN2: "0" }], ["w", 0, 4], ["coil", 0, "M_VAZIO"],
  ]),
] }] });
