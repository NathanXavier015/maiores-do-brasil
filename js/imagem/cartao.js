// Imagem de compartilhar (Canvas 2D): marca, pódio, lista, "Minha fórmula" e endereço do site.
// Formatos: story 1080×1920 e post 1080×1350, os dois com todos os clubes (pódio + lista em duas colunas).
import { LOGOS_DISPONIVEIS } from '../escudos.js';
import { diferencasFormula, resumoChaves, enderecoDoSite, contextoDaVisao, numero, linhasDoResumo } from './resumo.js';

export const FORMATOS = { story: { w: 1080, h: 1920, lista: 13 }, post: { w: 1080, h: 1350, lista: 13 } };
export const MAX_DIFERENCAS = 3;

export const COR = {
  topo: '#0E7A46', meio: '#0A6B3C', fundo: '#04351F',
  texto: '#F4F8F3', suave: 'rgba(244,248,243,.74)', fraco: 'rgba(244,248,243,.5)',
  linha: 'rgba(255,255,255,.08)', painel: 'rgba(2,30,17,.42)',
  verde: '#8FE8B2', ouro: '#E9C254', prata: '#CBD5DA', bronze: '#DD9866',
  sobe: '#8FE8B2', desce: '#FF9C91',
};
const MEDALHA = [COR.ouro, COR.prata, COR.bronze];
export const COND = '"Barlow Condensed", "Arial Narrow", sans-serif';
export const CORPO = '"Barlow", system-ui, sans-serif';
export const ENDERECO_PADRAO = 'nathanxavier015.github.io/maiores-do-brasil';
const ASSINATURA = 'por @nathanxavier015';
// Legenda: quem recebe a imagem sem conhecer o site entende do que se trata.
export const legendaDaImagem = (visao, base) => (visao.competicao === 'todas' && visao.modo === 'tudo' && base.primeiroAno
  ? `Meu ranking histórico, de ${base.primeiroAno} a ${base.ultimoAno}` : 'Meu ranking');
// Contorno do escudo provisório (mesmo desenho de htmlEscudo), em viewBox 40×46.
const ESCUDO = 'M20 2 L37 7 V22 C37 33 29 40 20 44 C11 40 3 33 3 22 V7 Z';
const FAIXA_ESCUDO = 'M3 30 C8 31 32 31 37 30 C35 35 29 40 20 44 C11 40 5 35 3 30Z';

export const fonte = (peso, tam, familia = COND) => `${peso} ${tam}px ${familia}`;

export async function carregarFontes() {
  if (typeof document === 'undefined' || !document.fonts?.load) return;
  await Promise.allSettled([
    document.fonts.load(fonte(800, 100)), document.fonts.load(fonte(700, 100)),
    document.fonts.load(fonte(400, 40, CORPO)), document.fonts.load(fonte(600, 40, CORPO)), document.fonts.load(fonte(700, 40, CORPO)),
  ]);
}

// Imagem local carregada uma vez; null se falhar (aí o desenho usa o escudo provisório).
const cacheImagens = new Map();
export function carregarImagem(src) {
  if (!cacheImagens.has(src)) {
    cacheImagens.set(src, new Promise((ok) => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = () => ok(null);
      img.src = src;
    }).then(async (img) => {
      if (!img) return null;
      try { await img.decode(); } catch { return null; }
      return img;
    }));
  }
  return cacheImagens.get(src);
}

// Texto que cabe em `largura`: diminui a fonte até `min`; se ainda não couber, corta com reticências.
export function encaixar(ctx, texto, largura, peso, max, min, familia = COND) {
  let tam = max;
  ctx.font = fonte(peso, tam, familia);
  while (tam > min && ctx.measureText(texto).width > largura) {
    tam -= 1;
    ctx.font = fonte(peso, tam, familia);
  }
  let t = texto;
  if (ctx.measureText(t).width > largura) {
    while (t.length > 1 && ctx.measureText(`${t}…`).width > largura) t = t.slice(0, -1);
    t = `${t.trimEnd()}…`;
  }
  return { texto: t, tam };
}

export function escrever(ctx, texto, x, y, { largura = Infinity, peso = 700, max = 40, min = 28, familia = COND, cor = COR.texto, alinhar = 'left' } = {}) {
  const e = encaixar(ctx, texto, largura, peso, max, min, familia);
  ctx.fillStyle = cor;
  ctx.textAlign = alinhar;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(e.texto, x, y);
  return e;
}

// Número alinhado à direita com algarismos de largura fixa (o canvas não liga "tnum" da fonte),
// para as colunas de totais ficarem alinhadas. Diminui a fonte se não couber em `largura`.
function numeroTabular(ctx, texto, xDir, y, max, largura, cor) {
  let tam = max;
  let celula = 0;
  const medir = () => {
    ctx.font = fonte(800, tam);
    celula = Math.max(...'0123456789'.split('').map((d) => ctx.measureText(d).width));
    return [...texto].reduce((soma, c) => soma + (c >= '0' && c <= '9' ? celula : ctx.measureText(c).width), 0);
  };
  while (tam > 30 && medir() > largura) tam -= 1;
  medir();
  ctx.fillStyle = cor;
  ctx.textAlign = 'center';
  let x = xDir;
  for (const c of [...texto].reverse()) {
    const w = c >= '0' && c <= '9' ? celula : ctx.measureText(c).width;
    ctx.fillText(c, x - w / 2, y);
    x -= w;
  }
}

export function retangulo(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h);
}

// opcoes.centro: false desenha só as faixas e a moldura (sem o círculo e a linha do meio-campo).
export function fundo(ctx, w, h, centroY, { centro = true } = {}) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, COR.topo);
  g.addColorStop(0.45, COR.meio);
  g.addColorStop(1, COR.fundo);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Faixas de grama cortada.
  ctx.fillStyle = 'rgba(255,255,255,.022)';
  for (let y = 0; y < h; y += 240) ctx.fillRect(0, y, w, 120);
  // Brilho dourado atrás do pódio.
  const brilho = ctx.createRadialGradient(w / 2, centroY, 0, w / 2, centroY, w * 0.62);
  brilho.addColorStop(0, 'rgba(233,194,84,.20)');
  brilho.addColorStop(1, 'rgba(233,194,84,0)');
  ctx.fillStyle = brilho;
  ctx.fillRect(0, 0, w, h);
  // Marcações do campo.
  ctx.save();
  ctx.strokeStyle = COR.linha;
  ctx.lineWidth = 4;
  ctx.strokeRect(34, 34, w - 68, h - 68);
  if (!centro) {
    ctx.restore();
    return;
  }
  ctx.beginPath();
  ctx.moveTo(34, centroY);
  ctx.lineTo(w - 34, centroY);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w / 2, centroY, 250, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w / 2, centroY, 10, 0, Math.PI * 2);
  ctx.fillStyle = COR.linha;
  ctx.fill();
  ctx.restore();
}

function escudoProvisorio(ctx, clube, x, y, w, h) {
  const s = Math.min(w / 40, h / 46);
  ctx.save();
  ctx.translate(x + (w - 40 * s) / 2, y + (h - 46 * s) / 2);
  ctx.scale(s, s);
  const contorno = new Path2D(ESCUDO);
  ctx.fillStyle = clube.cor1;
  ctx.fill(contorno);
  ctx.strokeStyle = clube.cor2;
  ctx.lineWidth = 2.5;
  ctx.stroke(contorno);
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = clube.cor2;
  ctx.fill(new Path2D(FAIXA_ESCUDO));
  ctx.globalAlpha = 1;
  ctx.fillStyle = clube.cor1.toUpperCase() === '#FFFFFF' ? clube.cor2 : '#FFFFFF';
  ctx.font = fonte(800, 13);
  ctx.textAlign = 'center';
  ctx.fillText(clube.sigla, 20, 24);
  ctx.restore();
}

// Escudo encaixado (sem distorcer) na caixa; imagem que falhou vira o escudo provisório.
export function escudo(ctx, clube, img, x, y, w, h) {
  if (img) {
    try {
      const iw = img.naturalWidth || 40;
      const ih = img.naturalHeight || 46;
      const s = Math.min(w / iw, h / ih);
      ctx.drawImage(img, x + (w - iw * s) / 2, y + (h - ih * s) / 2, iw * s, ih * s);
      return;
    } catch { /* cai no provisório */ }
  }
  escudoProvisorio(ctx, clube, x, y, w, h);
}

// Disco claro com o escudo dentro e aro na cor da medalha.
function medalhao(ctx, clube, img, cx, cy, r, aro) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.35)';
  ctx.shadowBlur = r * 0.35;
  ctx.shadowOffsetY = r * 0.08;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#FBFCFA';
  ctx.fill();
  ctx.restore();
  if (aro) {
    ctx.beginPath();
    ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(5, r * 0.07);
    ctx.strokeStyle = aro;
    ctx.stroke();
  }
  const lado = r * 1.22;
  escudo(ctx, clube, img, cx - lado / 2, cy - lado / 2, lado, lado);
}

function triangulo(ctx, x, yBase, tam, paraCima) {
  ctx.beginPath();
  if (paraCima) {
    ctx.moveTo(x, yBase);
    ctx.lineTo(x + tam, yBase);
    ctx.lineTo(x + tam / 2, yBase - tam * 0.86);
  } else {
    ctx.moveTo(x, yBase - tam * 0.86);
    ctx.lineTo(x + tam, yBase - tam * 0.86);
    ctx.lineTo(x + tam / 2, yBase);
  }
  ctx.closePath();
  ctx.fill();
}

// Variação de posição em relação à fórmula padrão, alinhada à direita em `xDir`.
function variacao(ctx, d, xDir, y, tam) {
  ctx.font = fonte(700, tam);
  ctx.textAlign = 'right';
  if (d === 0) {
    ctx.fillStyle = COR.fraco;
    ctx.fillText('=', xDir, y);
    return;
  }
  const texto = String(Math.abs(d));
  const larg = ctx.measureText(texto).width;
  ctx.fillStyle = d > 0 ? COR.sobe : COR.desce;
  ctx.fillText(texto, xDir, y);
  const t = tam * 0.5;
  triangulo(ctx, xDir - larg - t - 6, y - tam * 0.12, t, d > 0);
}

// Trecho em branco seguido de "BRASIL" em dourado, centralizados juntos na linha de base `base` (fonte já escolhida).
export function marcaEmCores(ctx, branco, cx, base) {
  const x = cx - (ctx.measureText(branco).width + ctx.measureText('BRASIL').width) / 2;
  ctx.textAlign = 'left';
  ctx.fillStyle = COR.texto;
  ctx.fillText(branco, x, base);
  ctx.fillStyle = COR.ouro;
  ctx.fillText('BRASIL', x + ctx.measureText(branco).width, base);
}

// Marca "OS MAIORES DO BRASIL", com só "BRASIL" em dourado (como no título do site).
function marca(ctx, w, y, layout) {
  ctx.textBaseline = 'alphabetic';
  if (layout.marcaEmDuasLinhas) {
    escrever(ctx, 'OS MAIORES', w / 2, y + layout.marca * 0.8, { peso: 800, max: layout.marca, min: 60, largura: w - 160, alinhar: 'center' });
    marcaEmCores(ctx, 'DO ', w / 2, y + layout.marca * 1.62);
    return y + layout.marca * 1.7;
  }
  let tam = layout.marca;
  const largura = () => {
    ctx.font = fonte(800, tam);
    return ctx.measureText('OS MAIORES DO BRASIL').width;
  };
  while (tam > 60 && largura() > w - 150) tam -= 2;
  largura();
  marcaEmCores(ctx, 'OS MAIORES DO ', w / 2, y + tam * 0.8);
  return y + tam * 0.9;
}

// Pódio: medalhão em cima de cada degrau; nome, total e "PONTOS" dentro do degrau. Ocupa [topo, fim], encolhendo se faltar altura.
function podio(ctx, dados, top3, topo, fim, layout) {
  const { w } = layout;
  const altura1 = 2 * layout.raio1 + 16 + layout.degraus[0];
  const s = Math.min(1, (fim - topo) / altura1);
  let sobra = Math.max(0, fim - topo - altura1);
  // Com espaço sobrando: medalhões maiores (até +25%), degraus mais altos e o resto como respiro.
  const aumento = Math.min(0.25, (sobra * 0.4) / (2 * layout.raio1));
  sobra -= 2 * layout.raio1 * aumento;
  const crescer = Math.min(sobra * 0.4, 60);
  const base = fim - (sobra - crescer) / 2;
  const colunas = [
    { i: 1, cx: w / 2 - layout.podioDx, degrau: layout.degraus[1], r: layout.raio2 },
    { i: 0, cx: w / 2, degrau: layout.degraus[0], r: layout.raio1 },
    { i: 2, cx: w / 2 + layout.podioDx, degrau: layout.degraus[2], r: layout.raio2 },
  ];
  const larg = layout.colunaPodio;
  for (const col of colunas) {
    const linha = top3[col.i];
    if (!linha) continue;
    const clube = dados.base.clubes.get(linha.clube);
    const cor = MEDALHA[col.i];
    const primeiro = col.i === 0;
    const degrau = col.degrau * s + crescer;
    const r = col.r * s * (1 + aumento);
    const topoDegrau = base - degrau;

    // Degrau do pódio, com filete na cor da medalha.
    const g = ctx.createLinearGradient(0, topoDegrau, 0, base);
    g.addColorStop(0, 'rgba(255,255,255,.17)');
    g.addColorStop(1, 'rgba(255,255,255,.02)');
    ctx.fillStyle = g;
    retangulo(ctx, col.cx - larg / 2, topoDegrau, larg, degrau, [18, 18, 0, 0]);
    ctx.fill();
    ctx.fillStyle = cor;
    retangulo(ctx, col.cx - larg / 2, topoDegrau, larg, 9, [18, 18, 0, 0]);
    ctx.fill();

    // Nome, total e "PONTOS" dentro do degrau.
    const tamNome = Math.max(28, (primeiro ? layout.nome1 : layout.nome2) * s);
    const tamTotal = Math.max(40, (primeiro ? layout.total1 : layout.total2) * s);
    const yNome = topoDegrau + 30 + tamNome * 0.74;
    escrever(ctx, linha.clube.toUpperCase(), col.cx, yNome, { peso: 700, max: tamNome, min: 28, largura: larg - 24, alinhar: 'center' });
    const yTotal = yNome + 10 + tamTotal * 0.8;
    escrever(ctx, numero(linha.total), col.cx, yTotal, { peso: 800, max: tamTotal, min: 40, largura: larg - 24, alinhar: 'center', cor: linha.total < 0 ? COR.desce : COR.texto });
    ctx.save();
    if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
    escrever(ctx, 'PONTOS', col.cx, yTotal + 34, { peso: 700, max: 28, min: 28, cor, alinhar: 'center' });
    ctx.restore();

    // Medalhão em cima do degrau, com o selo da posição no pé.
    const cy = topoDegrau - 16 - r;
    medalhao(ctx, clube, dados.imagens.get(linha.clube), col.cx, cy, r, cor);
    const rs = primeiro ? 32 : 27;
    const ys = cy + r - 2;
    ctx.beginPath();
    ctx.arc(col.cx + r * 0.72, ys - r * 0.3, rs, 0, Math.PI * 2);
    ctx.fillStyle = cor;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#FBFCFA';
    ctx.stroke();
    ctx.fillStyle = '#06321D';
    ctx.font = fonte(800, primeiro ? 38 : 32);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${linha.posicao}º`, col.cx + r * 0.72 + 2, ys - r * 0.3 + 2);
    ctx.textBaseline = 'alphabetic';

    // Quantas posições subiu ou caiu em relação à fórmula padrão.
    const d = dados.variacao(linha);
    if (d !== 0) {
      ctx.font = fonte(700, 30);
      const texto = String(Math.abs(d));
      const largura = ctx.measureText(texto).width + 22 + 28;
      const xp = col.cx - r * 0.72 - largura / 2;
      const yp = ys - r * 0.3;
      ctx.fillStyle = '#06321D';
      retangulo(ctx, xp, yp - 22, largura, 44, 22);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = d > 0 ? COR.sobe : COR.desce;
      ctx.stroke();
      variacao(ctx, d, xp + largura - 14, yp + 11, 30);
    }
  }
}

// Lista do 4º em diante, em duas colunas (4º a 8º à esquerda, 9º a 13º à direita), para caber o ranking inteiro.
const linhasPorColuna = (n) => Math.ceil(n / 2);
const alturaLista = (n, layout) => (n ? linhasPorColuna(n) * (layout.linha + layout.vaoLinha) - layout.vaoLinha : 0);

function lista(ctx, dados, linhas, y, layout) {
  const { w, m } = layout;
  const h = layout.linha;
  const vaoColuna = 16;
  const larg = (w - 2 * m - vaoColuna) / 2;
  const porColuna = linhasPorColuna(linhas.length);
  linhas.forEach((l, i) => {
    const coluna = Math.floor(i / porColuna);
    const fileira = i % porColuna;
    const x0 = m + coluna * (larg + vaoColuna);
    const top = y + fileira * (h + layout.vaoLinha);
    ctx.fillStyle = fileira % 2 ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.10)';
    retangulo(ctx, x0, top, larg, h, 16);
    ctx.fill();
    const meio = top + h / 2;
    const base = meio + layout.nomeLista * 0.36;
    escrever(ctx, `${l.posicao}º`, x0 + 34, base, { peso: 700, max: layout.nomeLista, min: 26, cor: COR.suave, alinhar: 'center', largura: 52 });
    const clube = dados.base.clubes.get(l.clube);
    const r = h * 0.4;
    const cx = x0 + 68 + r;
    ctx.beginPath();
    ctx.arc(cx, meio, r, 0, Math.PI * 2);
    ctx.fillStyle = '#FBFCFA';
    ctx.fill();
    escudo(ctx, clube, dados.imagens.get(l.clube), cx - r * 0.68, meio - r * 0.68, r * 1.36, r * 1.36);

    const xTotal = x0 + larg - 18;
    const larguraTotal = 92;
    numeroTabular(ctx, numero(l.total), xTotal, meio + layout.totalLista * 0.36, layout.totalLista, larguraTotal, l.total < 0 ? COR.desce : COR.texto);
    const xVar = xTotal - larguraTotal - 12;
    if (dados.mostrarVariacao) variacao(ctx, dados.variacao(l), xVar, meio + 10, 30);
    const xNome = cx + r + 14;
    const fimNome = dados.mostrarVariacao ? xVar - 62 : xTotal - larguraTotal - 12;
    escrever(ctx, l.clube, xNome, base, { peso: 700, max: layout.nomeLista, min: 26, largura: fimNome - xNome });
  });
}

function iconeChave(ctx, x, cy, r, ligado) {
  ctx.beginPath();
  ctx.arc(x + r, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  if (ligado) {
    ctx.fillStyle = COR.verde;
    ctx.fill();
    ctx.strokeStyle = '#06321D';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + r * 0.5, cy + r * 0.02);
    ctx.lineTo(x + r * 0.88, cy + r * 0.4);
    ctx.lineTo(x + r * 1.52, cy - r * 0.36);
    ctx.stroke();
  } else {
    ctx.strokeStyle = COR.fraco;
    ctx.stroke();
    ctx.beginPath();
    const d = r * 0.42;
    ctx.moveTo(x + r - d, cy - d);
    ctx.lineTo(x + r + d, cy + d);
    ctx.moveTo(x + r + d, cy - d);
    ctx.lineTo(x + r - d, cy + d);
    ctx.stroke();
  }
}

// Altura do bloco "Minha fórmula" (para o layout reservar espaço antes de desenhar).
const alturaFormula = (n, layout) => layout.padFormula * 2 + 106 + n * layout.linhaFormula;

function blocoFormula(ctx, difs, chaves, y, layout) {
  const { w, m } = layout;
  const linhasTexto = difs.length ? difs : ['Fórmula do autor (padrão)'];
  const h = alturaFormula(linhasTexto.length, layout);
  ctx.fillStyle = COR.painel;
  retangulo(ctx, m, y, w - 2 * m, h, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.12)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const x = m + 36;
  const largura = w - 2 * m - 72;
  let yy = y + layout.padFormula + 30;
  ctx.save();
  if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
  escrever(ctx, 'MINHA FÓRMULA', x, yy, { peso: 700, max: 30, min: 28, cor: COR.ouro });
  ctx.restore();
  yy += 12;
  for (const t of linhasTexto) {
    yy += layout.linhaFormula;
    ctx.fillStyle = COR.verde;
    ctx.beginPath();
    ctx.arc(x + 7, yy - 11, 6, 0, Math.PI * 2);
    ctx.fill();
    escrever(ctx, t, x + 28, yy, { peso: 400, familia: CORPO, max: 32, min: 28, largura: largura - 28 });
  }

  // Chaves: peso da época, bônus por sequência, estaduais, torcida.
  const itens = [['Peso da época', chaves.peso], ['Bônus por sequência', chaves.sequencia], ['Estaduais', chaves.estaduais], ['Torcida', chaves.torcida]];
  yy += 26 + 30;
  const r = 15;
  let tam = 30;
  const medir = () => {
    ctx.font = fonte(700, tam);
    return itens.reduce((s, [t]) => s + 2 * r + 12 + ctx.measureText(t).width, 0);
  };
  while (tam > 26 && medir() + 3 * 24 > largura) tam -= 1;
  const vao = Math.max(24, (largura - medir()) / 3);
  let xx = x;
  for (const [t, ligado] of itens) {
    iconeChave(ctx, xx, yy - 10, r, ligado);
    xx += 2 * r + 12;
    ctx.font = fonte(700, tam);
    ctx.textAlign = 'left';
    ctx.fillStyle = ligado ? COR.texto : COR.fraco;
    ctx.fillText(t, xx, yy);
    xx += ctx.measureText(t).width + vao;
  }
  return y + h;
}

export function rodape(ctx, endereco, y, layout) {
  const { w } = layout;
  ctx.font = fonte(400, 30, CORPO);
  const a = 'Monte o seu em ';
  const larguraA = ctx.measureText(a).width;
  const e = encaixar(ctx, endereco, w - 2 * layout.m - larguraA, 700, 32, 28, CORPO);
  ctx.font = fonte(700, e.tam, CORPO);
  const larguraE = ctx.measureText(e.texto).width;
  const x = (w - larguraA - larguraE) / 2;
  ctx.textAlign = 'left';
  ctx.font = fonte(400, 30, CORPO);
  ctx.fillStyle = COR.suave;
  ctx.fillText(a, x, y);
  ctx.font = fonte(700, e.tam, CORPO);
  ctx.fillStyle = COR.verde;
  ctx.fillText(e.texto, x + larguraA, y);
  escrever(ctx, ASSINATURA, w / 2, y + layout.vaoRodape, { peso: 600, familia: CORPO, max: 28, min: 28, cor: COR.fraco, alinhar: 'center' });
}

const LAYOUTS = {
  story: {
    m: 64, marca: 132, marcaEmDuasLinhas: true, topo: 100, vaoLegenda: 58, vaoMeta: 60,
    raio1: 100, raio2: 80, podioDx: 330, colunaPodio: 300, degraus: [254, 222, 200],
    total1: 100, total2: 78, nome1: 50, nome2: 42,
    linha: 72, vaoLinha: 8, nomeLista: 36, totalLista: 44, padFormula: 24, linhaFormula: 44, vaoRodape: 44,
  },
  post: {
    m: 56, marca: 90, marcaEmDuasLinhas: false, topo: 60, vaoLegenda: 46, vaoMeta: 50,
    raio1: 70, raio2: 58, podioDx: 322, colunaPodio: 290, degraus: [190, 168, 156],
    total1: 74, total2: 60, nome1: 40, nome2: 34,
    linha: 54, vaoLinha: 5, nomeLista: 32, totalLista: 38, padFormula: 16, linhaFormula: 38, vaoRodape: 40,
  },
};

// Nome mostrado na imagem: "(não salva)" não interessa a quem recebe.
export const nomeNaImagem = (nome) => String(nome || '').replace(/ \(não salva\)$/, '');
// "Fórmula: Minha fórmula 2", mas só "Fórmula do autor (padrão)" (sem repetir "Fórmula").
export const rotuloFormula = (nome) => (/^fórmula\b/i.test(nome) ? nome : `Fórmula: ${nome}`);

// Pílula com o recorte (se não for o padrão) e o nome da fórmula, centralizada na linha de base `y`.
export function linhaMeta(ctx, texto, logo, y, layout) {
  const { w, m } = layout;
  const larguraLogo = logo ? 52 : 0;
  const e = encaixar(ctx, texto, w - 2 * m - 48 - larguraLogo, 600, 30, 28, CORPO);
  const largura = ctx.measureText(e.texto).width + larguraLogo;
  const x = (w - largura) / 2;
  ctx.fillStyle = 'rgba(0,0,0,.22)';
  retangulo(ctx, x - 24, y - 34, largura + 48, 50, 25);
  ctx.fill();
  if (logo) {
    ctx.fillStyle = '#FBFCFA';
    retangulo(ctx, x - 8, y - 30, 42, 42, 8);
    ctx.fill();
    try {
      const iw = logo.naturalWidth || 34;
      const ih = logo.naturalHeight || 34;
      const s = Math.min(34 / iw, 34 / ih);
      ctx.drawImage(logo, x + 13 - (iw * s) / 2, y - 9 - (ih * s) / 2, iw * s, ih * s);
    } catch { /* sem logo */ }
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = COR.ouro;
  ctx.fillText(e.texto, x + larguraLogo, y);
}

export async function gerarImagem({ linhas, linhasPadrao, base, cfg, padrao, visao, nomeCfg, link, comparadoA = null, formato = 'story' }) {
  const chave = Object.hasOwn(FORMATOS, formato) ? formato : 'story';
  const f = FORMATOS[chave];
  const layout = { ...LAYOUTS[chave], w: f.w, h: f.h };
  await carregarFontes();

  const mostrados = linhas.slice(0, f.lista);
  const imagens = new Map();
  await Promise.all(mostrados.map(async (l) => {
    const c = base.clubes.get(l.clube);
    imagens.set(l.clube, c?.escudo ? await carregarImagem(`img/escudos/${encodeURI(c.escudo)}`) : null);
  }));
  const logoComp = Object.hasOwn(LOGOS_DISPONIVEIS, visao.competicao)
    ? await carregarImagem(`img/competicoes/${encodeURI(LOGOS_DISPONIVEIS[visao.competicao])}`) : null;

  const canvas = document.createElement('canvas');
  canvas.width = f.w;
  canvas.height = f.h;
  const ctx = canvas.getContext('2d');
  const posPadrao = new Map(linhasPadrao.map((l) => [l.clube, l.posicao]));
  const variacaoDe = (l) => (posPadrao.get(l.clube) ?? l.posicao) - l.posicao;
  // Com todas as variações zeradas (fórmula padrão), a coluna de "=" só faria barulho.
  const dados = { base, imagens, variacao: variacaoDe, mostrarVariacao: mostrados.some((l) => variacaoDe(l) !== 0) };
  const difs = linhasDoResumo(diferencasFormula(cfg, padrao, base), MAX_DIFERENCAS);

  // Cabeçalho de cima para baixo; rodapé, fórmula e lista de baixo para cima; o pódio fica com o meio.
  const yLegenda = layout.topo + layout.marca * (layout.marcaEmDuasLinhas ? 1.62 : 0.8) + layout.vaoLegenda;
  const yMeta = yLegenda + layout.vaoMeta;
  const fimCabecalho = yMeta + 16;
  const yRodape = f.h - 34 - 34 - layout.vaoRodape; // linha de base do endereço
  const hFormula = alturaFormula(Math.max(1, difs.length), layout);
  const yFormula = yRodape - 30 - 22 - hFormula;
  const resto = mostrados.slice(3);
  const hLista = alturaLista(resto.length, layout);
  const yLista = yFormula - 24 - hLista;
  const fimPodio = yLista - 20;
  const topoPodio = fimCabecalho + 14;

  fundo(ctx, f.w, f.h, (topoPodio + fimPodio) / 2);
  marca(ctx, f.w, layout.topo, layout);
  escrever(ctx, legendaDaImagem(visao, base), f.w / 2, yLegenda, { peso: 600, familia: CORPO, max: 36, min: 28, largura: f.w - 2 * layout.m - 20, alinhar: 'center' });
  const contexto = contextoDaVisao(visao, base, comparadoA);
  linhaMeta(ctx, [contexto, rotuloFormula(nomeNaImagem(nomeCfg))].filter(Boolean).join(' · '), logoComp, yMeta, layout);

  podio(ctx, dados, mostrados.slice(0, 3), topoPodio, fimPodio, layout);
  if (resto.length) lista(ctx, dados, resto, yLista, layout);
  blocoFormula(ctx, difs, resumoChaves(cfg), yFormula, layout);
  rodape(ctx, enderecoDoSite(link) || ENDERECO_PADRAO, yRodape, layout);

  const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/png'));
  return { canvas, blob };
}
