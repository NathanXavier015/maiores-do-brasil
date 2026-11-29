// Blocos de 10 anos (0 = mais recente, terminando em ultimoAno) e décadas reais (1961–1970, ...).
const TAM = 10;

export function blocoDe(ano, ultimoAno) {
  return Math.floor((ultimoAno - ano) / TAM);
}

export function rotuloBloco(i, ultimoAno) {
  const fim = ultimoAno - i * TAM;
  return `${fim - TAM + 1}–${fim}`;
}

export function numeroDeBlocos(primeiroAno, ultimoAno) {
  return blocoDe(primeiroAno, ultimoAno) + 1;
}

export function decadaDe(ano) {
  return Math.floor((ano - 1) / TAM) * TAM + 1;
}

export function rotuloDecada(d) {
  return `${d}–${d + TAM - 1}`;
}

export function listarDecadas(primeiroAno, ultimoAno) {
  const lista = [];
  for (let d = decadaDe(ultimoAno); d >= decadaDe(primeiroAno); d -= TAM) lista.push(d);
  return lista;
}

// Intervalo de anos da linha do tempo: troca de/até se vierem invertidos e prende dentro da base.
export function normalizarIntervalo(de, ate, primeiroAno, ultimoAno) {
  const prender = (x, padrao) => (Number.isFinite(x) ? Math.min(ultimoAno, Math.max(primeiroAno, Math.trunc(x))) : padrao);
  const a = prender(de, primeiroAno);
  const b = prender(ate, ultimoAno);
  return a <= b ? { de: a, ate: b } : { de: b, ate: a };
}

// Atalhos do filtro de período da linha do tempo.
export function presetsDoPeriodo(primeiroAno, ultimoAno) {
  const p = (id, rotulo, de, ate) => ({ id, rotulo, ...normalizarIntervalo(de, ate, primeiroAno, ultimoAno) });
  return [
    p('tudo', 'Toda a história', primeiroAno, ultimoAno),
    p('10', 'Últimos 10 anos', ultimoAno - 9, ultimoAno),
    p('2013', 'Desde 2013', 2013, ultimoAno),
    p('2003-2019', '2003–2019', 2003, 2019),
  ];
}
