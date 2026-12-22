"""Traduz os textos das criaturas do SRD frase a frase, com a tabela ferramentas/fichas_frases.tsv.

Cada frase em inglês vira um molde: "the goblin" vira ~, e os números viram marcas:
<D> dano, <S> teste de resistência, <T> teste de atributo, <F> distância, <N> outro número.
O português usa as mesmas marcas, na mesma ordem (ou <N2> para pegar a segunda), e mais:
~, d~, a~, n~, p~  o nome curto com artigo (o goblin, do, ao, no, pelo);
{o|a}              a palavra certa para nome masculino ou feminino;
¶                  começa uma linha nova (títulos dentro do texto, como "Sopro de Fogo:").
"""
import os
import re

from fichas_pt import CURTOS, FEMININOS, PERICIAS
from monstros_pt import DANOS

ATRS = {'Strength': 'Força', 'Dexterity': 'Destreza', 'Constitution': 'Constituição', 'Intelligence': 'Inteligência', 'Wisdom': 'Sabedoria', 'Charisma': 'Carisma'}
AB = '|'.join(ATRS)
DT = '|'.join(DANOS)
# Palavras do nome que não servem sozinhas para reconhecer a criatura no texto ("the water").
FORA = set('''water fire air earth ice sea stone storm cloud frost black blue brass bronze copper gold green red silver white poisonous shield blood
death night dust steam magma flying animated chain phase of the form bone deep gray half ancient adult young giant fly pit beak axe hill iron flesh clay
winter blink mist human bandit cult draft riding tribal violet will wisp ochre horned barbed bearded war purple poison hell invisible killer rust diseased'''.split())
EXTRA = '''naga golem giant devil swarm vampire mephit hag elemental sphinx skeleton fiend demon homunculus dragon hound whale horse warrior drake
stalker succubus incubus ghoul'''.split() + ['sea horse']


def metros(pes):
    pes = int(str(pes).replace(',', ''))
    if 0 < pes < 5:
        return f'{pes * 30} cm'
    return f'{pes * 0.3:.1f}'.rstrip('0').rstrip('.').replace('.', ',') + ' m'


def nomes_no_texto(m):
    n = m['name'].lower()
    s = {n, re.split(r',| \(', n)[0]} | {w for w in re.findall(r"[a-z'-]{2,}", n) if w not in FORA} | {w for w in EXTRA if w in n}
    if m['type'] == 'fiend' or n == 'succubus/incubus':
        s.add('fiend')
    if n.startswith('were'):
        s |= {'werebear', 'wereboar', 'wererat', 'weretiger', 'werewolf'}
    return sorted(s, key=len, reverse=True)


def limpar(t):
    t = t.replace('\u2019', "'").replace('\u2014', '-').replace('\u2013', '-').replace('\u2212', '-')
    t = re.sub(r'\s+', ' ', t).strip()
    for a, b in [(" 't", "'t"), ('sun light', 'sunlight'), ('motion less', 'motionless'), (' .', '.'), (' ,', ',')]:
        t = t.replace(a, b)
    return t


def molde(m, t):
    """(texto com marcas, valores na ordem) de um texto em inglês."""
    valores = []
    t = limpar(t)
    for k in nomes_no_texto(m):
        t = re.sub(r'\bthe ' + re.escape(k) + r'(?![\w-])', '~', t, flags=re.I)

    def marca(tag):
        def f(r):
            valores.append((tag, r.groups() or (r.group(0),)))
            return f'<{tag}>'
        return f
    t = re.sub(rf'(\d+) ?\((\d+d\d+(?: ?[+-] ?\d+)?)\)((?: (?:{DT}))?) damage', marca('D'), t)
    t = re.sub(rf'DC (\d+) ({AB}) saving throw', marca('S'), t)
    t = re.sub(rf'DC (\d+) ({AB})(?: \(([A-Z][\w ]+)\))?(?: check)?', marca('T'), t)
    t = re.sub(r'(\d[\d,]*)(?: feet|-foot| ft\b\.?| foot)', marca('F'), t)
    t = re.sub(r'\d+d\d+(?: ?[+-] ?\d+)?|\d+', marca('N'), t)
    # As trocas acima correm uma marca por vez: reordena os valores pela posição no texto.
    filas = {}
    for tag, v in valores:
        filas.setdefault(tag, []).append(v)
    return t, [(tag, filas[tag].pop(0)) for tag in re.findall(r'<([DSTFN])>', t)]


def frases(t):
    return [x if re.search(r'[.!?:]\*?$', x) else x + '.' for x in re.split(r'(?<=[.!?])\s+(?=[A-Z~<(*])', t) if x]


def ler_tabela():
    caminho = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fichas_frases.tsv')
    return dict(linha.rstrip('\n').split('\t') for linha in open(caminho, encoding='utf-8'))


def nome_curto(pt):
    pt = re.sub(r' \(.*', '', pt)
    if pt.startswith('Filhote de Dragão'):
        return 'dragão'
    return CURTOS.get(pt) or pt.split()[0].lower()


def dano(v):
    media, dados, tipo = v
    tipo = tipo.strip()
    de = f' {DANOS[tipo]}' if tipo in ('acid', 'bludgeoning', 'lightning', 'necrotic', 'piercing', 'psychic', 'radiant', 'slashing') else f' de {DANOS[tipo]}' if tipo else ''
    return f"{media} ({dados.replace(' ', '')}) de dano{de}"


def escrever(marca, v):
    if marca == 'D':
        return dano(v)
    if marca == 'S':
        return f'teste de resistência de {ATRS[v[1]]} com CD {v[0]}'
    if marca == 'T':
        return f"teste de {ATRS[v[1]]}{f' ({PERICIAS[v[2]]})' if v[2] else ''} com CD {v[0]}"
    if marca == 'F':
        return metros(v[0])
    return v[0].replace(' ', '')


def preencher(pt, valores, curto):
    """Troca as marcas de uma frase em português pelos valores e pelo nome da criatura."""
    fem = curto.split()[0] in FEMININOS
    filas = {}
    for tag, v in valores:
        filas.setdefault(tag, []).append(v)
    usados = {}

    def marca(r):
        tag, n = r.group(2), r.group(3)
        i = int(n) - 1 if n else usados.get(tag, 0)
        usados[tag] = i + 1
        v = filas[tag][i]
        return f'CD {v[0]}' if r.group(1) else escrever(tag, v)
    pt = re.sub(r'(CD (?=<T))?<([DSTFN])(\d?)>', marca, pt)
    artigos = {'': 'a' if fem else 'o', 'd': 'da' if fem else 'do', 'a': 'à' if fem else 'ao', 'n': 'na' if fem else 'no', 'p': 'pela' if fem else 'pelo'}
    pt = re.sub(r'(?<!\w)([danp]?)~', lambda r: f'{artigos[r.group(1)]} {curto}', pt)
    pt = re.sub(r'\{([^|{}]*)\|([^|{}]*)\}', lambda r: r.group(2 if fem else 1), pt)
    return re.sub(r'^\W*\w', lambda r: r.group(0).upper(), pt)


def traduzir(m, texto, curto, tabela):
    """O texto em português. Para com erro se faltar uma frase na tabela."""
    t, valores = molde(m, texto)
    return montar(t, valores, curto, tabela)


def montar(t, valores, curto, tabela):
    saida = []
    i = 0
    for f in frases(t):
        n = len(re.findall(r'<[DSTFN]>', f))
        saida.append(preencher(tabela[f], valores[i:i + n], curto))
        i += n
    t = re.sub(r' ?¶', '\n', ' '.join(saida)).strip()
    return re.sub(r': (\w)', lambda r: f': {r.group(1).lower()}', t)
