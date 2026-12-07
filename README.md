# Maiores do Brasil

Site estático que monta o ranking dos maiores clubes de futebol do Brasil a partir de títulos e posições no Brasileirão, Copa do Brasil, Libertadores, Sul-Americana e Mundial, além de estaduais e torcida. O leitor pode ajustar os pesos da fórmula, filtrar por período e compartilhar o resultado por link ou como imagens (story ou post, geradas no próprio navegador): o ranking e a "Minha fórmula", que explica a conta em palavras simples, com um exemplo tirado do próprio ranking e os parâmetros, destacando o que foi alterado. A aba **Linha do tempo** mostra a posição de cada clube ano a ano num período à escolha (pontos acumulados desde 1959, o ano da 1ª Taça Brasil, ou só dentro do período, com ou sem estaduais e torcida): faixa de líderes por época, tabela de posições colorida, gráfico de linhas com até 5 clubes destacados, régua de anos e corrida de barras animada; atalhos "Toda a história", "Este século", "Últimos 10 anos" e "Esta década"; e, ao clicar num clube num ano, o **Detalhe do ano**, que explica a variação de pontos (conquistas do ano com o peso da época e o reajuste do peso da época dos resultados antigos). Quem escolhe o **time do coração** (fica salvo no navegador) ganha a aba **Meu time**: posição de hoje e quanto falta para subir, a **evolução da pontuação** (o total ano a ano em pontos na época, com barras do que mudou em cada ano — conquistas, reajuste do peso da época e rebaixamentos —, títulos marcados, período, comparação com outro clube e o Detalhe do ano ao clicar), recordes com mini-gráfico da posição ao longo dos anos, momentos decisivos e difíceis, galeria de títulos, de onde vêm os pontos, era de ouro (os 10 anos com mais pontos, contando todos os anos com o mesmo peso), rivais (direto e do mesmo estado) e a posição do clube em 7 variações da fórmula.

Sem dependências, sem etapa de build: HTML, CSS e JavaScript puros, com dados em CSV.

## Rodar localmente

```
python3 -m http.server
```

Depois abra http://localhost:8000. (O site carrega os CSVs com `fetch`, então não funciona abrindo o `index.html` direto do disco.)

A página `http://localhost:8000/conferencia.html` valida os arquivos de `dados/`. A página `sobre.html` explica os dados e o método (clubes, o que conta em cada competição, a torcida do Datafolha de julho de 2026 e o contato do autor).

## Testes

Precisa de Node.js recente, sem instalar pacotes.

```
npm test
```

Testes de tela (usam Chromium via Playwright, que precisa estar instalado; cada um sobe o próprio servidor):

```
node testes/tela/principal.mjs
node testes/tela/formula.mjs
node testes/tela/compartilhar.mjs
node testes/tela/conferencia.mjs
node testes/tela/imagem.mjs
node testes/tela/linha.mjs
node testes/tela/meutime.mjs
node testes/tela/lancamento.mjs
node testes/tela/sobre.mjs
node testes/tela/navegacao.mjs
```

Os testes (de unidade e de tela) usam a base congelada até 2025, em `testes/fixtures/base-2025/`, para que os números esperados não mudem a cada temporada. Só `testes/migracao.test.js` confere os dados de `dados/`, inclusive cada temporada nova.

## Estrutura

- `index.html`, `sobre.html` (dados e método), `conferencia.html` (só para o autor) e `404.html`.
- `favicon.svg`, `favicon.ico`, `manifest.webmanifest`, `img/compartilhar-og.png` (prévia do link) e `img/icone-*.png`: refeitos com `node ferramentas/gerar_imagens.mjs`.
- `js/`: lógica (`csv.js`, `dados.js`, `calculo.js`, `periodos.js`, `config.js`, `link.js` (aba e link no endereço), `armazenamento.js`, `escudos.js`, `app.js`), `js/meuTime/` (análise do time do coração), `js/ui/` (componentes de tela) e `js/imagem/` (imagens de compartilhar, desenhadas em canvas: ranking e "Minha fórmula").
- `css/`: estilos.
- `dados/`: os CSVs editados pelo autor a cada ano.
- `img/escudos/`, `img/competicoes/`: imagens opcionais (veja `COMO_ATUALIZAR.md`). As subpastas `p/` têm as versões leves (WebP) mostradas pequenas na página, feitas com `node ferramentas/gerar_miniaturas.mjs`; as imagens de compartilhar usam os originais.
- `fontes/`: fontes Barlow e Barlow Condensed.
- `testes/`: testes automatizados e fixtures.
- `ferramentas/`: script da migração inicial da planilha e o gerador das imagens fixas.
- `docs/`: especificação e plano.

## Carga e endereço

- A primeira tela baixa só os módulos listados em `<link rel="modulepreload">` no `index.html` (e os 6 CSV, com `preload`); Linha do tempo, Meu time, imagens de compartilhar e o exemplo do "Como funciona" chegam por `import()` na primeira vez que são usados. Ao importar um módulo novo na primeira tela, acrescente-o à lista: `testes/tela/navegacao.mjs` confere que as duas batem.
- Endereço: `#linha-do-tempo` e `#meu-time` abrem a aba (cada troca de aba entra no histórico; o Ranking fica sem hash). O link de compartilhar é `#f=<fórmula>` e, desde a versão 2 do link, `&v=2&visao=<competição.modo[.período]>&aba=<aba>` quando não são os padrões; links só com `#f=` continuam abrindo na visão completa.

## Atualizar os dados

Veja [COMO_ATUALIZAR.md](COMO_ATUALIZAR.md), escrito para quem não programa.

## Créditos e licenças

- Escudos e logos pertencem aos respectivos clubes e entidades.
- As fontes Barlow e Barlow Condensed são distribuídas sob a licença SIL Open Font License; o texto está em `fontes/OFL.txt`.

## Publicar

O site é estático e pode ser servido pelo GitHub Pages.

1. No GitHub, crie um repositório chamado `maiores-do-brasil` (sem README inicial).
2. No computador, dentro da pasta do projeto:
   ```
   git remote add origin https://github.com/<usuário>/maiores-do-brasil.git
   git push -u origin main
   ```
   (Se o trabalho estiver na branch `feat/site`, faça o merge em `main` antes, ou envie `feat/site:main`.)
3. No repositório, vá em **Settings → Pages → Build and deployment → Source: Deploy from a branch**, escolha a branch `main` e a pasta `/ (root)` e clique em **Save**.
4. Em cerca de 1 minuto o site estará em `https://<usuário>.github.io/maiores-do-brasil/` e a conferência em `.../conferencia.html`.
