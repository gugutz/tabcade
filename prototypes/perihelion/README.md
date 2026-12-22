# Kreutz Run

Rail shooter de corrida espacial, exclusivo do Tabcade. A pasta mantém o nome provisório `perihelion`; o jogo se chama **Kreutz Run** (os cometas Kreutz são os que mergulham no Sol; "Perihelion" e "Coldside" já são nomes de jogos).

## Próxima ação

Jogar no Windows com a RX 6750 XT, em Ultra e 1440p, e anotar fps, som e dificuldade. Depois ajustar `TIER` em `src/render.js` (custo) e `rivals`/`PHASES` em `src/core.js` e `src/level.js` (dificuldade).

## Estado atual

- Jogável de ponta a ponta: 4 fases, 4 bifurcações, 3 rivais, 2 alas, chefe, reta final, pontuação, medalhas, recorde local, reinício. Partida de 4,5 a 6 min.
- Regra central: a função que diz se a nave está no sol (`lit` em `src/level.js`) usa as mesmas formas que o mapa de sombra desenha. `test/parity.mjs` compara as duas.
- Teclado e mouse, gamepad e toque; vertical invertida; pausa ao perder o foco; movimento reduzido.
- WebGPU com reserva em WebGL2. Ultra em placa AMD ou NVIDIA, High em Apple, Intel Arc e placa não informada, Low em Intel integrada e aparelhos de toque (`pickTier` em `src/main.js`). Se mesmo assim ficar lento, avisa e desce um nível na próxima carga; a resolução cai sozinha se o quadro passar de 21 ms por alguns segundos.
- Só em inglês; a página do site tem texto em português.
- Publicado em 2026-12-22: https://tabcade.app/play/kreutz-run. `scripts/build-kreutz.mjs` gera o jogo no build do site; push na `main` publica.
- A pista muda por dia (UTC) e percorre as seeds 1 a 80, todas com caminho seguro. Fora delas há pistas que superaquecem (101 e 118): rode o teste antes de ampliar.

- Primeira versão, de 2026-12-21, antes dos ajustes do site: partida inteira com teclado real em 5:00, sem erro e sem rede; 24 seeds com caminho seguro (calor máximo 0,96 de 1); sombra igual à regra em 99,8% dos pontos.

## Falta verificar

- fps na RX 6750 XT (aqui só há uma Intel HD 530, que não serve de referência).
- Som e música de ouvido.
- Dificuldade e diversão com pessoas; os testes usam um robô que joga melhor que um iniciante.
- Gamepad físico e celular físico.

## Comandos

```
npm install
npm run dev                  # http://localhost:4550
npm run build                # dist/index.html, um arquivo só
node test/core.test.js 24    # caminho seguro e calor em 24 seeds, corridas completas, determinismo (~60 s)
node test/parity.mjs         # sombra desenhada = sombra da regra, no build
node test/play.mjs flow      # teclado e mouse reais, offline: título, pausa, dano, derrota, vitória, reinício (~1 min)
node test/tier.mjs           # lento em Ultra desce sozinho; escolha do jogador fica
node test/site.mjs https://tabcade.app   # página publicada, desktop e celular simulado
node test/play.mjs win       # uma partida inteira em tempo real (~6 min)
test/look.sh "nome:seed=1&q=ultra&auto&s=27000:7"   # build + captura em shots/
```

Não rode os testes ao mesmo tempo que as capturas: a CPU satura e o navegador cai.

Parâmetros da URL: `seed`, `q=ultra|high|low`, `webgl`, `touch`, `s=<metros>` (começa adiante), `god`; `test`, `fixed`, `auto`, `b` são do robô.

## Mapa

`shapes.js` formas (malha, colisão e sombra) · `level.js` percurso, cavernas, luz · `core.js` regras a 60 Hz, sem tela · `render.js` pipeline · `materials.js` · `world.js` cena e efeitos · `audio.js` · `main.js` entrada, fluxo, câmera, HUD · `art/build.py` naves (Blender: `blender -b -P art/build.py -- assets/kit.glb 2048`).

## Licenças

| Item | Fonte | Licença |
|---|---|---|
| `assets/rock.jpg` | Poly Haven, Rock Boulder Cracked (reempacotado) | CC0 |
| `assets/ice.jpg` | ambientCG, Ice004 (reempacotado) | CC0 |
| Fonte Archivo | Omnibus-Type, via `@fontsource-variable/archivo` | OFL 1.1 |
| three.js | threejs.org | MIT |
| Naves, chefe, portais, sons, música, textos | feitos para este jogo | originais |
