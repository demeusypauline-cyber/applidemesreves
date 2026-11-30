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
    'ui-fonce': '123459', 'ui-moyen': '12345a', 'ui-clair': '12345b', 'fond-pale': '12345c',
}
# Mode sombre : fonds clairs -> noir ou presque, textes foncés -> clairs, couleurs moyennes gardées
SOMBRE = {
    'peach-sorbet-pale': '1f120b',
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
    """Piste « Calme » (choix de Pauline) : la couleur sert seulement à l'information.
    - Interface (roses et gris de l'ancien design : fonds, cartes, contours, lignes, boutons) : neutre ;
      remplacée selon l'usage par usage_css / usage_js : textes et traits en bordeaux (plus ou moins léger),
      remplissages d'accent en Bougie Blossom, fonds clairs en blanc ou Dolce Pink pâle.
    - Données (niveaux, catégories des graphiques) : les couleurs de la palette (voir NIVEAUX et DONNEES).
    - Autres teintes de l'ancien design (verts, jaunes, oranges, lilas) : par clarté dans la palette.
    Une même ancienne couleur donne toujours la même nouvelle couleur pour un même usage."""
    H, S, L = hsl(h)
    if h in ('000000', 'ffffff'): return None          # #000 sert de masque ; le blanc reste blanc
    if h == 'fff8fa': return 'dolce-pink-pale'         # fond de page : celui de l'appli
    if L < 32: return 'bordeaux'                       # noir et presque noir (textes) -> bordeaux
    rose = H >= 300 or H < 15
    if S < 20 or (rose and not (0 <= H < 15 and S > 50 and L < 50)):   # gris et roses : interface
        if L > 94: return 'fond-pale'                  # presque blanc : blanc (fonds de cartes)
        return 'ui-fonce' if L < 50 else 'ui-moyen' if L < 85 else 'ui-clair'
    if rose: return 'raspberry-rose'                   # rouges d'alerte
    if L > 94: return 'fond-pale'
    if L < 50: return 'raspberry-rose'
    if L < 70: return 'bougie-blossom'
    if L < 85: return 'sea-mist'
    if L < 91: return 'sunlit'
    return 'peach-sorbet'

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
GRIS = {   # repère -> couleur, selon le thème (False = clair, True = sombre) et l'usage
    False: {'trait': {'123459': '6e1230', '12345a': '6e1230b3', '12345b': '6e123026', '12345c': '6e12301a'},
            'fond': {'123459': BOUGIE, '12345a': BOUGIE, '12345b': P['dolce-pink-pale'], '12345c': 'ffffff'}},
    True: {'trait': {'123459': 'fadadc', '12345a': 'fadadcb3', '12345b': 'fadadc2e', '12345c': 'fadadc1f'},
           'fond': {'123459': BOUGIE, '12345a': BOUGIE, '12345b': '1c0a12', '12345c': '000000'}},
}
PROP_TRAIT = re.compile(r'^(color|border.*|outline.*|stroke.*|text-decoration.*|caret-color|column-rule.*|--muted|--line|--bord|--bord2|--ink)$')
def gris_css(css, sombre):
    def f(k, v):
        g = GRIS[sombre]['trait' if PROP_TRAIT.match(k) else 'fond']
        return re.sub(r'#(12345[9abc])([0-9a-fA-F]{2})?\b', lambda m: '#' + g[m.group(1)][:6] + (m.group(2) or g[m.group(1)][6:]), v)
    return regles(css, f)

def texte_degrade(css, couleur):
    """Textes en dégradé (background-clip: text) : ce sont des textes, donc bordeaux uni (rose clair en sombre)."""
    def bloc(m):
        corps = m.group(2)
        if 'background-clip:text' in corps:
            corps = re.sub(r'(background(?:-image)?:)([^;}]*)', lambda d: d.group(1) + re.sub(r'#[0-9a-fA-F]{3,8}\b', '#' + couleur, d.group(2)), corps)
        return m.group(1) + '{' + corps + '}'
    return re.sub(r'([^{}]+)\{([^{}]*)\}', bloc, css)

clair_css = texte_degrade(lisible(gris_css(remplissage(remplacer(css_source, CLAIR), P['bordeaux']), False)), P['bordeaux'])
sombre_css = texte_degrade(gris_css(remplissage(remplacer(css_source, NOIR), 'fadadc'), True), 'fadadc')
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
ancien_donnees = "var C_LATE = '#ad1457', C_EXAM = '#f1b3c6', C_NORM = '#f8538b', C_PV = '#838383', C_PVL = '#3f3f3f', C_AV = '#f3a6c3', C_AVP = '#bdbdbd';"
# catégories de la charge de révision : en retard, examen, normal, en prévision, trait de prévision, en avance, en avance prévue
# choix de Pauline : en retard = bleu (comme le niveau 0) ; prévu et en avance = Bougie Blossom ; vagues de l'examen = Raspberry Rose ;
# prévisions = nuances de gris (version sombre entre parenthèses)
DONNEES = {'C_LATE': ('a7d8db', 'a7d8db'), 'C_EXAM': ('e25472', 'e25472'), 'C_NORM': ('f78ca8', 'f78ca8'), 'C_AV': ('f78ca8', 'f78ca8'),
           'C_PV': ('c9c9c9', '5c5c5c'), 'C_PVL': ('8f8f8f', '8f8f8f'), 'C_AVP': ('e3e3e3', '3d3d3d')}
ancien_texte = "b.style.color = c < 3 ? '#fff' : '#5c1530';"
# grille de régularité : même échelle que les niveaux, de peu de révision (Sea Mist) à beaucoup (Raspberry Rose)
ancien_grille = '''    var ST = [[249, 211, 224], [248, 83, 139], [173, 20, 87], [0, 0, 0]], SV = [0, 120, 300, 1440];
    function colFor(v) {
      if (v <= 0) return cols[0]; v = Math.min(1440, v); var i = 0; while (i < 2 && v > SV[i + 1]) i++;'''
nouvelle_grille = f'''    var ST = [{etapes}], SV = [1, 30, 60, 120, 300, 1440]; /* minutes : Sea Mist, Sunlit, Peach Sorbet, Dolce Pink, Bougie Blossom, Raspberry Rose */
    function colFor(v) {{
      if (v <= 0) return cols[0]; v = Math.max(1, Math.min(1440, v)); var i = 0; while (i < 4 && v > SV[i + 1]) i++;'''
TRAIT_JS = r'(strokeStyle|stroke=|\.color\s*=|color:|border)[^;,(]*$'

def produire_js(T, sombre):
    """app.js avec les couleurs de l'appli : mode clair (T = CLAIR) ou sombre (T = NOIR). Seules des couleurs changent."""
    code = js_source.replace(ancien_scale, nouveau_scale)
    assert code.count(ancien_grille) == 1, 'couleurs de la grille introuvables'
    code = code.replace(ancien_grille, nouvelle_grille)
    assert code.count(ancien_donnees) == 1, 'couleurs des catégories introuvables'
    nouveau_donnees = 'var ' + ', '.join(f"{k} = '#{v[1] if sombre else v[0]}'" for k, v in DONNEES.items()) + ';'
    code = code.replace(ancien_donnees, 'COULEURS_DES_CATEGORIES;')   # posées à la fin, pour échapper à la conversion générale
    # texte des pastilles de niveau : bordeaux sur les couleurs claires, blanc (noir en sombre) sur le Raspberry Rose
    assert code.count(ancien_texte) == 1, 'couleur du texte des pastilles introuvable'
    nouveau_texte = "b.style.color = c >= 4.5 ? '" + ('#000' if sombre else '#fff') + "' : '#6e1231';"
    code = code.replace(ancien_texte, nouveau_texte)
    trait_accent = 'fadadc' if sombre else P['bordeaux']
    code = re.sub(r"(['\"])#ad1457\b", lambda m: m.group(1) + '#' + (trait_accent if re.search(TRAIT_JS, code[max(0, m.start() - 40):m.start()]) else BOUGIE), code)
    code = re.sub(r"(['\"])#([0-9a-fA-F]{3,8})\b", lambda m: m.group(1) + remplacer('#' + m.group(2), T), code)
    code = re.sub(r"(['\"])#(12345[9abc])\b", lambda m: m.group(1) + '#' + GRIS[sombre]['trait' if re.search(TRAIT_JS, code[max(0, m.start() - 40):m.start()]) else 'fond'][m.group(2)], code)
    code = code.replace('COULEURS_DES_CATEGORIES;', nouveau_donnees)
    seul = lambda s: re.sub(r'#[0-9a-fA-F]{3,8}\b', '#C', s)
    verif = code.replace(nouveau_scale, ancien_scale).replace(nouvelle_grille, ancien_grille).replace(nouveau_donnees, ancien_donnees).replace(nouveau_texte, ancien_texte)
    assert seul(verif) == seul(js_source), 'autre chose que des couleurs a changé'
    return code

(dossier / 'app-reves.js').write_text(ENTETE + produire_js(CLAIR, False), encoding='utf-8')
(dossier / 'app-reves-sombre.js').write_text(ENTETE + produire_js(NOIR, True), encoding='utf-8')

noms = {v: k for k, v in P.items()}
lignes = ['# Correspondance des couleurs de Méthode des J', '', 'Générée par `outils/style-reves.py`. Une ancienne couleur donne toujours la même nouvelle couleur.', '',
          '| Ancienne | Nouvelle (clair) | Nom | Nouvelle (sombre) |', '|---|---|---|---|']
for h in sorted(CLAIR, key=lambda x: (classer(x), hsl(x)[2])):
    lignes.append(f'| #{h} | #{CLAIR[h]} | {noms.get(CLAIR[h], "")} | #{NOIR.get(h, h)} |')
(dossier / 'couleurs.md').write_text('\n'.join(lignes) + '\n', encoding='utf-8')
print(f'{len(CLAIR)} couleurs converties ; palette utilisée : ' + ', '.join(sorted({noms[v] for v in CLAIR.values() if v in noms})))
