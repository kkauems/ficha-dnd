"""Gera js/dados/monstros.js: os monstros do SRD 5.1 (CC-BY-4.0) em formato curto para o modo mestre.

Uso: python3 ferramentas/gerar_monstros.py /tmp/srd/5e-SRD-Monsters.json js/dados/monstros.js
Fonte: 5e-bits/5e-database (src/2014/en/5e-SRD-Monsters.json), CC-BY-4.0.
"""
import json
import re
import sys
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from monstros_pt import NOMES, CORES, IDADES, ACOES, TIPOS, TAMANHOS, DANOS, ATRS


def nome_pt(en):
    if en in NOMES:
        return NOMES[en]
    m = re.match(r'(Ancient|Adult|Young) (\w+) Dragon$', en)
    if m:
        return f'Dragão {CORES[m.group(2)]} {IDADES[m.group(1)]}'
    m = re.match(r'(\w+) Dragon Wyrmling$', en)
    if m:
        return f'Filhote de Dragão {CORES[m.group(1)]}'
    raise KeyError(en)


def dano(d):
    partes = []
    for x in d or []:
        if 'damage_dice' in x and 'damage_type' in x:
            partes.append(f"{x['damage_dice'].replace(' ', '')} {DANOS.get(x['damage_type']['index'], '')}".strip())
        elif 'from' in x:  # escolhas (ex.: tipo de dano à escolha)
            opcoes = x['from'].get('options', [])
            if opcoes and 'damage_dice' in opcoes[0]:
                partes.append(f"{opcoes[0]['damage_dice'].replace(' ', '')} " + '/'.join(DANOS.get(o['damage_type']['index'], '') for o in opcoes))
    return ' + '.join(partes)


def main(origem, destino):
    lista = []
    for m in json.load(open(origem, encoding='utf-8')):
        ataques = []
        multi = False
        for a in m.get('actions', []):
            if a['name'] == 'Multiattack':
                multi = True
                continue
            if a.get('attack_bonus') is None and not a.get('damage') and not a.get('dc'):
                continue
            x = {'n': ACOES.get(a['name'], a['name'])}
            if a.get('attack_bonus') is not None:
                x['a'] = a['attack_bonus']
            d = dano(a.get('damage'))
            if d:
                x['d'] = d
            if a.get('dc'):
                x['cd'] = f"{a['dc']['dc_value']} {ATRS.get(a['dc']['dc_type']['index'], '')}".strip()
            if a.get('usage', {}).get('type') == 'recharge on roll':
                x['r'] = f"{a['usage']['min_value']}-6"
            ataques.append(x)
        ca = m['armor_class'][0]['value'] if isinstance(m['armor_class'], list) else m['armor_class']
        item = {
            'id': m['index'], 'nome': nome_pt(m['name']), 'en': m['name'], 'nd': m['challenge_rating'], 'xp': m.get('xp', 0),
            'ca': ca, 'pv': m['hit_points'], 'dv': m.get('hit_dice', ''), 'des': (m['dexterity'] - 10) // 2,
            'tam': TAMANHOS.get(m['size'], m['size']), 'tipo': TIPOS.get(m['type'].split()[-1].rstrip('s') if m['type'].startswith('swarm') else m['type'], m['type']),
            'at': ataques,
        }
        if m['type'].startswith('swarm'):
            item['tipo'] = 'enxame'
        if multi:
            item['multi'] = 1
        if m.get('legendary_actions'):
            item['lend'] = 1
        lista.append(item)
    lista.sort(key=lambda x: x['nome'])
    js = ('// Monstros do SRD 5.1 (CC-BY-4.0, fonte: 5e-bits/5e-database), em formato curto para o modo mestre.\n'
          '// Gerado por ferramentas/gerar_monstros.py. Não edite à mão.\n'
          f'export const MONSTROS = {json.dumps(lista, ensure_ascii=False, separators=(",", ":"))};\n')
    open(destino, 'w', encoding='utf-8').write(js)
    print(len(lista), 'monstros,', len(js) // 1024, 'KB')


main(*sys.argv[1:3])
