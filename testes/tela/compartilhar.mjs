// Verificação de salvar e compartilhar fórmulas no Chromium.
// Uso: node testes/tela/compartilhar.mjs  (sobe e derruba o próprio servidor na porta 8767)
import assert from 'node:assert/strict';
import { abrir, linhas, rodar } from './apoio.mjs';

const painel = (page) => page.locator('#formula-corpo');
const campoBR = (page) => painel(page).locator('input[data-caminho="pontos.br"][data-chave="campeao"]');
const totalSP = (page) => page.locator('#ranking tr.row[data-clube="São Paulo"] td.tot').innerText();
const aviso = (page) => page.locator('#aviso');
const nomeCfg = (page) => page.locator('#nome-cfg').innerText();

async function novoContexto(browser, viewport = { width: 1280, height: 900 }) {
  const contexto = await browser.newContext({ viewport, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await contexto.newPage();
  const erros = [];
  page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
  page.on('pageerror', (e) => erros.push(String(e)));
  return { contexto, page, erros };
}

async function verificarLink(browser, url) {
  const { contexto, page, erros } = await novoContexto(browser);
  await page.goto(url);
  await linhas(page).first().waitFor();
  assert.equal(await page.getByText('Você está vendo a fórmula de um amigo').count(), 0, 'sem faixa fora de link');
  assert.equal(await nomeCfg(page), 'Padrão do autor');

  await campoBR(page).fill('50');
  assert.equal(await totalSP(page), '1.686');
  assert.equal(await nomeCfg(page), 'Minha fórmula (não salva)', 'editar muda o nome');
  assert.equal(page.url(), url, 'a URL não muda ao editar');

  await page.getByRole('button', { name: 'Compartilhar' }).click();
  await aviso(page).getByText('Link copiado').waitFor();
  assert.equal(await aviso(page).getAttribute('role'), 'status');
  const link = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(link, /#f=[A-Za-z0-9_-]+$/, 'link na área de transferência');
  await contexto.close();

  const outro = await novoContexto(browser);
  await outro.page.goto(link);
  await linhas(outro.page).first().waitFor();
  assert.equal(await totalSP(outro.page), '1.686', 'mesmo total do São Paulo no link');
  await outro.page.getByText('Você está vendo a fórmula de um amigo').waitFor();
  assert.equal(await nomeCfg(outro.page), 'Fórmula compartilhada');
  await outro.page.getByRole('button', { name: 'Usar como minha' }).click();
  assert.equal(await outro.page.getByText('Você está vendo a fórmula de um amigo').count(), 0, 'faixa some');
  await outro.page.getByLabel('Minhas fórmulas…').selectOption({ label: 'Padrão do autor' });
  assert.equal(await totalSP(outro.page), '812');
  assert.equal(await nomeCfg(outro.page), 'Padrão do autor');
  await outro.page.getByLabel('Minhas fórmulas…').selectOption({ label: 'Fórmula compartilhada' });
  assert.equal(await totalSP(outro.page), '1.686', 'salva como Fórmula compartilhada');
  assert.equal(await nomeCfg(outro.page), 'Fórmula compartilhada');
  await campoBR(outro.page).fill('40');
  assert.equal(await nomeCfg(outro.page), 'Fórmula compartilhada (alterada)');
  assert.deepEqual(outro.erros, [], 'sem erros de console');
  await outro.contexto.close();
  assert.deepEqual(erros, [], 'sem erros de console');
}

async function verificarCopiaFalha(browser, url) {
  const contexto = await browser.newContext({ viewport: { width: 1280, height: 900 } }); // sem permissão da área de transferência
  const page = await contexto.newPage();
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, get() { throw new Error('bloqueada'); } });
  });
  await page.goto(url);
  await linhas(page).first().waitFor();
  await campoBR(page).fill('50');
  await page.getByRole('button', { name: 'Compartilhar' }).click();
  const campo = page.locator('input[data-acao="link-manual"]');
  await campo.waitFor();
  assert.match(await campo.inputValue(), /#f=[A-Za-z0-9_-]+$/, 'link num campo selecionável');
  const antigo = await campo.inputValue();
  await campoBR(page).fill('40');
  assert.equal(await campo.count(), 1, 'campo continua aberto');
  assert.notEqual(await campo.inputValue(), antigo, 'campo mostra o link da fórmula atual, não o antigo');
  await contexto.close();
}

async function verificarIncompleto(browser, url) {
  const { contexto, page, erros } = await novoContexto(browser);
  await page.goto(`${url}#f=abc`);
  await linhas(page).first().waitFor();
  await aviso(page).getByText('Este link de fórmula está incompleto. Mostrando a fórmula padrão.').waitFor();
  assert.equal(await totalSP(page), '812');
  assert.equal(await page.getByText('Você está vendo a fórmula de um amigo').count(), 0);
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

async function verificarSalvar(browser, url) {
  const { contexto, page, erros } = await novoContexto(browser);
  page.on('dialog', () => assert.fail('nenhum alert/confirm/prompt'));
  await page.goto(url);
  await linhas(page).first().waitFor();
  await campoBR(page).fill('50');
  await page.getByRole('button', { name: 'Salvar fórmula' }).click();
  const nome = page.getByLabel('Nome da fórmula');
  assert.equal(await nome.inputValue(), 'Minha fórmula 1', 'nome sugerido');
  await nome.fill('Campeão vale mais');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await aviso(page).getByText('Salva neste navegador. Guarde o link de compartilhar como backup.').waitFor();
  assert.equal(await nomeCfg(page), 'Campeão vale mais');
  await campoBR(page).fill('45');
  assert.equal(await nomeCfg(page), 'Campeão vale mais (alterada)');

  await page.reload();
  await linhas(page).first().waitFor();
  assert.equal(await nomeCfg(page), 'Campeão vale mais (alterada)', 'estado atual lembrado');
  assert.equal(await campoBR(page).inputValue(), '45');
  const opcoes = await page.getByLabel('Minhas fórmulas…').locator('option').allInnerTexts();
  assert.ok(opcoes.includes('Padrão do autor') && opcoes.includes('Campeão vale mais'), `seletor: ${opcoes}`);
  await page.getByLabel('Minhas fórmulas…').selectOption({ label: 'Campeão vale mais' });
  assert.equal(await campoBR(page).inputValue(), '50');
  assert.equal(await nomeCfg(page), 'Campeão vale mais');
  await page.getByRole('button', { name: 'Restaurar padrão' }).click();
  assert.equal(await nomeCfg(page), 'Padrão do autor');
  assert.equal(await totalSP(page), '812');
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

async function verificarBloqueado(browser, url) {
  const { contexto, page, erros } = await novoContexto(browser);
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new Error('bloqueado'); } });
  });
  await page.goto(url);
  await linhas(page).first().waitFor();
  assert.equal(await totalSP(page), '812', 'ranking aparece sem armazenamento');
  await campoBR(page).fill('50');
  assert.equal(await totalSP(page), '1.686');
  await page.getByRole('button', { name: 'Salvar fórmula' }).click();
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await aviso(page).getByText('Este navegador não permite salvar. Use o link de compartilhar como backup.').waitFor();
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

await rodar('compartilhar', 8767, [verificarLink, verificarCopiaFalha, verificarIncompleto, verificarSalvar, verificarBloqueado]);
