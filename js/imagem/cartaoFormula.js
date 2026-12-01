// Imagem "Minha fórmula" (Canvas 2D), par da imagem do ranking: mesma identidade (verde, dourado, Barlow).
// Conteúdo de dadosDoCartaoFormula (js/imagem/formula.js): a conta em palavras e fichas, um exemplo do ranking,
// os parâmetros (alterados em dourado, com um ponto) e o rodapé. Nenhum texto passa da largura: encolhe e corta.
import { FORMATOS, COR, COND, CORPO, ENDERECO_PADRAO, fonte, carregarFontes, carregarImagem, encaixar, escrever, retangulo, fundo, escudo, rodape, linhaMeta, rotuloFormula } from './cartao.js';
import { enderecoDoSite } from './resumo.js';
import { dadosDoCartaoFormula } from './formula.js';

const MIN = 26; // menor fonte (legível no celular)
const MAX_FILEIRAS = 2; // uma linha de parâmetros com mais itens (torcida com muitos clubes): os que cabem e "+N"

const LAYOUTS = {
  story: { m: 64, pad: 32, marca: 60, titulo: 116, rotulo: 30, texto: 31, ficha: 36, detalhe: 27, exemplo: 50, valor: 34, rotuloParam: 28, vao: 30, extrasEmFichas: true },
  post: { m: 56, pad: 22, marca: 40, titulo: 76, rotulo: 27, texto: 27, ficha: 31, detalhe: 26, exemplo: 40, valor: 28, rotuloParam: 26, vao: 12, extrasEmFichas: false, extrasLadoALado: true },
};
// Colunas da tabela de pontos: o índice do item em cada competição (Brasileirão: 1º..queda C; copas: campeão, vice, semi).
// Colunas curtas para caber no post; os valores negativos de Série B/C são os rebaixamentos.
const COLUNAS = ['Título', 'Vice', '3º/Semi', '4º', 'Série B', 'Série C'];

const tam = (n, s) => Math.max(MIN, Math.round(n * s));

// Quebra `texto` em até `maxLinhas` linhas de `largura`, diminuindo a fonte até `min`; a última linha leva reticências se faltar.
function quebrar(ctx, texto, largura, peso, max, min, familia, maxLinhas) {
  const palavras = String(texto).split(/\s+/).filter(Boolean);
  let t = max;
  let linhas = [];
  for (; t >= min; t--) {
    ctx.font = fonte(peso, t, familia);
    linhas = [];
    let atual = '';
    for (const p of palavras) {
      const tentativa = atual ? `${atual} ${p}` : p;
      if (!atual || ctx.measureText(tentativa).width <= largura) atual = tentativa;
      else { linhas.push(atual); atual = p; }
    }
    if (atual) linhas.push(atual);
    if (linhas.length <= maxLinhas && linhas.every((l) => ctx.measureText(l).width <= largura)) return { linhas, tam: t };
  }
  t = min;
  ctx.font = fonte(peso, t, familia);
  const corte = linhas.slice(0, maxLinhas);
  if (linhas.length > maxLinhas) corte[maxLinhas - 1] = `${corte[maxLinhas - 1]} ${linhas.slice(maxLinhas).join(' ')}`;
  return { linhas: corte.map((l) => encaixar(ctx, l, largura, peso, t, t, familia).texto), tam: t };
}

// Rótulo de seção em dourado, com espaçamento entre letras.
function rotuloSecao(ctx, texto, x, y, s, l, desenhar) {
  const t = tam(l.rotulo, s);
  if (desenhar) {
    ctx.save();
    if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
    escrever(ctx, texto, x, y + t * 0.8, { peso: 700, max: t, min: MIN, cor: COR.ouro });
    ctx.restore();
  }
  return t + 14;
}

function painel(ctx, x, y, w, h) {
  ctx.fillStyle = COR.painel;
  retangulo(ctx, x, y, w, h, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.12)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

// Linha de texto corrido que quebra em até 2 linhas. Devolve a altura.
function paragrafo(ctx, texto, x, y, largura, t, desenhar, { cor = COR.suave, peso = 400, familia = CORPO, alinhar = 'left' } = {}) {
  const q = quebrar(ctx, texto, largura, peso, t, MIN, familia, 2);
  const alt = q.tam * 1.3;
  if (desenhar) {
    ctx.font = fonte(peso, q.tam, familia);
    ctx.fillStyle = cor;
    ctx.textAlign = alinhar;
    const xx = alinhar === 'center' ? x + largura / 2 : x;
    q.linhas.forEach((linha, i) => ctx.fillText(linha, xx, y + q.tam * 0.95 + i * alt));
  }
  return q.linhas.length * alt;
}

// Fileira de fichas ("Pontos da colocação" × "Peso da época" ...) com o operador entre elas. Devolve a altura.
function fichas(ctx, lista, operador, x, y, largura, s, l, desenhar, destaque = false) {
  const n = lista.length;
  const op = 54 * Math.min(1, s + 0.1);
  const larg = n === 1 ? Math.min(largura, 460) : (largura - (n - 1) * op) / n;
  const pad = 16;
  const tTitulo = tam(l.ficha, s);
  const tDetalhe = tam(l.detalhe, s);
  const medidas = lista.map((f) => {
    const q = quebrar(ctx, f.texto, larg - 2 * pad, 700, tTitulo, MIN, COND, 2);
    const d = f.detalhe ? quebrar(ctx, f.detalhe, larg - 2 * pad, 500, tDetalhe, MIN, CORPO, 2) : null;
    return { q, d };
  });
  const altLinha = (q) => q.tam * 1.06;
  const altDetalhe = (d) => (d ? d.linhas.length * d.tam * 1.2 + 2 : 0);
  const alt = Math.max(...medidas.map(({ q, d }) => 2 * pad + q.linhas.length * altLinha(q) + altDetalhe(d) - 4));
  if (!desenhar) return alt;
  const total = n * larg + (n - 1) * op;
  let xx = x + (largura - total) / 2;
  lista.forEach((f, i) => {
    const { q, d } = medidas[i];
    ctx.fillStyle = destaque ? 'rgba(233,194,84,.16)' : 'rgba(255,255,255,.10)';
    retangulo(ctx, xx, y, larg, alt, 18);
    ctx.fill();
    ctx.strokeStyle = destaque ? 'rgba(233,194,84,.55)' : 'rgba(143,232,178,.45)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    const conteudo = q.linhas.length * altLinha(q) + altDetalhe(d);
    let yy = y + (alt - conteudo) / 2;
    ctx.textAlign = 'center';
    ctx.font = fonte(700, q.tam);
    ctx.fillStyle = COR.texto;
    for (const linha of q.linhas) {
      ctx.fillText(linha, xx + larg / 2, yy + q.tam * 0.82);
      yy += altLinha(q);
    }
    if (d) {
      ctx.font = fonte(500, d.tam, CORPO);
      ctx.fillStyle = destaque ? COR.ouro : COR.verde;
      d.linhas.forEach((linha, k) => ctx.fillText(linha, xx + larg / 2, yy + d.tam * 0.95 + k * d.tam * 1.2));
    }
    if (i < n - 1) {
      ctx.font = fonte(800, tam(46, s));
      ctx.fillStyle = COR.ouro;
      ctx.fillText(operador, xx + larg + op / 2, y + alt / 2 + tam(46, s) * 0.32);
    }
    xx += larg + op;
  });
  return alt;
}

// "Como a conta funciona": fatores de cada resultado, o exemplo do ranking e o total com os extras ligados.
function secaoConta(ctx, d, img, clube, x, y, largura, s, l, desenhar) {
  const { pad } = l;
  const xi = x + pad;
  const li = largura - 2 * pad;
  const t = tam(l.texto, s);
  let yy = y + pad;
  yy += rotuloSecao(ctx, 'COMO A CONTA FUNCIONA', xi, yy, s, l, desenhar);
  if (!l.semIntro) yy += paragrafo(ctx, 'Cada resultado (título, vice, semifinal, rebaixamento) vira pontos:', xi, yy, li, t, desenhar) + 8;
  yy += fichas(ctx, d.conta.fatores, '×', xi, yy, li, s, l, desenhar) + 6;
  yy += paragrafo(ctx, '= pontos de cada resultado', xi, yy, li, tam(l.texto + 3, s), desenhar, { cor: COR.verde, peso: 700, familia: COND, alinhar: 'center' }) + 4;
  for (const nota of d.conta.notas) yy += paragrafo(ctx, `• ${nota}`, xi, yy, li, tam(l.texto - 2, s), desenhar, { cor: COR.texto, peso: 600 });
  if (d.exemplo) yy += 8 + exemplo(ctx, d.exemplo, img, clube, xi, yy + 8, li, s, l, desenhar) + 4;
  yy += 10;
  if (!d.conta.extras.length) {
    const motivo = d.conta.extrasForaDoRecorte ? 'estaduais e torcida ficam fora desta visão' : 'estaduais e torcida não contam';
    yy += paragrafo(ctx, `Total do clube = soma de todos os resultados (${motivo}).`, xi, yy, li, t, desenhar);
  } else if (l.extrasEmFichas) {
    yy += paragrafo(ctx, 'O total do clube no ranking soma:', xi, yy, li, t, desenhar) + 8;
    yy += fichas(ctx, [{ texto: 'Todos os resultados', detalhe: 'a conta acima' }, ...d.conta.extras], '+', xi, yy, li, s, l, desenhar, true) + 6;
    yy += paragrafo(ctx, '= total no ranking', xi, yy, li, tam(l.texto + 3, s), desenhar, { cor: COR.ouro, peso: 700, familia: COND, alinhar: 'center' });
  } else {
    const partes = d.conta.extras.map((e) => `${e.texto.toLowerCase()} (${e.detalhe})`).join(' + ');
    yy += paragrafo(ctx, `Total = resultados + ${partes}`, xi, yy, li, t, desenhar, { cor: COR.texto, peso: 600 });
  }
  return yy + pad - 4 - y;
}

// Exemplo tirado do ranking (caixa dourada): escudo do líder, o resultado e a conta.
function exemplo(ctx, ex, img, clube, x, y, largura, s, l, desenhar) {
  const pad = 18;
  const r = tam(30, s);
  const tNome = tam(l.texto, s);
  const xTexto = x + pad + 2 * r + 16;
  const lt = largura - (xTexto - x) - pad;
  // Sem peso nem bônus a conta é um número só: "vale 20 pts".
  const texto = ex.conta.includes('=') ? ex.conta : `vale ${ex.conta}`;
  const q = quebrar(ctx, texto, largura - 2 * pad, 800, tam(l.exemplo, s), MIN, COND, 2);
  const alt = pad + Math.max(2 * r, tNome * 1.25) + 10 + q.linhas.length * q.tam * 1.08 + pad - 6;
  if (!desenhar) return alt;
  ctx.fillStyle = 'rgba(233,194,84,.12)';
  retangulo(ctx, x, y, largura, alt, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(233,194,84,.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const cy = y + pad + Math.max(r, tNome * 0.62);
  ctx.beginPath();
  ctx.arc(x + pad + r, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#FBFCFA';
  ctx.fill();
  if (clube) escudo(ctx, clube, img, x + pad + r * 0.32, cy - r * 0.68, r * 1.36, r * 1.36);
  // "Exemplo: São Paulo, Campeão do Brasileirão 2008" numa linha (encolhe e corta se precisar).
  ctx.font = fonte(700, tNome, CORPO);
  const rotulo = 'Exemplo: ';
  const wr = ctx.measureText(rotulo).width;
  ctx.textAlign = 'left';
  ctx.fillStyle = COR.ouro;
  ctx.fillText(rotulo, xTexto, cy + tNome * 0.34);
  escrever(ctx, `${ex.clube} (${ex.posicao}º), ${ex.resultado}`, xTexto + wr, cy + tNome * 0.34, { peso: 600, familia: CORPO, max: tNome, min: MIN, largura: lt - wr });
  let yy = y + pad + Math.max(2 * r, tNome * 1.25) + 10;
  ctx.font = fonte(800, q.tam);
  ctx.fillStyle = COR.texto;
  ctx.textAlign = 'center';
  for (const linha of q.linhas) {
    ctx.fillText(linha, x + largura / 2, yy + q.tam * 0.8);
    yy += q.tam * 1.08;
  }
  return alt;
}

// Ponto dourado de "alterado".
function ponto(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = COR.ouro;
  ctx.fill();
}

// Valor de um parâmetro: dourado com ponto se alterado; encolhe (e corta) para caber em `largura`.
function valor(ctx, texto, x, base, t, alterado, alinhar = 'center', largura = Infinity) {
  const e = encaixar(ctx, texto, largura - (alterado ? 18 : 0), 700, t, MIN, COND);
  ctx.font = fonte(700, e.tam);
  ctx.textAlign = alinhar;
  ctx.fillStyle = alterado ? COR.ouro : COR.texto;
  ctx.fillText(e.texto, x, base);
  if (alterado) {
    const w = ctx.measureText(e.texto).width;
    const xd = alinhar === 'center' ? x + w / 2 + 9 : x + w + 9;
    ponto(ctx, xd, base - e.tam * 0.62, 5.5);
  }
}

// Nota no lugar dos valores ("não conta", "desligado…"), com o ponto se alterada.
function nota(ctx, texto, x, base, largura, t, alterado, fraca = false) {
  let xx = x;
  if (alterado) { ponto(ctx, xx + 6, base - t * 0.34, 6.5); xx += 22; }
  escrever(ctx, texto, xx, base, { peso: fraca ? 400 : 600, familia: CORPO, max: t, min: MIN, largura: largura - (xx - x), cor: alterado ? COR.ouro : fraca ? COR.fraco : COR.suave });
}

// Tabela de pontos: cabeçalho com as colocações e uma linha por competição.
function tabelaPontos(ctx, linhas, x, y, largura, s, l, desenhar) {
  const colRotulo = Math.round(largura * 0.25);
  const wCol = (largura - colRotulo) / COLUNAS.length;
  const tCab = tam(l.rotuloParam - 2, s);
  const tRot = tam(l.rotuloParam + 2, s);
  const tVal = tam(l.valor, s);
  const altLinha = Math.round(tVal * 1.34);
  const altCab = tCab + 12;
  if (desenhar) {
    COLUNAS.forEach((c, i) => escrever(ctx, c, x + colRotulo + wCol * (i + 0.5), y + tCab * 0.85, { peso: 600, max: tCab + 2, min: MIN, largura: wCol - 4, alinhar: 'center', cor: COR.suave }));
  }
  let yy = y + altCab;
  linhas.forEach((ln, k) => {
    if (desenhar) {
      if (k % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,.05)';
        retangulo(ctx, x - 10, yy, largura + 20, altLinha, 10);
        ctx.fill();
      }
      const base = yy + altLinha / 2 + tVal * 0.34;
      escrever(ctx, ln.rotulo, x, yy + altLinha / 2 + tRot * 0.34, { peso: 700, max: tRot, min: MIN, largura: colRotulo - 12 });
      if (ln.nota) nota(ctx, ln.nota, x + colRotulo + 10, yy + altLinha / 2 + tRot * 0.34, largura - colRotulo - 10, tam(l.rotuloParam, s), ln.alterado);
      ln.itens.forEach((it, i) => valor(ctx, it.valor, x + colRotulo + wCol * (i + 0.5), base, tVal, it.alterado, 'center', wCol - 6));
    }
    yy += altLinha;
  });
  return yy - y;
}

// "2016–2025" → "2016–25" (cabe mais por fileira).
const blocoCurto = (r) => r.replace(/^(\d{4})–\d{2}(\d{2})$/, '$1–$2');

// Linha de parâmetros: rótulo à esquerda e pares "rótulo valor" em fileiras à direita (ou uma nota).
function linhaParametro(ctx, ln, x, y, largura, s, l, desenhar, fracaoRotulo = 0.25, maxFileiras = MAX_FILEIRAS) {
  const colRotulo = Math.round(largura * fracaoRotulo);
  const tRot = tam(l.rotuloParam + 2, s);
  const tLab = tam(l.rotuloParam, s);
  const tVal = tam(l.valor, s);
  const altFileira = Math.round(tVal * 1.34);
  const li = largura - colRotulo;
  const itens = ln.itens.map((i) => ({ ...i, rotulo: blocoCurto(i.rotulo) }));
  const medir = (it) => {
    if (it.resto) {
      ctx.font = fonte(700, tVal);
      return { ...it, wl: 0, wv: 0, w: Math.min(li, ctx.measureText(it.rotulo).width + (it.alterado ? 18 : 0)) };
    }
    ctx.font = fonte(400, tLab, CORPO);
    const wl = ctx.measureText(it.rotulo).width;
    ctx.font = fonte(700, tVal);
    const wv = ctx.measureText(it.valor).width;
    return { ...it, wl, wv, w: Math.min(li, wl + 8 + wv + (it.alterado ? 18 : 0)) };
  };
  const vao = 26;
  const distribuir = (pares) => {
    const fs = [[]];
    let u = 0;
    for (const p of pares) {
      if (u && u + p.w > li) { fs.push([]); u = 0; }
      fs.at(-1).push(p);
      u += p.w + vao;
    }
    return { fs, u };
  };
  let pares = itens.map(medir);
  let { fs: fileiras, u: usado } = distribuir(pares);
  // Itens demais: mostra os que cabem em MAX_FILEIRAS e "+N" no fim.
  for (let n = itens.length - 1; fileiras.length > maxFileiras && n >= 0; n--) {
    // "+N" em dourado com o ponto se algum item escondido foi alterado (a marca nunca some).
    pares = [...itens.slice(0, n).map(medir), medir({ rotulo: `+${itens.length - n}`, resto: true, alterado: itens.slice(n).some((i) => i.alterado) })];
    ({ fs: fileiras, u: usado } = distribuir(pares));
  }
  // A nota vai depois dos pares (na última fileira se couber) ou sozinha; uma nota só informativa (não alterada,
  // ao lado de valores) fica de fora se não couber na última fileira.
  let notaNaFileira = null;
  if (ln.nota) {
    ctx.font = fonte(ln.itens.length ? 400 : 600, tLab, CORPO);
    const wn = ctx.measureText(ln.nota).width + (ln.alterado ? 22 : 0);
    if (!pares.length) notaNaFileira = 0;
    else if (usado + wn <= li) notaNaFileira = fileiras.length - 1;
    else if (ln.alterado || fileiras.length < maxFileiras) { fileiras.push([]); notaNaFileira = fileiras.length - 1; usado = 0; }
  }
  const alt = fileiras.length * altFileira;
  if (!desenhar) return alt;
  escrever(ctx, ln.rotulo, x, y + altFileira / 2 + tRot * 0.34, { peso: 700, max: tRot, min: MIN, largura: colRotulo - 12 });
  fileiras.forEach((f, k) => {
    const base = y + k * altFileira + altFileira / 2 + tVal * 0.34;
    let xx = x + colRotulo;
    for (const p of f) {
      if (p.resto) {
        ctx.font = fonte(700, tVal);
        ctx.textAlign = 'left';
        ctx.fillStyle = p.alterado ? COR.ouro : COR.suave;
        ctx.fillText(p.rotulo, xx, base);
        if (p.alterado) ponto(ctx, xx + ctx.measureText(p.rotulo).width + 9, base - tVal * 0.62, 5.5);
        xx += p.w + vao;
        continue;
      }
      const r = encaixar(ctx, p.rotulo, Math.max(30, p.w - p.wv - 8 - (p.alterado ? 18 : 0)), 400, tLab, MIN, CORPO);
      ctx.font = fonte(400, r.tam, CORPO);
      ctx.textAlign = 'left';
      ctx.fillStyle = COR.suave;
      ctx.fillText(r.texto, xx, base);
      valor(ctx, p.valor, xx + ctx.measureText(r.texto).width + 8, base, tVal, p.alterado, 'left', p.wv + (p.alterado ? 18 : 0) + 1);
      xx += p.w + vao;
    }
    if (notaNaFileira === k) nota(ctx, ln.nota, xx, base, x + largura - xx, tLab, ln.alterado, ln.itens.length > 0 && !ln.alterado);
  });
  return alt;
}

function secaoParametros(ctx, d, x, y, largura, s, l, desenhar) {
  const { pad } = l;
  const xi = x + pad;
  const li = largura - 2 * pad;
  let yy = y + pad;
  if (desenhar) legenda(ctx, d, xi, yy, li, s, l);
  yy += rotuloSecao(ctx, 'PARÂMETROS', xi, yy, s, l, desenhar);
  d.parametros.forEach((g, gi) => {
    if (gi > 0) {
      yy += 8;
      if (desenhar) {
        ctx.fillStyle = 'rgba(255,255,255,.14)';
        ctx.fillRect(xi, yy, li, 2);
      }
      yy += 10;
    }
    if (gi === 0) yy += tabelaPontos(ctx, g.linhas, xi, yy, li, s, l, desenhar);
    else if (gi === 2 && l.extrasLadoALado) {
      // Post: estaduais e torcida lado a lado, cada um com metade da largura.
      const meia = (li - 24) / 2;
      yy += Math.max(...g.linhas.map((ln, k) => linhaParametro(ctx, ln, xi + k * (meia + 24), yy, meia, s, l, desenhar, 0.36, 1)));
    } else for (const ln of g.linhas) yy += linhaParametro(ctx, ln, xi, yy, li, s, l, desenhar);
  });
  return yy + pad - 6 - y;
}

// Legenda à direita do título "PARÂMETROS": o ponto dourado marca o que mudou em relação ao padrão.
function legenda(ctx, d, x, y, largura, s, l) {
  const t = tam(26, s);
  const texto = d.temAlteracao ? 'alterado em relação ao padrão' : 'tudo como na fórmula padrão';
  const e = encaixar(ctx, texto, largura * 0.55, 500, t, MIN, CORPO);
  ctx.font = fonte(500, e.tam, CORPO);
  const w = ctx.measureText(e.texto).width;
  const xd = x + largura;
  ctx.textAlign = 'right';
  ctx.fillStyle = d.temAlteracao ? COR.ouro : COR.suave;
  ctx.fillText(e.texto, xd, y + tam(l.rotulo, s) * 0.8);
  if (d.temAlteracao) ponto(ctx, xd - w - 14, y + tam(l.rotulo, s) * 0.8 - e.tam * 0.34, 7);
}

// Mede tudo numa escala `s`; desenha se `desenhar`. Devolve a altura do miolo (painéis e legenda).
function miolo(ctx, d, img, clube, x, y, largura, s, l, desenhar, vao) {
  let yy = y;
  const hConta = secaoConta(ctx, d, img, clube, x, yy, largura, s, l, false);
  if (desenhar) { painel(ctx, x, yy, largura, hConta); secaoConta(ctx, d, img, clube, x, yy, largura, s, l, true); }
  yy += hConta + vao;
  const hPar = secaoParametros(ctx, d, x, yy, largura, s, l, false);
  if (desenhar) { painel(ctx, x, yy, largura, hPar); secaoParametros(ctx, d, x, yy, largura, s, l, true); }
  yy += hPar;
  return yy - y;
}

// dados: o mesmo retrato da imagem do ranking ({ linhas, base, cfg, padrao, nomeCfg, link, meuTime }).
export async function gerarImagemFormula({ linhas, base, cfg, padrao, nomeCfg, link, meuTime = null, visao = null, formato = 'story' }) {
  const chave = Object.hasOwn(FORMATOS, formato) ? formato : 'story';
  const f = FORMATOS[chave];
  let l = LAYOUTS[chave];
  const layout = { w: f.w, h: f.h, m: l.m, vaoRodape: chave === 'story' ? 44 : 40 };
  await carregarFontes();
  const d = dadosDoCartaoFormula({ linhas, base, cfg, padrao, nomeCfg, meuTime, visao });
  const clube = d.exemplo ? base.clubes.get(d.exemplo.clube) : null;
  const img = clube?.escudo ? await carregarImagem(`img/escudos/${encodeURI(clube.escudo)}`) : null;

  const canvas = document.createElement('canvas');
  canvas.width = f.w;
  canvas.height = f.h;
  const ctx = canvas.getContext('2d');
  fundo(ctx, f.w, f.h, f.h * 0.3, { centro: false });

  // Cabeçalho: marca, título e o nome da fórmula.
  let y = chave === 'story' ? 92 : 62;
  ctx.font = fonte(800, l.marca);
  const wMarca = ctx.measureText('OS MAIORES DO BRASIL').width;
  const xMarca = (f.w - wMarca) / 2;
  ctx.textAlign = 'left';
  ctx.fillStyle = COR.texto;
  ctx.fillText('OS MAIORES ', xMarca, y + l.marca * 0.8);
  ctx.fillStyle = COR.ouro;
  ctx.fillText('DO BRASIL', xMarca + ctx.measureText('OS MAIORES ').width, y + l.marca * 0.8);
  y += l.marca + 4;
  escrever(ctx, d.titulo.toUpperCase(), f.w / 2, y + l.titulo * 0.82, { peso: 800, max: l.titulo, min: 60, largura: f.w - 2 * l.m, alinhar: 'center' });
  y += l.titulo * 0.9 + (chave === 'story' ? 52 : 40);
  linhaMeta(ctx, rotuloFormula(d.nome || 'sem nome'), null, y, { w: f.w, m: l.m });
  y += chave === 'story' ? 44 : 30;

  // Rodapé fixo embaixo; o miolo encolhe (escala) até caber e o que sobrar vira respiro entre os painéis.
  const yRodape = f.h - 34 - 34 - layout.vaoRodape;
  const disponivel = yRodape - 40 - y;
  const largura = f.w - 2 * l.m;
  let s = 1;
  let vao = l.vao;
  let h = miolo(ctx, d, img, clube, l.m, y, largura, s, l, false, vao);
  while (h > disponivel && s > 0.8) {
    s -= 0.03;
    vao = Math.max(12, l.vao * s);
    h = miolo(ctx, d, img, clube, l.m, y, largura, s, l, false, vao);
  }
  // Último recurso: sem a frase de introdução da conta.
  if (h > disponivel) {
    l = { ...l, semIntro: true };
    h = miolo(ctx, d, img, clube, l.m, y, largura, s, l, false, vao);
  }
  const sobra = Math.max(0, disponivel - h);
  const extra = Math.min(sobra / 3, 50);
  vao += extra;
  h = miolo(ctx, d, img, clube, l.m, y, largura, s, l, false, vao);
  const topo = y + Math.max(0, (disponivel - h) / 2);
  miolo(ctx, d, img, clube, l.m, topo, largura, s, l, true, vao);
  rodape(ctx, enderecoDoSite(link) || ENDERECO_PADRAO, yRodape, layout);

  const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/png'));
  return { canvas, blob, escala: s, cabe: h <= disponivel };
}
