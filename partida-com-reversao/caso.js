/* Partida direta com reversão de motor trifásico */
(function () {
const D = CLP.D;
let IO = null, ST = null;
const both = io => io.bit("DIRETA") && io.bit("REVERSA");
CLP.caso({
  id: "partida-com-reversao",
  titulo: "Partida direta com reversão",
  resumo: "Um motor trifásico precisa girar nos dois sentidos, comandado por três botões.",
  enunciado: [
    "<b>LIGA_DIR</b> liga o motor no sentido direto, pelo contator K1 (<b>DIRETA</b>).",
    "<b>LIGA_REV</b> liga o motor no sentido reverso, pelo contator K2 (<b>REVERSA</b>).",
    "<b>DESL</b> desliga o motor em qualquer sentido. É um botão <b>NF</b>: solto, a entrada fica em 1.",
    "O motor continua ligado depois que o botão de partida é solto.",
    "K1 e K2 nunca podem ligar ao mesmo tempo: isso é curto-circuito entre fases.",
    "Com o motor ligado num sentido, o botão do outro sentido não tem efeito. É preciso desligar antes.",
    "O relé térmico <b>F1</b> tem contato <b>NF</b>: normal = 1; se desarmar (0), o motor para.",
  ],
  simbolos: [
    ["LIGA_DIR", "I 124.0", "BOOL", "Botão de ligar a rotação direta"],
    ["LIGA_REV", "I 124.1", "BOOL", "Botão de ligar a rotação reversa"],
    ["F1", "I 124.2", "BOOL", "Contato NF do relé térmico"],
    ["DESL", "I 125.0", "BOOL", "Botão de desliga (NF)"],
    ["DIRETA", "Q 124.0", "BOOL", "Contator para rotação direta"],
    ["REVERSA", "Q 124.1", "BOOL", "Contator para rotação reversa"],
  ],
  controles: [
    { tipo: "botao", s: "LIGA_DIR", rot: "LIGA_DIR", end: "I124.0", cor: "verde", tecla: "d" },
    { tipo: "botao", s: "LIGA_REV", rot: "LIGA_REV", end: "I124.1", cor: "azul", tecla: "r" },
    { tipo: "botao", s: "DESL", rot: "DESL", end: "I125.0", cor: "vermelho", nf: true, tecla: "s" },
    { tipo: "chave", s: "F1", rot: "Relé térmico", end: "I124.2", nf: true, estados: ["Normal", "Desarmado"], vermelha: true, tag: "F1" },
  ],
  saidas: [{ s: "DIRETA", disp: "contator", tag: "K1", rot: "Contator K1" }, { s: "REVERSA", disp: "contator", tag: "K2", rot: "Contator K2" }],
  seguranca: io => both(io) ? "K1 e K2 ligaram juntos: curto-circuito entre fases. Falta bloquear uma saída pela outra (intertravamento)." : null,
  planta: {
    vb: [760, 380],
    estado: () => ({ speed: 0, ang: 0, plug: 0, blink: 0, tripped: false }),
    passo(st, io, dt) {
      st.blink += dt / 1000;
      if (both(io)) st.tripped = true;
      const k1 = io.bit("DIRETA"), k2 = io.bit("REVERSA");
      D.motorFisica(st, st.tripped ? 0 : k1 && !k2 ? 1 : k2 && !k1 ? -1 : 0, dt);
    },
    desenha(P) {
      const up = D.forca(P, [
        { tag: "K1", sym: "DIRETA", adr: "Q124.0", x: [120, 150, 180], map: [0, 1, 2], on: () => IO.bit("DIRETA") },
        { tag: "K2", sym: "REVERSA", adr: "Q124.1", x: [300, 330, 360], map: [2, 1, 0], on: () => IO.bit("REVERSA") },
      ], {
        tripped: () => ST.tripped, blink: () => ST.blink,
        extra(P, MC, MR) {
          const t = CLP.svg(P, "text", { x: MC.x, y: MC.y + MR + 40, "text-anchor": "middle", class: "pl" });
          return () => { const des = !IO.bit("F1"); t.textContent = des ? "Relé térmico F1 DESARMADO" : "Relé térmico F1 normal"; t.style.fill = des ? "var(--bad)" : "var(--muted)"; };
        },
      });
      return (st, io) => { IO = io; ST = st; up(st.speed, st.ang); };
    },
    mensagem(st, io) {
      if (st.tripped) return { cls: "bad", t: "Curto-circuito entre fases", b: "K1 e K2 ligaram ao mesmo tempo e o disjuntor Q1 desarmou. Revise o intertravamento e rearme.", botao: "Rearmar Q1" };
      if (st.plug > 0) return { cls: "warn", t: "Reversão com o motor girando", b: "Frenagem por contracorrente: pico de corrente e esforço mecânico. O ideal é esperar o motor parar." };
      if (!io.bit("F1")) return { cls: "warn", t: "Relé térmico desarmado", b: io.bit("DIRETA") || io.bit("REVERSA") ? "O motor continua ligado com o relé desarmado: o programa precisa desligar a saída." : "Volte a chave para Normal para rearmar." };
      if (io.bit("DIRETA")) return { cls: "good", t: "K1 (DIRETA) ligado", b: "K1 liga as fases na ordem L1→U1, L2→V1, L3→W1." };
      if (io.bit("REVERSA")) return { cls: "info", t: "K2 (REVERSA) ligado", b: "K2 troca L1 com L3: a sequência inverte e o motor gira ao contrário." };
      return { cls: "", t: "Motor desligado", b: "Pressione LIGA_DIR ou LIGA_REV." };
    },
    botao(st, io) { if (!both(io)) st.tripped = false; },
  },
  testes: [
    { nome: "Repouso: motor desligado", dica: "Sem nenhum botão pressionado, as duas saídas deveriam estar em 0.", fn: t => { t.espera(300); return !t.q("DIRETA") && !t.q("REVERSA"); } },
    { nome: "LIGA_DIR liga DIRETA", dica: "Ao pressionar LIGA_DIR, DIRETA (Q124.0) deveria ligar. Lembre que DESL e F1 ficam em 1 quando está tudo normal.", fn: t => { t.aperta("LIGA_DIR"); t.espera(300); return t.q("DIRETA") && !t.q("REVERSA"); } },
    { nome: "DIRETA continua ligada ao soltar o botão", dica: "A saída desliga quando o botão é solto. Falta o selo.", fn: t => { t.pulso("LIGA_DIR"); t.espera(400); return t.q("DIRETA"); } },
    { nome: "DESL desliga o sentido direto", dica: "Com DESL pressionado o motor deveria parar e continuar parado depois de soltar.", fn: t => { t.pulso("LIGA_DIR"); const on = t.q("DIRETA"); t.pulso("DESL"); return on && !t.q("DIRETA"); } },
    { nome: "LIGA_REV liga REVERSA", dica: "Ao pressionar LIGA_REV, REVERSA (Q124.1) deveria ligar.", fn: t => { t.aperta("LIGA_REV"); t.espera(300); return t.q("REVERSA") && !t.q("DIRETA"); } },
    { nome: "REVERSA continua ligada ao soltar o botão", dica: "Falta o selo no sentido reverso.", fn: t => { t.pulso("LIGA_REV"); t.espera(400); return t.q("REVERSA"); } },
    { nome: "DESL desliga o sentido reverso", dica: "Com DESL pressionado o motor deveria parar.", fn: t => { t.pulso("LIGA_REV"); const on = t.q("REVERSA"); t.pulso("DESL"); return on && !t.q("REVERSA"); } },
    { nome: "Ligado direto, LIGA_REV não tem efeito", dica: "Com o motor no sentido direto, LIGA_REV não pode ligar REVERSA nem desligar DIRETA.", fn: t => { t.pulso("LIGA_DIR"); t.pulso("LIGA_REV"); return t.q("DIRETA") && !t.q("REVERSA"); } },
    { nome: "Ligado reverso, LIGA_DIR não tem efeito", dica: "Com o motor no sentido reverso, LIGA_DIR não pode ligar DIRETA nem desligar REVERSA.", fn: t => { t.pulso("LIGA_REV"); t.pulso("LIGA_DIR"); return t.q("REVERSA") && !t.q("DIRETA"); } },
    { nome: "Os dois botões juntos não ligam K1 e K2", dica: "Com os dois botões pressionados, as duas saídas ligaram.", fn: t => { t.aperta("LIGA_DIR"); t.aperta("LIGA_REV"); t.espera(500); const ok = !(t.q("DIRETA") && t.q("REVERSA")); t.solta("LIGA_DIR"); t.solta("LIGA_REV"); t.pulso("DESL"); t.pulso("LIGA_DIR"); return ok && t.q("DIRETA"); } },
    { nome: "Com DESL pressionado, o motor não parte", dica: "Mesmo pressionando LIGA_DIR, o motor não pode ligar enquanto DESL está pressionado.", fn: t => { t.aperta("DESL"); t.aperta("LIGA_DIR"); t.espera(300); const a = !t.q("DIRETA"); t.solta("DESL"); t.espera(300); return a && t.q("DIRETA"); } },
    { nome: "Relé térmico desarmado desliga o motor", dica: "Quando F1 desarma (entrada vai a 0), o motor precisa parar nos dois sentidos.", fn: t => { t.pulso("LIGA_DIR"); const a = t.q("DIRETA"); t.chave("F1", true); t.espera(300); const b = !t.q("DIRETA"); t.chave("F1", false); t.pulso("LIGA_REV"); const c = t.q("REVERSA"); t.chave("F1", true); t.espera(300); return a && b && c && !t.q("REVERSA"); } },
    { nome: "Com F1 desarmado, o motor não parte", dica: "Com o relé térmico desarmado, nenhum sentido pode ligar.", fn: t => { t.chave("F1", true); t.pulso("LIGA_DIR"); t.pulso("LIGA_REV"); const a = !t.q("DIRETA") && !t.q("REVERSA"); t.chave("F1", false); t.pulso("LIGA_DIR"); return a && t.q("DIRETA"); } },
  ],
});
})();
