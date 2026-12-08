/* Forno industrial: leitura analógica com SCALE e alarmes */
(function () {
const D = CLP.D, S = CLP.svg;
CLP.caso({
  id: "forno-industrial",
  titulo: "Controle de forno industrial",
  resumo: "Uma indústria de massas e pães mede a temperatura do forno com um sensor de 4 a 20 mA, calibrado de 20 °C a 300 °C.",
  enunciado: [
    "O sensor <b>SENSOR_TEMP</b> está ligado na entrada analógica <b>PIW256</b>. O módulo converte 4 a 20 mA em 0 a 27648.",
    "Use o bloco <b>SCALE</b> (FC105) para transformar a leitura em temperatura (°C) e guarde o valor em <b>VALOR_TEMP</b> (MD20). O erro do bloco vai para MW10.",
    "Acenda o alerta <b>TEMP_BAIXA</b> quando a temperatura for <b>menor ou igual a 180 °C</b>.",
    "Acenda o alerta <b>TEMP_ALTA</b> quando a temperatura for <b>maior ou igual a 250 °C</b>.",
  ],
  nota: "Na bancada, gire o potenciômetro ligado à entrada analógica para simular a temperatura.",
  simbolos: [
    ["SENSOR_TEMP", "PIW 256", "INT", "Sensor de temperatura 4-20 mA"],
    ["M_BIPOLAR", "M 0.1", "BOOL", "Sinal unipolar (0) / bipolar (1)"],
    ["ERRO_SCALE", "MW 10", "WORD", "Código de erro do SCALE"],
    ["VALOR_TEMP", "MD 20", "REAL", "Temperatura do forno em °C"],
    ["TEMP_BAIXA", "Q 124.0", "BOOL", "Alerta de temperatura baixa"],
    ["TEMP_ALTA", "Q 124.1", "BOOL", "Alerta de temperatura alta"],
    ["SCALE", "FC 105", "FC 105", "Scaling values"],
  ],
  controles: [{ tipo: "analogico", s: "SENSOR_TEMP", rot: "Temperatura do forno", end: "PIW256", min: 20, max: 300, ini: 200, un: "°C", sinal: "4–20 mA" }],
  saidas: [{ s: "TEMP_BAIXA", disp: "lampada", rot: "Temp. baixa" }, { s: "TEMP_ALTA", disp: "lampada", rot: "Temp. alta" }],
  leituras: ["VALOR_TEMP"],
  planta: {
    vb: [600, 320],
    estado: () => ({ fl: 0 }),
    passo(st, io, dt) { st.fl += dt / 1000; },
    desenha(P) {
      S(P, "rect", { x: 20, y: 60, width: 280, height: 220, rx: 14, style: "fill:var(--metal-b)" });
      S(P, "rect", { x: 40, y: 90, width: 240, height: 140, rx: 8, style: "fill:#2a1a12" });
      const glow = S(P, "rect", { x: 40, y: 90, width: 240, height: 140, rx: 8, style: "fill:#ff7a1a" });
      for (let i = 0; i < 3; i++) { S(P, "rect", { x: 62 + i * 72, y: 180, width: 60, height: 22, rx: 10, style: "fill:#d9a35c;stroke:#8a5a28" }); }
      S(P, "rect", { x: 40, y: 240, width: 240, height: 10, style: "fill:#c33" });
      S(P, "text", { x: 160, y: 50, "text-anchor": "middle", class: "pl" }, "Forno");
      S(P, "rect", { x: 325, y: 40, width: 26, height: 240, rx: 13, style: "fill:var(--card);stroke:var(--steel-d)", "stroke-width": 2 });
      const bar = S(P, "rect", { x: 331, width: 14, rx: 7, style: "fill:#e5484d" });
      const yT = T => 270 - (T - 20) / 280 * 220;
      for (const T of [20, 100, 180, 250, 300]) { S(P, "path", { d: `M351 ${yT(T)}h10`, "stroke-width": 2, style: "stroke:var(--ink)" }); S(P, "text", { x: 365, y: yT(T) + 5, class: "pt" }, `${T}`); }
      S(P, "rect", { x: 325, y: yT(250), width: 26, height: yT(180) - yT(250), style: "fill:#3cc077;opacity:.18" });
      const big = S(P, "text", { x: 590, y: 120, "text-anchor": "end", class: "pbig" }), sub = S(P, "text", { x: 590, y: 146, "text-anchor": "end", class: "pm" }, "VALOR_TEMP (MD20)");
      const lb = D.lamp(P, 500, 210, 16, "Baixa", "#4aa3e0"), la = D.lamp(P, 560, 210, 16, "Alta", "#f05252");
      return (st, io) => {
        const T = io.analog("SENSOR_TEMP");
        glow.style.opacity = Math.max(0, Math.min(.9, (T - 20) / 300 + Math.sin(st.fl * 6) * 0.03));
        bar.setAttribute("y", yT(T)); bar.setAttribute("height", 270 - yT(T) + 4);
        big.textContent = `${io.real("VALOR_TEMP").toFixed(1)} °C`;
        lb.set(io.bit("TEMP_BAIXA")); la.set(io.bit("TEMP_ALTA"));
        // Destaque em azul na temperatura baixa e em vermelho na alta
        const cor = io.bit("TEMP_BAIXA") ? "#1f6fb8" : io.bit("TEMP_ALTA") ? "#d23a3a" : "";
        big.style.fill = cor; bar.style.fill = io.bit("TEMP_BAIXA") ? "#4aa3e0" : "#e5484d";
      };
    },
    mensagem(st, io) {
      const T = io.analog("SENSOR_TEMP"), v = io.real("VALOR_TEMP");
      if (Math.abs(T - v) > 2) return { cls: "warn", t: "A leitura não confere", b: `O sensor está em ${T.toFixed(0)} °C, mas VALOR_TEMP mostra ${v.toFixed(1)}. Confira o SCALE (HI_LIM, LO_LIM e OUT).` };
      if (io.bit("TEMP_ALTA")) return { cls: "bad", t: "Temperatura alta", b: "O forno passou de 250 °C." };
      if (io.bit("TEMP_BAIXA")) return { cls: "info", t: "Temperatura baixa", b: "O forno está em 180 °C ou menos." };
      return { cls: "good", t: "Temperatura na faixa", b: "Entre 180 °C e 250 °C. Mova o controle para testar os alertas." };
    },
  },
  testes: [
    { nome: "A temperatura aparece em VALOR_TEMP", dica: "Com o sensor em 200 °C, VALOR_TEMP (MD20) deveria mostrar 200,0.", fn: t => { t.valor("SENSOR_TEMP", 200); t.espera(100); return Math.abs(t.r("VALOR_TEMP") - 200) < 0.5; } },
    { nome: "Fundo de escala: 20 °C e 300 °C", dica: "Com o sensor no mínimo, VALOR_TEMP deveria ser 20; no máximo, 300. Confira HI_LIM e LO_LIM.", fn: t => { t.valor("SENSOR_TEMP", 20); t.espera(100); const a = Math.abs(t.r("VALOR_TEMP") - 20) < 0.5; t.valor("SENSOR_TEMP", 300); t.espera(100); return a && Math.abs(t.r("VALOR_TEMP") - 300) < 0.5; } },
    { nome: "Na faixa, nenhum alerta", dica: "Em 220 °C, TEMP_BAIXA e TEMP_ALTA deveriam ficar apagados.", fn: t => { t.valor("SENSOR_TEMP", 220); t.espera(100); return !t.q("TEMP_BAIXA") && !t.q("TEMP_ALTA") && t.r("VALOR_TEMP") > 200; } },
    { nome: "Alerta de temperatura baixa (≤ 180 °C)", dica: "Em 180 °C ou menos (teste em 120 °C e 179 °C), TEMP_BAIXA deveria acender; em 185 °C, apagar.", fn: t => { t.valor("SENSOR_TEMP", 120); t.espera(100); const a = t.q("TEMP_BAIXA"); t.valor("SENSOR_TEMP", 179); t.espera(100); const b = t.q("TEMP_BAIXA"); t.valor("SENSOR_TEMP", 185); t.espera(100); return a && b && !t.q("TEMP_BAIXA"); } },
    { nome: "Alerta de temperatura alta (≥ 250 °C)", dica: "Em 250 °C ou mais, TEMP_ALTA deveria acender.", fn: t => { t.valor("SENSOR_TEMP", 280); t.espera(100); const a = t.q("TEMP_ALTA"); t.valor("SENSOR_TEMP", 250); t.espera(100); const b = t.q("TEMP_ALTA"); t.valor("SENSOR_TEMP", 245); t.espera(100); return a && b && !t.q("TEMP_ALTA"); } },
  ],
});
})();
