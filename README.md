# Ficha de D&D 5e

Ficha de personagem de D&D 5ª edição feita para celular. É um app web instalável (PWA): funciona offline e guarda a ficha no próprio aparelho.

## O que tem

- Atributos com modificador automático e bônus de proficiência pelo nível
- Testes de resistência e as 18 perícias, com proficiência e especialidade
- PV com botões de dano e cura (o dano gasta primeiro os PV temporários), CA, iniciativa, deslocamento, dados de vida e inspiração
- Ataques com acerto e dano calculados
- Multiclasse: nível total, dados de vida por classe e espaços de magia pela regra de multiclasse (com magia de pacto do Bruxo separada)
- Magias separadas por classe e por nível (truques, 1º nível...), cada classe com seu atributo, CD e ataque mágico
- Organizar magias: reordenar dentro do nível, ocultar e mostrar, etiquetas coloridas com filtro
- Descrição livre em armas e ataques (armas mágicas, propriedades)
- Moedas, inventário e peso carregado
- Todo número calculado pode ser personalizado: toque nele, digite seu valor e ele vale até você escolher "Usar automático"
- Salvamento automático e backup por arquivo JSON

## Rodar no computador

```sh
python3 -m http.server 8000
```

Depois abra http://localhost:8000.

## Publicar de graça no GitHub Pages

1. Deixe o repositório público (Settings → General → Danger Zone → Change visibility).
2. Settings → Pages → Source: "Deploy from a branch", branch `main`, pasta `/ (root)`.
3. Em alguns minutos a ficha fica em `https://<seu-usuario>.github.io/<nome-do-repo>/`.
4. No celular, abra o link e instale: Android (Chrome) menu ⋮ → "Instalar app"; iPhone (Safari) Compartilhar → "Adicionar à Tela de Início".

## Atualizar

Ao mudar qualquer arquivo, aumente `VERSAO` em `sw.js` para os celulares baixarem a versão nova.
