// Verificação da página principal no Chromium (Playwright já instalado no ambiente).
// Uso: node testes/tela/principal.mjs  (sobe e derruba o próprio servidor na porta 8765)
import assert from 'node:assert/strict';
import { abrir, linhas, rodar } from './apoio.mjs';

const nomeDa = (page, i) => linhas(page).nth(i).locator('td.club .nome').innerText();
const totalDa = (page, i) => linhas(page).nth(i).locator('td.tot').innerText();
const focado = (page) => page.evaluate(() => {
  const a = document.activeElement;
  return a ? { tag: a.tagName, ...a.dataset } : null;
});
const contexto = (page, classe) => page.locator(`.card.${classe} .ctx`).innerText();

async function verificarDesktop(browser, url) {
  const { contexto: ctx, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.goto(url);
  await linhas(page).first().waitFor();
  assert.equal(await linhas(page).count(), 13, '13 linhas no ranking');
  assert.equal(await nomeDa(page, 0), 'São Paulo');
  assert.equal(await totalDa(page, 0), '773');
  assert.equal(await nomeDa(page, 1), 'Palmeiras');
  assert.equal(await page.locator('.card').count(), 4, 'quatro cartões');
  assert.match(await page.locator('h1').innerText(), /OS MAIORES DO BRASIL/i);
  assert.ok(await page.locator('aside#formula').count(), 'espaço do painel da fórmula');

  const aviso = page.getByText('A torcida e os estaduais de antes do primeiro ano da base não têm ano, então ficam fora dos rankings por período.');
  assert.equal(await aviso.isVisible(), false, 'sem aviso de período em toda a história');

  await page.locator('.pill', { hasText: 'Libertadores' }).click();
  assert.equal(await nomeDa(page, 0), 'Palmeiras', 'Palmeiras lidera na Libertadores');
  assert.deepEqual(await focado(page), { tag: 'BUTTON', comp: 'lib' }, 'foco fica na pílula clicada');

  // Teclado: a pílula continua focada depois de redesenhar.
  await page.locator('.pill[data-comp="todas"]').focus();
  await page.keyboard.press('Enter');
  assert.equal(await nomeDa(page, 0), 'São Paulo');
  assert.deepEqual(await focado(page), { tag: 'BUTTON', comp: 'todas' }, 'foco fica na pílula após Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.press(' ');
  assert.deepEqual(await focado(page), { tag: 'BUTTON', comp: 'br' }, 'foco fica na pílula após Espaço');
  await page.locator('.pill[data-comp="todas"]').click();

  // Estaduais e torcida: os cartões não falam em "0 títulos".
  await page.locator('.pill', { hasText: 'Estaduais' }).click();
  assert.equal(await contexto(page, 'p1'), '50 títulos estaduais');
  assert.equal(await contexto(page, 'p3'), '43 títulos estaduais');
  await page.locator('.pill', { hasText: 'Torcida' }).click();
  assert.equal(await contexto(page, 'p1'), '45 mi de torcedores');
  assert.equal(await contexto(page, 'p3'), '14 mi de torcedores');
  await page.locator('.pill', { hasText: 'Todas' }).click();
  assert.match(await contexto(page, 'p1'), /^\d+ títulos nesta visão$/, 'títulos nesta visão nas demais visões');

  // Linha da tabela: o botão com o nome do clube abre o detalhamento (Enter/Espaço) e o foco fica nele.
  // aria-expanded fica no botão, nunca no <tr> (axe: aria-conditional-attr).
  assert.equal(await page.locator('#ranking tr[aria-expanded]').count(), 0, 'sem aria-expanded em <tr>');
  assert.equal(await page.locator('#ranking tr[tabindex]').count(), 0, 'linhas não são focáveis (o botão é)');
  const botao = linhas(page).nth(1).locator('button.abrir');
  assert.equal(await botao.getAttribute('aria-expanded'), 'false');
  await botao.focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#ranking tr.det').count(), 1, 'detalhamento aberto com Enter');
  assert.deepEqual(await focado(page), { tag: 'BUTTON', abrir: 'Palmeiras' }, 'foco fica no botão após Enter');
  const aberto = linhas(page).nth(1).locator('button.abrir');
  assert.equal(await aberto.getAttribute('aria-expanded'), 'true');
  const controla = await aberto.getAttribute('aria-controls');
  assert.equal(await page.locator(`#${controla}.det`).count(), 1, 'aria-controls aponta para o detalhamento');
  await page.keyboard.press(' ');
  assert.equal(await page.locator('#ranking tr.det').count(), 0, 'detalhamento fechado com Espaço');
  assert.deepEqual(await focado(page), { tag: 'BUTTON', abrir: 'Palmeiras' }, 'foco fica no botão após Espaço');
  assert.equal(await linhas(page).nth(1).locator('button.abrir').getAttribute('aria-expanded'), 'false');

  await page.locator('.pill', { hasText: 'Blocos de 10 anos' }).click();
  assert.equal(await aviso.isVisible(), true, 'aviso de período nos blocos');
  assert.equal(await page.getByLabel('Escolher período').isVisible(), true, 'seletor de bloco');
  await page.screenshot({ path: '/tmp/principal-desktop-blocos.png', fullPage: true });

  await page.locator('.pill', { hasText: 'Toda a história' }).click();
  await page.screenshot({ path: '/tmp/principal-desktop.png', fullPage: true });
  assert.deepEqual(erros, [], 'sem erros de console no desktop');
  await ctx.close();
}

// Cabeçalho da coluna de uma competição: selo de texto (chip) ou logo em imagem (alt = sigla).
const thDaColuna = (page, sigla) => {
  const ths = page.locator('#ranking thead th');
  return ths.filter({ hasText: new RegExp(`^${sigla}$`, 'i') }).or(ths.filter({ has: page.locator(`img[alt="${sigla}"]`) }));
};

async function verificarCelular(browser, url) {
  const { contexto: ctx, page, erros } = await abrir(browser, { width: 390, height: 844 });
  await page.goto(url);
  await linhas(page).first().waitFor();
  assert.equal(await linhas(page).count(), 13);
  const largura = await page.evaluate(() => document.documentElement.scrollWidth);
  assert.ok(largura <= 390, `sem rolagem horizontal no celular (scrollWidth ${largura})`);
  for (const sigla of ['CB', 'SUL', 'MUN', 'EST', 'TOR']) {
    const th = thDaColuna(page, sigla);
    assert.equal(await th.count(), 1, `coluna ${sigla} existe`);
    assert.equal(await th.isVisible(), false, `coluna ${sigla} escondida no celular`);
  }
  assert.equal(await thDaColuna(page, 'LIB').isVisible(), true);
  await page.screenshot({ path: '/tmp/principal-celular.png', fullPage: true });
  assert.deepEqual(erros, [], 'sem erros de console no celular');
  await ctx.close();
}

// 360px (Android mais comum): a tabela cabe na caixa e a coluna Total aparece inteira.
async function verificarCelular360(browser, url) {
  const { contexto: ctx, page, erros } = await abrir(browser, { width: 360, height: 740 });
  await page.goto(url);
  await linhas(page).first().waitFor();
  const medidas = await page.evaluate(() => {
    const caixa = document.getElementById('ranking');
    const tabela = caixa.querySelector('table');
    const th = [...tabela.querySelectorAll('thead th')].find((e) => e.textContent.trim() === 'Total');
    const r = th.getBoundingClientRect();
    const c = caixa.getBoundingClientRect();
    return { scroll: tabela.scrollWidth, caixa: caixa.clientWidth, thDir: r.right, thEsq: r.left, caixaDir: c.right, pagina: document.documentElement.scrollWidth };
  });
  assert.ok(medidas.scroll <= medidas.caixa, `tabela cabe na caixa (scrollWidth ${medidas.scroll} > clientWidth ${medidas.caixa})`);
  assert.ok(medidas.thDir <= medidas.caixaDir && medidas.thDir <= 360, `cabeçalho TOTAL inteiro visível (${JSON.stringify(medidas)})`);
  assert.ok(medidas.pagina <= 360, `sem rolagem horizontal da página (scrollWidth ${medidas.pagina})`);
  for (const sigla of ['BR', 'LIB', 'Total']) {
    const th = thDaColuna(page, sigla);
    assert.equal(await th.isVisible(), true, `coluna ${sigla} visível em 360px`);
  }
  assert.deepEqual(erros, [], 'sem erros de console em 360px');
  await ctx.close();
}

async function verificarBaseComErro(browser, url) {
  const { contexto: ctx, page } = await abrir(browser, { width: 1280, height: 900 });
  await page.route('**/dados/mundial.csv', (r) => r.fulfill({ status: 404, body: 'não encontrado' }));
  await page.goto(url);
  const msg = page.locator('.erro-base');
  await msg.waitFor({ timeout: 5000 });
  assert.equal(await msg.innerText(), 'A base de dados tem problemas e o ranking não pôde ser calculado. Por favor, avise escrevendo para nathanxc015@gmail.com.');
  assert.equal(await msg.locator('a').getAttribute('href'), 'mailto:nathanxc015@gmail.com', 'contato do autor');
  assert.equal(await linhas(page).count(), 0, 'sem tabela com base quebrada');
  assert.equal(await page.locator('#cartoes').isVisible(), false, 'cartões escondidos com base quebrada');
  await ctx.close();
}

// Clube fora de clubes.csv (Guarani) é só aviso: a página funciona e o ranking o ignora.
async function verificarClubeNaoAcompanhado(browser, url) {
  const { contexto: ctx, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.route('**/dados/brasileirao.csv', async (rota) => {
    const resposta = await rota.fetch();
    const texto = await resposta.text();
    assert.ok(texto.includes('\n1978;;Palmeiras;'), 'linha de 1978 com campeão vazio');
    await rota.fulfill({ response: resposta, body: texto.replace('\n1978;;Palmeiras;', '\n1978;Guarani;Palmeiras;') });
  });
  await page.goto(url);
  await linhas(page).first().waitFor({ timeout: 5000 });
  assert.equal(await linhas(page).count(), 13, '13 linhas, sem Guarani');
  assert.equal(await page.locator('#ranking tr.row[data-clube="Guarani"]').count(), 0);
  assert.equal(await nomeDa(page, 0), 'São Paulo');
  assert.equal(await totalDa(page, 0), '773', 'totais não mudam');
  assert.equal(await page.locator('.erro-base').count(), 0, 'sem mensagem de base com problema');
  assert.deepEqual(erros, [], 'sem erros de console');
  await ctx.close();
}

// Um ano: a classificação ao fim do ano escolhido; Comparar com: as setas e o 4º cartão passam a comparar com outro ano.
async function verificarUmAno(browser, url) {
  const { contexto: ctx, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.goto(url);
  await linhas(page).first().waitFor();
  assert.equal(await page.locator('#comparar-com').isVisible(), true, 'comparar na história toda');
  await page.locator('.pill[data-modo="ano"]').click();
  assert.equal(await page.locator('select[data-periodo]').inputValue(), '2025', 'começa no último ano');
  assert.equal(await totalDa(page, 0), '773', 'fim de 2025 = história toda');
  await page.selectOption('select[data-periodo]', '1985');
  assert.match(await page.locator('#subtitulo').innerText(), /^Ranking ao fim de 1985/);
  assert.equal(await nomeDa(page, 0), 'Santos', 'em 1985 o Santos liderava');
  assert.equal(await page.locator('.card.mv .lbl').innerText().then((t) => t.toUpperCase()), '4º LUGAR', 'fórmula padrão: sem "quem mais subiu"');
  assert.equal(await page.locator('#comparar-com option[value="1985"]').count(), 0, 'não compara o ano com ele mesmo');
  await page.selectOption('#comparar-com', '1975');
  assert.match(await page.locator('.card.mv .lbl').innerText(), /Quem mais subiu em relação a 1975/i);
  assert.match(await page.locator('#legenda-seta').innerText(), /ranking ao fim de 1975/);
  assert.ok(await page.locator('#ranking .delta.up, #ranking .delta.down').count() > 0, 'setas em relação a 1975');
  // Blocos e décadas não comparam: a linha some e as setas voltam à fórmula do autor.
  await page.locator('.pill[data-modo="blocos"]').click();
  assert.equal(await page.locator('#comparar-com').isVisible(), false);
  assert.match(await page.locator('#legenda-seta').innerText(), /fórmula padrão/);
  assert.deepEqual(erros, [], 'sem erros de console');
  await ctx.close();
}

await rodar('principal', 8765, [verificarUmAno, verificarDesktop, verificarCelular, verificarCelular360, verificarBaseComErro, verificarClubeNaoAcompanhado]);
