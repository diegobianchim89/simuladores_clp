/* Solução de referência: sistema de recalque */
CLP.solucao({ blocos: [
  { nome: "OB1", nets: [
    CLP.N("Função MANUAL", "", 3, [["nc", 0, 0, "CS"], ["call", 0, 1, "FC1", { bomba: "B1" }], ["nc", 1, 0, "DESL"], ["no", 2, 0, "LIGA"]]),
    CLP.N("Função AUTOMÁTICA", "", 2, [["no", 0, 0, "CS"], ["call", 0, 1, "FC2", {}]]),
  ] },
  { nome: "FC1", sim: "MANUAL", iface: [{ n: "desliga", d: "in" }, { n: "liga", d: "in" }, { n: "bomba", d: "out" }], nets: [
    CLP.N("Acionamento do motor", "", 2, [["nc", 0, 0, "#desliga"], ["no", 0, 1, "#liga"], ["no", 1, 1, "#bomba"], ["L", 0, 0], ["L", 0, 1], ["w", 0, 2], ["coil", 0, "#bomba"]]),
  ] },
  { nome: "FC2", sim: "AUTO", iface: [], nets: [
    CLP.N("Memória de acionamento", "", 1, [["no", 0, 0, "LIGA"], ["w", 0, 1], ["set", 0, "M0.0"]]),
    CLP.N("SET da bomba B1", "", 1, [["no", 0, 0, "M0.0"], ["nc", 0, 1, "SNBC"], ["no", 0, 2, "SNBT"], ["w", 0, 3], ["set", 0, "B1"]]),
    CLP.N("RESET da bomba B1", "", 3, [["nc", 0, 0, "M0.0"], ["no", 1, 0, "SNAC"], ["nc", 2, 0, "SNBT"], ["L", 0, 0, 2], ["w", 0, 1], ["rst", 0, "B1"]]),
    CLP.N("SET da bomba BSOL", "", 1, [["no", 0, 0, "M0.0"], ["no", 0, 1, "SNAC"], ["w", 0, 2], ["set", 0, "BSOL"]]),
    CLP.N("RESET da bomba BSOL", "", 2, [["nc", 0, 0, "M0.0"], ["nc", 1, 0, "SNBC"], ["L", 0, 0], ["w", 0, 1], ["rst", 0, "BSOL"]]),
    CLP.N("RESET da memória M0.0", "", 1, [["nc", 0, 0, "DESL"], ["w", 0, 1], ["rst", 0, "M0.0"]]),
  ] },
] });
