/* Solução de referência: teste de resistência em móveis */
CLP.solucao({ blocos: [{ nome: "OB1", nets: [
  CLP.N("Avanço do cilindro", "Cilindro avança se emergência não estiver acionada, cilindro estiver recuado e seja pressionado o botão LIGA.", 1, [["no", 0, 0, "EMERG"], ["no", 0, 1, "S1"], ["no", 0, 2, "LIGA"], ["w", 0, 3], ["set", 0, "Y1"]]),
  CLP.N("Temporização da prensa", "Com solenoide ativado e cilindro avançado, conta-se 10 segundos. Após isso, o sistema se autorreinicia.", 3, [["no", 0, 0, "Y1"], ["no", 0, 1, "S2"], ["box", 0, 2, "S_ODT", { num: "T0", TV: "S5T#10S" }], ["nc", 2, 0, "EMERG"], ["w", 2, 1, 1], ["w", 0, 5], ["rst", 0, "Y1"]]),
  CLP.N("Emergência", "Emergência garante que o cilindro recue.", 1, [["nc", 0, 0, "EMERG"], ["w", 0, 1], ["rst", 0, "Y1"]]),
] }] });
