"""Gera data/monstros-fichas-en.json: as mesmas fichas de data/monstros-fichas.json com o texto
original do SRD 5.1 (CC-BY-4.0). Números e chaves iguais; só os textos mudam.

Uso: python3 ferramentas/gerar_fichas_en.py /tmp/srd/5e-SRD-Monsters.json data/monstros-fichas-en.json
O nome da criatura continua em português (vai para a campanha salva); a tela traduz pelo dicionário.
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from json_linhas import gravar  # noqa: E402
from monstros_pt import DANOS  # noqa: E402

DANO = {pt: en for en, pt in DANOS.items()}
ATR = {'FOR': 'STR', 'DES': 'DEX', 'CON': 'CON', 'INT': 'INT', 'SAB': 'WIS', 'CAR': 'CHA'}

SIGLA = {'str': 'for', 'dex': 'des', 'con': 'con', 'int': 'int', 'wis': 'sab', 'cha': 'car'}


def uso_de(a):
    """(nome do traço com o uso, recarga), no formato da ficha em português."""
    n, uso, rec = a['name'], a.get('usage') or {}, ''
    n = re.sub(r' \(\d/Day\)$', '', n)
    if uso.get('type') == 'per day':
        n += f" ({uso['times']}/day)"
    if uso.get('type') == 'recharge on roll':
        rec = '6' if uso['min_value'] == 6 else f"{uso['min_value']}–6"
    elif uso.get('type') == 'recharge after rest':
        rec = 'after a short or long rest'
    return n, rec


def titulo(t):
    return t[:1].upper() + t[1:]


def ficha(m, pt):
    def blocos(lista, origem):
        # a ficha em português pula o bloco de conjuração; os demais seguem a mesma ordem
        for x, a in zip(lista, origem):
            x['n'], rec = uso_de(a)
            x['d'] = a['desc']
            if rec:
                x['rec'] = rec
            if x.get('tipo'):
                d = next((y for x0 in a.get('damage') or [] for y in [x0, *(x0.get('from') or {}).get('options', [])] if 'damage_type' in y), None)
                x['tipo'] = d['damage_type']['name'].lower() if d else ''

    x = json.loads(json.dumps(pt))
    blocos(x['tracos'], [a for a in m.get('special_abilities') or [] if 'spellcasting' not in a])
    for campo, origem in (('acoes', 'actions'), ('reacoes', 'reactions'), ('lendarias', 'legendary_actions')):
        blocos(x[campo], m.get(origem) or [])

    x['tamanho'] = m['size']
    x['tipo'] = m['type'] + (f" ({m['subtype']})" if m.get('subtype') else '')
    x['tendencia'] = m['alignment']
    um, *mais = m['armor_class']

    def armadura(a):
        if a['type'] == 'natural':
            return 'natural armor'
        if a.get('desc'):
            return a['desc']
        if a['type'] == 'armor':
            return ', '.join(y['name'].lower() for y in sorted(a.get('armor') or [], key=lambda y: y['name'] == 'Shield'))
        return ''
    partes = [armadura(um)]
    for a in mais:
        extra = a['spell']['name'].lower() if a['type'] == 'spell' else a['condition']['name'].lower() if a['type'] == 'condition' else armadura(a)
        partes.append(f"{a['value']} {'while ' if a['type'] == 'condition' else 'with '}{extra}")
    x['caDesc'] = ', '.join(p for p in partes if p)
    v = m['speed']
    x['desloc'] = ', '.join(v[k] if k == 'walk' else f'{k} {v[k]}' for k in ('walk', 'burrow', 'climb', 'fly', 'swim') if k in v) + (' (hover)' if v.get('hover') else '')
    prof = [(p['proficiency']['name'], p['value']) for p in m['proficiencies']]
    x['pericias'] = ', '.join(f"{n.split(': ')[1]} +{b}" for n, b in prof if n.startswith('Skill'))
    for campo, origem in (('vulner', 'damage_vulnerabilities'), ('resistencias', 'damage_resistances'), ('imunidades', 'damage_immunities')):
        x[campo] = '; '.join(m[origem])
    x['imunCond'] = ', '.join(c['name'].lower() for c in m['condition_immunities'])
    s = m['senses']
    x['sentidos'] = ', '.join([f"{k} {s[k]}" for k in ('blindsight', 'darkvision', 'tremorsense', 'truesight') if k in s]
                              + [f"passive Perception {s['passive_perception']}"])
    x['idiomas'] = m['languages']
    if x['conj']:
        a = next(a for a in m['special_abilities'] if 'spellcasting' in a)
        comp = a['spellcasting'].get('components_required') or []
        x['conj']['nota'] = f"Components: {', '.join(comp)}." if comp and len(comp) < 3 else ''
        notas = [f"{g['name']}: {g['notes']}." for g in a['spellcasting']['spells'] if g.get('notes')]
        x['conj']['nota'] = ' '.join([x['conj']['nota'], *notas]).strip()
    return x


def main(origem, destino):
    pt = json.load(open(os.path.join(HERE, '../data/monstros-fichas.json'), encoding='utf-8'))
    en = {m['index']: m for m in json.load(open(origem, encoding='utf-8'))}
    js = gravar(destino, {i: ficha(en[i], x) for i, x in pt.items()})
    print(len(pt), 'fichas,', len(js.encode()) // 1024, 'KB')
    nomes_ficha(pt, json.loads(js), os.path.join(os.path.dirname(destino) or '.', 'idioma', 'en-monstros.json'))


def nomes_ficha(pt, en, destino):
    """Dicionário de tela: nomes de criaturas, traços e ações (português -> inglês)."""
    nomes = {}
    for i, x in pt.items():
        for campo in ('tracos', 'acoes', 'reacoes', 'lendarias'):
            for a, b in zip(x[campo], en[i][campo]):
                nomes.setdefault(a['n'], b['n'])
    nomes.update({x['nome']: x['en'] for x in pt.values()})
    resumo = json.load(open(os.path.join(HERE, '../data/monstros.json'), encoding='utf-8'))
    for m in resumo:
        for a in m['at']:
            if a.get('d'):
                nomes[a['d']] = ' + '.join(' '.join([p.split(' ', 1)[0], DANO.get(p.split(' ', 1)[1], p.split(' ', 1)[1])]) if ' ' in p else p for p in a['d'].split(' + '))
            if a.get('cd'):
                n, atr = a['cd'].split(' ', 1)
                nomes[a['cd']] = f"{n} {ATR.get(atr, atr)}"
    with open(destino, 'w', encoding='utf-8') as f:
        json.dump(dict(sorted(nomes.items())), f, ensure_ascii=False, indent=0)


if __name__ == '__main__':
    main(*sys.argv[1:3])
