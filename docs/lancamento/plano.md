# Plano de lançamento (go live)

Data: 2026-12-02 · Branch: `lancamento` (o `main` continua com o material original).

**Meta:** chegar a gente de fora do círculo do autor, de forma orgânica e pelo boca a boca. Sinal de sucesso nos primeiros 2 meses: ver estranhos postando prints e links do site.

**Decisões do autor:**
- Só polir o que já existe, sem modo de jogo novo.
- Lançar com a temporada 2026 na base.
- Tom neutro e confiável.
- Nome do autor em destaque, divulgação pelos perfis pessoais (X, Instagram e Reddit).
- De 1 a 3 horas por semana.

Os textos prontos para postar e responder estão em [textos.md](textos.md).

## Referência: o 7a0 ("Sete a Zero")

Jogo de navegador de um dev brasileiro anônimo, lançado em 3/6/2026, uma semana antes da Copa (7a0.com.br). A pessoa monta uma seleção com jogadores de Copas passadas e tenta ganhar os 7 jogos. Os jogos de "8-0" (formato de 48 seleções) são clones posteriores. O 7a0 se inspirou no 82-0, um jogo de NBA que viralizou nos mesmos dias. Os números divulgados (mais de 4 milhões de visualizações no post de lançamento, mais de 10 milhões de visitas) vêm de prints do próprio criador e não foram verificados.

O que levamos dele:
1. **Quem espalha é o print, não o link.** Cada um postou o próprio resultado. No nosso caso, o print é "o meu ranking" e "como ele foi gerado" (as duas imagens de compartilhar), e precisa se explicar sozinho para quem nunca viu o site.
2. **O debate já existe.** "Quem é o maior do Brasil" é discutido todo dia. A estratégia é entrar nesses debates, e não criar audiência do zero.
3. **Momento e resposta em público.** O jogo saiu no auge do assunto, e o criador corrigia e atualizava em público. Para um site neutro, corrigir rápido e às claras é o que gera confiança.

## Fase 0: produto

| # | Item | Situação |
|---|---|---|
| 1 | Base 2026: atualizar quando acabarem Brasileirão, Copa do Brasil, Libertadores, Sul-Americana e a Copa Intercontinental da FIFA de dezembro (ver [COMO_ATUALIZAR.md](../../COMO_ATUALIZAR.md)). Os anos do site se ajustam sozinhos a partir dos CSVs. | **Autor**, no fim da temporada |
| 1b | Mundial no Sobre: contam a Copa Intercontinental (1960–2004), o Mundial de Clubes da FIFA (2000 e 2005–2023) e a Copa Intercontinental da FIFA (desde 2024). O Mundial de 32 times (desde 2025) não entra. | Feito |
| 2 | Imagem do ranking com os 13 clubes, nos dois formatos: pódio e lista em duas colunas (4º a 8º e 9º a 13º). | Feito |
| 3 | Setas de posição em relação à fórmula padrão na imagem. Já existiam quando a fórmula muda; agora aparecem para os 13 clubes. | Feito |
| 4 | Legenda da imagem: "Meu ranking histórico, de 1959 a 2025" (ou "Meu ranking" nas visões por competição ou período). Texto que acompanha o compartilhamento: "Meu ranking dos maiores clubes do Brasil. Monte o seu: <link>". | Feito |
| 5 | Aviso no diálogo de compartilhar quando o site está aberto dentro do Instagram, Facebook, TikTok ou LinkedIn: salvar pode falhar, e o aviso explica como abrir no navegador. | Feito (falta o teste em aparelho real, abaixo) |
| 6 | Prévia do link: título "Quem é o maior clube do Brasil? Monte o seu ranking" e descrição nova. Título da aba com "Ranking dos maiores clubes do futebol brasileiro", que ajuda na busca do Google. | Feito |
| 7 | No celular, quem está na fórmula padrão vê "Ajustar fórmula" em destaque. Depois de mudar algo, o destaque passa para "Compartilhar". | Feito |
| 8 | Fontes dos resultados no Sobre (de onde vêm títulos e colocações). | **Autor**: dizer quais fontes usou |

Limite que fica: o link de um amigo sempre mostra a mesma prévia genérica (site estático). Quem carrega o ranking dele é a imagem.

### Teste manual antes do dia D (cerca de 30 min, num iPhone e num Android)

Para cada caso, abrir o site, mudar algo na fórmula, tocar em **Compartilhar** e testar "Compartilhar imagens", "Baixar imagens" e "Copiar link":

- [ ] Safari (iPhone) e Chrome (Android)
- [ ] Link aberto de dentro do Instagram (DM ou bio): o aviso aparece e as instruções funcionam
- [ ] Link aberto de dentro do X
- [ ] Link aberto de dentro do app do Reddit
- [ ] Link colado no WhatsApp: a prévia mostra o título novo (o WhatsApp guarda prévias antigas por um tempo; teste com `?v=2` no fim do link)

## Fase 1: dia D (logo depois da última decisão da temporada)

**Peças, preparadas uma vez (cerca de 3 horas):**
- **Vídeo da corrida de barras de 1959 a 2026.** Na aba Linha do tempo, gravar a tela do celular na vertical, com 30 a 45 segundos e sem música com direitos autorais. É o "print" do lançamento.
- **Imagem do ranking padrão de 2026** (botão Compartilhar), mais uma frase factual sobre o que mudou com 2026 (quem subiu, se o líder mudou).
- **Respostas prontas para as críticas previsíveis** (em [textos.md](textos.md)).

**Postagens:** Reddit (r/futebol), uma thread fixada no X e um Reel e um story no Instagram. No Reddit, responder a todos os comentários nas primeiras 24 horas.

## Fase 2: entrar nos debates (semanas seguintes, até 3 horas por semana)

- **X (cerca de 1 hora por semana):** buscar "maior clube do Brasil", "maior time do Brasil" e "maiores do Brasil" e responder aos debates que estão acontecendo com a imagem e o link, em tom informativo.
- **Contatos (cerca de 1 hora por semana, 3 a 5 por semana):** uma lista de 15 a 20 contas pequenas e médias: estatística e história do futebol, perfis de memória de cada clube (de preferência um por clube) e jornalistas de dados. Mandar uma DM curta com o vídeo e "pode usar à vontade, sem precisar me citar". Perfis gigantes e oficiais de clubes são tiros longos.
- **Janeiro é a segunda onda:** sem jogos, as páginas de futebol ficam sem pauta. Repetir o vídeo e os contatos.
- **Erro apontado:** corrigir rápido, agradecer em público e avisar quem apontou.

## Como acompanhar

Uma vez por semana, buscar `nathanxavier015.github.io/maiores-do-brasil` e "maiores do brasil" no X, no Instagram e no Reddit, e anotar os prints de desconhecidos. Sem estatísticas de acesso (tema adiado), essa é a medida.

## Riscos

- Navegador interno dos apps quebrando o compartilhamento: aviso feito, falta o teste manual.
- Erro de dado viralizando: corrigir rápido e em público.
- Acusação de clubismo: responder com o método e "monte a sua", sem discutir.
- Endereço longo do github.io, difícil de digitar a partir de um story: só fica registrado, porque o domínio próprio é um tema adiado.

## Como voltar ao material original

O `main` não foi tocado. Para publicar a versão de lançamento, fazer o merge de `lancamento` em `main`. Para descartar, basta não fazer o merge (ou apagar a branch).
