// HTML do escudo de cada clube e do selo de cada competição (imagem local quando existe, desenho provisório senão).

// Competições com logo em img/competicoes/: chave da competição -> nome do arquivo (.svg ou .png).
export const LOGOS_DISPONIVEIS = { br: 'br.png', lib: 'lib.svg', cb: 'cb.png', sul: 'sul.png', mun: 'mun.png' };

export const SELOS = {
  br: { sigla: 'BR', nome: 'Brasileirão', cor: '#1F7A3E' },
  lib: { sigla: 'LIB', nome: 'Libertadores', cor: '#B08A1E' },
  cb: { sigla: 'CB', nome: 'Copa do Brasil', cor: '#1D4E9E' },
  sul: { sigla: 'SUL', nome: 'Sul-Americana', cor: '#2A7FA8' },
  mun: { sigla: 'MUN', nome: 'Mundial', cor: '#7A1E2C' },
  est: { sigla: 'EST', nome: 'Estaduais', cor: '#5E6670' },
  tor: { sigla: 'TOR', nome: 'Torcida', cor: '#8A4FB0' },
};

const ENTIDADES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escaparHtml = (texto) => String(texto).replace(/[&<>"']/g, (c) => ENTIDADES[c]);

export function htmlEscudo(clube, tamanho = 30) {
  const altura = Math.round(tamanho * 1.15);
  if (clube.escudo) {
    return `<img class="escudo" src="img/escudos/${escaparHtml(clube.escudo)}" alt="" width="${tamanho}" height="${altura}">`;
  }
  const c1 = escaparHtml(clube.cor1);
  const c2 = escaparHtml(clube.cor2);
  // Sigla escura quando o fundo do escudo é branco.
  const texto = clube.cor1.toUpperCase() === '#FFFFFF' ? c2 : '#FFFFFF';
  return `<svg class="escudo" width="${tamanho}" height="${altura}" viewBox="0 0 40 46" aria-hidden="true">`
    + `<path d="M20 2 L37 7 V22 C37 33 29 40 20 44 C11 40 3 33 3 22 V7 Z" fill="${c1}" stroke="${c2}" stroke-width="2.5"/>`
    + `<path d="M3 30 C8 31 32 31 37 30 C35 35 29 40 20 44 C11 40 5 35 3 30Z" fill="${c2}" opacity=".9"/>`
    + `<text x="20" y="24" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="800" font-size="13" fill="${texto}">${escaparHtml(clube.sigla)}</text></svg>`;
}

export function htmlSelo(comp) {
  const s = SELOS[comp];
  const arquivo = Object.hasOwn(LOGOS_DISPONIVEIS, comp) ? LOGOS_DISPONIVEIS[comp] : '';
  if (arquivo) {
    return `<img class="selo-logo" src="img/competicoes/${escaparHtml(arquivo)}" alt="${s.sigla}" title="${s.nome}" height="18">`;
  }
  return `<span class="chip" style="background:${s.cor}" title="${s.nome}">${s.sigla}</span>`;
}
