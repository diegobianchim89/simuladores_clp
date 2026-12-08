/* Controle de bomba: três velocidades por chaves, UNSCALE para o inversor */
(function () {
const D = CLP.D, S = CLP.svg;
const rpmDe = (io) => io.modo === "plc" ? io.real("VELOCIDADE") : 250 + Math.max(0, Math.min(27648, io.num("SAIDA"))) / 27648 * 2250;
CLP.caso({
  id: "controle-de-bomba",
  titulo: "Controle de bomba",
  resumo: "A bomba de sucção de uma estação elevatória é acionada por um inversor de frequência, de 250 rpm a 2500 rpm, comandado por uma saída analógica de 0 a 10 V.",
  enunciado: [
    "A empresa quer que o motor trabalhe em três velocidades: <b>900 rpm</b>, <b>1500 rpm</b> e <b>2000 rpm</b>, escolhidas pelas chaves <b>V900</b>, <b>V1500</b> e <b>V2000</b>.",
    "Cada chave grava a sua velocidade (valor REAL) em <b>VELOCIDADE</b> (MD20). Se mais de uma chave estiver ligada ao mesmo tempo, nenhuma delas muda a velocidade.",
    "Use o bloco <b>UNSCALE</b> (FC106) para converter VELOCIDADE na faixa de 250 a 2500 rpm em um valor de 0 a 27648 na saída analógica <b>SAIDA</b> (PQW256). O erro do bloco vai para MW10.",
  ],
  nota: "Na bancada, a saída analógica não está ligada: a velocidade mostrada vem do valor que o CLP calcula.",
  simbolos: [
    ["V900", "I 124.0", "BOOL", "Chave de velocidade 900 rpm"],
    ["V1500", "I 124.1", "BOOL", "Chave de velocidade 1500 rpm"],
    ["V2000", "I 124.2", "BOOL", "Chave de velocidade 2000 rpm"],
    ["M_BIPOLAR", "M 0.0", "BOOL", "Sinal unipolar (0) / bipolar (1)"],
    ["ERRO_UNSCALE", "MW 10", "WORD", "Código de erro do UNSCALE"],
    ["VELOCIDADE", "MD 20", "REAL", "Velocidade desejada em rpm"],
    ["SAIDA", "PQW 256", "INT", "Saída analógica para o inversor"],
    ["UNSCALE", "FC 106", "FC 106", "Unscaling values"],
  ],
  controles: [
    { tipo: "chave", s: "V900", rot: "V900", end: "I124.0" },
    { tipo: "chave", s: "V1500", rot: "V1500", end: "I124.1" },
    { tipo: "chave", s: "V2000", rot: "V2000", end: "I124.2" },
  ],
  saidas: [],
  leituras: ["VELOCIDADE"],
  planta: {
    vb: [600, 320],
    estado: () => ({ rpm: 250, ang: 0 }),
    passo(st, io, dt) { st.rpm = D.approach(st.rpm, rpmDe(io), dt, 600); st.ang = (st.ang + st.rpm / 60 * 360 * dt / 1000 / 8) % 360; },
    desenha(P) {
      S(P, "rect", { x: 20, y: 70, width: 150, height: 170, rx: 10, style: "fill:var(--metal-b)" });
      S(P, "rect", { x: 40, y: 90, width: 110, height: 46, rx: 4, style: "fill:#0b2a1a" });
      const disp = S(P, "text", { x: 95, y: 122, "text-anchor": "middle", style: "font:700 22px var(--font-mono, monospace);fill:#7dff9e" });
      S(P, "text", { x: 95, y: 170, "text-anchor": "middle", class: "pl", style: "fill:#fff" }, "Inversor");
      const vin = S(P, "text", { x: 20, y: 268, class: "pm" });
      S(P, "path", { d: "M170 150H250", "stroke-width": 4, style: "stroke:var(--steel-d)" });
      const m = D.motor(P, 300, 150, 50);
      S(P, "path", { d: "M350 150H410", "stroke-width": 10, style: "stroke:var(--steel-d)" });
      const p = D.pump(P, 440, 150, "Bomba");
      S(P, "path", { d: "M440 130V60H590M460 150H590", "stroke-width": 14, style: "stroke:var(--water);opacity:.7;fill:none" });
      const big = S(P, "text", { x: 590, y: 280, "text-anchor": "end", class: "pbig" });
      const sub = S(P, "text", { x: 590, y: 304, "text-anchor": "end", class: "pm" });
      return (st, io) => {
        m.set(st.ang); p.set(st.ang * 1.5);
        disp.textContent = `${Math.round(st.rpm)} rpm`;
        big.textContent = `${Math.round(st.rpm)} rpm`;
        const raw = io.num("SAIDA");
        vin.textContent = io.modo === "plc" ? "" : `PQW256 = ${raw} (${(raw / 2764.8).toFixed(2)} V)`;
        sub.textContent = `VELOCIDADE (MD20) = ${io.real("VELOCIDADE").toFixed(1)}`;
      };
    },
    mensagem(st, io) {
      const n = ["V900", "V1500", "V2000"].filter(s => io.bit(s)).length;
      if (n > 1) return { cls: "warn", t: "Mais de uma chave ligada", b: "Nenhuma velocidade nova deveria ser aceita. Deixe só uma chave ligada." };
      if (n === 0) return { cls: "", t: "Escolha uma velocidade", b: "Ligue uma das chaves V900, V1500 ou V2000." };
      return { cls: "good", t: `Bomba em ${Math.round(st.rpm)} rpm`, b: "O inversor segue o valor da saída analógica." };
    },
  },
  testes: [
    { nome: "V900 grava 900 rpm", dica: "Com só V900 ligada, VELOCIDADE (MD20) deveria ser 900,0.", fn: t => { t.chave("V900", 1); t.espera(100); return Math.abs(t.r("VELOCIDADE") - 900) < 0.01; } },
    { nome: "V1500 grava 1500 rpm", dica: "Com só V1500 ligada, VELOCIDADE deveria ser 1500,0.", fn: t => { t.chave("V1500", 1); t.espera(100); return Math.abs(t.r("VELOCIDADE") - 1500) < 0.01; } },
    { nome: "V2000 grava 2000 rpm", dica: "Com só V2000 ligada, VELOCIDADE deveria ser 2000,0.", fn: t => { t.chave("V2000", 1); t.espera(100); return Math.abs(t.r("VELOCIDADE") - 2000) < 0.01; } },
    { nome: "Duas chaves juntas não mudam a velocidade", dica: "Com V900 e V2000 ligadas, a velocidade deveria continuar a anterior.", fn: t => { t.chave("V1500", 1); t.espera(100); t.chave("V1500", 0); t.chave("V900", 1); t.chave("V2000", 1); t.espera(100); return Math.abs(t.r("VELOCIDADE") - 1500) < 0.01; } },
    { nome: "A saída analógica segue a velocidade", dica: "Para 1500 rpm, PQW256 deveria ficar perto de (1500 − 250) / 2250 × 27648 = 15360. Confira HI_LIM = 2500 e LO_LIM = 250.", fn: t => { t.chave("V1500", 1); t.espera(100); const a = Math.abs(t.n("SAIDA") - 15360) <= 2; t.chave("V1500", 0); t.chave("V900", 1); t.espera(100); return a && Math.abs(t.n("SAIDA") - 7987) <= 2; } },
  ],
});
})();
