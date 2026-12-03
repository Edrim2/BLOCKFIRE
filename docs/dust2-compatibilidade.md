# Compatibilidade do mapa de_dust2

Status: **análise feita; conversão ainda não iniciada**.

Os arquivos `de_dust2.obj`, `de_dust2.mtl`, `de_dust2_mesh.json` e `LEIA-ME.txt`
não ficaram disponíveis como arquivos locais no ambiente de desenvolvimento.
Para concluir a conversão, coloque-os em:

```text
assets/dust2/de_dust2.obj
assets/dust2/de_dust2.mtl
assets/dust2/de_dust2_mesh.json
assets/dust2/LEIA-ME.txt
```

## O que o motor atual aceita

O modo CS do BLOCKFIRE não carrega OBJ. Ele constrói o mapa a partir de dados em
`src/cs-maps.js`:

```js
// [x, z, larguraX, altura, profundidadeZ, material, colide?]
[-70, 0, 2, 5, 184, 'gesso']
```

O `src/cs.js` transforma cada bloco em `InstancedMesh` e cria um colisor AABB:

```js
{
  minX, maxX, minZ, maxZ,
  top: altura
}
```

O jogador (`src/player.js`) só entende esse tipo de caixa. Ele não tem colisão
contra triângulos, rampas, escadas curvas, arcos ou múltiplos andares.

## Resultado por área

| Área | Compatível? | Observação |
|---|---|---|
| Visual da malha | Sim | Three.js renderiza OBJ/JSON; precisa normalizar escala, eixo e materiais. |
| Colisão do jogador | Não direto | Precisa de um proxy de caixas ou de um colisor de malha novo. |
| Bots/aliados | Parcial | A navegação é 2D; desníveis e catwalk podem quebrar rotas. |
| Radar | Não direto | O radar lê `currentMap.blocks`; precisa dos blocos proxy. |
| Sites A/B e spawns | Não vêm no OBJ | Precisam ser definidos manualmente no metadado do mapa. |
| MTL/texturas | Parcial | O jogo usa texturas procedurais; MTL com imagens externas pode falhar no APK/EXE. |
| Performance mobile | Risco alto | Colisor por triângulo e muitos draw calls travariam o jogo. |

## Caminho seguro de conversão

1. **Malha visual leve**
   - Normalizar para Y-up.
   - Centralizar e escalar para a arena do BLOCKFIRE.
   - Reduzir materiais e juntar geometria por material.
   - Evitar dezenas de milhares de triângulos no celular.

2. **Colisão proxy**
   - Extrair caixas grandes para paredes, chão, caixas, muros e entradas.
   - Manter rampas e escadas como blocos escalonados ou desníveis suportados.
   - Não usar um colisor por triângulo.

3. **Metadados do mapa**
   - `id`, `name`, `desc`, `ground`.
   - `tSpawn`, `ctSpawn`.
   - `sites.A` e `sites.B`.
   - `cover`, `smoke`, `vision`.
   - `blocks` para colisão e radar.

4. **Integração**
   - Registrar o mapa em `MAPS` no `src/cs-maps.js`.
   - Adicionar o carregamento da malha visual no `buildMap` do `src/cs.js`.
   - Rodar `npm test` e testar no Electron/Android.

## Regra de honestidade

Não vou inventar coordenadas de spawn, sites ou blocos de colisão. Esses dados
saem do arquivo real ou são marcados como pendentes.
