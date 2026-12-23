"""Utilidades compartidas: normalizar texto, leer cantidades y calcular nutrición."""
import re, unicodedata, os

AQUI = os.path.dirname(os.path.abspath(__file__))

def norm(s):
    s = unicodedata.normalize('NFD', s.lower())
    return ''.join(c for c in s if unicodedata.category(c) != 'Mn')

FR = {'½': .5, '¼': .25, '¾': .75, '⅓': 1/3, '⅔': 2/3, '⅛': .125}

def cargar_alimentos():
    foods, alias = [], {}
    for l in open(os.path.join(AQUI, 'alimentos.txt'), encoding='utf8'):
        if l.startswith('#') or not l.strip(): continue
        p = l.rstrip('\n').split('|')
        n = [float(x) for x in p[2:11]]
        f = dict(id=len(foods), n=p[0], kcal=n[0], p=n[1], hc=n[2], g=n[3], sat=n[4], az=n[5], fib=n[6],
                 na=n[7], gu=n[8], pas=p[11], den=float(p[12]), eur=float(p[13]))
        for a in p[1].split(','): alias.setdefault(norm(a.strip()), f['id'])
        foods.append(f)
    return foods, alias

FOODS, ALIAS = cargar_alimentos()
_pat = re.compile(r'\b(' + '|'.join(sorted(map(re.escape, ALIAS), key=len, reverse=True)) + r')\b')

def alimento(nombre):
    """Primer alimento conocido que aparece en el texto (el alias más largo gana)."""
    t = norm(nombre)
    t = re.sub(r'\b(sin|tipo|estilo|sabor|para) (sal|azucar|gluten|lactosa|huevo|leche|aceite|aceitunas|decorar|jamon|tortillas?)\b', ' ', t)
    m = _pat.search(t)
    return ALIAS[m.group(1)] if m else None

# unidad -> (gramos o ml, tipo)  'v' = volumen (usa densidad), 'g' = peso, 'u' = usa el peso de la unidad
U = {}
for ks, v in {
    'g gr grs gramo gramos gms': (1, 'g'), 'kg kilo kilos kilogramo kilogramos kgs': (1000, 'g'),
    'mg': (.001, 'g'), 'libra libras lb lbs': (454, 'g'), 'onza onzas oz': (28, 'g'),
    'ml mililitro mililitros cc': (1, 'v'), 'l litro litros lt': (1000, 'v'), 'cl centilitros': (10, 'v'), 'dl decilitro decilitros': (100, 'v'),
    'taza tazas': (240, 'v'), 'vaso vasos': (200, 'v'), 'copa copas': (120, 'v'), 'cubilete cubiletes': (200, 'v'),
    'cda cdas cucharada cucharadas': (15, 'v'), 'cdta cdtas cucharadita cucharaditas': (5, 'v'),
    'chorro chorros chorrito chorritos chorreton': (10, 'v'), 'gota gotas': (.05, 'v'), 'botella botellas': (750, 'v'),
    'cucharon cucharones': (120, 'v'), 'tacita pocillo pocillos tacitas': (100, 'v'), 'vasito vasitos chupito': (60, 'v'), 'brik briks tetrabrik': (500, 'v'),
    'pizca pizcas pellizco pellizcos': (.4, 'g'), 'punado punados': (25, 'g'), 'manojo manojos atado atados ramillete': (50, 'g'),
    'lata latas': (200, 'g'), 'bote botes tarro tarros frasco frascos': (300, 'g'), 'paquete paquetes bolsa bolsas caja cajas envase envases': (250, 'g'),
    'sobre sobres': (12, 'g'), 'bandeja bandejas': (300, 'g'), 'tarrina tarrinas': (200, 'g'), 'tableta tabletas': (150, 'g'), 'barra barras': (200, 'g'),
    'trozo trozos pedazo pedazos porcion porciones': (60, 'g'), 'rama ramas ramita ramitas tallo tallos': (6, 'g'), 'hoja hojas hojitas': (3, 'g'),
    'rebanada rebanadas': (32, 'g'), 'loncha lonchas feta fetas tajada tajadas': (20, 'g'), 'lamina laminas plancha planchas': (0, 'u'),
    'rodaja rodajas': (30, 'g'), 'filete filetes': (130, 'g'), 'lomo lomos': (160, 'g'), 'centimetro centimetros cm': (6, 'g'), 'bola bolas': (60, 'g'),
    'cubo cubos cubito cubitos pastilla pastillas': (10, 'g'), 'diente dientes': (5, 'g'), 'cabeza cabezas': (50, 'g'), 'racimo racimos': (300, 'g'),
    'tira tiras': (18, 'g'), 'grano granos': (.1, 'g'), 'hebra hebras': (.01, 'g'), 'raja rajas': (15, 'g'), 'mazo mazos': (120, 'g'), 'bulto malla': (500, 'g'),
    'unidad unidades ud uds u pieza piezas': (0, 'u'),
}.items():
    for k in ks.split(): U[k] = v

def cantidad(s):
    s = s.strip()
    m = re.match(r'^(\d+)\s*([½¼¾⅓⅔⅛])', s)
    if m: return int(m[1]) + FR[m[2]], s[m.end():]
    m = re.match(r'^([½¼¾⅓⅔⅛])', s)
    if m: return FR[m[1]], s[m.end():]
    m = re.match(r'^(\d+)\s+(\d)/(\d)', s)
    if m and int(m[3]): return int(m[1]) + int(m[2]) / int(m[3]), s[m.end():]
    m = re.match(r'^(\d+)/(\d+)', s)
    if m and int(m[2]): return int(m[1]) / int(m[2]), s[m.end():]
    m = re.match(r'^(\d+(?:[.,]\d+)?)(?:\s*[-–a]\s*\d+(?:[.,]\d+)?)?(?=\D|$)', s)
    if m: return float(m[1].replace(',', '.')), s[m.end():]
    return None, s

def ingrediente(txt):
    """'200 gramos de fideos finos' -> dict(q, u, n, f, g)"""
    txt = re.sub(r'\s+', ' ', txt.replace('\xa0', ' ')).strip(' .,;*-')
    eq = re.search(r'\((\d+(?:[.,]\d+)?) ?(gramos|g|gr|mililitros|ml|kilogramos?|kg)\b[^)]*\)', txt)
    t0 = re.sub(r'\s*\(\d+(?:[.,]\d+)? ?(?:gramos|mililitros|ml|g|gr)\)', '', txt)
    q, r = cantidad(t0)
    r = r.strip()
    u, tipo, f_u = '', 'u', 0
    if q is not None:
        m = re.match(r'^([a-zA-ZáéíóúñÁÉÍÓÚÑ]+)\.?(?=\s|$)(\s+(soperas?|de postre|de café|de sopa|pequeñas?|grandes?))?', r)
        if m and norm(m[1]) in U:
            u = m[1].lower(); f_u, tipo = U[norm(m[1])]
            if m[3] and norm(m[1]).startswith('cucharada') and 'postre' in m[3]: f_u = 10
            if m[3] and 'café' in (m[3] or ''): f_u = 5
            r2 = r[m.end():].strip()
            r2 = re.sub(r'^(de |del )', '', r2)
            if r2: r = r2
            else: u, tipo = '', 'u'
    f = alimento(r)
    if f is None and u: f = alimento(txt)
    g = None
    if f is not None:
        F = FOODS[f]
        if eq:
            g = float(eq[1].replace(',', '.')) * (1000 if eq[2].startswith('k') else 1)
        elif q is None: g = .6 if F['pas'] == 'E' else min(F['gu'], 30) if F['pas'] != '-' else 0
        elif tipo == 'g':
            g = q * f_u
            nu = norm(u)
            if F['n'] == 'Pan' and nu.startswith('trozo'): g = q * 40
            if nu.startswith('unidad'): g = q * F['gu']
            if nu.startswith('cabeza') and F['n'] != 'Ajo': g = q * F['gu']
            if nu.startswith('sobre') and F['n'] in ('Pastilla de caldo',): g = q * 12
            if nu.startswith(('filete',)) and F['n'] in ('Anchoas', 'Pescado azul'): g = q * F['gu']
            if nu.startswith(('lata',)) and F['n'] in ('Atún en conserva', 'Anchoas'): g = q * 70
            if nu.startswith('lata') and F['n'] in ('Leche condensada', 'Leche evaporada', 'Leche de coco'): g = q * 390
            if nu.startswith(('rama', 'tallo')) and F['n'] in ('Apio', 'Cebolleta', 'Puerro', 'Espárragos'): g = q * F['gu']
            if nu.startswith('hoja') and F['pas'] in 'LB': g = q * F['gu']
            if nu.startswith('hoja') and F['n'] in ('Repollo', 'Lechuga', 'Acelgas'): g = q * 25
            if nu.startswith('lonch') and F['n'] in ('Jamón serrano', 'Bacon'): g = q * 15
            if nu.startswith('punado') and F['pas'] == 'E': g = q * 3
            if nu.startswith('trozo') and F['pas'] == 'E': g = q * 3
            if nu.startswith('manojo') and F['n'] in ('Espinacas', 'Acelgas', 'Espárragos'): g = q * 300
        elif tipo == 'v':
            den = F['den']
            g = q * f_u * (den if den else 1)
        else: g = q * F['gu']
    return dict(q=q, u=u, n=r.strip(' ,.'), f=f, g=g)

# Peso cocinado / crudo, para comparar por 100 g de plato terminado
HIDRATA = {'Pasta': 2.3, 'Fideos': 2.3, 'Fideos asiáticos': 2.5, 'Arroz': 2.6, 'Cuscús': 2.5, 'Quinoa': 2.8, 'Lentejas': 2.5,
           'Garbanzos': 2.2, 'Alubias': 2.4, 'Avena': 2.5}
FVL = {'V'}

def nutricion(ings, raciones, texto):
    """Nutrición aproximada por ración. Limita el aceite de freír y la sal, que no se comen enteros."""
    tot = dict.fromkeys(['kcal', 'p', 'hc', 'g', 'sat', 'az', 'fib', 'na'], 0.0)
    peso = verd = eur = conocido = 0
    grasa_libre = sum(i['g'] or 0 for i in ings if i['f'] is not None and FOODS[i['f']]['n'] in ('Aceite de oliva', 'Aceite de girasol', 'Manteca de cerdo'))
    frie = re.search(r'\bfre[ií]|frit[aeo]|abundante aceite', norm(texto)) is not None
    tope = raciones * (14 if frie else 40)
    k_aceite = min(1, tope / grasa_libre) if grasa_libre else 1
    for i in ings:
        if i['f'] is None: continue
        conocido += 1
        F, g = FOODS[i['f']], i['g'] or 0
        if F['n'] in ('Aceite de oliva', 'Aceite de girasol', 'Manteca de cerdo'): g *= k_aceite
        if F['n'] == 'Sal': g = min(g, raciones * 1.1) if g > 3 else max(g, raciones * .6)
        if F['n'] in ('Especias', 'Pimienta', 'Pimentón', 'Hierbas frescas'): g = min(g, 40)
        if F['n'] == 'Pastilla de caldo': g = min(g, raciones * 5)
        if F['n'] == 'Salsa de soja': g = min(g, raciones * 22)
        if F['n'] == 'Caldo': g = min(g, raciones * 350)
        for k in tot: tot[k] += F[k] * g / 100
        eur += F['eur'] * g / 1000
        if F['pas'] != '-':
            w = g * HIDRATA.get(F['n'], 1)
            if F['n'] == 'Caldo': w = min(w, raciones * 250)
            peso += w
            if F['pas'] in 'VF' or F['n'] in ('Tomate triturado', 'Garbanzos', 'Garbanzos cocidos', 'Lentejas', 'Lentejas cocidas', 'Alubias', 'Alubias cocidas'): 
                if F['n'] not in ('Patata', 'Yuca', 'Boniato'): verd += w
    r = max(raciones, 1)
    tot['proc'] = sum(i['g'] or 0 for i in ings if i['f'] is not None and FOODS[i['f']]['n'] in ('Bacon', 'Chorizo', 'Morcilla', 'Salchichas', 'Jamón serrano', 'Jamón cocido', 'Panceta', 'Foie', 'Fiambre de pavo'))
    tot['alc'] = 1 if any(i['f'] is not None and FOODS[i['f']]['n'] in ('Licor', 'Vino', 'Cerveza') and (i['g'] or 0) / r > 60 for i in ings) else 0
    return {k: v / r for k, v in tot.items()}, peso / r, (verd / peso if peso else 0), eur / r, conocido / max(1, len(ings))

def salud(n, peso, verd, curso):
    """Nota 0-10 inspirada en Nutri-Score: resta energía, azúcar, grasa saturada y sal; suma fibra, proteína y verdura."""
    if peso <= 0: return 5.0
    c = 100 / peso
    neg = min(10, n['kcal'] * c / 75) + min(12, n['az'] * c / 3.8) + min(10, n['sat'] * c / 1.05) + min(12, n['na'] * c / 90)
    pos = min(6, n['fib'] * c / .75) + min(6, n['p'] * c / 2.4) + min(6, verd * 7)
    s = neg - pos                                       # aprox. -14 (óptimo) .. 35
    nota = 6.9 - s * .24
    nota -= min(1.6, n.get('proc', 0) / 45)              # carne procesada (embutido, bacon...)
    if n['kcal'] > 750: nota -= min(1.5, (n['kcal'] - 750) / 400)
    if curso == 'bebida': nota -= min(2, n['az'] / 14)   # el azúcar líquido penaliza más
    if n.get('alc'): nota -= 1.5
    return round(max(1, min(9.8, nota)), 1)
