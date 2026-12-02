// Nomes dos eventos em linguagem de torcedor ("Campeão Brasileiro", "Rebaixamento para a Série B"...).
// Brasileirão e Mundial como o torcedor fala: "Campeão Brasileiro", "Vice-campeão Brasileiro", "Campeão Mundial".
const CAMPEAO = { br: 'Campeão Brasileiro', mun: 'Campeão Mundial' };
const VICE = { br: 'Vice-campeão Brasileiro' };
const NOME = { br: 'do Brasileirão', lib: 'da Libertadores', cb: 'da Copa do Brasil', sul: 'da Sul-Americana', mun: 'do Mundial' };
const ROTULO = {
  campeao: (c) => CAMPEAO[c] ?? `Campeão ${NOME[c]}`,
  vice: (c) => VICE[c] ?? `Vice ${NOME[c]}`,
  terceiro: (c) => `3º lugar ${NOME[c].replace(/^d/, 'n')}`,
  quarto: (c) => `4º lugar ${NOME[c].replace(/^d/, 'n')}`,
  semifinal: (c) => `Semifinal ${NOME[c]}`,
  queda_b: () => 'Rebaixamento para a Série B',
  queda_c: () => 'Rebaixamento para a Série C',
  fora: () => 'Temporada fora da Série A',
};

// Anos com dois torneios na mesma competição (uma linha para cada, na ordem do CSV): o nome vai entre parênteses.
const EDICOES = { br: { 1967: ['Taça Brasil', 'Robertão'], 1968: ['Taça Brasil', 'Robertão'] } };

// Estadual: pelo estado do clube ("Campeão Mineiro"); sem estado conhecido, "Campeão Estadual".
const ESTADUAL = { MG: 'Mineiro', SP: 'Paulista', RJ: 'Carioca', RS: 'Gaúcho', PR: 'Paranaense', BA: 'Baiano', PE: 'Pernambucano',
  SC: 'Catarinense', GO: 'Goiano', CE: 'Cearense', PA: 'Paraense' };

// "Mineiro", "Paulista"…; sem estado conhecido, "Estadual".
export const nomeEstadual = (estado) => ESTADUAL[estado] ?? 'Estadual';

export function rotuloEvento(e) {
  if (e.comp === 'est') return `Campeão ${nomeEstadual(e.estado)}`;
  const torneio = EDICOES[e.comp]?.[e.ano]?.[e.edicao ?? 0];
  return torneio ? `${ROTULO[e.tipo](e.comp)} (${torneio})` : ROTULO[e.tipo](e.comp);
}

// Título no card do Meu time: em anos seguidos vira "Bicampeão", "Tricampeão"… (passo da sequência de títulos;
// dois títulos no mesmo ano têm o mesmo passo). Acima do hepta, só "Campeão".
const SEQUENCIA = { 2: 'Bi', 3: 'Tri', 4: 'Tetra', 5: 'Penta', 6: 'Hexa', 7: 'Hepta' };
export function rotuloConquista(e) {
  const r = rotuloEvento(e);
  const prefixo = e.tipo === 'campeao' ? SEQUENCIA[e.passo] : null;
  return prefixo ? r.replace(/^Campeão/, `${prefixo}campeão`) : r;
}
