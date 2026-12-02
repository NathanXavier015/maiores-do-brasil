// Verificação da página "Sobre os dados e o método" no Chromium.
// Uso: node testes/tela/sobre.mjs  (sobe e derruba o próprio servidor na porta 8773)
import assert from 'node:assert/strict';
import { abrir, rodar } from './apoio.mjs';

const SECOES = ['O que é este site', 'Os clubes', 'O que conta em cada competição', 'Como os pontos são contados', 'Torcida',
  'Relevância internacional', 'Estaduais', 'Achou um erro ou tem uma sugestão?'];

async function verificar(browser, url, viewport, colorScheme) {
  const { contexto, page, erros } = await abrir(browser, viewport, { colorScheme });
  const falhas = [];
  page.on('requestfailed', (r) => falhas.push(r.url()));
  await page.goto(new URL('sobre.html', url).href);
  await page.waitForFunction(() => document.querySelectorAll('#lista-clubes li').length === 13);
  assert.equal(await page.locator('html').getAttribute('lang'), 'pt-BR');
  assert.deepEqual(await page.locator('main h2').allInnerTexts().then((t) => t.map((x) => x.toUpperCase())), SECOES.map((x) => x.toUpperCase()));
  const texto = await page.locator('main').innerText();
  assert.match(texto, /dados vão até a temporada 2025/i, 'último ano tirado da base');
  assert.match(texto, /13 clubes acompanhados pelo autor/);
  for (const t of ['Taça Brasil', 'Robertão', 'Copa Conmebol', 'Copa Mercosul', '1998', 'Intercontinental', 'Mundial de Clubes da FIFA',
    'Copa do Brasil:', 'desde 1989', 'Datafolha de julho de 2026', '2.004 entrevistas', 'Censo 2022', '203,1 milhões',
    'Margem de erro de 2 pontos percentuais', 'subjetiva', 'negativo', 'projeto de fã',
    'primeira Taça Brasil', 'Taça Brasil (1959–1968)', 'Robertão (1967–1970', 'unificação feita pela CBF em 2010',
    'a partir de 1971', 'Em 1998 e 1999 houve as duas', 'Merconorte', 'Copa Rio', 'população inteira, como aproximação',
    'Por que esses 13 clubes', 'campeão brasileiro (2001) e campeão de um torneio continental', 'pode crescer']) {
    assert.ok(texto.includes(t), `menciona "${t}"`);
  }
  assert.match(texto, /São Paulo \(1992, 1993 e 2005\)/, 'Mundiais tirados da base');
  assert.doesNotMatch(texto, /como a CBF reconhece|desde 1961/, 'nada de "desde 1961" nem da frase antiga');
  assert.match(texto, /desde 1959, ano da primeira Taça Brasil/, 'primeiro ano tirado da base');
  assert.equal(await page.locator('table.sobre-tabela tbody tr').count(), 13, 'tabela "Torcida usada no site"');
  // Contato: e-mail (link mailto e texto); Instagram e X como "acompanhe o autor".
  const contato = page.locator('#erro .contato');
  assert.match(await contato.innerText(), /Escreva para nathanxc015@gmail\.com/);
  assert.equal(await contato.locator('a').getAttribute('href'), 'mailto:nathanxc015@gmail.com');
  assert.equal(await page.locator('main a[href="https://www.instagram.com/nathanxavier015/"]').count(), 1);
  assert.equal(await page.locator('main a[href="https://x.com/natsxc"]').count(), 1);
  for (const href of ['https://www.lance.com.br/', 'https://www.jornalopcao.com.br/']) {
    assert.equal(await page.locator(`#torcida a[href^="${href}"]`).count(), 1, `reportagem ${href}`);
  }
  assert.equal(await page.getByRole('link', { name: 'Voltar ao ranking' }).getAttribute('href'), './');
  const largura = await page.evaluate(() => document.documentElement.scrollWidth);
  assert.ok(largura <= viewport.width, `sem rolagem horizontal (${largura})`);
  assert.deepEqual(erros, [], 'sem erros de console');
  assert.deepEqual(falhas, [], 'sem requisições com falha');
  await contexto.close();
}

// A página principal leva até aqui (abertura do "Como funciona" e rodapé).
async function verificarLinks(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.goto(url);
  await page.locator('#ranking tbody tr.row').first().waitFor();
  assert.ok(await page.locator('footer a[href="sobre.html"]').count() >= 1, 'link no rodapé');
  assert.equal(await page.locator('footer a[href="mailto:nathanxc015@gmail.com"]').count(), 1, 'e-mail no rodapé');
  await page.locator('#como-funciona a[href="sobre.html"]').click();
  await page.waitForURL(/sobre\.html$/);
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

await rodar('sobre', 8773, [
  (b, u) => verificar(b, u, { width: 390, height: 844 }, 'light'),
  (b, u) => verificar(b, u, { width: 1280, height: 900 }, 'dark'),
  verificarLinks,
]);
