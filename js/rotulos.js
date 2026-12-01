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

export const rotuloEvento = (e) => ROTULO[e.tipo](e.comp);
