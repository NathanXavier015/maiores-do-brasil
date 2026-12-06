// Verificação do painel "Sua fórmula" e do detalhamento por clube no Chromium.
// Uso: node testes/tela/formula.mjs  (sobe e derruba o próprio servidor na porta 8766)
import assert from 'node:assert/strict';
import { abrir, linhas, rodar } from './apoio.mjs';

const painel = (page) => page.locator('#formula-corpo');
const campo = (page, caminho, chave) => painel(page).locator(`input[data-caminho="${caminho}"][data-chave="${chave}"]`);
const totalSP = (page) => page.locator('#ranking tr.row[data-clube="São Paulo"] td.tot').innerText();
const focoEm = (page, caminho, chave) => page.evaluate(([c, k]) => {
  const a = document.activeElement;
  return a?.dataset.caminho === c && a?.dataset.chave === k;
}, [caminho, chave]);
const textoDaTabela = (page) => page.locator('#ranking').innerText();

async function verificarPainel(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.goto(url);
  await linhas(page).first().waitFor();
  assert.equal(await totalSP(page), '773');

  for (const secao of ['Pontos por competição', 'Peso da época', 'Bônus por sequência', 'Estaduais', 'Torcida']) {
    assert.equal(await painel(page).locator('summary', { hasText: secao }).count(), 1, `seção ${secao}`);
  }
  for (const nome of ['Brasileirão', 'Libertadores', 'Copa do Brasil', 'Sul-Americana', 'Mundial']) {
    assert.equal(await page.getByLabel(`Contar ${nome}`).count(), 1, `interruptor Contar ${nome}`);
  }
  assert.equal(await page.locator('aside#formula').evaluate((e) => getComputedStyle(e).position), 'sticky', 'painel fixo no desktop');
  assert.equal(await page.getByRole('link', { name: 'Ajustar fórmula' }).isVisible(), false, 'sem atalho no desktop');

  // Digitar vários dígitos sem perder o foco: campeão do Brasileirão = 50.
  const campeaoBR = campo(page, 'pontos.br', 'campeao');
  await campeaoBR.fill('');
  assert.equal(await totalSP(page), '773', 'campo vazio não altera a configuração');
  await campeaoBR.pressSequentially('50');
  assert.equal(await focoEm(page, 'pontos.br', 'campeao'), true, 'foco continua no campo enquanto digita');
  assert.equal(await campeaoBR.inputValue(), '50');
  assert.equal(await totalSP(page), '1.647', 'campeão do Brasileirão a 50 muda o total do São Paulo');

  // Apagar o campo: nada de NaN e, ao sair, o valor anterior volta.
  await campeaoBR.fill('');
  assert.ok(!(await textoDaTabela(page)).includes('NaN'), 'sem NaN com campo vazio');
  assert.equal(await totalSP(page), '1.647', 'campo vazio mantém o último valor válido');
  await campeaoBR.blur();
  assert.equal(await campeaoBR.inputValue(), '50', 'campo volta ao último valor válido ao perder o foco');

  // Peso da época desligado esconde os pesos por bloco; a seção continua aberta.
  await painel(page).locator('summary', { hasText: 'Peso da época' }).click();
  assert.match(await painel(page).locator('[data-ajuda="peso"]').innerText(), /Resultados recentes valem mais/, 'ajuda do peso da época');
  assert.equal(await page.getByLabel('2016–2025').count(), 1, 'peso do bloco mais recente');
  assert.equal(await page.getByRole('button', { name: 'Todas as colocações' }).count(), 1, 'alcance do peso');
  await page.getByLabel('Usar peso da época').uncheck();
  assert.equal(await page.getByLabel('2016–2025').count(), 0, 'pesos por bloco escondidos');
  assert.equal(await page.getByRole('button', { name: 'Todas as colocações' }).count(), 0, 'alcance escondido');
  assert.equal(await focoEm(page, 'pesoHistorico', 'ligado'), true, 'foco continua no interruptor');
  assert.equal(await painel(page).locator('details[data-secao="peso"]').evaluate((d) => d.open), true, 'seção continua aberta');
  await page.getByLabel('Usar peso da época').check();
  assert.equal(await page.getByLabel('2016–2025').count(), 1, 'pesos por bloco voltam');

  // Sequência: multiplicadores de queda só no alcance "Títulos e rebaixamentos".
  await painel(page).locator('summary', { hasText: 'Bônus por sequência' }).click();
  assert.equal(await page.getByLabel('2ª temporada fora ×').count(), 1);
  await page.getByRole('button', { name: 'Só títulos', exact: true }).click();
  assert.equal(await page.getByLabel('2ª temporada fora ×').count(), 0, 'multiplicadores de queda escondidos');
  assert.equal(await page.getByLabel('Tricampeão ×').count(), 1);
  assert.match(await painel(page).locator('[data-aviso="fora"]').innerText(), /temporada a mais fora da Série A.*sem multiplicador/,
    'sem a sequência de quedas, cada ano fora ainda custa a queda');

  // Restaurar padrão.
  await page.getByRole('button', { name: 'Restaurar padrão' }).click();
  assert.equal(await totalSP(page), '773', 'restaurar padrão volta ao 773');
  assert.equal(await campeaoBR.inputValue(), '12', 'campo volta ao padrão');
  assert.equal(await page.getByLabel('2ª temporada fora ×').count(), 1, 'alcance padrão restaurado');

  // Negativo no campeão da Libertadores é aceito.
  const campeaoLib = campo(page, 'pontos.lib', 'campeao');
  await campeaoLib.fill('-5');
  await campeaoLib.blur();
  assert.equal(await campeaoLib.inputValue(), '-5', 'negativo aceito');
  assert.equal(await totalSP(page), '613', 'negativo entra na conta');
  await page.getByRole('button', { name: 'Restaurar padrão' }).click();
  assert.equal(await totalSP(page), '773');

  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

async function verificarDetalhamento(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.goto(url);
  await linhas(page).first().waitFor();
  await page.locator('#ranking tr.row[data-clube="São Paulo"]').click();
  const itens = page.locator('#ranking tr.det .ev');
  await itens.first().waitFor();

  const dados = await itens.evaluateAll((els) => els.map((e) => {
    const r = e.getBoundingClientRect();
    return { comp: e.dataset.comp, ano: e.dataset.ano ? Number(e.dataset.ano) : null, x: Math.round(r.left), y: r.top, texto: e.innerText };
  }));
  assert.deepEqual(dados.slice(0, 2).map((d) => d.comp), ['est', 'tor'], 'estaduais e torcida primeiro');
  const comAno = dados.filter((d) => d.ano !== null);
  const anos = comAno.map((d) => d.ano);
  assert.equal(comAno[0].ano, Math.max(...anos), 'primeiro evento é o mais recente');
  assert.deepEqual(anos, [...anos].sort((a, b) => b - a), 'do mais recente para o mais antigo');

  const colunas = [...new Set(dados.map((d) => d.x))].sort((a, b) => a - b);
  assert.ok(colunas.length >= 2, `várias colunas (${colunas.length})`);
  const naColuna = (x) => comAno.filter((d) => d.x === x).sort((a, b) => a.y - b.y);
  const ultimaDaPrimeira = naColuna(colunas[0]).at(-1);
  const primeiraDaSegunda = naColuna(colunas[1])[0];
  assert.ok(primeiraDaSegunda.ano < ultimaDaPrimeira.ano,
    `fluxo em colunas: ${primeiraDaSegunda.ano} < ${ultimaDaPrimeira.ano}`);

  const tri = dados.find((d) => d.comp === 'br' && d.ano === 2008);
  assert.match(tri.texto, /2008/);
  assert.match(tri.texto, /Campeão/);
  assert.match(tri.texto, /12 × peso 3 × tri ×3 = 108/, 'conta do tri');
  const comFatorUm = comAno.filter((d) => / × 1 /.test(d.texto) || /×1 /.test(d.texto) || /peso 1\b/.test(d.texto));
  assert.deepEqual(comFatorUm.map((d) => d.texto), [], 'fatores iguais a 1 omitidos');
  // Sem nenhum fator, só o valor: nada de "2 = 2".
  const triviais = dados.filter((d) => /(-?[\d.,]+) = \1$/.test(d.texto.trim()));
  assert.deepEqual(triviais.map((d) => d.texto), [], 'sem contas do tipo "2 = 2"');
  const semi = comAno.find((d) => /Semifinal/.test(d.texto) && !/peso|×/.test(d.texto));
  assert.ok(semi && /Semifinal\s+\d+$/.test(semi.texto.trim()), `semifinal sem fatores mostra só o valor (${semi?.texto})`);
  assert.equal(await page.locator('#ranking tr.row[data-clube="São Paulo"] button.abrir').getAttribute('aria-expanded'), 'true');

  // Rebaixamentos do Cruzeiro.
  await page.locator('#ranking tr.row[data-clube="Cruzeiro"]').click();
  assert.equal(await page.locator('#ranking tr.det').count(), 1, 'só um detalhamento aberto');
  const cru = await itens.allInnerTexts();
  assert.ok(cru.some((t) => /2019/.test(t) && /Rebaixamento/.test(t) && /-12 × peso 3 = -36/.test(t)), 'queda de 2019');
  assert.ok(cru.some((t) => /2020/.test(t) && /Temporada fora da Série A/.test(t) && /-12 × peso 3 × 2ª temporada ×2 = -72/.test(t)), 'temporada fora de 2020');
  await page.screenshot({ path: '/tmp/formula-detalhe.png', fullPage: true });
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

async function verificarCelular(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 390, height: 844 });
  await page.goto(url);
  await linhas(page).first().waitFor();
  const atalho = page.getByRole('link', { name: 'Ajustar fórmula' });
  assert.equal(await atalho.isVisible(), true, 'atalho "Ajustar fórmula" no celular');
  const yPainel = await page.locator('aside#formula').evaluate((e) => e.getBoundingClientRect().top);
  const yTabela = await page.locator('#ranking').evaluate((e) => e.getBoundingClientRect().bottom);
  assert.ok(yPainel > yTabela, 'painel abaixo da tabela');
  await atalho.click();
  await page.waitForFunction(() => Math.abs(document.getElementById('formula').getBoundingClientRect().top) < 5);
  await page.locator('#ranking tr.row[data-clube="São Paulo"]').click();
  const largura = await page.evaluate(() => document.documentElement.scrollWidth);
  assert.ok(largura <= 390, `sem rolagem horizontal no celular (scrollWidth ${largura})`);
  // Destaque: "Ajustar fórmula" na fórmula padrão; "Compartilhar" depois de mudar algo.
  const fundoDe = (loc) => loc.evaluate((e) => getComputedStyle(e).backgroundColor);
  const compartilhar = page.getByRole('button', { name: 'Compartilhar', exact: true });
  const escuro = await fundoDe(atalho);
  assert.notEqual(escuro, await fundoDe(compartilhar), 'na fórmula padrão, só "Ajustar fórmula" em destaque');
  await page.locator('#formula-corpo input[data-caminho="pontos.br"][data-chave="campeao"]').fill('20');
  await page.waitForFunction(() => !document.getElementById('acoes').classList.contains('formula-padrao'));
  assert.equal(await fundoDe(compartilhar), escuro, 'depois de mudar a fórmula, "Compartilhar" em destaque');
  assert.notEqual(await fundoDe(atalho), escuro, '"Ajustar fórmula" volta ao normal');
  await page.screenshot({ path: '/tmp/formula-celular.png', fullPage: true });
  assert.deepEqual(erros, [], 'sem erros de console no celular');
  await contexto.close();
}

// Peso da época por competição: os pesos de cada competição (e dos estaduais) aparecem e mudam o ranking.
async function verificarPesoPorCompeticao(browser, url) {
  const { contexto, page, erros } = await abrir(browser, { width: 1280, height: 900 });
  await page.goto(url);
  await linhas(page).first().waitFor();
  await painel(page).locator('summary', { hasText: 'Peso da época' }).click();
  assert.equal(await campo(page, 'pesoHistorico.pesos', 0).count(), 1, 'pesos gerais');
  await page.getByRole('button', { name: 'Por competição' }).click();
  assert.equal(await campo(page, 'pesoHistorico.pesos', 0).count(), 0, 'sem os pesos gerais');
  for (const k of ['br', 'lib', 'cb', 'sul', 'mun', 'est']) assert.equal(await campo(page, `pesoHistorico.pesosPorComp.${k}`, 0).count(), 1, k);
  assert.equal(await campo(page, 'pesoHistorico.pesosPorComp.est', 0).inputValue(), '1', 'estaduais começam em 1');
  assert.equal(await totalSP(page), '773', 'com os pesos padrão, nada muda');
  await campo(page, 'pesoHistorico.pesosPorComp.est', 0).fill('3');
  assert.equal(await totalSP(page), '775', 'o Paulista de 2021 passa a valer 3');
  await campo(page, 'pesoHistorico.pesosPorComp.br', 1).fill('6'); // 2006–2015: o tri de 2006–2008
  assert.notEqual(await totalSP(page), '775', 'o peso do Brasileirão muda o total');
  await page.getByRole('button', { name: 'Iguais para todas' }).click();
  assert.equal(await totalSP(page), '773', 'de volta aos pesos gerais');
  assert.deepEqual(erros, [], 'sem erros de console');
  await contexto.close();
}

await rodar('formula', 8766, [verificarPainel, verificarDetalhamento, verificarCelular, verificarPesoPorCompeticao]);
