// Página "Sobre os dados e o método": período, clubes acompanhados e Mundiais vêm da base (o resto é texto fixo do HTML).
import { carregarBase } from './dados.js';
import { escaparHtml } from './escudos.js';

// Período da base, clubes em ordem alfabética e os Mundiais por clube (ordem do primeiro título).
export function resumoSobre(base) {
  const clubes = [...base.clubes.keys()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const porClube = new Map();
  for (const l of [...base.mun].sort((a, b) => a.ano - b.ano)) {
    for (const c of l.campeao) {
      if (!porClube.has(c)) porClube.set(c, []);
      porClube.get(c).push(l.ano);
    }
  }
  return {
    primeiroAno: base.primeiroAno,
    ultimoAno: base.ultimoAno,
    clubes,
    mundiais: [...porClube].map(([clube, anos]) => ({ clube, anos })),
  };
}

const juntar = (itens) => (itens.length < 2 ? itens.join('') : `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`);

export const textoMundiais = (mundiais) => juntar(mundiais.map((m) => `${m.clube} (${juntar(m.anos.map(String))})`));

async function iniciar() {
  try {
    const { base, erros } = await carregarBase();
    if (!base || erros.length) return; // fica o texto fixo do HTML
    const r = resumoSobre(base);
    for (const el of document.querySelectorAll('[data-ultimo-ano]')) el.textContent = String(r.ultimoAno);
    for (const el of document.querySelectorAll('[data-primeiro-ano]')) el.textContent = String(r.primeiroAno);
    document.getElementById('lista-clubes').innerHTML = r.clubes.map((c) => `<li>${escaparHtml(c)}</li>`).join('');
    document.getElementById('lista-mundiais').textContent = textoMundiais(r.mundiais);
  } catch { /* fica o texto fixo do HTML */ }
}

if (typeof document !== 'undefined') iniciar();
