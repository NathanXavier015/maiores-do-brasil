# Linha do tempo — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aba "Linha do tempo" que mostra, com a fórmula do usuário, a posição de cada clube ano a ano (gráfico de posições) e uma corrida de barras animada.

**Architecture:** Um módulo puro (`js/linhaDoTempo.js`) recalcula o ranking para cada ano N usando só os dados até N e blocos de peso contados a partir de N, reaproveitando `calcularRanking`. A interface (SVG gerado em JS, sem bibliotecas) lê esse resultado; a aba nova convive com a aba Ranking e com o painel "Sua fórmula".

**Tech Stack:** JavaScript ES2022 em módulos nativos, SVG inline, CSS; testes `node --test` e Playwright pré-instalado.

**Spec:** `docs/superpowers/specs/2026-11-28-ranking-maiores-clubes-design.md` — §10b (Linha do tempo) é a autoridade desta etapa; §3, §10 continuam valendo.

## Global Constraints

- Zero dependências em tempo de execução; nada carregado de outro site; sem build.
- Interface em pt-BR; funciona a partir de 360px sem rolagem horizontal da página (o gráfico pode rolar dentro da própria caixa).
- Tema claro e escuro por tokens (`css/estilo.css`); cores dos clubes vêm de `Clube.cor1/cor2`, com contorno legível nos dois temas.
- Texto vindo de CSV inserido em HTML/SVG sempre escapado (`escaparHtml` de `js/escudos.js`).
- Controles focáveis têm atributo `data-*` (convenção do `lembrarFoco` em `js/app.js`).
- `prefers-reduced-motion: reduce` desliga animações.
- Último ano da linha do tempo = ranking atual (mesma fórmula e competição).
- Mensagens de commit terminam com:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` / `Claude-Session: https://claude.ai/code/session_01FttqJtKoKsqYrHNcTdD29u`

## Review Focus

1. Mudar a fórmula ou a competição com a aba Linha do tempo aberta deve atualizar o gráfico na hora, sem recalcular quando nada mudou (memo por configuração + competição). Teste na Task 2.
2. Anos iniciais com quase todos os clubes empatados em 0 pontos: posições empatadas compartilham o número (regra da §7) e as linhas não podem "piscar" de ordem por instabilidade — desempate estável por nome (já em `calcularRanking`). Teste na Task 1.
3. Competição desligada ou filtro de competição sem nenhum evento até certo ano (ex.: Copa do Brasil antes de 1989): o gráfico não quebra, mostra todos empatados. Testes nas Tasks 1 e 2.
4. Corrida rodando quando o usuário muda a fórmula, troca de aba ou fecha a aba: a animação para ou reinicia com os dados novos, sem timers órfãos. Teste na Task 3.
5. Celular (390px e 360px): gráfico rola dentro da caixa, legenda quebra linha, página não rola para o lado. Testes nas Tasks 2 e 3.

---

### Task 1: Cálculo da linha do tempo

**Files:**
- Create: `js/linhaDoTempo.js`
- Test: `testes/linhaDoTempo.test.js`

**Interfaces:**
- Consumes: `calcularRanking(base, cfg, visao)` e `LinhaRanking` de `js/calculo.js`; `Base` de `js/dados.js`; `configPadrao`, `mesclarConfig` de `js/config.js`.
- Produces:
  - `calcularLinhaDoTempo(base, cfg, competicao = 'todas') → { anos: number[], porAno: LinhaRanking[][] }` — `anos` de `base.primeiroAno` a `base.ultimoAno` (todos os anos civis, inclusive sem eventos); `porAno[i]` é o ranking completo (todos os clubes de `clubes.csv`) no ano `anos[i]`.
  - `serieDoClube(linha, clube) → { ano, posicao, total }[]` (um item por ano).
  - Regra: para cada N, `baseN = { ...base, br/lib/cb/sul/mun: só linhas com ano ≤ N, ultimoAno: N }` e `calcularRanking(baseN, cfg, { competicao, modo: 'tudo', periodo: 0 })`. Assim o peso histórico usa `blocoDe(ano, N)` e os extras (estaduais/torcida) entram como valor fixo, quando ligados e quando a competição é "todas" ou o próprio extra.

- [ ] **Step 1: Escrever os testes que falham** (base real de `dados/` como nos testes existentes):
  - `último ano igual ao ranking atual`: para `configPadrao` e para uma fórmula alterada (ex.: campeão BR 20, sequência desligada), e para `competicao: 'lib'`, `porAno.at(-1)` tem os mesmos clubes, posições e totais de `calcularRanking(base, cfg, {competicao, modo:'tudo', periodo:0})`.
  - `anos completos`: `anos[0] === 1961`, `anos.at(-1) === 2025`, `anos.length === 65`, cada `porAno[i].length === 13`.
  - `peso contado a partir do ano`: no ranking de 1965 (padrão), o evento de campeão do Brasileirão 1961 do Santos tem `peso === 3` (bloco mais recente de 1965); no ranking de 2025 o mesmo evento tem `peso === 1`.
  - `Santos lidera em 1965`: posição 1 do Santos em 1965 com a fórmula padrão.
  - `empates no início`: em 1961, todos os clubes sem evento até 1961 e sem extras (fórmula com estaduais e torcida desligados) têm total 0 e a mesma posição.
  - `competição sem eventos ainda`: com `competicao: 'cb'`, em 1975 todos os clubes têm total 0 e posição 1.
  - `serieDoClube`: devolve 65 itens em ordem de ano, com `posicao` e `total` iguais aos de `porAno`.
- [ ] **Step 2: Rodar `npm test`** — Esperado: FAIL (módulo inexistente).
- [ ] **Step 3: Implementar `js/linhaDoTempo.js`.**
- [ ] **Step 4: Rodar `npm test`** — Esperado: PASS. Medir e registrar no relatório o tempo de `calcularLinhaDoTempo` com a base real no Node (deve ficar abaixo de ~150 ms; se não, otimizar gerando eventos uma vez por ano de corte sem alterar o resultado).
- [ ] **Step 5: Commit** `feat: cálculo da linha do tempo`.

---

### Task 2: Aba Linha do tempo com gráfico de posições

**Files:**
- Create: `js/ui/abas.js`, `js/ui/linhaDoTempo.js`, `js/ui/graficoPosicoes.js`
- Modify: `index.html`, `js/app.js`, `css/estilo.css`
- Test: `testes/tela/linha.mjs` (porta 8770, via `testes/tela/apoio.mjs`)

**Interfaces:**
- Consumes: `calcularLinhaDoTempo`, `serieDoClube` (Task 1); `htmlEscudo`, `escaparHtml` (`js/escudos.js`); `estado`, `renderizar`, `lembrarFoco`/`restaurarFoco` (`js/app.js`).
- Produces:
  - `estado.aba: 'ranking' | 'linha'` (padrão `'ranking'`), `estado.destaques: string[]` (padrão: os 3 primeiros do último ano), `estado.anoMarcado: number | null`.
  - `renderAbas(el, estado, aoMudar)` — dois botões com `role="tab"`, `aria-selected`, `data-aba`.
  - `renderLinhaDoTempo(el, linha, estado, base, aoMudar)` — monta gráfico + legenda; `aoMudar({ destaques?, anoMarcado? })`.
  - `svgGraficoPosicoes({ linha, destaques, base, anoMarcado, largura }) → string` — SVG com: eixo Y de 1º a N clubes (1º no topo), eixo X com os anos (rótulos a cada 5 ou 10 anos), uma `<polyline>`/`<path>` por clube (`data-clube`); destacados com a cor `cor1` do clube (cor `cor2` quando `cor1` for branco/preto pouco visível no tema — usar contorno), espessura maior e escudo pequeno no fim da linha; não destacados em cinza claro e fino; linha vertical no `anoMarcado`.

Comportamento:
- Abas acima da área da tabela; "Ranking" mostra o conteúdo atual; "Linha do tempo" troca cartões+tabela pelo gráfico (cartões do pódio podem continuar). O filtro de competição continua; os botões de período ficam escondidos na aba Linha do tempo.
- A linha do tempo só é calculada quando a aba está aberta, com memo por `JSON.stringify(cfg) + competicao` (Review Focus 1).
- Legenda: botões com escudo + nome de todos os clubes (`data-clube`, `aria-pressed`); clicar liga/desliga destaque (mínimo 0, sem máximo).
- Interação: mouse ou toque sobre o gráfico define `anoMarcado` (o ano mais próximo) e mostra um quadro com "Ano N" e, para cada destacado, "Clube — Pº (X pts)". Setas ← → com o gráfico focado andam um ano.
- Celular: o SVG tem largura mínima (~640px) dentro de um contêiner `overflow-x: auto`; a página não rola.

- [ ] **Step 1: Escrever a verificação de tela que falha** `testes/tela/linha.mjs`: abrir, clicar na aba "Linha do tempo" (e por teclado), verificar SVG com 13 caminhos `data-clube`, 3 destacados (São Paulo, Flamengo, Palmeiras com a fórmula padrão); clicar no escudo do Santos na legenda → 4 destacados; passar o mouse no meio do gráfico → quadro com "Ano" e posições; mudar "Campeão" do Brasileirão no painel para 50 → o caminho de algum clube muda (comparar atributo `d`/`points` antes e depois); escolher competição "Copa do Brasil" → gráfico renderiza sem erro; voltar à aba Ranking → tabela de 13 linhas; sem erros de console; 390px e 360px sem rolagem horizontal da página com a aba aberta.
- [ ] **Step 2: Rodar** `node testes/tela/linha.mjs` — Esperado: FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar** `npm test` e todas as verificações `node testes/tela/{principal,formula,compartilhar,conferencia,imagem,linha}.mjs` — Esperado: PASS. Captura 1280px e 390px (claro e escuro) em `/tmp`, olhar e ajustar legibilidade.
- [ ] **Step 5: Commit** `feat: aba linha do tempo com gráfico de posições`.

---

### Task 3: Corrida de barras e régua de anos

**Files:**
- Create: `js/ui/corrida.js`
- Modify: `js/ui/linhaDoTempo.js`, `css/estilo.css`, `README.md`
- Test: `testes/tela/linha.mjs` (acrescentar)

**Interfaces:**
- Consumes: `calcularLinhaDoTempo` (Task 1); `estado.anoMarcado` e `aoMudar` (Task 2); `htmlEscudo`.
- Produces: `criarCorrida(el, { linha, base, aoAno(ano) }) → { tocar(), pausar(), irPara(ano), destruir() }`.

Comportamento:
- Abaixo do gráfico de posições: régua `<input type="range">` (`data-acao="regua-ano"`, min = primeiro ano, max = último) com o ano em destaque grande, e botão "▶ Ver a corrida" / "❚❚ Pausar" (`data-acao="corrida"`).
- Corrida: 13 barras horizontais (escudo, nome, pontos, largura proporcional ao maior total do ano; totais negativos com barra mínima e número em vermelho), ordenadas pela posição do ano; transição de reordenação via CSS `transform` (~0,4 s por ano). Ao tocar a partir do último ano, recomeça do primeiro.
- Régua e corrida mantêm `anoMarcado` sincronizado com o gráfico de posições (linha vertical e quadro).
- `prefers-reduced-motion: reduce`: botão de tocar fica oculto; régua continua funcionando, sem transição.
- Ao mudar fórmula/competição, trocar de aba ou re-renderizar: a corrida para (`destruir`) e reflete os dados novos; nenhum timer órfão (Review Focus 4).
- README: uma linha sobre a aba Linha do tempo e o comando da nova verificação de tela.

- [ ] **Step 1: Acrescentar à verificação de tela (falhando):** arrastar a régua para 1965 → barras com Santos em 1º e linha vertical no gráfico em 1965; clicar "Ver a corrida" → após ~2 s o ano mostrado avançou e o botão diz "Pausar"; pausar → ano para; mudar um valor no painel durante a corrida → nenhum erro e o ano não continua avançando sozinho (corrida parada); com `reducedMotion: 'reduce'` no contexto, botão de tocar ausente e régua funciona; 360px sem rolagem horizontal.
- [ ] **Step 2: Rodar** `node testes/tela/linha.mjs` — Esperado: FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar** `npm test` e todas as verificações de tela — Esperado: PASS. Captura da corrida em 1280px e 390px em `/tmp` e ajuste visual.
- [ ] **Step 5: Commit** `feat: corrida de barras e régua de anos`.
