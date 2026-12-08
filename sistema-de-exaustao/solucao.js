/* Solução de referência: sistema de exaustão com FC */
CLP.solucao({ blocos: [
  { nome: "OB1", nets: [
    CLP.N("Exaustor da linha", "Só é executado com os exaustores 1 e 2 ligados. Qualquer desliga também desliga a linha.", 5, [
      ["no", 0, 0, "EXAUSTOR1"], ["no", 0, 1, "EXAUSTOR2"], ["call", 0, 2, "FC1", { motor: "EXAUSTORM" }],
      ["no", 1, 0, "LIGAM"], ["w", 1, 1, 1],
      ["no", 2, 0, "DESLM"], ["no", 3, 0, "DESL1"], ["no", 4, 0, "DESL2"], ["L", 2, 0, 4], ["w", 2, 1, 1],
    ]),
    CLP.N("Exaustor 1", "", 3, [["w", 0, 0, 0], ["call", 0, 1, "FC1", { motor: "EXAUSTOR1" }], ["no", 1, 0, "LIGA1"], ["no", 2, 0, "DESL1"]]),
    CLP.N("Exaustor 2", "", 3, [["w", 0, 0, 0], ["call", 0, 1, "FC1", { motor: "EXAUSTOR2" }], ["no", 1, 0, "LIGA2"], ["no", 2, 0, "DESL2"]]),
  ] },
  { nome: "FC1", sim: "AC_EXAUSTOR", iface: [{ n: "liga", d: "in" }, { n: "desliga", d: "in" }, { n: "motor", d: "out" }], nets: [
    CLP.N("Acionamento de motor", "Acionamento simples de motor, usado em todos os exaustores.", 2, [["nc", 0, 0, "#desliga"], ["no", 0, 1, "#liga"], ["no", 1, 1, "#motor"], ["L", 0, 0], ["L", 0, 1], ["w", 0, 2], ["coil", 0, "#motor"]]),
  ] },
] });
