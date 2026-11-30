"""Met Méthode des J aux couleurs de L'appli de mes rêves (visuel seulement).

Une seule table de correspondance : chaque couleur de l'ancien design donne toujours la même nouvelle couleur,
dans la feuille de style, dans les couleurs posées par le code et dans le dégradé des niveaux.
Règle : on oublie la teinte des anciennes couleurs. Le bordeaux remplace uniquement le noir ; les autres couleurs
sont classées du plus foncé au plus clair : Raspberry Rose, Bougie Blossom, Sea Mist, Sunlit, Peach Sorbet,
Dolce Pink pâle. Blanc et gris gardés.

Lit methode-des-j/style.css et methode-des-j/app.js (originaux, jamais modifiés) et écrit :
  - style-reves.css         : mode clair
  - style-reves-sombre.css  : mode sombre (fonds clairs -> noir AMOLED)
  - app-reves.js            : app.js où seules des couleurs changent (vérifié)
  - couleurs.md             : la table de correspondance, pour la relire
Lancer depuis la racine du dépôt : python3 outils/style-reves.py
"""
import re, colorsys, pathlib

racine = pathlib.Path(__file__).resolve().parent.parent
dossier = racine / 'methode-des-j'
css_source = (dossier / 'style.css').read_text(encoding='utf-8')
js_source = (dossier / 'app.js').read_text(encoding='utf-8')

# Palette La Dolce Vita + bordeaux, et leurs nuances (plus claires pour les fonds, plus foncées pour le texte lisible)
P = {
    'bordeaux': '6e1230', 'bordeaux-fonce': '3a0a1a', 'bordeaux-doux': '8e4a62',
    'raspberry-rose': 'e25472', 'bougie-blossom': 'f78ca8', 'dolce-pink': 'fadadd', 'dolce-pink-pale': 'fdeef0',
    'peach-sorbet': 'ffd1b6', 'peach-sorbet-fonce': 'b8572a', 'peach-sorbet-pale': 'fff1e8',
    'sunlit': 'ffe08a', 'sunlit-pale': 'fff5d6',
    'sea-mist': 'a7d8db', 'sea-mist-fonce': '2e6e73', 'sea-mist-pale': 'eaf6f6',
    # repères provisoires pour les gris, remplacés selon l'usage (texte/trait ou remplissage) par gris_selon_usage
    'gris-moyen': '123457', 'gris-clair': '123458',
}
# Mode sombre : fonds clairs -> noir ou presque, textes foncés -> clairs, couleurs moyennes gardées
SOMBRE = {
    'ffffff': '000000', 'bordeaux': 'fadadc',            # texte foncé -> texte rose clair (fadadc = Dolce Pink, repère pour les remplissages)
    'dolce-pink-pale': '000000',                         # fonds presque blancs -> noir AMOLED
    'peach-sorbet': '24140c', 'sunlit': '24200e',        # fonds clairs -> teintes très sombres de la même couleur
}

def hsl(h):
    r, g, b = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    H, L, S = colorsys.rgb_to_hls(r, g, b)
    return H * 360, S * 100, L * 100

# Échelle des niveaux 0 à 5 (choix de Pauline) : 0 Sea Mist, 1 Sunlit, 2 Peach Sorbet, 3 Dolce Pink, 4 Bougie Blossom, 5 Raspberry Rose.
NIVEAUX = ['sea-mist', 'sunlit', 'peach-sorbet', 'dolce-pink', 'bougie-blossom', 'raspberry-rose']
ANCIEN = [(173, 20, 87), (248, 83, 139), (249, 211, 224)]     # ancien dégradé des niveaux (0 -> 2,5 -> 5)

def rgb_de(h): return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
def hex_de(c): return '%02x%02x%02x' % tuple(round(x) for x in c)
def melange(a, b, f): return tuple(a[i] + (b[i] - a[i]) * f for i in range(3))

def ancien_niveau(v):
    v = max(0, min(5, v))
    return melange(ANCIEN[0], ANCIEN[1], v / 2.5) if v <= 2.5 else melange(ANCIEN[1], ANCIEN[2], (v - 2.5) / 2.5)

def nouveau_niveau(v):
    v = max(0, min(5, v)); k = min(4, int(v))
    return melange(rgb_de(P[NIVEAUX[k]]), rgb_de(P[NIVEAUX[k + 1]]), v - k)

def position_sur_ancienne_echelle(h):
    """Niveau (0 à 5) dont l'ancienne couleur est la plus proche de h, et la distance."""
    c = rgb_de(h)
    return min(((sum((a - b) ** 2 for a, b in zip(ancien_niveau(v / 20), c)) ** 0.5, v / 20) for v in range(101)))[::-1]

def classer(h):
    """Couleur qui remplace l'ancienne couleur h (nom de palette ou hexadécimal), ou None pour la garder.
    Règles de Pauline : le bordeaux remplace uniquement le noir ; les roses de l'ancienne échelle des niveaux prennent
    la nouvelle couleur du même niveau, partout où ils apparaissent ; une même ancienne couleur donne toujours la même."""
    H, S, L = hsl(h)
    if h in ('000000', 'ffffff'): return None          # #000 sert de masque ; le blanc reste blanc
    if h == 'ad1457': return 'bordeaux'                # accent : bordeaux pour textes et traits ; remplissages -> Bougie Blossom (voir remplissage)
    if L < 32: return 'bordeaux'                       # noir et presque noir (textes) -> bordeaux
    if S < 20:                                         # gris : plus de gris (voir gris_selon_usage)
        return 'gris-moyen' if L < 62 else 'gris-clair' if L < 97 else None
    rose = H >= 300 or H < 15
    if rose and L <= 91:
        v, d = position_sur_ancienne_echelle(h)
        if d < 70: return hex_de(nouveau_niveau(v))    # rose de l'échelle des niveaux -> nouvelle couleur du même niveau
    if rose: return 'dolce-pink-pale'                  # roses presque blancs (fonds) -> fond de l'appli
    # autres teintes (verts, jaunes, oranges, violets) : par clarté
    if L < 50: return 'raspberry-rose'
    if L < 70: return 'bougie-blossom'
    if L < 85: return 'sea-mist'
    if L < 91: return 'sunlit'
    if L < 97: return 'peach-sorbet'
    return 'dolce-pink-pale'

def hexa(nom): return P.get(nom, nom)

def table(sombre):
    t = {}
    for h in set(re.findall(r'#([0-9a-fA-F]{3,8})\b', css_source + js_source)) | {'ad1457', 'f8538b', 'f9d3e0', '6e1230'}:
        h = norm(h); nom = classer(h)
        if sombre:
            cle = 'ffffff' if h == 'ffffff' else nom
            if cle in SOMBRE: nom = SOMBRE[cle]
        if nom: t[h] = hexa(nom)
    return t

def norm(h):
    h = h.lower()
    if len(h) in (4, 8): h = h[:-1] if len(h) == 4 else h[:-2]
    return ''.join(c * 2 for c in h) if len(h) == 3 else h

def remplacer(texte, t):
    def f(m):
        brut = m.group(1); alpha = ''
        if len(brut) in (4, 8): alpha = brut[-1:] if len(brut) == 4 else brut[-2:]
        n = t.get(norm(brut))
        return '#' + n + alpha if n else m.group(0)
    return re.sub(r'#([0-9a-fA-F]{3,8})\b', f, texte)

def a_plat(css):
    return re.sub(r'box-shadow:([^;}]*)', lambda m: m.group(0) if 'inset' in m.group(1) else 'box-shadow:none', css)

def polices(css):
    css = css.replace("@font-face{font-family:'Chancery';font-weight:400;", "@font-face{font-family:'Dancing Script';font-weight:400 700;")
    css = css.replace("url(fonts/chancery.woff) format('woff')", "url(../fonts/dancing-script-600.woff2) format('woff2')")
    return css.replace("'Chancery'", "'Dancing Script'")

ENTETE = '/* Généré par outils/style-reves.py — ne pas modifier à la main. Correspondance des couleurs : couleurs.md */\n'
CLAIR, NOIR = table(False), table(True)
BOUGIE = P['bougie-blossom']

def regles(css, f):
    """Applique f(propriété, valeur) -> valeur à chaque déclaration de chaque règle."""
    def bloc(m):
        decls = re.split(r';(?![^(]*\))', m.group(2))
        out = []
        for d in decls:
            if ':' in d and not d.strip().startswith('@'):
                k, v = d.split(':', 1); out.append(k + ':' + f(k.strip(), v))
            else: out.append(d)
        return m.group(1) + '{' + ';'.join(out) + '}'
    return re.sub(r'([^{}]+)\{([^{}]*)\}', bloc, css)

def remplissage(css, bordeaux):
    """Règle de Pauline : le bordeaux ne sert que pour les textes et les traits ; en remplissage, l'accent est Bougie Blossom."""
    def f(k, v):
        if k.startswith('background') or k == '--pc':
            v = re.sub('#' + bordeaux + r'([0-9a-fA-F]{2})?\b', lambda m: '#' + BOUGIE + (m.group(1) or ''), v, flags=re.I)
            v = v.replace('var(--bord)', '#' + BOUGIE).replace('var(--bord2)', '#' + BOUGIE)
        return v
    return regles(css, f)

def lisible(css):
    """Texte blanc posé sur un fond clair -> bordeaux (mode clair)."""
    vars_ = dict(re.findall(r'--([a-z0-9]+):(#[0-9a-fA-F]{6})', re.search(r':root\{([^}]*)\}', css).group(1)))
    def clair(v):
        v = v.strip(); m = re.match(r'var\(--([a-z0-9]+)\)', v)
        if m: v = vars_.get(m.group(1), '')
        m = re.match(r'#([0-9a-fA-F]{6})$', v)
        return bool(m) and m.group(1).lower() != 'ffffff' and hsl(m.group(1).lower())[2] > 60
    def bloc(m):
        corps = m.group(2); fond = re.search(r'background(?:-color)?:([^;}!]+)', corps)
        if fond and clair(fond.group(1)):
            corps = re.sub(r'((?:^|;)color:)#fff(f{3})?\b', r'\1#6e1231', corps)
        return m.group(1) + '{' + corps + '}'
    return re.sub(r'([^{}]+)\{([^{}]*)\}', bloc, css)

# Gris -> palette selon l'usage. Textes et traits : bordeaux plus ou moins transparent (rose clair en sombre) ;
# remplissages : gris moyen -> Sea Mist, gris clair -> Dolce Pink (teinte sombre en mode sombre).
GRIS = {
    False: {'trait': {'123457': '6e1230b3', '123458': '6e123040'}, 'fond': {'123457': P['sea-mist'], '123458': P['dolce-pink']}},
    True: {'trait': {'123457': 'fadadcb3', '123458': 'fadadc40'}, 'fond': {'123457': P['sea-mist'], '123458': '2a0f18'}},
}
PROP_TRAIT = re.compile(r'^(color|border.*|outline.*|stroke.*|text-decoration.*|caret-color|column-rule.*|--muted|--line)$')
def gris_css(css, sombre):
    def f(k, v):
        g = GRIS[sombre]['trait' if PROP_TRAIT.match(k) else 'fond']
        return re.sub(r'#(123457|123458)([0-9a-fA-F]{2})?\b', lambda m: '#' + g[m.group(1)][:6] + (m.group(2) or g[m.group(1)][6:]), v)
    return regles(css, f)

clair_css = lisible(gris_css(remplissage(remplacer(css_source, CLAIR), P['bordeaux']), False))
sombre_css = gris_css(remplissage(remplacer(css_source, NOIR), 'fadadc'), True)
(dossier / 'style-reves.css').write_text(ENTETE + a_plat(polices(clair_css)), encoding='utf-8')
(dossier / 'style-reves-sombre.css').write_text(ENTETE + a_plat(polices(sombre_css)), encoding='utf-8')

# Couleurs posées par le code : mêmes correspondances. Le dégradé des niveaux part des mêmes anciennes couleurs
# (#ad1457 -> #f8538b -> #f9d3e0) et reçoit donc leurs équivalents.
ancien_scale = '''    var A = [173, 20, 87], B = [248, 83, 139], C = [249, 211, 224], f, p, q;
    v = Math.max(0, Math.min(5, v)); if (v <= 2.5) { f = v / 2.5; p = A; q = B; } else { f = (v - 2.5) / 2.5; p = B; q = C; }'''
assert js_source.count(ancien_scale) == 1, 'dégradé des niveaux introuvable : vérifier app.js'
etapes = ', '.join('[' + ', '.join(str(x) for x in rgb_de(P[n])) + ']' for n in NIVEAUX)
nouveau_scale = f'''    var N = [{etapes}], f, p, q; /* niveaux 0 à 5 : Sea Mist, Sunlit, Peach Sorbet, Dolce Pink, Bougie Blossom, Raspberry Rose */
    v = Math.max(0, Math.min(5, v)); var k = Math.min(4, Math.floor(v)); f = v - k; p = N[k]; q = N[k + 1];'''
code = js_source.replace(ancien_scale, nouveau_scale)
# texte des pastilles de niveau : lisible sur les nouvelles couleurs (bordeaux sur les clairs, blanc sur le Raspberry Rose)
ancien_texte = "b.style.color = c < 3 ? '#fff' : '#5c1530';"
assert code.count(ancien_texte) == 1, 'couleur du texte des pastilles introuvable'
code = code.replace(ancien_texte, "b.style.color = c >= 4.5 ? '#fff' : '#6e1230';")
def accent(m):
    avant = code[max(0, m.start() - 40):m.start()]
    trait = re.search(r'(strokeStyle|stroke=|\.color\s*=|color:|border)[^;,(]*$', avant)
    return m.group(1) + '#' + (P['bordeaux'] if trait else BOUGIE)
code = re.sub(r"(['\"])#ad1457\b", accent, code)
code = re.sub(r"(['\"])#([0-9a-fA-F]{3,8})\b", lambda m: m.group(1) + remplacer('#' + m.group(2), CLAIR), code)
def gris_js(m):
    avant = code[max(0, m.start() - 40):m.start()]
    usage = 'trait' if re.search(r'(strokeStyle|stroke=|\.color\s*=|color:|border)[^;,(]*$', avant) else 'fond'
    return m.group(1) + '#' + GRIS[False][usage][m.group(2)]
code = re.sub(r"(['\"])#(123457|123458)\b", gris_js, code)
seul = lambda s: re.sub(r'#[0-9a-fA-F]{3,8}\b', '#C', s)
verif = code.replace(nouveau_scale, ancien_scale).replace("b.style.color = c >= 4.5 ? '#C' : '#C';", "b.style.color = c < 3 ? '#C' : '#C';")
assert seul(verif.replace("b.style.color = c >= 4.5 ? '#fff' : '#6e1230';", "b.style.color = c < 3 ? '#fff' : '#5c1530';")) == seul(js_source), 'app-reves.js : autre chose que des couleurs a changé'
(dossier / 'app-reves.js').write_text(ENTETE + code, encoding='utf-8')

noms = {v: k for k, v in P.items()}
lignes = ['# Correspondance des couleurs de Méthode des J', '', 'Générée par `outils/style-reves.py`. Une ancienne couleur donne toujours la même nouvelle couleur.', '',
          '| Ancienne | Nouvelle (clair) | Nom | Nouvelle (sombre) |', '|---|---|---|---|']
for h in sorted(CLAIR, key=lambda x: (classer(x), hsl(x)[2])):
    lignes.append(f'| #{h} | #{CLAIR[h]} | {noms.get(CLAIR[h], "")} | #{NOIR.get(h, h)} |')
(dossier / 'couleurs.md').write_text('\n'.join(lignes) + '\n', encoding='utf-8')
print(f'{len(CLAIR)} couleurs converties ; palette utilisée : ' + ', '.join(sorted({noms[v] for v in CLAIR.values() if v in noms})))
