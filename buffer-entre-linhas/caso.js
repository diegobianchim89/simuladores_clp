/* Buffer entre linhas: contador CTUD controla a esteira de acúmulo */
(function () {
const D = CLP.D, S = CLP.svg;
CLP.caso({
  id: "buffer-entre-linhas",
  titulo: "Buffer entre linhas",
  resumo: "Entre a máquina A (produção) e a máquina B (consumo) existe uma esteira de acúmulo com capacidade para 10 peças.",
  enunciado: [
    "Um sensor na entrada do buffer (<b>S_ENTRADA</b>) conta as peças que chegam da máquina A; outro na saída (<b>S_SAIDA</b>) conta as que seguem para a máquina B.",
    "Se o buffer encher (<b>10 peças</b>), a máquina A (<b>MAQ_A</b>) para, para não travar a esteira, e a luz <b>BUFFER_CHEIO</b> acende.",
    "Se o buffer esvaziar (<b>0 peças</b>), a máquina B (<b>MAQ_B</b>) para, pois não há peça para processar, e a luz <b>BUFFER_VAZIO</b> acende.",
    "O botão <b>RESET</b>, usado no início do turno com o buffer fisicamente vazio, zera a contagem. Guarde o número de peças em <b>N_PECA</b> (MW20).",
    "Use um contador IEC crescente/decrescente (<b>CTUD</b>, SFB2) com o bloco de dados DB1.",
  ],
  simbolos: [
    ["S_ENTRADA", "I 124.0", "BOOL", "Sensor de entrada do produto"],
    ["S_SAIDA", "I 124.1", "BOOL", "Sensor de saída do produto"],
    ["RESET", "I 124.2", "BOOL", "Reinício de processo"],
    ["MAQ_A", "Q 124.0", "BOOL", "Alimentadora - máquina A"],
    ["MAQ_B", "Q 124.1", "BOOL", "Extratora - máquina B"],
    ["BUFFER_CHEIO", "Q 124.2", "BOOL", "Esteira de transferência cheia"],
    ["BUFFER_VAZIO", "Q 124.3", "BOOL", "Esteira de transferência vazia"],
    ["N_PECA", "MW 20", "INT", "Número de peças na esteira"],
    ["CTUD", "SFB 2", "SFB 2", "Count Up / Down"],
  ],
  controles: [
    { tipo: "botao", s: "RESET", rot: "RESET", end: "I124.2", cor: "amarelo", tecla: "r" },
    { tipo: "sensor", s: "S_ENTRADA", rot: "S_ENTRADA", end: "I124.0" },
    { tipo: "sensor", s: "S_SAIDA", rot: "S_SAIDA", end: "I124.1" },
  ],
  saidas: [{ s: "MAQ_A", disp: "contator", tag: "A", rot: "Máquina A" }, { s: "MAQ_B", disp: "contator", tag: "B", rot: "Máquina B" }, { s: "BUFFER_CHEIO", disp: "lampada", rot: "Buffer cheio" }, { s: "BUFFER_VAZIO", disp: "lampada", rot: "Buffer vazio" }],
  leituras: ["N_PECA"],
  planta: {
    vb: [600, 300],
    estado: () => ({ pecas: [], ta: 0, tb: 0, semMP: false, bRapida: false, jam: false, eIn: 0, eOut: 0, add: 0, rem: 0, aviso: "", tAviso: 0 }),
    passo(st, io, dt) {
      const s = dt / 1000;
      if (io.modo === "plc") return;
      st.ta += s; st.tb += s;
      const A = io.bit("MAQ_A") && !st.semMP, B = io.bit("MAQ_B");
      if (A && st.ta > 1.0) { st.ta = 0; if (st.pecas.length < 13) { st.pecas.push(0); st.eIn = 0.3; } else st.jam = true; }
      if (B && st.pecas.length && st.tb > (st.bRapida ? 0.6 : 1.6)) { st.tb = 0; st.pecas.shift(); st.eOut = 0.3; }
      if (!B) st.tb = Math.min(st.tb, 1.6);
      st.eIn = Math.max(0, st.eIn - s); st.eOut = Math.max(0, st.eOut - s);
      // Peças colocadas ou retiradas à mão: passam pelos mesmos sensores, uma de cada vez
      if (st.add && st.eIn === 0) { st.add--; if (st.pecas.length < 10) { st.pecas.push(0); st.eIn = 0.3; } else { st.add = 0; st.aviso = "Buffer cheio: não cabe mais peça"; st.tAviso = 2.5; } }
      if (st.rem && st.eOut === 0) { st.rem--; if (st.pecas.length > 0) { st.pecas.shift(); st.eOut = 0.3; } else { st.rem = 0; st.aviso = "Buffer vazio: não há peça para retirar"; st.tAviso = 2.5; } }
      st.tAviso = Math.max(0, st.tAviso - s);
      io.set("S_ENTRADA", st.eIn > 0); io.set("S_SAIDA", st.eOut > 0);
    },
    acoes: [
      { rot: "Adicionar peça", fn: st => { st.add++; } },
      { rot: "Remover peça", fn: st => { st.rem++; } },
      { rot: "Faltar matéria-prima em A", fn: st => { st.semMP = !st.semMP; } },
      { rot: "Máquina B rápida / lenta", fn: st => { st.bRapida = !st.bRapida; } },
    ],
    desenha(P) {
      const box = (x, n) => { S(P, "rect", { x, y: 120, width: 90, height: 90, rx: 8, style: "fill:var(--metal-b)" }); S(P, "text", { x: x + 45, y: 172, "text-anchor": "middle", class: "pl", style: "fill:#fff" }, n); return S(P, "circle", { cx: x + 78, cy: 132, r: 6 }); };
      const la = box(10, "Máq. A"), lb = box(500, "Máq. B");
      S(P, "rect", { x: 100, y: 190, width: 400, height: 22, rx: 11, style: "fill:var(--rotor)" });
      const se = D.sensorTag(P, 120, 246, "S_ENTRADA"), ss = D.sensorTag(P, 470, 246, "S_SAIDA", true);
      const g = S(P, "g");
      const lc = D.lamp(P, 230, 50, 15, "CHEIO", "#f05252"), lv = D.lamp(P, 370, 50, 15, "VAZIO", "#ffd54a");
      const n = S(P, "text", { x: 300, y: 290, "text-anchor": "middle", class: "pl" });
      const msg = S(P, "text", { x: 10, y: 110, class: "pm" }), msg2 = S(P, "text", { x: 590, y: 110, "text-anchor": "end", class: "pm" });
      return (st, io) => {
        g.innerHTML = "";
        st.pecas.forEach((_, i) => S(g, "rect", { x: 470 - i * 30 - 24, y: 164, width: 24, height: 26, rx: 4, style: `fill:${i >= 10 ? "#f05252" : "#c2703f"}` }));
        la.style.fill = io.bit("MAQ_A") ? "#7dff9e" : "var(--led-off)"; lb.style.fill = io.bit("MAQ_B") ? "#7dff9e" : "var(--led-off)";
        se.set(io.bit("S_ENTRADA")); ss.set(io.bit("S_SAIDA")); lc.set(io.bit("BUFFER_CHEIO")); lv.set(io.bit("BUFFER_VAZIO"));
        n.textContent = `N_PECA = ${io.num("N_PECA")}` + (io.modo === "plc" ? "" : ` · na esteira: ${st.pecas.length}`);
        msg.textContent = st.semMP ? "A sem matéria-prima" : ""; msg2.textContent = st.bRapida ? "B rápida" : "B lenta";
      };
    },
    mensagem(st, io) {
      if (st.jam || st.pecas.length > 10) return { cls: "bad", t: "Esteira travada", b: "A máquina A continuou mandando peças com o buffer cheio.", botao: "Limpar a esteira" };
      if (st.tAviso > 0) return { cls: "warn", t: st.aviso, b: "O buffer vai de 0 a 10 peças." };
      if (io.bit("BUFFER_CHEIO")) return { cls: "info", t: "Buffer cheio", b: "A máquina A está parada até a B retirar peças." };
      if (io.bit("BUFFER_VAZIO")) return { cls: "warn", t: "Buffer vazio", b: "A máquina B está parada esperando peças." };
      return { cls: "good", t: "Linhas trabalhando", b: "Use os botões acima para mudar o ritmo das máquinas." };
    },
    botao(st) { st.pecas = []; st.jam = false; },
  },
  testes: [
    { nome: "Início: B parada e luz de vazio acesa", dica: "Com 0 peças, MAQ_B deveria estar desligada, BUFFER_VAZIO acesa e MAQ_A ligada.", fn: t => { t.espera(200); return t.q("BUFFER_VAZIO") && t.q("MAQ_A") && !t.q("MAQ_B"); } },
    { nome: "As peças que entram são contadas", dica: "Cada pulso em S_ENTRADA deveria somar 1 em N_PECA (MW20).", fn: t => { t.planta.bRapida = false; t.espera(3600); return t.n("N_PECA") === t.planta.pecas.length && t.n("N_PECA") > 0; } },
    { nome: "Com peças no buffer, a máquina B trabalha", dica: "Com N_PECA acima de 0, MAQ_B deveria ligar.", fn: t => { t.espera(2500); return t.q("MAQ_B") && !t.q("BUFFER_VAZIO"); } },
    { nome: "Com 10 peças, a máquina A para", dica: "Ao chegar em 10 peças, MAQ_A deveria desligar e BUFFER_CHEIO acender.", fn: t => { t.espera(30000); return t.n("N_PECA") === 10 && !t.q("MAQ_A") && t.q("BUFFER_CHEIO"); } },
    { nome: "A contagem acompanha as saídas", dica: "Cada pulso em S_SAIDA deveria subtrair 1 de N_PECA.", fn: t => { t.espera(8000); t.planta.semMP = true; t.planta.bRapida = true; t.espera(2000); return t.n("N_PECA") === t.planta.pecas.length; } },
    { nome: "Com 0 peças, a máquina B para", dica: "Quando o buffer esvazia, MAQ_B deveria desligar e BUFFER_VAZIO acender.", fn: t => { t.espera(8000); t.planta.semMP = true; t.planta.bRapida = true; t.espera(12000); return t.n("N_PECA") === 0 && !t.q("MAQ_B") && t.q("BUFFER_VAZIO"); } },
    { nome: "RESET zera a contagem", dica: "RESET deveria zerar N_PECA.", fn: t => { t.espera(5000); const a = t.n("N_PECA") > 0; t.planta.semMP = true; t.aperta("RESET"); t.espera(300); return a && t.n("N_PECA") === 0; } },
  ],
});
})();
