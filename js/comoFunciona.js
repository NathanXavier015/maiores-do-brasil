// Exemplo do "Como funciona": como um resultado vira pontos, em palavras simples, com o resultado que mais valeu
// para o líder do ranking da fórmula do autor (ex.: "o São Paulo foi campeão brasileiro em 2008 … = 108 pontos").
import { melhorEvento } from './imagem/formula.js';
import { formatarPontos } from './ui/tabela.js';

const DA = { br: 'do Brasileirão', lib: 'da Libertadores', cb: 'da Copa do Brasil', sul: 'da Sul-Americana', mun: 'do Mundial' };
const FOI = { campeao: 'campeão', vice: 'vice', terceiro: '3º colocado', quarto: '4º colocado', semifinal: 'semifinalista' };
const SEQUENCIA = ['', '', 'bi', 'tri', 'tetra', 'penta'];
const COMO_FALA = { campeao: { br: 'campeão brasileiro', mun: 'campeão mundial' }, vice: { br: 'vice-campeão brasileiro' } };

// linhas: calcularRanking com a fórmula do autor (história toda). null se o líder não tiver resultado positivo.
export function exemploComoFunciona(linhas) {
  const lider = linhas[0];
  const e = melhorEvento(lider);
  if (!e || !FOI[e.tipo]) return null;
  const n = formatarPontos;
  const oQue = e.tipo === 'campeao' ? 'esse título' : 'esse resultado';
  const partes = [];
  const contas = [n(e.base)];
  if (e.peso !== 1) {
    partes.push(`vezes ${n(e.peso)} do peso da época`);
    contas.push(n(e.peso));
  }
  if (e.mult !== 1) {
    partes.push(`vezes ${n(e.mult)} do bônus por sequência (foi o ${SEQUENCIA[Math.min(e.passo, 5)]})`);
    contas.push(n(e.mult));
  }
  const resultado = COMO_FALA[e.tipo]?.[e.comp] ?? `${FOI[e.tipo]} ${DA[e.comp]}`;
  let frase = `Exemplo: o ${lider.clube} foi ${resultado} em ${e.ano}. Na fórmula do autor, ${oQue} vale ${n(e.base)} pontos`;
  if (partes.length) frase += `, ${partes.join(' e ')}: ${contas.join(' × ')} = ${n(e.pontos)} pontos`;
  return `${frase}.`;
}
