// Estado da página, carga inicial da base e ligação entre cartões, filtros, tabela e painel da fórmula.
import { carregarBase } from './dados.js';
import { configPadrao, mesclarConfig, codificarConfig, decodificarConfig } from './config.js';
import { ler, gravar, CHAVE_ATUAL, CHAVE_SALVAS } from './armazenamento.js';
import { calcularRanking } from './calculo.js';
import { escaparHtml } from './escudos.js';
import { renderCartoes } from './ui/cartoes.js';
import { renderFiltros } from './ui/filtros.js';
import { renderTabela } from './ui/tabela.js';
import { renderFormula } from './ui/formula.js';
import { renderAcoes, copiarLink } from './ui/acoes.js';
import { abrirCompartilhar } from './ui/compartilhar.js';

const MSG_BASE_COM_ERRO = 'A base de dados tem problemas e o ranking não pôde ser calculado. Avise o responsável pelo site.';

const PADRAO = 'Padrão do autor';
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

function renderizar() {
  const foco = lembrarFoco();
  const { base, cfg, visao } = estado;
  const linhas = calcularRanking(base, cfg, visao);
  const linhasPadrao = calcularRanking(base, configPadrao(base), visao);

  $('atualizado').textContent = `Dados atualizados até a temporada ${base.ultimoAno}`;
  $('atualizado').hidden = false;
  $('subtitulo').innerHTML = `Ranking histórico de ${base.primeiroAno} a ${base.ultimoAno} · com a <b>sua</b> fórmula · `
    + `<span id="nome-cfg">${escaparHtml(estado.nomeCfg)}</span>`;
  renderCartoes($('cartoes'), linhas, linhasPadrao, base, visao);
  renderFiltros($('filtros'), estado, (novaVisao) => {
    estado.visao = novaVisao;
    renderizar();
  });
  renderTabela($('ranking'), linhas, linhasPadrao, estado, (clube) => {
    estado.abertoClube = estado.abertoClube === clube ? null : clube;
    renderizar();
  });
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
        return {
          linhas: calcularRanking(estado.base, estado.cfg, estado.visao),
          linhasPadrao: calcularRanking(estado.base, padrao, estado.visao),
          base: estado.base,
          cfg: estado.cfg,
          padrao,
          visao: estado.visao,
          nomeCfg: estado.nomeCfg,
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
  $('filtros').replaceChildren();
  $('legenda').hidden = true;
  $('formula').hidden = true;
  $('ranking').innerHTML = `<p class="erro-base" role="alert">${MSG_BASE_COM_ERRO}</p>`;
}

// O link (#f=...) prevalece sobre o que estava salvo neste navegador.
function carregarInicial() {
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
  estado.nomeCfg = atual.nome;
  const nomeBase = atual.nome.endsWith(SUFIXO_ALTERADA) ? atual.nome.slice(0, -SUFIXO_ALTERADA.length) : atual.nome;
  estado.salvaAtual = nomeBase in salvas() ? nomeBase : null;
}

// "Ajustar fórmula" (celular) rola até o painel sem trocar o #f= da URL.
function ligarAtalhoFormula() {
  document.querySelector('[data-acao="ajustar-formula"]')?.addEventListener('click', (e) => {
    e.preventDefault();
    $('formula').scrollIntoView({ block: 'start' });
  });
}

async function iniciar() {
  ligarAtalhoFormula();
  try {
    const { base, erros } = await carregarBase();
    if (!base || erros.length > 0) {
      mostrarBaseComErro();
      return;
    }
    estado.base = base;
    estado.cfg = configPadrao(base);
    carregarInicial();
    renderizar();
  } catch {
    mostrarBaseComErro();
  }
}

iniciar();
