// Resumo da linha do tempo em linguagem simples: quem liderou cada época e 2–3 fatos do período.

const lideresDoAno = (ranking) => ranking.filter((l) => l.posicao === 1).map((l) => l.clube);
const intervalo = (de, ate) => (de === ate ? `em ${de}` : `${de}–${ate}`);

// Trechos contíguos de anos com o mesmo 1º colocado (empate em 1º = um trecho com vários clubes).
export function segmentosLideres(linha) {
  const segs = [];
  linha.anos.forEach((ano, i) => {
    const clubes = lideresDoAno(linha.porAno[i]);
    const ult = segs.at(-1);
    if (ult && ult.clubes.join('|') === clubes.join('|')) {
      ult.ate = ano;
      ult.anos++;
    } else {
      segs.push({ clubes, de: ano, ate: ano, anos: 1 });
    }
  });
  return segs;
}

// Maior variação de posição entre o primeiro e o último ano: sinal 1 = subida, -1 = queda.
function maiorVariacao(linha, sinal) {
  if (linha.anos.length < 2) return null;
  const inicio = new Map(linha.porAno[0].map((l) => [l.clube, l.posicao]));
  let melhor = null;
  for (const l of linha.porAno.at(-1)) {
    const de = inicio.get(l.clube);
    const ganho = (de - l.posicao) * sinal;
    if (ganho > 0 && (!melhor || ganho > melhor.ganho)) melhor = { clube: l.clube, de, para: l.posicao, ganho };
  }
  return melhor;
}

// Até 3 frases: a liderança contínua mais longa (a mais recente, em empate), quem teve mais anos em 1º
// (se acrescenta algo), a maior subida e, se ainda couber, a maior queda.
export function fatosDoPeriodo(linha) {
  const fatos = [];
  const unicos = segmentosLideres(linha).filter((s) => s.clubes.length === 1);
  const longo = unicos.reduce((m, s) => (!m || s.anos >= m.anos ? s : m), null);
  if (longo) {
    const inteiro = longo.anos === linha.anos.length && longo.anos > 1;
    fatos.push(inteiro
      ? `${longo.clubes[0]} liderou o período inteiro (${intervalo(longo.de, longo.ate)})`
      : `${longo.clubes[0]} liderou ${intervalo(longo.de, longo.ate)}`);
    const anosEm1 = new Map();
    for (const s of unicos) anosEm1.set(s.clubes[0], (anosEm1.get(s.clubes[0]) ?? 0) + s.anos);
    const [clube, n] = [...anosEm1].reduce((m, x) => (x[1] > m[1] ? x : m));
    if (clube !== longo.clubes[0] || n > longo.anos) fatos.push(`Mais anos em 1º: ${clube} (${n} ${n === 1 ? 'ano' : 'anos'})`);
  }
  const subida = maiorVariacao(linha, 1);
  if (subida) fatos.push(`Maior subida no período: ${subida.clube}, de ${subida.de}º para ${subida.para}º`);
  const queda = maiorVariacao(linha, -1);
  if (queda && fatos.length < 3) fatos.push(`Maior queda no período: ${queda.clube}, de ${queda.de}º para ${queda.para}º`);
  return fatos.slice(0, 3);
}
