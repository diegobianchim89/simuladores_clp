/* Gravação de peças: esteira, cilindro e lote de 10 peças */
(function () {
const D = CLP.D, S = CLP.svg;
const ST_X = 300, VEL = 70, GAP = 140;
CLP.caso({
  id: "gravacao-de-pecas",
  titulo: "Gravação de peças",
  resumo: "Uma esteira transportadora desloca peças para receber uma gravação feita por um cilindro.",
  enunciado: [
    "Acionando <b>START</b>, o sistema entra em funcionamento automático e a esteira (<b>K1</b>) leva a peça até o sensor <b>S3</b>, onde para.",
    "Com a peça em S3 e o cilindro recuado (<b>S1</b>), o cilindro avança (<b>SAX</b>), pressiona a peça por <b>3 segundos</b> no fim do curso (<b>S2</b>) e então recua (<b>SRX</b>), liberando a esteira.",
    "A válvula do cilindro é 5/2 de duplo solenoide: SAX manda avançar e SRX manda recuar.",
    "Depois de <b>10 peças</b> processadas (contadas na saída de S3), o sistema desliga. Um novo pulso em START inicia outro lote.",
    "O botão <b>S0</b>, com contato <b>NF</b>, interrompe o funcionamento da máquina.",
  ],
  simbolos: [
    ["C_PECA", "C 0", "COUNTER", "Contador para o número de peças"],
    ["START", "I 124.0", "BOOL", "Início do ciclo"],
    ["S3", "I 124.1", "BOOL", "Sensor de peça"],
    ["S1", "I 124.2", "BOOL", "Sensor de cilindro recuado"],
    ["S2", "I 124.3", "BOOL", "Sensor de cilindro avançado"],
    ["S0", "I 125.0", "BOOL", "Interrupção do ciclo (NF)"],
    ["P_LIGA", "M 0.0", "BOOL", "Borda de subida do início do sistema"],
    ["M_LIGA", "M 0.1", "BOOL", "Memória de sistema ligado"],
    ["P_SAIDA", "M 0.2", "BOOL", "Pulso de saída da peça"],
    ["M_CONT", "M 0.3", "BOOL", "Memória de limite de contagem"],
    ["P_RESETK1", "M 0.4", "BOOL", "Pulso de desliga do K1"],
    ["P_RESETSRX", "M 0.5", "BOOL", "Resetar solenoide recuo do cilindro"],
    ["SET_K1", "M 0.6", "BOOL", "Pulso de acionamento de K1"],
    ["P_AVANCO", "M 0.7", "BOOL", "Pulso de avanço do cilindro"],
    ["P_FIM", "M 1.0", "BOOL", "Pulso de fim do ciclo"],
    ["CONT_PECA", "MW 10", "WORD", "Contagem de peças"],
    ["K1", "Q 124.0", "BOOL", "Esteira"],
    ["SAX", "Q 124.1", "BOOL", "Solenoide de avanço do cilindro X"],
    ["SRX", "Q 124.2", "BOOL", "Solenoide de recuo do cilindro X"],
    ["T_AVANCO", "T 0", "TIMER", "Temporização do avanço"],
  ],
  controles: [
    { tipo: "botao", s: "START", rot: "START", end: "I124.0", cor: "verde", tecla: "s" },
    { tipo: "botao", s: "S0", rot: "S0 parar", end: "I125.0", cor: "vermelho", nf: true, tecla: "p" },
    { tipo: "sensor", s: "S3", rot: "S3 peça", end: "I124.1" },
    { tipo: "sensor", s: "S1", rot: "S1 recuado", end: "I124.2" },
    { tipo: "sensor", s: "S2", rot: "S2 avançado", end: "I124.3" },
  ],
  saidas: [{ s: "K1", disp: "contator", tag: "K1", rot: "Esteira" }, { s: "SAX", disp: "solenoide", tag: "SAX", rot: "Avanço" }, { s: "SRX", disp: "solenoide", tag: "SRX", rot: "Recuo" }],
  leituras: ["CONT_PECA"],
  planta: {
    vb: [600, 320],
    estado: () => ({ pecas: [{ x: 60, g: false }], pos: 0, dir: 0, belt: 0, feitas: 0 }),
    passo(st, io, dt) {
      const s = dt / 1000;
      if (io.bit("SAX") && !io.bit("SRX")) st.dir = 1; else if (io.bit("SRX") && !io.bit("SAX")) st.dir = -1;
      st.pos = Math.max(0, Math.min(1, st.pos + st.dir * 0.8 * s));
      const at = p => Math.abs(p.x - ST_X) < 14;
      if (io.bit("K1")) {
        st.belt += VEL * s;
        const front = st.pecas.filter(p => p.x < ST_X - 14 || p.x > ST_X + 14 || true);
        for (const p of st.pecas) {
          const blocked = st.pos > 0.05 && p.x < ST_X && p.x + VEL * s >= ST_X - 26;
          if (!blocked) p.x += VEL * s;
        }
        const last = st.pecas[st.pecas.length - 1];
        if (!last || last.x > 60 + GAP) st.pecas.push({ x: 60, g: false });
      }
      for (const p of st.pecas) if (at(p) && st.pos > 0.9) p.g = true;
      const before = st.pecas.length;
      st.pecas = st.pecas.filter(p => p.x < 580);
      st.feitas += before - st.pecas.length;
      if (io.modo !== "plc") { io.set("S3", st.pecas.some(at)); io.set("S1", st.pos <= 0.02); io.set("S2", st.pos >= 0.98); }
    },
    desenha(P) {
      S(P, "rect", { x: 20, y: 216, width: 560, height: 26, rx: 13, style: "fill:var(--rotor)" });
      const rollers = [...Array(9)].map((_, i) => S(P, "circle", { cx: 40 + i * 65, cy: 229, r: 9, style: "fill:var(--steel-d)" }));
      const marks = S(P, "path", { d: [...Array(30)].map((_, i) => `M${20 + i * 20} 218v22`).join(""), "stroke-width": 2, style: "stroke:var(--fin)" });
      S(P, "rect", { x: ST_X - 70, y: 20, width: 140, height: 14, style: "fill:var(--steel-d)" });
      S(P, "rect", { x: ST_X - 24, y: 34, width: 48, height: 70, rx: 5, style: "fill:var(--steel);stroke:var(--steel-d)", "stroke-width": 2 });
      const rod = S(P, "rect", { x: ST_X - 6, y: 104, width: 12, style: "fill:var(--blade);stroke:var(--steel-d)" });
      const head = S(P, "rect", { x: ST_X - 22, width: 44, height: 14, rx: 3, style: "fill:var(--metal-b)" });
      const s1 = D.sensorTag(P, ST_X - 60, 46, "S1", true), s2 = D.sensorTag(P, ST_X - 60, 92, "S2", true), s3 = D.sensorTag(P, ST_X, 270, "S3");
      const g = S(P, "g");
      const cnt = S(P, "text", { x: 580, y: 60, "text-anchor": "end", class: "pbig" }), sub = S(P, "text", { x: 580, y: 84, "text-anchor": "end", class: "pm" });
      const k = S(P, "text", { x: 20, y: 300, class: "pm" });
      return (st, io) => {
        const ext = st.pos * 58; rod.setAttribute("height", 10 + ext); head.setAttribute("y", 112 + ext);
        marks.setAttribute("transform", `translate(${-(st.belt % 20)} 0)`);
        g.innerHTML = "";
        for (const p of st.pecas) { S(g, "rect", { x: p.x - 18, y: 182, width: 36, height: 34, rx: 4, style: `fill:${p.g ? "#3cc077" : "#c2703f"};stroke:rgba(0,0,0,.25)` }); if (p.g) S(g, "text", { x: p.x, y: 204, "text-anchor": "middle", class: "pt", style: "fill:#fff" }, "✓"); }
        s1.set(io.bit("S1")); s2.set(io.bit("S2")); s3.set(io.bit("S3"));
        cnt.textContent = `${io.num("CONT_PECA")} peças`; sub.textContent = "contagem do CLP (CONT_PECA)";
        k.textContent = io.bit("K1") ? "Esteira andando" : "Esteira parada";
      };
    },
    mensagem(st, io) {
      if (io.bit("SAX") && io.bit("SRX")) return { cls: "warn", t: "SAX e SRX ligados juntos", b: "Com os dois solenoides ligados, a válvula fica no último estado. Desligue um antes de ligar o outro." };
      if (st.pos > 0.98) return { cls: "info", t: "Gravando a peça", b: "O cilindro pressiona a peça por 3 s antes de recuar." };
      if (io.bit("K1")) return { cls: "good", t: "Esteira em movimento", b: "Levando a próxima peça até S3." };
      return { cls: "", t: "Máquina parada", b: "START inicia um lote de 10 peças. S0 interrompe." };
    },
  },
  testes: [
    { nome: "Repouso: tudo desligado", dica: "Sem START, a esteira e o cilindro não podem ligar.", fn: t => { t.espera(500); return !t.q("K1") && !t.q("SAX"); } },
    { nome: "START liga a esteira", dica: "Um pulso em START deveria ligar K1 (S0 fica em 1 em repouso).", fn: t => { t.pulso("START"); t.espera(500); return t.q("K1"); } },
    { nome: "A esteira para com a peça em S3", dica: "Quando a peça chega em S3, K1 deveria desligar.", fn: t => { t.pulso("START"); let k = 0; while (!t.io.bit("S3") && k++ < 400) t.espera(20); t.espera(300); return t.io.bit("S3") && !t.q("K1"); } },
    { nome: "Com a peça em S3, o cilindro avança", dica: "Com a peça em S3 e o cilindro recuado, SAX deveria ligar.", fn: t => { t.pulso("START"); t.espera(4500); return t.planta.pos > 0.3 || t.q("SAX"); } },
    { nome: "Pressiona por 3 s e recua", dica: "No fim do curso (S2), o cilindro deveria ficar 3 s avançado e então recuar (SRX).", fn: t => { t.pulso("START"); let k = 0; while (!t.io.bit("S2") && k++ < 600) t.espera(20); if (!t.io.bit("S2")) return false; t.espera(2500); const a = t.planta.pos > 0.95; t.espera(1800); return a && t.planta.pos < 0.8; } },
    { nome: "Depois do recuo, a esteira volta a andar", dica: "Quando o cilindro termina de recuar (S1), a esteira deveria ligar de novo.", fn: t => { t.pulso("START"); t.espera(4000); let k = 0; while (!t.io.bit("S2") && k++ < 600) t.espera(20); t.espera(5500); return t.q("K1"); } },
    { nome: "Conta as peças processadas", dica: "Cada peça que sai de S3 deveria somar 1 em CONT_PECA (MW10).", fn: t => { t.pulso("START"); t.espera(20000); const n = t.n("CONT_PECA"); return n >= 2 && n <= 4; } },
    { nome: "Depois de 10 peças o sistema desliga", dica: "Ao chegar em 10 peças, a esteira e o cilindro deveriam desligar até um novo START.", fn: t => { t.pulso("START"); t.espera(110000); const a = !t.q("K1") && !t.q("SAX") && t.n("CONT_PECA") >= 10; t.espera(3000); return a && !t.q("K1"); } },
    { nome: "Novo START começa outro lote", dica: "Depois do fim do lote, START deveria zerar a contagem e ligar a esteira de novo.", fn: t => { t.pulso("START"); t.espera(110000); t.pulso("START"); t.espera(500); return t.q("K1") && t.n("CONT_PECA") === 0; } },
    { nome: "S0 interrompe a máquina", dica: "S0 (NF) deveria desligar a esteira e o avanço do cilindro.", fn: t => { t.pulso("START"); t.espera(800); const on = t.q("K1"); t.pulso("S0"); t.espera(500); return on && !t.q("K1") && !t.q("SAX"); } },
  ],
});
})();
