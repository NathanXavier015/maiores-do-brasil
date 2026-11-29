import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../css/estilo.css', import.meta.url), 'utf8');
const lin = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (h) => { const [r, g, b] = rgb(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const misturar = (a, b, p) => '#' + rgb(a).map((v, i) => Math.round(v * p + rgb(b)[i] * (1 - p)).toString(16).padStart(2, '0')).join('');
// Valor de um token no bloco claro (:root) ou no escuro (:root[data-theme="dark"]).
const token = (bloco, nome) => {
  const ini = css.indexOf(bloco);
  const fim = css.indexOf('}', ini);
  return new RegExp(`${nome}:\\s*(#[0-9A-Fa-f]{6})`).exec(css.slice(ini, fim))?.[1];
};

const TEMAS = {
  claro: { bloco: ':root {', superficie: '#FFFFFF', rebaixo: '#EEF2ED' },
  escuro: { bloco: ':root[data-theme="dark"] {', superficie: '#151B17', rebaixo: '#1B231E' },
};

for (const [nome, t] of Object.entries(TEMAS)) {
  test(`ouro como texto no tema ${nome} tem contraste de texto normal (4,5:1)`, () => {
    const ouro = token(t.bloco, '--gold-tx');
    assert.ok(ouro, 'token --gold-tx definido');
    const fundo = (base, parte) => misturar(token(t.bloco, '--gold'), base, parte);
    const fundos = [t.superficie, t.rebaixo, fundo(t.superficie, 0.14), fundo(t.superficie, 0.18)];
    for (const f of fundos) assert.ok(contraste(ouro, f) >= 4.5, `${ouro} sobre ${f}: ${contraste(ouro, f).toFixed(2)}`);
  });
}

test('texto sobre fundo ouro usa o token --on-gold (sem cor fixa)', () => {
  assert.ok(token(':root {', '--on-gold'));
  assert.doesNotMatch(css.slice(css.indexOf('.mt-cab')), /#1E1600/i);
  assert.ok(contraste(token(':root {', '--on-gold'), token(':root {', '--gold')) >= 4.5);
});

// Evolução da pontuação (Meu time): barras e marcadores de título são objetos gráficos (3:1 sobre a superfície),
// e o marcador do Brasileirão não se confunde com o verde das conquistas que fica ao lado na legenda.
const EVOLUCAO = {
  claro: { bloco: '.mt-evo {', tema: ':root {', superficie: '#FFFFFF' },
  escuro: { bloco: ':root[data-theme="dark"] .mt-evo {', tema: ':root[data-theme="dark"] {', superficie: '#151B17' },
};
for (const [nome, t] of Object.entries(EVOLUCAO)) {
  test(`evolução da pontuação no tema ${nome}: barras e títulos com 3:1 e Brasileirão diferente das conquistas`, () => {
    const cores = { '--evo-reaj': token(t.bloco, '--evo-reaj'), '--pos': token(t.tema, '--pos'), '--neg': token(t.tema, '--neg') };
    for (const c of ['br', 'lib', 'cb', 'mun', 'sul']) cores[`--t-${c}`] = token(t.bloco, `--t-${c}`);
    for (const [k, cor] of Object.entries(cores)) {
      assert.ok(cor, `${k} definido`);
      assert.ok(contraste(cor, t.superficie) >= 3, `${k} ${cor} sobre ${t.superficie}: ${contraste(cor, t.superficie).toFixed(2)}`);
    }
    assert.ok(contraste(cores['--t-br'], cores['--pos']) >= 1.5,
      `Brasileirão ${cores['--t-br']} × conquistas ${cores['--pos']}: ${contraste(cores['--t-br'], cores['--pos']).toFixed(2)}`);
  });
}
