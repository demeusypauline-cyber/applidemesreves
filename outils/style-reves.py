"""Produit les feuilles de style de Méthode des J aux couleurs de L'appli de mes rêves.

Lit methode-des-j/style.css (version d'origine, jamais modifiée) et écrit :
  - methode-des-j/style-reves.css        : mode clair (palette La Dolce Vita, Dancing Script, à plat)
  - methode-des-j/style-reves-sombre.css : mode sombre (fonds blancs -> noir AMOLED)
Seul le visuel change : aucun sélecteur ni aucune règle de disposition n'est retiré.
Lancer depuis la racine du dépôt : python3 outils/style-reves.py
"""
import re, pathlib

racine = pathlib.Path(__file__).resolve().parent.parent
source = (racine / 'methode-des-j' / 'style.css').read_text(encoding='utf-8')

def remplacer_couleurs(css, table):
    def f(m):
        h = m.group(1).lower(); alpha = ''
        if len(h) in (4, 8):  # couleur avec transparence : garder la transparence
            alpha = h[-1:] if len(h) == 4 else h[-2:]; h = h[:-1] if len(h) == 4 else h[:-2]
        if len(h) == 3: h = ''.join(c * 2 for c in h)
        n = table.get(h)
        return ('#' + n + alpha) if n else m.group(0)
    return re.sub(r'#([0-9a-fA-F]{3,8})\b', f, css)

def a_plat(css):
    # ombres portées supprimées ; ombres « inset » gardées (elles servent de bordures ou d'indicateurs)
    return re.sub(r'box-shadow:([^;}]*)', lambda m: m.group(0) if 'inset' in m.group(1) else 'box-shadow:none', css)

def polices(css):
    css = css.replace("@font-face{font-family:'Chancery';font-weight:400;", "@font-face{font-family:'Dancing Script';font-weight:400 700;")
    css = css.replace("url(fonts/chancery.woff) format('woff')", "url(../fonts/dancing-script-600.woff2) format('woff2')")
    return css.replace("'Chancery'", "'Dancing Script'")

CLAIR = {
    'ad1457': '6e1230',  # rose framboise -> bordeaux
    '5c1530': '4a0c20',  # bordeaux foncé
    'e58aa8': 'f78ca8',  # rose -> Bougie Blossom
    'f6c9d6': 'fadadd',  # rose clair -> Dolce Pink
    'fdeef2': 'fdedef',
    'fff8fa': 'fdeef0',  # fond -> fond de l'appli
    '2b1620': '3a0a1a',  # texte
    'f8538b': 'e91e63',  # rose vif -> Miami Magenta
}

clair = a_plat(polices(remplacer_couleurs(source, CLAIR)))
(racine / 'methode-des-j' / 'style-reves.css').write_text(
    '/* Généré par outils/style-reves.py à partir de style.css — ne pas modifier à la main. */\n' + clair, encoding='utf-8')
print('style-reves.css écrit')

# Mode sombre : les fonds blancs deviennent noir AMOLED, les teintes rose pâle deviennent un rose très sombre,
# le texte foncé devient rose clair et l'accent bordeaux devient Bougie Blossom (lisible sur le noir).
# '#000' n'est pas touché : il sert de masque (dégradés de fondu), pas de couleur.
FONDS_PALES = ['fff8fa', 'fdeef2', 'fbe3ec', 'fdf0f8', 'f6eefc', 'fff5f8', 'fdf6f9', 'fde0ea', 'f6e3ea', 'f3e1e8',
               'fffafa', 'fff4f9', 'fff3f7', 'fff3f3', 'fff0ef', 'ffe8e8', 'ffe3e0', 'ffd1e0', 'f6c9d6', 'fdf3f6',
               'fde6ee', 'faf3f6', 'f6e9ee', 'f9d3e0', 'fff6d8']
SOMBRE = {'ffffff': '000000', 'fff8fa': '000000'}
SOMBRE.update({c: '1c0a12' for c in FONDS_PALES if c not in SOMBRE})
SOMBRE.update({
    'ad1457': 'f78ca8',  # accent -> Bougie Blossom
    '5c1530': 'fadadd',  # bordeaux foncé (texte des pastilles) -> rose clair
    '2b1620': 'fadadd',  # texte -> Dolce Pink
    '8a6573': 'c9a3b1',  # texte secondaire
    'ecd3db': '3a1a26',  # traits
    'f0dde4': '3a1a26',
    'e58aa8': 'f78ca8',
    'f8538b': 'e91e63',
})
sombre = a_plat(polices(remplacer_couleurs(source, SOMBRE)))
(racine / 'methode-des-j' / 'style-reves-sombre.css').write_text(
    '/* Généré par outils/style-reves.py à partir de style.css — ne pas modifier à la main. Chargé seulement en mode sombre. */\n'
    + sombre, encoding='utf-8')
print('style-reves-sombre.css écrit')

# ---------- Couleurs posées par le code (app.js) ----------
# app-reves.js = copie de app.js où seules des couleurs changent (chaînes hexadécimales et dégradé des niveaux).
# Chargée seulement quand Méthode des J est affichée dans l'appli ; app.js reste l'original.
code = (racine / 'methode-des-j' / 'app.js').read_text(encoding='utf-8')
ancien_degrade = 'var A = [173, 20, 87], B = [248, 83, 139], C = [249, 211, 224], f, p, q;'
assert code.count(ancien_degrade) == 1, 'dégradé des niveaux introuvable : vérifier app.js'
# niveau 0 Miami Magenta -> niveau 2,5 rose soutenu -> niveau 5 Sunlit (en passant par Peach Sorbet)
code = code.replace(ancien_degrade, 'var A = [233, 30, 99], B = [240, 90, 135], C = [255, 224, 138], f, p, q;')
code = re.sub(r"(['\"])#([0-9a-fA-F]{3,8})\b", lambda m: m.group(1) + remplacer_couleurs('#' + m.group(2), CLAIR), code)
(racine / 'methode-des-j' / 'app-reves.js').write_text(
    '/* Généré par outils/style-reves.py à partir de app.js — seules des couleurs changent. Ne pas modifier à la main. */\n' + code,
    encoding='utf-8')
print('app-reves.js écrit')
