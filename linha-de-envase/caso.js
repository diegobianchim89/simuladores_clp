/* Linha de envase: garrafas, caixas de 12 e lote de 8 caixas */
(function () {
const D = CLP.D, S = CLP.svg;
const SX = 488, VEL = 110, GAP = 0.55;
CLP.caso({
  id: "linha-de-envase",
  titulo: "Linha de envase",
  resumo: "Uma esteira leva garrafas até uma encaixotadora. Cada caixa comporta 12 garrafas e o lote é de 8 caixas.",
  enunciado: [
    "O botão <b>LIGA</b> liga a <b>ESTEIRA</b> e inicia o ciclo. Se não houver lote em andamento (saldo em zero), LIGA também carrega o lote de 8 caixas.",
    "Um sensor fotoelétrico (<b>SENSOR</b>) detecta cada garrafa que passa em direção à encaixotadora.",
    "A cada <b>12 garrafas</b>, uma caixa está completa: a <b>SELADORA</b> é acionada por <b>3 segundos</b>, com a esteira parada. Depois de selar, a contagem de garrafas zera e a esteira volta.",
    "A cada caixa completada, o saldo de caixas restantes diminui. Quando chega a zero (8 caixas), a esteira desliga e a <b>LAMPADA</b> de fim de lote acende.",
    "Com a linha ligada, o <b>RESET</b> geral reinicia o processo: zera a contagem de garrafas e carrega de novo as 8 caixas. Sozinho, o RESET não liga a esteira.",
    "<b>DESLIGA</b> (NF) para a esteira e apaga a lâmpada. Use os contadores IEC <b>CTU</b> (garrafas, DB1) e <b>CTD</b> (caixas, DB2) e guarde os valores em <b>C_GARRAFA</b> e <b>C_CAIXA</b>.",
  ],
  simbolos: [
    ["LIGA", "I 124.0", "BOOL", "Liga a esteira"],
    ["SENSOR", "I 124.1", "BOOL", "Sensor de garrafa"],
    ["RESET", "I 124.2", "BOOL", "Reset geral / novo lote"],
    ["DESLIGA", "I 125.0", "BOOL", "Desliga (NF)"],
    ["M_LIGA", "M 0.0", "BOOL", "Sistema ligado"],
    ["M_CAIXA", "M 0.1", "BOOL", "Caixa completa"],
    ["M_LOTE", "M 0.3", "BOOL", "Fim de lote"],
    ["C_GARRAFA", "MW 10", "WORD", "Garrafas na caixa atual"],
    ["C_CAIXA", "MW 20", "WORD", "Caixas restantes no lote"],
    ["ESTEIRA", "Q 124.0", "BOOL", "Esteira"],
    ["SELADORA", "Q 124.1", "BOOL", "Seladora de caixas"],
    ["LAMPADA", "Q 124.2", "BOOL", "Lâmpada de fim de lote"],
    ["CTU", "SFB 0", "SFB 0", "Count Up"],
    ["CTD", "SFB 1", "SFB 1", "Count Down"],
    ["T_SELADORA", "T 1", "TIMER", "Tempo da seladora"],
  ],
  controles: [
    { tipo: "botao", s: "LIGA", rot: "LIGA", end: "I124.0", cor: "verde", tecla: "l" },
    { tipo: "botao", s: "RESET", rot: "RESET", end: "I124.2", cor: "amarelo", tecla: "r" },
    { tipo: "botao", s: "DESLIGA", rot: "DESLIGA", end: "I125.0", cor: "vermelho", nf: true, tecla: "d" },
    { tipo: "sensor", s: "SENSOR", rot: "SENSOR", end: "I124.1" },
  ],
  saidas: [{ s: "ESTEIRA", disp: "contator", tag: "K1", rot: "Esteira" }, { s: "SELADORA", disp: "solenoide", tag: "Y1", rot: "Seladora" }, { s: "LAMPADA", disp: "lampada", rot: "Fim de lote" }],
  leituras: ["C_GARRAFA", "C_CAIXA"],
  planta: {
    vb: [600, 300],
    estado: () => ({ gs: [], tg: 0, belt: 0, cx: 0, sel: 0, feitas: 0, sens: 0, sealing: false, ps: false }),
    passo(st, io, dt) {
      const s = dt / 1000;
      st.sel = io.bit("SELADORA") ? Math.min(1, st.sel + s * 3) : Math.max(0, st.sel - s * 3);
      if (st.cx >= 12 && st.sel > 0.9) st.sealing = true;
      if (st.sealing && !io.bit("SELADORA")) { st.sealing = false; st.cx = 0; st.feitas++; }
      if (io.modo === "plc") {
        // Na bancada: a esteira anda com ESTEIRA (Q124.0) e as garrafas fazem fila na entrada da caixa;
        // cada pulso na chave SENSOR da maleta coloca a garrafa da frente na caixa
        if (io.bit("ESTEIRA")) {
          st.belt += VEL * s; st.tg += s;
          st.gs.forEach((g, i) => { g.x = Math.min(g.x + VEL * s, SX - 10 - i * 26); });
          if (st.tg > GAP && (!st.gs.length || st.gs[st.gs.length - 1].x > 46)) { st.tg = 0; st.gs.push({ x: 20 }); }
        }
        const sn = io.bit("SENSOR");
        if (sn && !st.ps) { st.cx++; if (st.gs.length && st.gs[0].x > SX - 40) st.gs.shift(); }
        st.ps = sn;
        return;
      }
      st.sens = Math.max(0, st.sens - s);
      if (io.bit("ESTEIRA")) {
        st.belt += VEL * s; st.tg += s;
        for (const g of st.gs) g.x += VEL * s;
        if (st.tg > GAP) { st.tg = 0; st.gs.push({ x: 20 }); }
        const before = st.gs.length; st.gs = st.gs.filter(g => g.x < SX); const n = before - st.gs.length;
        if (n) { st.cx += n; st.sens = 0.12; }
      }
      io.set("SENSOR", st.sens > 0);
    },
    desenha(P) {
      S(P, "rect", { x: 10, y: 190, width: 490, height: 20, rx: 10, style: "fill:var(--rotor)" });
      const marks = S(P, "path", { d: [...Array(30)].map((_, i) => `M${10 + i * 20} 192v16`).join(""), "stroke-width": 2, style: "stroke:var(--fin)" });
      const g = S(P, "g");
      S(P, "rect", { x: 500, y: 150, width: 90, height: 70, rx: 4, style: "fill:#b58a5a;stroke:#7a5a38", "stroke-width": 2 });
      const fill = S(P, "rect", { x: 504, width: 82, style: "fill:#2a7fc0;opacity:.6" });
      const sealer = S(P, "rect", { x: 496, width: 98, height: 14, rx: 3, style: "fill:var(--metal-b)" });
      S(P, "rect", { x: 527, y: 30, width: 36, height: 56, rx: 5, style: "fill:var(--steel);stroke:var(--steel-d)", "stroke-width": 2 });
      const rodS = S(P, "rect", { x: 540, y: 86, width: 10, style: "fill:var(--blade);stroke:var(--steel-d)" });
      const sens = D.sensorTag(P, SX - 20, 240, "SENSOR");
      const l = D.lamp(P, 40, 50, 15, "Fim de lote", "#ffd54a");
      const t1 = S(P, "text", { x: 200, y: 50, class: "pl" }), t2 = S(P, "text", { x: 200, y: 76, class: "pl" }), t3 = S(P, "text", { x: 200, y: 100, class: "pm" });
      return (st, io) => {
        marks.setAttribute("transform", `translate(${-(st.belt % 20)} 0)`);
        g.innerHTML = ""; for (const b of st.gs) { S(g, "rect", { x: b.x - 7, y: 150, width: 14, height: 40, rx: 4, style: "fill:#4aa3e0;opacity:.85" }); S(g, "rect", { x: b.x - 3, y: 142, width: 6, height: 9, style: "fill:#2a6fa8" }); }
        const f = Math.min(12, st.cx) / 12; fill.setAttribute("y", 216 - f * 62); fill.setAttribute("height", f * 62);
        const ys = 96 + st.sel * 40; sealer.setAttribute("y", ys); rodS.setAttribute("height", ys - 86);
        sens.set(io.bit("SENSOR")); l.set(io.bit("LAMPADA"));
        t1.textContent = `Garrafas na caixa (C_GARRAFA): ${io.num("C_GARRAFA")}`;
        t2.textContent = `Caixas restantes (C_CAIXA): ${io.num("C_CAIXA")}`;
        t3.textContent = io.modo === "plc" ? "" : `Caixas seladas na simulação: ${st.feitas}`;
      };
    },
    mensagem(st, io) {
      if (io.bit("LAMPADA")) return { cls: "info", t: "Fim de lote", b: "Pressione LIGA para começar um novo lote de 8 caixas." };
      if (st.cx > 12) return { cls: "warn", t: "Caixa transbordando", b: "Passaram mais de 12 garrafas: a esteira deveria ter parado para selar." };
      if (io.bit("SELADORA")) return { cls: "info", t: "Selando a caixa", b: "A seladora trabalha por 3 s com a esteira parada." };
      if (io.bit("ESTEIRA")) return { cls: "good", t: "Envasando", b: "Cada garrafa que passa pelo sensor entra na caixa." };
      return { cls: "", t: "Linha parada", b: "Pressione LIGA para iniciar o ciclo." };
    },
  },
  testes: [
    { nome: "RESET sozinho não liga a esteira", dica: "Com a linha parada, RESET não deveria ligar a esteira.", fn: t => { t.espera(100); t.pulso("RESET"); t.espera(300); return !t.q("ESTEIRA"); } },
    { nome: "LIGA carrega o lote e liga a esteira", dica: "LIGA deveria ligar a esteira, apagar a lâmpada e carregar 8 em C_CAIXA.", fn: t => { t.espera(100); t.pulso("LIGA"); t.espera(300); return t.q("ESTEIRA") && !t.q("LAMPADA") && t.n("C_CAIXA") === 8; } },
    { nome: "Cada garrafa é contada", dica: "Cada garrafa no SENSOR deveria somar 1 em C_GARRAFA (MW10).", fn: t => { t.espera(100); t.pulso("LIGA"); t.espera(7000); const n = t.n("C_GARRAFA"); return n > 0 && n === t.planta.cx; } },
    { nome: "Com 12 garrafas, a seladora liga e a esteira para", dica: "Ao contar 12 garrafas, SELADORA deveria ligar e ESTEIRA desligar.", fn: t => { t.espera(100); t.pulso("LIGA"); let k = 0; while (!t.q("SELADORA") && k++ < 1000) t.espera(20); return t.q("SELADORA") && !t.q("ESTEIRA") && t.planta.cx === 12; } },
    { nome: "A seladora trabalha 3 s e a esteira volta", dica: "Depois de 3 s, a seladora deveria desligar, a contagem de garrafas zerar e a esteira voltar.", fn: t => { t.espera(100); t.pulso("LIGA"); let k = 0; while (!t.q("SELADORA") && k++ < 1000) t.espera(20); t.espera(2500); const a = t.q("SELADORA"); t.espera(800); return a && !t.q("SELADORA") && t.q("ESTEIRA") && t.n("C_GARRAFA") <= 1; } },
    { nome: "Cada caixa diminui o saldo", dica: "A cada caixa selada, C_CAIXA deveria diminuir 1.", fn: t => { t.espera(100); t.pulso("LIGA"); let k = 0; while (!t.q("SELADORA") && k++ < 1000) t.espera(20); t.espera(3500); return t.n("C_CAIXA") === 7; } },
    { nome: "Depois de 8 caixas, a esteira para e a lâmpada acende", dica: "Com o saldo em 0, a ESTEIRA deveria desligar e a LAMPADA acender.", fn: t => { t.espera(100); t.pulso("LIGA"); t.espera(100000); return !t.q("ESTEIRA") && t.q("LAMPADA") && t.planta.feitas === 8; } },
    { nome: "DESLIGA para a esteira", dica: "DESLIGA (NF) deveria desligar a esteira.", fn: t => { t.espera(100); t.pulso("LIGA"); const on = t.q("ESTEIRA"); t.pulso("DESLIGA"); t.espera(500); return on && !t.q("ESTEIRA"); } },
    { nome: "LIGA religa a esteira sem perder o lote", dica: "Depois de um DESLIGA, LIGA deveria religar a esteira mantendo o saldo de caixas.", fn: t => { t.espera(100); t.pulso("LIGA"); let k = 0; while (!t.q("SELADORA") && k++ < 1000) t.espera(20); t.espera(3500); t.pulso("DESLIGA"); if (t.n("C_CAIXA") !== 7) return false; const off = !t.q("ESTEIRA"); t.pulso("LIGA"); return off && t.q("ESTEIRA") && t.n("C_CAIXA") === 7; } },
    { nome: "RESET com a linha ligada reinicia o lote", dica: "Com a esteira andando, RESET deveria zerar C_GARRAFA e carregar 8 em C_CAIXA.", fn: t => { t.espera(100); t.pulso("LIGA"); let k = 0; while (!t.q("SELADORA") && k++ < 1000) t.espera(20); t.espera(5000); const a = t.n("C_CAIXA") === 7 && t.n("C_GARRAFA") > 0; t.pulso("RESET"); return a && t.n("C_CAIXA") === 8 && t.n("C_GARRAFA") <= 1 && t.q("ESTEIRA"); } },
  ],
});
})();
