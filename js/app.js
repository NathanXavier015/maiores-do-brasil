// Estado da página, carga inicial da base e ligação entre cartões, abas, filtros, tabela, linha do tempo e painel da fórmula.
// A primeira tela (Ranking) só precisa dos módulos importados aqui; Linha do tempo, Meu time, o exemplo do "Como funciona"
// e as imagens de compartilhar são carregados na primeira vez que são usados (import dinâmico).
import { carregarBase } from './dados.js';
import { configPadrao, mesclarConfig, codificarConfig, decodificarConfig, nomeAtualDoClube } from './config.js';
import { ler, gravar, CHAVE_ATUAL, CHAVE_SALVAS, CHAVE_TIME } from './armazenamento.js';
import { calcularRanking, rankingDaVisao } from './calculo.js';
import { normalizarIntervalo } from './periodos.js';
import { lerHash, montarHash, decodificarVisao } from './link.js';
import { renderCartoes } from './ui/cartoes.js';
import { renderFiltros } from './ui/filtros.js';
import { renderAbas } from './ui/abas.js';
import { renderTabela } from './ui/tabela.js';
import { renderFormula } from './ui/formula.js';
import { renderAcoes, copiarLink } from './ui/acoes.js';
import { abrirCompartilhar } from './ui/compartilhar.js';
import { abrirEscolhaDeTime } from './ui/meuTimeEscolha.js';
import { renderMiniRanking, ligarMiniRanking } from './ui/miniRanking.js';
import { diferencasFormula, resumoDoAmigo, contextoDaVisao } from './imagem/resumo.js';
import { escaparHtml } from './escudos.js';

// Módulos das abas, carregados sob demanda (o mesmo arquivo importado por dois grupos é baixado uma vez só).
const juntar = (lista) => Object.assign({}, ...lista);
const GRUPOS = {
  linha: () => Promise.all([import('./linhaDoTempo.js'), import('./linhaDetalhe.js'), import('./ui/linhaDoTempo.js')]).then(juntar),
  meuTime: () => Promise.all([import('./linhaDoTempo.js'), import('./linhaDetalhe.js'), import('./ui/meuTime.js'),
    import('./meuTime/analise.js'), import('./meuTime/evolucao.js'), import('./ui/evolucao.js')]).then(juntar),
};
const modulos = {}; // grupo -> { promessa, m (quando pronto), falhou }
function carregarGrupo(nome) {
  if (!modulos[nome] || modulos[nome].falhou) {
    const reg = { m: null, falhou: false };
    reg.promessa = GRUPOS[nome]().then((m) => { reg.m = m; return m; }, (e) => { reg.falhou = true; throw e; });
    modulos[nome] = reg;
  }
  return modulos[nome].promessa;
}
const pronto = (nome) => modulos[nome]?.m ?? null;

const EMAIL = 'nathanxc015@gmail.com';
const MSG_BASE_COM_ERRO = 'A base de dados tem problemas e o ranking não pôde ser calculado. Por favor, avise escrevendo para';

const PADRAO = 'Fórmula do autor (padrão)';
const NOME_COMPARTILHADA = 'Fórmula compartilhada';
const SUFIXO_ALTERADA = ' (alterada)';
const MSG_SALVA = 'Salva neste navegador. Guarde o link de compartilhar como backup.';
const MSG_SEM_ARMAZENAMENTO = 'Este navegador não permite salvar. Use o link de compartilhar como backup.';
const MSG_LINK_INCOMPLETO = 'Este link de fórmula está incompleto. Mostrando a fórmula padrão.';
const MSG_CARREGANDO_ABA = 'Carregando…';
const MSG_FALHA_ABA = 'Não foi possível carregar esta parte do site. Verifique a conexão e tente de novo.';
const TEMPO_AVISO_MS = 8000;

const estado = {
  base: null,
  cfg: null,
  nomeCfg: PADRAO,
  salvaAtual: null, // nome da fórmula salva que está em uso (ou null)
  deAmigo: false, // mostrando a fórmula de um link compartilhado ainda não adotada
  antes: null, // posições antes da última mudança na fórmula, para o mini-ranking do celular: { chave (visão), pos: Map }
  visao: { competicao: 'todas', modo: 'tudo', periodo: 0 },
  comparar: null, // ano com que as setas da aba Ranking comparam (null = fórmula do autor)
  abertoClube: null,
  aba: 'ranking', // 'ranking' | 'linha' | 'meu-time' (esta só com time escolhido)
  meuTime: null, // nome do clube do coração (persistido em mdb-time) ou null
  destaques: null, // clubes destacados na linha do tempo; null até o leitor escolher (aí, os 3 primeiros do último ano do período)
  anoMarcado: null, // ano marcado na linha do tempo (régua, corrida, teclado, toque ou célula); null até usar
  anoSobMouse: null, // ano sob o mouse no gráfico de linhas (mostrado no lugar do marcado)
  detalhe: null, // "Detalhe do ano" aberto na linha do tempo: { clube, ano, origem: 'tabela' | 'linhas' } ou null
  quadroFixo: false, // quadro das linhas aberto no ano marcado por toque ou teclado (fecha com toque fora, Esc, foco, régua)
  // Opções só da linha do tempo: período (null = a base inteira), contagem, estaduais/torcida (null = o que a fórmula diz) e visão.
  lt: { de: null, ate: null, contagem: 'acumulada', estaduais: null, torcida: null, visao: 'tabela' },
  // "Evolução da pontuação" (Meu time): anos mostrados (null = a base inteira), clube comparado, ano marcado e
  // o ano do "Detalhe do ano" aberto abaixo do gráfico. Ao trocar de time, comparação, ano e painel recomeçam (o período fica).
  mt: { de: null, ate: null, comparar: null, ano: null, detalhe: null },
};

const $ = (id) => document.getElementById(id);

// Seletor do elemento focado (tag + atributos data-*), para devolver o foco ao equivalente depois de redesenhar.
function lembrarFoco() {
  const a = document.activeElement;
  if (!a || a === document.body) return null;
  const atributos = Object.entries(a.dataset);
  if (!atributos.length) return null;
  const kebab = (k) => k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
  return { el: a, seletor: a.tagName.toLowerCase() + atributos.map(([k, v]) => `[data-${kebab(k)}="${CSS.escape(v)}"]`).join('') };
}

function restaurarFoco(foco) {
  if (!foco || foco.el.isConnected) return;
  document.querySelector(foco.seletor)?.focus({ preventScroll: true });
}

let temporizadorAviso = null;
function mostrarAviso(texto, fixo = false) {
  clearTimeout(temporizadorAviso);
  $('aviso').textContent = texto;
  if (!fixo) temporizadorAviso = setTimeout(() => { $('aviso').textContent = ''; }, TEMPO_AVISO_MS);
}

const salvas = () => {
  const s = ler(CHAVE_SALVAS);
  return s && typeof s === 'object' && !Array.isArray(s) ? s : {};
};
const gravarAtual = () => gravar(CHAVE_ATUAL, { nome: estado.nomeCfg, cfg: estado.cfg });

// "Fórmula compartilhada", ou "Fórmula compartilhada 2", "… 3" se o nome já estiver em uso.
function nomeParaCompartilhada() {
  const existentes = salvas();
  if (!Object.hasOwn(existentes, NOME_COMPARTILHADA)) return NOME_COMPARTILHADA;
  let n = 2;
  while (Object.hasOwn(existentes, `${NOME_COMPARTILHADA} ${n}`)) n++;
  return `${NOME_COMPARTILHADA} ${n}`;
}

// Endereço: a aba no hash (#linha-do-tempo, #meu-time; o Ranking sem hash) e, enquanto a fórmula vier de um link, o #f=
// com a visão e a aba. O clube aberto na tabela fica no history.state (voltar fecha o detalhe; recarregar mantém).
const urlCom = (hash) => location.pathname + location.search + hash;
function hashDoEstado() {
  const lido = lerHash(location.hash);
  // Âncora que não é nossa (ex.: #como-funciona) fica, enquanto a aba for o Ranking.
  if (location.hash.length > 1 && !lido.aba && lido.formula === null && estado.aba === 'ranking') return location.hash;
  return montarHash({ formula: lido.formula, visao: estado.visao, aba: estado.aba });
}
const estadoHistorico = (extra = {}) => ({ aberto: estado.abertoClube, ...extra });
// Atualiza a entrada atual do histórico (sem criar outra) com a aba, a visão do link e o clube aberto.
function sincronizarEndereco() {
  const destino = urlCom(hashDoEstado());
  const empurrado = Boolean(history.state?.empurrado && estado.abertoClube);
  history.replaceState(estadoHistorico({ empurrado }), '', destino);
}

// Troca de aba pelo clique ou teclado: nova entrada no histórico (o voltar do celular volta para a aba anterior).
function irParaAba(aba) {
  estado.aba = aba;
  history.pushState(estadoHistorico(), '', urlCom(hashDoEstado()));
  renderizar();
}

// Abrir um clube cria uma entrada (voltar fecha o detalhe); trocar de clube aberto só atualiza a entrada.
function alternarClube(clube) {
  const novo = estado.abertoClube === clube ? null : clube;
  const st = history.state ?? {};
  if (novo === null && st.empurrado && st.aberto === clube) {
    estado.abertoClube = null;
    renderizar();
    history.back(); // volta para a entrada de antes de abrir (o popstate confirma o mesmo estado)
    return;
  }
  const anterior = estado.abertoClube;
  estado.abertoClube = novo;
  if (novo !== null && anterior === null) history.pushState(estadoHistorico({ empurrado: true }), '', location.href);
  else history.replaceState(estadoHistorico({ empurrado: novo !== null && Boolean(st.empurrado) }), '', location.href);
  renderizar();
}

function aoVoltar(e) {
  if (!estado.base) return;
  const { aba, formula } = lerHash(location.hash);
  // Link novo colado na mesma aba (entrada sem estado nosso): abre como link, do começo.
  if (formula !== null && e.state === null) { location.reload(); return; }
  // Entrada antiga com o #f= de um link já adotado ou deixado: o endereço volta a ter só a aba.
  if (formula !== null && !estado.deAmigo) history.replaceState(e.state, '', urlCom(montarHash({ aba: aba ?? 'ranking' })));
  estado.aba = aba ?? 'ranking';
  const aberto = e.state?.aberto;
  estado.abertoClube = typeof aberto === 'string' && estado.base.clubes.has(aberto) ? aberto : null;
  renderizar();
}

// Tira o #f=... da URL (fica só a aba), para que recarregar mostre o estado salvo deste navegador.
// Só é chamada depois de gravar o estado atual: sem armazenamento, o link continua sendo a única cópia.
function esquecerLink() {
  if (location.hash.startsWith('#f=')) history.replaceState(history.state, '', urlCom(montarHash({ aba: estado.aba })));
}

function sugerirNome() {
  const existentes = salvas();
  let n = Object.keys(existentes).length + 1;
  while (`Minha fórmula ${n}` in existentes) n++;
  return `Minha fórmula ${n}`;
}

// Troca a fórmula em uso (carregar, restaurar, usar como minha) e lembra como "atual".
function adotar(cfg, nome, salvaAtual) {
  estado.antes = null; // ▲▼ do mini-ranking recomeçam com a fórmula nova
  estado.cfg = cfg;
  estado.nomeCfg = nome;
  estado.salvaAtual = salvaAtual;
  estado.deAmigo = false;
  if (gravarAtual()) esquecerLink();
  renderizar();
}

// Posições da visão atual com a fórmula em uso, guardadas antes de uma mudança, para o mini-ranking mostrar ▲▼.
// Mudanças seguidas (digitar "30" são duas) contam como uma só: compara com antes da primeira.
const PAUSA_ENTRE_MUDANCAS_MS = 1500;
let ultimaMudanca = 0;
function lembrarPosicoes() {
  const agora = Date.now();
  const visao = visaoDaAba();
  const chave = JSON.stringify(visao);
  if (agora - ultimaMudanca > PAUSA_ENTRE_MUDANCAS_MS || estado.antes?.chave !== chave) {
    estado.antes = { chave, pos: new Map(rankingDaVisao(estado.base, estado.cfg, visao).map((l) => [l.clube, l.posicao])) };
  }
  ultimaMudanca = agora;
}

function aoEditar(cfg) {
  lembrarPosicoes();
  estado.cfg = cfg;
  estado.deAmigo = false;
  if (JSON.stringify(cfg) === JSON.stringify(configPadrao(estado.base))) {
    estado.nomeCfg = PADRAO;
    estado.salvaAtual = null;
  } else {
    estado.nomeCfg = estado.salvaAtual ? estado.salvaAtual + SUFIXO_ALTERADA : 'Minha fórmula (não salva)';
  }
  if (gravarAtual()) esquecerLink();
  renderizar();
}

function salvarComo(nome) {
  const todas = salvas();
  todas[nome] = structuredClone(estado.cfg);
  const ok = gravar(CHAVE_SALVAS, todas);
  estado.nomeCfg = nome;
  estado.salvaAtual = ok ? nome : null;
  estado.deAmigo = false;
  if (ok && gravarAtual()) esquecerLink();
  renderizar();
  mostrarAviso(ok ? MSG_SALVA : MSG_SEM_ARMAZENAMENTO);
  return ok;
}

function selecionar(valor) {
  if (valor === '__padrao') return adotar(configPadrao(estado.base), PADRAO, null);
  const nome = valor.slice(2);
  const cfg = salvas()[nome];
  if (cfg) adotar(mesclarConfig(cfg, estado.base), nome, nome);
}

// Aviso de quem abriu o link de um amigo: o que a fórmula dele muda em relação à do autor (até 3 linhas e "+N"),
// "Usar como minha" e "Voltar para a fórmula do autor".
function renderFaixa() {
  const el = $('faixa');
  if (!estado.deAmigo) { el.replaceChildren(); return; }
  if (el.firstChild) return;
  const difs = diferencasFormula(estado.cfg, configPadrao(estado.base), estado.base);
  const { linhas, mais } = resumoDoAmigo(difs);
  const lista = linhas.length
    ? `<p class="fa-muda">A fórmula do seu amigo muda:</p><ul class="fa-lista">${linhas.map((l) => `<li>${escaparHtml(l)}</li>`).join('')}</ul>`
      + `<p class="fa-mais">${mais ? `${escaparHtml(mais)} · ` : ''}<a href="#formula" data-acao="ver-formula">Ver a fórmula completa</a></p>`
    : '<p class="fa-muda">A fórmula do seu amigo é igual à fórmula do autor (padrão).</p>';
  const recorte = contextoDaVisao(estado.visao, estado.base);
  el.innerHTML = '<section class="faixa-amigo" aria-labelledby="fa-titulo"><div class="fa-texto">'
    + '<h2 class="fa-titulo" id="fa-titulo">Você está vendo a fórmula de um amigo</h2>'
    + `${lista}${recorte ? `<p class="fa-mais">O link abriu no recorte que ele escolheu: <b>${escaparHtml(recorte)}</b>.</p>` : ''}</div><div class="fa-acoes">`
    + '<button type="button" class="btn primary" data-acao="usar-como-minha">Usar como minha</button>'
    + (minhaFormulaGuardada()
      ? '<button type="button" class="btn" data-acao="sair-do-link">Voltar para a minha fórmula</button>'
      : (linhas.length ? '<button type="button" class="btn" data-acao="sair-do-link">Voltar para a fórmula do autor</button>' : ''))
    + '</div></section>';
  el.onclick = (e) => {
    const b = e.target.closest('[data-acao]');
    if (!b) return;
    if (b.dataset.acao === 'usar-como-minha') salvarComo(nomeParaCompartilhada());
    else if (b.dataset.acao === 'sair-do-link') sairDoLink();
    else if (b.dataset.acao === 'ver-formula') {
      e.preventDefault();
      $('formula').scrollIntoView({ block: 'start' });
    }
  };
}

// Opções de cálculo da linha do tempo a partir de estado.lt (período normalizado, contagem e extras).
function opcoesLinha() {
  const { base, cfg, lt } = estado;
  const { de, ate } = normalizarIntervalo(lt.de, lt.ate, base.primeiroAno, base.ultimoAno);
  return {
    de,
    ate,
    desde: lt.contagem === 'periodo' ? de : undefined,
    incluirEstaduais: lt.estaduais ?? cfg.estaduais.ligado,
    incluirTorcida: lt.torcida ?? cfg.torcida.ligado,
  };
}

// Linha do tempo da fórmula, competição e opções atuais; só recalcula quando uma delas muda.
let memoLinha = { chave: null, linha: null };
function linhaDoTempoAtual(opcoes) {
  const chave = JSON.stringify([estado.cfg, estado.visao.competicao, opcoes]);
  if (memoLinha.chave !== chave) {
    memoLinha = { chave, linha: pronto('linha').calcularLinhaDoTempo(estado.base, estado.cfg, estado.visao.competicao, opcoes) };
    performance.mark('linha-do-tempo-calculada');
  }
  return memoLinha.linha;
}

// "Detalhe do ano" do clube/ano aberto, com as mesmas opções da linha; só recalcula quando algo muda.
let memoDetalhe = { chave: null, dados: null };
function detalheAtual(opcoes) {
  const { clube, ano } = estado.detalhe;
  const chave = JSON.stringify([estado.cfg, estado.visao.competicao, opcoes, clube, ano]);
  if (memoDetalhe.chave !== chave) {
    memoDetalhe = { chave, dados: pronto('linha').detalharAno(estado.base, estado.cfg, estado.visao.competicao, opcoes, clube, ano) };
  }
  return memoDetalhe.dados;
}

function renderLinha() {
  const opcoes = opcoesLinha();
  const linha = linhaDoTempoAtual(opcoes);
  // Ano fora do período escolhido deixa de valer.
  if (!linha.anos.includes(estado.anoMarcado)) estado.anoMarcado = null;
  if (!linha.anos.includes(estado.anoSobMouse)) estado.anoSobMouse = null;
  if (estado.detalhe && !linha.anos.includes(estado.detalhe.ano)) estado.detalhe = null;
  // Até o leitor escolher: os 3 primeiros do último ano, mais o time do coração.
  const destaques = estado.destaques ?? [...new Set([...linha.porAno.at(-1).slice(0, 3).map((l) => l.clube), ...(estado.meuTime ? [estado.meuTime] : [])])];
  pronto('linha').renderLinhaDoTempo($('linha'), linha, {
    destaques,
    anoMarcado: estado.anoMarcado,
    anoSobMouse: estado.anoSobMouse,
    quadroFixo: estado.quadroFixo,
    deAmigo: estado.deAmigo,
    detalhe: estado.detalhe && { ...estado.detalhe, dados: detalheAtual(opcoes), deAmigo: estado.deAmigo },
    opcoes: { ...opcoes, contagem: estado.lt.contagem, visao: estado.lt.visao },
  }, estado.base, aoMudarLinha);
}

// Destaques, anos e opções da aba só redesenham a linha do tempo (o resto da página não depende deles).
function aoMudarLinha(mudanca) {
  if (!pronto('linha')) return;
  const foco = lembrarFoco();
  for (const chave of ['destaques', 'anoMarcado', 'anoSobMouse', 'quadroFixo', 'detalhe']) {
    if (mudanca[chave] !== undefined) estado[chave] = mudanca[chave];
  }
  if (mudanca.lt) estado.lt = { ...estado.lt, ...mudanca.lt };
  renderLinha();
  restaurarFoco(foco);
}

// Rótulo do controle do cabeçalho: mostra o time escolhido.
function renderControleTime() {
  $('meu-time-controle').innerHTML = estado.meuTime
    ? `<span aria-hidden="true">♥</span> ${escaparHtml(estado.meuTime)}`
    : 'Meu time do coração';
  $('meu-time-controle').setAttribute('aria-label', estado.meuTime ? `Meu time do coração: ${estado.meuTime}. Trocar` : 'Meu time do coração');
}

// A linha do tempo já calculada, se for a da história toda (competição 'todas', opções padrão da aba); senão, nada.
function linhaDaHistoriaSeCalculada() {
  const { base, cfg } = estado;
  const opcoes = { de: base.primeiroAno, ate: base.ultimoAno, desde: undefined, incluirEstaduais: cfg.estaduais.ligado, incluirTorcida: cfg.torcida.ligado };
  return memoLinha.chave === JSON.stringify([cfg, 'todas', opcoes]) ? memoLinha.linha : undefined;
}

// A linha do tempo da história toda (competição 'todas', opções padrão) com a fórmula atual: a da aba Linha do tempo,
// se for essa, ou a própria memória (recalcula só quando a fórmula muda).
let memoHistoria = { chave: null, linha: null };
function linhaDaHistoria() {
  const pronta = linhaDaHistoriaSeCalculada();
  if (pronta) return pronta;
  const chave = JSON.stringify(estado.cfg);
  if (memoHistoria.chave !== chave) memoHistoria = { chave, linha: pronto('meuTime').calcularLinhaDoTempo(estado.base, estado.cfg) };
  return memoHistoria.linha;
}

// Análise do time do coração: só recalcula quando a fórmula ou o time mudam (a competição e o período não entram).
let memoAnalise = { chave: null, analise: null };
function renderMeuTimeAtual() {
  const m = pronto('meuTime');
  const chave = JSON.stringify(estado.cfg) + estado.meuTime;
  if (memoAnalise.chave !== chave) {
    memoAnalise = { chave, analise: m.analisarTime(estado.base, estado.cfg, estado.meuTime, { linha: linhaDaHistoria() }) };
  }
  m.lembrarRolagemEvolucao(); // a seção é refeita abaixo: a rolagem do gráfico continua onde o leitor deixou
  m.renderMeuTime($('meu-time'), memoAnalise.analise, estado.base, estado);
  renderEvolucaoAtual();
}

// Séries da "Evolução da pontuação" por clube, para a fórmula atual (trocar a fórmula esvazia a memória).
let memoSeries = { chave: null, series: new Map() };
function serieAtual(clube) {
  const chave = JSON.stringify(estado.cfg);
  if (memoSeries.chave !== chave) memoSeries = { chave, series: new Map() };
  if (!memoSeries.series.has(clube)) memoSeries.series.set(clube, pronto('meuTime').serieDePontos(estado.base, estado.cfg, clube, { linha: linhaDaHistoria() }));
  return memoSeries.series.get(clube);
}

// "Detalhe do ano" da evolução: história toda, todas as competições e extras da fórmula (pontos acumulados).
let memoDetalheMt = { chave: null, dados: null };
function detalheDoMeuTime(ano) {
  const chave = JSON.stringify([estado.cfg, estado.meuTime, ano]);
  if (memoDetalheMt.chave !== chave) memoDetalheMt = { chave, dados: pronto('meuTime').detalharAno(estado.base, estado.cfg, 'todas', {}, estado.meuTime, ano) };
  return memoDetalheMt.dados;
}

let memoExtrasMt = { chave: null, extras: null };
function memoExtras() {
  const chave = JSON.stringify(estado.cfg) + estado.meuTime;
  if (memoExtrasMt.chave !== chave) memoExtrasMt = { chave, extras: pronto('meuTime').extrasDoClube(estado.base, estado.cfg, estado.meuTime) };
  return memoExtrasMt.extras;
}

function renderEvolucaoAtual() {
  const el = $('meu-time').querySelector('[data-secao="evolucao"]');
  if (!el || !estado.meuTime || !pronto('meuTime')) return;
  const { base, cfg, mt } = estado;
  const { de, ate } = normalizarIntervalo(mt.de, mt.ate, base.primeiroAno, base.ultimoAno);
  const noPeriodo = (ano) => ano !== null && ano >= de && ano <= ate;
  // Ano fora do período deixa de valer (e o painel fecha); comparar com o próprio time não vale.
  if (!noPeriodo(mt.ano)) mt.ano = null;
  if (!noPeriodo(mt.detalhe)) mt.detalhe = null;
  if (mt.comparar === estado.meuTime || !base.clubes.has(mt.comparar)) mt.comparar = null;
  const { atual: hoje, rivais } = memoAnalise.analise;
  const vizinho = hoje.acima ?? hoje.abaixo;
  const serie = serieAtual(estado.meuTime);
  pronto('meuTime').renderEvolucao(el, {
    clube: estado.meuTime,
    serie,
    comparar: mt.comparar && { clube: mt.comparar, serie: serieAtual(mt.comparar) },
    opcoes: { de, ate },
    ano: mt.ano,
    detalhe: mt.detalhe === null ? null : detalheDoMeuTime(mt.detalhe),
    sugestoes: { rival: rivais.direto?.clube ?? null, acima: vizinho?.clube ?? null, rotuloAcima: hoje.acima ? 'logo acima' : 'logo abaixo' },
    pesoLigado: cfg.pesoHistorico.ligado,
    deAmigo: estado.deAmigo,
    extras: memoExtras(),
  }, base, aoMudarEvolucao);
}

// Período, comparação, ano e painel da evolução só redesenham a seção (o resto da aba não depende deles).
function aoMudarEvolucao(mudanca) {
  const foco = lembrarFoco();
  for (const chave of ['de', 'ate', 'comparar', 'ano', 'detalhe']) {
    if (mudanca[chave] !== undefined) estado.mt[chave] = mudanca[chave];
  }
  renderEvolucaoAtual();
  restaurarFoco(foco);
}

// Escolher (ou remover, com null) o time do coração. Na primeira escolha, a página vai para a aba "Meu time".
function escolherTime(nome) {
  const primeira = !estado.meuTime && nome;
  if (nome !== estado.meuTime) estado.mt = { ...estado.mt, comparar: null, ano: null, detalhe: null };
  estado.meuTime = nome;
  gravar(CHAVE_TIME, nome);
  if (primeira) irParaAba('meu-time');
  else renderizar();
}

function ligarEscolhaDeTime() {
  document.querySelector('[data-acao="meu-time"]').addEventListener('click', () => {
    abrirEscolhaDeTime({
      clubes: [...estado.base.clubes.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
      atual: estado.meuTime,
      aoEscolher: escolherTime,
    });
  });
}

// O período não vale na linha do tempo (história toda); o Meu time ignora também a competição.
// Ano com que as setas comparam (null = a fórmula do autor): só na classificação acumulada da aba Ranking, e nunca
// o próprio ano mostrado.
function anoComparado(visao) {
  const c = estado.comparar;
  if (c == null || estado.aba !== 'ranking' || (visao.modo !== 'tudo' && visao.modo !== 'ano')) return null;
  const visto = visao.modo === 'ano' ? visao.periodo : estado.base.ultimoAno;
  return c === visto || c < estado.base.primeiroAno || c > estado.base.ultimoAno ? null : c;
}

// Ranking com que as setas comparam: o de outro ano (mesma fórmula e competição) ou o da fórmula do autor.
function linhasDeComparacao(visao) {
  const ano = anoComparado(visao);
  if (ano) return rankingDaVisao(estado.base, estado.cfg, { competicao: visao.competicao, modo: 'ano', periodo: ano });
  return rankingDaVisao(estado.base, configPadrao(estado.base), visao);
}

// `estado.visao` não muda: ao voltar ao Ranking o filtro do usuário continua.
function visaoDaAba() {
  if (estado.aba === 'meu-time') return { competicao: 'todas', modo: 'tudo', periodo: 0 };
  if (estado.aba === 'linha') return { ...estado.visao, modo: 'tudo', periodo: 0 };
  return estado.visao;
}

// Exemplo do "Como funciona" (fórmula do autor, não muda com a do leitor): uma vez por carga, quando a explicação
// chega perto da tela (o código do exemplo vem junto com o das imagens; o HTML já traz um exemplo pronto).
let exemploPronto = false;
function preencherExemplo() {
  if (exemploPronto) return;
  exemploPronto = true;
  const preencher = () => import('./comoFunciona.js').then(({ exemploComoFunciona }) => {
    const exemplo = exemploComoFunciona(calcularRanking(estado.base, configPadrao(estado.base), { competicao: 'todas', modo: 'tudo', periodo: 0 }));
    if (exemplo) $('exemplo-conta').textContent = exemplo;
  }).catch(() => { /* fica o exemplo do HTML */ });
  if (!('IntersectionObserver' in window)) { preencher(); return; }
  const obs = new IntersectionObserver((es) => {
    if (!es.some((e) => e.isIntersecting)) return;
    obs.disconnect();
    preencher();
  }, { rootMargin: '600px 0px' });
  obs.observe($('como-funciona'));
}

// Aba cujos módulos ainda não chegaram: aviso no painel e, quando chegarem, a página é redesenhada.
function esperarGrupo(nome, el) {
  const reg = modulos[nome];
  if (reg?.falhou) {
    el.innerHTML = `<div class="carregando-aba" role="alert"><p>${MSG_FALHA_ABA}</p>`
      + '<button type="button" class="btn" data-acao="tentar-de-novo">Tentar de novo</button></div>';
    el.querySelector('[data-acao="tentar-de-novo"]').onclick = () => {
      carregarGrupo(nome).catch(() => { /* o renderizar abaixo mostra de novo o erro */ });
      renderizar();
    };
    return;
  }
  if (!el.querySelector('.carregando-aba')) {
    el.innerHTML = `<div class="carregando-aba" role="status"><span class="girando" aria-hidden="true"></span>${MSG_CARREGANDO_ABA}</div>`;
  }
  const atual = reg ?? modulos[nome] ?? (carregarGrupo(nome), modulos[nome]);
  if (!atual.aguardando) {
    atual.aguardando = true;
    atual.promessa.then(renderizar, renderizar);
  }
}

// Rótulo do mini-ranking: "Top 3 agora" na visão padrão; "Top 3 nesta visão" num recorte.
function renderMini(linhas) {
  const visao = visaoDaAba();
  const chave = JSON.stringify(visao);
  const padrao = visao.competicao === 'todas' && visao.modo === 'tudo';
  renderMiniRanking($('mini-ranking'), {
    linhas,
    antes: estado.antes?.chave === chave ? estado.antes.pos : null,
    base: estado.base,
    meuTime: estado.meuTime,
    rotulo: padrao ? 'Top 3 agora' : 'Top 3 nesta visão',
  });
}

function renderizar() {
  const foco = lembrarFoco();
  // Fórmula, competição ou aba mudaram: a corrida para (e é refeita com os dados novos, se mudaram) e as dicas fecham.
  pronto('linha')?.pararCorrida($('linha'));
  estado.quadroFixo = false;
  const { base, cfg } = estado;
  if (estado.aba === 'meu-time' && !estado.meuTime) {
    estado.aba = 'ranking';
    sincronizarEndereco();
  }
  const naLinha = estado.aba === 'linha';
  const noMeuTime = estado.aba === 'meu-time';
  const visao = visaoDaAba();
  const linhas = rankingDaVisao(base, cfg, visao);
  const linhasPadrao = linhasDeComparacao(visao);
  const comparadoA = anoComparado(visao);

  $('atualizado').textContent = `Dados atualizados até a temporada ${base.ultimoAno}`;
  $('atualizado').removeAttribute('role'); // era o aviso de "Carregando o ranking…"
  $('atualizado').hidden = false;
  const umAno = !naLinha && !noMeuTime && visao.modo === 'ano';
  $('subtitulo').innerHTML = `${umAno ? `Ranking ao fim de ${visao.periodo}` : `Ranking de ${base.primeiroAno} a ${base.ultimoAno}`} · Em uso: `
    + `<span id="nome-cfg">${escaparHtml(estado.nomeCfg)}</span>`;
  preencherExemplo();
  renderCartoes($('cartoes'), linhas, linhasPadrao, base, visao, { deAmigo: estado.deAmigo, comparadoA });
  $('legenda-seta').textContent = comparadoA
    ? ` A seta mostra quantas posições o clube ganhou ou perdeu em relação ao ranking ao fim de ${comparadoA}.`
    : ' A seta mostra quantas posições o clube ganhou ou perdeu em relação à fórmula padrão.';
  renderAbas($('abas'), estado, irParaAba);
  renderFiltros($('filtros'), estado, (novaVisao, comparar) => {
    estado.visao = novaVisao;
    if (comparar !== undefined) estado.comparar = comparar;
    // Num link de amigo, a visão vai junto no endereço (recarregar mostra o mesmo recorte).
    if (location.hash.startsWith('#f=')) sincronizarEndereco();
    renderizar();
  });
  $('filtros').hidden = noMeuTime;
  $('painel-ranking').hidden = naLinha || noMeuTime;
  $('linha').hidden = !naLinha;
  $('meu-time').hidden = !noMeuTime;
  renderControleTime();
  $('legenda').hidden = false;
  if (naLinha) {
    if (pronto('linha')) renderLinha();
    else esperarGrupo('linha', $('linha'));
  } else if (noMeuTime) {
    if (pronto('meuTime')) renderMeuTimeAtual();
    else esperarGrupo('meuTime', $('meu-time'));
  } else {
    renderTabela($('ranking'), linhas, linhasPadrao, estado, alternarClube);
  }
  renderFormula($('formula-corpo'), estado, aoEditar);
  $('formula-titulo').textContent = estado.deAmigo ? 'Fórmula do amigo' : 'Sua fórmula';
  $('formula').setAttribute('aria-label', estado.deAmigo ? 'Fórmula do amigo' : 'Sua fórmula');
  renderMini(linhas);
  renderFaixa();
  // O link leva a fórmula, a visão (competição e período) e a aba: quem abre vê o mesmo que a imagem mostra.
  const montarLink = () => `${location.origin}${location.pathname}${montarHash({ formula: codificarConfig(estado.cfg, estado.base), visao: estado.visao, aba: estado.aba })}`;
  // No celular, quem ainda está na fórmula padrão vê "Ajustar fórmula" em destaque; depois de mudar algo, o destaque vai para "Compartilhar".
  $('acoes').classList.toggle('formula-padrao', !estado.deAmigo && estado.nomeCfg === 'Fórmula do autor (padrão)');
  renderAcoes($('acoes-fx'), {
    nomes: Object.keys(salvas()),
    salvaAtual: estado.salvaAtual,
    nomeCfg: estado.nomeCfg,
    sugerirNome,
    montarLink,
    aoSelecionar: selecionar,
    aoSalvar: salvarComo,
    aoCompartilhar: () => abrirCompartilhar({
      // Chamada uma vez por abertura do diálogo: os dois formatos usam o mesmo retrato do estado.
      obterDados: () => {
        const padrao = configPadrao(estado.base);
        // Os cartões da aba e a imagem usam a mesma visão.
        const visao = visaoDaAba();
        return {
          linhas: rankingDaVisao(estado.base, estado.cfg, visao),
          linhasPadrao: linhasDeComparacao(visao),
          comparadoA: anoComparado(visao),
          base: estado.base,
          cfg: estado.cfg,
          padrao,
          visao,
          nomeCfg: estado.nomeCfg,
          meuTime: estado.meuTime, // o exemplo da imagem da fórmula usa o time do coração
          link: montarLink(),
        };
      },
      montarLink,
      copiarLink,
    }),
    aviso: mostrarAviso,
  });
  restaurarFoco(foco);
}

function mostrarBaseComErro() {
  document.body.classList.remove('carregando');
  $('atualizado').hidden = true;
  $('acoes-fx').replaceChildren();
  $('cartoes').hidden = true;
  $('abas').replaceChildren();
  $('filtros').replaceChildren();
  $('legenda').hidden = true;
  $('formula').hidden = true;
  $('ranking').innerHTML = `<p class="erro-base" role="alert">${MSG_BASE_COM_ERRO} <a href="mailto:${EMAIL}">${EMAIL}</a>.</p>`;
}

// O link (#f=...) prevalece sobre o que estava salvo neste navegador. A aba vem do hash (#linha-do-tempo, ou &aba= no link);
// o clube aberto, do history.state (recarregar mantém).
function carregarInicial() {
  // Time salvo que não existe mais na base (ou armazenamento bloqueado): sem time, sem erro.
  const time = nomeAtualDoClube(ler(CHAVE_TIME));
  if (typeof time === 'string' && estado.base.clubes.has(time)) estado.meuTime = time;
  const hash = lerHash(location.hash);
  if (hash.aba) estado.aba = hash.aba;
  const aberto = history.state?.aberto;
  if (typeof aberto === 'string' && estado.base.clubes.has(aberto)) estado.abertoClube = aberto;
  if (hash.formula !== null) {
    const { cfg, ok } = decodificarConfig(hash.formula, estado.base);
    estado.cfg = cfg;
    if (ok) {
      estado.nomeCfg = NOME_COMPARTILHADA;
      estado.deAmigo = true;
      // Visão inválida (ex.: década que não existe nesta base) fica na padrão, sem estragar a fórmula.
      const visao = decodificarVisao(hash.visao, estado.base);
      if (visao) estado.visao = visao;
    } else {
      mostrarAviso(MSG_LINK_INCOMPLETO, true);
    }
    return;
  }
  const guardada = formulaGuardada();
  if (guardada) Object.assign(estado, guardada);
}

// A fórmula "atual" guardada neste navegador ({ cfg, nomeCfg, salvaAtual }) ou null.
function formulaGuardada() {
  const atual = ler(CHAVE_ATUAL);
  if (!atual || typeof atual.nome !== 'string' || !atual.cfg || typeof atual.cfg !== 'object') return null;
  const nomeBase = atual.nome.endsWith(SUFIXO_ALTERADA) ? atual.nome.slice(0, -SUFIXO_ALTERADA.length) : atual.nome;
  return {
    cfg: mesclarConfig(atual.cfg, estado.base),
    // Nome antigo da fórmula padrão (antes de 2026-12), ainda gravado em navegadores de quem já visitou.
    nomeCfg: atual.nome === 'Padrão do autor' ? PADRAO : atual.nome,
    salvaAtual: nomeBase in salvas() ? nomeBase : null,
  };
}

// Fórmula própria (diferente da do autor) guardada neste navegador, para a saída do aviso do amigo; senão null.
function minhaFormulaGuardada() {
  const g = formulaGuardada();
  return g && JSON.stringify(g.cfg) !== JSON.stringify(configPadrao(estado.base)) ? g : null;
}

// Sair do link do amigo sem adotar: volta para a fórmula guardada (ou para a do autor), sem gravar nada por cima.
function sairDoLink() {
  const minha = minhaFormulaGuardada();
  estado.cfg = minha ? minha.cfg : configPadrao(estado.base);
  estado.nomeCfg = minha ? minha.nomeCfg : PADRAO;
  estado.salvaAtual = minha ? minha.salvaAtual : null;
  estado.deAmigo = false;
  estado.antes = null;
  history.replaceState(history.state, '', urlCom(montarHash({ aba: estado.aba })));
  renderizar();
}

// "Ajustar fórmula" (celular) rola até o painel sem trocar o #f= da URL.
function ligarAtalhoFormula() {
  document.querySelector('[data-acao="ajustar-formula"]')?.addEventListener('click', (e) => {
    e.preventDefault();
    $('formula').scrollIntoView({ block: 'start' });
  });
  // "Como funciona?" (abertura) idem: rola e leva o foco à explicação sem mexer no hash.
  document.querySelector('a[href="#como-funciona"]')?.addEventListener('click', (e) => {
    e.preventDefault();
    $('como-funciona').scrollIntoView({ block: 'start' });
    $('como-funciona').focus({ preventScroll: true });
  });
}

// O gráfico de linhas e a faixa de líderes ocupam a largura da caixa: redesenha quando a janela muda de tamanho.
function ligarRedimensionar() {
  let pedido = 0;
  addEventListener('resize', () => {
    cancelAnimationFrame(pedido);
    pedido = requestAnimationFrame(() => {
      if (estado.base && estado.aba === 'linha') aoMudarLinha({});
      if (estado.base && estado.aba === 'meu-time' && pronto('meuTime')) aoMudarEvolucao({});
    });
  });
}

// Passar o mouse ou o foco numa aba já começa a baixar o código dela.
function ligarPreCarga() {
  const grupo = { linha: 'linha', 'meu-time': 'meuTime' };
  const precarregar = (e) => {
    const k = e.target.closest?.('[data-aba]')?.dataset.aba;
    if (grupo[k]) carregarGrupo(grupo[k]).catch(() => { /* tenta de novo ao abrir */ });
  };
  $('abas').addEventListener('pointerover', precarregar);
  $('abas').addEventListener('focusin', precarregar);
  $('abas').addEventListener('touchstart', precarregar, { passive: true });
}

function ligarMini() {
  ligarMiniRanking($('mini-ranking'), {
    painel: $('formula'),
    ranking: [$('cartoes'), $('ranking')],
    aoVerRanking: () => {
      const alvo = estado.aba === 'ranking' ? $('cartoes') : $('abas');
      alvo.scrollIntoView({ block: 'start' });
      $('abas').querySelector('[aria-selected="true"]')?.focus({ preventScroll: true });
    },
  });
}

async function iniciar() {
  ligarAtalhoFormula();
  ligarRedimensionar();
  addEventListener('popstate', aoVoltar);
  try {
    const { base, erros } = await carregarBase();
    if (!base || erros.length > 0) {
      mostrarBaseComErro();
      return;
    }
    estado.base = base;
    estado.cfg = configPadrao(base);
    carregarInicial();
    ligarEscolhaDeTime();
    ligarPreCarga();
    ligarMini();
    document.body.classList.remove('carregando', 'carga-falhou'); // chegou depois do aviso de demora: some o aviso
    renderizar();
    sincronizarEndereco();
  } catch {
    mostrarBaseComErro();
  }
}

iniciar();
