/* Ventilação industrial: multispeed com inversor por faixa de temperatura */
(function () {
const D = CLP.D, S = CLP.svg;
const HZ = [30, 45, 60, 75];
CLP.caso({
  id: "ventilacao-industrial",
  titulo: "Ventilação industrial",
  resumo: "Controle de ventilação industrial por temperatura, com um inversor de frequência em modo multispeed.",
  enunciado: [
    "Um forno industrial tem um sensor de temperatura de 0 a 10 V que corresponde a 30 °C a 180 °C, lido na entrada <b>PIW256</b> (<b>SENSOR_TEMP</b>).",
    "Ao pressionar <b>LIGA</b>, a saída <b>GIRA_PARA</b> (Q124.0) liga o inversor. O botão <b>DESL</b> (NF) desliga a ventilação.",
    "Escalone a leitura com <b>SCALE</b> em <b>TEMPERATURA</b> (MD20) e, conforme a temperatura sobe, acione as velocidades do inversor pelas saídas <b>DI3</b> e <b>DI4</b> (codificação binária):",
    "<table class=\"tb\"><tr><th>Temperatura</th><th>DI3</th><th>DI4</th><th>Velocidade</th></tr><tr><td>T &lt; 70 °C</td><td>0</td><td>0</td><td>30 Hz</td></tr><tr><td>70 °C ≤ T &lt; 110 °C</td><td>0</td><td>1</td><td>45 Hz</td></tr><tr><td>110 °C ≤ T &lt; 140 °C</td><td>1</td><td>0</td><td>60 Hz</td></tr><tr><td>T ≥ 140 °C</td><td>1</td><td>1</td><td>75 Hz</td></tr></table>",
  ],
  nota: "Na bancada, gire o potenciômetro ligado à entrada analógica para simular a temperatura.",
  simbolos: [
    ["LIGA", "I 124.0", "BOOL", "Liga a ventilação"],
    ["DESL", "I 125.0", "BOOL", "Desliga a ventilação (NF)"],
    ["M_LIGA", "M 0.0", "BOOL", "Borda do botão LIGA"],
    ["BIPOLAR", "M 0.1", "BOOL", "Sinal unipolar (0) / bipolar (1)"],
    ["ERRO_SCALE", "MW 10", "WORD", "Código de erro do SCALE"],
    ["TEMPERATURA", "MD 20", "REAL", "Temperatura em °C"],
    ["SENSOR_TEMP", "PIW 256", "INT", "Sensor de temperatura 0-10 V"],
    ["GIRA_PARA", "Q 124.0", "BOOL", "Gira/para do inversor"],
    ["DI3", "Q 124.1", "BOOL", "Entrada digital DI3 do inversor"],
    ["DI4", "Q 124.2", "BOOL", "Entrada digital DI4 do inversor"],
    ["SCALE", "FC 105", "FC 105", "Scaling values"],
  ],
  controles: [
    { tipo: "botao", s: "LIGA", rot: "LIGA", end: "I124.0", cor: "verde", tecla: "l" },
    { tipo: "botao", s: "DESL", rot: "DESL", end: "I125.0", cor: "vermelho", nf: true, tecla: "d" },
    { tipo: "analogico", s: "SENSOR_TEMP", rot: "Temperatura do forno", end: "PIW256", min: 30, max: 180, ini: 50, un: "°C", sinal: "0–10 V" },
  ],
  saidas: [{ s: "GIRA_PARA", disp: "contator", tag: "KA1", rot: "Gira/para" }, { s: "DI3", disp: "contator", tag: "KA2", rot: "DI3" }, { s: "DI4", disp: "contator", tag: "KA3", rot: "DI4" }],
  leituras: ["TEMPERATURA"],
  planta: {
    vb: [600, 320],
    estado: () => ({ hz: 0, ang: 0 }),
    passo(st, io, dt) {
      const k = (io.bit("DI3") ? 2 : 0) + (io.bit("DI4") ? 1 : 0);
      st.hz = D.approach(st.hz, io.bit("GIRA_PARA") ? HZ[k] : 0, dt, 700);
      st.ang = (st.ang + st.hz * 6 * dt / 1000 * 4) % 360;
    },
    desenha(P) {
      S(P, "rect", { x: 20, y: 40, width: 160, height: 150, rx: 10, style: "fill:var(--metal-b)" });
      S(P, "rect", { x: 38, y: 58, width: 124, height: 46, rx: 4, style: "fill:#0b2a1a" });
      const disp = S(P, "text", { x: 100, y: 90, "text-anchor": "middle", style: "font:700 24px var(--font-mono, monospace);fill:#7dff9e" });
      S(P, "text", { x: 100, y: 130, "text-anchor": "middle", class: "pl", style: "fill:#fff" }, "Inversor");
      const leds = ["GIRA", "DI3", "DI4"].map((n, i) => { const c = S(P, "circle", { cx: 52 + i * 48, cy: 158, r: 7 }); S(P, "text", { x: 52 + i * 48, y: 182, "text-anchor": "middle", class: "pt", style: "fill:#ddd" }, n); return c; });
      const fan = D.fan(P, 300, 120, 80);
      S(P, "text", { x: 300, y: 228, "text-anchor": "middle", class: "pl" }, "Exaustor");
      const rows = HZ.map((h, i) => { const y = 60 + i * 34; const r = S(P, "rect", { x: 420, y: y - 22, width: 170, height: 30, rx: 6, style: "fill:transparent" }); S(P, "text", { x: 430, y, class: "pm" }, ["T < 70", "70 a 110", "110 a 140", "T ≥ 140"][i] + " °C"); S(P, "text", { x: 580, y, "text-anchor": "end", class: "pl" }, `${h} Hz`); return r; });
      const big = S(P, "text", { x: 590, y: 270, "text-anchor": "end", class: "pbig" }), sub = S(P, "text", { x: 590, y: 296, "text-anchor": "end", class: "pm" }, "TEMPERATURA (MD20)");
      return (st, io) => {
        fan.set(st.ang);
        disp.textContent = `${st.hz.toFixed(1)} Hz`;
        [io.bit("GIRA_PARA"), io.bit("DI3"), io.bit("DI4")].forEach((on, i) => leds[i].style.fill = on ? "#7dff9e" : "var(--led-off)");
        const k = (io.bit("DI3") ? 2 : 0) + (io.bit("DI4") ? 1 : 0);
        rows.forEach((r, i) => r.style.fill = i === k ? "rgba(60,192,119,.22)" : "transparent");
        big.textContent = `${io.real("TEMPERATURA").toFixed(1)} °C`;
      };
    },
    mensagem(st, io) {
      if (!io.bit("GIRA_PARA")) return { cls: "", t: "Ventilação desligada", b: "Pressione LIGA. Mesmo desligada, DI3 e DI4 já mostram a faixa de temperatura." };
      const k = (io.bit("DI3") ? 2 : 0) + (io.bit("DI4") ? 1 : 0);
      return { cls: "good", t: `Exaustor em ${HZ[k]} Hz`, b: "Mova a temperatura para trocar a velocidade." };
    },
  },
  testes: [
    { nome: "LIGA liga o inversor", dica: "Um pulso em LIGA deveria ligar GIRA_PARA e mantê-lo ligado.", fn: t => { t.pulso("LIGA"); t.espera(300); return t.q("GIRA_PARA"); } },
    { nome: "DESL desliga o inversor", dica: "DESL (NF) deveria desligar GIRA_PARA.", fn: t => { t.pulso("LIGA"); const a = t.q("GIRA_PARA"); t.pulso("DESL"); t.espera(200); return a && !t.q("GIRA_PARA"); } },
    { nome: "A temperatura aparece em TEMPERATURA", dica: "Com o sensor em 120 °C, TEMPERATURA (MD20) deveria ser 120,0. Confira HI_LIM = 180 e LO_LIM = 30.", fn: t => { t.valor("SENSOR_TEMP", 120); t.espera(100); return Math.abs(t.r("TEMPERATURA") - 120) < 0.5; } },
    { nome: "Abaixo de 70 °C: 30 Hz (DI3 = 0, DI4 = 0)", dica: "Abaixo de 70 °C, DI3 e DI4 deveriam desligar.", fn: t => { t.valor("SENSOR_TEMP", 150); t.espera(100); t.valor("SENSOR_TEMP", 50); t.espera(100); return !t.q("DI3") && !t.q("DI4"); } },
    { nome: "De 70 °C a 110 °C: 45 Hz (DI3 = 0, DI4 = 1)", dica: "Entre 70 °C e 110 °C, só DI4 deveria ligar.", fn: t => { t.valor("SENSOR_TEMP", 90); t.espera(100); return !t.q("DI3") && t.q("DI4"); } },
    { nome: "De 110 °C a 140 °C: 60 Hz (DI3 = 1, DI4 = 0)", dica: "Entre 110 °C e 140 °C, só DI3 deveria ligar.", fn: t => { t.valor("SENSOR_TEMP", 125); t.espera(100); return t.q("DI3") && !t.q("DI4"); } },
    { nome: "A partir de 140 °C: 75 Hz (DI3 = 1, DI4 = 1)", dica: "A partir de 140 °C, DI3 e DI4 deveriam ligar.", fn: t => { t.valor("SENSOR_TEMP", 160); t.espera(100); return t.q("DI3") && t.q("DI4"); } },
  ],
});
})();
