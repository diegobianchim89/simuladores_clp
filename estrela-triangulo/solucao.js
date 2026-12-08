/* Solução de referência: partida estrela-triângulo */
CLP.solucao({ blocos: [{ nome: "OB1", nets: [
  CLP.N("Interface emergência", "Inverter o sinal do botão S2 - EMERGÊNCIA.", 1, [["no", 0, 0, "S2"], ["not", 0, 1], ["w", 0, 2], ["coil", 0, "EMERG"]]),
  CLP.N("Acionamento de K1", "F1 é NF físico (1 = normal), por isso usa contato NA.", 2, [
    ["no", 0, 0, "S0"], ["no", 0, 1, "EMERG"], ["no", 0, 2, "S1"], ["no", 1, 2, "K1"], ["L", 0, 1], ["L", 0, 2], ["no", 0, 3, "F1"], ["w", 0, 4], ["coil", 0, "K1"],
  ]),
  CLP.N("Contator triângulo", "", 1, [["no", 0, 0, "K1"], ["no", 0, 1, "M0.1"], ["nc", 0, 2, "K3"], ["w", 0, 3], ["coil", 0, "K2"]]),
  CLP.N("Contator estrela", "", 1, [["no", 0, 0, "K1"], ["nc", 0, 1, "M0.1"], ["nc", 0, 2, "K2"], ["w", 0, 3], ["coil", 0, "K3"]]),
  CLP.N("Relé temporizador", "", 3, [["no", 0, 0, "K1"], ["box", 0, 1, "S_ODT", { num: "T0", TV: "S5T#5S" }], ["nc", 2, 0, "S0"], ["w", 0, 4], ["coil", 0, "M0.1"]]),
] }] });
