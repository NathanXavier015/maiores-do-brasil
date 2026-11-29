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
