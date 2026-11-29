// Tabela de posições (mapa de calor): um clube por linha, um ano por coluna, a posição em cada célula,
// colorida por faixa (1º ouro, 2º prata, 3º bronze, 4º–6º verde forte e cada vez mais claro até as últimas).
// Linhas na ordem do último ano do período; o nome do clube (fixo à esquerda) liga/desliga o destaque.
import { htmlEscudo, escaparHtml } from '../escudos.js';
import { formatarPontos } from './tabela.js';
import { estiloCores } from './cores.js';

const COMPACTA_ACIMA_DE = 25; // anos: acima disso, colunas estreitas e rótulo só a cada 5 anos

export function faixaDaPosicao(p) {
  if (p === 1) return 'ouro';
  if (p === 2) return 'prata';
  if (p === 3) return 'bronze';
  if (p <= 6) return 'f1';
  if (p <= 8) return 'f2';
  if (p <= 10) return 'f3';
  return 'f0';
}

export const textoDica = (clube, l, ano) => `${clube} — ${l.posicao}º em ${ano} (${formatarPontos(l.total)} pts)`;

export function htmlTabelaPosicoes({ linha, destaques, base, anoMarcado }) {
  const { anos, porAno } = linha;
  const compacta = anos.length > COMPACTA_ACIMA_DE;
  const ehDestaque = new Set(destaques);
  const posicoes = porAno.map((r) => new Map(r.map((l) => [l.clube, l])));
  const marca = (ano) => (ano === anoMarcado ? ' tp-marcado' : '');

  const cabeca = anos.map((ano) => {
    // O ano marcado ganha rótulo sempre (em destaque, por cima dos vizinhos).
    const rotulado = !compacta || ano % 5 === 0 || ano === anoMarcado;
    return `<th scope="col" class="tp-ano${marca(ano)}" data-ano="${ano}">`
      + (rotulado ? `<span class="tp-rot"><span>${ano}</span></span>` : `<span class="vh">${ano}</span>`) + '</th>';
  }).join('');

  const corpo = porAno.at(-1).map((final) => {
    const clube = base.clubes.get(final.clube);
    const nome = escaparHtml(final.clube);
    const destaque = ehDestaque.has(final.clube);
    const celulas = anos.map((ano, i) => {
      const l = posicoes[i].get(final.clube);
      return `<td class="tp-c tp-${faixaDaPosicao(l.posicao)}${marca(ano)}" data-ano="${ano}" `
        + `data-dica="${escaparHtml(textoDica(final.clube, l, ano))}">${l.posicao}`
        + `<span class="vh">º, ${formatarPontos(l.total)} pts</span></td>`;
    }).join('');
    return `<tr data-clube="${nome}"${destaque ? ' class="tp-destaque"' : ''} style="${escaparHtml(estiloCores(clube))}">`
      + `<th scope="row" class="tp-lado"><button type="button" class="tp-clube" data-tp-clube="${nome}" aria-pressed="${destaque}">`
      + `${htmlEscudo(clube, 18)}<span class="tp-nome">${nome}</span><span class="tp-sigla">${escaparHtml(clube.sigla)}</span>`
      + `</button></th>${celulas}</tr>`;
  }).join('');

  return `<table class="tp${compacta ? ' tp-compacta' : ''}">`
    + `<caption class="vh">Posição de cada clube no ranking ao fim de cada ano, de ${anos[0]} a ${anos.at(-1)}</caption>`
    + `<thead><tr><th scope="col" class="tp-lado tp-canto">Clube</th>${cabeca}</tr></thead><tbody>${corpo}</tbody></table>`;
}
