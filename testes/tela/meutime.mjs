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

  await escolher(page, 'Galo');
  assert.deepEqual(await nomesAbas(page), ['Ranking', 'Linha do tempo', 'Meu time']);
  assert.equal(await page.locator('#aba-meu-time').getAttribute('aria-selected'), 'true', 'vai para a aba na primeira escolha');
  await page.locator('#meu-time').waitFor();
  assert.match(await page.locator('#meu-time h2').textContent(), /Galo/);
  assert.equal(await page.locator('#meu-time h2 .escudo').count(), 1, 'escudo no título');
  assert.equal(await page.evaluate(() => document.activeElement?.dataset?.acao), 'meu-time', 'foco volta ao controle');

  await page.locator('#aba-ranking').click();
  const galo = page.locator('#ranking tr.row[data-clube="Galo"]');
  assert.ok((await galo.getAttribute('class')).includes('meu'), 'linha do Galo realçada');
  assert.equal(await galo.locator('[aria-label="Seu time do coração"]').count(), 1, 'coração com aria-label');
  assert.equal(await page.locator('tr.row.meu').count(), 1);

  await page.locator('#aba-linha').click();
  assert.equal(await page.locator('#linha button[data-tp-clube="Galo"][aria-pressed="true"]').count(), 1, 'Galo entra nos destaques padrão');

  await page.reload();
  await page.locator('#abas').waitFor();
  await page.locator('#aba-meu-time').waitFor();
  assert.deepEqual(await nomesAbas(page), ['Ranking', 'Linha do tempo', 'Meu time'], 'continua depois de recarregar');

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

async function verificarSemArmazenamento(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('bloqueado', 'SecurityError'); } });
  });
  await abrirPagina(page, url);
  await escolher(page, 'Galo');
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
    await dialogo(page).locator('button[data-clube="Galo"]').click();
    await page.locator('#meu-time').waitFor();
    assert.ok(await larguraPagina() <= largura, `aba Meu time sem rolagem lateral em ${largura}px`);
    await page.locator('#aba-ranking').click();
    assert.ok(await larguraPagina() <= largura, `ranking com realce sem rolagem lateral em ${largura}px`);
    assert.deepEqual(erros, [], 'sem erros de console');
    await contexto.close();
  };
}

await rodar('meutime', 8771, [verificarFluxo, verificarDialogo, verificarSalvoInexistente, verificarSemArmazenamento,
  verificarCelular(360)]);
