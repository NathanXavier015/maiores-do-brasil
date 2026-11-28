// Página de conferência (só para o autor): erros e avisos da base, linhas por arquivo e ranking padrão.
import { carregarBase, ARQUIVOS } from '../dados.js';
import { configPadrao } from '../config.js';
import { calcularRanking } from '../calculo.js';
import { htmlEscudo, escaparHtml } from '../escudos.js';
import { formatarPontos } from './tabela.js';

const $ = (id) => document.getElementById(id);

const lista = (itens) => `<ul>${itens.map((t) => `<li>${escaparHtml(t)}</li>`).join('')}</ul>`;

function renderErros(erros) {
  $('erros').innerHTML = erros.length
    ? `<div class="conf-erros">${lista(erros)}</div>`
    : '<p class="conf-ok">Nenhum erro encontrado</p>';
}

function renderAvisos(avisos) {
  $('avisos').innerHTML = avisos.length ? lista(avisos) : '<p class="sub">Nenhum aviso.</p>';
}

function renderLinhas(base) {
  const n = (chave) => (chave === 'clubes' ? base.clubes.size : base[chave].length);
  const itens = Object.entries(ARQUIVOS).map(([chave, arquivo]) => `<tr><td class="l">${escaparHtml(arquivo)}</td><td>${n(chave)}</td></tr>`);
  $('linhas').innerHTML = `<table><thead><tr><th class="l">Arquivo</th><th>Linhas</th></tr></thead><tbody>${itens.join('')}</tbody></table>`;
}

function renderRanking(base) {
  const linhas = calcularRanking(base, configPadrao(base), { competicao: 'todas', modo: 'tudo', periodo: 0 });
  const corpo = linhas.map((l) => `<tr><td class="pos">${l.posicao}</td>`
    + `<td class="l club"><div class="clube">${htmlEscudo(base.clubes.get(l.clube))}<span class="nome">${escaparHtml(l.clube)}</span></div></td>`
    + `<td class="tot">${formatarPontos(l.total)}</td></tr>`).join('');
  $('ranking').innerHTML = `<table><thead><tr><th>#</th><th class="l">Clube</th><th>Total</th></tr></thead><tbody>${corpo}</tbody></table>`;
}

const { base, erros, avisos } = await carregarBase();
renderErros(erros);
renderAvisos(avisos);
if (base) {
  $('ultimo-ano').textContent = `Última temporada na base: ${base.ultimoAno}`;
  renderLinhas(base);
  renderRanking(base);
} else {
  $('ultimo-ano').textContent = 'A base não pôde ser lida.';
  $('linhas').innerHTML = '<p class="sub">Indisponível: algum arquivo não foi carregado.</p>';
  $('ranking').innerHTML = '<p class="sub">Ranking não calculado.</p>';
}
