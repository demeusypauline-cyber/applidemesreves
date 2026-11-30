"""Met Méthode des J aux couleurs de L'appli de mes rêves (visuel seulement).

Une seule table de correspondance : chaque couleur de l'ancien design donne toujours la même nouvelle couleur,
dans la feuille de style, dans les couleurs posées par le code et dans le dégradé des niveaux.
Règle : on oublie la teinte des anciennes couleurs. Le bordeaux remplace uniquement le noir ; les autres couleurs
sont classées du plus foncé au plus clair : Miami Magenta, Bougie Blossom, Sea Mist, Sunlit, Peach Sorbet,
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
    'miami-magenta': 'e91e63', 'bougie-blossom': 'f78ca8', 'dolce-pink': 'fadadd', 'dolce-pink-pale': 'fdeef0',
    'peach-sorbet': 'ffd1b6', 'peach-sorbet-fonce': 'b8572a', 'peach-sorbet-pale': 'fff1e8',
    'sunlit': 'ffe08a', 'sunlit-pale': 'fff5d6',
    'sea-mist': 'a7d8db', 'sea-mist-fonce': '2e6e73', 'sea-mist-pale': 'eaf6f6',
}
# Mode sombre : fonds clairs -> noir ou presque, textes foncés -> clairs, couleurs moyennes gardées
SOMBRE = {
    'ffffff': '000000', 'bordeaux': 'dolce-pink',        # texte foncé -> texte clair
    'dolce-pink-pale': '000000',                         # fonds presque blancs -> noir AMOLED
    'peach-sorbet': '24140c', 'sunlit': '24200e',        # fonds clairs -> teintes très sombres de la même couleur
}

def hsl(h):
    r, g, b = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    H, L, S = colorsys.rgb_to_hls(r, g, b)
    return H * 360, S * 100, L * 100

def classer(h):
    """Couleur de palette qui remplace l'ancienne couleur h, ou None pour la garder.
    Règle de Pauline : oublier la teinte des anciennes couleurs ; le bordeaux remplace uniquement le noir ;
    les autres couleurs sont classées du plus foncé au plus clair et chaque palier reçoit une couleur de la palette.
    Une même ancienne couleur donne donc toujours la même nouvelle couleur."""
    H, S, L = hsl(h)
    if h == '000000': return None                      # #000 sert de masque (fondus), pas de couleur
    if h == 'ffffff': return None                      # le blanc reste blanc
    if L < 32: return 'bordeaux'                       # noir et presque noir (textes) -> bordeaux
    if S < 20: return None                             # gris : gardés
    if L < 50: return 'miami-magenta'                  # foncée
    if L < 70: return 'bougie-blossom'                 # moyenne
    if L < 85: return 'sea-mist'                       # assez claire
    if L < 91: return 'sunlit'                         # claire
    if L < 97: return 'peach-sorbet'                   # très claire
    return 'dolce-pink-pale'                           # presque blanche : fond de l'appli

def hexa(nom): return P.get(nom, nom)

def table(sombre):
    t = {}
    for h in set(re.findall(r'#([0-9a-fA-F]{3,8})\b', css_source + js_source)) | {'ad1457', 'f8538b', 'f9d3e0'}:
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
(dossier / 'style-reves.css').write_text(ENTETE + a_plat(polices(remplacer(css_source, CLAIR))), encoding='utf-8')
(dossier / 'style-reves-sombre.css').write_text(ENTETE + a_plat(polices(remplacer(css_source, NOIR))), encoding='utf-8')

# Couleurs posées par le code : mêmes correspondances. Le dégradé des niveaux part des mêmes anciennes couleurs
# (#ad1457 -> #f8538b -> #f9d3e0) et reçoit donc leurs équivalents.
ancien = 'var A = [173, 20, 87], B = [248, 83, 139], C = [249, 211, 224], f, p, q;'
assert js_source.count(ancien) == 1, 'dégradé des niveaux introuvable : vérifier app.js'
rgb = lambda h: '[' + ', '.join(str(int(CLAIR[h][i:i + 2], 16)) for i in (0, 2, 4)) + ']'
code = js_source.replace(ancien, f"var A = {rgb('ad1457')}, B = {rgb('f8538b')}, C = {rgb('f9d3e0')}, f, p, q;")
code = re.sub(r"(['\"])#([0-9a-fA-F]{3,8})\b", lambda m: m.group(1) + remplacer('#' + m.group(2), CLAIR), code)
seul = lambda s: re.sub(r'#[0-9a-fA-F]{3,8}\b', '#C', s).replace(ancien, 'DEG')
assert seul(code.replace(code[code.index('var A = ['):code.index(', f, p, q;') + 10], ancien)) == seul(js_source), 'app-reves.js : autre chose que des couleurs a changé'
(dossier / 'app-reves.js').write_text(ENTETE + code, encoding='utf-8')

noms = {v: k for k, v in P.items()}
lignes = ['# Correspondance des couleurs de Méthode des J', '', 'Générée par `outils/style-reves.py`. Une ancienne couleur donne toujours la même nouvelle couleur.', '',
          '| Ancienne | Nouvelle (clair) | Nom | Nouvelle (sombre) |', '|---|---|---|---|']
for h in sorted(CLAIR, key=lambda x: (classer(x), hsl(x)[2])):
    lignes.append(f'| #{h} | #{CLAIR[h]} | {noms.get(CLAIR[h], "")} | #{NOIR.get(h, h)} |')
(dossier / 'couleurs.md').write_text('\n'.join(lignes) + '\n', encoding='utf-8')
print(f'{len(CLAIR)} couleurs converties ; palette utilisée : ' + ', '.join(sorted({noms[v] for v in CLAIR.values() if v in noms})))
