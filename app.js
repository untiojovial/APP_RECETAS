'use strict';
{
/* ------------------------------------------------------------------ utilidades */
const MOVIL = window.Android || null, SITIO = MOVIL ? 'este móvil' : 'este navegador'; // Android: la app que envuelve esta página
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const num = (x, d = 0) => x.toLocaleString('es-ES', { maximumFractionDigits: d, minimumFractionDigits: d, useGrouping: 'always' });
const dec = x => x.toLocaleString('es-ES', { maximumFractionDigits: 1 });
const eur = x => x.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
const suma = (a, f) => a.reduce((s, x) => s + f(x), 0), media = (a, f) => a.length ? suma(a, f) / a.length : 0;
const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'], DC = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const May = s => s[0].toUpperCase() + s.slice(1);
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fecha = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
const mas = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const dsem = d => (d.getDay() + 6) % 7, lunes = d => mas(d, -dsem(d));
const hoy = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const rango = (a, b) => { const r = []; for (let d = a; d <= b; d = mas(d, 1)) r.push(iso(d)); return r; };
const corto = d => `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)}`;
const tiempo = t => t >= 1440 ? '24 h con reposo' : t >= 60 ? `${Math.floor(t / 60)} h${t % 60 ? ' ' + t % 60 + ' min' : ''}` : `${t} min`;

const HUECOS = [['d', 'Desayuno', 1], ['c', 'Comida', 2], ['m', 'Merienda', 4], ['n', 'Cena', 8]];
const HN = Object.fromEntries(HUECOS.map(h => [h[0], h[1]]));
const NIVEL = ['', 'Fácil', 'Media', 'Difícil'];
const PLATO = { principal: 'Platos principales', entrante: 'Entrantes, sopas y ensaladas', guarnicion: 'Guarniciones', desayuno: 'Desayunos', merienda: 'Meriendas y picoteo', postre: 'Postres', salsa: 'Salsas y bases', bebida: 'Bebidas' };
const DIETAS = [[1, 'Vegetariana'], [2, 'Vegana'], [4, 'Sin gluten'], [8, 'Sin lactosa']];
const PASILLOS = [['V', 'Verduras y hortalizas'], ['F', 'Fruta'], ['C', 'Carne'], ['P', 'Pescado y marisco'], ['L', 'Lácteos, huevos y masas'], ['B', 'Panadería'], ['D', 'Despensa'], ['H', 'Bebidas'], ['E', 'Especias y sal'], ['-', 'Otros']];
const REGION = { Asia: ['Japonesa', 'China', 'Tailandesa', 'Coreana', 'Vietnamita', 'India', 'Asiática'], Latam: ['Mexicana', 'Peruana', 'Argentina', 'Colombiana', 'Venezolana', 'Chilena', 'Caribeña', 'Latinoamericana'], Medit: ['Árabe', 'Griega'] };

/* ------------------------------------------------------------------ datos */
let R = [], ALI = [], POR = new Map(), PASOS = null, CRED = null, VOCAB = null;
const carga = src => new Promise((ok, mal) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = mal; document.head.append(s); });
const foto = (r, cls = '') => `<span class="foto ${cls}" role="img" aria-label="${esc(r.n)}">${r.foto ? `<i style="background:url(${r.foto}) center/cover"></i>` : `<i data-f="${r.f}"></i>`}</span>`;
// las fotos van en láminas de seis y solo se descargan al acercarse a la pantalla
const veFoto = new IntersectionObserver(l => { for (const { isIntersecting, target: i } of l) if (isIntersecting) { const f = +i.dataset.f; i.style.cssText = `background-image:url(fotos/l${Math.floor(f / 6)}.webp);background-position:${f % 3 * 50}% ${Math.floor(f % 6 / 3) * 100}%`; veFoto.unobserve(i); } }, { rootMargin: '350px' });
new MutationObserver(l => { for (const m of l) for (const n of m.addedNodes) if (n.nodeType === 1) for (const i of n.querySelectorAll('i[data-f]')) veFoto.observe(i); }).observe(document.body, { childList: true, subtree: true });

function prepara() {
  const D = window.DATOS; ALI = D.alimentos;
  R = D.recetas.slice();
  for (const r of R) { r.k = D.cocinas[r.k]; r.c = D.cursos[r.c]; r.gr = D.grupos[r.gr]; indexa(r); }
}
function indexa(r) { // textos de búsqueda y puntuación
    r.N = ' ' + norm(r.n).replace(/[^a-z0-9ñ]+/g, ' ') + ' ';
    r.I = ' ' + norm(r.x.map(i => i[2] + ' ' + (i[3] >= 0 ? ALI[i[3]][0] : '')).join(' ')).replace(/[^a-z0-9]+/g, ' ') + ' ';
    const t = [r.k, PLATO[r.c], NIVEL[r.d], r.gr];
    if (REGION.Asia.includes(r.k)) t.push('asiatica oriental'); if (REGION.Latam.includes(r.k)) t.push('latina latinoamericana'); if (REGION.Medit.includes(r.k)) t.push('mediterranea');
    if (r.af) t.push('airfryer freidora'); if (r.t <= 20) t.push('rapida exprés'); if (r.ni <= 5) t.push('minimalista'); if (r.s >= 8) t.push('sana saludable'); if (r.eu < 1) t.push('barata economica');
    DIETAS.forEach(([b, n]) => { if (r.di & b) t.push(n); }); if (r.mia) t.push('personalizada propia mia');
    r.T = ' ' + norm(t.join(' ')).replace(/[^a-z0-9]+/g, ' ') + ' ';
    r.P = suma(r.x, i => i[4] || 0) || 1;
    r.rec = r.s * .45 + r.g * .55 + Math.min(r.v, 60) / 90 + (r.mia ? 1 : 0);
    POR.set(r.i, r);
}

/* ------------------------------------------------------------------ búsqueda */
const SIN = ['fideo noodle ramen udon soba vermicelli yakisoba', 'tallarin tagliatelle', 'patata papa', 'judia frijol alubia poroto fabe caraota habichuela frejol', 'tomate jitomate', 'gamba camaron langostino', 'maiz choclo elote jojoto',
  'aguacate palta', 'platano banana guineo cambur', 'melocoton durazno', 'cerdo puerco chancho', 'ternera res vacuno', 'boniato batata camote', 'calabacin zapallito zucchini calabacita', 'calabaza zapallo auyama ahuyama', 'guisante arveja chicharo',
  'cacahuete mani cacahuate', 'pina anana', 'fresa frutilla', 'remolacha betabel betarraga', 'champinon hongo seta', 'gofre waffle', 'tortita pancake panqueque hotcake', 'zumo jugo', 'batido licuado smoothie', 'pavo guajolote', 'mejillon choro chorito', 'calamar pota chipiron',
  'hamburguesa burger', 'espagueti spaghetti', 'macarron macaroni', 'lasana lasagna', 'bacon beicon tocineta', 'curry curri', 'yogur yogurt', 'soja soya', 'nuez nuece', 'pescado merluza bacalao salmon atun lubina dorada', 'marisco gamba mejillon almeja calamar pulpo langostino', 'airfryer freidora', 'cuscus couscous', 'arandano blueberry', 'sandwich bocadillo'].map(s => s.split(' '));
const FRASES = [[/judias? verdes?|ejotes?|chauchas?|vainitas?/g, 'judias_verdes'], [/air ?fryer|freidora de aire|freidora sin aceite|airfr\w+/g, 'airfryer'], [/leche de coco/g, 'leche_de_coco'], [/boca(ta|dillo)s?/g, 'bocadillo'], [/cous ?cous|cus cus/g, 'cuscus']];
const PARAR = new Set('de del la el los las con y e o u a al en para por un una unos unas receta recetas comida comidas plato platos que algo hacer quiero mas muy'.split(' '));
const raiz = w => w.length > 5 && /[lnrdjz]es$/.test(w) ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w;
const patron = w => {
  if (w.includes('_')) return new RegExp(' ' + (w === 'judias_verdes' ? '(judias? verdes?|ejotes?|chauchas?|vainitas?)' : w.replace(/_/g, ' ')));
  const b = raiz(w), g = new Set([b]);
  for (const s of SIN) if (s[0] === b || (s.includes(b) && !['pescado', 'marisco'].includes(s[0]))) s.forEach(x => g.add(x));
  return new RegExp(' (' + [...g].map(x => x.length <= 3 ? x + '(s|es)?(?= )' : x).join('|') + ')');
};
function analiza(q) {
  let t = norm(q); for (const [a, b] of FRASES) t = t.replace(a, b);
  const P = t.replace(/[^a-z0-9_]+/g, ' ').trim().split(' ').filter(Boolean), si = [], no = []; let di = 0;
  for (let i = 0; i < P.length; i++) {
    if (P[i] === 'sin' && P[i + 1]) { const w = P[++i]; if (w === 'gluten') di |= 4; else if (w === 'lactosa') di |= 8; else if (w === 'carne') di |= 1; else no.push(patron(w)); }
    else if (P[i] === 'sin') continue;
    else if (!PARAR.has(P[i])) si.push({ w: P[i], p: patron(P[i]), x: new RegExp(' ' + raiz(P[i]).replace(/_/g, ' ')) });
  }
  return { si, no, di };
}
function puntua(r, A) {
  if ((r.di & A.di) !== A.di) return -1;
  for (const p of A.no) if (p.test(r.N) || p.test(r.I)) return -1;
  let s = 0;
  for (const { p, x } of A.si) {
    let m = 0;
    if (p.test(r.N)) m = x.test(r.N) ? 13 : 10;
    if (p.test(r.I)) { let g = 0, n = 0; for (const i of r.x) { const t = ' ' + norm(i[2] + ' ' + (i[3] >= 0 ? ALI[i[3]][0] : '')).replace(/[^a-z0-9]+/g, ' ') + ' '; if (p.test(t)) { g += i[4] || 0; n = 1; if (x.test(t)) n = 1.6; } } m += n + 5 * Math.min(1, g / r.P * 2); }
    if (!m && p.test(r.T)) m = 3;
    if (!m) return -1; s += m;
  }
  return s;
}
function busca(q, base = R) {
  const A = analiza(q); if (!A.si.length && !A.no.length && !A.di) return base.slice();
  const o = []; for (const r of base) { const s = puntua(r, A); if (s >= 0) o.push([s + r.rec / 4, r]); }
  return o.sort((a, b) => b[0] - a[0]).map(x => x[1]);
}
function parecida(q) { // ¿Quisiste decir…? (distancia de edición sobre las palabras del recetario)
  if (!VOCAB) { const c = new Map(); for (const r of R) for (const w of new Set((r.N + r.I).split(' '))) if (w.length > 3) c.set(w, (c.get(w) || 0) + 1); VOCAB = [...c].filter(x => x[1] > 2); }
  const d = (a, b) => { if (Math.abs(a.length - b.length) > 2) return 9; let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = c; } return p[b.length]; };
  let cambio = false;
  const o = norm(q).split(/\s+/).map(w => { if (w.length < 4 || PARAR.has(w) || VOCAB.some(v => v[0].startsWith(raiz(w)))) return w; let m = [3, 0, w]; for (const [v, n] of VOCAB) { const x = d(w, v); if (x < m[0] || (x === m[0] && n > m[1])) m = [x, n, v]; } if (m[2] !== w) cambio = true; return m[2]; }).join(' ');
  return cambio ? o : '';
}

/* ------------------------------------------------------------------ guardado: en el navegador y, si se puede, en la cuenta de la persona */
const G = { docs: {}, pend: {}, col: null, listo: false, envio: new Set(), estado: 'local', existe: new Set() };
const DISCO = MOVIL?.lee ? MOVIL : null; // en Android, archivos de la app: sin límite de espacio y sin perder lo último si se cierra de golpe
const LS = { get(k) { try { return JSON.parse(DISCO ? DISCO.lee(k) : localStorage.getItem('qc:' + k)); } catch { return null; } }, set(k, v) { try { if (DISCO) return DISCO.escribe(k, JSON.stringify(v)); localStorage.setItem('qc:' + k, JSON.stringify(v)); return true; } catch { return false; } }, del(k) { try { if (DISCO) DISCO.borra(k); else localStorage.removeItem('qc:' + k); } catch {} } };
const doc = n => G.docs[n] ??= {};
const lee = (d, c) => G.docs[d]?.[c] ?? null;
function pon(d, campos) {
  Object.assign(doc(d), campos); const p = G.pend[d] ??= {}; Object.assign(p, campos);
  LS.set('d:' + d, G.docs[d]); LS.set('indice', Object.keys(G.docs)); if (G.col || window.claude) LS.set('pend', G.pend);
  clearTimeout(pon.t); pon.t = setTimeout(envia, 700);
}
async function envia() {
  if (!G.col || !G.listo) return;
  for (const d of Object.keys(G.pend)) {
    if (G.envio.has(d)) continue;
    const lote = G.pend[d]; delete G.pend[d]; if (!Object.keys(lote).length) continue;
    G.envio.add(d); G.lote = { ...G.lote, [d]: lote };
    try {
      if (G.existe.has(d)) await G.col.doc(d).update(lote); else { await G.col.doc(d).set({ ...G.docs[d] }); G.existe.add(d); }
      G.estado = 'cuenta';
    } catch (e) {
      G.pend[d] = { ...lote, ...G.pend[d] };
      if (e?.code === 'unavailable' && (G.fallos = (G.fallos || 0) + 1) < 5) setTimeout(envia, 4000 + Math.random() * 3000); else { G.estado = e?.code === 'quota_exceeded' ? 'lleno' : 'local'; G.listo = false; }
    }
    G.envio.delete(d); delete G.lote[d]; LS.set('pend', G.pend); pieGuardado();
    if (G.listo && G.pend[d]) envia();
  }
}
function abreLocal() { for (const d of LS.get('indice') || []) { const v = LS.get('d:' + d); if (v) G.docs[d] = v; } G.pend = LS.get('pend') || {}; }
async function conecta() {
  if (!window.claude?.use) return pieGuardado();
  try {
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); const id = await user?.id(); if (!db || !id) return pieGuardado();
    if (LS.get('quien') && LS.get('quien') !== id) { for (const d of LS.get('indice') || []) LS.del('d:' + d); LS.del('indice'); LS.del('pend'); G.docs = {}; G.pend = {}; }
    { const antes = LS.get('quien'), v = !antes && LS.get('mias:local'); if (v) { LS.set('mias:' + id, { ...LS.get('mias:' + id), ...v }); LS.del('mias:local'); } LS.set('quien', id); if (antes !== id && R.length) { cargaMias(); if (vista === 'mias') pintaMias(); } }
    G.col = db.collection('data/users/' + id);
    G.col.onSnapshot(s => {
      let cambia = false; const primera = !G.listo && !s.metadata.fromCache;
      for (const x of s.docs) {
        const v = x.data(), l = doc(x.id), p = { ...G.lote?.[x.id], ...G.pend[x.id] }; if (!s.metadata.fromCache) G.existe.add(x.id);
        for (const c in v) if (!(c in p) && JSON.stringify(l[c]) !== JSON.stringify(v[c])) { l[c] = structuredClone(v[c]); cambia = true; }
        if (primera) for (const c in l) if (!(c in v)) (G.pend[x.id] ??= {})[c] = l[c];
        LS.set('d:' + x.id, l);
      }
      if (primera) { for (const d in G.docs) if (!G.existe.has(d) && Object.keys(G.docs[d]).length) G.pend[d] = { ...G.docs[d] }; G.listo = true; G.estado = 'cuenta'; envia(); pieGuardado(); }
      LS.set('indice', Object.keys(G.docs));
      if (cambia && R.length) { if (document.activeElement?.matches?.('input,select')) G.repinta = true; else pinta(); }
    }, () => { G.estado = 'local'; G.listo = false; pieGuardado(); });
  } catch { pieGuardado(); }
}
document.addEventListener('focusout', () => { if (G.repinta) { G.repinta = false; setTimeout(pinta, 50); } });
function pieGuardado() {
  $('#guardado').textContent = { cuenta: 'Tu menú, tu diario y tus favoritas se guardan en tu cuenta: los verás igual en el móvil y en el ordenador.', local: `Tu menú, tu diario y tus favoritas se guardan solo en ${SITIO}.`, lleno: 'No queda espacio en tu cuenta: los cambios nuevos se guardan solo en este navegador.' }[G.estado];
}

/* accesos cómodos */
const PREF0 = { per: 2, dieta: 0, obj: 'equilibrado', d: 1, c: 1, m: 0, n: 1, tmax: 45, af: 'si', coc: '', sin: '', kcal: 2000, basicos: 1 };
const pref = k => lee('pref', k) ?? PREF0[k];
const diaPlan = f => lee('plan-' + f.slice(0, 7), f) || {};
const ponPlan = (f, v) => pon('plan-' + f.slice(0, 7), { [f]: { d: '', c: '', m: '', n: '', ...diaPlan(f), ...v } });
const diario = f => lee('dia-' + f.slice(0, 7), f) || [];
const ponDiario = (f, v) => pon('dia-' + f.slice(0, 7), { [f]: v });
const esFav = id => !!lee('fav', id);
const planDe = fs => { const o = []; for (const f of fs) { const p = diaPlan(f); for (const [h] of HUECOS) if (p[h] && POR.has(p[h])) o.push({ f, h, r: POR.get(p[h]) }); } return o; };

/* ------------------------------------------------------------------ estado de la vista */
const V = { q: '', col: '', paso: 0, fil: {}, n: 24, modo: 'semana', ref: hoy(), dia: hoy(), compra: 'semana', c1: '', c2: '' };
{ const g = (() => { try { return JSON.parse(sessionStorage.getItem('qc:vista')); } catch { return null; } })() || window.claude?.hot?.data?.vista; if (g) Object.assign(V, g, { ref: fecha(g.ref), dia: fecha(g.dia) }); }
const guardaV = () => ({ ...V, ref: iso(V.ref), dia: iso(V.dia) });
const recuerda = () => { try { sessionStorage.setItem('qc:vista', JSON.stringify(guardaV())); } catch {} };
try { window.claude?.hot?.snapshot?.(() => ({ vista: guardaV() })); } catch {}

const COLS = [
  ['mias', 'Personalizadas', r => r.mia],
  ['air', 'Air fryer', r => r.af], ['asia', 'Asiáticas', r => REGION.Asia.includes(r.k)], ['esp', 'Españolas', r => r.k === 'Española'], ['calma', 'Para cocinar con calma', r => r.d === 3 || (r.d === 2 && r.t >= 60)],
  ['sanas', 'Las más sanas', r => r.s >= 8 && r.c !== 'salsa' && r.c !== 'bebida'], ['ricas', 'Las más votadas', r => r.v >= 25 && r.g >= 8.6], ['pasta', 'Pasta, arroz y fideos', r => r.gr === 'pasta' || r.gr === 'arroz'], ['cuchara', 'De cuchara', r => /^ (sopa|crema de|potaje|cocido|guiso|caldo de|lentejas|garbanzos|alubias|judias|fabada|estofado|cazuela|ramen|pho|crema fria|gazpacho|salmorejo|ajiaco|sancocho|pozole|locro|marmitako|callos|menestra|dal|dahl|puchero|olla|caldereta|minestrone|tom)/.test(r.N) && r.c !== 'postre'],
  ['ital', 'Italianas', r => r.k === 'Italiana'], ['latam', 'Latinoamericanas', r => REGION.Latam.includes(r.k)], ['arabe', 'Árabes y griegas', r => REGION.Medit.includes(r.k)], ['pescado', 'Pescado y marisco', r => r.gr === 'pescado'], ['legum', 'Legumbres', r => r.gr === 'legumbre'],
  ['veg', 'Vegetarianas', r => r.di & 1 && !['postre', 'bebida', 'salsa'].includes(r.c)], ['barata', 'Por menos de 1 €', r => r.eu < 1 && ['principal', 'entrante'].includes(r.c)], ['desay', 'Desayunos', r => r.m & 1], ['post', 'Postres', r => r.c === 'postre']];
const FILTROS = [
  ['coc', 'Cocina', () => [['r:Asia', 'Todas las asiáticas'], ['r:Latam', 'Todas las latinas'], ...[...new Set(R.map(r => r.k))].sort((a, b) => a.localeCompare(b, 'es')).map(k => [k, k])], (r, v) => v.startsWith('r:') ? REGION[v.slice(2)].includes(r.k) : r.k === v],
  ['cur', 'Tipo de plato', () => Object.entries(PLATO), (r, v) => r.c === v],
  ['tie', 'Tiempo', () => [[10, 'Hasta 10 min'], [15, 'Hasta 15 min'], [20, 'Hasta 20 min'], [30, 'Hasta 30 min'], [45, 'Hasta 45 min'], [60, 'Hasta 1 hora'], [-60, 'Más de 1 hora']], (r, v) => v > 0 ? r.t <= v : r.t > 60],
  ['niv', 'Nivel', () => [[1, 'Fácil'], [2, 'Media'], [3, 'Difícil']], (r, v) => r.d == v],
  ['ing', 'Ingredientes', () => [[3, '3 o menos'], [5, '5 o menos'], [8, '8 o menos'], [-9, 'Más de 8']], (r, v) => v > 0 ? r.ni <= v : r.ni > 8],
  ['die', 'Dieta', () => DIETAS, (r, v) => r.di & v],
  ['sal', 'Salud', () => [[8, '8 o más'], [7, '7 o más'], [6, '6 o más']], (r, v) => r.s >= v],
  ['ord', 'Ordenar por', () => [['s', 'Más sanas'], ['g', 'Más ricas'], ['t', 'Más rápidas'], ['e', 'Más baratas'], ['i', 'Menos ingredientes'], ['k', 'Menos calorías']], null]];
const ORDEN = { s: (a, b) => b.s - a.s || b.g - a.g, g: (a, b) => (b.g + Math.min(b.v, 40) / 100) - (a.g + Math.min(a.v, 40) / 100), t: (a, b) => a.t - b.t || a.ni - b.ni, e: (a, b) => a.eu - b.eu, i: (a, b) => a.ni - b.ni || a.t - b.t, k: (a, b) => a.kc - b.kc };
const enPaso = (r, t) => r.ni <= 5 && r.t <= t && !['bebida', 'salsa'].includes(r.c);

/* ------------------------------------------------------------------ piezas */
const COR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5S3.5 15.6 3.5 9.4A4.7 4.7 0 0 1 12 6.7a4.7 4.7 0 0 1 8.5 2.7c0 6.2-8.5 11.1-8.5 11.1Z"/></svg>';
const notas = r => `<div class="notas"><span class="sal">Salud <b>${num(r.s, 1)}</b></span><span class="sab">Sabor <b>${num(r.g, 1)}</b></span></div>`;
const tarjeta = r => `<article class="tar"><button class="abre" data-a="ver" data-id="${r.i}">${foto(r)}<h3>${esc(r.n)}</h3><span class="meta">${tiempo(r.t)} · ${NIVEL[r.d]} · ${num(r.kc)} kcal</span>${notas(r)}</button>
${r.mia ? '<span class="sello mia">Personalizada</span>' : r.af ? '<span class="sello">Air fryer</span>' : ''}<button class="cor" data-a="fav" data-id="${r.i}" aria-pressed="${esFav(r.i)}" aria-label="Favorita: ${esc(r.n)}">${COR}</button></article>`;
let tAviso; const AV = $('#aviso');
function aviso(t, deshacer) {
  const a = AV; a.innerHTML = `<span>${esc(t)}</span>${deshacer ? '<button>Deshacer</button>' : ''}`; a.hidden = false;
  const abierto = $$('dialog[open]').pop(); (abierto || document.body).append(a);
  if (deshacer) $('button', a).onclick = () => { a.hidden = true; deshacer(); };
  clearTimeout(tAviso); tAviso = setTimeout(() => { a.hidden = true; }, deshacer ? 8000 : 3500);
}

/* ------------------------------------------------------------------ vista: recetas */
function pintaRecetas() {
  if (!R.length) return;
  const h = iso(hoy()), p = diaPlan(h), s = [...h].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7);
  const buenas = R.filter(r => r.c === 'principal' && r.g >= 8.7 && r.s >= 6.5 && r.fq);
  const pl = [p.c, p.n].map(i => POR.get(i)).filter(Boolean); for (let i = 0; pl.length < 3; i++) { const r = buenas[(s * (i + 3) * 7) % buenas.length]; if (r && !pl.includes(r)) pl.push(r); }
  $('#platos').innerHTML = pl.slice(0, 3).map(r => `<button class="plato" data-a="ver" data-id="${r.i}">${foto(r)}<b>${esc(r.n)}</b></button>`).join('');
  $('#sub').textContent = `${num(R.length)} recetas con foto, nota de salud y nota de sabor.`;
  $('#ideas').innerHTML = ['Fideos', 'Pollo', 'Lentejas', 'Salmón', 'Tofu', 'Sin gluten'].map(x => `<button data-a="idea" data-q="${x}">${x}</button>`).join('');
  const usadas = new Set();
  $('#colecciones').innerHTML = `<h2 class="sec-t">Elige por dónde empezar</h2><div class="fila">${COLS.map(([id, n, f]) => { const l = R.filter(f); if (!l.length) return ''; const t = l.filter(r => r.fq && !usadas.has(r.f)).sort((a, b) => b.rec - a.rec)[0] || l[0]; usadas.add(t.f); return `<button class="col" data-a="col" data-c="${id}" aria-pressed="${V.col === id}">${foto(t)}<b>${n}</b><small>${num(l.length)} recetas</small></button>`; }).join('')}</div>`;
  $('#expres').innerHTML = `<div class="paso"><div><h2>Para salir del paso</h2><p>Cinco ingredientes o menos, sin contar sal, aceite ni especias. ¿Cuánto tiempo tienes?</p></div><div class="tiempos">${[10, 15, 20, 30].map(t => `<button data-a="paso" data-t="${t}" aria-pressed="${V.paso === t}"><span class="num">${t} min</span>${num(R.filter(r => enPaso(r, t)).length)} recetas</button>`).join('')}</div></div>`;
  $('#filtros').innerHTML = FILTROS.map(([id, n, op]) => `<label class="campo">${n}<select id="f-${id}" data-f="${id}" class="${V.fil[id] ? 'puesto' : ''}"><option value="">${id === 'ord' ? 'Recomendadas' : 'Da igual'}</option>${op().map(([v, t]) => `<option value="${v}" ${String(V.fil[id] || '') === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`).join('');
  $('#q').value = V.q; pintaLista();
}
function resultado() {
  let l = R;
  if (V.col) { const c = COLS.find(c => c[0] === V.col); if (c) l = l.filter(c[2]); }
  if (V.paso) l = l.filter(r => enPaso(r, V.paso));
  for (const [id, , , f] of FILTROS) if (f && V.fil[id]) l = l.filter(r => f(r, isNaN(V.fil[id]) ? V.fil[id] : +V.fil[id]));
  if (V.q.trim()) l = busca(V.q, l); else l = l.slice().sort((a, b) => b.rec - a.rec);
  if (V.fil.ord) l.sort(ORDEN[V.fil.ord]);
  return l;
}
function pintaLista() {
  const l = resultado(), hay = V.q.trim() || V.col || V.paso || Object.values(V.fil).some(Boolean);
  const col = COLS.find(c => c[0] === V.col)?.[1], q = V.q.trim();
  $('#cuantas').textContent = !hay ? 'Todas las recetas' : `${num(l.length)} ${l.length === 1 ? 'receta' : 'recetas'}${q ? ` con «${q}»` : ''}${col ? ` · ${col}` : ''}${V.paso ? ` · en ${V.paso} min` : ''}`;
  $('#limpiar').hidden = !hay; $('#qx').hidden = !q;
  const op = !l.length && q ? parecida(q) : '';
  $('#lista').innerHTML = l.length ? l.slice(0, V.n).map(tarjeta).join('') : `<div class="nada" style="grid-column:1/-1"><h3>No hay recetas con todo eso a la vez</h3><p>Prueba con menos palabras o quita algún filtro.</p>${op ? `<button class="btn" data-a="idea" data-q="${esc(op)}">Buscar «${esc(op)}»</button>` : ''}<button class="btn claro" data-a="limpiar">Quitar filtros</button></div>`;
  $('#mas').hidden = l.length <= V.n; $('#mas').textContent = `Ver más recetas (quedan ${num(l.length - V.n)})`;
  $$('.col').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === V.col)); $$('.paso button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.t === V.paso));
  recuerda();
}
const irALista = () => { V.n = 24; pintaLista(); $('.cab-lista').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };

/* ------------------------------------------------------------------ ficha */
let fR = 0, fId = null, volver = '';
const FRAC = [[.25, '¼'], [.33, '⅓'], [.5, '½'], [.67, '⅔'], [.75, '¾']];
const plural = (u, q) => q <= 1 || /^(g|kg|ml|l|dl|cm)$/.test(u) ? u : u.split(' ').map((w, i, t) => w === 'de' || t[i - 1] === 'de' ? w : /[aeiouáéó]$/.test(w) ? w + 's' : w + 'es').join(' ');
function cant(q, u) {
  if (q == null) return u || 'al gusto';
  if (u === 'kg' && q < 1) { q *= 1000; u = 'g'; } if (u === 'l' && q < 1) { q *= 1000; u = 'ml'; } if (u === 'g' && q >= 1000) { q /= 1000; u = 'kg'; } if (u === 'ml' && q >= 1000) { q /= 1000; u = 'l'; }
  if (u === 'g' || u === 'ml') return `${num(q >= 50 ? Math.round(q / 5) * 5 : Math.max(1, Math.round(q)))} ${u}`; if (u === 'kg' || u === 'l' || u === 'dl') return `${num(q, q % 1 ? (q * 10 % 1 > .05 && q < 3 ? 2 : 1) : 0)} ${u}`;
  if (/^pizca|^chorro/.test(u)) q = Math.max(1, Math.round(q));
  let e = Math.floor(q + .001), d = q - e, f = ''; if (d > .88) e++; else if (d >= .12) f = FRAC.reduce((a, b) => Math.abs(b[0] - d) < Math.abs(a[0] - d) ? b : a)[1];
  return `${[e ? num(e) : '', f || (e ? '' : '¼')].filter(Boolean).join(' ')} ${u ? plural(u, q) : q > 1 ? 'uds.' : 'ud.'}`;
}
const barra = (n, v, max, txt, c) => `<div class="barra"><span>${n}</span><i style="--p:${Math.max(2, Math.min(100, v / max * 100))}%;--c:${c}"></i><span class="num">${txt}</span></div>`;
function ficha(id, r2) {
  const r = POR.get(id); if (!r) return; const d = $('#ficha'); if (fId !== id) { fR = r2 || r.r; } fId = id; const k = fR / r.r, P = r.mia ? { p: r.p, t: r.tr } : PASOS?.[id], mia = lee('notas', id) || 0;
  const rap = r.t <= 10 ? 10 : r.t <= 15 ? 9 : r.t <= 20 ? 8.5 : r.t <= 30 ? 7.5 : r.t <= 45 ? 6 : r.t <= 60 ? 5 : r.t <= 120 ? 3 : 1.5, fac = [0, 9, 6, 3][r.d] - (r.ni > 10 ? 1 : 0) + (r.ni <= 4 ? 1 : 0), pre = Math.max(1, Math.min(10, 10 - r.eu * 1.5));
  const et = [r.mia ? 'Personalizada' : '', r.k === 'Casera' ? 'Cocina casera' : r.k, ...DIETAS.filter(([b]) => r.di & b && !(b === 1 && r.di & 2)).map(x => x[1]), r.al ? 'Con alcohol' : ''].filter(Boolean);
  const sim = R.filter(x => x !== r && x.i !== r.de && x.gr === r.gr && x.c === r.c && (x.k === r.k || r.k === 'Casera')).map(x => [Math.abs(x.kc - r.kc) / 200 + Math.abs(x.t - r.t) / 60 - x.rec / 2, x]).sort((a, b) => a[0] - b[0]).slice(0, 4).map(x => x[1]);
  const c = CRED?.[r.f], nota = mia ? `Tu nota: ${mia} de 5` : 'Ponle tu nota';
  const y = d.open ? d.scrollTop : 0, mismo = d.dataset.id === id; d.dataset.id = id;
  const marcados = mismo ? $$('.ing input', d).map(x => x.checked) : [];
  d.innerHTML = `<button class="cierra" data-a="cerrar" aria-label="Cerrar">✕</button><div class="fcab">${foto(r)}<div class="info"><h2>${esc(r.n)}</h2><div class="etq">${et.map(e => `<span>${esc(e)}</span>`).join('')}</div>
  <div class="datos"><div><span class="num">${tiempo(r.t)}</span>en total</div><div><span class="num">${NIVEL[r.d]}</span>nivel</div><div><span class="num">${num(r.kc)}</span>kcal por ración</div><div><span class="num">${eur(r.eu)}</span>por ración, aprox.</div>${r.af ? `<div><span class="num">${[r.af[0] ? r.af[0] + ' °C' : '', r.af[1] ? r.af[1] + ' min' : ''].filter(Boolean).join(' · ') || 'Sí'}</span>air fryer</div>` : ''}</div>
  <div class="barras">${barra('Salud', r.s, 10, num(r.s, 1), 'var(--hoja)')}${barra('Sabor', r.g, 10, num(r.g, 1), 'var(--rojo)')}${barra('Facilidad', fac, 10, num(fac), 'var(--mostaza)')}${barra('Rapidez', rap, 10, num(Math.round(rap)), 'var(--mostaza)')}${barra('Precio', pre, 10, num(Math.round(pre)), 'var(--mostaza)')}</div>
  <p class="nota-p">${r.mia ? 'El sabor es la nota que le has puesto tú.' : r.v >= 3 ? `Sabor según ${num(r.v)} votos de usuarios.` : 'Sabor estimado: aún no tiene votos suficientes.'} Salud calculada con sus ingredientes.</p></div></div>
  <div class="cuerpo"><div class="fila-b"><button class="btn" data-a="al-menu" data-id="${id}">Añadir al menú</button><button class="btn claro" data-a="comido" data-id="${id}">Me lo he comido</button><button class="btn claro" data-a="a-compra" data-id="${id}">${lee('compra', 'r_' + id) ? 'Quitar de la compra' : 'A la compra'}</button><button class="btn claro" data-a="fav" data-id="${id}" aria-pressed="${esFav(id)}">${esFav(id) ? 'Quitar de favoritas' : 'Guardar en favoritas'}</button>${r.mia ? `<button class="btn claro" data-a="editar" data-id="${id}">Editar</button><label class="btn claro">Cambiar foto<input type="file" id="foto-mia" data-id="${id}" accept="image/*" class="oculto"></label>${r.foto ? `<button class="btn claro" data-a="ajusta-mia" data-id="${id}">Ajustar foto</button>` : ''}<button class="btn claro" data-a="exporta" data-id="${id}">Exportar</button><button class="btn claro" data-a="borrar-mia" data-id="${id}">Borrar</button>` : `<button class="btn claro" data-a="personalizar" data-id="${id}">Personalizar</button>`}</div>
  <div class="estrellas"><span>${nota}</span>${[1, 2, 3, 4, 5].map(n => `<button data-a="nota" data-id="${id}" data-n="${n}" class="${n <= mia ? 'on' : ''}" aria-label="${n} de 5"><svg viewBox="0 0 24 24"><path d="m12 3 2.7 5.8 6.3.8-4.6 4.3 1.2 6.3L12 17.1l-5.6 3.1 1.2-6.3L3 9.6l6.3-.8Z"/></svg></button>`).join('')}</div>
  <div class="dos"><div><h3>Ingredientes</h3><div class="cuenta" style="margin-top:10px"><button data-a="rac" data-n="-1" aria-label="Menos raciones">−</button><span>${num(fR)} ${fR === 1 ? 'ración' : 'raciones'}</span><button data-a="rac" data-n="1" aria-label="Más raciones">+</button></div>
  <ul class="ing">${r.x.map((i, j) => `<li><label><input type="checkbox" ${marcados[j] ? 'checked' : ''}><span class="tacha">${esc(i[2])}</span><span class="cant">${i[1] === 'pizca' && ALI[i[3]]?.[1] !== 'E' ? 'al gusto' : cant(i[0] == null ? null : i[0] * k, i[1])}</span></label></li>`).join('')}</ul>
  <h3 style="margin-top:24px">Por ración</h3><table class="nut"><tbody>${[['Energía', num(r.kc) + ' kcal'], ['Proteínas', r.nu[0] + ' g'], ['Hidratos', r.nu[1] + ' g'], ['de ellos, azúcares', r.nu[4] + ' g'], ['Grasas', r.nu[2] + ' g'], ['de ellas, saturadas', r.nu[3] + ' g'], ['Fibra', r.nu[5] + ' g'], ['Sal', num(r.nu[6], 1) + ' g']].map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table></div>
  <div><h3>Preparación</h3>${P ? `<ol class="pasos">${P.p.map(s => `<li><span>${esc(s)}</span></li>`).join('')}</ol>${P.p.length ? '' : '<p class="nota-p">Sin pasos escritos.</p>'}${P.t ? `<p class="truco"><b>Truco:</b> ${esc(P.t)}</p>` : ''}` : '<p class="nota-p" style="margin-top:12px">Cargando los pasos…</p>'}
  <p class="nota-p" style="margin-top:20px">${r.mia ? `${r.de && POR.has(r.de) ? `Personalizada a partir de «${esc(POR.get(r.de).n)}». ` : ''}Solo está guardada en ${SITIO}. Con «Exportar» se la puedes pasar a otra persona. ` : P?.u ? `Receta original: <a href="${esc(P.u)}" target="_blank" rel="noopener">${esc(new URL(P.u).hostname.replace('www.', ''))}</a>. ` : P ? 'Receta escrita para esta app. ' : ''}${r.foto ? 'Foto tuya.' : c ? `Foto orientativa: ${/^https:/.test(c[1]) ? `<a href="${esc(c[1])}" target="_blank" rel="noopener">${esc(c[0])}</a>` : esc(c[0])}.` : 'Foto orientativa.'}</p></div></div>
  ${sim.length ? `<h3 style="margin:30px 0 12px">Del mismo estilo</h3><div class="rejilla">${sim.map(tarjeta).join('')}</div>` : ''}</div>`;
  if (!d.open) d.showModal(); d.scrollTop = mismo ? y : 0;
}

/* ------------------------------------------------------------------ generador de menús */
const FRIO = /^ (cocido|potaje|fabada|guiso|estofado|lentejas|sopa|crema de|puchero|callos|caldo|cazuela|ramen|pho|garbanzos|alubias|judias con|marmitako|olla|carrillera|locro|pozole|curry)/, CALOR = /gazpacho|salmorejo|ensalada|ceviche|helado|sorbete|fria|frio|ajoblanco|carpaccio|poke|vichyssoise|tabule|sandia|melon/;
const NAVI = /navid|navidad|roscon|polvoron|turron|mazapan|panettone|nochebuena/, SANTA = /torrija|vigilia|semana santa/;
const PLANT = { c: [['legumbre'], ['pescado'], ['ave'], ['legumbre'], ['pasta'], ['carne', 'ave'], ['arroz']], n: [['verdura'], ['huevo', 'verdura'], ['pescado'], ['ave'], ['verdura'], ['legumbre', 'pasta', 'huevo', 'carne'], ['pescado']] };
const PARTE = { d: .2, c: .4, m: .1, n: .3 }; // reparto de las calorías del día
function genera(fs, soloHuecos, uno) { // uno: {h, no} cambia solo ese hueco y evita ese plato
  const P = Object.fromEntries(Object.keys(PREF0).map(k => [k, pref(k)])); if (uno) for (const [h] of HUECOS) P[h] = +(h === uno.h);
  const fuera = P.sin.split(/[,;]+/).map(s => s.trim()).filter(Boolean).flatMap(s => analiza(s).si.map(x => x.p));
  const base = R.filter(r => r.i !== uno?.no && !r.al && (!P.dieta || r.di & P.dieta) && (P.af !== 'no' || !r.af) && !fuera.some(p => p.test(r.N) || p.test(r.I)) && lee('notas', r.i) !== 1 && lee('notas', r.i) !== 2 && r.t < 300);
  const nota = { equilibrado: r => r.s * .6 + r.g * .4, salud: r => r.s * .9 + r.g * .1, sabor: r => r.g * 1.5 - 4 + r.s * .1, barato: r => 9.5 - r.eu * 1.6 + r.s * .1, rapido: r => 9.5 - r.t / 9 + r.s * .1 }[P.obj];
  const pool = {}; for (const [h, , bit] of HUECOS) pool[h] = base.filter(r => r.m & bit && (P.obj === 'sabor' || r.s >= 3.5)).map(r => {
    let w = Math.exp((nota(r) - 7) * .8); if (esFav(r.i)) w *= 2; if (r.mia) w *= 3; if (lee('notas', r.i) >= 4) w *= 2; if (r.af && P.af === 'mucho') w *= 6;
    if (P.coc) w *= (P.coc.startsWith('r:') ? REGION[P.coc.slice(2)].includes(r.k) : r.k === P.coc) ? 9 : 1;
    const z = (r.kc / (P.kcal * .95 * PARTE[h]) - 1) / .32; w *= Math.exp(-z * z / 2) + .03; return { r, w };
  });
  const uso = new Map(), num0 = f => Math.round(fecha(f) / 864e5); // no repetir plato en 4 semanas, contando lo ya planificado
  for (const x of planDe(rango(mas(fecha(fs[0]), -28), mas(fecha(fs.at(-1)), 28)))) if (soloHuecos || !fs.includes(x.f)) uso.set(x.r.i, num0(x.f));
  const antes = {}, meses = {}; let puestos = 0;
  for (const f of fs) {
    const d = fecha(f), ds = dsem(d), n = num0(f), mes = d.getMonth(), finde = ds > 4, p = { d: '', c: '', m: '', n: '', ...diaPlan(f) }, sem = Math.floor((n + 3) / 7);
    antes[f] = lee('plan-' + f.slice(0, 7), f);
    const delDia = [];
    for (const [h] of HUECOS) {
      if (soloHuecos && p[h] && (POR.has(p[h]) || esMia(p[h]))) { if (POR.has(p[h])) delDia.push(POR.get(p[h])); continue; }
      if (!P[h]) { if (!soloHuecos) p[h] = ''; continue; }
      const quiere = PLANT[h]?.[(ds * 3 + sem * 2 + (h === 'n' ? 1 : 0)) % 7];
      const pesa = grupo => { const o = []; let t = 0; for (const { r, w } of pool[h]) {
        if (grupo && !grupo.includes(r.gr)) continue; if (Math.abs(n - (uso.get(r.i) ?? -999)) < (h === 'd' || h === 'm' ? 12 : 28) || delDia.some(x => x === r || (h !== 'd' && x.gr === r.gr && r.gr !== 'verdura' && r.gr !== 'otros'))) continue;
        if (!finde && r.t > P.tmax) continue; if (r.t > 180) continue; if (NAVI.test(r.N) && mes !== 11) continue; if (SANTA.test(r.N) && mes !== 2 && mes !== 3) continue;
        let x = w; if (finde && h === 'c' && r.d > 1) x *= 2; const verano = mes > 4 && mes < 9, invierno = mes < 3 || mes > 9; if (FRIO.test(r.N)) x *= verano ? .15 : invierno ? 1.8 : 1; if (CALOR.test(r.N)) x *= verano ? 2.5 : invierno ? .35 : 1;
        t += x; o.push([t, r]); } return o; };
      let o = quiere ? pesa(quiere) : pesa(); if (o.length < 3) o = pesa(); if (!o.length) { p[h] = ''; continue; }
      const z = Math.random() * o.at(-1)[0], r = o.find(x => x[0] >= z)[1]; p[h] = r.i; uso.set(r.i, n); delDia.push(r); puestos++;
    }
    (meses['plan-' + f.slice(0, 7)] ??= {})[f] = p;
  }
  for (const m in meses) pon(m, meses[m]);
  return { puestos, deshacer: () => { const o = {}; for (const f in antes) (o['plan-' + f.slice(0, 7)] ??= {})[f] = antes[f] || { d: '', c: '', m: '', n: '' }; for (const m in o) pon(m, o[m]); pinta(); } };
}
const periodo = (modo = V.modo, ref = V.ref) => modo === 'semana' ? rango(lunes(ref), mas(lunes(ref), 6)) : modo === 'mes' ? rango(new Date(ref.getFullYear(), ref.getMonth(), 1), new Date(ref.getFullYear(), ref.getMonth() + 1, 0)) : rango(new Date(ref.getFullYear(), 0, 1), new Date(ref.getFullYear(), 11, 31));
const nomPeriodo = () => { const p = periodo(), a = fecha(p[0]), b = fecha(p.at(-1)); return V.modo === 'semana' ? `Del ${corto(a)} al ${corto(b)}` : V.modo === 'mes' ? `${May(MESES[V.ref.getMonth()])} de ${V.ref.getFullYear()}` : `Año ${V.ref.getFullYear()}`; };

function resumenMenu(l, dias) {
  if (!l.length) return ''; const con = new Set(l.map(x => x.f)).size, sem = con / 7, g = k => l.filter(x => x.r.gr === k && 'cn'.includes(x.h)).length, xs = k => { const v = g(k) / Math.max(1, sem); return num(v, v % 1 && v < 10 ? 1 : 0); };
  return `<div class="resumen"><div class="bien"><span class="num">${num(media(l, x => x.r.s), 1)}</span>nota media de salud</div><div><span class="num">${num(media(l, x => x.r.g), 1)}</span>nota media de sabor</div><div><span class="num">${num(suma(l, x => x.r.kc) / con)}</span>kcal al día por persona, sin pan ni fruta</div><div><span class="num">${eur(suma(l, x => x.r.eu) / con)}</span>al día por persona</div>
  <div><span class="num">${xs('pescado')}</span>pescado por semana (ideal 3)</div><div><span class="num">${xs('legumbre')}</span>legumbre por semana (ideal 3 o 4)</div><div><span class="num">${xs('carne')}</span>carne roja y cerdo por semana (mejor 2 o menos)</div>${dias > 7 ? `<div><span class="num">${num(new Set(l.map(x => x.r.i)).size)}</span>platos distintos en ${num(con)} días</div>` : ''}</div>`;
}
const AJENA = `Receta tuya que no está en ${SITIO}`, esMia = id => /^mia/.test(id || '');
const hueco = (f, h, id) => { const r = POR.get(id); return !r && esMia(id) ? `<div class="hueco"><span class="foto"></span><div><small>${HN[h]}</small><b class="t">${AJENA}</b><div class="acc"><button data-a="poner" data-d="${f}" data-h="${h}">Elegir</button><button data-a="quitar" data-d="${f}" data-h="${h}">Quitar</button></div></div></div>` : r ? `<div class="hueco">${foto(r)}<div><small>${HN[h]}</small><button class="t" data-a="ver" data-id="${id}" data-r="${pref('per')}">${esc(r.n)}</button><span class="meta">${tiempo(r.t)} · ${num(r.kc)} kcal</span><div class="acc"><button data-a="otra" data-d="${f}" data-h="${h}" aria-label="Cambiar ${esc(r.n)} por otra">Otra</button><button data-a="poner" data-d="${f}" data-h="${h}" aria-label="Elegir plato para ${HN[h].toLowerCase()}">Elegir</button><button data-a="quitar" data-d="${f}" data-h="${h}" aria-label="Quitar ${esc(r.n)}">Quitar</button></div></div></div>` : `<button class="vacio" data-a="poner" data-d="${f}" data-h="${h}"><small>${HN[h]}</small>Elegir plato</button>`; };
const visibles = p => HUECOS.filter(([h]) => pref(h) || p[h]);
function pintaMenu() {
  const fs = periodo(), l = planDe(fs), hh = iso(hoy()); let c = '';
  if (V.modo === 'semana') c = fs.map((f, i) => { const p = diaPlan(f); return `<div class="dia ${f === hh ? 'hoy' : ''}"><div class="f">${May(DIAS[i])}<span class="num">${fecha(f).getDate()}</span>${f === hh ? 'Hoy' : MESES[fecha(f).getMonth()]}</div><div class="huecos">${visibles(p).map(([h]) => hueco(f, h, p[h])).join('')}</div></div>`; }).join('');
  else if (V.modo === 'mes') c = `<div class="mes">${DC.map(x => `<div class="ds">${x}</div>`).join('')}${'<div></div>'.repeat(dsem(fecha(fs[0])))}${fs.map(f => { const p = diaPlan(f), a = [p.c, p.n].map(i => POR.get(i)).filter(Boolean), d = fecha(f); return `<button data-a="dia" data-d="${f}" class="${f === hh ? 'hoy' : ''}" aria-label="${d.getDate()} de ${MESES[d.getMonth()]}: ${a.length ? esc(a.map(r => r.n).join(' y ')) : 'sin planificar'}"><span class="num">${d.getDate()}</span>${a[0] ? foto(a[0]) : ''}${a.map(r => `<span class="n">${esc(r.n)}</span>`).join('')}</button>`; }).join('')}</div>`;
  else c = `<div class="anio">${MESES.map((m, i) => { const d = periodo('mes', new Date(V.ref.getFullYear(), i, 1)); return `<button data-a="mes" data-m="${i}"><h3>${May(m)}</h3><div class="g">${'<i class="v"></i>'.repeat(dsem(fecha(d[0])))}${d.map(f => { const x = planDe([f]), s = media(x, y => y.r.s); return `<i class="${!x.length ? '' : s >= 7 ? 'a' : s >= 5 ? 'b' : 'c'}"></i>`; }).join('')}</div></button>`; }).join('')}</div><div class="ley"><span><i style="background:var(--hoja)"></i>Día sano (7 o más)</span><span><i style="background:var(--mostaza)"></i>Normal (5 a 7)</span><span><i style="background:var(--rojo)"></i>Capricho (menos de 5)</span><span><i style="background:var(--linea)"></i>Sin planificar</span></div>`;
  $('#v-menu').innerHTML = `<div class="cabeza"><div class="dentro"><div><h1>Tu menú</h1><p>Planifica la semana, el mes o el año entero.</p></div><div class="segm">${[['semana', 'Semana'], ['mes', 'Mes'], ['anio', 'Año']].map(([m, t]) => `<button data-a="modo" data-m="${m}" aria-pressed="${V.modo === m}">${t}</button>`).join('')}</div></div></div>
  <div class="dentro v-m"><div class="nav-f"><button class="redondo" data-a="mueve" data-n="-1" aria-label="Anterior">‹</button><h2>${nomPeriodo()}</h2><button class="redondo" data-a="mueve" data-n="1" aria-label="Siguiente">›</button>${fs.includes(hh) ? '' : '<button class="enlace" data-a="mueve" data-n="0">Ir a hoy</button>'}</div>
  <div class="fila-b" style="margin-bottom:16px"><button class="btn" data-a="abre-crear">Crear menú automático</button>${l.length ? `<button class="btn claro" data-a="ir-compra">Lista de la compra</button><button class="btn claro" data-a="vaciar">Vaciar</button>` : ''}</div>
  ${l.length ? resumenMenu(l, fs.length) : `<div class="nada" style="margin-bottom:18px"><h3>Aún no hay nada planificado aquí</h3><p>Pulsa «Crear menú automático» y tendrás ${V.modo === 'anio' ? 'el año entero' : V.modo === 'mes' ? 'el mes completo' : 'la semana completa'} con platos variados, o elige tú cada plato.</p></div>`}${c}</div>`;
}
function pintaCrear() {
  const S = (id, n, op) => `<label class="campo">${n}<select id="p-${id}" data-p="${id}">${op.map(([v, t]) => `<option value="${v}" ${String(pref(id)) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  $('#crear').innerHTML = `<button class="cierra" data-a="cerrar" aria-label="Cerrar">✕</button><div class="panel"><h2>Crear menú</h2><p class="nota-p">${nomPeriodo()}. Reparte legumbre, pescado, verdura, huevos, pasta y carne, sin repetir plato en cuatro semanas y teniendo en cuenta la época del año.</p>
  <div class="campos">${S('obj', 'Prioridad', [['equilibrado', 'Sano y rico a partes iguales'], ['salud', 'Lo más sano'], ['sabor', 'Lo más rico'], ['barato', 'Lo más barato'], ['rapido', 'Lo más rápido']])}${S('dieta', 'Dieta', [[0, 'De todo'], ...DIETAS])}${S('tmax', 'Tiempo entre semana', [[15, 'Hasta 15 min'], [30, 'Hasta 30 min'], [45, 'Hasta 45 min'], [60, 'Hasta 1 hora'], [180, 'Sin prisa']])}${S('af', 'Air fryer', [['si', 'Tengo, úsala a veces'], ['mucho', 'Úsala a menudo'], ['no', 'No tengo']])}${S('coc', 'Cocina preferida', [['', 'Variada'], ...FILTROS[0][2]()])}${S('per', 'Personas', [1, 2, 3, 4, 5, 6, 7, 8].map(n => [n, n]))}
  <label class="campo">Ingredientes que no quieres<input id="p-sin" data-p="sin" value="${esc(pref('sin'))}" placeholder="marisco, cilantro…"></label></div>
  <fieldset><legend>Comidas del día</legend><div class="casillas">${HUECOS.map(([h, n]) => `<label><input type="checkbox" data-p="${h}" ${pref(h) ? 'checked' : ''}>${n}</label>`).join('')}</div></fieldset>
  <div class="fila-b"><button class="btn" data-a="generar" data-s="1">Rellenar lo que falta</button><button class="btn claro" data-a="generar" data-s="0">Hacerlo todo nuevo</button></div></div>`;
}

/* elegir receta para un hueco, o fecha para una receta */
let elige = null;
function abreElegir(titulo, filtro, cb) {
  elige = { filtro, cb }; const d = $('#elegir');
  d.innerHTML = `<button class="cierra" data-a="cerrar" aria-label="Cerrar">✕</button><div class="panel"><h2>${esc(titulo)}</h2><label class="campo" style="margin:12px 0 16px">Busca por plato o ingrediente<input id="eq" type="search" autocomplete="off" placeholder="fideos, pollo, ensalada…"></label><div id="el" class="rejilla"></div></div>`;
  pintaElegir(''); if (!d.open) d.showModal(); if (matchMedia('(hover:hover)').matches) $('#eq').focus();
}
function pintaElegir(q) {
  const favs = R.filter(r => esFav(r.i) && elige.filtro(r)), l = q.trim() ? busca(q) : [...favs, ...R.filter(r => elige.filtro(r) && !favs.includes(r)).sort((a, b) => b.rec - a.rec)];
  $('#el').innerHTML = l.slice(0, 24).map(r => tarjeta(r).replace('data-a="ver"', 'data-a="elegida"').replace(/<button class="cor"[\s\S]*?<\/button>/, '')).join('') || '<p class="nota-p">No hay recetas con eso.</p>';
}
function abreFecha(id) {
  const d = $('#elegir'), r = POR.get(id);
  d.innerHTML = `<button class="cierra" data-a="cerrar" aria-label="Cerrar">✕</button><div class="panel"><h2>¿Cuándo lo comes?</h2><p class="nota-p">${esc(r.n)}</p><div class="campos"><label class="campo">Día<input type="date" id="fd" value="${iso(hoy())}"></label><label class="campo">Comida<select id="fh">${HUECOS.map(([h, n, b]) => `<option value="${h}" ${(r.m & b && !(r.m & 2 && h === 'd')) && (h === 'c' || !(r.m & 2)) ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div><button class="btn" data-a="fijar" data-id="${id}">Añadir al menú</button></div>`;
  d.showModal();
}

/* ------------------------------------------------------------------ compra */
const LIQ = /^(Leche|Bebida|Nata|Caldo|Vino|Cerveza|Licor|Refresco|Aceite|Vinagre|Leche de coco|Mirin)/;
function cantCompra(a, g) {
  const [n, p, gu] = a; if (p === 'E') return g > 150 ? num(Math.round(g / 10) * 10) + ' g' : '';
  const peso = LIQ.test(n) ? (g >= 950 ? dec(g / 1000) + ' l' : num(Math.max(10, Math.round(g / 10) * 10)) + ' ml') : g >= 995 ? dec(g / 1000) + ' kg' : num(g < 30 ? Math.ceil(g / 5) * 5 : Math.round(g / 10) * 10) + ' g';
  if ((/[VF]/.test(p) && gu >= 25) || /^(Huevo|Yogur natural)$/.test(n)) { const u = Math.max(1, Math.ceil(g / gu - .15)); return `${u} ud${u > 1 ? 's' : ''}${/[VF]/.test(p) && g > 200 ? ` (${peso})` : ''}`; }
  return peso;
}
const suelta = t => { const s = t.replace(/\(.*?\)/g, '').replace(/^(hojas?|ramas?|filetes?|cola|semillas?|esencia|extracto|medallones|salsa) de /i, (m) => /semilla|esencia|extracto|salsa/i.test(m) ? m : '').split(/,|\/| o | u | y | para | picad| fresc| molid| seco| seca| en | al | a la | sin | tostad| troce| pelad|\d/i)[0].trim(); return May(s || t); };
function rangoCompra() {
  const h = hoy(); if (V.compra === 'semana') return periodo('semana', h); if (V.compra === 'siete') return rango(h, mas(h, 6)); if (V.compra === 'prox') return periodo('semana', mas(h, 7)); if (V.compra === 'mes') return periodo('mes', h);
  if (V.compra === 'menu') return periodo(); const a = fecha(V.c1 || iso(h)), b = fecha(V.c2 || iso(mas(h, 6))); return a <= b && (b - a) / 864e5 < 400 ? rango(a, b) : [iso(a)];
}
function listaCompra() {
  const fs = rangoCompra(), per = pref('per'), acc = new Map(), suelto = new Map(), usos = planDe(fs).map(x => [x.r, per]);
  for (const [k, v] of Object.entries(G.docs.compra || {})) if (k.startsWith('r_') && v && POR.has(k.slice(2))) usos.push([POR.get(k.slice(2)), v]);
  for (const [r, n] of usos) for (const i of r.x) {
    if (i[3] < 0) { const k = norm(i[2]); if (!suelto.has(k)) suelto.set(k, { n: i[2], de: new Set() }); suelto.get(k).de.add(r.n); continue; }
    const a = ALI[i[3]], nom = a[4] ? suelta(i[2]) : a[0], k = a[4] ? i[3] + '_' + raiz(norm(nom).split(' ')[0]).replace(/[^a-z0-9]/g, '') : i[3];
    const o = acc.get(k) || { g: 0, de: new Set(), a, nom }; o.g += (i[4] || 0) * n / r.r; o.de.add(r.n); if (nom.length < o.nom.length) o.nom = nom; acc.set(k, o);
  }
  const G2 = {}; for (const [f, o] of acc) { const a = o.a; if (a[0] === 'Agua' || (pref('basicos') && (a[1] === 'E' || /^Aceite de (oliva|girasol)|^Vinagre|^Spray/.test(a[0])))) continue; (G2[a[1]] ??= []).push({ k: 'h_' + f, n: o.nom, c: cantCompra(a, o.g), e: o.g * a[3] / 1000, de: [...o.de] }); }
  for (const [k, o] of suelto) (G2['-'] ??= []).push({ k: 'h_t' + k.replace(/[^a-z0-9]/g, '').slice(0, 30), n: May(o.n), c: '', e: 0, de: [...o.de] });
  for (const k in G2) G2[k].sort((a, b) => a.n.localeCompare(b.n, 'es'));
  return { G2, fs, n: usos.length };
}
const tic = fs => 'tic-' + fs[0].slice(0, 7); // lo ya comprado se guarda por meses
const sello = fs => fs[0].replace(/-/g, '') + fs.at(-1).replace(/-/g, '');
function pintaCompra() {
  const { G2, fs, n } = listaCompra(), s = sello(fs), hecho = k => !!lee(tic(fs), k + '_' + s), todo = Object.values(G2).flat(), ex = Object.entries(G.docs.compra || {}).filter(([k, v]) => k.startsWith('x_') && v), rec = Object.entries(G.docs.compra || {}).filter(([k, v]) => k.startsWith('r_') && v && POR.has(k.slice(2)));
  const fila = (i, h) => `<li><label><input type="checkbox" data-c="${esc(i.k)}" ${h ? 'checked' : ''}><span class="tacha">${esc(i.n)}${i.de ? `<span class="usa">${esc(i.de.slice(0, 2).join(', '))}${i.de.length > 2 ? ` y ${i.de.length - 2} más` : ''}</span>` : ''}</span><span class="cant">${i.c || ''}</span></label></li>`;
  $('#v-compra').innerHTML = `<div class="cabeza"><div class="dentro"><div><h1>Lista de la compra</h1><p>Todo lo que necesitas para tu menú, ya sumado.</p></div><div class="cuenta"><button data-a="per" data-n="-1" aria-label="Menos personas">−</button><span>${pref('per')} ${pref('per') === 1 ? 'persona' : 'personas'}</span><button data-a="per" data-n="1" aria-label="Más personas">+</button></div></div></div><div class="dentro">
  <div class="filtros"><label class="campo">Para qué días<select id="cr" data-v="compra">${[['semana', 'Esta semana'], ['siete', 'Los próximos 7 días'], ['prox', 'La semana que viene'], ['mes', 'Este mes'], ['menu', 'Lo que veo en Menú'], ['otro', 'Otras fechas']].map(([v, t]) => `<option value="${v}" ${V.compra === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>${V.compra === 'otro' ? `<label class="campo">Desde<input id="c1" type="date" data-v="c1" value="${fs[0]}"></label><label class="campo">Hasta<input id="c2" type="date" data-v="c2" value="${fs.at(-1)}"></label>` : ''}</div>
  <div class="casillas"><label><input type="checkbox" id="basicos" ${pref('basicos') ? 'checked' : ''}>No incluir sal, especias, aceite ni vinagre</label></div>
  ${todo.length ? `<div class="resumen"><div><span class="num">${todo.length - todo.filter(i => hecho(i.k)).length}</span>productos por comprar</div><div><span class="num">${eur(suma(todo, i => i.e))}</span>coste aproximado</div><div><span class="num">${n}</span>platos, del ${corto(fecha(fs[0]))} al ${corto(fecha(fs.at(-1)))}</div></div><div class="fila-b"><button class="btn" data-a="copiar">Copiar la lista</button></div>` : `<div class="nada"><h3>No hay platos en esos días</h3><p>Planifica un menú o abre una receta y pulsa «A la compra».</p><a class="btn" href="#menu">Ir al menú</a></div>`}
  <form class="mas-l" id="fx" style="margin-top:18px"><label class="oculto" for="xx">Añadir otra cosa</label><input class="txt" id="xx" autocomplete="off" placeholder="Añadir otra cosa: servilletas, café…"><button class="btn claro">Añadir</button></form>
  ${rec.length ? `<p class="nota-p" style="margin-bottom:14px">Recetas sueltas en la lista: ${rec.map(([k]) => `${esc(POR.get(k.slice(2)).n)} <button class="enlace" data-a="a-compra" data-id="${k.slice(2)}">Quitar</button>`).join(' ')}</p>` : ''}
  <div class="pasillos">${ex.length ? `<div class="pasillo"><h3>Apuntado por ti</h3><ul class="ing">${ex.map(([k, v]) => fila({ k, n: v.t, c: `<button class="enlace" data-a="xq" data-k="${esc(k)}">Quitar</button>` }, v.ok)).join('')}</ul></div>` : ''}${PASILLOS.filter(([p]) => G2[p]).map(([p, t]) => `<div class="pasillo"><h3>${t}</h3><ul class="ing">${G2[p].map(i => fila(i, hecho(i.k))).join('')}</ul></div>`).join('')}</div></div>`;
}

/* ------------------------------------------------------------------ diario */
const kcDe = e => e.i ? (POR.get(e.i)?.kc ?? e.kc ?? 0) * (e.q || 1) : (e.kc || 0);
const huecoAhora = () => { const h = new Date().getHours(); return h < 12 ? 'd' : h < 17 ? 'c' : h < 20 ? 'm' : 'n'; };
const apunta = (f, e, msg) => { const a = diario(f); if (POR.get(e.i)?.mia) e.kc = POR.get(e.i).kc; ponDiario(f, [...a, e]); pinta(); aviso(msg || 'Apuntado en tu diario', () => { ponDiario(f, a); pinta(); }); };
function pintaDiario() {
  const f = iso(V.dia), es = diario(f), p = diaPlan(f), hh = iso(hoy()), ms = es.filter(e => e.i && POR.has(e.i)), kc = suma(es, kcDe), N = i => suma(ms, e => POR.get(e.i).nu[i] * (e.q || 1)), ob = pref('kcal');
  const pen = HUECOS.filter(([h]) => p[h] && POR.has(p[h]) && !es.some(e => e.i === p[h] && e.h === h)), ult = rango(mas(V.dia, -13), V.dia), mx = Math.max(ob, ...ult.map(x => suma(diario(x), kcDe)));
  const hist = Object.keys(G.docs).filter(d => d.startsWith('dia-')).flatMap(d => Object.entries(G.docs[d])).filter(([, v]) => v?.length).sort((a, b) => a[0] < b[0] ? 1 : -1), veces = new Map(); for (const [, v] of hist) for (const e of v) { const n = e.i ? POR.get(e.i)?.n : e.x; if (n) veces.set(n, (veces.get(n) || 0) + 1); }
  const d = V.dia, tit = f === hh ? 'Hoy' : f === iso(mas(hoy(), -1)) ? 'Ayer' : `${May(DIAS[dsem(d)])}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
  $('#v-diario').innerHTML = `<div class="cabeza"><div class="dentro"><div><h1>Lo que has comido</h1><p>Apunta cada comida y mira cómo va el día.</p></div></div></div><div class="dentro">
  <div class="nav-f"><button class="redondo" data-a="dia-m" data-n="-1" aria-label="Día anterior">‹</button><h2>${tit}</h2><button class="redondo" data-a="dia-m" data-n="1" aria-label="Día siguiente" ${f >= hh ? 'disabled style="opacity:.4"' : ''}>›</button>${f !== hh ? '<button class="enlace" data-a="dia-m" data-n="0">Ir a hoy</button>' : ''}</div>
  <div class="dos-d"><div>${pen.length ? `<h3>En tu menú de ${f === hh ? 'hoy' : 'ese día'}</h3>${pen.map(([h, n]) => { const r = POR.get(p[h]); return `<div class="comida">${foto(r)}<div><span class="meta">${n}</span><br><b>${esc(r.n)}</b></div><button class="btn claro" data-a="hecho" data-h="${h}" data-id="${r.i}">Comido</button></div>`; }).join('')}<div style="height:20px"></div>` : ''}
  <h3>Comido ${f === hh ? 'hoy' : 'ese día'}</h3>${es.length ? HUECOS.filter(([h]) => es.some(e => e.h === h)).map(([h, n]) => es.map((e, j) => [e, j]).filter(([e]) => e.h === h).map(([e, j]) => { const r = e.i && POR.get(e.i); return `<div class="comida">${r ? foto(r) : '<span></span>'}<div><span class="meta">${n}${r ? ` · ${num(e.q || 1, (e.q || 1) % 1 ? 1 : 0)} ${(e.q || 1) === 1 ? 'ración' : 'raciones'}` : ''}</span><br>${r ? `<button class="t enlace" style="text-align:left;text-decoration:none;color:inherit;min-height:0;padding:0" data-a="ver" data-id="${r.i}">${esc(r.n)}</button>` : `<b>${esc(e.i ? AJENA : e.x || '')}</b>`}</div><div class="k">${kcDe(e) ? num(kcDe(e)) + ' kcal' : ''}<br>${r ? `<button class="enlace" data-a="racd" data-j="${j}" aria-label="Media ración más de ${esc(r.n)}">+½</button> ` : ''}<button class="enlace" data-a="dq" data-j="${j}">Quitar</button></div></div>`; }).join('')).join('') : '<p class="nota-p" style="margin:10px 0">Todavía no has apuntado nada.</p>'}
  <form id="fc" class="filtros" style="margin-top:18px"><label class="campo">Comida<select id="ch">${HUECOS.map(([h, n]) => `<option value="${h}" ${h === huecoAhora() ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label class="campo">Otra cosa que has comido<input id="cx" autocomplete="off" placeholder="Un café con leche"></label><label class="campo">Calorías (si las sabes)<input id="ck" type="number" inputmode="numeric" min="0" max="5000"></label></form><div class="fila-b"><button class="btn" data-a="dbusca">Buscar receta</button><button class="btn claro" type="submit" form="fc">Apuntar lo escrito</button></div></div>
  <div><h3>Total del día</h3><div class="barras">${barra('Calorías', kc, ob, num(kc), kc > ob * 1.15 ? 'var(--rojo)' : 'var(--mostaza)')}${barra('Proteínas', N(0), ob * .18 / 4, num(N(0)) + ' g', 'var(--hoja)')}${barra('Hidratos', N(1), ob * .5 / 4, num(N(1)) + ' g', 'var(--mostaza)')}${barra('Grasas', N(2), ob * .32 / 9, num(N(2)) + ' g', 'var(--mostaza)')}${barra('Fibra', N(5), 28, num(N(5)) + ' g', 'var(--hoja)')}</div>
  <p class="nota-p">${ms.length ? `Nota media de salud: ${num(media(ms, e => POR.get(e.i).s), 1)} sobre 10. ` : ''}Las barras se llenan al llegar a tu objetivo.</p><label class="campo" style="max-width:220px;margin-top:10px">Tu objetivo de calorías<input id="okc" type="number" inputmode="numeric" min="1000" max="5000" step="50" value="${ob}"></label>
  <h3 style="margin-top:26px">Últimos 14 días, en kcal</h3><div class="semana">${ult.map(x => { const k = suma(diario(x), kcDe); return `<button data-a="dia-v" data-d="${x}" ${x === f ? 'aria-current="date"' : ''} aria-label="${fecha(x).getDate()} de ${MESES[fecha(x).getMonth()]}: ${num(k)} kcal"><span class="caja"><i style="--h:${k / mx * 100}%"></i></span>${fecha(x).getDate()}</button>`; }).join('')}</div></div></div>
  <div class="hist"><h2>Todo lo que has comido</h2>${hist.length ? `<p class="nota-p" style="margin:8px 0">${num(hist.length)} ${hist.length === 1 ? 'día apuntado' : 'días apuntados'}. Lo que más repites: ${esc([...veces].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, c]) => `${n} (${c})`).join(', '))}.</p>${hist.slice(0, V.hist || 15).map(([x, v]) => `<details><summary><span>${May(DIAS[dsem(fecha(x))])}, ${corto(fecha(x))} ${x.slice(0, 4)}</span><span>${num(suma(v, kcDe))} kcal</span></summary><ul>${v.map(e => `<li>${HN[e.h] || ''}: ${esc(e.i ? POR.get(e.i)?.n || AJENA : e.x || '')}</li>`).join('')}</ul></details>`).join('')}${hist.length > (V.hist || 15) ? '<button class="enlace" data-a="hist">Ver más días</button>' : ''}` : '<p class="nota-p" style="margin-top:8px">Aquí irá quedando el registro de cada día.</p>'}</div></div>`;
}
function pintaFavoritas() {
  const l = R.filter(r => esFav(r.i)).sort((a, b) => (lee('notas', b.i) || 0) - (lee('notas', a.i) || 0) || b.rec - a.rec);
  $('#v-favoritas').innerHTML = `<div class="cabeza"><div class="dentro"><div><h1>Tus favoritas</h1><p>El menú automático las elige más a menudo.</p></div></div></div><div class="dentro" style="padding-top:22px">${l.length ? `<div class="rejilla">${l.map(tarjeta).join('')}</div>` : '<div class="nada"><h3>Todavía no tienes ninguna</h3><p>Toca el corazón de una receta y la encontrarás aquí.</p><a class="btn" href="#recetas">Ver recetas</a></div>'}</div>`;
}

/* ------------------------------------------------------------------ recetas personalizadas: solo en este navegador, nunca en la cuenta */
let MIAS = {}, C = null;
const FOTO_OK = /^data:image\/jpeg;base64,[\w+/=]+$/, nuevoId = () => 'mia' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const cargaC = () => C ? Promise.resolve() : cargaC.p ||= carga('datos/alimentos.js').then(() => carga('calculo.js')).then(() => { C = window.CALCULO; }).catch(e => { cargaC.p = null; throw e; });
const limpia = g => { if (!g.foto) delete g.foto; if (!g.af) delete g.af; return g; };
const claveMias = () => 'mias:' + (LS.get('quien') || 'local');
const baja = id => { if (POR.delete(id)) R = R.filter(r => r.i !== id); VOCAB = null; };
function alta(g) { // la ficha guardada recuerda nombres, no posiciones: así sigue valiendo si cambia el recetario
  const r = structuredClone(g); r.mia = 1; r.v = 0; r.f = (POR.get(r.fd) || R.find(x => !x.mia)).f; if (!FOTO_OK.test(r.foto || '')) delete r.foto;
  for (const i of r.x) i[3] = i[5] ? ALI.findIndex(a => a[0] === i[5]) : -1;
  baja(r.i); indexa(r); R.unshift(r);
}
function cargaMias() { for (const id in MIAS) baja(id); MIAS = LS.get(claveMias()) || {}; for (const r of Object.values(MIAS)) try { alta(r); } catch { /* ficha dañada: se deja guardada, pero no se muestra */ } }
const grabaMias = () => LS.set(claveMias(), MIAS);

function pintaMias() {
  const l = R.filter(r => r.mia), b = Object.entries(LS.get('borradores') || {});
  $('#v-mias').innerHTML = `<div class="cabeza"><div class="dentro"><div><h1>Mis recetas</h1><p>Las que escribes tú. Se guardan solo en ${SITIO}: nadie más las ve.</p></div><div class="fila-b"><button class="btn" data-a="nueva">Nueva receta</button><label class="btn claro">Importar receta<input type="file" id="imp-md" class="oculto" accept=".md,.markdown,.txt,text/markdown,text/plain"></label></div></div></div><div class="dentro" style="padding-top:22px">
  ${b.length ? `<div class="medias"><b>A medio escribir</b>${b.map(([k, v]) => `<span>${esc(v.n || 'Receta sin nombre')} <button class="enlace" data-a="seguir" data-k="${esc(k)}">Seguir</button><button class="enlace" data-a="descarta" data-k="${esc(k)}">Descartar</button></span>`).join('')}</div>` : ''}
  ${l.length ? `<div class="rejilla">${l.map(tarjeta).join('')}</div>` : `<div class="nada"><h3>Aún no has escrito ninguna</h3><p>Escribe una desde cero, o abre cualquier receta y pulsa «Personalizar» para cambiarla a tu gusto. Si te han pasado un archivo .md, pulsa «Importar receta». Saldrán también en el buscador y en el menú.</p><button class="btn" data-a="nueva">Escribir mi primera receta</button></div>`}</div>`;
}

/* borradores: lo que se está escribiendo no se pierde al recargar */
const BLANCO = () => ({ n: '', c: 'principal', k: 'Casera', r: '2', t: '30', d: 1, af: 0, at: '', am: '', g: '8', x: [{ q: '', u: '', n: '' }, { q: '', u: '', n: '' }, { q: '', u: '', n: '' }], p: '', tr: '', m: 10, mt: 0, di: 0, dt: 0, kc: '', foto: '', de: '', id: '' });
let F = null, tForm;
const guardaBorr = () => { const b = LS.get('borradores') || {}; b[V.edita] = F; LS.set('borradores', b); };
const quitaBorr = k => { const b = LS.get('borradores') || {}, v = b[k]; delete b[k]; LS.set('borradores', b); return v; };
const aBorrador = r => ({ ...BLANCO(), n: r.mia ? r.n : r.n + ' (mi versión)', c: r.c, k: r.k, r: String(r.r), t: String(r.t), d: r.d, af: r.af ? 1 : 0, at: r.af?.[0] ? String(r.af[0]) : '', am: r.af?.[1] ? String(r.af[1]) : '', g: num(r.g, r.g % 1 ? 1 : 0),
  x: r.x.map(i => ({ q: i[0] == null ? '' : num(i[0], i[0] % 1 ? 2 : 0).replace('.', '').replace(/,(\d)0$/, ',$1'), u: i[1], n: i[2], o: i.slice(0, 5) })), p: (r.mia ? r.p : PASOS?.[r.i]?.p || []).join('\n'), tr: (r.mia ? r.tr : PASOS?.[r.i]?.t) || '', m: r.m, mt: 1, di: r.di, dt: r.mia ? r.dt || 0 : 0, kc: r.kcm ? String(r.kc) : '', foto: r.foto || '', de: r.mia ? r.de || '' : r.i, id: r.mia ? r.i : '' });
function abreForm(k, crea) { const b = LS.get('borradores') || {}; V.edita = k; F = b[k] || crea(); recuerda(); if ($('#ficha').open) { volver = '#editar'; $('#ficha').close(); } if (location.hash === '#editar') cambia('editar'); else location.hash = 'editar'; }

const MOMENTO = { principal: 10, entrante: 10, guarnicion: 0, desayuno: 1, merienda: 4, postre: 4, salsa: 0, bebida: 4 };
const op = (l, v) => l.map(([a, t]) => `<option value="${esc(a)}" ${String(a) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('');
function filasIng() {
  const U = [...new Set([...C.unidades, ...F.x.map(i => i.u)])], txt = u => u ? (u.length > 3 ? plural(u, 2) : u) : 'uds.';
  return F.x.map((i, j) => `<div class="fila-i"><input id="iq${j}" name="q" data-j="${j}" value="${esc(i.q)}" inputmode="decimal" autocomplete="off" placeholder="Cant." aria-label="Cantidad del ingrediente ${j + 1}"><select id="iu${j}" name="u" data-j="${j}" aria-label="Unidad del ingrediente ${j + 1}">${op(U.map(u => [u, txt(u)]), i.u)}</select><input id="in${j}" name="n" data-j="${j}" value="${esc(i.n)}" list="alims" autocomplete="off" placeholder="${['Fideos de arroz', 'Pechuga de pollo', 'Salsa de soja'][j] || 'Otro ingrediente'}" aria-label="Ingrediente ${j + 1}"><button type="button" class="quita" data-a="menos-ing" data-j="${j}" aria-label="Quitar el ingrediente ${j + 1}">✕</button></div>`).join('');
}
function pintaEditar() {
  if (!C) { $('#v-editar').innerHTML = '<div class="dentro" style="padding-top:40px"><p>Abriendo el formulario…</p></div>'; cargaC().then(() => { if (vista === 'editar') pintaEditar(); }).catch(() => { $('#v-editar').innerHTML = '<div class="dentro nada" style="margin-top:30px"><h3>No se ha podido abrir el formulario</h3><p>Comprueba la conexión y vuelve a entrar.</p><a class="btn" href="#mias">Volver a mis recetas</a></div>'; }); return; }
  V.edita ||= 'nueva'; F = (LS.get('borradores') || {})[V.edita] || F || (MIAS[V.edita] && POR.has(V.edita) ? aBorrador(POR.get(V.edita)) : BLANCO());
  const cas = (n, l, v) => `<div class="casillas">${l.map(([b, t]) => `<label><input type="checkbox" name="${n}" id="${n}${b}" value="${b}" ${v & b ? 'checked' : ''}>${t}</label>`).join('')}</div>`, cocinas = [...new Set(['Casera', ...R.map(r => r.k)])].sort((a, b) => a.localeCompare(b, 'es'));
  $('#v-editar').innerHTML = `<div class="cabeza"><div class="dentro"><div><h1>${F.id ? 'Editar receta' : F.de ? 'Personalizar receta' : 'Nueva receta'}</h1><p>${F.de && POR.has(F.de) ? `A partir de «${esc(POR.get(F.de).n)}», que se queda como está. ` : ''}Se guarda solo en ${SITIO}.</p></div></div></div>
  <form id="fm" class="dentro forma" novalidate><datalist id="alims">${C.nombres.filter(n => n !== 'Agua').sort((a, b) => a.localeCompare(b, 'es')).map(n => `<option value="${esc(n)}">`).join('')}</datalist>
  <div class="lado-f"><section><label class="campo grande">Nombre de la receta<input id="fm-n" name="n0" value="${esc(F.n)}" maxlength="90" autocomplete="off" placeholder="Fideos de mi abuela"></label><p class="fallo" id="e-n" role="alert"></p>
  <div class="campos"><label class="campo">Tipo de plato<select id="fm-c" name="c">${op(Object.entries(PLATO), F.c)}</select></label><label class="campo">Cocina<select id="fm-k" name="k">${op(cocinas.map(k => [k, k]), F.k)}</select></label><label class="campo">Nivel<select id="fm-d" name="d">${op([[1, 'Fácil'], [2, 'Media'], [3, 'Difícil']], F.d)}</select></label><label class="campo">Raciones<input id="fm-r" name="r" type="number" inputmode="numeric" min="1" max="40" value="${esc(F.r)}"></label><label class="campo">Minutos en total<input id="fm-t" name="t" type="number" inputmode="numeric" min="1" max="2880" value="${esc(F.t)}"></label><label class="campo">Sabor, de 1 a 10<input id="fm-g" name="g" inputmode="decimal" value="${esc(F.g)}"></label></div>
  <div class="casillas"><label><input type="checkbox" id="fm-af" name="af" ${F.af ? 'checked' : ''}>Se hace en air fryer</label></div><div class="campos" id="con-af" ${F.af ? '' : 'hidden'}><label class="campo">Temperatura (°C)<input id="fm-at" name="at" type="number" inputmode="numeric" min="40" max="250" value="${esc(F.at)}"></label><label class="campo">Minutos en air fryer<input id="fm-am" name="am" type="number" inputmode="numeric" min="1" max="240" value="${esc(F.am)}"></label></div></section>
  <section><h2>Ingredientes</h2><p class="nota-p">Deja la cantidad vacía si es al gusto. Puedes pegar una lista entera: cada línea será un ingrediente.</p><div id="ings">${filasIng()}</div><p class="fallo" id="e-x" role="alert"></p><button type="button" class="btn claro" data-a="mas-ing">Añadir ingrediente</button></section>
  <section><h2>Preparación</h2><label class="campo">Un paso por línea<textarea id="fm-p" name="p" rows="7" placeholder="Cuece los fideos 3 minutos.&#10;Saltea la verdura a fuego fuerte.&#10;Mezcla todo y sirve.">${esc(F.p)}</textarea></label><label class="campo" style="margin-top:12px">Truco o nota (opcional)<textarea id="fm-tr" name="tr" rows="2">${esc(F.tr)}</textarea></label></section>
  <section><h2>Para el menú</h2><p class="nota-p">En qué comidas puede salir cuando se crea el menú automático.</p>${cas('m', HUECOS.map(([, n, b]) => [b, n]), F.m)}<h3 style="margin-top:18px">Apta para</h3><p class="nota-p">Se marca sola según los ingredientes. Corrígela si no acierta.</p>${cas('di', DIETAS, F.di)}</section></div>
  <aside class="previa"><div id="previa"></div><div class="fila-b foto-b"><label class="btn claro">${F.foto ? 'Cambiar foto' : 'Poner una foto mía'}<input type="file" id="fm-foto" name="foto" accept="image/*" class="oculto"></label>${F.foto ? '<button type="button" class="btn claro" data-a="ajusta-foto">Ajustar</button><button type="button" class="enlace" data-a="sin-foto">Quitar la foto</button>' : ''}</div>
  <label class="campo">Calorías por ración, si las sabes<input id="fm-kc" name="kc" type="number" inputmode="numeric" min="0" max="5000" value="${esc(F.kc)}" placeholder="Se calculan solas"></label><button class="btn ancho">Guardar receta</button><button type="button" class="enlace" data-a="cancela-form">Cancelar</button></aside></form>`;
  previa();
}
function leeForm() {
  const f = $('#fm'), v = n => f.elements[n]?.value ?? '', b = n => $$(`#fm input[name=${n}]:checked`).reduce((s, x) => s + +x.value, 0);
  Object.assign(F, { n: v('n0'), c: v('c'), k: v('k'), r: v('r'), t: v('t'), d: +v('d'), g: v('g'), af: +f.elements.af.checked, at: v('at'), am: v('am'), p: v('p'), tr: v('tr'), kc: v('kc'), m: b('m'), di: b('di') });
  $$('#ings .fila-i').forEach((e, j) => { const [q, u, n] = $$('input,select', e); Object.assign(F.x[j], { q: q.value, u: u.value, n: n.value }); });
}
const acota = (v, a, b, c) => { const n = C.numero(v); return n == null ? c : Math.max(a, Math.min(b, n)); };
function calcula() { // del formulario a una receta como las demás
  const r = Math.round(acota(F.r, 1, 40, 2)), n = F.n.trim(), x = F.x.filter(i => i.n.trim()).map(i => {
    const q = C.numero(i.q), o = i.o, igual = o && o[1] === i.u && o[2] === i.n; let f, g;
    if (igual && (q == null ? o[0] == null : o[0])) { f = o[3]; g = q == null ? o[4] : o[4] * q / o[0]; } else ({ f, g } = C.gramos(q, i.u, i.n)); return [q == null ? null : Math.round(q * 100) / 100, i.u, i.n.trim(), f, Math.round(g), f >= 0 ? ALI[f][0] : '']; });
  const p = F.p.split('\n').map(s => s.replace(/^\s*(\d+[.)-]|[-•*])\s*/, '').trim()).filter(Boolean);
  return compone({ n, c: F.c, k: F.k, r, t: Math.round(acota(F.t, 1, 2880, 30)), d: F.d, g: Math.round(acota(F.g, 1, 10, 7) * 10) / 10, m: F.m, di: F.di, dt: F.dt, ...(F.kc ? { kcm: 1, kc: Math.round(acota(F.kc, 0, 5000, 0)) } : {}), p, tr: F.tr.trim(), af: F.af ? [Math.round(acota(F.at, 0, 250, 0)), Math.round(acota(F.am, 0, 240, 0))] : null, foto: F.foto, de: F.de }, x);
}
function compone(b, x) { // lo que escribe la persona más lo que se calcula: igual al guardar que al importar
  const N = C.nutricion(x, b.r, b.af ? b.n : b.n + ' ' + b.p.join(' ')), t = N.t;
  return { ...b, kc: b.kcm ? b.kc : Math.round(t.kcal), gr: C.grupo(x, b.r, b.n, b.c), eu: Math.round(N.eur * 100) / 100, s: C.salud(N, b.c), ni: C.nBasicos(x), x, nu: [t.p, t.hc, t.g, t.sat, t.az, t.fib].map(Math.round).concat(Math.round(t.na * .025) / 10), al: t.alc ? 1 : 0 };
}
function fotoParecida(r) { // si no hay foto propia, la de la receta del recetario que más se parece
  if (r.de && POR.has(r.de)) return r.de; const A = analiza(r.n).si, ing = r.x.slice(0, 4).map(i => i[5]).filter(Boolean); let m = [-1, null];
  for (const o of R) { if (o.mia) continue; let s = (o.c === r.c ? 2 : 0) + (o.gr === r.gr ? 1 : 0) + (o.fq ? .6 : 0); A.forEach(({ p }, i) => { if (p.test(o.N)) s += i ? 2.5 : 4; else if (p.test(o.I)) s += 1; }); for (const n of ing) if (o.x.some(z => z[3] >= 0 && ALI[z[3]][0] === n)) s += .7; if (s > m[0]) m = [s, o]; }
  return m[1].i;
}
function previa() {
  const r = calcula(), no = r.x.filter(i => i[3] < 0).map(i => i[2]); if (!F.dt) { F.di = C.dietas(r.x); for (const [b] of DIETAS) $('#di' + b).checked = !!(F.di & b); }
  F.fd = fotoParecida(r); const fo = { n: r.n || 'Tu receta', f: POR.get(F.fd).f, foto: F.foto };
  $('#previa').innerHTML = `${foto(fo)}<p class="nota-p" style="margin:6px 0 10px">${F.foto ? 'Tu foto.' : 'Foto orientativa, elegida por el nombre.'}</p><h3>${esc(r.n || 'Tu receta')}</h3>${r.x.length ? `<div class="barras">${barra('Salud', r.s, 10, num(r.s, 1), 'var(--hoja)')}${barra('Sabor', r.g, 10, num(r.g, 1), 'var(--rojo)')}</div><p><b>${num(r.kc)} kcal</b> y <b>${eur(r.eu)}</b> por ración, aproximado.</p>` : '<p class="nota-p">Escribe los ingredientes y aquí verás la salud, las calorías y el coste.</p>'}${no.length ? `<p class="nota-p">No reconozco ${esc(no.slice(0, 4).map(s => `«${s}»`).join(', '))}: no cuenta en la salud ni en las calorías.</p>` : ''}`;
}
function cambiaForm(t, fin) {
  if (t.name === 'foto') { if (fin && t.files[0]) eligeFoto(t.files[0], fotoForm).then(() => { t.value = ''; }); return; }
  const c0 = F.c; leeForm(); if (t.name === 'di') F.dt = 1; if (t.name === 'm') F.mt = 1; if (t.name === 'c' && c0 !== F.c && !F.mt) { F.m = MOMENTO[F.c]; for (const [, , b] of HUECOS) $('#m' + b).checked = !!(F.m & b); }
  if (t.name === 'af') $('#con-af').hidden = !F.af; if (F.n.trim()) $('#e-n').textContent = ''; if (F.x.some(i => i.n.trim())) $('#e-x').textContent = '';
  clearTimeout(tForm); tForm = setTimeout(() => { if (!F || vista !== 'editar') return; guardaBorr(); previa(); }, fin ? 0 : 250);
}
const pintaIngs = foco => { $('#ings').innerHTML = filasIng(); if (foco) $('#' + foco)?.focus(); guardaBorr(); previa(); };
function guardaMia() {
  leeForm(); const r = calcula(); $('#e-n').textContent = r.n ? '' : 'Ponle un nombre a la receta.'; $('#e-x').textContent = r.x.length ? '' : 'Escribe al menos un ingrediente.';
  if (!r.n) return $('#fm-n').focus(); if (!r.x.length) return $('#in0')?.focus();
  const id = F.id || nuevoId(), antes = MIAS[id]; r.i = id; r.fd = fotoParecida(r); limpia(r); MIAS[id] = r;
  if (!grabaMias()) { if (antes) MIAS[id] = antes; else delete MIAS[id]; return aviso(r.foto ? `No cabe en ${SITIO}. Prueba a quitar la foto.` : 'No se han podido guardar los datos, así que la receta no se ha guardado.'); }
  clearTimeout(tForm); alta(r); quitaBorr(V.edita); F = null; V.edita = ''; V.q = ''; recuerda(); location.hash = 'mias'; setTimeout(() => aviso(`Receta guardada en ${SITIO}`), 120);
}
const ACC_MIAS = {
  nueva: () => abreForm('nueva', BLANCO), editar: b => abreForm(b.dataset.id, () => aBorrador(POR.get(b.dataset.id))),
  personalizar: b => { const id = b.dataset.id; if (!PASOS) return aviso('Espera un momento: aún se están cargando los pasos'); abreForm('de-' + id, () => aBorrador(POR.get(id))); },
  seguir: b => abreForm(b.dataset.k, BLANCO), descarta: b => { const k = b.dataset.k, v = quitaBorr(k); pintaMias(); aviso('Borrador descartado', () => { const o = LS.get('borradores') || {}; o[k] = v; LS.set('borradores', o); pinta(); }); },
  'mas-ing': () => { leeForm(); F.x.push({ q: '', u: '', n: '' }); pintaIngs('iq' + (F.x.length - 1)); }, 'menos-ing': b => { leeForm(); F.x.splice(+b.dataset.j, 1); if (!F.x.length) F.x.push({ q: '', u: '', n: '' }); pintaIngs('in' + Math.min(+b.dataset.j, F.x.length - 1)); },
  'sin-foto': () => { leeForm(); F.foto = ''; guardaBorr(); pintaEditar(); },
  'cancela-form': () => { clearTimeout(tForm); const k = V.edita, v = quitaBorr(k); F = null; V.edita = ''; recuerda(); location.hash = 'mias'; if (v) setTimeout(() => aviso('Cambios descartados', () => { const o = LS.get('borradores') || {}; o[k] = v; LS.set('borradores', o); pinta(); }), 120); },
  'borrar-mia': b => { const id = b.dataset.id, r = MIAS[id]; if (!r) return; delete MIAS[id]; grabaMias(); baja(id); $('#ficha').close(); pinta(); aviso('Receta borrada', () => { MIAS[id] = r; grabaMias(); alta(r); pinta(); }); }
};
document.addEventListener('paste', e => { // una lista pegada se reparte en filas: «200 g de arroz»
  const t = e.target; if (!t.closest?.('#ings') || t.name === 'u') return; const l = (e.clipboardData?.getData('text') || '').split(/\r?\n/).map(s => s.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean); if (l.length < 2) return; e.preventDefault(); leeForm();
  const cor = { gramos: 'g', gramo: 'g', gr: 'g', kilo: 'kg', kilos: 'kg', litro: 'l', litros: 'l', mililitros: 'ml', cda: 'cucharada', cdas: 'cucharada', cdta: 'cucharadita', cdtas: 'cucharadita', ud: '', uds: '', unidad: '', unidades: '' };
  const n = l.slice(0, 40).map(s => { const m = s.match(/^((?:\d+\s+)?\d+\/\d+|\d+(?:[.,]\d+)?\s*[½¼¾⅓⅔]?|[½¼¾⅓⅔])\s*(.*)$/); if (!m) return { q: '', u: '', n: s }; m[1] = m[1].trim(); const w = m[2].match(/^([a-záéíóúñ]+)\.?\s+(?:de\s+|del\s+)?(.+)$/i), p = w?.[1].toLowerCase(), u = p && (p in cor ? cor[p] : C.unidades.find(z => z && (z === p || plural(z, 2) === p))); return u != null ? { q: m[1], u, n: w[2] } : { q: m[1], u: '', n: m[2] }; });
  const j = +t.dataset.j; F.x.splice(j, F.x[j].n.trim() ? 0 : 1, ...n); F.x = F.x.filter(i => i.n.trim() || i.q); pintaIngs('in' + (F.x.length - 1));
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.closest?.('#ings') && e.target.tagName === 'INPUT') { e.preventDefault(); if (+e.target.dataset.j === F.x.length - 1) ACC_MIAS['mas-ing'](); else $('#iq' + (+e.target.dataset.j + 1)).focus(); } });

/* ------------------------------------------------------------------ foto: elegir, encuadrar y girar */
let ENC = null;
async function encuadra(src, cb) {
  const im = new Image(); im.src = src; await im.decode(); const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), b = document.createElement('canvas'); b.width = Math.max(1, im.naturalWidth * k); b.height = Math.max(1, im.naturalHeight * k);
  const x = b.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, b.width, b.height); x.drawImage(im, 0, 0, b.width, b.height); ENC = { b, cb, z: 1, g: 0, x: 0, y: 0, dedos: new Map() };
  $('#encuadre').innerHTML = `<div class="panel"><h2>Ajustar foto</h2><p class="nota-p">Arrástrala para moverla.</p><canvas id="enc-c" width="640" height="480" tabindex="0" role="img" aria-label="Encuadre de la foto. Se mueve con las flechas."></canvas><label class="campo">Acercar<input type="range" id="enc-z" min="1" max="4" step="0.01" value="1"></label><div class="fila-b"><button class="btn" data-a="usa-foto">Usar foto</button><button class="btn claro" data-a="gira-foto">Girar</button><button class="enlace" data-a="cerrar">Cancelar</button></div></div>`;
  $('#encuadre').showModal(); encDibuja();
}
function encDibuja() {
  const e = ENC, w = e.b.width, h = e.b.height, par = e.g % 2, W = par ? h : w, H = par ? w : h, k = Math.max(640 / W, 480 / H) * e.z, lx = Math.max(0, (W * k - 640) / 2), ly = Math.max(0, (H * k - 480) / 2), x = $('#enc-c').getContext('2d');
  e.x = Math.max(-lx, Math.min(lx, e.x)); e.y = Math.max(-ly, Math.min(ly, e.y)); x.setTransform(1, 0, 0, 1, 0, 0); x.translate(320 + e.x, 240 + e.y); x.rotate(e.g * Math.PI / 2); x.drawImage(e.b, -w * k / 2, -h * k / 2, w * k, h * k);
}
const encZoom = z => { const a = ENC.z; ENC.z = Math.max(1, Math.min(4, z)); ENC.x *= ENC.z / a; ENC.y *= ENC.z / a; $('#enc-z').value = ENC.z; encDibuja(); };
{ const D = $('#encuadre'), sep = () => { const [a, b] = [...ENC.dedos.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; };
  D.addEventListener('pointerdown', e => { if (e.target.id !== 'enc-c') return; e.target.setPointerCapture(e.pointerId); ENC.dedos.set(e.pointerId, [e.clientX, e.clientY]); });
  D.addEventListener('pointermove', e => { const d = ENC?.dedos, a = d?.get(e.pointerId); if (!a) return; const s = d.size === 2 ? sep() : 0, f = 640 / $('#enc-c').clientWidth / d.size; d.set(e.pointerId, [e.clientX, e.clientY]); ENC.x += (e.clientX - a[0]) * f; ENC.y += (e.clientY - a[1]) * f; if (s) encZoom(ENC.z * sep() / s); else encDibuja(); });
  for (const t of ['pointerup', 'pointercancel']) D.addEventListener(t, e => ENC?.dedos.delete(e.pointerId));
  D.addEventListener('keydown', e => { const m = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key]; if (m && e.target.id === 'enc-c') { e.preventDefault(); ENC.x += m[0]; ENC.y += m[1]; encDibuja(); } });
  D.addEventListener('close', () => { ENC = null; D.innerHTML = ''; document.body.append(AV); }); }
async function eligeFoto(file, cb) { const u = URL.createObjectURL(file); try { await encuadra(u, cb); } catch { aviso('No se ha podido leer esa foto. Prueba con una en JPG o PNG.'); } URL.revokeObjectURL(u); }
const fotoForm = f => { leeForm(); F.foto = f; guardaBorr(); const y = scrollY; pintaEditar(); scrollTo(0, y); $('#fm-foto').focus({ preventScroll: true }); };
function fotoMia(id, f) { const a = MIAS[id]; if (!a) return; MIAS[id] = { ...a, foto: f }; if (!grabaMias()) { MIAS[id] = a; return aviso(`No queda sitio en ${SITIO} para esa foto.`); } alta(MIAS[id]); pinta(); aviso('Foto cambiada'); }

/* ------------------------------------------------------------------ exportar e importar: un .md que se lee como una receta y la guarda entera */
const celda = s => String(s).replace(/[\\|]/g, '\\$&'), cifra = v => v == null ? '' : String(v).replace('.', ',');
function aMd(r) {
  const cab = { app: 'quecomemos', formato: 1, id: r.i, plato: r.c, cocina: r.k, raciones: r.r, minutos: r.t, nivel: NIVEL[r.d], sabor: cifra(r.g), air_fryer: r.af ? `${r.af[0]} °C, ${r.af[1]} min` : 'no', menu: HUECOS.filter(h => r.m & h[2]).map(h => h[1]).join(', '), apta: DIETAS.filter(d => r.di & d[0]).map(d => d[1]).join(', '), apta_corregida: r.dt ? 'sí' : 'no', calorias: r.kcm ? r.kc : 'calculadas', basada_en: r.de || '', foto_de: r.fd || '' };
  return ['---', ...Object.entries(cab).map(([k, v]) => `${k}: ${v}`.trim()), '---', '', '# ' + r.n, '', ...(r.foto ? ['![Foto de la receta][foto]', ''] : []), '## Ingredientes', '', '| Cantidad | Unidad | Ingrediente | Gramos | Cuenta como |', '|---|---|---|---|---|', ...r.x.map(i => `| ${cifra(i[0])} | ${i[1]} | ${celda(i[2])} | ${i[4]} | ${i[5] || '—'} |`), '', '## Preparación', '', ...r.p.map((s, i) => `${i + 1}. ${s}`), '',
    ...(r.tr ? ['## Truco', '', ...r.tr.split('\n').map(s => '> ' + s), ''] : []), ...(r.foto ? ['[foto]: ' + r.foto, ''] : [])].join('\n');
}
function leeMd(txt) { // el archivo puede venir de cualquiera: cada dato se comprueba y las notas se vuelven a calcular
  const mal = m => { throw Object.assign(new Error(m), { receta: 1 }); }, L = txt.replace(/^\uFEFF/, '').split(/\r\n?|\n/), a = L.findIndex(l => l.trim() === '---'), z = L.findIndex((l, i) => i > a && l.trim() === '---'), h = new Map(), x = [], p = [], tr = []; let sec = '', n = '', foto = '', m;
  if (a >= 0 && z > a) for (const l of L.slice(a + 1, z)) if ((m = l.match(/^(\w+):\s*(.*?)\s*$/))) h.set(m[1], m[2]);
  const H = k => h.get(k) || '', bits = (k, l) => { const v = H(k).split(',').map(s => norm(s.trim())); return l.reduce((s, [b, t]) => s | (v.includes(norm(t)) ? b : 0), 0); }, delRecetario = id => POR.has(id) && !POR.get(id).mia ? id : '';
  if (H('app') !== 'quecomemos') mal('Ese archivo no es una receta exportada desde ¿Qué comemos?'); if (+H('formato') > 1) mal('Esa receta viene de una versión más nueva de la app. Actualiza la tuya y vuelve a probar.');
  for (const l of L.slice(z + 1)) {
    if (/^\[foto\]:/.test(l)) foto = l.slice(7).trim(); else if (!n && /^# /.test(l)) n = l.slice(2).trim().slice(0, 90); else if ((m = l.match(/^## (.*)$/))) sec = norm(m[1].trim());
    else if (sec === 'ingredientes' && /^\s*\|/.test(l) && !/^[\s|:-]+$/.test(l)) {
      const c = ((l.trim().slice(1) + '|').match(/(?:\\.|[^\\|])*\|/g) || []).map(s => s.slice(0, -1).trim().replace(/\\(.)/g, '$1')); if (!c[2] || norm(c[0]) === 'cantidad') continue;
      const q = C.numero(c[0]), u = /^[a-záéíóúñü ]{1,24}$/i.test(c[1]) ? c[1] : ''; let g = C.numero(c[3]), f = c[4] === '—' ? -1 : ALI.findIndex(o => o[0] === c[4]); if (g == null || (f < 0 && c[4] !== '—')) ({ g, f } = C.gramos(q, u, c[2]));
      x.push([q == null ? null : Math.round(Math.min(q, 1e5) * 100) / 100, u, c[2], f, Math.round(Math.min(g, 1e6)), f >= 0 ? ALI[f][0] : '']);
    } else if (sec === 'preparacion') { if ((m = l.match(/^\s*\d+\.\s+(.*?)\s*$/))) p.push(m[1]); else if (l.trim() && p.length) p[p.length - 1] += ' ' + l.trim(); } else if (sec === 'truco' && l.startsWith('>')) tr.push(l.replace(/^> ?/, ''));
  }
  if (!n || !x.length) mal('A esa receta le falta el nombre o los ingredientes.');
  const af = H('air_fryer').match(/^(\d+)\D+(\d+)/), g = compone({ n, c: Object.hasOwn(PLATO, H('plato')) ? H('plato') : 'principal', k: R.some(r => r.k === H('cocina')) ? H('cocina') : 'Casera', r: Math.round(acota(H('raciones'), 1, 40, 2)), t: Math.round(acota(H('minutos'), 1, 2880, 30)), d: Math.max(1, NIVEL.indexOf(H('nivel'))), g: Math.round(acota(H('sabor'), 1, 10, 7) * 10) / 10,
    af: af ? [Math.min(250, +af[1]), Math.min(240, +af[2])] : null, m: bits('menu', HUECOS.map(o => [o[2], o[1]])), di: bits('apta', DIETAS), dt: norm(H('apta_corregida')) === 'si' ? 1 : 0, ...(/^\d+$/.test(H('calorias')) ? { kcm: 1, kc: acota(H('calorias'), 0, 5000, 0) } : {}), p, tr: tr.join('\n').trim(), foto: FOTO_OK.test(foto) ? foto : '', de: delRecetario(H('basada_en')) }, x);
  g.i = /^mia[a-z0-9]{4,16}$/.test(H('id')) ? H('id') : nuevoId(); g.fd = delRecetario(H('foto_de')) || fotoParecida(g); return limpia(g);
}

let IMP = null, EXP = null;
const aparte = html => { const d = $('#aparte'); d.innerHTML = `<button class="cierra" data-a="cerrar" aria-label="Cerrar">✕</button><div class="panel">${html}</div>`; if (!d.open) d.showModal(); };
async function importa(txt) {
  try { await cargaC(); IMP = leeMd(txt); } catch (e) { return aviso(e.receta ? e.message : 'No se ha podido leer ese archivo.'); }
  if (IMP.foto) try { const im = new Image(); im.src = IMP.foto; await im.decode(); } catch { delete IMP.foto; } pintaImporta();
}
function pintaImporta() {
  const r = IMP, ya = MIAS[r.i], igual = ya && aMd(ya) === aMd(r), et = [r.k === 'Casera' ? 'Cocina casera' : r.k, NIVEL[r.d], tiempo(r.t), `${r.r} ${r.r === 1 ? 'ración' : 'raciones'}`, r.af ? 'Air fryer' : ''].filter(Boolean);
  aparte(`<h2>Importar receta</h2><div class="imp"><div>${foto({ n: r.n, foto: r.foto, f: POR.get(r.fd).f })}<div class="fila-b"><label class="btn claro">Cambiar foto<input type="file" id="imp-foto" accept="image/*" class="oculto"></label>${r.foto ? '<button class="btn claro" data-a="ajusta-imp">Ajustar</button>' : ''}</div></div>
  <div><h3 class="imp-n">${esc(r.n)}</h3><div class="etq">${et.map(e => `<span>${esc(e)}</span>`).join('')}</div><div class="barras">${barra('Salud', r.s, 10, num(r.s, 1), 'var(--hoja)')}${barra('Sabor', r.g, 10, num(r.g, 1), 'var(--rojo)')}</div><p><b>${num(r.kc)} kcal</b> y <b>${eur(r.eu)}</b> por ración. ${r.x.length} ${r.x.length === 1 ? 'ingrediente' : 'ingredientes'} y ${r.p.length} ${r.p.length === 1 ? 'paso' : 'pasos'}.</p>
  ${igual ? '<p class="nota-p">Ya la tienes guardada, exactamente igual.</p>' : ya ? '<p class="nota-p">Ya tienes esta receta, pero con cambios.</p>' : ''}<div class="fila-b">${igual ? `<button class="btn" data-a="abre-imp">Ver receta</button>` : ya ? '<button class="btn" data-a="guarda-imp">Sustituir la mía</button><button class="btn claro" data-a="guarda-imp" data-otra="1">Guardar como otra</button>' : '<button class="btn" data-a="guarda-imp">Guardar receta</button>'}${igual ? '' : '<button class="btn claro" data-a="edita-imp">Cambiar algo antes</button>'}</div></div></div>`);
}
const NOMBRE = n => (norm(n).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'receta') + '.md';
const DESCARGA = window.claude?.use ? Promise.resolve(claude.use('downloads')).catch(() => null) : null;
async function exporta(id) {
  const g = MIAS[id]; if (!g) return; EXP = { nom: NOMBRE(g.n), txt: aMd(g) };
  if (MOVIL) return aparte(`<h2>Exportar receta</h2><p>Se crea el archivo <b>${esc(EXP.nom)}</b> con todo: ingredientes, pasos, notas${g.foto ? ' y tu foto' : ''}. Quien lo abra con esta app tendrá la misma receta.</p><div class="fila-b" style="margin-top:18px"><button class="btn" data-a="comparte-exp">Enviar a alguien</button><button class="btn claro" data-a="guarda-exp">Guardar en el móvil</button></div>`);
  if (!DESCARGA) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([EXP.txt], { type: 'text/markdown' })); a.download = EXP.nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return aviso('Receta exportada: ' + EXP.nom); }
  const no = 'Aquí no se pueden guardar archivos. Abre la página en el navegador del ordenador o usa la app de Android.', d = await DESCARGA; if (!d?.save) return aviso(no);
  try { await d.save({ filename: EXP.nom, data: EXP.txt }); aviso('Receta exportada'); } catch (e) { if (e?.code !== 'declined') aviso(['host_unavailable', 'unavailable', 'not_granted', 'capability_disabled', 'capability_removed'].includes(e?.code) ? no : 'No se ha podido exportar. Espera un momento y prueba otra vez.'); }
}
Object.assign(ACC_MIAS, {
  exporta: b => exporta(b.dataset.id), 'comparte-exp': () => { MOVIL.comparte(EXP.nom, EXP.txt); $('#aparte').close(); }, 'guarda-exp': () => { MOVIL.guarda(EXP.nom, EXP.txt); $('#aparte').close(); },
  'ajusta-foto': () => encuadra(F.foto, fotoForm), 'ajusta-imp': () => encuadra(IMP.foto, f => { IMP.foto = f; pintaImporta(); }), 'ajusta-mia': b => encuadra(MIAS[b.dataset.id].foto, f => fotoMia(b.dataset.id, f)),
  'gira-foto': () => { ENC.g = (ENC.g + 1) % 4; ENC.x = ENC.y = 0; encDibuja(); }, 'usa-foto': () => { const f = $('#enc-c').toDataURL('image/jpeg', .75), cb = ENC.cb; $('#encuadre').close(); cb(f); },
  'abre-imp': () => { const id = IMP.i; $('#aparte').close(); ver(id); }, 'edita-imp': () => { const g = IMP, k = 'imp-' + g.i; $('#aparte').close(); quitaBorr(k); abreForm(k, () => ({ ...aBorrador({ ...g, mia: 1 }), id: MIAS[g.i] ? '' : g.i })); guardaBorr(); },
  'guarda-imp': b => { const g = b.dataset.otra ? { ...IMP, i: nuevoId() } : IMP, a = MIAS[g.i]; MIAS[g.i] = g; if (!grabaMias()) { if (a) MIAS[g.i] = a; else delete MIAS[g.i]; return aviso(`No queda sitio en ${SITIO}.`); } alta(g); $('#aparte').close(); if (location.hash === '#mias') pinta(); else location.hash = 'mias'; setTimeout(() => aviso('Receta importada'), 120); }
});
document.addEventListener('change', async e => {
  const t = e.target, f = t.type === 'file' && t.files[0]; if (!f || t.closest('#fm')) return; const id = t.dataset.id;
  if (t.id === 'imp-md') { t.value = ''; if (f.size > 4e6) return aviso('Ese archivo es demasiado grande para ser una receta.'); importa(await f.text()); }
  if (t.id === 'imp-foto') { await eligeFoto(f, d => { IMP.foto = d; pintaImporta(); }); t.value = ''; } if (t.id === 'foto-mia') { await eligeFoto(f, d => fotoMia(id, d)); t.value = ''; }
});
/* lo que usa la app de Android: el botón atrás y las recetas que llegan de fuera */
window.atras = () => { const d = $$('dialog[open]').pop(); if (!d || d.id === 'ficha') return false; d.close(); return true; };
window.recibe = () => { const t = R.length && MOVIL?.pendiente(); if (t) importa(t); };

/* ------------------------------------------------------------------ navegación */
const ICO = { recetas: '<path d="M4 5.5C4 4.7 4.7 4 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.500zM20 5.500c0-.8-.7-1.500-1.500-1.500H13v16h5.500a1.500 1.500 0 0 0 1.500-1.500z"/>', menu: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8.500 3v4M15.500 3v4"/>', compra: '<path d="M4 9h16l-1.600 9.500a1.500 1.500 0 0 1-1.500 1.300H7.100a1.500 1.500 0 0 1-1.500-1.300zM8.500 9 11 4M15.500 9 13 4"/>', diario: '<path d="M7 3v7a2.500 2.500 0 0 0 5 0V3M9.500 12.500V21M17 21v-7M17 14c-2 0-2.500-2-2.500-5.500S15.500 3 17 3z"/>', mias: '<path d="M5 19.500 6 15.500 15.800 5.700a1.900 1.900 0 0 1 2.700 0l.8.8a1.900 1.900 0 0 1 0 2.700L9.500 19zM14 7.500l3.500 3.500"/>', favoritas: '<path d="M12 20S4 15.300 4 9.500A4.400 4.400 0 0 1 12 7a4.400 4.400 0 0 1 8 2.500C20 15.300 12 20 12 20Z"/>' };
const VISTAS = { recetas: pintaRecetas, menu: pintaMenu, compra: pintaCompra, diario: pintaDiario, favoritas: pintaFavoritas, mias: pintaMias, editar: pintaEditar };
$('#nav').innerHTML = [['recetas', 'Recetas'], ['menu', 'Menú'], ['compra', 'Compra'], ['diario', 'Diario'], ['favoritas', 'Favoritas'], ['mias', '<span class="largo">Mis recetas</span><span class="corto" aria-hidden="true">Mías</span>']].map(([k, t]) => `<a href="#${k}" data-k="${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICO[k]}</svg>${t}</a>`).join('');
let vista = '';
const pinta = () => { if (R.length && vista !== 'editar') VISTAS[vista || 'recetas'](); if (fId && $('#ficha').open) ficha(fId); };
function ruta() {
  const h = location.hash.slice(1), m = h.match(/^receta-(\w+)$/);
  if (m) { if (!vista) cambia('recetas'); if (POR.has(m[1])) ficha(m[1], ruta.r); ruta.r = 0; return; }
  if ($('#ficha').open) $('#ficha').close(); cambia(VISTAS[h] ? h : 'recetas');
}
function cambia(v) {
  if (v === vista && v !== 'editar') return; const era = vista; vista = v; $$('.vista').forEach(s => { s.hidden = s.id !== 'v-' + v; }); $$('#nav a').forEach(a => a.dataset.k === (v === 'editar' ? 'mias' : v) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (R.length) VISTAS[v](); if (era) { AV.hidden = true; scrollTo(0, 0); $('#app').focus({ preventScroll: true }); }
}
const ver = (id, r) => { if (fId === id && $('#ficha').open) return; if (!location.hash.startsWith('#receta-')) volver = '#' + vista; ruta.r = r; if (location.hash === '#receta-' + id) ficha(id, r); else location.hash = 'receta-' + id; };
$('#ficha').addEventListener('close', () => { fId = null; if (location.hash.startsWith('#receta-')) { try { history.replaceState(null, '', volver || '#recetas'); } catch { location.hash = volver || '#recetas'; } } document.body.append(AV); });
$('#aparte').addEventListener('close', () => { document.body.append(AV); $('#aparte').innerHTML = ''; });
for (const d of $$('dialog:not(#encuadre)')) d.addEventListener('click', e => { if (e.target === d) d.close(); });

/* ------------------------------------------------------------------ acciones */
const ACC = {
  ...ACC_MIAS,
  ver: b => ver(b.dataset.id, +b.dataset.r || 0), cerrar: b => b.closest('dialog').close(),
  idea: b => { V.q = b.dataset.q; $('#q').value = V.q; irALista(); }, limpiar: () => { Object.assign(V, { q: '', col: '', paso: 0, fil: {}, n: 24 }); pintaRecetas(); },
  col: b => { V.col = V.col === b.dataset.c ? '' : b.dataset.c; V.paso = 0; irALista(); }, paso: b => { V.paso = V.paso === +b.dataset.t ? 0 : +b.dataset.t; V.col = ''; irALista(); },
  fav: b => { const id = b.dataset.id, v = !esFav(id); pon('fav', { [id]: v ? 1 : 0 }); $$(`[data-a=fav][data-id="${id}"]`).forEach(x => x.setAttribute('aria-pressed', v)); if (fId === id) ficha(id); if (vista === 'favoritas') pintaFavoritas(); aviso(v ? 'Guardada en favoritas' : 'Quitada de favoritas'); },
  rac: b => { fR = Math.max(1, Math.min(40, fR + +b.dataset.n)); ficha(fId); }, nota: b => { const n = +b.dataset.n; pon('notas', { [b.dataset.id]: lee('notas', b.dataset.id) === n ? 0 : n }); ficha(b.dataset.id); },
  'al-menu': b => abreFecha(b.dataset.id), fijar: b => { const f = $('#fd').value, h = $('#fh').value; if (!f) return; const a = diaPlan(f)[h] || ''; ponPlan(f, { [h]: b.dataset.id }); $('#elegir').close(); if (vista !== 'recetas') VISTAS[vista](); aviso(`Añadido: ${HN[h].toLowerCase()} del ${corto(fecha(f))}`, () => { ponPlan(f, { [h]: a }); pinta(); }); },
  comido: b => apunta(iso(hoy()), { h: huecoAhora(), i: b.dataset.id, q: 1 }, `Apuntado en ${HN[huecoAhora()].toLowerCase()} de hoy`),
  'a-compra': b => { const id = b.dataset.id, v = lee('compra', 'r_' + id) ? 0 : (fId === id ? fR : pref('per')); pon('compra', { ['r_' + id]: v }); pinta(); aviso(v ? 'Ingredientes añadidos a la compra' : 'Quitada de la compra'); },
  modo: b => { V.modo = b.dataset.m; pintaMenu(); recuerda(); }, mueve: b => { const n = +b.dataset.n, r = V.ref; V.ref = !n ? hoy() : V.modo === 'semana' ? mas(r, 7 * n) : V.modo === 'mes' ? new Date(r.getFullYear(), r.getMonth() + n, 1) : new Date(r.getFullYear() + n, r.getMonth(), 1); pintaMenu(); recuerda(); },
  dia: b => { V.ref = fecha(b.dataset.d); V.modo = 'semana'; pintaMenu(); $$('.dia')[dsem(V.ref)]?.scrollIntoView({ block: 'center' }); recuerda(); }, mes: b => { V.ref = new Date(V.ref.getFullYear(), +b.dataset.m, 1); V.modo = 'mes'; pintaMenu(); scrollTo(0, 0); recuerda(); },
  'abre-crear': () => { pintaCrear(); $('#crear').showModal(); },
  generar: b => { if (!HUECOS.some(([h]) => pref(h))) return aviso('Marca al menos una comida del día'); let fs = periodo(); const h = iso(hoy()); if (V.modo !== 'semana' && fs.at(-1) >= h) fs = fs.filter(f => f >= h); const g = genera(fs, b.dataset.s === '1'); $('#crear').close(); pintaMenu(); aviso(g.puestos ? `Menú listo: ${num(g.puestos)} platos` : 'No faltaba nada, o no hay recetas con esas condiciones', g.puestos ? g.deshacer : null); },
  otra: b => { const { d: f, h } = b.dataset, a = diaPlan(f)[h]; ponPlan(f, { [h]: '' }); if (!genera([f], true, { h, no: a }).puestos) ponPlan(f, { [h]: a }); pintaMenu(); $(`[data-a=otra][data-d="${f}"][data-h="${h}"]`)?.focus(); },
  poner: b => { const { d: f, h } = b.dataset, bit = HUECOS.find(x => x[0] === h)[2], d = fecha(f); abreElegir(`${HN[h]} del ${DIAS[dsem(d)]} ${d.getDate()}`, r => r.m & bit, id => { ponPlan(f, { [h]: id }); pintaMenu(); }); },
  quitar: b => { const { d: f, h } = b.dataset, a = diaPlan(f)[h]; ponPlan(f, { [h]: '' }); pintaMenu(); aviso('Plato quitado', () => { ponPlan(f, { [h]: a }); pinta(); }); },
  vaciar: () => { const fs = periodo(), a = {}, o = {}; for (const f of fs) { const v = lee('plan-' + f.slice(0, 7), f); if (v) { (a['plan-' + f.slice(0, 7)] ??= {})[f] = v; (o['plan-' + f.slice(0, 7)] ??= {})[f] = { d: '', c: '', m: '', n: '' }; } } for (const m in o) pon(m, o[m]); pintaMenu(); aviso('Menú vaciado', () => { for (const m in a) pon(m, a[m]); pinta(); }); },
  'ir-compra': () => { V.compra = V.modo === 'semana' && iso(lunes(V.ref)) === iso(lunes(hoy())) ? 'semana' : 'menu'; location.hash = 'compra'; },
  elegida: b => { $('#elegir').close(); elige.cb(b.dataset.id); },
  per: b => { pon('pref', { per: Math.max(1, Math.min(12, +pref('per') + +b.dataset.n)) }); pintaCompra(); }, xq: b => { pon('compra', { [b.dataset.k]: 0 }); pintaCompra(); },
  copiar: async () => { const { G2, fs } = listaCompra(), s = sello(fs), t = [`Compra del ${corto(fecha(fs[0]))} al ${corto(fecha(fs.at(-1)))}`, ...PASILLOS.filter(([p]) => G2[p]).map(([p, n]) => `\n${n}\n` + G2[p].filter(i => !lee(tic(fs), i.k + '_' + s)).map(i => `- ${i.n}${i.c ? ': ' + i.c : ''}`).join('\n')), ...Object.entries(G.docs.compra || {}).filter(([k, v]) => k.startsWith('x_') && v && !v.ok).map(([, v]) => '- ' + v.t)].join('\n'); try { if (MOVIL) MOVIL.copia(t); else await navigator.clipboard.writeText(t); aviso('Lista copiada: pégala donde quieras'); } catch { aviso('El navegador no ha dejado copiar'); } },
  'dia-m': b => { const n = +b.dataset.n; V.dia = n ? mas(V.dia, n) : hoy(); if (V.dia > hoy()) V.dia = hoy(); pintaDiario(); recuerda(); }, 'dia-v': b => { V.dia = fecha(b.dataset.d); pintaDiario(); recuerda(); },
  hecho: b => apunta(iso(V.dia), { h: b.dataset.h, i: b.dataset.id, q: 1 }), dq: b => { const f = iso(V.dia), a = diario(f); ponDiario(f, a.filter((_, j) => j !== +b.dataset.j)); pintaDiario(); aviso('Quitado del diario', () => { ponDiario(f, a); pinta(); }); },
  racd: b => { const f = iso(V.dia); ponDiario(f, diario(f).map((e, j) => j === +b.dataset.j ? { ...e, q: (e.q || 1) >= 3 ? .5 : (e.q || 1) + .5 } : e)); pintaDiario(); },
  dbusca: () => { const h = $('#ch').value; abreElegir(`¿Qué has comido? ${HN[h]}`, r => r.m & HUECOS.find(x => x[0] === h)[2], id => apunta(iso(V.dia), { h, i: id, q: 1 })); }, hist: () => { V.hist = (V.hist || 15) + 30; pintaDiario(); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && ACC[b.dataset.a]) { if (b.closest('label')) e.preventDefault(); ACC[b.dataset.a](b); } });
$('#mas').onclick = () => { V.n += 36; pintaLista(); }; $('#limpiar').onclick = () => ACC.limpiar(); $('#qx').onclick = () => { V.q = ''; $('#q').value = ''; pintaLista(); $('#q').focus(); };
document.addEventListener('input', e => {
  const t = e.target;
  if (t.closest('#fm')) return cambiaForm(t);
  if (t.id === 'enc-z') return encZoom(+t.value);
  if (t.id === 'q') { V.q = t.value; V.n = 24; clearTimeout(ACC.t); ACC.t = setTimeout(pintaLista, 160); }
  if (t.id === 'eq') { clearTimeout(ACC.t); ACC.t = setTimeout(() => pintaElegir(t.value), 160); }
});
document.addEventListener('change', e => {
  const t = e.target, D = t.dataset;
  if (t.closest('#fm')) return cambiaForm(t, true);
  if (D.f) { V.fil[D.f] = t.value; t.classList.toggle('puesto', !!t.value); V.n = 24; pintaLista(); }
  if (D.p) pon('pref', { [D.p]: t.type === 'checkbox' ? +t.checked : D.p === 'per' || D.p === 'dieta' || D.p === 'tmax' ? +t.value : t.value });
  if (D.v) { V[D.v] = t.value; if (D.v === 'c1' && V.c2 && V.c2 < V.c1) V.c2 = V.c1; pintaCompra(); recuerda(); }
  if (D.c && t.type === 'checkbox') { if (D.c.startsWith('x_')) pon('compra', { [D.c]: { ...lee('compra', D.c), ok: +t.checked } }); else { const fs = rangoCompra(); pon(tic(fs), { [D.c + '_' + sello(fs)]: +t.checked }); } const n = $('.resumen .num', $('#v-compra')); if (n) n.textContent = $$('#v-compra input[data-c^="h_"]:not(:checked)').length; }
  if (t.id === 'basicos') { pon('pref', { basicos: +t.checked }); pintaCompra(); }
  if (t.id === 'okc') { const v = Math.max(1000, Math.min(5000, +t.value || 2000)); pon('pref', { kcal: v }); pintaDiario(); }
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target;
  if (f.id === 'fm') guardaMia();
  if (f.id === 'fbusca') { $('#q').blur(); irALista(); }
  if (f.id === 'fx') { const v = $('#xx').value.trim(); if (v) { pon('compra', { ['x_' + Date.now().toString(36)]: { t: v.slice(0, 80), ok: 0 } }); pintaCompra(); $('#xx').focus(); } }
  if (f.id === 'fc') { const x = $('#cx').value.trim(); if (!x) return $('#cx').focus(); apunta(iso(V.dia), { h: $('#ch').value, x: x.slice(0, 80), kc: Math.max(0, Math.min(5000, +$('#ck').value || 0)) }); }
});
addEventListener('hashchange', ruta);

/* ------------------------------------------------------------------ arranque */
abreLocal(); pieGuardado();
carga('datos/recetas.js').then(() => { prepara(); cargaMias(); ruta(); conecta(); window.recibe(); return carga('datos/pasos.js'); }).then(() => { PASOS = window.PASOS; CRED = window.CREDITOS; if (fId) ficha(fId); })
  .catch(() => { if (!R.length) $('#cuantas').textContent = 'No se han podido cargar las recetas. Comprueba la conexión y vuelve a abrir la página.'; });
}
