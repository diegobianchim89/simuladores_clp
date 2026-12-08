/* Solução de referência: partida direta */
CLP.solucao({ blocos: [{ nome: "OB1", nets: [
  CLP.N("Partida direta", "Exemplo de partida direta de motor adaptado ao LADDER. TERMICO é NF físico: em funcionamento normal está em 1, por isso usa contato NA.", 2, [
    ["no", 0, 0, "DESLIGA"], ["no", 0, 1, "LIGA"], ["no", 1, 1, "SAIDA"], ["L", 0, 0], ["L", 0, 1], ["no", 0, 2, "TERMICO"], ["w", 0, 3], ["coil", 0, "SAIDA"],
  ]),
] }] });
