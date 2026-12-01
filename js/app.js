// Estado da página, carga inicial da base e ligação entre cartões, abas, filtros, tabela, linha do tempo e painel da fórmula.
import { carregarBase } from './dados.js';
import { configPadrao, mesclarConfig, codificarConfig, decodificarConfig, nomeAtualDoClube } from './config.js';
import { ler, gravar, CHAVE_ATUAL, CHAVE_SALVAS, CHAVE_TIME } from './armazenamento.js';
import { calcularRanking } from './calculo.js';
import { calcularLinhaDoTempo } from './linhaDoTempo.js';
import { detalharAno } from './linhaDetalhe.js';
import { normalizarIntervalo } from './periodos.js';
import { renderCartoes } from './ui/cartoes.js';
import { renderFiltros } from './ui/filtros.js';
import { renderAbas } from './ui/abas.js';
import { renderLinhaDoTempo, pararCorrida } from './ui/linhaDoTempo.js';
import { renderTabela } from './ui/tabela.js';
import { renderFormula } from './ui/formula.js';
import { renderAcoes, copiarLink } from './ui/acoes.js';
import { abrirCompartilhar } from './ui/compartilhar.js';
import { abrirEscolhaDeTime } from './ui/meuTimeEscolha.js';
import { renderMeuTime } from './ui/meuTime.js';
import { analisarTime } from './meuTime/analise.js';
import { serieDePontos, extrasDoClube } from './meuTime/evolucao.js';
import { renderEvolucao, lembrarRolagemEvolucao } from './ui/evolucao.js';
import { escaparHtml } from './escudos.js';
import { exemploComoFunciona } from './comoFunciona.js';

const EMAIL = 'nathanxc015@gmail.com';
const MSG_BASE_COM_ERRO = 'A base de dados tem problemas e o ranking não pôde ser calculado. Por favor, avise escrevendo para';

const PADRAO = 'Fórmula do autor (padrão)';
const NOME_COMPARTILHADA = 'Fórmula compartilhada';
const SUFIXO_ALTERADA = ' (alterada)';
const MSG_SALVA = 'Salva neste navegador. Guarde o link de compartilhar como backup.';
const MSG_SEM_ARMAZENAMENTO = 'Este navegador não permite salvar. Use o link de compartilhar como backup.';
const MSG_LINK_INCOMPLETO = 'Este link de fórmula está incompleto. Mostrando a fórmula padrão.';
const TEMPO_AVISO_MS = 8000;

const estado = {
  base: null,
  cfg: null,
  nomeCfg: PADRAO,
  salvaAtual: null, // nome da fórmula salva que está em uso (ou null)
  deAmigo: false, // mostrando a fórmula de um link compartilhado ainda não adotada
  visao: { competicao: 'todas', modo: 'tudo', periodo: 0 },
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

// Tira o #f=... da URL (mantém o caminho), para que recarregar mostre o estado salvo deste navegador.
// Só é chamada depois de gravar o estado atual: sem armazenamento, o link continua sendo a única cópia.
function esquecerLink() {
  if (location.hash.startsWith('#f=')) history.replaceState(null, '', location.pathname + location.search);
}

function sugerirNome() {
  const existentes = salvas();
  let n = Object.keys(existentes).length + 1;
  while (`Minha fórmula ${n}` in existentes) n++;
  return `Minha fórmula ${n}`;
}

// Troca a fórmula em uso (carregar, restaurar, usar como minha) e lembra como "atual".
function adotar(cfg, nome, salvaAtual) {
  estado.cfg = cfg;
  estado.nomeCfg = nome;
  estado.salvaAtual = salvaAtual;
  estado.deAmigo = false;
  if (gravarAtual()) esquecerLink();
  renderizar();
}

function aoEditar(cfg) {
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

function renderFaixa() {
  const el = $('faixa');
  if (!estado.deAmigo) { el.replaceChildren(); return; }
  if (el.firstChild) return;
  el.innerHTML = '<div class="faixa-amigo"><span>Você está vendo a fórmula de um amigo</span>'
    + '<button type="button" class="btn primary" data-acao="usar-como-minha">Usar como minha</button></div>';
  el.onclick = (e) => {
    if (!e.target.closest('[data-acao="usar-como-minha"]')) return;
    salvarComo(nomeParaCompartilhada());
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
    memoLinha = { chave, linha: calcularLinhaDoTempo(estado.base, estado.cfg, estado.visao.competicao, opcoes) };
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
    memoDetalhe = { chave, dados: detalharAno(estado.base, estado.cfg, estado.visao.competicao, opcoes, clube, ano) };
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
  renderLinhaDoTempo($('linha'), linha, {
    destaques,
    anoMarcado: estado.anoMarcado,
    anoSobMouse: estado.anoSobMouse,
    quadroFixo: estado.quadroFixo,
    detalhe: estado.detalhe && { ...estado.detalhe, dados: detalheAtual(opcoes) },
    opcoes: { ...opcoes, contagem: estado.lt.contagem, visao: estado.lt.visao },
  }, estado.base, aoMudarLinha);
}

// Destaques, anos e opções da aba só redesenham a linha do tempo (o resto da página não depende deles).
function aoMudarLinha(mudanca) {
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
  if (memoHistoria.chave !== chave) memoHistoria = { chave, linha: calcularLinhaDoTempo(estado.base, estado.cfg) };
  return memoHistoria.linha;
}

// Análise do time do coração: só recalcula quando a fórmula ou o time mudam (a competição e o período não entram).
let memoAnalise = { chave: null, analise: null };
function renderMeuTimeAtual() {
  const chave = JSON.stringify(estado.cfg) + estado.meuTime;
  if (memoAnalise.chave !== chave) {
    memoAnalise = { chave, analise: analisarTime(estado.base, estado.cfg, estado.meuTime, { linha: linhaDaHistoria() }) };
  }
  lembrarRolagemEvolucao(); // a seção é refeita abaixo: a rolagem do gráfico continua onde o leitor deixou
  renderMeuTime($('meu-time'), memoAnalise.analise, estado.base, estado);
  renderEvolucaoAtual();
}

// Séries da "Evolução da pontuação" por clube, para a fórmula atual (trocar a fórmula esvazia a memória).
let memoSeries = { chave: null, series: new Map() };
function serieAtual(clube) {
  const chave = JSON.stringify(estado.cfg);
  if (memoSeries.chave !== chave) memoSeries = { chave, series: new Map() };
  if (!memoSeries.series.has(clube)) memoSeries.series.set(clube, serieDePontos(estado.base, estado.cfg, clube, { linha: linhaDaHistoria() }));
  return memoSeries.series.get(clube);
}

// "Detalhe do ano" da evolução: história toda, todas as competições e extras da fórmula (pontos acumulados).
let memoDetalheMt = { chave: null, dados: null };
function detalheDoMeuTime(ano) {
  const chave = JSON.stringify([estado.cfg, estado.meuTime, ano]);
  if (memoDetalheMt.chave !== chave) memoDetalheMt = { chave, dados: detalharAno(estado.base, estado.cfg, 'todas', {}, estado.meuTime, ano) };
  return memoDetalheMt.dados;
}

let memoExtrasMt = { chave: null, extras: null };
function memoExtras() {
  const chave = JSON.stringify(estado.cfg) + estado.meuTime;
  if (memoExtrasMt.chave !== chave) memoExtrasMt = { chave, extras: extrasDoClube(estado.base, estado.cfg, estado.meuTime) };
  return memoExtrasMt.extras;
}

function renderEvolucaoAtual() {
  const el = $('meu-time').querySelector('[data-secao="evolucao"]');
  if (!el || !estado.meuTime) return;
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
  renderEvolucao(el, {
    clube: estado.meuTime,
    serie,
    comparar: mt.comparar && { clube: mt.comparar, serie: serieAtual(mt.comparar) },
    opcoes: { de, ate },
    ano: mt.ano,
    detalhe: mt.detalhe === null ? null : detalheDoMeuTime(mt.detalhe),
    sugestoes: { rival: rivais.direto?.clube ?? null, acima: vizinho?.clube ?? null, rotuloAcima: hoje.acima ? 'logo acima' : 'logo abaixo' },
    pesoLigado: cfg.pesoHistorico.ligado,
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
  if (primeira) estado.aba = 'meu-time';
  renderizar();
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
// `estado.visao` não muda: ao voltar ao Ranking o filtro do usuário continua.
function visaoDaAba() {
  if (estado.aba === 'meu-time') return { competicao: 'todas', modo: 'tudo', periodo: 0 };
  if (estado.aba === 'linha') return { ...estado.visao, modo: 'tudo', periodo: 0 };
  return estado.visao;
}

// Exemplo do "Como funciona" (fórmula do autor, não muda com a do leitor): uma vez por carga.
let exemploPronto = false;
function preencherExemplo() {
  if (exemploPronto) return;
  exemploPronto = true;
  const exemplo = exemploComoFunciona(calcularRanking(estado.base, configPadrao(estado.base), { competicao: 'todas', modo: 'tudo', periodo: 0 }));
  if (exemplo) $('exemplo-conta').textContent = exemplo;
}

function renderizar() {
  const foco = lembrarFoco();
  // Fórmula, competição ou aba mudaram: a corrida para (e é refeita com os dados novos, se mudaram) e as dicas fecham.
  pararCorrida($('linha'));
  estado.quadroFixo = false;
  const { base, cfg } = estado;
  if (estado.aba === 'meu-time' && !estado.meuTime) estado.aba = 'ranking';
  const naLinha = estado.aba === 'linha';
  const noMeuTime = estado.aba === 'meu-time';
  const visao = visaoDaAba();
  const linhas = calcularRanking(base, cfg, visao);
  const linhasPadrao = calcularRanking(base, configPadrao(base), visao);

  $('atualizado').textContent = `Dados atualizados até a temporada ${base.ultimoAno}`;
  $('atualizado').hidden = false;
  $('subtitulo').innerHTML = `Ranking de ${base.primeiroAno} a ${base.ultimoAno} · Em uso: `
    + `<span id="nome-cfg">${escaparHtml(estado.nomeCfg)}</span>`;
  preencherExemplo();
  renderCartoes($('cartoes'), linhas, linhasPadrao, base, visao);
  renderAbas($('abas'), estado, (aba) => {
    estado.aba = aba;
    renderizar();
  });
  renderFiltros($('filtros'), estado, (novaVisao) => {
    estado.visao = novaVisao;
    renderizar();
  });
  $('filtros').hidden = noMeuTime;
  $('painel-ranking').hidden = naLinha || noMeuTime;
  $('linha').hidden = !naLinha;
  $('meu-time').hidden = !noMeuTime;
  renderControleTime();
  if (naLinha) {
    renderLinha();
  } else if (noMeuTime) {
    renderMeuTimeAtual();
  } else {
    renderTabela($('ranking'), linhas, linhasPadrao, estado, (clube) => {
      estado.abertoClube = estado.abertoClube === clube ? null : clube;
      renderizar();
    });
  }
  renderFormula($('formula-corpo'), estado, aoEditar);
  renderFaixa();
  const montarLink = () => `${location.origin}${location.pathname}#f=${codificarConfig(estado.cfg, estado.base)}`;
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
          linhas: calcularRanking(estado.base, estado.cfg, visao),
          linhasPadrao: calcularRanking(estado.base, padrao, visao),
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
  $('cartoes').hidden = true;
  $('abas').replaceChildren();
  $('filtros').replaceChildren();
  $('legenda').hidden = true;
  $('formula').hidden = true;
  $('ranking').innerHTML = `<p class="erro-base" role="alert">${MSG_BASE_COM_ERRO} <a href="mailto:${EMAIL}">${EMAIL}</a>.</p>`;
}

// O link (#f=...) prevalece sobre o que estava salvo neste navegador.
function carregarInicial() {
  // Time salvo que não existe mais na base (ou armazenamento bloqueado): sem time, sem erro.
  const time = nomeAtualDoClube(ler(CHAVE_TIME));
  if (typeof time === 'string' && estado.base.clubes.has(time)) estado.meuTime = time;
  const link = /^#f=(.*)$/.exec(location.hash);
  if (link) {
    const { cfg, ok } = decodificarConfig(link[1], estado.base);
    estado.cfg = cfg;
    if (ok) {
      estado.nomeCfg = NOME_COMPARTILHADA;
      estado.deAmigo = true;
    } else {
      mostrarAviso(MSG_LINK_INCOMPLETO, true);
    }
    return;
  }
  const atual = ler(CHAVE_ATUAL);
  if (!atual || typeof atual.nome !== 'string' || !atual.cfg || typeof atual.cfg !== 'object') return;
  estado.cfg = mesclarConfig(atual.cfg, estado.base);
  // Nome antigo da fórmula padrão (antes de 2026-12), ainda gravado em navegadores de quem já visitou.
  estado.nomeCfg = atual.nome === 'Padrão do autor' ? PADRAO : atual.nome;
  const nomeBase = atual.nome.endsWith(SUFIXO_ALTERADA) ? atual.nome.slice(0, -SUFIXO_ALTERADA.length) : atual.nome;
  estado.salvaAtual = nomeBase in salvas() ? nomeBase : null;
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
      if (estado.base && estado.aba === 'meu-time') aoMudarEvolucao({});
    });
  });
}

async function iniciar() {
  ligarAtalhoFormula();
  ligarRedimensionar();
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
    renderizar();
  } catch {
    mostrarBaseComErro();
  }
}

iniciar();
