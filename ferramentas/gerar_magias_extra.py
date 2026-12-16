"""Gera dados extras das magias do SRD 5.1 (5e-bits/5e-database, CC-BY-4.0).

Uso: python3 -I gerar_magias_extra.py <5e-SRD-Spells.json> <pasta data>

- ferramentas/referencia/descricoes-en.json: texto das magias em inglês, como no SRD (referência para a
  tradução em data/descricoes-pt.json; o app não usa).
- <pasta data>/ataques-magia.json: dano, tipo de dano e se é jogada de ataque ou teste de resistência.
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from json_linhas import gravar  # noqa: E402

origem, destino = sys.argv[1], sys.argv[2]
magias = json.load(open(origem, encoding='utf-8'))

TIPOS = {
    'acid': 'ácido', 'bludgeoning': 'contundente', 'cold': 'frio', 'fire': 'fogo', 'force': 'força',
    'lightning': 'elétrico', 'necrotic': 'necrótico', 'piercing': 'perfurante', 'poison': 'veneno',
    'psychic': 'psíquico', 'radiant': 'radiante', 'slashing': 'cortante', 'thunder': 'trovão',
}
ATR = {'dex': 'des', 'con': 'con', 'wis': 'sab', 'str': 'for', 'int': 'int', 'cha': 'car'}

descricoes = {}
ataques = {}
for m in magias:
    descricoes[m['index']] = {
        'd': m.get('desc', []),
        'h': m.get('higher_level', []),
        'm': m.get('material', ''),
    }
    dano = m.get('damage') or {}
    if isinstance(dano, list):
        dano = dano[0] if dano else {}
    tipo = TIPOS.get((dano.get('damage_type') or {}).get('index', ''), '')
    porPersonagem = dano.get('damage_at_character_level')
    porEspaco = dano.get('damage_at_slot_level')
    if not (porPersonagem or porEspaco):
        continue
    a = {'tipo': tipo}
    if m.get('attack_type'):
        a['ataque'] = 'corpo' if m['attack_type'] == 'melee' else 'distancia'
    dc = (m.get('dc') or {}).get('dc_type', {}).get('index')
    if dc:
        a['resist'] = ATR.get(dc, dc)
    if porPersonagem:
        a['porNivel'] = {int(k): v for k, v in porPersonagem.items()}
    else:
        menor = min(porEspaco, key=lambda k: int(k))
        a['dano'] = porEspaco[menor]
    ataques[m['index']] = a

# Fonte: 5e-bits/5e-database, CC-BY-4.0.
gravar(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'referencia', 'descricoes-en.json'), descricoes)
gravar(os.path.join(destino, 'ataques-magia.json'), ataques)
print(len(descricoes), 'descrições,', len(ataques), 'magias com dano')
