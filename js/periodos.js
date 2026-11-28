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
