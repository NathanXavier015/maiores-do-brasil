// Aba "Meu time": a análise do time do coração (spec, seção 10c) em cartões, mini-gráficos e frases de torcedor.
// Cabeçalho, galeria e composição: pontos de hoje (fórmula atual, como na aba Ranking). Era de ouro: a fórmula atual
// contando todos os anos com o mesmo peso. Recordes e momentos: "na época" (linha do tempo: posições, distâncias e os pontos de cada ano com o peso daquele ano).
import { htmlEscudo, htmlSelo, escaparHtml, SELOS } from '../escudos.js';
import { formatarPontos } from './tabela.js';
import { rotuloDecada } from '../periodos.js';

const COMPETICOES = ['br', 'lib', 'cb', 'sul', 'mun'];
const NOME_COMP = { br: 'Brasileirão', lib: 'Libertadores', cb: 'Copa do Brasil', sul: 'Sul-Americana', mun: 'Mundial', est: 'Estaduais', tor: 'Torcida' };
const SEQUENCIA = ['', '', 'Bi', 'Tri', 'Tetra', 'Penta', 'Hexa', 'Hepta'];
const DE_COMP = { br: 'do Brasileirão', lib: 'da Libertadores', cb: 'da Copa do Brasil', sul: 'da Sul-Americana', mun: 'do Mundial', est: 'dos estaduais', tor: 'da torcida' };
// "do Brasileirão", "da Libertadores", "dos estaduais": o nome da competição já contraído com "de".
export const daComp = (comp) => DE_COMP[comp];

const juntar = (itens) => (itens.length < 2 ? itens.join('') : `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`);
// A descrição das variantes depende da fórmula do usuário: estaduais e torcida só entram se estiverem ligados.
export function descricaoFormula(nome, cfg) {
  const tor = cfg.torcida.ligado ? ['torcida'] : [];
  switch (nome) {
    case 'Sua fórmula': return 'Do jeito que você montou';
    case 'Fórmula do autor (padrão)': return 'A fórmula original do site';
    case 'Sem peso da época': return 'Todos os anos valem igual';
    case 'Sem estaduais e torcida': return 'Só as competições principais, sem estaduais nem torcida';
    case 'Só títulos': return 'Vices e semifinais valem 0';
    case 'Só nacionais': return juntar(['Brasileirão', 'Copa do Brasil', ...(cfg.estaduais.ligado ? ['estaduais'] : []), ...tor]);
    case 'Só internacionais': return juntar(['Libertadores', 'Sul-Americana', 'Mundial', ...tor]);
    default: return '';
  }
}

const esc = escaparHtml;
const pts = (v) => formatarPontos(v).replace(/^-/, '−');
const comSinal = (v) => (v > 0 ? `+${pts(v)}` : pts(v));
const plural = (n, um, varios) => `${formatarPontos(n)} ${n === 1 ? um : varios}`;
const o = (clube) => `o ${esc(clube)}`;
// Clubes da base são tratados no masculino ("o Atlético-MG", "do Vasco").

// "1971–1974, 1980 e 2003–2005": anos seguidos viram faixas.
function faixasDeAnos(anos) {
  const partes = [];
  let de = null;
  anos.forEach((ano, i) => {
    if (de === null) de = ano;
    if (anos[i + 1] !== ano + 1) {
      partes.push(de === ano ? String(ano) : `${de}–${ano}`);
      de = null;
    }
  });
  return partes.length < 2 ? partes.join('') : `${partes.slice(0, -1).join(', ')} e ${partes.at(-1)}`;
}

const secao = (id, titulo, frase, corpo) => `<section class="mt-sec" data-secao="${id}" tabindex="-1">`
  + `<h3>${titulo}</h3>${frase ? `<p class="mt-frase">${frase}</p>` : ''}${corpo}</section>`;
const vazio = (texto) => `<p class="mt-vazio">${texto}</p>`;
const escudoDe = (base, nome, tamanho) => {
  const c = base.clubes.get(nome);
  return c ? htmlEscudo(c, tamanho) : '';
};
const posicaoBadge = (de, para) => (de === para
  ? `<span class="mt-pos">${para}º</span>`
  : `<span class="mt-pos"><span>${de}º</span><span class="mt-seta" aria-hidden="true">→</span><span class="mt-sr">para</span><span>${para}º</span></span>`);

// 1. Cabeçalho: escudo, posição e pontos de hoje, quanto falta para subir e a vantagem para o de baixo.
function cabecalho(a, base, clube) {
  const { atual } = a;
  const acima = atual.acima
    ? `<div class="mt-gap mt-gap-acima">${escudoDe(base, atual.acima.clube, 28)}<div>`
      + `<b>Faltam ${pts(atual.acima.distancia)} pts</b> para passar ${o(atual.acima.clube)} (${atual.acima.posicao}º)`
      + (atual.equivalentes ? `<small>≈ ${plural(atual.equivalentes.titulosLibertadores, 'título', 'títulos')} de Libertadores hoje</small>` : '')
      + '</div></div>'
    : `<div class="mt-gap mt-gap-lider"><span class="mt-coroa" aria-hidden="true">★</span><div><b>Líder do ranking</b> com a sua fórmula</div></div>`;
  const abaixo = atual.abaixo
    ? `<div class="mt-gap">${escudoDe(base, atual.abaixo.clube, 28)}<div>`
      + `<b>${pts(atual.abaixo.vantagem)} pts à frente</b> d${o(atual.abaixo.clube)} (${atual.abaixo.posicao}º)</div></div>`
    : '<div class="mt-gap"><div><b>Último da lista</b> por enquanto: daqui, só dá para subir</div></div>';
  const medalha = atual.posicao <= 3 ? ` mt-medalha-${atual.posicao}` : '';
  return `<div class="mt-cab" style="--c1:${esc(clube.cor1)};--c2:${esc(clube.cor2)}">`
    + `<div class="mt-cab-pos">${htmlEscudo(clube, 64)}<div><div class="mt-rotulo">Posição hoje</div>`
    + `<div class="mt-grande${medalha}"><span data-mt="posicao">${atual.posicao}º</span></div>`
    + `<div class="mt-pontos"><span data-mt="total">${pts(atual.total)}</span> pts</div></div></div>`
    + `<div class="mt-gaps">${acima}${abaixo}</div></div>`;
}

// Mini-gráfico da posição ano a ano (1º no alto), com a melhor e a pior posição marcadas.
function faixa(a, total) {
  const { serie, recordes } = a;
  if (!serie.length) return '';
  const n = Math.max(total, 2);
  const x = (i) => (serie.length < 2 ? 50 : (i / (serie.length - 1)) * 100);
  const y = (p) => ((p - 1) / (n - 1)) * 100;
  const pontos = serie.map((s, i) => `${x(i).toFixed(2)},${y(s.posicao).toFixed(2)}`).join(' ');
  const marca = (tipo, posicao) => {
    const i = serie.findIndex((s) => s.posicao === posicao);
    return `<span class="mt-marca mt-marca-${tipo}" data-marca="${tipo}" style="left:${x(i).toFixed(2)}%;top:${y(posicao).toFixed(2)}%"></span>`;
  };
  const legenda = (tipo, rotulo, posicao) => {
    const ano = serie.find((s) => s.posicao === posicao).ano;
    return `<span><i class="mt-marca-${tipo}"></i>${rotulo}: <b>${posicao}º</b> em ${ano}</span>`;
  };
  const iguais = recordes.melhor.posicao === recordes.pior.posicao;
  const ultimo = serie.at(-1);
  const descricao = `Posição ano a ano, de ${serie[0].posicao}º em ${serie[0].ano} a ${ultimo.posicao}º em ${ultimo.ano}; `
    + `melhor ${recordes.melhor.posicao}º, pior ${recordes.pior.posicao}º.`;
  return `<figure class="mt-faixa" role="img" aria-label="${descricao}">`
    + '<div class="mt-faixa-eixo" aria-hidden="true"><span>1º</span><span>' + n + 'º</span></div>'
    + '<div class="mt-faixa-area" aria-hidden="true">'
    + '<svg viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">'
    + '<line x1="0" x2="100" y1="0" y2="0" class="mt-faixa-guia"/>'
    + `<line x1="0" x2="100" y1="${y(Math.min(3, n)).toFixed(2)}" y2="${y(Math.min(3, n)).toFixed(2)}" class="mt-faixa-guia mt-faixa-top3"/>`
    + `<line x1="0" x2="100" y1="100" y2="100" class="mt-faixa-guia"/>`
    + `<polyline points="${pontos}" class="mt-faixa-linha"/></svg>`
    + marca('melhor', recordes.melhor.posicao)
    + (iguais ? '' : marca('pior', recordes.pior.posicao))
    + `<span class="mt-marca mt-marca-hoje" style="left:100%;top:${y(ultimo.posicao).toFixed(2)}%"></span>`
    + '</div>'
    + `<div class="mt-faixa-anos" aria-hidden="true"><span>${serie[0].ano}</span><span>${ultimo.ano}</span></div>`
    + '<div class="mt-faixa-leg" aria-hidden="true">'
    + (iguais ? legenda('melhor', 'Sempre', recordes.melhor.posicao)
      : legenda('melhor', 'Melhor (1ª vez)', recordes.melhor.posicao) + legenda('pior', 'Pior (1ª vez)', recordes.pior.posicao))
    + `<span><i class="mt-marca-hoje"></i>Hoje: <b>${ultimo.posicao}º</b></span><span><i class="mt-linha-top3"></i>Top 3</span></div></figure>`;
}

const bloco = (rotulo, grande, contexto, classe = '') => `<div class="mt-bloco${classe}"><div class="mt-rotulo">${rotulo}</div>`
  + `<div class="mt-num">${grande}</div><div class="mt-ctx">${contexto}</div></div>`;

// 2. Recordes no ranking (linha do tempo acumulada).
function recordes(a, nome, total) {
  const r = a.recordes;
  const blocos = [
    bloco('Melhor posição', `${r.melhor.posicao}º`, `em ${faixasDeAnos(r.melhor.anos)}`, ' mt-bom'),
    bloco('Pior posição', `${r.pior.posicao}º`, `em ${faixasDeAnos(r.pior.anos)}`, ' mt-ruim'),
  ];
  if (r.anosTop3 > 0) {
    blocos.push(
      bloco('Anos como 1º', formatarPontos(r.anosEm1), r.anosEm1 ? 'no topo do ranking' : 'ainda sem liderar'),
      bloco('Anos no top 3', formatarPontos(r.anosTop3), `desde ${r.primeiraVezTop3}`),
      bloco('Maior sequência no top 3', plural(r.maiorSequenciaTop3.anos, 'ano', 'anos'),
        r.maiorSequenciaTop3.anos === 1 ? `em ${r.maiorSequenciaTop3.de}` : `de ${r.maiorSequenciaTop3.de} a ${r.maiorSequenciaTop3.ate}`),
    );
  }
  const frase = r.anosTop3 > 0
    ? `O ${esc(nome)} esteve no top 3 em ${plural(r.anosTop3, 'ano', 'anos')}${r.anosEm1 ? `, ${r.anosEm1 === 1 ? '1 deles' : `${r.anosEm1} deles`} como o maior do Brasil` : ''}.`
    : `O ${esc(nome)} nunca entrou no top 3: a melhor posição foi ${r.melhor.posicao}º.`;
  return secao('recordes', 'Recordes', frase, faixa(a, total) + `<div class="mt-blocos">${blocos.join('')}</div>`
    + (r.anosTop3 > 0 ? '' : vazio(`Anos como 1º e no top 3 aparecem aqui quando ${o(nome)} chegar lá.`))
    + '<p class="mt-nota">Posições na época: cada ano conta só o que tinha acontecido até ele.</p>');
}

// Frase do momento: posições e distância para o alvo na época (negativa = o clube estava à frente).
export function fraseMomento(m) {
  const subiu = m.de > m.para;
  const inicio = subiu ? `Subiu de ${m.de}º para ${m.para}º` : `Seguiu em ${m.para}º`;
  const A = m.distanciaAntes;
  const D = m.distanciaDepois;
  const alvo = o(m.alvo);
  // Empatado na liderança (ninguém acima, distância 0) e agora sozinho em 1º: não havia vantagem para "ampliar".
  if (A === 0 && D < 0) return `Assumiu a liderança sozinho e abriu ${pts(-D)} pts de vantagem sobre ${alvo}.`;
  if (A > 0 && D < 0) return `${inicio} e passou ${alvo}, abrindo ${pts(-D)} pts de vantagem na época.`;
  if (A > 0 && D === 0) return `${inicio} e alcançou ${alvo}, empatados na época.`;
  if (A > 0 && D < A) return `${inicio}${subiu ? ' e' : ', mas'} a distância para ${alvo}, logo acima na época, caiu de ${pts(A)} para ${pts(D)} pts.`;
  if (A <= 0 && D < A) return `${inicio} e ampliou a vantagem sobre ${alvo}, ${m.de === 1 ? 'o 2º na época' : 'logo atrás na época'}, de ${pts(-A)} para ${pts(-D)} pts.`;
  return `${inicio}.`;
}

const NOTA_EPOCA = '<p class="mt-nota">Pontos na época: o que cada resultado valia no próprio ano, com o peso da época '
  + 'daquele momento (como na Linha do tempo).</p>';

// Listas longas mostram os 3 primeiros e "Ver mais N" (o que a pessoa abriu continua aberto ao redesenhar).
const MOSTRAR = 3;
const listasAbertas = new Set();
function listaRecolhivel(id, itens, n) {
  if (n <= MOSTRAR) return `<ol class="mt-momentos">${itens}</ol>`;
  const aberta = listasAbertas.has(id);
  return `<ol class="mt-momentos${aberta ? '' : ' recolhida'}" id="mt-lista-${id}">${itens}</ol>`
    + `<button type="button" class="btn mt-mais" data-mais="${id}" aria-expanded="${aberta}" aria-controls="mt-lista-${id}">`
    + `${aberta ? 'Ver menos' : `Ver mais ${n - MOSTRAR}`}</button>`;
}

// Índice fixo no topo da aba: atalhos para cada seção (o atual fica marcado ao rolar).
const INDICE = [['evolucao', 'Evolução'], ['recordes', 'Recordes'], ['momentos', 'Momentos'], ['galeria', 'Títulos'],
  ['composicao', 'Pontos'], ['era', 'Era de ouro'], ['rivais', 'Rivais'], ['formulas', 'Fórmulas']];
const htmlIndice = () => '<nav class="mt-indice" aria-label="Seções do Meu time"><div class="mt-indice-in">'
  + INDICE.map(([id, nome]) => `<button type="button" class="mt-chip" data-ir="${id}">${nome}</button>`).join('')
  + '</div></nav>';

// Lista de tudo o que pontuou no ano, dentro do card (rótulo e pontos na época).
const htmlPontuacoes = (lista) => (lista.length
  ? `<ul class="mt-mom-pontos" aria-label="Pontos do ano">${lista.map((x) => `<li><span>${esc(x.rotulo)}</span><b>${comSinal(x.pontos)}</b></li>`).join('')}</ul>`
  : '');

// 3. Momentos decisivos (até 5).
function momentos(a, nome) {
  const lista = a.momentos;
  if (!lista.length) return secao('momentos', 'Momentos decisivos', '', vazio(`Ainda sem título ou vice que valha pontos nesta fórmula para ${o(nome)}.`));
  const itens = lista.map((m) => `<li class="mt-momento">`
    + `<div class="mt-mom-ano"><span>${m.ano}</span><span class="mt-selos">${m.comps.map((c) => htmlSelo(c)).join('')}</span></div>`
    + `<div class="mt-mom-texto"><b>${m.conquistas.map(esc).join(' + ')}</b><span>${fraseMomento(m)}</span>${htmlPontuacoes(m.pontuacoes)}</div>`
    + `<div class="mt-mom-num">${posicaoBadge(m.de, m.para)}<small>${comSinal(m.pontosNaEpoca)} pts na época</small></div></li>`).join('');
  return secao('momentos', 'Momentos decisivos', `As conquistas que mais valeram para ${o(nome)} e o que elas mudaram no ranking.`,
    listaRecolhivel('momentos', itens, lista.length) + NOTA_EPOCA);
}

// 4. Momentos difíceis (até 3).
function dificeis(a, nome) {
  const lista = a.dificeis;
  if (!lista.length) return secao('dificeis', 'Momentos difíceis', '', vazio(`Nenhum tropeço: ${o(nome)} nunca perdeu posição nem foi rebaixado.`));
  const itens = lista.map((d) => {
    const caiu = d.para > d.de;
    const inicio = caiu ? `Caiu de ${d.de}º para ${d.para}º` : `Seguiu em ${d.para}º`;
    const p = d.pontosNaEpoca;
    const resto = p < 0 ? ` e perdeu ${pts(-p)} pts na época.` : p > 0 ? `, mesmo somando ${pts(p)} pts na época.` : '.';
    const motivo = d.motivos.length ? d.motivos.map(esc).join(' · ') : 'Ano sem conquistas';
    return `<li class="mt-momento mt-dificil">`
      + `<div class="mt-mom-ano"><span>${d.ano}</span></div>`
      + `<div class="mt-mom-texto"><b>${motivo}</b><span>${inicio}${resto}</span>${htmlPontuacoes(d.pontuacoes)}</div>`
      + `<div class="mt-mom-num">${posicaoBadge(d.de, d.para)}${p ? `<small>${comSinal(p)} pts na época</small>` : ''}</div></li>`;
  }).join('');
  return secao('dificeis', 'Momentos difíceis', 'Quedas no ranking e rebaixamentos que custaram caro.', `<ol class="mt-momentos">${itens}</ol>${NOTA_EPOCA}`);
}

// 5. Galeria de títulos: por competição, com bi/tri seguidos; estaduais e torcida.
function galeria(a, nome, cfg) {
  const g = a.galeria;
  // Ano repetido (Taça Brasil e Robertão em 1967 e 1968) aparece uma vez só: "1967 (2 títulos)".
  const juntarAnos = (anos, nome) => [...new Set(anos)].map((a) => {
    const n = anos.filter((x) => x === a).length;
    return n > 1 ? `${a} (${n} ${nome})` : String(a);
  }).join(', ');
  const linhaAnos = (rotulo, anos, nome = 'vezes') => (anos.length ? `<div class="mt-gal-linha"><span>${rotulo}</span><span>${juntarAnos(anos, nome)}</span></div>` : '');
  const com = COMPETICOES.filter((c) => g[c].titulos.length || g[c].vices.length || g[c].semis.length);
  const sem = COMPETICOES.filter((c) => !com.includes(c));
  const cartoes = com.map((c) => {
    const x = g[c];
    const seq = x.sequencias.map((s) => {
      const n = s.ate - s.de + 1;
      return `<span class="mt-seq">${SEQUENCIA[n] ?? `${n}×`} ${s.de}–${s.ate}</span>`;
    }).join('');
    return `<div class="mt-gal" style="--cor:${SELOS[c].cor}"><div class="mt-gal-topo">${htmlSelo(c)}<span>${NOME_COMP[c]}</span></div>`
      + `<div class="mt-gal-num"><span class="mt-num">${x.titulos.length}</span> ${x.titulos.length === 1 ? 'título' : 'títulos'}</div>`
      + (seq ? `<div class="mt-seqs">${seq}</div>` : '')
      + linhaAnos('Títulos', x.titulos, 'títulos') + linhaAnos('Vices', x.vices) + linhaAnos(c === 'br' ? '3º e 4º' : 'Semifinais', x.semis)
      + '</div>';
  }).join('');
  const extras = `<div class="mt-gal mt-gal-extra" style="--cor:${SELOS.est.cor}"><div class="mt-gal-topo">${htmlSelo('est')}<span>Estaduais</span></div>`
    + `<div class="mt-gal-num"><span class="mt-num">${formatarPontos(g.estaduais.titulos)}</span> ${g.estaduais.titulos === 1 ? 'título' : 'títulos'}</div>`
    + `<div class="mt-ctx">${cfg.estaduais.ligado ? `Valem ${pts(g.estaduais.pontos)} pts na sua fórmula` : 'Fora da sua fórmula'}</div>`
    + (g.estaduais.anos.length ? linhaAnos('Títulos', g.estaduais.anos, 'títulos') : '') + '</div>'
    + `<div class="mt-gal mt-gal-extra" style="--cor:${SELOS.tor.cor}"><div class="mt-gal-topo">${htmlSelo('tor')}<span>Torcida</span></div>`
    + `<div class="mt-gal-num"><span class="mt-num">${formatarPontos(g.torcida.milhoes)}</span> mi de torcedores</div>`
    + `<div class="mt-ctx">${cfg.torcida.ligado ? `Valem ${pts(g.torcida.pontos)} pts na sua fórmula` : 'Fora da sua fórmula'}</div></div>`;
  const totalTitulos = COMPETICOES.reduce((s, c) => s + g[c].titulos.length, 0);
  const frase = totalTitulos
    ? `${plural(totalTitulos, 'título', 'títulos')} entre Brasileirão, copas e Mundial, fora os estaduais.`
    : `O ${esc(nome)} ainda busca o primeiro título nacional ou internacional.`;
  return secao('galeria', 'Galeria de títulos', frase, `<div class="mt-galeria">${cartoes}${extras}</div>`
    + (sem.length ? `<p class="mt-vazio mt-sem">Ainda sem título nem campanha de destaque: ${sem.map((c) => `${htmlSelo(c)} ${NOME_COMP[c]}`).join(', ')}</p>` : ''));
}

// 6. De onde vêm os pontos: barra 100% (partes positivas), partes negativas à parte e pontos por década.
function composicao(a, nome) {
  const partes = a.composicao;
  const positivas = partes.filter((p) => p.fracao > 0);
  const negativas = partes.filter((p) => p.pontos < 0);
  let corpo;
  if (!positivas.length) {
    corpo = vazio(`O ${esc(nome)} ainda não tem pontos positivos na sua fórmula.`);
  } else {
    const barra = positivas.map((p) => `<span data-comp="${p.comp}" style="width:${(p.fracao * 100).toFixed(3)}%;background:${SELOS[p.comp].cor}"`
      + ` title="${NOME_COMP[p.comp]}: ${pts(p.pontos)} pts"></span>`).join('');
    const legenda = positivas.map((p) => `<li><span class="mt-amostra" style="background:${SELOS[p.comp].cor}"></span>`
      + `<span>${NOME_COMP[p.comp]}</span><b>${Math.round(p.fracao * 100)}%</b><small>${pts(p.pontos)} pts</small></li>`).join('');
    corpo = `<div class="mt-barra" role="img" aria-label="${positivas.map((p) => `${NOME_COMP[p.comp]} ${Math.round(p.fracao * 100)}%`).join(', ')}">${barra}</div>`
      + `<ul class="mt-legenda">${legenda}</ul>`;
  }
  if (negativas.length) {
    corpo += `<p class="mt-negativos">Tiram pontos: ${negativas.map((p) => `${NOME_COMP[p.comp]} <b>${pts(p.pontos)} pts</b>`).join(', ')}`
      + `${negativas.some((p) => p.comp === 'br') ? ' (os rebaixamentos pesam mais que as conquistas)' : ''}.</p>`;
  }
  const maior = positivas.reduce((m, p) => (!m || p.fracao > m.fracao ? p : m), null);
  const frase = maior ? `${Math.round(maior.fracao * 100)}% dos pontos que ${o(nome)} soma vêm ${daComp(maior.comp)}.` : '';
  return secao('composicao', 'De onde vêm os pontos', frase, corpo + decadas(a)
    + '<p class="mt-nota">Pontos de hoje, como na aba Ranking: cada resultado com o peso da época atual.</p>');
}

function decadas(a) {
  const lista = a.porDecada;
  const max = Math.max(...lista.map((d) => Math.abs(d.pontos)), 0);
  const melhor = lista.reduce((m, d) => (d.pontos > (m?.pontos ?? 0) ? d : m), null);
  const linhas = lista.map((d) => {
    const largura = max > 0 ? (Math.abs(d.pontos) / max) * 100 : 0;
    const classe = d.pontos < 0 ? ' mt-dec-neg' : d === melhor ? ' mt-dec-top' : '';
    return `<li class="mt-dec${classe}"><span class="mt-dec-rot">${rotuloDecada(d.decada)}</span>`
      + `<span class="mt-dec-trilho"><span style="width:${largura.toFixed(2)}%"></span></span><b>${comSinal(d.pontos)}</b></li>`;
  }).join('');
  const frase = melhor ? `A década mais forte foi ${rotuloDecada(melhor.decada)}, com ${pts(melhor.pontos)} pts.` : 'Nenhuma década com saldo positivo de pontos.';
  return `<h4>Pontos por década</h4><p class="mt-frase">${frase}</p><ul class="mt-decadas">${linhas}</ul>`;
}

// 7. Era de ouro: a janela de 10 anos com mais pontos contando todos os anos com o mesmo peso, com os títulos dela.
function eraDeOuro(a, nome) {
  const e = a.eraDeOuro;
  if (!e) return secao('era', 'Era de ouro', '', vazio(`O ${esc(nome)} ainda espera a sua era de ouro: nenhuma janela de 10 anos somou pontos.`));
  const titulos = e.titulos.length
    ? `<ul class="mt-era-titulos">${e.titulos.map((t) => `<li>${htmlSelo(t.comp)}<span>${NOME_COMP[t.comp]} ${t.ano}</span></li>`).join('')}</ul>`
    : vazio('Sem títulos nesses anos: os pontos vieram de vices e semifinais.');
  const frase = e.titulos.length
    ? `Os 10 anos mais vitoriosos d${o(nome)}, contando todos os anos com o mesmo peso: ${plural(e.titulos.length, 'título', 'títulos')} e ${pts(e.pontos)} pts.`
    : `Os 10 anos com mais pontos d${o(nome)}, contando todos os anos com o mesmo peso.`;
  return secao('era', 'Era de ouro', frase, `<div class="mt-era"><div class="mt-era-anos"><span class="mt-num">${e.de}–${e.ate}</span>`
    + `<small>${comSinal(e.pontos)} pts na sua fórmula, sem peso da época</small></div>${titulos}</div>`);
}

// 8. Rivais: o rival direto (mais trocas de posição na época) e o mini-ranking do estado.
function rivais(a, base, nome) {
  const { direto, estado } = a.rivais;
  let corpo = '<div class="mt-rivais-col"><h4>Rival direto</h4>';
  if (direto) {
    const empates = Math.max(a.serie.length - direto.anosAFrente - direto.anosAtras, 0);
    const total = Math.max(a.serie.length, 1);
    corpo += `<div class="mt-rival"><div class="mt-rival-times">`
      + `<span>${escudoDe(base, nome, 40)}<b>${esc(nome)}</b></span><span class="mt-x">×</span><span>${escudoDe(base, direto.clube, 40)}<b>${esc(direto.clube)}</b></span></div>`
      + `<p class="mt-frase">Trocaram de posição ${plural(direto.trocas, 'vez', 'vezes')} no ranking ao longo da história.</p>`
      + `<div class="mt-placar" aria-hidden="true"><span class="mt-placar-eu" style="width:${(direto.anosAFrente / total) * 100}%"></span>`
      + `<span class="mt-placar-emp" style="width:${(empates / total) * 100}%"></span><span class="mt-placar-ele" style="width:${(direto.anosAtras / total) * 100}%"></span></div>`
      + `<div class="mt-placar-leg"><span><b>${direto.anosAFrente}</b> ${direto.anosAFrente === 1 ? 'ano' : 'anos'} à frente</span>`
      + (empates ? `<span>${plural(empates, 'empate', 'empates')}</span>` : '')
      + `<span><b>${direto.anosAtras}</b> ${direto.anosAtras === 1 ? 'ano' : 'anos'} atrás</span></div></div>`;
  } else {
    corpo += vazio(`Sem rival direto: ${o(nome)} nunca trocou de posição com outro clube no ranking.`);
  }
  const uf = base.clubes.get(nome)?.estado ?? '';
  corpo += `</div><div class="mt-rivais-col"><h4>No seu estado${uf ? ` (${esc(uf)})` : ''}</h4>`;
  if (estado) {
    corpo += `<ol class="mt-estado">${estado.ranking.map((l) => `<li${l.clube === nome ? ' class="mt-eu"' : ''}>`
      + `<span class="mt-estado-pos">${l.posicao}º</span>${escudoDe(base, l.clube, 26)}<span class="mt-estado-nome">${esc(l.clube)}</span>`
      + `<small>${l.posicaoGeral}º geral</small><b>${pts(l.total)} pts</b></li>`).join('')}</ol>`;
  } else {
    corpo += vazio(uf ? `O ${esc(nome)} é o único clube do ${esc(uf)} na base: o rival estadual ainda não chegou.` : `O estado d${o(nome)} não está na base.`);
  }
  corpo += '</div>';
  const frase = direto ? `O ${esc(direto.clube)} é quem mais disputou posição com ${o(nome)}.` : '';
  return secao('rivais', 'Rivais', frase, `<div class="mt-rivais">${corpo}</div>`);
}

// 9. Seu time em outras fórmulas.
function formulas(a, nome, cfg) {
  const lista = a.formulas;
  const n = a.top3EmFormulas;
  const melhor = lista.reduce((m, f) => (f.posicao < m.posicao ? f : m), lista[0]);
  const frase = n === 0
    ? `Em nenhuma das ${lista.length} fórmulas ${o(nome)} fica no top 3. A melhor posição é ${melhor.posicao}º, em “${esc(melhor.nome)}”.`
    : n === lista.length
      ? `Em todas as ${lista.length} fórmulas ${o(nome)} fica no top 3.`
      : `Em ${n} de ${lista.length} fórmulas ${o(nome)} fica no top 3.`;
  const itens = lista.map((f, i) => `<li${i === 0 ? ' class="mt-sua"' : ''}>`
    + `<span class="mt-f-pos${f.posicao <= 3 ? ` mt-medalha-${f.posicao}` : ''}">${f.posicao}º</span>`
    + `<span class="mt-f-nome"><b>${esc(f.nome)}</b><small>${esc(descricaoFormula(f.nome, cfg))}</small></span>`
    + (f.posicao <= 3 ? '<span class="mt-top3">Top 3</span>' : '')
    + `<span class="mt-f-pts">${pts(f.total)} pts</span></li>`).join('');
  return `<section class="mt-sec" data-secao="formulas" tabindex="-1"><h3>Em outras fórmulas</h3>`
    + `<p class="mt-formulas-frase"><span class="mt-num">${n}</span><span>${frase}</span></p>`
    + `<ol class="mt-formulas">${itens}</ol>`
    + '<p class="mt-nota">Cada variação parte da sua fórmula e muda só uma coisa (a padrão é a original do site).</p></section>';
}

// Vendo a fórmula de um link: "esta fórmula" no lugar de "a sua fórmula" (com as contrações do português).
const FORMULA_DO_AMIGO = [[/<b>Sua fórmula<\/b><small>[^<]*<\/small>/g, '<b>Fórmula do amigo</b><small>A do link do seu amigo</small>'],
  [/com a sua fórmula/g, 'com esta fórmula'], [/na sua fórmula/g, 'nesta fórmula'], [/da sua fórmula/g, 'desta fórmula']];
export const textoDoAmigo = (html) => FORMULA_DO_AMIGO.reduce((h, [de, para]) => h.replace(de, para), html);

// Seção atual: a última cujo topo já passou da faixa do índice.
function marcarAtual(el) {
  const nav = el.querySelector('.mt-indice');
  if (!nav || el.hidden) return;
  const limite = nav.getBoundingClientRect().bottom + 40;
  let atual = null;
  for (const [id] of INDICE) {
    const sec = el.querySelector(`[data-secao="${id}"]`);
    if (sec && sec.getBoundingClientRect().top <= limite) atual = id;
  }
  for (const b of nav.querySelectorAll('[data-ir]')) {
    const ativo = b.dataset.ir === atual;
    if (ativo === (b.getAttribute('aria-current') === 'true')) continue;
    if (ativo) {
      b.setAttribute('aria-current', 'true');
      // Chip fora da faixa visível (celular): a faixa rola na horizontal até ele.
      const faixa = nav.querySelector('.mt-indice-in');
      const fb = faixa.getBoundingClientRect();
      const bb = b.getBoundingClientRect();
      if (bb.left < fb.left || bb.right > fb.right) faixa.scrollLeft += bb.left - fb.left - (fb.width - bb.width) / 2;
    } else b.removeAttribute('aria-current');
  }
}

let rolagemLigada = false;
function ligarRolagem(el) {
  if (rolagemLigada) return;
  rolagemLigada = true;
  let pedido = 0;
  addEventListener('scroll', () => {
    cancelAnimationFrame(pedido);
    pedido = requestAnimationFrame(() => marcarAtual(el));
  }, { passive: true });
}

function aoClicar(e) {
  const el = e.currentTarget;
  const ir = e.target.closest('[data-ir]');
  if (ir) {
    const sec = el.querySelector(`[data-secao="${ir.dataset.ir}"]`);
    if (!sec) return;
    const suave = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    sec.scrollIntoView({ block: 'start', behavior: suave ? 'smooth' : 'instant' });
    sec.focus({ preventScroll: true });
    return;
  }
  const mais = e.target.closest('[data-mais]');
  if (mais) {
    const id = mais.dataset.mais;
    const aberta = !listasAbertas.has(id);
    if (aberta) listasAbertas.add(id); else listasAbertas.delete(id);
    el.querySelector(`#mt-lista-${id}`).classList.toggle('recolhida', !aberta);
    mais.setAttribute('aria-expanded', String(aberta));
    const n = el.querySelectorAll(`#mt-lista-${id} > li`).length;
    mais.textContent = aberta ? 'Ver menos' : `Ver mais ${n - MOSTRAR}`;
  }
}

// el: contêiner da aba; analise: analisarTime(...); base; estado: { cfg, deAmigo }.
export function renderMeuTime(el, analise, base, estado) {
  const clube = base.clubes.get(analise.clube);
  const nome = analise.clube;
  const html = `<h2 class="mt-titulo">${htmlEscudo(clube, 40)}<span>${esc(clube.nome)}</span></h2>`
    + `<p class="mt-intro">Tudo sobre ${o(nome)} no ranking, com a sua fórmula.</p>`
    + htmlIndice()
    + cabecalho(analise, base, clube)
    // Evolução da pontuação: preenchida por js/ui/evolucao.js (renderEvolucao), com estado próprio.
    + '<section class="mt-sec mt-evo" data-secao="evolucao" aria-labelledby="evo-titulo" tabindex="-1"></section>'
    + '<div class="mt-secoes">'
    + recordes(analise, nome, base.clubes.size)
    + momentos(analise, nome)
    + dificeis(analise, nome)
    + galeria(analise, nome, estado.cfg)
    + composicao(analise, nome)
    + eraDeOuro(analise, nome)
    + rivais(analise, base, nome)
    + formulas(analise, nome, estado.cfg)
    + '</div>';
  el.innerHTML = estado.deAmigo ? textoDoAmigo(html) : html;
  el.onclick = aoClicar;
  if (typeof window === 'undefined') return; // testes sem navegador
  ligarRolagem(el);
  requestAnimationFrame(() => marcarAtual(el));
}
