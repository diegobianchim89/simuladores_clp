/* Solução de referência: linha de envase */
CLP.solucao({ blocos: [{ nome: "OB1", nets: [
  CLP.N("Ligar sistema", "O botão LIGA inicia o ciclo.", 2, [["no", 0, 0, "LIGA"], ["p", 0, 1, "M1.0"], ["w", 0, 2], ["L", 0, 2], ["w", 1, 3], ["set", 0, "M_LIGA"], ["set", 1, "ESTEIRA"]]),
  CLP.N("Contagem das 12 garrafas", "", 5, [["no", 0, 0, "M_LIGA"], ["box", 0, 2, "CTU", { num: "DB1", PV: "12", Q: "M_CAIXA", CV: "C_GARRAFA" }], ["w", 0, 1, 1], ["no", 1, 0, "SENSOR"], ["w", 1, 1, 1], ["no", 2, 0, "RESET"], ["no", 3, 0, "SELADORA"], ["n", 3, 1, "M1.1"], ["L", 2, 1], ["w", 2, 1, 1]]),
  CLP.N("Ativação da seladora", "", 2, [["no", 0, 0, "M_CAIXA"], ["w", 0, 1], ["L", 0, 1], ["w", 1, 2], ["set", 0, "SELADORA"], ["rst", 1, "ESTEIRA"]]),
  CLP.N("Desativação da seladora", "", 3, [["no", 0, 0, "SELADORA"], ["box", 0, 1, "S_ODT", { num: "T_SELADORA", TV: "S5T#3S" }], ["no", 2, 0, "RESET"], ["w", 0, 4], ["L", 0, 4], ["w", 1, 5], ["rst", 0, "SELADORA"], ["set", 1, "ESTEIRA"]]),
  CLP.N("Contagem de lote", "O lote de 8 caixas é carregado pelo RESET ou pelo LIGA quando não há lote em andamento (M_LOTE = 1).", 5, [["w", 0, 0, 2], ["box", 0, 3, "CTD", { num: "DB2", PV: "8", Q: "M_LOTE", CV: "C_CAIXA" }], ["no", 1, 0, "SELADORA"], ["n", 1, 1, "M1.2"], ["w", 1, 2, 2], ["no", 2, 0, "RESET"], ["w", 2, 1, 2], ["no", 4, 0, "LIGA"], ["no", 4, 1, "M_LOTE"], ["L", 2, 1, 4]]),
  CLP.N("Fim de lote", "", 2, [["no", 0, 0, "M_LOTE"], ["w", 0, 1], ["L", 0, 1], ["w", 1, 2], ["rst", 0, "ESTEIRA"], ["coil", 1, "LAMPADA"]]),
  CLP.N("Desligar sistema", "", 3, [["nc", 0, 0, "DESLIGA"], ["w", 0, 1], ["L", 0, 1, 2], ["w", 1, 2], ["w", 2, 2], ["rst", 0, "ESTEIRA"], ["rst", 1, "LAMPADA"], ["rst", 2, "M_LIGA"]]),
] }] });
