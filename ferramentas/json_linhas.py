"""Grava JSON com um registro por linha (lista: um item por linha; objeto: uma chave por linha).

Assim `grep '"id":"fireball"' data/magias.json` devolve só uma entrada, sem abrir o arquivo inteiro.
"""
import json
import os


def um(v):
    return json.dumps(v, ensure_ascii=False, separators=(',', ':'))


def gravar(caminho, dados):
    if isinstance(dados, list):
        texto = '[\n' + ',\n'.join(um(x) for x in dados) + '\n]\n'
    else:
        texto = '{\n' + ',\n'.join(f'{um(k)}:{um(v)}' for k, v in dados.items()) + '\n}\n'
    os.makedirs(os.path.dirname(caminho) or '.', exist_ok=True)
    with open(caminho, 'w', encoding='utf-8') as f:
        f.write(texto)
    return texto
