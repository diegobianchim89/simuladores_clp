/* Teste de resistência em móveis: cilindro pressiona a poltrona por 10 s */
(function () {
const D = CLP.D, S = CLP.svg;
// Circuito pneumático no estilo FluidSim: cilindro de dupla ação e válvula 5/2 com solenoide Y1 e retorno por mola
function pneu(P) {
  const S = CLP.svg, AR = "#2b78cc", ESC = "var(--muted)";
  const g = S(P, "g", { "stroke-linecap": "round" });
  S(g, "text", { x: 20, y: 140, class: "pm", style: "font-weight:600" }, "Circuito pneumático");
  // Cilindro (corte): corpo, êmbolo e haste
  S(g, "rect", { x: 70, y: 152, width: 170, height: 28, style: "fill:none;stroke:var(--ink)", "stroke-width": 2 });
  const emb = S(g, "line", { y1: 152, y2: 180, "stroke-width": 4, style: "stroke:var(--ink)" });
  const haste = S(g, "line", { y1: 166, y2: 166, "stroke-width": 4, style: "stroke:var(--ink)" });
  const camA = S(g, "rect", { x: 71, y: 153, height: 26, style: "fill:" + AR + ";opacity:.22" });
  const camB = S(g, "rect", { y: 153, height: 26, style: "fill:" + AR + ";opacity:.22" });
  // Marcas dos sensores na ponta da haste
  const m1 = S(g, "text", { x: 248, y: 146, "text-anchor": "middle", class: "pt" }, "S1"), m2 = S(g, "text", { x: 348, y: 146, "text-anchor": "middle", class: "pt" }, "S2");
  S(g, "path", { d: "M248 150v8M348 150v8", "stroke-width": 2, style: "stroke:var(--muted)" });
  // Válvula 5/2: as portas ficam paradas e o corpo desliza
  const X0 = 120, VY = 240, VH = 36;
  const lA = S(g, "path", { d: `M${X0 + 12} ${VY}V210H85V180`, fill: "none", "stroke-width": 3 });
  const lB = S(g, "path", { d: `M${X0 + 28} ${VY}V222H225V180`, fill: "none", "stroke-width": 3 });
  S(g, "path", { d: `M${X0 + 20} ${VY + VH}V300`, fill: "none", "stroke-width": 3, style: "stroke:" + AR });
  S(g, "circle", { cx: X0 + 20, cy: 308, r: 9, style: "fill:var(--card);stroke:var(--ink)", "stroke-width": 2 });
  S(g, "path", { d: `M${X0 + 20} 301l5 8h-10z`, style: "fill:var(--ink)" });
  S(g, "text", { x: X0 + 36, y: 312, class: "pt" }, "ar comprimido");
  [8, 32].forEach(dx => S(g, "path", { d: `M${X0 + dx} ${VY + VH}v6m-5 0h10l-5 7z`, fill: "none", "stroke-width": 1.6, style: "stroke:var(--ink)" }));
  S(g, "text", { x: X0 + 2, y: 237, "text-anchor": "end", class: "pt" }, "A"); S(g, "text", { x: X0 + 38, y: 237, class: "pt" }, "B");
  const body = S(g, "g");
  const arrow = (x1, y1, x2, y2) => { S(body, "line", { x1, y1, x2, y2, "stroke-width": 1.8, style: "stroke:var(--ink)" }); const a = Math.atan2(y2 - y1, x2 - x1), h = 6; S(body, "path", { d: `M${x2} ${y2}L${x2 - h * Math.cos(a - .45)} ${y2 - h * Math.sin(a - .45)}L${x2 - h * Math.cos(a + .45)} ${y2 - h * Math.sin(a + .45)}Z`, style: "fill:var(--ink)" }); };
  [0, 40].forEach(dx => S(body, "rect", { x: dx, y: VY, width: 40, height: VH, style: "fill:var(--card);stroke:var(--ink)", "stroke-width": 2 }));
  arrow(20, VH + VY - 2, 12, VY + 2); arrow(28, VY + 2, 32, VY + VH - 2);          // posição com Y1: P→A e B→escape
  arrow(60, VH + VY - 2, 68, VY + 2); arrow(52, VY + 2, 48, VY + VH - 2);          // posição de mola: P→B e A→escape
  S(body, "rect", { x: -16, y: VY + 8, width: 16, height: 20, style: "fill:var(--card);stroke:var(--ink)", "stroke-width": 2 });
  S(body, "path", { d: `M-16 ${VY + 28}L0 ${VY + 8}`, "stroke-width": 1.6, style: "stroke:var(--ink)" });
  const yl = S(body, "text", { x: -8, y: VY + 46, "text-anchor": "middle", class: "pt", style: "font-weight:700" }, "Y1");
  S(body, "path", { d: `M80 ${VY + 18}l4 -8l4 16l4 -16l4 16l4 -8`, fill: "none", "stroke-width": 1.6, style: "stroke:var(--ink)" });
  return (st, io) => {
    const on = io.bit("Y1"), px = 78 + st.pos * 100;
    emb.setAttribute("x1", px); emb.setAttribute("x2", px);
    haste.setAttribute("x1", px); haste.setAttribute("x2", px + 170);
    camA.setAttribute("width", Math.max(0, px - 71)); camB.setAttribute("x", px); camB.setAttribute("width", Math.max(0, 239 - px));
    camA.style.opacity = on ? .25 : 0; camB.style.opacity = on ? 0 : .25;
    body.setAttribute("transform", `translate(${on ? X0 : X0 - 40} 0)`);
    lA.style.stroke = on ? AR : ESC; lB.style.stroke = on ? ESC : AR;
    yl.style.fill = on ? "var(--coil)" : "var(--ink)";
    m1.style.fill = io.bit("S1") ? "var(--ok)" : "var(--muted)"; m2.style.fill = io.bit("S2") ? "var(--ok)" : "var(--muted)";
  };
}
CLP.caso({
  id: "teste-de-resistencia",
  titulo: "Teste de resistência em móveis",
  resumo: "Uma fábrica de móveis testa a resistência das poltronas com um cilindro pneumático.",
  enunciado: [
    "Ao acionar <b>LIGA</b>, com o cilindro recuado (<b>S1</b>), o cilindro avança: o solenoide <b>Y1</b> da válvula 5/2 simples é ligado.",
    "Quando o cilindro chega ao fim do curso (<b>S2</b>), ele pressiona a poltrona por <b>10 segundos</b> e então recua (Y1 desliga).",
    "O ciclo só recomeça com um novo comando em LIGA.",
    "<b>EMERG</b> é um botão de emergência <b>NF</b> com trava: acionado, a entrada vai a 0 e o cilindro precisa recuar imediatamente.",
    "Os sensores S1 e S2 são acionados pelo próprio cilindro.",
  ],
  simbolos: [
    ["EMERG", "I 125.0", "BOOL", "Botão de emergência (NF)"],
    ["LIGA", "I 124.0", "BOOL", "Botão de comando"],
    ["S1", "I 124.1", "BOOL", "Sensor de recuo"],
    ["S2", "I 124.2", "BOOL", "Sensor de avanço"],
    ["Y1", "Q 124.0", "BOOL", "Solenoide 5/2 simples"],
  ],
  controles: [
    { tipo: "botao", s: "LIGA", rot: "LIGA", end: "I124.0", cor: "verde", tecla: "l" },
    { tipo: "chave", s: "EMERG", rot: "Emergência", end: "I125.0", nf: true, estados: ["Liberada", "Acionada"], vermelha: true, tecla: "e" },
    { tipo: "sensor", s: "S1", rot: "S1 recuado", end: "I124.1" },
    { tipo: "sensor", s: "S2", rot: "S2 avançado", end: "I124.2" },
  ],
  saidas: [{ s: "Y1", disp: "solenoide", tag: "Y1", rot: "Solenoide Y1" }],
  planta: {
    vb: [600, 330],
    estado: () => ({ pos: 0, hold: 0 }),
    passo(st, io, dt) {
      const s = dt / 1000, y1 = io.bit("Y1");
      st.pos = Math.max(0, Math.min(1, st.pos + (y1 ? 0.55 : -0.7) * s));
      st.hold = y1 && st.pos >= 1 ? st.hold + s : 0;
      io.set("S1", st.pos <= 0.02); io.set("S2", st.pos >= 0.98);
    },
    desenha(P) {
      S(P, "rect", { x: 360, y: 296, width: 220, height: 12, style: "fill:var(--steel-d)" });
      const pn = pneu(P);
      // Poltrona
      const ch = S(P, "g");
      S(ch, "rect", { x: 380, y: 190, width: 150, height: 40, rx: 10, style: "fill:#7b5a44" });
      S(ch, "rect", { x: 500, y: 110, width: 34, height: 120, rx: 10, style: "fill:#6a4c39" });
      S(ch, "rect", { x: 372, y: 170, width: 22, height: 60, rx: 8, style: "fill:#6a4c39" });
      S(ch, "rect", { x: 390, y: 228, width: 10, height: 68, style: "fill:#4a362a" }); S(ch, "rect", { x: 510, y: 228, width: 10, height: 68, style: "fill:#4a362a" });
      const seat = S(ch, "rect", { x: 396, y: 176, width: 108, height: 24, rx: 8, style: "fill:#a77c5c" });
      // Cilindro vertical sobre o assento
      S(P, "rect", { x: 300, y: 20, width: 260, height: 14, style: "fill:var(--steel-d)" });
      S(P, "rect", { x: 430, y: 34, width: 48, height: 80, rx: 5, style: "fill:var(--steel);stroke:var(--steel-d)", "stroke-width": 2 });
      const rod = S(P, "rect", { x: 448, y: 114, width: 12, style: "fill:var(--blade);stroke:var(--steel-d)" });
      const plate = S(P, "rect", { x: 418, width: 72, height: 12, rx: 3, style: "fill:var(--metal-b)" });
      const piston = S(P, "rect", { x: 433, width: 42, height: 8, style: "fill:var(--metal-b)" });
      const s1 = D.sensorTag(P, 410, 46, "S1", true), s2 = D.sensorTag(P, 410, 104, "S2", true);
      const yl = S(P, "rect", { x: 486, y: 60, width: 46, height: 26, rx: 4, "stroke-width": 1.6 });
      const yt = S(P, "text", { x: 509, y: 78, "text-anchor": "middle", class: "pt", style: "font-weight:700" }, "Y1");
      const t1 = S(P, "text", { x: 20, y: 60, class: "pbig" }), t2 = S(P, "text", { x: 20, y: 88, class: "pm" }), t3 = S(P, "text", { x: 20, y: 112, class: "pm" });
      return (st, io) => {
        const ext = st.pos * 52;
        piston.setAttribute("y", 40 + st.pos * 66); rod.setAttribute("height", 8 + ext); plate.setAttribute("y", 120 + ext);
        seat.setAttribute("y", 176 + Math.max(0, ext - 44) * .4);
        s1.set(io.bit("S1")); s2.set(io.bit("S2"));
        const on = io.bit("Y1"); yl.style.fill = on ? "var(--coil)" : "var(--card)"; yl.style.stroke = on ? "var(--coil)" : "var(--muted)"; yt.style.fill = on ? "#fff" : "var(--ink)";
        t1.textContent = st.hold > 0 ? `${st.hold.toFixed(1)} s` : st.pos <= .02 ? "Recuado" : on ? "Avançando" : "Recuando";
        t2.textContent = st.hold > 0 ? "pressionando a poltrona" : `curso: ${(st.pos * 100).toFixed(0)}%`;
        t3.textContent = on ? "Y1 ligado: ar no avanço" : "Y1 desligado: a mola da válvula manda recuar";
        pn(st, io);
      };
    },
    mensagem(st, io) {
      if (!io.bit("EMERG")) return { cls: "warn", t: "Emergência acionada", b: "O cilindro precisa recuar e não pode avançar." };
      if (st.hold > 10.8) return { cls: "warn", t: "Pressionando há mais de 10 s", b: "O cilindro deveria ter recuado depois de 10 s no fim do curso." };
      if (st.hold > 0) return { cls: "info", t: "Pressionando a poltrona", b: "O cilindro está no fim do curso (S2). Depois de 10 s, ele precisa recuar." };
      if (io.bit("Y1")) return { cls: "good", t: "Cilindro avançando", b: "Y1 ligado." };
      return { cls: "", t: st.pos > .02 ? "Cilindro recuando" : "Pronto para o teste", b: "Com o cilindro recuado, pressione LIGA." };
    },
  },
  testes: [
    { nome: "Repouso: Y1 desligado", dica: "Sem comando, Y1 deveria estar desligado.", fn: t => { t.espera(500); return !t.q("Y1"); } },
    { nome: "LIGA faz o cilindro avançar", dica: "LIGA, com o cilindro recuado (S1) e sem emergência, deveria ligar Y1, e Y1 deveria continuar ligado ao soltar o botão.", fn: t => { t.pulso("LIGA"); t.espera(600); return t.q("Y1"); } },
    { nome: "Pressiona por 10 s no fim do curso", dica: "Depois de chegar em S2, o cilindro deveria ficar avançado por 10 s. Use um temporizador iniciado por S2.", fn: t => { t.pulso("LIGA"); t.espera(2200); const ok = t.planta.pos >= 1; t.espera(8500); return ok && t.q("Y1"); } },
    { nome: "Recua depois dos 10 s", dica: "Passados os 10 s em S2, Y1 deveria desligar para o cilindro recuar.", fn: t => { t.pulso("LIGA"); t.espera(2200); const ok = t.planta.pos >= 1; t.espera(10600); return ok && !t.q("Y1"); } },
    { nome: "Só repete com novo LIGA", dica: "Depois de recuar, o cilindro não pode avançar sozinho. Só com um novo LIGA.", fn: t => { t.pulso("LIGA"); t.espera(16000); const a = !t.q("Y1") && t.planta.pos < .02; t.pulso("LIGA"); t.espera(500); return a && t.q("Y1"); } },
    { nome: "Emergência recua o cilindro", dica: "Com a emergência acionada (entrada a 0), Y1 precisa desligar na hora.", fn: t => { t.pulso("LIGA"); t.espera(800); const on = t.q("Y1"); t.chave("EMERG", true); t.espera(300); return on && !t.q("Y1"); } },
    { nome: "Com emergência, LIGA não avança", dica: "Com a emergência acionada, LIGA não pode ligar Y1.", fn: t => { t.chave("EMERG", true); t.pulso("LIGA"); const a = !t.q("Y1"); t.chave("EMERG", false); t.espera(300); t.pulso("LIGA"); return a && t.q("Y1"); } },
  ],
});
})();
