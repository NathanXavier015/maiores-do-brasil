// Estado da página, carga inicial da base e ligação entre cartões, filtros e tabela.
import { carregarBase } from './dados.js';
import { configPadrao } from './config.js';
import { calcularRanking } from './calculo.js';
import { escaparHtml } from './escudos.js';
import { renderCartoes } from './ui/cartoes.js';
import { renderFiltros } from './ui/filtros.js';
import { renderTabela } from './ui/tabela.js';

const MSG_BASE_COM_ERRO = 'A base de dados tem problemas e o ranking não pôde ser calculado. Avise o responsável pelo site.';

const estado = {
  base: null,
  cfg: null,
  nomeCfg: 'Padrão do autor',
  visao: { competicao: 'todas', modo: 'tudo', periodo: 0 },
  abertoClube: null,
};

const $ = (id) => document.getElementById(id);

function renderizar() {
  const { base, cfg, visao } = estado;
  const linhas = calcularRanking(base, cfg, visao);
  const linhasPadrao = calcularRanking(base, configPadrao(base), visao);

  $('subtitulo').innerHTML = `Ranking histórico de ${base.primeiroAno} a ${base.ultimoAno} · com a <b>sua</b> fórmula · `
    + `<span id="nome-cfg">${escaparHtml(estado.nomeCfg)}</span>`;
  renderCartoes($('cartoes'), linhas, linhasPadrao, base);
  renderFiltros($('filtros'), estado, (novaVisao) => {
    estado.visao = novaVisao;
    renderizar();
  });
  renderTabela($('ranking'), linhas, linhasPadrao, estado, (clube) => {
    estado.abertoClube = estado.abertoClube === clube ? null : clube;
    renderizar();
  });
}

function mostrarBaseComErro() {
  $('cartoes').hidden = true;
  $('filtros').replaceChildren();
  $('legenda').hidden = true;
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
