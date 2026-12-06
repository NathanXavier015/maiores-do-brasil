// Configuração ajustável das fórmulas: padrão, mescla segura e codificação para o link (#f=...).
import { numeroDeBlocos } from './periodos.js';

export const VERSAO_CONFIG = 1;

const ALCANCES = {
  'pesoHistorico.alcance': ['titulos_quedas', 'tudo'],
  'pesoHistorico.modo': ['geral', 'competicao'],
  'sequencia.alcance': ['titulos_quedas', 'titulos'],
};
// Competições com pesos próprios no peso da época por competição (os estaduais entram só nesse modo).
export const COMPETICOES_DO_PESO = ['br', 'lib', 'cb', 'sul', 'mun', 'est'];
// Multiplicadores de sequência com tamanho fixo de 4: títulos (bi, tri, tetra, penta ou mais) e temporadas seguidas
// fora da Série A (2ª, 3ª, 4ª, 5ª ou mais).
const TAMANHO_FIXO = new Set(['sequencia.titulos', 'sequencia.quedas']);
// Listas com 3 números são de antes do penta e da 5ª temporada (fórmula guardada no navegador ou link antigo). O padrão
// antigo [2, 3, 4] vira o padrão novo; outros valores repetem o último ("tetra ou mais", "4ª ou mais") no novo passo.
const TAMANHO_LEGADO = { 'sequencia.titulos': 3, 'sequencia.quedas': 3 };
const PADRAO_LEGADO = { 'sequencia.titulos': '[2,3,4]', 'sequencia.quedas': '[2,3,4]' };
const PESO_PADRAO = [3, 3, 2, 2, 1, 1, 1];

const nBlocos = (base) => numeroDeBlocos(base.primeiroAno, base.ultimoAno);
const ehObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const ehNumero = (x) => typeof x === 'number' && Number.isFinite(x);

function ajustarPesos(pesos, base) {
  const n = nBlocos(base);
  return Array.from({ length: n }, (_, i) => (i < pesos.length ? pesos[i] : 1));
}

export function configPadrao(base) {
  return {
    versao: VERSAO_CONFIG,
    pontos: {
      br: { campeao: 12, vice: 6, terceiro: 4, quarto: 4, queda_b: -12, queda_c: -24 },
      lib: { campeao: 15, vice: 10, semifinal: 5 },
      cb: { campeao: 6, vice: 3, semifinal: 2 },
      sul: { campeao: 6, vice: 3, semifinal: 2 },
      mun: { campeao: 20 },
    },
    competicoes: { br: true, lib: true, cb: true, sul: true, mun: true },
    // modo "geral": os mesmos pesos para todas as competições (estaduais sem peso); "competicao": pesosPorComp,
    // inclusive os estaduais (padrão 1 em todos os períodos, para a troca de modo não mudar nada sozinha).
    pesoHistorico: {
      ligado: true,
      alcance: 'titulos_quedas',
      pesos: ajustarPesos(PESO_PADRAO, base),
      modo: 'geral',
      pesosPorComp: Object.fromEntries(COMPETICOES_DO_PESO.map((k) => [k, ajustarPesos(k === 'est' ? [] : PESO_PADRAO, base)])),
    },
    sequencia: { ligado: true, alcance: 'titulos_quedas', titulos: [2, 3, 4, 5], quedas: [2, 3, 4, 5] },
    estaduais: { ligado: true, pontosPorTitulo: 1 },
    torcida: { ligado: true },
  };
}

// Copia de `padrao` (sempre independente), aproveitando de `entrada` só o que tem o tipo certo.
function mesclar(padrao, entrada, caminho, base) {
  if (caminho === 'pesoHistorico.pesos' || caminho.startsWith('pesoHistorico.pesosPorComp.')) {
    if (!Array.isArray(entrada)) return padrao.slice();
    const ok = entrada.filter(ehNumero);
    return ok.length === entrada.length && ok.length ? ajustarPesos(ok, base) : padrao.slice();
  }
  if (Array.isArray(padrao)) {
    if (Array.isArray(entrada) && entrada.length === TAMANHO_LEGADO[caminho] && entrada.every(ehNumero)) {
      return JSON.stringify(entrada) === PADRAO_LEGADO[caminho] ? padrao.slice() : [...entrada, entrada.at(-1)];
    }
    const tamanhoOk = !TAMANHO_FIXO.has(caminho) || (Array.isArray(entrada) && entrada.length === padrao.length);
    return tamanhoOk && Array.isArray(entrada) && entrada.length && entrada.every(ehNumero) ? entrada.slice() : padrao.slice();
  }
  if (ehObjeto(padrao)) {
    const e = ehObjeto(entrada) ? entrada : {};
    const saida = {};
    for (const k of Object.keys(padrao)) {
      saida[k] = k === 'versao' ? padrao[k] : mesclar(padrao[k], e[k], caminho ? `${caminho}.${k}` : k, base);
    }
    return saida;
  }
  if (typeof padrao === 'number') return ehNumero(entrada) ? entrada : padrao;
  if (typeof padrao === 'boolean') return typeof entrada === 'boolean' ? entrada : padrao;
  if (typeof padrao === 'string') {
    const validos = ALCANCES[caminho];
    return typeof entrada === 'string' && (!validos || validos.includes(entrada)) ? entrada : padrao;
  }
  return padrao;
}

// Nomes antigos de clubes (configs salvas, links compartilhados e time do coração de antes da troca).
const NOMES_LEGADOS = { Galo: 'Atlético-MG' };
export const nomeAtualDoClube = (nome) => (typeof nome === 'string' && Object.hasOwn(NOMES_LEGADOS, nome) ? NOMES_LEGADOS[nome] : nome);

export function mesclarConfig(parcial, base) {
  return mesclar(configPadrao(base), parcial, '', base);
}

// Só os campos que diferem do padrão (objetos recursivamente; arrays inteiros).
function diferenca(atual, padrao) {
  if (ehObjeto(padrao)) {
    const d = {};
    for (const k of Object.keys(padrao)) {
      if (k === 'versao') continue;
      const dk = diferenca(atual[k], padrao[k]);
      if (dk !== undefined) d[k] = dk;
    }
    return Object.keys(d).length ? d : undefined;
  }
  return JSON.stringify(atual) === JSON.stringify(padrao) ? undefined : atual;
}

function paraBase64Url(texto) {
  const bytes = new TextEncoder().encode(texto);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function deBase64Url(b64) {
  const bin = atob(b64.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function codificarConfig(cfg, base) {
  const d = diferenca(mesclarConfig(cfg, base), configPadrao(base)) ?? {};
  return paraBase64Url(JSON.stringify({ v: VERSAO_CONFIG, d }));
}

export function decodificarConfig(texto, base) {
  try {
    const t = String(texto).trim();
    if (!/^[A-Za-z0-9_-]*$/.test(t)) throw new Error('caracteres inválidos');
    const obj = JSON.parse(deBase64Url(t));
    if (!ehObjeto(obj) || obj.v !== VERSAO_CONFIG || !ehObjeto(obj.d)) throw new Error('formato');
    return { cfg: mesclarConfig(obj.d, base), ok: true };
  } catch {
    return { cfg: configPadrao(base), ok: false };
  }
}
