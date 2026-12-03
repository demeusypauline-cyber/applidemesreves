"""Met Méthode des J au design de L'appli de mes rêves (visuel seulement) — DA de Pauline (rose doux, pastels).

Interface : fond rose très pâle, cartes blanches, texte anthracite, texte secondaire gris mauve,
action et barres en rose vif, puces et pistes en rose pâle.
Données : pastels vifs (niveaux rose -> menthe, catégories de la charge de révision, dégradé rose pour la grille).
Une même ancienne couleur donne toujours la même nouvelle couleur pour un même usage (texte/trait ou remplissage).

Lit methode-des-j/style.css et methode-des-j/app.js (originaux : leurs calculs ne changent jamais sans accord de Pauline) et écrit :
  - style-reves.css / style-reves-sombre.css : feuilles de style claire et sombre
  - app-reves.js / app-reves-sombre.js       : app.js où seules des couleurs changent (vérifié ici)
  - couleurs.md                              : la table de correspondance
Lancer depuis la racine du dépôt : python3 outils/style-reves.py
"""
import re, colorsys, pathlib

racine = pathlib.Path(__file__).resolve().parent.parent
dossier = racine / 'methode-des-j'
css_source = (dossier / 'style.css').read_text(encoding='utf-8')
js_source = (dossier / 'app.js').read_text(encoding='utf-8')

# ---------- Couleurs du design (DA de Pauline : rose doux, cartes blanches, pastels) ----------
P = {
    'texte': '2e2a33', 'texte-2': '9a93a0', 'fond': 'fdf0f3', 'surface-2': 'fce6ec', 'accent': 'f05a8c',
    'peche': 'f2906b', 'peche-pale': 'ffe9df', 'jaune': 'f2b035', 'jaune-pale': 'fff4d6',
    'menthe': '4fb487', 'menthe-pale': 'e3f5ec', 'bleu': '6a9bd8', 'bleu-pale': 'e6effa', 'lavande': '9b87e8', 'lavande-pale': 'efeafb',
    # repères provisoires de l'interface, remplacés selon l'usage (texte/trait ou remplissage) par usage_css / usage_js
    'ui-fonce': '123459', 'ui-moyen': '12345a', 'ui-clair': '12345b', 'fond-pale': '12345c',
}
# Thème sombre (prune très foncé) : fonds clairs -> sombres, textes foncés -> clairs, couleurs vives gardées
SOMBRE = {
    'ffffff': '262029', 'fond': '1b1720', 'surface-2': '3a2531',
    'texte': 'f4eef3',        # texte clair (f4eef3 : repère pour les remplissages, voir usage_css)
    'texte-2': 'a99fad',
    'peche-pale': '3a2a24', 'jaune-pale': '3a3220', 'menthe-pale': '20332b', 'bleu-pale': '222c3a', 'lavande-pale': '2c2740',
}
ACCENT = {False: P['accent'], True: P['accent']}          # action : rose vif
TEXTE = {False: P['texte'], True: 'f4eef3'}
UI = {
    False: {'trait': {'123459': P['texte'], '12345a': P['texte-2'], '12345b': '2e2a3314', '12345c': '2e2a330d'},
            'fond': {'123459': P['accent'], '12345a': P['accent'], '12345b': P['surface-2'], '12345c': 'ffffff'}},
    True: {'trait': {'123459': 'f4eef3', '12345a': 'a99fad', '12345b': 'f4eef214', '12345c': 'f4eef20d'},
           'fond': {'123459': P['accent'], '12345a': P['accent'], '12345b': '3a2531', '12345c': '262029'}},
}
# Données : pastels vifs de la DA
NIVEAUX = ['f05a8c', 'f2906b', 'f2b035', '9b87e8', '6a9bd8', '4fb487']   # 0 à retravailler (rose) -> 5 maîtrisé (menthe)
GRILLE = {False: ['fde3eb', 'f9c2d4', 'f59bb9', 'f2779f', 'e2557f', 'c23a64'],   # peu -> beaucoup révisé
          True: ['4a2635', '6e3049', '964062', 'c04f7d', 'e66a98', 'f59bbd']}
# charge de révision : en retard, examen, normal (prévu), en avance, en prévision, trait de prévision, en avance prévue
DONNEES = {'C_LATE': ('f05a8c', 'f05a8c'), 'C_EXAM': ('f2b035', 'f2b035'), 'C_NORM': ('9b87e8', '9b87e8'), 'C_AV': ('4fb487', '4fb487'),
           'C_PV': ('e4dde4', '4a4250'), 'C_PVL': ('b9b0ba', '6e6474'), 'C_AVP': ('efe9ef', '3a3440')}

def hsl(h):
    r, g, b = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    H, L, S = colorsys.rgb_to_hls(r, g, b)
    return H * 360, S * 100, L * 100

def classer(h):
    """Nom de la nouvelle couleur pour l'ancienne couleur h, ou None pour la garder."""
    H, S, L = hsl(h)
    if h in ('000000', 'ffffff'): return None          # #000 sert de masque ; le blanc reste blanc
    if h == 'fff8fa': return 'fond'                    # fond de page
    if L < 32: return 'texte'                          # textes noirs ou presque
    rose = H >= 300 or H < 15
    if S < 20 or (rose and not (0 <= H < 15 and S > 50 and L < 50)):    # gris et roses : l'interface
        if L > 94: return 'fond-pale'
        return 'ui-fonce' if L < 50 else 'ui-moyen' if L < 85 else 'ui-clair'
    if rose: return 'accent'                           # rouges d'alerte
    if L > 94: return 'fond-pale'
    if H < 45: return 'peche' if L < 80 else 'peche-pale'       # oranges
    if H < 70: return 'jaune' if L < 80 else 'jaune-pale'       # jaunes
    if H < 170: return 'menthe' if L < 80 else 'menthe-pale'    # verts
    if H < 260: return 'bleu' if L < 80 else 'bleu-pale'        # bleus
    return 'lavande' if L < 80 else 'lavande-pale'              # violets

def norm(h):
    h = h.lower()
    if len(h) in (4, 8): h = h[:-1] if len(h) == 4 else h[:-2]
    return ''.join(c * 2 for c in h) if len(h) == 3 else h

def table(sombre):
    t = {}
    for h in set(re.findall(r'#([0-9a-fA-F]{3,8})\b', css_source + js_source)):
        h = norm(h); nom = classer(h)
        if sombre:
            cle = 'ffffff' if h == 'ffffff' else nom
            if cle in SOMBRE: nom = SOMBRE[cle]
        if nom: t[h] = P.get(nom, nom)
    return t

def remplacer(texte, t):
    def f(m):
        brut = m.group(1); alpha = ''
        if len(brut) in (4, 8): alpha = brut[-1:] if len(brut) == 4 else brut[-2:]
        n = t.get(norm(brut))
        return '#' + n + alpha if n else m.group(0)
    return re.sub(r'#([0-9a-fA-F]{3,8})\b', f, texte)

def regles(css, f):
    """Applique f(propriété, valeur) -> valeur à chaque déclaration de chaque règle."""
    def bloc(m):
        out = []
        for d in re.split(r';(?![^(]*\))', m.group(2)):
            if ':' in d and not d.strip().startswith('@'):
                k, v = d.split(':', 1); out.append(k + ':' + f(k.strip(), v))
            else: out.append(d)
        return m.group(1) + '{' + ';'.join(out) + '}'
    return re.sub(r'([^{}]+)\{([^{}]*)\}', bloc, css)

PROP_TRAIT = re.compile(r'^(color|border.*|outline.*|stroke.*|text-decoration.*|caret-color|column-rule.*|--muted|--line|--bord|--bord2|--ink)$')

def usage_css(css, sombre):
    """Repères de l'interface -> couleur selon l'usage ; texte posé en remplissage -> accent."""
    def f(k, v):
        g = UI[sombre]['trait' if PROP_TRAIT.match(k) else 'fond']
        v = re.sub(r'#(12345[9abc])([0-9a-fA-F]{2})?\b', lambda m: '#' + g[m.group(1)][:6] + (m.group(2) or g[m.group(1)][6:]), v)
        if k.startswith('background') or k == '--pc':
            v = re.sub('#' + TEXTE[sombre] + r'([0-9a-fA-F]{2})?\b', lambda m: '#' + ACCENT[sombre] + (m.group(1) or ''), v, flags=re.I)
            v = v.replace('var(--bord)', '#' + ACCENT[sombre]).replace('var(--bord2)', '#' + ACCENT[sombre])
        return v
    return regles(css, f)

def lisible(css, sombre):
    """Texte blanc posé sur un fond clair -> anthracite (thème clair)."""
    if sombre: return css
    vars_ = dict(re.findall(r'--([a-z0-9]+):(#[0-9a-fA-F]{6})', re.search(r':root\{([^}]*)\}', css).group(1)))
    def clair(v):
        v = v.strip(); m = re.match(r'var\(--([a-z0-9]+)\)', v)
        if m: v = vars_.get(m.group(1), '')
        m = re.match(r'#([0-9a-fA-F]{6})$', v)
        return bool(m) and m.group(1).lower() != 'ffffff' and hsl(m.group(1).lower())[2] > 62
    def bloc(m):
        corps = m.group(2); fond = re.search(r'background(?:-color)?:([^;}!]+)', corps)
        if fond and clair(fond.group(1)):
            corps = re.sub(r'((?:^|;)color:)#fff(f{3})?\b', r'\g<1>#2e2a34', corps)
        return m.group(1) + '{' + corps + '}'
    return re.sub(r'([^{}]+)\{([^{}]*)\}', bloc, css)

def a_plat(css):
    return re.sub(r'box-shadow:([^;}]*)', lambda m: m.group(0) if 'inset' in m.group(1) else 'box-shadow:none', css)

def polices(css):
    """Police de la DA : Poppins partout (l'écriture manuscrite Chancery devient Poppins gras)."""
    css = re.sub(r"@font-face\{font-family:'Chancery'[^}]*\}", '', css)
    return css.replace("'Chancery'", "'Poppins'")

ENTETE = '/* Généré par outils/style-reves.py — ne pas modifier à la main. Correspondance des couleurs : couleurs.md */\n'
CLAIR, NOIR = table(False), table(True)
for sombre, nom in ((False, 'style-reves.css'), (True, 'style-reves-sombre.css')):
    css = lisible(usage_css(remplacer(css_source, NOIR if sombre else CLAIR), sombre), sombre)
    (dossier / nom).write_text(ENTETE + a_plat(polices(css)), encoding='utf-8')

# ---------- Couleurs posées par le code ----------
rgb = lambda h: '[' + ', '.join(str(int(h[i:i + 2], 16)) for i in (0, 2, 4)) + ']'
ancien_scale = '''    var A = [173, 20, 87], B = [248, 83, 139], C = [249, 211, 224], f, p, q;
    v = Math.max(0, Math.min(5, v)); if (v <= 2.5) { f = v / 2.5; p = A; q = B; } else { f = (v - 2.5) / 2.5; p = B; q = C; }'''
nouveau_scale = f'''    var N = [{', '.join(rgb(h) for h in NIVEAUX)}], f, p, q; /* niveaux 0 (à retravailler, rose) à 5 (maîtrisé, menthe) */
    v = Math.max(0, Math.min(5, v)); var k = Math.round(v); f = 0; p = N[k]; q = N[k]; /* couleur du niveau le plus proche : les pastels ne se mélangent pas */'''
ancien_donnees = "var C_LATE = '#ad1457', C_EXAM = '#f1b3c6', C_NORM = '#f8538b', C_PV = '#838383', C_PVL = '#3f3f3f', C_AV = '#f3a6c3', C_AVP = '#bdbdbd';"
ancien_texte = "b.style.color = c < 3 ? '#fff' : '#5c1530';"
nouveau_texte = "b.style.color = (c >= 1.6 && c < 2.8) ? '#2e2a34' : '#ffffff';"   # texte foncé sur le jaune, blanc ailleurs
ancien_grille = '''    var ST = [[249, 211, 224], [248, 83, 139], [173, 20, 87], [0, 0, 0]], SV = [0, 120, 300, 1440];
    function colFor(v) {
      if (v <= 0) return cols[0]; v = Math.min(1440, v); var i = 0; while (i < 2 && v > SV[i + 1]) i++;'''
# donut des succès : parts plus claires que les pastilles (choix de Pauline) ; chiffres des parts en anthracite pour rester lisibles
ancien_donut = "COL = (J ? C_J : C_NIV).concat(['#cfcfd6'])"
nouveau_donut = {False: "COL = (J ? C_J : C_NIV).map(function (c) { var m = c.match(/\\d+/g); return 'rgb(' + m.map(function (x) { return Math.round(+x + (255 - x) * .4); }).join(',') + ')'; }).concat(['#ebe4ea'])",
                 True: "COL = (J ? C_J : C_NIV).map(function (c) { var m = c.match(/\\d+/g); return 'rgb(' + m.map(function (x) { return Math.round(+x + (255 - x) * .25); }).join(',') + ')'; }).concat(['#8d8392'])"}
ancien_chiffres = "g.fillStyle = i >= (J ? 5 : 4) ? '#5c1530' : '#fff';"
nouveau_chiffres = "g.fillStyle = '#2e2a34';"
TRAIT_JS = r'(strokeStyle|stroke=|\.color\s*=|color:|border|outline)[^;,(]*$'
for bout in (ancien_scale, ancien_donnees, ancien_texte, ancien_grille, ancien_donut, ancien_chiffres):
    assert js_source.count(bout) == 1, 'passage introuvable dans app.js : ' + bout[:60]

def produire_js(T, sombre):
    nouvelle_grille = f'''    var ST = [{', '.join(rgb(h) for h in GRILLE[sombre])}], SV = [1, 30, 60, 120, 300, 1440]; /* minutes révisées : peu -> beaucoup */
    function colFor(v) {{
      if (v <= 0) return cols[0]; v = Math.max(1, Math.min(1440, v)); var i = 0; while (i < 4 && v > SV[i + 1]) i++;'''
    nouveau_donnees = 'var ' + ', '.join(f"{k} = '#{v[1] if sombre else v[0]}'" for k, v in DONNEES.items()) + ';'
    code = js_source.replace(ancien_scale, nouveau_scale).replace(ancien_grille, nouvelle_grille)
    code = code.replace(ancien_donnees, 'COULEURS_DES_CATEGORIES;').replace(ancien_texte, 'COULEUR_TEXTE_PASTILLE;')
    code = code.replace(ancien_donut, 'COULEURS_DU_DONUT').replace(ancien_chiffres, 'COULEUR_CHIFFRES_DONUT;')
    code = re.sub(r"(['\"])#ad1457\b", lambda m: m.group(1) + '#' + (TEXTE[sombre] if re.search(TRAIT_JS, code[max(0, m.start() - 40):m.start()]) else ACCENT[sombre]), code)
    code = re.sub(r"(['\"])#([0-9a-fA-F]{3,8})\b", lambda m: m.group(1) + remplacer('#' + m.group(2), T), code)
    code = re.sub(r"(['\"])#(12345[9abc])\b", lambda m: m.group(1) + '#' + UI[sombre]['trait' if re.search(TRAIT_JS, code[max(0, m.start() - 40):m.start()]) else 'fond'][m.group(2)], code)
    # couleurs écrites rgba(r,g,b,a) : même conversion, transparence gardée
    def rgba(m):
        h = '%02x%02x%02x' % tuple(int(x) for x in m.group(1, 2, 3)); n = T.get(h)
        if n is None:
            nom = classer(h)
            if sombre and (('ffffff' if h == 'ffffff' else nom) in SOMBRE): nom = SOMBRE['ffffff' if h == 'ffffff' else nom]
            n = P.get(nom, nom) if nom else h
        if n in UI[sombre]['fond']:
            n = UI[sombre]['trait' if re.search(TRAIT_JS, code[max(0, m.start() - 40):m.start()]) else 'fond'][n][:6]
        return 'rgba(' + ','.join(str(int(n[i:i + 2], 16)) for i in (0, 2, 4)) + m.group(4)
    code = re.sub(r'rgba\((\d+),\s*(\d+),\s*(\d+)(,[^)]*\))', rgba, code)
    code = code.replace('COULEURS_DES_CATEGORIES;', nouveau_donnees).replace('COULEUR_TEXTE_PASTILLE;', nouveau_texte)
    code = code.replace('COULEURS_DU_DONUT', nouveau_donut[sombre]).replace('COULEUR_CHIFFRES_DONUT;', nouveau_chiffres)
    seul = lambda s: re.sub(r'rgba\(\d+,\s*\d+,\s*\d+', 'rgba(C', re.sub(r'#[0-9a-fA-F]{3,8}\b', '#C', s))
    verif = code.replace(nouveau_donut[sombre], ancien_donut).replace(nouveau_chiffres, ancien_chiffres).replace(nouveau_scale, ancien_scale).replace(nouvelle_grille, ancien_grille).replace(nouveau_donnees, ancien_donnees).replace(nouveau_texte, ancien_texte)
    assert seul(verif) == seul(js_source), 'autre chose que des couleurs a changé'
    return code

(dossier / 'app-reves.js').write_text(ENTETE + produire_js(CLAIR, False), encoding='utf-8')
(dossier / 'app-reves-sombre.js').write_text(ENTETE + produire_js(NOIR, True), encoding='utf-8')

noms = {v: k for k, v in P.items()}
lignes = ['# Correspondance des couleurs de Méthode des J (DA rose doux)', '',
          'Générée par `outils/style-reves.py`. Les repères ui-* et fond-pale dépendent de l\'usage : texte/trait ou remplissage.', '',
          '| Ancienne | Nouvelle (clair) | Nom | Nouvelle (sombre) |', '|---|---|---|---|']
for h in sorted(CLAIR, key=lambda x: (classer(x) or '', hsl(x)[2])):
    lignes.append(f'| #{h} | #{CLAIR[h]} | {noms.get(CLAIR[h], "")} | #{NOIR.get(h, h)} |')
(dossier / 'couleurs.md').write_text('\n'.join(lignes) + '\n', encoding='utf-8')
print(f'{len(CLAIR)} couleurs converties')
