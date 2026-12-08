/* Abertura de válvula: passos de 5% por botões, UNSCALE para a saída */
(function () {
const D = CLP.D, S = CLP.svg;
const pctDe = io => io.modo === "plc" ? io.real("AB_VALV") : Math.max(0, Math.min(27648, io.num("SAIDA"))) / 276.48;
CLP.caso({
  id: "abertura-de-valvula",
  titulo: "Abertura de válvula",
  resumo: "Controle de posicionamento de uma válvula proporcional, de 0 a 100%, usando apenas dois botões.",
  enunciado: [
    "O botão <b>INC</b> (I124.0) abre a válvula e o botão <b>DEC</b> (I124.1) fecha. Cada pressionamento muda a abertura em <b>5%</b>.",
    "O CLP guarda a abertura (0,0% a 100,0%) em <b>AB_VALV</b> (MD20, REAL). A abertura não pode passar de 100% (memória <b>MAX</b>) nem ficar abaixo de 0% (memória <b>MIN</b>).",
    "Converta AB_VALV para a saída analógica <b>SAIDA</b> (PQW256) com o bloco <b>UNSCALE</b> (FC106). O erro do bloco vai para <b>ALARME</b> (MW10).",
    "Ao ligar o CLP (passar para RUN), a válvula deve começar fechada: use <b>#OB1_SCAN_1</b>, que vale 1 no primeiro ciclo e 3 depois, guardado em <b>VAL_SCAN</b> (MW8).",
  ],
  nota: "Na bancada, a saída analógica não está ligada: a abertura mostrada vem do valor que o CLP calcula.",
  simbolos: [
    ["INC", "I 124.0", "BOOL", "Botão que abre a válvula"],
    ["DEC", "I 124.1", "BOOL", "Botão que fecha a válvula"],
    ["BIPOLAR", "M 0.0", "BOOL", "Sinal unipolar (0) / bipolar (1)"],
    ["MAX", "M 0.1", "BOOL", "Abertura chegou em 100%"],
    ["MIN", "M 0.2", "BOOL", "Abertura chegou em 0%"],
    ["P_INC", "M 1.0", "BOOL", "Borda do botão INC"],
    ["P_DEC", "M 1.1", "BOOL", "Borda do botão DEC"],
    ["VAL_SCAN", "MW 8", "INT", "Valor do primeiro scan"],
    ["ALARME", "MW 10", "WORD", "Código de erro do UNSCALE"],
    ["AB_VALV", "MD 20", "REAL", "Abertura da válvula em %"],
    ["SAIDA", "PQW 256", "INT", "Saída analógica da válvula"],
    ["UNSCALE", "FC 106", "FC 106", "Unscaling values"],
  ],
  controles: [
    { tipo: "botao", s: "INC", rot: "INC abre", end: "I124.0", cor: "verde", tecla: "a" },
    { tipo: "botao", s: "DEC", rot: "DEC fecha", end: "I124.1", cor: "vermelho", tecla: "f" },
  ],
  saidas: [],
  leituras: ["AB_VALV", "MAX", "MIN"],
  planta: {
    vb: [600, 320],
    estado: () => ({ pos: 0, fl: 0, off: 0 }),
    passo(st, io, dt) { st.pos = D.approach(st.pos, pctDe(io), dt, 250); st.fl += dt / 1000; st.off += st.pos * 1.2 * dt / 1000; },
    desenha(P) {
      S(P, "path", { d: "M20 200H230M370 200H580", "stroke-width": 40, style: "stroke:var(--steel);fill:none" });
      const flow = S(P, "path", { d: "M20 200H580", "stroke-width": 26, "stroke-dasharray": "18 14", style: "stroke:var(--water);fill:none" });
      S(P, "path", { d: "M230 160L370 240V160L230 240Z", style: "fill:var(--metal-b)" });
      S(P, "rect", { x: 292, y: 70, width: 16, height: 130, style: "fill:var(--steel-d)" });
      S(P, "rect", { x: 250, y: 30, width: 100, height: 50, rx: 8, style: "fill:var(--metal-a);stroke:var(--metal-b)", "stroke-width": 2 });
      S(P, "text", { x: 300, y: 61, "text-anchor": "middle", class: "pm", style: "fill:#fff" }, "Atuador");
      S(P, "rect", { x: 400, y: 40, width: 180, height: 18, rx: 9, style: "fill:var(--card);stroke:var(--steel-d)" });
      const bar = S(P, "rect", { x: 402, y: 42, height: 14, rx: 7, style: "fill:#3cc077" });
      const big = S(P, "text", { x: 580, y: 110, "text-anchor": "end", class: "pbig" });
      const sub = S(P, "text", { x: 580, y: 134, "text-anchor": "end", class: "pm" });
      const lmx = D.lamp(P, 60, 60, 12, "MAX", "#f05252"), lmn = D.lamp(P, 130, 60, 12, "MIN", "#ffd54a");
      return (st, io) => {
        flow.style.opacity = st.pos / 100; flow.setAttribute("stroke-width", 4 + st.pos * 0.22);
        flow.setAttribute("stroke-dashoffset", -(st.off % 32));
        bar.setAttribute("width", Math.max(0, st.pos / 100 * 176));
        big.textContent = `${st.pos.toFixed(0)} %`;
        sub.textContent = io.modo === "plc" ? `AB_VALV (MD20) = ${io.real("AB_VALV").toFixed(1)}` : `AB_VALV = ${io.real("AB_VALV").toFixed(1)} · PQW256 = ${io.num("SAIDA")}`;
        lmx.set(io.bit("MAX")); lmn.set(io.bit("MIN"));
      };
    },
    mensagem(st, io) {
      const v = io.real("AB_VALV");
      if (v > 100.01 || v < -0.01) return { cls: "bad", t: "Abertura fora da faixa", b: `AB_VALV está em ${v.toFixed(1)}%. Ela deveria ficar entre 0% e 100%.` };
      return { cls: "good", t: `Válvula ${v.toFixed(0)}% aberta`, b: "INC abre 5%, DEC fecha 5%." };
    },
  },
  testes: [
    { nome: "Começa fechada", dica: "Ao entrar em RUN, AB_VALV deveria ser 0,0 e a saída 0.", fn: t => { t.espera(100); return Math.abs(t.r("AB_VALV")) < 0.01 && t.n("SAIDA") === 0; } },
    { nome: "Cada INC abre 5%", dica: "Três pulsos em INC deveriam deixar AB_VALV em 15,0 (um passo por pulso, mesmo segurando o botão).", fn: t => { t.espera(100); t.pulso("INC", 600); t.pulso("INC"); t.pulso("INC"); return Math.abs(t.r("AB_VALV") - 15) < 0.01; } },
    { nome: "Cada DEC fecha 5%", dica: "Depois de 4 INC e 1 DEC, AB_VALV deveria ser 15,0.", fn: t => { t.espera(100); for (let i = 0; i < 4; i++) t.pulso("INC"); t.pulso("DEC"); return Math.abs(t.r("AB_VALV") - 15) < 0.01; } },
    { nome: "Não passa de 100%", dica: "Com 25 pulsos em INC, AB_VALV deveria parar em 100,0 e MAX ligar.", fn: t => { t.espera(100); for (let i = 0; i < 25; i++) t.pulso("INC", 60); t.espera(60); return Math.abs(t.r("AB_VALV") - 100) < 0.01 && t.q("MAX"); } },
    { nome: "Não fica abaixo de 0%", dica: "Com a válvula fechada, DEC não deveria levar AB_VALV abaixo de 0; MIN fica ligada.", fn: t => { t.espera(100); t.pulso("INC"); t.pulso("DEC"); t.pulso("DEC"); t.pulso("DEC"); return Math.abs(t.r("AB_VALV")) < 0.01 && t.q("MIN"); } },
    { nome: "A saída analógica segue a abertura", dica: "Com 50% de abertura, PQW256 deveria ser 13824 (metade de 27648). Confira HI_LIM = 100 e LO_LIM = 0.", fn: t => { t.espera(100); for (let i = 0; i < 10; i++) t.pulso("INC", 60); t.espera(60); return t.n("SAIDA") === 13824; } },
  ],
});
})();
