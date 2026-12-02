// Painel "Detalhe do ano" (abaixo das visões da linha do tempo): o que mudou para um clube de N−1 para N,
// a partir de detalharAno (js/linhaDetalhe.js). Conquistas do ano + reajuste do peso da época = variação.
import { htmlEscudo, htmlSelo, escaparHtml } from '../escudos.js';
import { formatarPontos } from './tabela.js';

const esc = escaparHtml;
const pts = (v) => formatarPontos(v).replace(/^-/, '−');
const comSinal = (v) => (v > 0 ? `+${pts(v)}` : pts(v));
const classeSinal = (v) => (v > 0 ? ' ltd-pos' : v < 0 ? ' ltd-neg' : '');
const o = (clube) => `o ${esc(clube)}`; // clubes da base no masculino ("o Atlético-MG")
const lista = (nomes, artigo = o) => {
  const itens = nomes.map(artigo);
  return itens.length < 2 ? itens.join('') : `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`;
};
const MAX_ITENS_GRUPO = 4;

// Na tela tudo tem uma casa decimal. Para a conta fechar no que se vê, o total exibido é repartido entre as partes
// pelo maior resto (em décimos): partes exatamente zero ficam zero. Devolve os valores exibidos (números).
const decimos = (v) => Math.round(v * 10 * 1e6) / 1e6;
function repartir(valores, alvoDecimos) {
  const x = valores.map(decimos);
  const vivos = x.map((v, i) => i).filter((i) => Math.abs(x[i]) > 1e-9);
  const saida = x.map(() => 0);
  if (!vivos.length) return saida;
  for (const i of vivos) saida[i] = Math.floor(x[i]);
  let falta = alvoDecimos - saida.reduce((a, b) => a + b, 0);
  const passo = Math.sign(falta);
  const ordem = vivos.map((i) => ({ i, resto: x[i] - saida[i] }))
    .sort((a, b) => (passo > 0 ? b.resto - a.resto : a.resto - b.resto) || a.i - b.i);
  for (let k = 0; falta !== 0; k++, falta -= passo) saida[ordem[k % ordem.length].i] += passo;
  return saida.map((d) => d / 10);
}
const umaCasa = (v) => Math.round(decimos(v)) / 10;

// Valores como aparecem no painel: antes, depois, variação (= depois − antes exibidos), conquistas + reajuste
// (= variação), itens do ano (= conquistas), grupos do reajuste (= reajuste) e subitens de cada grupo (= grupo).
export function valoresExibidos(d) {
  const antes = umaCasa(d.antes.total);
  const depois = umaCasa(d.depois.total);
  const alvo = Math.round(depois * 10) - Math.round(antes * 10);
  const [conquistas, reajuste] = repartir([d.conquistas.total, d.reajuste.total], alvo);
  const itens = repartir(d.conquistas.itens.map((e) => e.pontos), Math.round(conquistas * 10));
  const pontosGrupos = repartir(d.reajuste.grupos.map((g) => g.pontos), Math.round(reajuste * 10));
  const grupos = d.reajuste.grupos.map((g, k) => ({
    pontos: pontosGrupos[k],
    itens: repartir(g.itens.map((i) => i.diferenca), Math.round(pontosGrupos[k] * 10)),
  }));
  return { antes, depois, variacao: alvo / 10, conquistas, reajuste, itens, grupos };
}

const SEQUENCIA = { 2: 'bi', 3: 'tri', 4: 'tetra' };
function nomeDaSequencia(e) {
  if (e.tipo === 'campeao') return SEQUENCIA[e.passo] ?? 'penta ou mais';
  return `${Math.min(e.passo, 5)}ª${e.passo >= 5 ? ' ou mais' : ''} seguida`;
}

// "12 × peso 3", "12 × peso 3 × 2 (bi)", "−12 × peso 3 × 2 (2ª seguida)" ou só "6" (sem peso nem sequência).
function conta(e) {
  let s = pts(e.base);
  if (e.peso !== 1) s += ` × peso ${pts(e.peso)}`;
  if (e.mult !== 1) s += ` × ${pts(e.mult)} (${nomeDaSequencia(e)})`;
  return s;
}

const linhaItem = (selo, nome, detalhe, valor) => `<li class="ltd-item">${selo}`
  + `<span class="ltd-nome"><span>${nome}</span>${detalhe ? `<small>${detalhe}</small>` : ''}</span>`
  + `<b class="ltd-val${classeSinal(valor)}">${comSinal(valor)}</b></li>`;

// "Conquistas" ou, se o ano teve rebaixamento ou temporada fora, "Resultados" (a soma usa o mesmo nome).
const nomeDoAno = (d) => (d.conquistas.itens.some((e) => e.pontos < 0) ? 'Resultados' : 'Conquistas');

function htmlConquistas(d, v, deAmigo) {
  const { itens } = d.conquistas;
  const total = v.conquistas;
  const corpo = itens.length
    ? `<ul class="ltd-itens">${itens.map((e, k) => linhaItem(htmlSelo(e.comp), esc(e.rotulo),
      e.base === e.pontos ? '' : `${conta(e)} = ${pts(v.itens[k])}`, v.itens[k])).join('')}</ul>`
    : `<p class="ltd-vazio">Nenhum resultado em ${d.ano} nas competições contadas.</p>`;
  return `<div class="ltd-parte"><h4><span>${nomeDoAno(d)} de ${d.ano}</span><b class="${classeSinal(total).trim()}">${comSinal(total)}</b></h4>`
    + `<p class="ltd-expl">Cada resultado do ano vale os pontos ${deAmigo ? 'desta' : 'da sua'} fórmula × o peso da época × o bônus por sequência.</p>${corpo}</div>`;
}

function htmlGrupo(g, vg) {
  const mostrados = g.itens.slice(0, MAX_ITENS_GRUPO);
  const resto = g.itens.length - mostrados.length;
  const itens = mostrados.map((i, k) => `<li><span>${esc(i.rotulo)} ${g.ano}</span>`
    + `<small>${pts(i.pontosAntes)} → ${pts(i.pontosDepois)} pts</small><b>${comSinal(vg.itens[k])}</b></li>`).join('')
    + (resto > 0 ? `<li class="ltd-resto">e mais ${resto} ${resto === 1 ? 'resultado' : 'resultados'}</li>` : '');
  return `<li class="ltd-item ltd-grupo"><span class="ltd-nome">`
    + `<span>Resultados de ${g.ano} passaram para o peso ${pts(g.pesoDepois)}</span>`
    + `<small>Agora entre ${g.idade} e ${g.idade + 9} anos atrás (antes, peso ${pts(g.pesoAntes)})</small>`
    + `<ul class="ltd-sub">${itens}</ul></span><b class="ltd-val${classeSinal(vg.pontos)}">${comSinal(vg.pontos)}</b></li>`;
}

function htmlReajuste(d, v) {
  const { grupos } = d.reajuste;
  const total = v.reajuste;
  let corpo;
  if (grupos.length) corpo = `<ul class="ltd-itens">${grupos.map((g, k) => htmlGrupo(g, v.grupos[k])).join('')}</ul>`;
  else if (!d.pesoLigado) corpo = '<p class="ltd-vazio">Peso da época desligado: os resultados antigos valem sempre o mesmo.</p>';
  else corpo = `<p class="ltd-vazio">Nenhum resultado antigo d${o(d.clube)} mudou de peso em ${d.ano}.</p>`;
  return `<div class="ltd-parte"><h4><span>Reajuste do peso da época</span><b class="${classeSinal(total).trim()}">${comSinal(total)}</b></h4>`
    + '<p class="ltd-expl">O peso da época anda junto com o tempo: a cada temporada, '
    + 'os resultados de 10, 20, 30… anos atrás passam para um período mais antigo e valem o peso dele.</p>'
    + `${corpo}</div>`;
}

function textoPosicao(d) {
  const { antes, depois, passou, passaram } = d;
  // Todos empatados no ano anterior (ex.: início de "Só dentro do período"): não há de onde subir nem cair.
  if (d.todosEmpatadosAntes) {
    const todosAinda = d.ranking.depois.every((l) => l.total === d.depois.total);
    return todosAinda ? 'Todos começaram e terminaram o ano empatados.' : `Todos começaram empatados; terminou o ano em ${depois.posicao}º.`;
  }
  const ganho = antes.posicao - depois.posicao;
  const posicoes = (n) => `${n} ${n === 1 ? 'posição' : 'posições'}`;
  let s;
  if (d.empatadosAntes.length) {
    // Posição dividida: o número da posição não diz quantos clubes ele deixou para trás.
    const destino = ganho > 0 ? `subiu para ${depois.posicao}º` : ganho < 0 ? `caiu para ${depois.posicao}º` : `segue em ${depois.posicao}º`;
    s = `Estava empatado em ${antes.posicao}º com ${lista(d.empatadosAntes)}; ${destino}`;
  } else if (ganho > 0) s = `Subiu ${posicoes(ganho)}`;
  else if (ganho < 0) s = `Caiu ${posicoes(-ganho)}`;
  else s = `Manteve o ${depois.posicao}º lugar`;
  const partes = [];
  if (passou.length) partes.push(`passou ${lista(passou)}`);
  if (passaram.length) partes.push(`foi ultrapassado ${lista(passaram, (c) => `pelo ${esc(c)}`)}`);
  return partes.length ? `${s}: ${partes.join('; ')}.` : `${s}.`;
}

function notas(d, base) {
  const saida = [];
  if (d.primeiroDoPeriodo && d.ano - 1 < base.primeiroAno) saida.push(`Antes de ${base.primeiroAno} não há resultados na base.`);
  else if (d.primeiroDoPeriodo && d.soDentroDoPeriodo) saida.push(`Só dentro do período: o total de ${d.ano - 1} não conta nenhum resultado.`);
  if (d.extras) {
    const partes = [];
    if (d.extras.estaduais !== null) partes.push(`estaduais de antes de ${base.primeiroAno} (${pts(d.extras.estaduais)} pts)`);
    if (d.extras.torcida !== null) partes.push(`torcida (${pts(d.extras.torcida)} pts)`);
    const texto = partes.join(' e ');
    saida.push(`${texto[0].toUpperCase()}${texto.slice(1)} não têm ano: entram com o mesmo valor em ${d.ano - 1} e ${d.ano} e não mudam a variação.`);
  }
  return saida.map((t) => `<p class="ltd-nota">${t}</p>`).join('');
}

// idTitulo: id do título do painel (a região aponta para ele com aria-labelledby; um por painel na página).
// deAmigo: vendo a fórmula de um link ("desta fórmula", não "da sua").
export function htmlDetalhe(d, base, { idTitulo = 'lt-detalhe-titulo', deAmigo = false } = {}) {
  const clube = base.clubes.get(d.clube);
  const v = valoresExibidos(d);
  const pos = (p) => `${p}º`;
  return '<div class="ltd-topo">'
    + `<h3 id="${idTitulo}"><span class="ltd-sobre">Detalhe do ano<span class="vh">:</span></span> `
    + `<span class="ltd-quem">${htmlEscudo(clube, 26)}<span>${esc(d.clube)} em ${d.ano}</span></span></h3>`
    + '<button type="button" class="ltd-fechar" data-acao="fechar-detalhe" aria-label="Fechar o detalhe do ano">'
    + '<span aria-hidden="true">×</span> Fechar</button></div>'
    + '<div class="ltd-resumo">'
    + `<div class="ltd-cartao"><span class="ltd-rot">Posição</span><span class="ltd-num">${pos(d.antes.posicao)}`
    + `<span class="ltd-seta" aria-hidden="true">→</span><span class="vh"> para </span>${pos(d.depois.posicao)}</span>`
    + `<span class="ltd-ctx">${textoPosicao(d)}</span></div>`
    + `<div class="ltd-cartao"><span class="ltd-rot">Pontos</span><span class="ltd-num">${pts(v.antes)}`
    + `<span class="ltd-seta" aria-hidden="true">→</span><span class="vh"> para </span>${pts(v.depois)}</span>`
    + `<span class="ltd-ctx"><b class="${classeSinal(v.variacao).trim()}">${comSinal(v.variacao)} pts</b> de ${d.ano - 1} para ${d.ano}</span></div>`
    + '</div>'
    + htmlConquistas(d, v, deAmigo)
    + htmlReajuste(d, v)
    + `<p class="ltd-soma"><span>${nomeDoAno(d)} <b>${comSinal(v.conquistas)}</b></span>`
    + `<span><i aria-hidden="true">+</i><span class="vh">mais</span> Reajuste <b>${comSinal(v.reajuste)}</b></span>`
    + `<span><i aria-hidden="true">=</i><span class="vh">igual a</span> Variação <b class="${classeSinal(v.variacao).trim()}">${comSinal(v.variacao)} pts</b></span></p>`
    + notas(d, base);
}
