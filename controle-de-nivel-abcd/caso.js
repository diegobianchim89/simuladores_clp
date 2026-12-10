/* Controle de nível abcd: quatro sensores de nível, válvula de entrada, duas bombas e alarme */
(function () {
const D = CLP.D, S = CLP.svg;
const NIV = { SA: 85, SB: 60, SC: 35, SD: 15 };          // altura de cada sensor (% do tanque)
const ENTRA = 8, BOMBA = 3;                                // %/s: vazão da válvula P e de cada bomba
CLP.caso({
  id: "controle-de-nivel-abcd",
  titulo: "Controle de nível abcd",
  resumo: "Um reservatório com válvula de entrada P, duas bombas (M1 e M2), um alarme AL e quatro sensores de nível (a, b, c, d).",
  enunciado: [
    "Cada sensor de nível fica em 1 quando a água está na altura dele ou acima. Do alto para baixo: <b>SA</b> (a), <b>SB</b> (b), <b>SC</b> (c) e <b>SD</b> (d).",
    "Se o nível chegar em <b>a</b>, fecha-se a válvula <b>P</b>. Se o nível for igual ou inferior a <b>b</b>, abre-se a válvula P.",
    "Acima de <b>b</b>, <b>M1</b> e <b>M2</b> bombeiam. Abaixo de b, somente M1 bombeia.",
    "Abaixo de <b>c</b>, soa o alarme <b>AL</b>. Em <b>d</b>, nenhuma das bombas deve funcionar.",
    "Utilize a programação orientada à intenção: uma network para cada saída.",
  ],
  simbolos: [
    ["SA", "I 124.0", "BOOL", "Sensor de nível alto alto"],
    ["SB", "I 124.1", "BOOL", "Sensor de nível alto baixo"],
    ["SC", "I 124.2", "BOOL", "Sensor de nível baixo alto"],
    ["SD", "I 124.3", "BOOL", "Sensor de nível baixo baixo"],
    ["M1", "Q 124.0", "BOOL", "Bomba M1"],
    ["M2", "Q 124.1", "BOOL", "Bomba M2"],
    ["AL", "Q 124.2", "BOOL", "Alarme de nível baixo"],
    ["P", "Q 124.3", "BOOL", "Válvula de enchimento"],
  ],
  controles: [
    { tipo: "sensor", s: "SA", rot: "SA (a)", end: "I124.0" },
    { tipo: "sensor", s: "SB", rot: "SB (b)", end: "I124.1" },
    { tipo: "sensor", s: "SC", rot: "SC (c)", end: "I124.2" },
    { tipo: "sensor", s: "SD", rot: "SD (d)", end: "I124.3" },
  ],
  saidas: [{ s: "M1", disp: "contator", tag: "K1", rot: "Bomba M1" }, { s: "M2", disp: "contator", tag: "K2", rot: "Bomba M2" }, { s: "AL", disp: "lampada", rot: "Alarme AL" }, { s: "P", disp: "solenoide", tag: "Y1", rot: "Válvula P" }],
  nota: "Na simulação, a água sobe e desce sozinha e liga os sensores. Na bancada, os sensores são chaves da maleta: ligue de baixo para cima (SD, SC, SB, SA) para simular o tanque enchendo.",
  planta: {
    vb: [600, 340],
    estado: () => ({ lvl: 50, semAgua: false, pausa: false, f: 0, ang1: 0, ang2: 0 }),
    passo(st, io, dt) {
      const s = dt / 1000;
      st.f += s;
      if (io.bit("M1")) st.ang1 = (st.ang1 + 720 * s) % 360;
      if (io.bit("M2")) st.ang2 = (st.ang2 + 720 * s) % 360;
      if (io.modo === "plc") {
        // Na bancada o nível é desenhado a partir das chaves: o sensor mais alto ligado
        st.lvl = io.bit("SA") ? 92 : io.bit("SB") ? 72 : io.bit("SC") ? 47 : io.bit("SD") ? 25 : 6;
        return;
      }
      const ent = io.bit("P") && !st.semAgua ? ENTRA : 0;
      const sai = (io.bit("M1") ? BOMBA : 0) + (io.bit("M2") ? BOMBA : 0);
      // Com o nível travado, a água fica parada para conferir as saídas em cada faixa
      if (!st.pausa) st.lvl = Math.max(0, Math.min(100, st.lvl + (ent - (st.lvl > 0 ? sai : 0)) * s));
      for (const k in NIV) io.set(k, st.lvl >= NIV[k]);
    },
    acoes: [
      { rot: "Nível acima de a", fn: st => { st.lvl = 93; } },
      { rot: "Entre a e b", fn: st => { st.lvl = 72; } },
      { rot: "Entre b e c", fn: st => { st.lvl = 47; } },
      { rot: "Entre c e d", fn: st => { st.lvl = 25; } },
      { rot: "Abaixo de d", fn: st => { st.lvl = 6; } },
      { rot: "Travar / soltar o nível", fn: st => { st.pausa = !st.pausa; } },
      { rot: "Faltar água na entrada", fn: st => { st.semAgua = !st.semAgua; } },
    ],
    desenha(P) {
      const TX = 200, TY = 50, TW = 200, TH = 250;
      const yN = n => TY + TH - n / 100 * TH;
      // Entrada por cima, com a válvula P
      S(P, "path", { d: `M20 30H260V${TY}`, fill: "none", "stroke-width": 16, style: "stroke:var(--steel)" });
      const fin = S(P, "path", { d: `M20 30H260V${TY + 4}`, fill: "none", "stroke-width": 8, "stroke-dasharray": "12 9", style: "stroke:var(--water)" });
      const valv = S(P, "path", { d: "M70 14L110 46V14L70 46Z", "stroke-width": 2, style: "stroke:var(--ink)" });
      S(P, "text", { x: 90, y: 68, "text-anchor": "middle", class: "pl" }, "P");
      const semA = S(P, "text", { x: 20, y: 92, class: "pm", style: "fill:var(--bad)" });
      // Tanque com os sensores na parede esquerda
      S(P, "rect", { x: TX, y: TY, width: TW, height: TH, style: "fill:var(--idle-bg);stroke:var(--steel-d)", "stroke-width": 3 });
      const agua = S(P, "rect", { x: TX + 2, width: TW - 4, style: "fill:var(--water);opacity:.8" });
      const tags = {};
      [["SA", "a"], ["SB", "b"], ["SC", "c"], ["SD", "d"]].forEach(([k, l]) => {
        const y = yN(NIV[k]);
        S(P, "path", { d: `M${TX - 4} ${y}h20`, "stroke-width": 6, style: "stroke:var(--steel-d)" });
        tags[k] = S(P, "circle", { cx: TX - 16, cy: y, r: 7, style: "stroke:var(--ink)", "stroke-width": 1.5 });
        S(P, "text", { x: TX - 30, y: y + 6, "text-anchor": "end", class: "pl" }, `${l}  ${k}`);
      });
      // Saída pela direita, com as bombas em paralelo
      const yb = TY + TH - 16, y2 = yb - 80;
      S(P, "path", { d: `M${TX + TW} ${yb}H590M450 ${yb}V${y2}H590`, fill: "none", "stroke-width": 12, style: "stroke:var(--steel)" });
      const fout = S(P, "path", { d: `M${TX + TW} ${yb}H590`, fill: "none", "stroke-width": 6, "stroke-dasharray": "12 9", style: "stroke:var(--water)" });
      const fout2 = S(P, "path", { d: `M450 ${yb}V${y2}H590`, fill: "none", "stroke-width": 6, "stroke-dasharray": "12 9", style: "stroke:var(--water)" });
      const p1 = D.pump(P, 530, yb, "M1"), p2 = D.pump(P, 530, y2, "M2");
      const al = D.lamp(P, 530, 90, 18, "AL", "#f05252");
      const pct = S(P, "text", { x: TX + TW / 2, y: TY + TH - 16, "text-anchor": "middle", class: "pl" });
      return (st, io) => {
        const h = st.lvl / 100 * (TH - 4);
        agua.setAttribute("y", TY + TH - 2 - h); agua.setAttribute("height", h);
        const pOn = io.bit("P");
        valv.style.fill = pOn ? "var(--ok)" : "var(--card)";
        fin.style.opacity = pOn && !st.semAgua ? 1 : 0; fin.setAttribute("stroke-dashoffset", -st.f * 40);
        semA.textContent = [st.semAgua ? "Sem água na entrada" : "", st.pausa ? "Nível travado" : ""].filter(Boolean).join(" · ");
        for (const k in tags) tags[k].style.fill = io.bit(k) ? "#ffd54a" : "var(--led-off)";
        fout.style.opacity = io.bit("M1") ? 1 : 0; fout2.style.opacity = io.bit("M2") ? 1 : 0;
        fout.setAttribute("stroke-dashoffset", -st.f * 40); fout2.setAttribute("stroke-dashoffset", -st.f * 40);
        p1.set(st.ang1); p2.set(st.ang2);
        al.set(io.bit("AL") && (Math.floor(st.f * 3) % 2 === 0));
        pct.textContent = io.modo === "plc" ? "" : `${st.lvl.toFixed(0)} %`;
      };
    },
    mensagem(st, io) {
      if (st.pausa) return { cls: "info", t: "Nível travado", b: "A água não sobe nem desce. Confira as saídas nesta faixa e use os botões para mudar de faixa." };
      if (io.bit("AL")) return { cls: "bad", t: "Alarme de nível baixo", b: io.bit("SD") ? "O nível está abaixo de c." : "O nível está abaixo de d: nenhuma bomba pode funcionar." };
      if (st.semAgua) return { cls: "warn", t: "Sem água na entrada", b: "A válvula P não consegue encher o tanque. Veja o nível baixar até c e d." };
      if (io.bit("P")) return { cls: "info", t: "Enchendo", b: "A válvula P fica aberta até o nível chegar em a." };
      return { cls: "good", t: "Válvula P fechada", b: "O nível baixa pelas bombas até b, quando P abre de novo." };
    },
  },
  testes: [
    { nome: "Abaixo de b: P aberta e só M1", dica: "Com o nível entre c e b, a válvula P deveria abrir e só M1 bombear.", fn: t => { t.espera(200); return t.q("P") && t.q("M1") && !t.q("M2") && !t.q("AL"); } },
    { nome: "Acima de b: M1 e M2 bombeiam", dica: "Quando o nível passar de b, M2 também deveria ligar.", fn: t => { t.espera(5000); return t.planta.lvl > 62 && t.q("M1") && t.q("M2"); } },
    { nome: "Em a, a válvula P fecha", dica: "Ao chegar em a (SA), P deveria fechar.", fn: t => { let k = 0; while (!t.io.bit("SA") && k++ < 2000) t.espera(20); t.espera(100); return k < 2000 && !t.q("P"); } },
    { nome: "P só reabre em b", dica: "Depois de fechar em a, P deveria continuar fechada entre a e b e só abrir quando o nível chegar em b.", fn: t => { let k = 0; while (!t.io.bit("SA") && k++ < 2000) t.espera(20); t.espera(2000); const fechada = !t.q("P") && t.planta.lvl > 62; k = 0; while (t.io.bit("SB") && k++ < 2000) t.espera(20); t.espera(300); return fechada && t.q("P"); } },
    { nome: "Abaixo de c, soa o alarme", dica: "Sem água na entrada, o nível cai; abaixo de c (SC = 0), AL deveria ligar.", fn: t => { t.espera(200); const quieto = !t.q("AL"); t.planta.semAgua = true; let k = 0; while (t.io.bit("SC") && k++ < 2000) t.espera(20); t.espera(300); return quieto && t.q("AL"); } },
    { nome: "Em d, nenhuma bomba", dica: "Abaixo de d (SD = 0), M1 e M2 deveriam desligar.", fn: t => { t.espera(100); t.planta.semAgua = true; let k = 0; while (t.io.bit("SD") && k++ < 3000) t.espera(20); t.espera(300); return !t.io.bit("SD") && !t.q("M1") && !t.q("M2"); } },
  ],
});
})();
