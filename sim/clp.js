/* Simuladores CLP S7-300 · motor comum
   Editor e monitor Ladder (estilo STEP 7), execução cíclica do OB1 com FCs,
   temporizadores S5, contadores S5 e IEC, comparadores, MOVE, matemática,
   SCALE/UNSCALE, painel de comando, esquema de ligação, LEDs, testes
   automáticos e modo "CLP real" (Planta Virtual S7). */
(function () {
"use strict";
const NS = "http://www.w3.org/2000/svg";
const $ = id => document.getElementById(id);
function svg(parent, tag, attrs = {}, text) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) { if (k === "style") e.setAttribute("style", attrs[k]); else e.setAttribute(k, attrs[k]); }
  if (text != null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const CLP = window.CLP = { svg, esc };
let CASO = null, SOL = null, MODO = "desafio";
CLP.caso = d => { CASO = d; };
CLP.solucao = d => { SOL = d; };

/* ============================ Operandos ============================ */
let SYMS = {}, SYMLIST = [];
function normAddr(a) {
  let t = String(a).toUpperCase().replace(/\s+/g, "");
  t = t.replace(/^PEW/, "PIW").replace(/^PAW/, "PQW").replace(/^E(?=\d|B|W|D)/, "I").replace(/^A(?=\d|B|W|D)/, "Q").replace(/^Z(?=\d)/, "C");
  return t;
}
function parseS5T(t) {
  const m = t.match(/^S5T#(.+)$/i); if (!m) return null;
  let ms = 0, s = m[1].toUpperCase(), ok = false;
  const re = /(\d+(?:\.\d+)?)(MS|H|M|S)/g; let x;
  while ((x = re.exec(s))) { ok = true; const v = parseFloat(x[1]); ms += x[2] === "H" ? v * 3600000 : x[2] === "M" ? v * 60000 : x[2] === "S" ? v * 1000 : v; }
  return ok ? ms : null;
}
function parseOp(txt, ctx) {
  if (txt == null) return null;
  let t = String(txt).trim().replace(/^"(.*)"$/, "$1");
  if (!t) return null;
  if (t[0] === "#") {
    const n = t.slice(1);
    if (/^OB1_SCAN_1$/i.test(n)) return { k: "scan" };
    if (ctx && ctx.iface) { const p = ctx.iface.find(p => p.n.toLowerCase() === n.toLowerCase()); if (p) return { k: "par", n: p.n }; }
    return null;
  }
  const sym = SYMS[t.toUpperCase()];
  if (sym && sym !== t.toUpperCase()) return parseOp(sym, ctx);
  const a = normAddr(t);
  let m;
  if ((m = a.match(/^(I|Q|M)(\d{1,4})\.([0-7])$/))) return { k: "bit", ar: m[1], b: +m[2], x: +m[3] };
  if ((m = a.match(/^T(\d{1,3})$/))) return { k: "tim", n: +m[1] };
  if ((m = a.match(/^C(\d{1,3})$/))) return { k: "cnt", n: +m[1] };
  if ((m = a.match(/^(I|Q|M)(B|W|D)(\d{1,4})$/))) return { k: "num", ar: m[1], sz: m[2] === "B" ? 1 : m[2] === "W" ? 2 : 4, a: +m[3] };
  if ((m = a.match(/^PIW(\d{1,4})$/))) return { k: "num", ar: "PI", sz: 2, a: +m[1] };
  if ((m = a.match(/^PQW(\d{1,4})$/))) return { k: "num", ar: "PQ", sz: 2, a: +m[1] };
  if ((m = a.match(/^DB(\d{1,3})$/))) return { k: "db", n: +m[1] };
  if ((m = a.match(/^FC(\d{1,3})$/))) return { k: "fc", n: +m[1] };
  if (/^S5T#/.test(a)) { const ms = parseS5T(a); return ms == null ? null : { k: "const", t: "time", v: ms }; }
  if ((m = a.match(/^C#(\d{1,3})$/))) return { k: "const", t: "int", v: +m[1] };
  if (a === "TRUE" || a === "FALSE") return { k: "const", t: "bool", v: a === "TRUE" ? 1 : 0 };
  if (/^[+-]?\d+$/.test(a)) return { k: "const", t: "int", v: parseInt(a, 10) };
  if (/^[+-]?(\d+\.\d*|\.\d+|\d+)(E[+-]?\d+)?$/.test(a)) return { k: "const", t: "real", v: parseFloat(a) };
  return null;
}
const isBitOp = o => o && (o.k === "bit" || o.k === "tim" || o.k === "cnt" || o.k === "par" || (o.k === "const" && o.t === "bool"));
const isNumOp = o => o && (o.k === "num" || o.k === "const" || o.k === "scan" || o.k === "cnt");
const isWritableBit = o => o && (o.k === "bit" || o.k === "par");
const isWritableNum = o => o && o.k === "num";
function symName(addr) { const n = normAddr(addr); for (const [s, a] of CASO.simbolos) if (normAddr(a) === n) return s; return null; }

/* ============================ Memória ============================ */
function Mem() {
  this.buf = { I: new ArrayBuffer(512), Q: new ArrayBuffer(512), M: new ArrayBuffer(1024), PI: new ArrayBuffer(1024), PQ: new ArrayBuffer(1024) };
  this.u8 = {}; this.dv = {};
  for (const k in this.buf) { this.u8[k] = new Uint8Array(this.buf[k]); this.dv[k] = new DataView(this.buf[k]); }
  this.T = {}; this.C = {}; this.DB = {}; this.first = true;
}
function resolve(o, ctx) {
  if (o && o.k === "par" && ctx && ctx.params) {
    const p = ctx.params[o.n];
    if (!p) return null;
    return p.d === "in" ? (p.op ? p.op : { k: "val", v: p.v }) : p.op;
  }
  return o;
}
function getBit(m, o, ctx) {
  o = resolve(o, ctx); if (!o) return false;
  if (o.k === "val") return !!o.v;
  if (o.k === "bit") return ((m.u8[o.ar][o.b] >> o.x) & 1) === 1;
  if (o.k === "tim") return !!(m.T[o.n] && m.T[o.n].q);
  if (o.k === "cnt") return !!(m.C[o.n] && m.C[o.n].cv > 0);
  if (o.k === "const" && o.t === "bool") return !!o.v;
  return false;
}
function setBit(m, o, v, ctx) {
  o = resolve(o, ctx); if (!o || o.k !== "bit") return;
  const a = m.u8[o.ar];
  if (v) a[o.b] |= (1 << o.x); else a[o.b] &= ~(1 << o.x);
}
function getNum(m, o, real, ctx) {
  o = resolve(o, ctx); if (!o) return 0;
  if (o.k === "const") return o.v;
  if (o.k === "val") return o.v ? 1 : 0;
  if (o.k === "scan") return m.first ? 1 : 3;
  if (o.k === "cnt") return m.C[o.n] ? m.C[o.n].cv : 0;
  if (o.k === "num") {
    const dv = m.dv[o.ar];
    if (o.sz === 1) return dv.getUint8(o.a);
    if (o.sz === 2) return dv.getInt16(o.a);
    return real ? dv.getFloat32(o.a) : dv.getInt32(o.a);
  }
  return 0;
}
function setNum(m, o, v, real) {
  if (!o || o.k !== "num") return;
  const dv = m.dv[o.ar];
  if (o.sz === 1) dv.setUint8(o.a, Math.max(0, Math.min(255, Math.round(v))));
  else if (o.sz === 2) dv.setInt16(o.a, Math.max(-32768, Math.min(32767, Math.round(v))));
  else if (real) dv.setFloat32(o.a, v);
  else dv.setInt32(o.a, Math.round(v));
}
CLP.Mem = Mem;

/* ============================ Catálogo de caixas ============================ */
// pins: [nome, "w" (ligado por contatos na linha) | "v" (operando)], outs: nomes de saída (operandos)
const TIMERS = { S_PULSE: "Pulso", S_PEXT: "Pulso estendido", S_ODT: "Retardo na ligação", S_ODTS: "Retardo na ligação com retenção", S_OFFDT: "Retardo no desligamento" };
const BOX = {};
for (const k in TIMERS) BOX[k] = { cat: "timer", num: "T", pins: [["S", "w"], ["TV", "v"], ["R", "w"]], outs: [], desc: TIMERS[k] };
BOX.S_CU = { cat: "s5cnt", num: "C", pins: [["CU", "w"], ["S", "w"], ["PV", "v"], ["R", "w"]], outs: ["CV"], desc: "Contador crescente" };
BOX.S_CD = { cat: "s5cnt", num: "C", pins: [["CD", "w"], ["S", "w"], ["PV", "v"], ["R", "w"]], outs: ["CV"], desc: "Contador decrescente" };
BOX.S_CUD = { cat: "s5cnt", num: "C", pins: [["CU", "w"], ["CD", "w"], ["S", "w"], ["PV", "v"], ["R", "w"]], outs: ["CV"], desc: "Contador crescente/decrescente" };
BOX.CTU = { cat: "iec", num: "DB", pins: [["EN", "w"], ["CU", "w"], ["R", "w"], ["PV", "v"]], outs: ["Q", "CV"], desc: "Contador IEC crescente (SFB0)" };
BOX.CTD = { cat: "iec", num: "DB", pins: [["EN", "w"], ["CD", "w"], ["LOAD", "w"], ["PV", "v"]], outs: ["Q", "CV"], desc: "Contador IEC decrescente (SFB1)" };
BOX.CTUD = { cat: "iec", num: "DB", pins: [["EN", "w"], ["CU", "w"], ["CD", "w"], ["R", "w"], ["LOAD", "w"], ["PV", "v"]], outs: ["QU", "QD", "CV"], desc: "Contador IEC crescente/decrescente (SFB2)" };
for (const t of ["I", "R"]) for (const [op, d] of [["EQ", "=="], ["NE", "<>"], ["GT", ">"], ["LT", "<"], ["GE", ">="], ["LE", "<="]])
  BOX[`${op}_${t}`] = { cat: "cmp", op: d, real: t === "R", pins: [["", "w"], ["IN1", "v"], ["IN2", "v"]], outs: [], desc: `Comparador ${d} (${t === "I" ? "INT" : "REAL"})` };
BOX.MOVE = { cat: "move", pins: [["EN", "w"], ["IN", "v"]], outs: ["OUT"], desc: "Copia IN para OUT" };
for (const t of ["I", "R"]) for (const [op, d] of [["ADD", "+"], ["SUB", "−"], ["MUL", "×"], ["DIV", "÷"]])
  BOX[`${op}_${t}`] = { cat: "math", op, real: t === "R", pins: [["EN", "w"], ["IN1", "v"], ["IN2", "v"]], outs: ["OUT"], desc: `${op === "ADD" ? "Soma" : op === "SUB" ? "Subtração" : op === "MUL" ? "Multiplicação" : "Divisão"} (${t === "I" ? "INT" : "REAL"})` };
BOX.SCALE = { cat: "scale", title: "SCALE (FC105)", pins: [["EN", "w"], ["IN", "v"], ["HI_LIM", "v"], ["LO_LIM", "v"], ["BIPOLAR", "v"]], outs: ["RET_VAL", "OUT"], desc: "INT do módulo → grandeza REAL" };
BOX.UNSCALE = { cat: "unscale", title: "UNSCALE (FC106)", pins: [["EN", "w"], ["IN", "v"], ["HI_LIM", "v"], ["LO_LIM", "v"], ["BIPOLAR", "v"]], outs: ["RET_VAL", "OUT"], desc: "Grandeza REAL → INT para a saída" };
CLP.BOX = BOX;

const W = 82, H = 64, RAIL = 12, TOP = 22, COLS = 9;
function boxDef(cell, prog) {
  if (cell.b === "CALL") {
    const fc = prog && prog.blocos.find(b => b.nome === cell.fc);
    const iface = fc ? fc.iface : [];
    return { cat: "call", title: cell.fc + (fc && fc.sim ? ` "${fc.sim}"` : ""), pins: [["EN", "w"], ...iface.filter(p => p.d === "in").map(p => [p.n, "w"])], outs: iface.filter(p => p.d !== "in").map(p => p.n) };
  }
  return BOX[cell.b];
}
// Linhas ocupadas pela caixa; saídas vão nas linhas em que o pino da esquerda é ligado (ou vazio)
function boxLayout(def) {
  // Saídas no lado direito, uma por linha, a partir da linha 1 (como no STEP 7)
  const rows = def.pins.length, outRows = def.outs.map((_, i) => i + 1);
  return { rows: Math.max(rows, def.outs.length + 1, 2), cols: 3, outRows };
}

/* ============================ Programa ============================ */
const newNet = (rows = 3, cols = COLS) => ({ t: "", c: "", rows, cols, cells: [...Array(rows)].map(() => Array(cols).fill(null)), links: [...Array(rows)].map(() => Array(cols).fill(false)) });
function occupancy(net, prog) {
  const occ = [...Array(net.rows)].map(() => Array(net.cols).fill(null));
  for (let r = 0; r < net.rows; r++) for (let c = 0; c < net.cols; c++) {
    const e = net.cells[r][c];
    if (e && e.t === "box") {
      const def = boxDef(e, prog); if (!def) continue;
      const L = boxLayout(def), ob = { r, c, e, def, L };
      for (let i = 0; i < L.rows; i++) for (let j = 0; j < L.cols; j++) if (r + i < net.rows && c + j < net.cols) occ[r + i][c + j] = ob;
    }
  }
  return occ;
}

/* ============================ Execução ============================ */
function cmpv(op, a, b) { return op === "==" ? a === b : op === "<>" ? a !== b : op === ">" ? a > b : op === "<" ? a < b : op === ">=" ? a >= b : a <= b; }
function execBox(cell, def, pinsW, m, dt, ctx, prog, mon) {
  const v = cell.v || {};
  const P = name => parseOp(v[name], ctx);
  const main = pinsW[0];
  switch (def.cat) {
    case "timer": {
      const to = parseOp(cell.num, ctx); if (!to || to.k !== "tim") return false;
      const st = m.T[to.n] || (m.T[to.n] = { q: 0, run: 0, rem: 0, done: 0, ps: 0 });
      const S = pinsW[0], R = pinsW[2];
      const tvo = P("TV"); const tv = tvo ? (tvo.k === "const" ? tvo.v : getNum(m, tvo, false, ctx) * 10) : 0;
      const rise = S && !st.ps, fall = !S && st.ps; st.ps = S;
      const tick = () => { st.rem -= dt; if (st.rem <= 0) { st.rem = 0; st.run = 0; return true; } return false; };
      switch (cell.b) {
        case "S_PULSE": if (rise) { st.run = 1; st.rem = tv; } if (!S) st.run = 0; if (st.run && tick()) st.run = 0; st.q = st.run && S ? 1 : 0; break;
        case "S_PEXT": if (rise) { st.run = 1; st.rem = tv; } if (st.run) tick(); st.q = st.run ? 1 : 0; break;
        case "S_ODT": if (rise) { st.run = 1; st.rem = tv; st.done = 0; } if (!S) { st.run = 0; st.done = 0; } if (st.run && tick()) st.done = 1; st.q = st.done && S ? 1 : 0; break;
        case "S_ODTS": if (rise) { st.run = 1; st.rem = tv; } if (st.run && tick()) st.done = 1; st.q = st.done ? 1 : 0; break;
        case "S_OFFDT": if (S) { st.q = 1; st.run = 0; } if (fall) { st.run = 1; st.rem = tv; } if (st.run && tick()) st.q = 0; break;
      }
      if (R) { st.q = 0; st.run = 0; st.rem = 0; st.done = 0; }
      if (mon) mon.info = st.run ? `${(st.rem / 1000).toFixed(1)} s` : "";
      return !!st.q;
    }
    case "s5cnt": {
      const co = parseOp(cell.num, ctx); if (!co || co.k !== "cnt") return false;
      const st = m.C[co.n] || (m.C[co.n] = { cv: 0, pu: 0, pd: 0, ps: 0 });
      const names = def.pins.map(p => p[0]), w = n => { const i = names.indexOf(n); return i >= 0 ? pinsW[i] : false; };
      const CU = w("CU"), CD = w("CD"), S = w("S"), R = w("R");
      if (CU && !st.pu && st.cv < 999) st.cv++;
      if (CD && !st.pd && st.cv > 0) st.cv--;
      if (S && !st.ps) { const pv = P("PV"); st.cv = Math.max(0, Math.min(999, pv ? getNum(m, pv, false, ctx) : 0)); }
      if (R) st.cv = 0;
      st.pu = CU; st.pd = CD; st.ps = S;
      setNum(m, P("CV"), st.cv, false);
      if (mon) mon.info = `CV = ${st.cv}`;
      return st.cv > 0;
    }
    case "iec": {
      if (!main) return false;
      const db = parseOp(cell.num, ctx); if (!db || db.k !== "db") return false;
      const st = m.DB[db.n] || (m.DB[db.n] = { cv: 0, pu: 0, pd: 0 });
      const names = def.pins.map(p => p[0]), w = n => { const i = names.indexOf(n); return i >= 0 ? pinsW[i] : false; };
      const CU = w("CU"), CD = w("CD"), R = w("R"), LD = w("LOAD");
      const pvo = P("PV"); const pv = pvo ? getNum(m, pvo, false, ctx) : 0;
      if (R) st.cv = 0; else if (LD) st.cv = pv;
      else { if (CU && !st.pu && st.cv < 32767) st.cv++; if (CD && !st.pd && st.cv > -32768) st.cv--; }
      st.pu = CU; st.pd = CD;
      if (cell.b === "CTU") setBit(m, P("Q"), st.cv >= pv, ctx);
      if (cell.b === "CTD") setBit(m, P("Q"), st.cv <= 0, ctx);
      if (cell.b === "CTUD") { setBit(m, P("QU"), st.cv >= pv, ctx); setBit(m, P("QD"), st.cv <= 0, ctx); }
      setNum(m, resolve(P("CV"), ctx), st.cv, false);
      if (mon) mon.info = `CV = ${st.cv}`;
      return true;
    }
    case "cmp": {
      if (!main) return false;
      const a = getNum(m, P("IN1"), def.real, ctx), b = getNum(m, P("IN2"), def.real, ctx);
      return cmpv(def.op, def.real ? a : Math.trunc(a), def.real ? b : Math.trunc(b));
    }
    case "move": {
      if (!main) return false;
      const i = resolve(P("IN"), ctx), o = resolve(P("OUT"), ctx);
      if (!i || !o || o.k !== "num") return true;
      if (i.k === "num" && i.sz === o.sz) { for (let k = 0; k < o.sz; k++) m.u8[o.ar][o.a + k] = m.u8[i.ar][i.a + k]; }
      else setNum(m, o, getNum(m, i, i.k === "const" && i.t === "real", ctx), i.k === "const" && i.t === "real");
      return true;
    }
    case "math": {
      if (!main) return false;
      const a = getNum(m, P("IN1"), def.real, ctx), b = getNum(m, P("IN2"), def.real, ctx);
      let r;
      if (def.op === "ADD") r = a + b; else if (def.op === "SUB") r = a - b; else if (def.op === "MUL") r = a * b;
      else { if (b === 0) return false; r = def.real ? a / b : Math.trunc(a / b); }
      if (!def.real && (r > 32767 || r < -32768)) return false;
      setNum(m, resolve(P("OUT"), ctx), r, def.real);
      return true;
    }
    case "scale": case "unscale": {
      if (!main) return false;
      const bip = getBit(m, P("BIPOLAR"), ctx) || (P("BIPOLAR") && P("BIPOLAR").k === "const" && P("BIPOLAR").v);
      const K1 = bip ? -27648 : 0, K2 = 27648;
      const hi = getNum(m, P("HI_LIM"), true, ctx), lo = getNum(m, P("LO_LIM"), true, ctx);
      let ret = 0, out;
      if (def.cat === "scale") {
        let x = getNum(m, P("IN"), false, ctx);
        if (x > K2 || x < K1) { ret = 8; x = Math.max(K1, Math.min(K2, x)); }
        out = (x - K1) / (K2 - K1) * (hi - lo) + lo;
        setNum(m, resolve(P("OUT"), ctx), out, true);
      } else {
        let x = getNum(m, P("IN"), true, ctx);
        const mn = Math.min(hi, lo), mx = Math.max(hi, lo);
        if (x > mx || x < mn) { ret = 8; x = Math.max(mn, Math.min(mx, x)); }
        out = hi === lo ? K1 : (x - lo) / (hi - lo) * (K2 - K1) + K1;
        setNum(m, resolve(P("OUT"), ctx), Math.round(out), false);
      }
      setNum(m, resolve(P("RET_VAL"), ctx), ret, false);
      return ret === 0;
    }
    case "call": {
      if (!main) return false;
      const fc = prog.blocos.find(b => b.nome === cell.fc); if (!fc || (ctx && ctx.depth > 4)) return false;
      const params = {};
      let wi = 1;
      for (const p of fc.iface) {
        if (p.d === "in") params[p.n] = { d: "in", v: pinsW[wi++] };
        else params[p.n] = { d: p.d, op: resolve(parseOp(v[p.n], ctx), ctx) };
      }
      runBlock(prog, fc.nome, m, dt, { iface: fc.iface, params, depth: (ctx ? ctx.depth : 0) + 1 }, mon && mon.all);
      return true;
    }
  }
  return false;
}
function runNet(net, m, dt, ctx, prog, mon) {
  const R = net.rows, C = net.cols, occ = occupancy(net, prog);
  if (mon) { mon.pi = []; mon.po = []; mon.node = []; mon.box = {}; for (let r = 0; r < R; r++) { mon.pi[r] = []; mon.po[r] = []; mon.node[r] = []; } }
  let pin = Array(R).fill(true);
  const boxRes = new Map();
  for (let c = 0; c < C - 1; c++) {
    const out = [];
    for (let r = 0; r < R; r++) {
      const e = net.cells[r][c], oc = occ[r][c];
      let o = false;
      if (oc) {
        if (oc.r === r && oc.c === c) {
          const pw = oc.def.pins.map((p, j) => p[1] === "w" ? !!pin[r + j] : false);
          const bm = mon ? (mon.box[`${r},${c}`] = { pins: pw, all: mon.all }) : null;
          const res = execBox(oc.e, oc.def, pw, m, dt, ctx, prog, bm);
          boxRes.set(oc, res);
          if (bm) bm.out = res;
        }
        if (oc.r === r && c === oc.c + oc.L.cols - 1) o = !!boxRes.get(oc);
      } else if (e) {
        const op = parseOp(e.a, ctx);
        if (e.t === "w") o = pin[r];
        else if (e.t === "no") o = pin[r] && isBitOp(op) && getBit(m, op, ctx);
        else if (e.t === "nc") o = pin[r] && isBitOp(op) && !getBit(m, op, ctx);
        else if (e.t === "not") o = !pin[r];
        else if (e.t === "p" || e.t === "n") {
          if (isWritableBit(op)) { const prev = getBit(m, op, ctx); o = e.t === "p" ? pin[r] && !prev : !pin[r] && prev; setBit(m, op, pin[r], ctx); }
        }
      }
      out[r] = o;
      if (mon) { mon.pi[r][c] = pin[r]; mon.po[r][c] = o; }
    }
    const nxt = out.slice();
    for (let r = 0; r < R;) {
      let e = r;
      while (e < R - 1 && net.links[e][c]) e++;
      const v = out.slice(r, e + 1).some(Boolean);
      for (let k = r; k <= e; k++) { nxt[k] = v; if (mon) mon.node[k][c] = v; }
      r = e + 1;
    }
    pin = nxt;
  }
  for (let r = 0; r < R; r++) {
    const e = net.cells[r][C - 1], p0 = pin[r];
    if (mon) mon.pi[r][C - 1] = p0;
    if (!e || occ[r][C - 1]) continue;
    const op = parseOp(e.a, ctx);
    if (!isWritableBit(op)) continue;
    if (e.t === "coil") setBit(m, op, p0, ctx);
    else if (e.t === "set" && p0) setBit(m, op, true, ctx);
    else if (e.t === "rst" && p0) setBit(m, op, false, ctx);
  }
}
function runBlock(prog, name, m, dt, ctx, monAll) {
  const blk = prog.blocos.find(b => b.nome === name); if (!blk) return;
  const mons = monAll ? (monAll[name] = []) : null;
  blk.nets.forEach((n, i) => runNet(n, m, dt, ctx, prog, mons ? (mons[i] = { all: monAll }) : null));
}
function execute(prog, m, dt, monAll) {
  runBlock(prog, "OB1", m, dt, null, monAll);
  m.first = false;
}
CLP.execute = execute;

/* ============================ Estado da bancada ============================ */
const STATE = {
  ctl: {},          // estado dos controles do painel: botões pressionados, chaves, analógicos (grandeza)
  running: false,
  mem: new Mem(),
  mon: {},
  planta: null,
  plc: null,        // último retrato vindo da Planta Virtual S7
};
function controlInputs(ctl, mem) {
  for (const c of CASO.controles) {
    if (c.tipo === "botao" || c.tipo === "chave") {
      const o = parseOp(c.s); if (!o || o.k !== "bit") continue;
      const act = !!ctl[c.s];
      setBit(mem, o, c.nf ? !act : act);
    } else if (c.tipo === "analogico") {
      const o = parseOp(c.s); if (!o) continue;
      const v = ctl[c.s] != null ? ctl[c.s] : c.ini;
      setNum(mem, o, Math.round((v - c.min) / (c.max - c.min) * 27648), false);
    }
  }
}
// CLP real: "plc" = sensores da maleta; "plcv" = sensores escritos pela Planta Virtual (M100.x/M101.x)
const PLC = () => MODO === "plc" || MODO === "plcv";
// Sensores do cenário com o endereço virtual (I124.x → M100.x, I125.x → M101.x)
const sensoresV = () => CASO.controles.filter(c => c.tipo === "sensor").map(c => {
  const a = normAddr(CASO.simbolos.find(x => x[0] === c.s)?.[1] || c.end || ""), m = a.match(/^I(\d+)\.(\d)$/);
  return m ? { s: c.s, byte: +m[1], bit: +m[2], vbyte: 100 + (+m[1] - 124) } : null;
}).filter(Boolean);
function makeIO(mem, ctlState) {
  return {
    modo: MODO === "plcv" ? "sim" : MODO,  // com sensores virtuais a máquina anda sozinha, como na demonstração
    bit: s => { const o = parseOp(s); return isBitOp(o) ? getBit(mem, o) : false; },
    set: (s, v) => { if (MODO === "plc") return; const o = parseOp(s); if (o && o.k === "bit") setBit(mem, o, v); },
    num: (s, real) => { const o = parseOp(s); return o ? getNum(mem, o, real) : 0; },
    real: s => { const o = parseOp(s); return o ? getNum(mem, o, true) : 0; },
    ctl: s => ctlState[s],
    analog: s => { const c = CASO.controles.find(x => x.s === s); const o = parseOp(s); if (!c || !o) return 0; const raw = getNum(mem, o, false); return c.min + raw / 27648 * (c.max - c.min); },
  };
}
CLP.makeIO = makeIO;

/* ============================ Testes ============================ */
function runTests(prog) {
  const results = [];
  for (const T of CASO.testes) {
    const mem = new Mem(), ctl = {}, io = makeIO(mem, ctl);
    for (const c of CASO.controles) if (c.tipo === "analogico") ctl[c.s] = c.ini;
    const pst = CASO.planta && CASO.planta.estado ? CASO.planta.estado() : {};
    let falha = null;
    const step = dt => {
      controlInputs(ctl, mem);
      if (CASO.planta && CASO.planta.passo) CASO.planta.passo(pst, io, dt);
      execute(prog, mem, dt);
      if (!falha && CASO.seguranca) { const s = CASO.seguranca(io, pst); if (s) falha = s; }
    };
    const t = {
      io, planta: pst, prog,
      aperta: s => { ctl[s] = true; }, solta: s => { ctl[s] = false; },
      pulso: (s, ms = 200) => { ctl[s] = true; t.espera(ms); ctl[s] = false; t.espera(100); },
      chave: (s, v) => { ctl[s] = !!v; },
      valor: (s, v) => { ctl[s] = v; },
      espera: ms => { for (let k = 0; k < ms; k += 20) step(20); },
      q: s => io.bit(s), n: s => io.num(s), r: s => io.real(s),
    };
    let ok = false, dica = "";
    try { const r = T.fn(t); ok = r === true || (Array.isArray(r) && r[0]); if (Array.isArray(r) && !r[0]) dica = r[1] || T.dica; if (r === false) dica = T.dica; }
    catch (e) { ok = false; dica = "Erro ao executar o teste: " + e.message; }
    if (falha) { ok = false; dica = falha; }
    results.push({ nome: T.nome, ok, dica: ok ? "" : (dica || T.dica || "") });
  }
  return results;
}
CLP.runTests = runTests;
// Quantas FCs com conteúdo são chamadas a partir do OB1
CLP.fcsChamadas = function (prog) {
  const called = new Set();
  const ob = prog.blocos.find(b => b.nome === "OB1"); if (!ob) return [];
  for (const n of ob.nets) for (const row of n.cells) for (const e of row) if (e && e.t === "box" && e.b === "CALL") called.add(e.fc);
  return [...called].filter(f => { const b = prog.blocos.find(x => x.nome === f); return b && b.nets.some(n => n.cells.some(r => r.some(Boolean))); });
};

/* ============================ Interface ============================ */
const TOOLS = [
  { id: "no", name: "NA", icon: '<path d="M0 11H12M22 11H34M12 3V19M22 3V19"/>', tip: "Contato NA: passa sinal quando o bit é 1." },
  { id: "nc", name: "NF", icon: '<path d="M0 11H12M22 11H34M12 3V19M22 3V19M9 18L25 4"/>', tip: "Contato NF: passa sinal quando o bit é 0." },
  { id: "w", name: "Fio", icon: '<path d="M0 11H34"/>', tip: "Fio: liga uma célula à próxima, sem condição." },
  { id: "link", name: "Ramo", icon: '<path d="M0 4H17V18H34M17 4H34"/>', tip: "Ramo paralelo: clique perto da borda da célula onde a linha deve se ligar à de baixo." },
  { id: "not", name: "NOT", icon: '<path d="M0 11H8M26 11H34M8 4V18M26 4V18"/><text x="10" y="15">NOT</text>', tip: "NOT: inverte o sinal que chega." },
  { id: "p", name: "Borda P", icon: '<path d="M0 11H9M25 11H34"/><circle cx="17" cy="11" r="8"/><text x="13.5" y="15">P</text>', tip: "Borda de subida -(P)-: um pulso de 1 ciclo quando o sinal passa de 0 para 1. Precisa de um bit de memória." },
  { id: "n", name: "Borda N", icon: '<path d="M0 11H9M25 11H34"/><circle cx="17" cy="11" r="8"/><text x="13.5" y="15">N</text>', tip: "Borda de descida -(N)-: um pulso de 1 ciclo quando o sinal passa de 1 para 0. Precisa de um bit de memória." },
  { id: "coil", name: "Bobina", icon: '<path d="M0 11H9M13 3Q7 11 13 19M21 3Q27 11 21 19"/>', tip: "Bobina ( ): fica na última coluna. O bit segue o sinal que chega." },
  { id: "set", name: "Set", icon: '<path d="M0 11H9M13 3Q7 11 13 19M21 3Q27 11 21 19"/><text x="14" y="15">S</text>', tip: "Set (S): liga o bit e ele fica ligado." },
  { id: "rst", name: "Reset", icon: '<path d="M0 11H9M13 3Q7 11 13 19M21 3Q27 11 21 19"/><text x="14" y="15">R</text>', tip: "Reset (R): desliga o bit." },
  { id: "erase", name: "Apagar", icon: '<path d="M8 4L26 18M26 4L8 18"/>', tip: "Apagar: limpa a célula ou o bloco clicado." },
];
const INLINE = { no: 1, nc: 1, w: 1, not: 1, p: 1, n: 1 };
const COIL = { coil: 1, set: 1, rst: 1 };
const NEEDS_OP = { no: 1, nc: 1, p: 1, n: 1, coil: 1, set: 1, rst: 1 };

let prog = null, curBlock = "OB1", tool = "no", boxType = "S_ODT", dom = [], lastTest = null;
const KEY = () => "clp-sim-" + CASO.id;
function save() { if (MODO !== "desafio") return; try { localStorage.setItem(KEY(), JSON.stringify(prog)); } catch (_) {} }
function load() {
  let p = null;
  try { p = JSON.parse(localStorage.getItem(KEY())); } catch (_) {}
  if (!p || !Array.isArray(p.blocos) || !p.blocos.length) p = { blocos: [{ nome: "OB1", nets: [newNet(), newNet()] }] };
  return p;
}
const toastEl = () => $("toast");
function toast(msg) { const t = toastEl(); if (!t) return; t.textContent = msg; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => t.hidden = true, 2800); }

/* ---------- Esqueleto da página ---------- */
function pageHTML() {
  const demo = MODO === "demo", plc = PLC(), sim = MODO === "sim", solo = plc || sim;
  const sub = demo ? "Programa de referência executando em modo monitor. Acione o painel e acompanhe o Ladder e a máquina."
    : MODO === "plcv" ? "A máquina responde ao programa carregado na CPU real. Os botões são os da maleta; os sensores vêm da máquina na tela (M100.x, com M102.0 = 1)."
    : plc ? "A máquina responde ao programa carregado na CPU real. Os botões e chaves são os da maleta."
    : sim ? "Demonstração: a máquina funciona sozinha, sem CPU conectada. Acione o painel e veja o que deve acontecer."
    : "Monte o programa em Ladder, coloque a CPU em RUN e teste no painel. Quando achar que está pronto, use “Testar programa”.";
  const cpu = MODO === "desafio"
    ? `<div class="cpu" aria-label="Modo da CPU"><span class="lbl">CPU 312C</span><div class="mode" role="group"><button class="stop" data-mode="stop" aria-pressed="true"><i></i>STOP</button><button class="run" data-mode="run" aria-pressed="false"><i></i>RUN</button></div></div>`
    : demo ? `<div class="cpu"><span class="lbl">CPU 312C</span><span class="stat on"><i></i>RUN</span></div>`
    : sim ? `<div class="cpu"><span class="lbl">Demonstração</span><span class="stat on"><i></i>Simulação</span></div>`
    : `<div class="cpu"><span class="lbl">${MODO === "plcv" ? "CPU 312C · sensores virtuais" : "CPU 312C · MPI"}</span><span class="stat" id="plcStat"><i></i><span id="plcTxt">Aguardando a Planta Virtual S7</span></span></div>`;
  const sym = CASO.simbolos.map(s => `<tr><td>${esc(s[0])}</td><td>${esc(s[1])}</td><td>${esc(s[2] || "BOOL")}</td><td>${esc(s[3] || "")}</td></tr>`).join("");
  const enun = `<div class="card prob"><h2>O problema</h2><p class="hint">${esc(CASO.resumo || "")}</p><ul>${CASO.enunciado.map(x => `<li>${x}</li>`).join("")}</ul>
    ${CASO.nota ? `<p class="note">${CASO.nota}</p>` : ""}
    <h3>Tabela de símbolos</h3><div class="tblwrap"><table class="sym"><thead><tr><th>Símbolo</th><th>Endereço</th><th>Tipo</th><th>Comentário</th></tr></thead><tbody>${sym}</tbody></table></div></div>`;
  const wiring = `<div class="card"><h2>Esquema de ligação no CLP</h2><p class="hint">Os fios acendem quando há sinal.</p><div class="wire-fig"><svg id="wiring" role="img" aria-label="Ligação dos dispositivos nas entradas e saídas da CPU 312C"></svg></div></div>`;
  const editor = solo ? "" : `<div class="stack" style="display:grid;gap:16px;min-width:0">
    <div class="card ${demo ? "ro" : "editing"}" id="editor">
      <div class="ed-head"><h2>${demo ? "Programa de referência" : "Seu programa em Ladder"}</h2><span class="hint">Verde: fluxo de sinal · azul tracejado: sem fluxo</span></div>
      <div class="tabs" id="tabs" role="tablist"></div>
      ${demo ? "" : `<div class="palette" id="palette" role="toolbar" aria-label="Ferramentas do Ladder"></div><p class="tip" id="tip"></p><div class="locked">CPU em RUN: o programa está executando em modo monitor. Passe para STOP para editar.</div>`}
      <div id="iface"></div>
      <div id="nets"></div>
      ${demo ? "" : `<button class="mini ed add-net" id="addNet">+ Network</button><div class="warns" id="warns"></div>`}
      <div class="vars" id="vars"></div>
      ${demo ? "" : `<div class="ed-foot"><button class="btn" id="bTest">Testar programa</button><button class="btn ghost" id="bClear">Apagar tudo</button></div>`}
    </div>
    ${demo ? "" : `<div class="card res" id="results" hidden><h3>Resultado do teste</h3><p class="sum" id="rSum"></p><ol id="rList"></ol><p class="stale" id="rStale" hidden>O programa mudou depois do teste. Teste de novo.</p></div>`}
  </div>`;
  const plant = `<aside class="plant"><div class="card"><h2>Painel e máquina</h2>
      <div class="panel" id="panel"></div>
      <p class="kb" id="kb"></p>
      <div id="acoes" class="panel"></div>
      <svg id="plant" class="plantsvg" role="img" aria-label="${esc(CASO.titulo)}: máquina simulada"></svg>
      <div class="banner" id="banner" role="status" aria-live="polite"><div><b id="bnT"></b><span id="bnB"></span></div><button id="bnBtn" hidden></button></div>
    </div>
    <div class="strip" aria-label="LEDs da CPU"><h4>ENTRADAS I124.0–I125.1</h4><div class="leds" id="ledsIn"></div><h4>SAÍDAS Q124.0–Q124.5</h4><div class="leds" id="ledsOut"></div><div class="anav" id="anav"></div></div>
  </aside>`;
  if (solo) return pvHTML(cpu, sub, enun, wiring);
  return `<div class="wrap">
    <header class="top"><div>${solo ? `<a class="back" href="/">← Voltar aos cenários</a>` : `<a class="back" href="../">← Todas as simulações</a>`}<h1>${esc(CASO.titulo)}${demo ? " · demonstração" : ""}</h1><div class="course">Curso: CLP Siemens STEP 7</div><p>${sub}</p></div>${cpu}</header>
    <section class="topgrid">${enun}${wiring}</section>
    <section class="main${solo ? " solo" : ""}">${editor}${plant}</section>
  </div>
  <nav class="mbar" id="mbar" aria-label="Painel de comando"></nav>
  <div id="toast" role="status" hidden></div>`;
}

/* Planta Virtual: tudo numa tela, sem rolagem. Enunciado e ligação ficam num quadro à parte. */
function pvHTML(cpu, sub, enun, wiring) {
  return `<div class="pv">
    <header class="pv-top">
      <a class="pv-back" href="/">← Voltar</a>
      <div class="pv-title"><h1>${esc(CASO.titulo)}</h1><div class="course">Curso: CLP Siemens STEP 7</div></div>
      <button class="pv-info" id="pvInfo" type="button">Enunciado e ligação</button>
      ${cpu}
    </header>
    <main class="pv-main">
      <section class="pv-plant">
        <svg id="plant" class="plantsvg" role="img" aria-label="${esc(CASO.titulo)}: máquina" preserveAspectRatio="xMidYMid meet"></svg>
        <div class="banner" id="banner" role="status" aria-live="polite"><div><b id="bnT"></b><span id="bnB"></span></div><button id="bnBtn" hidden></button></div>
      </section>
      <aside class="pv-side">
        <h2>Painel</h2>
        <div class="panel" id="panel"></div>
        <p class="kb" id="kb"></p>
        <div id="acoes" class="panel"></div>
      </aside>
    </main>
    <footer class="strip pv-strip" aria-label="LEDs da CPU">
      <div><h4>ENTRADAS I124.0–I125.1</h4><div class="leds" id="ledsIn"></div></div>
      <div><h4>SAÍDAS Q124.0–Q124.5</h4><div class="leds" id="ledsOut"></div></div>
      <div class="anav" id="anav"></div>
    </footer>
  </div>
  <dialog class="pv-dlg" id="pvDlg"><button class="pv-x" id="pvX" type="button" aria-label="Fechar">✕</button><p class="pv-sub">${sub}</p><div class="pv-dlg-grid">${enun}${wiring}</div></dialog>
  <nav class="mbar" id="mbar" hidden></nav>
  <div id="toast" role="status" hidden></div>`;
}

/* ---------- Painel de comando ---------- */
const CORES = { verde: "#1fa653", vermelho: "#d23a3a", azul: "#2b78cc", amarelo: "#e0a400", preto: "#2b2f36", laranja: "#e67e22", branco: "#9aa3ad" };
function buildPanel() {
  const mk = (c, small) => {
    if (c.tipo === "botao") {
      const glyph = c.glyph || (c.cor === "vermelho" ? "O" : "I");
      return `<div class="ctl"><button class="pbtn" data-btn="${esc(c.s)}" style="--c:${CORES[c.cor] || CORES.verde}" aria-label="${esc(c.rot || c.s)}">${glyph}</button><b>${esc(c.rot || c.s)}</b><small>${esc(c.end || "")} · ${c.nf ? "NF" : "NA"}</small><span class="chip" data-chip="${esc(c.s)}">0</span></div>`;
    }
    if (c.tipo === "chave") {
      const e = c.estados || ["0", "1"];
      return `<div class="ctl"><button class="sel${c.vermelha ? " red" : ""}" data-sw="${esc(c.s)}" aria-pressed="false" aria-label="${esc(c.rot || c.s)}"></button><div class="sel-lbl"><span data-swl="${esc(c.s)}:0">${esc(e[0])}</span><span data-swl="${esc(c.s)}:1">${esc(e[1])}</span></div><b>${esc(c.rot || c.s)}</b><small>${esc(c.end || "")}</small><span class="chip" data-chip="${esc(c.s)}">0</span></div>`;
    }
    if (c.tipo === "sensor" && !small) return `<div class="ctl"><div class="sensor" data-sens="${esc(c.s)}"></div><b>${esc(c.rot || c.s)}</b><small>${esc(c.end || "")}</small><span class="chip" data-chip="${esc(c.s)}">0</span></div>`;
    if (c.tipo === "analogico") {
      return `<div class="ana"><b>${esc(c.rot)}</b><input type="range" data-ana="${esc(c.s)}" min="${c.min}" max="${c.max}" step="${c.passo || 1}" value="${c.ini}" aria-label="${esc(c.rot)}"${PLC() ? " disabled" : ""}><output data-anaout="${esc(c.s)}">${c.ini} ${esc(c.un || "")}</output>${small ? "" : `<small>${esc(c.end || "")} · ${esc(c.sinal || "")} → 0 a 27648</small>`}</div>`;
    }
    return "";
  };
  $("panel").innerHTML = CASO.controles.map(c => mk(c, false)).join("");
  // painelLinhas: controles em colunas (um sistema por coluna), preenchidas de cima para baixo
  if (CASO.painelLinhas) { const pn = $("panel"); pn.style.display = "grid"; pn.style.gridTemplateRows = `repeat(${CASO.painelLinhas}, auto)`; pn.style.gridAutoFlow = "column"; pn.style.justifyContent = "space-around"; }
  const barItems = CASO.controles.filter(c => c.tipo !== "sensor").map(c => mk(c, true)).join("");
  $("mbar").innerHTML = barItems + (MODO === "desafio" ? `<div class="mode" role="group"><button class="stop" data-mode="stop" aria-pressed="true"><i></i>STOP</button><button class="run" data-mode="run" aria-pressed="false"><i></i>RUN</button></div>` : "");
  if (barItems || MODO === "desafio") document.body.classList.add("has-bar");
  const keys = CASO.controles.filter(c => c.tecla).map(c => `${c.tecla.toUpperCase()} = ${c.rot || c.s}`);
  $("kb").textContent = MODO === "plcv" ? "Botões e chaves de comando: maleta. Sensores: máquina na tela (virtuais)." : MODO === "plc" ? "Os controles mostram o estado lido da CPU." : keys.length ? "Teclado: " + keys.join(", ") + "." : "";
  // Botões momentâneos
  document.querySelectorAll("[data-btn]").forEach(b => {
    const s = b.dataset.btn;
    if (PLC()) { b.disabled = true; return; }
    const set = v => { STATE.ctl[s] = v; document.querySelectorAll(`[data-btn="${CSS.escape(s)}"]`).forEach(x => x.classList.toggle("down", v)); };
    b.addEventListener("pointerdown", e => { e.preventDefault(); set(true); try { b.setPointerCapture(e.pointerId); } catch (_) {} });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(ev => b.addEventListener(ev, () => set(false)));
    b.addEventListener("contextmenu", e => e.preventDefault());
    b.addEventListener("keydown", e => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); set(true); } });
    b.addEventListener("keyup", e => { if (e.key === " " || e.key === "Enter") set(false); });
    b.addEventListener("blur", () => set(false));
  });
  document.querySelectorAll("[data-sw]").forEach(b => {
    if (PLC()) { b.disabled = true; return; }
    b.addEventListener("click", () => { const s = b.dataset.sw; STATE.ctl[s] = !STATE.ctl[s]; });
  });
  document.querySelectorAll("[data-ana]").forEach(r => {
    r.addEventListener("input", () => { STATE.ctl[r.dataset.ana] = +r.value; document.querySelectorAll(`[data-ana="${CSS.escape(r.dataset.ana)}"]`).forEach(x => { if (x !== r) x.value = r.value; }); });
  });
  const keyMap = {};
  for (const c of CASO.controles) if (c.tecla) keyMap[c.tecla.toLowerCase()] = c;
  if (!PLC()) {
    addEventListener("keydown", e => {
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.repeat || e.ctrlKey || e.metaKey) return;
      const c = keyMap[e.key.toLowerCase()]; if (!c) return;
      if (c.tipo === "botao") { STATE.ctl[c.s] = true; document.querySelectorAll(`[data-btn="${CSS.escape(c.s)}"]`).forEach(x => x.classList.add("down")); }
      if (c.tipo === "chave") STATE.ctl[c.s] = !STATE.ctl[c.s];
    });
    addEventListener("keyup", e => { const c = keyMap[e.key.toLowerCase()]; if (c && c.tipo === "botao") { STATE.ctl[c.s] = false; document.querySelectorAll(`[data-btn="${CSS.escape(c.s)}"]`).forEach(x => x.classList.remove("down")); } });
    addEventListener("blur", () => { for (const c of CASO.controles) if (c.tipo === "botao") STATE.ctl[c.s] = false; document.querySelectorAll(".pbtn.down").forEach(x => x.classList.remove("down")); });
  }
  const bar = $("mbar"); const ro = new ResizeObserver(() => document.body.style.setProperty("--barh", bar.offsetHeight + 8 + "px")); ro.observe(bar);
  // Ações da planta (ex.: "Chegar carro")
  const ac = (CASO.planta && CASO.planta.acoes) || [];
  // No modo CLP real só aparecem as ações marcadas com plc: true (as que não existem na maleta)
  $("acoes").innerHTML = ac.map((a, i) => MODO === "plc" && !a.plc ? "" : `<button class="mini" data-acao="${i}">${esc(a.rot)}</button>`).join("");
  document.querySelectorAll("[data-acao]").forEach(b => b.addEventListener("click", () => { const a = ac[+b.dataset.acao]; a.fn(STATE.planta, makeIO(STATE.mem, STATE.ctl)); }));
}
function renderPanel(io) {
  for (const c of CASO.controles) {
    const o = parseOp(c.s);
    if (c.tipo === "analogico") {
      const v = PLC() ? io.analog(c.s) : (STATE.ctl[c.s] != null ? STATE.ctl[c.s] : c.ini);
      document.querySelectorAll(`[data-anaout="${CSS.escape(c.s)}"]`).forEach(x => x.textContent = `${(+v).toFixed(c.dec || 0)} ${c.un || ""}`);
      if (PLC()) document.querySelectorAll(`[data-ana="${CSS.escape(c.s)}"]`).forEach(x => x.value = v);
      continue;
    }
    const v = o && o.k === "bit" ? getBit(STATE.mem, o) : false;
    document.querySelectorAll(`[data-chip="${CSS.escape(c.s)}"]`).forEach(x => { x.textContent = +v; x.classList.toggle("on", v); });
    if (c.tipo === "sensor") document.querySelectorAll(`[data-sens="${CSS.escape(c.s)}"]`).forEach(x => x.classList.toggle("on", v));
    if (c.tipo === "chave") {
      const act = PLC() ? (c.nf ? !v : v) : !!STATE.ctl[c.s];
      document.querySelectorAll(`[data-sw="${CSS.escape(c.s)}"]`).forEach(x => { x.classList.toggle("on", act); x.setAttribute("aria-pressed", act); });
      document.querySelectorAll(`[data-swl="${CSS.escape(c.s)}:0"]`).forEach(x => x.classList.toggle("on", !act));
      document.querySelectorAll(`[data-swl="${CSS.escape(c.s)}:1"]`).forEach(x => x.classList.toggle("on", act));
    }
    if (c.tipo === "botao" && PLC()) {
      const pressed = c.nf ? !v : v;
      document.querySelectorAll(`[data-btn="${CSS.escape(c.s)}"]`).forEach(x => x.classList.toggle("down", pressed));
    }
  }
}

/* ---------- Esquema de ligação ---------- */
let wireBinds = [];
function buildWiring() {
  const W0 = $("wiring"); W0.innerHTML = "";
  const ins = CASO.controles.map(c => ({ ...c, end: c.end || (parseOp(c.s) ? CASO.simbolos.find(s => s[0] === c.s)?.[1] : "") }));
  const outs = CASO.saidas || [];
  const rows = Math.max(ins.length, outs.length), RH = 60, top = 40, hgt = top + rows * RH + 20;
  W0.setAttribute("viewBox", `0 0 600 ${hgt}`);
  const LP = 30, MX = 570, cpu = { x: 236, y: 24, w: 128, h: hgt - 34 };
  svg(W0, "line", { x1: LP, y1: 30, x2: LP, y2: hgt - 8, "stroke-width": 3, style: "stroke:var(--bad)" });
  svg(W0, "text", { x: LP, y: 20, "text-anchor": "middle", class: "wl" }, "L+");
  svg(W0, "line", { x1: MX, y1: 30, x2: MX, y2: hgt - 8, "stroke-width": 3, style: "stroke:var(--noflow)" });
  svg(W0, "text", { x: MX, y: 20, "text-anchor": "middle", class: "wl" }, "M");
  svg(W0, "rect", { x: cpu.x, y: cpu.y, width: cpu.w, height: cpu.h, rx: 8, style: "fill:var(--strip);stroke:var(--line)" });
  svg(W0, "text", { x: cpu.x + cpu.w / 2, y: cpu.y + 18, "text-anchor": "middle", class: "wl", style: "fill:var(--strip-fg);font-weight:600" }, "CPU 312C");
  wireBinds = [];
  ins.forEach((c, i) => {
    const y = top + i * RH + 22, bx = 78, isAna = c.tipo === "analogico";
    const live = () => { if (isAna) return true; const o = parseOp(c.s); return o ? getBit(STATE.mem, o) : false; };
    svg(W0, "line", { x1: LP, y1: y, x2: bx, y2: y, "stroke-width": 2.2, style: "stroke:var(--bad)" });
    svg(W0, "circle", { cx: LP, cy: y, r: 3.5, style: "fill:var(--bad)" });
    if (c.tipo === "botao" || c.tipo === "chave") {
      svg(W0, "circle", { cx: bx, cy: y, r: 3.2, style: "fill:var(--ink)" }); svg(W0, "circle", { cx: bx + 34, cy: y, r: 3.2, style: "fill:var(--ink)" });
      const blade = svg(W0, "line", { x1: bx, y1: y, "stroke-width": 2.4, "stroke-linecap": "round", style: "stroke:var(--ink)" });
      wireBinds.push(() => { const v = live(); const closed = v; blade.setAttribute("x2", closed ? bx + 34 : bx + 30); blade.setAttribute("y2", closed ? y : y - 13); });
      if (c.tipo === "chave") svg(W0, "path", { d: `M${bx + 12} ${y - 18}h10`, "stroke-width": 1.6, style: "stroke:var(--ink)" });
    } else if (c.tipo === "sensor") {
      svg(W0, "rect", { x: bx, y: y - 9, width: 34, height: 18, rx: 9, style: "fill:var(--card);stroke:var(--ink)", "stroke-width": 1.6 });
      const d = svg(W0, "circle", { cx: bx + 26, cy: y, r: 4 });
      wireBinds.push(() => d.style.fill = live() ? "#ffd54a" : "var(--led-off)");
    } else if (isAna) {
      svg(W0, "circle", { cx: bx + 17, cy: y, r: 13, style: "fill:var(--card);stroke:var(--ink)", "stroke-width": 1.6 });
      svg(W0, "text", { x: bx + 17, y: y + 4, "text-anchor": "middle", class: "wl", style: "font-size:10px;font-weight:700" }, c.tag || "TT");
    }
    svg(W0, "text", { x: bx + 17, y: y - 18, "text-anchor": "middle", class: "wl", style: "font-size:11px" }, (c.tag ? c.tag + " " : "") + (c.rot || c.s));
    svg(W0, "text", { x: bx + 17, y: y + 24, "text-anchor": "middle", class: "wm" }, isAna ? (c.sinal || "analógico") : c.tipo === "sensor" ? "sensor" : c.nf ? "NF" : "NA");
    const w = svg(W0, "line", { x1: bx + 34, y1: y, x2: cpu.x, y2: y, "stroke-width": 2.2 });
    wireBinds.push(() => w.style.stroke = isAna ? "var(--accent)" : live() ? "var(--flow)" : "var(--dead)");
    const tb = svg(W0, "rect", { x: cpu.x - 6, y: y - 7, width: 12, height: 14, rx: 2 });
    wireBinds.push(() => tb.style.fill = isAna ? "var(--accent)" : live() ? "var(--flow)" : "var(--led-off)");
    svg(W0, "text", { x: cpu.x + 10, y: y + 4, class: "wl", style: "fill:var(--strip-fg);font-size:11px" }, normAddr(c.end || ""));
  });
  outs.forEach((o, i) => {
    const y = top + i * RH + 22, x0 = cpu.x + cpu.w, kx = 452;
    const addr = normAddr(CASO.simbolos.find(s => s[0] === o.s)?.[1] || "");
    const isAna = /^PQW/.test(addr);
    const live = () => { if (isAna) return true; const op = parseOp(o.s); return op ? getBit(STATE.mem, op) : false; };
    svg(W0, "text", { x: x0 - 10, y: y + 4, "text-anchor": "end", class: "wl", style: "fill:var(--strip-fg);font-size:11px" }, addr);
    const tb = svg(W0, "rect", { x: x0 - 6, y: y - 7, width: 12, height: 14, rx: 2 });
    wireBinds.push(() => tb.style.fill = isAna ? "var(--accent)" : live() ? "#ffb020" : "var(--led-off)");
    const w = svg(W0, "line", { x1: x0 + 6, y1: y, x2: kx, y2: y, "stroke-width": 2.2 });
    wireBinds.push(() => w.style.stroke = isAna ? "var(--accent)" : live() ? "var(--coil)" : "var(--dead)");
    if (o.disp === "lampada") {
      const c = svg(W0, "circle", { cx: kx + 26, cy: y, r: 12, "stroke-width": 1.6 });
      svg(W0, "path", { d: `M${kx + 18} ${y - 8}l16 16M${kx + 34} ${y - 8}l-16 16`, "stroke-width": 1.4, style: "stroke:var(--ink)" });
      wireBinds.push(() => { c.style.fill = live() ? "#ffd54a" : "var(--card)"; c.style.stroke = "var(--ink)"; });
      svg(W0, "line", { x1: kx, y1: y, x2: kx + 14, y2: y, "stroke-width": 2.2, style: "stroke:var(--dead)" });
      svg(W0, "line", { x1: kx + 38, y1: y, x2: MX, y2: y, "stroke-width": 2.2, style: "stroke:var(--noflow)" });
    } else {
      const r = svg(W0, "rect", { x: kx, y: y - 13, width: 54, height: 26, rx: 4, "stroke-width": 1.6 });
      const t = svg(W0, "text", { x: kx + 27, y: y + 4, "text-anchor": "middle", class: "wl", style: "font-weight:700;font-size:11px" }, o.tag || (o.disp === "solenoide" ? "Y" : "K"));
      wireBinds.push(() => { const v = live() && !isAna; r.style.fill = v ? "var(--coil)" : "var(--card)"; r.style.stroke = v ? "var(--coil)" : "var(--muted)"; t.style.fill = v ? "#fff" : "var(--ink)"; });
      svg(W0, "line", { x1: kx + 54, y1: y, x2: MX, y2: y, "stroke-width": 2.2, style: "stroke:var(--noflow)" });
    }
    svg(W0, "circle", { cx: MX, cy: y, r: 3.5, style: "fill:var(--noflow)" });
    svg(W0, "text", { x: kx + 27, y: y + 25, "text-anchor": "middle", class: "wm" }, o.rot || o.s);
  });
}

/* ---------- LEDs ---------- */
const leds = {};
// Memórias do cenário (bits M, palavras MW e duplas MD) mostradas na barra de LEDs
const memSyms = () => CASO.simbolos.filter(s => /^M[BWD]?\s*\d/i.test(normAddr(s[1])));
let memBits = [], memNums = [];
function buildLeds() {
  const IN = [...Array(10)].map((_, i) => `I${124 + (i >> 3)}.${i & 7}`), OUT = [...Array(6)].map((_, i) => `Q124.${i}`);
  const mk = (box, a, cls) => { const d = document.createElement("div"); d.className = "led " + cls; d.innerHTML = `<i></i><span>${a.slice(1)}</span>`; d.title = symName(a) || a; box.appendChild(d); leds[a] = d; };
  IN.forEach(a => mk($("ledsIn"), a, "in")); OUT.forEach(a => mk($("ledsOut"), a, "out"));
  // Bloco de memórias, logo depois das saídas
  const ms = memSyms();
  memBits = ms.filter(x => /^M\s*\d+\.\d$/i.test(normAddr(x[1]).replace(/\s/g, "")));
  memNums = ms.filter(x => !memBits.includes(x));
  if (ms.length) {
    const box = document.createElement("div"); box.className = "memblk";
    box.innerHTML = `<h4>MEMÓRIAS</h4><div class="leds memleds"></div><div class="memnum"></div>`;
    const anav = $("anav"); anav.parentNode.insertBefore(box, anav);
    const ml = box.querySelector(".memleds");
    memBits.forEach(x => { const d = document.createElement("div"); d.className = "led mem"; d.innerHTML = `<i></i><span>${esc(x[0])}</span><span class="ma">${esc(normAddr(x[1]).replace(/\s/g, ""))}</span>`; d.title = x[3] || x[0]; ml.appendChild(d); x.el = d; });
    const mn = box.querySelector(".memnum");
    memNums.forEach(x => { const d = document.createElement("span"); d.title = x[3] || x[0]; mn.appendChild(d); x.el = d; });
  }
  // Sinalização das saídas no painel: uma luz por saída
  if (CASO.saidas && CASO.saidas.length && !$("sinal")) {
    const sg = document.createElement("div"); sg.id = "sinal"; sg.className = "sinal";
    sg.innerHTML = `<h3>Sinalização das saídas</h3><div class="sinal-row">` + CASO.saidas.map(o => {
      const sym = CASO.simbolos.find(x => x[0] === o.s); const a = sym ? normAddr(sym[1]).replace(/\s/g, "") : "";
      return `<div class="plamp" data-ql="${esc(o.s)}"><i></i><b>${esc(o.rot || o.s)}</b><small>${esc(a)}</small></div>`;
    }).join("") + `</div>`;
    const pn = $("panel"); pn.parentNode.insertBefore(sg, pn.nextSibling);
  }
}
function renderLeds() {
  for (const a in leds) leds[a].classList.toggle("on", getBit(STATE.mem, parseOp(a)));
  memBits.forEach(x => x.el && x.el.classList.toggle("on", getBit(STATE.mem, parseOp(x[1]))));
  memNums.forEach(x => {
    if (!x.el) return;
    const real = /REAL/i.test(x[2]), v = getNum(STATE.mem, parseOp(x[1]), real);
    x.el.textContent = `${x[0]} (${normAddr(x[1]).replace(/\s/g, "")}) = ${real ? (+v).toFixed(2) : v}`;
  });
  document.querySelectorAll("[data-ql]").forEach(l => l.classList.toggle("on", !!getBit(STATE.mem, parseOp(l.dataset.ql))));
  const an = CASO.simbolos.filter(s => /^(PIW|PQW|PEW|PAW)/i.test(normAddr(s[1])));
  $("anav").textContent = an.map(s => `${normAddr(s[1])} = ${getNum(STATE.mem, parseOp(s[1]), false)}`).join("   ");
}

/* ---------- Editor / monitor ---------- */
function blk() { return prog.blocos.find(b => b.nome === curBlock) || prog.blocos[0]; }
function renderTabs() {
  const tabs = $("tabs");
  const fcs = prog.blocos;
  tabs.innerHTML = fcs.map(b => `<button class="tab" role="tab" data-blk="${esc(b.nome)}" aria-selected="${b.nome === curBlock}">${esc(b.nome)}${b.sim ? ` · ${esc(b.sim)}` : ""}</button>`).join("")
    + (MODO === "desafio" ? `<button class="mini ed" id="addFC">+ FC</button>` : "");
  tabs.querySelectorAll("[data-blk]").forEach(b => b.addEventListener("click", () => { curBlock = b.dataset.blk; renderEditor(); }));
  const add = $("addFC");
  if (add) add.addEventListener("click", () => {
    if (STATE.running) return toast("Passe a CPU para STOP antes.");
    let n = 1; while (prog.blocos.some(b => b.nome === "FC" + n)) n++;
    prog.blocos.push({ nome: "FC" + n, sim: "", iface: [], nets: [newNet()] }); curBlock = "FC" + n; changed();
  });
  tabs.hidden = fcs.length < 2 && MODO !== "desafio";
}
function renderIface() {
  const b = blk(), box = $("iface");
  if (b.nome === "OB1") { box.innerHTML = ""; return; }
  if (MODO === "demo") {
    box.innerHTML = `<div class="iface"><b>${esc(b.nome)}${b.sim ? ` "${esc(b.sim)}"` : ""}</b> · interface: ${b.iface.length ? b.iface.map(p => `<code>${esc(p.d)} ${esc(p.n)} : BOOL</code>`).join(", ") : "sem parâmetros (usa os endereços globais)"}</div>`;
    return;
  }
  box.innerHTML = `<div class="iface"><table><thead><tr><th>Declaração</th><th>Nome</th><th>Tipo</th><th></th></tr></thead><tbody>
    ${b.iface.map((p, i) => `<tr><td><select data-if="d" data-i="${i}" aria-label="Declaração">${["in", "out", "in_out"].map(d => `<option${d === p.d ? " selected" : ""}>${d}</option>`).join("")}</select></td><td><input data-if="n" data-i="${i}" value="${esc(p.n)}" aria-label="Nome do parâmetro" size="10"></td><td>BOOL</td><td><button class="mini danger" data-ifdel="${i}">Remover</button></td></tr>`).join("")}
    </tbody></table>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px;align-items:center"><button class="mini" id="ifAdd">+ parâmetro</button>
    <label style="font-size:13px">Nome simbólico: <input id="fcSim" value="${esc(b.sim || "")}" size="12"></label>
    <button class="mini danger" id="fcDel">Excluir ${esc(b.nome)}</button></div>
    <p class="tip">Dentro da FC, use os parâmetros com #, por exemplo <code>#liga</code>. No OB1, chame a FC pelo bloco “CALL”.</p></div>`;
  box.querySelectorAll("[data-if]").forEach(x => x.addEventListener("change", () => { const p = b.iface[+x.dataset.i]; if (x.dataset.if === "n") p.n = x.value.replace(/[^A-Za-z0-9_]/g, "") || p.n; else p.d = x.value; changed(); }));
  box.querySelectorAll("[data-ifdel]").forEach(x => x.addEventListener("click", () => { b.iface.splice(+x.dataset.ifdel, 1); changed(); }));
  $("ifAdd").addEventListener("click", () => { b.iface.push({ n: "par" + (b.iface.length + 1), d: "in" }); changed(); });
  $("fcSim").addEventListener("change", e => { b.sim = e.target.value.trim(); changed(); });
  $("fcDel").addEventListener("click", () => {
    const bt = $("fcDel");
    if (!bt.classList.contains("armed")) { bt.classList.add("armed"); bt.textContent = "Clique de novo para excluir"; return; }
    prog.blocos = prog.blocos.filter(x => x !== b); curBlock = "OB1"; changed();
  });
}
function buildPalette() {
  const pal = $("palette"); if (!pal) return;
  const opts = Object.keys(BOX).map(k => `<option value="${k}">${k}</option>`).join("");
  pal.innerHTML = TOOLS.map(t => `<button class="tool" data-t="${t.id}" aria-pressed="${t.id === tool}" title="${esc(t.tip)}"><svg viewBox="0 0 34 22">${t.icon}</svg>${t.name}</button>`).join("")
    + `<div class="boxpick" id="boxpick"><span>Bloco</span><select id="boxsel" aria-label="Tipo de bloco"><optgroup label="Blocos">${opts}</optgroup><optgroup label="Chamar FC" id="callopts"></optgroup></select></div>`;
  pal.addEventListener("click", e => { const b = e.target.closest(".tool"); if (b) setTool(b.dataset.t); });
  const sel = $("boxsel");
  sel.value = boxType;
  sel.addEventListener("change", () => { boxType = sel.value; setTool("box"); });
  sel.addEventListener("focus", () => setTool("box"));
  $("boxpick").addEventListener("click", () => setTool("box"));
  setTool(tool);
}
function refreshCallOpts() {
  const g = $("callopts"); if (!g) return;
  g.innerHTML = prog.blocos.filter(b => b.nome !== "OB1").map(b => `<option value="CALL:${esc(b.nome)}">CALL ${esc(b.nome)}${b.sim ? ` "${esc(b.sim)}"` : ""}</option>`).join("");
  $("boxsel").value = boxType;
}
function setTool(id) {
  tool = id;
  document.querySelectorAll(".tool").forEach(b => b.setAttribute("aria-pressed", b.dataset.t === id));
  const bp = $("boxpick"); if (bp) bp.classList.toggle("active", id === "box");
  const tip = $("tip");
  if (tip) {
    if (id === "box") {
      const d = boxType.startsWith("CALL:") ? null : BOX[boxType];
      tip.textContent = boxType.startsWith("CALL:") ? `Chamada de ${boxType.slice(5)}: clique na célula onde o bloco começa (não na primeira coluna). Os parâmetros de entrada são ligados por contatos nas linhas do bloco.`
        : `${boxType}: ${d.desc}. Clique na célula onde o bloco começa (a partir da 2ª coluna). Pinos de sinal são ligados por contatos nas linhas do bloco; os demais recebem endereços ou constantes.`;
    } else tip.textContent = TOOLS.find(t => t.id === id).tip;
  }
}
function datalist() {
  let dl = $("ops");
  if (!dl) { dl = document.createElement("datalist"); dl.id = "ops"; document.body.appendChild(dl); }
  const b = blk();
  const params = b.nome !== "OB1" ? (b.iface || []).map(p => `<option value="#${esc(p.n)}">`).join("") : "";
  dl.innerHTML = params + CASO.simbolos.filter(s => !/^(OB|FC|SFB|FB)\s*\d/i.test(s[1])).map(s => `<option value="${esc(s[0])}">${esc(s[1])}</option>`).join("") + `<option value="#OB1_SCAN_1">`;
}
function opLabel(a) { return a || ""; }
const optPin = (def, name) => def.cat === "s5cnt" && name === "PV";
function validOp(t, kind, ctx) {
  if (/opt$/.test(kind)) { if (!t || !String(t).trim()) return true; kind = kind.slice(0, -3); }
  const o = parseOp(t, ctx);
  if (!o) return false;
  if (kind === "bit") return isBitOp(o);
  if (kind === "wbit") return isWritableBit(o);
  if (kind === "tim") return o.k === "tim";
  if (kind === "cnt") return o.k === "cnt";
  if (kind === "db") return o.k === "db";
  if (kind === "num") return isNumOp(o) || o.k === "par";
  if (kind === "out") return o.k === "num" || isWritableBit(o);
  return true;
}
function opInput(value, kind, ctx, onchange, cls = "") {
  const i = document.createElement("input");
  i.className = "opin " + cls; i.value = value || ""; i.setAttribute("list", "ops"); i.spellcheck = false; i.autocomplete = "off";
  i.placeholder = "?";
  const chk = () => i.classList.toggle("bad", MODO === "desafio" && !validOp(i.value, kind, ctx));
  chk();
  i.addEventListener("click", e => e.stopPropagation());
  i.addEventListener("input", chk);
  i.addEventListener("change", () => { chk(); onchange(i.value.trim()); });
  i.readOnly = MODO !== "desafio" || STATE.running;
  return i;
}
function cellSVG(e) {
  const t = e.t; let s = "";
  if (t === "w") s = '<path class="l" d="M0 36H41"/><path class="r" d="M41 36H82"/>';
  if (t === "no" || t === "nc") s = '<path class="l" d="M0 36H33"/><path class="r" d="M49 36H82"/><path class="k" d="M33 25V47M49 25V47"/>' + (t === "nc" ? '<path class="k" d="M28 46L54 26"/>' : "");
  if (t === "not") s = '<path class="l" d="M0 36H27"/><path class="r" d="M55 36H82"/><path class="k" d="M27 27V45M55 27V45"/><text class="sr" x="41" y="40" text-anchor="middle" style="font-size:10px">NOT</text>';
  if (t === "p" || t === "n") s = `<path class="l" d="M0 36H30"/><path class="r" d="M52 36H82"/><path class="k" d="M35 25Q27 36 35 47M47 25Q55 36 47 47"/><text class="sr" x="41" y="40" text-anchor="middle">${t.toUpperCase()}</text>`;
  if (COIL[t]) s = '<path class="l" d="M0 36H29"/><path class="k" d="M36 24Q27 36 36 48M46 24Q55 36 46 48"/>' + (t !== "coil" ? `<text class="sr" x="41" y="40" text-anchor="middle">${t === "set" ? "S" : "R"}</text>` : "");
  const sn = e.a ? (symName(e.a) ? e.a : e.a) : "";
  const parsed = parseOp(e.a); let ad = "";
  if (parsed && parsed.k === "bit") ad = `${parsed.ar}${parsed.b}.${parsed.x}`;
  if (ad && normAddr(e.a) === ad) ad = "";
  if (ad) s += `<text class="ad" x="41" y="62" text-anchor="middle">${ad}</text>`;
  return `<svg viewBox="0 0 82 64">${s}</svg>`;
}
function renderEditor() {
  datalist(); renderTabs(); renderIface(); refreshCallOpts();
  const box = $("nets"); box.innerHTML = ""; dom = [];
  const b = blk(), ctx = b.nome !== "OB1" ? { iface: b.iface } : null;
  b.nets.forEach((n, i) => {
    const wrap = document.createElement("div"); wrap.className = "net";
    const edit = MODO === "desafio";
    wrap.innerHTML = `<div class="net-h"><span class="net-t">Network ${i + 1}${n.t ? " : " + esc(n.t) : ""}</span>${edit ? `<span>
      <button class="mini ed" data-act="addrow">+ linha</button><button class="mini ed" data-act="delrow"${n.rows <= 1 ? " disabled" : ""}>− linha</button>
      <button class="mini ed" data-act="up"${i === 0 ? " disabled" : ""}>↑</button><button class="mini ed danger" data-act="delnet"${b.nets.length <= 1 ? " disabled" : ""}>Excluir</button></span>` : ""}</div>
      ${n.c ? `<p class="net-c">${esc(n.c)}</p>` : ""}
      <div class="nwrap"><div class="lgrid" style="width:${RAIL + n.cols * W + 8}px;height:${TOP + n.rows * H}px"><div class="rail" style="top:${TOP + 6}px"></div></div></div>`;
    if (edit) wrap.querySelector(".net-h").addEventListener("click", ev => {
      const bt = ev.target.closest("button"); if (!bt || STATE.running) return;
      const a = bt.dataset.act;
      if (a === "addrow") { n.rows++; n.cells.push(Array(n.cols).fill(null)); n.links.push(Array(n.cols).fill(false)); }
      if (a === "delrow" && n.rows > 1) {
        const last = n.rows - 1, occ = occupancy(n, prog);
        if (n.cells[last].some(Boolean) || occ[last].some(Boolean)) return toast("A última linha não está vazia. Apague os elementos dela antes.");
        n.rows--; n.cells.pop(); n.links.pop(); n.links[n.rows - 1].fill(false);
      }
      if (a === "up" && i > 0) { b.nets.splice(i - 1, 0, b.nets.splice(i, 1)[0]); }
      if (a === "delnet") b.nets.splice(i, 1);
      changed();
    });
    const g = wrap.querySelector(".lgrid");
    const occ = occupancy(n, prog);
    const D = { cells: [], links: [], ads: [], ops: [], boxes: [] };
    for (let r = 0; r < n.rows; r++) {
      D.cells[r] = []; D.links[r] = []; D.ads[r] = []; D.ops[r] = [];
      for (let c = 0; c < n.cols; c++) {
        const e = n.cells[r][c], oc = occ[r][c];
        const d = document.createElement("div");
        const isBoxCell = !!oc;
        d.className = "cell" + (e || isBoxCell ? "" : " empty") + (c === n.cols - 1 ? " cc" : "") + (e && COIL[e.t] ? " cl" : "") + (isBoxCell ? " occ" : "");
        d.style.left = RAIL + c * W + "px"; d.style.top = TOP + r * H + "px";
        if (e && !isBoxCell && e.t !== "box") {
          d.innerHTML = cellSVG(e);
          if (NEEDS_OP[e.t]) {
            const kind = COIL[e.t] || e.t === "p" || e.t === "n" ? "wbit" : "bit";
            const inp = opInput(e.a, kind, ctx, v => { e.a = v; changed(true); });
            d.appendChild(inp); D.ops[r][c] = inp;
          }
        }
        if (edit) d.addEventListener("click", ev => onCell(n, r, c, ev, d));
        g.appendChild(d);
        D.cells[r][c] = d; D.ads[r][c] = d.querySelector(".ad");
        if (n.links[r][c] && r < n.rows - 1) {
          const l = document.createElement("div"); l.className = "lnk";
          l.style.left = RAIL + (c + 1) * W - 1.5 + "px"; l.style.top = TOP + r * H + 36 - 1.5 + "px"; l.style.height = H + 3 + "px";
          g.appendChild(l); D.links[r][c] = l;
        }
      }
    }
    // Caixas
    for (let r = 0; r < n.rows; r++) for (let c = 0; c < n.cols; c++) {
      const oc = occ[r][c]; if (!oc || oc.r !== r || oc.c !== c) continue;
      const { e, def, L } = oc;
      const bx = document.createElement("div"); bx.className = "box";
      const x0 = RAIL + c * W + 12, y0 = TOP + r * H + 14, bw = L.cols * W - 24, bh = L.rows * H - 22;
      Object.assign(bx.style, { left: x0 + "px", top: y0 + "px", width: bw + "px", height: bh + "px" });
      const title = def.title || e.b;
      bx.innerHTML = `<div class="bt">${esc(title)}</div>`;
      const BD = { el: bx, stubs: [], info: null, outs: [] };
      if (def.num) {
        const nd = document.createElement("div"); nd.className = "bn";
        nd.appendChild(opInput(e.num, def.num === "T" ? "tim" : def.num === "C" ? "cnt" : "db", ctx, v => { e.num = v; changed(true); }));
        bx.appendChild(nd);
      }
      def.pins.forEach((p, j) => {
        const yy = j * H + 36 - 14 - 7;
        if (p[0]) { const pl = document.createElement("div"); pl.className = "pin l"; pl.style.top = yy + "px"; pl.textContent = p[0]; bx.appendChild(pl); }
        if (p[1] === "w") { const st = document.createElement("div"); st.className = "stub"; st.style.top = (j * H + 36 - 14 - 1) + "px"; bx.appendChild(st); BD.stubs[j] = st; }
        else {
          const f = document.createElement("div"); f.className = "pf lf"; f.style.top = (yy - 4) + "px";
          f.style.left = Math.max(24, p[0].length * 6.5 + 8) + "px";
          e.v = e.v || {};
          f.appendChild(opInput(e.v[p[0]], optPin(def, p[0]) ? "numopt" : "num", ctx, v => { e.v[p[0]] = v; changed(true); }));
          bx.appendChild(f);
        }
      });
      def.outs.forEach((name, k) => {
        const rr = L.outRows[k], yy = rr * H + 36 - 14 - 7;
        const pl = document.createElement("div"); pl.className = "pin r"; pl.style.top = yy + "px"; pl.textContent = name; bx.appendChild(pl);
        const f = document.createElement("div"); f.className = "pf rf"; f.style.top = (yy - 4) + "px"; f.style.right = (name.length * 6.5 + 8) + "px";
        e.v = e.v || {};
        const inp = opInput(e.v[name], "outopt", ctx, v => { e.v[name] = v; changed(true); });
        f.appendChild(inp); bx.appendChild(f); BD.outs.push([name, inp]);
      });
      const info = document.createElement("div"); info.className = "val"; info.style.right = "6px"; info.style.bottom = "2px"; bx.appendChild(info); BD.info = info;
      const os = document.createElement("div"); os.className = "stub out"; os.style.top = (36 - 14 - 1) + "px"; bx.appendChild(os); BD.ostub = os;
      g.appendChild(bx);
      // linhas de entrada/saída principais
      D.boxes.push({ r, c, BD, L });
    }
    dom.push(D);
    box.appendChild(wrap);
  });
  renderWarnings();
  renderVars();
}
function onCell(n, r, c, ev, d) {
  if (STATE.running) { toast("CPU em RUN: passe para STOP para editar."); return; }
  const last = n.cols - 1, occ = occupancy(n, prog), oc = occ[r][c];
  if (tool === "erase") {
    if (oc) n.cells[oc.r][oc.c] = null; else n.cells[r][c] = null;
    return changed();
  }
  if (tool === "link") {
    const x = ev.clientX - d.getBoundingClientRect().left;
    let cc = (x < W * 0.4 && c > 0) ? c - 1 : c;
    if (c === last) cc = last - 1;
    if (r === n.rows - 1) { toast("Não há linha abaixo. Use “+ linha” primeiro."); return; }
    n.links[r][cc] = !n.links[r][cc];
    return changed();
  }
  if (oc) { toast("Essa célula pertence a um bloco. Use Apagar para removê-lo."); return; }
  if (tool === "box") {
    let cell;
    if (boxType.startsWith("CALL:")) cell = { t: "box", b: "CALL", fc: boxType.slice(5), v: {} };
    else { const def = BOX[boxType]; cell = { t: "box", b: boxType, v: {}, num: def.num ? (def.num === "DB" ? "DB1" : def.num + "0") : undefined }; }
    const def = boxDef(cell, prog), L = boxLayout(def);
    if (c === 0) { toast("Deixe a primeira coluna para um contato ou um fio que leve o sinal até o bloco."); return; }
    if (c + L.cols > last) { toast("Não cabe aqui: o bloco ocupa 3 colunas e não pode chegar à coluna das bobinas."); return; }
    while (r + L.rows > n.rows) { n.rows++; n.cells.push(Array(n.cols).fill(null)); n.links.push(Array(n.cols).fill(false)); }
    const occ2 = occupancy(n, prog);
    for (let i = 0; i < L.rows; i++) for (let j = 0; j < L.cols; j++) if (n.cells[r + i][c + j] || occ2[r + i][c + j]) { toast("Há elementos no espaço do bloco. Libere as células antes."); return; }
    n.cells[r][c] = cell;
    return changed();
  }
  if (COIL[tool] && c !== last) { toast("Bobinas, Set e Reset ficam na última coluna."); return; }
  if (!COIL[tool] && c === last) { toast("A última coluna é só para bobinas, Set e Reset."); return; }
  const e = n.cells[r][c];
  const keep = e && e.a && NEEDS_OP[tool] && NEEDS_OP[e.t];
  n.cells[r][c] = { t: tool, a: keep ? e.a : "" };
  changed();
}
function changed(soft) {
  save();
  if (!soft) renderEditor(); else { renderWarnings(); renderVars(); }
  if (lastTest && $("rStale")) $("rStale").hidden = false;
}
function renderWarnings() {
  const w = $("warns"); if (!w) return;
  const out = [], coils = {};
  let miss = 0, anyCoil = false;
  for (const b of prog.blocos) {
    const ctx = b.nome !== "OB1" ? { iface: b.iface } : null;
    for (const n of b.nets) {
      const occ = occupancy(n, prog);
      for (let r = 0; r < n.rows; r++) for (let c = 0; c < n.cols; c++) {
        const e = n.cells[r][c]; if (!e) continue;
        if (e.t === "box") { const def = boxDef(e, prog); if (!def) continue; if (def.num && !validOp(e.num, def.num === "T" ? "tim" : def.num === "C" ? "cnt" : "db", ctx)) miss++; for (const p of def.pins) if (p[1] === "v" && !validOp((e.v || {})[p[0]], optPin(def, p[0]) ? "numopt" : "num", ctx)) miss++; for (const o of def.outs) if (!validOp((e.v || {})[o], "outopt", ctx)) miss++; continue; }
        if (occ[r][c]) continue;
        if (NEEDS_OP[e.t] && !validOp(e.a, COIL[e.t] || e.t === "p" || e.t === "n" ? "wbit" : "bit", ctx)) miss++;
        if (COIL[e.t]) anyCoil = true;
        if (e.t === "coil" && e.a && b.nome === "OB1") { const k = normAddr(SYMS[e.a.toUpperCase()] || e.a); coils[k] = (coils[k] || 0) + 1; }
      }
    }
  }
  if (miss) out.push(`${miss} campo(s) sem endereço ou com endereço inválido (em vermelho).`);
  for (const a in coils) if (coils[a] > 1) out.push(`Bobina dupla: “${symName(a) || a}” aparece em ${coils[a]} bobinas. Só a última vale.`);
  if (!anyCoil && !prog.blocos.some(b => b.nets.some(n => n.cells.some(row => row.some(e => e && e.t === "box"))))) out.push("Ainda não há nenhuma bobina no programa.");
  w.innerHTML = out.map(x => `<span class="warn">${esc(x)}</span>`).join("");
}
function renderVars() {
  const v = $("vars"); if (!v) return;
  const nums = CASO.simbolos.filter(s => { const o = parseOp(s[1]); return o && o.k === "num" && o.ar === "M"; });
  v.hidden = !nums.length;
  v.dataset.list = JSON.stringify(nums.map(s => [s[0], s[1], (s[2] || "").toUpperCase()]));
}
function updateVars() {
  const v = $("vars"); if (!v || v.hidden || !v.dataset.list) return;
  const list = JSON.parse(v.dataset.list);
  v.innerHTML = list.map(([n, a, t]) => { const o = parseOp(a); const real = /REAL|DWORD/.test(t) && o.sz === 4; const val = getNum(STATE.mem, o, real); return `<span>${esc(n)} (${esc(normAddr(a))}) = <b>${real ? val.toFixed(1) : val}</b></span>`; }).join("");
}
function updateMonitor() {
  const run = STATE.running || MODO === "demo";
  const b = blk(), mons = STATE.mon[b.nome] || [];
  const ctx = b.nome !== "OB1" ? { iface: b.iface, params: {} } : null;
  b.nets.forEach((n, i) => {
    const D = dom[i], m = run ? mons[i] : null; if (!D) return;
    for (let r = 0; r < n.rows; r++) for (let c = 0; c < n.cols; c++) {
      const d = D.cells[r][c];
      d.classList.toggle("pi", !!(m && m.pi && m.pi[r][c]));
      d.classList.toggle("po", !!(m && m.po && m.po[r][c]));
      const e = n.cells[r][c];
      if (e && D.ops[r][c] && b.nome === "OB1") { const o = parseOp(e.a); D.ops[r][c].classList.toggle("on", run && isBitOp(o) && getBit(STATE.mem, o)); }
      const l = D.links[r][c]; if (l) l.classList.toggle("on", !!(m && m.node && m.node[r][c]));
    }
    for (const bx of D.boxes) {
      const bm = m && m.box ? m.box[`${bx.r},${bx.c}`] : null;
      bx.BD.el.classList.toggle("on", !!(bm && bm.out));
      bx.BD.ostub.classList.toggle("on", !!(bm && bm.out));
      bx.BD.stubs.forEach((s, j) => s && s.classList.toggle("on", !!(bm && bm.pins[j])));
      bx.BD.info.textContent = bm && bm.info ? bm.info : "";
    }
  });
}

/* ---------- Mensagem ---------- */
let lastMsg = "";
function renderBanner(io) {
  let msg = null;
  if (MODO === "desafio" && !STATE.running) msg = { cls: "", t: "CPU em STOP", b: "As saídas ficam desligadas. Monte o programa e passe para RUN para testar." };
  if (PLC() && !(STATE.plc && STATE.plc.ok)) msg = { cls: "warn", t: "Sem dados da CPU", b: "Abra esta página pela Planta Virtual S7 e conecte ao CLP pelo adaptador MPI." };
  if (!msg && CASO.planta && CASO.planta.mensagem) msg = CASO.planta.mensagem(STATE.planta, io);
  if (!msg) msg = { cls: "", t: PLC() ? "CLP conectado" : "CPU em RUN", b: "Acione o painel e acompanhe a máquina." };
  const key = JSON.stringify(msg);
  if (key === lastMsg) return;
  lastMsg = key;
  $("banner").className = "banner " + (msg.cls || "");
  $("bnT").textContent = msg.t; $("bnB").textContent = msg.b;
  const bt = $("bnBtn");
  bt.hidden = !msg.botao || MODO === "plc";
  if (msg.botao) { bt.textContent = msg.botao; bt.onclick = () => { if (CASO.planta.botao) CASO.planta.botao(STATE.planta, io); lastMsg = ""; }; }
}

/* ---------- CPU ---------- */
function setMode(run) {
  STATE.running = run;
  const m = STATE.mem;
  m.u8.Q.fill(0); m.u8.PQ.fill(0);
  if (run) { m.u8.M.fill(0); m.T = {}; m.C = {}; m.DB = {}; m.first = true; }
  STATE.mon = {};
  $("editor").classList.toggle("is-run", run);
  document.querySelectorAll("[data-mode]").forEach(b => b.setAttribute("aria-pressed", (b.dataset.mode === "run") === run));
  renderEditor();
  lastMsg = "";
}

/* ---------- Modo CLP real (Planta Virtual S7) ---------- */
function plcPoll() {
  // Lê da CPU as memórias pedidas pelo cenário e todas as memórias da tabela de símbolos
  const lista = new Set((CASO.leituras || []).map(s => normAddr(CASO.simbolos.find(x => x[0] === s)?.[1] || s)));
  memSyms().forEach(x => lista.add(normAddr(x[1])));
  const extra = [...lista].join(",");
  // Sensores virtuais: a máquina da tela manda o estado de cada sensor para MB100/MB101
  let w = "";
  const sv = MODO === "plcv" ? sensoresV() : [];
  if (sv.length) {
    const bytes = { 100: 0, 101: 0 };
    sv.forEach(x => { if (getBit(STATE.mem, parseOp(`I${x.byte}.${x.bit}`))) bytes[x.vbyte] |= 1 << x.bit; });
    w = "&w=" + encodeURIComponent(`100:${bytes[100]},101:${bytes[101]}`);
  }
  fetch("/io?m=" + encodeURIComponent(extra) + w, { cache: "no-store" }).then(r => r.json()).then(d => {
    STATE.plc = d;
    const m = STATE.mem;
    // Os bits dos sensores virtuais ficam com o valor da máquina da tela, e não o da entrada física
    const keep = sv.map(x => [x.byte, x.bit, (m.u8.I[x.byte] >> x.bit) & 1]);
    if (d.I) d.I.forEach((v, i) => m.u8.I[124 + i] = v);
    keep.forEach(([b, bit, v]) => { m.u8.I[b] = v ? m.u8.I[b] | (1 << bit) : m.u8.I[b] & ~(1 << bit); });
    if (d.Q) d.Q.forEach((v, i) => m.u8.Q[124 + i] = v);
    if (d.PIW) for (const a in d.PIW) m.dv.PI.setInt16(+a, d.PIW[a]);
    if (d.M) for (const a in d.M) d.M[a].forEach((v, i) => m.u8.M[+a + i] = v);
    const st = $("plcStat"); st.className = "stat " + (d.ok ? "on" : "err"); $("plcTxt").textContent = d.msg || (d.ok ? "Conectado" : "Desconectado");
  }).catch(() => { STATE.plc = null; const st = $("plcStat"); st.className = "stat err"; $("plcTxt").textContent = "Planta Virtual S7 não encontrada"; })
    .finally(() => setTimeout(plcPoll, 100));
}

/* ---------- Início ---------- */
function initSyms() { SYMS = {}; for (const [n, a] of CASO.simbolos) SYMS[n.toUpperCase()] = normAddr(a); }
CLP._prep = () => { initSyms(); return { caso: CASO, sol: SOL }; };
CLP.iniciar = function (modo) {
  // Sensores virtuais só fazem sentido nos cenários que têm sensores
  if (modo === "plcv" && !CASO.controles.some(c => c.tipo === "sensor")) modo = "plc";
  MODO = modo;
  initSyms();
  document.title = CASO.titulo + (modo === "demo" ? " · demonstração" : modo === "plc" || modo === "plcv" || modo === "sim" ? " · Planta Virtual" : "");
  document.body.innerHTML = pageHTML();
  if (modo === "demo" || modo === "sim") { prog = JSON.parse(JSON.stringify(SOL)); STATE.running = true; }
  else if (modo === "desafio") prog = load();
  else prog = { blocos: [{ nome: "OB1", nets: [] }] };
  for (const c of CASO.controles) { if (c.tipo === "analogico") STATE.ctl[c.s] = c.ini; if (c.tipo === "chave" && c.ini) STATE.ctl[c.s] = true; }
  STATE.planta = CASO.planta && CASO.planta.estado ? CASO.planta.estado() : {};
  buildPanel(); buildWiring(); buildLeds();
  if ($("pvInfo")) {
    const dlg = $("pvDlg");
    $("pvInfo").addEventListener("click", () => dlg.showModal());
    $("pvX").addEventListener("click", () => dlg.close());
    dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
  }
  let plantUpdate = null;
  if (CASO.planta && CASO.planta.desenha) {
    const ps = $("plant"); const vb = CASO.planta.vb || [760, 400];
    ps.setAttribute("viewBox", `0 0 ${vb[0]} ${vb[1]}`);
    plantUpdate = CASO.planta.desenha(ps, CLP.D);
  }
  if (modo === "sim") { /* sem editor: o programa de referência roda escondido */ }
  else if (!PLC()) {
    buildPalette(); renderEditor();
    if (modo === "demo") $("editor").classList.add("is-run");
    document.querySelectorAll("[data-mode]").forEach(b => b.addEventListener("click", () => setMode(b.dataset.mode === "run")));
    if (modo === "desafio") {
      $("addNet").addEventListener("click", () => { if (STATE.running) return; blk().nets.push(newNet()); changed(); });
      $("bClear").addEventListener("click", () => {
        const b = $("bClear");
        if (STATE.running) return toast("Passe a CPU para STOP antes.");
        if (!b.classList.contains("armed")) { b.classList.add("armed"); b.textContent = "Clique de novo para apagar"; setTimeout(() => { b.classList.remove("armed"); b.textContent = "Apagar tudo"; }, 3000); return; }
        prog = { blocos: [{ nome: "OB1", nets: [newNet(), newNet()] }] }; curBlock = "OB1"; b.classList.remove("armed"); b.textContent = "Apagar tudo"; changed();
      });
      $("bTest").addEventListener("click", () => {
        lastTest = runTests(JSON.parse(JSON.stringify(prog)));
        const ok = lastTest.filter(t => t.ok).length;
        $("rList").innerHTML = lastTest.map(t => `<li class="${t.ok ? "" : "fail"}"><i>${t.ok ? "✓" : "✗"}</i><b>${esc(t.nome)}</b>${t.ok ? "" : `<span>${esc(t.dica)}</span>`}</li>`).join("");
        const s = $("rSum");
        s.textContent = ok === lastTest.length ? "Programa aprovado: todos os requisitos atendidos." : `${ok} de ${lastTest.length} requisitos atendidos.`;
        s.className = "sum" + (ok === lastTest.length ? " ok" : "");
        $("rStale").hidden = true; $("results").hidden = false;
        $("results").scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    }
  } else plcPoll();
  let last = performance.now();
  const frame = now => {
    const dt = Math.min(100, now - last); last = now;
    const io = makeIO(STATE.mem, STATE.ctl);
    if (!PLC()) {
      controlInputs(STATE.ctl, STATE.mem);
      if (CASO.planta && CASO.planta.passo) CASO.planta.passo(STATE.planta, io, dt);
      if (STATE.running) execute(prog, STATE.mem, dt, STATE.mon);
    } else if (CASO.planta && CASO.planta.passo) CASO.planta.passo(STATE.planta, io, dt);
    if (modo === "demo" || modo === "desafio") { updateMonitor(); updateVars(); }
    renderPanel(io);
    for (const f of wireBinds) f();
    if (plantUpdate) plantUpdate(STATE.planta, io);
    renderLeds(); renderBanner(io);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
};

/* ============================ Construtor de networks (soluções) ============================ */
// Itens: ["no"|"nc", r, c, op] · ["not", r, c] · ["p"|"n", r, c, mem] · ["w", r, c1, c2]
//        ["w", r, c1] (fio até a coluna antes das bobinas) · ["coil"|"set"|"rst", r, op] · ["box", r, c, tipo, {num, PINO: op}] · ["call", r, c, "FC1", {PARAM: op}]
//        ["L", r, c] (ramo na borda direita da coluna c, de r até r+1) · ["L", r1, c, r2]
CLP.N = function (t, c, rows, items) {
  const n = newNet(rows); n.t = t; n.c = c || "";
  const last = n.cols - 1;
  for (const it of items) {
    const [ty, r] = it;
    if (ty === "w") { const c2 = it[3] == null ? last - 1 : Math.min(it[3], last - 1); for (let k = it[2]; k <= c2; k++) n.cells[r][k] = { t: "w", a: "" }; }
    else if (ty === "coil" || ty === "set" || ty === "rst") n.cells[r][last] = { t: ty, a: it[2] };
    else if (ty === "box") { const o = it[4] || {}; const v = {}; for (const k in o) if (k !== "num") v[k] = o[k]; n.cells[r][it[2]] = { t: "box", b: it[3], num: o.num, v }; }
    else if (ty === "call") n.cells[r][it[2]] = { t: "box", b: "CALL", fc: it[3], v: it[4] || {} };
    else if (ty === "L") { const r2 = it[3] != null ? it[3] : r + 1; for (let k = r; k < r2; k++) n.links[k][it[2]] = true; }
    else n.cells[r][it[2]] = { t: ty, a: it[3] || "" };
  }
  return n;
};
CLP.newNet = newNet;

/* ============================ Desenhos comuns das plantas ============================ */
const D = CLP.D = {};
D.motor = function (g, cx, cy, R, label = "M 3~") {
  for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12; svg(g, "line", { x1: cx + Math.cos(a) * (R - 4), y1: cy + Math.sin(a) * (R - 4), x2: cx + Math.cos(a) * (R + 10), y2: cy + Math.sin(a) * (R + 10), "stroke-width": 5, style: "stroke:var(--fin)" }); }
  const id = "mg" + Math.random().toString(36).slice(2, 7);
  const defs = svg(g, "defs"); const gr = svg(defs, "linearGradient", { id, x1: 0, y1: 0, x2: 1, y2: 1 });
  svg(gr, "stop", { offset: 0, style: "stop-color:var(--metal-a)" }); svg(gr, "stop", { offset: 1, style: "stop-color:var(--metal-b)" });
  svg(g, "circle", { cx, cy, r: R, fill: `url(#${id})` });
  const r2 = R * 0.62; svg(g, "circle", { cx, cy, r: r2, style: "fill:var(--rotor)" });
  const rot = svg(g, "g");
  for (let k = 0; k < 6; k++) { const a0 = k * Math.PI / 3, a1 = a0 + 0.45, rr = r2 - 5; svg(rot, "path", { d: `M0 0L${rr * Math.cos(a0)} ${rr * Math.sin(a0)}A${rr} ${rr} 0 0 1 ${rr * Math.cos(a1)} ${rr * Math.sin(a1)}Z`, style: "fill:var(--blade)" }); }
  svg(rot, "circle", { r: R * 0.14, fill: "#5a626c" }); svg(rot, "rect", { x: -3, y: -R * 0.14, width: 6, height: 7, style: "fill:var(--coil)" });
  if (label) svg(g, "text", { x: cx, y: cy + R - 14, "text-anchor": "middle", fill: "#fff", style: "font:700 15px var(--font-body)" }, label);
  return { set: ang => rot.setAttribute("transform", `translate(${cx} ${cy}) rotate(${ang})`) };
};
D.lamp = function (g, cx, cy, r, label, cor = "#ffd54a") {
  const glow = svg(g, "circle", { cx, cy, r: r + 7, style: `fill:${cor};opacity:0` });
  const c = svg(g, "circle", { cx, cy, r, "stroke-width": 2, style: "stroke:var(--ink);fill:var(--led-off)" });
  svg(g, "path", { d: `M${cx - r * .6} ${cy - r * .6}L${cx + r * .6} ${cy + r * .6}M${cx + r * .6} ${cy - r * .6}L${cx - r * .6} ${cy + r * .6}`, "stroke-width": 1.4, style: "stroke:rgba(0,0,0,.35)" });
  if (label) svg(g, "text", { x: cx, y: cy + r + 18, "text-anchor": "middle", class: "pm" }, label);
  return { set: on => { c.style.fill = on ? cor : "var(--led-off)"; glow.style.opacity = on ? .35 : 0; } };
};
D.text = (g, x, y, t, cls = "pm", anchor = "middle") => svg(g, "text", { x, y, "text-anchor": anchor, class: cls }, t);
D.rotate = (s, speed, dt) => { s.ang = ((s.ang || 0) + speed * 420 * dt / 1000) % 360; return s.ang; };
D.approach = (v, target, dt, tau) => v + (target - v) * Math.min(1, dt / tau);
D.fan = function (g, cx, cy, R) {
  svg(g, "circle", { cx, cy, r: R, "stroke-width": 3, style: "fill:var(--idle-bg);stroke:var(--steel-d)" });
  const rot = svg(g, "g");
  for (let k = 0; k < 5; k++) { svg(rot, "path", { d: `M0 0C${R * .2} ${-R * .35} ${R * .55} ${-R * .45} ${R * .8} ${-R * .25}C${R * .55} ${-R * .05} ${R * .25} ${R * .02} 0 0Z`, transform: `rotate(${k * 72})`, style: "fill:var(--metal-a)" }); }
  svg(rot, "circle", { r: R * .16, style: "fill:var(--metal-b)" });
  return { set: a => rot.setAttribute("transform", `translate(${cx} ${cy}) rotate(${a})`) };
};
D.cylinder = function (g, x, y, len, label) {
  // Corpo horizontal, haste para a direita; pos 0..1
  svg(g, "rect", { x, y: y - 22, width: len, height: 44, rx: 6, style: "fill:var(--steel);stroke:var(--steel-d)", "stroke-width": 2 });
  const piston = svg(g, "rect", { y: y - 19, width: 12, height: 38, style: "fill:var(--metal-b)" });
  const rod = svg(g, "rect", { y: y - 6, height: 12, style: "fill:var(--blade);stroke:var(--steel-d)" });
  const head = svg(g, "rect", { y: y - 18, width: 16, height: 36, rx: 3, style: "fill:var(--metal-b)" });
  if (label) svg(g, "text", { x: x + len / 2, y: y - 30, "text-anchor": "middle", class: "pl" }, label);
  return {
    set: p => {
      const px = x + 6 + p * (len - 24);
      piston.setAttribute("x", px); rod.setAttribute("x", px + 12); rod.setAttribute("width", x + len - px - 12 + p * (len * .9));
      head.setAttribute("x", x + len + p * (len * .9));
    },
    tip: p => x + len + p * (len * .9) + 16,
  };
};
D.tank = function (g, x, y, w, h, label) {
  svg(g, "rect", { x, y, width: w, height: h, style: "fill:var(--idle-bg);stroke:var(--steel-d)", "stroke-width": 3 });
  const water = svg(g, "rect", { x: x + 2, width: w - 4, style: "fill:var(--water);opacity:.85" });
  if (label) svg(g, "text", { x: x + w / 2, y: y - 10, "text-anchor": "middle", class: "pl" }, label);
  return { set: lvl => { const hh = Math.max(0, Math.min(1, lvl)) * (h - 3); water.setAttribute("y", y + h - 1.5 - hh); water.setAttribute("height", hh); } };
};
D.pump = function (g, cx, cy, label) {
  svg(g, "circle", { cx, cy, r: 20, "stroke-width": 2, style: "fill:var(--metal-a);stroke:var(--metal-b)" });
  const rot = svg(g, "g");
  for (let k = 0; k < 4; k++) svg(rot, "path", { d: "M0 0L14 -4L14 4Z", transform: `rotate(${k * 90})`, style: "fill:var(--blade)" });
  if (label) svg(g, "text", { x: cx, y: cy + 38, "text-anchor": "middle", class: "pl" }, label);
  return { set: a => rot.setAttribute("transform", `translate(${cx} ${cy}) rotate(${a})`) };
};
D.sensorTag = function (g, x, y, label, left) {
  const b = svg(g, "rect", { x: x - 14, y: y - 7, width: 28, height: 14, rx: 7, "stroke-width": 1.5, style: "stroke:var(--ink);fill:var(--card)" });
  const d = svg(g, "circle", { cx: x + (left ? -7 : 7), cy: y, r: 3.5 });
  svg(g, "text", { x: x + (left ? -20 : 20), y: y + 4, "text-anchor": left ? "end" : "start", class: "pt" }, label);
  return { set: on => d.style.fill = on ? "#ffd54a" : "var(--led-off)" };
};
/* Circuito de potência com contatores (partida direta e reversão).
   cs: [{tag, sym, adr, map:[fase em U1,V1,W1], on: () => bool}], getters: tripped(), blink() */
D.forca = function (P, cs, opt) {
  const PH = ["L1", "L2", "L3"], PV = ["var(--l1)", "var(--l2)", "var(--l3)"], TERM = ["U1", "V1", "W1"];
  const BusY = [34, 54, 74], OutY = [296, 316, 336], KTop = 140, KBot = 232, yA = KTop + 24, yB = KTop + 66, HOP = 5;
  const binds = [], bind = (e, prop, fn) => binds.push([e, prop, fn]);
  const supply = () => !opt.tripped();
  const term = t => {
    const on = cs.filter(c => c.on());
    if (opt.tripped()) { if (on.length > 1 && new Set(on.map(c => c.map[t])).size > 1) return -2; return -1; }
    if (!on.length) return -1;
    const ph = new Set(on.map(c => c.map[t]));
    return ph.size > 1 ? -2 : [...ph][0];
  };
  const pcolor = ph => ph === -2 ? (Math.floor(opt.blink() * 4) % 2 === 0 ? "var(--bad)" : "var(--dead)") : ph < 0 ? "var(--dead)" : PV[ph];
  const vwire = (x, y1, y2, cr) => { let d = `M ${x} ${y1}`; for (const c of [...cr].sort((a, b) => a - b)) { if (c <= y1 + HOP || c >= y2 - HOP) continue; d += ` L ${x} ${c - HOP} A ${HOP} ${HOP} 0 0 1 ${x} ${c + HOP}`; } return d + ` L ${x} ${y2}`; };
  const dot = (x, y, fn) => bind(svg(P, "circle", { cx: x, cy: y, r: 4.5 }), "fill", fn);
  for (let i = 0; i < 3; i++) {
    bind(svg(P, "line", { x1: 20, y1: BusY[i], x2: 392, y2: BusY[i], "stroke-width": 3 }), "stroke", () => supply() ? PV[i] : "var(--dead)");
    bind(svg(P, "text", { x: 398, y: BusY[i] + 5, class: "pl" }, PH[i]), "fill", () => supply() ? PV[i] : "var(--muted)");
  }
  const q1 = svg(P, "text", { x: 20, y: 100, class: "pl" });
  bind(q1, "text", () => opt.tripped() ? "Q1 DESARMADO" : "Q1 armado"); bind(q1, "fill", () => opt.tripped() ? "var(--bad)" : "var(--muted)");
  const x0bus = Math.min(...cs.map(c => c.x[0])) - 12;
  for (let t = 0; t < 3; t++) {
    const ln = svg(P, "line", { x1: x0bus, y1: OutY[t], x2: 470, y2: OutY[t] });
    bind(ln, "stroke", () => pcolor(term(t))); bind(ln, "stroke-width", () => term(t) === -1 ? 2.4 : 3);
    const lb = svg(P, "text", { x: 398, y: OutY[t] - 6, class: "pl" });
    bind(lb, "text", () => { const p = term(t); return TERM[t] + (p >= 0 ? " ← " + PH[p] : p === -2 ? " CURTO" : ""); });
    bind(lb, "fill", () => { const p = term(t); return p === -1 ? "var(--muted)" : p === -2 ? "var(--bad)" : PV[p]; });
  }
  for (const k of cs) {
    const xs = k.x, x0 = xs[0] - 18, x1 = xs[2] + 14, live = () => k.on() && supply();
    for (let i = 0; i < 3; i++) {
      bind(svg(P, "path", { d: vwire(xs[i], BusY[i], KTop, BusY.filter((_, j) => j > i)), fill: "none", "stroke-width": 2.4 }), "stroke", () => supply() ? PV[i] : "var(--dead)");
      dot(xs[i], BusY[i], () => supply() ? PV[i] : "var(--dead)");
    }
    const body = svg(P, "rect", { x: x0, y: KTop, width: x1 - x0, height: KBot - KTop, rx: 8, "stroke-width": 1.5 });
    bind(body, "fill", () => k.on() ? "color-mix(in srgb, var(--coil) 12%, var(--card))" : "var(--idle-bg)");
    bind(body, "stroke", () => k.on() ? "var(--coil)" : "var(--line)");
    for (let i = 0; i < 3; i++) {
      const x = xs[i];
      bind(svg(P, "line", { x1: x, y1: KTop, x2: x, y2: yA, "stroke-width": 2.6 }), "stroke", () => supply() ? PV[i] : "var(--dead)");
      const blade = svg(P, "line", { x1: x, y1: yB, "stroke-width": 2.6, "stroke-linecap": "round" });
      bind(blade, "stroke", () => supply() ? PV[i] : "var(--dead)"); bind(blade, "x2", () => k.on() ? x : x - 14); bind(blade, "y2", () => k.on() ? yA : yA + 4);
      bind(svg(P, "line", { x1: x, y1: yB, x2: x, y2: KBot, "stroke-width": 2.6 }), "stroke", () => live() ? PV[i] : "var(--dead)");
    }
    const ym = (yA + yB) / 2;
    const cr = svg(P, "rect", { x: x0 - 74, y: ym - 14, width: 60, height: 28, rx: 5, "stroke-width": 1.5 });
    bind(cr, "fill", () => k.on() ? "var(--coil)" : "var(--card)"); bind(cr, "stroke", () => k.on() ? "var(--coil)" : "var(--muted)");
    const ct = svg(P, "text", { x: x0 - 44, y: ym + 6, "text-anchor": "middle", class: "pl", style: "font-size:18px;font-weight:700" }, k.tag);
    bind(ct, "fill", () => k.on() ? "#fff" : "var(--ink)");
    [k.sym, k.adr].forEach((t, j) => bind(svg(P, "text", { x: x0 - 44, y: ym + 32 + j * 16, "text-anchor": "middle", class: "pt", style: "font-size:13px" }, t), "fill", () => k.on() ? "var(--coil)" : "var(--muted)"));
    const dashes = [svg(P, "line", { x1: x0 - 14, y1: ym, y2: ym, "stroke-width": 1.3, "stroke-dasharray": "4 3" })];
    for (let i = 0; i < 2; i++) dashes.push(svg(P, "line", { y1: ym, y2: ym, "stroke-width": 1.3, "stroke-dasharray": "4 3" }));
    dashes.forEach((d, j) => {
      bind(d, "stroke", () => k.on() ? "var(--coil)" : "var(--muted)");
      const dx = () => k.on() ? 0 : -7;
      if (j === 0) bind(d, "x2", () => xs[0] + dx() - 5); else { bind(d, "x1", () => xs[j - 1] + dx() + 5); bind(d, "x2", () => xs[j] + dx() - 5); }
    });
    for (let i = 0; i < 3; i++) {
      const t = k.map.indexOf(i);
      const colorFn = () => term(t) === -2 && k.on() ? pcolor(-2) : live() ? PV[i] : "var(--dead)";
      bind(svg(P, "path", { d: vwire(xs[i], KBot, OutY[t], OutY.slice(0, t)), fill: "none", "stroke-width": 2.6 }), "stroke", colorFn);
      dot(xs[i], OutY[t], colorFn);
    }
  }
  const MC = { x: 640, y: 214 }, MR = 84;
  for (let i = 0; i < 3; i++) {
    const ty = MC.y - 24 + i * 24, xc = 482 + 14 * i;
    bind(svg(P, "polyline", { points: `470,${OutY[i]} ${xc},${OutY[i]} ${xc},${ty} ${MC.x - MR - 14},${ty}`, fill: "none", "stroke-width": 3, "stroke-linejoin": "round" }), "stroke", () => pcolor(term(i)));
  }
  svg(P, "rect", { x: MC.x - MR - 22, y: MC.y - 42, width: 24, height: 84, rx: 4, style: "fill:var(--metal-b)" });
  const mot = D.motor(P, MC.x, MC.y, MR);
  const arc = svg(P, "path", { fill: "none", "stroke-width": 5, "stroke-linecap": "round" });
  const head = svg(P, "path", {});
  const rpm = svg(P, "text", { x: MC.x, y: 42, "text-anchor": "middle", class: "pbig" });
  const dir = svg(P, "text", { x: MC.x, y: 66, "text-anchor": "middle", class: "pl" });
  const seq = svg(P, "text", { x: MC.x, y: 86, "text-anchor": "middle", class: "pm" });
  const extra = opt.extra ? opt.extra(P, MC, MR) : null;
  return function (speed, angle) {
    for (const [e, prop, fn] of binds) { const v = fn(); if (prop === "text") { if (e.textContent !== v) e.textContent = v; } else if (prop === "stroke" || prop === "fill") e.style[prop] = v; else e.setAttribute(prop, v); }
    mot.set(angle);
    const moving = Math.abs(speed) > 0.05, cw = speed > 0, R = MR + 24;
    arc.style.display = head.style.display = moving ? "" : "none";
    if (moving) {
      const a0 = cw ? 210 : 330, a1 = cw ? 310 : 230, p = d => [MC.x + R * Math.cos(d * Math.PI / 180), MC.y + R * Math.sin(d * Math.PI / 180)];
      const [s0, e0] = [p(a0), p(a1)], c = cw ? "var(--ok)" : "var(--noflow)";
      arc.setAttribute("d", `M ${s0[0]} ${s0[1]} A ${R} ${R} 0 0 ${cw ? 1 : 0} ${e0[0]} ${e0[1]}`); arc.style.stroke = c;
      const tg = (a1 + (cw ? 90 : -90)) * Math.PI / 180, nx = Math.cos(tg), ny = Math.sin(tg), px = -ny, py = nx;
      head.setAttribute("d", `M ${e0[0] + nx * 12} ${e0[1] + ny * 12} L ${e0[0] + px * 8} ${e0[1] + py * 8} L ${e0[0] - px * 8} ${e0[1] - py * 8} Z`); head.style.fill = c;
    }
    rpm.textContent = `${Math.round(Math.abs(speed) * 1730)} rpm`;
    dir.textContent = !moving ? "Parado" : cw ? "Sentido horário (direto)" : "Sentido anti-horário (reverso)";
    dir.style.fill = !moving ? "var(--muted)" : cw ? "var(--ok)" : "var(--noflow)";
    const p = [0, 1, 2].map(term);
    seq.textContent = p.every(v => v >= 0) ? `U1-V1-W1 recebem ${p.map(v => PH[v]).join("-")}` : "";
    if (extra) extra();
  };
};
/* Física simples do motor: velocidade -1..1 com aceleração e parada por inércia */
D.motorFisica = function (st, target, dt) {
  const s = dt / 1000;
  if (target !== 0 && Math.sign(target) !== Math.sign(st.speed) && Math.abs(st.speed) > 0.15) { st.plug = 2.5; st.speed += Math.sign(target) * s / 0.35; }
  else if (target !== 0) st.speed += (target - st.speed) * Math.min(1, s / 0.55);
  else { st.speed += (0 - st.speed) * Math.min(1, s / 1.6); if (Math.abs(st.speed) < 0.003) st.speed = 0; }
  st.speed = Math.max(-1, Math.min(1, st.speed));
  st.ang = ((st.ang || 0) + st.speed * 420 * s) % 360;
  if (st.plug > 0) st.plug -= s;
};
})();