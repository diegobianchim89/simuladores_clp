/* Sistema de exaustão com função (FC) de acionamento */
(function () {
const D = CLP.D, S = CLP.svg;
CLP.caso({
  id: "sistema-de-exaustao",
  titulo: "Sistema de exaustão",
  resumo: "Dois exaustores parciais ficam na fonte do fumo de solda e um terceiro limpa a linha.",
  enunciado: [
    "Cada exaustor tem um botão liga e um desliga (todos <b>NA</b>). Depois de ligado, o exaustor continua ligado até o desliga.",
    "O <b>exaustor da linha</b> (EXAUSTORM) só pode ser ligado quando os exaustores 1 e 2 estão ligados.",
    "Se o exaustor 1 ou o 2 for desligado, o da linha também desliga.",
    "Escreva a lógica de acionamento <b>uma única vez</b>, numa função (FC1 “AC_EXAUSTOR”) com parâmetros, e chame essa FC para os três exaustores.",
  ],
  nota: "Na aba “+ FC”, crie a FC1 e defina a interface (entradas e saída BOOL). Dentro dela, use os parâmetros com #. No OB1, use o bloco “CALL FC1”.",
  simbolos: [
    ["AC_EXAUSTOR", "FC 1", "FC 1", "Função de acionamento dos exaustores"],
    ["LIGA1", "I 124.0", "BOOL", "Liga exaustor 1"],
    ["DESL1", "I 124.1", "BOOL", "Desliga exaustor 1"],
    ["LIGA2", "I 124.2", "BOOL", "Liga exaustor 2"],
    ["DESL2", "I 124.3", "BOOL", "Desliga exaustor 2"],
    ["LIGAM", "I 124.4", "BOOL", "Liga exaustor da linha"],
    ["DESLM", "I 124.5", "BOOL", "Desliga exaustor da linha"],
    ["EXAUSTOR1", "Q 124.0", "BOOL", "Exaustor 1"],
    ["EXAUSTOR2", "Q 124.1", "BOOL", "Exaustor 2"],
    ["EXAUSTORM", "Q 124.2", "BOOL", "Exaustor de linha"],
  ],
  painelLinhas: 2,
  controles: [
    { tipo: "botao", s: "LIGA1", rot: "LIGA1", end: "I124.0", cor: "verde", tecla: "1" },
    { tipo: "botao", s: "DESL1", rot: "DESL1", end: "I124.1", cor: "vermelho", tecla: "q" },
    { tipo: "botao", s: "LIGA2", rot: "LIGA2", end: "I124.2", cor: "verde", tecla: "2" },
    { tipo: "botao", s: "DESL2", rot: "DESL2", end: "I124.3", cor: "vermelho", tecla: "w" },
    { tipo: "botao", s: "LIGAM", rot: "LIGAM", end: "I124.4", cor: "azul", tecla: "3" },
    { tipo: "botao", s: "DESLM", rot: "DESLM", end: "I124.5", cor: "vermelho", tecla: "e" },
  ],
  saidas: [{ s: "EXAUSTOR1", disp: "contator", tag: "K1", rot: "Exaustor 1" }, { s: "EXAUSTOR2", disp: "contator", tag: "K2", rot: "Exaustor 2" }, { s: "EXAUSTORM", disp: "contator", tag: "K3", rot: "Exaustor da linha" }],
  planta: {
    vb: [600, 320],
    estado: () => ({ v: [0, 0, 0], a: [0, 0, 0], off: [0, 0, 0, 0] }),
    passo(st, io, dt) {
      const s = dt / 1000;
      ["EXAUSTOR1", "EXAUSTOR2", "EXAUSTORM"].forEach((k, i) => { st.v[i] += ((io.bit(k) ? 1 : 0) - st.v[i]) * Math.min(1, s / (io.bit(k) ? .6 : 1.5)); st.a[i] = (st.a[i] + st.v[i] * 720 * s) % 360; });
      // Cada trecho anda sempre no mesmo sentido; o ramo final soma o ar dos exaustores ligados
      st.off[0] += st.v[0] * 60 * s; st.off[1] += st.v[1] * 60 * s;
      st.off[2] += (st.v[0] + st.v[1] + st.v[2]) * 40 * s;
    },
    desenha(P) {
      const duct = (d) => { S(P, "path", { d, fill: "none", "stroke-width": 26, "stroke-linejoin": "round", style: "stroke:var(--steel)" }); return S(P, "path", { d, fill: "none", "stroke-width": 4, "stroke-dasharray": "10 14", "stroke-linecap": "round", style: "stroke:var(--water)" }); };
      const f1 = duct("M40 70H330V160"), f2 = duct("M40 250H330V160"), fm = duct("M330 160H560V40");
      S(P, "text", { x: 20, y: 40, class: "pm" }, "Fonte 1"); S(P, "text", { x: 20, y: 296, class: "pm" }, "Fonte 2");
      S(P, "text", { x: 580, y: 24, "text-anchor": "end", class: "pm" }, "Saída para a atmosfera");
      const fans = [[150, 70, "Exaustor 1"], [150, 250, "Exaustor 2"], [450, 160, "Exaustor da linha"]].map(([x, y, n], i) => { const f = D.fan(P, x, y, i === 2 ? 52 : 40); S(P, "text", { x, y: y + (i === 2 ? 78 : 62), "text-anchor": "middle", class: "pl" }, n); return f; });
      const st0 = S(P, "text", { x: 20, y: 160, class: "pm" });
      return (st, io) => {
        fans.forEach((f, i) => f.set(st.a[i]));
        [[f1, 0], [f2, 1]].forEach(([p, i]) => { p.style.opacity = Math.min(1, st.v[i] * 1.5); p.setAttribute("stroke-dashoffset", -st.off[i]); });
        const tot = st.v[0] + st.v[1] + st.v[2];
        fm.style.opacity = Math.min(1, tot * 1.5); fm.setAttribute("stroke-dashoffset", -st.off[2]);
        fm.setAttribute("stroke-width", 3 + tot * 1.6); fm.setAttribute("stroke-dasharray", `${8 + tot * 4} 14`);
        const n = ["EXAUSTOR1", "EXAUSTOR2", "EXAUSTORM"].filter(k => io.bit(k)).length;
        st0.textContent = `${n} de 3 ligados`;
      };
    },
    mensagem(st, io) {
      const e1 = io.bit("EXAUSTOR1"), e2 = io.bit("EXAUSTOR2"), m = io.bit("EXAUSTORM");
      if (m && !(e1 && e2)) return { cls: "warn", t: "Exaustor da linha sem os parciais", b: "O exaustor da linha só pode trabalhar com os exaustores 1 e 2 ligados." };
      if (m) return { cls: "good", t: "Sistema completo ligado", b: "Os dois exaustores parciais e o da linha estão trabalhando." };
      if (e1 && e2) return { cls: "info", t: "Exaustores parciais ligados", b: "Agora o exaustor da linha pode ser ligado." };
      return { cls: "", t: "Exaustão", b: "Ligue os exaustores 1 e 2 para liberar o exaustor da linha." };
    },
  },
  testes: [
    { nome: "Repouso: tudo desligado", dica: "Sem comando, nenhum exaustor deveria ligar.", fn: t => { t.espera(300); return !t.q("EXAUSTOR1") && !t.q("EXAUSTOR2") && !t.q("EXAUSTORM"); } },
    { nome: "LIGA1 liga o exaustor 1 e mantém", dica: "LIGA1 deveria ligar EXAUSTOR1 e mantê-lo ligado ao soltar o botão.", fn: t => { t.pulso("LIGA1"); t.espera(300); return t.q("EXAUSTOR1"); } },
    { nome: "DESL1 desliga o exaustor 1", dica: "DESL1 deveria desligar EXAUSTOR1.", fn: t => { t.pulso("LIGA1"); const on = t.q("EXAUSTOR1"); t.pulso("DESL1"); return on && !t.q("EXAUSTOR1"); } },
    { nome: "LIGA2 e DESL2 comandam o exaustor 2", dica: "LIGA2 deveria ligar e manter EXAUSTOR2; DESL2 deveria desligá-lo.", fn: t => { t.pulso("LIGA2"); const on = t.q("EXAUSTOR2"); t.pulso("DESL2"); return on && !t.q("EXAUSTOR2"); } },
    { nome: "O da linha só liga com 1 e 2 ligados", dica: "Com só um exaustor parcial ligado, LIGAM não pode ligar EXAUSTORM. Com os dois, pode.", fn: t => { t.pulso("LIGA1"); t.pulso("LIGAM"); const blk = !t.q("EXAUSTORM"); t.pulso("LIGA2"); t.pulso("LIGAM"); return blk && t.q("EXAUSTORM"); } },
    { nome: "DESLM desliga só o da linha", dica: "DESLM deveria desligar EXAUSTORM e manter os exaustores 1 e 2 ligados.", fn: t => { t.pulso("LIGA1"); t.pulso("LIGA2"); t.pulso("LIGAM"); const on = t.q("EXAUSTORM"); t.pulso("DESLM"); return on && !t.q("EXAUSTORM") && t.q("EXAUSTOR1") && t.q("EXAUSTOR2"); } },
    { nome: "Desligar um parcial desliga o da linha", dica: "Se o exaustor 1 ou o 2 for desligado, o da linha também deveria desligar.", fn: t => { t.pulso("LIGA1"); t.pulso("LIGA2"); t.pulso("LIGAM"); const on = t.q("EXAUSTORM"); t.pulso("DESL2"); t.espera(300); return on && !t.q("EXAUSTORM"); } },
    { nome: "A lógica está numa FC chamada para os três", dica: "Crie uma FC com a lógica de acionamento e chame-a três vezes no OB1 (uma para cada exaustor).", fn: t => {
      const ob = t.prog.blocos.find(b => b.nome === "OB1"); let calls = 0;
      for (const n of ob.nets) for (const row of n.cells) for (const e of row) if (e && e.t === "box" && e.b === "CALL") calls++;
      return CLP.fcsChamadas(t.prog).length >= 1 && calls >= 3;
    } },
  ],
});
})();
