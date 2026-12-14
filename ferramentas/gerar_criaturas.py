"""Gera js/dados/criaturas.js: familiares, montarias e bestas do SRD 5.1 em português.

Uso: python3 ferramentas/gerar_criaturas.py /tmp/srd/5e-SRD-Monsters.json ferramentas/criaturas_pt.txt js/dados/criaturas.js

O texto em português (traços e ações) fica em ferramentas/criaturas_pt.txt, traduzido para esta ficha.
"""
import json
import re
import sys

GRUPOS = {
    'familiar': 'bat cat crab frog hawk lizard octopus owl poisonous-snake quipper rat raven sea-horse spider weasel',
    'pacto': 'imp pseudodragon quasit sprite',
    'montaria': 'warhorse pony camel elk mastiff',
    'besta': 'riding-horse mule draft-horse wolf panther boar black-bear brown-bear giant-badger giant-eagle giant-owl '
             'dire-wolf giant-spider ape tiger lion giant-poisonous-snake constrictor-snake flying-snake blood-hawk '
             'giant-wolf-spider giant-weasel giant-crab',
}
TAMANHO = {'Tiny': 'Miúdo', 'Small': 'Pequeno', 'Medium': 'Médio', 'Large': 'Grande', 'Huge': 'Enorme'}
TIPO = {'beast': 'besta', 'fiend': 'corruptor', 'fey': 'fada', 'dragon': 'dragão'}
DANO = {'piercing': 'perfurante', 'slashing': 'cortante', 'bludgeoning': 'concussão', 'poison': 'veneno'}
MOVE = {'walk': '', 'fly': 'voo', 'swim': 'natação', 'climb': 'escalada', 'burrow': 'escavação'}
SENTIDO = {'darkvision': 'visão no escuro', 'blindsight': 'percepção às cegas'}
PERICIA = {'perception': 'Percepção', 'stealth': 'Furtividade', 'athletics': 'Atletismo', 'acrobatics': 'Acrobacia'}


def metros(texto):
    pes = int(re.match(r'(\d+)', texto).group(1))
    m = pes * 0.3
    return (f'{m:.1f}'.rstrip('0').rstrip('.')).replace('.', ',') + ' m'


def ler_pt(caminho):
    saida = {}
    atual = None
    for linha in open(caminho, encoding='utf-8'):
        linha = linha.rstrip('\n')
        if linha.startswith('## '):
            cid, nome = [x.strip() for x in linha[3:].split('|')]
            atual = saida[cid] = {'nome': nome, 'T': [], 'A': []}
        elif linha[:2] in ('T|', 'A|'):
            _, n, d = [x.strip() for x in linha.split('|', 2)]
            atual[linha[0]].append((n, d))
    return saida


def main(monstros, texto_pt, destino):
    dados = {m['index']: m for m in json.load(open(monstros, encoding='utf-8'))}
    pt = ler_pt(texto_pt)
    lista = []
    for grupo, ids in GRUPOS.items():
        for cid in ids.split():
            m = dados[cid]
            p = pt[cid]
            desloc = ', '.join(f"{MOVE[k]} {metros(v)}".strip() for k, v in m['speed'].items() if k in MOVE)
            sentidos = [f'{SENTIDO[k]} {metros(v)}' for k, v in m['senses'].items() if k in SENTIDO]
            sentidos.append(f"Percepção passiva {m['senses']['passive_perception']}")
            pericias = []
            for pr in m.get('proficiencies', []):
                chave = pr['proficiency']['index'].replace('skill-', '')
                if chave in PERICIA:
                    pericias.append(f"{PERICIA[chave]} +{pr['value']}")
            acoes_en = m.get('actions', [])
            if len(acoes_en) != len(p['A']):
                raise SystemExit(f'{cid}: {len(acoes_en)} ações no SRD, {len(p["A"])} traduzidas')
            acoes = []
            for en, (n, d) in zip(acoes_en, p['A']):
                a = {'n': n, 'd': d}
                if en.get('attack_bonus') is not None and en.get('damage'):
                    a['acerto'] = en['attack_bonus']
                    a['dano'] = '+'.join(x['damage_dice'].replace(' ', '') for x in en['damage'] if 'damage_dice' in x)
                    a['tipo'] = ' e '.join(dict.fromkeys(DANO[x['damage_type']['index']] for x in en['damage'] if 'damage_type' in x))
                acoes.append(a)
            lista.append({
                'id': cid, 'nome': p['nome'], 'en': m['name'], 'grupo': grupo,
                'tamanho': TAMANHO[m['size']], 'tipo': TIPO[m['type']],
                'ca': m['armor_class'][0]['value'], 'pv': m['hit_points'], 'dv': m['hit_dice'],
                'desloc': desloc,
                'atr': {k[:3]: m[v] for k, v in [('for', 'strength'), ('des', 'dexterity'), ('con', 'constitution'),
                                                  ('int', 'intelligence'), ('sab', 'wisdom'), ('car', 'charisma')]},
                'sentidos': ', '.join(sentidos), 'pericias': ', '.join(pericias),
                'nd': m['challenge_rating'],
                'tracos': [{'n': n, 'd': d} for n, d in p['T']],
                'acoes': acoes,
            })
    js = ('// Familiares, montarias e bestas do SRD 5.1 (CC-BY-4.0), com traços e ações traduzidos para esta ficha.\n'
          '// Gerado por ferramentas/gerar_criaturas.py. Não edite à mão.\n'
          'export const CRIATURAS = ' + json.dumps(lista, ensure_ascii=False, separators=(',', ':')) + ';\n')
    open(destino, 'w', encoding='utf-8').write(js)
    print(len(lista), 'criaturas,', len(js), 'bytes')


if __name__ == '__main__':
    main(*sys.argv[1:4])
