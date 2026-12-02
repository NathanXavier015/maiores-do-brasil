// Carrega os CSVs, monta a Base tipada e valida a consistência dos dados.
import { parseCSV, celulaParaClubes } from './csv.js';

export const ARQUIVOS = {
  clubes: 'clubes.csv',
  br: 'brasileirao.csv',
  lib: 'libertadores.csv',
  cb: 'copa_do_brasil.csv',
  sul: 'sul_americana.csv',
  mun: 'mundial.csv',
  est: 'estaduais.csv',
};

const COR1_PADRAO = '#5E6670';
const COR2_PADRAO = '#FFFFFF';

const COLUNAS = {
  // (Uma coluna relevancia_internacional, de antes de 2026-12, é ignorada: a relevância saiu das contas.
  // A coluna estaduais, de antes de 2026-12, só vale sem o estaduais.csv: veja montarBase.)
  clubes: ['nome', 'sigla', 'torcida_milhoes', 'cor_primaria', 'cor_secundaria', 'escudo'],
  br: ['ano', 'campeao', 'vice', 'terceiro', 'quarto', 'rebaixados_serie_b', 'rebaixados_serie_c', 'fora_da_serie_a'],
  lib: ['ano', 'campeao', 'vice', 'semifinalistas'],
  cb: ['ano', 'campeao', 'vice', 'semifinalistas'],
  sul: ['ano', 'campeao', 'vice', 'semifinalistas'],
  mun: ['ano', 'campeao'],
  est: ['ano', 'campeoes'],
};

// Posições (campo da linha) de cada competição, na ordem de verificação.
const POSICOES = {
  br: ['campeao', 'vice', 'terceiro', 'quarto', 'quedaB', 'quedaC', 'fora'],
  lib: ['campeao', 'vice', 'semifinal'],
  cb: ['campeao', 'vice', 'semifinal'],
  sul: ['campeao', 'vice', 'semifinal'],
  mun: ['campeao'],
  est: ['campeao'],
};

const COMPETICOES = ['br', 'lib', 'cb', 'sul', 'mun'];
// Anos que podem ter mais de uma linha, por competição (null: qualquer ano).
// sul_americana.csv: Copa Conmebol e Copa Mercosul em 1998 (em 1999 a Conmebol não teve clube acompanhado).
// brasileirao.csv: em 1967 e 1968 houve Taça Brasil e Robertão, os dois reconhecidos pela CBF (2010); até 2 linhas.
// Em qualquer outro ano, uma segunda linha é erro (provavelmente digitada por engano).
// estaduais.csv: um clube com dois títulos no mesmo ano (Flamengo em 1979) entra numa segunda linha do ano.
const PERMITE_ANO_REPETIDO = new Map([['sul', null], ['br', new Set([1967, 1968])], ['est', null]]);
const MAX_LINHAS_ANO_REPETIDO = { br: 2 };
// mundial.csv lista só os anos com campeão brasileiro: lacunas são normais.
const SEM_AVISO_ANO_FALTANDO = new Set(['mun', 'est']);
// Arquivos validados como competições (nomes, posições e anos); estaduais.csv entra junto.
const VALIDADOS = [...COMPETICOES, 'est'];

function numero(valor, arquivo, linha, coluna, erros) {
  const v = valor.replace(',', '.');
  if (v === '') return 0;
  const n = Number(v);
  if (Number.isNaN(n)) {
    erros.push(`${arquivo}, linha ${linha}: valor inválido em "${coluna}": "${valor}".`);
    return 0;
  }
  return n;
}

function montarClubes(texto, erros) {
  const arquivo = ARQUIVOS.clubes;
  const clubes = new Map();
  const { cabecalho, linhas } = parseCSV(texto);
  if (!colunasOk(cabecalho, COLUNAS.clubes, arquivo, erros)) return clubes;
  linhas.forEach((l, i) => {
    const n = i + 2;
    if (l.nome === '') {
      erros.push(`${arquivo}, linha ${n}: clube sem nome.`);
      return;
    }
    if (clubes.has(l.nome)) {
      erros.push(`${arquivo}: clube "${l.nome}" aparece mais de uma vez.`);
      return;
    }
    clubes.set(l.nome, {
      nome: l.nome,
      sigla: l.sigla !== '' ? l.sigla : l.nome.slice(0, 3).toUpperCase(),
      estaduais: numero(l.estaduais ?? '', arquivo, n, 'estaduais', erros),
      torcida: numero(l.torcida_milhoes, arquivo, n, 'torcida_milhoes', erros),
      cor1: l.cor_primaria !== '' ? l.cor_primaria : COR1_PADRAO,
      cor2: l.cor_secundaria !== '' ? l.cor_secundaria : COR2_PADRAO,
      escudo: l.escudo,
      estado: (l.estado ?? '').toUpperCase(),
    });
  });
  return clubes;
}

function colunasOk(cabecalho, esperadas, arquivo, erros) {
  const faltando = esperadas.filter((c) => !cabecalho.includes(c));
  faltando.forEach((c) => erros.push(`${arquivo}: coluna "${c}" faltando no cabeçalho.`));
  return faltando.length === 0;
}

function lerAno(l, arquivo, n, erros) {
  if (!/^\d{4}$/.test(l.ano)) {
    erros.push(`${arquivo}, linha ${n}: ano inválido "${l.ano}".`);
    return null;
  }
  return Number(l.ano);
}

function montarCompeticao(chave, texto, erros) {
  const arquivo = ARQUIVOS[chave];
  const { cabecalho, linhas } = parseCSV(texto);
  if (!colunasOk(cabecalho, COLUNAS[chave], arquivo, erros)) return [];
  const saida = [];
  linhas.forEach((l, i) => {
    const ano = lerAno(l, arquivo, i + 2, erros);
    if (ano === null) return;
    const c = celulaParaClubes;
    if (chave === 'br') {
      saida.push({
        ano, campeao: c(l.campeao), vice: c(l.vice), terceiro: c(l.terceiro), quarto: c(l.quarto),
        quedaB: c(l.rebaixados_serie_b), quedaC: c(l.rebaixados_serie_c), fora: c(l.fora_da_serie_a),
      });
    } else if (chave === 'mun') {
      saida.push({ ano, campeao: c(l.campeao) });
    } else if (chave === 'est') {
      saida.push({ ano, campeao: c(l.campeoes) });
    } else {
      saida.push({ ano, campeao: c(l.campeao), vice: c(l.vice), semifinal: c(l.semifinalistas) });
    }
  });
  return saida;
}

export function montarBase(textos) {
  const erros = [];
  const base = { clubes: montarClubes(textos.clubes ?? '', erros) };
  for (const k of COMPETICOES) base[k] = montarCompeticao(k, textos[k] ?? '', erros);
  const anos = COMPETICOES.flatMap((k) => base[k].map((l) => l.ano));
  base.ultimoAno = anos.length ? Math.max(...anos) : 0;
  base.primeiroAno = anos.length ? Math.min(...anos) : 0;
  // Estaduais (estaduais.csv: campeões estaduais de cada ano, desde o primeiro estadual). Os títulos antes do 1º ano
  // da base são um bloco sem ano (estaduaisAntes); os de primeiroAno a ultimoAno entram ano a ano (calculo.js); os
  // depois de ultimoAno ainda não contam. Sem o arquivo (base antiga), vale a coluna estaduais de clubes.csv, toda sem ano.
  base.estaduaisPorAno = textos.est !== undefined;
  base.est = base.estaduaisPorAno ? montarCompeticao('est', textos.est, erros) : [];
  for (const c of base.clubes.values()) {
    if (!base.estaduaisPorAno) {
      c.estaduaisAntes = c.estaduais;
      continue;
    }
    const anos = base.est.filter((l) => l.campeao.includes(c.nome) && l.ano <= base.ultimoAno).map((l) => l.ano);
    c.estaduais = anos.length;
    c.estaduaisAntes = anos.filter((a) => a < base.primeiroAno).length;
  }
  // Problemas de leitura (colunas faltando, valores inválidos), repassados por validarBase.
  base.errosDeLeitura = erros;
  return base;
}

// Sem acentos e em minúsculas: "Grêmio" e "gremio" ficam iguais.
const dobrar = (nome) => nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Texto UTF-8 que o Excel abriu como windows-1252 e salvou de novo ("SÃ£o Paulo" no lugar de "São Paulo"): desfaz, se der.
function consertarAcentos(nome) {
  if (!/[ÂÃ]/.test(nome) || /[^\u0000-\u00ff]/.test(nome)) return nome;
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(nome, (c) => c.charCodeAt(0)));
  } catch {
    return nome;
  }
}

// Formas comparáveis de um nome: sem acentos/maiúsculas e, se for o caso, com os acentos consertados.
const formas = (nome) => [dobrar(nome), dobrar(consertarAcentos(nome))];

export function validarBase(base) {
  const erros = [...(base.errosDeLeitura ?? [])];
  const avisos = [];
  for (const c of base.clubes.values()) {
    if (c.estado !== '' && !/^[A-Z]{2}$/.test(c.estado)) {
      avisos.push(`${ARQUIVOS.clubes}: estado "${c.estado}" do clube "${c.nome}" deveria ser a sigla da UF, com 2 letras.`);
    }
  }
  const cadastrados = new Map();
  for (const n of base.clubes.keys()) {
    for (const f of formas(n)) if (!cadastrados.has(f)) cadastrados.set(f, n);
  }

  for (const k of VALIDADOS) {
    const arquivo = ARQUIVOS[k];
    const linhas = base[k] ?? [];

    // Nomes fora de clubes.csv e clube em duas posições (por linha).
    // Fora de clubes.csv: grafia errada (acentos, maiúsculas ou acentos estragados pelo Excel) de um clube
    // cadastrado é erro; outro clube (não acompanhado) é só aviso.
    for (const l of linhas) {
      const vistos = new Map();
      for (const campo of POSICOES[k]) {
        for (const nome of l[campo]) {
          if (!base.clubes.has(nome)) {
            const parecido = formas(nome).map((f) => cadastrados.get(f)).find(Boolean);
            if (parecido) {
              erros.push(`${arquivo}, ano ${l.ano}: clube "${nome}" não existe em ${ARQUIVOS.clubes} — você quis dizer "${parecido}"?`);
            } else {
              avisos.push(`clube "${nome}" em ${arquivo} (ano ${l.ano}) não está em ${ARQUIVOS.clubes} e será ignorado.`);
            }
          }
          if (vistos.has(nome) && vistos.get(nome) !== campo) {
            erros.push(`${arquivo}, ano ${l.ano}: clube "${nome}" aparece em duas posições (${vistos.get(nome)} e ${campo}).`);
          } else if (vistos.get(nome) === campo) {
            erros.push(`${arquivo}, ano ${l.ano}: clube "${nome}" repetido em "${campo}".`);
          } else {
            vistos.set(nome, campo);
          }
        }
      }
    }

    // Anos duplicados e anos faltando.
    const contagem = new Map();
    for (const l of linhas) contagem.set(l.ano, (contagem.get(l.ano) ?? 0) + 1);
    const repetiveis = PERMITE_ANO_REPETIDO.has(k) ? PERMITE_ANO_REPETIDO.get(k) : new Set();
    const maximo = MAX_LINHAS_ANO_REPETIDO[k] ?? Infinity;
    for (const [ano, n] of contagem) {
      if (n < 2) continue;
      if (repetiveis !== null && !repetiveis.has(ano)) erros.push(`${arquivo}: ano ${ano} duplicado (${n} linhas).`);
      else if (n > maximo) erros.push(`${arquivo}: ano ${ano} com ${n} linhas (o máximo é ${maximo}).`);
    }
    if (!SEM_AVISO_ANO_FALTANDO.has(k) && contagem.size > 0) {
      const anos = [...contagem.keys()];
      const min = Math.min(...anos);
      const max = Math.max(...anos);
      for (let a = min; a <= max; a++) {
        if (!contagem.has(a)) avisos.push(`${arquivo}: ano ${a} faltando na sequência.`);
      }
    }
  }

  // Queda de divisão: quem está em quedaC ou fora no ano N precisa ter caído (ou estado fora) em N-1.
  const porAno = new Map();
  for (const l of base.br) {
    if (!porAno.has(l.ano)) porAno.set(l.ano, []);
    porAno.get(l.ano).push(l);
  }
  for (const l of base.br) {
    const anteriores = porAno.get(l.ano - 1);
    if (!anteriores) continue; // sem dados do ano anterior (primeiro ano), nada a conferir
    const abaixo = new Set(anteriores.flatMap((a) => [...a.quedaB, ...a.quedaC, ...a.fora]));
    for (const [campo, rotulo] of [['quedaC', 'rebaixados_serie_c'], ['fora', 'fora_da_serie_a']]) {
      for (const nome of l[campo]) {
        if (!base.clubes.has(nome)) continue; // clube fora de clubes.csv: já avisado e ignorado
        if (!abaixo.has(nome)) {
          erros.push(`brasileirao.csv, ano ${l.ano}: clube "${nome}" em ${rotulo} sem estar em rebaixados_serie_b, rebaixados_serie_c ou fora_da_serie_a em ${l.ano - 1}.`);
        }
      }
    }
  }

  return { erros, avisos };
}

// UTF-8 (com ou sem BOM) é o formato certo; se os bytes não forem UTF-8 válido,
// o arquivo veio do Excel como "CSV (separado por ...)", em windows-1252.
function decodificar(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

export async function carregarBase(pasta = 'dados/', buscar = fetch) {
  const prefixo = pasta.endsWith('/') ? pasta : `${pasta}/`;
  const erros = [];
  const textos = {};
  await Promise.all(Object.entries(ARQUIVOS).map(async ([chave, arquivo]) => {
    try {
      const r = await buscar(prefixo + arquivo);
      if (!r.ok) {
        erros.push(`${arquivo}: não foi possível carregar (HTTP ${r.status}).`);
        return;
      }
      textos[chave] = decodificar(await r.arrayBuffer());
    } catch (e) {
      erros.push(`${arquivo}: não foi possível carregar (${e?.message ?? e}).`);
    }
  }));
  if (erros.length > 0) return { base: null, erros, avisos: [] };
  const base = montarBase(textos);
  const v = validarBase(base);
  return { base, erros: v.erros, avisos: v.avisos };
}
