"""Gera js/dados/srd.js a partir do 5e-database (SRD 5.1, regras de 2014).
Uso: python3 -I gerar_srd.py <pasta_dos_json> <arquivo_saida>
"""
import json, re, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nomes_pt import NOMES, NOMES_ANTIGOS
from caracteristicas_pt import traduzir

pasta, saida = sys.argv[1], sys.argv[2]
ler = lambda n: json.load(open(os.path.join(pasta, n), encoding='utf-8'))

CLASSES = {'barbarian':'barbaro','bard':'bardo','cleric':'clerigo','druid':'druida','fighter':'guerreiro','monk':'monge',
           'paladin':'paladino','ranger':'patrulheiro','rogue':'ladino','sorcerer':'feiticeiro','warlock':'bruxo','wizard':'mago'}
ESCOLAS = {'abjuration':'Abjuração','conjuration':'Conjuração','divination':'Adivinhação','enchantment':'Encantamento',
           'evocation':'Evocação','illusion':'Ilusão','necromancy':'Necromancia','transmutation':'Transmutação'}

def metros(pes):
    m = pes * 0.3
    return (f"{m:.1f}".rstrip('0').rstrip('.').replace('.', ',')) + ' m'

def alcance(r):
    fixos = {'Self':'Pessoal','Touch':'Toque','Sight':'Visão','Special':'Especial','Unlimited':'Ilimitado',
             '1 mile':'1,5 km','500 miles':'750 km'}
    if r in fixos: return fixos[r]
    m = re.match(r'^(\d+) feet$', r)
    if m: return metros(int(m.group(1)))
    raise ValueError(r)

def unidade(n, sing, plur):
    return f"{n} {sing if n == 1 else plur}"

def tempo(t):
    fixos = {'1 action':'1 ação','1 bonus action':'1 ação bônus','1 reaction':'1 reação'}
    if t in fixos: return fixos[t]
    n, u = t.split(' ', 1); n = int(n)
    return unidade(n, 'minuto', 'minutos') if u.startswith('minute') else unidade(n, 'hora', 'horas')

def duracao(d):
    fixos = {'Instantaneous':'Instantânea','Special':'Especial','Until dispelled':'Até ser dissipada'}
    if d in fixos: return fixos[d]
    conc = d.startswith('Up to ')
    d2 = d[6:] if conc else d
    n, u = d2.split(' ', 1); n = int(n)
    tab = {'round':('rodada','rodadas'),'minute':('minuto','minutos'),'hour':('hora','horas'),'day':('dia','dias')}
    chave = u.rstrip('s')
    texto = unidade(n, *tab[chave])
    return f"Concentração, até {texto}" if conc else texto

magias = []
for sp in ler('5e-SRD-Spells.json'):
    magias.append({
        'id': sp['index'],
        'nome': NOMES[sp['name']],
        **({'alt': NOMES_ANTIGOS[sp['name']]} if sp['name'] in NOMES_ANTIGOS else {}),
        'en': sp['name'],
        'nivel': sp['level'],
        'escola': ESCOLAS[sp['school']['index']],
        'classes': sorted(CLASSES[c['index']] for c in sp['classes']),
        'tempo': tempo(sp['casting_time']),
        'alcance': alcance(sp['range']),
        'comp': ', '.join(sp['components']),
        'duracao': duracao(sp['duration']),
        **({'ritual': True} if sp.get('ritual') else {}),
        **({'conc': True} if sp.get('concentration') else {}),
    })
magias.sort(key=lambda m: (m['nivel'], m['nome']))

caracteristicas = {}
for l in ler('5e-SRD-Levels.json'):
    if 'subclass' in l or l['class']['index'] not in CLASSES: continue
    cid = CLASSES[l['class']['index']]
    for f in l['features']:
        caracteristicas.setdefault(cid, []).append([l['level'], traduzir(f['name'])])
for cid in caracteristicas:
    caracteristicas[cid].sort(key=lambda x: x[0])

js = [
    '// Gerado por gerar_srd.py a partir do SRD 5.1 (CC-BY-4.0), via 5e-bits/5e-database (MIT).',
    '// Nomes traduzidos para o português. Não edite à mão: rode o gerador de novo.',
    'export const MAGIAS_SRD = ' + json.dumps(magias, ensure_ascii=False, separators=(',', ':')) + ';',
    'export const CARACTERISTICAS_SRD = ' + json.dumps(caracteristicas, ensure_ascii=False, separators=(',', ':')) + ';',
    '',
]
os.makedirs(os.path.dirname(saida), exist_ok=True)
open(saida, 'w', encoding='utf-8').write('\n'.join(js))
print(len(magias), 'magias;', sum(len(v) for v in caracteristicas.values()), 'características')
