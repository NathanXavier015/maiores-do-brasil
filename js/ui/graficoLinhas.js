// Gráfico de linhas das posições (bump chart) em SVG: 1º no topo, segmentos retos entre anos.
// Destacados (poucos) nas cores do clube, por cima, com escudo e nome nas duas pontas; os demais, finos e apagados.
import { htmlEscudo, escaparHtml, srcEscudo } from '../escudos.js';
import { formatarPontos } from './tabela.js';
import { estiloCores } from './cores.js';

export const ALTURA_LINHA = 42;
const TOPO = 34;
const BASE = 34;
const EIXO = 30; // coluna dos números de posição, de cada lado
const ESCUDO = 18;
const PONTOS_ATE = 25; // anos: até aqui, um ponto por ano nos destacados
const NUMEROS_ATE = 15; // anos: até aqui, a posição dentro do ponto
const PASSO_MIN = { poucos: 26, muitos: 7 };

const r1 = (n) => Math.round(n * 10) / 10;

// Espaço para os rótulos de cada lado: nome inteiro, ou só a sigla quando a caixa é estreita.
const larguraRotulo = (compacto) => (compacto ? 64 : 112);

// Largura do SVG para a caixa: ocupa a caixa e, se faltar espaço entre os anos, fica mais largo (rola dentro dela).
export function larguraDoGrafico(larguraCaixa, total) {
  const compacto = larguraCaixa < 600;
  const passo = total <= PONTOS_ATE ? PASSO_MIN.poucos : PASSO_MIN.muitos;
  const minima = 2 * (larguraRotulo(compacto) + EIXO) + Math.max(0, total - 1) * passo;
  return { largura: Math.max(Math.floor(larguraCaixa), minima), compacto };
}

// Posições x dos anos e y das colocações. Com um ano só, ele fica no meio.
export function geometria(largura, total, compacto = false, clubes = 13) {
  const x0 = larguraRotulo(compacto) + EIXO;
  const x1 = largura - larguraRotulo(compacto) - EIXO;
  const passo = total > 1 ? (x1 - x0) / (total - 1) : 0;
  const x = (i) => (total > 1 ? x0 + i * passo : (x0 + x1) / 2);
  const indice = (px) => (total > 1 ? Math.min(total - 1, Math.max(0, Math.round((px - x0) / passo))) : 0);
  const y = (p) => TOPO + (p - 1) * ALTURA_LINHA;
  return { x0, x1, passo, x, indice, y, altura: TOPO + (clubes - 1) * ALTURA_LINHA + BASE, compacto };
}

// Afasta rótulos que se sobrepõem (posições empatadas), mantendo cada grupo centrado no lugar original.
// Recebe os y desejados (em qualquer ordem) e devolve os y ajustados na mesma ordem.
export function afastarRotulos(ys, folga) {
  const ordem = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y || a.i - b.i);
  let grupos = ordem.map((o) => ({ itens: [o], centro: o.y }));
  const topo = (g) => g.centro - ((g.itens.length - 1) * folga) / 2;
  let mudou = true;
  while (mudou) {
    mudou = false;
    for (let k = 1; k < grupos.length; k++) {
      const [a, b] = [grupos[k - 1], grupos[k]];
      if (topo(b) - (topo(a) + (a.itens.length - 1) * folga) < folga) {
        const itens = [...a.itens, ...b.itens];
        grupos.splice(k - 1, 2, { itens, centro: itens.reduce((s, o) => s + o.y, 0) / itens.length });
        mudou = true;
        break;
      }
    }
  }
  const saida = [];
  for (const g of grupos) g.itens.forEach((o, j) => { saida[o.i] = r1(topo(g) + j * folga); });
  return saida;
}

// Rótulos de ano: o menor intervalo (1, 2, 5, 10, 20) que deixa ~38 px entre eles, mais o primeiro e o último se couberem.
function anosRotulados(anos, passo) {
  const intervalo = [1, 2, 5, 10, 20].find((n) => passo * n >= 38) ?? 20;
  const folga = passo > 0 ? 34 / passo : Infinity;
  // Intervalos curtos contam a partir do primeiro ano (2003, 2005, …); os longos caem em anos redondos (1970, 1975, …).
  const noRitmo = (a) => (intervalo <= 2 ? (a - anos[0]) % intervalo === 0 : a % intervalo === 0);
  const marcados = anos.map((a, i) => [a, i]).filter(([a]) => noRitmo(a));
  const extremos = [[anos[0], 0], [anos.at(-1), anos.length - 1]]
    .filter(([a, i], k) => !noRitmo(a) && (k === 0 || anos.length > 1) && marcados.every(([, j]) => Math.abs(j - i) >= folga));
  return { grade: marcados, rotulos: [...marcados, ...extremos] };
}

function escudo(clube, x, y) {
  const altura = Math.round(ESCUDO * 1.15);
  const [ex, ey] = [r1(x), r1(y - altura / 2)];
  if (clube.escudo) {
    return `<image href="${escaparHtml(srcEscudo(clube.escudo, ESCUDO))}" x="${ex}" y="${ey}" `
      + `width="${ESCUDO}" height="${altura}" preserveAspectRatio="xMidYMid meet"/>`;
  }
  return `<g transform="translate(${ex} ${ey})">${htmlEscudo(clube, ESCUDO)}</g>`;
}

// Rótulo de uma ponta: escudo junto do eixo e nome (ou sigla) para fora. lado: 'ini' (esquerda) ou 'fim' (direita).
function rotuloDestaque(clube, lado, borda, y, compacto) {
  const texto = escaparHtml(compacto ? clube.sigla : clube.nome);
  const ex = lado === 'ini' ? borda - ESCUDO : borda;
  const tx = lado === 'ini' ? ex - 5 : ex + ESCUDO + 5;
  return `<g class="gl-rot gl-${lado} destaque">${escudo(clube, ex, y)}`
    + `<text x="${r1(tx)}" y="${r1(y + 4.5)}" text-anchor="${lado === 'ini' ? 'end' : 'start'}">${texto}</text></g>`;
}

export function svgGraficoLinhas({ linha, destaques, base, anoMarcado, largura, compacto = false }) {
  const { anos, porAno } = linha;
  const final = porAno.at(-1);
  const n = final.length;
  const g = geometria(largura, anos.length, compacto, n);
  const x = (i) => r1(g.x(i));
  const posicoes = porAno.map((ranking) => new Map(ranking.map((l) => [l.clube, l])));
  const pontosDe = (clube) => posicoes.map((m, i) => [x(i), g.y(m.get(clube).posicao)]);
  const caminho = (pts) => pts.map(([px, py], i) => `${i ? ' L' : 'M'}${px},${py}`).join('');
  const ehDestaque = new Set(destaques);
  const comPontos = anos.length <= PONTOS_ATE;
  const comNumeros = anos.length <= NUMEROS_ATE;
  const [bordaIni, bordaFim] = [g.x0 - EIXO - 4, g.x1 + EIXO + 4];

  let s = '';
  for (let p = 1; p <= n; p++) {
    const y = g.y(p);
    s += `<line class="gl-grade" x1="${g.x0}" x2="${r1(g.x1)}" y1="${y}" y2="${y}"/>`
      + `<text class="gl-eixo" x="${g.x0 - 9}" y="${y + 4}" text-anchor="end">${p}º</text>`
      + `<text class="gl-eixo" x="${r1(g.x1 + 9)}" y="${y + 4}">${p}º</text>`;
  }
  const { grade, rotulos } = anosRotulados(anos, g.passo);
  const yBase = g.altura - BASE;
  for (const [, i] of grade) s += `<line class="gl-grade-v" x1="${x(i)}" x2="${x(i)}" y1="${TOPO - 10}" y2="${yBase + 8}"/>`;
  for (const [a, i] of rotulos) s += `<text class="gl-ano" x="${x(i)}" y="${g.altura - 10}" text-anchor="middle">${a}</text>`;

  const iMarcado = anos.indexOf(anoMarcado);
  if (iMarcado >= 0) s += `<line class="gl-marca" x1="${x(iMarcado)}" x2="${x(iMarcado)}" y1="${TOPO - 14}" y2="${yBase + 8}"/>`;

  // Apagados primeiro; destacados por cima, com o melhor colocado no fim (desenhado por último).
  const apagados = final.filter((l) => !ehDestaque.has(l.clube));
  const realcados = final.filter((l) => ehDestaque.has(l.clube)).reverse();
  for (const l of apagados) s += `<path class="gl-linha" d="${caminho(pontosDe(l.clube))}" data-clube="${escaparHtml(l.clube)}"/>`;
  for (const l of realcados) {
    const clube = base.clubes.get(l.clube);
    const pts = pontosDe(l.clube);
    const d = caminho(pts);
    s += `<g style="${escaparHtml(estiloCores(clube))}"><path class="gl-halo" d="${d}"/><path class="gl-contorno" d="${d}"/>`
      + `<path class="gl-linha destaque" d="${d}" data-clube="${escaparHtml(l.clube)}"/>`;
    if (comPontos) {
      pts.forEach(([px, py], i) => {
        s += `<circle class="gl-ponto" cx="${px}" cy="${py}" r="${comNumeros ? 9.5 : 4.5}" data-clube="${escaparHtml(l.clube)}" data-ano="${anos[i]}"/>`;
        if (comNumeros) s += `<text class="gl-num" x="${px}" y="${py + 3.5}" text-anchor="middle">${posicoes[i].get(l.clube).posicao}</text>`;
      });
    }
    s += '</g>';
  }

  // Rótulos: destacados com escudo e nome nas duas pontas; os demais, nome discreto só no fim.
  const ini = realcados.map((l) => g.y(posicoes[0].get(l.clube).posicao));
  afastarRotulos(ini, 22).forEach((y, k) => { s += rotuloDestaque(base.clubes.get(realcados[k].clube), 'ini', bordaIni, y, compacto); });
  const fimTodos = [...apagados, ...realcados];
  afastarRotulos(fimTodos.map((l) => g.y(l.posicao)), 20).forEach((y, k) => {
    const l = fimTodos[k];
    const clube = base.clubes.get(l.clube);
    s += ehDestaque.has(l.clube)
      ? rotuloDestaque(clube, 'fim', bordaFim, y, compacto)
      : `<g class="gl-rot gl-fim"><text x="${r1(bordaFim)}" y="${r1(y + 4)}">${escaparHtml(compacto ? clube.sigla : clube.nome)}</text></g>`;
  });

  if (iMarcado >= 0) {
    const xm = x(iMarcado);
    const ancora = iMarcado === 0 && anos.length > 1 ? 'start' : iMarcado === anos.length - 1 && anos.length > 1 ? 'end' : 'middle';
    s += `<text class="gl-marca-ano" x="${xm}" y="${TOPO - 18}" text-anchor="${ancora}">${anoMarcado}</text>`;
    for (const l of realcados) {
      const y = g.y(posicoes[iMarcado].get(l.clube).posicao);
      s += `<circle class="gl-alvo" cx="${xm}" cy="${y}" r="${comNumeros ? 12 : 6.5}" style="${escaparHtml(estiloCores(base.clubes.get(l.clube)))}"/>`;
    }
  }

  const resumo = final.filter((l) => ehDestaque.has(l.clube))
    .map((l) => `${l.clube} ${l.posicao}º (${formatarPontos(l.total)} pts)`).join(', ');
  const rotulo = `Posição de cada clube no ranking de ${anos[0]} a ${anos.at(-1)}`
    + (resumo ? `. Em ${anos.at(-1)}: ${resumo}` : '');
  return `<svg class="gl-grafico" width="${largura}" height="${g.altura}" viewBox="0 0 ${largura} ${g.altura}" `
    + `role="img" aria-label="${escaparHtml(rotulo)}">${s}</svg>`;
}
