// Verificação da página de conferência (conferencia.html) no Chromium.
// Uso: node testes/tela/conferencia.mjs  (sobe e derruba o próprio servidor na porta 8768)
import assert from 'node:assert/strict';
import { abrir, rodar } from './apoio.mjs';

const paginaConferencia = (url) => url.replace('index.html', 'conferencia.html');

async function verificarBaseBoa(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.goto(paginaConferencia(url));
  await page.locator('#ranking tbody tr').first().waitFor();
  const texto = await page.locator('body').innerText();
  assert.match(await page.locator('h1').innerText(), /Conferência da base/i);
  assert.ok(texto.includes('Nenhum erro encontrado'), 'sem erros nos dados reais');
  assert.match(await page.locator('#ultimo-ano').innerText(), /20\d\d/, 'mostra a última temporada');
  assert.match(await page.locator('#linhas').innerText(), /brasileirao\.csv/, 'contagem de linhas por arquivo');
  assert.ok(await page.locator('#avisos').count() === 1, 'seção de avisos');
  const sp = await page.locator('#ranking tbody tr', { hasText: 'São Paulo' }).innerText();
  assert.match(sp, /\b797\b/, 'São Paulo 797');
  assert.deepEqual(erros, []);
  await contexto.close();
}

async function verificarBaseComErro(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.route('**/dados/brasileirao.csv', async (rota) => {
    const resposta = await rota.fetch();
    const texto = await resposta.text();
    await rota.fulfill({ response: resposta, body: `${texto.replace(/\s*$/, '')}\n2025;Gremio;Palmeiras;Cruzeiro;;;;\n` });
  });
  await page.goto(paginaConferencia(url));
  await page.locator('#erros li').first().waitFor();
  const lista = await page.locator('#erros').innerText();
  assert.ok(lista.includes('duplicado'), 'erro de ano duplicado');
  assert.ok(lista.includes('Gremio'), 'erro citando Gremio');
  assert.ok(lista.includes('você quis dizer "Grêmio"?'), 'erro sugere Grêmio');
  assert.ok(!(await page.locator('body').innerText()).includes('Nenhum erro encontrado'));
  assert.deepEqual(erros, []);
  await contexto.close();
}

async function verificarClubeNaoAcompanhado(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.route('**/dados/brasileirao.csv', async (rota) => {
    const resposta = await rota.fetch();
    const texto = await resposta.text();
    await rota.fulfill({ response: resposta, body: texto.replace('\n1978;;Palmeiras;', '\n1978;Guarani;Palmeiras;') });
  });
  await page.goto(paginaConferencia(url));
  await page.locator('#ranking tbody tr').first().waitFor();
  assert.ok((await page.locator('#erros').innerText()).includes('Nenhum erro encontrado'), 'Guarani não é erro');
  assert.ok((await page.locator('#avisos').innerText()).includes('clube "Guarani" em brasileirao.csv (ano 1978) não está em clubes.csv e será ignorado.'), 'aviso do Guarani');
  assert.deepEqual(erros, []);
  await contexto.close();
}

rodar('conferencia', 8768, [verificarBaseBoa, verificarBaseComErro, verificarClubeNaoAcompanhado]);
