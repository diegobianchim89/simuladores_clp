/* Controle escalonado de válvula: SCALE, cálculo proporcional e UNSCALE */
(function () {
const D = CLP.D, S = CLP.svg;
const pctDe = io => io.modo === "plc" ? io.real("ABERTURA") : Math.max(0, Math.min(27648, io.num("VALV"))) / 276.48;
CLP.caso({
  id: "controle-escalonado-de-valvula",
  titulo: "Controle escalonado de válvula",
  resumo: "Controle proporcional do resfriamento do óleo de um sistema hidráulico.",
  enunciado: [
    "O sensor de temperatura do óleo (<b>S_TEMP</b>), de 0 a 10 V, corresponde a <b>20 °C a 120 °C</b> e está na entrada <b>PIW256</b>. Converta a leitura com <b>SCALE</b> e guarde em <b>TEMPERATURA</b> (MD20).",
    "Calcule a abertura da válvula de resfriamento em <b>ABERTURA</b> (MD28), de 0,0% a 100,0%: abaixo de <b>40 °C</b>, válvula fechada (0%); acima de <b>100 °C</b>, totalmente aberta (100%); entre 40 °C e 100 °C, abertura proporcional: <b>ABERTURA = (TEMPERATURA − 40) × 100 / 60</b>.",
    "Faça a conta com <b>SUB_R</b>, <b>MUL_R</b> e <b>DIV_R</b>, usando INT_SUB (MD32) e INT_MULT (MD36) como resultados intermediários.",
    "Converta ABERTURA com <b>UNSCALE</b> para a saída analógica <b>VALV</b> (PQW256), que comanda o atuador (0 a 10 V = 0 a 100%). No primeiro ciclo (<b>#OB1_SCAN_1</b> em SCAN1), garanta BIPOLAR = 0.",
  ],
  nota: "Na bancada, gire o potenciômetro da entrada analógica. A saída analógica não está ligada: a abertura mostrada vem do valor que o CLP calcula.",
  simbolos: [
    ["S_TEMP", "PIW 256", "INT", "Sensor de temperatura do óleo 0-10 V"],
    ["M_ABAIXO40", "M 0.0", "BOOL", "Temperatura abaixo de 40 °C"],
    ["M_ACIMA100", "M 0.1", "BOOL", "Temperatura acima de 100 °C"],
    ["BIPOLAR", "M 1.0", "BOOL", "Sinal unipolar (0) / bipolar (1)"],
    ["SCAN1", "MW 8", "INT", "Valor do primeiro scan"],
    ["E_SCALE", "MW 10", "WORD", "Código de erro do SCALE"],
    ["E_UNSCALE", "MW 12", "WORD", "Código de erro do UNSCALE"],
    ["TEMPERATURA", "MD 20", "REAL", "Temperatura do óleo em °C"],
    ["ABERTURA", "MD 28", "REAL", "Abertura da válvula em %"],
    ["INT_SUB", "MD 32", "REAL", "Resultado intermediário da subtração"],
    ["INT_MULT", "MD 36", "REAL", "Resultado intermediário da multiplicação"],
    ["VALV", "PQW 256", "INT", "Saída analógica da válvula"],
    ["SCALE", "FC 105", "FC 105", "Scaling values"],
    ["UNSCALE", "FC 106", "FC 106", "Unscaling values"],
  ],
  controles: [{ tipo: "analogico", s: "S_TEMP", rot: "Temperatura do óleo", end: "PIW256", min: 20, max: 120, ini: 30, un: "°C", sinal: "0–10 V" }],
  saidas: [],
  leituras: ["TEMPERATURA", "ABERTURA"],
  planta: {
    vb: [600, 320],
    estado: () => ({ pos: 0, fl: 0, off: 0 }),
    passo(st, io, dt) { st.pos = D.approach(st.pos, pctDe(io), dt, 250); st.fl += dt / 1000; st.off += (20 + st.pos * 1.4) * dt / 1000; },
    desenha(P) {
      // Tanque de óleo com serpentina: a água fria entra pela válvula, passa na serpentina e sai aquecida
      const coil = "M250 112H420V142H280V172H420V202H280V232H420V250H440";
      const pipeIn = "M10 112H250", pipeOut = "M440 250H590";
      S(P, "path", { d: pipeIn, fill: "none", "stroke-width": 22, style: "stroke:var(--steel)" });
      S(P, "path", { d: pipeOut, fill: "none", "stroke-width": 22, style: "stroke:var(--steel)" });
      S(P, "rect", { x: 240, y: 70, width: 200, height: 220, rx: 14, style: "fill:var(--card);stroke:var(--steel-d)", "stroke-width": 3 });
      const oil = S(P, "rect", { x: 244, y: 92, width: 192, height: 194, rx: 10 });
      S(P, "text", { x: 340, y: 88, "text-anchor": "middle", class: "pm" }, "Óleo hidráulico");
      S(P, "path", { d: coil, fill: "none", "stroke-width": 12, "stroke-linejoin": "round", style: "stroke:var(--steel-d)" });
      const fIn = S(P, "path", { d: pipeIn, fill: "none", "stroke-width": 10, "stroke-dasharray": "14 10", style: "stroke:#4aa3e0" });
      const fCoil = S(P, "path", { d: coil, fill: "none", "stroke-width": 6, "stroke-dasharray": "12 9", "stroke-linejoin": "round", style: "stroke:#7cc4f0" });
      const fOut = S(P, "path", { d: pipeOut, fill: "none", "stroke-width": 10, "stroke-dasharray": "14 10", style: "stroke:#e8a06a" });
      // Válvula proporcional com atuador
      S(P, "path", { d: "M110 94L170 130V94L110 130Z", style: "fill:var(--metal-b)" });
      S(P, "rect", { x: 134, y: 54, width: 12, height: 58, style: "fill:var(--steel-d)" });
      S(P, "rect", { x: 104, y: 28, width: 72, height: 30, rx: 6, style: "fill:var(--metal-a)" });
      S(P, "text", { x: 140, y: 48, "text-anchor": "middle", class: "pt", style: "fill:#fff" }, "VALV");
      S(P, "text", { x: 10, y: 150, class: "pm" }, "Água fria");
      S(P, "text", { x: 590, y: 284, "text-anchor": "end", class: "pm" }, "Água aquecida");
      // Termômetro do óleo
      S(P, "rect", { x: 480, y: 60, width: 22, height: 170, rx: 11, style: "fill:var(--card);stroke:var(--steel-d)", "stroke-width": 2 });
      const bar = S(P, "rect", { x: 485, width: 12, rx: 6, style: "fill:#e5484d" });
      const yT = T => 225 - (T - 20) / 100 * 160;
      for (const T of [20, 40, 100, 120]) { S(P, "path", { d: `M502 ${yT(T)}h8`, "stroke-width": 2, style: "stroke:var(--ink)" }); S(P, "text", { x: 514, y: yT(T) + 5, class: "pt" }, `${T}`); }
      S(P, "rect", { x: 480, y: yT(100), width: 22, height: yT(40) - yT(100), style: "fill:#3cc077;opacity:.15" });
      const big = S(P, "text", { x: 10, y: 214, class: "pbig" }), sub = S(P, "text", { x: 10, y: 240, class: "pm" }), sub2 = S(P, "text", { x: 10, y: 262, class: "pm" });
      const tt = S(P, "text", { x: 340, y: 275, "text-anchor": "middle", class: "pl", style: "fill:#fff" });
      return (st, io) => {
        const T = io.analog("S_TEMP"), k = Math.max(0, Math.min(1, (T - 20) / 100));
        // Óleo frio = âmbar; óleo quente = laranja avermelhado
        oil.style.fill = `rgb(${Math.round(214 + 20 * k)},${Math.round(160 - 90 * k)},${Math.round(60 - 30 * k)})`;
        bar.setAttribute("y", yT(T)); bar.setAttribute("height", 225 - yT(T) + 4);
        const op = st.pos / 100, off = -st.off;
        [fIn, fCoil, fOut].forEach(f => { f.style.opacity = op > 0.01 ? 0.35 + 0.65 * op : 0; f.setAttribute("stroke-dashoffset", off); });
        big.textContent = `${st.pos.toFixed(0)} % aberta`;
        sub.textContent = `ABERTURA (MD28) = ${io.real("ABERTURA").toFixed(1)}`;
        sub2.textContent = io.modo === "plc" ? "" : `PQW256 = ${io.num("VALV")}`;
        tt.textContent = `${io.real("TEMPERATURA").toFixed(1)} °C`;
      };
    },
    mensagem(st, io) {
      const T = io.real("TEMPERATURA");
      if (T < 40) return { cls: "", t: "Óleo frio", b: "Abaixo de 40 °C a válvula fica fechada." };
      if (T > 100) return { cls: "bad", t: "Óleo quente", b: "Acima de 100 °C a válvula fica totalmente aberta." };
      return { cls: "good", t: "Resfriamento proporcional", b: `Entre 40 °C e 100 °C. A abertura esperada é ${((T - 40) * 100 / 60).toFixed(1)}%.` };
    },
  },
  testes: [
    { nome: "A temperatura aparece em TEMPERATURA", dica: "Com o sensor em 70 °C, TEMPERATURA (MD20) deveria ser 70,0. Confira HI_LIM = 120 e LO_LIM = 20.", fn: t => { t.valor("S_TEMP", 70); t.espera(100); return Math.abs(t.r("TEMPERATURA") - 70) < 0.2; } },
    { nome: "Abaixo de 40 °C: válvula fechada", dica: "Em 30 °C, ABERTURA deveria ser 0,0 e M_ABAIXO40 ligar.", fn: t => { t.valor("S_TEMP", 70); t.espera(100); t.valor("S_TEMP", 30); t.espera(100); return Math.abs(t.r("ABERTURA")) < 0.01 && t.q("M_ABAIXO40") && t.n("VALV") === 0; } },
    { nome: "Acima de 100 °C: válvula aberta", dica: "Em 110 °C, ABERTURA deveria ser 100,0 e M_ACIMA100 ligar.", fn: t => { t.valor("S_TEMP", 110); t.espera(100); return Math.abs(t.r("ABERTURA") - 100) < 0.01 && t.q("M_ACIMA100") && t.n("VALV") === 27648; } },
    { nome: "Em 70 °C, metade da abertura", dica: "(70 − 40) × 100 / 60 = 50%. ABERTURA deveria ser 50,0.", fn: t => { t.valor("S_TEMP", 70); t.espera(100); return Math.abs(t.r("ABERTURA") - 50) < 0.2; } },
    { nome: "Em 55 °C, um quarto da abertura", dica: "(55 − 40) × 100 / 60 = 25%. ABERTURA deveria ser 25,0.", fn: t => { t.valor("S_TEMP", 55); t.espera(100); return Math.abs(t.r("ABERTURA") - 25) < 0.2; } },
    { nome: "A saída analógica segue a abertura", dica: "Com 50% de abertura, VALV (PQW256) deveria ficar perto de 13824. Confira o UNSCALE: HI_LIM = 100 e LO_LIM = 0.", fn: t => { t.valor("S_TEMP", 70); t.espera(100); return Math.abs(t.n("VALV") - 13824) <= 30; } },
  ],
});
})();
