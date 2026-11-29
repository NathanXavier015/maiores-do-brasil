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

const SECOES = ['Recordes', 'Momentos decisivos', 'Momentos difíceis', 'Galeria de títulos', 'De onde vêm os pontos', 'Era de ouro', 'Rivais', 'Em outras fórmulas'];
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

// A análise do Galo: posição igual à da tabela, seções na ordem, 7 fórmulas e recálculo ao vivo.
async function verificarAnalise(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await abrirPagina(page, url);
  await escolher(page, 'Galo');
  await painelMt(page).locator('[data-mt="posicao"]').waitFor();
  assert.deepEqual(await noMeuTime(page), await naTabela(page, 'Galo'), 'posição e pontos iguais aos da tabela');
  assert.deepEqual(await titulosSecoes(page), SECOES, 'seções na ordem');
  assert.equal(await painelMt(page).locator('.mt-formulas li').count(), 7, '7 fórmulas');
  assert.match(await painelMt(page).locator('.mt-formulas-frase').innerText(), /7 fórmulas o Galo fica no top 3/);
  assert.equal(await painelMt(page).locator('.mt-faixa [data-marca="melhor"]').count(), 1, 'mini-gráfico marca a melhor posição');
  assert.equal(await painelMt(page).locator('.mt-faixa [data-marca="pior"]').count(), 1, 'e a pior');
  const fatias = await painelMt(page).locator('.mt-barra [data-comp]').evaluateAll((els) => els.reduce((s, e) => s + parseFloat(e.style.width), 0));
  assert.ok(Math.abs(fatias - 100) < 0.5, `barra de composição soma 100% (${fatias})`);
  assert.ok(await painelMt(page).locator('.mt-momento').count() >= 1, 'momentos listados');
  assert.match(await painelMt(page).locator('.mt-momento').first().innerText(), /\dº → \dº|\dº/);
  // Momentos em pontos na época (peso daquele ano): o Brasileirão de 1971 do Galo vale 12 × peso 3 = 36.
  const m1971 = painelMt(page).locator('[data-secao="momentos"] .mt-momento', { hasText: '1971' });
  assert.match(await m1971.locator('.mt-mom-num small').innerText(), /^\+36 pts na época$/, 'Galo 1971: +36 pts na época');
  const numeros = await painelMt(page).locator('[data-secao="momentos"] .mt-mom-num small, [data-secao="dificeis"] .mt-mom-num small').allInnerTexts();
  for (const n of numeros) assert.match(n, /pts na época$/, `todo número dos momentos diz "na época" (${n})`);
  assert.match(await painelMt(page).locator('[data-secao="era"]').innerText(), /pts hoje, na sua fórmula/, 'era de ouro em pontos de hoje');
  await semLixo(page);

  // Campeão do Brasileirão = 50: a análise acompanha a tabela.
  const antes = await noMeuTime(page);
  const campo = page.locator('#formula-corpo input[data-caminho="pontos.br"][data-chave="campeao"]');
  await campo.fill('50');
  await campo.blur();
  await page.waitForFunction((t) => document.querySelector('#meu-time [data-mt="total"]')?.textContent.trim() !== t, antes.total);
  const depois = await noMeuTime(page);
  assert.notEqual(depois.total, antes.total, 'pontos atualizam');
  assert.deepEqual(depois, await naTabela(page, 'Galo'), 'e continuam iguais aos da tabela');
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
    for (const clube of ['Galo', 'São Paulo', 'Athletico']) {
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
      'export function contextoDaVisao(visao, base) {',
      'export function contextoDaVisao(visao, base) { (window.__visoes ||= []).push(visao);');
    await rota.fulfill({ response: resposta, body: corpo });
  });
  await abrirPagina(page, url);
  await page.locator('.pill[data-modo="blocos"]').click();
  await page.locator('select[data-periodo]').selectOption('1');
  await page.locator('.pill[data-comp="lib"]').click();
  await escolher(page, 'Galo');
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
  await escolher(page, 'Galo');
  await painelMt(page).locator('[data-mt="posicao"]').waitFor();
  assert.equal(await primeiro(), 'São Paulo', 'no Meu time os cartões mostram o ranking geral');
  assert.match(await page.locator('.card.p1 .big').innerText(), /812/);
  await page.locator('#aba-ranking').click();
  assert.equal(await page.locator('.pill[data-comp="lib"]').getAttribute('aria-pressed'), 'true', 'filtro lembrado no Ranking');
  assert.notEqual(await primeiro(), 'São Paulo');
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

await rodar('meutime', 8771, [verificarFluxo, verificarDialogo, verificarSalvoInexistente, verificarSemArmazenamento,
  verificarCelular(360), verificarAnalise, verificarVazios, verificarTemasELarguras, verificarCompartilharNaAba, verificarFiltroIgnorado]);
