# Ranking dos Maiores Clubes Brasileiros — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Site estático em que qualquer pessoa monta o próprio ranking dos maiores clubes do Brasil ajustando a fórmula, salva no navegador e compartilha por link.

**Architecture:** HTML + CSS + JavaScript puro em módulos ES nativos, sem build e sem bibliotecas. A base de resultados fica em CSVs na pasta `dados/`, lidos pelo navegador. Um motor de cálculo puro (`js/calculo.js`) transforma base + configuração em eventos pontuados e ranking. A interface só renderiza o que o motor devolve.

**Tech Stack:** HTML5, CSS, JavaScript ES2022 (módulos nativos). Testes com o executor nativo do Node (`node --test`, sem dependências) e verificações de tela com o Playwright já instalado no ambiente. A migração única roda em Python 3 com openpyxl (só ferramenta de desenvolvimento). Hospedagem no GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-11-28-ranking-maiores-clubes-design.md`. Protótipo visual aprovado: https://claude.ai/artifact/XraD3mfhHSvL9s9pKGx6mo (cópia local em `/home/user/origem/prototipo.html`, só como referência; o código dele é descartável).

**Arquivos de origem (fora do repositório, nunca commitar):** planilha `/home/user/origem/Ranking_Maiores_brasileiros.xlsx`.

## Global Constraints

- Zero dependências em tempo de execução: nada de framework, de build ou de biblioteca, nem por CDN. O `package.json` existe só para `"type": "module"` e o script de teste, sem `dependencies`.
- Nenhum recurso carregado de outro site em tempo de uso. Fontes, escudos e logos ficam no repositório.
- Interface em português do Brasil e funcional a partir de 360px de largura, sem rolagem horizontal da página.
- CSV em UTF-8 com separador `;`. Vários clubes numa célula são separados por `/`. Célula vazia ou `-` significa ninguém.
- Os CSVs guardam colocações, nunca pontos.
- O autor atualiza a base só com Excel e o site do GitHub, sem linha de comando.
- Valores padrão exatamente como na seção 6 da spec.
- Rodapé: "Escudos e logos pertencem aos respectivos clubes e entidades. Projeto de fã, sem fins comerciais."
- Não usar a identidade do Canal do Canedo (roxo #400078, "@vcanedo", logos). Paleta do protótipo: verde `#0A6B3C` como destaque e ouro, prata e bronze no pódio, com tema escuro.
- Todo acesso a `localStorage` fica dentro de try/catch. O app funciona sem armazenamento.

## Review Focus

1. **CSV salvo pelo Excel:** o arquivo pode vir com BOM, quebras CRLF, linhas vazias no fim, separador `,` ou espaços em volta dos nomes. Tudo isso deve ser lido igual a um CSV limpo. Teste na Tarefa 1.
2. **Link compartilhado inválido:** link cortado pelo WhatsApp, editado à mão ou de uma versão antiga. Deve abrir com a fórmula padrão e um aviso, nunca com a tela quebrada. Testes nas Tarefas 4 e 8.
3. **Valores estranhos no painel:** campo apagado, texto ou número negativo. Campo vazio ou inválido mantém o último valor válido, negativos são aceitos e nunca aparece `NaN` na tabela. Testes nas Tarefas 4 e 7.
4. **Clube novo:** clube no `clubes.csv` sem escudo, sem cores e sem nenhum resultado. Aparece com escudo provisório e 0 pontos, sem erro. Já um nome que aparece numa competição mas não existe em `clubes.csv`, como "Gremio" sem acento, é erro na conferência. Testes nas Tarefas 3, 5 e 6.
5. **Temporada nova:** quando 2026 entra na base, os blocos andam um ano (2017–2026, …) e os pesos acompanham a posição do bloco. Ano duplicado é erro. Testes nas Tarefas 3 e 4.

---

## Estrutura de arquivos

```
maiores-do-brasil/
  index.html               página do usuário
  conferencia.html         página de conferência do autor (não linkada)
  .nojekyll  .gitignore  package.json  README.md  COMO_ATUALIZAR.md
  css/estilo.css           tokens, tema claro/escuro, layout
  css/fontes.css           @font-face locais
  fontes/                  Barlow e Barlow Condensed .woff2 + OFL.txt
  img/escudos/  img/competicoes/   arquivos de escudos e logos (Tarefa 10)
  dados/clubes.csv  brasileirao.csv  libertadores.csv  copa_do_brasil.csv  sul_americana.csv  mundial.csv
  js/csv.js                parser
  js/dados.js              montar e validar a base; carregar via fetch
  js/periodos.js           blocos e décadas
  js/config.js             configuração padrão, mescla, codificação para link
  js/calculo.js            eventos e ranking (puro)
  js/armazenamento.js      localStorage seguro
  js/escudos.js            HTML do escudo e do selo de competição
  js/app.js                estado, carga inicial, ligação entre partes
  js/ui/cartoes.js  js/ui/filtros.js  js/ui/tabela.js  js/ui/formula.js  js/ui/conferencia.js
  ferramentas/migrar_planilha.py   conversão única xlsx → CSV + relatório
  testes/*.test.js         testes de unidade (node --test)
  testes/fixtures/         CSVs pequenos para testes
  testes/tela/*.mjs        verificações com Playwright
```

---

### Task 1: Repositório e parser de CSV

**Files:**
- Create: `package.json`, `.gitignore`, `.nojekyll`, `js/csv.js`
- Test: `testes/csv.test.js`

**Interfaces:**
- Produces: `parseCSV(texto: string) → { cabecalho: string[], linhas: Record<string,string>[] }`, com valores aparados e cabeçalho em minúsculas. `celulaParaClubes(valor: string) → string[]` divide por `/`, apara os nomes e devolve `[]` para vazio ou `-`.

- [ ] **Passo 1: Iniciar o repositório.** Rodar `git init` em `/home/user/maiores-do-brasil` e criar a branch `main`. Criar o `package.json` com `{"name":"maiores-do-brasil","private":true,"type":"module","scripts":{"test":"node --test testes/"}}`, o `.gitignore` com `node_modules/`, `*.xlsx`, `.superpowers/` e `ferramentas/__pycache__/`, e um `.nojekyll` vazio.
- [ ] **Passo 2: Escrever os testes que falham** em `testes/csv.test.js`:
  - `separador ponto e vírgula`: `parseCSV("ano;campeao\n2025;Flamengo\n")` devolve `cabecalho` `["ano","campeao"]` e `linhas` `[{ano:"2025",campeao:"Flamengo"}]`.
  - `BOM, CRLF e linhas vazias`: `"﻿ano;campeao\r\n2025;Flamengo\r\n\r\n"` dá o mesmo resultado.
  - `separador vírgula detectado`: `"ano,campeao\n2025,Flamengo"` dá o mesmo resultado.
  - `aspas com separador dentro`: `'ano;obs\n2025;"a; b"'` devolve `obs` igual a `"a; b"`.
  - `espaços aparados`: `"ano ; campeao\n 2025 ; Flamengo "` devolve as chaves e valores sem espaço.
  - `celulaParaClubes`: `"Palmeiras/Botafogo"` vira `["Palmeiras","Botafogo"]`; `" - "` e `""` viram `[]`; `"Botafogo / Vasco"` vira `["Botafogo","Vasco"]`.
- [ ] **Passo 3: Rodar `npm test`.** Esperado: FAIL (módulo inexistente).
- [ ] **Passo 4: Implementar `js/csv.js`.** O separador é o que mais aparece na primeira linha entre `;` e `,`. O parser segue as regras de aspas do RFC 4180.
- [ ] **Passo 5: Rodar `npm test`.** Esperado: todos PASS.
- [ ] **Passo 6: Commit.** `git add -A && git commit -m "chore: inicia repositório e parser de CSV"`, movendo `docs/` junto no primeiro commit.

---

### Task 2: Migração da planilha para CSV

**Files:**
- Create: `ferramentas/migrar_planilha.py`, `dados/*.csv` (gerados), `ferramentas/relatorio_migracao.md` (gerado)
- Test: `testes/migracao.test.js`

**Interfaces:**
- Consumes: `parseCSV`, `celulaParaClubes` (Tarefa 1).
- Produces: os seis CSVs, com estes cabeçalhos exatos:
  - `clubes.csv`: `nome;sigla;estaduais;torcida_milhoes;relevancia_internacional;cor_primaria;cor_secundaria;escudo`
  - `brasileirao.csv`: `ano;campeao;vice;terceiro;quarto;rebaixados_serie_b;rebaixados_serie_c;fora_da_serie_a`
  - `libertadores.csv`, `copa_do_brasil.csv`, `sul_americana.csv`: `ano;campeao;vice;semifinalistas`
  - `mundial.csv`: `ano;campeao`

Regras do script (`python3 ferramentas/migrar_planilha.py <caminho.xlsx> dados/`), lendo com `openpyxl` e `data_only=True`:
- **Abas:** Brasileirão, Libertadores, Copa do Brasil, Sul-americana e Mundial. Coluna B é o ano. No Brasileirão, C/E/G/I são campeão, vice, 3º e 4º, e K é a Série B. M ("Serie B²/C") e O ("Serie B³") vão juntas para `fora_da_serie_a`. `rebaixados_serie_c` fica vazio. Nas copas, C é o campeão, E o vice, e G e I são os semifinalistas, juntados com `/`. No Mundial, C é o campeão.
- **Normalização:** "Gremio" vira "Grêmio". `-` e vazio viram célula vazia. Nomes com `/` são mantidos.
- **`clubes.csv`:** os 13 clubes com os valores da tabela da seção 6 da spec, a coluna `escudo` vazia e sigla e cores do protótipo: Atlético-MG CAM #111111/#FFFFFF, Athletico CAP #C8102E/#111111, Botafogo BOT #111111/#FFFFFF, Corinthians COR #FFFFFF/#111111, Cruzeiro CRU #0033A0/#FFFFFF, Flamengo FLA #C8102E/#111111, Fluminense FLU #7A1E3A/#00704A, Grêmio GRE #0D80BF/#111111, Internacional INT #D7141A/#FFFFFF, Palmeiras PAL #006437/#FFFFFF, São Paulo SAO #FFFFFF/#D7141A, Santos SAN #FFFFFF/#111111, Vasco VAS #111111/#FFFFFF.
- **Relatório:** gera `ferramentas/relatorio_migracao.md` com o total de cada clube na aba Times da planilha (linha "Total/competição", coluna "Total/decada"). Os totais com a fórmula padrão do app entram na Tarefa 5, que acrescenta a coluna ao relatório.

- [ ] **Passo 1: Escrever os testes que falham** em `testes/migracao.test.js`, lendo os CSVs com `parseCSV`:
  - `brasileirão de 1961 a 2025`: 65 linhas, anos sem repetição.
  - `Cruzeiro 2019–2021`: 2019 tem `rebaixados_serie_b` contendo Cruzeiro; 2020 e 2021 têm `fora_da_serie_a` contendo Cruzeiro; 2022 não contém Cruzeiro em nenhuma coluna de rebaixamento.
  - `Fluminense como na planilha`: 1996 com Fluminense em `rebaixados_serie_b` e 1997 com Fluminense em `fora_da_serie_a`.
  - `dois rebaixados na mesma célula`: 2020 tem `rebaixados_serie_b` com Botafogo e Vasco.
  - `todos os nomes existem em clubes.csv`: todo clube citado em qualquer CSV está em `clubes.csv` (e nenhum é "Gremio").
  - `copas`: Libertadores 2025 com campeão Flamengo e vice Palmeiras; Mundial 1963 com campeão Santos; Copa do Brasil começa em 1989.
- [ ] **Passo 2: Rodar `npm test`.** Esperado: FAIL (CSVs ausentes).
- [ ] **Passo 3: Implementar o script e rodá-lo:** `python3 ferramentas/migrar_planilha.py /home/user/origem/Ranking_Maiores_brasileiros.xlsx dados/`.
- [ ] **Passo 4: Rodar `npm test`.** Esperado: PASS.
- [ ] **Passo 5: Commit** dos CSVs, do script e do relatório: `feat: migra planilha para CSVs`.

---

### Task 3: Base de dados e validação

**Files:**
- Create: `js/dados.js`, `testes/fixtures/` (CSVs mínimos)
- Test: `testes/dados.test.js`

**Interfaces:**
- Consumes: `parseCSV`, `celulaParaClubes`.
- Produces:
  - `ARQUIVOS = { clubes:"clubes.csv", br:"brasileirao.csv", lib:"libertadores.csv", cb:"copa_do_brasil.csv", sul:"sul_americana.csv", mun:"mundial.csv" }`
  - `montarBase(textos: Record<keyof ARQUIVOS,string>) → Base`
  - `validarBase(base: Base) → { erros: string[], avisos: string[] }`, com mensagens em português que citam o arquivo, o ano e o clube.
  - `carregarBase(pasta = "dados/", buscar = fetch) → Promise<{ base: Base|null, erros: string[], avisos: string[] }>`. Um arquivo ausente vira erro, nunca exceção.
  - Tipos:
    - `Base = { clubes: Map<string,Clube>, br: LinhaBR[], lib: LinhaCopa[], cb: LinhaCopa[], sul: LinhaCopa[], mun: LinhaMundial[], ultimoAno: number, primeiroAno: number }`
    - `Clube = { nome, sigla, estaduais:number, torcida:number, relevancia:number, cor1, cor2, escudo }`, em que sigla vazia vira as 3 primeiras letras do nome em maiúsculas e cores vazias viram `#5E6670`/`#FFFFFF`.
    - `LinhaBR = { ano, campeao:string[], vice, terceiro, quarto, quedaB, quedaC, fora }`
    - `LinhaCopa = { ano, campeao, vice, semifinal }`
    - `LinhaMundial = { ano, campeao }`
  - `ultimoAno` e `primeiroAno` são o maior e o menor ano entre todas as competições.

- [ ] **Passo 1: Escrever os testes que falham.** Use fixtures pequenas em `testes/fixtures/ok/` e variações em memória:
  - `monta a base`: os tipos e arrays acima; `ultimoAno` igual ao maior ano das fixtures.
  - `clube sem sigla e sem cor`: recebe os valores de reserva.
  - `erro: nome desconhecido`: "Gremio" em `brasileirao.csv` gera erro contendo `brasileirao.csv`, `Gremio` e o ano.
  - `erro: ano duplicado` na mesma competição.
  - `erro: clube em duas posições` no mesmo ano e competição.
  - `erro: fora sem queda anterior`: clube em `fora` ou `quedaC` no ano N sem estar em `quedaB`, `fora` ou `quedaC` no ano N−1.
  - `erro: coluna faltando` no cabeçalho de um arquivo.
  - `aviso: ano faltando` numa sequência de anos de uma competição.
  - `carregarBase com arquivo ausente`: com um `buscar` falso que responde 404 para `mundial.csv`, devolve `base: null` e um erro citando `mundial.csv`.
  - `base real é válida`: `montarBase` sobre os CSVs reais de `dados/` não gera erros.
- [ ] **Passo 2: Rodar `npm test`.** Esperado: FAIL.
- [ ] **Passo 3: Implementar `js/dados.js`.**
- [ ] **Passo 4: Rodar `npm test`.** Esperado: PASS.
- [ ] **Passo 5: Commit.** `feat: base de dados e validação`.

---

### Task 4: Períodos e configuração

**Files:**
- Create: `js/periodos.js`, `js/config.js`
- Test: `testes/periodos.test.js`, `testes/config.test.js`

**Interfaces:**
- Consumes: `Base`.
- Produces:
  - `periodos.js`:
    - `blocoDe(ano, ultimoAno) → number`, onde 0 é o bloco mais recente.
    - `rotuloBloco(i, ultimoAno) → "2016–2025"`, com travessão.
    - `numeroDeBlocos(primeiroAno, ultimoAno) → number`.
    - `decadaDe(ano) → number`: 2021 vira 2021 e 2030 vira 2021.
    - `rotuloDecada(d) → "2021–2030"`.
    - `listarDecadas(primeiroAno, ultimoAno) → number[]`, da mais recente para a mais antiga.
  - `config.js`:
    - `VERSAO_CONFIG = 1`.
    - `configPadrao(base) → Config`.
    - `mesclarConfig(parcial: object|null, base) → Config`: recebe uma configuração parcial ou antiga e completa com o padrão. Tipos errados ou números não finitos caem no padrão. O array de pesos é completado com 1 até `numeroDeBlocos`. Clubes sem relevância recebem a do `clubes.csv`.
    - `codificarConfig(cfg, base) → string`: base64url de `JSON.stringify({v:1, d:<só os campos diferentes do padrão>})`.
    - `decodificarConfig(texto, base) → { cfg: Config, ok: boolean }`. Lixo, texto cortado ou JSON inválido devolvem `ok:false` com a configuração padrão.
  - O formato de `Config` é este (os nomes de campo são um contrato):

```js
{
  versao: 1,
  pontos: { br:{campeao:12,vice:6,terceiro:4,quarto:4,queda_b:-12,queda_c:-24},
            lib:{campeao:15,vice:10,semifinal:5}, cb:{campeao:6,vice:3,semifinal:2},
            sul:{campeao:6,vice:3,semifinal:2}, mun:{campeao:20} },
  competicoes: { br:true, lib:true, cb:true, sul:true, mun:true },
  pesoHistorico: { ligado:true, alcance:"titulos_quedas" /* | "tudo" */, pesos:[3,3,2,2,1,1,1] },
  sequencia: { ligado:true, alcance:"titulos_quedas" /* | "titulos" */, titulos:[2,3,4], quedas:[2,3,4] },
  estaduais: { ligado:true, pontosPorTitulo:1 },
  torcida: { ligado:true, relevancia:{ /* nome → valor do clubes.csv */ } }
}
```

- [ ] **Passo 1: Escrever os testes que falham:**
  - `blocos com base até 2025`: `blocoDe(2025,2025)=0`, `blocoDe(2016,2025)=0`, `blocoDe(2015,2025)=1`, `blocoDe(1961,2025)=6`, `rotuloBloco(0,2025)="2016–2025"`, `numeroDeBlocos(1961,2025)=7`.
  - `temporada nova anda os blocos`: `rotuloBloco(0,2026)="2017–2026"` e `blocoDe(2016,2026)=1`.
  - `décadas reais`: `decadaDe(2021)=2021`, `decadaDe(2030)=2021`, `decadaDe(1961)=1961`, `decadaDe(1970)=1961`; `listarDecadas(1961,2025)` começa em 2021 e termina em 1961.
  - `padrão igual à spec`: `configPadrao(base)` igual ao objeto acima, com `torcida.relevancia.Flamengo === 3` e `Vasco === 1`.
  - `mescla parcial`: `mesclarConfig({pontos:{br:{campeao:20}}}, base)` mantém o resto padrão.
  - `mescla rejeita lixo`: `{pontos:{br:{campeao:"abc"}}, pesoHistorico:{pesos:[5]}}` resulta em campeao 12 e pesos `[5,1,1,1,1,1,1]`.
  - `ida e volta do link`: alterar três campos, codificar, decodificar e obter `ok:true` e a mesma configuração (`deepStrictEqual`).
  - `link padrão é curto`: `codificarConfig(configPadrao(base), base).length < 30`.
  - `link quebrado`: `decodificarConfig("xx$%", base)` e um link válido cortado pela metade devolvem `ok:false` e a configuração padrão.
  - `versão desconhecida`: `{v:99,...}` devolve `ok:false`.
- [ ] **Passo 2: Rodar `npm test`.** Esperado: FAIL.
- [ ] **Passo 3: Implementar os dois módulos.** Para o base64url de UTF-8 use `TextEncoder`/`TextDecoder` com `btoa`/`atob`, que funcionam no navegador e no Node 18+.
- [ ] **Passo 4: Rodar `npm test`.** Esperado: PASS.
- [ ] **Passo 5: Commit.** `feat: períodos e configuração`.

---

### Task 5: Motor de cálculo

**Files:**
- Create: `js/calculo.js`
- Modify: `ferramentas/relatorio_migracao.md` (acrescentar a coluna "App, fórmula padrão")
- Test: `testes/calculo.test.js`

**Interfaces:**
- Consumes: `Base`, `Config`, `periodos.js`.
- Produces:
  - `gerarEventos(base, cfg) → Evento[]`, com `Evento = { clube, comp:"br"|"lib"|"cb"|"sul"|"mun", ano, tipo:"campeao"|"vice"|"terceiro"|"quarto"|"semifinal"|"queda_b"|"queda_c"|"fora", base:number, peso:number, mult:number, passo:number, pontos:number }`.
  - `calcularRanking(base, cfg, visao) → LinhaRanking[]`.
    - `Visao = { competicao:"todas"|"br"|"lib"|"cb"|"sul"|"mun"|"est"|"tor", modo:"tudo"|"blocos"|"decadas", periodo:number }`. O `periodo` é o índice do bloco ou o ano inicial da década.
    - `LinhaRanking = { clube, posicao, total, porComp:{br,lib,cb,sul,mun,est,tor}, contagem:{titulos,vices,outras}, eventos:Evento[] }`.

Regras, todas da seção 5 da spec. As que exigem algoritmo:
- **Fórmula:** `pontos = base × peso × mult`. O `peso` vem de `cfg.pesoHistorico.pesos[blocoDe(ano)]` quando ele está ligado e o evento está no alcance. Com alcance `titulos_quedas`, entram no peso campeao, queda_b, queda_c e fora. Com `tudo`, entram todos os tipos. Fora do alcance, o peso é 1.
- **Sequência de títulos:** o `passo` é o tamanho da sequência de títulos do clube na mesma competição em anos civis consecutivos, contando até o ano atual. A sequência quebra se o ano anterior não tiver linha na competição. O `mult` vem de `passo` 1 → 1, 2 → `titulos[0]`, 3 → `titulos[1]` e 4 ou mais → `titulos[2]`. Isso só vale com a sequência ligada. Desligada, o mult é 1.
- **Quedas:**
  - Uma linha `quedaB` gera um evento `queda_b` com passo 1 e mult 1.
  - Uma linha `fora` no ano N gera um evento `fora` com base `queda_b`, passo 1 mais o passo do clube em N−1 e mult `quedas[min(passo,4)−2]`. Ele só existe se a sequência estiver ligada com alcance `titulos_quedas`. Fora isso, não gera evento.
  - Uma linha `quedaC` gera um evento `queda_c` com base `queda_c`. O passo é calculado como no `fora`. O mult segue a mesma regra quando a sequência está ligada com alcance `titulos_quedas`, e é 1 nos outros casos. O evento existe sempre.
- **Competição desligada:** não gera eventos.
- **Clubes fora de `clubes.csv`:** são ignorados.
- **Ranking:** filtra os eventos pela visão.
  - Os extras `est` (estaduais × pontos por título) e `tor` (torcida × relevância) só entram com `modo:"tudo"`, quando estão ligados e quando `competicao` é `"todas"` ou o próprio extra.
  - Todo clube de `clubes.csv` aparece, inclusive com 0 pontos.
  - A ordenação é por total decrescente e, no empate, por nome com `localeCompare("pt-BR")`.
  - Empates dividem a posição (1, 1, 3).
  - `contagem`: titulos conta campeao; vices conta vice; outras conta terceiro, quarto e semifinal.

- [ ] **Passo 1: Escrever os testes que falham**, contra a base real:
  - `totais padrão (golden)`: com `configPadrao` e `{competicao:"todas",modo:"tudo",periodo:0}`, os totais devem ser exatamente São Paulo 812, Flamengo 780, Palmeiras 695, Corinthians 605, Santos 504, Internacional 365, Grêmio 342, Atlético-MG 310, Cruzeiro 251, Fluminense 195, Botafogo 109, Vasco 17, Athletico −19. São os valores do protótipo aprovado. Se divergirem, investigue a migração antes de mexer no motor.
  - `tri do São Paulo`: os eventos de campeão do Brasileirão do São Paulo têm 2006 com pontos 36, 2007 com 72 e passo 2, e 2008 com 108 e passo 3.
  - `Cruzeiro na Série B`: eventos 2019 `queda_b` −36, 2020 `fora` −72 com passo 2 e 2021 `fora` −108 com passo 3. Nenhum evento em 2022.
  - `sequência desligada`: o São Paulo 2008 vale 36 e o Cruzeiro não tem eventos `fora`.
  - `sequência só títulos`: o São Paulo 2008 vale 108 e o Cruzeiro não tem eventos `fora`.
  - `peso desligado`: a Libertadores 2025 do Flamengo vale 15.
  - `peso em tudo`: o vice do Palmeiras na Libertadores 2025 vale 10 × 3 = 30. Com alcance `titulos_quedas`, vale 10.
  - `competição desligada`: com `competicoes.mun=false`, a coluna `porComp.mun` é 0 para todos.
  - `extras fora do período`: com `modo:"blocos"` e `periodo:0`, `porComp.est` e `porComp.tor` são 0. Com `modo:"tudo"` e `competicao:"est"`, o total do Atlético-MG é 50.
  - `década real`: com `modo:"decadas"` e `periodo:2021`, só entram eventos de 2021 a 2030.
  - `empate divide posição`: numa base de fixture com dois clubes de mesmo total, ambos ficam com posição 1 e o próximo com 3.
  - `clube novo sem resultados`: numa fixture com um 14º clube só em `clubes.csv`, ele aparece com total 0 e torcida × relevância quando a torcida está ligada.
  - `queda para a Série C`: na fixture, um clube com `quedaB` em N e `quedaC` em N+1 gera `queda_c` com passo 2 e pontos `queda_c × peso × quedas[0]`.
  - `nunca NaN`: em todas as visões possíveis com a configuração padrão, nenhum total é `NaN`.
- [ ] **Passo 2: Rodar `npm test`.** Esperado: FAIL.
- [ ] **Passo 3: Implementar `js/calculo.js`.**
- [ ] **Passo 4: Rodar `npm test`.** Esperado: PASS.
- [ ] **Passo 5: Acrescentar ao relatório de migração** a coluna com os totais do app, mais um parágrafo com as razões das diferenças: blocos de 10 anos comuns a todas as competições, multiplicadores manuais da planilha (×3, ×4, ×5) trocados pelos configurados e 4º lugar com valor único. Cópia das razões na seção 6 da spec.
- [ ] **Passo 6: Commit.** `feat: motor de cálculo`.

---

### Task 6: Página principal com cartões, filtros e tabela

**Files:**
- Create: `index.html`, `css/estilo.css`, `css/fontes.css`, `fontes/*`, `js/escudos.js`, `js/app.js`, `js/ui/cartoes.js`, `js/ui/filtros.js`, `js/ui/tabela.js`
- Test: `testes/escudos.test.js`, `testes/tela/principal.mjs`

**Interfaces:**
- Consumes: `carregarBase`, `configPadrao`, `calcularRanking` e os módulos de períodos.
- Produces:
  - `htmlEscudo(clube: Clube, tamanho=30) → string`. Usa `<img src="img/escudos/{escudo}" alt="">` se `escudo` estiver preenchido. Senão, gera o SVG provisório do protótipo, um escudo nas cores `cor1`/`cor2` com a `sigla`, e o texto fica escuro quando `cor1` for `#FFFFFF`.
  - `htmlSelo(comp: string) → string`, com o selo colorido do protótipo: BR #1F7A3E, LIB #B08A1E, CB #1D4E9E, SUL #2A7FA8, MUN #7A1E2C, EST #5E6670 e TOR #8A4FB0. Usa a imagem em `img/competicoes/{comp}.svg` só se ela estiver listada em `LOGOS_DISPONIVEIS` (array exportado, vazio por enquanto).
  - Estado em `app.js`: `estado = { base, cfg, nomeCfg, visao, abertoClube }` e `renderizar()`, que chama `renderCartoes(el, linhas, linhasPadrao, base)`, `renderFiltros(el, estado, aoMudar)` e `renderTabela(el, linhas, linhasPadrao, estado, aoAbrir)`.

O visual segue o protótipo aprovado:
- Título "Os maiores **do Brasil**".
- Quatro cartões. Os três primeiros são o pódio, com faixa em ouro, prata e bronze. O quarto mostra "Quem mais subiu com a sua fórmula", ou a distância do 1º para o 2º quando ninguém subiu em relação ao ranking padrão.
- Filtros em pílulas para competição e período, com um seletor de bloco ou de década.
- Aviso "Estaduais e torcida não têm ano, então ficam fora dos rankings por período." nas visões por período.
- Tabela com escudo, seta ▲/▼/= da variação em relação ao padrão, colunas por competição com o selo no cabeçalho e o total.
- Linhas do top 4 com fundo suave.
- No celular, as colunas CB, SUL, MUN, EST e TOR somem.

Fontes: Barlow (400, 500, 600 e 700) e Barlow Condensed (600, 700 e 800), subconjunto latin, em `.woff2`. Os arquivos saem dos pacotes `@fontsource/barlow` e `@fontsource/barlow-condensed` (`npm pack` numa pasta temporária, copiando só os `.woff2` e a licença). O pacote não vira dependência.

Base com erro: a página mostra "A base de dados tem problemas e o ranking não pôde ser calculado. Avise o responsável pelo site." em vez da tabela.

- [ ] **Passo 1: Escrever os testes que falham:**
  - `testes/escudos.test.js`: clube com `escudo:"fla.svg"` gera um `<img` com `img/escudos/fla.svg`; clube sem escudo gera um `<svg` contendo a sigla e `cor1`; `htmlSelo("lib")` contém `LIB` e `#B08A1E`.
  - `testes/tela/principal.mjs`: sobe `python3 -m http.server 8765` na raiz e abre `index.html` no Chromium em 1280×900 e em 390×844. Verifica que não há erro de console, que existem 13 linhas, que a primeira é São Paulo com total 812 e a segunda Flamengo, que clicar em "Libertadores" põe Palmeiras em primeiro, que "Blocos de 10 anos" mostra o aviso de período, e que o `document.documentElement.scrollWidth` no celular é no máximo 390. Por fim, simula um `dados/mundial.csv` ausente, interceptando a rota com 404, e confere que aparece a mensagem de base com problema.
- [ ] **Passo 2: Rodar `npm test` e `node testes/tela/principal.mjs`.** Esperado: FAIL.
- [ ] **Passo 3: Obter as fontes e implementar a página e os módulos.**
- [ ] **Passo 4: Rodar os dois comandos de novo.** Esperado: PASS. Tirar uma captura (deviceScaleFactor 1) e comparar com o protótipo.
- [ ] **Passo 5: Commit.** `feat: página principal com ranking`.

---

### Task 7: Painel "Sua fórmula" e detalhamento por clube

**Files:**
- Create: `js/ui/formula.js`
- Modify: `js/ui/tabela.js` (detalhamento), `js/app.js`, `css/estilo.css`
- Test: `testes/tela/formula.mjs`

**Interfaces:**
- Consumes: `Config`, `mesclarConfig`, `rotuloBloco`, `numeroDeBlocos`, `Evento`.
- Produces: `renderFormula(el, estado, aoMudar(cfg))`.
  - O painel tem as seções recolhíveis "Pontos por competição", "Peso histórico", "Bônus por sequência", "Estaduais" e "Torcida e relevância internacional", mais o botão "Restaurar padrão", como no protótipo.
  - Controles que só aparecem com a regra ligada: o alcance como botões segmentados (peso: "Só títulos e quedas"/"Todas as colocações"; sequência: "Só títulos"/"Títulos e rebaixamentos"), os pesos por bloco rotulados com `rotuloBloco` e os multiplicadores ("Bicampeão ×", "Tricampeão ×", "Tetra ou mais ×", "2º ano sem subir ×", "3º ano ×", "4º ano ou mais ×").
  - Cada competição tem o interruptor "Contar {nome}".
  - Entrada vazia ou não numérica não altera a configuração. O campo volta ao último valor válido quando perde o foco.
  - As seções abertas continuam abertas a cada nova renderização.
  - No desktop o painel é lateral e fixo. Abaixo de 980px fica abaixo da tabela, com um botão "Ajustar fórmula" no topo que leva até ele.

Detalhamento: clicar ou apertar Enter numa linha abre os eventos dela.
- Ordem do ano mais recente para o mais antigo.
- Fluxo vertical em colunas, com CSS `columns: 3 250px` e `break-inside: avoid` em cada item, preenchendo a coluna da esquerda e depois as seguintes.
- Estaduais e torcida aparecem primeiro.
- Cada item mostra o selo, o ano, a colocação ("Campeão", "Vice", "3º lugar", "4º lugar", "Semifinal", "Rebaixado", "Caiu para a Série C" ou "Seguiu na Série B") e a conta, por exemplo `12 × peso 3 × tri ×3 = 108`. Fatores iguais a 1 são omitidos.

- [ ] **Passo 1: Escrever a verificação que falha**, `testes/tela/formula.mjs`:
  - Mudar o campeão do Brasileirão para 50 muda o total do São Paulo.
  - Desligar "Usar peso histórico" esconde os pesos por bloco.
  - Apagar um campo deixa o total sem `NaN` e, ao sair do campo, o valor anterior volta.
  - Um valor negativo em "Campeão" da Libertadores é aceito.
  - Abrir o São Paulo mostra como primeiro evento de ano o mais recente, e o primeiro item da segunda coluna tem um ano menor que o último item da primeira. Comparar pelas posições `getBoundingClientRect`.
  - "Restaurar padrão" volta o total para 812.
- [ ] **Passo 2: Rodar `node testes/tela/formula.mjs`.** Esperado: FAIL.
- [ ] **Passo 3: Implementar.**
- [ ] **Passo 4: Rodar `node testes/tela/formula.mjs` e `node testes/tela/principal.mjs`.** Esperado: PASS.
- [ ] **Passo 5: Commit.** `feat: painel da fórmula e detalhamento`.

---

### Task 8: Salvar e compartilhar

**Files:**
- Create: `js/armazenamento.js`
- Modify: `js/app.js`, `index.html`
- Test: `testes/armazenamento.test.js`, `testes/tela/compartilhar.mjs`

**Interfaces:**
- Consumes: `codificarConfig`, `decodificarConfig`, `mesclarConfig`.
- Produces:
  - `ler(chave)` e `gravar(chave, valor) → boolean`, sempre em try/catch, com JSON. Chaves `mdb-atual` (`{nome, cfg}`) e `mdb-salvas` (`{[nome]: cfg}`).

Comportamento:
- **Ao abrir:**
  - Se a URL tiver `#f=…`, o link prevalece. Com `ok:true`, mostra a faixa "Você está vendo a fórmula de um amigo" com o botão "Usar como minha", que salva com o nome "Fórmula compartilhada". Com `ok:false`, usa o padrão e mostra o aviso "Este link de fórmula está incompleto. Mostrando a fórmula padrão."
  - Sem link, carrega `mdb-atual`, mesclado.
- **Seletor "Minhas fórmulas…":** tem "Padrão do autor" e as salvas.
- **"Salvar fórmula":** abre um campo de nome dentro da própria página (sem `prompt()`), sugerindo "Minha fórmula N". Depois mostra o aviso "Salva neste navegador. Guarde o link de compartilhar como backup." Se a gravação falhar: "Este navegador não permite salvar. Use o link de compartilhar como backup."
- **"Compartilhar":** monta `location.origin + location.pathname + "#f=" + codificarConfig(...)`, copia para a área de transferência dentro do clique e mostra "Link copiado". Se a cópia falhar, mostra o link num campo selecionável.
- **Ao mudar a configuração:** a URL não muda, porque o link só é gerado ao compartilhar. O estado atual é gravado em `mdb-atual`.

- [ ] **Passo 1: Escrever os testes que falham:**
  - `testes/armazenamento.test.js`: com um `globalThis.localStorage` falso que lança erro em tudo, `gravar` devolve `false` e `ler` devolve `null`, sem exceção.
  - `testes/tela/compartilhar.mjs`:
    - Alterar o campeão do Brasileirão para 50, clicar em "Compartilhar" e ler o link do campo ou da área de transferência (com permissões `clipboard-read` e `clipboard-write` concedidas). Abrir o link numa página nova, sem armazenamento, e conferir o mesmo total do São Paulo e a faixa de fórmula de amigo.
    - Abrir `index.html#f=abc` e conferir o aviso de link incompleto e o total 812.
    - Salvar uma fórmula, recarregar a página e conferir que ela aparece no seletor.
    - Num contexto com `localStorage` bloqueado (`addInitScript` que faz o getter lançar erro), a página carrega e mostra o ranking.
- [ ] **Passo 2: Rodar os testes.** Esperado: FAIL.
- [ ] **Passo 3: Implementar.**
- [ ] **Passo 4: Rodar `npm test` e todas as verificações em `testes/tela/`.** Esperado: PASS.
- [ ] **Passo 5: Commit.** `feat: salvar e compartilhar fórmulas`.

---

### Task 9: Página de conferência

**Files:**
- Create: `conferencia.html`, `js/ui/conferencia.js`
- Test: `testes/tela/conferencia.mjs`

**Interfaces:**
- Consumes: `carregarBase`, `validarBase`, `configPadrao`, `calcularRanking`, `htmlEscudo`.
- Produces: a página `conferencia.html`, não linkada no `index.html`, com:
  - o título "Conferência da base";
  - a data da última temporada (`ultimoAno`);
  - a lista de **Erros** em vermelho, ou "Nenhum erro encontrado" em verde;
  - a lista de **Avisos**;
  - a contagem de linhas por arquivo;
  - o ranking com a fórmula padrão (posição, escudo, clube, total).
  - Usa o mesmo CSS.

- [ ] **Passo 1: Escrever a verificação que falha.** Com os dados reais, mostra "Nenhum erro encontrado" e São Paulo 812. Interceptando `dados/brasileirao.csv` com uma linha extra de 2025 duplicada, contendo "Gremio", mostra os erros "ano duplicado" e "Gremio".
- [ ] **Passo 2: Rodar `node testes/tela/conferencia.mjs`.** Esperado: FAIL.
- [ ] **Passo 3: Implementar.**
- [ ] **Passo 4: Rodar a verificação.** Esperado: PASS.
- [ ] **Passo 5: Commit.** `feat: página de conferência`.

---

### Task 10: Escudos, logos, documentação e publicação

**Files:**
- Create: `img/escudos/*`, `img/competicoes/*` (se obtidos), `README.md`, `COMO_ATUALIZAR.md`
- Modify: `dados/clubes.csv` (coluna `escudo`), `js/escudos.js` (`LOGOS_DISPONIVEIS`)

- [ ] **Passo 1: Tentar obter os arquivos**, em SVG ou WebP de até cerca de 20 KB cada, com o nome igual à sigla em minúsculas (`sao.svg`, `lib.svg`). Fontes possíveis são o Wikimedia Commons e as páginas oficiais. Se a rede do ambiente bloquear, **pare e peça ao autor** os arquivos ou a liberação do host. Nesse caso, os escudos provisórios continuam e a tarefa segue sem os arquivos.
- [ ] **Passo 2: Ligar os arquivos obtidos.** Preencher a coluna `escudo` de `clubes.csv` e a lista `LOGOS_DISPONIVEIS`. Rodar `npm test` e as verificações de tela. Esperado: PASS, já que a reserva continua testada pela fixture.
- [ ] **Passo 3: Escrever o `COMO_ATUALIZAR.md`** em linguagem simples, sem jargão, com:
  - o roteiro anual da seção 9.4 da spec (abrir o CSV no Excel, salvar como "CSV UTF-8 (delimitado por vírgulas)" e conferir que o separador ficou `;`, ou "CSV (separado por ponto e vírgula)" conforme a versão do Excel, enviar pelo GitHub em Add file → Upload files → Commit changes, esperar cerca de 1 minuto e abrir `conferencia.html`);
  - um exemplo de linha de cada CSV;
  - o significado das colunas `rebaixados_serie_b`, `rebaixados_serie_c` e `fora_da_serie_a`, com o exemplo do Cruzeiro 2019–2022;
  - como adicionar um clube novo (linha no `clubes.csv` e escudo em `img/escudos/`);
  - o que fazer se a conferência mostrar erro.
- [ ] **Passo 4: Escrever o `README.md`** com o que é o site, como rodar localmente (`python3 -m http.server` e abrir `http://localhost:8000`), como rodar os testes (`npm test` e `node testes/tela/<arquivo>.mjs`), o crédito dos escudos e a licença das fontes (SIL OFL).
- [ ] **Passo 5: Publicação.** Este ambiente não tem acesso para criar o repositório no GitHub do autor. Entregue ao autor os passos: criar o repositório `maiores-do-brasil`, fazer o push e ligar o GitHub Pages em Settings → Pages → branch `main` / root. Se o autor conectar o repositório à sessão, faça o push e confira o site publicado.
- [ ] **Passo 6: Commit.** `docs: guia de atualização, README e escudos`.
