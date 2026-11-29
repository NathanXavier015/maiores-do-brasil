// Verificação da aba "Linha do tempo" (gráfico de posições) no Chromium.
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

  // Legenda: Santos liga e desliga o destaque, e o foco fica no botão.
  const santos = page.locator('#linha .lt-legenda button[data-clube="Santos"]');
  assert.equal(await santos.getAttribute('aria-pressed'), 'false');
  await santos.click();
  assert.deepEqual(await destacados(page), ['Flamengo', 'Palmeiras', 'Santos', 'São Paulo'], 'Santos destacado');
  assert.equal(await santos.getAttribute('aria-pressed'), 'true');
  assert.deepEqual(await focado(page), { tag: 'BUTTON', clube: 'Santos' }, 'foco fica no botão da legenda');

  // Mouse no meio do gráfico: quadro com o ano e as posições dos destacados.
  assert.equal(await quadro(page).isVisible(), false, 'sem quadro antes de marcar um ano');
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
  assert.equal(await calculos(page), 1, 'passar o mouse e mudar destaques não recalcula');

  // Teclado: setas com o gráfico focado andam um ano.
  await page.locator('#linha [data-acao="grafico"]').focus();
  await page.keyboard.press('ArrowLeft');
  assert.match(await quadro(page).innerText(), /Ano 2024/, 'seta para a esquerda volta um ano');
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

await rodar('linha', 8770, [verificarDesktop, verificarCelular(390), verificarCelular(360)]);
