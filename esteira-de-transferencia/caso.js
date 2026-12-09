/* Esteira de transferência: duas esteiras a 90° e um cilindro de dupla ação que passa a peça de uma para a outra */
(function () {
const D = CLP.D, S = CLP.svg;
const T1X = 250, T1W = 80, FIM = 270, PC = 50;            // esteira 1 (vertical) e tamanho da peça
const T2Y = 242, T2H = 56;                                 // esteira 2 (horizontal)
const HEAD0 = 200, CURSO = 130;                             // cabeça do cilindro recuado e curso
const VEL = 90;
CLP.caso({
  id: "esteira-de-transferencia",
  titulo: "Esteira de transferência",
  resumo: "Transferência de peças entre duas esteiras que fazem 90° entre si, com um cilindro de dupla ação.",
  enunciado: [
    "O botão <b>S2</b> (on) põe as esteiras em movimento e <b>S0</b> (off) para o sistema. O botão <b>S1</b> é a parada de emergência: suspende na hora as ações em curso.",
    "A esteira 1 (<b>KM1</b>) leva a peça até o detector <b>S3</b>, que dá ordem de avanço ao cilindro A (<b>Y1</b>, A+) e para as esteiras.",
    "O cilindro empurra a peça para a esteira 2 até atuar o sensor magnético <b>A1</b>. Com A1 atuado, o cilindro recua (<b>Y2</b>, A−) até atuar o sensor <b>A0</b>.",
    "Com A0 atuado e sem peça em S3, as esteiras (<b>KM1</b> e <b>KM2</b>) voltam a andar e o ciclo se repete quando chegar uma nova peça.",
    "O cilindro A é de duplo efeito, comandado por válvula de dupla ação (dois solenoides, Y1 e Y2).",
  ],
  simbolos: [
    ["S0", "I 125.0", "BOOL", "Off"],
    ["S1", "I 124.1", "BOOL", "EMERGÊNCIA"],
    ["S2", "I 124.0", "BOOL", "On"],
    ["S3", "I 124.2", "BOOL", "Sensor de peças"],
    ["A1", "I 124.3", "BOOL", "Sensor de cilindro avançado"],
    ["A0", "I 124.4", "BOOL", "Sensor de cilindro recuado"],
    ["KM1", "Q 124.0", "BOOL", "Motor da esteira 1"],
    ["KM2", "Q 124.1", "BOOL", "Motor da esteira 2"],
    ["Y1", "Q 124.2", "BOOL", "Solenoide A+ (avanço do cilindro)"],
    ["Y2", "Q 124.3", "BOOL", "Solenoide A- (recuo do cilindro)"],
    ["M_LIGA", "M 0.1", "BOOL", "Marcador de sistema ligado"],
  ],
  controles: [
    { tipo: "botao", s: "S2", rot: "S2 on", end: "I124.0", cor: "verde", tecla: "l" },
    { tipo: "botao", s: "S0", rot: "S0 off", end: "I125.0", cor: "vermelho", nf: true, tecla: "d" },
    { tipo: "botao", s: "S1", rot: "S1 emergência", end: "I124.1", cor: "amarelo", tecla: "e" },
    { tipo: "sensor", s: "S3", rot: "S3 peça", end: "I124.2" },
    { tipo: "sensor", s: "A1", rot: "A1 avançado", end: "I124.3" },
    { tipo: "sensor", s: "A0", rot: "A0 recuado", end: "I124.4" },
  ],
  saidas: [{ s: "KM1", disp: "contator", tag: "KM1", rot: "Esteira 1" }, { s: "KM2", disp: "contator", tag: "KM2", rot: "Esteira 2" }, { s: "Y1", disp: "solenoide", tag: "Y1", rot: "A+" }, { s: "Y2", disp: "solenoide", tag: "Y2", rot: "A−" }],
  leituras: ["M_LIGA"],
  planta: {
    vb: [600, 340],
    estado: () => ({ pecas: [], pos: 0, dir: 0, b1: 0, b2: 0, tg: 2, feitas: 0, ps3: false }),
    passo(st, io, dt) {
      const s = dt / 1000;
      // Válvula de dupla ação: guarda o último comando
      if (io.bit("Y1") && !io.bit("Y2")) st.dir = 1; else if (io.bit("Y2") && !io.bit("Y1")) st.dir = -1;
      st.pos = Math.max(0, Math.min(1, st.pos + st.dir * 0.9 * s));
      const head = HEAD0 + st.pos * CURSO;
      const k1 = io.bit("KM1"), k2 = io.bit("KM2");
      if (k1) st.b1 += VEL * s;
      if (k2) st.b2 += VEL * s;
      // Peças na esteira 1 descem e fazem fila no fim; a da frente pode ser empurrada pelo cilindro
      const fila = st.pecas.filter(p => p.e === 1).sort((a, b) => b.y - a.y);
      fila.forEach((p, i) => { if (k1) p.y = Math.min(p.y + VEL * s, FIM - i * (PC + 8)); });
      const frente = fila[0];
      if (frente && frente.y >= FIM - 8 && head + 12 > frente.x - PC / 2) { frente.x = head + 12 + PC / 2; frente.y = FIM; }
      if (frente && frente.x - PC / 2 >= T1X + T1W - 4) { frente.e = 2; frente.y = FIM; }
      // Esteira 2 leva a peça para a direita
      for (const p of st.pecas) if (p.e === 2 && k2) p.x += VEL * s;
      const antes = st.pecas.length; st.pecas = st.pecas.filter(p => p.x < 640); st.feitas += antes - st.pecas.length;
      if (io.modo === "plc") {
        // Na bancada: S3 é chave da maleta; cada pulso de S3 coloca uma peça no fim da esteira 1 se não houver
        const s3 = io.bit("S3");
        if (s3 && !st.ps3 && !st.pecas.some(p => p.e === 1 && p.y >= FIM - 1)) st.pecas.push({ e: 1, x: T1X + T1W / 2, y: FIM });
        st.ps3 = s3;
        return;
      }
      // Novas peças chegam no começo da esteira 1
      st.tg += s;
      if (k1 && st.tg > 3.2 && !st.pecas.some(p => p.e === 1 && p.y < 60 + PC)) { st.tg = 0; st.pecas.push({ e: 1, x: T1X + T1W / 2, y: 30 }); }
      io.set("S3", st.pecas.some(p => p.e === 1 && p.y >= FIM - 3 && p.x < T1X + T1W));
      io.set("A1", st.pos >= 0.98); io.set("A0", st.pos <= 0.02);
    },
    desenha(P) {
      // Esteira 1 (vertical), com as marcas recortadas dentro dela
      const c1 = S(P, "clipPath", { id: "et-t1" }); S(c1, "rect", { x: T1X, y: 0, width: T1W, height: T2Y + T2H });
      S(P, "rect", { x: T1X, y: 0, width: T1W, height: T2Y + T2H, style: "fill:var(--idle-bg)" });
      const m1 = S(S(P, "g", { "clip-path": "url(#et-t1)" }), "path", { d: [...Array(18)].map((_, i) => `M${T1X} ${i * 20}h${T1W}`).join(""), "stroke-width": 1.5, style: "stroke:var(--line)" });
      S(P, "path", { d: `M${T1X - 4} 0V${T2Y + T2H + 4}H${T1X + T1W}M${T1X + T1W + 4} 0V${T2Y - 4}`, fill: "none", "stroke-width": 6, style: "stroke:var(--steel-d)" });
      S(P, "text", { x: T1X + T1W + 14, y: 26, class: "pl" }, "Esteira 1");
      // Esteira 2 (horizontal)
      const c2 = S(P, "clipPath", { id: "et-t2" }); S(c2, "rect", { x: T1X + T1W, y: T2Y, width: 600 - T1X - T1W, height: T2H });
      S(P, "rect", { x: T1X + T1W, y: T2Y, width: 600 - T1X - T1W, height: T2H, style: "fill:var(--idle-bg)" });
      const m2 = S(S(P, "g", { "clip-path": "url(#et-t2)" }), "path", { d: [...Array(16)].map((_, i) => `M${T1X + T1W + i * 20} ${T2Y}v${T2H}`).join(""), "stroke-width": 1.5, style: "stroke:var(--line)" });
      S(P, "path", { d: `M${T1X + T1W + 4} ${T2Y - 4}H600M${T1X + T1W} ${T2Y + T2H + 4}H600`, fill: "none", "stroke-width": 6, style: "stroke:var(--steel-d)" });
      S(P, "text", { x: 590, y: T2Y - 14, "text-anchor": "end", class: "pl" }, "Esteira 2");
      // Cilindro A (vista de cima), com A0 e A1 no corpo
      S(P, "rect", { x: 40, y: FIM - 22, width: 140, height: 44, rx: 6, style: "fill:var(--steel);stroke:var(--steel-d)", "stroke-width": 2 });
      const emb = S(P, "rect", { y: FIM - 19, width: 10, height: 38, style: "fill:var(--metal-b)" });
      const rod = S(P, "rect", { y: FIM - 6, height: 12, style: "fill:var(--blade);stroke:var(--steel-d)" });
      const hd = S(P, "rect", { y: FIM - 26, width: 12, height: 52, rx: 3, style: "fill:var(--metal-b)" });
      S(P, "text", { x: 40, y: FIM + 46, class: "pl" }, "A");
      const a0 = S(P, "circle", { cx: 58, cy: FIM - 30, r: 7, style: "stroke:var(--ink)", "stroke-width": 1.5 }), a1 = S(P, "circle", { cx: 166, cy: FIM - 30, r: 7, style: "stroke:var(--ink)", "stroke-width": 1.5 });
      S(P, "text", { x: 58, y: FIM - 44, "text-anchor": "middle", class: "pt" }, "A0"); S(P, "text", { x: 166, y: FIM - 44, "text-anchor": "middle", class: "pt" }, "A1");
      const s3 = D.sensorTag(P, T1X + T1W / 2, T2Y + T2H + 20, "S3");
      const g = S(P, "g");
      const cnt = S(P, "text", { x: 590, y: 330, "text-anchor": "end", class: "pm" });
      const yv = S(P, "text", { x: 40, y: 60, class: "pl" }), yv2 = S(P, "text", { x: 40, y: 84, class: "pm" });
      return (st, io) => {
        const head = HEAD0 + st.pos * CURSO, px = 50 + st.pos * (CURSO - 10);
        emb.setAttribute("x", Math.min(px, 168)); rod.setAttribute("x", Math.min(px, 168) + 10); rod.setAttribute("width", head - Math.min(px, 168) - 10);
        hd.setAttribute("x", head);
        m1.setAttribute("transform", `translate(0 ${(st.b1 % 20) - 20})`);
        m2.setAttribute("transform", `translate(${(st.b2 % 20) - 20} 0)`);
        g.innerHTML = "";
        for (const p of st.pecas) S(g, "rect", { x: p.x - PC / 2, y: p.y - PC / 2, width: PC, height: PC, rx: 4, style: "fill:#e5913b;stroke:#a85f1d", "stroke-width": 2 });
        a0.style.fill = io.bit("A0") ? "#ffd54a" : "var(--led-off)"; a1.style.fill = io.bit("A1") ? "#ffd54a" : "var(--led-off)";
        s3.set(io.bit("S3"));
        cnt.textContent = io.modo === "plc" ? "" : `Peças transferidas: ${st.feitas}`;
        yv.textContent = io.bit("Y1") ? "A+ (Y1): avançando" : io.bit("Y2") ? "A− (Y2): recuando" : "Válvula sem comando";
        yv2.textContent = io.bit("Y1") && io.bit("Y2") ? "Y1 e Y2 juntos: a válvula fica parada" : "";
      };
    },
    mensagem(st, io) {
      if (io.bit("Y1") && io.bit("Y2")) return { cls: "warn", t: "Y1 e Y2 ligados juntos", b: "Com os dois solenoides ligados, a válvula não muda de posição." };
      if (st.pos > 0.02 && (io.bit("KM1") || io.bit("KM2"))) return { cls: "warn", t: "Esteira andando com o cilindro fora", b: "As esteiras deveriam ficar paradas enquanto o cilindro não volta para A0." };
      if (io.bit("Y1")) return { cls: "info", t: "Cilindro empurrando a peça", b: "Até atuar o sensor A1." };
      if (io.bit("Y2") && st.pos > 0.02) return { cls: "info", t: "Cilindro recuando", b: "Até atuar o sensor A0." };
      if (io.bit("KM1")) return { cls: "good", t: "Esteiras em movimento", b: "Levando a próxima peça até S3." };
      return { cls: "", t: "Esteiras paradas", b: "S2 liga o sistema; S0 desliga; S1 é a emergência." };
    },
  },
  testes: [
    { nome: "Repouso: tudo parado", dica: "Sem S2, as esteiras e o cilindro não podem ligar.", fn: t => { t.espera(500); return !t.q("KM1") && !t.q("KM2") && !t.q("Y1"); } },
    { nome: "S2 liga as duas esteiras", dica: "Com o cilindro em A0, um pulso em S2 deveria ligar KM1 e KM2.", fn: t => { t.espera(100); t.pulso("S2"); t.espera(300); return t.q("KM1") && t.q("KM2"); } },
    { nome: "Peça em S3: esteiras param e o cilindro avança", dica: "Quando a peça chega em S3, KM1 e KM2 deveriam desligar e Y1 ligar.", fn: t => { t.espera(100); t.pulso("S2"); let k = 0; while (!t.io.bit("S3") && k++ < 600) t.espera(20); t.espera(200); return t.io.bit("S3") && !t.q("KM1") && !t.q("KM2") && t.q("Y1"); } },
    { nome: "Em A1, o cilindro recua", dica: "Com A1 atuado, Y1 deveria desligar e Y2 ligar.", fn: t => { t.espera(100); t.pulso("S2"); let k = 0; while (!t.io.bit("A1") && k++ < 800) t.espera(20); t.espera(60); return k < 800 && !t.q("Y1") && t.q("Y2"); } },
    { nome: "Em A0 sem peça, as esteiras voltam", dica: "Depois do recuo (A0) e sem peça em S3, KM1 e KM2 deveriam ligar de novo e Y2 desligar.", fn: t => { t.espera(100); t.pulso("S2"); let k = 0; while (!t.io.bit("A1") && k++ < 800) t.espera(20); k = 0; while (!t.io.bit("A0") && k++ < 800) t.espera(20); t.espera(300); return t.q("KM1") && t.q("KM2") && !t.q("Y2"); } },
    { nome: "As peças passam para a esteira 2", dica: "Com o ciclo rodando, as peças deveriam ser empurradas para a esteira 2 e seguir adiante.", fn: t => { t.espera(100); t.pulso("S2"); t.espera(20000); return t.planta.feitas >= 2; } },
    { nome: "S0 para as esteiras", dica: "S0 (NF) deveria desligar KM1 e KM2.", fn: t => { t.espera(100); t.pulso("S2"); t.espera(500); const on = t.q("KM1"); t.pulso("S0"); t.espera(200); return on && !t.q("KM1") && !t.q("KM2"); } },
    { nome: "S1 (emergência) suspende tudo e recua o cilindro", dica: "Com o cilindro avançando, S1 deveria desligar Y1 e as esteiras e ligar Y2 (recuo).", fn: t => { t.espera(100); t.pulso("S2"); let k = 0; while (!t.q("Y1") && k++ < 600) t.espera(20); t.espera(200); t.pulso("S1"); t.espera(200); return !t.q("Y1") && t.q("Y2") && !t.q("KM1") && !t.q("KM2"); } },
  ],
});
})();
