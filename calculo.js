'use strict';
/* Nutrición, coste, nota de salud y dietas de una receta escrita a mano.
   Es la misma cuenta que hacen herramientas/comun.py y construir_recetas.py con el recetario. */
window.CALCULO = (() => {
  const { alimentos, alias } = window.ALIMENTOS, CAMPOS = ['n', 'kcal', 'p', 'hc', 'g', 'sat', 'az', 'fib', 'na', 'gu', 'pas', 'den', 'eur'];
  const F = alimentos.map(a => Object.fromEntries(CAMPOS.map((c, i) => [c, a[i]])));
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const PAT = new RegExp('\\b(' + Object.keys(alias).sort((a, b) => b.length - a.length).map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\b');
  const alimento = t => { const m = PAT.exec(norm(t).replace(/\b(sin|tipo|estilo|sabor|para) (sal|azucar|gluten|lactosa|huevo|leche|aceite|aceitunas|decorar|jamon|tortillas?)\b/g, ' ')); return m ? alias[m[1]] : -1; };
  // unidad: [gramos o ml, tipo]; v = volumen, g = peso, u = lo que pesa una pieza
  const U = { '': [0, 'u'], g: [1, 'g'], kg: [1000, 'g'], onza: [28, 'g'], libra: [454, 'g'], ml: [1, 'v'], cl: [10, 'v'], dl: [100, 'v'], l: [1000, 'v'], cucharada: [15, 'v'], cucharadita: [5, 'v'], taza: [240, 'v'], vaso: [200, 'v'], copa: [120, 'v'], tacita: [100, 'v'], pocillo: [100, 'v'], vasito: [60, 'v'], chupito: [60, 'v'], chorro: [10, 'v'], gota: [.05, 'v'], botella: [750, 'v'], cucharon: [120, 'v'], brik: [500, 'v'],
    pizca: [.4, 'g'], punado: [25, 'g'], manojo: [50, 'g'], ramillete: [50, 'g'], lata: [200, 'g'], bote: [300, 'g'], tarro: [300, 'g'], frasco: [300, 'g'], paquete: [250, 'g'], bolsa: [250, 'g'], caja: [250, 'g'], envase: [250, 'g'], sobre: [12, 'g'], bandeja: [300, 'g'], tarrina: [200, 'g'], tableta: [150, 'g'], barra: [200, 'g'], trozo: [60, 'g'], rama: [6, 'g'], ramita: [6, 'g'], tallo: [6, 'g'], hoja: [3, 'g'],
    rebanada: [32, 'g'], loncha: [20, 'g'], lamina: [0, 'u'], rodaja: [30, 'g'], filete: [130, 'g'], lomo: [160, 'g'], cm: [6, 'g'], bola: [60, 'g'], cubo: [10, 'g'], cubito: [10, 'g'], pastilla: [10, 'g'], diente: [5, 'g'], cabeza: [50, 'g'], racimo: [300, 'g'], tira: [18, 'g'], grano: [.1, 'g'], hebra: [.01, 'g'] };
  const FR = { '½': .5, '¼': .25, '¾': .75, '⅓': 1 / 3, '⅔': 2 / 3 };
  function numero(s) { // «1/2», «1 ½», «1,5» o «» (al gusto)
    s = String(s ?? '').trim().replace(',', '.'); let m; if (!s) return null;
    if ((m = s.match(/^(\d+)?\s*([½¼¾⅓⅔])$/))) return +(m[1] || 0) + FR[m[2]];
    if ((m = s.match(/^(?:(\d+)\s+)?(\d+)\/([1-9]\d*)$/))) return +(m[1] || 0) + m[2] / m[3];
    return (m = s.match(/^\d+(\.\d+)?/)) ? +m[0] : null;
  }
  function gramos(q, u, n) {
    const f = alimento(n), nu = norm(u || ''), pr = nu.split(' ')[0]; if (f < 0) return { f, g: 0 }; const a = F[f], es = (...l) => l.includes(a.n);
    if (q == null) return { f, g: a.pas === 'E' ? .6 : a.pas === '-' ? 0 : Math.min(a.gu, 30) };
    let [k, tipo] = U[pr] || U['']; if (nu === 'cucharada de postre') k = 10;
    if (tipo === 'v') return { f, g: q * k * (a.den || 1) }; if (tipo === 'u') return { f, g: q * a.gu };
    let g = q * k;
    if (pr === 'trozo') g = q * (a.pas === 'E' ? 3 : es('Pan') ? 40 : k); if (pr === 'cabeza' && !es('Ajo')) g = q * a.gu; if (pr === 'filete' && es('Anchoas', 'Pescado azul')) g = q * a.gu;
    if (pr === 'lata') g = q * (es('Atún en conserva', 'Anchoas') ? 70 : es('Leche condensada', 'Leche evaporada', 'Leche de coco') ? 390 : k); if ((pr === 'rama' || pr === 'tallo') && es('Apio', 'Cebolleta', 'Puerro', 'Espárragos')) g = q * a.gu;
    if (pr === 'hoja') g = q * ('LB'.includes(a.pas) ? a.gu : es('Repollo', 'Lechuga', 'Acelgas') ? 25 : k); if (pr === 'loncha' && es('Jamón serrano', 'Bacon')) g = q * 15; if (pr === 'punado' && a.pas === 'E') g = q * 3; if (pr === 'manojo' && es('Espinacas', 'Acelgas', 'Espárragos')) g = q * 300;
    return { f, g };
  }
  const S = s => new Set(s.split('|')), GRASA = S('Aceite de oliva|Aceite de girasol|Manteca de cerdo');
  const HID = { Pasta: 2.3, Fideos: 2.3, 'Fideos asiáticos': 2.5, Arroz: 2.6, 'Cuscús': 2.5, Quinoa: 2.8, Lentejas: 2.5, Garbanzos: 2.2, Alubias: 2.4, Avena: 2.5 };
  const LEGV = S('Tomate triturado|Garbanzos|Garbanzos cocidos|Lentejas|Lentejas cocidas|Alubias|Alubias cocidas'), FECULA = S('Patata|Yuca|Boniato'), PROC = S('Bacon|Chorizo|Morcilla|Salchichas|Jamón serrano|Jamón cocido|Panceta|Foie|Fiambre de pavo'), ALC = S('Licor|Vino|Cerveza');
  // x: [cantidad, unidad, nombre, alimento, gramos]
  function nutricion(x, r, texto) {
    const t = { kcal: 0, p: 0, hc: 0, g: 0, sat: 0, az: 0, fib: 0, na: 0 }; let peso = 0, verd = 0, eur = 0; const I = x.filter(i => i[3] >= 0).map(i => [F[i[3]], i[4] || 0]);
    const libre = I.reduce((s, [a, g]) => s + (GRASA.has(a.n) ? g : 0), 0), frie = /\bfrei|frit[aeo]|abundante aceite/.test(norm(texto)), ka = libre ? Math.min(1, r * (frie ? 14 : 40) / libre) : 1;
    for (let [a, g] of I) {
      if (GRASA.has(a.n)) g *= ka; if (a.n === 'Sal') g = g > 3 ? Math.min(g, r * 1.1) : Math.max(g, r * .6); if (/^(Especias|Pimienta|Pimentón|Hierbas frescas)$/.test(a.n)) g = Math.min(g, 40);
      if (a.n === 'Pastilla de caldo') g = Math.min(g, r * 5); if (a.n === 'Salsa de soja') g = Math.min(g, r * 22); if (a.n === 'Caldo') g = Math.min(g, r * 350);
      for (const k in t) t[k] += a[k] * g / 100; eur += a.eur * g / 1000;
      if (a.pas !== '-') { let w = g * (HID[a.n] || 1); if (a.n === 'Caldo') w = Math.min(w, r * 250); peso += w; if (('VF'.includes(a.pas) || LEGV.has(a.n)) && !FECULA.has(a.n)) verd += w; }
    }
    for (const k in t) t[k] /= r; t.proc = I.reduce((s, [a, g]) => s + (PROC.has(a.n) ? g : 0), 0) / r; t.alc = I.some(([a, g]) => ALC.has(a.n) && g / r > 60) ? 1 / r : 0;
    return { t, peso: peso / r, verd: peso ? verd / peso : 0, eur: eur / r };
  }
  function salud({ t, peso, verd }, curso) {
    if (peso <= 0) return 5; const c = 100 / peso, m = Math.min;
    let n = 6.9 - (m(10, t.kcal * c / 75) + m(12, t.az * c / 3.8) + m(10, t.sat * c / 1.05) + m(12, t.na * c / 90) - m(6, t.fib * c / .75) - m(6, t.p * c / 2.4) - m(6, verd * 7)) * .24 - m(1.6, t.proc / 45);
    if (t.kcal > 750) n -= m(1.5, (t.kcal - 750) / 400); if (curso === 'bebida') n -= m(2, t.az / 14); if (t.alc) n -= 1.5; return Math.round(Math.max(1, m(9.8, n)) * 10) / 10;
  }
  const VNO = S('Miel|Mayonesa|Dulce de leche|Chocolate con leche|Galletas|Pesto|Bechamel|Crema pastelera|Ñoquis|Fideos asiáticos|Pan|Hojaldre|Masa quebrada|Margarina|Chocolate negro'), CARNE = S('Manteca de cerdo|Hamburguesas|Salsa boloñesa|Pasta rellena|Gyozas'), HUEVO = S('Huevo|Clara de huevo|Yema de huevo');
  const GLUTEN = S('Harina de trigo|Harina integral|Pan|Pan rallado|Tortillas de trigo|Hojaldre|Masa quebrada|Masa de pizza|Pasta filo|Pasta|Fideos|Fideos asiáticos|Pasta rellena|Ñoquis|Gyozas|Cuscús|Avena|Cereales|Seitán|Galletas|Cerveza|Salsa de soja|Bechamel|Crema pastelera|Pastilla de caldo|Surimi|Hamburguesas|Salchichas|Morcilla|Salsa boloñesa|Levadura|Chocolate con leche|Harina de arroz|Miso|Patatas fritas|Salsa picante|Kétchup|Helado|Chorizo|Chocolate negro|Mostaza|Obleas de empanada|Obleas de arroz y wonton');
  const LACT = S('Dulce de leche|Chocolate con leche|Galletas|Bechamel|Crema pastelera|Helado|Pesto|Pasta rellena|Ñoquis|Pan|Hojaldre|Masa quebrada|Margarina|Pan rallado|Salsa boloñesa|Chocolate negro|Mayonesa|Salchichas|Jamón cocido|Fiambre de pavo|Tortillas de trigo|Masa de pizza|Hamburguesas');
  function dietas(x) { // 1 vegetariana, 2 vegana, 4 sin gluten, 8 sin lactosa; con un ingrediente desconocido no se promete nada
    if (!x.length || x.some(i => i[3] < 0)) return 0; const I = x.map(i => F[i[3]]), hay = s => I.some(a => s.has(a.n)), t = norm(x.map(i => i[2]).join(' ')), lact = I.some(a => a.pas === 'L' && !HUEVO.has(a.n)); let d = 0;
    const caldo = /caldo de (pollo|carne|ave|pescado|res|gallina|jamon|cocido|marisco|camaron)|fumet|dashi|ostras|ostion|hoisin|nam pla|salsa de pescado|perrins|worcester|inglesa|gelatina|grenetina|colapez|consome|nube|malvavisco|fondo de/.test(t) || (hay(S('Caldo|Pastilla de caldo')) && !/verdura|vegetal/.test(t));
    if (!I.some(a => 'CP'.includes(a.pas)) && !hay(CARNE) && !caldo) d |= 1 | (I.some(a => a.pas === 'L') || hay(VNO) ? 0 : 2);
    if (!hay(GLUTEN) && !/trigo|cebada|centeno|\bpan\b|harina(?! de (maiz|arroz|garbanzo))/.test(t)) d |= 4; if (!hay(LACT) && !lact) d |= 8; return d;
  }
  const BASICO = S('Sal|Pimienta|Agua|Aceite de oliva|Aceite de girasol|Especias|Pimentón|Hierbas frescas'), AVE = S('Pechuga de pollo|Pollo|Pavo|Pato|Carne picada de pollo|Fiambre de pavo');
  const nBasicos = x => new Set(x.filter(i => i[3] < 0 || !BASICO.has(F[i[3]].n)).map(i => i[3] < 0 ? i[2] : i[3])).size;
  function grupo(x, r, nombre, curso) { // para repartir el menú: legumbre, pescado, ave…
    if (['postre', 'bebida', 'salsa', 'desayuno', 'merienda'].includes(curso)) return 'otros'; const t = {}, n = norm(nombre), G = k => t[k] || 0;
    for (const i of x) if (i[3] >= 0) { const a = F[i[3]], k = a.n, seca = /^(Lentejas|Garbanzos|Alubias)$/.test(k), c = seca || /^(Lentejas cocidas|Garbanzos cocidos|Alubias cocidas|Habas|Edamame)$/.test(k) ? 'legumbre' : /^(Pasta|Fideos|Fideos asiáticos|Ñoquis|Pasta rellena)$/.test(k) ? 'pasta' : /^Arroz/.test(k) ? 'arroz' : k === 'Huevo' ? 'huevo' : AVE.has(k) ? 'ave' : a.pas === 'P' ? 'pescado' : a.pas === 'C' ? 'carne' : a.pas === 'V' || k === 'Tofu' ? 'verdura' : ''; if (c) t[c] = G(c) + i[4] / r * (seca ? 2.3 : /^(Arroz|Pasta|Fideos|Fideos asiáticos)$/.test(k) ? 2 : 1); }
    if (G('legumbre') >= 70) return 'legumbre'; if (/arroz|risotto|paella|sushi|biryani/.test(n) && G('arroz') >= 60) return 'arroz'; if (/pasta|fideo|espagueti|macarron|tallarin|ravioli|canelon|lasa|noodle|ramen|udon|noqui/.test(n) && G('pasta') >= 40) return 'pasta';
    const [v, k] = ['pescado', 'ave', 'carne'].map(k => [G(k), k]).sort((a, b) => b[0] - a[0])[0]; return v >= 60 ? k : G('pasta') >= 80 ? 'pasta' : G('arroz') >= 90 ? 'arroz' : G('huevo') >= 55 ? 'huevo' : v >= 30 ? k : G('verdura') >= 90 ? 'verdura' : 'otros';
  }
  return { numero, gramos, nutricion, salud, dietas, nBasicos, grupo, nombres: F.map(a => a.n), unidades: ['', 'g', 'kg', 'ml', 'l', 'cucharada', 'cucharadita', 'taza', 'vaso', 'pizca', 'diente', 'puñado', 'chorro', 'lata', 'paquete', 'loncha', 'rebanada', 'filete', 'hoja', 'rama', 'sobre'] };
})();
