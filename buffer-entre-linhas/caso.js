/* Buffer entre linhas: contador CTUD controla a esteira de acúmulo */
(function () {
const D = CLP.D, S = CLP.svg;
// Posição na fila: a primeira peça fica junto da máquina B
const slot = i => 470 - i * 30 - 24;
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
  nota: "Na simulação, os botões “Máquina A envia peça” e “Máquina B retira peça” fazem as peças passarem pelos sensores. Com a máquina parada pelo CLP, o botão não funciona. Na bancada, S_ENTRADA e S_SAIDA são chaves da maleta.",
  planta: {
    vb: [600, 300],
    estado: () => ({ pecas: [], saindo: [], belt: 0, eIn: 0, eOut: 0, add: 0, rem: 0, aviso: "", tAviso: 0, jam: false, fa: 0, fb: 0, pi: false, po: false }),
    passo(st, io, dt) {
      const s = dt / 1000;
      st.fa = Math.max(0, st.fa - s); st.fb = Math.max(0, st.fb - s); st.tAviso = Math.max(0, st.tAviso - s);
      // As peças andam na esteira até a sua posição na fila; a que sai entra na máquina B
      let anda = false;
      st.pecas.forEach((p, i) => { const alvo = slot(i); if (p.x < alvo) { p.x = Math.min(alvo, p.x + 260 * s); anda = true; } });
      st.saindo.forEach(p => { p.x += 260 * s; anda = true; });
      st.saindo = st.saindo.filter(p => p.x < 520);
      if (anda) st.belt += 260 * s;
      // RESET: início de turno com a esteira vazia
      if (io.bit("RESET")) { st.pecas = []; st.saindo = []; st.jam = false; }
      if (io.modo === "plc") {
        // Na bancada, cada chave da maleta envia (S_ENTRADA) ou retira (S_SAIDA) uma peça
        const i = io.bit("S_ENTRADA"), o = io.bit("S_SAIDA");
        if (i && !st.pi && st.pecas.length < 12) { st.pecas.push({ x: 100 }); st.fa = 0.4; }
        if (o && !st.po && st.pecas.length) { st.saindo.push(st.pecas.shift()); st.fb = 0.4; }
        st.pi = i; st.po = o; return;
      }
      st.eIn = Math.max(0, st.eIn - s); st.eOut = Math.max(0, st.eOut - s);
      const livre = st.eIn === 0 && st.eOut === 0;
      // A máquina A só envia peça se o CLP deixar (MAQ_A); a B só retira se MAQ_B estiver ligada
      if (st.add && livre) {
        st.add--;
        if (!io.bit("MAQ_A")) { st.add = 0; st.aviso = "Máquina A parada pelo CLP"; st.tAviso = 2.5; }
        else if (st.pecas.length >= 12) { st.add = 0; st.jam = true; }
        else { st.pecas.push({ x: 100 }); st.eIn = 0.3; st.fa = 0.4; }
      } else if (st.rem && livre) {
        st.rem--;
        if (!io.bit("MAQ_B")) { st.rem = 0; st.aviso = "Máquina B parada pelo CLP"; st.tAviso = 2.5; }
        else if (st.pecas.length <= 0) { st.rem = 0; st.aviso = "A máquina B tentou retirar sem peça na esteira"; st.tAviso = 2.5; }
        else { st.saindo.push(st.pecas.shift()); st.eOut = 0.3; st.fb = 0.4; }
      }
      io.set("S_ENTRADA", st.eIn > 0.05); io.set("S_SAIDA", st.eOut > 0.05);
    },
    acoes: [
      { rot: "Máquina A envia peça", fn: st => { st.add++; } },
      { rot: "Máquina B retira peça", fn: st => { st.rem++; } },
    ],
    desenha(P) {
      const box = (x, n) => { const r = S(P, "rect", { x, y: 120, width: 90, height: 90, rx: 8, style: "fill:var(--metal-b)" }); S(P, "text", { x: x + 45, y: 172, "text-anchor": "middle", class: "pl", style: "fill:#fff" }, n); return [S(P, "circle", { cx: x + 78, cy: 132, r: 6 }), r]; };
      const [la, ra] = box(10, "Máq. A"), [lb, rb] = box(500, "Máq. B");
      const clip = S(P, "clipPath", { id: "bf-belt" }); S(clip, "rect", { x: 100, y: 190, width: 400, height: 22, rx: 11 });
      S(P, "rect", { x: 100, y: 190, width: 400, height: 22, rx: 11, style: "fill:var(--rotor)" });
      const mg = S(P, "g", { "clip-path": "url(#bf-belt)" });
      const marks = S(mg, "path", { d: [...Array(22)].map((_, i) => `M${100 + i * 20} 193v16`).join(""), "stroke-width": 2, style: "stroke:var(--fin)" });
      const se = D.sensorTag(P, 120, 246, "S_ENTRADA"), ss = D.sensorTag(P, 470, 246, "S_SAIDA", true);
      const g = S(P, "g");
      const lc = D.lamp(P, 230, 50, 15, "CHEIO", "#f05252"), lv = D.lamp(P, 370, 50, 15, "VAZIO", "#ffd54a");
      const n = S(P, "text", { x: 300, y: 290, "text-anchor": "middle", class: "pl" });
      const ta = S(P, "text", { x: 55, y: 106, "text-anchor": "middle", class: "pm" }), tb = S(P, "text", { x: 545, y: 106, "text-anchor": "middle", class: "pm" });
      return (st, io) => {
        g.innerHTML = "";
        marks.setAttribute("transform", `translate(${(st.belt % 20) - 20} 0)`);
        st.pecas.forEach((p, i) => S(g, "rect", { x: p.x, y: 164, width: 24, height: 26, rx: 4, style: `fill:${i >= 10 ? "#f05252" : "#c2703f"}` }));
        st.saindo.forEach(p => S(g, "rect", { x: p.x, y: 164, width: 24, height: 26, rx: 4, style: "fill:#c2703f" }));
        la.style.fill = io.bit("MAQ_A") ? "#7dff9e" : "var(--led-off)"; lb.style.fill = io.bit("MAQ_B") ? "#7dff9e" : "var(--led-off)";
        ra.style.fill = st.fa > 0 ? "#4b6a88" : "var(--metal-b)"; rb.style.fill = st.fb > 0 ? "#4b6a88" : "var(--metal-b)";
        ta.textContent = io.bit("MAQ_A") ? "liberada" : "parada"; tb.textContent = io.bit("MAQ_B") ? "liberada" : "parada";
        se.set(io.bit("S_ENTRADA")); ss.set(io.bit("S_SAIDA")); lc.set(io.bit("BUFFER_CHEIO")); lv.set(io.bit("BUFFER_VAZIO"));
        n.textContent = `N_PECA = ${io.num("N_PECA")} · na esteira: ${st.pecas.length}`;
      };
    },
    mensagem(st, io) {
      if (st.jam || st.pecas.length > 10) return { cls: "bad", t: "Esteira travada", b: "A máquina A continuou liberada com o buffer cheio. MAQ_A deveria desligar em 10 peças.", botao: "Limpar a esteira" };
      if (st.tAviso > 0) return { cls: "warn", t: st.aviso, b: io.bit("BUFFER_CHEIO") ? "Buffer cheio: a máquina A só volta quando a B retirar peças." : io.bit("BUFFER_VAZIO") ? "Buffer vazio: a máquina B só volta quando a A enviar peças." : "O buffer vai de 0 a 10 peças." };
      if (io.bit("BUFFER_CHEIO")) return { cls: "info", t: "Buffer cheio", b: "A máquina A está parada até a B retirar peças." };
      if (io.bit("BUFFER_VAZIO")) return { cls: "warn", t: "Buffer vazio", b: "A máquina B está parada esperando peças." };
      return { cls: "good", t: "Linhas trabalhando", b: "Envie e retire peças com os botões acima." };
    },
    botao(st) { st.pecas = []; st.saindo = []; st.jam = false; },
  },
  testes: (() => {
    const envia = (t, k) => { t.planta.add += k; t.espera(k * 450 + 300); };
    const retira = (t, k) => { t.planta.rem += k; t.espera(k * 450 + 300); };
    return [
      { nome: "Início: B parada e luz de vazio acesa", dica: "Com 0 peças, MAQ_B deveria estar desligada, BUFFER_VAZIO acesa e MAQ_A ligada.", fn: t => { t.espera(200); return t.q("BUFFER_VAZIO") && t.q("MAQ_A") && !t.q("MAQ_B"); } },
      { nome: "As peças que entram são contadas", dica: "Cada pulso em S_ENTRADA deveria somar 1 em N_PECA (MW20).", fn: t => { t.espera(100); envia(t, 3); return t.n("N_PECA") === 3 && t.planta.pecas.length === 3; } },
      { nome: "Com peças no buffer, a máquina B trabalha", dica: "Com N_PECA acima de 0, MAQ_B deveria ligar e BUFFER_VAZIO apagar.", fn: t => { t.espera(100); envia(t, 1); return t.q("MAQ_B") && !t.q("BUFFER_VAZIO"); } },
      { nome: "Com 10 peças, a máquina A para", dica: "Ao chegar em 10 peças, MAQ_A deveria desligar e BUFFER_CHEIO acender.", fn: t => { t.espera(100); envia(t, 10); return t.n("N_PECA") === 10 && !t.q("MAQ_A") && t.q("BUFFER_CHEIO"); } },
      { nome: "Buffer cheio: a 11ª peça não entra", dica: "Com MAQ_A desligada em 10 peças, a máquina A não consegue enviar outra peça.", fn: t => { t.espera(100); envia(t, 11); return t.planta.pecas.length === 10 && t.n("N_PECA") === 10 && !t.planta.jam; } },
      { nome: "A contagem acompanha as saídas", dica: "Cada pulso em S_SAIDA deveria subtrair 1 de N_PECA.", fn: t => { t.espera(100); envia(t, 5); retira(t, 2); return t.n("N_PECA") === 3 && t.planta.pecas.length === 3; } },
      { nome: "Com 0 peças, a máquina B para", dica: "Quando o buffer esvazia, MAQ_B deveria desligar e BUFFER_VAZIO acender; a máquina B não retira mais nada.", fn: t => { t.espera(100); envia(t, 2); retira(t, 3); return t.n("N_PECA") === 0 && t.planta.pecas.length === 0 && !t.q("MAQ_B") && t.q("BUFFER_VAZIO"); } },
      { nome: "RESET zera a contagem", dica: "RESET deveria zerar N_PECA (a esteira é esvaziada junto).", fn: t => { t.espera(100); envia(t, 4); const a = t.n("N_PECA") === 4; t.aperta("RESET"); t.espera(300); return a && t.n("N_PECA") === 0 && t.planta.pecas.length === 0; } },
    ];
  })(),
});
})();
