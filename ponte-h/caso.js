/* Ponte H: motor CC nos dois sentidos com pausa de segurança */
(function () {
const D = CLP.D, S = CLP.svg;
const both = io => io.bit("S1_S4") && io.bit("S2_S3");
CLP.caso({
  id: "ponte-h",
  titulo: "Ponte H",
  resumo: "Uma ponte H aciona um motor CC nos dois sentidos com só dois sinais do CLP.",
  enunciado: [
    "Ligando as chaves <b>S1 e S4</b> juntas (saída <b>S1_S4</b>), o motor gira no sentido horário; com <b>S2 e S3</b> (saída <b>S2_S3</b>), no anti-horário.",
    "<b>B1</b> liga o sentido horário e <b>B2</b> o anti-horário. O motor continua girando depois que o botão é solto.",
    "As duas diagonais nunca podem ligar juntas: isso põe a fonte em curto.",
    "Com o motor girando, o botão do outro sentido não tem efeito.",
    "<b>B0</b> (NF) corta a alimentação. Depois disso, o CLP precisa esperar <b>10 segundos</b> antes de aceitar uma nova partida, em qualquer sentido.",
    "<b>B3</b> é a emergência com trava: acionada (1), desliga tudo e impede a partida.",
  ],
  simbolos: [
    ["B0", "I 125.0", "BOOL", "Desliga (NF)"],
    ["B1", "I 124.0", "BOOL", "Liga horário"],
    ["B2", "I 124.1", "BOOL", "Liga anti-horário"],
    ["B3", "I 124.2", "BOOL", "Emergência"],
    ["S1_S4", "Q 124.0", "BOOL", "Sentido horário"],
    ["S2_S3", "Q 124.1", "BOOL", "Sentido anti-horário"],
    ["PULSOSEG", "M 0.0", "BOOL", "Pulso de segurança de acionamento"],
  ],
  controles: [
    { tipo: "botao", s: "B1", rot: "B1 Horário", end: "I124.0", cor: "azul", tecla: "h" },
    { tipo: "botao", s: "B2", rot: "B2 Anti-horário", end: "I124.1", cor: "laranja", tecla: "a" },
    { tipo: "botao", s: "B0", rot: "B0 Desliga", end: "I125.0", cor: "vermelho", nf: true, tecla: "d" },
    { tipo: "chave", s: "B3", rot: "B3 Emergência", end: "I124.2", estados: ["Liberada", "Acionada"], vermelha: true, tecla: "e" },
  ],
  saidas: [{ s: "S1_S4", disp: "contator", tag: "S1·S4", rot: "Drivers S1 e S4" }, { s: "S2_S3", disp: "contator", tag: "S2·S3", rot: "Drivers S2 e S3" }],
  seguranca: io => both(io) ? "As duas diagonais da ponte ligaram juntas: a fonte entra em curto. Uma saída precisa bloquear a outra." : null,
  leituras: ["PULSOSEG"],
  planta: {
    vb: [600, 400],
    estado: () => ({ speed: 0, ang: 0, fuse: false, tOff: 99, blink: 0, tSeg: 0, prevSeg: false }),
    passo(st, io, dt) {
      const s = dt / 1000; st.blink += s;
      const seg = io.bit("PULSOSEG");
      if (seg && !st.prevSeg) st.tSeg = 0;
      if (seg) st.tSeg += s;
      st.prevSeg = seg;
      if (both(io)) st.fuse = true;
      const a = io.bit("S1_S4"), b = io.bit("S2_S3");
      const target = st.fuse ? 0 : a && !b ? 1 : b && !a ? -1 : 0;
      st.speed += (target - st.speed) * Math.min(1, s / (target ? 0.5 : 1.2)); if (!target && Math.abs(st.speed) < .003) st.speed = 0;
      st.ang = (st.ang + st.speed * 360 * s) % 360;
    },
    desenha(P) {
      // Fonte e trilhos
      const top = 50, bot = 330, xl = 150, xr = 410, mid = (top + bot) / 2;
      const rail = (x1, y1, x2, y2, c) => S(P, "line", { x1, y1, x2, y2, "stroke-width": 4, style: `stroke:${c}` });
      rail(70, top, 520, top, "var(--bad)"); rail(70, bot, 520, bot, "var(--ink)");
      S(P, "text", { x: 70, y: top - 12, class: "pl", style: "fill:var(--bad)" }, "+Vin"); S(P, "text", { x: 70, y: bot + 26, class: "pl" }, "GND");
      rail(520, top, 520, bot, "var(--steel-d)");
      S(P, "circle", { cx: 520, cy: mid, r: 26, style: "fill:var(--card);stroke:var(--ink)", "stroke-width": 2.5 });
      S(P, "text", { x: 520, y: mid - 2, "text-anchor": "middle", class: "pl", style: "fill:var(--bad)" }, "+"); S(P, "text", { x: 520, y: mid + 16, "text-anchor": "middle", class: "pl" }, "−");
      const legs = [];
      const sw = (x, y1, y2, name, key) => {
        const seg1 = S(P, "line", { x1: x, y1, x2: x, y2: y1 + 30, "stroke-width": 4 });
        const blade = S(P, "line", { x1: x, y1: y2 - 30, "stroke-width": 4, "stroke-linecap": "round" });
        const seg2 = S(P, "line", { x1: x, y1: y2 - 30, x2: x, y2, "stroke-width": 4 });
        S(P, "circle", { cx: x, cy: y1 + 30, r: 4, style: "fill:var(--ink)" }); S(P, "circle", { cx: x, cy: y2 - 30, r: 4, style: "fill:var(--ink)" });
        S(P, "text", { x: x + (x < 300 ? -18 : 18), y: (y1 + y2) / 2 + 6, "text-anchor": x < 300 ? "end" : "start", class: "pl", style: "font-size:20px;font-weight:700" }, name);
        legs.push((io, flow, col) => { const on = io.bit(key); blade.setAttribute("x2", on ? x : x + 20); blade.setAttribute("y2", on ? y1 + 30 : y1 + 40); [seg1, blade, seg2].forEach(l => l.style.stroke = on && flow ? col : "var(--steel-d)"); });
      };
      sw(xl, top, mid - 10, "S1", "S1_S4"); sw(xr, top, mid - 10, "S3", "S2_S3");
      sw(xl, mid + 10, bot, "S2", "S2_S3"); sw(xr, mid + 10, bot, "S4", "S1_S4");
      const mwL = S(P, "line", { x1: xl, y1: mid - 10, x2: xl, y2: mid + 10, "stroke-width": 4 }), mwR = S(P, "line", { x1: xr, y1: mid - 10, x2: xr, y2: mid + 10, "stroke-width": 4 });
      const wL = S(P, "line", { x1: xl, y1: mid, x2: 230, y2: mid, "stroke-width": 4 }), wR = S(P, "line", { x1: 330, y1: mid, x2: xr, y2: mid, "stroke-width": 4 });
      const mot = D.motor(P, 280, mid, 46, "M");
      const arrow = S(P, "path", { fill: "none", "stroke-width": 5, "stroke-linecap": "round" }), head = S(P, "path", {});
      const lbl = S(P, "text", { x: 280, y: 385, "text-anchor": "middle", class: "pl" });
      const segG = S(P, "g");
      S(segG, "rect", { x: 404, y: 350, width: 192, height: 44, rx: 8, style: "fill:var(--warn-bg)" });
      const segT = S(segG, "text", { x: 500, y: 368, "text-anchor": "middle", style: "fill:var(--warn-fg);font:700 13px var(--font-body)" });
      S(segG, "rect", { x: 416, y: 377, width: 168, height: 8, rx: 4, style: "fill:rgba(0,0,0,.12)" });
      const segBar = S(segG, "rect", { x: 416, y: 377, height: 8, rx: 4, style: "fill:var(--warn-fg)" });
      return (st, io) => {
        const flow = !st.fuse, a = io.bit("S1_S4") && flow, b = io.bit("S2_S3") && flow;
        legs.forEach(f => f(io, flow, a ? "var(--coil)" : "var(--noflow)"));
        const c = st.fuse ? (Math.floor(st.blink * 4) % 2 ? "var(--bad)" : "var(--dead)") : a ? "var(--coil)" : b ? "var(--noflow)" : "var(--steel-d)";
        [mwL, mwR, wL, wR].forEach(l => l.style.stroke = c);
        mot.set(st.ang);
        const R = 70, cw = st.speed > 0, mv = Math.abs(st.speed) > .05;
        arrow.style.display = head.style.display = mv ? "" : "none";
        if (mv) {
          const a0 = cw ? 220 : 320, a1 = cw ? 320 : 220, p = d => [280 + R * Math.cos(d * Math.PI / 180), mid + R * Math.sin(d * Math.PI / 180)];
          const [s0, e0] = [p(a0), p(a1)], col = cw ? "var(--ok)" : "var(--noflow)";
          arrow.setAttribute("d", `M${s0[0]} ${s0[1]}A${R} ${R} 0 0 ${cw ? 1 : 0} ${e0[0]} ${e0[1]}`); arrow.style.stroke = col;
          const tg = (a1 + (cw ? 90 : -90)) * Math.PI / 180, nx = Math.cos(tg), ny = Math.sin(tg);
          head.setAttribute("d", `M${e0[0] + nx * 12} ${e0[1] + ny * 12}L${e0[0] - ny * 8} ${e0[1] + nx * 8}L${e0[0] + ny * 8} ${e0[1] - nx * 8}Z`); head.style.fill = col;
        }
        lbl.textContent = st.fuse ? "CURTO NA PONTE: fusível queimado" : !mv ? "Motor parado" : cw ? "Sentido horário (S1 e S4)" : "Sentido anti-horário (S2 e S3)";
        lbl.style.fill = st.fuse ? "var(--bad)" : "var(--ink)";
        const on = io.bit("PULSOSEG"), rest = Math.max(0, 10 - st.tSeg);
        segG.style.display = on ? "" : "none";
        segT.textContent = `Tempo de segurança: ${rest.toFixed(1).replace(".", ",")} s`;
        segBar.setAttribute("width", 168 * rest / 10);
      };
    },
    mensagem(st, io) {
      if (st.fuse) return { cls: "bad", t: "Curto-circuito na ponte", b: "As duas diagonais conduziram juntas. Corrija o intertravamento e troque o fusível.", botao: "Trocar fusível" };
      if (io.bit("B3")) return { cls: "warn", t: "Emergência acionada", b: "Nada pode ligar com a emergência acionada." };
      if (io.bit("PULSOSEG") && !io.bit("S1_S4") && !io.bit("S2_S3")) return { cls: "warn", t: `Tempo de segurança: ${Math.max(0, 10 - st.tSeg).toFixed(1).replace(".", ",")} s`, b: "O motor precisa parar antes de uma nova partida. B1 e B2 ficam bloqueados até o tempo acabar." };
      if (io.bit("S1_S4")) return { cls: "good", t: "Sentido horário", b: "S1 e S4 conduzem: a corrente passa pelo motor da esquerda para a direita." };
      if (io.bit("S2_S3")) return { cls: "info", t: "Sentido anti-horário", b: "S2 e S3 conduzem: a corrente atravessa o motor no sentido oposto." };
      return { cls: "", t: "Motor parado", b: "Use B1 ou B2. Depois de desligar em B0, espere 10 s para uma nova partida." };
    },
    botao(st, io) { if (!both(io)) st.fuse = false; },
  },
  testes: [
    { nome: "Repouso: motor parado", dica: "Sem comando, S1_S4 e S2_S3 deveriam estar desligadas.", fn: t => { t.espera(300); return !t.q("S1_S4") && !t.q("S2_S3"); } },
    { nome: "B1 liga o sentido horário e mantém", dica: "B1 deveria ligar S1_S4, e a saída deveria continuar ligada ao soltar o botão. Lembre que B0 fica em 1 em repouso.", fn: t => { t.pulso("B1"); t.espera(300); return t.q("S1_S4") && !t.q("S2_S3"); } },
    { nome: "B2 liga o sentido anti-horário e mantém", dica: "B2 deveria ligar S2_S3 e mantê-la ligada.", fn: t => { t.pulso("B2"); t.espera(300); return t.q("S2_S3") && !t.q("S1_S4"); } },
    { nome: "Girando, o botão do outro sentido não tem efeito", dica: "Com o motor num sentido, o botão do outro sentido não pode ligar a outra diagonal nem desligar a atual.", fn: t => { t.pulso("B1"); t.pulso("B2"); const a = t.q("S1_S4") && !t.q("S2_S3"); t.pulso("B0"); t.espera(11000); t.pulso("B2"); t.pulso("B1"); return a && t.q("S2_S3") && !t.q("S1_S4"); } },
    { nome: "B0 desliga o motor", dica: "B0 deveria desligar a saída ligada, e ela não pode voltar sozinha.", fn: t => { t.pulso("B1"); const on = t.q("S1_S4"); t.pulso("B0"); t.espera(500); return on && !t.q("S1_S4"); } },
    { nome: "Espera de 10 s depois de desligar", dica: "Depois de B0, uma nova partida só pode acontecer passados 10 s. Antes disso, B1 e B2 não podem ligar nada.", fn: t => { t.pulso("B1"); t.pulso("B0"); t.espera(3000); t.pulso("B2"); const blk = !t.q("S2_S3"); t.espera(8000); t.pulso("B2"); return blk && t.q("S2_S3"); } },
    { nome: "Emergência desliga e impede a partida", dica: "Com B3 acionado, tudo desliga e nenhum sentido pode ligar.", fn: t => { t.pulso("B1"); const on = t.q("S1_S4"); t.chave("B3", true); t.espera(300); const off = !t.q("S1_S4"); t.pulso("B2"); return on && off && !t.q("S2_S3"); } },
  ],
});
})();
