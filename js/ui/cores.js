// Cores dos clubes nos gráficos da linha do tempo: variáveis CSS (--c1, --c2-claro, --c2-escuro) e cor de texto legível.

// Superfície dos gráficos (--surface em css/estilo.css), para escolher um contorno visível em cada tema.
const SUPERFICIE = { claro: '#FFFFFF', escuro: '#151B17' };
const CONTRASTE_MIN = 1.6;
const TEXTO_ESCURO = '#111612';
const TEXTO_CLARO = '#FFFFFF';

const ehHex = (c) => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c);

function luminancia(hex) {
  let h = hex.slice(1);
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(h.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const contraste = (a, b) => {
  const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

// Contorno num tema: a cor2 do clube, a não ser que cor1 e cor2 sumam no fundo (aí, a cor do texto).
function contornoNo(superficie, cor1, cor2) {
  if (!ehHex(cor2)) return 'var(--fg)';
  const visivel = (c) => ehHex(c) && contraste(c, superficie) >= CONTRASTE_MIN;
  return visivel(cor1) || visivel(cor2) ? cor2 : 'var(--fg)';
}

// Texto (sigla) sobre um fundo da cor do clube: escuro ou branco, o que contrastar mais.
export function corDoTexto(fundo) {
  if (!ehHex(fundo)) return TEXTO_CLARO;
  return contraste(fundo, TEXTO_ESCURO) >= contraste(fundo, TEXTO_CLARO) ? TEXTO_ESCURO : TEXTO_CLARO;
}

// Variáveis CSS com as cores do clube, usadas nas linhas, pontos, barras, faixas e amostras da legenda.
export function estiloCores(clube) {
  const c1 = ehHex(clube.cor1) ? clube.cor1 : 'var(--fg)';
  return `--c1:${c1};--c2-claro:${contornoNo(SUPERFICIE.claro, clube.cor1, clube.cor2)};`
    + `--c2-escuro:${contornoNo(SUPERFICIE.escuro, clube.cor1, clube.cor2)};--tx:${corDoTexto(clube.cor1)}`;
}

// Cor do clube que aparece sobre a superfície de cada tema (linhas finas da "Evolução da pontuação", contraste ≥ 3:1):
// a cor1; se ela tem cor (não é quase preta/branca), a cor1 clareada no escuro ou escurecida no claro; senão a cor2;
// por fim a cor do texto. Variáveis --cv-claro e --cv-escuro; o tema escolhe a sua em --cv.
const CONTRASTE_LINHA = 3;
const hex6 = (hex) => (hex.length === 4 ? `#${[...hex.slice(1)].map((c) => c + c).join('')}` : hex).toUpperCase();
const canais = (hex) => [1, 3, 5].map((i) => parseInt(hex6(hex).slice(i, i + 2), 16));
function misturar(hex, alvo, t) {
  const [a, b] = [canais(hex), canais(alvo)];
  return `#${a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}
const temCor = (hex) => {
  const c = canais(hex);
  return Math.max(...c) - Math.min(...c) > 60;
};
function visivelNo(superficie, cor1, cor2) {
  const visivel = (c) => ehHex(c) && contraste(c, superficie) >= CONTRASTE_LINHA;
  if (visivel(cor1)) return hex6(cor1);
  if (ehHex(cor1) && temCor(cor1)) {
    const alvo = superficie === SUPERFICIE.escuro ? '#FFFFFF' : '#000000';
    for (const t of [0.2, 0.35, 0.5, 0.65]) {
      const c = misturar(cor1, alvo, t);
      if (visivel(c)) return c;
    }
  }
  return visivel(cor2) ? hex6(cor2) : 'var(--fg)';
}
export function estiloCorVisivel(clube) {
  return `--cv-claro:${visivelNo(SUPERFICIE.claro, clube.cor1, clube.cor2)};--cv-escuro:${visivelNo(SUPERFICIE.escuro, clube.cor1, clube.cor2)}`;
}
