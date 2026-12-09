/* Seletora de materiais: esteira, sensores indutivo e capacitivo e dois cilindros que separam metal e plástico */
(function () {
const D = CLP.D, S = CLP.svg;
const BY = 180, INI = 90, FIM = 400, PC = 38, VEL = 95;   // eixo da esteira, posição de S1, parada no fim, tamanho da peça
const R2 = Math.SQRT1_2;
const DIR = { C1: [R2, R2], C2: [R2, -R2] };              // C1 empurra para baixo (metal), C2 para cima (plástico)
CLP.caso({
  id: "seletora-de-materiais",
  titulo: "Seletora de materiais",
  resumo: "Uma esteira leva cada peça até o fim, onde sensores indutivo e capacitivo identificam o material e um cilindro empurra a peça para a rampa certa.",
  enunciado: [
    "Ao pressionar <b>B1</b> (START), o sistema fica ligado e a lâmpada <b>LAMP</b> acende. A esteira (<b>M1</b>) espera até que exista uma peça no sensor <b>S1</b>; então liga e leva a peça até o fim da esteira.",
    "No fim da esteira é feita a análise do material: o sensor indutivo <b>S2</b> detecta só metal; o sensor capacitivo <b>S3</b> detecta metal e plástico. Quando a peça chega em S3, a esteira para.",
    "Peça de metal: o cilindro <b>C1</b> avança e empurra a peça para a rampa de metal; ele recua ao atuar <b>S5</b>. Peça de plástico: o cilindro <b>C2</b> avança e empurra para a rampa de plástico; ele recua ao atuar <b>S4</b>.",
    "Depois que o cilindro recua, o ciclo termina e uma nova peça em S1 começa outro. O botão <b>B0</b> (STOP, NF) finaliza o ciclo.",
  ],
  simbolos: [
    ["M1", "Q 124.0", "BOOL", "Motor da esteira"],
    ["C1", "Q 124.1", "BOOL", "Cilindro para metais"],
    ["C2", "Q 124.2", "BOOL", "Cilindro para plástico"],
    ["LAMP", "Q 124.3", "BOOL", "Indicador luminoso de sistema ligado"],
    ["B1", "I 124.0", "BOOL", "Botão LIGA"],
    ["B0", "I 125.0", "BOOL", "Botão DESLIGA"],
    ["S1", "I 124.1", "BOOL", "Sensor de peça"],
    ["S2", "I 124.2", "BOOL", "Sensor indutivo"],
    ["S3", "I 124.3", "BOOL", "Sensor capacitivo"],
    ["S4", "I 124.4", "BOOL", "Sensor avanço C2"],
    ["S5", "I 124.5", "BOOL", "Sensor avanço C1"],
    ["M_LIGA", "M 0.0", "BOOL", "Memória de estado ligado"],
  ],
  controles: [
    { tipo: "botao", s: "B1", rot: "B1 start", end: "I124.0", cor: "verde", tecla: "l" },
    { tipo: "botao", s: "B0", rot: "B0 stop", end: "I125.0", cor: "vermelho", nf: true, tecla: "d" },
    { tipo: "sensor", s: "S1", rot: "S1 peça", end: "I124.1" },
    { tipo: "sensor", s: "S2", rot: "S2 indutivo", end: "I124.2" },
    { tipo: "sensor", s: "S3", rot: "S3 capacitivo", end: "I124.3" },
    { tipo: "sensor", s: "S4", rot: "S4 C2 avançado", end: "I124.4" },
    { tipo: "sensor", s: "S5", rot: "S5 C1 avançado", end: "I124.5" },
  ],
  saidas: [{ s: "M1", disp: "contator", tag: "K1", rot: "Esteira M1" }, { s: "C1", disp: "solenoide", tag: "Y1", rot: "Cilindro C1" }, { s: "C2", disp: "solenoide", tag: "Y2", rot: "Cilindro C2" }, { s: "LAMP", disp: "lampada", rot: "Sistema ligado" }],
  leituras: ["M_LIGA"],
  planta: {
    vb: [600, 360],
    estado: () => ({ pecas: [], c1: 0, c2: 0, belt: 0, metal: 0, plastico: 0, p1: false }),
    passo(st, io, dt) {
      const s = dt / 1000;
      // Cilindros de simples solenoide com retorno por mola
      st.c1 = Math.max(0, Math.min(1, st.c1 + (io.bit("C1") ? 1.4 : -1.4) * s));
      st.c2 = Math.max(0, Math.min(1, st.c2 + (io.bit("C2") ? 1.4 : -1.4) * s));
      const m1 = io.bit("M1");
      if (m1) st.belt += VEL * s;
      // Peças na esteira: andam até o fim e fazem fila
      const naEsteira = st.pecas.filter(p => !p.cai).sort((a, b) => b.x - a.x);
      naEsteira.forEach((p, i) => { if (m1 && !p.u) p.x = Math.min(p.x + VEL * s, FIM - i * (PC + 12)); });
      // A cabeça do cilindro anda de -36 (recuado) a +44 ao longo da sua direção; a peça no fim é empurrada
      const frente = naEsteira[0];
      if (frente && frente.x >= FIM - 6) {
        for (const c of ["C1", "C2"]) {
          const h = -36 + (c === "C1" ? st.c1 : st.c2) * 80;
          if (h + 28 > (frente.dir === c ? frente.u : 0)) { if (!frente.dir || frente.dir === c) { frente.dir = c; frente.u = Math.max(frente.u || 0, h + 28); } }
        }
        if (frente.u > 34) frente.cai = true;
      }
      // Peça empurrada desce pela rampa e entra na caixa
      for (const p of st.pecas) if (p.cai) p.u += 140 * s;
      const fora = st.pecas.filter(p => p.cai && p.u > 190);
      fora.forEach(p => { if (p.dir === "C1") st.metal++; else st.plastico++; p.metalNaRampaErrada = (p.dir === "C1") !== p.metal; });
      st.erro = st.erro || fora.some(p => p.metalNaRampaErrada);
      st.pecas = st.pecas.filter(p => !(p.cai && p.u > 190));
      const noFim = st.pecas.find(p => !p.cai && p.x >= FIM - 6 && (p.u || 0) < 12);
      if (io.modo === "plc") {
        // Na bancada: um pulso em S1 (chave da maleta) coloca uma peça; o material vem da chave S2 no fim
        const s1 = io.bit("S1");
        if (s1 && !st.p1 && !st.pecas.some(p => p.x < INI + 50)) st.pecas.push({ x: INI, metal: true, u: 0 });
        st.p1 = s1;
        if (noFim) noFim.metal = io.bit("S2");
        return;
      }
      io.set("S1", st.pecas.some(p => !p.cai && Math.abs(p.x - INI) < 14));
      io.set("S2", !!noFim && noFim.metal); io.set("S3", !!noFim);
      io.set("S4", st.c2 >= 0.98); io.set("S5", st.c1 >= 0.98);
    },
    acoes: [
      { rot: "Colocar peça de metal", fn: st => { if (!st.pecas.some(p => !p.cai && p.x < INI + 50)) st.pecas.push({ x: INI, metal: true, u: 0 }); } },
      { rot: "Colocar peça de plástico", fn: st => { if (!st.pecas.some(p => !p.cai && p.x < INI + 50)) st.pecas.push({ x: INI, metal: false, u: 0 }); } },
    ],
    desenha(P) {
      // Rampas (a de cima é plástico, a de baixo é metal)
      S(P, "path", { d: "M424 150L470 150L590 40L548 20Z", style: "fill:#d7e8f7;stroke:var(--steel-d)", "stroke-width": 2 });
      S(P, "path", { d: "M424 210L470 210L590 320L548 340Z", style: "fill:#dfe3e8;stroke:var(--steel-d)", "stroke-width": 2 });
      const tp = S(P, "text", { x: 500, y: 66, "text-anchor": "end", class: "pl" }), tm = S(P, "text", { x: 500, y: 304, "text-anchor": "end", class: "pl" });
      // Esteira com roletes
      const clip = S(P, "clipPath", { id: "sm-belt" }); S(clip, "rect", { x: 40, y: BY - 30, width: 390, height: 60, rx: 30 });
      S(P, "rect", { x: 40, y: BY - 30, width: 390, height: 60, rx: 30, style: "fill:var(--idle-bg);stroke:var(--steel-d)", "stroke-width": 2 });
      const marks = S(S(P, "g", { "clip-path": "url(#sm-belt)" }), "path", { d: [...Array(24)].map((_, i) => `M${40 + i * 20} ${BY - 30}v60`).join(""), "stroke-width": 1.5, style: "stroke:var(--line)" });
      [70, 400].forEach(cx => { S(P, "circle", { cx, cy: BY, r: 24, style: "fill:none;stroke:var(--steel-d)", "stroke-width": 3 }); S(P, "circle", { cx, cy: BY, r: 6, style: "fill:var(--steel-d)" }); });
      S(P, "rect", { x: 430, y: BY - 30, width: 6, height: 60, style: "fill:var(--steel-d)" });
      // Sensores
      S(P, "rect", { x: INI - 7, y: 92, width: 14, height: 44, rx: 3, style: "fill:#2b78cc" });
      const s1 = S(P, "circle", { cx: INI, cy: 144, r: 5 });
      S(P, "text", { x: INI + 14, y: 112, class: "pl" }, "S1");
      const s2 = S(P, "circle", { cx: 452, cy: BY - 10, r: 6, style: "stroke:var(--ink)", "stroke-width": 1.5 }), s3 = S(P, "circle", { cx: 452, cy: BY + 10, r: 6, style: "stroke:var(--ink)", "stroke-width": 1.5 });
      S(P, "text", { x: 464, y: BY - 5, class: "pt" }, "S2 indutivo"); S(P, "text", { x: 464, y: BY + 15, class: "pt" }, "S3 capacitivo");
      // Cilindros na diagonal: C1 em cima (empurra para a rampa de metal), C2 embaixo (rampa de plástico)
      const cil = (nome, sensor, ang) => {
        const g = S(P, "g", { transform: `translate(${FIM} ${BY}) rotate(${ang})` });
        S(g, "rect", { x: -160, y: -15, width: 104, height: 30, rx: 5, style: "fill:var(--steel);stroke:var(--steel-d)", "stroke-width": 2 });
        const rod = S(g, "rect", { y: -5, height: 10, style: "fill:var(--blade);stroke:var(--steel-d)" });
        const hd = S(g, "rect", { y: -18, width: 8, height: 36, rx: 2, style: "fill:var(--metal-b)" });
        const sd = S(g, "circle", { cx: -66, cy: ang > 0 ? -19 : 19, r: 5, style: "stroke:var(--ink)", "stroke-width": 1.2 });
        const lx = FIM + Math.cos(ang * Math.PI / 180) * -170, ly = BY + Math.sin(ang * Math.PI / 180) * -170;
        S(P, "text", { x: lx, y: ly + (ang > 0 ? -6 : 18), "text-anchor": "middle", class: "pl" }, nome);
        S(P, "text", { x: lx + 34, y: ly + (ang > 0 ? -6 : 18), class: "pt" }, sensor);
        return (v, on) => { const h = -36 + v * 80; hd.setAttribute("x", h - 8); rod.setAttribute("x", -60); rod.setAttribute("width", h - 8 + 60); sd.style.fill = on ? "#ffd54a" : "var(--led-off)"; };
      };
      const k1 = cil("C1", "S5", 45), k2 = cil("C2", "S4", -45);
      const g = S(P, "g");
      const lamp = D.lamp(P, 40, 300, 14, "Ligada", "#ffd54a");
      return (st, io) => {
        marks.setAttribute("transform", `translate(${(st.belt % 20) - 20} 0)`);
        k1(st.c1, io.bit("S5")); k2(st.c2, io.bit("S4"));
        s1.style.fill = io.bit("S1") ? "#ffd54a" : "var(--led-off)";
        s2.style.fill = io.bit("S2") ? "#ffd54a" : "var(--led-off)"; s3.style.fill = io.bit("S3") ? "#ffd54a" : "var(--led-off)";
        lamp.set(io.bit("LAMP"));
        tp.textContent = `Plástico: ${st.plastico}`; tm.textContent = `Metal: ${st.metal}`;
        g.innerHTML = "";
        for (const p of st.pecas) {
          const d = p.dir ? DIR[p.dir] : [0, 0], u = p.u || 0;
          const x = p.x + d[0] * u, y = BY + d[1] * u;
          S(g, "rect", { x: x - PC / 2, y: y - PC / 2, width: PC, height: PC, rx: p.metal ? 3 : 10, style: `fill:${p.metal ? "#9aa4ae" : "#4aa3e0"};stroke:${p.metal ? "#5d6670" : "#1f6fb8"}`, "stroke-width": 2 });
          if (p.metal) S(g, "path", { d: `M${x - 12} ${y - 8}l10 -6`, "stroke-width": 3, style: "stroke:#e8edf2" });
        }
      };
    },
    mensagem(st, io) {
      if (st.erro) return { cls: "bad", t: "Peça na rampa errada", b: "Metal deve ir com C1 (rampa de baixo) e plástico com C2 (rampa de cima).", botao: "Limpar o aviso" };
      if (io.bit("C1") && io.bit("C2")) return { cls: "warn", t: "C1 e C2 ligados juntos", b: "Só um cilindro pode avançar por vez." };
      if (io.bit("C1")) return { cls: "info", t: "Metal: C1 avançando", b: "Empurrando a peça para a rampa de metal até S5." };
      if (io.bit("C2")) return { cls: "info", t: "Plástico: C2 avançando", b: "Empurrando a peça para a rampa de plástico até S4." };
      if (io.bit("M1")) return { cls: "good", t: "Esteira em movimento", b: "Levando a peça até os sensores do fim." };
      if (io.bit("LAMP")) return { cls: "good", t: "Sistema ligado", b: "Coloque uma peça em S1 com os botões abaixo do painel." };
      return { cls: "", t: "Sistema desligado", b: "B1 liga o sistema; B0 finaliza." };
    },
    botao(st) { st.erro = false; },
  },
  testes: (() => {
    const poe = (t, metal) => { t.planta.pecas.push({ x: INI, metal, u: 0 }); };
    return [
      { nome: "Repouso: tudo desligado", dica: "Sem B1, a esteira, os cilindros e a lâmpada ficam desligados.", fn: t => { t.espera(300); return !t.q("M1") && !t.q("C1") && !t.q("C2") && !t.q("LAMP"); } },
      { nome: "B1 liga o sistema e a lâmpada", dica: "Um pulso em B1 deveria acender LAMP (o sistema fica ligado).", fn: t => { t.espera(100); t.pulso("B1"); t.espera(200); return t.q("LAMP") && !t.q("M1"); } },
      { nome: "Com peça em S1, a esteira liga", dica: "Com o sistema ligado e uma peça em S1, M1 deveria ligar.", fn: t => { t.espera(100); t.pulso("B1"); poe(t, true); t.espera(300); return t.q("M1"); } },
      { nome: "No fim da esteira, M1 para", dica: "Quando a peça chega em S3, a esteira deveria parar.", fn: t => { t.espera(100); t.pulso("B1"); poe(t, true); let k = 0; while (!t.io.bit("S3") && k++ < 400) t.espera(20); t.espera(100); return t.io.bit("S3") && !t.q("M1"); } },
      { nome: "Metal vai para a rampa de metal (C1)", dica: "Peça com S2 e S3: C1 avança, empurra a peça e recua em S5.", fn: t => { t.espera(100); t.pulso("B1"); poe(t, true); t.espera(9000); return t.planta.metal === 1 && t.planta.plastico === 0 && !t.planta.erro && !t.q("C1"); } },
      { nome: "Plástico vai para a rampa de plástico (C2)", dica: "Peça só com S3: C2 avança, empurra a peça e recua em S4.", fn: t => { t.espera(100); t.pulso("B1"); poe(t, false); t.espera(9000); return t.planta.plastico === 1 && t.planta.metal === 0 && !t.planta.erro && !t.q("C2"); } },
      { nome: "Uma nova peça começa outro ciclo", dica: "Depois de separar uma peça, outra peça em S1 deveria ligar a esteira de novo.", fn: t => { t.espera(100); t.pulso("B1"); poe(t, false); t.espera(9000); poe(t, true); t.espera(9000); return t.planta.plastico === 1 && t.planta.metal === 1 && !t.planta.erro; } },
      { nome: "B0 finaliza o ciclo", dica: "B0 (NF) deveria desligar a lâmpada e a esteira.", fn: t => { t.espera(100); t.pulso("B1"); poe(t, true); t.espera(400); const on = t.q("M1"); t.pulso("B0"); t.espera(200); return on && !t.q("M1") && !t.q("LAMP"); } },
    ];
  })(),
});
})();
