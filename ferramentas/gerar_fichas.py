"""Gera data/monstros-fichas.json: a ficha completa das criaturas do SRD 5.1 (CC-BY-4.0) em português.

Uso: python3 ferramentas/gerar_fichas.py /tmp/srd/5e-SRD-Monsters.json data/monstros-fichas.json
Fonte: 5e-bits/5e-database (src/2014/en/5e-SRD-Monsters.json), CC-BY-4.0.
O formato é o de js/mestre/ficha-criatura.js. As frases traduzidas ficam em ferramentas/fichas_frases.tsv.
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fichas_pt as P  # noqa: E402
from fichas_texto import ATRS, frases, ler_tabela, metros, molde, montar, nome_curto, traduzir  # noqa: E402
from gerar_monstros import nome_pt  # noqa: E402
from json_linhas import gravar  # noqa: E402
from monstros_pt import ACOES, DANOS, TAMANHOS, TIPOS  # noqa: E402

SIGLA = {'str': 'for', 'dex': 'des', 'con': 'con', 'int': 'int', 'wis': 'sab', 'cha': 'car'}
TABELA = ler_tabela()
MAGIAS = {x['id']: x['nome'] for x in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../data/magias.json'), encoding='utf-8'))}


def nome_bloco(a):
    """Nome do traço ou da ação, com o uso: "Mudar de Forma (1/dia)". A recarga vai à parte, no campo rec."""
    n = re.sub(r' \(\d/Day\)$', '', a['name'])
    custo = re.search(r' \(Costs (\d) Actions\)$', n)
    n = re.sub(r' \(Costs \d Actions\)$', '', n)
    pt = P.TRACOS.get(n) or ACOES[n]
    uso = a.get('usage') or {}
    if uso.get('type') == 'per day':
        pt += f" ({uso['times']}/dia)"
    if custo:
        pt += f' (custa {custo.group(1)} ações)'
    rec = ''
    if uso.get('type') == 'recharge on roll':
        rec = '6' if uso['min_value'] == 6 else f"{uso['min_value']} a 6"
    elif uso.get('type') == 'recharge after rest':
        rec = 'depois de descanso curto ou longo'
    return pt, rec


def alcance(m, t, valores, curto):
    """A linha do ataque: "Corpo a corpo com arma, +5 para acertar, alcance 1,5 m, um alvo."."""
    r = re.match(r'(Melee or Ranged|Melee|Ranged) (Weapon|Spell) Attack: \+<N> to hit(?: \(\+<N> to hit with shillelagh\))?, (.*?)\.?$', t)
    onde, com, resto = r.groups()
    nums = [v[0] for _, v in valores]
    partes = [{'Melee': 'Corpo a corpo', 'Ranged': 'À distância', 'Melee or Ranged': 'Corpo a corpo ou à distância'}[onde] + (' com arma' if com == 'Weapon' else ' com magia')]
    partes.append(f'+{nums.pop(0)} para acertar' + (f' (+{nums.pop(0)} com bordão místico)' if 'shillelagh' in t else ''))
    if 'reach' in resto:
        partes.append(f'alcance {metros(nums.pop(0))}')
    if 'range <N>/<F>' in resto:
        a, b = nums.pop(0), nums.pop(0)
        partes.append(f'distância {metros(a)[:-2]}/{metros(b)}')
    elif 'range <F>' in resto:
        partes.append(f'distância {metros(nums.pop(0))}')
    alvo = resto.split(', ', 1)[1] if ', ' in resto else ''
    pt = {
        'one target': 'um alvo', 'one creature': 'uma criatura', "one target in ~'s space": 'um alvo no espaço d~', "one creature in ~'s space": 'uma criatura no espaço d~',
        'one prone creature': 'uma criatura caída', 'one Medium or smaller creature': 'uma criatura Média ou menor', 'one Large or smaller creature': 'uma criatura Grande ou menor',
        'one willing creature, or a creature that is grappled by ~, incapacitated, or restrained': 'uma criatura voluntária, agarrada p~, incapacitada ou contida',
        'one target not grappled by ~': 'um alvo que ~ não esteja agarrando',
    }[alvo]
    fem = curto.split()[0] in P.FEMININOS
    for marca, art in (('d~', 'da ' if fem else 'do '), ('p~', 'pela ' if fem else 'pelo '), ('~', 'a ' if fem else 'o ')):
        pt = pt.replace(marca, art + curto)
    return ', '.join(partes + [pt]) + '.'


def bloco(m, a, curto):
    n, rec = nome_bloco(a)
    t, valores = molde(m, a['desc'])
    x = {'n': n}
    r = re.match(r'((?:Melee|Ranged|Melee or Ranged) (?:Weapon|Spell) Attack.*?)\s*Hit: ?(.*)', t)
    if r:
        k = len(re.findall(r'<[DSTFN]>', r.group(1)))
        x['d'] = f"{alcance(m, r.group(1), valores[:k], curto)} Acerto: {montar(r.group(2), valores[k:], curto, TABELA)}"
    else:
        x['d'] = montar(t, valores, curto, TABELA)
    if rec:
        x['rec'] = rec
    return x


def acao(m, a, curto):
    x = {'acerto': a.get('attack_bonus'), 'dano': '', 'tipo': '', 'cd': None, 'salva': '', 'rec': '', **bloco(m, a, curto)}
    d = next((y for x0 in a.get('damage') or [] for y in [x0, *(x0.get('from') or {}).get('options', [])] if 'damage_dice' in y and 'damage_type' in y), None)
    if d:
        x['dano'], x['tipo'] = d['damage_dice'].replace(' ', ''), DANOS[d['damage_type']['index']]
    if a.get('dc'):
        x['cd'], x['salva'] = a['dc']['dc_value'], SIGLA[a['dc']['dc_type']['index']]
    return {k: x[k] for k in ('n', 'd', 'acerto', 'dano', 'tipo', 'cd', 'salva', 'rec')}


def conjuracao(m):
    a = next((x for x in m.get('special_abilities') or [] if 'spellcasting' in x), None)
    if not a:
        return None
    s = a['spellcasting']
    acerto = re.search(r'\+(\d+) to hit with spell', a['desc'])
    cd = re.search(r'spell save DC (\d+)', a['desc'])
    c = {'atr': SIGLA[s['ability']['index']], 'cd': int(cd.group(1)) if cd else None, 'acerto': int(acerto.group(1)) if acerto else None,
         'nivel': s.get('level') or 0, 'nota': P.COMPONENTES.get(tuple(s.get('components_required') or []), ''), 'aVontade': [], 'porDia': [], 'espacos': []}
    vezes, niveis, notas = {}, {}, {}
    for g in s['spells']:
        i, uso = g['url'].split('/')[-1], g.get('usage') or {}
        if g.get('notes'):
            notas.setdefault(P.NOTAS_MAGIA[g['notes']], []).append(i)
        if g['level'] and not uso and (a.get('usage') or {}).get('type') == 'per day':  # o uso vale para a magia única
            uso = a['usage']
        if uso.get('type') == 'per day':
            vezes.setdefault(uso['times'], []).append(i)
        elif uso.get('type') == 'at will' or not g['level']:
            c['aVontade'].append(i)
        else:
            niveis.setdefault(g['level'], []).append(i)
    c['porDia'] = [{'n': n, 'm': vezes[n]} for n in sorted(vezes, reverse=True)]
    c['espacos'] = [[(s.get('slots') or {}).get(str(n), 0), niveis.get(n, [])] for n in range(1, max(niveis, default=0) + 1)]
    if notas:
        c['nota'] = ' '.join([c['nota'], *(f"{', '.join(MAGIAS[i] for i in ids)}: {t}." for t, ids in notas.items())]).strip()
    return c


def ca(m):
    def desc(x):
        if x['type'] == 'natural':
            return 'armadura natural'
        if x.get('desc'):
            return P.ARMADURAS[x['desc']]
        if x['type'] == 'armor':
            return ', '.join(P.ARMADURAS[y['name']] for y in sorted(x.get('armor') or [], key=lambda y: y['name'] == 'Shield'))
        return ''
    um, *mais = m['armor_class']
    partes = [desc(um)]
    for x in mais:
        extra = P.ARMADURAS[x['spell']['name']] if x['type'] == 'spell' else P.ARMADURAS[x['condition']['name']] if x['type'] == 'condition' else desc(x)
        partes.append(f"{x['value']} {'se estiver ' if x['type'] == 'condition' else 'com '}{extra}")
    return um['value'], ', '.join(p for p in partes if p)


def idiomas(t):
    for a, b in sorted(P.IDIOMAS_FRASES.items(), key=lambda x: -len(x[0])):
        t = t.replace(a, b)
    t = re.sub(r'telepathy (\d+) ft\.', lambda r: f'telepatia {metros(r.group(1))}', t)
    r = re.search(r"understands (.*?) but (?:can't|doesn't) speak(?: it)?", t)
    if r:
        t = t.replace(r.group(0), f"entende {re.sub(r',? and ', ' e ', r.group(1))}, mas não fala")
    for a, b in sorted(P.IDIOMAS.items(), key=lambda x: -len(x[0])):
        t = re.sub(rf'(?<![\wÀ-ÿ]){re.escape(a)}(?![\wÀ-ÿ])', b, t)
    return t


def defesas(m, campo):
    danos = [DANOS[x] for x in m[campo] if x in DANOS]
    outros = [P.DEFESAS[x] for x in m[campo] if x not in DANOS]
    return '; '.join(p for p in [', '.join(danos), *outros] if p)


def tipo(m):
    if m['type'].startswith('swarm'):
        return 'enxame de bestas Miúdas'
    sub = m.get('subtype')
    return TIPOS[m['type']] + (f' ({P.SUBTIPOS.get(sub, sub)})' if sub else '')


def ficha(m):
    curto = nome_curto(nome_pt(m['name']))
    prof = [(p['proficiency']['name'], p['value']) for p in m['proficiencies']]
    valor_ca, desc_ca = ca(m)
    v = m['speed']
    passiva = m['senses']['passive_perception']
    sentidos = [f"{pt} {metros(re.match(r'[0-9]+', m['senses'][k]).group(0))}" + (' (não enxerga além disso)' if 'blind beyond' in m['senses'][k] else '')
                + (' (3 m se estiver surdo)' if 'deafened' in m['senses'][k] else '') for k, pt in P.SENTIDOS.items() if k in m['senses']]
    tracos = [bloco(m, a, curto) for a in m.get('special_abilities') or [] if 'spellcasting' not in a]
    return {
        'id': m['index'], 'nome': nome_pt(m['name']), 'en': m['name'], 'tamanho': TAMANHOS[m['size']], 'tipo': tipo(m), 'tendencia': P.TENDENCIAS[m['alignment']],
        'ca': valor_ca, 'caDesc': desc_ca, 'pv': m['hit_points'], 'dv': m['hit_points_roll'],
        'desloc': ', '.join(f"{pt} {metros(int(v[k].split()[0]))}".strip() if v[k] != '0 ft.' else '0 m' for k, pt in P.MOVES.items() if k in v) + (' (paira)' if v.get('hover') else ''),
        'atr': {'for': m['strength'], 'des': m['dexterity'], 'con': m['constitution'], 'int': m['intelligence'], 'sab': m['wisdom'], 'car': m['charisma']},
        'salv': {SIGLA[n.split(': ')[1].lower()]: x for n, x in prof if n.startswith('Saving')},
        'pericias': ', '.join(f"{P.PERICIAS[n.split(': ')[1]]} +{x}" for n, x in prof if n.startswith('Skill')),
        'vulner': defesas(m, 'damage_vulnerabilities'), 'resistencias': defesas(m, 'damage_resistances'), 'imunidades': defesas(m, 'damage_immunities'),
        'imunCond': ', '.join(P.CONDICOES[c['name']] for c in m['condition_immunities']),
        'sentidos': ', '.join(sentidos + [f'Percepção passiva {passiva}']), 'idiomas': idiomas(m['languages']), 'nd': m['challenge_rating'], 'xp': m['xp'],
        'tracos': tracos, 'acoes': [acao(m, a, curto) for a in m.get('actions') or []], 'bonus': [], 'reacoes': [bloco(m, a, curto) for a in m.get('reactions') or []],
        'lendarias': [bloco(m, a, curto) for a in m.get('legendary_actions') or []], 'lendN': 3 if m.get('legendary_actions') else 0, 'conj': conjuracao(m),
    }


def main(origem, destino):
    lista = sorted((ficha(m) for m in json.load(open(origem, encoding='utf-8'))), key=lambda x: x['nome'])
    # Criaturas do SRD 5.1 (CC-BY-4.0). Não edite o JSON à mão: rode o gerador.
    js = gravar(destino, {x['id']: x for x in lista})
    print(len(lista), 'fichas,', len(js.encode()) // 1024, 'KB')


if __name__ == '__main__':
    main(*sys.argv[1:3])
