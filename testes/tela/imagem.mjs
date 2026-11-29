// Verificação do diálogo "Compartilhar" e da imagem do ranking no Chromium.
// Uso: node testes/tela/imagem.mjs  (sobe e derruba o próprio servidor na porta 8769)
import assert from 'node:assert/strict';
import { abrir, linhas, rodar } from './apoio.mjs';

const dialogo = (page) => page.getByRole('dialog', { name: 'Compartilhar ranking' });
const botaoCompartilhar = (page) => page.getByRole('button', { name: 'Compartilhar', exact: true });
const previa = (page) => dialogo(page).locator('canvas.dlg-canvas');
const statusDlg = (page) => dialogo(page).locator('.dlg-status');

// Abre a página registrando pedidos a outros servidores.
async function preparar(browser, url, viewport, script) {
  const r = await abrir(browser, viewport);
  r.externos = [];
  r.page.on('request', (req) => {
    const u = new URL(req.url());
    if (!['http:', 'https:'].includes(u.protocol)) return; // blob:, data:
    if (u.hostname !== 'localhost') r.externos.push(req.url());
  });
  r.page.on('dialog', () => assert.fail('nenhum alert/confirm/prompt'));
  if (script) await r.page.addInitScript(script);
  await r.page.goto(url);
  await linhas(r.page).first().waitFor();
  return r;
}

// Tamanho do canvas e quantas cores diferentes aparecem numa amostra de pontos.
const medirPrevia = (page) => previa(page).evaluate((c) => {
  const ctx = c.getContext('2d');
  const cores = new Set();
  for (let y = 20; y < c.height; y += 97) {
    for (let x = 20; x < c.width; x += 89) cores.add(ctx.getImageData(x, y, 1, 1).data.join(','));
  }
  return { w: c.width, h: c.height, cores: cores.size };
});

async function esperarPrevia(page, w, h) {
  await page.waitForFunction(([w, h]) => {
    const c = document.querySelector('#dlg-compartilhar canvas.dlg-canvas');
    return c && c.width === w && c.height === h;
  }, [w, h]);
  await dialogo(page).getByRole('button', { name: 'Compartilhar imagem' }).and(page.locator(':enabled')).waitFor();
}

async function verificarDialogo(browser, url) {
  const { contexto, page, erros, externos } = await preparar(browser, url, { width: 1280, height: 900 });

  // Teclado: foco no botão, Enter abre.
  await botaoCompartilhar(page).focus();
  await page.keyboard.press('Enter');
  await dialogo(page).waitFor();
  assert.equal(await dialogo(page).getAttribute('aria-modal'), 'true');
  const post = dialogo(page).getByRole('button', { name: 'Post (1080×1350)' });
  const story = dialogo(page).getByRole('button', { name: 'Story (1080×1920)' });
  assert.equal(await post.getAttribute('aria-pressed'), 'true', 'tela larga começa no post');
  await esperarPrevia(page, 1080, 1350);
  let m = await medirPrevia(page);
  assert.ok(m.cores > 20, `prévia do post não está em branco (${m.cores} cores)`);
  const caixa = await previa(page).boundingBox();
  assert.ok(Math.abs(caixa.width / caixa.height - 1080 / 1350) < 0.02, `prévia mantém a proporção (${caixa.width}×${caixa.height})`);

  // Foco preso: Tab várias vezes nunca sai do diálogo.
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(() => document.getElementById('dlg-compartilhar').contains(document.activeElement)), 'foco continua no diálogo (Tab)');
  }
  await page.keyboard.press('Shift+Tab');
  assert.ok(await page.evaluate(() => document.getElementById('dlg-compartilhar').contains(document.activeElement)), 'foco continua no diálogo (Shift+Tab)');

  await story.click();
  assert.equal(await story.getAttribute('aria-pressed'), 'true');
  await esperarPrevia(page, 1080, 1920);
  m = await medirPrevia(page);
  assert.ok(m.cores > 20, `prévia do story não está em branco (${m.cores} cores)`);

  // Esc fecha e o foco volta para "Compartilhar".
  await page.keyboard.press('Escape');
  await dialogo(page).waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => document.activeElement?.dataset.acao), 'compartilhar', 'foco volta ao botão');

  // Mouse: abre de novo (lembra o formato escolhido) e fecha no ×.
  await botaoCompartilhar(page).click();
  await dialogo(page).waitFor();
  assert.equal(await story.getAttribute('aria-pressed'), 'true', 'lembra o formato escolhido');
  await esperarPrevia(page, 1080, 1920);
  await dialogo(page).getByRole('button', { name: 'Fechar' }).click();
  await dialogo(page).waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => document.activeElement?.dataset.acao), 'compartilhar');

  assert.deepEqual(erros, [], 'sem erros de console');
  assert.deepEqual(externos, [], 'nenhum pedido a outros servidores');
  await contexto.close();
}

// Com compartilhamento de arquivos: navigator.share recebe um PNG e o texto com o link.
async function verificarCompartilharArquivo(browser, url) {
  const { contexto, page, erros, externos } = await preparar(browser, url, { width: 390, height: 844 }, () => {
    window.__compartilhado = null;
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: (d) => Array.isArray(d?.files) && d.files.length > 0 });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (d) => {
        window.__compartilhado = { n: d.files.length, tipo: d.files[0].type, nome: d.files[0].name, tamanho: d.files[0].size, texto: d.text, titulo: d.title };
      },
    });
  });
  await botaoCompartilhar(page).click();
  await dialogo(page).waitFor();
  assert.equal(await dialogo(page).getByRole('button', { name: 'Story (1080×1920)' }).getAttribute('aria-pressed'), 'true', 'tela estreita começa no story');
  await esperarPrevia(page, 1080, 1920);
  await dialogo(page).getByRole('button', { name: 'Compartilhar imagem' }).click();
  await page.waitForFunction(() => window.__compartilhado);
  const c = await page.evaluate(() => window.__compartilhado);
  assert.equal(c.n, 1, 'um arquivo');
  assert.equal(c.tipo, 'image/png');
  assert.equal(c.nome, 'meu-ranking-maiores-do-brasil.png');
  assert.ok(c.tamanho > 10000, `PNG com conteúdo (${c.tamanho} bytes)`);
  assert.equal(c.titulo, 'Os maiores do Brasil');
  assert.match(c.texto, /^Esse foi o meu ranking final e minhas configurações\. Monte o seu: http:\/\/localhost:\d+\/index\.html#f=[A-Za-z0-9_-]*$/);
  assert.deepEqual(erros, [], 'sem erros de console');
  assert.deepEqual(externos, [], 'nenhum pedido a outros servidores');
  await contexto.close();
}

// Na aba Linha do tempo a imagem usa a história toda (como os cartões), mesmo com período escolhido no Ranking.
async function verificarVisaoNaLinhaDoTempo(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.route('**/js/imagem/resumo.js', async (rota) => {
    const resposta = await rota.fetch();
    const corpo = (await resposta.text()).replace(
      'export function contextoDaVisao(visao, base) {',
      'export function contextoDaVisao(visao, base) { (window.__visoes ||= []).push(visao);');
    await rota.fulfill({ response: resposta, body: corpo });
  });
  await page.goto(url);
  await linhas(page).first().waitFor();
  const ultima = () => page.evaluate(() => window.__visoes.at(-1));
  await page.locator('.pill[data-modo="blocos"]').click();
  await page.locator('select[data-periodo]').selectOption('1');
  await botaoCompartilhar(page).click();
  await esperarPrevia(page, 1080, 1350);
  assert.deepEqual(await ultima(), { competicao: 'todas', modo: 'blocos', periodo: 1 }, 'no Ranking a imagem usa o período escolhido');
  await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: 'Linha do tempo' }).click();
  await botaoCompartilhar(page).click();
  await dialogo(page).waitFor();
  await page.waitForFunction(() => window.__visoes.at(-1).modo === 'tudo');
  assert.deepEqual(await ultima(), { competicao: 'todas', modo: 'tudo', periodo: 0 }, 'na linha do tempo a imagem não mostra o período');
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// Desistir do compartilhamento (AbortError) não baixa nada nem mostra mensagem.
async function verificarDesistir(browser, url) {
  const { contexto, page, erros } = await preparar(browser, url, { width: 1280, height: 900 }, () => {
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(navigator, 'share', { configurable: true, value: async () => { throw new DOMException('cancelado', 'AbortError'); } });
  });
  let baixou = false;
  page.on('download', () => { baixou = true; });
  await botaoCompartilhar(page).click();
  await esperarPrevia(page, 1080, 1350);
  await dialogo(page).getByRole('button', { name: 'Compartilhar imagem' }).click();
  await page.waitForTimeout(300);
  assert.equal(baixou, false, 'não baixa ao desistir');
  assert.equal(await statusDlg(page).innerText(), '', 'sem mensagem ao desistir');
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// Sem compartilhamento de arquivos (desktop): baixa o PNG e copia o link.
async function verificarAlternativa(browser, url) {
  const contexto = await browser.newContext({ viewport: { width: 1280, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await contexto.newPage();
  const erros = [];
  page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
  page.on('pageerror', (e) => erros.push(String(e)));
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: undefined });
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
  });
  await page.goto(url);
  await linhas(page).first().waitFor();
  await botaoCompartilhar(page).click();
  await esperarPrevia(page, 1080, 1350);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    dialogo(page).getByRole('button', { name: 'Compartilhar imagem' }).click(),
  ]);
  assert.equal(download.suggestedFilename(), 'meu-ranking-maiores-do-brasil.png');
  await statusDlg(page).getByText('Imagem baixada e link copiado. Agora é só anexar no WhatsApp ou nas redes.').waitFor();
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /#f=[A-Za-z0-9_-]*$/, 'link copiado');

  // "Baixar imagem" só baixa.
  const [outro] = await Promise.all([
    page.waitForEvent('download'),
    dialogo(page).getByRole('button', { name: 'Baixar imagem' }).click(),
  ]);
  assert.equal(outro.suggestedFilename(), 'meu-ranking-maiores-do-brasil.png');
  await statusDlg(page).getByText('Imagem baixada.', { exact: true }).waitFor();

  // "Copiar link" fecha o diálogo e mostra o aviso de sempre.
  await dialogo(page).getByRole('button', { name: 'Copiar link' }).click();
  await dialogo(page).waitFor({ state: 'hidden' });
  await page.locator('#aviso').getByText('Link copiado').waitFor();
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// Sem área de transferência: baixa e mostra o link num campo selecionável dentro do diálogo.
async function verificarAlternativaSemCopia(browser, url) {
  const { contexto, page, erros } = await preparar(browser, url, { width: 1280, height: 900 }, () => {
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: undefined });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, get() { throw new Error('bloqueada'); } });
  });
  await botaoCompartilhar(page).click();
  await esperarPrevia(page, 1080, 1350);
  await Promise.all([page.waitForEvent('download'), dialogo(page).getByRole('button', { name: 'Compartilhar imagem' }).click()]);
  const campo = dialogo(page).getByLabel('Copie o link');
  await campo.waitFor();
  assert.match(await campo.inputValue(), /#f=[A-Za-z0-9_-]*$/);
  assert.match(await statusDlg(page).innerText(), /Imagem baixada/);
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// Escudo que não carrega vira o escudo provisório: a imagem sai do mesmo jeito.
async function verificarEscudoFalho(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.route('**/img/escudos/sao.svg', (r) => r.fulfill({ status: 404, body: 'não encontrado' }));
  await page.route('**/img/escudos/fla.svg', (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg quebrado' }));
  await page.goto(url);
  await linhas(page).first().waitFor();
  await botaoCompartilhar(page).click();
  await esperarPrevia(page, 1080, 1350);
  const m = await medirPrevia(page);
  assert.ok(m.cores > 20, `prévia desenhada (${m.cores} cores)`);
  const outros = erros.filter((e) => !e.includes('Failed to load resource'));
  assert.deepEqual(outros, [], 'só os erros de carregamento simulados');
  await contexto.close();
}

// Uma imagem que demora (de antes de a fórmula mudar) não pode substituir a da fórmula nova.
async function verificarImagemAntiga(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  let liberar;
  const trava = new Promise((ok) => { liberar = ok; });
  // O escudo do Galo (8º no padrão, fora do top 8 depois da mudança) só chega quando o teste deixar.
  await page.route('**/img/escudos/cam.svg', async (r) => { await trava; await r.continue(); });
  await page.addInitScript(() => {
    window.__compartilhado = null;
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(navigator, 'share', { configurable: true, value: async (d) => { window.__compartilhado = { file: d.files[0], texto: d.text }; } });
  });
  await page.goto(url);
  await linhas(page).first().waitFor();
  await botaoCompartilhar(page).click(); // começa a gerar com a fórmula padrão (presa no escudo do Galo)
  await dialogo(page).waitFor();
  await page.keyboard.press('Escape');
  await dialogo(page).waitFor({ state: 'hidden' });
  await page.locator('#formula-corpo summary', { hasText: 'Torcida e relevância internacional' }).click();
  await page.locator('#formula-corpo input[data-caminho="torcida.relevancia"][data-chave="Cruzeiro"]').fill('20');
  assert.equal(await linhas(page).nth(8).getAttribute('data-clube'), 'Galo', 'Galo sai do top 8');
  await botaoCompartilhar(page).click();
  await esperarPrevia(page, 1080, 1350);
  liberar(); // agora a imagem antiga termina
  await page.waitForTimeout(1000);
  await dialogo(page).getByRole('button', { name: 'Compartilhar imagem' }).click();
  await page.waitForFunction(() => window.__compartilhado);

  // O PNG compartilhado e a prévia têm de ser iguais à imagem desenhada agora para a fórmula do link.
  const r = await page.evaluate(async () => {
    const { carregarBase } = await import('/js/dados.js');
    const { configPadrao, decodificarConfig } = await import('/js/config.js');
    const { calcularRanking } = await import('/js/calculo.js');
    const { gerarImagem } = await import('/js/imagem/cartao.js');
    const { base } = await carregarBase();
    const { file, texto } = window.__compartilhado;
    const link = texto.slice(texto.indexOf('http'));
    const { cfg } = decodificarConfig(link.split('#f=')[1], base);
    const visao = { competicao: 'todas', modo: 'tudo', periodo: 0 };
    const padrao = configPadrao(base);
    const { canvas } = await gerarImagem({
      linhas: calcularRanking(base, cfg, visao), linhasPadrao: calcularRanking(base, padrao, visao),
      base, cfg, padrao, visao, nomeCfg: document.getElementById('nome-cfg').textContent, link, formato: 'post',
    });
    const pixels = (fonte) => {
      const c = document.createElement('canvas');
      c.width = 1080;
      c.height = 1350;
      const ctx = c.getContext('2d');
      ctx.drawImage(fonte, 0, 0);
      return ctx.getImageData(0, 0, 1080, 1350).data;
    };
    const esperado = pixels(canvas);
    const diferentes = (a) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== esperado[i] || a[i + 1] !== esperado[i + 1] || a[i + 2] !== esperado[i + 2]) n++; return n; };
    return {
      arquivo: diferentes(pixels(await createImageBitmap(file))),
      previa: diferentes(pixels(document.querySelector('#dlg-compartilhar canvas.dlg-canvas'))),
    };
  });
  assert.equal(r.arquivo, 0, `PNG compartilhado é o da fórmula nova (${r.arquivo} pixels diferentes)`);
  assert.equal(r.previa, 0, `prévia é a da fórmula nova (${r.previa} pixels diferentes)`);
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// 360px: o diálogo cabe na tela, sem rolagem horizontal.
async function verificar360(browser, url) {
  const { contexto, page, erros, externos } = await preparar(browser, url, { width: 360, height: 740 });
  await botaoCompartilhar(page).click();
  await esperarPrevia(page, 1080, 1920);
  const medidas = await page.evaluate(() => {
    const d = document.getElementById('dlg-compartilhar').getBoundingClientRect();
    return { pagina: document.documentElement.scrollWidth, esq: d.left, dir: d.right, dlgScroll: document.getElementById('dlg-compartilhar').scrollWidth, dlgLargura: document.getElementById('dlg-compartilhar').clientWidth };
  });
  assert.ok(medidas.pagina <= 360, `sem rolagem horizontal da página (${medidas.pagina})`);
  assert.ok(medidas.esq >= 0 && medidas.dir <= 360, `diálogo dentro da tela (${JSON.stringify(medidas)})`);
  assert.ok(medidas.dlgScroll <= medidas.dlgLargura, `diálogo sem rolagem horizontal (${JSON.stringify(medidas)})`);
  await page.screenshot({ path: '/tmp/imagem-dialogo-360.png' });
  assert.deepEqual(erros, [], 'sem erros de console');
  assert.deepEqual(externos, [], 'nenhum pedido a outros servidores');
  await contexto.close();
}

await rodar('imagem', 8769, [verificarDialogo, verificarCompartilharArquivo, verificarDesistir, verificarAlternativa, verificarAlternativaSemCopia, verificarEscudoFalho, verificarImagemAntiga, verificar360, verificarVisaoNaLinhaDoTempo]);
