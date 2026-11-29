// Único ponto de acesso ao localStorage: tudo em JSON e sempre em try/catch, para o app funcionar sem armazenamento.
export const CHAVE_ATUAL = 'mdb-atual'; // { nome, cfg }
export const CHAVE_TIME = 'mdb-time'; // nome do clube do coração
export const CHAVE_SALVAS = 'mdb-salvas'; // { [nome]: cfg }

export function ler(chave) {
  try {
    const texto = localStorage.getItem(chave);
    return texto === null ? null : JSON.parse(texto);
  } catch {
    return null;
  }
}

export function gravar(chave, valor) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
    return true;
  } catch {
    return false;
  }
}
