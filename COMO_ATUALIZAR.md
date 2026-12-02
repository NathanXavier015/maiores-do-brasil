# Como atualizar o site a cada ano

Este guia é para quem cuida dos dados do site. Não precisa saber programar nem usar linha de comando: só Excel (ou outro programa de planilha) e um navegador.

Os dados ficam na pasta `dados/`, em seis arquivos:

| Arquivo | O que guarda |
|---|---|
| `brasileirao.csv` | campeão, vice, 3º e 4º do Brasileirão, e quem caiu de divisão |
| `copa_do_brasil.csv` | campeão, vice e semifinalistas da Copa do Brasil |
| `libertadores.csv` | campeão, vice e semifinalistas da Libertadores |
| `sul_americana.csv` | campeão, vice e semifinalistas da Sul-Americana |
| `mundial.csv` | campeão do Mundial de Clubes |
| `estaduais.csv` | campeões estaduais de cada ano, desde o primeiro estadual (só os clubes acompanhados) |
| `clubes.csv` | lista de clubes, com sigla, cores e torcida |

Regra de ouro: **os nomes dos clubes têm de ser escritos exatamente como estão em `clubes.csv`** (mesmas letras, mesmos acentos). Quando houver mais de um clube na mesma célula, separe com uma barra, assim: `Botafogo/Vasco`. Célula vazia, ou só com `-`, quer dizer ninguém.

**E um clube que não está em `clubes.csv`?** Por exemplo o Fortaleza. Pode escrever o nome normalmente, inclusive numa célula com dois clubes (`Fortaleza/Flamengo`). O site simplesmente ignora esse clube no ranking, e a página de conferência mostra um **aviso** (não um erro). Mas atenção: um clube que **está** em `clubes.csv` escrito de outro jeito (por exemplo `Gremio` em vez de `Grêmio`, ou `são paulo` em minúsculas) é **erro**, e o site só volta a funcionar depois da correção.

---

## Roteiro do fim de cada temporada

### 1. Baixar o arquivo atual
1. Abra o endereço do projeto no GitHub e entre na pasta `dados`.
2. Clique no arquivo que vai mudar (por exemplo `brasileirao.csv`).
3. Clique no botão de baixar (ícone de seta para baixo, "Download raw file").

### 2. Abrir no Excel e acrescentar o novo ano
1. Abra o arquivo baixado no Excel. Se as colunas aparecerem todas juntas em uma só, use a aba **Dados → Texto para Colunas → Delimitado → Ponto e vírgula**.
   - Se os acentos aparecerem estranhos (`SÃ£o Paulo`, `GrÃªmio` ou `�`), feche **sem salvar**. Abra uma planilha em branco e use **Dados → De Texto/CSV**, escolha o arquivo e, em "Origem do arquivo", selecione **65001: Unicode (UTF-8)**.
2. Acrescente **uma linha nova no final** com o ano que terminou e os clubes (veja os exemplos mais abaixo).
3. Não mude o cabeçalho (a primeira linha) e não apague colunas, mesmo as vazias.

### 3. Salvar de volta como CSV, mantendo o `;`
1. No Excel, vá em **Arquivo → Salvar como**.
2. Em "Tipo", escolha **CSV UTF-8 (delimitado por vírgulas)**. É o único tipo que guarda os acentos (ã, ê, ç) do jeito certo.
   - **Não use** os outros tipos de CSV ("CSV (separado por vírgulas)", "CSV (separado por ponto e vírgula)", "CSV (MS-DOS)", "CSV (Macintosh)"): eles gravam os acentos em outro formato.
3. Mantenha o mesmo nome do arquivo (por exemplo `brasileirao.csv`).
4. Se o Excel avisar que "alguns recursos podem ser perdidos", clique em **Sim** (ou "Manter formato").

### 4. Conferir se o separador ficou `;`
O nome do tipo diz "delimitado por vírgulas", mas o site precisa de `;`. No Excel em português o arquivo costuma sair com `;` mesmo assim, só que isso depende da configuração do computador. Por isso esta conferência continua necessária:
1. Clique com o botão direito no arquivo salvo → **Abrir com → Bloco de Notas**.
2. Olhe a primeira linha. Ela deve ficar assim, com ponto e vírgula entre as palavras:
   `ano;campeao;vice;terceiro;quarto;rebaixados_serie_b;rebaixados_serie_c;fora_da_serie_a`
3. Se aparecerem vírgulas (`ano,campeao,vice,...`) no lugar dos `;`, o arquivo está errado. No Bloco de Notas use **Editar → Substituir**, troque `,` por `;` e salve (se o Bloco de Notas perguntar a codificação, mantenha **UTF-8**).

### 5. Enviar para o GitHub
1. No endereço do projeto no GitHub, entre na pasta `dados`.
2. Clique em **Add file → Upload files**.
3. Arraste o arquivo salvo para a janela (ou use "choose your files"). Ele substitui o antigo, pois tem o mesmo nome.
4. Role a página até o fim e clique em **Commit changes**.

### 6. Esperar e conferir
1. Espere cerca de **1 minuto** para o site se atualizar.
2. Abra a página de conferência. O endereço é o do site com `conferencia.html` no fim. Se a conta no GitHub se chama `seunome`, fica assim: `https://seunome.github.io/maiores-do-brasil/conferencia.html` (troque `seunome` pelo nome da conta).
3. Se aparecer tudo em ordem, abra a página principal e veja o ranking. Se o navegador mostrar a versão antiga, aperte **Ctrl+F5**.
4. Se aparecer erro, veja a seção "Se a conferência mostrar erro", no fim deste guia.

---

## Exemplo de uma linha de cada arquivo

**brasileirao.csv** (cabeçalho e uma linha de 2020):
```
ano;campeao;vice;terceiro;quarto;rebaixados_serie_b;rebaixados_serie_c;fora_da_serie_a
2020;Flamengo;Internacional;Atlético-MG;São Paulo;Botafogo/Vasco;;Cruzeiro
```

**copa_do_brasil.csv**:
```
ano;campeao;vice;semifinalistas
1989;Grêmio;;Flamengo
```

**libertadores.csv**:
```
ano;campeao;vice;semifinalistas
1962;Santos;;
```

**sul_americana.csv**:
```
ano;campeao;vice;semifinalistas
1993;Botafogo;;Atlético-MG
```

**mundial.csv**:
```
ano;campeao
1962;Santos
```

**estaduais.csv** (uma linha por ano, com os campeões estaduais acompanhados daquele ano, de qualquer estado):
```
ano;campeoes
2025;Atlético-MG/Corinthians/Flamengo/Internacional
```
Um clube com dois títulos no mesmo ano (o Flamengo, com dois Cariocas em 1979) entra numa segunda linha com o mesmo ano. Ano sem nenhum clube acompanhado campeão: deixe a coluna `campeoes` vazia. Títulos depois do último ano do Brasileirão ainda não contam.

**clubes.csv**:
```
nome;sigla;torcida_milhoes;cor_primaria;cor_secundaria;escudo;estado
Cruzeiro;CRU;8;#0033A0;#FFFFFF;;MG
```

Células vazias são normais (quando não se sabe ou não houve vice, por exemplo): deixe só o `;` no lugar. Um `-` na célula também quer dizer ninguém.

**Atenção:** o `sul_americana.csv` pode ter o mesmo ano em duas linhas. Em 1998, por exemplo, houve a Conmebol e a Mercosul, então há duas linhas com `1998`. No `brasileirao.csv`, só 1967 e 1968 têm duas linhas (a primeira é a Taça Brasil, a segunda o Robertão, os dois reconhecidos pela CBF). Em qualquer outro ano e arquivo, um ano repetido é erro.

---

## As colunas de queda de divisão do Brasileirão

Servem para o site saber em que divisão cada clube esteve. Escreva o clube **no ano em que ele caiu** ou, depois, enquanto continuou fora da Série A.

- **`rebaixados_serie_b`**: clubes que caíram da Série A para a Série B naquele ano.
- **`rebaixados_serie_c`**: clubes que caíram da Série B para a Série C naquele ano.
- **`fora_da_serie_a`**: clubes que **já tinham caído antes** e **seguiram fora da Série A** naquele ano (continuaram na B sem subir, ou na C).
- Se o clube voltou para a Série A, ele simplesmente **não aparece** em nenhuma das três colunas naquele ano.

**Exemplo, o Cruzeiro:**

| Ano | O que aconteceu | Onde aparece |
|---|---|---|
| 2019 | Caiu para a Série B | `rebaixados_serie_b` |
| 2020 | Seguiu na B, sem subir | `fora_da_serie_a` |
| 2021 | Seguiu na B, sem subir | `fora_da_serie_a` |
| 2022 | Subiu de volta | em nenhuma coluna |

Na planilha:
```
2019;Flamengo;Santos;Palmeiras;Grêmio;Cruzeiro;;
2020;Flamengo;Internacional;Atlético-MG;São Paulo;Botafogo/Vasco;;Cruzeiro
2021;Atlético-MG;Flamengo;Palmeiras;;Grêmio;;Vasco/Cruzeiro
2022;Palmeiras;Internacional;Fluminense;Corinthians;;;
```
(Em 2020 e 2021 aparecem também Vasco e outros clubes que seguiram o mesmo caminho.)

O site confere isto sozinho: um clube só pode estar em `fora_da_serie_a` ou `rebaixados_serie_c` se tiver caído, ou continuado fora, no ano anterior. (Clubes que não estão em `clubes.csv` não são conferidos, porque o site os ignora.)

---

## Como adicionar um clube novo

1. Baixe `clubes.csv` (como no passo 1 do roteiro) e abra no Excel.
2. Acrescente uma linha no final, preenchendo todas as colunas:
   - `nome`: o nome como será escrito em todos os outros arquivos;
   - `sigla`: 3 letras maiúsculas, sem repetir a de outro clube (ex.: `CRU`);
   - `torcida_milhoes`: tamanho da torcida, em milhões inteiros (veja "Como atualizar a torcida");
   - `cor_primaria` e `cor_secundaria`: cores em formato `#RRGGBB`, como `#0033A0`;
   - `escudo`: pode ficar **vazio**. Nesse caso o site desenha um escudo simples com a sigla e as cores;
   - `estado`: sigla do estado do clube, com 2 letras maiúsculas (ex.: `MG`, `SP`, `RJ`). Pode ficar **vazio**, mas então o clube não aparece no mini-ranking "No seu estado" da aba Meu time.
3. Salve como CSV mantendo o `;` e envie (passos 3, 4 e 5 do roteiro).
4. Se tiver o arquivo do escudo, veja a próxima seção.

## Como atualizar a torcida quando sair uma pesquisa nova

Hoje a coluna `torcida_milhoes` de `clubes.csv` vem da **pesquisa Datafolha de julho de 2026** (time de preferência, em todo o país). Quando sair uma pesquisa nacional nova:

1. Anote o percentual de cada um dos clubes de `clubes.csv` na pesquisa.
2. Para cada clube, faça a conta **percentual × população do Brasil**, em milhões, e arredonde para o número inteiro mais próximo. Com o Censo 2022 do IBGE (203,1 milhões): 22% → 0,22 × 203,1 = 44,7 → **45**; 1% → 2,03 → **2**. Se o IBGE divulgar uma população mais nova, use-a.
3. Escreva os números na coluna `torcida_milhoes` e envie o arquivo como no roteiro (passos 3 a 6).
4. Atualize a seção "Torcida" de `sobre.html` (nome da pesquisa, data, número de entrevistas, margem de erro, links e a tabela "Torcida usada no site"). Se tiver ajuda de quem programa, peça também para atualizar `TORCIDA_DATAFOLHA_2026` em `ferramentas/migrar_planilha.py` e os totais esperados nos testes.

## Como adicionar um escudo

1. Prepare a imagem em **SVG**, **PNG** ou **WebP**, com até cerca de 20 KB (PNG de escudo pode ser maior).
2. Dê a ela o nome da sigla **em letras minúsculas**, com a extensão. Exemplo: o Cruzeiro (`CRU`) vira `cru.svg`; o Corinthians (`COR`), que usa PNG, vira `cor.png`.
3. No GitHub, abra a pasta `img`, depois `escudos`. Clique em **Add file → Upload files**, arraste a imagem e clique em **Commit changes**.
4. Abra o `clubes.csv` e, na linha do clube, escreva o nome do arquivo na coluna `escudo` (exemplo: `cru.svg`). Salve e envie como no roteiro.
5. Espere cerca de 1 minuto e confira no site. Clube sem nome de arquivo na coluna `escudo` continua com o escudo desenhado pelo site.
6. **Trocou o PNG do Corinthians ou do Santos?** A tabela usa uma cópia leve deles (`img/escudos/p/cor.webp` e `san.webp`). Apague a cópia leve do clube na pasta `img/escudos/p` e a linha dele em `ESCUDOS_LEVES`, no `js/escudos.js` (o site passa a usar o arquivo novo), ou peça a quem programa para rodar `node ferramentas/gerar_miniaturas.mjs`.

## Como adicionar o logo de uma competição

Brasileirão, Libertadores, Copa do Brasil, Sul-Americana e Mundial já têm logo; Estaduais (`est`) e Torcida (`tor`) usam um selo colorido desenhado pelo site. Para trocar ou incluir um logo:

1. Envie a imagem (SVG ou PNG) para a pasta `img/competicoes`, como nos escudos.
2. Em `js/escudos.js`, acrescente a competição em `LOGOS_DISPONIVEIS`, que é um mapa da chave da competição para o nome do arquivo: `{ lib: 'lib.svg', cb: 'cb.png', sul: 'sul.png' }`. A chave é uma de `br`, `lib`, `cb`, `sul`, `mun`, `est`, `tor`.
3. O logo aparece com 18 px de altura (e no máximo 40 px de largura). Competição fora do mapa continua com o selo colorido.
4. A página mostra uma cópia leve de cada logo (`img/competicoes/p/*.webp`, listada em `LOGOS_LEVES`); as imagens de compartilhar usam o original. Ao trocar um logo, apague a linha da competição em `LOGOS_LEVES` (a página passa a usar o original) ou peça para rodar `node ferramentas/gerar_miniaturas.mjs`.

---

## Se a conferência mostrar erro

A página `conferencia.html` lista **erros** (o site não aceita os dados até serem corrigidos) e **avisos** (só um alerta, o site funciona). Cada mensagem diz o arquivo, a linha ou o ano e o problema.

| Mensagem (parte dela) | O que significa | O que fazer |
|---|---|---|
| `clube "X" não existe em clubes.csv — você quis dizer "Y"?` | O nome é de um clube de `clubes.csv` (o "Y"), escrito com outro acento ou maiúscula, ou com os acentos estragados pelo Excel (`SÃ£o Paulo`) | Escreva exatamente como "Y". Se apareceu `Ã`, veja o passo 2 do roteiro e salve como no passo 3 |
| `clube "X" em ARQUIVO (ano N) não está em clubes.csv e será ignorado.` (aviso) | O clube não está em `clubes.csv` e não conta no ranking (por exemplo o Fortaleza) | Nada, se for um clube não acompanhado. Se for um clube da lista com erro de digitação (`Flamego`), corrija. Se quiser que ele conte no ranking, acrescente-o em `clubes.csv` |
| `clube "X" aparece em duas posições` ou `repetido` | O mesmo clube foi escrito duas vezes no mesmo ano (por exemplo campeão e vice) | Apague a repetição |
| `ano N duplicado` | Há duas linhas com o mesmo ano | Apague uma das linhas (só `sul_americana.csv` pode repetir ano; no `brasileirao.csv`, só 1967 e 1968, com no máximo duas linhas) |
| `ano inválido` | A coluna `ano` tem texto ou está vazia | Escreva só o número, como `2023` |
| `coluna "..." faltando no cabeçalho` | A primeira linha foi alterada ou o separador ficou errado | Confira o cabeçalho no Bloco de Notas (passo 4 do roteiro) |
| `valor inválido em "..."` | Em `clubes.csv`, um número ou uma cor está errado | Use números nas colunas numéricas e cores como `#0033A0` |
| `clube sem nome` ou `aparece mais de uma vez` | Linha de clube incompleta ou clube duplicado em `clubes.csv` | Preencha o nome ou apague a linha repetida |
| `em fora_da_serie_a sem estar em rebaixados_serie_b ...` ou `em rebaixados_serie_c sem estar em rebaixados_serie_b ...` | O clube está como "seguiu fora da Série A" (ou "caiu para a Série C"), mas no ano anterior não aparece em nenhuma das três colunas de queda | Coloque-o em `rebaixados_serie_b` no ano em que caiu, ou corrija a coluna |
| `não foi possível carregar (HTTP 404)` | O arquivo não está na pasta `dados` ou mudou de nome | Envie o arquivo de novo, com o nome original |
| `ano N faltando na sequência` (aviso) | Falta uma linha de um ano no meio da série | Acrescente o ano, se ele existiu; se a competição não foi disputada, pode ignorar |

Se tudo parecer certo e o erro continuar:
1. Reabra o arquivo no Bloco de Notas e confira o separador `;` (passo 4 do roteiro).
2. Apague a linha nova que você acrescentou, envie de novo e veja se o erro some. Assim você descobre onde está o problema.
3. Em último caso, no GitHub abra o arquivo, clique em **History** e volte para a versão anterior que funcionava.
