"""Convierte recetas.json + fotos.json en los archivos que lee la app.

uso: python3 empaquetar.py recetas.json fotos.json carpeta_app [--sin-fotos]

- datos/recetas.js  índice: nombre, ingredientes, notas, nutrición (se carga al abrir)
- datos/alimentos.js  tabla de nutrientes, para calcular las recetas personalizadas
- datos/pasos.js    preparación, trucos, enlaces y créditos de fotos (se carga después)
- fotos/lN.webp     láminas de 6 fotos (3x2) de 480x360
"""
import sys, os, re, json, zlib
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comun import FOODS, ALIAS, norm

FN = [f['n'] for f in FOODS]
# alimentos «cajón de sastre»: en la compra se muestra el nombre que trae la receta
CAJON = {'Especias', 'Hierbas frescas', 'Frutos secos', 'Pescado blanco', 'Pescado azul', 'Marisco variado', 'Casquería', 'Cerdo ibérico', 'Fruta variada', 'Verduras variadas', 'Encurtidos', 'Frutos rojos', 'Semillas', 'Bebida vegetal', 'Refresco', 'Licor', 'Fruta deshidratada', 'Setas', 'Café y té', 'Cereales', 'Mirin y sake', 'Algas'}
AVE = {'Pechuga de pollo', 'Pollo', 'Pavo', 'Pato', 'Carne picada de pollo', 'Fiambre de pavo'}
SECA = {'Lentejas', 'Garbanzos', 'Alubias'}
COCIDA = {'Lentejas cocidas', 'Garbanzos cocidos', 'Alubias cocidas', 'Habas', 'Edamame'}
PASTA = {'Pasta', 'Fideos', 'Fideos asiáticos', 'Ñoquis', 'Pasta rellena'}
UNI = {'gramos': 'g', 'gramo': 'g', 'gr': 'g', 'grs': 'g', 'mililitros': 'ml', 'mililitro': 'ml', 'kilogramo': 'kg', 'kilogramos': 'kg', 'kilo': 'kg', 'kilos': 'kg',
       'litro': 'l', 'litros': 'l', 'decilitro': 'dl', 'decilitros': 'dl', 'unidad': '', 'unidades': '', 'pieza': '', 'piezas': '', 'cda': 'cucharada', 'cdta': 'cucharadita',
       'centímetros': 'cm', 'centímetro': 'cm', 'onzas': 'onza', 'oz': 'onza', 'libras': 'libra', 'lb': 'libra', 'laminas': 'lámina', 'pellizco': 'pizca', 'pellizcos': 'pizca'}
CORTAS = {'g', 'kg', 'ml', 'l', 'dl', 'cm', ''}


def singular(u):
    if u in UNI: return UNI[u]
    if u in CORTAS: return u
    return u[:-1] if u.endswith('s') else u


def ingrediente(i):
    u, n = singular(i['u'] or ''), i['n'].strip()
    m = re.match(r'^(postre|sopera|colmada|rasa|grande|pequeñ[oa]|generos[oa]|café)s? (?:de )?(.+)$', n, re.I)
    if m and u:
        a = m[1].lower(); u = {'postre': 'cucharada de postre', 'café': 'cucharadita', 'sopera': 'cucharada'}.get(a, f'{u} {a}') if u.startswith('cuchara') else f'{u} {a}'; n = m[2]
    n = re.sub(r'\s*\((?:¾|½|¼|\d)[^)]*\)', '', n).strip(' .,;') or n
    n = n[0].upper() + n[1:]
    q = i['q']
    if q is not None: q = round(q, 2); q = int(q) if q == int(q) else q
    return [q, u, n, -1 if i['f'] is None else i['f'], round(i['g'] or 0)]


def grupo(r):
    if r['c'] in ('postre', 'bebida', 'salsa', 'desayuno', 'merienda'): return 'otros'
    t, n = {}, ' ' + norm(r['n']) + ' '
    for i in r['i']:
        if i['f'] is None: continue
        f, g = FOODS[i['f']], (i['g'] or 0) / r['r']; k = f['n']
        c = ('legumbre' if k in SECA or k in COCIDA else 'pasta' if k in PASTA else 'arroz' if k in ('Arroz', 'Arroz cocido') else 'huevo' if k == 'Huevo' else 'ave' if k in AVE
             else 'pescado' if f['pas'] == 'P' else 'carne' if f['pas'] == 'C' else 'verdura' if f['pas'] == 'V' or k == 'Tofu' else None)
        if c: t[c] = t.get(c, 0) + g * (2.3 if k in SECA else 2 if k in ('Arroz', 'Pasta', 'Fideos', 'Fideos asiáticos') else 1)
    G = lambda k: t.get(k, 0)
    if G('legumbre') >= 70: return 'legumbre'
    if re.search(r' (arroz|risotto|paella|sushi|onigiri|arroces|nigiri|maki|biryani|pilaf|fideua)', n) and G('arroz') >= 60: return 'arroz'
    if re.search(r'pasta|fideo|espagueti|macarron|tallarin|ravioli|canelon|lasa|noodle|ramen|udon|soba|noqui|fideua|carbonara|penne|fetuc|linguin|pad thai|yakisoba|chow mein|tortellini', n) and G('pasta') >= 40: return 'pasta'
    pr = sorted(((G(k), k) for k in ('pescado', 'ave', 'carne')), reverse=True)[0]
    if pr[0] >= 60: return pr[1]
    if G('pasta') >= 80: return 'pasta'
    if G('arroz') >= 90: return 'arroz'
    if G('huevo') >= 55: return 'huevo'
    if pr[0] >= 30 and pr[0] > G('huevo'): return pr[1]
    return 'verdura' if G('verdura') >= 90 else 'otros'


def con_alcohol(r):  # en guisos el alcohol se evapora; en bebidas y dulces, no
    if r['nut'].get('alc'): return True
    return r['c'] in ('bebida', 'postre', 'merienda') and any(i['f'] is not None and FN[i['f']] in ('Licor', 'Vino', 'Cerveza') and (i['g'] or 0) / r['r'] > 5 for i in r['i'])


def comidas(r):
    k, c, t = r['nut']['kcal'], r['c'], r['t']
    if con_alcohol(r): return 0
    n = norm(r['n'])
    if c == 'desayuno' and re.search(r'empanad|tortitas? de (carne|papa|patata|calabacin|coliflor|espinaca|nopales)|puerro|guisante|acelga|fritos? de membrillo|brownie|salchicha|tortillas? (de patata|espanola|al horno|vegana)|mini tortilla|entomatad|humita|sorullo|nopales|sufl|rosti|pisca|muneco|tigrillo|pan duro|bacon crujiente|frijoles|bollitos|ensalada de frutas con queso|nata$|plato', n): return 8 if k >= 170 else 4
    if c == 'desayuno': return (1 if k <= 600 else 0) | (4 if k <= 300 else 0)
    if c == 'merienda': return 4 if k <= 450 else 0
    if c == 'postre' and re.search(r'bizcocho|magdalena|muffin|galletas? de avena|yogur|granola|chia|macedonia|avena|tostada|pan de (platano|calabaz|manzana|banana)|manzanas? asada|ensalada de fruta', n) and r['sal'] >= 4.5 and k <= 480: return 5
    if c == 'postre': return 4 if r['sal'] >= 4.5 and k <= 400 else 0
    if c == 'bebida': return (4 | (1 if k >= 120 else 0)) if r['sal'] >= 5 else 0
    if c == 'principal': return (2 if 260 <= k <= 1050 else 0) | (8 if 180 <= k <= 720 and t <= 75 else 0)
    if c == 'entrante': return (2 if 330 <= k <= 800 else 0) | (8 if 170 <= k <= 620 and t <= 75 else 0)
    return 0


def hacer_lamina(a):
    n, rutas, sale = a
    from PIL import Image, ImageOps
    S = Image.new('RGB', (1440, 720), (235, 225, 215))
    for j, p in enumerate(rutas):
        im = Image.open(p); im.draft('RGB', (1000, 750)); im = ImageOps.fit(ImageOps.exif_transpose(im).convert('RGB'), (480, 360), Image.LANCZOS, centering=(.5, .5))
        S.paste(im, (j % 3 * 480, j // 3 * 360))
    S.save(sale, 'WEBP', quality=60, method=5)
    return os.path.getsize(sale)


def main():
    rec, fot, app = sys.argv[1:4]
    R, F = json.load(open(rec)), json.load(open(fot))  # F: {"fotos":[{ruta,credito,url}], "de":[indice de foto por receta], "buena":[0/1]}
    os.makedirs(f'{app}/datos', exist_ok=True); os.makedirs(f'{app}/fotos', exist_ok=True)
    orden = {}  # las recetas parecidas (misma cocina y tipo) comparten lámina para descargar menos
    for i in sorted(range(len(R)), key=lambda i: (bool(R[i]['af']), R[i]['k'], R[i]['c'], -R[i]['sab'])): orden.setdefault(F['de'][i], len(orden))
    cocinas, cursos = sorted({r['k'] for r in R}), sorted({r['c'] for r in R}); grupos = ['legumbre', 'pescado', 'ave', 'carne', 'huevo', 'pasta', 'arroz', 'verdura', 'otros']
    vistos, filas, pasos = {}, [], []
    for j, r in enumerate(R):
        h = zlib.crc32(norm(r['n']).encode()); ident = ''
        while h: h, x = divmod(h, 36); ident = '0123456789abcdefghijklmnopqrstuvwxyz'[x] + ident
        assert ident not in vistos, (r['n'], vistos[ident]); vistos[ident] = r['n']
        n = r['nut']; af = [int(r['af'][0] or 0), int(r['af'][1] or 0)] if r['af'] else None
        o = dict(i=ident, n=r['n'], k=cocinas.index(r['k']), c=cursos.index(r['c']), gr=grupos.index(grupo(r)), t=r['t'], d=r['d'], r=r['r'], kc=round(n['kcal']), eu=round(r['eur'], 2), s=r['sal'], g=r['sab'], v=r['v'],
                 di=sum(b for b, k in ((1, 'veg'), (2, 'vgn'), (4, 'sg'), (8, 'sl')) if k in r['die']), m=comidas(r), ni=r['ni'],
                 nu=[round(n['p']), round(n['hc']), round(n['g']), round(n['sat']), round(n['az']), round(n['fib']), round(n['na'] * 2.5 / 1000, 1)], f=orden[F['de'][j]], x=[ingrediente(i) for i in r['i']])
        if F['buena'][j]: o['fq'] = 1
        if af: o['af'] = af
        if con_alcohol(r): o['al'] = 1
        filas.append(json.dumps(o, ensure_ascii=False, separators=(',', ':')))
        p = dict(p=r['p']); p.update({k: v for k, v in (('t', r['tr']), ('u', r['url'])) if v}); pasos.append(f'{json.dumps(ident)}:{json.dumps(p, ensure_ascii=False, separators=(",", ":"))}')
    J = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
    ali = [[f['n'], f['pas'], round(f['gu'] or 0), f['eur'] or 0] + ([1] if f['n'] in CAJON else []) for f in FOODS]
    open(f'{app}/datos/recetas.js', 'w').write(f'window.DATOS={{"cocinas":{J(cocinas)},"cursos":{J(cursos)},"grupos":{J(grupos)},"alimentos":{J(ali)},"recetas":[\n' + ',\n'.join(filas) + '\n]};\n')
    nut = [[f[k] for k in ('n', 'kcal', 'p', 'hc', 'g', 'sat', 'az', 'fib', 'na', 'gu', 'pas', 'den', 'eur')] for f in FOODS]
    open(f'{app}/datos/alimentos.js', 'w').write('window.ALIMENTOS={"alimentos":[\n' + ',\n'.join(map(J, nut)) + '\n],\n"alias":' + J(ALIAS) + '};\n')
    fotos = [None] * len(orden)
    for k, v in orden.items(): fotos[v] = F['fotos'][k]
    open(f'{app}/datos/pasos.js', 'w').write('window.PASOS={\n' + ',\n'.join(pasos) + '\n};\nwindow.CREDITOS=[\n' + ',\n'.join(J([f['credito'], f['url']]) for f in fotos) + '\n];\n')
    print(len(R), 'recetas', len(fotos), 'fotos', os.path.getsize(f'{app}/datos/recetas.js') / 1e6, os.path.getsize(f'{app}/datos/pasos.js') / 1e6, 'MB')
    from collections import Counter
    print(Counter(grupos[json.loads(x)['gr']] for x in filas), Counter(json.loads(x)['m'] for x in filas))
    if '--sin-fotos' in sys.argv: return
    T = [(i // 6, [f['ruta'] for f in fotos[i:i + 6]], f'{app}/fotos/l{i // 6}.webp') for i in range(0, len(fotos), 6)]
    with ProcessPoolExecutor(4) as ex: S = list(ex.map(hacer_lamina, T))
    print(len(S), 'laminas', sum(S) / 1e6, 'MB')


if __name__ == '__main__': main()
