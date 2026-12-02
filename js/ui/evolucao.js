// "Evolução da pontuação" (aba Meu time): o total do clube ao fim de cada ano (linha, pontos na época) e, embaixo,
// o que mudou em cada ano (barras empilhadas sobre o zero: conquistas, reajuste do peso histórico e quedas),
// com os títulos marcados acima da linha. Passar o mouse mostra uma dica (que some ao sair, com Esc, com um toque
// ou clique fora e quando o ano muda); clique, toque ou Enter num ano abre o "Detalhe do ano" logo abaixo.
// Com o gráfico focado, ← → Home End escolhem o ano. Leitor de tela: rótulo com o resumo e uma tabela escondida.
import { htmlEscudo, escaparHtml } from '../escudos.js';
import { formatarPontos } from './tabela.js';
import { estiloCorVisivel } from './cores.js';
import { afastarRotulos } from './graficoLinhas.js';
import { htmlDetalhe } from './linhaDetalhe.js';
import { presetsDoPeriodo } from '../periodos.js';
import { destaquesDaEvolucao, TIPOS_QUEDA } from '../meuTime/evolucao.js';

const esc = escaparHtml;
const pts = (v) => formatarPontos(v).replace(/^-/, '−');
const comSinal = (v) => (v > 0 ? `+${pts(v)}` : pts(v));
const r1 = (n) => Math.round(n * 10) / 10;
const o = (clube) => `o ${esc(clube)}`; // para HTML
const oTexto = (clube) => `o ${clube}`; // para textContent e atributos postos pelo DOM (sem entidades)
const limpo = (v) => Math.round(v * 10) / 10; // sinal e zero como aparecem na tela (sem resíduo de ponto flutuante)

// Títulos marcados acima da linha: ordem fixa, cor e forma próprias (a forma é a segunda codificação da cor).
export const TITULOS = [
  ['br', 'Brasileirão'], ['lib', 'Libertadores'], ['cb', 'Copa do Brasil'], ['mun', 'Mundial'], ['sul', 'Sul-Americana'],
];
const ORDEM_TITULO = Object.fromEntries(TITULOS.map(([c], i) => [c, i]));
const PARTES = [
  ['conquistas', 'Conquistas'],
  ['reajuste', 'Reajuste do peso da época'],
  ['quedas', 'Rebaixamentos e temporadas fora da Série A'],
];

const TOPO = 40; // espaço para os títulos acima da linha
const VAO = 40; // entre o painel do total e o das variações (cabe o título "No ano")
const RODAPE = 26; // anos
const ESQ = 12;
const DIR = 62; // rótulo "310 pts" no fim da linha
const EIXO = 48; // coluna fixa dos números (fora da rolagem)
const PASSO_MIN = 9; // px por ano: abaixo disso o gráfico fica mais largo que a caixa e rola dentro dela
const ALTURAS = { normal: { total: 210, ano: 96 }, compacto: { total: 168, ano: 84 } };
const LARGURA_SEM_MEDIDA = 860;
const CONVITE = { ponteiro: 'Clique para ver o que mudou', toque: 'Toque para ver o que mudou', teclado: 'Enter mostra o que mudou' };
const semMouse = () => typeof matchMedia === 'function' && matchMedia('(hover: none)').matches;

// Marcas "redondas" (1, 2, 2,5, 5 × 10ⁿ) que cobrem [min, max] com cerca de `alvo` intervalos; o zero cai numa marca.
export function marcasBonitas(min, max, alvo = 4) {
  let [a, b] = [Math.min(min, max), Math.max(min, max)];
  if (a === b) b = a + 1;
  const bruto = (b - a) / alvo;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * potencia).find((p) => p >= bruto * (1 - 1e-9));
  const limpo = (v) => Math.round(v / passo) * passo;
  const inicio = limpo(Math.floor(a / passo + 1e-9) * passo);
  const fim = limpo(Math.ceil(b / passo - 1e-9) * passo);
  const marcas = [];
  for (let v = inicio; v <= fim + passo / 2; v += passo) marcas.push(Math.round(v * 1e6) / 1e6);
  return { min: marcas[0], max: marcas.at(-1), passo, marcas };
}

// Largura do SVG: ocupa a caixa e, com muitos anos para pouco espaço, fica mais largo (rola dentro dela).
export function larguraEvolucao(larguraCaixa, anos) {
  return Math.max(Math.floor(larguraCaixa) || 0, ESQ + DIR + anos * PASSO_MIN);
}

// Rótulos de ano: o menor intervalo (1, 2, 5, 10, 20) com ~36 px entre eles; 5 em diante caem em anos redondos.
function anosRotulados(anos, passo) {
  const intervalo = [1, 2, 5, 10, 20].find((n) => passo * n >= 36) ?? 20;
  const noRitmo = (a) => (intervalo <= 2 ? (a - anos[0]) % intervalo === 0 : a % intervalo === 0);
  return anos.map((a, i) => [a, i]).filter(([a]) => noRitmo(a));
}

// Partes de um ano empilhadas a partir do zero: as positivas para cima, as negativas para baixo (ordem fixa).
export function pilhasDoAno(p) {
  const subir = [];
  const descer = [];
  let topo = 0;
  let fundo = 0;
  for (const [parte] of PARTES) {
    const v = p[parte];
    if (v > 0) { subir.push({ parte, de: topo, ate: topo + v }); topo += v; }
  }
  for (const parte of ['reajuste', 'quedas', 'conquistas']) {
    const v = p[parte];
    if (v < 0) { descer.push({ parte, de: fundo, ate: fundo + v }); fundo += v; }
  }
  return { subir, descer, topo, fundo };
}

// Geometria do gráfico para a janela mostrada (e, se houver, a série do clube comparado na mesma janela).
export function geometriaEvolucao({ janela, comparada = null, largura, compacto = false }) {
  const alt = compacto ? ALTURAS.compacto : ALTURAS.normal;
  const n = janela.length;
  const passo = (largura - ESQ - DIR) / Math.max(n, 1);
  const x = (i) => ESQ + (i + 0.5) * passo;
  const indice = (px) => Math.min(n - 1, Math.max(0, Math.floor((px - ESQ) / passo)));
  const totais = [...janela.map((p) => p.total), ...(comparada ?? []).map((p) => p.total)];
  const escalaTotal = marcasBonitas(Math.min(0, ...totais), Math.max(0, ...totais), compacto ? 3 : 4);
  const pilhas = janela.map(pilhasDoAno);
  // Variações: o domínio é o dos dados (com folga), e só as marcas redondas que cabem nele são rotuladas.
  const [fundo, topo] = [Math.min(0, ...pilhas.map((s) => s.fundo)), Math.max(0, ...pilhas.map((s) => s.topo))];
  const redondas = marcasBonitas(fundo, topo, 4);
  const folga = Math.max(topo - fundo, 1) * 0.08;
  const [minAno, maxAno] = [fundo < 0 ? fundo - folga : 0, topo > 0 ? topo + folga : (fundo < 0 ? 0 : 1)];
  const escalaAno = { min: minAno, max: maxAno, marcas: redondas.marcas.filter((v) => v >= minAno && v <= maxAno) };
  const topoAno = TOPO + alt.total + VAO;
  const yTotal = (v) => TOPO + ((escalaTotal.max - v) / (escalaTotal.max - escalaTotal.min)) * alt.total;
  const yAno = (v) => topoAno + ((escalaAno.max - v) / (escalaAno.max - escalaAno.min)) * alt.ano;
  return {
    n, passo, x, indice, yTotal, yAno, escalaTotal, escalaAno, pilhas, topoAno,
    fimAno: topoAno + alt.ano, altura: topoAno + alt.ano + RODAPE, largura,
    larguraBarra: Math.max(2, Math.min(passo * 0.72, 26)),
  };
}

// Forma de cada título, centrada em (cx, cy), com "raio" r.
function forma(comp, cx, cy, r) {
  const [a, b] = [r1(cx), r1(cy)];
  switch (comp) {
    case 'lib': return `<path d="M${a},${r1(b - r * 1.25)} L${r1(a + r * 1.15)},${b} L${a},${r1(b + r * 1.25)} L${r1(a - r * 1.15)},${b} Z"/>`;
    case 'cb': return `<rect x="${r1(a - r * 0.9)}" y="${r1(b - r * 0.9)}" width="${r1(r * 1.8)}" height="${r1(r * 1.8)}" rx="0.8"/>`;
    case 'sul': return `<path d="M${a},${r1(b - r * 1.2)} L${r1(a + r * 1.15)},${r1(b + r * 0.9)} L${r1(a - r * 1.15)},${r1(b + r * 0.9)} Z"/>`;
    case 'mun': {
      const pontos = [];
      for (let k = 0; k < 10; k++) {
        const raio = k % 2 ? r * 0.55 : r * 1.35;
        const ang = -Math.PI / 2 + (k * Math.PI) / 5;
        pontos.push(`${r1(a + raio * Math.cos(ang))},${r1(b + raio * Math.sin(ang))}`);
      }
      return `<polygon points="${pontos.join(' ')}"/>`;
    }
    default: return `<circle cx="${a}" cy="${b}" r="${r1(r)}"/>`;
  }
}
export const amostraTitulo = (comp) => `<svg class="evo-t evo-t-${comp}" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" focusable="false">${forma(comp, 7, 7, 4.4)}</svg>`;

// Marcadores de título no gráfico: só as competições (os estaduais somam na barra de conquistas, sem marcador).
const titulosDoAno = (p) => p.eventos.filter((e) => e.tipo === 'campeao' && e.comp !== 'est').sort((a, b) => ORDEM_TITULO[a.comp] - ORDEM_TITULO[b.comp]);
const caminho = (pontos) => pontos.map(([px, py], i) => `${i ? 'L' : 'M'}${r1(px)},${r1(py)}`).join(' ');

// SVG do gráfico (sem os números do eixo, que ficam na coluna fixa de svgEixo).
// destaques: anos com o valor escrito acima (ou abaixo) da barra — o maior ganho e o ano mais difícil.
export function svgEvolucao({ janela, comparada = null, g, anoMarcado = null, destaques = [] }) {
  const anos = janela.map((p) => p.ano);
  let s = '';
  for (const v of g.escalaTotal.marcas) {
    s += `<line class="evo-grade${v === 0 ? ' evo-zero' : ''}" x1="0" x2="${g.largura}" y1="${r1(g.yTotal(v))}" y2="${r1(g.yTotal(v))}"/>`;
  }
  for (const v of g.escalaAno.marcas) {
    s += `<line class="evo-grade${v === 0 ? ' evo-zero' : ''}" x1="0" x2="${g.largura}" y1="${r1(g.yAno(v))}" y2="${r1(g.yAno(v))}"/>`;
  }
  const iMarcado = anos.indexOf(anoMarcado);
  const rotulados = anosRotulados(anos, g.passo).filter(([, i]) => iMarcado < 0 || i === iMarcado || Math.abs(i - iMarcado) * g.passo >= 34);
  for (const [a, i] of rotulados) {
    if (i !== iMarcado) s += `<text class="evo-ano-rot" x="${r1(g.x(i))}" y="${g.altura - 8}" text-anchor="middle">${a}</text>`;
  }
  if (iMarcado >= 0) s += `<line class="evo-marca" x1="${r1(g.x(iMarcado))}" x2="${r1(g.x(iMarcado))}" y1="${TOPO - 8}" y2="${g.fimAno + 4}"/>`;

  // Área e linha do total; a do clube comparado, tracejada, por baixo.
  const zero = r1(g.yTotal(Math.max(g.escalaTotal.min, Math.min(0, g.escalaTotal.max))));
  const meus = janela.map((p, i) => [g.x(i), g.yTotal(p.total)]);
  if (meus.length) {
    s += `<path class="evo-area-total" d="${caminho(meus)} L${r1(meus.at(-1)[0])},${zero} L${r1(meus[0][0])},${zero} Z"/>`;
  }
  if (comparada) s += `<path class="evo-linha-comp" d="${caminho(comparada.map((p, i) => [g.x(i), g.yTotal(p.total)]))}"/>`;
  s += `<path class="evo-halo" d="${caminho(meus)}"/><path class="evo-linha" d="${caminho(meus)}"/>`;

  // Um grupo por ano: barras empilhadas (2 px de folga entre as partes) e os títulos acima da linha.
  const largura = g.larguraBarra;
  janela.forEach((p, i) => {
    const cx = g.x(i);
    let barras = '';
    const { subir, descer } = g.pilhas[i];
    for (const lista of [subir, descer]) {
      lista.forEach((seg, k) => {
        let [y0, y1] = [g.yAno(seg.de), g.yAno(seg.ate)];
        if (k > 0) y0 += y1 < y0 ? -2 : 2; // folga para a parte de baixo/de cima
        const topo = Math.min(y0, y1);
        const altura = Math.abs(y1 - y0);
        if (altura < 0.5) return;
        barras += `<rect class="evo-b evo-b-${seg.parte}" x="${r1(cx - largura / 2)}" y="${r1(topo)}" width="${r1(largura)}" height="${r1(altura)}" rx="${largura >= 6 ? 1.5 : 0.5}"/>`;
      });
    }
    const raio = Math.max(2.4, Math.min(4.2, g.passo * 0.36));
    const titulos = titulosDoAno(p).map((e, k) => `<g class="evo-t-${e.comp}">${forma(e.comp, cx, g.yTotal(p.total) - 10 - k * (raio * 2.4), raio)}</g>`).join('');
    const destaque = destaques.find((d) => d.ano === p.ano);
    if (destaque) {
      const { topo, fundo } = g.pilhas[i];
      const y = destaque.valor > 0 ? g.yAno(topo) - 4 : g.yAno(fundo) + 12;
      barras += `<text class="evo-b-rot" x="${r1(cx)}" y="${r1(y)}" text-anchor="middle">${comSinal(destaque.valor)}</text>`;
    }
    s += `<g class="evo-ano" data-ano="${p.ano}">${barras}${titulos ? `<g class="evo-titulos">${titulos}</g>` : ''}</g>`;
  });

  // Ano marcado: ponto na linha (e na comparada) e o ano em destaque embaixo.
  if (iMarcado >= 0) {
    const xm = r1(g.x(iMarcado));
    if (comparada) s += `<circle class="evo-ponto-comp" cx="${xm}" cy="${r1(g.yTotal(comparada[iMarcado].total))}" r="4.5"/>`;
    s += `<circle class="evo-ponto" cx="${xm}" cy="${r1(g.yTotal(janela[iMarcado].total))}" r="5.5"/>`;
    const ancora = iMarcado === 0 ? 'start' : iMarcado === anos.length - 1 ? 'end' : 'middle';
    const dx = ancora === 'start' ? -6 : ancora === 'end' ? 6 : 0;
    s += `<text class="evo-ano-marcado" x="${r1(Number(xm) + dx)}" y="${g.altura - 8}" text-anchor="${ancora}">${anoMarcado}</text>`;
  }

  // Mira do mouse (posicionada pela página, sem redesenhar).
  s += `<g class="evo-mira" visibility="hidden"><line x1="0" x2="0" y1="${TOPO - 8}" y2="${g.fimAno + 4}"/>`
    + `${comparada ? '<circle class="evo-mira-comp" r="4"/>' : ''}<circle class="evo-mira-ponto" r="5"/></g>`;

  // Totais no fim das linhas (afastados se estiverem perto).
  const ultimo = janela.length - 1;
  if (ultimo >= 0) {
    const rotulos = [janela[ultimo].total, ...(comparada ? [comparada[ultimo].total] : [])];
    afastarRotulos(rotulos.map((v) => g.yTotal(v)), 15).forEach((y, k) => {
      s += `<text class="evo-fim${k ? ' evo-fim-comp' : ''}" x="${r1(g.x(ultimo) + 8)}" y="${r1(y + 4)}">${pts(rotulos[k])} pts</text>`;
    });
  }
  return `<svg class="evo-svg-grafico" width="${g.largura}" height="${g.altura}" viewBox="0 0 ${g.largura} ${g.altura}" aria-hidden="true" focusable="false">${s}</svg>`;
}

// Coluna fixa com os números dos dois painéis (não rola com o gráfico).
export function svgEixo(g) {
  let s = `<text class="evo-eixo-tit" x="${EIXO - 6}" y="${TOPO - 22}" text-anchor="end">Total</text>`
    + `<text class="evo-eixo-tit" x="${EIXO - 6}" y="${g.topoAno - 12}" text-anchor="end">No ano</text>`;
  for (const v of g.escalaTotal.marcas) s += `<text class="evo-eixo" x="${EIXO - 6}" y="${r1(g.yTotal(v) + 4)}" text-anchor="end">${pts(v)}</text>`;
  for (const v of g.escalaAno.marcas) s += `<text class="evo-eixo" x="${EIXO - 6}" y="${r1(g.yAno(v) + 4)}" text-anchor="end">${comSinal(v)}</text>`;
  return `<svg width="${EIXO}" height="${g.altura}" viewBox="0 0 ${EIXO} ${g.altura}" aria-hidden="true" focusable="false">${s}</svg>`;
}

// "+59", "+16 / −12" (ganhos e perdas do ano) ou "sem mudança".
export function textoVariacao(p) {
  const partes = PARTES.map(([k]) => limpo(p[k]));
  const ganhos = partes.filter((v) => v > 0).reduce((a, b) => a + b, 0);
  const perdas = partes.filter((v) => v < 0).reduce((a, b) => a + b, 0);
  if (ganhos && perdas) return `${comSinal(ganhos)} / ${comSinal(perdas)}`;
  if (ganhos || perdas) return comSinal(ganhos || perdas);
  return 'sem mudança';
}

const MAX_DICA = 3;
// Conteúdo da dica de um ano: total, variação, os principais itens e o clube comparado.
export function htmlDica(p, comparado, nomeComparado, convite) {
  // Mesmo agrupamento das barras (serieDePontos): rebaixamentos e anos fora são "quedas", o resto "conquistas".
  const itens = p.eventos.map((e) => ({ rotulo: e.rotulo, pontos: e.pontos, parte: TIPOS_QUEDA.has(e.tipo) ? 'quedas' : 'conquistas' }))
    .sort((a, b) => Math.abs(b.pontos) - Math.abs(a.pontos));
  const mostrados = itens.slice(0, MAX_DICA);
  if (limpo(p.reajuste)) mostrados.push({ rotulo: 'Reajuste do peso da época', pontos: p.reajuste, parte: 'reajuste' });
  const resto = itens.length - Math.min(itens.length, MAX_DICA);
  const lista = mostrados.map((i) => `<li><i class="evo-q evo-q-${i.parte}" aria-hidden="true"></i><span>${esc(i.rotulo)}</span><b>${comSinal(i.pontos)}</b></li>`).join('')
    + (resto > 0 ? `<li class="evo-dica-resto">e mais ${resto}</li>` : '');
  const variacao = limpo(p.variacao);
  const saldo = textoVariacao(p).includes('/') ? ` <span>(saldo ${comSinal(variacao)})</span>` : '';
  return `<div class="evo-dica-topo"><b>${p.ano}</b><span>${pts(p.total)} pts</span></div>`
    + `<div class="evo-dica-var">${textoVariacao(p)}${textoVariacao(p) !== 'sem mudança' ? ' no ano' : ''}${saldo}</div>`
    + (lista ? `<ul>${lista}</ul>` : '')
    + (comparado ? `<div class="evo-dica-comp">${esc(nomeComparado)}: ${pts(comparado.total)} pts</div>` : '')
    + (convite ? `<small>${convite}</small>` : '');
}

// Resumo para o leitor de tela (rótulo da caixa do gráfico).
export function textoResumo(nome, janela, ganho) {
  if (!janela.length) return `Pontuação d${oTexto(nome)}: sem anos no período.`;
  const [ini, fim] = [janela[0], janela.at(-1)];
  return `Pontuação d${oTexto(nome)} de ${ini.ano} a ${fim.ano}: de ${pts(ini.total)} a ${pts(fim.total)} pts`
    + (ganho.ano !== null ? `; maior ganho em ${ganho.ano}, ${comSinal(ganho.valor)}` : '')
    + '. Com o gráfico focado, as setas ← → escolhem o ano e Enter mostra o que mudou.';
}

const textoAnuncio = (p) => `${p.ano}: ${pts(p.total)} pts, ${textoVariacao(p)}${textoVariacao(p) !== 'sem mudança' ? ' no ano' : ''}. Enter mostra o que mudou.`;

function htmlTabela(nome, janela) {
  const linhas = janela.map((p) => `<tr><th scope="row">${p.ano}</th><td>${pts(p.total)}</td><td>${comSinal(p.conquistas)}</td>`
    + `<td>${comSinal(p.reajuste)}</td><td>${comSinal(p.quedas)}</td></tr>`).join('');
  return `<caption>Pontuação d${o(nome)} ano a ano, em pontos na época</caption>`
    + '<thead><tr><th scope="col">Ano</th><th scope="col">Total</th><th scope="col">Conquistas</th>'
    + '<th scope="col">Reajuste do peso da época</th><th scope="col">Rebaixamentos e temporadas fora da Série A</th></tr></thead>'
    + `<tbody>${linhas}</tbody>`;
}

function htmlControles(dados, base) {
  const { de, ate } = dados.opcoes;
  const anos = Array.from({ length: base.ultimoAno - base.primeiroAno + 1 }, (_, i) => base.primeiroAno + i);
  const seletor = (campo, rotulo, valor) => `<select data-evo-periodo="${campo}" aria-label="${rotulo}">`
    + anos.map((a) => `<option value="${a}"${a === valor ? ' selected' : ''}>${a}</option>`).join('') + '</select>';
  const presets = presetsDoPeriodo(base.primeiroAno, base.ultimoAno).map((p) => `<button type="button" class="pill" data-evo-preset="${p.id}" `
    + `aria-pressed="${p.de === de && p.ate === ate}">${p.rotulo}</button>`).join('');
  const { rival, acima } = dados.sugestoes;
  // O clube comparado fica selecionado uma vez só: nas sugestões, se estiver lá; senão, na lista de todos.
  const opcao = (nome, rotulo = nome, sugestao = true) => `<option value="${esc(nome)}"`
    + `${nome === dados.comparar?.clube && (sugestao || (nome !== rival && nome !== acima)) ? ' selected' : ''}>${esc(rotulo)}</option>`;
  const sugestoes = [rival && opcao(rival, `${rival} (rival direto)`), acima && acima !== rival && opcao(acima, `${acima} (${dados.sugestoes.rotuloAcima})`)].filter(Boolean);
  const todos = [...base.clubes.keys()].filter((c) => c !== dados.clube).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  return `<div class="frow"><span class="flbl">Período</span>`
    + `<span class="lt-intervalo">De ${seletor('de', 'Primeiro ano mostrado', de)} até ${seletor('ate', 'Último ano mostrado', ate)}</span>`
    + `<div class="pills" role="group" aria-label="Atalhos de período">${presets}</div></div>`
    + `<div class="frow"><label class="flbl" for="evo-comparar">Comparar com</label><select id="evo-comparar" data-evo-comparar>`
    + `<option value=""${dados.comparar ? '' : ' selected'}>Ninguém</option>`
    + (sugestoes.length ? `<optgroup label="Sugestões">${sugestoes.join('')}</optgroup>` : '')
    + `<optgroup label="Todos os clubes">${todos.map((c) => opcao(c, c, false)).join('')}</optgroup></select></div>`;
}

function htmlLegenda(dados, base, janela) {
  const clube = base.clubes.get(dados.clube);
  const linha = (c, classe) => `<span class="evo-leg-clube" style="${esc(estiloCorVisivel(c))}"><i class="${classe}" aria-hidden="true"></i>`
    + `${htmlEscudo(c, 18)}<span>${esc(c.nome)}</span></span>`;
  const comps = new Set(janela.flatMap((p) => titulosDoAno(p).map((e) => e.comp)));
  const titulos = TITULOS.filter(([c]) => comps.has(c)).map(([c, nome]) => `<span>${amostraTitulo(c)}${nome}</span>`).join('');
  return `<div class="evo-leg-linhas">${linha(clube, 'evo-leg-linha')}`
    + (dados.comparar ? linha(base.clubes.get(dados.comparar.clube), 'evo-leg-tracejada') : '') + '</div>'
    + `<div class="evo-leg-barras">${PARTES.map(([k, nome]) => `<span><i class="evo-q evo-q-${k}" aria-hidden="true"></i>${nome}</span>`).join('')}</div>`
    + (titulos ? `<div class="evo-leg-titulos"><span class="evo-leg-rot">Títulos d${o(dados.clube)}:</span>${titulos}</div>` : '');
}

function htmlDestaques(lista) {
  return lista.map((d) => (d.ano !== null && d.tipo !== 'peso'
    ? `<li class="evo-dest evo-dest-${d.tipo}"><button type="button" data-evo-ano="${d.ano}">${esc(d.texto)}<span class="evo-ver" aria-hidden="true">→</span>`
      + '<span class="vh"> (ver o que mudou)</span></button></li>'
    : `<li class="evo-dest evo-dest-${d.tipo}"><span>${esc(d.texto)}</span></li>`)).join('');
}

export function introEvolucao(nome, convite = 'Clique') {
  return `A linha é o total d${oTexto(nome)} no fim de cada ano. As barras mostram o que mudou em cada ano: as conquistas (verde) `
    + 'somam, os rebaixamentos e as temporadas fora da Série A (vermelho) tiram, e o reajuste do peso da época (cinza) muda o valor '
    + 'dos resultados antigos conforme eles envelhecem. Tudo em pontos na época, como na Linha do tempo. '
    + `${convite} num ano para ver o que mudou.`;
}

// Nota dos extras ligados sem ano (entram iguais em todos os anos): os estaduais de antes do 1º ano da base e a torcida;
// extras: { estaduais, torcida } (null = desligado).
export function textoNotaExtras(extras, primeiroAno) {
  const partes = [];
  if (extras?.estaduais != null) partes.push(`estaduais de antes de ${primeiroAno} (${pts(extras.estaduais)} pts)`);
  if (extras?.torcida != null) partes.push(`torcida (${pts(extras.torcida)} pts)`);
  if (!partes.length) return '';
  const texto = partes.join(' e ');
  const um = partes.length === 1 && extras.estaduais == null; // "estaduais" já é plural; só "torcida" sozinha é singular
  return `${texto[0].toUpperCase()}${texto.slice(1)} não ${um ? 'tem' : 'têm'} ano: já ${um ? 'entra' : 'entram'} no total desde ${primeiroAno}.`;
}

// ---- Página ----

const desenhado = new WeakMap(); // elemento -> último HTML posto nele (só troca quando muda)
const geometrias = new WeakMap(); // seção -> { g, janela, comparada, dados }
const dicaAberta = new WeakMap(); // seção -> { ano, teclado }
const tecladoPendente = new WeakMap(); // seção -> true: o ano mudou pelas setas (mostrar a dica depois do desenho)
const pressionado = new WeakMap(); // seção -> { ano, tipo } no pointerdown
// "clube|ano" do painel aberto (novo: o foco vai para ele). Fora da seção, que é refeita quando a fórmula muda:
// redesenhar com o mesmo painel aberto não tira o foco de quem está editando a fórmula.
let detalheMostrado = null;
// Rolagem do gráfico dentro da caixa (celular): a janela desenhada ("de|ate|clube") e onde o leitor deixou.
// Fora da seção, que é refeita quando a fórmula muda: mexer na fórmula não joga o leitor de volta para hoje.
let rolagemSalva = { chave: null, esquerda: 0 };
let atual = null; // a seção do último desenho (para os ouvintes do documento, ligados uma vez só)

// Guarda a rolagem do gráfico desenhado antes de a aba ser refeita (o evento de rolagem chega um quadro depois,
// e uma edição rápida da fórmula refaria a seção antes dele).
export function lembrarRolagemEvolucao() {
  const caixa = atual?.isConnected ? atual.querySelector('.evo-caixa') : null;
  if (caixa && rolagemSalva.chave !== null) rolagemSalva = { ...rolagemSalva, esquerda: caixa.scrollLeft };
}

function trocar(alvo, html) {
  if (desenhado.get(alvo) === html) return false;
  alvo.innerHTML = html;
  desenhado.set(alvo, html);
  return true;
}

function montarEsqueleto(el, nome) {
  el.innerHTML = `<h3 id="evo-titulo">Evolução da pontuação</h3><p class="mt-frase evo-intro"></p>
    <div class="evo-controles"></div>
    <div class="evo-legenda"></div>
    <div class="evo-area">
      <div class="evo-eixo-col"></div>
      <div class="evo-caixa" tabindex="0" role="region" data-acao="evolucao"><div class="evo-svg"></div></div>
      <div class="evo-dica" role="tooltip" hidden></div>
    </div>
    <ul class="evo-destaques" aria-label="Destaques do período"></ul>
    <p class="mt-nota evo-nota"></p>
    <section class="lt-detalhe evo-detalhe" role="region" aria-labelledby="evo-detalhe-titulo" tabindex="-1" hidden></section>
    <div class="vh"><table class="evo-tabela"></table></div>
    <p class="vh evo-anuncio" role="status" aria-live="polite"></p>`;
  el.querySelector('.evo-intro').textContent = introEvolucao(nome, semMouse() ? 'Toque' : 'Clique');
  ligarDocumento(el.ownerDocument);
  const caixa = el.querySelector('.evo-caixa');
  // Dica aberta pelo teclado só vale enquanto o gráfico tem o foco.
  caixa.addEventListener('focusout', () => {
    if (dicaAberta.get(el)?.teclado) esconderDica(el);
  });
}

// Uma vez por documento: toque ou clique fora do gráfico e Esc fecham a dica da seção desenhada por último.
const documentosLigados = new WeakSet();
function ligarDocumento(doc) {
  if (documentosLigados.has(doc)) return;
  documentosLigados.add(doc);
  doc.addEventListener('pointerdown', (e) => {
    if (!atual?.isConnected || !dicaAberta.has(atual)) return;
    if (!(e.target instanceof Node) || !atual.querySelector('.evo-caixa').contains(e.target)) esconderDica(atual);
  }, true);
  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && atual?.isConnected && dicaAberta.has(atual)) esconderDica(atual);
  });
}

function esconderDica(el) {
  dicaAberta.delete(el);
  const dica = el.querySelector('.evo-dica');
  if (dica) dica.hidden = true;
  el.querySelector('.evo-mira')?.setAttribute('visibility', 'hidden');
}

// Dica e mira no ano de índice i (posição dentro da área visível do gráfico).
function mostrarDica(el, i, teclado) {
  const info = geometrias.get(el);
  if (!info || i < 0 || i >= info.janela.length) return;
  const { g, janela, comparada, dados } = info;
  const p = janela[i];
  const convite = teclado ? CONVITE.teclado : semMouse() ? CONVITE.toque : CONVITE.ponteiro;
  const dica = el.querySelector('.evo-dica');
  dica.innerHTML = htmlDica(p, comparada?.[i], dados.comparar?.clube, convite);
  dica.hidden = false;
  dicaAberta.set(el, { ano: p.ano, teclado });
  const mira = el.querySelector('.evo-mira');
  if (mira) {
    const x = r1(g.x(i));
    mira.setAttribute('visibility', 'visible');
    mira.querySelector('line').setAttribute('x1', x);
    mira.querySelector('line').setAttribute('x2', x);
    const ponto = mira.querySelector('.evo-mira-ponto');
    ponto.setAttribute('cx', x);
    ponto.setAttribute('cy', r1(g.yTotal(p.total)));
    const pc = mira.querySelector('.evo-mira-comp');
    if (pc && comparada) {
      pc.setAttribute('cx', x);
      pc.setAttribute('cy', r1(g.yTotal(comparada[i].total)));
    }
  }
  // Ao lado do ano, do lado em que cabe, dentro da área (a caixa pode estar rolada).
  const caixa = el.querySelector('.evo-caixa');
  const area = el.querySelector('.evo-area');
  const xNaArea = caixa.offsetLeft + g.x(i) - caixa.scrollLeft;
  const largura = dica.offsetWidth;
  const folga = 16;
  const limite = area.clientWidth - 4;
  let esquerda = xNaArea + folga + largura <= limite ? xNaArea + folga : xNaArea - folga - largura;
  esquerda = Math.max(4, Math.min(esquerda, limite - largura));
  dica.style.left = `${Math.round(esquerda)}px`;
  dica.style.top = '8px'; // no alto, ao lado da mira: cobre pouco da linha, que costuma subir para a direita
}

// Quando o gráfico rola dentro da caixa (celular), traz o ano à vista.
function manterVisivel(caixa, x) {
  if (x < caixa.scrollLeft + 30 || x > caixa.scrollLeft + caixa.clientWidth - 30) caixa.scrollLeft = x - caixa.clientWidth / 2;
}

function indiceDaTecla(tecla, i, ultimo) {
  const destino = { ArrowLeft: i < 0 ? ultimo : i - 1, ArrowRight: i < 0 ? ultimo : i + 1, Home: 0, End: ultimo }[tecla];
  return destino === undefined ? undefined : Math.min(ultimo, Math.max(0, destino));
}

function renderDetalhe(el, dados, base, aoMudar) {
  const painel = el.querySelector('.evo-detalhe');
  if (!dados.detalhe) {
    painel.hidden = true;
    trocar(painel, '');
    detalheMostrado = null;
    return;
  }
  trocar(painel, htmlDetalhe(dados.detalhe, base, { idTitulo: 'evo-detalhe-titulo', deAmigo: Boolean(dados.deAmigo) }));
  painel.hidden = false;
  const chave = `${dados.clube}|${dados.detalhe.ano}`;
  if (detalheMostrado !== chave) {
    detalheMostrado = chave;
    painel.focus({ preventScroll: true });
    painel.querySelector('.ltd-topo').scrollIntoView({ block: 'nearest' });
  }
  const fechar = () => {
    aoMudar({ detalhe: null });
    el.querySelector('.evo-caixa')?.focus({ preventScroll: true });
  };
  painel.onclick = (e) => {
    if (e.target.closest('[data-acao="fechar-detalhe"]')) fechar();
  };
  painel.onkeydown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      fechar();
    }
  };
}

// el: a seção (data-secao="evolucao"). dados: { clube, serie, comparar: { clube, serie } | null, opcoes: { de, ate },
// ano (marcado ou null), detalhe (detalharAno do ano aberto ou null), sugestoes: { rival, acima, rotuloAcima }, pesoLigado,
// extras: { estaduais, torcida } (pontos fixos dos extras ligados; null = desligado) }. aoMudar recebe { de?, ate?, comparar?, ano?, detalhe? }.
export function renderEvolucao(el, dados, base, aoMudar) {
  if (!el.querySelector('.evo-caixa')) montarEsqueleto(el, dados.clube);
  atual = el;
  const { de, ate } = dados.opcoes;
  const janela = dados.serie.filter((p) => p.ano >= de && p.ano <= ate);
  const comparada = dados.comparar ? dados.comparar.serie.filter((p) => p.ano >= de && p.ano <= ate) : null;
  const destaques = destaquesDaEvolucao(dados.serie, { de, ate, pesoLigado: dados.pesoLigado });
  const clube = base.clubes.get(dados.clube);
  el.setAttribute('style', `${estiloCorVisivel(clube)};${comparada ? estiloCorVisivel(base.clubes.get(dados.comparar.clube)).replace(/--cv-/g, '--cvc-') : ''}`);

  const controles = el.querySelector('.evo-controles');
  trocar(controles, htmlControles(dados, base));
  trocar(el.querySelector('.evo-legenda'), htmlLegenda(dados, base, janela));

  const caixa = el.querySelector('.evo-caixa');
  const compacto = (caixa.clientWidth || LARGURA_SEM_MEDIDA) < 600;
  const largura = larguraEvolucao(caixa.clientWidth || LARGURA_SEM_MEDIDA, janela.length);
  const g = geometriaEvolucao({ janela, comparada, largura, compacto });
  geometrias.set(el, { g, janela, comparada, dados });
  el.querySelector('.evo-svg').innerHTML = svgEvolucao({ janela, comparada, g, anoMarcado: dados.ano, destaques: destaques.filter((d) => d.tipo !== 'peso' && d.ano !== null) });
  trocar(el.querySelector('.evo-eixo-col'), svgEixo(g));
  // Janela nova (ou outro clube): começa nos anos mais recentes; senão, mantém a rolagem do leitor.
  const chaveJanela = `${de}|${ate}|${dados.clube}`;
  caixa.scrollLeft = rolagemSalva.chave === chaveJanela ? rolagemSalva.esquerda : caixa.scrollWidth;
  rolagemSalva = { chave: chaveJanela, esquerda: caixa.scrollLeft };
  caixa.setAttribute('aria-label', textoResumo(dados.clube, janela, destaques[0]));
  const iMarcado = janela.findIndex((p) => p.ano === dados.ano);

  trocar(el.querySelector('.evo-destaques'), htmlDestaques(destaques));
  const notas = [`Contagem sempre acumulada desde ${base.primeiroAno}: o período só escolhe os anos mostrados.`];
  const extras = textoNotaExtras(dados.extras, base.primeiroAno);
  if (extras) notas.push(extras);
  trocar(el.querySelector('.evo-nota'), notas.join(' '));
  trocar(el.querySelector('.evo-tabela'), htmlTabela(dados.clube, janela));
  renderDetalhe(el, dados, base, aoMudar);

  // A dica do mouse acompanha o ano sob ele; a das setas aparece depois do desenho, no ano marcado.
  const aberta = dicaAberta.get(el);
  if (tecladoPendente.get(el) && iMarcado >= 0 && el.ownerDocument.activeElement === caixa) {
    tecladoPendente.delete(el);
    manterVisivel(caixa, g.x(iMarcado));
    mostrarDica(el, iMarcado, true);
  } else if (aberta && !aberta.teclado) {
    const i = janela.findIndex((p) => p.ano === aberta.ano);
    if (i >= 0) mostrarDica(el, i, false);
    else esconderDica(el);
  } else if (aberta) {
    esconderDica(el); // ano mudou por outro caminho (clique, período, fórmula)
  }

  const indiceNoPonteiro = (e) => g.indice(e.clientX - el.querySelector('svg.evo-svg-grafico').getBoundingClientRect().left);
  caixa.onpointermove = (e) => {
    if (e.pointerType !== 'mouse' || !janela.length) return;
    const i = indiceNoPonteiro(e);
    if (dicaAberta.get(el)?.ano !== janela[i].ano || dicaAberta.get(el)?.teclado) mostrarDica(el, i, false);
  };
  caixa.onpointerleave = (e) => {
    if (e.pointerType === 'mouse' && dicaAberta.has(el) && !dicaAberta.get(el).teclado) esconderDica(el);
  };
  caixa.onpointerdown = (e) => {
    if (e.button !== 0 || !janela.length) return; // botão direito ou do meio: nada
    tecladoPendente.delete(el);
    // No toque, sem os eventos de mouse de compatibilidade (o mousedown deles tiraria o foco do painel aberto).
    if (e.pointerType !== 'mouse') {
      e.preventDefault();
      esconderDica(el);
    }
    pressionado.set(el, { ano: janela[indiceNoPonteiro(e)].ano });
  };
  caixa.onpointercancel = () => pressionado.delete(el); // arrastou para rolar
  // Clique ou toque (sem arrastar) num ano abre o "Detalhe do ano" (no pointerup: o desenho novo troca o alvo).
  caixa.onpointerup = (e) => {
    const inicio = pressionado.get(el);
    pressionado.delete(el);
    if (e.button !== 0 || !inicio || !janela.length) return;
    const ano = janela[indiceNoPonteiro(e)].ano;
    if (ano === inicio.ano) aoMudar({ ano, detalhe: ano });
  };
  caixa.oncontextmenu = () => pressionado.delete(el);
  caixa.onkeydown = (e) => {
    if (!janela.length) return;
    if (e.key === 'Escape') { esconderDica(el); return; }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const ano = iMarcado >= 0 ? dados.ano : janela.at(-1).ano;
      esconderDica(el);
      aoMudar({ ano, detalhe: ano });
      return;
    }
    const i = indiceDaTecla(e.key, iMarcado, janela.length - 1);
    if (i === undefined) return;
    e.preventDefault();
    tecladoPendente.set(el, true);
    el.querySelector('.evo-anuncio').textContent = textoAnuncio(janela[i]);
    aoMudar({ ano: janela[i].ano });
  };
  let rolagemVista = caixa.scrollLeft;
  caixa.onscroll = () => {
    if (Math.abs(caixa.scrollLeft - rolagemVista) > 1 && !dicaAberta.get(el)?.teclado) esconderDica(el);
    rolagemVista = caixa.scrollLeft;
    rolagemSalva = { chave: chaveJanela, esquerda: caixa.scrollLeft };
  };

  controles.onclick = (e) => {
    const preset = e.target.closest('[data-evo-preset]');
    if (!preset) return;
    const p = presetsDoPeriodo(base.primeiroAno, base.ultimoAno).find((x) => x.id === preset.dataset.evoPreset);
    aoMudar({ de: p.de, ate: p.ate });
  };
  controles.onchange = (e) => {
    const t = e.target;
    if (t.matches('select[data-evo-periodo]')) {
      aoMudar({
        de: Number(controles.querySelector('[data-evo-periodo="de"]').value),
        ate: Number(controles.querySelector('[data-evo-periodo="ate"]').value),
      });
    } else if (t.matches('select[data-evo-comparar]')) {
      aoMudar({ comparar: t.value || null });
    }
  };
  el.querySelector('.evo-destaques').onclick = (e) => {
    const b = e.target.closest('[data-evo-ano]');
    if (b) aoMudar({ ano: Number(b.dataset.evoAno), detalhe: Number(b.dataset.evoAno) });
  };
}
