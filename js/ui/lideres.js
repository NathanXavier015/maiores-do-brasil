// "Líderes por época": faixa horizontal do período dividida nos trechos em que o 1º colocado foi o mesmo clube
// (cor do clube, escudo e sigla quando cabem), com o período embaixo e 2–3 fatos do período em texto simples.
import { htmlEscudo, escaparHtml } from '../escudos.js';
import { estiloCores } from './cores.js';
import { segmentosLideres, fatosDoPeriodo } from '../linhaResumo.js';

const LARGURA = { nome: 150, sigla: 58, escudo: 24, periodo: 74, ano: 36 };

const lista = (nomes) => (nomes.length < 2 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`);
const quando = (s) => (s.de === s.ate ? `em ${s.de}` : `de ${s.de} a ${s.ate}`);

export function textoSegmento(s) {
  return s.clubes.length === 1 ? `${s.clubes[0]} liderou ${quando(s)}` : `Empate em 1º (${lista(s.clubes)}) ${quando(s)}`;
}

function htmlSegmento(s, base, px) {
  const dica = escaparHtml(textoSegmento(s));
  const empate = s.clubes.length > 1;
  const clube = empate ? null : base.clubes.get(s.clubes[0]);
  let miolo = '';
  if (empate) miolo = px >= LARGURA.sigla ? '<span class="ld-sigla">Empate</span>' : '';
  else if (px >= LARGURA.sigla) {
    miolo = `${htmlEscudo(clube, 16)}<span class="ld-sigla">${escaparHtml(px >= LARGURA.nome ? clube.nome : clube.sigla)}</span>`;
  }
  else if (px >= LARGURA.escudo) miolo = htmlEscudo(clube, 16);
  const periodo = px >= LARGURA.periodo && s.de !== s.ate ? `${s.de}–${s.ate}` : px >= LARGURA.ano ? String(s.de) : '';
  const estilo = `flex-grow:${s.anos};${clube ? estiloCores(clube) : ''}`;
  return `<li class="ld-seg${empate ? ' ld-empate' : ''}" style="${escaparHtml(estilo)}" data-dica="${dica}">`
    + `<span class="ld-barra" aria-hidden="true">${miolo}</span>`
    + `<span class="ld-periodo" aria-hidden="true">${periodo}</span><span class="vh">${dica}</span></li>`;
}

// largura: px disponíveis para a faixa (para decidir o que cabe em cada trecho).
export function htmlLideres({ linha, base, largura }) {
  const segs = segmentosLideres(linha);
  const total = linha.anos.length;
  const util = Math.max(0, largura - 2 * (segs.length - 1));
  const fatos = fatosDoPeriodo(linha).map((f) => `<li class="ld-fato">${escaparHtml(f)}</li>`).join('');
  return `<h3 class="ld-titulo">Líderes por época</h3>`
    + `<ol class="ld-faixa" aria-label="Quem esteve em 1º de ${linha.anos[0]} a ${linha.anos.at(-1)}">`
    + segs.map((s) => htmlSegmento(s, base, (util * s.anos) / total)).join('') + '</ol>'
    + (fatos ? `<ul class="ld-fatos">${fatos}</ul>` : '');
}
