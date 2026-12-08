/* Solução de referência: ponte H */
CLP.solucao({ blocos: [{ nome: "OB1", nets: [
  CLP.N("Rotação horária", "", 2, [["no", 0, 0, "B0"], ["nc", 0, 1, "B3"], ["nc", 0, 2, "PULSOSEG"], ["no", 0, 3, "B1"], ["no", 1, 3, "S1_S4"], ["L", 0, 2], ["L", 0, 3], ["nc", 0, 4, "S2_S3"], ["w", 0, 5], ["coil", 0, "S1_S4"]]),
  CLP.N("Rotação anti-horária", "", 2, [["no", 0, 0, "B0"], ["nc", 0, 1, "B3"], ["nc", 0, 2, "PULSOSEG"], ["no", 0, 3, "B2"], ["no", 1, 3, "S2_S3"], ["L", 0, 2], ["L", 0, 3], ["nc", 0, 4, "S1_S4"], ["w", 0, 5], ["coil", 0, "S2_S3"]]),
  CLP.N("Pulso de segurança", "B0 é NF: pressionado, vai a 0 e o contato NF dispara o pulso estendido de 10 s.", 3, [["nc", 0, 0, "B0"], ["box", 0, 1, "S_PEXT", { num: "T0", TV: "S5T#10S" }], ["w", 0, 4], ["coil", 0, "PULSOSEG"]]),
] }] });
