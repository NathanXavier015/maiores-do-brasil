# Ranking dos Maiores Clubes Brasileiros — Design

Data: 2026-11-28
Origem: planilha `Ranking_Maiores_brasileiros.xlsx` do autor (abas Times, Rankings, Brasileirão, Libertadores, Copa do Brasil, Sul-americana, Mundial).

## 1. Intenção e o porquê

Hoje o autor mantém uma planilha que calcula quais são os maiores clubes do Brasil a partir do desempenho em competições nacionais, internacionais e estaduais desde 1961 (a base do site começa em 1959, com a 1ª Taça Brasil; ver §10f). Os pesos da conta (pontos por colocação, peso de cada época, bônus por bicampeonato etc.) refletem as convicções dele.

O objetivo é transformar isso num **site público** onde **qualquer pessoa monta o seu próprio ranking**: o site guarda a base de resultados e a estrutura da fórmula; o usuário ajusta as constantes e as regras conforme o que acredita, vê o ranking resultante e **compartilha com os amigos**. Os valores padrão são os da planilha do autor.

O valor do produto está em duas coisas: (1) liberdade real para discordar da fórmula — não só dos números, mas das regras (peso da época, bônus por sequência, estaduais, torcida); (2) poder mostrar a alguém "o meu ranking" com um link.

## 2. Objetivos, não-objetivos e anti-objetivos

**Objetivos**
- Ranking geral, por competição e por período, recalculado instantaneamente a cada ajuste.
- Todas as constantes e regras da seção 5 configuráveis pelo usuário, com os valores padrão da seção 6.
- Salvar configurações no navegador (várias, com nome) sem cadastro.
- Compartilhar por link: quem abre vê exatamente a mesma configuração e ranking, e pode adotá-la como sua.
- Atualização anual da base pelo autor, simples e sem instalar nada.
- Base preparada para receber novos clubes; lançamento com os 13 clubes da planilha (o Bahia foi avaliado e ficou fora, §10f).

**Não-objetivos (fora desta versão)**
- Contas de usuário, login, servidor ou banco de dados.
- Página de administração com login.
- Estaduais registrados ano a ano (a base tem só a quantidade de títulos por clube).
- App nativo de celular.

**Anti-objetivos (falharia mesmo "funcionando")**
- Depender de framework, etapa de build ou bibliotecas externas.
- Um erro de digitação na base quebrar o site em silêncio ou produzir ranking errado sem aviso.
- Ranking cujos pontos o usuário não consegue entender de onde vieram.
- Link compartilhado que abre um ranking diferente do que o remetente viu (com a mesma base).

## 3. Restrições

- **Zero dependências em tempo de execução**: HTML, CSS e JavaScript puro, sem build. Nenhuma biblioteca de terceiros, nem por CDN.
- Hospedagem estática gratuita (GitHub Pages).
- Interface em português do Brasil; funciona bem no celular (o compartilhamento será majoritariamente por WhatsApp).
- O autor não é obrigado a usar linha de comando: a atualização anual deve ser possível só com Excel e o site do GitHub.

## 4. Abordagens consideradas

| | Abordagem | Prós | Contras |
|---|---|---|---|
| **A (escolhida)** | Site estático + arquivos CSV no repositório | Zero dependências; hospedagem grátis; mantém o modelo mental "uma linha por ano em cada aba"; dados conferidos antes de publicar | Passo manual anual (enviar o CSV pelo GitHub) |
| B | Site estático lendo Google Sheets publicada | Atualiza sem republicar | Depende do Google; uma coluna renomeada quebra o site sem conferência prévia; mais lento |
| C | Framework (React etc.) | Bom para apps grandes | Dezenas de dependências e build — contradiz a restrição principal |

O autor escolheu **A**, pela simplicidade e por a atualização ser anual.

## 5. Modelo de cálculo

### 5.1 Eventos

A base é convertida numa lista de **eventos**: `(clube, competição, ano, tipo)`, com tipo ∈ {campeão, vice, terceiro, quarto, semifinal, rebaixamento, temporada fora da Série A}. Os pontos de cada evento:

```
pontos(evento) = base(competição, tipo) × pesoHistórico(evento) × multiplicadorSequência(evento)
```

Total do clube:

```
total = Σ pontos(eventos do clube nas competições ligadas)
      + (estaduais ligados ? títulosEstaduais × pontosPorEstadual : 0)
      + (torcida ligada   ? torcidaMilhões : 0)   // 1 ponto por milhão
```

### 5.2 Pontos base por competição (configuráveis)

| Competição | Posições configuráveis |
|---|---|
| Brasileirão | 1º, 2º, 3º, 4º, queda para Série B, queda para Série C |
| Libertadores | campeão, vice, semifinalista |
| Copa do Brasil | campeão, vice, semifinalista |
| Sul-Americana (inclui Mercosul/Conmebol) | campeão, vice, semifinalista |
| Mundial | só campeão |

Rebaixamentos têm valor negativo. O usuário também pode **desligar uma competição inteira**.

### 5.3 Peso da época

- Liga/desliga. Desligado → peso 1 para tudo.
- Ligado → o usuário escolhe o **alcance**: (a) só títulos e rebaixamentos (inclui temporadas fora da Série A), ou (b) todas as pontuações.
- O peso vem do **bloco de 10 anos** em que o evento ocorreu. Blocos são contados para trás a partir da **última temporada presente na base**: com base até 2025 → 2016–2025, 2006–2015, 1996–2005, 1986–1995, 1976–1985, 1966–1975, 1956–1965 (este parcial). O usuário define o peso de cada bloco.
- Os pesos são associados à **posição do bloco** ("mais recente", "2º mais recente"…), não aos anos. Quando 2026 entrar na base, os blocos andam um ano e os pesos acompanham.
- O número de blocos é o necessário para cobrir o ano mais antigo da base.

### 5.4 Bônus por sequência

- Liga/desliga. Ligado → alcance: (a) só títulos, ou (b) títulos e rebaixamentos.
- **Títulos**: títulos consecutivos do mesmo clube na **mesma competição** em anos seguidos. O 1º título da sequência vale normal; o 2º usa o multiplicador "bi", o 3º "tri", do 4º em diante "tetra+". Ex.: campeão 2019, 2020, 2021 → ×1, ×2, ×3. O app detecta as sequências automaticamente.
- "Ano seguido" = ano civil seguinte. Se a competição não teve edição num ano, a sequência quebra. *Decidido pelo autor.*
- **Rebaixamentos**: a queda é registrada no ano da temporada em que o clube caiu. Depois, **cada temporada disputada fora da Série A que termina sem acesso** gera um evento "temporada fora", registrado no ano dessa temporada, com base = valor de "queda para Série B" e multiplicador pela posição na sequência (2º evento, 3º, 4º+). A temporada em que o clube conquista o acesso não gera evento. Ex. (padrões): Cruzeiro cai em 2019 → −12; fica na B em 2020 sem subir → −24; fica em 2021 sem subir → −36; sobe em 2022 → nada. Botafogo cai em 2020 e sobe em 2021 → só −12. Isso reproduz as colunas Série B / B² / B³ da planilha.
- **Queda para a Série C** (clube que já estava fora da Série A e cai mais uma divisão): nessa temporada o evento é "queda para Série C" no lugar do evento "temporada fora", e ele conta como mais um passo da sequência (recebe o multiplicador correspondente). *Chamada do designer.*
- *Pedido do autor (2026-12-01, substitui a regra anterior em que as temporadas fora não geravam pontos):* com o bônus desligado ou com alcance "só títulos", **cada temporada fora continua custando**: o evento "temporada fora" existe sempre, com base = "queda para Série B" × peso da época e **multiplicador 1**; a queda para a Série C idem (base própria, multiplicador 1). O multiplicador da sequência de quedas só vale com o bônus ligado e alcance "títulos e rebaixamentos". Ex. (padrões, sequência desligada): Cruzeiro 2019 → −36 (12 × peso 3), 2020 → −36, 2021 → −36. Os valores padrão não mudam (sequência ligada), então o ranking padrão é o mesmo. O painel da fórmula diz isso na seção do bônus por sequência.
- Multiplicadores de títulos e de rebaixamentos são configuráveis separadamente.
- Peso da época e sequência se multiplicam.

### 5.5 Estaduais

- Liga/desliga. Pontos = quantidade de títulos estaduais × pontos por título (configurável).
- Sem ano por título: não recebem peso da época nem bônus, e **não aparecem nos rankings por período**. A interface avisa isso onde for relevante.

### 5.6 Torcida

- Liga/desliga. Pontos = torcida (milhões): 1 ponto por milhão.
- A torcida é dado da base (mantido pelo autor; desde 2026-12, da pesquisa Datafolha de julho de 2026, veja §6).
- **Relevância internacional removida (decisão do autor, 2026-12-02):** era uma nota de 1 a 3 por clube que multiplicava a torcida, o único parâmetro 100% subjetivo num projeto objetivo. Saiu das contas, da fórmula, das imagens, da página "Sobre" e de `clubes.csv`. Fórmulas guardadas e links antigos com `torcida.relevancia` continuam abrindo, e a relevância é ignorada; uma coluna `relevancia_internacional` num CSV antigo também é ignorada.
- Sem ano: mesmo tratamento dos estaduais nos rankings por período.

## 6. Valores padrão

Reproduzem a planilha, exceto onde indicado.

| Parâmetro | Padrão |
|---|---|
| Brasileirão 1º / 2º / 3º / 4º | 12 / 6 / 4 / 4 |
| Queda para Série B / Série C | −12 / −24 |
| Libertadores campeão / vice / semi | 15 / 10 / 5 |
| Copa do Brasil campeão / vice / semi | 6 / 3 / 2 |
| Sul-Americana campeão / vice / semi | 6 / 3 / 2 |
| Mundial campeão | 20 |
| Peso da época | ligado, só títulos e rebaixamentos |
| Pesos por bloco (mais recente → mais antigo) | 3, 3, 2, 2, 1, 1, 1 |
| Bônus por sequência | ligado, títulos e rebaixamentos |
| Multiplicadores títulos bi / tri / tetra / penta+ | 2 / 3 / 4 / 5 (penta+ adicionado em 2026-12-02, decisão do autor: o penta do Santos não pode valer o mesmo que o tetra) |
| Multiplicadores rebaixamento 2ª / 3ª / 4ª / 5ª+ temporada fora | 2 / 3 / 4 / 5 (5ª+ adicionada em 2026-12-02, junto com o penta+) |
| Estaduais | ligado, 1 ponto por título |
| Torcida | ligada |
| Competições | todas ligadas |

Dados por clube: estaduais vindos da planilha; torcida da **pesquisa Datafolha de julho de 2026** (*pedido do autor, 2026-12-01*; substitui as estimativas do autor de 2019–2020): percentual de preferência × população do Censo 2022 do IBGE (203,1 milhões), arredondado para milhões inteiros. Pesquisa nacional com 2.004 entrevistas (16 anos ou mais, 139 municípios, campo em 22–23/07/2026, divulgada em 01/08/2026), margem de erro de 2 pontos percentuais. No script de migração, `TORCIDA_DATAFOLHA_2026`.

| Clube | Estaduais | Torcida (mi) | Datafolha 2026 |
|---|---|---|---|
| Atlético-MG | 50 | 4 | 2% |
| Athletico | 26 | 2 | 1% |
| Botafogo | 21 | 2 | 1% |
| Corinthians | 31 | 28 | 14% |
| Cruzeiro | 38 | 8 | 4% |
| Flamengo | 39 | 45 | 22% |
| Fluminense | 33 | 4 | 2% |
| Grêmio | 43 | 6 | 3% |
| Internacional | 46 | 4 | 2% |
| Palmeiras | 26 | 14 | 7% |
| São Paulo | 22 | 12 | 6% |
| Santos | 22 | 4 | 2% |
| Vasco | 24 | 6 | 3% |

Ranking padrão (história toda), sem a relevância internacional e com o penta+ (2026-12-02): São Paulo 773, Palmeiras 707, Flamengo 699, Corinthians 543, Santos 517, Internacional 355, Grêmio 334, Atlético-MG 309, Cruzeiro 241, Fluminense 201, Botafogo 107, Vasco 18, Athletico −20. Antes, com a relevância, a Taça Brasil de 1959/60 e o Robertão de 1967/68 (§10f): São Paulo 797, Flamengo 789, Palmeiras 721, Corinthians 599, Santos 513, Internacional 359, Grêmio 340, Atlético-MG 309, Cruzeiro 249, Fluminense 201, Botafogo 109, Vasco 18, Athletico −20. Antes do §10f: Palmeiras 697, Santos 495, Grêmio 336, Fluminense 197, Vasco 14 (os demais iguais; a ordem dos 13 não mudou). Com as estimativas de torcida de 2019–2020: 812, 780, 695, 605, 504, 365, 342, 310, 251, 195, 109, 17, −19.


**Diferenças conhecidas em relação à planilha** (o ranking padrão não será idêntico, e isso é esperado):
- A planilha usa épocas por competição (ex.: peso 2 começa em 1986 no Brasileirão, 1989 na Libertadores, 1992 no Mundial) e peso 3 a partir de 2006. O app usa blocos de 10 anos comuns a todas as competições.
- Na planilha os multiplicadores de sequência foram digitados à mão e variam caso a caso (×2 na maioria, mas há ×3, ×4 e ×5, como Santos 1963–65 e São Paulo 2008); o app detecta sequências automaticamente e aplica os multiplicadores configurados.
- O 4º lugar do Brasileirão vale às vezes 3, às vezes 4 na planilha; o app usa um único valor.

## 7. Rankings e filtros

- **Geral**: soma de tudo que estiver ligado.
- **Por competição**: Brasileirão, Libertadores, Copa do Brasil, Sul-Americana, Mundial, Estaduais, Torcida.
- **Por período**, com dois modos à escolha do usuário:
  - *Blocos móveis* — os mesmos blocos do peso da época (2016–2025 …);
  - *Década real* — 1951–1960 (só 1959 e 1960 na base), 1961–1970, 1971–1980 … 2021–2030 (como a planilha).
  Nos rankings por período só entram eventos com ano; estaduais e torcida ficam de fora com aviso.
- Período e competição podem ser combinados (ex.: Libertadores em 2011–2020).
- Ordenação automática decrescente; empates dividem a posição.
- **Transparência**: ao abrir um clube, o usuário vê a decomposição dos pontos (por competição, por período e a lista de eventos com base × peso × multiplicador). Atende o anti-objetivo "pontos inexplicáveis".
- **Leitura do detalhamento** (*decidido pelo autor após o protótipo*): eventos ordenados do mais recente para o mais antigo, fluindo **na vertical em colunas** — preenche a coluna da esquerda de cima a baixo, depois a do meio, depois a da direita (até 3 colunas; 1 no celular). Estaduais e torcida, que não têm ano, aparecem no início.
- **Protótipo aprovado**: https://claude.ai/artifact/XraD3mfhHSvL9s9pKGx6mo — referência visual para o construtor (cartões do pódio, filtros em pílula, tabela com escudos e setas de variação vs. fórmula padrão, painel "Sua fórmula"). O código do protótipo é descartável.

## 8. Salvar e compartilhar

- **Configuração** = um objeto com todos os parâmetros da seção 5, com um número de versão do formato.
- **Salvar**: no `localStorage` do navegador. Várias configurações com nome; uma "atual". Se o armazenamento não estiver disponível (aba anônima etc.), o app funciona normalmente sem salvar.
- **Link**: o site gera um link com a configuração codificada no fragmento da URL (`#…`). Quem abre vê a mesma configuração e ranking, com destaque "ranking compartilhado", e pode clicar em "usar como minha" (salva localmente).
- **Compartilhar como imagem** (*acrescentado depois do lançamento; duas imagens desde 2026-12-01, pedido do autor*): o botão "Compartilhar" abre um diálogo na própria página (sem alert/confirm/prompt; foco preso, Esc fecha e devolve o foco ao botão) com:
  - escolha do formato — *Story* 1080×1920 (padrão em tela estreita) ou *Post* 1080×1350 (padrão em tela larga) — e a prévia das **duas imagens** do formato, lado a lado com as legendas "Ranking" e "Fórmula";
  - **Compartilhar imagens**: onde o navegador compartilha vários arquivos (`navigator.canShare({ files: [ranking, fórmula] })`, em geral no celular), abre o compartilhamento do sistema uma vez com os dois PNGs e o texto "Esse foi o meu ranking final e minhas configurações. Monte o seu: <link #f=>". Se o navegador só aceita um arquivo por vez, compartilha o ranking e mostra o botão **Compartilhar fórmula** ("Ranking enviado. Agora compartilhe a imagem da fórmula.") para a segunda imagem, num novo toque. Se a pessoa desistir, nada acontece. Onde não há suporte (desktop) ou o compartilhamento falha, o site baixa os dois PNGs (se só a imagem da fórmula falhar, segue o ranking sozinho, com mensagens no singular, e a próxima abertura tenta gerar a fórmula de novo) (`meu-ranking-maiores-do-brasil.png` e `minha-formula-maiores-do-brasil.png`) e copia o link, com a mensagem "Imagens baixadas e link copiado. Agora é só anexar no WhatsApp ou nas redes." (se a cópia falhar, o link aparece num campo selecionável);
  - **Baixar imagens** (as duas) e **Copiar link** (este fecha o diálogo e segue o fluxo do link: "Link copiado" ou o campo para copiar à mão).
  - As imagens são desenhadas com Canvas 2D, com as fontes e os escudos locais (escudo que não carrega vira o provisório), e geradas ao abrir o diálogo e ao trocar o formato, para o clique chamar o compartilhamento direto (o navegador exige o gesto do usuário).
  - **Imagem do ranking** (`js/imagem/cartao.js`): marca, a frase acima, recorte (se não for o padrão) e nome da fórmula, pódio do 1º ao 3º, lista do 4º ao 10º (story) ou ao 8º (post) com a variação de posição em relação à fórmula padrão, bloco "Minha fórmula" com até 3 diferenças em relação ao padrão (ou "Fórmula do autor (padrão)") e as chaves peso da época/sequência/estaduais/torcida, e o endereço do site.
  - **Imagem "Minha fórmula"** (`js/imagem/cartaoFormula.js`, dados em `js/imagem/formula.js`), mesma identidade (verde e dourado, Barlow), para um público que não é de matemática: título "Minha fórmula" e o nome da fórmula; **Como a conta funciona** — "Cada resultado (título, vice, semifinal, queda) vira pontos:" e as fichas *Pontos da colocação × Peso da época × Bônus por sequência*, cada uma com uma explicação curta que diz o alcance ("títulos e quedas: recentes ×3" ou "anos recentes ×3"; "bi ×2, tri ×3; quedas também"), "= pontos de cada resultado"; as fichas desligadas somem e entram notas ("Todos os anos valem igual", "Títulos seguidos valem o mesmo que um título"); um **exemplo do ranking da pessoa**: o resultado que mais valeu, na visão compartilhada, para o **time do coração** (*pedido do autor, 2026-12-01*), com a posição dele e o escudo (ex.: "Atlético-MG (8º), Campeão do Brasileirão 2021 — …"); sem time do coração, ou se ele não tiver resultado positivo na visão, o do líder, com a conta (ex., fórmula padrão: "São Paulo (1º), Campeão do Brasileirão 2008 — 12 pts × peso 3 × tri ×3 = 108 pts"; sem fatores, "vale 20 pts"); e o total: *Todos os resultados + Estaduais (títulos × N pts) + Torcida (1 pt por milhão)* "= total no ranking" (no post, numa frase), só com os extras ligados e que entram no ranking compartilhado (num recorte por período ou por uma competição, "estaduais e torcida ficam fora deste recorte"); **Parâmetros** — tabela de pontos por competição e colocação (Título, Vice, 3º/Semi, 4º, Série B, Série C (os negativos são os rebaixamentos); competição desligada = "não conta"), peso por bloco de 10 anos (e o alcance) ou "desligado: todos os anos valem igual", multiplicadores de títulos seguidos (bi/tri/tetra+) e de anos fora da Série A (2º/3º/4º+ ano; "sem multiplicador" no alcance só títulos) ou "desligado", estaduais (pts por título ou "não conta") e torcida ("1 pt por milhão" ou "não conta"; antes de 2026-12-02 mostrava a relevância: os que não cabem viram "+N", em dourado com o ponto se algum escondido foi alterado). O que difere da fórmula padrão aparece em dourado com um ponto, e a legenda diz "alterado em relação ao padrão" (ou "tudo como na fórmula padrão"). Rodapé igual ao do ranking. Nenhum texto passa da largura (encolhe até 26 px no canvas de 1080 e corta com reticências) e o conteúdo encolhe até caber acima do rodapé.
- O link carrega a configuração e, desde 2026-12-02 (versão 2 do link), também a **visão** (competição, modo e período) e a **aba**: `#f=<config>&v=2&visao=lib.decadas.2021&aba=linha-do-tempo`, só com o que não for padrão. Assim quem abre vê o mesmo recorte da imagem. Visão que não existe na base (ex.: década fora do período) cai na visão padrão sem invalidar a fórmula.
- Quem abre o link de um amigo vê um aviso com **o que a fórmula dele muda** em relação à fórmula do autor (até 3 linhas no formato da imagem, "Campeão do Brasileirão: 20 pts (padrão 12)", e "+N outras alterações"), o recorte do link, **Usar como minha** e **Voltar para a fórmula do autor**; enquanto isso os textos dizem "esta fórmula" ou "Fórmula do amigo", nunca "sua fórmula".
- O ranking do link é recalculado com a base atual. Depois de uma atualização anual o resultado do link muda conforme os novos dados. *Chamada do designer.*
- Links de versões antigas do formato continuam abrindo (parâmetros ausentes assumem o padrão).
- O app avisa que o que foi salvo vale só para aquele navegador e sugere guardar o link como backup.

## 9. Base de dados e atualização anual

### 9.1 Arquivos

Na pasta `dados/` do repositório, CSV em UTF-8, separador `;` (padrão do Excel em português), primeira linha com cabeçalho. Vários clubes numa mesma célula são separados por `/` (convenção já usada na planilha, ex.: `Palmeiras/Botafogo`). Célula vazia ou `-` = ninguém.

- `clubes.csv`: `nome; estaduais; torcida_milhoes` (a coluna relevancia_internacional saiu em 2026-12-02)
- `brasileirao.csv`: `ano; campeao; vice; terceiro; quarto; rebaixados_serie_b; rebaixados_serie_c; fora_da_serie_a`
  - `fora_da_serie_a` = clubes que disputaram esta temporada fora da Série A (por terem caído antes) e **terminaram sem conquistar o acesso** (as colunas B²/B³ da planilha). Clube que sobe no ano não é listado. A posição na sequência é derivada encadeando os anos.
  - `rebaixados_serie_c` = clubes que, nesta temporada, estavam fora da Série A e caíram para a Série C. Não repetir o clube em `fora_da_serie_a` no mesmo ano.
- `libertadores.csv`, `copa_do_brasil.csv`, `sul_americana.csv`: `ano; campeao; vice; semifinalistas`
- `mundial.csv`: `ano; campeao`

Só clubes presentes em `clubes.csv` entram no ranking. Os CSVs registram apenas colocações, **nunca pontos**.

### 9.2 Migração inicial

Conversão única da planilha atual para esses CSVs, **copiando os fatos como estão na planilha** (sem pesquisa histórica para corrigi-la), feita pelo construtor (o script de conversão não vai para o site). Normalizar nomes (ex.: "Gremio" → "Grêmio"), tratar `-` e células com dois clubes. Caso especial decidido pelo autor: Fluminense fica **como na planilha** — 1996 em `rebaixados_serie_b` e 1997 em `fora_da_serie_a` (2º passo da sequência; com os padrões dá −12 × 2 × peso 2 = −48, o mesmo valor da planilha); nada em 1998–1999. A coluna mista "Serie B²/C" da planilha vai para `fora_da_serie_a`. Entregar ao autor um relatório comparando o total de cada clube com a configuração padrão do app vs. o total da planilha, explicando as diferenças pelas razões da seção 6.

### 9.3 Página de conferência (só para o autor)

`conferencia.html`, publicada mas não linkada da página principal. Lê os CSVs e lista problemas:
- erros (impedem cálculo correto): nome de clube que não existe em `clubes.csv` aparecendo numa competição com clubes cadastrados; ano duplicado; mesmo clube em duas posições no mesmo ano e competição; clube em `fora_da_serie_a` ou `rebaixados_serie_c` sem estar, no ano anterior, em `rebaixados_serie_b`, `fora_da_serie_a` ou `rebaixados_serie_c`; arquivo ou coluna faltando;
- avisos: ano faltando na sequência; nome desconhecido (pode ser clube não acompanhado).
Mostra também o ranking com a configuração padrão, para o autor conferir antes e depois de atualizar.

Na página principal, se a base tiver erro, o site mostra um aviso claro em vez de um ranking possivelmente errado.

### 9.4 Roteiro anual do autor

1. Abrir o CSV da competição no Excel, acrescentar a linha do ano, salvar como "CSV UTF-8 (delimitado por ponto e vírgula)".
2. No site do GitHub, enviar o arquivo para a pasta `dados/` (Add file → Upload files → Commit).
3. Aguardar ~1 minuto e abrir `conferencia.html`.

O construtor entrega esse roteiro como `COMO_ATUALIZAR.md`, com capturas de tela ou passos exatos, incluindo como adicionar um clube novo.

## 10. Interface e identidade visual

**Pedido do autor:** visual chamativo, com **escudos dos clubes** e **logos das competições**, tomando como modelo os sites de esporte do Canal do Canedo (`vcanedo88.github.io/simulador-brasileirao` e `vcanedo88.github.io/ranking-freguesias/g12.html`).

**O que tomar dos modelos** (estudados a partir do código público deles):
- Fundo branco, muito respiro, tipografia sans geométrica e pesada (Poppins/Montserrat) com títulos grandes em negrito e uma palavra do título na cor de destaque.
- **Cartões de destaque** no topo: escudo + nome do clube + número grande em negrito + uma linha de contexto, com um filete colorido em cima do cartão (ex.: "Líder", "Maior campeão de Libertadores", "Quem mais subiu com a sua fórmula", "Maior distância para o 2º").
- **Tabela limpa** com escudo em cada linha, cabeçalho em versalete pequeno, linhas finas cinza, faixa colorida suave para destacar posições (ex.: top 4).
- **Abas** no topo (Ranking · Por competição · Por período · Como funciona) e **filtros em botões-pílula** (selecionado = preenchido escuro).
- Logo da competição ao lado do título quando a visão é de uma competição.
- No celular, colunas secundárias somem e os cartões viram carrossel/coluna.

**O que não copiar:** a marca, as cores e os elementos de identidade do Canal do Canedo (roxo #400078, assinatura "@vcanedo", logos do canal). O app tem paleta e nome próprios. *Chamada do designer:* paleta clara com uma cor de destaque própria (sugestão: verde-bandeira escuro com dourado para os pódios), a definir pelo construtor.

**Escudos e logos — regras técnicas:**
- Arquivos **locais no repositório** (SVG ou WebP pequenos, ou embutidos num `escudos.js` como os modelos fazem). Nada carregado de sites externos em tempo de uso.
- Fonte também local (arquivos da fonte no repositório, licença SIL OFL), sem Google Fonts — mantém a restrição de zero dependências externas.
- `clubes.csv` ganha a coluna `escudo` (nome do arquivo). Clube sem escudo mostra o escudo provisório do protótipo (formato de escudo nas cores do clube, com a sigla), para que adicionar clubes nunca quebre a tela; por isso `clubes.csv` também traz `sigla`, `cor_primaria` e `cor_secundaria`.
- Rodapé com o crédito "Escudos e logos pertencem aos respectivos clubes e entidades", como nos modelos. Site sem fins comerciais.
- Obter os arquivos de escudos e logos fica com o construtor (ex.: Wikimedia Commons); se não conseguir baixá-los, pede ao autor.

**Rascunho da página principal:**

```
┌──────────────────────────────────────────────────────┐
│ Ranking · Por competição · Por período · Como funciona│
├──────────────────────────────────────────────────────┤
│ Os Maiores do Brasil  · com a SUA fórmula             │
│ base até 2025 · [Minhas configs ▾] [Compartilhar]     │
├──────────┬──────────┬──────────┬─────────────────────┤
│▔▔▔▔▔▔▔▔▔ │▔▔▔▔▔▔▔▔▔ │▔▔▔▔▔▔▔▔▔ │▔▔▔▔▔▔▔▔▔             │
│(SPFC) 1º │(FLA) 2º  │(PAL) 3º  │ Maior distância      │
│  806     │  778     │  693     │  +28 pts             │
│ São Paulo│ Flamengo │ Palmeiras│ 1º para o 2º         │
├──────────┴──────────┴──────────┴─────────────────────┤
│ Competição: [Todas] [BR] [LIB] [CB] [SUL] [MUN]        │
│ Período:    [Tudo] [Blocos] [Décadas]                  │
├──────────────────────────────────────────────────────┤
│ #   CLUBE           BR   LIB  CB  SUL  MUN  EST  TOR  TOTAL│
│ 1  (esc) São Paulo  341  165  31  36   160  22   51   806 │
│ 2  (esc) Flamengo   ...                                    │
├──────────────────────────────────────────────────────┤
│ ⚙ Ajustar a fórmula  (gaveta lateral; no celular, aba)│
└──────────────────────────────────────────────────────┘
 Escudos e logos pertencem aos respectivos clubes e entidades.
```

Cabeçalhos das colunas por competição usam o logo pequeno da competição. Ao clicar num clube abre o detalhamento (seção 7). O ranking atualiza ao vivo a cada ajuste; controles condicionais só aparecem quando a regra correspondente está ligada.

## 10b. Linha do tempo (adicionada em 2026-11-29)

**Pedido do autor:** além do ranking final, mostrar como cada clube subiu ou desceu no ranking após cada ano, com a fórmula do usuário.

**Cálculo (decidido pelo autor: opção B, "quem era o maior naquele momento").** Para cada ano N de `primeiroAno` a `ultimoAno`: entram só os eventos com `ano ≤ N`, e o peso da época usa blocos de 10 anos contados a partir de N (como se N fosse a última temporada). Sequências de títulos e rebaixamentos seguem as regras da §5 com os dados até N. Estaduais e torcida (sem ano) entram como valor fixo em todos os anos, quando ligados. Com o período completo e os extras como na fórmula, o último ano é idêntico ao ranking atual. O filtro de competição vale; o filtro de período da aba Ranking não se aplica (a linha do tempo tem o seu, abaixo).

**Visualização v1 (2026-11-29, substituída pela v2 abaixo):** gráfico de posições com curvas, pequeno e difícil de ler segundo o autor.

**Linha do tempo v2 (2026-11-29, pedido do autor: o gráfico antigo confundia).** Aplicando boas práticas de bump chart (1º no topo, poucos destaques, demais bem apagados, períodos discretos, rótulos nas duas pontas) e as tabelas de posição por temporada usadas no futebol:
- **Filtro de período** acima de tudo: "De [ano] até [ano]" e atalhos "Toda a história", "Este século" (2001 até o último ano da base: o século XXI começa em 2001), "Últimos 10 anos" e "Esta década" (início da década real do último ano, pela convenção do site — 2021 até o último ano) (de > até é trocado). *Ajuste do autor (2026-11-29): "Este século" e "Esta década" substituem "Desde 2013" e "2003–2019".* Vale para as duas visões, a faixa de líderes, a régua e a corrida. Mudar o período para a corrida; ano marcado fora do período deixa de valer.
- **Contagem:** "Pontos acumulados desde o primeiro ano da base" (1959; padrão) ou "Só dentro do período" — cada ano N passa a contar só eventos com ano ≥ início do período. O peso da época continua com blocos contados a partir de N (opção B). Sequências de títulos recomeçam no início do período: o título do primeiro ano conta como 1º da sequência, mesmo que o clube tenha sido campeão no ano anterior (só títulos seguidos dentro do período ganham bi/tri). Sequências de rebaixamento seguem a história real (uma temporada fora da Série A dentro do período é um evento real; recomeçar criaria quedas falsas para clubes que já estavam fora).
- **Estaduais e torcida** com chaves próprias da linha do tempo (começam como estão na fórmula; não mexem na aba Ranking). Nota: "Estaduais e torcida não têm ano: entram com o mesmo valor em todos os anos." *Ajuste do autor (2026-11-29):* escolher "Só dentro do período" desliga as duas chaves (o leitor pode religar); voltar para "Pontos acumulados" devolve as duas ao que a fórmula diz.
- **Líderes por época** (acima das visões): faixa do período dividida nos trechos em que o 1º foi o mesmo clube, na cor do clube, com escudo e nome/sigla quando cabem e o período embaixo; dica "Clube liderou de A a B" (empate em 1º vira trecho listrado). Abaixo, 2–3 fatos em texto simples (liderança contínua mais longa, mais anos em 1º quando acrescenta algo, maior subida e maior queda entre o primeiro e o último ano).
- **Tabela de posições** (visão padrão; a caixa é focável e as setas ← → Home End marcam o ano, trazem a coluna à vista e mostram a dica; cada célula tem os pontos em texto para leitor de tela; todas as faixas com contraste AA): clubes nas linhas, na ordem do último ano do período; coluna fixa com escudo e nome (sigla no celular); uma coluna por ano com a posição na célula, cor por faixa (1º ouro, 2º prata, 3º bronze, 4º–6º verde forte, 7º–8º e 9º–10º cada vez mais claros, 11º em diante neutro), com tokens próprios para cada tema. Acima de 25 anos as colunas ficam estreitas e o rótulo aparece a cada 5 anos. Começa rolada no último ano. Dica "Clube — Pº em ANO (X pts)" ao passar o mouse ou tocar na célula; tocar/clicar numa célula também marca o ano (régua e corrida). O nome do clube liga/desliga o destaque (compartilhado com as linhas). Rola na horizontal dentro da própria caixa.
- **Linhas:** 42 px por posição, segmentos retos, destacados por cima (com halo da cor do fundo) e demais finos e apagados; ponto em cada ano até 25 anos, com a posição dentro do ponto até 15 anos; escudo e nome dos destacados nas duas pontas (demais: nome discreto no fim); destaques iniciais = 3 primeiros do último ano do período (até o leitor escolher); aviso "Escolha até 5 clubes para comparar" (sem bloquear, só nesta visão). Linha vertical no ano sob o mouse ou marcado; quadro no ano sob o mouse (ou no marcado por toque ou teclado); setas ← → com o gráfico focado.
- **Dicas flutuantes sem ficar presas** (*ajuste do autor, 2026-11-29: o quadro ficava aberto depois de clicar num ano da corrida e poluía o gráfico*): passar o mouse mostra a dica da célula ou o quadro das linhas, e sair esconde; clique/toque marca o ano (coluna em destaque ou linha vertical), mas a dica flutuante some quando o ponteiro sai, com um toque ou clique fora, com Esc e sempre que o ano muda pela régua ou pela corrida — a régua e a corrida nunca deixam dica aberta. Marcar o ano pelo teclado mostra a dica enquanto o foco está na caixa e esconde ao sair dela. Os anúncios para leitor de tela não mudam.
- **Detalhe do ano** (*pedido do autor, 2026-11-29: explicar o que mudou em cada ano*). Clique, toque ou Enter numa célula da tabela (↑ ↓ trocam o clube com a tabela focada) ou num ponto de um destacado nas linhas (↑ ↓ escolhem entre os destacados) abre, abaixo das visões, um painel fixo (não flutuante; região com título "Detalhe do ano: Clube em ANO", recebe o foco e devolve à tabela/gráfico ao fechar com o botão ou Esc; fecha sozinho se o período deixar de ter o ano). Mostra, com as opções da aba (período, contagem, extras, competição): posição em N−1 → N, quem o clube passou e quem o passou; total N−1 → N e a variação, decomposta em (a) **conquistas do ano** ("Resultados", se houve queda): cada evento de N com os pontos na época, `base × peso × multiplicador` (ex.: "Campeão do Brasileirão — 12 × peso 3 = 36"; rebaixamento e temporada fora negativos, com a sequência) e (b) **reajuste do peso da época**: como os blocos são contados a partir de cada ano (opção B), ao passar de N−1 para N os resultados de N−10, N−20, … entram num bloco mais antigo; o painel mostra o saldo e os grupos que mudaram de peso ("Resultados de 1971 passaram para o bloco de peso 2: −12", com os itens principais). Os blocos andam todo ano, então não há um "ano de virada" fixo: o reajuste só é zero quando os dois blocos têm o mesmo peso (com o padrão 3, 3, 2, 2, 1…, mudam os resultados de 20 e de 40 anos atrás). A soma "Conquistas + Reajuste = Variação" fecha exatamente (`detalharAno`, função pura em `js/linhaDetalhe.js`, que reusa o motor). Estaduais e torcida entram iguais nos dois totais: o painel só os menciona no primeiro ano mostrado, quando ligados. A dica do mouse mantém o resumo e convida "Clique para ver o que mudou" ("Toque…" em aparelhos sem mouse e no quadro aberto por toque); só o botão principal abre o painel. Empates no ano anterior: com todos empatados (ex.: primeiro ano de "Só dentro do período") o painel diz "Todos começaram empatados; terminou o ano em Pº", sem listas de ultrapassagem; com a posição dividida, "Estava empatado em Pº com …". Na tela tudo tem uma casa decimal e as partes exibidas somam o total exibido (variação = depois − antes exibidos, repartida pelo maior resto entre conquistas e reajuste, e destes entre itens e grupos).
- **Corrida de barras e régua** como antes (sem timers órfãos, sem animação com `prefers-reduced-motion`, anúncios para leitor de tela), restritas ao período.
- Fora desta etapa: imagem de compartilhar da linha do tempo (a imagem segue mostrando o ranking da história toda).

## 10c. Meu time (adicionada em 2026-11-29)

**Pedido do autor:** o usuário cadastra o time do coração; uma aba nova "Meu time" é liberada com uma análise detalhada do clube: títulos que mais impactaram (mudança de posição, distância para o clube mais próximo), melhor e pior posição no ranking e outros insights.

**Público e objetivo (estudo).** O público é o torcedor que discute "qual é o maior do Brasil": quer munição para o debate, orgulho dos momentos de glória e algo para mostrar aos amigos. A identificação com o clube é o principal motor de engajamento do torcedor brasileiro, que acompanha o time mais pelo celular e pelas redes do que no estádio (pesquisa CBF/AtlasIntel 2024, Trivela; InfoMoney/TM20). Em apps esportivos, a personalização pelo time favorito é o recurso mais usado (estudos de caso ESPN, LiveScore "Evolution of a Fan", Sportmonks). Por isso a aba prioriza: (1) onde meu time está e quanto falta para subir; (2) recordes e momentos de glória; (3) comparação com rivais; (4) quanto a posição depende da fórmula — o centro do debate.

**O que os dados permitem.** A base tem, por ano, colocações em 5 competições (BR 1º–4º, rebaixamentos e anos fora da Série A; copas campeão/vice/semifinal; Mundial campeão), mais estaduais (quantidade), torcida e relevância internacional. Com o motor e a linha do tempo dá para derivar posição, pontos e distâncias em cada ano, com a fórmula do usuário. Não há dados de jogos, gols, públicos ou receitas, nem o ano de cada estadual.

**Conteúdo da aba (nesta ordem):**
1. **Cabeçalho:** escudo, posição atual e pontos na fórmula do usuário; distância para o clube logo acima ("faltam X pts para passar o Y") e vantagem para o de baixo; a distância traduzida em equivalentes com a fórmula atual ("≈ N títulos de Libertadores hoje").
   **Evolução da pontuação** (*pedido do autor, 2026-11-29: ver como os pontos do clube evoluíram e o que mexeu neles a cada ano*), logo abaixo do cabeçalho. O total do clube no fim de cada ano pela regra da §10b (pontos acumulados, peso contado a partir de cada ano: "pontos na época"), todas as competições e extras como na fórmula; o último ano é o total da aba Ranking. Gráfico em dois painéis com o mesmo eixo de anos (nunca dois eixos no mesmo painel): em cima, a linha (com área clara) do total, na cor do clube visível no tema (contraste ≥ 3:1; cor clareada/escurecida ou a cor2 quando a cor1 some), com o valor no fim e os títulos do ano marcados acima da linha (cor e forma por competição: Brasileirão ●, Libertadores ◆, Copa do Brasil ■, Mundial ★, Sul-Americana ▲, cores validadas para daltonismo nos dois temas); embaixo, a variação do ano em barras empilhadas sobre o zero — **Conquistas** (verde), **Reajuste do peso da época** (cinza; pode ser positivo quando um rebaixamento antigo passa a pesar menos) e **Rebaixamentos e anos fora da Série A** (vermelho) —, com o valor escrito no maior ganho e no ano mais difícil. A decomposição é a do "Detalhe do ano" (`decomporAno`, compartilhada com `detalharAno`): conquistas + reajuste + quedas = total(N) − total(N−1), exatamente (`serieDePontos` em `js/meuTime/evolucao.js`). A posição não aparece aqui (está nos Recordes). Acima do gráfico: período (os mesmos atalhos da Linha do tempo e "De/até"; só escolhe os anos mostrados, a contagem continua acumulada) e "Comparar com" (padrão "Ninguém"; sugestões rival direto e o clube logo acima — ou logo abaixo, para o líder —, depois todos), que desenha o total do outro clube tracejado na cor dele, com escudos na legenda. Passar o mouse mostra a dica do ano (total, variação "+16 / −12", principais itens, o comparado) que some ao sair, com Esc, com um toque ou clique fora e quando o ano muda; clique, toque ou Enter num ano abre o "Detalhe do ano" (o mesmo painel da §10b, para o clube e o ano, história toda) abaixo do gráfico, com foco e devolução do foco ao fechar; ← → Home End com o gráfico focado escolhem o ano (dica e anúncio); botão direito não faz nada. No celular o gráfico rola dentro da própria caixa (eixo dos números fixo) e começa nos anos recentes. Abaixo, 3 destaques do período (`destaquesDaEvolucao`): "Maior ganho: 2021 (+59, Brasileirão + Copa do Brasil)" (num ano com título, só os títulos), "Ano mais difícil: 2005 (−36, rebaixamento)" e "O peso da época tirou X pts ao longo do período" (soma dos reajustes da janela); os dois primeiros abrem o ano. Leitor de tela: a caixa é uma região focável com o resumo ("Pontuação do Atlético-MG de 1959 a 2025: de 54 a 309 pts; maior ganho em 2021, +59") e há uma tabela escondida (ano, total, conquistas, reajuste, quedas). Recalcula ao vivo com a fórmula (memória por fórmula e clube; período, comparação e ano só redesenham a seção).
2. **Recordes no ranking** (linha do tempo acumulada, regra da §10b): melhor posição (e em quais anos), pior posição, anos como 1º, anos no top 3, maior sequência seguida no top 3, primeira vez no top 3.
3. **Momentos decisivos** (até 5): só anos com título ou vice (decisão do autor em 2026-12-02: 3º/4º lugar e semifinal nunca viram momento nem aparecem no título dele, em nenhum clube ou fórmula), em ordem dos pontos na época do ano (empate: mais posições ganhas); título que não mudou a posição também entra — a frase mostra posições ganhas naquele ano e quanto encurtou a distância para o clube logo acima (ou ampliou a vantagem sobre o de baixo), com frase pronta: "Libertadores 1992: subiu de 6º para 3º e a distância para o 2º caiu de 120 para 30 pts".
4. **Momentos difíceis** (até 3): maiores quedas de posição e os rebaixamentos, com a perda de pontos.

   *Decisão do autor (2026-11-29, sobrepõe a regra anterior de mostrar aqui os pontos da fórmula atual):* os pontos dos momentos decisivos e difíceis são **"na época"**, com o mesmo peso da linha do tempo (blocos contados a partir daquele ano), e aparecem rotulados como "pts na época" — ex.: Atlético-MG, Brasileirão 1971: "+36 pts na época" (12 × peso 3), não +12. Posições e distâncias já eram na época. Cabeçalho, galeria, composição e pontos por década continuam com os pontos de hoje (descrevem o ranking atual), e o texto dessas seções diz "pontos de hoje"/"pts hoje" para não sugerir o peso da época. A era de ouro tem regra própria (item 7).
5. **Galeria de títulos:** por competição, títulos/vices/semifinais com os anos, destacando bi/tri seguidos; estaduais e torcida.
6. **De onde vêm os pontos:** composição dos pontos por competição e extras (barra 100%) e pontos conquistados por década.
7. **Era de ouro:** a janela de 10 anos com mais pontos conquistados, com os títulos dela. *Pedido do autor (2026-12-01):* a janela é escolhida **contando todos os anos com o mesmo peso** — a fórmula do usuário com o peso da época desligado (pontos, competições, sequências etc. iguais) —, para não puxar a era de ouro para as décadas recentes (com a fórmula padrão o Santos fica em 1959–1968 e o São Paulo em 1985–1994). Os títulos listados e os pontos mostrados são dessa mesma contagem, e o texto diz "contando todos os anos com o mesmo peso" ("pts na sua fórmula, sem peso da época").
8. **Rivais:** rival direto (clube com quem mais trocou de posição na história) e o retrospecto "anos à frente" contra ele; "No seu estado": mini-ranking dos clubes do mesmo estado.
9. **Seu time em outras fórmulas:** posição em variações da fórmula — a sua, a padrão do autor, sem peso da época, sem estaduais e torcida, só títulos (vices e semifinais valem 0), só competições nacionais, só internacionais — com a frase "Em N de 7 fórmulas o seu time fica no top 3".

**Cadastro e uso:** seletor "Meu time do coração" (escudos) no topo; fica salvo no navegador (`armazenamento.js`, chave `mdb-time`); com um time escolhido aparece a aba "Meu time" ao lado de Ranking e Linha do tempo; dá para trocar ou remover. O time do coração ganha destaque discreto na tabela do ranking e entra entre os destaques padrão da linha do tempo. Tudo recalcula ao vivo com a fórmula do usuário; a aba ignora os filtros de competição e de período (história toda, todas as competições: os cartões do topo, a análise e as imagens de compartilhar usam essa mesma visão), e o filtro escolhido no Ranking continua ao voltar para ele.

**Dados novos:** coluna `estado` (UF) em `clubes.csv` para "No seu estado" (Atlético-MG MG, Athletico PR, Botafogo RJ, Corinthians SP, Cruzeiro MG, Flamengo RJ, Fluminense RJ, Grêmio RS, Internacional RS, Palmeiras SP, São Paulo SP, Santos SP, Vasco RJ); opcional para clubes novos.

**Fora desta etapa:** imagem de compartilhar do "Meu time" (próxima candidata), comparação lado a lado com qualquer clube, notificações.

## 10d. Lançamento (adicionada em 2026-12-01)

- **Prévia do link:** Open Graph e Twitter card em `index.html` (imagem 1200×630 `img/compartilhar-og.png`, endereço absoluto), favicon SVG + `.ico`, apple-touch-icon, manifesto e theme-color claro/escuro. Todos os links compartilhados (com `#f=`) têm a mesma prévia.
- **Primeira tela:** uma frase de abertura sob o título ("O ranking dos maiores clubes do Brasil pela fórmula do autor. Mude os pesos do seu jeito, veja o ranking mudar e compartilhe.") com o link "Como funciona?"; subtítulo "Ranking de 1959 a 2025 · Em uso: <nome da fórmula>". A fórmula padrão se chama **"Fórmula do autor (padrão)"**. No celular, "Minhas fórmulas…" e "Salvar fórmula" ficam atrás de um botão ⋯.
- **Como funciona** em linguagem simples, com o exemplo do resultado que mais valeu para o líder na fórmula do autor (`js/comoFunciona.js`).
- **Termos únicos** em todas as telas, imagens e documentos: "Peso da época", "Bônus por sequência", "Rebaixamento (para a Série B/C)" e "Temporada fora da Série A". Os identificadores internos não mudam.
- **Sobre os dados e o método** (`sobre.html`): o que é, os 13 clubes (e por que esses: os 12 "grandes" e o Athletico, único fora deles campeão brasileiro e continental), o que conta em cada competição, como os pontos são contados (e por que há totais negativos), torcida (Datafolha 2026, método e tabela), estaduais e o contato do autor por e-mail (nathanxc015@gmail.com), que também aparece no rodapé e na mensagem de base com erro.
- **4º cartão:** sem ninguém subindo em relação ao padrão, mostra o 4º colocado e a distância para o 3º.
- **Tabela:** o nome do clube é um botão com `aria-expanded`/`aria-controls` (nada de `aria-expanded` em `<tr>`); contas sem multiplicador mostram só o valor.
- **Tema escuro:** contorno claro sutil nos escudos. **404.html** em português.

## 10e. Lançamento, parte 2 (adicionada em 2026-12-02)

- **Carga em rede fraca:** aviso "Carregando o ranking…" na primeira tela e esqueleto do pódio, abas, filtros e tabela com as alturas reais (sem pulo quando os dados chegam); a dica de tocar/clicar no clube só aparece com a tabela. `modulepreload` dos módulos da primeira tela e `preload` dos CSV; Linha do tempo, Meu time, imagens de compartilhar e exemplo do "Como funciona" por `import()` no primeiro uso (falha mostra "Tentar de novo"). Logos de competição e escudos PNG com versões leves em WebP para a página; os originais ficam para o canvas. Medição (Fast 3G + CPU 4×, servidor local sem gzip): tabela visível de 7,5 s para 4,7 s; 897 KB/68 pedidos para 479 KB/51; CLS de 0,80 para 0,11.
- **Histórico:** cada aba é uma entrada (`#linha-do-tempo`, `#meu-time`; o Ranking sem hash) e abrir um clube também (no `history.state`): o voltar do Android volta para a aba anterior ou fecha o detalhe, e recarregar mantém aba e clube. Com um link de amigo aberto, o `#f=` continua no endereço com a aba e a visão.
- **Celular, fórmula:** enquanto o painel está na tela (e o ranking não), uma barra fixa no topo (respeitando a área segura) mostra o top 3 da visão, e o time do coração se estiver fora dele, com escudo, pontos e ▲▼ desde antes da última mudança (mudanças seguidas contam como uma), e "Ver ranking completo ↑". O campo em edição nunca fica atrás da barra. No desktop não aparece.
- **Celular, tabela:** colunas BR, LIB (sigla em texto), Outros (soma de Copa do Brasil, Sul-Americana, Mundial, estaduais e torcida) e Total, que somam; uma nota sob a tabela explica as siglas.
- **Meu time:** índice fixo (Evolução, Recordes, Momentos, Títulos, Pontos, Era de ouro, Rivais, Fórmulas) que rola até a seção e marca a atual; momentos decisivos mostram 3 e "Ver mais"; abertura de uma frase.

## 10f. Títulos de 1959/60 e Robertão de 1967/68 (adicionada em 2026-12-02)

*Pedido do autor, depois da revisão do lançamento (a página Sobre dizia "como a CBF reconhece" e a base contradizia: Palmeiras com 10 Brasileirões em vez de 12, Santos com 7 em vez de 8).* Pesquisa em pt.wikipedia.

- **Só os títulos que faltavam.** A base começa em **1959**, a 1ª Taça Brasil. 1959 e 1960 seguem a convenção dos outros anos de Taça Brasil (campeão, vice e os dois semifinalistas eliminados como 3º e 4º, na ordem da classificação final; clube não acompanhado fica vazio): `1959;;Santos;Grêmio;Vasco` (campeão: Bahia, não acompanhado) e `1960;Palmeiras;;Fluminense;`. O Robertão de 1967 (Palmeiras) e de 1968 (Santos) entra como **segunda linha do ano**, só com o campeão.
- **Anos repetidos.** `brasileirao.csv` aceita duas linhas só em 1967 e 1968 (no máximo duas); em qualquer outro ano, a repetição continua sendo erro. A conferência "duas posições" segue por linha. `sul_americana.csv` continua aceitando qualquer ano repetido.
- **Sequências.** O passo de título conta "campeão em alguma linha do ano N". Os dois títulos do Palmeiras em 1967 são dois eventos de passo 1 (o campeão de 1966 foi o Cruzeiro): o segundo não vira "bi" do primeiro. Em 1968 o Santos tem passo 1. Um título em 1967 seguido de outro em 1968 seria bi, normalmente.
- **Nomes.** Os eventos guardam a ordem da linha no ano (`edicao`); em 1967 e 1968 o Detalhe do ano diz "Campeão do Brasileirão (Taça Brasil)" e "(Robertão)". A galeria do Meu time mostra "1967 (2 títulos)" e a contagem 12.
- **Bahia fica fora.** Chegou a ser incluído como 14º clube, mas a fórmula do autor o deixava com −975 pts (quedas em sequência de 2003 a 2009). O autor decidiu manter os 13: o ponto de partida são os 12 "grandes" tradicionais, e o Athletico entrou pelo histórico recente e internacional (único fora dos 12 campeão brasileiro, 2001, e continental, Sul-Americana 2018 e 2021; 4 títulos desde 2000). A explicação está em `sobre.html`, "Por que esses 13 clubes?".
- `ferramentas/migrar_planilha.py` reproduz essas linhas (`BR_LINHAS_EXTRAS`, `BR_SEGUNDA_LINHA`), com as fontes em comentário.
- A linha do tempo tem 67 anos (1959–2025); os blocos continuam 7 (o mais antigo, 1956–1965); surge a década 1951–1960.

## 10g. Estaduais ano a ano (adicionada em 2026-12-02)

**Pedido do autor:** o impacto dos estaduais logo no início da linha do tempo (todos os títulos somados já em 1959) incomodava; os estaduais devem ser acompanhados ano a ano, como as outras competições, mas contando na plenitude.

**Abordagens consideradas:** (A, escolhida) um arquivo `estaduais.csv` com a história toda (`ano;campeoes`), de onde o site calcula sozinho o bloco de antes da base; (B) manter o total em `clubes.csv` e um arquivo só com os anos desde 1959 (dois lugares para manter, risco de divergir sem aviso); (C) os anos numa coluna de `clubes.csv` (célula enorme, difícil de editar no Excel).

**Regras (decisão do autor):**
- Contam todos os títulos estaduais até o último ano da base (2025). Os anteriores ao 1º ano da base (1959) entram como **bloco inicial sem ano**; os de 1959 em diante, **no ano da conquista**.
- Cada título vale os pontos por título da fórmula, **sem peso da época nem bônus por sequência**.
- Consequências: os estaduais com ano entram na linha do tempo (crescem a cada título), no Detalhe do ano ("Campeão Mineiro +1"), nos rankings por período (só os títulos do período; o bloco fica fora, como a torcida) e no "Só dentro do período" (que agora só desliga a torcida; o bloco entra só se o período começar no 1º ano da base). Não contam na contagem de títulos dos cartões/tabela, não fazem momento decisivo, não entram na lista de títulos da era de ouro nem nos marcadores do gráfico de evolução, e só viram exemplo da imagem "Minha fórmula" quando não há outro resultado.
- Na tabela, os estaduais ficam numa linha só do detalhamento ("50 estaduais (20 antes de 1959)"); na galeria do Meu time aparecem os anos.

**Dados:** `dados/estaduais.csv` (mantido à mão; `migrar_planilha.py` não gera nem toca nele), uma linha por ano desde 1906, com os campeões acompanhados de todos os estados; dois títulos no mesmo ano numa segunda linha (Flamengo 1979); títulos divididos para os dois (Mineiro 1956, Carioca 1907). Fonte: tabelas "por clube/equipe" dos artigos de cada estadual na Wikipédia em português (consultadas em 2026-12-02, 2026 excluído). Conferência com os totais antigos de `clubes.csv`: 12 de 13 iguais; o Athletico passou de 26 para 28 (Paranaenses de 2023 e 2024). A coluna `estaduais` saiu de `clubes.csv`; sem `estaduais.csv` (base antiga), ela ainda vale, toda como bloco sem ano.

**Ranking padrão (história toda):** igual, exceto o Athletico (−20 → −18).

## 10h. Ajustes finais do lançamento (adicionada em 2026-12-06)

1. **Ranking de qualquer ano.** Período "Um ano" na aba Ranking: a classificação ao fim do ano escolhido (1959 até o último), igual à coluna daquele ano na linha do tempo (base cortada no ano e peso da época contado a partir dele; `rankingDaVisao` e `baseAte` em `calculo.js`). Vale com o filtro de competição; torcida e o bloco de estaduais sem ano entram, como na história toda. No link: `visao=<competição>.ano.<ano>`.
2. **Comparar com outro ano.** "Comparar com" (na história toda e em "Um ano"): as setas da tabela, o 4º cartão ("Quem mais subiu em relação a 1975"), a legenda e a imagem de compartilhar passam a comparar com o ranking ao fim de outro ano, com a mesma fórmula e competição; o padrão continua a fórmula do autor. Não vai no link.
3. **Peso da época por competição.** Escolha "Iguais para todas" (como antes) ou "Por competição": pesos por período de 10 anos para Brasileirão, Libertadores, Copa do Brasil, Sul-Americana, Mundial e **estaduais** (`pesoHistorico.modo` e `pesoHistorico.pesosPorComp`). O alcance (títulos e rebaixamentos, ou tudo) vale igual. Padrão de cada competição = os pesos gerais padrão; estaduais = 1 em todos os períodos (trocar de modo não muda o ranking sozinho). O bloco de estaduais de antes da base vale sempre 1. Decisões do construtor: esses padrões e o bloco com peso 1.
4. **Fluminense (correção do autor):** a queda de 1996 foi anulada e sai; queda para a B em 1997 (−12 × peso 2 = −24); queda para a C em 1998 com o bônus por sequência (−24 × peso 2 × 2 = −96); 1999 é o ano do acesso (campeão da Série C, de volta à A em 2000) e, como nos outros anos de acesso, não tira pontos. Antes: queda em 1996 e uma temporada fora em 1997. 201 → 153 pts.

## 11. Decidido pelo autor

- Opção A (site estático + CSV), mínimo de dependências.
- Peso da época opcional, com alcance "títulos e rebaixamentos" ou "tudo"; peso por bloco de 10 anos contado da data atual para trás (operacionalizado como "última temporada da base").
- Pontos configuráveis por competição e posição, com o conjunto de posições da seção 5.2.
- ~~Relevância internacional configurável por clube.~~ Removida em 2026-12-02 (§5.6).
- Bônus por sequência opcional, alcance "títulos" ou "títulos e rebaixamentos"; rebaixamento em sequência = cair e não voltar no ano seguinte; tri mais bonificado que bi.
- Estaduais opcionais, contados pela quantidade de títulos.
- Filtro por período com modo "blocos" e modo "década real".
- Salvar sem cadastro (navegador) e compartilhar por link.
- Lançar com os 13 clubes da planilha, preparado para novos clubes.
- Migração copia a planilha como está; Fluminense 1996–1997 registrado como na planilha.
- Sequência de títulos por anos civis consecutivos.
- Visual chamativo com escudos dos clubes e logos das competições, tendo como modelo os sites do Canal do Canedo.
- Todas as propostas do designer nas conversas foram aprovadas.

## 12. Deixado ao construtor

- Estrutura de arquivos JS/CSS, paleta exata e nome do site, dentro das diretrizes da seção 10.
- Formato exato de codificação da configuração na URL (compacto e versionado).
- Parser de CSV próprio (tolerar `,` como separador também é bem-vindo).
- Testes do motor de cálculo (recomendado: casos com resultado conhecido, incluindo Cruzeiro 2019–2021 e sequências de títulos).
- Como apresentar a decomposição de pontos de cada clube.
