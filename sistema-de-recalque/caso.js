/* Sistema de recalque: modo manual e automático com duas FCs */
(function () {
const D = CLP.D, S = CLP.svg;
const SN = { SNBC: 0.2, SNAC: 0.85, SNBT: 0.12 };
CLP.caso({
  id: "sistema-de-recalque",
  titulo: "Sistema de recalque",
  resumo: "Um tanque abastece uma caixa, que por sua vez alimenta um sistema de refrigeração de injetoras plásticas.",
  enunciado: [
    "<b>Modo MANUAL</b> (CS = 0), para encher a caixa: um pulso em <b>LIGA</b> liga a bomba <b>B1</b>, que continua ligada; um pulso em <b>DESL</b> desliga.",
    "<b>Modo AUTOMÁTICO</b> (CS = 1), ciclo contínuo: um pulso em LIGA ativa o ciclo. B1 liga sempre que a caixa estiver abaixo do nível mínimo (<b>SNBC</b> = 0) e houver água no tanque (<b>SNBT</b> = 1).",
    "Quando a caixa atinge o nível máximo (<b>SNAC</b> = 1), B1 desliga e o conjunto <b>BSOL</b> (bomba e solenoide) liga para alimentar o processo, até a caixa voltar abaixo do mínimo.",
    "No automático, um pulso em DESL interrompe o ciclo a qualquer instante. DESL é <b>NF</b>.",
    "Organize o programa em duas funções: <b>MANUAL</b> (FC1, com parâmetros) e <b>AUTO</b> (FC2), chamadas no OB1 conforme a chave CS.",
  ],
  nota: "Os sensores de nível dão 1 quando a água está na altura deles ou acima.",
  simbolos: [
    ["CS", "I 124.0", "BOOL", "Chave seletora auto/manual"],
    ["DESL", "I 125.0", "BOOL", "Pulsador desliga (NF)"],
    ["LIGA", "I 124.5", "BOOL", "Pulsador liga"],
    ["SNBC", "I 124.1", "BOOL", "Sensor de nível baixo da caixa"],
    ["SNAC", "I 124.2", "BOOL", "Sensor de nível alto da caixa"],
    ["SNBT", "I 124.3", "BOOL", "Sensor de nível baixo do tanque"],
    ["B1", "Q 124.0", "BOOL", "Bomba de recalque"],
    ["BSOL", "Q 124.1", "BOOL", "Conjunto bomba e solenoide do processo"],
    ["MANUAL", "FC 1", "FC 1", "Sistema manual de acionamento da bomba"],
    ["AUTO", "FC 2", "FC 2", "Modo automático do recalque"],
  ],
  controles: [
    { tipo: "chave", s: "CS", rot: "CS", end: "I124.0", estados: ["MANUAL", "AUTO"], tecla: "c" },
    { tipo: "botao", s: "LIGA", rot: "LIGA", end: "I124.5", cor: "verde", tecla: "l" },
    { tipo: "botao", s: "DESL", rot: "DESL", end: "I125.0", cor: "vermelho", nf: true, tecla: "d" },
    { tipo: "sensor", s: "SNBC", rot: "SNBC", end: "I124.1" },
    { tipo: "sensor", s: "SNAC", rot: "SNAC", end: "I124.2" },
    { tipo: "sensor", s: "SNBT", rot: "SNBT", end: "I124.3" },
  ],
  saidas: [{ s: "B1", disp: "contator", tag: "B1", rot: "Bomba de recalque" }, { s: "BSOL", disp: "contator", tag: "BSOL", rot: "Bomba e solenoide" }],
  planta: {
    vb: [600, 380],
    estado: () => ({ cx: 0.1, tq: 0.8, a1: 0, a2: 0, f: 0, over: false }),
    passo(st, io, dt) {
      const s = dt / 1000, b1 = io.bit("B1") && st.tq > 0.02, bs = io.bit("BSOL") && st.cx > 0.01;
      const q1 = b1 ? 0.1 * s : 0, q2 = bs ? 0.07 * s : 0;
      // O processo consome a água da caixa; o tanque se enche sozinho pelo abastecimento
      st.fill = st.tq < 0.95;
      st.cx += q1 - q2; st.tq += -q1 * 0.7 + (st.fill ? 0.03 * s : 0);
      st.over = st.cx > 1; st.cx = Math.max(0, Math.min(1, st.cx)); st.tq = Math.max(0, Math.min(1, st.tq));
      st.a1 = (st.a1 + (b1 ? 900 : 0) * s) % 360; st.a2 = (st.a2 + (bs ? 900 : 0) * s) % 360; st.f += s;
      io.set("SNBC", st.cx >= SN.SNBC); io.set("SNAC", st.cx >= SN.SNAC); io.set("SNBT", st.tq >= SN.SNBT);
    },
    desenha(P) {
      const pipe = d => { S(P, "path", { d, fill: "none", "stroke-width": 12, "stroke-linejoin": "round", style: "stroke:var(--steel)" }); return S(P, "path", { d, fill: "none", "stroke-width": 4, "stroke-dasharray": "8 10", style: "stroke:var(--water)" }); };
      const p1 = pipe("M470 330V350H330V235M330 195V20H150V40");
      const p2 = pipe("M120 240V272M138 290H186");
      const p3 = pipe("M598 165H556V205");
      S(P, "rect", { x: 186, y: 268, width: 120, height: 46, rx: 8, style: "fill:var(--metal-b)" });
      S(P, "text", { x: 246, y: 297, "text-anchor": "middle", class: "pl", style: "fill:#fff" }, "Injetoras");
      S(P, "text", { x: 592, y: 155, "text-anchor": "end", class: "pm" }, "Abastecimento");
      const caixa = D.tank(P, 60, 40, 150, 200, "Caixa"), tanque = D.tank(P, 400, 200, 180, 150, "Tanque");
      const b1 = D.pump(P, 330, 215, "B1"), bs = D.pump(P, 120, 290, "");
      S(P, "text", { x: 120, y: 336, "text-anchor": "middle", class: "pl" }, "BSOL"); S(P, "text", { x: 246, y: 336, "text-anchor": "middle", class: "pm" }, "Refrigeração");
      const lvl = (y0, h, f) => y0 + h - f * h;
      const tags = [["SNAC", 210, lvl(40, 200, SN.SNAC)], ["SNBC", 210, lvl(40, 200, SN.SNBC)], ["SNBT", 580, lvl(200, 150, SN.SNBT)]].map(([k, x, y]) => [k, D.sensorTag(P, x + 16, y, k)]);
      const over = S(P, "text", { x: 135, y: 30, "text-anchor": "middle", class: "pl", style: "fill:var(--bad)" });
      const modo = S(P, "text", { x: 590, y: 24, "text-anchor": "end", class: "pl" });
      return (st, io) => {
        caixa.set(st.cx); tanque.set(st.tq); b1.set(st.a1); bs.set(st.a2);
        p1.style.opacity = io.bit("B1") && st.tq > 0.02 ? 1 : 0; p1.setAttribute("stroke-dashoffset", -st.f * 40);
        p2.style.opacity = io.bit("BSOL") && st.cx > 0.01 ? 1 : 0; p2.setAttribute("stroke-dashoffset", -st.f * 40);
        p3.style.opacity = st.fill ? 1 : 0; p3.setAttribute("stroke-dashoffset", -st.f * 25);
        tags.forEach(([k, g]) => g.set(io.bit(k)));
        over.textContent = st.over ? "Transbordando!" : "";
        modo.textContent = io.bit("CS") ? "Modo AUTOMÁTICO" : "Modo MANUAL";
      };
    },
    acoes: [{ rot: "Esvaziar a caixa", fn: st => { st.cx = 0.05; } }, { rot: "Esvaziar o tanque", fn: st => { st.tq = 0.03; } }, { rot: "Encher o tanque", fn: st => { st.tq = 0.9; } }],
    mensagem(st, io) {
      if (st.over) return { cls: "warn", t: "Caixa transbordando", b: "No manual, o operador é quem desliga a bomba. No automático, SNAC deveria desligar B1." };
      if (io.bit("B1") && st.tq <= 0.02) return { cls: "warn", t: "B1 ligada com o tanque vazio", b: "A bomba está trabalhando a seco: use SNBT para protegê-la." };
      if (io.bit("B1")) return { cls: "good", t: "Enchendo a caixa", b: "B1 recalca a água do tanque para a caixa." };
      if (io.bit("BSOL")) return { cls: "info", t: "Alimentando o processo", b: "BSOL envia a água da caixa para a refrigeração das injetoras." };
      return { cls: "", t: io.bit("CS") ? "Automático parado" : "Manual", b: io.bit("CS") ? "Um pulso em LIGA inicia o ciclo automático." : "LIGA liga B1; DESL desliga." };
    },
  },
  testes: [
    { nome: "Repouso: bombas desligadas", dica: "Sem comando, B1 e BSOL deveriam estar desligadas.", fn: t => { t.espera(300); return !t.q("B1") && !t.q("BSOL"); } },
    { nome: "Manual: LIGA liga B1 e mantém", dica: "Com CS em MANUAL, um pulso em LIGA deveria ligar B1 e mantê-la ligada.", fn: t => { t.pulso("LIGA"); t.espera(300); return t.q("B1"); } },
    { nome: "Manual: DESL desliga B1", dica: "Com CS em MANUAL, DESL deveria desligar B1.", fn: t => { t.pulso("LIGA"); const on = t.q("B1"); t.pulso("DESL"); return on && !t.q("B1"); } },
    { nome: "Automático: LIGA inicia e B1 enche a caixa", dica: "Com CS em AUTO e a caixa abaixo do mínimo, um pulso em LIGA deveria ligar B1.", fn: t => { t.chave("CS", true); t.espera(200); t.pulso("LIGA"); t.espera(500); return t.q("B1") && !t.q("BSOL"); } },
    { nome: "Automático: no nível alto, troca B1 por BSOL", dica: "Quando SNAC vai a 1, B1 deveria desligar e BSOL ligar.", fn: t => { t.chave("CS", true); t.pulso("LIGA"); let k = 0; while (!t.io.bit("SNAC") && k++ < 1000) t.espera(20); if (!t.io.bit("SNAC")) return false; t.espera(300); return !t.q("B1") && t.q("BSOL"); } },
    { nome: "Automático: abaixo do mínimo, volta a encher", dica: "Quando SNBC vai a 0, BSOL deveria desligar e B1 voltar a ligar.", fn: t => { t.chave("CS", true); t.pulso("LIGA"); let k = 0; while (!t.q("BSOL") && k++ < 1000) t.espera(20); let saw = false; for (let i = 0; i < 300 && !saw; i++) { t.espera(100); if (!t.io.bit("SNBC") && t.q("B1") && !t.q("BSOL")) saw = true; } return saw; } },
    { nome: "Automático: DESL interrompe o ciclo", dica: "No automático, DESL deveria desligar B1 e BSOL e parar o ciclo.", fn: t => { t.chave("CS", true); t.pulso("LIGA"); t.espera(1000); const on = t.q("B1"); t.pulso("DESL"); t.espera(4000); return on && !t.q("B1") && !t.q("BSOL"); } },
    { nome: "Automático: sem água no tanque, B1 não liga", dica: "Com SNBT = 0 (tanque vazio), B1 não pode ligar.", fn: t => { t.planta.tq = 0.05; t.chave("CS", true); t.pulso("LIGA"); t.espera(500); const blk = !t.q("B1"); t.planta.tq = 0.8; t.espera(500); return blk && t.q("B1"); } },
    { nome: "Programa organizado em FC MANUAL e FC AUTO", dica: "Crie duas FCs (MANUAL e AUTO) e chame as duas no OB1, cada uma habilitada pela posição da chave CS.", fn: t => CLP.fcsChamadas(t.prog).length >= 2 },
  ],
});
})();
