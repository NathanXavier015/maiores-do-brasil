// Verificações de lançamento: prévia do link (Open Graph), ícones, primeira tela (frase de abertura, "Como funciona?",
// ações secundárias no celular), cartões, escudos no tema escuro, ajuda de toque na Linha do tempo e página 404.
// Uso: node testes/tela/lancamento.mjs  (sobe e derruba o próprio servidor na porta 8772)
import assert from 'node:assert/strict';
import { abrir, linhas, rodar } from './apoio.mjs';

const SITE = 'https://nathanxavier015.github.io/maiores-do-brasil/';
const meta = (page, atributo, valor) => page.locator(`head meta[${atributo}="${valor}"]`).getAttribute('content');

// Largura e altura de um PNG (cabeçalho IHDR).
function tamanhoPng(buf) {
  assert.equal(buf.subarray(1, 4).toString('latin1'), 'PNG', 'arquivo é PNG');
  return { largura: buf.readUInt32BE(16), altura: buf.readUInt32BE(20) };
}

async function verificarCabecalho(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.goto(url);
  await linhas(page).first().waitFor();
  const raiz = new URL('./', url).href;

  assert.equal(await meta(page, 'property', 'og:title'), 'Quem é o maior clube do Brasil? Monte o seu ranking');
  assert.equal(await meta(page, 'property', 'og:type'), 'website');
  assert.equal(await meta(page, 'property', 'og:locale'), 'pt_BR');
  assert.equal(await meta(page, 'property', 'og:url'), SITE);
  assert.ok((await meta(page, 'property', 'og:description')).length > 40, 'og:description');
  const imagem = await meta(page, 'property', 'og:image');
  assert.equal(imagem, `${SITE}img/compartilhar-og.png`, 'og:image com endereço absoluto https');
  assert.equal(await meta(page, 'property', 'og:image:width'), '1200');
  assert.equal(await meta(page, 'property', 'og:image:height'), '630');
  assert.ok(await meta(page, 'property', 'og:image:alt'), 'og:image:alt');
  assert.equal(await meta(page, 'name', 'twitter:card'), 'summary_large_image');
  assert.equal(await page.locator('head meta[name="theme-color"]').count(), 2, 'theme-color claro e escuro');

  // A imagem do link existe no repositório (mesmo caminho relativo) e tem 1200×630, leve.
  const og = await (await fetch(new URL('img/compartilhar-og.png', raiz))).arrayBuffer();
  assert.deepEqual(tamanhoPng(Buffer.from(og)), { largura: 1200, altura: 630 });
  assert.ok(og.byteLength < 300 * 1024, `imagem do link com menos de 300 KB (${og.byteLength})`);

  // Ícones: SVG, .ico na raiz (sem 404) e apple-touch-icon 180×180.
  const hrefs = await page.locator('head link[rel~="icon"], head link[rel="apple-touch-icon"], head link[rel="manifest"]')
    .evaluateAll((ls) => ls.map((l) => l.getAttribute('href')));
  for (const h of [...hrefs, 'favicon.ico']) {
    const r = await fetch(new URL(h, raiz));
    assert.equal(r.status, 200, `${h} existe`);
  }
  assert.ok(hrefs.includes('favicon.svg') && hrefs.includes('favicon.ico'), `favicon svg e ico (${hrefs})`);
  const toque = await (await fetch(new URL(await page.locator('head link[rel="apple-touch-icon"]').getAttribute('href'), raiz))).arrayBuffer();
  assert.deepEqual(tamanhoPng(Buffer.from(toque)), { largura: 180, altura: 180 });
  const manifesto = await (await fetch(new URL('manifest.webmanifest', raiz))).json();
  for (const i of manifesto.icons) assert.equal((await fetch(new URL(i.src, raiz))).status, 200, `ícone ${i.src}`);

  // Conferência: só o favicon.
  await page.goto(new URL('conferencia.html', raiz).href);
  assert.equal(await page.locator('head link[rel~="icon"][href="favicon.svg"]').count(), 1, 'favicon na conferência');
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

async function verificarPrimeiraTela(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.goto(url);
  await linhas(page).first().waitFor();
  const intro = page.locator('header .intro');
  assert.equal(await page.locator('header .pergunta').textContent(), 'Quem é o maior clube do Brasil?', 'a pergunta abre a página');
  assert.match(await intro.innerText(), /vira pontos\. A fórmula padrão é a do autor\. Não concorda\? Mude os pesos, veja o ranking mudar na hora e compartilhe o seu\./);
  assert.match(await page.locator('#subtitulo').innerText(), /Fórmula do autor \(padrão\)/, 'subtítulo diz qual fórmula está em uso');
  const sobre = page.getByRole('link', { name: 'Sobre os dados e o método' }).first();
  assert.equal(await sobre.getAttribute('href'), 'sobre.html');

  // "Como funciona?" leva à explicação, em linguagem simples, com o exemplo de um título virando pontos.
  await intro.getByRole('link', { name: 'Como funciona?' }).click();
  await page.waitForFunction(() => {
    const r = document.getElementById('como-funciona').getBoundingClientRect();
    return r.top >= -1 && r.top < innerHeight / 2;
  });
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'como-funciona', 'foco vai para a explicação');
  assert.equal(new URL(page.url()).hash, '', 'o hash não muda (o #f= de um link fica intacto)');
  const como = await page.locator('#como-funciona').innerText();
  assert.match(como, /Exemplo/);
  assert.match(como, /\d+ × \d+ × \d+ = \d+ pontos/, `exemplo com a conta (${como})`);
  for (const termo of ['Peso da época', 'Bônus por sequência']) assert.ok(como.includes(termo), `Como funciona usa "${termo}"`);
  for (const jargao of [/\bbloco/i, /\brecorte/i, /\bbase\b/i, /peso histórico/i]) assert.doesNotMatch(como, jargao, `sem jargão ${jargao}`);

  // D5: na fórmula padrão ninguém subiu; o 4º cartão não repete a distância do líder (já está no cartão do 2º).
  const quarto = page.locator('.card.mv');
  assert.match(await quarto.locator('.lbl').innerText(), /4º lugar/i);
  assert.equal(await quarto.locator('.who span').innerText(), await linhas(page).nth(3).locator('td.club .nome').innerText());
  assert.match(await quarto.locator('.ctx').innerText(), /pts atrás do 3º/);
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// Celular: antes do conteúdo, só as ações principais; "Minhas fórmulas" e "Salvar" ficam num menu compacto.
async function verificarCelular(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 390, height: 844 });
  await page.goto(url);
  await linhas(page).first().waitFor();
  const seletor = page.getByLabel('Minhas fórmulas…');
  const salvar = page.getByRole('button', { name: 'Salvar fórmula' });
  assert.equal(await seletor.isVisible(), false, 'seletor escondido no celular');
  assert.equal(await salvar.isVisible(), false, 'salvar escondido no celular');
  const visiveis = await page.locator('header .actions').locator('button:visible, a:visible, select:visible').count();
  assert.ok(visiveis <= 4, `no máximo 4 controles antes do conteúdo (${visiveis})`);
  const mais = page.getByRole('button', { name: 'Minhas fórmulas e salvar' });
  assert.equal(await mais.getAttribute('aria-expanded'), 'false');
  await mais.click();
  assert.equal(await page.getByRole('button', { name: 'Minhas fórmulas e salvar' }).getAttribute('aria-expanded'), 'true');
  assert.equal(await seletor.isVisible(), true, 'seletor aparece ao abrir o menu');
  await salvar.click();
  assert.equal(await page.getByLabel('Nome da fórmula').isVisible(), true, 'formulário de salvar alcançável');
  await page.getByRole('button', { name: 'Cancelar' }).click();
  const largura = await page.evaluate(() => document.documentElement.scrollWidth);
  assert.ok(largura <= 390, `sem rolagem horizontal (${largura})`);
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// D4: no tema escuro os escudos ganham um contorno claro (o do Athletico é preto e vermelho).
async function verificarEscudosNoEscuro(browser, url) {
  for (const colorScheme of ['light', 'dark']) {
    const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 }, { colorScheme });
    await page.goto(url);
    await linhas(page).first().waitFor();
    const filtro = await page.locator('#ranking tr.row[data-clube="Athletico"] .escudo').evaluate((e) => getComputedStyle(e).filter);
    if (colorScheme === 'dark') assert.match(filtro, /drop-shadow/, `contorno no escuro (${filtro})`);
    else assert.doesNotMatch(filtro, /rgba?\((2[0-9]{2}|1[5-9][0-9]),/, `sem contorno claro no tema claro (${filtro})`);
    assert.deepEqual(erros, [], 'sem erros de console');
    await contexto.close();
  }
}

// D6: a ajuda da Linha do tempo não fala de mouse e teclado num aparelho de toque.
async function verificarAjudaDeToque(browser, url) {
  for (const toque of [true, false]) {
    const opcoes = toque ? { hasTouch: true, isMobile: true } : {};
    const { contexto, page, erros } = await abrir(browser, toque ? { width: 390, height: 844 } : { width: 1280, height: 900 }, opcoes);
    await page.goto(url);
    await linhas(page).first().waitFor();
    await page.getByRole('tab', { name: 'Linha do tempo' }).click();
    const ajuda = await page.locator('#linha .lt-ajuda').innerText();
    if (toque) {
      assert.match(ajuda, /Toque/);
      assert.doesNotMatch(ajuda, /mouse|teclado|setas|Enter/i, `sem mouse/teclado no toque (${ajuda})`);
    } else {
      assert.match(ajuda, /mouse/);
    }
    assert.deepEqual(erros, [], 'sem erros de console');
    await contexto.close();
  }
}

// D1: endereço errado mostra a 404 do site, em português, com link para o ranking.
async function verificar404(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 390, height: 844 });
  // Simula o GitHub Pages: o site mora em /maiores-do-brasil/ e um caminho inexistente recebe o 404.html (status 404).
  const raiz = new URL('./', url).href;
  await page.route('**/maiores-do-brasil/**', async (rota) => {
    const caminho = new URL(rota.request().url()).pathname.replace(/^\/maiores-do-brasil\//, '');
    const r = await fetch(new URL(caminho || 'index.html', raiz));
    await r.arrayBuffer(); // lê o corpo: deixado pela metade, o fetch do Node quebra quando o servidor fecha a conexão
    if (r.ok) return rota.fulfill({ response: await rota.fetch({ url: new URL(caminho || 'index.html', raiz).href }) });
    const pagina = await (await fetch(new URL('404.html', raiz))).text();
    return rota.fulfill({ status: 404, contentType: 'text/html; charset=utf-8', body: pagina });
  });
  const resposta = await page.goto(new URL('/maiores-do-brasil/algum/caminho/errado', url).href);
  assert.equal(resposta.status(), 404);
  const semEstilo = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  assert.notEqual(semEstilo, 'rgba(0, 0, 0, 0)', 'estilos do site carregados (caminhos absolutos)');
  assert.equal(await page.locator('html').getAttribute('lang'), 'pt-BR');
  assert.match(await page.locator('h1').innerText(), /página não encontrada/i);
  const home = page.getByRole('link', { name: /Ir para o ranking/ });
  assert.ok(await home.isVisible(), 'link para o ranking');
  // No GitHub Pages a 404 é servida em qualquer caminho: o link tem de ser absoluto.
  assert.equal(await home.getAttribute('href'), '/maiores-do-brasil/');
  assert.equal(await page.locator('head link[rel~="icon"]').count() > 0, true, 'favicon');
  // O próprio documento vem com status 404 (o Chromium avisa no console); fora isso, nada falha.
  assert.deepEqual(erros.filter((e) => !/status of 404/.test(e)), [], 'sem erros de console');
  assert.ok(erros.length <= 1, `só o aviso do documento 404 (${erros})`);
  await contexto.close();
}

await rodar('lancamento', 8772, [verificarCabecalho, verificarPrimeiraTela, verificarCelular, verificarEscudosNoEscuro, verificarAjudaDeToque, verificar404]);
