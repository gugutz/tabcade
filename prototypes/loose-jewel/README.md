# Loose Jewel

**Próxima ação:** jogar no Windows (RX 6750 XT) e anotar ritmo, dificuldade, som e fluidez em Ultra.
**Estado:** integrado ao catálogo em inglês e português (`/play/loose-jewel` e `/pt/play/loose-jewel`). O build da raiz gera `public/arcade/loose-jewel` com `scripts/build-jewel.mjs`.
**Falta verificar:** FPS real na RX 6750 XT, som de ouvido, toque em celular físico, Safari/Firefox, dificuldade com pessoas (a calibração atual veio de um robô com erro simulado).

## O jogo
Um relógio parou e você é o rubi solto dentro dele. Um botão: na marca luminosa ele salta para a próxima roda; fora dela, pula por cima do aço azulado. 60 rodas = 60 segundos = o relógio volta a andar. Só o salto perfeito dá mais corda do que se gasta. O movimento muda por data UTC e é igual para todos.

## Ficha artística
- Macrofotografia de relojoaria: rim escovado, anglagem polida, Côtes de Genève, perlage, chatons.
- Cor com função: vermelho = você, verde luminescente = salte, azul = perigo. Por isso os parafusos das pontes são de aço, não azulados.
- Quatro atos: ródio/ouro, rutênio/ouro rosa, luzes apagadas, dourado.

## Comandos
`npm install`, `npm run dev` (porta 4541), `npm test`, `npm run build` (gera `dist/index.html`)
`node test/play.mjs file://$PWD/dist/index.html` joga a partida inteira com teclado real; `node test/shot.mjs` gera capturas; `node test/site.mjs https://tabcade.app` confere a página publicada nos dois idiomas.
Parâmetros: `?q=ultra|high|low`, `?webgl`, `?seed=123`, `?auto` (robô), `?i=30` (começa na roda 30), `?lang=pt`.

## Código
`core.js` regras e geração (sem 3D) · `geometry.js` peças · `materials.js` TSL · `world.js` montagem · `render.js` pré-passe, SSR, AO, TRAA, DOF, bloom · `audio.js` síntese · `main.js` fluxo, câmera, HUD.
Hospedeiro: recebe `postMessage({game:'loose-jewel', cmd:'pause'|'resume'})` e envia `{type:'gameover', seconds, score, won}`.

## Licenças
HDRI studio_small_09, Poly Haven, CC0. Fonte Jost, SIL OFL 1.1. three.js e polygon-clipping, MIT. O resto é procedural e próprio.
