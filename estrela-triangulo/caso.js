/* Partida estrela-triângulo */
(function () {
const D = CLP.D, S = CLP.svg;
CLP.caso({
  id: "estrela-triangulo",
  titulo: "Partida estrela-triângulo",
  resumo: "Partida com tensão reduzida: o motor parte em estrela e, depois de um tempo, passa para triângulo.",
  enunciado: [
    "<b>S1</b> dá a partida: liga o contator principal <b>K1</b> junto com o contator estrela <b>K3</b>.",
    "Depois de <b>5 segundos</b> em estrela, <b>K3</b> desliga e o contator triângulo <b>K2</b> liga.",
    "<b>K2</b> e <b>K3</b> nunca podem ligar juntos: isso é curto-circuito.",
    "O motor continua ligado depois que S1 é solto. <b>S0</b> (NF) desliga tudo.",
    "<b>S2</b> é o botão de emergência com trava: acionado, a entrada vai a 1 e tudo desliga. Use a memória <b>EMERG</b> com o sinal invertido de S2.",
    "O relé térmico <b>F1</b> tem contato <b>NF</b> (normal = 1). Desarmado, o motor para.",
  ],
  simbolos: [
    ["S1", "I 124.0", "BOOL", "Botão liga"],
    ["S2", "I 124.1", "BOOL", "Botão emergência"],
    ["F1", "I 124.2", "BOOL", "Contato NF relé térmico"],
    ["S0", "I 125.0", "BOOL", "Botão desliga (NF)"],
    ["EMERG", "M 0.0", "BOOL", "Sinal emergência"],
    ["K1", "Q 124.0", "BOOL", "Contator principal"],
    ["K2", "Q 124.1", "BOOL", "Contator triângulo"],
    ["K3", "Q 124.2", "BOOL", "Contator estrela"],
  ],
  controles: [
    { tipo: "botao", s: "S1", rot: "S1 LIGA", end: "I124.0", cor: "verde", tecla: "l" },
    { tipo: "botao", s: "S0", rot: "S0 DESL", end: "I125.0", cor: "vermelho", nf: true, tecla: "d" },
    { tipo: "chave", s: "S2", rot: "S2 Emergência", end: "I124.1", estados: ["Liberada", "Acionada"], vermelha: true, tecla: "e" },
    { tipo: "chave", s: "F1", rot: "Relé térmico", end: "I124.2", nf: true, estados: ["Normal", "Desarmado"], vermelha: true, tag: "F1" },
  ],
  saidas: [{ s: "K1", disp: "contator", tag: "K1", rot: "Principal" }, { s: "K2", disp: "contator", tag: "K2", rot: "Triângulo" }, { s: "K3", disp: "contator", tag: "K3", rot: "Estrela" }],
  seguranca: io => io.bit("K2") && io.bit("K3") ? "K2 (triângulo) e K3 (estrela) ligaram juntos: curto-circuito. Um precisa bloquear o outro." : null,
  planta: {
    vb: [640, 400],
    estado: () => ({ speed: 0, ang: 0, cur: 0, tStar: 0, tripped: false, blink: 0, mode: "" }),
    passo(st, io, dt) {
      const s = dt / 1000; st.blink += s;
      const k1 = io.bit("K1"), k2 = io.bit("K2"), k3 = io.bit("K3");
      if (k2 && k3) st.tripped = true;
      st.mode = st.tripped || !k1 ? "" : k3 ? "Y" : k2 ? "D" : "";
      const target = st.mode === "Y" ? 0.86 : st.mode === "D" ? 1 : 0, tau = st.mode === "Y" ? 1.4 : st.mode === "D" ? 0.6 : 1.8;
      st.speed += (target - st.speed) * Math.min(1, s / tau); if (!target && st.speed < .003) st.speed = 0;
      st.ang = (st.ang + st.speed * 420 * s) % 360;
      // Motor de 10 cv, 220 V (WEG): In = 25,6 A em triângulo; partida direta ≈ 7,5 × In ≈ 192 A; em estrela ≈ 1/3 disso
      const IN = 25.6, IP = 192;
      const icur = st.mode === "Y" ? 15 + (IP / 3 - 15) * Math.pow(Math.max(0, 1 - st.speed / 0.86), 1.2) : st.mode === "D" ? IN + (IP - IN) * Math.pow(1 - st.speed, 1.5) : 0;
      st.cur += (icur - st.cur) * Math.min(1, s / 0.15);
      st.tStar = st.mode === "Y" ? st.tStar + s : 0;
    },
    desenha(P) {
      const cards = [["K1", "Principal", "Q124.0"], ["K3", "Estrela (Y)", "Q124.2"], ["K2", "Triângulo (Δ)", "Q124.1"]].map(([k, n, a], i) => {
        const y = 30 + i * 74;
        const r = S(P, "rect", { x: 6, y, width: 196, height: 60, rx: 8, "stroke-width": 1.6 });
        const t = S(P, "text", { x: 18, y: y + 38, class: "pl", style: "font-size:22px;font-weight:700" }, k);
        const t1 = S(P, "text", { x: 62, y: y + 26, class: "pm" }, n), t2 = S(P, "text", { x: 62, y: y + 47, class: "pt" }, a);
        return io => { const on = io.bit(k); r.style.fill = on ? "var(--coil)" : "var(--card)"; r.style.stroke = on ? "var(--coil)" : "var(--line)"; [t, t1, t2].forEach(x => x.style.fill = on ? "#fff" : ""); };
      });
      // Enrolamentos: estrela ou triângulo
      const cx = 300, cy = 130, R = 62;
      const pts = [0, 1, 2].map(i => { const a = -Math.PI / 2 + i * 2 * Math.PI / 3; return [cx + R * Math.cos(a), cy + R * Math.sin(a)]; });
      const coilPath = (a, b) => { const n = 6, dx = (b[0] - a[0]) / n, dy = (b[1] - a[1]) / n, nx = -dy * .35, ny = dx * .35; let d = `M${a[0]} ${a[1]}`; for (let i = 1; i <= n; i++) d += ` L${a[0] + dx * i + (i % 2 ? nx : -nx) * (i < n ? 1 : 0)} ${a[1] + dy * i + (i % 2 ? ny : -ny) * (i < n ? 1 : 0)}`; return d; };
      const gY = S(P, "g"), gD = S(P, "g");
      const yC = [0, 1, 2].map(i => S(gY, "path", { d: coilPath([cx, cy], pts[i]), fill: "none", "stroke-width": 3, "stroke-linejoin": "round" }));
      S(gY, "circle", { cx, cy, r: 5, style: "fill:var(--ink)" });
      const dC = [0, 1, 2].map(i => S(gD, "path", { d: coilPath(pts[i], pts[(i + 1) % 3]), fill: "none", "stroke-width": 3, "stroke-linejoin": "round" }));
      ["U", "V", "W"].forEach((t, i) => { S(P, "circle", { cx: pts[i][0], cy: pts[i][1], r: 5, style: "fill:var(--ink)" }); S(P, "text", { x: pts[i][0] + (i === 0 ? 12 : i === 1 ? 12 : -12), y: pts[i][1] + (i === 0 ? 4 : 16), "text-anchor": i === 2 ? "end" : "start", class: "pt" }, t); });
      const lig = S(P, "text", { x: cx, y: 238, "text-anchor": "middle", class: "pl" });
      const lig2 = S(P, "text", { x: cx, y: 260, "text-anchor": "middle", class: "pm" });
      // Medidor de corrente
      S(P, "text", { x: 6, y: 300, class: "pl" }, "Corrente de linha · motor 10 cv, 220 V");
      S(P, "rect", { x: 6, y: 310, width: 400, height: 18, rx: 4, style: "fill:var(--idle-bg);stroke:var(--line)" });
      const bar = S(P, "rect", { x: 6, y: 310, height: 18, rx: 4 });
      // Marca da corrente nominal (In = 25,6 A em triângulo)
      { const x = 6 + 25.6 / 200 * 400; S(P, "line", { x1: x, y1: 306, x2: x, y2: 332, "stroke-dasharray": "3 2", style: "stroke:var(--ink)" }); S(P, "text", { x: x + 3, y: 343, class: "pm", style: "font-size:10px" }, "In"); }
      [0, 50, 100, 150, 200].forEach(v => { const x = 6 + v / 200 * 400; S(P, "line", { x1: x, y1: 330, x2: x, y2: 336, style: "stroke:var(--muted)" }); S(P, "text", { x, y: 350, "text-anchor": "middle", class: "pm", style: "font-size:11px" }, v + " A"); });
      const curT = S(P, "text", { x: 406, y: 300, "text-anchor": "end", class: "pt" });
      const tT = S(P, "text", { x: 6, y: 385, class: "pm" });
      const mot = D.motor(P, 540, 140, 72);
      const rpm = S(P, "text", { x: 540, y: 268, "text-anchor": "middle", class: "pbig" });
      const fT = S(P, "text", { x: 540, y: 296, "text-anchor": "middle", class: "pm" });
      return (st, io) => {
        cards.forEach(f => f(io));
        const flow = st.mode !== "", col = flow ? "var(--coil)" : "var(--dead)";
        gY.style.display = st.mode === "D" ? "none" : ""; gD.style.display = st.mode === "D" ? "" : "none";
        yC.forEach(p => p.style.stroke = st.mode === "Y" ? col : "var(--dead)"); dC.forEach(p => p.style.stroke = col);
        lig.textContent = st.tripped ? "CURTO-CIRCUITO: Q1 desarmou" : st.mode === "Y" ? "Ligação estrela (Y)" : st.mode === "D" ? "Ligação triângulo (Δ)" : "Enrolamentos sem tensão";
        lig.style.fill = st.tripped ? "var(--bad)" : "var(--ink)";
        lig2.textContent = st.mode === "Y" ? "220 V por enrolamento (reduzida)" : st.mode === "D" ? "380 V por enrolamento (plena)" : "";
        const w = Math.min(1, st.cur / 200) * 400; bar.setAttribute("width", w); bar.style.fill = st.cur > 100 ? "var(--bad)" : st.cur > 31 ? "var(--coil)" : "var(--ok)";
        curT.textContent = `${st.cur.toFixed(1).replace(".", ",")} A`;
        tT.textContent = st.mode === "Y" ? `Em estrela há ${st.tStar.toFixed(1)} s` : "";
        mot.set(st.ang); rpm.textContent = `${Math.round(st.speed * 1750)} rpm`;
        fT.textContent = !io.bit("F1") ? "Relé térmico F1 DESARMADO" : "Relé térmico F1 normal"; fT.style.fill = !io.bit("F1") ? "var(--bad)" : "var(--muted)";
      };
    },
    mensagem(st, io) {
      if (st.tripped) return { cls: "bad", t: "Curto-circuito", b: "K2 e K3 ligaram juntos e o disjuntor desarmou. Revise o intertravamento e rearme.", botao: "Rearmar Q1" };
      if (io.bit("S2")) return { cls: "warn", t: "Emergência acionada", b: "Com S2 acionado, nada pode ligar. Libere a emergência e dê nova partida." };
      if (!io.bit("F1")) return { cls: "warn", t: "Relé térmico desarmado", b: "O motor precisa parar com F1 desarmado." };
      if (st.mode === "Y") return { cls: "info", t: "Partida em estrela", b: "Tensão reduzida nos enrolamentos: a corrente de partida cai para cerca de 1/3 da partida direta (≈ 64 A em vez de ≈ 192 A, motor de 10 cv)." };
      if (st.mode === "D") return { cls: "good", t: "Regime em triângulo", b: "Depois do tempo de partida, o motor trabalha com tensão plena." };
      if (io.bit("K1")) return { cls: "warn", t: "K1 ligado sem estrela nem triângulo", b: "Os enrolamentos ficam abertos: o motor não recebe corrente." };
      return { cls: "", t: "Motor desligado", b: "Pressione S1 para dar a partida." };
    },
    botao(st, io) { if (!(io.bit("K2") && io.bit("K3"))) st.tripped = false; },
  },
  testes: [
    { nome: "Repouso: tudo desligado", dica: "Sem comando, K1, K2 e K3 deveriam estar desligados.", fn: t => { t.espera(300); return !t.q("K1") && !t.q("K2") && !t.q("K3"); } },
    { nome: "S1 parte em estrela (K1 e K3)", dica: "Ao pressionar S1, K1 e K3 deveriam ligar, com K2 desligado. Lembre que S0 e F1 ficam em 1 quando está tudo normal.", fn: t => { t.aperta("S1"); t.espera(500); return t.q("K1") && t.q("K3") && !t.q("K2"); } },
    { nome: "Continua em estrela antes dos 5 s", dica: "Antes de completar 5 s, o motor deveria continuar em estrela.", fn: t => { t.pulso("S1"); t.espera(3500); return t.q("K1") && t.q("K3") && !t.q("K2"); } },
    { nome: "Depois de 5 s passa para triângulo", dica: "Depois de 5 s, K3 deveria desligar e K2 ligar, com K1 ligado. Use um temporizador com retardo na ligação.", fn: t => { t.pulso("S1"); t.espera(5600); return t.q("K1") && t.q("K2") && !t.q("K3"); } },
    { nome: "Continua ligado depois de soltar S1", dica: "O motor desliga quando S1 é solto. Falta o selo de K1.", fn: t => { t.pulso("S1"); t.espera(7000); return t.q("K1") && t.q("K2"); } },
    { nome: "S0 desliga tudo", dica: "S0 deveria desligar K1, K2 e K3, e o motor não pode voltar sozinho.", fn: t => { t.pulso("S1"); t.espera(6000); const on = t.q("K2"); t.pulso("S0"); t.espera(500); return on && !t.q("K1") && !t.q("K2") && !t.q("K3"); } },
    { nome: "Nova partida recomeça em estrela", dica: "Depois de desligar, a nova partida deveria começar em estrela e contar os 5 s de novo.", fn: t => { t.pulso("S1"); t.espera(3000); t.pulso("S0"); t.espera(300); t.pulso("S1"); t.espera(3000); return t.q("K3") && !t.q("K2"); } },
    { nome: "Emergência desliga e impede a partida", dica: "Com S2 acionado, tudo precisa desligar e S1 não pode dar partida. Liberada a emergência, só uma nova partida liga o motor.", fn: t => { t.pulso("S1"); t.espera(1000); const on = t.q("K1"); t.chave("S2", true); t.espera(300); const off = !t.q("K1") && !t.q("K3"); t.pulso("S1"); const blk = !t.q("K1"); t.chave("S2", false); t.espera(300); const stay = !t.q("K1"); t.pulso("S1"); return on && off && blk && stay && t.q("K1"); } },
    { nome: "Relé térmico desarmado desliga o motor", dica: "Quando F1 desarma (entrada vai a 0), K1 precisa desligar.", fn: t => { t.pulso("S1"); t.espera(6000); const on = t.q("K1"); t.chave("F1", true); t.espera(300); return on && !t.q("K1") && !t.q("K2"); } },
  ],
});
})();
