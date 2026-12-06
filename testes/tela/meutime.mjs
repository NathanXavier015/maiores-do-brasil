// Verificação da escolha do time do coração e da aba "Meu time" no Chromium.
// Uso: node testes/tela/meutime.mjs  (sobe e derruba o próprio servidor na porta 8771)
import assert from 'node:assert/strict';
import { abrir, linhas, rodar } from './apoio.mjs';

const abas = (page) => page.locator('#abas [role="tab"]');
const nomesAbas = async (page) => (await abas(page).allTextContents()).map((t) => t.trim());
const controle = (page) => page.locator('[data-acao="meu-time"]');
const dialogo = (page) => page.getByRole('dialog', { name: 'Meu time do coração' });

async function abrirPagina(page, url) {
  await page.goto(url);
  await linhas(page).first().waitFor();
}

async function escolher(page, nome) {
  await controle(page).click();
  await dialogo(page).waitFor();
  await dialogo(page).locator(`button[data-clube="${nome}"]`).click();
  await dialogo(page).waitFor({ state: 'hidden' });
}

async function verificarFluxo(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await abrirPagina(page, url);
  assert.deepEqual(await nomesAbas(page), ['Ranking', 'Linha do tempo'], 'sem time: só duas abas');
  assert.equal(await page.locator('#meu-time').isVisible(), false);
  assert.equal(await page.locator('tr.row.meu').count(), 0, 'sem realce');

  await escolher(page, 'Atlético-MG');
  assert.deepEqual(await nomesAbas(page), ['Ranking', 'Linha do tempo', 'Meu time']);
  assert.equal(await page.locator('#aba-meu-time').getAttribute('aria-selected'), 'true', 'vai para a aba na primeira escolha');
  await page.locator('#meu-time').waitFor();
  assert.match(await page.locator('#meu-time h2').textContent(), /Atlético-MG/);
  assert.equal(await page.locator('#meu-time h2 .escudo').count(), 1, 'escudo no título');
  assert.equal(await page.evaluate(() => document.activeElement?.dataset?.acao), 'meu-time', 'foco volta ao controle');

  await page.locator('#aba-ranking').click();
  const galo = page.locator('#ranking tr.row[data-clube="Atlético-MG"]');
  assert.ok((await galo.getAttribute('class')).includes('meu'), 'linha do Atlético-MG realçada');
  assert.equal(await galo.locator('[aria-label="Seu time do coração"]').count(), 1, 'coração com aria-label');
  assert.equal(await page.locator('tr.row.meu').count(), 1);

  await page.locator('#aba-linha').click();
  // O código da Linha do tempo chega na primeira abertura da aba.
  await page.locator('#linha button[data-tp-clube="Atlético-MG"][aria-pressed="true"]').waitFor();
  assert.equal(await page.locator('#linha button[data-tp-clube="Atlético-MG"][aria-pressed="true"]').count(), 1, 'Atlético-MG entra nos destaques padrão');

  await page.reload();
  await page.locator('#abas').waitFor();
  await page.locator('#aba-meu-time').waitFor();
  assert.deepEqual(await nomesAbas(page), ['Ranking', 'Linha do tempo', 'Meu time'], 'continua depois de recarregar');
  assert.equal(await page.locator('#aba-linha').getAttribute('aria-selected'), 'true', 'recarregar mantém a aba');
  await page.locator('#aba-ranking').click();

  await controle(page).click();
  await dialogo(page).getByRole('button', { name: 'Remover' }).click();
  await dialogo(page).waitFor({ state: 'hidden' });
  assert.deepEqual(await nomesAbas(page), ['Ranking', 'Linha do tempo'], 'remover esconde a aba');
  await page.locator('#ranking tbody tr.row').first().waitFor();
  assert.equal(await page.locator('tr.row.meu').count(), 0);
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

async function verificarDialogo(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await abrirPagina(page, url);
  await controle(page).click();
  await dialogo(page).waitFor();
  await page.keyboard.press('Escape');
  await dialogo(page).waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => document.activeElement?.dataset?.acao), 'meu-time', 'Esc devolve o foco');
  assert.equal(await nomesAbas(page).then((l) => l.length), 2, 'Esc não escolhe nada');
  // Tab circula dentro do diálogo.
  await controle(page).click();
  await dialogo(page).waitFor();
  for (let i = 0; i < 80; i++) await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => !!document.activeElement.closest('dialog')), true, 'foco preso no diálogo');
  await page.keyboard.press('Escape');
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

async function verificarSalvoInexistente(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.addInitScript(() => localStorage.setItem('mdb-time', JSON.stringify('Clube Inexistente')));
  await abrirPagina(page, url);
  assert.deepEqual(await nomesAbas(page), ['Ranking', 'Linha do tempo']);
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// Quem tinha o time do coração salvo como "Galo" continua com ele, agora como Atlético-MG.
async function verificarTimeLegado(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.addInitScript(() => localStorage.setItem('mdb-time', JSON.stringify('Galo')));
  await abrirPagina(page, url);
  assert.deepEqual(await nomesAbas(page), ['Ranking', 'Linha do tempo', 'Meu time']);
  assert.ok((await page.locator('#ranking tr.row[data-clube="Atlético-MG"]').getAttribute('class')).includes('meu'), 'linha realçada');
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

async function verificarSemArmazenamento(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('bloqueado', 'SecurityError'); } });
  });
  await abrirPagina(page, url);
  await escolher(page, 'Atlético-MG');
  assert.deepEqual(await nomesAbas(page), ['Ranking', 'Linha do tempo', 'Meu time'], 'escolher funciona na sessão');
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

function verificarCelular(largura) {
  return async (browser, url) => {
    const { contexto, page, erros } = await abrir(browser, { width: largura, height: 800 });
    await abrirPagina(page, url);
    const larguraPagina = () => page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(await larguraPagina() <= largura, `sem rolagem lateral em ${largura}px`);
    await controle(page).click();
    await dialogo(page).waitFor();
    assert.ok(await larguraPagina() <= largura, `diálogo sem rolagem lateral em ${largura}px`);
    const caixa = await dialogo(page).boundingBox();
    assert.ok(caixa.x >= 0 && caixa.x + caixa.width <= largura, 'diálogo cabe na tela');
    await dialogo(page).locator('button[data-clube="Atlético-MG"]').click();
    await page.locator('#meu-time').waitFor();
    assert.ok(await larguraPagina() <= largura, `aba Meu time sem rolagem lateral em ${largura}px`);
    await page.locator('#aba-ranking').click();
    assert.ok(await larguraPagina() <= largura, `ranking com realce sem rolagem lateral em ${largura}px`);
    assert.deepEqual(erros, [], 'sem erros de console');
    await contexto.close();
  };
}

const SECOES = ['Evolução da pontuação', 'Recordes', 'Momentos decisivos', 'Momentos difíceis', 'Galeria de títulos', 'De onde vêm os pontos', 'Era de ouro', 'Rivais', 'Em outras fórmulas'];
const painelMt = (page) => page.locator('#meu-time');
const titulosSecoes = async (page) => (await painelMt(page).locator('h3').allTextContents()).map((t) => t.trim());
const naTabela = async (page, clube) => {
  await page.locator('#aba-ranking').click();
  const linha = page.locator(`#ranking tr.row[data-clube="${clube}"]`);
  const r = { posicao: (await linha.locator('td.pos').innerText()).trim(), total: (await linha.locator('td.tot').innerText()).trim() };
  await page.locator('#aba-meu-time').click();
  await painelMt(page).locator('[data-mt="posicao"]').waitFor();
  return r;
};
const noMeuTime = async (page) => ({
  posicao: (await painelMt(page).locator('[data-mt="posicao"]').innerText()).replace('º', '').trim(),
  total: (await painelMt(page).locator('[data-mt="total"]').innerText()).trim(),
});
const semLixo = async (page) => {
  const texto = await page.locator('body').innerText();
  assert.doesNotMatch(texto, /NaN|undefined|null|Infinity|\[object/, 'nenhum NaN/undefined no texto da página');
};
const larguraPagina = (page) => page.evaluate(() => document.documentElement.scrollWidth);

// A análise do Atlético-MG: posição igual à da tabela, seções na ordem, 7 fórmulas e recálculo ao vivo.
async function verificarAnalise(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await abrirPagina(page, url);
  await escolher(page, 'Atlético-MG');
  await painelMt(page).locator('[data-mt="posicao"]').waitFor();
  assert.deepEqual(await noMeuTime(page), await naTabela(page, 'Atlético-MG'), 'posição e pontos iguais aos da tabela');
  assert.deepEqual(await titulosSecoes(page), SECOES, 'seções na ordem');
  assert.equal(await painelMt(page).locator('.mt-formulas li').count(), 7, '7 fórmulas');
  assert.match(await painelMt(page).locator('.mt-formulas-frase').innerText(), /7 fórmulas o Atlético-MG fica no top 3/);
  assert.equal(await painelMt(page).locator('.mt-faixa [data-marca="melhor"]').count(), 1, 'mini-gráfico marca a melhor posição');
  assert.equal(await painelMt(page).locator('.mt-faixa [data-marca="pior"]').count(), 1, 'e a pior');
  const fatias = await painelMt(page).locator('.mt-barra [data-comp]').evaluateAll((els) => els.reduce((s, e) => s + parseFloat(e.style.width), 0));
  assert.ok(Math.abs(fatias - 100) < 0.5, `barra de composição soma 100% (${fatias})`);
  assert.ok(await painelMt(page).locator('.mt-momento').count() >= 1, 'momentos listados');
  assert.match(await painelMt(page).locator('.mt-momento').first().innerText(), /\dº → \dº|\dº/);
  // Momentos em pontos na época (peso daquele ano): o Brasileirão de 1971 do Atlético-MG vale 12 × peso 3 = 36.
  const m1971 = painelMt(page).locator('[data-secao="momentos"] .mt-momento', { hasText: '1971' });
  assert.match(await m1971.locator('.mt-mom-num small').innerText(), /^\+36 pts na época$/, 'Atlético-MG 1971: +36 pts na época');
  const numeros = await painelMt(page).locator('[data-secao="momentos"] .mt-mom-num small, [data-secao="dificeis"] .mt-mom-num small').allInnerTexts();
  for (const n of numeros) assert.match(n, /pts na época$/, `todo número dos momentos diz "na época" (${n})`);
  assert.match(await painelMt(page).locator('[data-secao="era"]').innerText(), /contando todos os anos com o mesmo peso[\s\S]*pts na sua fórmula, sem peso da época/, 'era de ouro sem peso histórico');
  await semLixo(page);

  // Campeão Brasileiro = 50: a análise acompanha a tabela.
  const antes = await noMeuTime(page);
  const campo = page.locator('#formula-corpo input[data-caminho="pontos.br"][data-chave="campeao"]');
  await campo.fill('50');
  await campo.blur();
  await page.waitForFunction((t) => document.querySelector('#meu-time [data-mt="total"]')?.textContent.trim() !== t, antes.total);
  const depois = await noMeuTime(page);
  assert.notEqual(depois.total, antes.total, 'pontos atualizam');
  assert.deepEqual(depois, await naTabela(page, 'Atlético-MG'), 'e continuam iguais aos da tabela');
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// Athletico: sem top 3, sem rivais do estado, sem Mundial — tudo com estado vazio legível.
async function verificarVazios(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await abrirPagina(page, url);
  await escolher(page, 'Athletico');
  await painelMt(page).locator('[data-mt="posicao"]').waitFor();
  assert.deepEqual(await titulosSecoes(page), SECOES, 'mesmas seções');
  const texto = await painelMt(page).innerText();
  assert.match(texto, /nunca entrou no top 3/i, 'recordes sem top 3');
  assert.match(texto, /único clube do PR/i, 'sem rivais do estado');
  assert.match(texto, /Em nenhuma das 7 fórmulas/i, 'nenhuma fórmula no top 3');
  assert.ok(await painelMt(page).locator('.mt-vazio').count() >= 2, 'estados vazios marcados');
  await semLixo(page);
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// Tema escuro e celular estreito para três perfis de clube, sem rolagem lateral.
async function verificarTemasELarguras(browser, url) {
  for (const [largura, colorScheme] of [[360, 'dark'], [390, 'light'], [1280, 'dark']]) {
    const { contexto, page, erros } = await abrir(browser, { width: largura, height: 800 }, { colorScheme });
    await abrirPagina(page, url);
    for (const clube of ['Atlético-MG', 'São Paulo', 'Athletico']) {
      await escolher(page, clube);
      if (await page.locator('#aba-meu-time').getAttribute('aria-selected') !== 'true') await page.locator('#aba-meu-time').click();
      await painelMt(page).locator('[data-mt="posicao"]').waitFor();
      assert.match(await painelMt(page).locator('h2').textContent(), new RegExp(clube));
      assert.ok(await larguraPagina(page) <= largura, `${clube} sem rolagem lateral em ${largura}px (${colorScheme})`);
      await semLixo(page);
    }
    assert.deepEqual(erros, [], 'sem erros de console');
    await contexto.close();
  }
}

// Compartilhar na aba Meu time: a imagem usa a história toda, como os cartões.
async function verificarCompartilharNaAba(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.route('**/js/imagem/resumo.js', async (rota) => {
    const resposta = await rota.fetch();
    const corpo = (await resposta.text()).replace(
      'export function contextoDaVisao(visao, base, comparadoA = null) {',
      'export function contextoDaVisao(visao, base, comparadoA = null) { (window.__visoes ||= []).push(visao);');
    await rota.fulfill({ response: resposta, body: corpo });
  });
  await abrirPagina(page, url);
  await page.locator('.pill[data-modo="blocos"]').click();
  await page.locator('select[data-periodo]').selectOption('1');
  await page.locator('.pill[data-comp="lib"]').click();
  await escolher(page, 'Atlético-MG');
  await painelMt(page).locator('[data-mt="posicao"]').waitFor();
  await page.getByRole('button', { name: 'Compartilhar', exact: true }).click();
  await page.getByRole('dialog', { name: 'Compartilhar ranking' }).waitFor();
  await page.waitForFunction(() => window.__visoes?.length > 0);
  assert.deepEqual(await page.evaluate(() => window.__visoes.at(-1)), { competicao: 'todas', modo: 'tudo', periodo: 0 },
    'no Meu time a imagem ignora competição e período');
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// A aba ignora o filtro de competição (história toda, todas as competições) sem desfazê-lo no Ranking.
async function verificarFiltroIgnorado(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await abrirPagina(page, url);
  const primeiro = async () => (await page.locator('.card.p1 .who').innerText()).trim();
  const geral = await primeiro();
  assert.equal(geral, 'São Paulo');
  await page.locator('.pill[data-comp="lib"]').click();
  assert.notEqual(await primeiro(), 'São Paulo', 'Libertadores muda o líder no Ranking');
  await escolher(page, 'Atlético-MG');
  await painelMt(page).locator('[data-mt="posicao"]').waitFor();
  assert.equal(await primeiro(), 'São Paulo', 'no Meu time os cartões mostram o ranking geral');
  assert.match(await page.locator('.card.p1 .big').innerText(), /773/);
  await page.locator('#aba-ranking').click();
  assert.equal(await page.locator('.pill[data-comp="lib"]').getAttribute('aria-pressed'), 'true', 'filtro lembrado no Ranking');
  assert.notEqual(await primeiro(), 'São Paulo');
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// "Evolução da pontuação": linha do total, barras do que mudou, período, dica, detalhe do ano, teclado e comparação.
const evo = (page) => page.locator('#meu-time [data-secao="evolucao"]');
const caixaEvo = (page) => evo(page).locator('.evo-caixa');
const dicaEvo = (page) => evo(page).locator('.evo-dica');
const painelEvo = (page) => evo(page).locator('.evo-detalhe');
// Centro da coluna de um ano (pela barra dele) e uma altura dentro do gráfico.
async function pontoDoAno(page, ano) {
  await caixaEvo(page).scrollIntoViewIfNeeded();
  const barra = await evo(page).locator(`g.evo-ano[data-ano="${ano}"] rect`).first().boundingBox();
  const caixa = await caixaEvo(page).boundingBox();
  return { x: barra.x + barra.width / 2, y: caixa.y + 140 };
}
const anoMarcado = (page) => evo(page).locator('.evo-ano-marcado').textContent();

async function verificarEvolucao(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await abrirPagina(page, url);
  await escolher(page, 'Atlético-MG');
  await caixaEvo(page).locator('svg').waitFor();
  assert.equal(await page.evaluate(() => document.querySelector('#meu-time .mt-cab').nextElementSibling.dataset.secao), 'evolucao',
    'logo depois do cabeçalho');
  assert.equal((await evo(page).locator('h3').first().textContent()).trim(), 'Evolução da pontuação');
  const anos = await evo(page).locator('select[data-evo-periodo="de"] option').count();
  assert.ok(anos >= 60, `um ano por opção (${anos})`);
  assert.equal(await evo(page).locator('g.evo-ano').count(), anos, 'um grupo por ano da base');
  assert.match(await evo(page).locator('.evo-intro').textContent(), /pontos na época.*Clique num ano para ver o que mudou/);
  assert.match(await caixaEvo(page).getAttribute('aria-label'), /^Pontuação do Atlético-MG de 1959 a \d{4}: de 24 a [\d.]+ pts; maior ganho em 2021, \+60/);
  assert.equal(await evo(page).locator('.evo-tabela tbody tr').count(), anos, 'tabela escondida com todos os anos');
  assert.deepEqual((await evo(page).locator('.evo-destaques li').allTextContents()).map((t) => t.replace(' (ver o que mudou)', '').replace('→', '').trim()),
    ['Maior ganho: 2021 (+60, Brasileirão + Copa do Brasil + Mineiro)', 'Ano mais difícil: 2005 (−36, rebaixamento)', 'O peso da época tirou 24 pts ao longo do período']);

  // Período: "Esta década" mostra só 2021 em diante; a contagem continua acumulada (o último total não muda).
  const fim = await evo(page).locator('.evo-fim').first().textContent();
  await evo(page).locator('[data-evo-preset="decada"]').click();
  assert.deepEqual(await evo(page).locator('g.evo-ano').evaluateAll((gs) => gs.map((g) => g.dataset.ano)), ['2021', '2022', '2023', '2024', '2025']);
  assert.equal(await evo(page).locator('[data-evo-preset="decada"]').getAttribute('aria-pressed'), 'true');
  assert.equal(await evo(page).locator('.evo-fim').first().textContent(), fim, 'janela não muda a contagem');
  await evo(page).locator('[data-evo-preset="tudo"]').click();
  assert.equal(await evo(page).locator('g.evo-ano').count(), anos);

  // Dica do mouse: aparece ao passar e some ao sair, com Esc e com um clique fora.
  const p1971 = await pontoDoAno(page, 1971);
  await page.mouse.move(p1971.x, p1971.y);
  await dicaEvo(page).waitFor();
  const dica = await dicaEvo(page).innerText();
  assert.match(dica, /1971/);
  assert.match(dica, /67 pts/);
  assert.match(dica, /\+36/);
  assert.match(dica, /Campeão Brasileiro/);
  await page.mouse.move(5, 5);
  await dicaEvo(page).waitFor({ state: 'hidden' });
  await page.mouse.move(p1971.x, p1971.y);
  await dicaEvo(page).waitFor();
  await page.keyboard.press('Escape');
  await dicaEvo(page).waitFor({ state: 'hidden' });

  // Clique num ano: abre o "Detalhe do ano" com os mesmos números; Esc fecha e devolve o foco ao gráfico.
  await page.mouse.click(p1971.x, p1971.y);
  await painelEvo(page).waitFor();
  assert.match(await painelEvo(page).locator('h3').textContent(), /Atlético-MG em 1971/);
  assert.equal((await painelEvo(page).locator('.ltd-parte h4 b').first().innerText()).trim(), '+36', 'conquistas de 1971: +36');
  assert.match(await painelEvo(page).locator('.ltd-soma').innerText(), /Variação \+36 pts/);
  assert.equal(await painelEvo(page).getAttribute('aria-labelledby'), 'evo-detalhe-titulo');
  assert.equal(await page.evaluate(() => !!document.activeElement.closest('.evo-detalhe')), true, 'foco no painel');
  assert.equal(await anoMarcado(page), '1971');
  await page.mouse.move(5, 5);
  await page.keyboard.press('Escape');
  await painelEvo(page).waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => document.activeElement?.dataset?.acao), 'evolucao', 'Esc devolve o foco ao gráfico');

  // Teclado: ← → Home End andam o ano marcado (com dica e anúncio); Enter abre o detalhe.
  await page.keyboard.press('ArrowRight');
  assert.equal(await anoMarcado(page), '1972');
  await dicaEvo(page).waitFor();
  assert.match(await dicaEvo(page).innerText(), /1972[\s\S]*Enter mostra o que mudou/);
  assert.match(await evo(page).locator('.evo-anuncio').textContent(), /^1972: 67 pts/);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await anoMarcado(page), '1970');
  await page.keyboard.press('Home');
  assert.equal(await anoMarcado(page), '1959');
  await page.keyboard.press('End');
  const ultimo = await anoMarcado(page);
  assert.equal(ultimo, String(1958 + anos));
  await page.keyboard.press('Enter');
  await painelEvo(page).waitFor();
  assert.match(await painelEvo(page).locator('h3').textContent(), new RegExp(`Atlético-MG em ${ultimo}`));
  await painelEvo(page).getByRole('button', { name: 'Fechar o detalhe do ano' }).click();
  await painelEvo(page).waitFor({ state: 'hidden' });
  await dicaEvo(page).waitFor({ state: 'hidden' });

  // Botão direito não marca o ano nem abre o detalhe.
  await page.mouse.click(p1971.x, p1971.y, { button: 'right' });
  await page.keyboard.press('Escape');
  assert.equal(await painelEvo(page).isHidden(), true, 'botão direito não abre o painel');
  assert.equal(await anoMarcado(page), ultimo);

  // Destaque clicável: abre o ano do maior ganho.
  await evo(page).locator('.evo-destaques button[data-evo-ano="2021"]').click();
  await painelEvo(page).waitFor();
  assert.match(await painelEvo(page).locator('h3').textContent(), /Atlético-MG em 2021/);
  assert.match(await painelEvo(page).locator('.ltd-soma').innerText(), /Variação \+60 pts/);
  await page.keyboard.press('Escape');

  // Comparar com: o rival direto vem primeiro; Cruzeiro desenha uma segunda linha, tracejada, com escudo na legenda.
  const comparar = evo(page).locator('select[data-evo-comparar]');
  assert.equal(await comparar.locator('option').first().textContent(), 'Ninguém');
  assert.match(await comparar.locator('optgroup[label="Sugestões"] option').first().textContent(), /rival direto/);
  assert.equal(await evo(page).locator('.evo-linha-comp').count(), 0);
  await comparar.selectOption('Cruzeiro');
  assert.equal(await evo(page).locator('.evo-linha-comp').count(), 1, 'segunda linha');
  assert.equal(await evo(page).locator('.evo-leg-clube').count(), 2);
  assert.match(await evo(page).locator('.evo-legenda').innerText(), /Cruzeiro/);
  await page.mouse.move(p1971.x, p1971.y);
  await dicaEvo(page).waitFor();
  assert.match(await dicaEvo(page).innerText(), /Cruzeiro: [\d.]+ pts/);
  await page.mouse.move(5, 5);

  // Fórmula nova: o gráfico acompanha (o último total é o do cabeçalho, igual ao da aba Ranking).
  const total = async () => (await evo(page).locator('.evo-fim').first().textContent()).replace(' pts', '');
  assert.equal(await total(), (await painelMt(page).locator('[data-mt="total"]').innerText()).trim());
  const antes = await total();
  const campo = page.locator('#formula-corpo input[data-caminho="pontos.br"][data-chave="campeao"]');
  await campo.fill('50');
  await campo.blur();
  await page.waitForFunction((t) => document.querySelector('#meu-time .evo-fim')?.textContent.replace(' pts', '') !== t, antes);
  assert.equal(await total(), (await painelMt(page).locator('[data-mt="total"]').innerText()).trim(), 'evolução acompanha a fórmula');
  assert.equal(await evo(page).locator('.evo-linha-comp').count(), 1, 'a comparação continua');
  await semLixo(page);
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// Celular: o gráfico rola dentro da própria caixa (a página não), começa nos anos recentes e o toque abre o detalhe.
function verificarEvolucaoCelular(largura, colorScheme) {
  return async (browser, url) => {
    const { contexto, page, erros } = await abrir(browser, { width: largura, height: 800 }, { colorScheme, hasTouch: true, isMobile: true });
    await abrirPagina(page, url);
    await escolher(page, 'Athletico');
    if (await page.locator('#aba-meu-time').getAttribute('aria-selected') !== 'true') await page.locator('#aba-meu-time').click();
    await caixaEvo(page).locator('svg').waitFor();
    assert.ok(await larguraPagina(page) <= largura, `sem rolagem lateral da página em ${largura}px`);
    const rolagem = await caixaEvo(page).evaluate((c) => ({ largura: c.scrollWidth, visivel: c.clientWidth, esquerda: c.scrollLeft }));
    assert.ok(rolagem.largura > rolagem.visivel, 'o gráfico rola dentro da caixa');
    assert.ok(rolagem.esquerda > 0, 'começa nos anos mais recentes');
    assert.match(await evo(page).locator('.evo-intro').textContent(), /Toque num ano/);
    const p = await pontoDoAno(page, 2024);
    await page.touchscreen.tap(p.x, p.y);
    await painelEvo(page).waitFor();
    assert.match(await painelEvo(page).locator('h3').textContent(), /Athletico em 2024/);
    assert.equal(await dicaEvo(page).isHidden(), true, 'o toque não deixa dica por cima');
    assert.ok(await larguraPagina(page) <= largura, `painel sem rolagem lateral em ${largura}px`);
    // Quem rolou de volta para os anos antigos continua lá depois de mexer na fórmula.
    await page.keyboard.press('Escape');
    await caixaEvo(page).evaluate((c) => { c.scrollLeft = 0; });
    const campo = page.locator('#formula-corpo input[data-caminho="pontos.br"][data-chave="campeao"]');
    const antes = await evo(page).locator('.evo-fim').first().textContent();
    await campo.fill('30');
    await campo.blur();
    await page.waitForFunction((t) => document.querySelector('#meu-time .evo-fim')?.textContent !== t, antes);
    assert.equal(await caixaEvo(page).evaluate((c) => c.scrollLeft), 0, 'a rolagem do gráfico continua nos anos antigos');
    await semLixo(page);
    assert.deepEqual(erros, [], 'sem erros de console');
    await contexto.close();
  };
}

// No computador o gráfico cabe na caixa (sem barra de rolagem nem anos escondidos), no primeiro desenho e depois
// de mudar a fórmula (que refaz a aba inteira).
function verificarEvolucaoSemSobra(largura) {
  return async (browser, url) => {
    const { contexto, page, erros } = await abrir(browser, { width: largura, height: 900 });
    await abrirPagina(page, url);
    await escolher(page, 'Atlético-MG');
    await caixaEvo(page).locator('svg').waitFor();
    const medir = () => caixaEvo(page).evaluate((c) => ({ largura: c.scrollWidth, visivel: c.clientWidth, esquerda: c.scrollLeft }));
    let m = await medir();
    assert.ok(m.largura <= m.visivel + 1, `${largura}px, primeiro desenho: gráfico cabe na caixa (${m.largura} > ${m.visivel})`);
    assert.equal(m.esquerda, 0, 'sem rolagem');
    const campo = page.locator('#formula-corpo input[data-caminho="pontos.br"][data-chave="campeao"]');
    const antes = await evo(page).locator('.evo-fim').first().textContent();
    await campo.fill('30');
    await campo.blur();
    await page.waitForFunction((t) => document.querySelector('#meu-time .evo-fim')?.textContent !== t, antes);
    m = await medir();
    assert.ok(m.largura <= m.visivel + 1, `${largura}px, depois da fórmula: gráfico cabe na caixa (${m.largura} > ${m.visivel})`);
    assert.equal(m.esquerda, 0, 'sem rolagem depois da fórmula');
    assert.deepEqual(erros, [], 'sem erros de console');
    await contexto.close();
  };
}

await rodar('meutime', 8771, [verificarFluxo, verificarDialogo, verificarSalvoInexistente, verificarTimeLegado, verificarSemArmazenamento,
  verificarCelular(360), verificarAnalise, verificarVazios, verificarTemasELarguras, verificarCompartilharNaAba, verificarFiltroIgnorado,
  verificarEvolucao, verificarEvolucaoCelular(360, 'dark'), verificarEvolucaoCelular(390, 'light'),
  verificarEvolucaoSemSobra(1280), verificarEvolucaoSemSobra(900)]);
