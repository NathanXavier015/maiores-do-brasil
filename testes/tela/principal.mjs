// Verificação da página principal no Chromium (Playwright já instalado no ambiente).
// Uso: node testes/tela/principal.mjs  (sobe e derruba o próprio servidor na porta 8765)
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const RAIZ = fileURLToPath(new URL('../../', import.meta.url));
const PORTA = 8765;
const URL_PAGINA = `http://localhost:${PORTA}/index.html`;

async function carregarPlaywright() {
  try {
    return await import('playwright');
  } catch {
    try {
      return createRequire(import.meta.url)('playwright');
    } catch {
      const caminho = execFileSync('node', ['-e', "console.log(require.resolve('playwright'))"], { cwd: '/tmp' }).toString().trim();
      return createRequire(caminho)(caminho);
    }
  }
}

async function esperarServidor() {
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(URL_PAGINA);
      if (r.status < 500) return;
    } catch { /* ainda subindo */ }
    await new Promise((ok) => setTimeout(ok, 100));
  }
  throw new Error('servidor não subiu');
}

const linhas = (page) => page.locator('#ranking tbody tr.row');
const nomeDa = (page, i) => linhas(page).nth(i).locator('td.club .nome').innerText();
const totalDa = (page, i) => linhas(page).nth(i).locator('td.tot').innerText();

async function abrir(browser, viewport) {
  const contexto = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await contexto.newPage();
  const erros = [];
  page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
  page.on('pageerror', (e) => erros.push(String(e)));
  return { contexto, page, erros };
}

async function verificarDesktop(browser) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.goto(URL_PAGINA);
  await linhas(page).first().waitFor();
  assert.equal(await linhas(page).count(), 13, '13 linhas no ranking');
  assert.equal(await nomeDa(page, 0), 'São Paulo');
  assert.equal(await totalDa(page, 0), '812');
  assert.equal(await nomeDa(page, 1), 'Flamengo');
  assert.equal(await page.locator('.card').count(), 4, 'quatro cartões');
  assert.match(await page.locator('h1').innerText(), /OS MAIORES DO BRASIL/i);
  assert.ok(await page.locator('aside#formula').count(), 'espaço do painel da fórmula');

  const aviso = page.getByText('Estaduais e torcida não têm ano, então ficam fora dos rankings por período.');
  assert.equal(await aviso.isVisible(), false, 'sem aviso de período em toda a história');

  await page.locator('.pill', { hasText: 'Libertadores' }).click();
  assert.equal(await nomeDa(page, 0), 'Palmeiras', 'Palmeiras lidera na Libertadores');

  await page.locator('.pill', { hasText: 'Todas' }).click();
  await page.locator('.pill', { hasText: 'Blocos de 10 anos' }).click();
  assert.equal(await aviso.isVisible(), true, 'aviso de período nos blocos');
  assert.equal(await page.getByLabel('Escolher período').isVisible(), true, 'seletor de bloco');
  await page.screenshot({ path: '/tmp/principal-desktop-blocos.png', fullPage: true });

  await page.locator('.pill', { hasText: 'Toda a história' }).click();
  await page.screenshot({ path: '/tmp/principal-desktop.png', fullPage: true });
  assert.deepEqual(erros, [], 'sem erros de console no desktop');
  await contexto.close();
}

async function verificarCelular(browser) {
  const { contexto, page, erros } = await abrir(browser, { width: 390, height: 844 });
  await page.goto(URL_PAGINA);
  await linhas(page).first().waitFor();
  assert.equal(await linhas(page).count(), 13);
  const largura = await page.evaluate(() => document.documentElement.scrollWidth);
  assert.ok(largura <= 390, `sem rolagem horizontal no celular (scrollWidth ${largura})`);
  for (const sigla of ['CB', 'SUL', 'MUN', 'EST', 'TOR']) {
    const th = page.locator('#ranking thead th', { hasText: sigla });
    assert.equal(await th.isVisible(), false, `coluna ${sigla} escondida no celular`);
  }
  assert.equal(await page.locator('#ranking thead th', { hasText: 'LIB' }).isVisible(), true);
  await page.screenshot({ path: '/tmp/principal-celular.png', fullPage: true });
  assert.deepEqual(erros, [], 'sem erros de console no celular');
  await contexto.close();
}

async function verificarBaseComErro(browser) {
  const { contexto, page } = await abrir(browser, { width: 1280, height: 900 });
  await page.route('**/dados/mundial.csv', (r) => r.fulfill({ status: 404, body: 'não encontrado' }));
  await page.goto(URL_PAGINA);
  const msg = page.getByText('A base de dados tem problemas e o ranking não pôde ser calculado. Avise o responsável pelo site.');
  await msg.waitFor({ timeout: 5000 });
  assert.equal(await linhas(page).count(), 0, 'sem tabela com base quebrada');
  await contexto.close();
}

const servidor = spawn('python3', ['-m', 'http.server', String(PORTA)], { cwd: RAIZ, stdio: 'ignore' });
let codigo = 0;
let browser;
try {
  await esperarServidor();
  const { chromium } = await carregarPlaywright();
  browser = await chromium.launch();
  await verificarDesktop(browser);
  await verificarCelular(browser);
  await verificarBaseComErro(browser);
  console.log('principal: OK');
} catch (e) {
  console.error('principal: FALHOU\n', e);
  codigo = 1;
} finally {
  await browser?.close();
  servidor.kill();
}
process.exit(codigo);
