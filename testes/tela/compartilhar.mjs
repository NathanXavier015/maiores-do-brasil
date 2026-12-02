// Verificação de salvar e compartilhar fórmulas no Chromium.
// Uso: node testes/tela/compartilhar.mjs  (sobe e derruba o próprio servidor na porta 8767)
import assert from 'node:assert/strict';
import { abrir, linhas, rodar } from './apoio.mjs';

const painel = (page) => page.locator('#formula-corpo');
const campoBR = (page) => painel(page).locator('input[data-caminho="pontos.br"][data-chave="campeao"]');
const totalSP = (page) => page.locator('#ranking tr.row[data-clube="São Paulo"] td.tot').innerText();
const aviso = (page) => page.locator('#aviso');
const nomeCfg = (page) => page.locator('#nome-cfg').innerText();

// "Compartilhar" abre o diálogo da imagem; "Copiar link" fecha o diálogo e copia como antes.
async function copiarLinkPeloDialogo(page) {
  await page.getByRole('button', { name: 'Compartilhar', exact: true }).click();
  const dialogo = page.getByRole('dialog', { name: 'Compartilhar ranking' });
  await dialogo.getByRole('button', { name: 'Copiar link' }).click();
  await dialogo.waitFor({ state: 'hidden' });
}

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
  assert.equal(await nomeCfg(page), 'Fórmula do autor (padrão)');

  await campoBR(page).fill('50');
  assert.equal(await totalSP(page), '1.647');
  assert.equal(await nomeCfg(page), 'Minha fórmula (não salva)', 'editar muda o nome');
  assert.equal(page.url(), url, 'a URL não muda ao editar');

  await copiarLinkPeloDialogo(page);
  await aviso(page).getByText('Link copiado').waitFor();
  assert.equal(await aviso(page).getAttribute('role'), 'status');
  const link = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(link, /#f=[A-Za-z0-9_-]+$/, 'link na área de transferência');
  await contexto.close();

  const outro = await novoContexto(browser);
  await outro.page.goto(link);
  await linhas(outro.page).first().waitFor();
  assert.equal(await totalSP(outro.page), '1.647', 'mesmo total do São Paulo no link');
  await outro.page.getByText('Você está vendo a fórmula de um amigo').waitFor();
  assert.equal(await nomeCfg(outro.page), 'Fórmula compartilhada');
  await outro.page.getByRole('button', { name: 'Usar como minha' }).click();
  assert.equal(await outro.page.getByText('Você está vendo a fórmula de um amigo').count(), 0, 'faixa some');
  assert.equal(new URL(outro.page.url()).hash, '', 'adotar tira o #f= da URL');
  await outro.page.reload();
  await linhas(outro.page).first().waitFor();
  assert.equal(await nomeCfg(outro.page), 'Fórmula compartilhada', 'depois de recarregar, continua a fórmula adotada');
  assert.equal(await totalSP(outro.page), '1.647');
  assert.equal(await outro.page.getByText('Você está vendo a fórmula de um amigo').count(), 0, 'sem faixa ao recarregar');
  await outro.page.getByLabel('Minhas fórmulas…').selectOption({ label: 'Fórmula do autor (padrão)' });
  assert.equal(await totalSP(outro.page), '773');
  assert.equal(await nomeCfg(outro.page), 'Fórmula do autor (padrão)');
  await outro.page.getByLabel('Minhas fórmulas…').selectOption({ label: 'Fórmula compartilhada' });
  assert.equal(await totalSP(outro.page), '1.647', 'salva como Fórmula compartilhada');
  assert.equal(await nomeCfg(outro.page), 'Fórmula compartilhada');
  await campoBR(outro.page).fill('40');
  assert.equal(await nomeCfg(outro.page), 'Fórmula compartilhada (alterada)');
  assert.deepEqual(outro.erros, [], 'sem erros de console');
  await outro.contexto.close();
  assert.deepEqual(erros, [], 'sem erros de console');
}

// Gera um link de compartilhar com o campeão do Brasileirão valendo `valor`; devolve o link e o total do São Paulo.
async function gerarLink(browser, url, valor) {
  const { contexto, page } = await novoContexto(browser);
  await page.goto(url);
  await linhas(page).first().waitFor();
  await campoBR(page).fill(String(valor));
  const total = await totalSP(page);
  await copiarLinkPeloDialogo(page);
  await aviso(page).getByText('Link copiado').waitFor();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  await contexto.close();
  return { link, total };
}

const faixaAmigo = (page) => page.getByText('Você está vendo a fórmula de um amigo');

async function verificarEditarLink(browser, url) {
  const { link } = await gerarLink(browser, url, 50);
  const { contexto, page, erros } = await novoContexto(browser);
  await page.goto(link);
  await linhas(page).first().waitFor();
  await faixaAmigo(page).waitFor();
  await campoBR(page).fill('40');
  assert.equal(new URL(page.url()).hash, '', 'editar a fórmula do amigo tira o #f= da URL');
  const total = await totalSP(page);
  await page.reload();
  await linhas(page).first().waitFor();
  assert.equal(await campoBR(page).inputValue(), '40', 'a edição continua depois de recarregar');
  assert.equal(await totalSP(page), total);
  assert.equal(await nomeCfg(page), 'Minha fórmula (não salva)');
  assert.equal(await faixaAmigo(page).count(), 0, 'sem faixa ao recarregar');
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

async function verificarAtalhoCelular(browser, url) {
  const { link } = await gerarLink(browser, url, 50);
  const { contexto, page, erros } = await novoContexto(browser, { width: 390, height: 844 });
  await page.goto(link);
  await linhas(page).first().waitFor();
  const atalho = page.getByRole('link', { name: 'Ajustar fórmula' });
  assert.ok(await atalho.getAttribute('data-acao'), 'atalho tem atributo data-*');
  await atalho.click();
  await page.waitForFunction(() => Math.abs(document.getElementById('formula').getBoundingClientRect().top) < 5);
  assert.equal(page.url(), link, 'o atalho não troca o #f= da URL');
  assert.equal(await faixaAmigo(page).count(), 1, 'continua mostrando a fórmula do amigo');
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

async function verificarDuasAdotadas(browser, url) {
  const a = await gerarLink(browser, url, 50);
  const b = await gerarLink(browser, url, 60);
  assert.notEqual(a.total, b.total);
  const { contexto, page, erros } = await novoContexto(browser);
  await page.goto(a.link);
  await linhas(page).first().waitFor();
  await page.getByRole('button', { name: 'Usar como minha' }).click();
  const segunda = await contexto.newPage(); // nova aba: a mesma página só com outro #f= não recarregaria
  await segunda.goto(b.link);
  await linhas(segunda).first().waitFor();
  await segunda.getByRole('button', { name: 'Usar como minha' }).click();
  assert.equal(await nomeCfg(segunda), 'Fórmula compartilhada 2', 'a segunda adotada ganha outro nome');
  const seletor = segunda.getByLabel('Minhas fórmulas…');
  const opcoes = await seletor.locator('option').allInnerTexts();
  assert.ok(opcoes.includes('Fórmula compartilhada') && opcoes.includes('Fórmula compartilhada 2'), `seletor: ${opcoes}`);
  await seletor.selectOption({ label: 'Fórmula compartilhada' });
  assert.equal(await totalSP(segunda), a.total, 'a primeira adotada não foi sobrescrita');
  await segunda.getByLabel('Minhas fórmulas…').selectOption({ label: 'Fórmula compartilhada 2' });
  assert.equal(await totalSP(segunda), b.total);
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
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
  await copiarLinkPeloDialogo(page);
  const campo = page.locator('input[data-acao="link-manual"]');
  await campo.waitFor();
  assert.match(await campo.inputValue(), /#f=[A-Za-z0-9_-]+$/, 'link num campo selecionável');
  await page.waitForTimeout(100); // depois do evento "close" do diálogo
  assert.equal(await page.evaluate(() => document.activeElement?.dataset.acao), 'link-manual', 'foco no campo do link, não no botão');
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
  assert.equal(await totalSP(page), '773');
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
  assert.ok(opcoes.includes('Fórmula do autor (padrão)') && opcoes.includes('Campeão vale mais'), `seletor: ${opcoes}`);
  await page.getByLabel('Minhas fórmulas…').selectOption({ label: 'Campeão vale mais' });
  assert.equal(await campoBR(page).inputValue(), '50');
  assert.equal(await nomeCfg(page), 'Campeão vale mais');
  await page.getByRole('button', { name: 'Restaurar padrão' }).click();
  assert.equal(await nomeCfg(page), 'Fórmula do autor (padrão)');
  assert.equal(await totalSP(page), '773');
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
  assert.equal(await totalSP(page), '773', 'ranking aparece sem armazenamento');
  await campoBR(page).fill('50');
  assert.equal(await totalSP(page), '1.647');
  await page.getByRole('button', { name: 'Salvar fórmula' }).click();
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await aviso(page).getByText('Este navegador não permite salvar. Use o link de compartilhar como backup.').waitFor();
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// Sem armazenamento não há estado salvo para mostrar ao recarregar: o #f= fica na URL.
async function verificarBloqueadoComLink(browser, url) {
  const { link } = await gerarLink(browser, url, 50);
  const { contexto, page, erros } = await novoContexto(browser);
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new Error('bloqueado'); } });
  });
  await page.goto(link);
  await linhas(page).first().waitFor();
  await campoBR(page).fill('40');
  assert.equal(page.url(), link, 'sem armazenamento, editar não tira o #f=');
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// Compatibilidade: link antigo e fórmula salva no navegador com a relevância internacional (que saiu das contas em
// 2026-12, inclusive com o nome antigo "Galo") abrem normalmente, e a relevância é ignorada.
async function verificarRelevanciaAntiga(browser, url) {
  const antigo = Buffer.from(JSON.stringify({ v: 1, d: { torcida: { relevancia: { Galo: 3, Flamengo: 9 } } } })).toString('base64url');
  const link = await novoContexto(browser);
  await link.page.goto(`${url}#f=${antigo}`);
  await linhas(link.page).first().waitFor();
  assert.equal(await totalSP(link.page), '773', 'link antigo: relevância ignorada');
  assert.equal(await link.page.locator('input[data-caminho="torcida.relevancia"]').count(), 0, 'sem campos de relevância');
  assert.deepEqual(link.erros, [], 'sem erros de console');
  await link.contexto.close();

  const salva = await novoContexto(browser);
  await salva.page.addInitScript(() => localStorage.setItem('mdb-atual', JSON.stringify({ nome: 'Minha', cfg: { torcida: { relevancia: { Galo: 3 } } } })));
  await salva.page.goto(url);
  await linhas(salva.page).first().waitFor();
  assert.equal(await totalSP(salva.page), '773', 'fórmula salva: relevância ignorada');
  assert.deepEqual(salva.erros, [], 'sem erros de console');
  await salva.contexto.close();
}

await rodar('compartilhar', 8767, [verificarRelevanciaAntiga, verificarLink, verificarEditarLink, verificarAtalhoCelular, verificarDuasAdotadas, verificarCopiaFalha, verificarIncompleto, verificarSalvar, verificarBloqueado, verificarBloqueadoComLink]);
