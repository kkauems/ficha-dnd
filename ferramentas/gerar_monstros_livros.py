#!/usr/bin/env python3
"""Criaturas dos livros opcionais: gera os três JSON de data/ e os nomes em inglês.

Os dados estão em monstros_livros/*.py (números do livro, texto resumido em palavras próprias).
Para outro livro, crie um arquivo lá e passe o nome dele (o `fonte` de js/nucleo/fontes.js) no 4º
argumento de C(); 'v' é Multiverso e Volo, '' é só Multiverso.
Volo e Multiverso conferidos em aidedd.org (revisão do Multiverso). Rode depois: node ferramentas/versao.js
"""
import json
import pathlib
import re

AQUI = pathlib.Path(__file__).parent
DADOS = AQUI.parent / 'data'
V, M = 'Guia de Volo', 'Monstros do Multiverso'
XP = {0.125: 25, 0.25: 50, 0.5: 100, 1: 200, 2: 450, 3: 700, 4: 1100, 5: 1800, 6: 2300, 7: 2900, 8: 3900,
      9: 5000, 10: 5900, 11: 7200, 12: 8400}
TAM = {'T': ('Miúdo', 'Tiny'), 'S': ('Pequeno', 'Small'), 'M': ('Médio', 'Medium'), 'L': ('Grande', 'Large'),
       'H': ('Enorme', 'Huge')}
TIPO = {'abe': ('aberração', 'aberration'), 'bes': ('besta', 'beast'), 'dra': ('dragão', 'dragon'),
        'ele': ('elemental', 'elemental'), 'fad': ('fada', 'fey'), 'cor': ('corruptor', 'fiend'),
        'hum': ('humanoide', 'humanoid'), 'mon': ('monstruosidade', 'monstrosity'), 'mor': ('morto-vivo', 'undead')}
TEND = {'cm': ('caótico e mau', 'chaotic evil'), 'nm': ('neutro e mau', 'neutral evil'), 'lm': ('leal e mau', 'lawful evil'),
        'cn': ('caótico e neutro', 'chaotic neutral'), 'ln': ('leal e neutro', 'lawful neutral'), 'n': ('neutro', 'neutral'),
        's': ('sem tendência', 'unaligned'), 'q': ('qualquer tendência', 'any alignment')}
ATR = ['for', 'des', 'con', 'int', 'sab', 'car']
PERICIA = {'acr': ('Acrobacia', 'Acrobatics'), 'arc': ('Arcanismo', 'Arcana'), 'atl': ('Atletismo', 'Athletics'),
           'eng': ('Enganação', 'Deception'), 'fur': ('Furtividade', 'Stealth'), 'his': ('História', 'History'),
           'ins': ('Intuição', 'Insight'), 'itm': ('Intimidação', 'Intimidation'), 'med': ('Medicina', 'Medicine'),
           'nat': ('Natureza', 'Nature'), 'per': ('Percepção', 'Perception'), 'pers': ('Persuasão', 'Persuasion'),
           'pre': ('Prestidigitação', 'Sleight of Hand'), 'rel': ('Religião', 'Religion'), 'atu': ('Atuação', 'Performance'),
           'sob': ('Sobrevivência', 'Survival')}
TIPODANO = {'con': ('contundente', 'bludgeoning'), 'per': ('perfurante', 'piercing'), 'cor': ('cortante', 'slashing'),
            'fogo': ('fogo', 'fire'), 'frio': ('frio', 'cold'), 'nec': ('necrótico', 'necrotic'), 'psi': ('psíquico', 'psychic'),
            'ven': ('veneno', 'poison'), 'rad': ('radiante', 'radiant'), 'tro': ('trovejante', 'thunder'),
            'ele': ('elétrico', 'lightning'), 'aci': ('ácido', 'acid'), 'ene': ('energético', 'force')}


def metros(pes):
    v = pes * 0.3
    return f'{v:g}'.replace('.', ',') + ' m'


def media(dado):
    m = re.fullmatch(r'(\d+)(?:d(\d+))?(?:\+(\d+))?', dado)
    n, s, b = int(m[1]), m[2], int(m[3] or 0)
    return n * (int(s) + 1) // 2 + b if s else n + b


def texto_dano(dado, tipo, i):
    d = TIPODANO[tipo][i]
    base = f'{media(dado)} ({dado})' if 'd' in dado else dado
    return f'{base} de dano {d}' if i == 0 else f'{base} {d} damage'


def A(pt, en, acerto, dado, tipo, alcance=5, dist=None, extra=None, mais=None):
    """Ataque com arma ou magia. alcance em pés; dist=(curto, longo); mais=(dado, tipo) de dano extra."""
    def d(i):
        onde = []
        if alcance:
            onde.append(f'alcance {metros(alcance)}' if i == 0 else f'reach {alcance} ft.')
        if dist:
            onde.append(f'distância {metros(dist[0])} ou {metros(dist[1])}' if i == 0 else f'range {dist[0]}/{dist[1]} ft.')
        t = f'+{acerto} para acertar, {", ".join(onde)}. Acerto: ' if i == 0 else f'+{acerto} to hit, {", ".join(onde)}. Hit: '
        t += texto_dano(dado, tipo, i)
        if mais:
            t += (' mais ' if i == 0 else ' plus ') + texto_dano(*mais, i)
        return t + '.' + (' ' + extra[i] if extra else '')
    return {'n': (pt, en), 'd': (d(0), d(1)), 'acerto': acerto, 'dano': dado, 'tipo': tipo, 'cd': None, 'salva': '', 'rec': ''}


def N(pt, en, dpt, den, cd=None, salva='', dano='', tipo='', rec=''):
    """Ação, traço ou reação em texto; cd/salva/dano alimentam os botões do mestre."""
    return {'n': (pt, en), 'd': (dpt, den), 'acerto': None, 'dano': dano, 'tipo': tipo, 'cd': cd, 'salva': salva, 'rec': rec}


def multi(dpt, den):
    return N('Ataques Múltiplos', 'Multiattack', dpt, den)


CRIATURAS = []


def C(ident, nome, en, fontes, tam, tipo, tend, ca, ca_desc, dv, pv, desloc, atr, nd, pp, idiomas, tracos=(), acoes=(),
      salv=None, per='', sent=None, res=('', ''), imu=('', ''), imc=('', ''), vul=('', ''), bonus=(), reacoes=(), lend=(), lendN=0):
    CRIATURAS.append(dict(id='liv-' + ident, nome=nome, en=en, fontes=fontes, tam=tam, tipo=tipo, tend=tend, ca=ca,
                          ca_desc=ca_desc, dv=dv, pv=pv, desloc=desloc, atr=atr, nd=nd, pp=pp, idiomas=idiomas,
                          tracos=tracos, acoes=acoes, salv=salv or {}, per=per, sent=sent or {}, res=res, imu=imu,
                          imc=imc, vul=vul, bonus=bonus, reacoes=reacoes, lend=lend, lendN=lendN))


def deslocamento(d, i):
    nomes = [('climb', 'escalada'), ('swim', 'natação'), ('fly', 'voo'), ('burrow', 'escavação')]
    f = (lambda p: metros(p)) if i == 0 else (lambda p: f'{p} ft.')
    partes = [f(d.get('walk', 0))]
    for en, pt in nomes:
        if en in d:
            partes.append(f'{pt if i == 0 else en} {f(d[en])}' + ((' (paira)' if i == 0 else ' (hover)') if en == 'fly' and d.get('hover') else ''))
    return ', '.join(partes)


def sentidos(c, i):
    nomes = {'dv': ('visão no escuro', 'darkvision'), 'cega': ('percepção às cegas', 'blindsight'),
             'verd': ('visão verdadeira', 'truesight'), 'tremor': ('sentido sísmico', 'tremorsense')}
    partes = [f'{nomes[k][i]} {metros(v) if i == 0 else f"{v} ft."}' for k, v in c['sent'].items()]
    partes.append(f'{"Percepção passiva" if i == 0 else "passive Perception"} {c["pp"]}')
    return ', '.join(partes)


def ficha(c, i):
    dado = re.fullmatch(r'(\d+)d(\d+)', c['dv'])
    n, s = int(dado[1]), int(dado[2])
    bonus = c['pv'] - n * (s + 1) // 2
    bloco = lambda x: {'n': x['n'][i], 'd': x['d'][i]}
    acao = lambda x: {**bloco(x), 'acerto': x['acerto'], 'dano': x['dano'], 'tipo': TIPODANO[x['tipo']][i] if x['tipo'] else '',
                      'cd': x['cd'], 'salva': x['salva'], 'rec': x['rec']}
    pericias = ', '.join(f'{PERICIA[k][i]} +{v}' for k, v in (re.fullmatch(r'([a-z]+)(\d+)', p).groups() for p in c['per'].split()))
    return {'id': c['id'], 'nome': c['nome'] if i == 0 else c['en'], 'en': c['en'], 'tamanho': TAM[c['tam']][i],
            'tipo': TIPO[c['tipo']][i], 'tendencia': TEND[c['tend']][i], 'ca': c['ca'], 'caDesc': c['ca_desc'][i],
            'pv': c['pv'], 'dv': c['dv'] + (f'+{bonus}' if bonus > 0 else str(bonus) if bonus else ''),
            'desloc': deslocamento(c['desloc'], i), 'atr': dict(zip(ATR, c['atr'])), 'salv': c['salv'], 'pericias': pericias,
            'vulner': c['vul'][i], 'resistencias': c['res'][i], 'imunidades': c['imu'][i], 'imunCond': c['imc'][i],
            'sentidos': sentidos(c, i), 'idiomas': c['idiomas'][i], 'nd': c['nd'], 'xp': XP[c['nd']],
            'tracos': [bloco(x) for x in c['tracos']], 'acoes': [acao(x) for x in c['acoes']],
            'bonus': [bloco(x) for x in c['bonus']], 'reacoes': [bloco(x) for x in c['reacoes']],
            'lendarias': [bloco(x) for x in c['lend']], 'lendN': c['lendN'], 'conj': None}


def curto(c):
    """O registro de data/monstros.json, igual ao de paraMonstro (js/proprio/catalogo.js)."""
    ataques = []
    for a in c['acoes']:
        if a['acerto'] is None and not a['dano'] and a['cd'] is None:
            continue
        x = {'n': a['n'][0]}
        if a['acerto'] is not None:
            x['a'] = a['acerto']
        if a['dano']:
            x['d'] = f'{a["dano"]} {TIPODANO[a["tipo"]][0]}'.strip()
        if a['cd'] is not None:
            x['cd'] = f'{a["cd"]} {a["salva"].upper()}'
        if a['rec']:
            x['r'] = a['rec']
        ataques.append(x)
    r = {'id': c['id'], 'nome': c['nome'], 'en': c['en'], 'nd': c['nd'], 'xp': XP[c['nd']], 'ca': c['ca'], 'pv': c['pv'],
         'dv': c['dv'], 'des': (c['atr'][1] - 10) // 2, 'tam': TAM[c['tam']][0], 'tipo': TIPO[c['tipo']][0], 'at': ataques}
    if any(a['n'][0] == 'Ataques Múltiplos' for a in c['acoes']):
        r['multi'] = 1
    if c['lend']:
        r['lend'] = 1
    r['fonte'] = M if c['fontes'] in ('', 'v') else c['fontes']
    if c['fontes'] == 'v':
        r['tambem'] = V
    return r


def gravar(nome, linhas, abre, fecha):
    (DADOS / nome).write_text(abre + '\n' + ',\n'.join(linhas) + '\n' + fecha + '\n', encoding='utf-8')


def main():
    for arq in sorted((AQUI / 'monstros_livros').glob('*.py')):
        exec(compile(arq.read_text(encoding='utf-8'), str(arq), 'exec'), globals())
    assert len({c['id'] for c in CRIATURAS}) == len(CRIATURAS)
    j = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
    lista = sorted(CRIATURAS, key=lambda c: c['nome'])
    gravar('monstros-livros.json', [j(curto(c)) for c in lista], '[', ']')
    for i, nome in enumerate(['monstros-fichas-livros.json', 'monstros-fichas-livros-en.json']):
        gravar(nome, [f'{j(c["id"])}:{j(ficha(c, i))}' for c in lista], '{', '}')
    traduzir_nomes(lista)
    print(len(CRIATURAS), 'criaturas')


def traduzir_nomes(lista):
    """Nomes para a lista em inglês (data/idioma/en-mestre.json), só os que faltam."""
    conhecidos = {}
    for arq in (DADOS / 'idioma').glob('en-*.json'):
        if 'padroes' not in arq.name:
            conhecidos.update(json.loads(arq.read_text(encoding='utf-8')))
    novos = {c['nome']: c['en'] for c in lista if c['nome'] not in conhecidos}
    if not novos:
        return
    alvo = DADOS / 'idioma' / 'en-mestre.json'
    texto = alvo.read_text(encoding='utf-8').rstrip()[:-1].rstrip()
    linhas = ',\n'.join(f'{json.dumps(k, ensure_ascii=False)}:{json.dumps(v, ensure_ascii=False)}' for k, v in novos.items())
    alvo.write_text(f'{texto},\n{linhas}\n}}\n', encoding='utf-8')


if __name__ == '__main__':
    main()
