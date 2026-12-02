// Nomes dos eventos em linguagem de torcedor ("Campeão do Brasileirão", "Rebaixamento para a Série B"...).
const NOME = { br: 'do Brasileirão', lib: 'da Libertadores', cb: 'da Copa do Brasil', sul: 'da Sul-Americana', mun: 'do Mundial' };
const ROTULO = {
  campeao: (c) => `Campeão ${NOME[c]}`,
  vice: (c) => `Vice ${NOME[c]}`,
  terceiro: (c) => `3º lugar ${NOME[c].replace(/^d/, 'n')}`,
  quarto: (c) => `4º lugar ${NOME[c].replace(/^d/, 'n')}`,
  semifinal: (c) => `Semifinal ${NOME[c]}`,
  queda_b: () => 'Rebaixamento para a Série B',
  queda_c: () => 'Rebaixamento para a Série C',
  fora: () => 'Temporada fora da Série A',
};

// Anos com dois torneios na mesma competição (uma linha para cada, na ordem do CSV): o nome vai entre parênteses.
const EDICOES = { br: { 1967: ['Taça Brasil', 'Robertão'], 1968: ['Taça Brasil', 'Robertão'] } };

export function rotuloEvento(e) {
  const torneio = EDICOES[e.comp]?.[e.ano]?.[e.edicao ?? 0];
  return torneio ? `${ROTULO[e.tipo](e.comp)} (${torneio})` : ROTULO[e.tipo](e.comp);
}

// Título no card do Meu time: em anos seguidos vira "Bicampeão", "Tricampeão"… (passo da sequência de títulos;
// dois títulos no mesmo ano têm o mesmo passo). Acima do hepta, só "Campeão". No Brasileirão e no Mundial, como o
// torcedor fala: "Campeão Brasileiro", "Bicampeão Mundial"; nas outras copas fica "Campeão da Libertadores".
const SEQUENCIA = { 2: 'Bi', 3: 'Tri', 4: 'Tetra', 5: 'Penta', 6: 'Hexa', 7: 'Hepta' };
const CAMPEAO_SEM_DA = { br: ['Campeão do Brasileirão', 'Campeão Brasileiro'], mun: ['Campeão do Mundial', 'Campeão Mundial'] };
export function rotuloConquista(e) {
  if (e.tipo !== 'campeao') return rotuloEvento(e);
  const troca = CAMPEAO_SEM_DA[e.comp];
  const r = troca ? rotuloEvento(e).replace(troca[0], troca[1]) : rotuloEvento(e);
  const prefixo = SEQUENCIA[e.passo];
  return prefixo ? r.replace(/^Campeão/, `${prefixo}campeão`) : r;
}
