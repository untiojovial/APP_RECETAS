"""Selecciona, limpia y puntúa las recetas.
Uso: python3 construir_recetas.py main.csv recetas_turecetario.jsonl salida.json
main.csv: https://huggingface.co/datasets/somosnlp/RecetasDeLaAbuela   recetas.jsonl: https://huggingface.co/datasets/turecetario/turecetario-recetas"""
import sys, re, ast, json, collections, csv, os
from comun import *
csv.field_size_limit(10**8)
CSV, TURE, OUT = sys.argv[1:4]
META = 2200

filas = list(csv.DictReader(open(CSV, encoding='utf8')))
def lista(s):
    if s and s.startswith('['):
        try: return [str(x) for x in ast.literal_eval(s)]
        except Exception: pass
    return []

# ---------- tildes: los nombres vienen sin acentos; se recuperan con el vocabulario de los propios textos
voc = collections.defaultdict(collections.Counter)
for f in filas:
    for w in re.findall(r"[a-záéíóúüñ]{3,}", (f['Ingredientes'] + ' ' + f['Pasos'] + ' ' + (f['Contexto'] or '')).lower()): voc[norm(w)][w] += 1
FIJO = dict(te='té', cafe='café', pate='paté', pure='puré', pina='piña', cana='caña', lasana='lasaña', salmon='salmón', limon='limón', jamon='jamón', atun='atún',
  melon='melón', champinones='champiñones', noquis='ñoquis', noqui='ñoqui', nora='ñora', noras='ñoras', ano='año', solo='solo', como='como', mas='más', bebe='bebé', esta='esta', este='este',
  papa='papa', papas='papas', rapida='rápida', rapido='rápido', facil='fácil', faciles='fáciles', aji='ají', maiz='maíz', sesamo='sésamo', oregano='orégano', brocoli='brócoli',
  sushi='sushi', cuscus='cuscús', azucar='azúcar', platano='plátano', platanos='plátanos', calabacin='calabacín', pimenton='pimentón', bunuelos='buñuelos', espanola='española', espanol='español',
  gallega='gallega', vizcaina='vizcaína', japones='japonés', japonesa='japonesa', chino='chino', indu='hindú', hindu='hindú', tailandes='tailandés', aleman='alemán', frances='francés', ingles='inglés',
  libanes='libanés', marroqui='marroquí', iberico='ibérico', arabe='árabe', arabes='árabes', albondigas='albóndigas', albondiga='albóndiga', sandwich='sándwich', sandwiches='sándwiches', aire='aire', pastel='pastel',
  bechamel='bechamel', romero='romero', secreto='secreto', postre='postre', panettone='panettone', panaderia='panadería', microondas='microondas', marron='marrón', bano='baño', andalucia='Andalucía',
  asturias='Asturias', galicia='Galicia', navidad='Navidad', mexico='México', peru='Perú', chile='chile', madrid='Madrid', valencia='Valencia', veracruz='Veracruz', oporto='Oporto', jerez='Jerez', pedro='Pedro',
  ximenez='Ximénez', wellington='Wellington', oreo='Oreo', nutella='Nutella', philadelphia='Philadelphia', burgos='Burgos', padron='Padrón', santiago='Santiago', canarias='Canarias', cadiz='Cádiz', cordoba='Córdoba', dijon='Dijon',
  parmesana='parmesana', bolonesa='boloñesa', milanesa='milanesa', lyonesa='lyonesa', nicoise='niçoise', caesar='César', cesar='César', roma='Roma', si='sí', maria='María', san='San', jacobo='Jacobo', jacobos='Jacobos', soja='soja', sofrito='sofrito',
  segun='según', budin='budín', creme='crème', brulee='brûlée', crepes='crepes', souffle='suflé', muesli='muesli', pequenos='pequeños', nino='niño', ninos='niños', otono='otoño', sarten='sartén', plancha='plancha', capon='capón', cochinillo='cochinillo',
  montana='montaña', rellenas='rellenas', sabado='sábado', tio='tío', tia='tía', abuela='abuela', mama='mamá', galletas='galletas', compota='compota', ensalada='ensalada', yogur='yogur', piononos='piononos', membrillo='membrillo', tiramisu='tiramisú', nata='nata', pionono='pionono', saute='sauté', alioli='alioli', all='all', vasca='vasca')
def tilde(w):
    if w in FIJO: return FIJO[w]
    c = voc.get(w)
    if not c: return w
    a, n = c.most_common(1)[0]
    return a if n >= .55 * sum(c.values()) else (w if c[w] else a)
def arregla(nombre):
    n = ' '.join(tilde(w) for w in nombre.strip().split())
    n = re.sub(r'\b(\w+) y (i\w+)', r'\1 e \2', n) if re.search(r' y i', n) else n
    return n[0].upper() + n[1:]

# ---------- pasos: fuera el relleno (publicidad de la web, despedidas, fotos)
PAJA = re.compile(r'recetasgratis|comentario|esta receta|estas recetas|receta de|recetas de|tu opini|gustado|dejanos|escribenos|nuestr[ao] (pagina|web|canal)|enlace|video|foto|imagen|buen provecho|a disfrutar|disfruta|cuentanos|comparte|blog|www|http|haz clic|siguiente receta|duda|esperamos|animas|receta facil|chuparse los dedos|prealistar|alistar todos|reunir todos los ingredientes|reune los ingredientes|como puedes ver|te recomiendo que visites|instagram|facebook|preparar todos los ingredientes|consejo:')
def limpia_pasos(ps):
    out, truco = [], ''
    for p in ps:
        p = re.sub(r'^\s*\d{1,2}[ .\-)]+', '', p)
        p = re.sub(r'\s+', ' ', p).strip()
        p = re.sub(r'([a-záéíóú]{2,})\.([A-ZÁÉÍÓÚ¡¿])', r'\1. \2', p)
        fr = re.split(r'(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚ¡¿])', p); q = []
        for s in fr:
            t = norm(s)
            if t.startswith('truco'):
                if not truco: truco = re.sub(r'^Trucos?:?\s*', '', s, flags=re.I)
                continue
            if PAJA.search(t):
                m = re.match(r'^(?:para (?:empezar|comenzar|iniciar|realizar|hacer|preparar|elaborar)[^,]{0,90}|lo primero[^,:]{0,80}|el primer paso[^,:]{0,80})[,:]\s*(.{25,})$', s, flags=re.I)
                if m and not PAJA.search(norm(m[1])): s = m[1][0].upper() + m[1][1:]
                else: continue
            q.append(s)
        p = ' '.join(q).strip()
        p = re.sub(r'\bcos(er|erlo|erla|erlos|erlas|emos|er)\b', lambda m: 'coc' + m[1], p); p = re.sub(r'\ba coser\b', 'a cocer', p)
        if len(p) > 14: out.append(p[0].upper() + p[1:])
    return out, (truco[:1].upper() + truco[1:]) if 25 < len(truco) < 260 else ''

# ---------- clasificación
COCINAS = [  # (cocina, etiquetas, patrón sobre el nombre)
 ('Japonesa', ['japonesas'], r'japon|\bsushi|ramen|tempura|teriyaki|gyoza|\bmaki|nigiri|nigeri|onigiri|yakisoba|yakitori|\budon|\bmiso\b|mochi|dorayaki|takoyaki|okonomiyaki|temaki|uramaki|tonkatsu|\bsoba\b|karaage|katsu\b|matcha|edamame|tataki|wasabi|sashimi|poke\b'),
 ('China', ['chinas'], r'\bchin[oa]s?\b|tres delicias|wonton|canton|de primavera|pekin|chop suey|chow mein|chow fan|agridulce|dim sum|kung pao|char siu|\bbao\b|hoisin|szechuan|sichuan|cinco especias|chaufa|gluten en salsa de soja'),
 ('Tailandesa', [], r'\bthai|tailand|pad thai|tom yum|satay'),
 ('Coreana', [], r'corean|kimchi|bibimbap|bulgogi|tteok|gochujang'),
 ('Vietnamita', [], r'vietnam|\bpho\b|rollitos de papel de arroz'),
 ('India', ['indias'], r'hindu|\bindi[oa]s?\b|tandoori|tikka|masala|\bnaan\b|samosa|raita|korma|\bdal\b|chapati|lassi|curry|pakora|paneer|basmati|\bbiryani'),
 ('Árabe', [], r'\barab|marroqu|cus ?cus|couscous|hummus|humus|falafel|kebab|tajin|libanes|turc[oa]s?\b|kibbe|tabule|tabulet|shawarma|baba ?gan|shakshuka|zaatar|baklava|kofta|marrak|egipci|persa|pita\b|egipt|sirio'),
 ('Griega', [], r'grieg|musaka|moussaka|tzatziki|\bfeta\b'),
 ('Italiana', ['italianas'], r'italian|risotto|pizza|carbonara|pesto|tiramis|noqui|gnocchi|canelon|ravioli|lasan|lasagn|espaguet|spaghet|macarron|panna ?cotta|focaccia|bolones|caprese|carpaccio|osobuco|ossobuco|calzone|parmesan|minestrone|saltimbocca|tortellini|fetuccini|fettuccin|fusilli|penne|tallarin|antipasto|bruschetta|polenta|vitello|tagliatelle|linguin|arancini|stracciatella|panettone|amatriciana|puttanesca|cannoli|farfalle|\bpasta (con|al|a la|alla|a los|primavera)|napolitan|siciliana|gorgonzola'),
 ('Francesa', [], r'quiche|ratatouille|crepe|frances|coq au vin|bullabesa|bouillabaisse|croissant|sufle|souffl|gratin|bourguignon|eclair|macaron|madeleine|profiterol|vichyssoise|nicoise|creme brul|brulee|beurre|provenzal|hollandais|holandesa|bearnesa|tarta tatin|tatin|roquefort|cordon bleu|cassoulet|parmentier|fondue|raclette|\bcroque\b|milhojas|vol au vent|volovan|paris|bechamel'),
 ('Estadounidense', [], r'american[oa]|brownie|hamburgues|cupcake|cookies|pancake|mac and cheese|coleslaw|hot ?dog|nuggets|cheesecake|buffalo|donut|barbacoa|bbq|\bbagel|club|sloppy|cajun|california|new york|nueva york|red velvet|muffin|carrot cake|pastel de carne|waldorf|cesar|smoothie|blondies|corn dog|banderillas'),
 ('Mexicana', ['mexicanas', 'sinaloenses', 'veracruzanas', 'yucatecas', 'poblanas', 'chiapanecas'], r'mexican|\btacos?\b|enchilad|quesadill|burrito|guacamole|\bmole\b|pozole|chilaquil|fajita|nachos|elote|tamal|nopal|tinga|cochinita|pibil|horchata de arroz|enmolad|chipotle|esquite|tostadas de|sopes|huarache|gorditas|birria|huevos rancheros|flautas|jamaica'),
 ('Peruana', ['peruanas', 'de Piura', 'amazónicas de Perú'], r'peruan|\bceviche|cebiche|lomo saltado|aji de gallina|causa |tiradito|papa a la huancaina|huancain|anticucho|chaufa|tacu tacu|seco de'),
 ('Argentina', ['argentinas', 'de Buenos Aires', 'de Chubut'], r'argentin|chimichurri|alfajor|locro|milanesa|choripan|provoleta|matambre|empanadas (criollas|saltenas|tucumanas|mendocinas)|dulce de leche'),
 ('Colombiana', ['colombianas', 'antioqueñas', 'bogotanas', 'llaneras'], r'colombian|bandeja paisa|ajiaco|sancocho|pandebono|bunuelos colombianos|patacon'),
 ('Venezolana', ['venezolanas', 'caraqueñas'], r'venezolan|arepa|pabellon|tequeno|hallaca|cachapa|quesillo|asado negro'),
 ('Chilena', ['chilenas'], r'chilen|pastel de choclo|pebre|sopaipilla|curanto|charquican'),
 ('Caribeña', [], r'cuban|dominican|puertorri|mofongo|ropa vieja|moros y cristianos|mojito|jamaiquin|caribe|tostones|pina colada|congri'),
 ('Española', ['españolas', 'andaluzas', 'catalanas', 'gallegas', 'valencianas', 'vascas', 'asturianas', 'riojanas', 'cordobesas'],
  r'espanol|gazpacho|salmorejo|paella|fideua|croqueta|tortilla de (patata|papa|espinaca|calabacin|cebolla|bacalao|gamba|esparrago)|\bcallos\b|cocido|fabada|pisto|migas\b|bravas|ajillo|pil ?pil|a la gallega|a la vasca|vizcain|marinera|escabeche|ajo ?blanco|marmitako|escalivada|romesco|calcot|empanada gallega|torrija|crema catalana|\bpolvoron|mantecado|roscon|rosquilla|bunuelos|leche frita|natillas|arroz (con leche|negro|al horno|a banda|caldoso|meloso)|jamon (serrano|iberico)|chistorra|\blacon|manchego|zarangollo|ensaladilla|boquerones|pulpo|calamares|chipirones|merluza|bacalao|chorizo|morcilla|alioli|tigres|mejillones|almejas|rabo de toro|flamenquin|cochinillo|cordero|lechazo|patatas (a la|con|guisadas|rellenas|panadera)|lentejas (con|estofadas|guisadas|a la)|garbanzos con|potaje|judias|fabes|alubias|huevos rotos|solomillo al whisky|carrillera|sobrasada|cocas?\b|turron|churros|mazapan|panellets|piquillo|espinacas con garbanzos|san jacobo|empanadillas|albondigas|menestra|cebon|pimientos rellenos|sepia|gambas'),
]
PAISES = dict(MEX='Mexicana', PER='Peruana', ARG='Argentina', URY='Argentina', COL='Colombiana', VEN='Venezolana', CHL='Chilena', CUB='Caribeña', PRI='Caribeña', DOM='Caribeña',
  ECU='Latinoamericana', SLV='Latinoamericana', GTM='Latinoamericana', BOL='Latinoamericana', NIC='Latinoamericana', CRI='Latinoamericana', PAN='Latinoamericana', HND='Latinoamericana', PRY='Latinoamericana')
ASIA = {'Japonesa', 'China', 'Tailandesa', 'Coreana', 'Vietnamita', 'India', 'Asiática'}
def cocina(nom, cats, pais):
    n = norm(nom); c = ' '.join(cats)
    for k, et, _ in COCINAS:
        if any(re.search(r'\b' + e + r'\b', c) for e in et): return k
    for k, _, rx in COCINAS[:7]:
        if re.search(rx, n): return k
    if re.search(r'\bsoja\b|\bsoya\b|\bwok\b|\btofu\b|leche de coco|jengibre|\bnoodles?\b|sesamo|asiatic|oriental|fideos de arroz|filipin|indones', n) and 'milanesa' not in n: return 'Asiática'
    if pais in PAISES: return PAISES[pais]
    for k, _, rx in COCINAS[7:]:
        if re.search(rx, n): return k
    return 'Casera'

def curso(nom, tiempo, cats, ings):
    n = norm(nom); az = sum((i['g'] or 0) for i in ings if i['f'] is not None and FOODS[i['f']]['n'] in ('Azúcar', 'Azúcar moreno', 'Miel', 'Leche condensada', 'Dulce de leche', 'Chocolate negro', 'Chocolate con leche', 'Edulcorante', 'Helado', 'Crema pastelera', 'Gelatina', 'Mermelada', 'Galletas'))
    sal = any(i['f'] is not None and (FOODS[i['f']]['pas'] in 'CP' or FOODS[i['f']]['n'] in ('Cebolla', 'Ajo', 'Pimienta', 'Pimiento rojo', 'Pastilla de caldo', 'Caldo')) for i in ings)
    if re.search(r'^(batido(?! para)|licuado|zumo|jugo|smoothie|coctel(?! de (cam|gam|mar|lan))|limonada|cafe|capuch|te |agua de|agua fresca|horchata|sangria|mojito|margarita|ponche|infusion|chocolate (caliente|a la taza)|granizado|caipi|daiquiri|pina colada|michelada|licor|refresco|bebida|leche (merengada|dorada|de almendra|de avena|de coco|de arroz)|atole|champurrado|chicha\b|frappe|milk ?shake|malteada|pisco|limoncello|crema de (whisky|orujo)|tepache|clericot|mistela|gin|kefir|kombucha|rompope|ponche)', n): return 'bebida'
    if re.search(r'^(salsa|mayonesa|alioli|pesto|chimichurri|mojo|vinagreta|alino|aderezo|bechamel|ketchup|guacamole|pebre|sofrito|caldo|fumet|fondo|marinad|adobo|mole\b|masa|pasta quebrada|mantequilla de|mermelada|confitura|jalea|romesco|gravy|chutney|pico de gallo|base (de|para)|relleno (de|para)|hojaldre casero|encurtid|pan rallado)', n) and tiempo != 'Plato principal': return 'salsa'
    if tiempo == 'Postre' and not sal: return 'postre'
    if az > 60 and not sal and tiempo != 'Desayuno': return 'postre' if tiempo not in ('Merienda',) else 'merienda'
    if re.search(r'\b(tarta|bizcocho|galletas|helado|flan|mousse|pastel|budin|brownie|natillas|sorbete|trufas|postre|dulce|torta) (de )?(chocolate|manzana|limon|queso|fresa|naranja|vainilla|yogur|coco|crema|zanahoria|nata|galletas|frutas?)', n) and not sal: return 'postre'
    if tiempo == 'Desayuno': return 'desayuno'
    if tiempo in ('Merienda', 'Cumpleaños'): return 'merienda'
    if tiempo == 'Plato principal' or tiempo == 'Cena': return 'principal'
    if tiempo == 'Acompañamiento': return 'guarnicion'
    if tiempo == 'Entrante': return 'entrante'
    if tiempo == 'Postre': return 'postre'
    if re.search(r'^(pan |panes|pan$|arepa|tostad|tortitas|panque|huevos|porridge|avena|granola|gofres|waffl)', n): return 'desayuno'
    if re.search(r'^(arroz blanco|pure|patatas fritas|papas fritas|ensalada de col|verduras|guarnicion)', n): return 'guarnicion'
    if re.search(r'^(ensalada|crema|sopa|croqueta|empanadilla|canape|rollit|tartaleta|pate|dip|pincho|brocheta|montadito|bolitas|palitos|nachos|hummus)', n): return 'entrante'
    prot = sum((i['g'] or 0) for i in ings if i['f'] is not None and FOODS[i['f']]['pas'] in 'CP')
    return 'principal' if prot > 150 or any(i['f'] is not None and FOODS[i['f']]['n'] in ('Pasta', 'Arroz', 'Fideos', 'Lentejas', 'Garbanzos', 'Alubias') for i in ings) else 'entrante'

ANIMAL = {'Caldo', 'Pastilla de caldo', 'Gelatina', 'Manteca de cerdo', 'Hamburguesas', 'Salsa boloñesa', 'Pasta rellena', 'Gyozas', 'Salsa de soja', 'Salsa picante', 'Nubes de azúcar'}
VEGANO_NO = {'Miel', 'Mayonesa', 'Dulce de leche', 'Chocolate con leche', 'Galletas', 'Pesto', 'Bechamel', 'Crema pastelera', 'Ñoquis', 'Fideos asiáticos', 'Pan', 'Hojaldre', 'Masa quebrada', 'Margarina', 'Chocolate negro'}
GLUTEN = {'Harina de trigo', 'Harina integral', 'Pan', 'Pan rallado', 'Tortillas de trigo', 'Hojaldre', 'Masa quebrada', 'Masa de pizza', 'Pasta filo', 'Pasta', 'Fideos', 'Fideos asiáticos', 'Pasta rellena', 'Ñoquis', 'Gyozas',
  'Cuscús', 'Avena', 'Cereales', 'Seitán', 'Galletas', 'Cerveza', 'Salsa de soja', 'Bechamel', 'Crema pastelera', 'Pastilla de caldo', 'Surimi', 'Hamburguesas', 'Salchichas', 'Morcilla', 'Salsa boloñesa', 'Levadura', 'Chocolate con leche', 'Harina de arroz', 'Miso', 'Patatas fritas', 'Salsa picante', 'Kétchup', 'Helado', 'Chorizo', 'Chocolate negro', 'Mostaza', 'Obleas de empanada', 'Obleas de arroz y wonton'}
LACTOSA = {'Dulce de leche', 'Chocolate con leche', 'Galletas', 'Bechamel', 'Crema pastelera', 'Helado', 'Pesto', 'Pasta rellena', 'Ñoquis', 'Pan', 'Hojaldre', 'Masa quebrada', 'Margarina', 'Pan rallado', 'Salsa boloñesa', 'Chocolate negro', 'Mayonesa', 'Salchichas', 'Jamón cocido', 'Fiambre de pavo', 'Tortillas de trigo', 'Masa de pizza', 'Hamburguesas'}
HUEVO = {'Huevo', 'Clara de huevo', 'Yema de huevo'}
def dietas(ings, texto):
    d = []
    if any(i['f'] is None for i in ings) and sum(i['f'] is None for i in ings) > 0: des = True
    else: des = False
    F = [FOODS[i['f']] for i in ings if i['f'] is not None]; N = {f['n'] for f in F}
    carne = any(f['pas'] in 'CP' for f in F) or N & {'Manteca de cerdo', 'Hamburguesas', 'Salsa boloñesa', 'Pasta rellena', 'Gyozas'}
    tx = norm(' '.join(i['n'] for i in ings))
    veg_caldo = not re.search(r'caldo de (pollo|carne|ave|pescado|res|gallina|jamon|cocido|marisco|camaron)|fumet|dashi|ostras|ostion|hoisin|nam pla|salsa de pescado|perrins|worcester|inglesa|gelatina|grenetina|colapez|consome|nube|malvavisco|fondo de', tx) and not (N & {'Caldo', 'Pastilla de caldo'} and not re.search(r'(verdura|vegetal)', tx))
    if not des and not carne and veg_caldo:
        d.append('veg')
        lac = any(f['pas'] == 'L' and f['n'] not in () for f in F)
        if not lac and not N & VEGANO_NO: d.append('vgn')
    if not des and not N & GLUTEN and not re.search(r'trigo|cebada|centeno|\bpan\b|harina(?! de (maiz|arroz|garbanzo))', tx): d.append('sg')
    if not des and not N & LACTOSA and not any(f['pas'] == 'L' and f['n'] not in HUEVO for f in F): d.append('sl')
    return d

MALOS = re.compile(r'thermomix|bebe|perros?\b(?! caliente)|gatos?\b|diabet|embaraz|adelgaz|quema ?gras|detox|desintox|gripe|\btos\b|medicin|remedio|marihuana|cannabis|para la piel|colacion|en conserva$|^conserva|jabon|plastilina|para ninos de|lombriz|pampers|\bii+\b|vagina|pene\b|puta|para mascotas|^como |engordar|ganar masa|tortuga|iguana|delfin|ballena|tiburon|cuy\b|borrach|halloween|sin nombre|a mi manera|mi estilo|improvis|receta')
def procesa(nom, ing_txt, pasos_txt, mins, rac, dif, tiempo, cats, pais, nota, votos, url, fuente, truco='', af=None, fijo_curso=None, fijo_nota=None):
    ings = [ingrediente(t) for t in ing_txt if t.strip()]
    cur = fijo_curso or curso(nom, tiempo, cats, ings)
    tx = nom + ' ' + ' '.join(pasos_txt)
    n, peso, verd, eur, con = nutricion(ings, rac, tx if not af else nom)
    r = dict(n=nom, i=ings, p=pasos_txt, t=mins, r=rac, d=dif, c=cur, k=cocina(nom, cats, pais), sal=salud(n, peso, verd, cur), nut=n, peso=peso, eur=eur, con=con,
             v=votos, nota=nota, url=url, fu=fuente, tr=truco, af=af, die=dietas(ings, tx))
    basicos = {'Sal', 'Pimienta', 'Agua', 'Aceite de oliva', 'Aceite de girasol', 'Especias', 'Pimentón', 'Hierbas frescas'}
    r['ni'] = len({i['f'] if i['f'] is not None else i['n'] for i in ings if i['f'] is None or FOODS[i['f']]['n'] not in basicos})
    if fijo_nota is not None: r['sab'], r['se'] = fijo_nota, 1
    else:
        m = 6; r['sab'] = round(2 * ((nota or 0) * votos + 4.05 * m) / (votos + m), 1); r['se'] = 1 if votos < 3 else 0
    return r

def minutos(s):
    m = re.match(r'(\d+):(\d+)', s or ''); return int(m[1]) * 60 + int(m[2]) if m else None

cand = []
for f in filas:
    ing, pas = lista(f['Ingredientes']), lista(f['Pasos'])
    t = minutos(f['Duracion']); rac = re.match(r'(\d+)', f['Comensales'] or '')
    nom0 = norm(f['Nombre'] or '')
    if not (2 <= len(ing) <= 18 and 2 <= len(pas) <= 16 and t and rac) or MALOS.search(nom0) or not (6 <= len(nom0) <= 62): continue
    rac = int(rac[1])
    if not 1 <= rac <= 20: continue
    if sum(bool(re.match(r'^[\d½¼¾⅓⅔]', x)) for x in ing) / len(ing) < .7: continue
    m = re.search(r'([\d,.]+) \(([\d.]+) voto', f['Valoracion y Votos'] or '')
    nota, votos = (float(m[1].replace(',', '.')), int(m[2].replace('.', ''))) if m else (None, 0)
    if votos and nota < 3 : continue
    ps, truco = limpia_pasos(pas)
    L = sum(map(len, ps))
    if len(ps) < 2 or not 180 <= L <= 2600 or L < .6 * sum(map(len, pas)): continue
    dif = {'Dificultad muy baja': 1, 'Dificultad baja': 1, 'Dificultad media': 2, 'Dificultad alta': 3, 'Dificultad muy alta': 3}.get(f['Dificultad'])
    if dif in (None, 1) and (len(ps) >= 9 and len(ing) >= 10 and t >= 60): dif = 2
    if dif == 2 and len(ps) >= 9 and t >= 90: dif = 3
    if dif is None: dif = 1 if t <= 45 and len(ing) <= 9 else 2
    nom = arregla(f['Nombre'])
    af = [0, 0] if re.search(r'freidora de aire|airfryer', nom0) else None
    r = procesa(nom, ing, ps, t, rac, dif, f['Tiempo'], lista(f['Categoria']), f['Pais'], nota, votos, f['URL'], 'abuela', truco, af)
    if r['con'] < .85 or not 25 <= r['nut']['kcal'] <= 1250 or r['peso'] < 15 or r['peso'] > 1400: continue
    if r['c'] == 'principal' and r['nut']['kcal'] < 110: continue
    r['q'] = r['sab'] + min(votos, 60) / 45 + min(L, 900) / 900 + (.5 if f['Dificultad'] else 0) + (.4 if r['con'] == 1 else 0)
    cand.append(r)
print('candidatas', len(cand), collections.Counter(r['k'] for r in cand))

# ---------- quitar repetidas
VACIAS = set('de del la el los las con sin y e a al en para por un una facil faciles casero casera caseros caseras rapido rapida tradicional original autentico autentica clasico clasica estilo rico rica deliciosa delicioso paso muy economico economica sencillo sencilla saludable especial light'.split())
def clave(n): return frozenset(re.sub(r'(es|s)$', '', w) for w in norm(n).split() if w not in VACIAS)
cand.sort(key=lambda r: -r['q'])
vistos, unicas, idx = set(), [], collections.defaultdict(list)
for r in cand:
    k = clave(r['n'])
    if not k or k in vistos: continue
    if any(len(k & o) / len(k | o) >= .75 for w in k for o in idx[w]): continue
    vistos.add(k); unicas.append(r)
    for w in k: idx[w].append(k)
print('sin repetir', len(unicas))

# ---------- selección equilibrada
ture = []
DM = dict(facil=1, media=2, dificil=3); CM = dict(postres='postre', principales='principal', entrantes='entrante', desayunos='desayuno', guarniciones='guarnicion', acompanamientos='guarnicion', ensaladas='entrante', sopas='entrante', salsas='salsa', bebidas='bebida', meriendas='merienda')
for l in open(TURE, encoding='utf8'):
    o = json.loads(l)
    fmt = lambda q: '' if q is None else str(int(q)) if q == int(q) else str(q)
    it = [' '.join(x for x in [fmt(i['cantidad']), (i['unidad'] or '') if i['unidad'] != 'ud' else '', i['ingrediente']] if x) for i in o['ingredientes']]
    cur = next((CM[c] for c in o['tipo_de_plato'] if c in CM), None)
    ps = [p['texto'] for p in o['pasos']]
    r = procesa(o['titulo'], it, ps, o['minutos_total'], o['raciones'], DM[o['dificultad']], None, [], '', None, 0, o['url'], 'ture', fijo_curso=cur)
    c = (o['cocina'] or [''])[0]
    mapa = {'espanola': 'Española', 'italiana': 'Italiana', 'mexicana': 'Mexicana', 'japonesa': 'Japonesa', 'china': 'China', 'india': 'India', 'griega': 'Griega', 'francesa': 'Francesa', 'tailandesa': 'Tailandesa', 'peruana': 'Peruana', 'coreana': 'Coreana', 'marroqui': 'Árabe', 'turca': 'Árabe', 'libanesa': 'Árabe', 'estadounidense': 'Estadounidense', 'vietnamita': 'Vietnamita'}
    r['k'] = mapa.get(c, r['k'])
    r['q'] = 9
    if r['nut']['kcal'] <= 1250: ture.append(r)
CUOTA = {'Japonesa': 90, 'China': 90, 'India': 90, 'Tailandesa': 30, 'Coreana': 30, 'Vietnamita': 20, 'Asiática': 70, 'Árabe': 85, 'Griega': 25, 'Italiana': 210, 'Francesa': 95, 'Estadounidense': 105, 'Mexicana': 215,
         'Peruana': 90, 'Argentina': 95, 'Colombiana': 60, 'Venezolana': 65, 'Chilena': 45, 'Caribeña': 45, 'Latinoamericana': 40, 'Española': 385}
TOPE_CURSO = {'bebida': 75, 'salsa': 70, 'postre': 470, 'merienda': 70}
CA = dict(gua='guarnicion', ent='entrante', pri='principal', des='desayuno', pos='postre', sna='merienda')
def frase(p): p = p.strip(); return p[0].upper() + p[1:] + '.'
asia = []
for l in open(os.path.join(AQUI, 'asia.txt'), encoding='utf8'):
    n, c, rac, t, k, d, s, ing, ps = l.rstrip('\n').split('|')
    r = procesa(n, ing.split(';'), [frase(p) for p in ps.split(' / ')], int(t), int(rac), int(d), None, [], '', None, 0, '', 'propia', fijo_curso=CA[c], fijo_nota=float(s))
    r['k'] = k; r['q'] = 9; asia.append(r)
sel, nk, nc = asia + ture, collections.Counter(r['k'] for r in ture), collections.Counter(r['c'] for r in ture)
claves = {clave(r['n']) for r in sel}
def mete(r):
    if r['c'] in TOPE_CURSO and nc[r['c']] >= TOPE_CURSO[r['c']]: return False
    if clave(r['n']) in claves: return False
    sel.append(r); nk[r['k']] += 1; nc[r['c']] += 1; claves.add(clave(r['n'])); r['x'] = 1; return True
af0 = [r for r in unicas if r['af']]
for r in unicas:
    if r['af']: continue
    if r['k'] in CUOTA and nk[r['k']] < CUOTA[r['k']] and (r['v'] >= 3 or r['k'] in ASIA | {'Árabe', 'Griega'}): mete(r)
# comidas para salir del paso y desayunos: que haya de sobra
for r in unicas:
    if not r.get('x') and not r['af'] and r['ni'] <= 5 and r['t'] <= 20 and r['v'] >= 1 and sum(1 for x in sel if x['ni'] <= 5 and x['t'] <= 20) < 330: mete(r)
nd = nc['desayuno']
for r in unicas:
    if not r.get('x') and not r['af'] and r['c'] == 'desayuno' and nc['desayuno'] < 150: mete(r)
for r in unicas:
    if not r.get('x') and not r['af'] and r['d'] == 3 and r['v'] >= 1: mete(r)
for r in unicas:
    if len(sel) >= META: break
    if not r.get('x') and not r['af'] and r['v'] >= 3: mete(r)
if len(sel) > META:   # recorta por las peor puntuadas de las cocinas con más recetas
    quita = {id(r) for r in sorted([r for r in sel if r['k'] in ('Casera', 'Española', 'Mexicana', 'Italiana') and r['fu'] == 'abuela' and r['d'] < 3 and not (r['ni'] <= 5 and r['t'] <= 20)], key=lambda r: r['q'])[:len(sel) - META]}
    sel = [r for r in sel if id(r) not in quita]
print('seleccionadas', len(sel))

# ---------- air fryer
afs = []
for l in open(os.path.join(AQUI, 'airfryer.txt'), encoding='utf8'):
    n, c, rac, t, temp, ta, d, s, ing, ps = l.rstrip('\n').split('|')
    r = procesa(n, ing.split(';'), [frase(p) for p in ps.split(' / ')], int(t), int(rac), int(d), None, [], '', None, 0, '', 'propia', af=[int(temp), int(ta)], fijo_curso=CA[c], fijo_nota=float(s))
    r['q'] = 9; afs.append(r)
for r in af0:
    tx = ' '.join(r['p']); g = re.search(r'(1[4-9]0|200|210) ?[ºo°]', tx); m = re.search(r'(\d+) minutos', tx)
    r['af'] = [int(g[1]) if g else 0, 0]; r['n'] = re.sub(r' en (freidora de aire( airfryer)?|airfryer)$', ' en air fryer', r['n'])
    if clave(r['n']) not in {clave(x['n']) for x in afs}: afs.append(r)
print('air fryer', len(afs))
todo = sel + afs
json.dump(todo, open(OUT, 'w', encoding='utf8'), ensure_ascii=False)
C = collections.Counter
print('TOTAL', len(todo)); print(C(r['k'] for r in todo).most_common()); print(C(r['c'] for r in todo)); print('nivel', C(r['d'] for r in todo))
print('rapidas<=20 y <=5 ing', sum(r['ni'] <= 5 and r['t'] <= 20 for r in todo)); print('dietas', C(x for r in todo for x in r['die']))
import statistics as st
for c in sorted({r['c'] for r in todo}):
    x = [r for r in todo if r['c'] == c]; print(c, len(x), 'salud', round(st.mean(r['sal'] for r in x), 1), min(r['sal'] for r in x), max(r['sal'] for r in x), 'kcal med', round(st.median(r['nut']['kcal'] for r in x)), 'eur', round(st.median(r['eur'] for r in x), 2))
des = C(i['n'].lower() for r in todo for i in r['i'] if i['f'] is None); print('desconocidos', sum(des.values()), des.most_common(60))
