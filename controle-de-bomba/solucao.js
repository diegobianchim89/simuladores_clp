/* Solução de referência: controle de bomba */
CLP.solucao({ blocos: [{ nome: "OB1", nets: [
  CLP.N("Conversor de velocidade", "O bloco UNSCALE converte o valor de MD20 (VELOCIDADE) para um sinal elétrico obtido em PQW256.", 5, [["w", 0, 0, 0], ["box", 0, 1, "UNSCALE", { IN: "VELOCIDADE", HI_LIM: "2500.0", LO_LIM: "250.0", BIPOLAR: "M_BIPOLAR", RET_VAL: "ERRO_UNSCALE", OUT: "SAIDA" }]]),
  CLP.N("Velocidade 900 rpm", "Chave I124.0, quando acionada, atribui 900.0 para MD20. Não funciona se as chaves de outras velocidades estiverem acionadas juntas.", 2, [["no", 0, 0, "V900"], ["nc", 0, 1, "V1500"], ["nc", 0, 2, "V2000"], ["box", 0, 3, "MOVE", { IN: "900.0", OUT: "VELOCIDADE" }]]),
  CLP.N("Velocidade 1500 rpm", "Chave I124.1, quando acionada, atribui 1500.0 para MD20. Não funciona se as chaves de outras velocidades estiverem acionadas juntas.", 2, [["no", 0, 0, "V1500"], ["nc", 0, 1, "V900"], ["nc", 0, 2, "V2000"], ["box", 0, 3, "MOVE", { IN: "1500.0", OUT: "VELOCIDADE" }]]),
  CLP.N("Velocidade 2000 rpm", "Chave I124.2, quando acionada, atribui 2000.0 para MD20. Não funciona se as chaves de outras velocidades estiverem acionadas juntas.", 2, [["no", 0, 0, "V2000"], ["nc", 0, 1, "V900"], ["nc", 0, 2, "V1500"], ["box", 0, 3, "MOVE", { IN: "2000.0", OUT: "VELOCIDADE" }]]),
] }] });
