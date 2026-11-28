// Estado da página, carga inicial da base e ligação entre cartões, filtros, tabela e painel da fórmula.
import { carregarBase } from './dados.js';
import { configPadrao } from './config.js';
import { calcularRanking } from './calculo.js';
import { escaparHtml } from './escudos.js';
import { renderCartoes } from './ui/cartoes.js';
import { renderFiltros } from './ui/filtros.js';
import { renderTabela } from './ui/tabela.js';
import { renderFormula } from './ui/formula.js';

const MSG_BASE_COM_ERRO = 'A base de dados tem problemas e o ranking não pôde ser calculado. Avise o responsável pelo site.';

const estado = {
  base: null,
  cfg: null,
  nomeCfg: 'Padrão do autor',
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

function renderizar() {
  const foco = lembrarFoco();
  const { base, cfg, visao } = estado;
  const linhas = calcularRanking(base, cfg, visao);
  const linhasPadrao = calcularRanking(base, configPadrao(base), visao);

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
  renderFormula($('formula-corpo'), estado, (cfg) => {
    estado.cfg = cfg;
    renderizar();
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

async function iniciar() {
  try {
    const { base, erros } = await carregarBase();
    if (!base || erros.length > 0) {
      mostrarBaseComErro();
      return;
    }
    estado.base = base;
    estado.cfg = configPadrao(base);
    renderizar();
  } catch {
    mostrarBaseComErro();
  }
}

iniciar();
