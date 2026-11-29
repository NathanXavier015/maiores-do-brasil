// Verificação da aba "Linha do tempo" (período, contagem, extras, líderes por época, tabela de posições,
// linhas, régua de anos e corrida de barras) no Chromium.
// Uso: node testes/tela/linha.mjs  (sobe e derruba o próprio servidor na porta 8770)
import assert from 'node:assert/strict';
import { abrir, linhas, rodar } from './apoio.mjs';

const aba = (page, nome) => page.getByRole('tab', { name: nome });
const tabela = (page) => page.locator('#linha table.tp');
const colunas = (page) => tabela(page).locator('thead th[data-ano]');
const celulas = (page) => tabela(page).locator('td[data-ano]').allTextContents();
const grafico = (page) => page.locator('#linha svg.gl-grafico');
const caminhos = (page) => grafico(page).locator('path[data-clube]');
const destacados = (page) => grafico(page).locator('path[data-clube].destaque').evaluateAll((ps) => ps.map((p) => p.dataset.clube).sort());
const destacadosTabela = (page) => tabela(page).locator('button.tp-clube[aria-pressed="true"]').evaluateAll((bs) => bs.map((b) => b.dataset.tpClube).sort());
const quadro = (page) => page.locator('#linha .lt-quadro');
const dica = (page) => page.locator('#linha .lt-dica');
const calculos = (page) => page.evaluate(() => performance.getEntriesByName('linha-do-tempo-calculada').length);
const focado = (page) => page.evaluate(() => {
  const a = document.activeElement;
  return a ? { tag: a.tagName, ...a.dataset } : null;
});
const periodoVisivel = (page) => page.locator('.pill[data-modo="tudo"]').isVisible();
const regua = (page) => page.locator('#linha input[data-acao="regua-ano"]');
const botaoCorrida = (page) => page.locator('#linha [data-acao="corrida"]');
const anuncioGrafico = (page) => page.locator('#linha .lt-anuncio');
const visao = (page, v) => page.locator(`#linha [data-visao="${v}"]`).click();
const preset = (page, id) => page.locator(`#linha [data-preset="${id}"]`).click();
const intervalo = (page) => page.evaluate(() => [...document.querySelectorAll('#linha [data-lt-periodo]')].map((s) => Number(s.value)));
const segmentos = (page) => page.locator('#linha .ld-seg').evaluateAll((ls) => ls.map((l) => l.dataset.dica));
const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

// Ano da régua, ano grande da corrida e ano marcado na visão aberta (null se nenhum), lidos de uma vez.
const anos = (page) => page.evaluate(() => ({
  regua: Number(document.querySelector('#linha input[data-acao="regua-ano"]').value),
  rotulo: Number(document.querySelector('#linha .cr-ano').textContent),
  grafico: document.querySelector('#linha .gl-marca-ano')?.textContent
    ?? document.querySelector('#linha table.tp th.tp-marcado')?.dataset.ano ?? null,
}));

// Arrasta a régua para um ano (valor + evento input, como faz o navegador ao arrastar).
const moverRegua = (page, ano) => regua(page).evaluate((el, v) => {
  el.value = String(v);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}, ano);

const esperarAnimacoes = (page) => page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));

// Clubes das barras na ordem em que aparecem na tela (de cima para baixo).
const ordemBarras = (page) => page.locator('#linha .cr-linha').evaluateAll((ls) => ls
  .map((li) => ({ clube: li.dataset.clube, y: li.getBoundingClientRect().top }))
  .sort((a, b) => a.y - b.y).map((x) => x.clube));

// Passa o mouse na fração `fx` da área de anos do gráfico (meio da altura).
async function passarMouse(page, fx) {
  const r = await grafico(page).boundingBox();
  const x0 = r.x + 142;
  const x1 = r.x + r.width - 142;
  await page.mouse.move(x0 + (x1 - x0) * fx, r.y + r.height / 2);
}

async function abrirAba(page, url) {
  await page.goto(url);
  await linhas(page).first().waitFor();
  await aba(page, 'Linha do tempo').click();
  await tabela(page).waitFor();
}

// Tabela de posições (visão padrão), período, contagem, extras e faixa de líderes.
async function verificarTabela(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.goto(url);
  await linhas(page).first().waitFor();
  const totalRanking = await linhas(page).first().locator('td.tot').innerText();
  assert.equal(await page.locator('#linha').isVisible(), false, 'linha do tempo fechada no início');
  assert.equal(await calculos(page), 0, 'linha do tempo não é calculada com a aba fechada');

  await aba(page, 'Linha do tempo').click();
  await tabela(page).waitFor();
  assert.equal(await aba(page, 'Linha do tempo').getAttribute('aria-selected'), 'true');
  assert.equal(await page.locator('#ranking').isVisible(), false, 'tabela do ranking escondida');
  assert.equal(await page.locator('.card').count(), 4, 'cartões continuam');
  assert.equal(await periodoVisivel(page), false, 'período do ranking escondido na linha do tempo');
  assert.equal(await page.locator('.pill[data-comp="todas"]').isVisible(), true, 'filtro de competição continua');
  assert.equal(await page.locator('#linha [data-visao="tabela"]').getAttribute('aria-pressed'), 'true', 'tabela é a visão padrão');
  assert.equal(await grafico(page).count(), 0, 'linhas não desenhadas com a tabela aberta');
  assert.equal(await tabela(page).locator('tbody tr').count(), 13, '13 linhas');
  assert.equal(await colunas(page).count(), 65, 'uma coluna por ano');
  assert.equal((await celulas(page)).length, 13 * 65, '13 × 65 células');
  assert.deepEqual(await destacadosTabela(page), ['Flamengo', 'Palmeiras', 'São Paulo'], '3 primeiros destacados');
  assert.deepEqual(await intervalo(page), [1961, 2025]);
  assert.equal(await page.locator('#linha [data-preset="tudo"]').getAttribute('aria-pressed'), 'true');
  assert.equal(await calculos(page), 1, 'calculada uma vez ao abrir a aba');
  assert.match(await page.locator('section.how').innerText(), /Linha do tempo[^.]*até aquele ano/, 'Como funciona explica a linha do tempo');
  const ordem = await tabela(page).locator('tbody tr').evaluateAll((trs) => trs.map((tr) => tr.dataset.clube));
  assert.equal(ordem[0], 'São Paulo', 'ordem do último ano');
  const rolagem = await page.locator('#linha .tp-caixa').evaluate((c) => ({ esq: c.scrollLeft, max: c.scrollWidth - c.clientWidth }));
  assert.ok(rolagem.max > 0 && rolagem.esq >= rolagem.max - 1, `começa no último ano (${JSON.stringify(rolagem)})`);

  // Faixa de líderes e fatos.
  assert.deepEqual(await segmentos(page), ['Flamengo liderou em 1961', 'Santos liderou de 1962 a 2002', 'São Paulo liderou de 2003 a 2025']);
  const fatos = await page.locator('#linha .ld-fato').allTextContents();
  assert.ok(fatos.length >= 2 && fatos.length <= 3, fatos.join(' | '));
  assert.equal(fatos[0], 'Santos liderou 1962–2002');
  await page.locator('#linha .ld-seg').nth(1).hover();
  assert.equal(await dica(page).innerText(), 'Santos liderou de 1962 a 2002', 'dica do trecho');

  // Dica da célula.
  await tabela(page).locator('tr[data-clube="Santos"] td[data-ano="2025"]').hover();
  assert.match(await dica(page).innerText(), /^Santos — \d+º em 2025 \([\d.,]+ pts\)$/, 'dica da célula');

  // Atalhos de período põem os anos nos seletores.
  await preset(page, '10');
  assert.deepEqual(await intervalo(page), [2016, 2025], 'últimos 10 anos');
  assert.equal(await colunas(page).count(), 10);
  const rotulosPresets = await page.locator('#linha [data-preset]').allTextContents();
  assert.deepEqual(rotulosPresets, ['Toda a história', 'Este século', 'Últimos 10 anos', 'Esta década'], 'atalhos de período');
  await preset(page, 'seculo');
  assert.deepEqual(await intervalo(page), [2001, 2025], 'este século (desde 2001)');
  assert.equal(await colunas(page).count(), 25);
  await preset(page, 'decada');
  assert.deepEqual(await intervalo(page), [2021, 2025], 'esta década (2021 em diante)');
  assert.equal(await colunas(page).count(), 5);
  assert.equal(await page.locator('#linha [data-preset="decada"]').getAttribute('aria-pressed'), 'true');
  await preset(page, 'tudo');
  assert.deepEqual(await intervalo(page), [1961, 2025]);

  // Período escolhido nos seletores, invertido: os anos são trocados.
  await page.selectOption('#linha [data-lt-periodo="de"]', '2019');
  await page.locator('#linha [data-lt-periodo="ate"]').focus();
  await page.selectOption('#linha [data-lt-periodo="ate"]', '2003');
  assert.deepEqual(await intervalo(page), [2003, 2019], 'de > até é trocado');
  assert.equal(await colunas(page).count(), 17, '17 colunas de 2003 a 2019');
  assert.equal(await page.locator('#linha [data-preset][aria-pressed="true"]').count(), 0, 'nenhum atalho com 2003–2019');
  assert.equal(await tabela(page).locator('tbody tr').count(), 13);
  assert.deepEqual(await focado(page), { tag: 'SELECT', ltPeriodo: 'ate' }, 'foco fica no seletor');

  // Estaduais: desligar muda alguma célula, e só na linha do tempo.
  const comEstaduais = await celulas(page);
  const chaveEst = page.locator('#linha input[data-lt-extra="est"]');
  assert.equal(await chaveEst.isChecked(), true, 'segue a fórmula (estaduais ligados)');
  await chaveEst.click();
  assert.equal(await chaveEst.isChecked(), false);
  assert.notDeepEqual(await celulas(page), comEstaduais, 'alguma posição muda sem estaduais');
  assert.match(await page.locator('#linha .lt-nota').innerText(), /Estaduais e torcida não têm ano/);
  await chaveEst.click();
  assert.deepEqual(await celulas(page), comEstaduais, 'religar volta ao que era');

  // Só dentro do período: estaduais e torcida (sem ano) desligam sozinhos; o Cruzeiro lidera 2003–2004.
  const chaveTor = page.locator('#linha input[data-lt-extra="tor"]');
  await page.locator('#linha [data-contagem="periodo"]').click();
  assert.equal(await page.locator('#linha [data-contagem="periodo"]').getAttribute('aria-pressed'), 'true');
  assert.equal(await chaveEst.isChecked(), false, 'só dentro do período desliga os estaduais');
  assert.equal(await chaveTor.isChecked(), false, 'só dentro do período desliga a torcida');
  assert.notDeepEqual(await celulas(page), comEstaduais, 'contagem só no período muda as posições');
  assert.deepEqual(await segmentos(page), ['Cruzeiro liderou de 2003 a 2004', 'São Paulo liderou de 2005 a 2019']);
  // O leitor pode religar: com estaduais e torcida, o Flamengo lidera 2003–2004.
  await chaveEst.click();
  await chaveTor.click();
  assert.equal(await chaveEst.isChecked(), true);
  assert.deepEqual(await segmentos(page), ['Flamengo liderou de 2003 a 2004', 'São Paulo liderou de 2005 a 2019']);
  await chaveTor.click();
  // Voltar aos pontos acumulados devolve o que a fórmula diz (ligados).
  await page.locator('#linha [data-contagem="acumulada"]').click();
  assert.equal(await chaveEst.isChecked(), true, 'acumulada volta aos estaduais da fórmula');
  assert.equal(await chaveTor.isChecked(), true, 'acumulada volta à torcida da fórmula');
  assert.deepEqual(await celulas(page), comEstaduais);
  // Clicar de novo na contagem já escolhida não mexe nas chaves.
  await chaveEst.click();
  await page.locator('#linha [data-contagem="acumulada"]').click();
  assert.equal(await chaveEst.isChecked(), false, 'contagem igual não muda as chaves');
  await chaveEst.click();

  // Nome do clube liga/desliga o destaque; o foco fica no botão.
  const santos = tabela(page).locator('button.tp-clube[data-tp-clube="Santos"]');
  await santos.click();
  assert.equal(await santos.getAttribute('aria-pressed'), 'true');
  assert.equal(await tabela(page).locator('tr.tp-destaque').count(), 4);
  assert.deepEqual(await focado(page), { tag: 'BUTTON', tpClube: 'Santos' }, 'foco fica no nome');
  assert.equal(await page.locator('#linha .lt-limite').isVisible(), false, 'limite de 5 só nas linhas');

  // Clique numa célula marca o ano (régua e coluna).
  await tabela(page).locator('tr[data-clube="Vasco"] td[data-ano="2010"]').click();
  assert.deepEqual(await anos(page), { regua: 2010, rotulo: 2010, grafico: '2010' }, 'célula marca o ano');
  assert.match(await dica(page).innerText(), /^Vasco — \d+º em 2010/);

  // Teclado: com a tabela focada, ← → Home End marcam o ano, mostram a dica e anunciam.
  const caixaTabela = page.locator('#linha .tp-caixa');
  assert.equal(await caixaTabela.getAttribute('role'), 'region');
  await page.mouse.move(5, 5); // mouse longe: a dica é a do teclado
  await caixaTabela.focus();
  await page.keyboard.press('ArrowRight');
  assert.deepEqual(await anos(page), { regua: 2011, rotulo: 2011, grafico: '2011' }, 'seta anda um ano na tabela');
  assert.equal(await dica(page).isVisible(), true, 'dica no ano marcado pelo teclado');
  assert.match(await dica(page).innerText(), /^São Paulo — \d+º em 2011 \([\d.,]+ pts\)$/, 'dica do primeiro destacado');
  assert.match(await anuncioGrafico(page).textContent(), /^Ano 2011: .*Santos \d+º/, 'anuncia as posições dos destacados');
  await page.keyboard.press('Home');
  assert.equal((await anos(page)).grafico, '2003', 'Home vai ao primeiro ano');
  await page.keyboard.press('End');
  assert.equal((await anos(page)).grafico, '2019', 'End vai ao último ano');
  assert.deepEqual(await focado(page), { tag: 'DIV', acao: 'tabela' }, 'foco fica na tabela');
  const pontosSr = await tabela(page).locator('tr[data-clube="Vasco"] td[data-ano="2010"] .vh').textContent();
  assert.match(pontosSr, /^º, -?[\d.,]+ pts$/, 'pontos em texto para leitor de tela');

  // O Ranking não muda com as opções da linha do tempo.
  await chaveEst.click();
  await aba(page, 'Ranking').click();
  assert.equal(await linhas(page).first().locator('td.tot').innerText(), totalRanking, 'estaduais da linha do tempo não mexem no ranking');
  await aba(page, 'Linha do tempo').click();
  assert.equal(await chaveEst.isChecked(), false, 'a escolha continua ao voltar');
  await chaveEst.click();

  // Fórmula: campeão do Brasileirão a 50 muda alguma célula e recalcula uma vez.
  const antes = await celulas(page);
  const n = await calculos(page);
  const campeaoBR = page.locator('#formula-corpo input[data-caminho="pontos.br"][data-chave="campeao"]');
  await campeaoBR.fill('50');
  await campeaoBR.blur();
  assert.notDeepEqual(await celulas(page), antes, 'alguma célula muda com a fórmula');
  assert.equal(await calculos(page), n + 1, 'recalcula uma vez quando a fórmula muda');

  // Toda a história (colunas estreitas): Home rola até 1961.
  await preset(page, 'tudo');
  await caixaTabela.focus();
  await page.keyboard.press('Home');
  const visivel = await page.evaluate(() => {
    const c = document.querySelector('#linha .tp-caixa').getBoundingClientRect();
    const th = document.querySelector('#linha th[data-ano="1961"]').getBoundingClientRect();
    return th.left >= c.left && th.right <= c.right;
  });
  assert.equal(visivel, true, 'Home traz 1961 à vista');

  // Competição sem eventos nos primeiros anos.
  await page.locator('.pill[data-comp="cb"]').click();
  assert.ok(!(await celulas(page)).some((c) => c.includes('NaN')), 'sem NaN na Copa do Brasil');
  await page.locator('.pill[data-comp="todas"]').click();

  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// Linhas: segmentos retos, rótulos nas duas pontas, destaques compartilhados com a tabela, mouse e teclado.
async function verificarLinhas(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await abrirAba(page, url);
  await visao(page, 'linhas');
  await grafico(page).waitFor();
  assert.equal(await tabela(page).isVisible(), false, 'tabela escondida');
  assert.equal(await caminhos(page).count(), 13, 'um caminho por clube');
  const ds = await caminhos(page).evaluateAll((ps) => ps.map((p) => p.getAttribute('d')));
  for (const d of ds) assert.ok(!/[CQSAcqsa]/.test(d), `só segmentos retos (${d.slice(0, 40)}…)`);
  assert.deepEqual(await destacados(page), ['Flamengo', 'Palmeiras', 'São Paulo'], '3 primeiros destacados');
  assert.equal(await grafico(page).locator('.gl-rot.gl-ini.destaque').count(), 3, 'rótulo no começo de cada destacado');
  assert.equal(await grafico(page).locator('.gl-rot.gl-fim.destaque').count(), 3, 'rótulo no fim de cada destacado');
  const anosEixo = await grafico(page).locator('text.gl-ano').allTextContents();
  assert.ok(anosEixo.includes('1970') && anosEixo.includes('2025'), `rótulos de ano (${anosEixo.join(',')})`);
  const caixa = await page.locator('#linha .lt-caixa').evaluate((c) => ({ conteudo: c.scrollWidth, caixa: c.clientWidth }));
  assert.ok(caixa.conteudo <= caixa.caixa, `no desktop o gráfico cabe sem rolar (${JSON.stringify(caixa)})`);
  const altura = (await grafico(page).boundingBox()).height;
  assert.ok(altura >= 12 * 40, `alto: pelo menos 40 px por posição (${altura})`);

  // Legenda: Santos liga e desliga o destaque (compartilhado com a tabela).
  const santos = page.locator('#linha .lt-legenda button[data-clube="Santos"]');
  await santos.click();
  assert.deepEqual(await destacados(page), ['Flamengo', 'Palmeiras', 'Santos', 'São Paulo'], 'Santos destacado');
  assert.deepEqual(await focado(page), { tag: 'BUTTON', clube: 'Santos' }, 'foco fica no botão da legenda');
  await visao(page, 'tabela');
  assert.deepEqual(await destacadosTabela(page), ['Flamengo', 'Palmeiras', 'Santos', 'São Paulo'], 'destaques compartilhados');
  await visao(page, 'linhas');

  assert.match(await page.locator('#linha .lt-limite').innerText(), /Escolha até 5 clubes para comparar/, 'limite visível nas linhas');
  // Mais de 5: aviso, sem bloquear.
  for (const c of ['Grêmio', 'Galo']) await page.locator(`#linha .lt-legenda button[data-clube="${c}"]`).click();
  assert.equal((await destacados(page)).length, 6, 'pode passar de 5');
  assert.match(await page.locator('#linha .lt-limite.lt-alerta').innerText(), /com 6 destacados/);
  for (const c of ['Grêmio', 'Galo']) await page.locator(`#linha .lt-legenda button[data-clube="${c}"]`).click();

  // Mouse no meio: quadro com o ano e as posições dos destacados.
  assert.equal(await quadro(page).isVisible(), false, 'sem quadro antes de marcar um ano');
  const anuncioAntes = await anuncioGrafico(page).textContent();
  await passarMouse(page, 0.5);
  await quadro(page).waitFor();
  const texto = await quadro(page).innerText();
  for (const clube of ['São Paulo', 'Flamengo', 'Palmeiras', 'Santos']) {
    assert.match(texto, new RegExp(`${clube} — \\d+º \\(-?[\\d.,]+ pts\\)`), `posição de ${clube} no quadro`);
  }
  assert.equal(await grafico(page).locator('.gl-marca').count(), 1, 'linha vertical no ano');
  const anoMeio = Number(/Ano (\d+)/.exec(texto)[1]);
  assert.ok(anoMeio >= 1985 && anoMeio <= 2000, `ano do meio do gráfico (${anoMeio})`);
  await passarMouse(page, 1);
  assert.match(await quadro(page).innerText(), /Ano 2025/, 'canto direito marca o último ano');
  assert.equal(await anuncioGrafico(page).textContent(), anuncioAntes, 'passar o mouse não anuncia');

  // Teclado: setas com o gráfico focado andam um ano.
  await page.locator('#linha [data-acao="grafico"]').focus();
  await page.keyboard.press('ArrowLeft');
  assert.match(await quadro(page).innerText(), /Ano 2024/, 'seta para a esquerda volta um ano');
  assert.match(await anuncioGrafico(page).textContent(), /Ano 2024/, 'teclado anuncia o ano');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  assert.match(await quadro(page).innerText(), /Ano 2025/, 'não passa do último ano');
  assert.deepEqual(await focado(page), { tag: 'DIV', acao: 'grafico' }, 'foco fica no gráfico');

  // Período curto: pontos com a posição dentro e rótulos nas duas pontas.
  await page.mouse.move(5, 5);
  await preset(page, '10');
  assert.equal(await grafico(page).locator('.gl-ponto').count(), 4 * 10, 'um ponto por ano dos destacados');
  assert.equal(await grafico(page).locator('.gl-num').count(), 4 * 10, 'posição dentro dos pontos');
  assert.equal(await grafico(page).locator('.gl-rot.gl-ini.destaque').count(), 4);

  // Volta ao ranking e teclado nas abas.
  await aba(page, 'Ranking').click();
  assert.equal(await linhas(page).count(), 13, 'tabela de 13 linhas');
  assert.equal(await periodoVisivel(page), true, 'botões de período de volta');
  await aba(page, 'Ranking').focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await aba(page, 'Linha do tempo').getAttribute('aria-selected'), 'true', 'seta troca para a linha do tempo');
  assert.deepEqual(await focado(page), { tag: 'BUTTON', aba: 'linha' }, 'foco acompanha a aba');
  assert.equal(await caminhos(page).count(), 13, 'visão escolhida continua');

  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// Régua de anos e corrida de barras (com as linhas abertas) e corrida limitada ao período.
async function verificarCorrida(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await abrirAba(page, url);
  await visao(page, 'linhas');
  await grafico(page).waitFor();

  assert.equal(await regua(page).getAttribute('min'), '1961', 'régua começa no primeiro ano');
  assert.equal(await regua(page).getAttribute('max'), '2025', 'régua termina no último ano');
  assert.deepEqual(await anos(page), { regua: 2025, rotulo: 2025, grafico: null }, 'régua no último ano, nada marcado');
  assert.equal(await page.locator('#linha .cr-linha').count(), 13, '13 barras');
  assert.match(await botaoCorrida(page).innerText(), /Ver a corrida/);

  await moverRegua(page, 1965);
  assert.deepEqual(await anos(page), { regua: 1965, rotulo: 1965, grafico: '1965' }, 'régua marca 1965 no gráfico');
  await esperarAnimacoes(page);
  assert.equal((await ordemBarras(page))[0], 'Santos', 'Santos em 1º em 1965');

  await passarMouse(page, 1);
  assert.deepEqual(await anos(page), { regua: 1965, rotulo: 1965, grafico: '2025' }, 'mouse mostra o ano sob ele');
  await page.mouse.move(5, 5);
  assert.deepEqual(await anos(page), { regua: 1965, rotulo: 1965, grafico: '1965' }, 'ao sair, volta ao ano da régua');

  await regua(page).focus();
  await page.keyboard.press('ArrowRight');
  assert.deepEqual(await anos(page), { regua: 1966, rotulo: 1966, grafico: '1966' }, 'seta na régua anda um ano');
  assert.deepEqual(await focado(page), { tag: 'INPUT', acao: 'regua-ano' }, 'foco fica na régua');

  // Totais negativos: barra mínima e número em vermelho.
  await moverRegua(page, 1994);
  await esperarAnimacoes(page);
  const negativos = await page.locator('#linha .cr-linha:has(.cr-pts.cr-neg)').evaluateAll((ls) => ls.map((li) => ({
    texto: li.querySelector('.cr-pts').textContent,
    largura: li.querySelector('.cr-barra').getBoundingClientRect().width,
    cor: getComputedStyle(li.querySelector('.cr-pts')).color,
  })));
  assert.ok(negativos.length > 0, 'algum total negativo em 1994');
  for (const n of negativos) {
    assert.match(n.texto, /^-/);
    assert.ok(n.largura > 0 && n.largura <= 8, `barra mínima (${n.largura}px)`);
    assert.equal(n.cor, 'rgb(179, 38, 30)', 'número em vermelho (--neg)');
  }

  // Tocar e pausar.
  await moverRegua(page, 1965);
  await botaoCorrida(page).click();
  assert.match(await botaoCorrida(page).innerText(), /Pausar/);
  await esperar(2000);
  const tocando = await anos(page);
  assert.ok(tocando.rotulo >= 1968, `ano avançou (${JSON.stringify(tocando)})`);
  assert.equal(tocando.regua, tocando.rotulo, 'régua acompanha a corrida');
  assert.equal(tocando.grafico, String(tocando.rotulo), 'gráfico acompanha a corrida');
  await botaoCorrida(page).click();
  const parado = await anos(page);
  assert.match(await page.locator('#linha .cr-anuncio').textContent(), new RegExp(`${parado.rotulo}`), 'pausa anuncia o ano');
  await esperar(1000);
  assert.deepEqual(await anos(page), parado, 'pausada, o ano não muda');

  // Mudar a fórmula durante a corrida: para, sem timer órfão.
  await botaoCorrida(page).click();
  await esperar(500);
  const campeaoBR = page.locator('#formula-corpo input[data-caminho="pontos.br"][data-chave="campeao"]');
  await campeaoBR.fill('40');
  await campeaoBR.blur();
  const aposFormula = await anos(page);
  assert.match(await botaoCorrida(page).innerText(), /Ver a corrida/, 'corrida parada ao mudar a fórmula');
  await esperar(1200);
  assert.deepEqual(await anos(page), aposFormula, 'o ano não continua avançando sozinho');

  // Trocar de aba durante a corrida: para.
  await botaoCorrida(page).click();
  await esperar(500);
  await aba(page, 'Ranking').click();
  const aoSair = await anos(page);
  await esperar(1200);
  assert.deepEqual(await anos(page), aoSair, 'corrida parada ao trocar de aba');
  await aba(page, 'Linha do tempo').click();

  // Mudar o período durante a corrida: para e a régua fica no período.
  await botaoCorrida(page).click();
  await esperar(500);
  await preset(page, 'decada');
  assert.match(await botaoCorrida(page).innerText(), /Ver a corrida/, 'corrida parada ao mudar o período');
  assert.equal(await regua(page).getAttribute('min'), '2021', 'régua começa no período');
  assert.equal(await regua(page).getAttribute('max'), '2025', 'régua termina no período');
  const aposPeriodo = await anos(page);
  assert.equal(aposPeriodo.regua, 2025, 'ano fora do período deixa de valer');
  await esperar(1000);
  assert.deepEqual(await anos(page), aposPeriodo, 'sem timer órfão após mudar o período');

  // Corrida dentro do período: recomeça em 2021 e não passa de 2025.
  await botaoCorrida(page).click();
  const recomeco = await anos(page);
  assert.ok(recomeco.rotulo >= 2021 && recomeco.rotulo <= 2022, `recomeça no primeiro ano do período (${JSON.stringify(recomeco)})`);
  await esperar(2800);
  assert.equal((await anos(page)).rotulo, 2025, 'termina no último ano do período');
  assert.match(await botaoCorrida(page).innerText(), /Ver a corrida/, 'corrida terminou');
  assert.equal(await page.locator('#linha .cr-linha').count(), 13);

  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// prefers-reduced-motion: sem botão de tocar e sem transição; a régua continua funcionando.
async function verificarSemMovimento(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 }, { reducedMotion: 'reduce' });
  await abrirAba(page, url);
  assert.equal(await botaoCorrida(page).count(), 0, 'sem botão de tocar');
  await moverRegua(page, 1965);
  assert.deepEqual(await anos(page), { regua: 1965, rotulo: 1965, grafico: '1965' }, 'régua marca a coluna da tabela');
  const duracao = await page.locator('#linha .cr-linha').first().evaluate((li) => getComputedStyle(li).transitionDuration);
  assert.equal(duracao, '0s', 'sem transição');
  assert.equal((await ordemBarras(page))[0], 'Santos');
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// Escudo provisório (clube sem imagem) nos rótulos das linhas: a sigla mantém a fonte do escudo.
async function verificarSiglaSemEscudo(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.route('**/dados/clubes.csv', async (rota) => {
    const resposta = await rota.fetch();
    await rota.fulfill({ response: resposta, body: (await resposta.text()).replace(';sao.svg', ';') });
  });
  await abrirAba(page, url);
  await visao(page, 'linhas');
  await grafico(page).waitFor();
  const fonte = await grafico(page).locator('.gl-rot.destaque svg.escudo text').first().evaluate((t) => getComputedStyle(t).fontFamily);
  assert.match(fonte, /^"?Barlow Condensed/, `sigla com a fonte do escudo (${fonte})`);
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// Celular: tabela e gráfico rolam dentro das próprias caixas e a página não rola para o lado.
function verificarCelular(largura) {
  return async (browser, url) => {
    const { contexto, page, erros } = await abrir(browser, { width: largura, height: 800 });
    await abrirAba(page, url);
    const medir = (seletor) => page.evaluate((s) => {
      const caixa = document.querySelector(s);
      return { pagina: document.documentElement.scrollWidth, conteudo: caixa.scrollWidth, caixa: caixa.clientWidth };
    }, seletor);
    const t = await medir('#linha .tp-caixa');
    assert.ok(t.pagina <= largura, `tabela: sem rolagem horizontal da página em ${largura}px (${JSON.stringify(t)})`);
    assert.ok(t.conteudo > t.caixa, `tabela rola dentro da caixa (${JSON.stringify(t)})`);
    await preset(page, 'seculo');
    assert.ok((await medir('#linha .tp-caixa')).pagina <= largura, 'este século sem rolar a página');
    // Toque numa célula mostra a dica.
    const celula = tabela(page).locator('tr[data-clube="Santos"] td[data-ano="2010"]');
    await celula.scrollIntoViewIfNeeded();
    await celula.click();
    assert.match(await dica(page).innerText(), /^Santos — \d+º em 2010/);
    const d = await dica(page).boundingBox();
    assert.ok(d.x >= 0 && d.x + d.width <= largura, `dica dentro da tela (${JSON.stringify(d)})`);

    await visao(page, 'linhas');
    await grafico(page).waitFor();
    const g = await medir('#linha [data-acao="grafico"]');
    assert.ok(g.pagina <= largura, `linhas: sem rolagem horizontal da página em ${largura}px (${JSON.stringify(g)})`);
    assert.ok(g.conteudo > g.caixa, `gráfico rola dentro da caixa (${JSON.stringify(g)})`);
    await preset(page, 'tudo');
    assert.ok((await medir('#linha [data-acao="grafico"]')).pagina <= largura, 'toda a história sem rolar a página');
    // Régua e barras cabem na largura.
    await moverRegua(page, 1994);
    const c = await page.evaluate(() => {
      const caixa = (s) => document.querySelector(s).getBoundingClientRect();
      const pts = [...document.querySelectorAll('#linha .cr-pts')].map((p) => p.getBoundingClientRect().right);
      return { pagina: document.documentElement.scrollWidth, barras: caixa('#linha .cr-barras').right, controles: caixa('#linha .cr-controles').right, pts: Math.max(...pts) };
    });
    assert.ok(c.pagina <= largura && c.barras <= largura && c.controles <= largura && c.pts <= largura, `corrida cabe em ${largura}px (${JSON.stringify(c)})`);
    // Toque num ano do gráfico marca o ano.
    await page.locator('#linha .lt-caixa').evaluate((cx) => { cx.scrollLeft = 0; });
    await grafico(page).scrollIntoViewIfNeeded();
    const r = await grafico(page).boundingBox();
    await page.mouse.click(r.x + 100, r.y + r.height / 2);
    await quadro(page).waitFor();
    assert.match(await quadro(page).innerText(), /Ano 19\d\d/);
    assert.deepEqual(erros, [], `sem erros de console em ${largura}px`);
    await contexto.close();
  };
}

// Toque perto da borda direita da caixa marca o ano sem rolar o gráfico (só teclado, régua e corrida levam o ano à vista).
async function verificarToqueNaBorda(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 360, height: 800 }, { hasTouch: true });
  await abrirAba(page, url);
  await visao(page, 'linhas');
  await grafico(page).waitFor();
  const caixa = page.locator('#linha [data-acao="grafico"]');
  const rolagem = () => caixa.evaluate((c) => c.scrollLeft);
  await caixa.evaluate((c) => { c.scrollLeft = 0; });
  await caixa.scrollIntoViewIfNeeded();
  const r = await caixa.boundingBox();
  await page.touchscreen.tap(r.x + r.width - 20, r.y + r.height / 2);
  await quadro(page).waitFor();
  assert.match(await quadro(page).innerText(), /Ano 19\d\d/, 'toque marca um ano');
  assert.equal(await rolagem(), 0, 'toque perto da borda não rola a caixa');
  await moverRegua(page, 2025);
  assert.ok(await rolagem() > 0, 'a régua leva o ano marcado à vista');
  await caixa.evaluate((c) => { c.scrollLeft = 0; });
  await moverRegua(page, 1961);
  assert.equal(await rolagem(), 0, 'ano inicial já está à vista');
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// Dicas e quadro nunca ficam presos: passar o mouse mostra e sair esconde; clique/toque marca o ano, mas a dica some
// ao sair, com clique fora, com Esc e quando o ano muda pela régua ou pela corrida; teclado mostra só com o foco ali.
async function verificarDicasSoltas(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await abrirAba(page, url);
  const foraDaAba = () => page.locator('#linha .lt-intro').click();
  const caixaTabela = page.locator('#linha .tp-caixa');

  // Tabela: teclado mostra a dica; régua, Esc, clique fora e saída do foco escondem.
  await page.mouse.move(5, 5); // mouse longe: as dicas são as do teclado
  await caixaTabela.focus();
  await page.keyboard.press('ArrowLeft');
  assert.equal(await dica(page).isVisible(), true, 'teclado mostra a dica');
  await moverRegua(page, 1990);
  assert.equal(await dica(page).isVisible(), false, 'régua esconde a dica da tabela');
  await caixaTabela.focus();
  await page.keyboard.press('ArrowLeft');
  assert.equal(await dica(page).isVisible(), true);
  await page.keyboard.press('Escape');
  assert.equal(await dica(page).isVisible(), false, 'Esc esconde a dica');
  assert.equal((await anos(page)).grafico, '1989', 'Esc não desmarca o ano');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await dica(page).isVisible(), true);
  await foraDaAba();
  assert.equal(await dica(page).isVisible(), false, 'clique fora esconde a dica');
  await caixaTabela.focus();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Tab');
  assert.equal(await dica(page).isVisible(), false, 'tirar o foco da tabela esconde a dica');
  // Corrida com a dica aberta: a dica some e não volta enquanto a corrida anda.
  await caixaTabela.focus();
  await page.keyboard.press('ArrowLeft');
  await moverRegua(page, 1965);
  await botaoCorrida(page).click();
  await esperar(900);
  assert.equal(await dica(page).isVisible(), false, 'corrida não deixa dica aberta');
  await botaoCorrida(page).click();
  // Clique (mouse) numa célula: marca o ano; a dica some quando o mouse sai.
  await tabela(page).locator('tr[data-clube="Vasco"] td[data-ano="2010"]').click();
  assert.equal(await dica(page).isVisible(), true, 'mouse sobre a célula: dica');
  await page.mouse.move(5, 5);
  assert.equal(await dica(page).isVisible(), false, 'mouse saiu: sem dica');
  assert.equal((await anos(page)).grafico, '2010', 'o ano continua marcado');

  // Linhas: régua e corrida marcam o ano (linha vertical) sem abrir o quadro.
  await visao(page, 'linhas');
  await grafico(page).waitFor();
  await moverRegua(page, 1965);
  assert.equal(await grafico(page).locator('.gl-marca').count(), 1, 'régua marca o ano no gráfico');
  assert.equal(await quadro(page).isVisible(), false, 'régua não abre o quadro');
  await botaoCorrida(page).click();
  await esperar(900);
  assert.equal(await quadro(page).isVisible(), false, 'corrida não abre o quadro');
  await botaoCorrida(page).click();
  assert.equal(await quadro(page).isVisible(), false, 'pausar não abre o quadro');
  // Mouse: passa e mostra; clique marca; ao sair, o quadro some e o ano clicado fica marcado.
  await grafico(page).scrollIntoViewIfNeeded();
  await passarMouse(page, 0.3);
  assert.equal(await quadro(page).isVisible(), true, 'mouse sobre o gráfico: quadro');
  await page.mouse.down();
  await page.mouse.up();
  const clicado = (await anos(page)).regua;
  await page.mouse.move(5, 5);
  assert.equal(await quadro(page).isVisible(), false, 'mouse saiu depois do clique: sem quadro');
  assert.equal((await anos(page)).grafico, String(clicado), 'o ano clicado continua marcado');
  // Teclado: quadro com o foco no gráfico; Esc e saída do foco escondem.
  await page.locator('#linha [data-acao="grafico"]').focus();
  await page.keyboard.press('ArrowLeft');
  assert.equal(await quadro(page).isVisible(), true, 'teclado mostra o quadro');
  await page.keyboard.press('Escape');
  assert.equal(await quadro(page).isVisible(), false, 'Esc esconde o quadro');
  assert.equal((await anos(page)).grafico, String(clicado - 1), 'Esc não desmarca o ano');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await quadro(page).isVisible(), true);
  await page.keyboard.press('Tab');
  assert.equal(await quadro(page).isVisible(), false, 'tirar o foco do gráfico esconde o quadro');
  await page.locator('#linha [data-acao="grafico"]').focus();
  await page.keyboard.press('ArrowLeft');
  await moverRegua(page, 2000);
  assert.equal(await quadro(page).isVisible(), false, 'régua esconde o quadro do teclado');
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// Toque: tocar marca o ano e mostra a dica/quadro, que somem com toque fora, Esc ou régua.
async function verificarDicasNoToque(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 390, height: 800 }, { hasTouch: true });
  await abrirAba(page, url);
  const tocar = async (loc) => {
    await loc.scrollIntoViewIfNeeded();
    const r = await loc.boundingBox();
    await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
  };
  const tocarFora = () => tocar(page.locator('#linha .lt-intro'));
  await preset(page, 'seculo');
  const celula = tabela(page).locator('tr[data-clube="Santos"] td[data-ano="2010"]');
  await tocar(celula);
  assert.equal(await dica(page).isVisible(), true, 'toque na célula mostra a dica');
  await tocarFora();
  assert.equal(await dica(page).isVisible(), false, 'toque fora esconde a dica');
  await tocar(celula);
  await page.keyboard.press('Escape');
  assert.equal(await dica(page).isVisible(), false, 'Esc esconde a dica do toque');
  await tocar(celula);
  await moverRegua(page, 2015);
  assert.equal(await dica(page).isVisible(), false, 'régua esconde a dica do toque');
  // Faixa de líderes.
  await tocar(page.locator('#linha .ld-seg').first());
  assert.equal(await dica(page).isVisible(), true, 'toque no trecho mostra a dica');
  await tocarFora();
  assert.equal(await dica(page).isVisible(), false, 'toque fora esconde a dica do trecho');

  await visao(page, 'linhas');
  await grafico(page).waitFor();
  await tocar(page.locator('#linha [data-acao="grafico"]'));
  assert.equal(await quadro(page).isVisible(), true, 'toque no gráfico mostra o quadro');
  const marcado = (await anos(page)).grafico;
  await tocarFora();
  assert.equal(await quadro(page).isVisible(), false, 'toque fora esconde o quadro');
  assert.equal((await anos(page)).grafico, marcado, 'o ano tocado continua marcado');
  await tocar(page.locator('#linha [data-acao="grafico"]'));
  await moverRegua(page, 2003);
  assert.equal(await quadro(page).isVisible(), false, 'régua esconde o quadro do toque');
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

await rodar('linha', 8770, [verificarTabela, verificarLinhas, verificarCorrida, verificarDicasSoltas, verificarDicasNoToque,
  verificarSemMovimento, verificarSiglaSemEscudo,
  verificarCelular(390), verificarCelular(360), verificarToqueNaBorda]);
