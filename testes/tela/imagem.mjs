// Verificação do diálogo "Compartilhar" e da imagem do ranking no Chromium.
// Uso: node testes/tela/imagem.mjs  (sobe e derruba o próprio servidor na porta 8769)
import assert from 'node:assert/strict';
import { abrir, linhas, rodar } from './apoio.mjs';

const dialogo = (page) => page.getByRole('dialog', { name: 'Compartilhar ranking' });
const botaoCompartilhar = (page) => page.getByRole('button', { name: 'Compartilhar', exact: true });
const previa = (page, tipo = 'ranking') => dialogo(page).locator(`canvas.dlg-canvas[data-tipo="${tipo}"]`);
const botaoImagens = (page) => dialogo(page).getByRole('button', { name: 'Compartilhar imagens' });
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
const medirPrevia = (page, tipo = 'ranking') => previa(page, tipo).evaluate((c) => {
  const ctx = c.getContext('2d');
  const cores = new Set();
  for (let y = 20; y < c.height; y += 97) {
    for (let x = 20; x < c.width; x += 89) cores.add(ctx.getImageData(x, y, 1, 1).data.join(','));
  }
  return { w: c.width, h: c.height, cores: cores.size };
});

// As duas prévias (ranking e fórmula) no tamanho do formato e os botões liberados.
async function esperarPrevia(page, w, h) {
  await page.waitForFunction(([w, h]) => {
    const cs = [...document.querySelectorAll('#dlg-compartilhar canvas.dlg-canvas')];
    return cs.length === 2 && cs.every((c) => c.width === w && c.height === h);
  }, [w, h]);
  await botaoImagens(page).and(page.locator(':enabled')).waitFor();
}

// As duas prévias: tamanho certo, não estão em branco, legendas "Ranking" e "Fórmula".
async function verificarPrevias(page, w, h) {
  for (const tipo of ['ranking', 'formula']) {
    const m = await medirPrevia(page, tipo);
    assert.deepEqual([m.w, m.h], [w, h], `${tipo} em ${w}×${h}`);
    assert.ok(m.cores > 20, `prévia ${tipo} ${w}×${h} não está em branco (${m.cores} cores)`);
  }
  assert.deepEqual(await dialogo(page).locator('figcaption').allInnerTexts(), ['RANKING', 'FÓRMULA']);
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
  await verificarPrevias(page, 1080, 1350);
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
  await verificarPrevias(page, 1080, 1920);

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

// Com compartilhamento de vários arquivos: uma chamada a navigator.share com os dois PNGs e o texto com o link.
async function verificarCompartilharArquivo(browser, url) {
  const { contexto, page, erros, externos } = await preparar(browser, url, { width: 390, height: 844 }, () => {
    window.__chamadas = [];
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: (d) => Array.isArray(d?.files) && d.files.length > 0 });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (d) => {
        window.__chamadas.push({ arquivos: d.files.map((f) => ({ tipo: f.type, nome: f.name, tamanho: f.size })), texto: d.text, titulo: d.title });
      },
    });
  });
  await botaoCompartilhar(page).click();
  await dialogo(page).waitFor();
  assert.equal(await dialogo(page).getByRole('button', { name: 'Story (1080×1920)' }).getAttribute('aria-pressed'), 'true', 'tela estreita começa no story');
  await esperarPrevia(page, 1080, 1920);
  await botaoImagens(page).click();
  await page.waitForFunction(() => window.__chamadas.length);
  await page.waitForTimeout(200);
  const chamadas = await page.evaluate(() => window.__chamadas);
  assert.equal(chamadas.length, 1, 'uma chamada só');
  const [c] = chamadas;
  assert.deepEqual(c.arquivos.map((a) => [a.tipo, a.nome]), [
    ['image/png', 'meu-ranking-maiores-do-brasil.png'], ['image/png', 'minha-formula-maiores-do-brasil.png']]);
  for (const a of c.arquivos) assert.ok(a.tamanho > 10000, `PNG com conteúdo (${a.nome}: ${a.tamanho} bytes)`);
  assert.equal(c.titulo, 'Os maiores do Brasil');
  assert.match(c.texto, /^Meu ranking dos maiores clubes do Brasil\. Monte o seu: http:\/\/localhost:\d+\/index\.html#f=[A-Za-z0-9_-]*$/);
  assert.ok(await dialogo(page).getByRole('button', { name: 'Compartilhar fórmula' }).isHidden(), 'sem o segundo botão');
  assert.deepEqual(erros, [], 'sem erros de console');
  assert.deepEqual(externos, [], 'nenhum pedido a outros servidores');
  await contexto.close();
}

// O navegador só compartilha um arquivo por vez: vai o ranking e aparece "Compartilhar fórmula" para a segunda imagem.
async function verificarUmArquivoPorVez(browser, url) {
  const { contexto, page, erros } = await preparar(browser, url, { width: 390, height: 844 }, () => {
    window.__chamadas = [];
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: (d) => Array.isArray(d?.files) && d.files.length === 1 });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (d) => { window.__chamadas.push({ nomes: d.files.map((f) => f.name), tipos: d.files.map((f) => f.type), texto: d.text }); },
    });
  });
  await botaoCompartilhar(page).click();
  await esperarPrevia(page, 1080, 1920);
  const formula = dialogo(page).getByRole('button', { name: 'Compartilhar fórmula' });
  assert.ok(await formula.isHidden(), 'o segundo botão só aparece depois');
  await botaoImagens(page).click();
  await page.waitForFunction(() => window.__chamadas.length === 1);
  assert.deepEqual(await page.evaluate(() => window.__chamadas[0].nomes), ['meu-ranking-maiores-do-brasil.png']);
  await formula.waitFor();
  await statusDlg(page).getByText('Ranking enviado. Agora compartilhe a imagem da fórmula.').waitFor();
  await formula.click();
  await page.waitForFunction(() => window.__chamadas.length === 2);
  const segunda = await page.evaluate(() => window.__chamadas[1]);
  assert.deepEqual([segunda.nomes, segunda.tipos], [['minha-formula-maiores-do-brasil.png'], ['image/png']]);
  assert.match(segunda.texto, /#f=/);
  assert.deepEqual(erros, [], 'sem erros de console');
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
  await botaoImagens(page).click();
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
  const nomes = (lista) => lista.map((d) => d.suggestedFilename()).sort();
  const downloads = [];
  page.on('download', (d) => downloads.push(d));
  await botaoImagens(page).click();
  await statusDlg(page).getByText('Imagens baixadas e link copiado. Agora é só anexar no WhatsApp ou nas redes.').waitFor();
  for (let i = 0; i < 20 && downloads.length < 2; i++) await page.waitForTimeout(100);
  assert.deepEqual(nomes(downloads), ['meu-ranking-maiores-do-brasil.png', 'minha-formula-maiores-do-brasil.png'], 'baixa as duas imagens');
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /#f=[A-Za-z0-9_-]*$/, 'link copiado');

  // "Baixar imagens" só baixa (as duas).
  downloads.length = 0;
  await dialogo(page).getByRole('button', { name: 'Baixar imagens' }).click();
  await statusDlg(page).getByText('Imagens baixadas.', { exact: true }).waitFor();
  for (let i = 0; i < 20 && downloads.length < 2; i++) await page.waitForTimeout(100);
  assert.deepEqual(nomes(downloads), ['meu-ranking-maiores-do-brasil.png', 'minha-formula-maiores-do-brasil.png']);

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
  await Promise.all([page.waitForEvent('download'), botaoImagens(page).click()]);
  const campo = dialogo(page).getByLabel('Copie o link');
  await campo.waitFor();
  assert.match(await campo.inputValue(), /#f=[A-Za-z0-9_-]*$/);
  assert.match(await statusDlg(page).innerText(), /Imagens baixadas/);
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
  await verificarPrevias(page, 1080, 1350);
  const outros = erros.filter((e) => !e.includes('Failed to load resource'));
  assert.deepEqual(outros, [], 'só os erros de carregamento simulados');
  await contexto.close();
}

// Uma imagem que demora (de antes de a fórmula mudar) não pode substituir a da fórmula nova.
async function verificarImagemAntiga(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  let liberar;
  const trava = new Promise((ok) => { liberar = ok; });
  // A imagem antiga é da visão Libertadores, cujo logo (só a imagem de compartilhar usa o original) chega quando o teste deixar;
  // a nova, da visão completa com a fórmula mudada, não precisa dele.
  await page.route('**/img/competicoes/lib.svg', async (r) => { await trava; await r.continue(); });
  await page.addInitScript(() => {
    window.__compartilhado = null;
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(navigator, 'share', { configurable: true, value: async (d) => { window.__compartilhado = { file: d.files[0], texto: d.text }; } });
  });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await linhas(page).first().waitFor();
  await page.locator('.pill', { hasText: 'Libertadores' }).click();
  await botaoCompartilhar(page).click(); // começa a gerar a imagem da Libertadores (presa no logo)
  await dialogo(page).waitFor();
  await page.keyboard.press('Escape');
  await dialogo(page).waitFor({ state: 'hidden' });
  await page.locator('.pill', { hasText: 'Todas' }).click();
  await page.locator('#formula-corpo summary', { hasText: 'Torcida e relevância internacional' }).click();
  await page.locator('#formula-corpo input[data-caminho="torcida.relevancia"][data-chave="Cruzeiro"]').fill('20');
  assert.equal(await linhas(page).nth(8).getAttribute('data-clube'), 'Atlético-MG', 'a fórmula mudou o ranking (Atlético-MG cai para 9º)');
  await botaoCompartilhar(page).click();
  await esperarPrevia(page, 1080, 1350);
  liberar(); // agora a imagem antiga termina
  await page.waitForTimeout(1000);
  await botaoImagens(page).click();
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

// Se só a imagem da fórmula falhar: o ranking vai sozinho ("Imagem baixada.") e a próxima abertura tenta de novo.
async function verificarFormulaFalhaUmaVez(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.route('**/js/imagem/cartaoFormula.js', async (rota) => {
    const resposta = await rota.fetch();
    const corpo = (await resposta.text()).replace('export async function gerarImagemFormula({',
      'export async function gerarImagemFormula(...a) { if ((window.__falhas ??= 1) > 0) { window.__falhas--; throw new Error("falha simulada"); } return gerarDeVerdade(...a); }\nasync function gerarDeVerdade({');
    await rota.fulfill({ response: resposta, body: corpo });
  });
  await page.goto(url);
  await linhas(page).first().waitFor();
  await botaoCompartilhar(page).click();
  await previa(page, 'ranking').waitFor();
  await botaoImagens(page).and(page.locator(':enabled')).waitFor();
  assert.equal(await dialogo(page).locator('canvas.dlg-canvas').count(), 1, 'só a prévia do ranking');
  const [download] = await Promise.all([page.waitForEvent('download'), dialogo(page).getByRole('button', { name: 'Baixar imagens' }).click()]);
  assert.equal(download.suggestedFilename(), 'meu-ranking-maiores-do-brasil.png');
  await statusDlg(page).getByText('Imagem baixada.', { exact: true }).waitFor();
  await page.keyboard.press('Escape');
  await dialogo(page).waitFor({ state: 'hidden' });
  await botaoCompartilhar(page).click();
  await esperarPrevia(page, 1080, 1350);
  await verificarPrevias(page, 1080, 1350);
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// Com time do coração (Atlético-MG), o exemplo da imagem da fórmula é dele; sem time, o do líder.
async function verificarExemploDoMeuTime(browser, url) {
  for (const [time, esperado] of [['Atlético-MG', 'Atlético-MG'], [null, 'São Paulo']]) {
    const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
    if (time) await page.addInitScript((t) => localStorage.setItem('mdb-time', JSON.stringify(t)), time);
    await page.route('**/js/imagem/formula.js', async (rota) => {
      const resposta = await rota.fetch();
      const corpo = (await resposta.text()).replace(
        'exemplo: exemploDaFormula(linhas, meuTime),',
        'exemplo: ((ex) => ((window.__exemplos ||= []).push(ex), ex))(exemploDaFormula(linhas, meuTime)),');
      await rota.fulfill({ response: resposta, body: corpo });
    });
    await page.goto(url);
    await linhas(page).first().waitFor();
    await botaoCompartilhar(page).click();
    await esperarPrevia(page, 1080, 1350);
    const ex = await page.evaluate(() => window.__exemplos.at(-1));
    assert.equal(ex.clube, esperado, `exemplo do ${esperado}`);
    assert.equal(ex.doMeuTime, Boolean(time));
    if (time) assert.ok(ex.posicao > 1, `com a posição do Atlético-MG (${ex.posicao}º)`);
    assert.deepEqual(erros, [], 'sem erros de console');
    await contexto.close();
  }
}

// Imagem da fórmula: cabe no formato (nada passa do rodapé) com a fórmula padrão, a alterada e uma bem carregada.
async function verificarCartaoFormulaCabe(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.goto(url);
  await linhas(page).first().waitFor();
  const r = await page.evaluate(async () => {
    const { carregarBase } = await import('/js/dados.js');
    const { configPadrao } = await import('/js/config.js');
    const { calcularRanking } = await import('/js/calculo.js');
    const { gerarImagemFormula } = await import('/js/imagem/cartaoFormula.js');
    const { base } = await carregarBase();
    const visao = { competicao: 'todas', modo: 'tudo', periodo: 0 };
    const padrao = configPadrao(base);
    const alterada = configPadrao(base);
    alterada.pesoHistorico.ligado = false;
    alterada.pontos.br.campeao = 20;
    alterada.sequencia.ligado = false;
    const carregada = configPadrao(base);
    carregada.competicoes.sul = false;
    carregada.sequencia.alcance = 'titulos';
    carregada.pesoHistorico.alcance = 'tudo';
    carregada.pesoHistorico.pesos = carregada.pesoHistorico.pesos.map((p) => p + 0.5);
    for (const c of Object.keys(carregada.torcida.relevancia)) carregada.torcida.relevancia[c] += 1.5;
    for (const k of ['br', 'lib', 'cb']) for (const t of Object.keys(carregada.pontos[k])) carregada.pontos[k][t] -= 1.25;
    const saida = [];
    for (const [nome, cfg] of [['padrão', padrao], ['alterada', alterada], ['carregada', carregada]]) {
      for (const formato of ['story', 'post']) {
        const { canvas, cabe } = await gerarImagemFormula({
          linhas: calcularRanking(base, cfg, visao), base, cfg, padrao, nomeCfg: 'Um nome de fórmula bem comprido que precisa ser cortado no meio', link: location.href, formato,
        });
        saida.push({ nome, formato, cabe, w: canvas.width, h: canvas.height });
      }
    }
    return saida;
  });
  for (const x of r) {
    assert.ok(x.cabe, `fórmula ${x.nome} cabe no ${x.formato}`);
    assert.deepEqual([x.w, x.h], x.formato === 'story' ? [1080, 1920] : [1080, 1350]);
  }
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// 360px: o diálogo cabe na tela, sem rolagem horizontal.
async function verificar360(browser, url) {
  const { contexto, page, erros, externos } = await preparar(browser, url, { width: 360, height: 740 });
  await botaoCompartilhar(page).click();
  await esperarPrevia(page, 1080, 1920);
  await verificarPrevias(page, 1080, 1920);
  for (const tipo of ['ranking', 'formula']) {
    const c = await previa(page, tipo).boundingBox();
    assert.ok(c.width > 80 && c.x >= 0 && c.x + c.width <= 360, `miniatura ${tipo} visível e dentro da tela (${JSON.stringify(c)})`);
  }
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

// No navegador interno do Instagram, o diálogo avisa que salvar pode falhar e ensina a abrir no navegador; num navegador comum, nada.
async function verificarAvisoDeApp(browser, url) {
  const ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 330.0.0.0';
  for (const [opcoes, esperado] of [[{ userAgent: ua }, true], [{}, false]]) {
    const { contexto, page, erros } = await abrir(browser, { width: 390, height: 844 }, opcoes);
    await page.goto(url);
    await linhas(page).first().waitFor();
    await botaoCompartilhar(page).click();
    const aviso = dialogo(page).locator('.dlg-app');
    assert.equal(await aviso.isVisible(), esperado, `aviso de app ${esperado ? 'visível' : 'escondido'}`);
    if (esperado) assert.match(await aviso.innerText(), /navegador do Instagram.*Abrir no navegador/s);
    assert.deepEqual(erros, [], 'sem erros de console');
    await contexto.close();
  }
}

await rodar('imagem', 8769, [verificarAvisoDeApp, verificarDialogo, verificarCompartilharArquivo, verificarUmArquivoPorVez, verificarDesistir, verificarAlternativa, verificarAlternativaSemCopia, verificarEscudoFalho, verificarImagemAntiga, verificarCartaoFormulaCabe, verificarExemploDoMeuTime, verificarFormulaFalhaUmaVez, verificar360, verificarVisaoNaLinhaDoTempo]);
