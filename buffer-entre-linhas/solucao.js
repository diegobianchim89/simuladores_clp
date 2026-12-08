/* Solução de referência: buffer entre linhas */
CLP.solucao({ blocos: [{ nome: "OB1", nets: [
  CLP.N("Contagem de peças na esteira", "A cada pulso do sensor de entrada, incrementa o contador; a cada pulso do sensor de saída, decrementa. Em 10, aciona o indicador de cheia; em 0, o de vazia.", 6, [
    ["w", 0, 0, 0], ["box", 0, 1, "CTUD", { num: "DB1", PV: "10", QU: "BUFFER_CHEIO", QD: "BUFFER_VAZIO", CV: "N_PECA" }],
    ["no", 1, 0, "S_ENTRADA"], ["no", 2, 0, "S_SAIDA"], ["no", 3, 0, "RESET"],
  ]),
  CLP.N("Segurança do alimentador", "Se a esteira estiver cheia, impede a máquina A de enviar mais produtos.", 1, [["nc", 0, 0, "BUFFER_CHEIO"], ["w", 0, 1], ["coil", 0, "MAQ_A"]]),
  CLP.N("Segurança da extratora", "Se a esteira estiver vazia, evita que a máquina B tente extrair produtos.", 1, [["nc", 0, 0, "BUFFER_VAZIO"], ["w", 0, 1], ["coil", 0, "MAQ_B"]]),
] }] });
