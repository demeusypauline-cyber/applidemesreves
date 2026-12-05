# Outil du 5 décembre 2026 : python3 outils/palette-stricte.py fichier.css … (déjà appliqué ; à relancer si une feuille réintroduit des mélanges).
# Convertit toutes les couleurs dérivées (color-mix, rgb, hex, dégradés) d'une feuille CSS vers les 6 couleurs
# de la palette + noir et blanc, exprimées en jetons de rôle (pour que le thème sombre reste lisible).
import re, sys, math
PAL = {'creme':'FFF8F4','blush':'F8D8E6','framboise':'D5306D','wine':'72263D','rose':'EF92C1','beurre':'F5E8AA','noir':'000000','blanc':'FFFFFF'}
TOK = {  # valeur claire des jetons existants (pour résoudre var())
 'creme':'FFF8F4','blush':'F8D8E6','framboise':'D5306D','framboise-profond':'72263D','wine':'72263D','rose-doux':'EF92C1','jaune-beurre':'F5E8AA','jaune':'F5E8AA',
 'fond':'FFF8F4','surface':'FFFFFF','surface-2':'F8D8E6','texte':'000000','texte-2':'72263D','trait':'F8D8E6','accent':'D5306D','sur-accent':'FFFFFF','rose-sphere':'D5306D',
 'z-encre':'72263D','z-blush':'F8D8E6','z-beurre':'F5E8AA','z-rose':'EF92C1','z-blush-doux':'F8D8E6','z-beurre-doux':'F5E8AA','z-rose-plein':'EF92C1','z-beurre-plein':'F5E8AA',
 'filet':'F8D8E6','fond-pastel':'F8D8E6','pastel-melange':'F8D8E6','c':'D5306D','teinte':'D5306D','couleur':'D5306D','t':'D5306D','pc':'D5306D','z-fond':'F8D8E6','z-texte':'72263D',
 'bord':'D5306D','bord2':'72263D','ink':'000000','muted':'72263D','line':'F8D8E6','card':'FFFFFF','bg':'FFF8F4','rose2':'F8D8E6','rose3':'FFFFFF','ok':'72263D','warn':'D5306D',
 'b-trait':'F8D8E6','b-texte':'72263D','b-fond':'FFFFFF','b-plein':'D5306D','b-sur-plein':'FFFFFF','b-piste':'F8D8E6','b-texte-2':'72263D','b-encre':'000000','b-vin':'72263D',
}
NAMED={'transparent':None,'white':'FFFFFF','black':'000000','currentcolor':None,'currentColor':None,'inherit':None}
def hx(h):
  h=h.lstrip('#')
  if len(h) in (3,4): h=''.join(c*2 for c in h)
  a=int(h[6:8],16)/255 if len(h)==8 else 1
  return [int(h[i:i+2],16) for i in (0,2,4)],a
def lab(rgb):
  r,g,b=[((c/255+.055)/1.055)**2.4 if c/255>.04045 else c/255/12.92 for c in rgb]
  l=(.4122214708*r+.5363325363*g+.0514459929*b)**(1/3); m=(.2119034982*r+.6806995451*g+.1073969566*b)**(1/3); s=(.0883024619*r+.2817188376*g+.6299787005*b)**(1/3)
  return (.2104542553*l+.7936177850*m-.0040720468*s, 1.9779984951*l-2.4285922050*m+.4505937099*s, .0259040371*l+.7827717662*m-.8086757660*s)
def split(s):
  out,d,cur=[],0,''
  for ch in s:
    if ch=='(' : d+=1
    if ch==')' : d-=1
    if ch==',' and d==0: out.append(cur.strip()); cur=''
    else: cur+=ch
  out.append(cur.strip()); return out
def resolve(e):  # -> (rgb, alpha) ou None
  e=e.strip()
  m=re.fullmatch(r'var\(--([\w-]+)(?:,\s*(.+))?\)',e)
  if m:
    if m.group(1) in TOK: return hx(TOK[m.group(1)])
    return resolve(m.group(2)) if m.group(2) else None
  if e.startswith('#'): return hx(e)
  if e.lower() in NAMED: return hx(NAMED[e.lower()]) if NAMED[e.lower()] else None
  m=re.fullmatch(r'rgba?\((.+)\)',e)
  if m:
    p=re.split(r'[\s,/]+',m.group(1).strip()); v=[float(x) for x in p[:3]]; a=float(p[3].rstrip('%'))/(100 if p[3].endswith('%') else 1) if len(p)>3 else 1
    return v,a
  m=re.fullmatch(r'color-mix\(in [\w-]+\s*,(.+)\)',e,re.S)
  if m:
    a,b=split(m.group(1))
    def part(x):
      mm=re.fullmatch(r'(.+?)\s+([\d.]+)%',x.strip()); return (mm.group(1),float(mm.group(2))/100) if mm else (x.strip(),None)
    (ca,pa),(cb,pb)=part(a),part(b)
    if pa is None and pb is None: pa=.5
    if pa is None: pa=1-pb
    ra=resolve(ca); rb=resolve(cb) if cb!='transparent' else ([255,248,244],0)
    if ra is None: return None
    if rb is None: rb=([255,248,244],1)
    (va,aa),(vb,ab)=ra,rb
    return [va[i]*pa+vb[i]*(1-pa) for i in range(3)], aa*pa+ab*(1-pa)
  return None
def teinte_mix(e):
  m=re.fullmatch(r'color-mix\(in [\w-]+\s*,\s*var\(--([\w-]+)\)\s+([\d.]+)%\s*,\s*(.+)\)',e.strip(),re.S)
  if not m or m.group(3).strip() not in ('var(--surface)','var(--fond)','var(--fond-pastel)','transparent','var(--creme)','var(--surface-2)'): return None
  t=TOK.get(m.group(1)); p=float(m.group(2))
  if not t: return None
  nom={v:k for k,v in PAL.items()}.get(t)
  if nom is None: return None
  if p>=40: return nom
  return {'framboise':'blush','wine':'blush','rose':'blush','beurre':'beurre','blush':'blush'}.get(nom)
def snap(e,cat):
  if cat!='text':
    k=teinte_mix(e)
    if k: return {'creme':'var(--fond)','blanc':'var(--surface)','blush':'var(--p-blush)','rose':'var(--p-rose)','beurre':'var(--p-beurre)','framboise':'var(--framboise)','wine':'var(--wine)','noir':'var(--texte)'}[k]
  r=resolve(e)
  if r is None: return None
  v,a=r; v=[v[i]*a+[255,248,244][i]*(1-a) for i in range(3)]   # composé sur crème
  L=lab(v); chroma=math.hypot(L[1],L[2])
  cand=PAL if cat!='text' else {k:PAL[k] for k in ('noir','wine','framboise','blanc','creme','rose','beurre','blush')}
  best=sorted(cand,key=lambda k: sum((x-y)**2 for x,y in zip(L,lab(hx(PAL[k])[0]))))
  k=best[0]
  if cat!='text' and chroma>.012 and k in ('creme','blanc','noir'):
    k=[x for x in best if x not in ('creme','blanc','noir')][0]
  if cat=='text' and k in ('blush','beurre','rose') and L[0]<.9: k='wine'
  role={'bg':{'creme':'var(--fond)','blanc':'var(--surface)','blush':'var(--p-blush)','rose':'var(--p-rose)','beurre':'var(--p-beurre)','framboise':'var(--framboise)','wine':'var(--wine)','noir':'#000'},
        'text':{'noir':'var(--texte)','wine':'var(--texte-2)','framboise':'var(--framboise)','blanc':'#fff','creme':'var(--creme)','rose':'var(--rose-doux)','beurre':'var(--jaune-beurre)','blush':'var(--blush)'}}
  return role['text' if cat=='text' else 'bg'][k]
COLRE=re.compile(r'color-mix\(|rgba?\(|#[0-9A-Fa-f]{3,8}\b|(?:linear|radial|conic)-gradient\(')
def grab(s,i):  # expression qui commence en i (parenthèses équilibrées)
  if s[i]=='#': m=re.match(r'#[0-9A-Fa-f]{3,8}\b',s[i:]); return m.group(0)
  j=s.index('(',i); d=0
  for k in range(j,len(s)):
    if s[k]=='(': d+=1
    elif s[k]==')':
      d-=1
      if d==0: return s[i:k+1]
def conv_value(prop,val):
  p=prop.strip().lower()
  if p.startswith('--'): return val
  cat='text' if p in ('color','fill','stroke','caret-color','text-decoration-color','accent-color','-webkit-text-fill-color') else 'bg'
  if 'gradient(' in val:
    if 'url(' in val: return val
    layers=split(val.replace('!important',''))
    last=layers[-1].strip(); lr=None
    if 'gradient(' not in last: lr=snap(last,cat)
    if lr is None:
      g=next(l for l in layers if 'gradient(' in l); inner=g[g.index('(')+1:]
      m=re.search(r'color-mix\(|rgba?\(|#[0-9A-Fa-f]{3,8}\b|var\(--',inner)
      lr=(snap(grab(inner,m.start()),'bg') if m else None) or 'var(--p-blush)'
    return lr+(' !important' if '!important' in val else '')
  if p=='background' and 'rgb(56 37 46' in val: return 'rgb(0 0 0 / .4)'
  if p in ('box-shadow','text-shadow','filter','-webkit-box-shadow'):
    if not COLRE.search(val): return val
    keep=[]
    for l in split(val.replace('!important','')):
      if l.startswith('inset 0 0 0') or re.match(r'^0 0 0 [\d.]+px',l):
        keep.append(conv_value('border-color',l))
    return (', '.join(keep) if keep else 'none')+(' !important' if '!important' in val else '')
  out='';i=0
  while True:
    m=COLRE.search(val,i)
    if not m: out+=val[i:]; break
    e=grab(val,m.start()); s=snap(e,cat)
    out+=val[i:m.start()]+(s if s else e); i=m.start()+len(e)
  # jetons pastel posés directement en fond : versions de rôle (lisibles en sombre)
  if cat=='bg': out=re.sub(r'var\(--(blush|z-blush|z-blush-doux)\)','var(--p-blush)',out); out=re.sub(r'var\(--(z-rose|z-rose-plein)\)','var(--p-rose)',out); out=re.sub(r'var\(--(z-beurre|z-beurre-doux|z-beurre-plein)\)','var(--p-beurre)',out)
  return out
def convert(css):
  coms=[]
  def cache(m): coms.append(m.group(0)); return '\x00%d\x00'%(len(coms)-1)
  css=re.sub(r'/\*.*?\*/',cache,css,flags=re.S)
  css=_convert(css)
  return re.sub(r'\x00(\d+)\x00',lambda m: coms[int(m.group(1))],css)
def _convert(css):
  # déclarations prop: valeur (hors définitions de jetons)
  def rep(m):
    return m.group(1)+m.group(2)+':'+conv_value(m.group(2),m.group(3))
  return re.sub(r'([{;\s])([-\w]+)\s*:([^;{}]+)(?=[;}])',rep,css)
if __name__=='__main__':
  for f in sys.argv[1:]:
    s=open(f).read(); t=convert(s); open(f,'w').write(t)
    print(f, sum(1 for a,b in zip(s.splitlines(),t.splitlines()) if a!=b),'lignes changées')
