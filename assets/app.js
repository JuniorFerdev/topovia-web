/* TopoVía · landing v2. Todo con requestAnimationFrame y transformaciones; sin bloquear el scroll. */
(() => {
'use strict';
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
const pad = (n, l) => String(n).padStart(l, '0');

let vh = 0, vw = 0, docH = 0, desk = true;
let secs = [], cur = -1, dirty = true, lenis = null;
let rulerTop = 0, rulerH = 0, rulerRight = 0;

/* ---------- elementos ---------- */
const curvas = $('#curvas'), regla = $('#regla'), ind = $('#ind'), odo = $('#odo');
const colT = $('#col-t'), pila = $('#pila'), prox = $('#prox');
const nsN = $('#ns-n'), nsT = $('#ns-t'), nsNom = $('#ns-nom');

/* ---------- odómetro ---------- */
const tiras = $$('.tira', odo);
tiras.forEach(t => { t.innerHTML = '<span>0</span><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span><span>6</span><span>7</span><span>8</span><span>9</span><span>0</span>'; });
function setOdo(v) {
  [2, 1, 0].forEach((k, i) => {
    const x = v / Math.pow(10, k), f = x - Math.floor(x);
    let pos = Math.floor(x) % 10 + (RM ? 0 : clamp((f - 0.7) / 0.3));
    tiras[i].style.transform = 'translate3d(0,' + (-pos) + 'em,0)';
  });
}

/* ---------- regla 0-100 ---------- */
function buildRuler() {
  if (!regla) return;
  $$('.tk,.tn,.ms', regla).forEach(n => n.remove());
  for (let i = 0; i <= 50; i++) {
    const t = document.createElement('div');
    t.className = 'tk' + (i % 5 === 0 ? ' g' : '');
    t.style.top = (i * 2) + '%';
    regla.appendChild(t);
    if (i % 10 === 0) {
      const n = document.createElement('div');
      n.className = 'tn'; n.style.top = (i * 2) + '%'; n.textContent = i * 2; n._y = i * 2 / 100 * rulerH;
      regla.appendChild(n);
    }
  }
  secs.forEach((s, k) => {
    const m = document.createElement('div');
    m.className = 'ms'; m.dataset.k = k;
    m.style.top = (s.P * 100) + '%';
    m.innerHTML = '<b>' + pad(k + 1, 2) + '</b>';
    m._y = s.P * rulerH;
    regla.appendChild(m);
  });
}

/* ---------- medición ---------- */
function measure() {
  vh = innerHeight; vw = innerWidth; docH = document.documentElement.scrollHeight;
  desk = vw > 1100;
  const y = scrollY;
  secs = $$('[data-sec]').map(el => {
    const r = el.getBoundingClientRect();
    return { el, id: el.id, t: el.dataset.titulo, top: r.top + y, h: r.height };
  });
  const max = Math.max(1, docH - vh);
  secs.forEach(s => { s.P = clamp(s.top / max); });
  if (regla) {
    const r = regla.getBoundingClientRect();
    rulerTop = r.top; rulerH = r.height; rulerRight = r.right;
  }
  buildRuler();
  if (nsT) nsT.textContent = pad(secs.length, 2);
  measureViews(); buildFades(); cacheMisc(); cacheCad();
  if (tObj) measureTitle(tObj);
  dirty = true;
  const k = cur; cur = -1; if (k >= 0) setActive(k);
  start();
}

/* ---------- títulos que vuelan a la regla ---------- */
let tObj = null;
function buildTitle(text) {
  const el = document.createElement('div');
  el.className = 'titulo';
  const letters = [];
  text.split(' ').forEach((w, wi, arr) => {
    const p = document.createElement('span'); p.className = 'pal';
    [...w].forEach(ch => { const l = document.createElement('span'); l.className = 'l'; l.textContent = ch; p.appendChild(l); letters.push({ el: l, ch }); });
    el.appendChild(p);
    if (wi < arr.length - 1) { el.appendChild(document.createTextNode(' ')); letters.push({ gap: true }); }
  });
  el.setAttribute('aria-hidden', 'true');
  return { el, letters, text, q: -1, a: -1 };
}
function measureTitle(o) {
  const fs = parseFloat(getComputedStyle(o.el).fontSize) || 33;
  o.fs = fs; o.r = 15 / fs;
  o.real = [];
  o.letters.forEach(L => {
    if (L.gap) { L.w = fs * 0.24; return; }
    L.cx = L.el.offsetLeft + L.el.offsetWidth / 2;
    L.cy = L.el.offsetTop + L.el.offsetHeight / 2;
    L.w = L.el.offsetWidth;
    o.real.push(L);
  });
  // posición vertical final sobre la regla, según la marca de su sección
  const total = o.letters.reduce((a, L) => a + L.w, 0) * o.r;
  let ys = rulerTop + (secs[o.k] ? secs[o.k].P : 0) * rulerH;
  const fin = rulerTop + rulerH - 6;
  if (ys + total > fin) ys = Math.max(rulerTop - 40, fin - total);
  let acc = 0;
  o.letters.forEach(L => { L.ty = ys + total - (acc + L.w / 2) * o.r; acc += L.w; });
  o.tx = rulerRight - 98;
  o.q = -1;
}
function updateTitle(o, q, P) {
  if (!o || !desk) return;
  const n = o.real.length;
  if (RM) q = 0;
  if (!RM && P > 0.995 && o.k === secs.length - 1) q = 1;
  o.qv = q;
  const key = q.toFixed(3);
  if (key === o.key) return;
  o.key = key;
  const box = o.el.getBoundingClientRect();
  const ox = box.left, oy = box.top;
  // cada letra vuela en su propia ventana de scroll: la última sale primero y nunca hay más de ~4 en el aire
  const w = Math.min(0.4, 4 / (n + 3)), g = n > 1 ? (1 - w) / (n - 1) : 0;
  o.real.forEach((L, i) => {
    const j = n - 1 - i;
    const qi = clamp((q - g * j) / w);
    const e = ease(qi);
    const rx = ox + L.cx, ry = oy + L.cy;
    const dx = o.tx - rx, dy = L.ty - ry;
    const cx = dx * 1.05 + 50, cy = dy * 0.1 - 150 - 24 * (i % 4);
    const x = 2 * (1 - e) * e * cx + e * e * dx;
    const y = 2 * (1 - e) * e * cy + e * e * dy;
    const sc = lerp(1, o.r, ease(clamp((qi - 0.55) / 0.45)));
    const ang = -450 * e;
    L.el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + ang.toFixed(1) + 'deg) scale(' + sc.toFixed(3) + ')';
    L.el.style.opacity = '1';
  });
}

function setActive(k) {
  if (k === cur) return;
  const first = cur === -1;
  cur = k;
  const s = secs[k]; if (!s) return;
  $$('.ms', regla || document).forEach(m => m.classList.toggle('act', +m.dataset.k === k));
  if (nsN) { nsN.textContent = pad(k + 1, 2); if (nsNom) nsNom.textContent = s.t; }
  if (!colT) return;
  // pila: títulos anteriores, en pequeño
  pila.innerHTML = '';
  secs.slice(Math.max(0, k - 3), k).forEach(x => { const sp = document.createElement('span'); sp.textContent = x.t; pila.appendChild(sp); });
  // índice: lo que sigue
  prox.innerHTML = '';
  secs.slice(k + 1, k + 4).forEach(x => { const sp = document.createElement('span'); sp.textContent = x.t; prox.appendChild(sp); });
  // título nuevo
  if (tObj) { const old = tObj.el; if ((tObj.qv || 0) < 1) old.remove(); else { old.classList.add('sale'); setTimeout(() => old.remove(), 300); } }
  tObj = buildTitle(s.t); tObj.k = k;
  colT.appendChild(tObj.el);
  measureTitle(tObj);
  dirty = true;
}

/* ---------- ventanas de la portada: planta, perfil y vista 3D ---------- */
const inicio = $('#inicio');
const ZM = 1.8;                       // sobremuestreo: la capa se rasteriza ya ampliada y solo se reduce
function mkVec(wrapId, overId, W0, H0, winId) {
  const vz = $(wrapId); if (!vz) return null;
  const over = $(overId), path = $(overId + ' .eje, ' + overId + ' .rasante');
  const o = { vz, over, path, win: $(winId), W0, H0, vista: vz.parentElement, items: [], pts: [], W: 0, H: 0, zoomed: false, last: -1 };
  const N = 260, L = path.getTotalLength();
  for (let i = 0; i <= N; i++) { const q = path.getPointAtLength(L * i / N); o.pts.push([q.x, q.y]); }
  const near = (x, y) => { let bi = 0, bd = 1e12; o.pts.forEach((q, i) => { const d = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (d < bd) { bd = d; bi = i; } }); return bi / N; };
  $$('.pi,.piv', over).forEach(c => { const f = near(+c.getAttribute('cx'), +c.getAttribute('cy')); o.items.push({ el: c, f }); });
  $$('.pilbl,.pivlbl,.kl', over).forEach(t => { const f = near(+t.getAttribute('x'), +t.getAttribute('y')); o.items.push({ el: t, f }); });
  return o;
}
let VP = null, VF = null, V3 = null;
function initHero() {
  VP = mkVec('#pl-vz', '#pl-over', 1600, 758, '#w-planta');
  VF = mkVec('#pf-vz', '#pf-over', 1600, 520, '#w-perfil');
  const z = $('#v3-vz');
  if (z) V3 = { vz: z, win: $('#w-3d'), k: {}, n: 0 };
  if (V3) {
    ['relleno', 'corte', 'calzada', 'berma', 'cuneta'].forEach(k => {
      V3.k[k] = { g: $('.fl[data-k="' + k + '"]', z), c: $('.fl[data-k="' + k + '"] .c', z), h: $('.fl[data-k="' + k + '"] .h', z), pt: $('.pt-' + k, z), rot: $('.rot-' + k, z), t: -1 };
    });
    V3.order = ['relleno', 'corte', 'calzada', 'berma', 'cuneta'];
  }
}
function sizeVec(o) {
  if (!o || !o.vista.clientWidth) return;
  o.W = o.vista.clientWidth; o.H = o.vista.clientHeight;
  o.vz.style.width = (o.W * ZM) + 'px'; o.vz.style.height = (o.H * ZM) + 'px';
  o.last = -1;
}
function measureViews() { sizeVec(VP); sizeVec(VF); }
function viewVec(o, cx, cy, z) {
  const s = o.W / o.W0 * z, hw = o.W / (2 * s), hh = o.H / (2 * s);
  cx = hw >= o.W0 / 2 ? o.W0 / 2 : clamp(cx, hw, o.W0 - hw);
  cy = hh >= o.H0 / 2 ? o.H0 / 2 : clamp(cy, hh, o.H0 - hh);
  const sc = z / ZM;
  o.vz.style.transform = 'translate3d(' + (o.W / 2 - cx * s).toFixed(1) + 'px,' + (o.H / 2 - cy * s).toFixed(1) + 'px,0) scale(' + sc.toFixed(4) + ')';
}
function frameVec(o, prog, zmax, p, lblZ) {
  if (!o || !o.W) return;
  const key = prog.toFixed(4) + '|' + p.toFixed(4);
  if (key === o.last) return; o.last = key;
  o.path.style.strokeDashoffset = (1 - prog).toFixed(4);
  const it = o.items; for (let i = 0; i < it.length; i++) { const on = prog >= it[i].f; if (it[i].on !== on) { it[i].on = on; it[i].el.classList.toggle('on', on); } }
  const idx = clamp(Math.round(prog * 260), 0, 260), pt = o.pts[idx];
  const zin = ease(clamp((p - 0.02) / 0.12)), zout = ease(clamp((p - 0.84) / 0.16));
  const z = lerp(1, zmax, zin * (1 - zout));
  const follow = 1 - zout;
  const hx = lerp(o.W0 / 2, pt[0], follow), hy = lerp(o.H0 / 2, pt[1], follow);
  viewVec(o, hx, hy, z);
  const zz = z > lblZ; if (zz !== o.zoomed) { o.zoomed = zz; o.win.classList.toggle('zoom', zz); }
}
const T3 = [0.1, 0.0];                 // inicio y fin de cada flecha dentro de su tramo
function frame3d(p) {
  if (!V3) return;
  const q = RM ? 9 : clamp((p - 0.22) / 0.62) * V3.order.length;
  const sc = RM ? 1 : lerp(1, 1.05, ease(clamp(p / 0.9)));
  V3.vz.style.transform = 'scale(' + sc.toFixed(4) + ')';
  V3.order.forEach((k, i) => {
    const t = clamp(q - i), K = V3.k[k], tt = t.toFixed(3);
    if (K.t === tt) return; K.t = tt;
    const f = clamp(t / 0.35), d = clamp((t - 0.25) / 0.6);
    const off = (1 - ease(d)).toFixed(3);
    K.c.style.strokeDashoffset = off; K.h.style.strokeDashoffset = off;
    K.pt.style.opacity = d > 0.02 ? 1 : 0;
    K.rot.style.opacity = ease(f).toFixed(2);
  });
}
const mapAbs = f => { const st = Math.round(249 + f * 1021); return 'K' + Math.floor(st / 1000) + '+' + pad(st % 1000, 3); };
let lastAbs = '', lastPabs = '';
function frameHero(y) {
  if (!VP || !inicio) return;
  const s = secs[0];
  const p = RM ? 1 : clamp((y - s.top) / Math.max(1, s.h - vh));
  const prog = RM ? 1 : ease(clamp((p - 0.06) / 0.62));
  frameVec(VP, prog, 2.3, RM ? 1 : p, 1.5);
  frameVec(VF, prog, 2.0, RM ? 1 : p, 1.5);
  frame3d(p);
  const lab = mapAbs(prog);
  if (lab !== lastAbs) { $('#w-abs').textContent = lab; $('#w-pabs').textContent = lab; lastAbs = lab; }
}

/* ---------- íconos que giran (sección Funciones) ---------- */
const fun = $('.funciones');
const icos = $$('.ico'), pasosLi = $$('#pasos li');
let activeIco = -1;
const NS = 'http://www.w3.org/2000/svg';
/* sección transversal que cambia de forma */
const T_X = [0, 53, 107, 160, 213, 267, 320];
const terY = (T, x) => { for (let i = 1; i < T_X.length; i++) if (x <= T_X[i]) { const t = (x - T_X[i - 1]) / (T_X[i] - T_X[i - 1]); return lerp(T[i - 1], T[i], t); } return T[6]; };
function ray(T, x0, y0, sg, cut) {
  const k = cut ? 0.75 : 1.5;
  for (let t = 0; t < 400; t += 0.5) {
    const x = x0 + sg * k * t, y = cut ? y0 - t : y0 + t;
    if (x < 0 || x > 320) return [clamp(x, 0, 320), y];
    const ty = terY(T, x);
    if (cut ? y <= ty : y >= ty) return [x, y];
  }
  return [x0, y0];
}
function lado(sg, ex, ey, T, o) {
  const pts = [[ex, ey]];
  let p = [ex, ey];
  if (o.cun) { const b = [ex + sg * 7, ey + 9], t = [ex + sg * 15, ey + 1]; pts.push(b, t); p = t; } else { pts.push(p, p); }
  if (o.ban) { const h = 26; const b1 = [p[0] + sg * 0.75 * h, p[1] - h], b2 = [b1[0] + sg * 16, b1[1]]; pts.push(b1, b2); p = b2; } else { pts.push(p, p); }
  pts.push(ray(T, p[0], p[1], sg, o.cut));
  return pts;
}
const ESTADOS = [
  { n: 'Corte', T: [70, 56, 46, 40, 46, 56, 70], r: [122, 122], L: { cut: 1 }, R: { cut: 1 } },
  { n: 'Lleno', T: [120, 132, 142, 148, 142, 132, 120], r: [112, 112], L: { cut: 0 }, R: { cut: 0 } },
  { n: 'Mixta', T: [52, 70, 98, 120, 142, 160, 170], r: [117, 123], L: { cut: 1 }, R: { cut: 0 } },
  { n: 'Con terrazas', T: [10, 20, 32, 38, 32, 20, 10], r: [132, 132], L: { cut: 1, ban: 1 }, R: { cut: 1, ban: 1 } },
  { n: 'Con cuneta', T: [70, 56, 46, 40, 46, 56, 70], r: [122, 122], L: { cut: 1, cun: 1 }, R: { cut: 1, cun: 1 } }
];
function geom(st) {
  const [yl, yr] = st.r, L = lado(-1, 125, yl, st.T, st.L), R = lado(1, 195, yr, st.T, st.R);
  const dis = [...L.slice().reverse(), ...R];
  return { dis: dis.flat(), ter: st.T.slice(), r: [yl, yr] };
}
const GEO = ESTADOS.map(geom);
const sTer = $('#s-ter'), sSuelo = $('#s-suelo'), sDis = $('#s-dis'), sC1 = $('#s-c1'), sC2 = $('#s-c2'), sCap = $('#s-cap');
let sLast = -1;
function drawSection(u) {
  const f = clamp(u, 0, 0.9999) * (GEO.length - 1), i = Math.floor(f), t = ease(f - i);
  const A = GEO[i], B = GEO[Math.min(i + 1, GEO.length - 1)];
  const dis = A.dis.map((v, j) => lerp(v, B.dis[j], t));
  const ter = A.ter.map((v, j) => lerp(v, B.ter[j], t));
  const yl = lerp(A.r[0], B.r[0], t), yr = lerp(A.r[1], B.r[1], t);
  let ps = ''; for (let j = 0; j < dis.length; j += 2) ps += dis[j].toFixed(1) + ',' + dis[j + 1].toFixed(1) + ' ';
  sDis.setAttribute('points', ps.trim());
  sTer.setAttribute('points', T_X.map((x, j) => x + ',' + ter[j].toFixed(1)).join(' '));
  const xi = dis[0], xf = dis[dis.length - 2];
  let sp = '0,200 ';
  T_X.forEach((x, j) => { if (x < xi - 1) sp += x + ',' + ter[j].toFixed(1) + ' '; });
  sp += ps;
  T_X.forEach((x, j) => { if (x > xf + 1) sp += x + ',' + ter[j].toFixed(1) + ' '; });
  sSuelo.setAttribute('points', sp + '320,200');
  sC1.setAttribute('points', `125,${yl.toFixed(1)} 195,${yr.toFixed(1)} 195,${(yr + 6).toFixed(1)} 125,${(yl + 6).toFixed(1)}`);
  sC2.setAttribute('points', `125,${(yl + 6).toFixed(1)} 195,${(yr + 6).toFixed(1)} 195,${(yr + 13).toFixed(1)} 125,${(yl + 13).toFixed(1)}`);
  const nom = ESTADOS[Math.round(f)].n;
  if (nom !== sLast) { sCap.innerHTML = '<b>' + nom + '</b>'; sLast = nom; }
}
const wheels = $$('.rueda'), gR = $$('.capa'), rod = $('#rod');
function updIcon(i, L) {
  const R = RM ? 0 : 1;
  const swing = d => 'perspective(900px) rotateY(' + ((L - 0.5) * d * 1.35 * R).toFixed(1) + 'deg)';
  if (i === 0) {
    $('#g0').style.transform = RM ? 'perspective(900px) rotateX(58deg) rotateZ(-20deg)' : 'perspective(900px) rotateX(58deg) rotateZ(' + lerp(-35, 145, L).toFixed(1) + 'deg)';
    const x = ((L * 2.2) % 1) * 280 - 20, y = (((L * 1.6) + 0.3) % 1) * 280 - 20;
    $('#auto0').setAttribute('transform', 'translate(' + x.toFixed(1) + ' 135)');
    $('#auto1').setAttribute('transform', 'translate(105 ' + y.toFixed(1) + ') rotate(90)');
  } else if (i === 1) {
    $('#g1').style.transform = swing(55);
    drawSection(L);
  } else if (i === 2) {
    $('#g2').style.transform = swing(60);
    const d = 34 * ease(clamp(L * 1.25)) * (RM ? 0.5 : 1);
    $('#cbr-p').setAttribute('transform', 'translate(0 ' + d.toFixed(1) + ')');
    $('#cbr-rod').setAttribute('y2', (150 + d).toFixed(1));
    $('#cbr-st').setAttribute('y1', (114 - d).toFixed(1));
    $('#cbr-n').setAttribute('transform', 'rotate(' + (RM ? 90 : L * 300).toFixed(1) + ' 248 86)');
  } else if (i === 3) {
    $('#g3').style.transform = swing(45);
    const rev = RM ? 6 : clamp(L * 1.1) * 6;
    gR.forEach(g => { const k = +g.dataset.k, yb = +g.dataset.yb, s = clamp(rev - k); g.setAttribute('transform', 'translate(0 ' + yb + ') scale(1 ' + s.toFixed(3) + ') translate(0 ' + (-yb) + ')'); g.style.opacity = s > 0 ? 1 : 0; });
    const top = Math.min(6, rev), yTop = 200 - 18 * top;
    const wid = 240 - 28 * top;
    const xm = 160 + Math.sin(L * 40) * Math.max(0, wid / 2 - 70) * (RM ? 0 : 1);
    const vib = RM ? 0 : Math.sin(L * 900) * 0.9;
    rod.setAttribute('transform', 'translate(' + (xm - 20).toFixed(1) + ' ' + (yTop + vib).toFixed(1) + ')');
    $('#rod-d').setAttribute('transform', 'rotate(' + (xm * 3).toFixed(1) + ' 0 -16)');
    $('#polvo').setAttribute('opacity', RM ? 0.5 : (0.35 + 0.35 * Math.sin(L * 300)).toFixed(2));
  } else if (i === 4) {
    $('#g4').style.transform = swing(40);
    const drive = RM ? 0.3 : clamp(L / 0.35);
    wheels.forEach(w => w.setAttribute('transform', 'rotate(' + (drive * 900).toFixed(1) + ' ' + w.dataset.cx + ' ' + w.dataset.cy + ')'));
    $('#vq-via').setAttribute('stroke-dashoffset', (-drive * 260).toFixed(1));
    const th = RM ? 28 : 32 * ease(clamp((L - 0.3) / 0.5));
    $('#tolva').setAttribute('transform', 'rotate(' + th.toFixed(1) + ' 405 148)');
    const a = th * Math.PI / 180, px = 232 - 405, py = 150 - 148;
    const x2 = 405 + px * Math.cos(a) - py * Math.sin(a), y2 = 148 + px * Math.sin(a) + py * Math.cos(a);
    $('#cil-b').setAttribute('x2', ((168 + x2) / 2 + 6).toFixed(1)); $('#cil-b').setAttribute('y2', ((152 + y2) / 2).toFixed(1));
    $('#cil-r').setAttribute('x2', x2.toFixed(1)); $('#cil-r').setAttribute('y2', y2.toFixed(1));
    const open = th > 14;
    $$('.pt').forEach((p, k) => { const f = ((L * 3 + k / 8) % 1); p.setAttribute('cy', (150 + f * 34).toFixed(1)); p.setAttribute('cx', (418 + k * 3 + f * 6).toFixed(1)); p.setAttribute('opacity', open && !RM ? (1 - f).toFixed(2) : 0); });
  } else if (i === 5) {
    $('#g5').style.transform = 'none';
    const th = RM ? 0 : L * Math.PI * 4, c = Math.cos(th);
    $('#sg').setAttribute('transform', 'translate(120 0) scale(' + (Math.abs(c) < 0.02 ? 0.02 : c).toFixed(3) + ' 1) translate(-120 0)');
    $('#sg-f').setAttribute('opacity', c >= 0 ? 1 : 0); $('#sg-b').setAttribute('opacity', c >= 0 ? 0 : 1);
  }
}
let rmDone = false;
function frameFun(y) {
  if (!fun) return;
  if (RM) { if (!rmDone) { rmDone = true; icos.forEach((e, k) => { e.classList.add('act'); updIcon(k, 0.5); }); pasosLi.forEach(e => e.classList.add('act')); } return; }
  const top = secs.find(s => s.el === fun).top, h = fun.offsetHeight;
  const p = clamp((y - top) / Math.max(1, h - vh));
  const seg = Math.min(p * icos.length, icos.length - 0.0001);
  const i = Math.floor(seg), L = RM ? 0.5 : seg - i;
  if (i !== activeIco) {
    activeIco = i;
    icos.forEach((e, k) => e.classList.toggle('act', k === i));
    pasosLi.forEach((e, k) => e.classList.toggle('act', k === i));
  }
  updIcon(i, L);
}

/* ---------- hojas de AutoCAD en 3D ---------- */
const pilaCad = $('#cad-pila');
let cadC = 0;
function cacheCad() { if (!pilaCad) return; const r = pilaCad.getBoundingClientRect(); cadC = r.top + scrollY + r.height / 2; }
const cadSv = pilaCad ? $$('svg', pilaCad) : [];
let cadK = '';
function frameCad(y) {
  if (!pilaCad) return;
  const u = RM ? 0.7 : clamp((vh - (cadC - y)) / vh);
  const key = u.toFixed(3); if (key === cadK) return; cadK = key;
  pilaCad.style.transform = 'rotateX(' + lerp(58, 46, u).toFixed(1) + 'deg) rotateZ(' + lerp(-30, 8, u).toFixed(1) + 'deg)';
  const gap = lerp(8, 90, u);
  cadSv.forEach((s, i) => { s.style.transform = 'translateZ(' + (i * gap).toFixed(1) + 'px)'; });
}

/* ---------- plataformas y plugins (posiciones en caché, sin leer layout por cuadro) ---------- */
const pls = $$('.pl').map(el => ({ el, c: 0 }));
function cacheMisc() {
  const y = scrollY;
  pls.forEach(p => { const r = p.el.getBoundingClientRect(); p.c = r.top + y + r.height / 2; });
}
function frameMisc(y) {
  if (RM) return;
  pls.forEach(p => {
    const u = clamp((p.c - y) / vh);
    p.el.style.setProperty('--ry', ((u - 0.5) * 50).toFixed(1) + 'deg');
    p.el.style.setProperty('--rx', ((0.5 - u) * 14).toFixed(1) + 'deg');
  });
}

/* ---------- fundido entre secciones ---------- */
const fades = [];
function buildFades() {
  fades.length = 0;
  secs.forEach(s => {
    const el = $(':scope > .escena, :scope > .f-escena, :scope > .in', s.el);
    if (el) fades.push({ s, el, sticky: /escena/.test(el.className), v: -1 });
  });
}
function frameFades(y) {
  for (const f of fades) {
    let o = 1;
    if (!RM) {
      const top = f.s.top - y, bot = top + f.s.h;
      const fin = clamp((vh * 0.97 - top) / (vh * 0.4));
      if (f.sticky) o = Math.min(fin, clamp((bot - vh * 0.38) / (vh * 0.5)));
      else o = Math.min(fin, clamp((bot - vh * 0.04) / (vh * 0.3)));
    }
    const v = Math.round(o * 100) / 100;
    if (v !== f.v) { f.v = v; f.el.style.opacity = v; }
  }
}

/* ---------- bucle principal ---------- */
function frame() {
  dirty = false;
  const y = scrollY;
  const P = clamp(y / Math.max(1, docH - vh));
  // curvas de nivel: se alejan ~5 % a lo largo de la portada
  if (curvas) {
    const s0 = secs[0];
    const range = s0 ? Math.max(vh * 0.8, s0.h - vh) : vh;
    const e = RM ? 0 : clamp(y / range);
    curvas.style.setProperty('--esc', (1 - 0.05 * e).toFixed(4));
  }
  // avance
  const v = P * 100;
  setOdo(v);
  if (regla) {
    const py = P * rulerH, yy = py.toFixed(1) + 'px';
    ind.style.setProperty('--y', yy); odo.style.setProperty('--y', yy);
    const arriba = P > 0.93; odo.classList.toggle('arriba', arriba);
    const lo = arriba ? py - 30 : py - 10, hi = arriba ? py + 8 : py + 30;
    $$('.tn,.ms', regla).forEach(el => { const oc = el._y > lo && el._y < hi; if (el._oc !== oc) { el._oc = oc; el.classList.toggle('oc', oc); } });
  }
  // sección activa
  const ref = y + vh * 0.35;
  let k = 0;
  for (let i = 0; i < secs.length; i++) if (secs[i].top <= ref) k = i;
  if (P > 0.999) k = secs.length - 1;
  setActive(k);
  const s = secs[k];
  if (s) {
    const base = k === 0 ? 0 : s.top - vh * 0.35;
    const q = k === 0 ? (y - vh * 0.05) / vh : (y - base) / Math.max(160, vh * 0.35 - 80);
    updateTitle(tObj, clamp(q), P);
  }
  frameHero(y);
  frameFun(y);
  frameCad(y);
  frameMisc(y);
  frameFades(y);
}
let running = false;
function start() { if (!running) { running = true; requestAnimationFrame(loop); } }
function req() { dirty = true; start(); }
function loop(t) {
  if (lenis) lenis.raf(t);
  if (dirty) frame();
  if (dirty || (lenis && lenis.isScrolling)) requestAnimationFrame(loop); else running = false;
}

/* ---------- anclas ---------- */
document.addEventListener('click', e => {
  const a = e.target.closest('a[href*="#"]'); if (!a) return;
  const u = new URL(a.href, location.href);
  if (u.pathname !== location.pathname || !u.hash) return;
  const el = document.getElementById(u.hash.slice(1)); if (!el) return;
  e.preventDefault();
  const off = el.classList.contains('aviso') ? -vh * 0.4 : (el.classList.contains('aviso') || el.id === 'inicio' ? 0 : -70);
  if (lenis && !RM) lenis.scrollTo(el, { offset: off }); else window.scrollTo({ top: el.getBoundingClientRect().top + scrollY + off });
  history.replaceState(null, '', u.hash);
  if (el.classList.contains('aviso')) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
});

/* ---------- arranque ---------- */
function init() {
  if (window.Lenis && !RM && !/[?&]nolenis/.test(location.search)) {
    try { lenis = new Lenis({ lerp: 0.2, smoothWheel: true, wheelMultiplier: 1.15 }); lenis.on('scroll', req); window.__lenisOn = true; } catch (e) { lenis = null; }
  }
  initHero();
  measure();
  addEventListener('scroll', req, { passive: true });
  addEventListener('resize', () => { measure(); });
  if (window.ResizeObserver) new ResizeObserver(() => { const h = document.documentElement.scrollHeight; if (h !== docH) measure(); }).observe(document.body);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  addEventListener('load', measure);
  ['wheel', 'touchstart', 'touchmove', 'keydown', 'pointerdown'].forEach(ev => addEventListener(ev, start, { passive: true }));
  start();
  window.__topovia = { measure, frame, get lenis() { return lenis; } };
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
