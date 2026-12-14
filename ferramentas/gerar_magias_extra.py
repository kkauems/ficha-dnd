"""Gera dados extras das magias do SRD 5.1 (5e-bits/5e-database, CC-BY-4.0).

Uso: python3 -I gerar_magias_extra.py <5e-SRD-Spells.json> <pasta js/dados>

- descricoes.js: texto das magias (em inglês, como no SRD), carregado só quando a pessoa abre uma magia.
- ataques-magia.js: dano, tipo de dano e se é jogada de ataque ou teste de resistência.
"""
import json
import os
import sys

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

with open(os.path.join(destino, 'descricoes.js'), 'w', encoding='utf-8') as f:
    f.write('// Texto das magias do SRD 5.1 (em inglês). Fonte: 5e-bits/5e-database, CC-BY-4.0.\n')
    f.write('export const DESCRICOES = ' + json.dumps(descricoes, ensure_ascii=False, separators=(',', ':')) + ';\n')
with open(os.path.join(destino, 'ataques-magia.js'), 'w', encoding='utf-8') as f:
    f.write('// Dano das magias do SRD 5.1 para montar ataques prontos. Fonte: 5e-bits/5e-database, CC-BY-4.0.\n')
    f.write('export const ATAQUES_MAGIA_SRD = ' + json.dumps(ataques, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(len(descricoes), 'descrições,', len(ataques), 'magias com dano')
