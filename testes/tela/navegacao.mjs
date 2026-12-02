// Verificações da segunda parte do lançamento: carregamento (aviso, esqueleto, módulos pré-carregados e sob demanda),
// histórico (abas e clube aberto no voltar do navegador), link do amigo (o que muda, visão e aba no link), mini-ranking
// do celular ao editar a fórmula, colunas da tabela no celular e índice das seções do Meu time.
// Uso: node testes/tela/navegacao.mjs  (sobe e derruba o próprio servidor na porta 8774)
import assert from 'node:assert/strict';
import { abrir, linhas, rodar } from './apoio.mjs';

const CELULAR = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 900 };
const hash = (page) => new URL(page.url()).hash;
const abaAtiva = (page) => page.locator('#abas [aria-selected="true"]').getAttribute('data-aba');
const faixa = (page) => page.locator('.faixa-amigo');

// Link de fórmula feito pela própria página (mesmo código que o botão de compartilhar usa).
async function linkDeAmigo(page, { visao, aba } = {}) {
  return page.evaluate(async ({ visao, aba }) => {
    const { carregarBase } = await import('/js/dados.js');
    const { configPadrao, codificarConfig } = await import('/js/config.js');
    const { montarHash } = await import('/js/link.js');
    const { base } = await carregarBase();
    const c = configPadrao(base);
    c.pontos.br.campeao = 20;
    c.pesoHistorico.ligado = false;
    return montarHash({ formula: codificarConfig(c, base), visao, aba });
  }, { visao, aba });
}

async function verificarCarregando(browser, url) {
  const { contexto, page, erros } = await abrir(browser, CELULAR);
  let liberar;
  const trava = new Promise((ok) => { liberar = ok; });
  await page.route('**/dados/*.csv', async (r) => { await trava; await r.continue(); });
  const scripts = new Set();
  page.on('request', (r) => { if (r.url().endsWith('.js')) scripts.add(new URL(r.url()).pathname.replace(/^\/js\//, '')); });
  await page.goto(url, { waitUntil: 'domcontentloaded' });

  // Antes dos dados: aviso visível na primeira tela, esqueleto no lugar dos cartões e da tabela, sem a dica de clicar.
  const aviso = page.locator('#atualizado');
  assert.match(await aviso.innerText(), /Carregando o ranking/i);
  assert.equal(await aviso.getAttribute('role'), 'status');
  const caixa = await aviso.boundingBox();
  assert.ok(caixa.y + caixa.height < CELULAR.height, 'aviso de carregando na primeira tela');
  assert.equal(await page.locator('#cartoes .card.esq').count(), 4, 'esqueleto dos cartões');
  assert.equal(await page.locator('#ranking .esq-linha').count(), 14, 'esqueleto das 14 linhas');
  assert.equal(await page.locator('#legenda').isVisible(), false, 'sem "Toque num clube…" antes da tabela');
  const antes = await page.locator('#ranking').boundingBox();

  liberar();
  await linhas(page).first().waitFor();
  assert.match(await aviso.innerText(), /Dados atualizados até a temporada \d{4}/i);
  assert.equal(await aviso.getAttribute('role'), null, 'o aviso deixa de ser status');
  assert.equal(await page.locator('#legenda').isVisible(), true);
  const depois = await page.locator('#ranking').boundingBox();
  assert.ok(Math.abs(depois.y - antes.y) < 4, `a tabela não pula quando chega (${antes.y} → ${depois.y})`);
  assert.ok(Math.abs(depois.height - antes.height) < 40, `esqueleto com a altura da tabela (${antes.height} → ${depois.height})`);

  // Primeira tela: exatamente os módulos do modulepreload; Linha do tempo, Meu time e imagens ficam para depois.
  await page.waitForLoadState('networkidle');
  const preload = await page.locator('link[rel="modulepreload"]').evaluateAll((ls) => ls.map((l) => l.getAttribute('href').replace(/^js\//, '')));
  assert.deepEqual([...scripts].sort(), [...preload].sort(), 'módulos da primeira tela = lista do modulepreload');
  for (const m of ['ui/linhaDoTempo.js', 'ui/meuTime.js', 'ui/evolucao.js', 'imagem/cartao.js', 'imagem/cartaoFormula.js', 'comoFunciona.js']) {
    assert.ok(!scripts.has(m), `${m} não é baixado na primeira tela`);
  }
  // Os CSV pré-carregados não são baixados de novo pelo fetch.
  const csvs = await page.evaluate(() => performance.getEntriesByType('resource').filter((r) => r.name.endsWith('.csv')).length);
  assert.equal(csvs, 6, 'seis CSV, uma vez cada');

  await page.getByRole('tab', { name: 'Linha do tempo' }).click();
  await page.locator('#linha table.tp').waitFor();
  assert.ok(scripts.has('ui/linhaDoTempo.js'), 'a Linha do tempo chega ao abrir a aba');
  await page.locator('#como-funciona').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => /\d+ × \d+/.test(document.getElementById('exemplo-conta').textContent));
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

// O código do site não chega: o "Carregando…" vira um aviso (não gira para sempre).
async function verificarFalhaDoCodigo(browser, url) {
  const { contexto, page } = await abrir(browser, CELULAR);
  await page.route('**/js/calculo.js', (r) => r.abort());
  await page.goto(url);
  const aviso = page.locator('#atualizado[role="alert"]');
  await aviso.waitFor();
  assert.match(await aviso.innerText(), /Não foi possível carregar o ranking/i);
  assert.equal(await page.locator('#atualizado .girando').count(), 0, 'sem o círculo girando');
  await contexto.close();
}

// Falha ao baixar o código de uma aba: aviso e "Tentar de novo", sem erro na página.
async function verificarFalhaDaAba(browser, url) {
  const { contexto, page } = await abrir(browser, DESKTOP);
  let falhar = true;
  await page.route('**/js/ui/linhaDoTempo.js', (r) => (falhar ? r.abort() : r.continue()));
  await page.goto(url);
  await linhas(page).first().waitFor();
  await page.getByRole('tab', { name: 'Linha do tempo' }).click();
  await page.locator('#linha [role="alert"]').getByText(/Não foi possível carregar/).waitFor();
  falhar = false;
  await page.locator('#linha').getByRole('button', { name: 'Tentar de novo' }).click();
  await page.locator('#linha table.tp').waitFor();
  await contexto.close();
}

async function verificarHistorico(browser, url) {
  const { contexto, page, erros } = await abrir(browser, CELULAR);
  await page.goto(url);
  await linhas(page).first().waitFor();
  assert.equal(hash(page), '');

  await page.getByRole('tab', { name: 'Linha do tempo' }).click();
  await page.locator('#linha table.tp').waitFor();
  assert.equal(hash(page), '#linha-do-tempo', 'a aba vai para o endereço');
  await page.reload();
  await page.locator('#linha table.tp').waitFor();
  assert.equal(await abaAtiva(page), 'linha', 'recarregar mantém a aba');

  await page.goBack();
  await page.waitForFunction(() => document.querySelector('#abas [aria-selected="true"]')?.dataset.aba === 'ranking');
  assert.equal(hash(page), '');
  assert.equal(await page.locator('#painel-ranking').isVisible(), true, 'voltar volta ao Ranking (não sai do site)');
  await page.goForward();
  await page.waitForFunction(() => document.querySelector('#abas [aria-selected="true"]')?.dataset.aba === 'linha');

  // Clube aberto: voltar fecha o detalhe; trocar de clube não acumula entradas.
  await page.getByRole('tab', { name: 'Ranking' }).click();
  await page.locator('#ranking button[data-abrir="Santos"]').click();
  await page.locator('#ranking tr.det').waitFor();
  await page.locator('#ranking button[data-abrir="Grêmio"]').click();
  assert.equal(await page.locator('#ranking button[data-abrir="Grêmio"]').getAttribute('aria-expanded'), 'true');
  await page.reload();
  await page.locator('#ranking tr.det').waitFor();
  assert.equal(await page.locator('#ranking button[data-abrir="Grêmio"]').getAttribute('aria-expanded'), 'true', 'recarregar mantém o clube aberto');
  await page.goBack();
  await page.locator('#ranking tr.det').waitFor({ state: 'detached' });
  assert.equal(await abaAtiva(page), 'ranking', 'voltar só fecha o detalhe');
  await page.goBack();
  await page.waitForFunction(() => document.querySelector('#abas [aria-selected="true"]')?.dataset.aba === 'linha');

  // Fechar pelo próprio clique também desfaz a entrada (o voltar seguinte não reabre).
  await page.getByRole('tab', { name: 'Ranking' }).click();
  await page.locator('#ranking button[data-abrir="Santos"]').click();
  await page.locator('#ranking tr.det').waitFor();
  await page.locator('#ranking button[data-abrir="Santos"]').click();
  await page.locator('#ranking tr.det').waitFor({ state: 'detached' });
  await page.waitForTimeout(100);
  assert.equal(await page.locator('#ranking tr.det').count(), 0);
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();

  // #meu-time sem time escolhido: fica no Ranking e o endereço se ajeita.
  const outro = await abrir(browser, CELULAR);
  await outro.page.goto(`${url}#meu-time`);
  await linhas(outro.page).first().waitFor();
  assert.equal(await abaAtiva(outro.page), 'ranking');
  assert.equal(hash(outro.page), '');
  await outro.contexto.close();
}

async function verificarLinkDoAmigo(browser, url) {
  const { contexto, page, erros } = await abrir(browser, DESKTOP);
  await page.goto(url);
  await linhas(page).first().waitFor();
  const link = await linkDeAmigo(page, { visao: { competicao: 'lib', modo: 'decadas', periodo: 2011 }, aba: 'linha' });
  assert.match(link, /^#f=[\w-]+&v=2&visao=lib\.decadas\.2011&aba=linha-do-tempo$/);
  // Link colado na mesma aba: a página se recarrega sozinha e abre como link.
  const recarregou1 = page.waitForEvent('load');
  await page.goto(url + link);
  await recarregou1;
  await faixa(page).waitFor();

  // O aviso diz o que o amigo mudou, sem "sua fórmula".
  const texto = await faixa(page).innerText();
  assert.match(texto, /Você está vendo a fórmula de um amigo/);
  assert.match(texto, /A fórmula do seu amigo muda:/);
  assert.deepEqual(await faixa(page).locator('li').allInnerTexts(), ['Campeão do Brasileirão: 20 pts (padrão 12)', 'Peso da época desligado']);
  assert.match(texto, /Libertadores · 2011–2020/, 'diz o recorte do link');
  assert.equal(await page.locator('#formula-titulo').innerText(), 'Fórmula do amigo'.toUpperCase());
  assert.doesNotMatch(await page.locator('#cartoes').innerText(), /sua fórmula/i);

  // A visão e a aba vieram do link (a imagem e o link mostram o mesmo recorte).
  assert.equal(await abaAtiva(page), 'linha');
  await page.locator('#linha table.tp').waitFor();
  assert.doesNotMatch(await page.locator('#linha .lt-intro').innerText(), /sua fórmula/);
  await page.locator('#linha table.tp tr[data-clube="Santos"] td[data-ano="2015"]').click();
  await page.locator('#linha section.lt-detalhe .ltd-expl').first().waitFor();
  assert.match(await page.locator('#linha section.lt-detalhe .ltd-expl').first().innerText(), /desta fórmula/, 'detalhe do ano: "desta fórmula"');
  await page.getByRole('tab', { name: 'Ranking' }).click();
  assert.equal(await page.locator('.pill[data-comp="lib"]').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('.pill[data-modo="decadas"]').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('select[data-periodo]').inputValue(), '2011');
  assert.match(hash(page), /^#f=[\w-]+&v=2&visao=lib\.decadas\.2011$/, 'trocar de aba mantém o link do amigo no endereço');

  // O link de compartilhar leva visão e aba.
  await page.locator('.pill[data-comp="br"]').click();
  await page.getByRole('tab', { name: 'Linha do tempo' }).click();
  const meu = await page.evaluate(async () => {
    let copiado = '';
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { copiado = t; } } });
    document.querySelector('[data-acao="compartilhar"]').click();
    document.querySelector('#dlg-compartilhar [data-acao="copiar-link"]').click();
    await new Promise((ok) => setTimeout(ok, 50));
    return copiado;
  });
  assert.match(meu, /#f=[\w-]+&v=2&visao=br\.decadas\.2011&aba=linha-do-tempo$/, `link com visão e aba (${meu})`);

  // "Voltar para a fórmula do autor": sem aviso, fórmula padrão, sem #f= (a aba fica).
  await faixa(page).getByRole('button', { name: 'Voltar para a fórmula do autor' }).click();
  assert.equal(await faixa(page).count(), 0);
  assert.equal(await page.locator('#nome-cfg').innerText(), 'Fórmula do autor (padrão)');
  assert.equal(hash(page), '#linha-do-tempo');
  // Voltar para uma entrada antiga (de quando o link estava aberto) não traz o #f= de volta.
  await page.goBack();
  await page.waitForFunction(() => document.querySelector('#abas [aria-selected="true"]')?.dataset.aba === 'ranking');
  assert.doesNotMatch(hash(page), /f=/, 'entrada antiga sem o #f=');
  assert.equal(await faixa(page).count(), 0);
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();

  // Link antigo (só #f=) continua abrindo na visão completa; visão inválida não estraga a fórmula.
  for (const [sufixo, nome] of [['', 'antigo'], ['&v=2&visao=lib.decadas.1931&aba=nada', 'visão inválida']]) {
    const o = await abrir(browser, CELULAR);
    await o.page.goto(url);
    await linhas(o.page).first().waitFor();
    const antigo = await linkDeAmigo(o.page);
    assert.match(antigo, /^#f=[\w-]+$/, 'visão e aba padrão: o link é igual ao antigo');
    // Link colado na mesma aba: a página se recarrega sozinha e abre como link.
    const recarregou2 = o.page.waitForEvent('load');
    await o.page.goto(url + antigo + sufixo);
    await recarregou2;
    await faixa(o.page).waitFor();
    assert.equal(await o.page.locator('.pill[data-comp="todas"]').getAttribute('aria-pressed'), 'true', nome);
    assert.equal(await abaAtiva(o.page), 'ranking', nome);
    assert.equal(await faixa(o.page).locator('li').count(), 2, nome);
    assert.doesNotMatch(await faixa(o.page).innerText(), /recorte/, nome);
    // Celular: as duas saídas visíveis sem rolar de lado.
    assert.ok(await o.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sem rolagem horizontal');
    await o.contexto.close();
  }
}

// Quem já tinha uma fórmula própria (não salva) e abre o link de um amigo: a saída do aviso volta para ela,
// sem gravar a do autor por cima; sem fórmula guardada, volta para a do autor sem gravar nada.
async function verificarVoltarParaMinha(browser, url) {
  const { contexto, page, erros } = await abrir(browser, DESKTOP);
  await page.goto(url);
  await linhas(page).first().waitFor();
  await page.locator('#formula-corpo input[data-caminho="pontos.br"][data-chave="campeao"]').fill('50');
  assert.equal(await page.locator('#nome-cfg').innerText(), 'Minha fórmula (não salva)');
  const guardada = await page.evaluate(() => localStorage.getItem('mdb-atual'));
  const link = await linkDeAmigo(page);
  // Link colado na mesma aba: a página se recarrega sozinha e abre como link.
  const recarregou3 = page.waitForEvent('load');
  await page.goto(url + link);
  await recarregou3;
  await faixa(page).waitFor();
  assert.equal(await faixa(page).getByRole('button', { name: 'Voltar para a fórmula do autor' }).count(), 0);
  await faixa(page).getByRole('button', { name: 'Voltar para a minha fórmula' }).click();
  assert.equal(await faixa(page).count(), 0);
  assert.equal(await page.locator('#nome-cfg').innerText(), 'Minha fórmula (não salva)');
  assert.equal(await page.locator('#formula-corpo input[data-caminho="pontos.br"][data-chave="campeao"]').inputValue(), '50');
  assert.equal(hash(page), '', 'sem #f=');
  assert.equal(await page.evaluate(() => localStorage.getItem('mdb-atual')), guardada, 'a fórmula guardada não foi trocada');
  await page.reload();
  await linhas(page).first().waitFor();
  assert.equal(await page.locator('#nome-cfg').innerText(), 'Minha fórmula (não salva)', 'recarregar mantém a minha');
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();

  const o = await abrir(browser, DESKTOP);
  await o.page.goto(url);
  await linhas(o.page).first().waitFor();
  const l2 = await linkDeAmigo(o.page);
  // Link colado na mesma aba: a página se recarrega sozinha e abre como link.
  const recarregou4 = o.page.waitForEvent('load');
  await o.page.goto(url + l2);
  await recarregou4;
  await faixa(o.page).getByRole('button', { name: 'Voltar para a fórmula do autor' }).click();
  assert.equal(await o.page.locator('#nome-cfg').innerText(), 'Fórmula do autor (padrão)');
  assert.equal(hash(o.page), '');
  assert.equal(await o.page.evaluate(() => localStorage.getItem('mdb-atual')), null, 'nada gravado');
  await o.contexto.close();
}

async function verificarMiniRanking(browser, url) {
  const { contexto, page, erros } = await abrir(browser, CELULAR, { hasTouch: true });
  await page.addInitScript(() => localStorage.setItem('mdb-time', '"Cruzeiro"'));
  await page.goto(url);
  await linhas(page).first().waitFor();
  const mini = page.locator('#mini-ranking');
  assert.equal(await mini.isVisible(), false, 'sem barra no topo da página');

  await page.locator('[data-acao="ajustar-formula"]').click();
  await mini.waitFor();
  assert.deepEqual(await mini.locator('.mini-item').evaluateAll((ls) => ls.map((l) => l.dataset.clube)),
    ['São Paulo', 'Flamengo', 'Palmeiras', 'Cruzeiro'], 'top 3 e o time do coração');
  assert.match(await mini.innerText(), /Top 3 agora/i);

  // Editar: o ranking muda na barra, com ▲▼ desde antes da mudança, e o campo nunca fica atrás da barra.
  const campo = page.locator('#formula-corpo input[data-caminho="pontos.br"][data-chave="campeao"]');
  await campo.click();
  await campo.fill('30');
  await page.waitForFunction(() => document.querySelector('#mini-ranking .mini-meu')?.textContent.includes('▲'));
  assert.match(await mini.locator('.mini-meu').getAttribute('aria-label'), /Cruzeiro, [\d.]+ pontos, subiu \d/);
  const relevancia = page.locator('#formula-corpo summary', { hasText: 'Torcida e relevância internacional' });
  await relevancia.click();
  for (const clube of ['Atlético-MG', 'Athletico', 'Botafogo']) {
    const c = page.locator(`#formula-corpo input[data-caminho="torcida.relevancia"][data-chave="${clube}"]`);
    await c.evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 20)); // campo bem no topo
    await c.focus();
    await page.waitForTimeout(50);
    const barra = await mini.boundingBox();
    const caixa = await c.boundingBox();
    assert.ok(caixa.y >= barra.y + barra.height, `campo ${clube} abaixo da barra (${caixa.y} ≥ ${barra.y + barra.height})`);
  }

  await mini.getByRole('button', { name: /Ver ranking completo/ }).click();
  await page.waitForFunction(() => document.getElementById('cartoes').getBoundingClientRect().top < innerHeight / 2);
  await mini.waitFor({ state: 'hidden' });
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();

  // Desktop: o painel fica ao lado da tabela, sem barra.
  const d = await abrir(browser, DESKTOP);
  await d.page.goto(url);
  await linhas(d.page).first().waitFor();
  await d.page.locator('#formula-corpo input').first().fill('30');
  await d.page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await d.page.waitForTimeout(200);
  assert.equal(await d.page.locator('#mini-ranking').isVisible(), false);
  await d.contexto.close();
}

async function verificarTabelaCelular(browser, url) {
  const { contexto, page, erros } = await abrir(browser, CELULAR);
  await page.goto(url);
  await linhas(page).first().waitFor();
  const cab = await page.locator('#ranking thead th').evaluateAll((ths) => ths.filter((t) => t.offsetParent !== null).map((t) => t.innerText.trim()));
  assert.deepEqual(cab, ['#', 'CLUBE', 'BR', 'LIB', 'OUTROS', 'TOTAL'], 'colunas legíveis no celular');
  const contas = await linhas(page).evaluateAll((trs) => trs.map((tr) => [...tr.querySelectorAll('td')]
    .filter((td) => td.offsetParent !== null && !td.classList.contains('pos') && !td.classList.contains('club'))
    .map((td) => Number(td.innerText.replace(/\./g, '').replace(',', '.').replace('−', '-')))));
  for (const c of contas) {
    const total = c.at(-1);
    const soma = c.slice(0, -1).reduce((a, b) => a + b, 0);
    assert.equal(Math.round(soma * 10), Math.round(total * 10), `BR + LIB + Outros = Total (${c})`);
  }
  assert.match(await page.locator('.nota-colunas').innerText(), /^BR: Brasileirão · LIB: Libertadores · Outros: Copa do Brasil, Sul-Americana, Mundial, estaduais e torcida\.$/);
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();

  const d = await abrir(browser, DESKTOP);
  await d.page.goto(url);
  await linhas(d.page).first().waitFor();
  assert.equal(await d.page.locator('.nota-colunas').isVisible(), false, 'desktop sem a nota');
  assert.equal(await d.page.locator('#ranking th.so-s').isVisible(), false, 'desktop sem "Outros"');
  assert.equal(await d.page.locator('#ranking thead .selo-logo:visible').count(), 5, 'desktop com os logos');
  await d.contexto.close();
}

async function verificarIndiceMeuTime(browser, url) {
  const { contexto, page, erros } = await abrir(browser, CELULAR);
  await page.addInitScript(() => localStorage.setItem('mdb-time', '"Cruzeiro"'));
  await page.goto(`${url}#meu-time`);
  await page.locator('#meu-time [data-secao="formulas"]').waitFor();
  const chips = page.locator('#meu-time .mt-indice [data-ir]');
  assert.deepEqual(await chips.allInnerTexts(), ['Evolução', 'Recordes', 'Momentos', 'Títulos', 'Pontos', 'Era de ouro', 'Rivais', 'Fórmulas']);
  for (const [chip, secao] of [['Rivais', 'rivais'], ['Títulos', 'galeria'], ['Fórmulas', 'formulas']]) {
    await page.locator('#meu-time .mt-indice').getByRole('button', { name: chip, exact: true }).click();
    await page.waitForFunction((s) => {
      const nav = document.querySelector('#meu-time .mt-indice').getBoundingClientRect();
      const t = document.querySelector(`#meu-time [data-secao="${s}"]`).getBoundingClientRect().top;
      return t >= nav.bottom - 2 && t < nav.bottom + 40;
    }, secao);
    await page.waitForFunction((c) => document.querySelector('#meu-time [aria-current="true"]')?.textContent === c, chip);
    const nav = await page.locator('#meu-time .mt-indice').boundingBox();
    assert.ok(Math.abs(nav.y) < 2, 'índice fixo no topo');
  }
  // Lista longa recolhida: "Ver mais" mostra o resto.
  const mais = page.locator('#meu-time [data-mais="momentos"]');
  if (await mais.count()) {
    assert.equal(await page.locator('#mt-lista-momentos > li:visible').count(), 3);
    await mais.click();
    assert.equal(await mais.getAttribute('aria-expanded'), 'true');
    assert.ok(await page.locator('#mt-lista-momentos > li:visible').count() > 3);
  }
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

await rodar('navegacao', 8774, [verificarCarregando, verificarFalhaDoCodigo, verificarFalhaDaAba, verificarHistorico, verificarLinkDoAmigo,
  verificarVoltarParaMinha, verificarMiniRanking, verificarTabelaCelular, verificarIndiceMeuTime]);
