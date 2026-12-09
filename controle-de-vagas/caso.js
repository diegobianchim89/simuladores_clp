/* Controle de vagas de estacionamento */
(function () {
const D = CLP.D, S = CLP.svg;
const passa = (st, tipo) => { st.fila.push(tipo); };
const CORES = ["#2b78cc", "#c2703f", "#3cc077", "#8e5ad6", "#e0a400", "#d23a3a", "#7a8796", "#1aa3a3"];
// Carros previstos no pátio depois que a fila andar (para os botões de encher e esvaziar)
const previsto = st => st.carros + st.fila.reduce((n, t) => n + (t === "in" ? 1 : -1), 0) + (st.anim ? (st.anim.tipo === "in" ? 1 : st.anim.tipo === "out" ? -1 : 0) : 0);
// Fim da passagem: o carro que entra ocupa a vaga com a sua cor; o que sai libera a última
function fim(st) {
  const a = st.anim;
  if (a.tipo === "in") { if (st.carros < 24) { st.cores[st.carros] = a.cor || CORES[0]; st.carros++; } }
  else if (a.tipo === "out") st.carros = Math.max(0, st.carros - 1);
  st.anim = null;
}
CLP.caso({
  id: "controle-de-vagas",
  titulo: "Controle de vagas",
  resumo: "Um estacionamento para 20 veículos informa se há vagas ou se está lotado.",
  enunciado: [
    "Um sensor <b>SENSOR_IN</b> detecta cada veículo que entra e o <b>SENSOR_OUT</b> cada um que sai. Cada passagem gera um pulso no sensor.",
    "Conte os veículos que estão no estacionamento e guarde o valor em <b>C_VEICULO</b> (MW20).",
    "Com <b>20</b> veículos, a lâmpada <b>LOTADO</b> acende. Senão, a lâmpada <b>VAGAS</b> fica acesa.",
    "A contagem não pode passar de 20 nem ficar abaixo de 0.",
    "Pela botoeira <b>ZERA</b>, o operador informa que todas as vagas estão livres.",
  ],
  simbolos: [
    ["SENSOR_IN", "I 124.0", "BOOL", "Sensor de entrada"],
    ["SENSOR_OUT", "I 124.1", "BOOL", "Sensor de saída"],
    ["ZERA", "I 124.2", "BOOL", "Botão para zerar o estacionamento"],
    ["LOTADO", "Q 124.0", "BOOL", "Sinal de lotação"],
    ["VAGAS", "Q 124.1", "BOOL", "Sinal de vagas"],
    ["M_VAZIO", "M 0.0", "BOOL", "Memória de sinalização de estacionamento vazio"],
    ["P_IN", "M 1.0", "BOOL", "Memória de borda do pulso de entrada"],
    ["P_OUT", "M 1.1", "BOOL", "Memória de borda do pulso de saída"],
    ["C_VEICULO", "MW 20", "WORD", "Contagem de veículos"],
  ],
  controles: [
    { tipo: "botao", s: "ZERA", rot: "ZERA", end: "I124.2", cor: "amarelo", tecla: "z" },
    { tipo: "sensor", s: "SENSOR_IN", rot: "SENSOR_IN", end: "I124.0" },
    { tipo: "sensor", s: "SENSOR_OUT", rot: "SENSOR_OUT", end: "I124.1" },
  ],
  saidas: [{ s: "LOTADO", disp: "lampada", rot: "Lâmpada LOTADO" }, { s: "VAGAS", disp: "lampada", rot: "Lâmpada VAGAS" }],
  leituras: ["C_VEICULO"],
  planta: {
    vb: [600, 340],
    estado: () => ({ carros: 0, fila: [], anim: null, t: 0, pi: false, po: false, cores: [], barrar: true, barrado: 0 }),
    passo(st, io, dt) {
      const s = dt / 1000;
      if (io.modo === "plc") {
        const i = io.bit("SENSOR_IN"), o = io.bit("SENSOR_OUT");
        // Cada pulso de sensor é um carro: se o anterior ainda está passando, ele termina na hora e o novo começa
        if (i && !st.pi) { if (st.anim) fim(st); st.anim = { tipo: "in", t: 0, cor: CORES[Math.floor(Math.random() * CORES.length)] }; }
        if (o && !st.po) { if (st.anim) fim(st); st.anim = { tipo: "out", t: 0, cor: st.cores[st.carros - 1] }; }
        st.pi = i; st.po = o;
        if (st.anim) { st.anim.t += s; if (st.anim.t > 1.2) fim(st); }
        return;
      }
      st.barrado = Math.max(0, st.barrado - s);
      if (!st.anim && st.fila.length) {
        let tipo = st.fila.shift();
        // Com o estacionamento lotado, a cancela não abre: o carro chega e vai embora
        if (tipo === "in" && st.barrar && io.bit("LOTADO")) tipo = "recusa";
        if (tipo !== "out" || st.carros > 0) st.anim = { tipo, t: 0, cor: tipo === "out" ? st.cores[st.carros - 1] : CORES[Math.floor(Math.random() * CORES.length)] };
      }
      if (st.anim) {
        st.anim.t += s;
        const on = st.anim.t > 0.4 && st.anim.t < 0.8;
        io.set("SENSOR_IN", st.anim.tipo === "in" && on); io.set("SENSOR_OUT", st.anim.tipo === "out" && on);
        if (st.anim.tipo === "recusa" && st.anim.t > 1.2) { st.anim = null; st.barrado = 2.5; }
        else if (st.anim.t > 1.2) fim(st);
      } else { io.set("SENSOR_IN", false); io.set("SENSOR_OUT", false); }
    },
    acoes: [
      { rot: "Chegar um carro", fn: st => passa(st, "in") },
      { rot: "Sair um carro", fn: st => passa(st, "out") },
      { rot: "Chegar 5 carros", fn: st => { for (let i = 0; i < 5; i++) passa(st, "in"); } },
      { rot: "Sair 5 carros", fn: st => { for (let i = 0; i < 5; i++) passa(st, "out"); } },
      { rot: "Encher o estacionamento", fn: st => { for (let i = previsto(st); i < 20; i++) passa(st, "in"); } },
      { rot: "Esvaziar o estacionamento", fn: st => { for (let i = previsto(st); i > 0; i--) passa(st, "out"); } },
    ],
    desenha(P) {
      S(P, "rect", { x: 220, y: 30, width: 370, height: 290, rx: 10, style: "fill:var(--idle-bg);stroke:var(--line)" });
      const vagas = [];
      for (let i = 0; i < 20; i++) {
        const col = i % 10, row = Math.floor(i / 10), x = 236 + col * 35, y = row ? 220 : 50;
        S(P, "rect", { x, y, width: 30, height: 80, style: "fill:none;stroke:var(--muted)", "stroke-dasharray": "4 3" });
        vagas.push(S(P, "rect", { x: x + 4, y: y + 8, width: 22, height: 62, rx: 6 }));
      }
      S(P, "rect", { x: 20, y: 150, width: 200, height: 50, style: "fill:var(--steel)" });
      S(P, "text", { x: 120, y: 112, "text-anchor": "middle", class: "pm" }, "Entrada / saída");
      const sIn = D.sensorTag(P, 60, 216, "SENSOR_IN"), sOut = D.sensorTag(P, 60, 134, "SENSOR_OUT");
      const car = S(P, "rect", { y: 158, width: 44, height: 34, rx: 8, style: "fill:#2b78cc" });
      S(P, "rect", { x: 199, y: 140, width: 12, height: 12, rx: 2, style: "fill:var(--steel-d)" });
      const gate = S(P, "rect", { x: 205, y: 143, width: 6, height: 62, rx: 3, style: "fill:#e0a400;stroke:#8a6400" });
      const lv = D.lamp(P, 60, 50, 16, "VAGAS", "#3cc077"), ll = D.lamp(P, 150, 50, 16, "LOTADO", "#f05252");
      const num = S(P, "text", { x: 405, y: 180, "text-anchor": "middle", class: "pbig" });
      const sub = S(P, "text", { x: 405, y: 204, "text-anchor": "middle", class: "pm" });
      return (st, io) => {
        const n = Math.min(20, st.carros);
        vagas.forEach((v, i) => { v.style.fill = i < n ? (st.cores[i] || "#7a8796") : "none"; });
        if (st.anim) {
          const p = Math.min(1, st.anim.t / 1.2), x = st.anim.tipo === "in" ? 10 + p * 190 : st.anim.tipo === "out" ? 200 - p * 190 : 10 + Math.sin(p * Math.PI) * 90;
          car.style.display = ""; car.setAttribute("x", x); car.style.fill = st.anim.cor || "#2b78cc";
        } else car.style.display = "none";
        gate.setAttribute("transform", `rotate(${st.anim && st.anim.tipo !== "recusa" && st.anim.t > 0.2 && st.anim.t < 1.1 ? -80 : 0} 205 146)`);
        sIn.set(io.bit("SENSOR_IN")); sOut.set(io.bit("SENSOR_OUT"));
        lv.set(io.bit("VAGAS")); ll.set(io.bit("LOTADO"));
        num.textContent = `C_VEICULO = ${io.num("C_VEICULO")}`;
        sub.textContent = `No pátio: ${st.carros} veículo(s)` + (st.carros > 20 ? " (acima da capacidade)" : "");
      };
    },
    mensagem(st, io) {
      const c = io.num("C_VEICULO");
      if (st.carros !== c && !st.anim) return { cls: "warn", t: "Contagem diferente do pátio", b: `O CLP conta ${c}, mas há ${st.carros} veículo(s) no pátio. Confira a contagem pelas bordas dos sensores.` };
      if (st.barrado > 0 || (st.anim && st.anim.tipo === "recusa")) return { cls: "warn", t: "Carro barrado na entrada", b: "O estacionamento está lotado: a cancela não abre." };
      if (io.bit("LOTADO")) return { cls: "info", t: "Estacionamento lotado", b: "20 veículos. A cancela não abre para novos carros." };
      return { cls: "good", t: "Há vagas", b: "Use os botões acima para simular a entrada e a saída de carros." };
    },
  },
  testes: (() => {
    const entra = (t, n = 1) => { for (let i = 0; i < n; i++) { t.planta.fila.push("in"); t.espera(1400); } };
    const sai = (t, n = 1) => { for (let i = 0; i < n; i++) { t.planta.fila.push("out"); t.espera(1400); } };
    return [
      { nome: "Vazio: VAGAS acesa e LOTADO apagada", dica: "Com 0 veículos, VAGAS deveria estar acesa e LOTADO apagada.", fn: t => { t.espera(300); return t.q("VAGAS") && !t.q("LOTADO"); } },
      { nome: "Cada entrada soma 1", dica: "Cada pulso em SENSOR_IN deveria somar 1 em C_VEICULO (MW20).", fn: t => { entra(t, 3); return t.n("C_VEICULO") === 3; } },
      { nome: "Cada saída subtrai 1", dica: "Cada pulso em SENSOR_OUT deveria subtrair 1 em C_VEICULO.", fn: t => { entra(t, 4); sai(t, 1); return t.n("C_VEICULO") === 3; } },
      { nome: "Lotado, a cancela não deixa entrar", dica: "Com LOTADO aceso, o carro que chega não entra e a contagem fica em 20.", fn: t => { entra(t, 21); return t.n("C_VEICULO") === 20 && t.planta.carros === 20; } },
      { nome: "Com 20 veículos, LOTADO acende e VAGAS apaga", dica: "Ao chegar em 20, LOTADO deveria acender e VAGAS apagar.", fn: t => { entra(t, 19); const a = !t.q("LOTADO") && t.q("VAGAS"); entra(t, 1); return a && t.q("LOTADO") && !t.q("VAGAS"); } },
      { nome: "A contagem não passa de 20", dica: "Lotado, uma nova entrada não pode somar: a contagem deveria parar em 20.", fn: t => { t.planta.barrar = false; entra(t, 22); return t.n("C_VEICULO") === 20; } },
      { nome: "A contagem não fica negativa", dica: "Com 0 veículos, um pulso de saída não pode deixar a contagem negativa.", fn: t => { entra(t, 1); t.planta.carros = 1; sai(t, 1); t.planta.carros = 1; sai(t, 1); return t.n("C_VEICULO") === 0; } },
      { nome: "ZERA libera todas as vagas", dica: "ZERA deveria zerar C_VEICULO e acender VAGAS.", fn: t => { entra(t, 5); const a = t.n("C_VEICULO") === 5; t.pulso("ZERA"); return a && t.n("C_VEICULO") === 0 && t.q("VAGAS"); } },
    ];
  })(),
});
})();
