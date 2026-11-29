// Verificação da aba "Linha do tempo" (gráfico de posições, régua de anos e corrida de barras) no Chromium.
// Uso: node testes/tela/linha.mjs  (sobe e derruba o próprio servidor na porta 8770)
import assert from 'node:assert/strict';
import { abrir, linhas, rodar } from './apoio.mjs';

const aba = (page, nome) => page.getByRole('tab', { name: nome });
const grafico = (page) => page.locator('#linha svg.lt-grafico');
const caminhos = (page) => grafico(page).locator('path[data-clube]');
const destacados = (page) => grafico(page).locator('path[data-clube].destaque').evaluateAll((ps) => ps.map((p) => p.dataset.clube).sort());
const caminhoDe = (page, clube) => grafico(page).locator(`path[data-clube="${clube}"]`).getAttribute('d');
const quadro = (page) => page.locator('#linha .lt-quadro');
const calculos = (page) => page.evaluate(() => performance.getEntriesByName('linha-do-tempo-calculada').length);
const focado = (page) => page.evaluate(() => {
  const a = document.activeElement;
  return a ? { tag: a.tagName, ...a.dataset } : null;
});
const periodoVisivel = (page) => page.locator('.pill[data-modo="tudo"]').isVisible();
const regua = (page) => page.locator('#linha input[data-acao="regua-ano"]');
const botaoCorrida = (page) => page.locator('#linha [data-acao="corrida"]');
const anuncioGrafico = (page) => page.locator('#linha .lt-anuncio');
const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

// Ano da régua, ano grande da corrida e ano marcado no gráfico (null se nenhum), lidos de uma vez.
const anos = (page) => page.evaluate(() => ({
  regua: Number(document.querySelector('#linha input[data-acao="regua-ano"]').value),
  rotulo: Number(document.querySelector('#linha .cr-ano').textContent),
  grafico: document.querySelector('#linha .lt-marca-ano')?.textContent ?? null,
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

// Passa o mouse na fração `fx` da largura do gráfico (meio da altura).
async function passarMouse(page, fx) {
  const r = await grafico(page).boundingBox();
  await page.mouse.move(r.x + r.width * fx, r.y + r.height / 2);
}

async function verificarDesktop(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.goto(url);
  await linhas(page).first().waitFor();
  assert.equal(await aba(page, 'Ranking').getAttribute('aria-selected'), 'true', 'Ranking é a aba inicial');
  assert.equal(await page.locator('#linha').isVisible(), false, 'linha do tempo fechada no início');
  assert.equal(await calculos(page), 0, 'linha do tempo não é calculada com a aba fechada');

  await aba(page, 'Linha do tempo').click();
  await grafico(page).waitFor();
  assert.equal(await aba(page, 'Linha do tempo').getAttribute('aria-selected'), 'true');
  assert.equal(await aba(page, 'Ranking').getAttribute('aria-selected'), 'false');
  assert.equal(await page.locator('#ranking').isVisible(), false, 'tabela escondida');
  assert.equal(await page.locator('.card').count(), 4, 'cartões continuam');
  assert.equal(await periodoVisivel(page), false, 'botões de período escondidos na linha do tempo');
  assert.equal(await page.locator('.pill[data-comp="todas"]').isVisible(), true, 'filtro de competição continua');
  assert.equal(await caminhos(page).count(), 13, 'um caminho por clube');
  assert.deepEqual(await destacados(page), ['Flamengo', 'Palmeiras', 'São Paulo'], '3 primeiros destacados');
  assert.equal(await grafico(page).locator('.lt-fim').count(), 3, 'escudo no fim da linha dos destacados');
  const anos = await grafico(page).locator('text.lt-ano').allTextContents();
  assert.ok(anos.includes('1970') && anos.includes('2025'), `rótulos de ano (${anos.join(',')})`);
  assert.equal(await calculos(page), 1, 'calculada uma vez ao abrir a aba');
  assert.match(await page.locator('section.how').innerText(), /Linha do tempo[^.]*até aquele ano/, 'Como funciona explica a linha do tempo');

  // Legenda: Santos liga e desliga o destaque, e o foco fica no botão.
  const santos = page.locator('#linha .lt-legenda button[data-clube="Santos"]');
  assert.equal(await santos.getAttribute('aria-pressed'), 'false');
  await santos.click();
  assert.deepEqual(await destacados(page), ['Flamengo', 'Palmeiras', 'Santos', 'São Paulo'], 'Santos destacado');
  assert.equal(await santos.getAttribute('aria-pressed'), 'true');
  assert.deepEqual(await focado(page), { tag: 'BUTTON', clube: 'Santos' }, 'foco fica no botão da legenda');

  // Mouse no meio do gráfico: quadro com o ano e as posições dos destacados (sem anúncio para leitor de tela).
  assert.equal(await quadro(page).isVisible(), false, 'sem quadro antes de marcar um ano');
  assert.equal(await quadro(page).getAttribute('aria-live'), null, 'quadro não é região viva (muda a cada movimento do mouse)');
  const anuncioAntes = await anuncioGrafico(page).textContent();
  await passarMouse(page, 0.5);
  await quadro(page).waitFor();
  const texto = await quadro(page).innerText();
  assert.match(texto, /Ano (19|20)\d\d/, `quadro com o ano (${texto})`);
  for (const clube of ['São Paulo', 'Flamengo', 'Palmeiras', 'Santos']) {
    assert.match(texto, new RegExp(`${clube} — \\d+º \\(-?[\\d.,]+ pts\\)`), `posição de ${clube} no quadro`);
  }
  assert.equal(await grafico(page).locator('.lt-marca').count(), 1, 'linha vertical no ano marcado');
  const anoMeio = Number(/Ano (\d+)/.exec(texto)[1]);
  assert.ok(anoMeio >= 1985 && anoMeio <= 2000, `ano do meio do gráfico (${anoMeio})`);
  await passarMouse(page, 0.99);
  assert.match(await quadro(page).innerText(), /Ano 2025/, 'canto direito marca o último ano');
  assert.equal(await anuncioGrafico(page).textContent(), anuncioAntes, 'passar o mouse não anuncia');
  assert.equal(await calculos(page), 1, 'passar o mouse e mudar destaques não recalcula');

  // Teclado: setas com o gráfico focado andam um ano.
  await page.locator('#linha [data-acao="grafico"]').focus();
  await page.keyboard.press('ArrowLeft');
  assert.match(await quadro(page).innerText(), /Ano 2024/, 'seta para a esquerda volta um ano');
  assert.match(await anuncioGrafico(page).textContent(), /Ano 2024/, 'teclado anuncia o ano');
  assert.equal(await anuncioGrafico(page).getAttribute('aria-live'), 'polite');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  assert.match(await quadro(page).innerText(), /Ano 2025/, 'não passa do último ano');
  assert.deepEqual(await focado(page), { tag: 'DIV', acao: 'grafico' }, 'foco fica no gráfico');

  // Fórmula: campeão do Brasileirão a 50 muda alguma linha.
  const antes = await caminhos(page).evaluateAll((ps) => ps.map((p) => p.getAttribute('d')));
  const campeaoBR = page.locator('#formula-corpo input[data-caminho="pontos.br"][data-chave="campeao"]');
  await campeaoBR.fill('50');
  await campeaoBR.blur();
  const depois = await caminhos(page).evaluateAll((ps) => ps.map((p) => p.getAttribute('d')));
  assert.notDeepEqual(depois, antes, 'algum caminho muda com a fórmula');
  assert.equal(await calculos(page), 2, 'recalcula uma vez quando a fórmula muda');
  assert.equal(await caminhos(page).count(), 13);

  // Competição sem eventos nos primeiros anos.
  await page.locator('.pill[data-comp="cb"]').click();
  assert.equal(await caminhos(page).count(), 13, 'gráfico da Copa do Brasil');
  assert.ok(!(await caminhoDe(page, 'Santos')).includes('NaN'), 'sem NaN no caminho');
  assert.equal(await calculos(page), 3, 'recalcula ao trocar de competição');
  await page.locator('.pill[data-comp="todas"]').click();

  // Volta ao ranking: tabela inteira e período visível de novo.
  await aba(page, 'Ranking').click();
  assert.equal(await linhas(page).count(), 13, 'tabela de 13 linhas');
  assert.equal(await page.locator('#linha').isVisible(), false, 'linha do tempo escondida');
  assert.equal(await periodoVisivel(page), true, 'botões de período de volta');

  // Teclado nas abas: Enter abre e as setas trocam de aba.
  await aba(page, 'Ranking').focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await aba(page, 'Linha do tempo').getAttribute('aria-selected'), 'true', 'seta troca para a linha do tempo');
  assert.deepEqual(await focado(page), { tag: 'BUTTON', aba: 'linha' }, 'foco acompanha a aba');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await aba(page, 'Ranking').getAttribute('aria-selected'), 'true');
  await aba(page, 'Linha do tempo').focus();
  await page.keyboard.press('Enter');
  assert.equal(await aba(page, 'Linha do tempo').getAttribute('aria-selected'), 'true', 'Enter abre a linha do tempo');
  await grafico(page).waitFor();
  assert.equal(await caminhos(page).count(), 13);

  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// Régua de anos e corrida de barras.
async function verificarCorrida(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.goto(url);
  await linhas(page).first().waitFor();
  await aba(page, 'Linha do tempo').click();
  await grafico(page).waitFor();

  assert.equal(await regua(page).getAttribute('min'), '1961', 'régua começa no primeiro ano');
  assert.equal(await regua(page).getAttribute('max'), '2025', 'régua termina no último ano');
  assert.deepEqual(await anos(page), { regua: 2025, rotulo: 2025, grafico: null }, 'régua no último ano, nada marcado no gráfico');
  assert.equal(await page.locator('#linha .cr-linha').count(), 13, '13 barras');
  assert.equal(await page.locator('#linha .cr-linha .escudo').count(), 13, 'escudo em cada barra');
  assert.match(await botaoCorrida(page).innerText(), /Ver a corrida/);

  // Arrastar a régua para 1965: Santos em 1º e linha vertical do gráfico em 1965.
  await moverRegua(page, 1965);
  assert.deepEqual(await anos(page), { regua: 1965, rotulo: 1965, grafico: '1965' }, 'régua marca 1965 no gráfico');
  await esperarAnimacoes(page);
  assert.equal((await ordemBarras(page))[0], 'Santos', 'Santos em 1º em 1965');
  assert.match(await quadro(page).innerText(), /Ano 1965/, 'quadro do gráfico em 1965');

  // O mouse no gráfico mostra outro ano só enquanto está lá; ao sair, volta ao ano da régua.
  await passarMouse(page, 0.99);
  assert.deepEqual(await anos(page), { regua: 1965, rotulo: 1965, grafico: '2025' }, 'mouse mostra o ano sob ele');
  await page.mouse.move(5, 5);
  assert.deepEqual(await anos(page), { regua: 1965, rotulo: 1965, grafico: '1965' }, 'ao sair, volta ao ano da régua');

  // Teclado na régua.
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
    assert.match(n.texto, /^-/, `número negativo (${n.texto})`);
    assert.ok(n.largura > 0 && n.largura <= 8, `barra mínima (${n.largura}px)`);
    assert.equal(n.cor, 'rgb(179, 38, 30)', 'número em vermelho (--neg)');
  }

  // Tocar: o ano avança e o botão vira "Pausar"; pausar para.
  await moverRegua(page, 1965);
  await botaoCorrida(page).click();
  assert.match(await botaoCorrida(page).innerText(), /Pausar/, 'botão diz Pausar durante a corrida');
  await esperar(2000);
  const tocando = await anos(page);
  assert.ok(tocando.rotulo >= 1968, `ano avançou (${JSON.stringify(tocando)})`);
  assert.equal(tocando.regua, tocando.rotulo, 'régua acompanha a corrida');
  assert.equal(tocando.grafico, String(tocando.rotulo), 'gráfico acompanha a corrida');
  assert.deepEqual(await focado(page), { tag: 'BUTTON', acao: 'corrida' }, 'foco fica no botão');
  await botaoCorrida(page).click();
  const parado = await anos(page);
  assert.match(await botaoCorrida(page).innerText(), /Ver a corrida/, 'botão volta a Ver a corrida');
  assert.match(await page.locator('#linha .cr-anuncio').textContent(), new RegExp(`${parado.rotulo}`), 'pausa anuncia o ano');
  await esperar(1000);
  assert.deepEqual(await anos(page), parado, 'pausada, o ano não muda');

  // Mudar a fórmula durante a corrida: para, sem erro, com os dados novos.
  await botaoCorrida(page).click();
  await esperar(500);
  const campeaoBR = page.locator('#formula-corpo input[data-caminho="pontos.br"][data-chave="campeao"]');
  await campeaoBR.fill('40');
  await campeaoBR.blur();
  const aposFormula = await anos(page);
  assert.match(await botaoCorrida(page).innerText(), /Ver a corrida/, 'corrida parada ao mudar a fórmula');
  assert.equal(await page.locator('#linha .cr-linha').count(), 13);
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
  assert.match(await botaoCorrida(page).innerText(), /Ver a corrida/);

  // Tocar a partir do último ano recomeça do primeiro.
  await regua(page).focus();
  await page.keyboard.press('End');
  assert.equal((await anos(page)).regua, 2025);
  await botaoCorrida(page).click();
  const recomeco = await anos(page);
  assert.ok(recomeco.rotulo <= 1962, `recomeça do primeiro ano (${JSON.stringify(recomeco)})`);
  await botaoCorrida(page).click();

  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// prefers-reduced-motion: sem botão de tocar e sem transição; a régua continua funcionando.
async function verificarSemMovimento(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 }, { reducedMotion: 'reduce' });
  await page.goto(url);
  await linhas(page).first().waitFor();
  await aba(page, 'Linha do tempo').click();
  await grafico(page).waitFor();
  assert.equal(await botaoCorrida(page).count(), 0, 'sem botão de tocar');
  await moverRegua(page, 1965);
  assert.deepEqual(await anos(page), { regua: 1965, rotulo: 1965, grafico: '1965' }, 'régua funciona');
  const duracao = await page.locator('#linha .cr-linha').first().evaluate((li) => getComputedStyle(li).transitionDuration);
  assert.equal(duracao, '0s', 'sem transição');
  assert.equal((await ordemBarras(page))[0], 'Santos');
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// Escudo provisório (clube sem imagem) no fim da linha: a sigla mantém a fonte do escudo.
async function verificarSiglaSemEscudo(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.route('**/dados/clubes.csv', async (rota) => {
    const resposta = await rota.fetch();
    await rota.fulfill({ response: resposta, body: (await resposta.text()).replace(';sao.svg', ';') });
  });
  await page.goto(url);
  await linhas(page).first().waitFor();
  await aba(page, 'Linha do tempo').click();
  await grafico(page).waitFor();
  const fonte = await grafico(page).locator('.lt-fim text').evaluate((t) => getComputedStyle(t).fontFamily);
  assert.match(fonte, /^"?Barlow Condensed/, `sigla com a fonte do escudo (${fonte})`);
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// Celular: o gráfico rola dentro da própria caixa e a página não rola para o lado.
function verificarCelular(largura) {
  return async (browser, url) => {
    const { contexto, page, erros } = await abrir(browser, { width: largura, height: 800 });
    await page.goto(url);
    await linhas(page).first().waitFor();
    await aba(page, 'Linha do tempo').click();
    await grafico(page).waitFor();
    const m = await page.evaluate(() => {
      const caixa = document.querySelector('#linha [data-acao="grafico"]');
      return { pagina: document.documentElement.scrollWidth, conteudo: caixa.scrollWidth, caixa: caixa.clientWidth };
    });
    assert.ok(m.pagina <= largura, `sem rolagem horizontal da página em ${largura}px (${JSON.stringify(m)})`);
    assert.ok(m.conteudo >= 640 && m.conteudo > m.caixa, `gráfico rola dentro da caixa (${JSON.stringify(m)})`);
    // Régua e barras cabem na largura, sem rolar.
    await moverRegua(page, 1994);
    const c = await page.evaluate(() => {
      const caixa = (s) => document.querySelector(s).getBoundingClientRect();
      const pts = [...document.querySelectorAll('#linha .cr-pts')].map((p) => p.getBoundingClientRect().right);
      return { pagina: document.documentElement.scrollWidth, barras: caixa('#linha .cr-barras').right, controles: caixa('#linha .cr-controles').right, pts: Math.max(...pts) };
    });
    assert.ok(c.pagina <= largura && c.barras <= largura && c.controles <= largura && c.pts <= largura, `corrida cabe em ${largura}px (${JSON.stringify(c)})`);
    // Toque num ano marca o ano.
    await grafico(page).scrollIntoViewIfNeeded();
    const r = await grafico(page).boundingBox();
    await page.mouse.click(r.x + 40, r.y + r.height / 2);
    await quadro(page).waitFor();
    assert.match(await quadro(page).innerText(), /Ano 19\d\d/);
    assert.deepEqual(erros, [], `sem erros de console em ${largura}px`);
    await contexto.close();
  };
}

// Toque perto da borda direita da caixa marca o ano sem rolar o gráfico (só teclado, régua e corrida levam o ano à vista).
async function verificarToqueNaBorda(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 360, height: 800 }, { hasTouch: true });
  await page.goto(url);
  await linhas(page).first().waitFor();
  await aba(page, 'Linha do tempo').click();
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
  // A régua continua levando o ano marcado à vista.
  await moverRegua(page, 2025);
  assert.ok(await rolagem() > 0, 'a régua leva o ano marcado à vista');
  await caixa.evaluate((c) => { c.scrollLeft = 0; });
  await moverRegua(page, 1961);
  assert.equal(await rolagem(), 0, 'ano inicial já está à vista');
  await moverRegua(page, 2025);
  assert.ok(await rolagem() > 0, 'a régua volta ao fim');
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

await rodar('linha', 8770, [verificarDesktop, verificarCorrida, verificarSemMovimento, verificarSiglaSemEscudo, verificarCelular(390), verificarCelular(360), verificarToqueNaBorda]);
