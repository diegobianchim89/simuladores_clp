/* Partida direta de motor trifásico */
(function () {
const D = CLP.D;
let IO = null, ST = null;
CLP.caso({
  id: "partida-direta",
  titulo: "Partida direta de motor trifásico",
  resumo: "O CLP substitui o diagrama de comando de uma partida direta.",
  enunciado: [
    "O botão <b>LIGA</b> liga o motor pelo contator K1 (bobina <b>SAIDA</b>).",
    "O motor continua ligado depois que LIGA é solto.",
    "O botão <b>DESLIGA</b> desliga o motor. É um botão <b>NF</b>: solto, a entrada fica em 1.",
    "O relé térmico (<b>TERMICO</b>) tem contato <b>NF</b>: com o motor normal a entrada fica em 1; se o relé desarmar, vai para 0 e o motor precisa parar.",
    "Depois de um desarme, o motor só volta a ligar com um novo comando em LIGA.",
  ],
  simbolos: [
    ["SAIDA", "Q 124.0", "BOOL", "Bobina do contator 24 V"],
    ["DESLIGA", "I 125.0", "BOOL", "Botão NF"],
    ["TERMICO", "I 124.1", "BOOL", "Contato NF do relé térmico"],
    ["LIGA", "I 124.0", "BOOL", "Botão NA"],
  ],
  controles: [
    { tipo: "botao", s: "LIGA", rot: "LIGA", end: "I124.0", cor: "verde", tecla: "l" },
    { tipo: "botao", s: "DESLIGA", rot: "DESLIGA", end: "I125.0", cor: "vermelho", nf: true, tecla: "d" },
    { tipo: "chave", s: "TERMICO", rot: "Relé térmico", end: "I124.1", nf: true, estados: ["Normal", "Desarmado"], vermelha: true, tag: "F1" },
  ],
  saidas: [{ s: "SAIDA", disp: "contator", tag: "K1", rot: "Contator K1" }],
  planta: {
    vb: [760, 380],
    estado: () => ({ speed: 0, ang: 0, plug: 0, blink: 0 }),
    passo(st, io, dt) { st.blink += dt / 1000; D.motorFisica(st, io.bit("SAIDA") ? 1 : 0, dt); },
    desenha(P) {
      const up = D.forca(P, [{ tag: "K1", sym: "SAIDA", adr: "Q124.0", x: [150, 180, 210], map: [0, 1, 2], on: () => IO.bit("SAIDA") }], {
        tripped: () => false, blink: () => ST.blink,
        extra(P, MC, MR) {
          const t = CLP.svg(P, "text", { x: MC.x, y: MC.y + MR + 40, "text-anchor": "middle", class: "pl" });
          return () => { const des = !IO.bit("TERMICO"); t.textContent = des ? "Relé térmico F1 DESARMADO" : "Relé térmico F1 normal"; t.style.fill = des ? "var(--bad)" : "var(--muted)"; };
        },
      });
      return (st, io) => { IO = io; ST = st; up(st.speed, st.ang); };
    },
    mensagem(st, io) {
      if (!io.bit("TERMICO")) return { cls: "warn", t: "Relé térmico desarmado", b: io.bit("SAIDA") ? "O motor continua ligado com o relé desarmado: o programa precisa desligar a saída." : "A entrada TERMICO foi a 0. Volte a chave para Normal para rearmar." };
      if (io.bit("SAIDA")) return { cls: "good", t: "Motor ligado", b: "K1 fechado. O motor parte direto na tensão da rede." };
      return { cls: "", t: "Motor desligado", b: "Pressione LIGA. DESLIGA e o relé térmico são contatos NF: em repouso, as entradas ficam em 1." };
    },
  },
  testes: [
    { nome: "Repouso: motor desligado", dica: "Sem nenhum botão pressionado, a saída SAIDA deveria estar em 0.", fn: t => { t.espera(300); return !t.q("SAIDA"); } },
    { nome: "LIGA liga o motor", dica: "Ao pressionar LIGA, SAIDA (Q124.0) deveria ligar. Lembre que DESLIGA e TERMICO ficam em 1 quando está tudo normal.", fn: t => { t.aperta("LIGA"); t.espera(300); return t.q("SAIDA"); } },
    { nome: "O motor continua ligado ao soltar LIGA", dica: "A saída desliga quando LIGA é solto. O motor precisa se manter ligado sozinho (selo).", fn: t => { t.pulso("LIGA"); t.espera(500); return t.q("SAIDA"); } },
    { nome: "DESLIGA desliga o motor", dica: "Com DESLIGA pressionado, o motor deveria parar e continuar parado depois de soltar.", fn: t => { t.pulso("LIGA"); const on = t.q("SAIDA"); t.aperta("DESLIGA"); t.espera(300); const a = !t.q("SAIDA"); t.solta("DESLIGA"); t.espera(300); return on && a && !t.q("SAIDA"); } },
    { nome: "Com DESLIGA pressionado, o motor não parte", dica: "Mesmo pressionando LIGA, o motor não pode ligar enquanto DESLIGA está pressionado.", fn: t => { t.aperta("DESLIGA"); t.aperta("LIGA"); t.espera(300); const a = !t.q("SAIDA"); t.solta("DESLIGA"); t.espera(300); return a && t.q("SAIDA"); } },
    { nome: "Relé térmico desarmado desliga o motor", dica: "Quando o relé térmico desarma (entrada TERMICO vai a 0), o motor precisa parar.", fn: t => { t.pulso("LIGA"); const on = t.q("SAIDA"); t.chave("TERMICO", true); t.espera(300); return on && !t.q("SAIDA"); } },
    { nome: "Com o relé desarmado, o motor não parte", dica: "Com o relé térmico desarmado, LIGA não pode ligar o motor.", fn: t => { t.chave("TERMICO", true); t.aperta("LIGA"); t.espera(300); const a = !t.q("SAIDA"); t.chave("TERMICO", false); t.espera(300); return a && t.q("SAIDA"); } },
    { nome: "Rearmado o relé, o motor só volta com novo LIGA", dica: "Depois de rearmar o relé, o motor não pode voltar sozinho: só com um novo pulso em LIGA.", fn: t => { t.pulso("LIGA"); t.chave("TERMICO", true); t.espera(300); t.chave("TERMICO", false); t.espera(300); const a = !t.q("SAIDA"); t.pulso("LIGA"); return a && t.q("SAIDA"); } },
  ],
});
})();
